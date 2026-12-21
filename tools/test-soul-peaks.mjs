import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => JSON.parse(readFileSync(file, "utf8"));
const feature = name => Object.values(read("BP/features/soul_peaks_" + name + ".json"))[1];

// Evaluate the arithmetic used by the world generation features.
function expression(code) {
    assert.match(code, /^[\d .;,()?:+*/%<>=!&|_a-z-]+$/);
    for (const token of code.match(/[a-z_][a-z_0-9.]*/g) ?? []) {
        assert.match(token, /^(return|math\.(floor|sqrt|mod|abs|clamp|sin|cos|min|max|random|random_integer)|q\.heightmap|v\.(world[xyz]|at_(sp|end|pd)_[a-z_]+))$/);
    }
    const evaluate = Function("v", "math", "q", '"use strict"; ' + (code.includes("return") ? code : "return " + code));
    const math = {
        random: (a, b) => a,
        random_integer: (a, b) => Math.floor((a + b) / 2),
        floor: Math.floor, sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max,
        clamp: (a, lo, hi) => Math.min(hi, Math.max(lo, a)), mod: (a, b) => a % b,
        sin: a => Math.sin(a * Math.PI / 180), cos: a => Math.cos(a * Math.PI / 180),
    };
    return (v, height = 0) => evaluate(v, math, { heightmap: () => height });
}

const profile = expression(feature("prepare").distribution.iterations);
const rule = read("BP/feature_rules/soul_peaks_rule.json")["minecraft:feature_rules"];
const activate = expression(rule.distribution.y);
const count = name => expression(feature(name).distribution.iterations);
const gates = feature("surface").features.map(id => count(id.replace("utilitycraft:soul_peaks_", "")));
const inside = count("gate");
const pocketY = expression(feature("pocket").distribution.y);
const layerY = expression(feature("ice_layers").distribution.y);
const layers = count("ice_layers"), pocket = count("pocket"), mantle = count("mantle");

