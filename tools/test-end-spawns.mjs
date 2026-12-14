import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";

const bp = resolve(process.env.AT_BP ?? "BP");
const read = p => readFileSync(resolve(bp, p), "utf8").replace(/^\uFEFF/, "");
const json = p => JSON.parse(read(p));
const rule = id => json("spawn_rules/" + id + ".json")["minecraft:spawn_rules"];
const uc = id => "utilitycraft:" + id;

for (const [id, blocks, weight, max, cap, distance] of [
    ["bloomling", ["corrupted_grass"], 7, 3, 5],
    ["hushling", ["corrupted_grass"], 5, 1, 2, [24, 48]],
    ["cragling", ["amber_grass", "amber_shale", "banded_shale"], 12, 2, 4],
    ["riftcaller", ["amber_grass"], 2, 1, 1, [32, 64]],
]) {
    test(id + " uses its End habitat and population limits", () => {
        const mob = json("entities/mobs/" + id + ".json")["minecraft:entity"];
        const { description, conditions } = rule(id);
        assert.equal(description.identifier, mob.description.identifier);
        assert.equal(description.population_control, id === "bloomling" ? "animal" : "monster");
        assert.equal(conditions.length, 1);
        const [c] = conditions;
        assert.ok(c["minecraft:spawns_on_surface"]);
        assert.deepEqual(c["minecraft:biome_filter"], { test: "has_biome_tag", value: "the_end" });
        assert.deepEqual(c["minecraft:spawns_on_block_filter"], blocks.map(uc));
        for (const block of blocks) {
            assert.equal(json("blocks/nature/" + block + ".json")["minecraft:block"].description.identifier, uc(block));
        }
        assert.equal(c["minecraft:weight"].default, weight);
        assert.equal(c["minecraft:herd"].min_size, 1);
        assert.equal(c["minecraft:herd"].max_size, max);
        assert.equal(c["minecraft:density_limit"].surface, cap);
        assert.deepEqual(c["minecraft:distance_filter"], distance && { min: distance[0], max: distance[1] });
        assert.deepEqual(c["minecraft:difficulty_filter"], id === "bloomling" ? undefined : { min: "easy", max: "hard" });
    });
}

test("Reefling has no natural spawn until Nacre Reefs", () => {
    for (const file of readdirSync(resolve(bp, "spawn_rules"), { recursive: true })) {
        if (file.endsWith(".json")) assert.doesNotMatch(read("spawn_rules/" + file), /utilitycraft:reefling/);
    }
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
