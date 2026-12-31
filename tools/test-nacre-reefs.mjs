import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = file => readFileSync(file, "utf8");
const json = file => JSON.parse(read(file));
const feature = (name, type) => json("BP/features/nacre_" + name + ".json")["minecraft:" + type + "_feature"];
const id = name => "utilitycraft:" + name;

test("Nacre reefs span up to ten basins, including supported shelves above void", () => {
    const rule = json("BP/feature_rules/nacre_reefs_rule.json")["minecraft:feature_rules"];
    assert.equal(rule.conditions["minecraft:biome_filter"][0].value, "the_end");
    const support = feature("support", "scatter").distribution;
    const locate = new Function("v","q","math",rule.distribution.y);
    const gate = new Function("v","q","math","return " + support.iterations);
    function place(worldx, worldz, heightmap = () => 64) {
        const v = { worldx, worldz }, q = { heightmap };
        const height = locate(v, q, {floor:Math.floor, abs:Math.abs, mod:(x,y) => x % y});
        return gate(v, q, Math) ? [worldx + support.x, height + support.y, worldz + support.z] : null;
    }
    for (let col = -6; col <= 6; col++) for (let row = -10; row <= 10; row++) {
        const x = 768*col + 192, z = 256*row;
        const hits = [];
        for (let i = -128; i < 128; i += 16) for (let j = -128; j < 128; j += 16) {
            const target = place(x+i,z+j);
            if (target) hits.push(target);
        }
        if (Math.hypot(x,z) <= 1550 || Math.abs(11*col + 7*row) % 5 !== 0) {
            assert.equal(hits.length, 0);
            continue;
        }
        assert.equal(hits.length,10);
        for (const [u,h,v] of hits) {
            assert.ok(h >= 46 && h <= 49);
            assert.ok(Math.abs(u-x)<=56 && Math.abs(v-z)<=72);
            assert.deepEqual(place(u-8,v-8,()=>0), [u,h,v]);
            assert.equal(place(u-8,v-8,(i,j) => i===u+18 && j===v ? 100 : 60), null);
            assert.ok(hits.some(([a,,b]) => Math.hypot(a-u,b-v) === 48));
            assert.ok(hits.every(([a,,b]) => (a===u && b===v) || Math.max(Math.abs(a-u), Math.abs(b-v)) >= 48));
        }
    }
});

test("Nacre banks follow successful basins within the same three chunks per axis", () => {
    assert.equal(existsSync("BP/feature_rules/nacre_banks_rule.json"), false);
    const support = feature("support", "scatter");
    assert.equal(support.places_feature, id("nacre_reef"));
    assert.deepEqual(feature("reef", "sequence").features, [id("nacre_layout"), id("nacre_finish")]);
    assert.deepEqual(feature("finish", "aggregate").features, [id("nacre_bank_chunk"), id("reef_ores")]);
    const bank = feature("bank_chunk", "scatter").distribution;
    const count = new Function("v", bank.iterations);
    const dx = new Function("v", "math", bank.x);
    const dz = new Function("v", "math", "return " + bank.z);
    const v = { worldy: 59 }, math = { floor: Math.floor, mod: (a,b) => a % b };
    const positions = new Set();
    const total = count(v);
    for (let i = 0; i < total; i++) {
        const x = support.distribution.x + dx(v, math);
        const z = support.distribution.z + dz(v, math);
        assert.ok(x >= -16 && x < 32 && z >= -16 && z < 32);
        positions.add(x + "," + z);
    }
    assert.equal(positions.size, 48 * 48);
});

