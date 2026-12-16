import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { runInNewContext } from "node:vm";

const text = file => readFileSync(file, "utf8");
const read = file => JSON.parse(text(file));
const feature = name => Object.values(read("BP/features/ossuary_" + name + ".json"))[1];
const block = name => read("BP/blocks/nature/" + name + ".json")["minecraft:block"];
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

const terrain = expression(rule("ossuary_terrain").distribution.y);
const landmarks = expression(rule("ossuary_landmarks").distribution.y);
const column = expression(feature("column").distribution.iterations);
const site = expression(feature("sites").distribution.iterations);

test("Ossuaries occupy one in 21 distant pairs of End cells and reserve both halves", () => {
    const others = [
        ["soul_peaks", "at_sp_active"], ["corrupted_end_plains", "at_cp_active"],
        ["outer_end_vegetation", "at_end_vegetated"],
    ].map(([name, key]) => [expression(rule(name + "_rule").distribution.y), key]);
    for (let i = -3; i <= 2; i++) {
        for (let j = -4; j <= 3; j++) {
            const v = { worldx: i * 768 + 416, worldz: j * 512 + 256 };
            terrain(v);
            if (Math.hypot(v.worldx, v.worldz) <= 2500) assert.ok(!v.at_os_active);
        }
    }
    for (const offset of [-42, 21]) {
        let active = 0;
        for (let i = offset; i < offset + 21; i++) {
            for (let j = 0; j < 21; j++) {
                const v = { worldx: i * 768 + 416, worldz: j * 512 + 256 };
                terrain(v);
                landmarks(v);
                if (!v.at_os_active) continue;
                active++;
                assert.equal(site(v), 1);
                assert.ok(v.at_os_core);
                assert.equal(site(v, 125), 0);
                for (const dz of [-128, 128]) {
                    for (const [activate, key] of others) {
                        const cell = { worldx: v.worldx, worldz: v.worldz + dz };
                        activate(cell);
                        assert.equal(cell[key], false);
                    }
                }
            }
        }
        assert.equal(active, 21);
    }
});

test("Large connected terrain tapers inside the window and sites match their ground", () => {
    for (const [x, z] of [[3488, 256], [-2656, -256], [1952, 2816]]) {
        let area = 0, sites = 0;
        for (let dx = -256; dx <= 240; dx += 16) {
            for (let dz = -240; dz <= 224; dz += 16) {
                const v = { worldx: x + dx, worldz: z + dz };
                terrain(v);
                const active = v.at_os_active;
                landmarks(v);
                assert.equal(v.at_os_active, active);
                const placed = site(v);
                const top = v.at_os_top;
                for (const i of [0, 15, 240, 255, 136]) {
                    v.at_os_i = i;
                    const inside = column(v);
                    if (placed && i === 136) {
                        sites++;
                        assert.equal(top, v.at_os_top);
                        assert.ok(inside);
                    }
                    if (Math.max(Math.abs(v.at_os_x), Math.abs(v.at_os_z)) < 110) assert.ok(inside);
                    if (!inside) continue;
                    assert.ok(active);
                    assert.ok(v.at_os_top - v.at_os_thickness >= 12);
                    if (i === 136) area += 256;
                }
            }
        }
        assert.ok(area > 130000 && sites >= 36, [area, sites].join(", "));
    }
});

test("Both placement passes resolve all variants without cycles or orphaned features", () => {
    const visited = new Set(), stack = new Set(), templates = new Set();
    function visit(id) {
        if (id === "utilitycraft:local_aetherium") return;
        assert.ok(!stack.has(id), id);
        if (visited.has(id)) return;
        stack.add(id);
        const entry = feature(id.replace("utilitycraft:ossuary_", ""));
        assert.equal(entry.description.identifier, id);
        if (entry.structure_name) {
            assert.equal(entry.structure_name, id);
            assert.equal(entry.facing_direction, "random");
            templates.add(id);
        }
        if (entry.places_feature) visit(entry.places_feature);
        for (const child of entry.features ?? []) visit(Array.isArray(child) ? child[0] : child);
        stack.delete(id);
        visited.add(id);
    }
    for (const pass of ["ossuary_terrain", "ossuary_landmarks"]) visit(rule(pass).description.places_feature);
    assert.equal(visited.size, readdirSync("BP/features").filter(name => name.startsWith("ossuary_")).length);
    assert.equal(templates.size, 12);
    assert.equal(feature("heart").places_feature, "utilitycraft:ossuary_geodes");
});

