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
        assert.match(token, /^(return|math\.(floor|mod|abs)|q\.heightmap|v\.(world[xyz]|at_ac_[a-z_]+))$/);
    }
    const fn = Function("v", "math", "q", '"use strict"; ' + (code.includes("return") ? code : "return " + code));
    const math = { floor: Math.floor, abs: Math.abs, mod: (x, y) => x % y };
    return (v, heightmap) => fn(v, math, { heightmap });
}

const layout = feature(rule.description.places_feature, "scatter");
const clearance = feature(layout.places_feature, "scatter");
const island = feature(clearance.places_feature, "sequence");
assert.equal(island.features[1], "utilitycraft:amber_ores");
const group = feature(island.features[0], "aggregate");
const gates = group.features.map(id => {
    const gate = feature(id, "scatter");
    const structure = feature(gate.places_feature, "structure_template");
    const name = structure.structure_name.split(":")[1];
    assert.ok(existsSync(resolve(root, "structures/utilitycraft/" + name + ".mcstructure")));
    assert.equal(structure.rotate_around_center, true);
    assert.deepEqual(structure.constraints.block_intersection.block_allowlist, ["minecraft:air"]);
    return { name, active: expression(gate.distribution.iterations) };
});
const setup = expression(rule.distribution.y);
const inside = expression(layout.distribution.iterations);
const choose = expression(layout.distribution.y);
const shiftX = expression(clearance.distribution.x);
const shiftZ = expression(clearance.distribution.z);
const clear = expression(clearance.distribution.iterations);

