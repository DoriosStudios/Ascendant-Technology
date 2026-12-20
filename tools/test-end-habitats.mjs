import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const read = file => readFileSync("BP/" + file, "utf8");
test("Each ore inherits its host texture", () => {
    const atlas = JSON.parse(readFileSync("RP/textures/terrain_texture.json","utf8")).texture_data;
    for (const ore of ["niobium","aetherium"]) {
        const block = JSON.parse(read("blocks/ores/end_" + ore + "_ore.json"))["minecraft:block"];
        const rules = JSON.parse(read("features/local_" + ore + ".json"))["minecraft:ore_feature"].replace_rules;
        assert.equal(rules.length,6);
        for (const {places_block,may_replace} of rules) {
            const host = places_block.states["utilitycraft:host"];
            assert.equal(places_block.name,block.description.identifier);
            assert.deepEqual(may_replace, ["utilitycraft:" + host]);
            const perm = block.permutations.find(p => p.condition.endsWith("'" + host + "'"));
            const key = perm.components["minecraft:material_instances"]["*"].texture;
            const image = readFileSync("RP/" + atlas[key].textures + ".png");
            assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [16,16]);
        }
    }
});

test("Retired nest blocks restore normal terrain without generating residents", () => {
    let component;
    const registry = { blockComponent(id, hooks) {
        assert.equal(id, "utilitycraft:restore_end_terrain");
        component = hooks;
    }};
    runInNewContext(read("scripts/features/blocks/restoreEndTerrain.js").replace(/^import .*;$/gm, ""),
        { DoriosLib: { registry } });
    for (const [region, surface] of Object.entries({
        amber:"amber_grass", corrupted:"corrupted_grass", soul:"soul_grass",
        nacre:"nacre_stone", ossuary:"ossuary_ash",
    })) {
        const legacy = JSON.parse(read("blocks/nature/"+region+"_nest.json"))["minecraft:block"];
        assert.equal(legacy.description.menu_category.category,"none");
        assert.equal(legacy.components["minecraft:tick"].looping,false);
        assert.ok(legacy.components["utilitycraft:restore_end_terrain"]);
        const block = { typeId:legacy.description.identifier, setType(type) { this.typeId = type; }};
        component.onTick({block});
        assert.equal(block.typeId,"utilitycraft:"+surface);
        const terrain = read("blocks/nature/"+surface+".json");
        assert.doesNotMatch(terrain,/minecraft:tick|utilitycraft:(end_habitat|habitat)/);
    }
    assert.doesNotMatch(read("scripts/features/index.js"), /endWildlife/);
    assert.match(read("scripts/features/index.js"), /mobs\/fallen.js/);
    assert.match(read("scripts/features/index.js"), /mobs\/ascentRisk.js/);
});