test("Only geodes contain matrices, each with one mature bud and clearance above it", () => {
    const dir = "BP/structures/utilitycraft/";
    const counts = { grotto: 1, skylight: 1, vault: 2 };
    for (const file of readdirSync(dir).filter(name => name.startsWith("ossuary_"))) {
        const name = file.slice(8, -12);
        const buf = readFileSync(dir + file);
        const size = buf.indexOf(Buffer.from("\x09\x04\x00size\x03")) + 8;
        const [w, h, d] = [4, 8, 12].map(i => buf.readInt32LE(size + i));
        assert.ok(w <= 47 && d <= 47 && w === d && w % 2, file);
        const indices = buf.indexOf(Buffer.from("\x09\x0d\x00block_indices\x09")) + 17;
        const at = i => buf.readInt32LE(indices + 9 + 4 * i);
        let matrices = 0, buds = 0;
        for (let i = 0; i < w * h * d; i++) {
            if (at(i) === 8) buds++;
            if (at(i) !== 7) continue;
            matrices++;
            assert.equal(at(i + d), 8);
            assert.equal(at(i + 2 * d), 0);
        }
        assert.equal(matrices, counts[name] ?? 0, file);
        assert.equal(buds, matrices);
        if (matrices) {
            // Walk from the open end of the ramp down to the chamber. Require explicit
            // carved air for both feet and head, since untouched cells may contain terrain.
            const cell = (x, y, z) => at((x * h + y) * d + z);
            let reachable = [];
            for (let z = 1; z <= (d >> 1); z++) {
                const next = [];
                for (let x = 1; x < w - 1; x++) {
                    for (let y = 1; y < h - 2; y++) {
                        if (cell(x, y, z) <= 0 || cell(x, y + 1, z) || cell(x, y + 2, z)) continue;
                        if (z === 1 ? y >= 16 : reachable.some(([i, j]) => Math.abs(x - i) <= 1 && Math.abs(y - j) <= 1)) {
                            next.push([x, y]);
                        }
                    }
                }
                assert.ok(next.length, file + " ramp blocked at " + z);
                reachable = next;
            }
        }
    }
});

test("Only a ripe bud pays out, failed harvests roll back and obstructions survive", () => {
    const hooks = {};
    const registry = { blockComponent(id, handler) { hooks[id] = handler; } };
    class ItemStack {
        constructor(typeId, amount) { Object.assign(this, { typeId, amount }); }
    }
    runInNewContext(text("BP/scripts/features/blocks/aetheriumMatrix.js").replace(/^import .*$/gm, ""), {
        DoriosLib: { registry }, ItemStack,
    });
    const drops = [];
    const dimension = { heightRange: { max: 256 }, spawnItem(item) { drops.push(item); } };
    const matrix = { dimension, typeId: "utilitycraft:aetherium_budding_matrix", y: 66, above: () => bud };
    const bud = {
        dimension, below: () => matrix, center: () => ({}),
        get isAir() { return this.typeId === "minecraft:air"; },
        setType(id) { this.typeId = id; this.age = 0; },
        get permutation() {
            const { typeId, age } = this;
            return {
                typeId, age, getState: key => key === "utilitycraft:age" ? age : undefined,
                withState: (key, value) => ({ typeId, age: value }),
            };
        },
        setPermutation(p) { this.typeId = p.typeId; this.age = p.age; },
    };
    const tick = () => hooks["utilitycraft:aetherium_growth"].onTick({ block: matrix });
    const harvest = (isSneaking = false) =>
        hooks["utilitycraft:aetherium_harvest"].onPlayerInteract({ block: bud, player: { isSneaking } });
    bud.setType("minecraft:stone");
    tick();
    assert.equal(bud.typeId, "minecraft:stone");
    bud.setType("minecraft:air");
    matrix.y = 255;
    tick();
    assert.ok(bud.isAir);
    matrix.y = 66;
    for (const age of [0, 1, 2, 2]) {
        tick();
        harvest(age === 2);
        assert.equal(bud.typeId, "utilitycraft:aetherium_bud");
        assert.equal(bud.age, age);
        assert.equal(drops.length, 0);
    }
    const spawn = dimension.spawnItem;
    dimension.spawnItem = () => { throw Error("Unloaded"); };
    harvest();
    assert.equal(bud.age, 2);
    dimension.spawnItem = spawn;
    harvest();
    harvest();
    assert.deepEqual(drops, [new ItemStack("utilitycraft:aetherium_shard", 1)]);
    assert.ok(bud.isAir);
    tick();
    assert.equal(bud.age, 0);
});