test("Soul Peaks route every column to one surface and keep liquid below solid ice", () => {
    for (const cell of [-5, -3, 3, 5]) {
        let ice = 0, grass = 0, frost = 0, cores = 0;
        const levels = new Set();
        for (let x = -320; x < 320; x += 4) for (let z = -124; z < 128; z += 4) {
            const v = { worldx: cell * 768 + 384 + x, worldz: 128 + z, worldy: 0 };
            if (!inside(v)) continue;
            profile(v);
            assert.ok(v.at_sp_target >= 58 && v.at_sp_target <= 130);
            assert.ok(v.at_sp_target - v.at_sp_base >= 3);
            assert.ok(mantle(v) <= 4);
            assert.equal(gates.filter(gate => gate(v)).length, 1);
            if (v.at_sp_ice) {
                ice++;
                levels.add(v.at_sp_target);
                const thickness = layers(v);
                const first = pocket(v) ? -2 : -3;
                assert.equal(thickness, 1 - first + v.at_sp_tip);
                for (let offset = first; offset <= v.at_sp_tip; offset++) {
                    v.worldy = v.at_sp_target + layerY(v);
                    assert.equal(v.worldy, v.at_sp_target + offset);
                }
                if (pocket(v)) {
                    cores++;
                    assert.ok(v.at_sp_target >= 113);
                    assert.equal(v.worldy + pocketY(v), v.at_sp_target - 3);
                } else assert.equal(v.at_sp_tip, 0);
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
    assert.deepEqual(feature("glacier").features, ["utilitycraft:soul_peaks_ice_layers", "utilitycraft:soul_peaks_pocket"]);
    const selector = feature("ice_layers").places_feature.split(":")[1];
    const { features } = read("BP/features/" + selector + ".json")["minecraft:weighted_random_feature"];
    assert.deepEqual(features.map(([, weight]) => weight), [6, 3, 1]);
    features.forEach(([id], index) => {
        const variant = feature(id.split("utilitycraft:soul_peaks_")[1]);
        const block = variant.places_block;
        assert.equal(block.name ?? block, ice.description.identifier);
        assert.equal(block.states?.["utilitycraft:ice_variant"] ?? 0, index);
        assert.ok(variant.may_replace.includes("minecraft:air"));
        assert.ok(variant.may_replace.includes("utilitycraft:end_sand"));
    });
});

test("The same relief spans void, island edges and chunk boundaries", () => {
    const fill = feature("fill");
    assert.equal(feature("chunk").places_feature, "utilitycraft:soul_peaks_column");
    assert.equal(feature("chunk").distribution.y, 0);
    const column = feature("column");
    assert.deepEqual([column.distribution.x, column.distribution.y, column.distribution.z], [0, 0, 0]);
    assert.equal(column.places_feature, "utilitycraft:soul_peaks_gate");
    assert.equal(feature("gate").places_feature, "utilitycraft:soul_peaks_prepare");
    assert.equal(feature("prepare").places_feature, "utilitycraft:soul_peaks_build");
    assert.deepEqual(feature("build").features, ["utilitycraft:soul_peaks_raise", "utilitycraft:soul_peaks_finish_column"]);
    assert.ok(fill.may_replace.includes("minecraft:air"));
    assert.equal(fill.may_attach_to, undefined);
    const raise = count("raise"), start = expression(feature("prepare").distribution.y);
    const lift = expression(feature("raise").distribution.y);
    const finish = expression(feature("finish").distribution.y);
    // The pairs containing (1152, -1408) and (384, 2432) now host Ossuaries.
    for (const [cx, cz] of [[4224,128], [-1920,128], [1152,-1920], [384,2944]]) {
        const heights = new Map();
        let edges = 0, obstructions = 0, cliffs = 0, tips = 0;
        for (let x = -288; x < 288; x++) for (let z = -128; z < 128; z++) {
            const v = { worldx: cx + x, worldz: cz + z, worldy: 0 };
            if (!inside(v)) continue;
            const chunk = { worldx: Math.floor(v.worldx / 16) * 16, worldz: Math.floor(v.worldz / 16) * 16 };
            activate(chunk);
            assert.ok(chunk.at_sp_active);
            profile(v);
            const { at_sp_base: base, at_sp_target: y } = v;
            if (v.at_sp_shore >= 27) assert.ok(base + 1 <= 43);
            if (v.at_sp_shore < 1) assert.ok(y - base <= 10);
            if (base + 1 < 10) tips++;
            const raised = { ...v };
            profile(raised, x < 0 ? 68 : 0);
            assert.equal(raised.at_sp_target, x < 0 ? Math.max(68, y) : y);
            if (v.at_sp_shore >= 27) assert.equal(raised.at_sp_base, base);
            assert.ok(raised.at_sp_base >= base && raised.at_sp_base <= raised.at_sp_target - 3);
            assert.ok(base > 0 && base < y);
            v.worldy = start(v);
            const steps = raise(v);
            // Bedrock exposes the last position in worldy, but offsets still use the scatter origin.
            const origin = v.worldy;
            for (let step = 1; step <= steps; step++) {
                v.worldy = origin + lift(v);
                assert.equal(v.worldy, base + step);
            }
            assert.equal(v.worldy, y);
            assert.equal(v.worldy + finish(v), y);
            const top = y + (v.at_sp_core ? layers(v) - 3 : 0);
            const key = (x + 288) * 256 + z + 128;
            for (const neighbor of [heights.get(key - 256), heights.get(key - 1)]) {
                if (!neighbor) continue;
                edges++;
                const rise = Math.abs(neighbor.y - y);
                const rim = Math.min(neighbor.shore, v.at_sp_shore) < 14;
                assert.ok(rise <= (rim ? 4 : 2));
                if (rim && rise >= 2) cliffs++;
                if (Math.abs(neighbor.top - top) > 1) obstructions++;
            }
            heights.set(key, { y, top, shore: v.at_sp_shore });
        }
        assert.ok(tips > 200 && cliffs > 1000);
        const xs = [...heights.keys()].map(key => key >> 8);
        const zs = [...heights.keys()].map(key => key & 255);
        assert.ok(Math.max(...xs) - Math.min(...xs) < 576);
        assert.ok(Math.max(...zs) - Math.min(...zs) > 175);
        assert.ok(heights.size > 49000 && obstructions / edges < 0.15);
        const stack = [288 * 256 + 128];
        while (stack.length) {
            const key = stack.pop();
            if (heights.delete(key)) stack.push(key - 256, key + 256, key - 1, key + 1);
        }
        assert.equal(heights.size, 0, "one connected island");
    }
});

test("Chorus cleanup and vein attempts stay relative to their original scatter positions", () => {
    const clean = count("chorus_cleanup"), next = expression(feature("chorus_cleanup").distribution.y);
    for (const origin of [60, 72, 74]) {
        const v = { worldy: origin, at_sp_target: 72, at_sp_top: 78 };
        const steps = clean(v);
        assert.equal(steps, 6);
        for (let i = 1; i <= steps; i++) {
            v.worldy = origin + next(v);
            assert.equal(v.worldy, 72 + i);
        }
    }
    const veins = feature("niobium_veins").distribution;
    const origin = { worldx: -17, worldz: 143, worldy: 123 };
    const v = { ...origin, at_sp_chunk_x: -32, at_sp_chunk_z: 128 };
    const attempts = count("niobium_veins")(v);
    assert.equal(attempts, 3);
    const axes = [...veins.coordinate_eval_order].map(axis => ["world" + axis, expression(veins[axis])]);
    for (let i = 0; i < attempts; i++) {
        for (const [key, offset] of axes) v[key] = origin[key] + offset(v);
        assert.deepEqual([v.worldx, v.worldy, v.worldz], [-25, 108, 135]);
    }
});

test("Soul Peaks respect the central exclusion and alternating forest cells", () => {
    for (const [worldx,worldz] of [[1152,128],[1920,128],[384,384],[3072,576]]) {
        const v = { worldx, worldz };
        activate(v);
        assert.equal(v.at_sp_active, false);
    }
});

test("Restored columns follow the same profile with a ceiling below End City structures", () => {
    const tree = count("dead_tree_scatter"), ore = count("dense_niobium");
    for (const worldy of [0, 130, 87, 72]) {
        const v = { worldx: 4280, worldz: 1141, worldy };
        assert.ok(inside(v));
        profile(v);
        assert.ok(v.at_sp_base > 0);
        const slope = worldy ? 72 + 0.82 * v.at_sp_shore : 58 + 0.73 * (v.at_sp_shore + Math.min(14, v.at_sp_shore));
        assert.equal(v.at_sp_target, Math.floor(Math.min(worldy || 130, slope, v.at_sp_ridge)));
        assert.equal(v.at_sp_repair, worldy !== 0);
        if (!worldy) {
            assert.equal(tree(v), 1);
            assert.equal(ore({ ...v, at_sp_dense_column: 12, at_sp_index: 12 }), 1);
        } else {
            assert.equal(tree(v), 0);
            assert.equal(ore(v), 0);
        }
    }
});
