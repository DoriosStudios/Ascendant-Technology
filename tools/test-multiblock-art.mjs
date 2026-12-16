import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const rp = resolve(process.env.AT_RP ?? "RP");
const bp = resolve(process.env.AT_BP ?? "BP");
const atlas = readFileSync(resolve(rp, "textures/terrain_texture.json"), "utf8");

for (const name of ["mob_chamber_controller", "mob_chamber_core", "essence_module", "fluid_crystallizer"]) {
    test(`${name} uses its own 16px multiblock textures on all six faces`, () => {
        const folder = name === "fluid_crystallizer" ? name : "mob_chamber";
        const path = resolve(bp, "blocks/multiblock", folder, name + ".json");
        const block = JSON.parse(readFileSync(path, "utf8"))["minecraft:block"];
        const materials = block.components["minecraft:material_instances"];
        const paths = new Set();
        for (const face of ["north", "south", "east", "west", "up", "down"]) {
            const { texture } = materials[face] ?? materials["*"];
            assert.ok(texture.startsWith("utilitycraft_" + name + "_"), face);
            const match = atlas.match(new RegExp('"' + texture + '"\\s*:\\s*\\{\\s*"textures"\\s*:\\s*"([^"]+)"'));
            assert.ok(match, texture);
            const file = readFileSync(resolve(rp, match[1] + ".png"));
            assert.deepEqual([file.readUInt32BE(16), file.readUInt32BE(20)], [16, 16]);
            paths.add(match[1]);
        }
        assert.equal(paths.size, 4);
    });
}
