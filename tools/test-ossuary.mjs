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

test("Ossuaries occupy four in 21 outer End cell pairs and reserve both halves", () => {
    const others = [
        ["soul_peaks", "at_sp_active"], ["corrupted_end_plains", "at_cp_active"],
        ["outer_end_vegetation", "at_end_vegetated"],
    ].map(([name, key]) => [expression(rule(name + "_rule").distribution.y), key]);
    for (let i = -3; i <= 2; i++) {
        for (let j = -4; j <= 3; j++) {
            const v = { worldx: i * 768 + 416, worldz: j * 512 + 256 };
            terrain(v);
            if (Math.hypot(v.worldx, v.worldz) <= 1500) assert.ok(!v.at_os_active);
        }
    }
    for (const offset of [-42, 21]) {
        let active = 0;
        for (let i = offset; i < offset + 21; i++) {
            for (let j = 0; j < 21; j++) {
                const v = { worldx: i * 768 + 416, worldz: j * 512 + 256 };
                terrain(v);
                landmarks(v);
                // Preserve old locations, including negative cells where Molang mod is signed.
                const clearOfReef = (11 * i + 14 * j + 7) % 3 === 0;
                if (clearOfReef && (5 * i + 2 * j + 1) % 7 === 0) assert.ok(v.at_os_active);
                if (!v.at_os_active) continue;
                assert.ok(clearOfReef);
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
        assert.equal(active, 84);
    }
});

test("The first 4096 blocks offer nearby Ossuaries from all approach directions", () => {
    // Include centers beyond the sampled circle when measuring travel to the closest one.
    const centers = [];
    for (let i = -9; i <= 8; i++) for (let j = -13; j <= 12; j++) {
        const v = { worldx: i * 768 + 416, worldz: j * 512 + 256 };
        terrain(v);
        if (v.at_os_active) centers.push([v.worldx, v.worldz]);
    }
    assert.equal(centers.filter(([x, z]) => Math.hypot(x, z) <= 4096).length, 21);
    const distances = [];
    for (let x = -4096; x <= 4096; x += 64) for (let z = -4096; z <= 4096; z += 64) {
        const radius = Math.hypot(x, z);
        if (radius < 1024 || radius > 4096) continue;
        let nearest = Infinity;
        for (const [cx, cz] of centers) nearest = Math.min(nearest, (cx - x) ** 2 + (cz - z) ** 2);
        distances.push(Math.sqrt(nearest));
    }
    distances.sort((a, b) => a - b);
    assert.equal(distances.length, 12060);
    assert.ok(distances[Math.floor(distances.length * 0.9)] <= 900);
    assert.ok(distances.at(-1) < 1600);
});

test("Large connected terrain tapers inside the window and sites match their ground", () => {
    for (const [x, z] of [[3488, 256], [-2656, -256], [1952, 2816], [1184, -1280], [416, 2304], [-1888, 768]]) {
        let area = 0, sites = 0, shelf = 0;
        const filled = new Uint8Array(576 * 512);
        for (let dx = -320; dx < 256; dx += 16) {
            for (let dz = -256; dz < 256; dz += 16) {
                const v = { worldx: x + dx, worldz: z + dz };
                terrain(v);
                const active = v.at_os_active;
                landmarks(v);
                assert.equal(v.at_os_active, active);
                const placed = site(v);
                const top = v.at_os_top;
                for (let i = 0; i < 256; i++) {
                    v.at_os_i = i;
                    const inside = column(v);
                    if (placed && i === 136) {
                        sites++;
                        assert.equal(top, v.at_os_top);
                        assert.ok(inside);
                    }
                    // The two reef inlets round the western corners of the central basin.
                    if (v.at_os_x ** 2 + v.at_os_z ** 2 < 124 ** 2) assert.ok(inside);
                    if (!inside) continue;
                    assert.ok(active);
                    assert.ok(v.at_os_top - v.at_os_thickness >= 12);
                    assert.ok(v.at_os_thickness >= v.at_os_crust + 2);
                    if (v.at_os_edge <= 0) {
                        shelf++;
                        assert.equal(v.at_os_crust, 0);
                        assert.ok(!v.at_os_wet && !v.at_os_ash && !v.at_os_grit);
                        assert.ok(v.at_os_top >= 44 && v.at_os_top <= 60);
                    }
                    // Keep out of the Amber strip and the two neighboring Nacre shelves.
                    const px = v.at_os_x + 416;
                    assert.ok(px >= 104 && px < 768 - 104);
                    assert.ok(Math.abs(px - 192) > 106 || Math.abs(v.at_os_z) < 136);
                    assert.ok(Math.abs(v.at_os_z) < 250);
                    filled[(v.at_os_z + 256) * 576 + v.at_os_x + 320] = 1;
                    area++;
                }
            }
        }
        const stack = [256 * 576 + 320];
        let connected = 0;
        while (stack.length) {
            const p = stack.pop();
            if (!filled[p]) continue;
            filled[p] = 0;
            connected++;
            stack.push(p - 1, p + 1, p - 576, p + 576);
        }
        assert.equal(connected, area);
        assert.ok(shelf > 20000, shelf);
        assert.ok(area - shelf > 185000 && sites >= 40, [area, sites].join(", "));
    }
});

test("End Stone reaches the surface outside the mantle and tapers toward the void", () => {
    const fill = feature("fill");
    assert.equal(fill.places_block, "minecraft:end_stone");
    assert.deepEqual(fill.may_replace, ["minecraft:air", "minecraft:chorus_plant", "minecraft:chorus_flower"]);
    const layers = ["interior", "deep_bed", "mantle"].map(name => {
        const { iterations, y } = feature(name).distribution;
        return [expression(iterations), expression(y)];
    });
    const depths = new Set();
    for (let x = 864; x < 1440; x += 16) {
        const v = { worldx: x, worldz: -1280 };
        terrain(v);
        for (let i = 0; i < 16; i++) {
            v.at_os_i = i;
            if (!column(v)) continue;
            const blocks = layers.map(([count, offset]) => Array.from({ length: count(v) }, () => offset(v)));
            const [upper, lower, crust] = blocks;
            const stone = upper.concat(lower);
            if (v.at_os_edge <= 9) assert.equal(lower.length, 0);
            for (let j = 0; j < stone.length; j++) assert.equal(stone[j], 0 - crust.length - j);
            depths.add(crust.length);
            assert.equal(crust.length, v.at_os_crust);
            assert.equal(stone.length + crust.length, v.at_os_thickness);
            assert.equal(stone[0], 0 - crust.length);
            assert.equal(stone.at(-1), 1 - v.at_os_thickness);
            if (crust.length) assert.equal(crust[0], 0);
            if (v.at_os_edge > 34) assert.equal(crust.length, 5);
        }
    }
    assert.ok(depths.has(0) && depths.has(5) && depths.size >= 4);
});

test("Dark Matter branches around dry crossings, clear of the central geode", () => {
    // The column and site passes must use the same banks and floor height.
    const shape = code => code.slice(code.indexOf("v.at_os_u ="), code.indexOf(";", code.indexOf("v.at_os_top =")));
    assert.equal(shape(feature("column").distribution.iterations), shape(feature("sites").distribution.iterations));
    for (const [x, z] of [[3488, 256], [1184, -1280], [-1888, 768]]) {
        let forks = 0, wide = 0, dry = 0, wet = 0;
        for (let dx = -192; dx < 192; dx++) {
            let runs = 0, width = 0, water = false;
            for (let dz = -96; dz < 96; dz++) {
                const v = { worldx: x + Math.floor(dx / 16) * 16, worldz: z + Math.floor(dz / 16) * 16 };
                terrain(v);
                v.at_os_i = (dx & 15) + 16 * (dz & 15);
                assert.equal(column(v), 1);
                if (v.at_os_wet) {
                    if (!water) runs++;
                    width++;
                    wet++;
                    assert.equal(v.at_os_top, 69);
                    assert.ok(v.at_os_thickness > 10 && v.at_os_radius > 33 && !v.at_os_ash);
                }
                water = v.at_os_wet;
            }
            if (!runs) dry++;
            if (runs > 1) forks++;
            if (width >= 10) wide++;
        }
        assert.ok(wet > 3000 && dry >= 10 && forks > 20 && wide > 100, [wet, dry, forks, wide].join(", "));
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
    for (const pass of ["ossuary_terrain", "ossuary_landmarks", "ossuary_caves"]) visit(rule(pass).description.places_feature);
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
    for (const name of ["ossuary_slate", "ossuary_ash", "ossuary_frond", "bone_fern", "crystal_grit", "fossil_bone", "mineralized_bone", "fossil_crystal",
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
    for (let x = -320; x < 256; x += 16) {
        for (let z = -256; z < 256; z += 16) {
            const v = { worldx: 3488 + x, worldz: 256 + z };
            landmarks(v);
            if (site(v)) anchors.push([x, z]);
        }
    }
    for (const axis of [0, 1]) {
        const offsets = new Set(anchors.map(a => (a[axis] + 336) % 48));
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

test("The nave and transverse gallery connect the four mouths through tall chambers", () => {
    const cave = expression(feature("cave_column").distribution.iterations);
    for (const [x,z] of [[3488,256],[-2656,-256],[1952,2816]]) {
        const v = {worldx:x, worldz:z};
        terrain(v);
        const open = new Map();
        let vaults = 0;
        for (let i=-300;i<=240;i++) for (let j=-235;j<=235;j++) {
            Object.assign(v, {at_os_ox:i,at_os_oz:j,at_os_i:0});
            if (!cave(v) || (v.at_os_rib && v.at_os_width < 2)) continue;
            assert.ok(v.at_os_height - v.at_os_pendant >= 2);
            if (v.at_os_height >= 14) vaults++;
            open.set(i*1000+j,v.at_os_floor);
        }
        assert.ok(vaults > 100);
        const total = open.size;
        let steps = 0, cliffs = 0, edges = 0;
        for (const [k,h] of open) for (const neighbor of [k+1,k+1000]) {
            if (!open.has(neighbor)) continue;
            const delta = Math.abs(h-open.get(neighbor));
            edges++;
            if (delta === 1) steps++;
            if (delta > 1) cliffs++;
        }
        assert.ok(steps / edges > 0.15, "cave floor is too flat");
        assert.ok(cliffs / edges < 0.08, "too many abrupt drops");
        const stack = [[...open.keys()][Math.floor(total/2)]];
        const seen = new Set(stack);
        while (stack.length) {
            const k = stack.pop();
            for (const q of [k-1,k+1,k-1000,k+1000]) {
                if (!seen.has(q) && Math.abs(open.get(q)-open.get(k)) <= 1) {
                    seen.add(q);
                    stack.push(q);
                }
            }
        }
        assert.ok(seen.size / total > 0.96, [x,z,seen.size,total].join(", "));
    }
});

test("Dense niobium replaces solid rock below the surface", () => {
    const dense = read("BP/features/niobium_end_dense_vein.json")["minecraft:ore_feature"];
    assert.ok(dense.count > 0);
    assert.deepEqual(dense.replace_rules[0].may_replace, ["minecraft:end_stone","utilitycraft:end_sand","utilitycraft:duskstone","utilitycraft:ossuary_slate"]);
    assert.deepEqual(rule("niobium_end_dense_vein_rule").distribution.y.extent,[29,53]);
    assert.equal(rule("niobium_end_vein_rule").distribution.iterations,3);
});

test("Deep slate preserves mineral placement and can be carved and decorated", () => {
    const slate = "utilitycraft:ossuary_slate";
    assert.equal(feature("slate").places_block, slate);
    assert.equal(feature("lining_slate").places_block, slate);
    for (const name of ["hollow", "lining_ossuary_ash", "lining_fossil_crystal",
        "lining_fossil_bone", "lining_mineralized_bone"]) {
        assert.ok(feature(name).may_replace.includes(slate), name);
    }
    const target = id => Object.values(read("BP/features/" + id + ".json"))[1];
    for (const prefix of ["ae_ore_end_", "ae_ore_end_dense_"]) {
        const route = target(prefix + "block_feature");
        assert.equal(route.early_out, "first_success");
        const [stone, deep] = route.features.map(id => target(id.split(":")[1]));
        assert.deepEqual(stone.may_replace, ["minecraft:end_stone"]);
        assert.deepEqual(deep.may_replace, [slate]);
        assert.equal(deep.places_block.name, stone.places_block);
        assert.deepEqual(deep.may_not_attach_to, stone.may_not_attach_to);
        assert.ok(target(prefix + "crystal_block_feature").may_replace.includes(slate));
    }
    assert.ok(target("niobium_end_vein").replace_rules.some(r => r.may_replace.includes(slate)));
});

test("Regional Ossuary profiles agree at landmarks and leave dry geode cores", () => {
    const seen = new Set(), pools = new Set();
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
        const x = i*768+416, z = j*512+256;
        const v = {worldx:x, worldz:z, at_os_i:136};
        terrain(v);
        if (!v.at_os_active) continue;
        column(v);
        assert.ok(!v.at_os_wet && v.at_os_fault >= 33);
        if (seen.has(v.at_os_style)) continue;
        seen.add(v.at_os_style);
        for (let dx = -192; dx <= 192; dx += 16) for (let dz = -160; dz <= 160; dz += 16) {
            const point = {worldx:x+dx,worldz:z+dz};
            const ground = {...point, at_os_i:136};
            terrain(ground);
            column(ground);
            landmarks(point);
            site(point);
            assert.equal(point.at_os_top, ground.at_os_top);
            assert.equal(point.at_os_fault, ground.at_os_fault);
            if (ground.at_os_wet) assert.ok(ground.at_os_radius > 33 && ground.at_os_top === 69);
            if (point.at_os_anchor && !point.at_os_core && point.at_os_fault > 11) pools.add(point.at_os_pool);
        }
    }
    assert.equal(seen.size, 4);
    assert.equal(pools.size, 3);
});
