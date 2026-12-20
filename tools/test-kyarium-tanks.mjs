import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { ABSOLUTE_TANK_CAPACITY, KYARIUM_TANK_CAPACITY, TANK_BUFFER, splitTankAmount } from "../BP/scripts/config/resources/tanks.js";

const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));
const atlas = json("RP/textures/terrain_texture.json").texture_data;

test("Kyarium reserve preserves millibuckets at both transfer boundaries", () => {
    assert.equal(KYARIUM_TANK_CAPACITY, 128 * ABSOLUTE_TANK_CAPACITY);
    const limit = KYARIUM_TANK_CAPACITY - TANK_BUFFER;
    for (const boundary of [0, TANK_BUFFER / 2, TANK_BUFFER, limit + TANK_BUFFER / 2, KYARIUM_TANK_CAPACITY]) {
        for (const delta of [-1, 0, 1]) {
            const total = boundary + delta;
            if (total < 0 || total > KYARIUM_TANK_CAPACITY) continue;
            const { reserve, buffer } = splitTankAmount(total);
            assert.equal(reserve + buffer, total);
            assert.ok(reserve >= 0 && reserve <= limit);
            assert.ok(buffer >= 0 && buffer <= 1e9);
            assert.equal(buffer === 0, total === 0);
            assert.equal(buffer === TANK_BUFFER, total === KYARIUM_TANK_CAPACITY);
        }
    }
});

for (const resource of ["fluid", "gas"]) {
    test(`Kyarium ${resource} tank preserves windows and upgrades its Absolute counterpart`, () => {
        const name = `kyarium_${resource}_tank`;
        const block = tier => json(`BP/blocks/storage/${tier}_${resource}_tank.json`)["minecraft:block"];
        const machine = block("kyarium");
        assert.deepEqual(machine.components["ascendant:resource_tank"], {tier: "kyarium", resource});
        const image = b => {
            const id = b.components["minecraft:material_instances"]["*"].texture;
            return PNG.sync.read(readFileSync("RP/" + atlas[id].textures + ".png"));
        };
        const old = image(block("absolute")), current = image(machine);
        assert.equal(current.width, old.width);
        assert.equal(current.height, old.height);
        assert.notDeepEqual(current.data, old.data);
        for (let i = 3; i < old.data.length; i += 4) assert.equal(current.data[i], old.data[i]);
        const recipe = json(`BP/recipes/blocks/storage/${name}.json`)["minecraft:recipe_shaped"];
        assert.equal(recipe.result.item, machine.description.identifier);
        const pattern = [...recipe.pattern.join("")].map(c => recipe.key[c].item.split(":")[1]);
        assert.equal(pattern[4], "absolute_" + resource + "_tank");
        assert.ok(read("BP/scripts/config/recipes/crafter.js").includes(`"${pattern.join(",")}": { output: "utilitycraft:${name}"`));
    });
}
