import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.env.AT_BP ?? "BP";
const read = file => JSON.parse(readFileSync(resolve(root, file), "utf8"));
const rule = read("feature_rules/amber_cliffs_region_rule.json")["minecraft:feature_rules"];
function feature(id, type) {
    const obj = read("features/" + id.split(":")[1] + ".json")["minecraft:" + type + "_feature"];
    assert.equal(obj.description.identifier, id);
    return obj;
}

// Interpret only the arithmetic and conditional subset used by these placement files.
function expression(source) {
    const code = String(source);
    assert.match(code, /^[\d .;,()?:+*/%<>=!&|_a-z-]+$/);
    for (const token of code.match(/[a-z_][a-z_0-9.]*/g) ?? []) {
        assert.match(token, /^(return|math\.(floor|mod|abs)|q\.heightmap|v\.(world[xz]|at_ac_[a-z_]+))$/);
    }
    const fn = Function("v", "math", "q", '"use strict"; ' + (code.includes("return") ? code : "return " + code));
    const math = { floor: Math.floor, abs: Math.abs, mod: (x, y) => x % y };
    return (v, heightmap) => fn(v, math, { heightmap });
}

const layout = feature(rule.description.places_feature, "scatter");
const clearance = feature(layout.places_feature, "scatter");
const group = feature(clearance.places_feature, "aggregate");
const gates = group.features.map(id => {
    const gate = feature(id, "scatter");
    const structure = feature(gate.places_feature, "structure_template");
    const name = structure.structure_name.split(":")[1];
    assert.ok(existsSync(resolve(root, "structures/utilitycraft/" + name + ".mcstructure")));
    assert.deepEqual(structure.constraints.block_intersection.block_allowlist, ["minecraft:air"]);
    return { name, active: expression(gate.distribution.iterations) };
});
const setup = expression(rule.distribution.y);
const inside = expression(layout.distribution.iterations);
const choose = expression(layout.distribution.y);
const clear = expression(clearance.distribution.iterations);

function sample(x, z, height = () => 0) {
    const v = { worldx: x, worldz: z };
    const base = setup(v);
    if (!inside(v)) return;
    const y = base + choose(v);
    if (!clear(v, height)) return;
    const selected = gates.filter(g => g.active(v));
    assert.equal(selected.length, 1);
    return { x, y, z, type: selected[0].name };
}

function region(col, row) {
    const slots = [];
    for (let x = col * 768 - 384; x < col * 768 + 384; x += 16) {
        for (let z = row * 256; z < row * 256 + 256; z += 16) {
            const slot = sample(x, z);
            if (slot) slots.push(slot);
        }
    }
    return slots;
}

test("End regions occupy the plains-side margin on both sides of zero", () => {
    assert.equal(rule.conditions["minecraft:biome_filter"][0].value, "the_end");
    for (let c = -5; c <= 5; c++) for (let r = -12; r <= 12; r++) {
        const slots = region(c, r);
        if (Math.hypot(c * 768, r * 256 + 128) <= 1500) {
            assert.equal(slots.length, 0);
            continue;
        }
        assert.equal(slots.length, 9);
        assert.equal(slots.filter(p => p.type === "amber_cliffs_arch").length, 1);
        assert.equal(new Set(slots.map(p => p.type)).size, 5);
        for (const p of slots) {
            assert.ok(p.y >= 43 && p.y <= 55);
            const side = (c + r) % 2 === 0 ? 1 : -1;
            for (const x of [p.x, p.x + 30]) {
                const distance = side * (x - c * 768);
                assert.ok(distance >= 0 && distance < 104);
                for (const z of [p.z, p.z + 30]) assert.ok(Math.hypot(x, z) > 1400);
            }
            assert.equal(Math.floor(p.z / 256), r);
            assert.equal(Math.floor((p.z + 30) / 256), r);
            assert.ok(slots.some(q => p !== q && Math.hypot(p.x-q.x, p.z-q.z) <= 36));
            for (const q of slots) if (p !== q) {
                assert.ok(Math.max(Math.abs(p.x-q.x), Math.abs(p.z-q.z)) >= 32);
            }
        }
    }
});

test("An occupied probe skips only its own formation, regardless of chunk order", () => {
    const slots = region(-3, 2);
    for (const p of slots) {
        for (const dx of [0, 15, 30]) for (const dz of [0, 15, 30]) {
            const height = (x, z) => x === p.x + dx && z === p.z + dz ? 64 : 0;
            const result = [...slots].reverse().map(q => sample(q.x, q.z, height)).filter(Boolean);
            assert.deepEqual(result.reverse(), slots.filter(q => q !== p));
        }
    }
});