test("Matrix recovery requires Silk Touch and propagation requires a discovered matrix", () => {
    const matrix = block("aetherium_budding_matrix");
    const loot = def => read("BP/" + def.components["minecraft:loot"]).pools;
    assert.deepEqual(matrix.components["minecraft:tick"].interval_range, [1200, 1600]);
    const [pool] = loot(matrix);
    assert.equal(pool.entries[0].name, matrix.description.identifier);
    assert.deepEqual(pool.conditions[0]["minecraft:match_tool_filter_any"], ["minecraft:is_pickaxe"]);
    assert.equal(pool.conditions[1].enchantments[0].enchantment, "silk_touch");
    const bud = block("aetherium_bud");
    assert.deepEqual(loot(bud), []);
    assert.equal(loot(bud.permutations[1])[0].entries[0].name, "utilitycraft:aetherium_shard");
    const recipe = read("BP/recipes/blocks/general/aetherium_budding_matrix.json")["minecraft:recipe_shapeless"];
    assert.deepEqual(recipe.ingredients.map(i => i.item).sort(), [
        matrix.description.identifier, "minecraft:amethyst_block", ...Array(4).fill("utilitycraft:aetherium_crystal"),
    ].sort());
    assert.deepEqual(recipe.result, { item: matrix.description.identifier, count: 2 });
});

test("Ossuary blocks have 16px materials and names in every active locale", () => {
    const atlas = read("RP/textures/terrain_texture.json").texture_data;
    const langs = read("RP/texts/languages.json").map(id => text("RP/texts/" + id + ".lang"));
    for (const name of ["ossuary_ash", "ossuary_frond", "bone_fern", "crystal_grit", "fossil_bone", "mineralized_bone", "fossil_crystal",
        "fossil_crystal_tip", "aetherium_budding_matrix", "aetherium_bud"]) {
        const def = block(name);
        for (const lang of langs) assert.ok(lang.includes("tile." + def.description.identifier + ".name="), name);
        for (const { components } of [def, ...def.permutations ?? []]) {
            for (const material of Object.values(components["minecraft:material_instances"] ?? {})) {
                const png = readFileSync("RP/" + atlas[material.texture].textures + ".png");
                assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [16, 16]);
            }
        }
    }
});

test("Landmark offsets vary on both axes and avoid immediate neighbors", () => {
    const anchors = [];
    for (let x = -224; x <= 224; x += 16) {
        for (let z = -208; z <= 208; z += 16) {
            const v = { worldx: 3488 + x, worldz: 256 + z };
            landmarks(v);
            if (site(v)) anchors.push([x, z]);
        }
    }
    for (const axis of [0, 1]) {
        const offsets = new Set(anchors.map(a => (a[axis] + 240) % 48));
        assert.ok(offsets.size > 1);
    }
    for (const a of anchors) {
        for (const b of anchors) {
            if (a !== b) assert.ok(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) >= 32);
        }
    }
});

