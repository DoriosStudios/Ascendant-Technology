import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { liquifierRecipes } from "../BP/scripts/config/recipes/liquifier.js";

const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));
const ice = "utilitycraft:dark_matter_ice";
const liquid = "utilitycraft:dark_matter_liquid";
const shard = "utilitycraft:frozen_dark_matter_shard";
const empty = "utilitycraft:empty_liquid_capsule";
const capsule = tier => "utilitycraft:dark_matter_liquid_capsule_" + tier;

test("The shard resolves through the catalog, localized names and a 16x16 icon", () => {
    const item = json("BP/items/ore_related/frozen_dark_matter_shard.json")["minecraft:item"];
    assert.equal(item.description.identifier, shard);
    assert.ok(read("BP/item_catalog/crafting_item_catalog.json").includes('"' + shard + '"'));
    const path = json("RP/textures/item_texture.json").texture_data[item.components["minecraft:icon"]].textures;
    const png = readFileSync("RP/" + path + ".png");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [16, 16]);
    for (const lang of json("RP/texts/languages.json")) {
        assert.ok(read("RP/texts/" + lang + ".lang").includes("item." + shard + "="));
    }
});

test("Each Fortune tier selects one shard range and Silk Touch overrides Fortune", () => {
    const { pools } = json("BP/loot_tables/blocks/dark_matter_ice.json");
    assert.deepEqual(json("BP/loot_tables/blocks/dark_matter_liquid.json").pools, []);
    for (let fortune = 0; fortune <= 12; fortune++) {
        for (const silk_touch of [0, 1]) {
            const matches = pools.filter(pool => pool.conditions.every(condition => {
                if (!condition.enchantments) {
                    assert.deepEqual(condition["minecraft:match_tool_filter_any"], ["minecraft:is_pickaxe"]);
                    return true;
                }
                const [{ enchantment, levels }] = condition.enchantments;
                const level = { fortune, silk_touch }[enchantment];
                const hit = level >= levels.range_min && level <= (levels.range_max ?? Infinity);
                return condition.operator === "not" ? !hit : hit;
            }));
            assert.equal(matches.length, 1);
            const [entry] = matches[0].entries;
            assert.equal(entry.name, silk_touch ? ice : shard);
            if (!silk_touch) {
                const bonus = Math.min(10, fortune);
                assert.deepEqual(entry.functions[0].count, { min: 1 + Math.floor(bonus / 2), max: 3 + bonus });
            }
        }
    }
    for (const [id, amount] of [[shard, 125], [ice, 375]]) {
        const recipe = liquifierRecipes[id];
        assert.deepEqual([recipe.required, recipe.liquid, recipe.amount], [1, "dark_matter", amount]);
    }
});

class ItemStack {
    constructor(typeId, amount = 1) { Object.assign(this, { typeId, amount, maxAmount: 64 }); }
    isStackableWith(other) { return this.typeId === other.typeId; }
    clone() { return new ItemStack(this.typeId, this.amount); }
}

function setup(item, count = 1, source = liquid) {
    const slots = [new ItemStack(item, count)];
    const inventory = {
        size: 4, getItem: i => slots[i]?.clone(), setItem: (i, v) => { slots[i] = v; },
        addItem: v => { slots.push(v); },
    };
    const dimension = { getBlock: () => undefined };
    const player = { selectedSlotIndex: 0, getComponent: () => ({ container: inventory }), playSound() {}, dimension };
    const blocks = Array.from({ length: 3 }, (_, i) => ({
        dimension, typeId: source, location: { x: i - 1, y: 120, z: 0 },
        permutation: { typeId: source, getState: () => 0 },
        setType(id) { this.typeId = id; },
        setPermutation(p) { this.typeId = p.typeId; },
    }));
    const system = { currentTick: 1 };
    const events = {};
    const afterEvents = {};
    for (const key of ["playerInteractWithBlock", "itemUse"]) {
        afterEvents[key] = { subscribe(fn) { events[key] = fn; } };
    }
    const DoriosLib = {
        registry: new Proxy({}, { get: () => () => {} }),
        block: { getAdjacentBlocks: () => [blocks[0], blocks[2]] },
    };
    const code = ["capsules", "capsuleWorldCollection"].map(name =>
        read("BP/scripts/config/resources/" + name + ".js").replace(/^import .*;$/gm, "").replaceAll("export function", "function")
    ).join("\n");
    runInNewContext(code, { ItemStack, system, world: { afterEvents }, DoriosLib });
    const use = (block = blocks[1]) => events.playerInteractWithBlock({ player, block, beforeItemStack: slots[0], isFirstEvent: true });
    return { blocks, slots, inventory, use, system };
}

test("Collection fills only remaining capacity and ignores duplicate events", () => {
    const { blocks, slots, use, system } = setup(capsule(7), 2);
    use();
    use(blocks[0]);
    assert.deepEqual(slots, [new ItemStack(capsule(7)), new ItemStack(capsule(8))]);
    assert.equal(blocks.filter(b => b.typeId === liquid).length, 2);
    system.currentTick++;
    use(blocks[0]);
    assert.equal(slots[0], undefined);
    assert.equal(slots[1].amount, 2);
});

test("Empty capsules collect one bucket per matching source, including vanilla fluids", () => {
    for (const [source, output] of [[liquid, capsule(2)], ["minecraft:water", "utilitycraft:water_capsule_2"],
        ["minecraft:lava", "utilitycraft:lava_capsule_2"]]) {
        const { blocks, slots, use } = setup(empty, 1, source);
        blocks[2].typeId = ice;
        use();
        assert.equal(slots[0].typeId, output);
        assert.deepEqual(blocks.map(b => b.typeId), ["minecraft:air", "minecraft:air", ice]);
    }
});

test("Wrong, infinite and full capsules leave sources intact, failed delivery rolls back", () => {
    for (const id of ["utilitycraft:water_capsule_1", capsule(8), capsule("infinite"), empty]) {
        const { blocks, slots, inventory, use } = setup(id, 2);
        inventory.addItem = () => { throw Error("Inventory unavailable"); };
        use();
        assert.deepEqual(slots, [new ItemStack(id, 2)]);
        assert.ok(blocks.every(b => b.typeId === liquid));
    }
});

test("All eight capsule outputs exist and the Duplicator excludes collected Dark Matter", () => {
    const patterns = [];
    const exclusions = {};
    const code = read("BP/scripts/config/recipes/duplicator.js")
        .replace(/^import [\s\S]*?;/gm, "").replace("export const", "const");
    runInNewContext(code, {
        singularityFabricatorRecipeDefinitions: [],
        registerDuplicatorExclusions(entries) { Object.assign(exclusions, Object.fromEntries(entries)); },
        registerDuplicatorPatternExclusion(pattern) { patterns.push(pattern); },
    });
    for (const id of [ice, liquid, shard]) assert.ok(exclusions[id]);
    for (let tier = 1; tier <= 8; tier++) {
        const suffix = tier === 1 ? "" : "_" + tier;
        const data = read("BP/items/tools/capsules/dm/dark_matter_liquid_capsule" + suffix + ".json");
        const id = JSON.parse(data.replace(/\/\/.*$/gm, ""))["minecraft:item"].description.identifier;
        assert.equal(id, capsule(tier));
        assert.ok(patterns.some(pattern => pattern.test(id)));
    }
});