function sample(x, z, height = () => 0) {
    const v = { worldx: x, worldz: z };
    const base = setup(v);
    if (!inside(v)) return;
    const y = base + choose(v);
    v.worldy = y;
    if (!clear(v, height)) return;
    const selected = gates.filter(g => g.active(v));
    assert.equal(selected.length, 1);
    const type = selected[0].name;
    const radius = type.endsWith("_mother") ? 23 : type.endsWith("_platform") ? 6 : 15;
    const dx = shiftX(v), dz = shiftZ(v);
    assert.equal(v.at_ac_radius, radius);
    assert.ok(Math.max(Math.abs(dx - 8), Math.abs(dz - 8)) <= (radius === 6 ? 9 : 1));
    // A rotated template takes its center as the anchor. Return its minimum corner for bounds checks.
    return { x: x + dx - radius, y, z: z + dz - radius, type, radius, originX: x, originZ: z };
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

test("Amber routes span both heights and stay inside the forest-side margin", () => {
    const counts = new Set(), variants = new Set();
    assert.equal(rule.conditions["minecraft:biome_filter"][0].value, "the_end");
    for (let c = -25; c <= 25; c++) for (let r = -30; r <= 30; r++) {
        const slots = region(c, r);
        if (Math.hypot(c * 768, r * 256 + 128) <= 1500) {
            assert.equal(slots.length, 0);
            continue;
        }
        const plateau = slots.filter(p => p.type.includes("_plateau_")).sort((a,b) => a.z - b.z);
        if (plateau.length) {
            const [north, south] = plateau;
            assert.equal(plateau.length, 2);
            assert.ok(north.type.endsWith("north_mother") && south.type.endsWith("south_mother"));
            assert.deepEqual([north.x, north.y, north.z + 47], [south.x, south.y, south.z]);
        }
        assert.equal(slots.length, plateau.length ? 18 : 19);
        for (const slot of slots) variants.add(slot.type);
        const mothers = slots.filter(p => p.radius === 23);
        counts.add(mothers.length);
        assert.equal(slots.filter(p => p.radius === 6).length, plateau.length ? 10 : 11);
        assert.ok(new Set(slots.map(p => p.type)).size >= 6);
        const surface = p => p.y + (p.radius === 23 ? 16 : p.radius === 6 ? 7 : 10);
        const levels = slots.map(surface);
        assert.equal(Math.max(...levels) - Math.min(...levels), 40);
        const side = (c + r) % 2 === 0 ? 1 : -1;
        for (const p of slots) {
            assert.ok(p.y >= 35 && p.y <= 106);
            if (p.radius === 23) assert.equal((p.originX + 8 - c * 768) * side, 56);
            for (const x of [p.x, p.x + 2 * p.radius]) {
                const distance = side * (x - c * 768);
                assert.ok(distance >= 0 && distance < 104);
                for (const z of [p.z, p.z + 2 * p.radius]) {
                    assert.ok(Math.hypot(x, z) > 1400);
                    assert.equal(Math.floor(z / 256), r);
                }
            }
            for (const q of slots) if (p !== q) {
                const gap = Math.max(Math.abs(p.x + p.radius - q.x - q.radius), Math.abs(p.z + p.radius - q.z - q.radius));
                assert.ok(gap > p.radius + q.radius);
            }
        }
        // Check connected candidate routes, not player physics.
        // Account for the different widths of landing areas and compare surface levels.
        const reached = new Set([slots[0]]);
        for (const p of reached) for (const q of slots) {
            const distance = Math.hypot(p.x + p.radius - q.x - q.radius, p.z + p.radius - q.z - q.radius);
            const joined = plateau.includes(p) && plateau.includes(q);
            if (joined || (distance <= p.radius + q.radius + 18 && Math.abs(surface(p) - surface(q)) <= 18)) reached.add(q);
        }
        assert.equal(reached.size, slots.length);
    }
    assert.deepEqual(counts, new Set([1, 2]));
    assert.deepEqual(variants, new Set(gates.map(gate => gate.name)));
});

test("Low terrain leaves room under islands while close terrain blocks placement", () => {
    for (const p of region(5, 0)) {
        assert.deepEqual(sample(p.originX, p.originZ, () => p.y - 6), p);
        assert.equal(sample(p.originX, p.originZ, () => p.y - 5), undefined);
    }
});

test("Each footprint rejects occupied probes independently of chunk order", () => {
    const slots = region(-3, 2);
    for (const p of slots) {
        const offsets = [0, p.radius, 2 * p.radius];
        for (const dx of offsets) for (const dz of offsets) {
            const height = (x, z) => x === p.x + dx && z === p.z + dz ? p.y : 0;
            const result = [...slots].reverse().map(q => sample(q.originX, q.originZ, height)).filter(Boolean);
            assert.deepEqual(result.reverse(), slots.filter(q => q !== p));
        }
    }
});

test("Every rotated template fits the source chunk and its immediate neighbors", () => {
    // The reported cut was near X 3071, Z 578, on the boundary of regions 3 and 4.
    const slots = [...region(4, 2), ...region(-3, -2)];
    for (let row = -12; row <= 12; row++) slots.push(...region(4, row));
    assert.equal(new Set(slots.map(p => p.type)).size, gates.length);
    assert.ok(slots.some(p => p.type.endsWith("_mother")));
    const sizes = new Map();
    for (const slot of slots) {
        const file = resolve(root, "structures/utilitycraft/" + slot.type + ".mcstructure");
        if (!sizes.has(file)) sizes.set(file, readFileSync(file));
        const bytes = sizes.get(file);
        const marker = bytes.indexOf(Buffer.from("\x09\x04\x00size\x03"));
        assert.ok(marker >= 0);
        const width = bytes.readInt32LE(marker + 12);
        const depth = bytes.readInt32LE(marker + 20);
        assert.equal(width, 2 * slot.radius + 1);
        assert.equal(depth, width);
        const x = slot.x - slot.originX, z = slot.z - slot.originZ;
        // Bounding the four corners also bounds every voxel, including leaves.
        for (const dx of [0, width - 1]) for (const dz of [0, depth - 1]) {
            let u = dx, v = dz;
            for (let turn = 0; turn < 4; turn++) {
                assert.ok(x + u >= -16 && x + u <= 31 && z + v >= -16 && z + v <= 31);
                [u, v] = [width - 1 - v, u];
            }
        }
    }
});

test("The plateau has a continuous walkable tunnel across the two templates", () => {
    const halves = ["north", "south"].map(side => {
        const name = "amber_cliffs_plateau_" + side + "_mother";
        const template = feature("utilitycraft:" + name, "structure_template");
        assert.equal(template.facing_direction, "south");
        const bytes = readFileSync(resolve(root, "structures/utilitycraft/" + name + ".mcstructure"));
        // The first block_indices layer is a little-endian NBT list of palette indices.
        const marker = bytes.indexOf(Buffer.from("block_indices\x09\x02\x00\x00\x00\x03"));
        assert.ok(marker >= 0);
        const length = marker + 19;
        assert.equal(bytes.readInt32LE(length), 47 * 35 * 47);
        return (x, y, z) => bytes.readInt32LE(length + 4 + 4 * ((x * 35 + y) * 47 + z)) >= 0;
    });
    let previous = [];
    for (let z = 4; z <= 90; z++) {
        const next = [];
        const solid = halves[Math.floor(z / 47)];
        for (let x = 14; x <= 33; x++) for (let y = 4; y <= 9; y++) {
            if (!solid(x, y, z % 47) || [1, 2, 3].some(d => solid(x, y + d, z % 47))) continue;
            if (z === 4 || previous.some(([i, j]) => Math.abs(i - x) + Math.abs(j - y) <= 1)) next.push([x, y]);
        }
        assert.ok(next.length, "blocked tunnel at z=" + z);
        previous = next;
    }
});
