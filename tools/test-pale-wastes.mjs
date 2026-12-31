import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const text = file => readFileSync(file, "utf8");
const read = file => JSON.parse(text(file));
const feature = name => Object.values(read("BP/features/pale_" + name + ".json"))[1];
const rule = name => read("BP/feature_rules/" + name + ".json")["minecraft:feature_rules"];

// Evaluate the actual Molang placement expressions. Trigonometric arguments are degrees.
function expression(code) {
    for (const token of code.match(/[a-z_][a-z_0-9.]*/g) ?? []) {
        assert.match(token, /^(return|math\.(floor|round|sqrt|mod|abs|sin|cos|min|max)|q\.heightmap|v\.(world[xyz]|at_[a-z_0-9]+))$/);
    }
    const fn = Function("v", "math", "q", '"use strict"; ' + code);
    const math = Object.assign(Object.create(Math), {
        mod: (a, b) => a % b,
        sin: a => Math.sin(a * Math.PI / 180),
        cos: a => Math.cos(a * Math.PI / 180),
    });
    return (v, height = 0) => fn(v, math, { heightmap: () => height });
}

const region = expression(rule("pale_wastes").distribution.y);
const column = feature("column").distribution;
const inside = expression(column.iterations);
const surface = expression(column.y);
test("Pale Wastes leave both Ossuary slots free and are reachable from outer routes", () => {
    const ossuary = expression(rule("ossuary_terrain").distribution.y);
    const others = ["soul_peaks_rule","barrens_rule","fallen_village","corrupted_end_plains_rule","outer_end_vegetation_rule"]
        .map(name => expression(rule(name).distribution.y));
    const centers = [];
    for (let i = -17; i <= 17; i++) for (let j = -13; j <= 13; j++) {
        const worldx = i * 768 + 480, worldz = j * 1024 + 512;
        const v = {worldx,worldz};
        region(v);
        if (!v.at_pd_active) continue;
        centers.push([worldx,worldz]);
        for (const dz of [-384,-128,128,384]) {
            const s = {worldx,worldz:worldz+dz};
            ossuary(s);
            assert.ok(!s.at_end_ossuary);
            for (const f of others) f(s);
            assert.ok(!s.at_ob_active && !s.at_cp_active && !s.at_sp_active && !s.at_end_vegetated);
        }
    }
    const distances = [];
    for (let x = -8192; x <= 8192; x += 128) for (let z = -8192; z <= 8192; z += 128) {
        if (Math.hypot(x,z) < 1500) continue;
        distances.push(Math.min(...centers.map(([a,b]) => Math.hypot(x-a,z-b))));
    }
    distances.sort((a,b)=>a-b);
    console.log("Median, P95 and max nearest center", [0.5,0.95,1].map(q=>Math.round(distances[Math.floor((distances.length-1)*q)])));
    assert.ok(distances.at(-1) < 2400);
    assert.ok(distances[Math.floor(distances.length * .95)] < 1600);
});

// Both masks have a guaranteed empty border. Each entry is the largest square ending here.
function squareSizes(mask) {
    const squares = new Uint16Array(mask.length);
    for (let i = 769; i < mask.length; i++) {
        if (mask[i]) squares[i] = 1 + Math.min(squares[i-1], squares[i-768], squares[i-769]);
    }
    return squares;
}

// Ignore detached needles smaller than 100 columns.
function mountainWidths(mask) {
    const squares = squareSizes(mask);
    const widths = [];
    for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const stack = [i];
        mask[i] = 0;
        let size = 0, width = 0;
        while (stack.length) {
            const j = stack.pop();
            size++;
            width = Math.max(width, squares[j]);
            for (const next of [j-1, j+1, j-768, j+768]) {
                if (!mask[next]) continue;
                mask[next] = 0;
                stack.push(next);
            }
        }
        if (size >= 100) widths.push(width);
    }
    return widths.sort((a,b) => a-b);
}

test("Wider Pale Wastes leave large level plains, broad massifs and exposed quartz", () => {
    const profiles = new Set();
    const ore = expression(feature("ore").distribution.iterations);
    const reef = expression(rule("nacre_foundation_rule").distribution.y);
    const cells = [[0,1],[0,-2],[-1,-3],[1,2],[2,3],[3,1],[4,2],[5,3],[6,1]];
    for (const [col,row] of cells) {
        const high = new Uint8Array(768*1024);
        const floor = new Uint8Array(high.length);
        let area = 0, peaks = 0, arches = 0, quartz = 0;
        for (let z = 0; z < 1024; z += 16) for (let x = 0; x < 768; x += 16) {
            const v = {worldx:768*col+x, worldz:1024*row+z};
            region(v);
            assert.ok(v.at_pd_region);
            if (!v.at_pd_active) continue;
            const neighbor = {worldx:v.worldx, worldz:v.worldz};
            reef(neighbor);
            for (v.at_pd_i = 0; v.at_pd_i < 256; v.at_pd_i++) {
                if (!inside(v)) continue;
                const y = surface(v);
                const dx = v.at_pd_i % 16, dz = Math.floor(v.at_pd_i / 16);
                const index = (z+dz)*768+x+dx;
                assert.ok(x+dx >= 112 && x+dx < 656 && z+dz > 8 && z+dz < 1016);
                if (neighbor.at_nr_active) {
                    // The foundation's maximum reach from the aligned reef center is 99 blocks.
                    assert.ok(Math.abs(neighbor.at_nr_x-8+dx) >= 100);
                }
                area++;
                const {at_pd_rise: rise, at_pd_gap: gap} = v;
                assert.ok(y > 45 && y+rise < 140 && gap <= rise);
                if (rise === gap && y >= 62) floor[index] = y;
                if (rise >= 12 && rise > gap) {
                    high[index] = 1;
                    profiles.add(v.at_pd_style);
                    peaks++;
                }
                if (gap >= 4 && rise > gap) {
                    arches++;
                    v.at_pd_j = gap+1;
                    quartz += ore(v);
                }
            }
        }
        const widths = mountainWidths(high);
        assert.ok(area > 365000 && area < 475000);
        assert.ok(widths.length >= 3 && widths.length <= 12);
        assert.ok(widths[Math.floor(widths.length/2)] >= 15);
        assert.ok(peaks/area > 0.025 && peaks/area < 0.09);
        assert.ok(arches > 3000 && quartz > 150);

        // A single uninterrupted 128-block square must fit within six consecutive Y levels.
        let largest = 0;
        for (let low = 62; low <= 64 && largest < 128; low++) {
            const level = floor.map(y => y >= low && y <= low+5 ? 1 : 0);
            largest = squareSizes(level).reduce((best, side) => Math.max(best, side), largest);
        }
        assert.ok(largest >= 128);
    }
    assert.deepEqual([...profiles].sort(), [0,1,2,3]);
});