// Read the first little-endian block layer and check the palette order used by the templates.
for (const [path] of feature("basins","weighted_random").features) {
    test(path + " contains its water and supports every colony", () => {
        const template = feature(path.split("nacre_")[1],"structure_template");
        assert.equal(template.structure_name, path);
        const buf = readFileSync("BP/structures/" + path.replace(":","/") + ".mcstructure");
        const size = buf.indexOf(Buffer.from("\x09\x04\x00size\x03")) + 8;
        const [w,h,d] = [4,8,12].map(i => buf.readInt32LE(size+i));
        assert.deepEqual([w,h,d],[47,36,47]);
        assert.equal(template.rotate_around_center, true);
        const anchor = feature("support", "scatter").distribution;
        for (const [center, size] of [[anchor.x, w], [anchor.z, d]]) {
            const radius = Math.floor(size / 2);
            assert.deepEqual([center - radius, center + radius], [-15, 31]);
        }
        const allowed = template.constraints.block_intersection.block_allowlist;
        for (const block of ["minecraft:chorus_plant", "minecraft:chorus_flower", id("end_aetherium_ore"),
            id("end_niobium_ore"), id("end_dense_niobium_ore")]) assert.ok(allowed.includes(block));
        const offset = buf.indexOf(Buffer.from("\x09\x0d\x00block_indices\x09")) + 17;
        assert.equal(buf.readInt32LE(offset+5),w*h*d);
        const index = (x,y,z) => buf.readInt32LE(offset+9+4*((x*h+y)*d+z));
        const at = index;
        assert.ok(!buf.includes(id("habitat")));
        let cursor = offset;
        for (const name of ["minecraft:air","minecraft:water", ...["nacre_stone","pearl_shelf","dawn_coral",
            "rose_coral","pearl_bud","nacre_fan","nacre_colony","nacre_colony","nacre_colony"].map(id)]) {
            cursor = buf.indexOf(name,cursor+1);
            assert.ok(cursor > 0);
        }
        // The tips of the four banks face adjacent shelves across a one-block gap.
        for (const [x,z] of [[0,23],[46,23],[23,0],[23,46]]) {
            assert.ok([2,3].includes(at(x,20,z)));
            assert.ok(at(x,21,z) <= 0 && at(x,22,z) <= 0);
        }
        const depths = new Set();
        let colonies = 0, falls = 0, drops = 0, bands = 0, tables = 0;
        const solids = new Set();
        const family = path.split("nacre_")[1];
        for (const name of ["shell_limestone","shell_band","tide_vine","tide_drop","sea_lace","coral_rim"].map(id).concat("minecraft:flowing_water")) {
            cursor = buf.indexOf(name,cursor+1);
            assert.ok(cursor > 0);
        }
        for (let x=0; x<w; x++) for (let z=0; z<d; z++) {
            const around = y => [at(x-1,y,z),at(x+1,y,z),at(x,y,z-1),at(x,y,z+1)];
            let depth = 0;
            for (let y=0; y<h; y++) {
                const block = at(x,y,z);
                if (block > 1 && block !== 17) solids.add((x*h+y)*d+z);
                if (block === 12) bands++;
                if (block === 16) tables++;
                if (block === 14) drops++;
                if ([13,14].includes(block)) assert.ok([2,3,4,5,11,12,13,16].includes(at(x,y+1,z)));
                if ([7,15].includes(block)) assert.ok([2,3].includes(at(x,y-1,z)));
                if (block === 17) {
                    falls++;
                    assert.ok([1,17].includes(at(x,y-1,z)));
                    if (at(x,y+1,z) !== 17) assert.ok(around(y).includes(1));
                }
                if (block === 1) {
                    depth++;
                    assert.ok(x && z && y && x<w-1 && z<d-1);
                    assert.ok([...around(y),at(x,y-1,z)].every(t => [1,2,3,17].includes(t)));
                }
                if (block >= 8 && block <= 10) {
                    colonies++;
                    assert.equal(at(x,y-1,z),2);
                    assert.ok(around(y-1).includes(1));
                }
            }
            if (depth) depths.add(depth);
        }
        assert.deepEqual(depths,new Set([1,2,3]));
        assert.equal(colonies,9);
        assert.equal(falls > 0, ["lagoon","atoll","twins","crown"].includes(family));
        assert.equal(drops > 0, ["lagoon","strait","inlet"].includes(family));
        assert.equal(bands > 0, ["crescent","atoll","twins"].includes(family));
        assert.ok(tables > 0);
        // All solids, including hanging plants and fossil ribs, connect to the bank.
        const stack = [solids.values().next().value];
        solids.delete(stack[0]);
        while (stack.length) {
            const i = stack.pop(), z = i%d, y = Math.floor(i/d)%h;
            const visit = j => { if (solids.delete(j)) stack.push(j); };
            visit(i+h*d); visit(i-h*d);
            if (z) visit(i-1);
            if (z<d-1) visit(i+1);
            if (y) visit(i-d);
            if (y<h-1) visit(i+d);
        }
        assert.equal(solids.size,0);
    });
}

