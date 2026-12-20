import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";

const bp = resolve(process.env.AT_BP ?? "BP");
const read = p => readFileSync(resolve(bp, p), "utf8").replace(/^\uFEFF/, "");
const json = p => JSON.parse(read(p));
const rule = id => json("spawn_rules/" + id + ".json")["minecraft:spawn_rules"];
const uc = id => "utilitycraft:" + id;

for (const [id, blocks, weight, max, cap, distance] of [
    ["bloomling", ["corrupted_grass"], 12, 3, 7],
    ["hushling", ["corrupted_grass"], 5, 1, 2, [24, 48]],
    ["cragling", ["amber_grass", "amber_shale", "banded_shale"], 12, 2, 4],
    ["riftcaller", ["amber_grass"], 4, 1, 1, [26, 64]],
]) {
    test(id + " uses its End habitat and population limits", () => {
        const mob = json("entities/mobs/" + id + ".json")["minecraft:entity"];
        const { description, conditions } = rule(id);
        assert.equal(description.identifier, mob.description.identifier);
        assert.equal(description.population_control, id === "bloomling" ? "animal" : "monster");
        assert.equal(conditions.length, id === "riftcaller" ? 1 : 2);
        const [c] = conditions;
        assert.ok(c["minecraft:spawns_on_surface"]);
        assert.deepEqual(c["minecraft:biome_filter"], { test: "has_biome_tag", value: "the_end" });
        assert.deepEqual(c["minecraft:spawns_on_block_filter"], blocks.map(uc));
        for (const block of blocks) {
            assert.equal(json("blocks/nature/" + block + ".json")["minecraft:block"].description.identifier, uc(block));
        }
        assert.equal(c["minecraft:weight"].default, weight);
        assert.equal(c["minecraft:herd"].min_size, id === "bloomling" ? 2 : 1);
        assert.equal(c["minecraft:herd"].max_size, max);
        assert.equal(c["minecraft:density_limit"].surface, cap);
        assert.deepEqual(c["minecraft:distance_filter"], distance && { min: distance[0], max: distance[1] });
        assert.deepEqual(c["minecraft:difficulty_filter"], id === "bloomling" ? undefined : { min: "easy", max: "hard" });
    });
}

test("Natural Reefling groups require a Nacre Stone shore within six blocks of water", () => {
    const [c] = rule("reefling").conditions;
    assert.equal(c["minecraft:biome_filter"].value, "the_end");
    assert.deepEqual(c["minecraft:spawns_on_block_filter"], [uc("nacre_stone")]);
    const event = uc("reefling_natural_spawn");
    assert.deepEqual(c["minecraft:herd"], { min_size: 2, max_size: 5, event });
    assert.equal(c["minecraft:weight"].default, 19);
    assert.equal(c["minecraft:density_limit"].surface, 10);
    assert.ok(json("entities/mobs/reefling.json")["minecraft:entity"].events[event]);
    let handler;
    const world = { afterEvents: { dataDrivenEntityTrigger: { subscribe(fn, options) {
        assert.deepEqual([...options.eventTypes], [event]);
        handler = fn;
    } } } };
    runInNewContext(read("scripts/features/mobs/reeflingSpawn.js").replace("export function", "function").replace(/^import .*;/, ""), { world });
    function accepts(dx, dz, fluid = "minecraft:water", floor = uc("nacre_stone")) {
        let removed = false;
        const dimension = { getBlock({ x, y, z }) {
            assert.equal(y, 62);
            return { typeId: x === dx && z === dz ? fluid : floor };
        } };
        handler({ entity: { dimension, isValid: true, typeId: uc("reefling"),
            location: { x: 0.5, y: 63, z: 0.5 }, remove() { removed = true; } } });
        return !removed;
    }
    assert.ok(accepts(0, -6));
    assert.ok(accepts(-4, 4));
    assert.ok(!accepts(6, 1));
    assert.ok(!accepts(1, 0, uc("dark_matter_liquid")));
    assert.ok(!accepts(1, 0, "minecraft:water", uc("end_sand")));
});

