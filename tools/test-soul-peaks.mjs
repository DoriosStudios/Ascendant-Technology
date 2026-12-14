import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => JSON.parse(readFileSync(file, "utf8"));
const feature = name => Object.values(read("BP/features/soul_peaks_" + name + ".json"))[1];

// Evaluate the arithmetic used by the world generation features.
function expression(code) {
    assert.match(code, /^[\d .;,()?:+*/%<>=!&|_a-z-]+$/);
    for (const token of code.match(/[a-z_][a-z_0-9.]*/g) ?? []) {
        assert.match(token, /^(return|math\.(floor|sqrt|mod|abs|clamp|sin|cos|min|max)|q\.heightmap|v\.(world[xyz]|at_(sp|end)_[a-z_]+))$/);
    }
    const evaluate = Function("v", "math", "q", '"use strict"; ' + (code.includes("return") ? code : "return " + code));
    const math = {
        floor: Math.floor, sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max,
        clamp: (a, lo, hi) => Math.min(hi, Math.max(lo, a)), mod: (a, b) => a % b,
        sin: a => Math.sin(a * Math.PI / 180), cos: a => Math.cos(a * Math.PI / 180),
    };
    return (v, height = 0) => evaluate(v, math, { heightmap: () => height });
}

const column = expression(feature("chunk").distribution.y);
const profile = expression(feature("prepare").distribution.iterations);
const rule = read("BP/feature_rules/soul_peaks_rule.json")["minecraft:feature_rules"];
const activate = expression(rule.distribution.y);
const count = name => expression(feature(name).distribution.iterations);
const gates = feature("surface").features.map(id => count(id.replace("utilitycraft:soul_peaks_", "")));
const inside = count("gate");
const pocketY = expression(feature("pocket").distribution.y);
const finY = expression(feature("fins").distribution.y);
const layers = count("ice_layers"), pocket = count("pocket"), mantle = count("mantle");

test("Soul Peaks route every column to one surface and keep liquid below solid ice", () => {
    for (const cell of [-5, -3, 3, 5]) {
        let ice = 0, grass = 0, frost = 0, cores = 0;
        const levels = new Set();
        for (let x = -320; x < 320; x += 4) for (let z = -124; z < 128; z += 4) {
            const v = { worldx: cell * 768 + 384 + x, worldz: 128 + z, worldy: 0 };
            column(v);
            if (!inside(v)) continue;
            profile(v);
            assert.ok(v.at_sp_target >= 72 && v.at_sp_target <= 130);
            assert.ok(v.at_sp_target - v.at_sp_base >= 7);
            assert.ok(mantle(v) <= 4);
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

test("The same relief spans void, island edges and chunk boundaries", () => {
    const fill = feature("fill");
    assert.equal(feature("gate").places_feature, "utilitycraft:soul_peaks_prepare");
    assert.equal(feature("prepare").places_feature, "utilitycraft:soul_peaks_build");
    assert.deepEqual(feature("build").features, ["utilitycraft:soul_peaks_raise", "utilitycraft:soul_peaks_finish_column"]);
    assert.ok(fill.may_replace.includes("minecraft:air"));
    assert.equal(fill.may_attach_to, undefined);
    const raise = count("raise"), start = expression(feature("prepare").distribution.y);
    const lift = expression(feature("raise").distribution.y);
    const finish = expression(feature("finish").distribution.y);
    const fins = count("fins");
    for (const [cx, cz] of [[4224,128], [-1920,128], [1152,-1408], [384,2432]]) {
        const heights = new Map();
        let edges = 0, obstructions = 0;
        for (let x = -240; x < 240; x++) for (let z = -112; z < 112; z++) {
            const v = { worldx: cx + x, worldz: cz + z, worldy: 0 };
            column(v);
            if (!inside(v)) continue;
            const chunk = { worldx: Math.floor(v.worldx / 16) * 16, worldz: Math.floor(v.worldz / 16) * 16 };
            activate(chunk);
            assert.ok(chunk.at_sp_active);
            profile(v);
            const { at_sp_base: base, at_sp_target: y } = v;
            const raised = { ...v };
            profile(raised, x < 0 ? 68 : 0);
            assert.equal(raised.at_sp_target, y);
            assert.equal(raised.at_sp_base, base);
            assert.ok(base > 0 && base < y);
            v.worldy = start(v);
            const steps = raise(v);
            assert.equal(v.worldy + lift(v), base + 1);
            v.at_sp_step = steps - 1;
            assert.equal(v.worldy + lift(v), y);
            assert.equal(v.worldy + finish(v), y);
            const top = y + fins(v);
            const key = (x + 240) * 256 + z + 112;
            for (const neighbor of [heights.get(key - 256), heights.get(key - 1)]) {
                if (!neighbor) continue;
                edges++;
                assert.ok(Math.abs(neighbor.y - y) <= 1);
                if (Math.abs(neighbor.top - top) > 1) obstructions++;
            }
            heights.set(key, { y, top });
        }
        assert.ok(heights.size > 50000 && obstructions / edges < 0.005);
        const stack = [240 * 256 + 112];
        while (stack.length) {
            const key = stack.pop();
            if (heights.delete(key)) stack.push(key - 256, key + 256, key - 1, key + 1);
        }
        assert.equal(heights.size, 0, "one connected island");
    }
});

test("Soul Peaks respect the central exclusion and alternating forest cells", () => {
    for (const [worldx,worldz] of [[1152,128],[1920,128],[384,384],[3072,576]]) {
        const v = { worldx, worldz };
        activate(v);
        assert.equal(v.at_sp_active, false);
    }
});