test("Nacre only ripens beside water and a persistent harvest yields one item", () => {
    let handlers, age = 0, water = "minecraft:water", drops = [];
    const DoriosLib = { registry: { blockComponent(name, callbacks) {
        assert.equal(name, id("nacre_growth"));
        handlers = callbacks;
    } } };
    class ItemStack { constructor(typeId, amount) { Object.assign(this,{typeId,amount}); } }
    const src = read("BP/scripts/features/blocks/nacreColony.js").replace(/^import .*;$/gm,"").replaceAll("export ","");
    const api = runInNewContext(src + "\n({ harvestNacre, canGrowNacre, COLONY })", { DoriosLib, ItemStack });
    const permutation = value => ({ getState: () => value, withState: (_, next) => permutation(next) });
    const block = { typeId: api.COLONY, location: { x:0,y:1,z:0 }, center() { return this.location; },
        get permutation() { return permutation(age); }, setPermutation(p) { age = p.getState(); },
        dimension: { getBlock: pos => pos ? { typeId: pos.x || pos.y || pos.z ? water : id("nacre_stone") } : block,
            spawnItem(item) { drops.push(item); } } };
    handlers.onTick({block});
    water = id("dark_matter_liquid");
    handlers.onTick({block});
    assert.equal(age,1);
    water = "minecraft:water";
    handlers.onTick({block});
    handlers.onPlayerInteract({block,player:{}});
    assert.equal(age,0);
    assert.deepEqual(drops,[new ItemStack(id("end_nacre"),1)]);
    assert.equal(api.harvestNacre(block),false);

    const machine = read("BP/scripts/features/machines/verdantCultivator.js");
    const action = machine.slice(machine.indexOf("function executeOperation"),machine.indexOf("function growCrop"));
    const execute = runInNewContext(action+"\nexecuteOperation", { ...api, isMature: () => true, scheduleDropCollection() {} });
    const operation = { harvestTargets: [{spec:{cropBlockId:api.COLONY}}], plantTargets:[] };
    age = 2;
    water = "minecraft:air";
    assert.equal(execute(block,operation).harvested,0);
    water = "minecraft:water";
    assert.equal(execute(block,operation).harvested,1);
    assert.equal(age,0);
    assert.equal(drops.length,2);
});

test("Reef materials, growth stages and propagation recipe resolve in both packs", () => {
    const atlas = json("RP/textures/terrain_texture.json").texture_data;
    const items = json("RP/textures/item_texture.json").texture_data;
    const locales = json("RP/texts/languages.json").map(lang => read("RP/texts/" + lang + ".lang"));
    function tile(path) {
        const data = readFileSync("RP/" + path + ".png");
        assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[16,16]);
    }
    for (const name of ["nacre_stone","pearl_shelf","dawn_coral","rose_coral","pearl_bud","nacre_fan","nacre_colony"]) {
        const block = json("BP/blocks/nature/" + name + ".json")["minecraft:block"];
        assert.equal(block.description.identifier,id(name));
        assert.equal(json("BP/" + block.components["minecraft:loot"]).pools[0].entries[0].name,id(name));
        for (const {components} of [block,...(block.permutations ?? [])]) {
            const materials = components["minecraft:material_instances"] ?? block.components["minecraft:material_instances"];
            tile(atlas[materials["*"].texture].textures);
        }
        for (const text of locales) assert.ok(text.includes("tile." + id(name) + ".name="));
    }
    const nacre = json("BP/items/ore_related/end_nacre.json")["minecraft:item"];
    tile(items[nacre.components["minecraft:icon"]].textures);
    for (const text of locales) assert.ok(text.includes("item." + nacre.description.identifier + "="));
    const recipe = json("BP/recipes/blocks/general/nacre_colony.json")["minecraft:recipe_shapeless"];
    assert.deepEqual(recipe.result,{item:id("nacre_colony"),count:2});
    assert.deepEqual(recipe.ingredients.map(i => i.item),[id("nacre_colony"),...Array(4).fill(id("end_nacre"))]);
});

