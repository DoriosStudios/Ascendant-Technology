import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
        assert.match(entity.nameTag, /^[\u200b\u2060]+$/);
        const panels = routes.filter(r => r?.requires?.includes("'" + entity.nameTag + "'"));
        assert.deepEqual(panels.map(r => r.$screen_content), [key + ".utility_panel"]);
    });
}

test("shared station helpers keep their title and static model", () => {
    const entity = Object.freeze({ nameTag: "legacy", getProperty: () => undefined });
    syncMachineOrb({ permutation: { getState: () => false } }, entity, true);
});