test("Crystal grit forms low connected patches on dry ground without blocking landmarks", () => {
    const components = block("crystal_grit").components;
    const geo = read("RP/models/blocks/crystal_grit.geo.json")["minecraft:geometry"][0];
    assert.equal(components["minecraft:geometry"].identifier, geo.description.identifier);
    assert.deepEqual(geo.bones[0].cubes[0].size, [16, 2, 16]);
    for (const key of ["minecraft:collision_box", "minecraft:selection_box"]) {
        assert.deepEqual(components[key].size, geo.bones[0].cubes[0].size);
    }
    for (const id of ["fern", "crumbs", "double_crumbs"]) {
        const plant = feature(id);
        assert.deepEqual(plant.may_replace, ["minecraft:air"]);
        for (const file of readdirSync("BP/features").filter(n => n.startsWith("ossuary_"))) {
            const template = read("BP/features/" + file)["minecraft:structure_template_feature"];
            if (template) assert.ok(template.constraints.block_intersection.block_allowlist.includes(plant.places_block.name ?? plant.places_block), file);
        }
    }
    const drifts = expression(feature("drifts").distribution.iterations);
    const deep = expression(feature("deep_drifts").distribution.iterations);
    assert.equal(feature("double_crumbs").places_block.states["utilitycraft:layers"], 2);
    let count = 0, adjacent = 0, raised = 0;
    const covered = new Set();
    for (let x = 3408; x < 3568; x += 16) {
        for (let z = 176; z < 336; z += 16) {
            const v = { worldx: x, worldz: z };
            terrain(v);
            for (let i = 0; i < 256; i++) {
                v.at_os_i = i;
                if (!column(v)) continue;
                const height = drifts(v) + 2 * deep(v);
                assert.ok(height <= 2);
                if (!height) continue;
                if (height === 2) raised++;
                assert.ok(!v.at_os_wet && v.at_os_fault > 2);
                const key = v.at_os_x * 512 + v.at_os_z;
                if (covered.has(key - 1) || covered.has(key - 512)) adjacent++;
                covered.add(key);
                count++;
            }
        }
    }
    assert.ok(count > 2500 && count < 6500, count);
    assert.ok(adjacent > count * 0.8);
    assert.ok(raised > count * 0.1 && raised < count * 0.6);
});

test("All eight grit heights match their collision, selection, visible geometry and drops", () => {
    const grit = block("crystal_grit");
    const geo = read("RP/models/blocks/crystal_grit.geo.json")["minecraft:geometry"][0];
    const heights = grit.description.states["utilitycraft:layers"];
    assert.deepEqual(heights, [1, 2, 3, 4, 5, 6, 7, 8]);
    for (const height of heights) {
        const matches = expr => Function("q", "return " + expr)({
            block_state(key) { assert.equal(key, "utilitycraft:layers"); return height; },
        });
        const c = Object.assign({}, grit.components, ...grit.permutations.filter(p => matches(p.condition)).map(p => p.components));
        assert.equal(Boolean(c["utilitycraft:stack_grit"]), height < 8);
        const visible = geo.bones.filter(b => matches(c["minecraft:geometry"].bone_visibility[b.name]));
        assert.equal(visible.length, 1);
        const cube = visible[0].cubes[0];
        assert.deepEqual(cube.size, [16, 2 * height, 16]);
        for (const key of ["minecraft:collision_box", "minecraft:selection_box"]) {
            assert.deepEqual(c[key].size, cube.size);
            assert.deepEqual(c[key].origin, cube.origin);
        }
        const item = read("BP/" + c["minecraft:loot"]).pools[0].entries[0];
        assert.equal(item.name, grit.description.identifier);
        assert.equal(item.functions?.[0].count ?? 1, height);
    }
});

test("Stacking grit requires the top face and matching item, stops at eight and respects creative", () => {
    let interact, hand, mode = "survival";
    runInNewContext(text("BP/scripts/features/blocks/crystalGrit.js").replace(/^import .*;/gm, ""), {
        DoriosLib: { registry: { blockComponent(id, hook) { interact = hook.onPlayerInteract; } } },
        Direction: { Up: "up" }, EquipmentSlot: { Mainhand: "main" }, GameMode: { Creative: "creative" },
    });
    const permutation = n => ({ getState: () => n, withState: (_, h) => permutation(h) });
    const block = { typeId: "utilitycraft:crystal_grit", permutation: permutation(1),
        setPermutation(p) { this.permutation = p; }, dimension: { playSound() {} }, center() {} };
    const player = { getGameMode: () => mode, getComponent: () => ({
        getEquipment: () => hand, setEquipment: (_, item) => { hand = item; },
    }) };
    const click = (face = "up") => interact({ block, face, player });
    hand = { typeId: "minecraft:sand", amount: 1 };
    click();
    hand = { typeId: block.typeId, amount: 6 };
    click("north");
    assert.equal(block.permutation.getState(), 1);
    for (let i = 0; i < 6; i++) click();
    assert.equal(hand, undefined);
    assert.equal(block.permutation.getState(), 7);
    mode = "creative";
    hand = { typeId: block.typeId, amount: 1 };
    click();
    mode = "survival";
    click();
    assert.equal(hand.amount, 1);
    assert.equal(block.permutation.getState(), 8);
});