test("End Stone tapers under the connected reef before the basins are placed", () => {
    const rule = json("BP/feature_rules/nacre_foundation_rule.json")["minecraft:feature_rules"];
    assert.equal(rule.conditions.placement_pass, "after_surface_pass");
    assert.equal(rule.conditions["minecraft:biome_filter"][0].value, "the_end");
    const locate = new Function("v", "math", rule.distribution.y);
    const basin = new Function("v", "math", json("BP/feature_rules/nacre_reefs_rule.json")["minecraft:feature_rules"].distribution.y);
    const chunk = feature("foundation", "scatter").distribution;
    const scan = new Function("v", chunk.iterations);
    const dx = new Function("v", "math", chunk.x);
    const height = new Function("v", "math", chunk.y);
    const math = Object.create(Math);
    math.mod = (x,y) => x % y;
    math.sin = x => Math.sin(x * Math.PI / 180);
    math.cos = x => Math.cos(x * Math.PI / 180);
    assert.equal(feature("basins","weighted_random").features.length, 8);
    assert.deepEqual(feature("end_stone","single_block").may_replace, ["minecraft:air"]);
    assert.equal(feature("end_stone","single_block").places_block, "minecraft:end_stone");
    assert.deepEqual(feature("terrace","aggregate").features, [id("nacre_strata"), id("nacre_cap")]);
    assert.equal(feature("crust","single_block").places_block, id("pearl_shelf"));
    for (const col of [-6, -4, 0, 3, 5]) for (const row of [-2, 0, 1, 3]) {
        const center = 768 * col + 192, z = row * 256;
        const active = Math.hypot(center,z) > 1550 && Math.abs(11*col + 7*row) % 5 === 0;
        let count = 0;
        for (let x = center-112; x < center+112; x+=16) for (let j=z-128; j<z+128; j+=16) {
            const v = { worldx:x, worldz:j };
            locate(v,math);
            const total = scan(v);
            if (!active) assert.equal(total, 0);
            const level = basin({ ...v },math);
            if (level) count++;
            for (let i=0; i<total; i++) {
                dx(v,math);
                const top = height(v,math);
                const depth = v.at_nr_depth;
                if (level && i===136) {
                    assert.ok(v.at_nr_cap && top >= level-4 && depth >= 20);
                }
                if (Math.abs(v.at_nr_a)<=48 && Math.abs(v.at_nr_b)<=24) assert.ok(v.at_nr_cap && depth>=16);
                if (Math.abs(v.at_nr_b)>=119 || Math.abs(v.at_nr_a)>=100) assert.equal(depth,0);
                if (depth) assert.ok(top-depth>0 && top<=71);
            }
        }
        assert.equal(count,active ? 10 : 0);
    }
});

test("Reef layouts share one regional style and resolve a single supported basin", () => {
    const locate = new Function("v","math", json("BP/feature_rules/nacre_reefs_rule.json")["minecraft:feature_rules"].distribution.y);
    const gates = feature("layout","aggregate").features.map(key => feature(key.split("nacre_")[1],"scatter"));
    const templates = new Set(feature("basins","weighted_random").features.map(([key]) => key));
    const pools = new Set();
    for (let col = -15; col <= 15; col++) for (let row = -14; row <= 14; row++) {
        const styles = new Set();
        for (let x = -64; x <= 48; x += 16) for (let z = -80; z <= 64; z += 48) {
            const v = {worldx: col*768+192+x, worldz: row*256+z};
            locate(v, {floor:Math.floor, abs:Math.abs, mod:(a,b) => a%b});
            if (!v.at_nr_candidate) continue;
            styles.add(v.at_nr_style);
            pools.add(v.at_nr_pool);
            const chosen = gates.filter(g => new Function("v","return "+g.distribution.iterations)(v));
            assert.equal(chosen.length,1);
            const key = chosen[0].places_feature;
            if (templates.has(key)) continue;
            for (const [entry] of feature(key.split("nacre_")[1],"weighted_random").features) {
                const basin = feature(entry.split("nacre_")[1],"structure_template");
                assert.ok(templates.has(basin.structure_name));
                const source = feature(basin.structure_name.split("nacre_")[1],"structure_template");
                assert.deepEqual(basin.constraints, source.constraints);
                assert.equal(basin.rotate_around_center, true);
            }
        }
        assert.ok(styles.size <= 1);
    }
    assert.equal(pools.size,7);
});
