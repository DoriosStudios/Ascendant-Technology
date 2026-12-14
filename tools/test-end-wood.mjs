import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = p => readFileSync(p, "utf8");
const json = p => JSON.parse(read(p));
const uc = "utilitycraft:";
const wood = id => json("BP/blocks/wood/" + id + ".json")["minecraft:block"];
const getRecipe = id => Object.values(json("BP/recipes/blocks/wood/" + id + ".json"))[1];
const atlas = json("RP/textures/terrain_texture.json").texture_data;
const locales = json("RP/texts/languages.json").map(id => read("RP/texts/" + id + ".lang"));

for (const stem of ["corrupted", "emberwood", "soul_deadwood"]) {
    test(stem + " variants use their own materials, loot, recipes and translations", () => {
        const log = stem === "corrupted" ? stem + "_log" : stem;
        const bark = stem + (stem === "corrupted" ? "_wood" : "_bark");
        const boards = stem + "_planks";
        for (const source of [log, "stripped_" + log, bark, "stripped_" + bark]) {
            const r = getRecipe(boards + "_from_" + source);
            assert.deepEqual(r.ingredients, [{ item: uc + source }]);
            assert.deepEqual(r.result, { item: uc + boards, count: 4 });
        }
        for (const [id, n] of [[bark, 3], ["stripped_" + bark, 3], [stem + "_door", 3],
            [stem + "_trapdoor", 2], [stem + "_stairs", 4], [stem + "_slab", 6]]) {
            assert.deepEqual(getRecipe(id).result, { item: uc + id, count: n });
        }
        for (const id of ["stripped_" + log, bark, "stripped_" + bark, boards, stem + "_slab", stem + "_stairs",
            stem + "_door", stem + "_trapdoor"]) {
            const b = wood(id);
            assert.equal(b.description.identifier, uc + id);
            for (const lang of locales) assert.ok(lang.includes("tile." + uc + id + ".name="), id);
            for (const { components: c } of [b, ...b.permutations ?? []]) {
                const loot = c["minecraft:loot"];
                if (loot) {
                    const entry = json("BP/" + loot).pools[0].entries[0];
                    assert.equal(entry.name, uc + id);
                    if (loot.endsWith("_double.json")) assert.equal(entry.functions[0].count, 2);
                }
                for (const { texture } of Object.values(c["minecraft:material_instances"] ?? {})) {
                    const png = readFileSync("RP/" + atlas[texture].textures + ".png");
                    assert.equal(png.readUInt32BE(16), 16);
                    assert.equal(png.readUInt32BE(20), 16);
                }
                const geo = c["minecraft:geometry"];
                if (geo?.startsWith("geometry.utilitycraft_")) {
                    const path = "RP/models/blocks/" + geo.split("utilitycraft_")[1] + ".geo.json";
                    assert.equal(json(path)["minecraft:geometry"][0].description.identifier, geo);
                }
            }
        }
    });
}

const components = {};
const permutation = (id, states) => ({
    type: { id }, getState: key => states[key], withState: (key, value) => permutation(id, { ...states, [key]: value }),
});
runInNewContext(read("BP/scripts/features/blocks/endWood.js").replace(/^import .*;/gm, ""), {
    DoriosLib: { registry: { blockComponent(key, value) { components[key] = value; } } },
    Direction: { Up: "up", Down: "down" }, GameMode: { Creative: "creative" }, EquipmentSlot: {},
    BlockPermutation: { resolve: permutation },
});
function block(id, states) {
    return { typeId: id, isAir: !id, permutation: permutation(id, states), center() {}, dimension: { playSound() {} },
        setPermutation(p) { this.typeId = p.type.id; this.permutation = p; this.isAir = false; },
        setType(type) { this.typeId = type; } };
}

test("Door halves share open state, retain separate power inputs and break together", () => {
    const hinge = components[uc + "wood_hinge"];
    const args = { params: { tall: true } };
    for (const breakTop of [true, false]) {
        const low = block(uc + "emberwood_door", { [uc + "upper"]: false, [uc + "powered"]: false, [uc + "open"]: false });
        const high = block(null, {});
        low.above = () => high;
        low.below = () => ({ isAir: false });
        high.below = () => low;
        const event = { block: low, cancel: false };
        hinge.beforeOnPlayerPlace(event, args);
        assert.equal(event.cancel, false);
        hinge.onPlace(event, args);
        assert.equal(high.permutation.getState(uc + "upper"), true);
        hinge.beforeOnPlayerPlace(event, args);
        assert.ok(event.cancel);
        const open = () => [low, high].map(b => b.permutation.getState(uc + "open"));
        hinge.onPlayerInteract({ block: high, player: {} });
        assert.deepEqual(open(), [true, true]);
        for (const [b, powerLevel] of [[low, 15], [high, 6], [low, 0]]) hinge.onRedstoneUpdate({ block: b, powerLevel });
        assert.deepEqual(open(), [true, true]);
        hinge.onRedstoneUpdate({ block: high, powerLevel: 0 });
        assert.deepEqual(open(), [false, false]);
        const broken = breakTop ? high : low;
        hinge.onBreak({ block: broken, brokenBlockPermutation: broken.permutation }, args);
        assert.equal((breakTop ? low : high).typeId, "minecraft:air");
    }
});

test("Stripping preserves the axis and stacking consumes just one matching slab", () => {
    const wear = { damage: 0, maxDurability: 5 };
    let held = { hasTag: () => true, getComponent: id => id.endsWith("durability") ? wear : undefined };
    const player = { getGameMode: () => "survival", getComponent: () => ({
        getEquipment: () => held, setEquipment: (_, item) => { held = item; },
    }) };
    const log = block(uc + "emberwood", { "minecraft:block_face": "west" });
    components[uc + "strip_log"].onPlayerInteract({ block: log, player }, { params: { result: uc + "stripped_emberwood" } });
    assert.equal(log.permutation.getState("minecraft:block_face"), "west");
    assert.equal(wear.damage, 1);
    const slab = block(uc + "emberwood_slab", { "minecraft:vertical_half": "top" });
    held = { typeId: slab.typeId, amount: 3 };
    for (const face of ["up", "down", "down"]) components[uc + "stack_slab"].onPlayerInteract({ block: slab, player, face });
    assert.equal(held.amount, 2);
    assert.equal(slab.permutation.getState(uc + "double"), true);
});

test("Trapdoors toggle independently, including a redstone falling edge", () => {
    const hinge = components[uc + "wood_hinge"];
    const trap = block(uc + "soul_deadwood_trapdoor", { [uc + "open"]: false, [uc + "powered"]: false });
    hinge.onPlayerInteract({ block: trap, player: {} });
    assert.equal(trap.permutation.getState(uc + "open"), true);
    hinge.onRedstoneUpdate({ block: trap, powerLevel: 15 });
    hinge.onRedstoneUpdate({ block: trap, powerLevel: 0 });
    assert.equal(trap.permutation.getState(uc + "open"), false);
});
