import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => JSON.parse(readFileSync(file, "utf8"));
const feature = name => Object.values(read("BP/features/soul_peaks_" + name + ".json"))[1];

// Evaluate the arithmetic used after the support search with a known footing.
function expression(code) {
    assert.match(code, /^[\d .;,()?:+*/%<>=!&|_a-z-]+$/);
    for (const token of code.match(/[a-z_][a-z_0-9.]*/g) ?? []) {
        assert.match(token, /^(return|math\.(floor|mod|abs|clamp|sin|cos|min|max)|q\.heightmap|v\.(world[xyz]|at_(sp|end)_[a-z_]+))$/);
    }
    const evaluate = Function("v", "math", "q", '"use strict"; ' + (code.includes("return") ? code : "return " + code));
    const math = {
        floor: Math.floor, abs: Math.abs, min: Math.min, max: Math.max,
        clamp: (a, lo, hi) => Math.min(hi, Math.max(lo, a)), mod: (a, b) => a % b,
        sin: a => Math.sin(a * Math.PI / 180), cos: a => Math.cos(a * Math.PI / 180),
    };
    return v => evaluate(v, math, { heightmap: () => v.worldy });
}

const column = expression(feature("chunk").distribution.y);
const prepare = feature("prepare").distribution.iterations;
const profile = expression(prepare.slice(prepare.indexOf("v.at_sp_footing =")));
const count = name => expression(feature(name).distribution.iterations);
const gates = feature("surface").features.map(id => count(id.replace("utilitycraft:soul_peaks_", "")));
const pocketY = expression(feature("pocket").distribution.y);
const finY = expression(feature("fins").distribution.y);
const layers = count("ice_layers"), pocket = count("pocket"), mantle = count("mantle");

test("Soul Peaks route every column to one surface and keep liquid below solid ice", () => {
    for (const cell of [-5, -3, 3, 5]) {
        let ice = 0, grass = 0, frost = 0, cores = 0;
        const levels = new Set();
        for (let x = -320; x < 320; x += 4) for (let z = -124; z < 128; z += 4) {
            const v = { worldx: cell * 768 + 384 + x, worldz: 128 + z, worldy: 65, at_sp_base: 64, at_sp_run: 12 };
            if (!column(v)) continue;
            profile(v);
            assert.ok(v.at_sp_target > 64 && v.at_sp_target <= 139);
            assert.equal(gates.filter(gate => gate(v)).length, 1);
            if (v.at_sp_ice) {
                ice++;
                levels.add(v.at_sp_target);
                if (pocket(v)) {
                    cores++;
                    assert.ok(v.at_sp_target >= 113);
                    assert.equal(layers(v), 3);
                    // A sequence can pass the preceding layer's position to its next feature.
                    for (const offset of [0, -1, -2]) {
                        const origin = { ...v, worldy: v.at_sp_target + offset, at_sp_tip: 0 };
                        assert.equal(origin.worldy + pocketY(origin), v.at_sp_target - 3);
                        assert.equal(origin.worldy + finY(origin), v.at_sp_target + 1);
                    }
                }
            } else if (v.at_sp_frost) frost++;
            else grass++;
            v.at_sp_run = 0;
            profile(v);
            assert.equal(v.at_sp_target, 65);
            assert.ok(!v.at_sp_ice && !v.at_sp_frost && !pocket(v));
            assert.equal(mantle(v), 0);
        }
        assert.ok(ice > 0 && grass > ice && frost > 0 && cores > 0);
        assert.ok(levels.size > 20);
    }
});

test("Frosted banks retain the Pitch Lizard habitat and support Frostbells", () => {
    const bank = feature("riverbank").places_block;
    const spawns = read("BP/spawn_rules/pitch_lizard.json")["minecraft:spawn_rules"];
    assert.ok(spawns.conditions.some(c => c["minecraft:spawns_on_block_filter"].includes(bank)));
    assert.ok(feature("frostbell").may_attach_to.bottom.includes(bank));
    const ice = read("BP/blocks/nature/dark_matter_ice.json")["minecraft:block"];
    const rim = feature("rime").places_block;
    assert.equal(rim.name, ice.description.identifier);
    assert.ok(ice.description.states["utilitycraft:frosted"].includes(rim.states["utilitycraft:frosted"]));
});

test("Glacier layers and fins select one texture per ice state", () => {
    const atlas = read("RP/textures/terrain_texture.json").texture_data;
    const ice = read("BP/blocks/nature/dark_matter_ice.json")["minecraft:block"];
    const paths = [ice, ...ice.permutations].map(({ components }) => {
        const key = components["minecraft:material_instances"]["*"].texture;
        const path = atlas[key].textures;
        assert.equal(typeof path, "string");
        readFileSync("RP/" + path + ".png");
        return path;
    });
    assert.equal(new Set(paths).size, 4);
    for (const route of ["ice_layers", "fins"]) {
        const selector = feature(route).places_feature.split(":")[1];
        const { features } = read("BP/features/" + selector + ".json")["minecraft:weighted_random_feature"];
        assert.deepEqual(features.map(([, weight]) => weight), [6, 3, 1]);
        features.forEach(([id], index) => {
            const block = feature(id.split("utilitycraft:soul_peaks_")[1]).places_block;
            assert.equal(block.name ?? block, ice.description.identifier);
            assert.equal(block.states?.["utilitycraft:ice_variant"] ?? 0, index);
        });
    }
});