test("only the natural Riftcaller event checks terrain and retains normal combat initialization", () => {
    const event = rule("riftcaller").conditions[0]["minecraft:herd"].event;
    const { events } = json("entities/mobs/riftcaller.json")["minecraft:entity"];
    assert.equal(events[event].trigger, "minecraft:entity_spawned");
    assert.ok(events["minecraft:entity_spawned"].add.component_groups.includes(uc("combat")));
    assert.match(read("scripts/features/index.js"), /import "\.\/mobs\/riftcallerSpawn\.js"/);
    let handler;
    const world = { afterEvents: { dataDrivenEntityTrigger: { subscribe(fn, options) {
        assert.deepEqual([...options.eventTypes], [event]);
        handler = fn;
    } } } };
    runInNewContext(read("scripts/features/mobs/riftcallerSpawn.js").replace(/^import .*;/, ""), { world });
    function accepted(height, ceiling = false) {
        let removed = false;
        const dimension = { getBlock({ x, y, z }) {
            const floor = height(x + 8, z - 3);
            if (floor === undefined) throw Error("unloaded");
            if (y <= floor) return { typeId: uc("amber_grass") };
            return { isAir: !(ceiling && y === 53) };
        } };
        handler({ entity: { dimension, isValid: true, typeId: uc("riftcaller"),
            location: { x: -7.5, y: 51, z: 3.5 }, remove() { removed = true; } } });
        return !removed;
    }
    assert.ok(accepted(() => 50));
    assert.ok(accepted(x => x > 0 ? 51 : 50));
    assert.ok(accepted(x => Math.abs(x) <= 1 ? 50 : 0));
    assert.ok(!accepted(x => x > 0 ? 0 : 50));
    assert.ok(!accepted(x => x === 0 ? 50 : 0));
    assert.ok(!accepted(() => 50, true));
    assert.ok(!accepted(() => undefined));
});

test("Forest herds use End Dirt too and goat herds have separate altitude limits", () => {
    for (const [name, index, blocks, weight, max, cap, height] of [
        ["end_cow", 0, ["corrupted_grass", "end_dirt"], 16, 4, 7],
        ["end_pig", 0, ["corrupted_grass", "end_dirt"], 15, 4, 7],
        ["soul_goat", 0, ["soul_grass"], 18, 5, 9, { min: 86, max: 142 }],
        ["soul_goat", 1, ["amber_grass"], 9, 3, 5, { min: 76, max: 190 }],
    ]) {
        const { description, conditions } = rule(name);
        const c = conditions[index];
        assert.equal(description.population_control, "animal");
        assert.equal(c["minecraft:biome_filter"].value, "the_end");
        assert.deepEqual(c["minecraft:spawns_on_block_filter"], blocks.map(uc));
        assert.deepEqual(c["minecraft:herd"], { min_size: 2, max_size: max });
        assert.equal(c["minecraft:weight"].default, weight);
        assert.equal(c["minecraft:density_limit"].surface, cap);
        assert.deepEqual(c["minecraft:height_filter"], height);
    }
});

test("Covered terrain uses separate End rules without broadening elite habitats", () => {
    for (const [name, terrain, range] of [
        ...["prism_flare","marrowsworn","shardling"].map(id => [id, ["ossuary_ash","mineralized_bone"], [30,64]]),
        ...["end_pig","end_cow","bloomling","hushling"].map(id => [id, ["corrupted_grass"]]),
        ["cragling", ["amber_grass","amber_shale","banded_shale"]],
        ["soul_goat", ["amber_grass"], [76,190]],
    ]) {
        const rules = rule(name).conditions;
        const underground = rules.filter(r => r["minecraft:spawns_underground"]);
        assert.equal(underground.length,1);
        const [c] = underground;
        assert.equal(c["minecraft:biome_filter"].value,"the_end");
        assert.deepEqual(c["minecraft:spawns_on_block_filter"],terrain.map(uc));
        assert.ok(!c["minecraft:spawns_on_surface"]);
        assert.ok(c["minecraft:density_limit"].underground <= 4);
        assert.deepEqual(c["minecraft:height_filter"], range && {min:range[0],max:range[1]});
        const surface = rules.find(r => r["minecraft:spawns_on_surface"] &&
            r["minecraft:spawns_on_block_filter"].includes(uc(terrain[0])));
        for (const key of ["minecraft:difficulty_filter","minecraft:herd","minecraft:distance_filter"])
            assert.deepEqual(c[key],surface[key]);
    }
    for (const name of ["riftcaller","rime_colossus"]) {
        const {conditions} = rule(name);
        assert.equal(conditions.length,1);
        assert.equal(conditions[0]["minecraft:density_limit"].surface,1);
    }
});
