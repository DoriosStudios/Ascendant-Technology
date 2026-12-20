import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { syncMachineOrb } from "../BP/scripts/features/machineOrb.js";

const json = path => JSON.parse(readFileSync(path, "utf8").replace(/^\s*\/\/.*$/gm, ""));
const bones = path => json("RP/models/" + path + ".geo.json")["minecraft:geometry"][0].bones;
const routes = json("RP/ui/chest_screen.json").small_chest_screen.modifications.flatMap(m => m.value);

for (const key of ["power_beacon", "enchantment_station"]) {
    test(key + " uses the same crystal before and after selection", () => {
        const orb = bones("entity/" + key + "_orb")[0];
        assert.deepEqual(orb.cubes, bones("blocks/" + key).find(b => b.name === "crystal").cubes);
        const cube = orb.cubes[0];
        assert.deepEqual(orb.pivot, cube.origin.map((v, i) => v + cube.size[i] / 2));

        let moves = 0;
        const block = { location: { x: -12, y: 70, z: 4 }, permutation: { getState: () => true } };
        const entity = {
            typeId: "utilitycraft:" + key + "_entity",
            location: { x: -11.5, y: 70.25, z: 4.5 },
            getProperty: () => false,
            teleport(pos) { moves++; this.location = pos; },
        };
        syncMachineOrb(block, entity, false);
        syncMachineOrb(block, entity, false);
        assert.equal(moves, 1);
        assert.deepEqual(entity.location, { x: -11.5, y: 70, z: 4.5 });
    });
}

test("shared station helpers keep their title and static model", () => {
    const entity = Object.freeze({ nameTag: "legacy", getProperty: () => undefined });
    syncMachineOrb({ permutation: { getState: () => false } }, entity, true);
});

test("orb routing uses only Bedrock formatting and localizes each panel separately", () => {
    const label = json("RP/ui/power_beacon.json").power_beacon_top.controls
        .find(c => c["machine_name@chest.chest_label"])["machine_name@chest.chest_label"];
    assert.equal(label.localize, true);
    assert.equal(label.text, "$at_beacon_title");
    const languages = readdirSync("RP/texts").filter(f => f.endsWith(".lang"))
        .map(f => readFileSync("RP/texts/" + f, "utf8"));
    const tiers = ["basic", "advanced", "expert", "ultimate", "absolute", "kyarium"];
    for (const key of ["enchantment_station", ...tiers.map(t => t + "_power_beacon")]) {
        const typeId = "utilitycraft:" + key;
        const location = { x: 0, y: 70, z: 0 };
        const block = { typeId, location, permutation: { getState: () => true } };
        const station = key === "enchantment_station";
        const entity = {
            location: { x: 0.5, y: 70, z: 0.5 },
            getProperty: () => false,
            nameTag: station ? "\u200b\u2060\u2060" : "\u200b\u2060\u200b",
        };
        syncMachineOrb(block, entity, false);
        assert.match(entity.nameTag, /^(?:§[0-9a-f])+§r$/);
        const matches = routes.filter(r => r?.requires?.includes("'" + entity.nameTag + "'"));
        assert.equal(matches.length, 1);
        const [route] = matches;
        const title = "entity." + typeId + ".name";
        assert.ok(route.requires.includes("'" + title + "'"));
        assert.equal(route.$screen_content, station ? "enchantment_station.utility_panel" : "power_beacon.utility_panel");
        if (!station) assert.equal(route.$at_beacon_title, title);
        for (const lang of languages) assert.ok(lang.includes(title + "="), title);
    }
});

test("small orb collision preserves a full interaction box only while standing", () => {
    for (const key of ["power_beacon", "enchantment_station"]) {
        const def = json("BP/entities/machines/" + key + "_entity.json")["minecraft:entity"];
        for (const mode of ["initial", "full", "empty"]) {
            const components = mode === "initial" ? def.components : def.component_groups["utilitycraft:selection_" + mode];
            const size = mode === "empty" ? 0 : 1;
            assert.deepEqual(components["minecraft:collision_box"], { width: size / 10, height: size / 10 });
            assert.deepEqual(components["minecraft:custom_hit_test"].hitboxes,
                [{ pivot: [0, 0.5, 0], width: size, height: size }]);
        }
    }
});
