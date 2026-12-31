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
test("Actual columns cover about 140% of an Ossuary with traversable arches", () => {
    for (const a of [0,55,112,200,300]) {
        let area = 0, arches = 0;
        const v = { at_pd_a:a };
        for (let x=-192;x<192;x+=16) for (let z=-512;z<512;z+=16) {
            v.at_pd_ox=x; v.at_pd_oz=z;
            for (v.at_pd_i=0;v.at_pd_i<256;v.at_pd_i++) {
                if (!inside(v)) continue;
                area++;
                const y=surface(v);
                assert.ok(y>45 && y+v.at_pd_rise<140 && v.at_pd_gap<=v.at_pd_rise);
                if (v.at_pd_gap>=4 && v.at_pd_rise>v.at_pd_gap) arches++;
            }
        }
        console.log("Pale area",a,area);
        assert.ok(area > 288000 && area < 312000 && arches>500);
    }
});

test("Pale transitions keep four profiles, open sand and reachable ceilings", () => {
    for (const a of [0,55,112,137,200,300]) {
        const v = {at_pd_a:a, at_pd_i:0};
        let area = 0, high = 0, openings = 0;
        const profiles = new Set();
        for (let x=-180; x<184; x+=3) for (let z=-504; z<504; z+=3) {
            v.at_pd_ox=x;
            v.at_pd_oz=z;
            if (!inside(v)) continue;
            surface(v);
            area++;
            const weights = [v.at_pd_old, v.at_pd_mesa, v.at_pd_bowl, v.at_pd_eroded];
            assert.ok(weights.every(w => w >= 0 && w <= 1));
            assert.ok(Math.abs(weights.reduce((sum,w) => sum+w,0)-1) < 1e-6);
            profiles.add(weights.indexOf(Math.max(...weights)));
            if (v.at_pd_rise >= 12 && v.at_pd_rise > v.at_pd_gap) {
                high++;
                if (v.at_pd_gap >= 3) openings++;
            }
        }
        assert.equal(profiles.size, 4);
        assert.ok(high/area > 0.06 && high/area < 0.11);
        assert.ok(openings > high*0.16);
    }
});
