import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const text = file => readFileSync(file, "utf8");
const read = file => JSON.parse(text(file));
const feature = name => Object.values(read("BP/features/barrens_" + name + ".json"))[1];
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

const choose = expression(rule("barrens_rule").distribution.y);
const sample = expression(feature("column").distribution.iterations);

test("Barrens reserve whole outer cells without forest, peaks or ossuary", () => {
    const forest = expression(rule("corrupted_end_plains_rule").distribution.y);
    const plants = expression(rule("outer_end_vegetation_rule").distribution.y);
    let count = 0;
    for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
        const v = { worldx: 768*i + 448, worldz: 256*j + 128 };
        choose(v);
        if (!v.at_ob_active) continue;
        count++;
        assert.ok(Math.hypot(v.worldx, v.worldz) > 1600);
        assert.ok(!v.at_end_ossuary && !v.at_end_peaks);
        forest(v);
        plants(v);
        assert.ok(!v.at_cp_active && !v.at_end_vegetated);
    }
    assert.ok(count > 20 && count < 50);
});

test("Both lab sites have an open arch, exposed slag and tapered edges", () => {
    for (const [x,z] of [[1984,128],[-1856,1408]]) {
        let slag = 0, hot = 0;
        for (let i = -256; i < 256; i += 16) for (let j = -128; j < 128; j += 16) {
            const v = { worldx: x+i, worldz: z+j };
            choose(v);
            assert.ok(v.at_ob_active);
            for (v.at_ob_i = 0; v.at_ob_i < 256; v.at_ob_i++) {
                if (!sample(v)) continue;
                assert.ok(Math.abs(v.at_ob_x) < 251 && Math.abs(v.at_ob_z) < 128);
                assert.ok(v.at_ob_top > v.at_ob_depth && v.at_ob_depth >= v.at_ob_skin);
                assert.ok(v.at_ob_height >= v.at_ob_base);
                if (v.at_ob_lot <= 7 || v.at_ob_tower <= 12) {
                    assert.equal(v.at_ob_top, 77);
                    assert.equal(v.at_ob_height, 0);
                    assert.ok(v.at_ob_fault >= 3);
                }
                if (!v.at_ob_x && !v.at_ob_z) {
                    assert.ok(v.at_ob_base >= 6 && v.at_ob_height > v.at_ob_base);
                }
                if (v.at_ob_skin && !v.at_ob_height) {
                    if (v.at_ob_ore) slag++;
                    if (v.at_ob_fault < 0) hot++;
                }
            }
        }
        assert.ok(slag > 100 && hot > 1000);
    }
});

import { getIndustrialCrucibleRecipe } from "../BP/scripts/config/recipes/industrialCrucible.js";

test("Four slag reserve four bricks even with a full lava tank", () => {
    const code = text("BP/scripts/features/machines/industrialCrucible.js");
    const select = Function("getIndustrialCrucibleRecipe", "createPooledOutputReservation",
        "parallelLimit", "INPUT_SLOTS", "OUTPUT_SLOTS", "DEFAULT_STACK_SIZE",
        code.slice(code.indexOf("function selectOperations"), code.indexOf("function consumeInput")) +
        "return selectOperations;")(getIndustrialCrucibleRecipe, () => ({
            reserve: (id, amount) => id === "utilitycraft:refractory_bricks" && amount === 4,
        }), () => 1, [0], [1], 64);
    const stack = { typeId: "utilitycraft:vitrified_slag", amount: 3 };
    const run = () => select({ boosts: {}, container: { getItem: () => stack } }, { getFreeSpace: () => 0 }, {});
    assert.equal(run().operations.length, 0);
    stack.amount++;
    assert.equal(run().operations[0].recipe.lavaGain, 0);
});

test("Cinderbacks ram before melee and drop local slag", () => {
    const mob = read("BP/entities/mobs/cinderback.json")["minecraft:entity"].components;
    const charge = mob["minecraft:behavior.ram_attack"];
    assert.deepEqual(charge.cooldown_range, { range_min: 6, range_max: 10 });
    assert.ok(charge.priority < mob["minecraft:behavior.delayed_attack"].priority);
    assert.ok(mob["minecraft:behavior.hurt_by_target"].priority < mob["minecraft:behavior.nearest_attackable_target"].priority);
    assert.equal(read("BP/" + mob["minecraft:loot"].table).pools[0].entries[0].name, "utilitycraft:vitrified_slag");
    const [spawn] = read("BP/spawn_rules/cinderback.json")["minecraft:spawn_rules"].conditions;
    assert.equal(spawn["minecraft:biome_filter"].value, "the_end");
    assert.deepEqual(spawn["minecraft:spawns_on_block_filter"], ["stone","bank","slag"].map(k => feature(k+"_block").places_block));
});

test("Sampled Fallen district slopes stay walkable and within foundation depth", () => {
    const v = {};
    for (let phase = 0; phase < 360; phase += 3) {
        v.at_ob_phase = phase;
        const heights = new Map();
        const key = (x,z) => 128*x+z;
        for (let x=-55; x<=55; x++) for (let z=-55; z<=55; z++) {
            if (Math.max(Math.abs(x),Math.abs(z)) + 0.5*Math.min(Math.abs(x),Math.abs(z)) > 55) continue;
            Object.assign(v, {at_ob_ox: x+88, at_ob_oz: z+8, at_ob_i: 0});
            assert.equal(sample(v),1);
            assert.equal(v.at_ob_height,0);
            assert.ok(v.at_ob_fault >= 3 && !v.at_ob_ore && v.at_ob_skin === 6);
            const h = v.at_ob_top;
            if (v.at_ob_lot <= 7) assert.equal(h,77);
            if (v.at_ob_lot <= 14) assert.ok(Math.abs(h-77) <= 2);
            for (const [dx,dz] of [[1,0],[0,1],[7,4],[7,-4],[4,7],[4,-7]]) {
                const other = heights.get(key(x-dx,z-dz));
                if (other !== undefined) assert.ok(Math.abs(h-other) <= (dx===0 || dz===0 ? 1 : 3));
            }
            heights.set(key(x,z),h);
        }
        assert.ok(new Set(heights.values()).size >= 9);
    }
});

test("All four Barrens landscapes occur in eligible cells and keep the Fallen sites clear", () => {
    const seen = new Set();
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
        const v = {worldx:768*i+448, worldz:256*j+128, at_ob_i:0};
        choose(v);
        if (!v.at_ob_active) continue;
        sample(v);
        const style = v.at_ob_style;
        if (seen.has(style)) continue;
        seen.add(style);
        let extra = 0, hot = 0;
        for (let x = -210; x < 210; x += 2) for (let z = -92; z < 92; z += 2) {
            v.at_ob_ox = x;
            v.at_ob_oz = z;
            if (!sample(v)) continue;
            assert.ok(v.at_ob_height >= v.at_ob_base && v.at_ob_top > v.at_ob_depth);
            if (v.at_ob_clear <= 0) assert.ok(!v.at_ob_height && !v.at_ob_ore && v.at_ob_fault >= 0);
            if (v.at_ob_extra && v.at_ob_base >= 3) extra++;
            if (v.at_ob_skin && v.at_ob_fault < 0) hot++;
        }
        assert.ok(hot > 100);
        assert.equal(extra > 0, style === 3);
    }
    assert.equal(seen.size, 4);
});
