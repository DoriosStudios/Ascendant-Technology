import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const json = file => JSON.parse(readFileSync(file, "utf8"));
const id = name => "utilitycraft:" + name;
const feature = name => {
    const definition = json("BP/features/" + name + ".json");
    const body = definition[Object.keys(definition).find(key => key.startsWith("minecraft:"))];
    assert.equal(body.description.identifier, id(name));
    return body;
};
const plains = name => feature("corrupted_end_plains_" + name);
const plants = ["corrupted_tuft", "corrupted_plume", "dusk_lily", "veil_orchid"];

test("The grove uses localized, registered 16x16 blocks with matching loot", () => {
    const atlas = json("RP/textures/terrain_texture.json").texture_data;
    const sounds = json("RP/blocks.json");
    const languages = json("RP/texts/languages.json").map(lang => readFileSync("RP/texts/" + lang + ".lang", "utf8"));
    for (const name of [...plants, "end_dirt", "corrupted_roots", "corrupted_vine"]) {
        const block = json("BP/blocks/nature/" + name + ".json")["minecraft:block"];
        const c = block.components;
        assert.equal(block.description.identifier, id(name));
        assert.equal(json("BP/" + c["minecraft:loot"]).pools[0].entries[0].name, id(name));
        assert.ok(sounds[id(name)].sound);
        const key = c["minecraft:material_instances"]["*"].texture;
        const image = readFileSync("RP/" + atlas[key].textures + ".png");
        assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [16, 16]);
        for (const lang of languages) assert.ok(lang.includes("tile." + id(name) + ".name="));
        if (plants.includes(name) || name === "corrupted_vine") {
            const [filter] = c["minecraft:placement_filter"].conditions;
            assert.equal(c["minecraft:collision_box"], false);
            if (plants.includes(name)) {
                assert.deepEqual(filter.allowed_faces, ["up"]);
                assert.ok(filter.block_filter.includes(id("end_sand")));
                const placement = plains(name);
                assert.equal(placement.places_block, id(name));
                assert.deepEqual(placement.may_attach_to.bottom, ["corrupted_grass", "end_dirt"].map(id));
            } else {
                assert.deepEqual(filter.allowed_faces, ["down"]);
                assert.deepEqual(filter.block_filter, ["corrupted_leaves", "corrupted_vine"].map(id));
            }
        }
    }
});

test("Grass and dirt share the original sand base and trees require corrupted ground", () => {
    assert.deepEqual(plains("column").features, ["corrupted_end_plains_surface", "corrupted_end_plains_sand_layers", "forest_ores"].map(id));
    assert.equal(plains("sand_layers").places_feature, id("outer_end_surface_sand"));
    assert.deepEqual(plains("dirt").may_replace, ["minecraft:end_stone"]);
    assert.deepEqual(plains("root_bed").may_replace, [id("corrupted_grass")]);
    assert.equal(plains("tree").distribution.y, -1);
    const paths = plains("vegetation").features;
    for (const [path, weight] of paths) {
        assert.ok(weight > 0);
        feature(path.split(":")[1]);
    }
    assert.equal(paths.length, plants.length + 2);
});

// The three templates store little-endian lists of integers. Skip the second (fluid) layer.
function firstLayer(file) {
    const buf = readFileSync(file);
    const size = buf.indexOf(Buffer.from("\x09\x04\x00size\x03")) + 8;
    assert.ok(size >= 8);
    const dims = [4, 8, 12].map(i => buf.readInt32LE(size + i));
    const start = buf.indexOf(Buffer.from("\x09\x0d\x00block_indices\x09")) + 17;
    assert.ok(start >= 17);
    assert.equal(buf.readUInt8(start + 4), 3);
    const length = buf.readInt32LE(start + 5);
    assert.equal(length, dims.reduce((x,y) => x*y));
    const palette = ["corrupted_log", "corrupted_leaves", "corrupted_vine", "corrupted_roots"]
        .sort((a,b) => buf.indexOf(id(a)) - buf.indexOf(id(b)));
    for (const name of palette) assert.ok(buf.includes(id(name)));
    return { dims, cells: Array.from({ length }, (_, i) => palette[buf.readInt32LE(start + 9 + 4*i)]) };
}

test("All three trees have buried roots, broad trunks and supported vine chains", () => {
    const { x, y, z } = plains("buried_roots").distribution;
    assert.equal(y, -1);
    assert.equal(plains("crowns").features.length, 3);
    for (const [path] of plains("crowns").features) {
        const tree = feature(path.split(":")[1]);
        assert.equal(tree.facing_direction, "random");
        assert.equal(tree.rotate_around_center, true);
        assert.ok(!tree.constraints.block_intersection.block_allowlist.includes(id("corrupted_log")));
        const { dims: [w, h, d], cells } = firstLayer("BP/structures/" + tree.structure_name.replace(":", "/") + ".mcstructure");
        assert.equal(w, 1 - 2*x);
        assert.equal(d, 1 - 2*z);
        assert.ok(h >= 17);
        const at = (i,j,k) => cells[(i*h+j)*d+k];
        assert.equal(at(-x,0,-z), "corrupted_roots");
        for (const dx of [0,1]) for (const dz of [0,1]) assert.equal(at(dx-x,3,dz-z), "corrupted_log");
        let vines = 0;
        cells.forEach((block, i) => {
            if (block !== "corrupted_vine") return;
            assert.ok(["corrupted_leaves", "corrupted_vine"].includes(cells[i+d]));
            if (cells[i+d] === "corrupted_leaves") vines++;
        });
        assert.ok(vines >= 8);
    }
});

test("Forest cover follows world positions and selects one plant pool per attempt", () => {
    const choose = new Function("v", "math", plains("habitat").distribution.iterations);
    const math = {abs: Math.abs, sin: a => Math.sin(a*Math.PI/180), cos: a => Math.cos(a*Math.PI/180)};
    const gates = plains("canopy").features.map(name => feature(name.split(":")[1]));
    const hits = new Set();
    for (let worldx = -2100; worldx < -1600; worldx += 3) for (let worldz = -64; worldz < 64; worldz += 3) {
        const v = {worldx, worldz};
        assert.equal(choose(v, math), 1);
        hits.add(v.at_cp_cover);
    }
    assert.equal(hits.size, 4);
    for (const at_cp_cover of hits) {
        const pools = gates.filter(g => new Function("v","return " + g.distribution.iterations)({at_cp_cover}));
        assert.equal(pools.length, 1);
        const entries = feature(pools[0].places_feature.split(":")[1]).features;
        assert.equal(entries.reduce((sum, [,weight]) => sum + weight, 0), 44);
        for (const [plant] of entries) feature(plant.split(":")[1]);
    }
});
