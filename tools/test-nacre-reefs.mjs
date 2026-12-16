import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = file => readFileSync(file, "utf8");
const json = file => JSON.parse(read(file));
const feature = (name, type) => json("BP/features/nacre_" + name + ".json")["minecraft:" + type + "_feature"];
const id = name => "utilitycraft:" + name;

test("Four separate reef candidates per outer region require island support", () => {
    const rule = json("BP/feature_rules/nacre_reefs_rule.json")["minecraft:feature_rules"];
    assert.equal(rule.conditions["minecraft:biome_filter"][0].value, "the_end");
    const support = feature("support", "scatter").distribution;
    const locate = new Function("v","q","math",rule.distribution.y);
    const gate = new Function("v","q","math","return " + support.iterations);
    function place(worldx, worldz, heightmap = () => 64) {
        const v = { worldx, worldz }, q = { heightmap };
        const height = locate(v, q, Math);
        return gate(v, q, Math) ? [worldx + support.x, height + support.y, worldz + support.z] : null;
    }
    for (const [x,z] of [[1728,0],[-2112,-256],[192,1792]]) {
        const hits = [];
        for (let i = -64; i < 64; i += 16) for (let j = -64; j < 64; j += 16) {
            const target = place(x+i,z+j);
            if (target) hits.push(target);
        }
        assert.equal(hits.length,4);
        for (const [u,h,v] of hits) {
            assert.equal(h,59);
            assert.equal(Math.abs(u-x),24);
            assert.equal(Math.abs(v-z),24);
        }
    }
    assert.equal(place(160,-32), null);
    assert.equal(place(1696,16,() => 0), null);
    assert.equal(place(1696,16,(x,z) => x === 1722 && z === 24 ? 0 : 64), null);
});

test("Nacre banks follow successful basins within the same three chunks per axis", () => {
    assert.equal(existsSync("BP/feature_rules/nacre_banks_rule.json"), false);
    const support = feature("support", "scatter");
    assert.equal(support.places_feature, id("nacre_reef"));
    assert.deepEqual(feature("reef", "sequence").features, [id("nacre_basins"), id("nacre_finish")]);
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
        assert.deepEqual([w,h,d],[45,14,45]);
        assert.equal(template.rotate_around_center, true);
        const anchor = feature("support", "scatter").distribution;
        for (const [center, size] of [[anchor.x, w], [anchor.z, d]]) {
            const radius = Math.floor(size / 2);
            assert.deepEqual([center - radius, center + radius], [-14, 30]);
        }
        const allowed = template.constraints.block_intersection.block_allowlist;
        for (const block of ["minecraft:chorus_plant", "minecraft:chorus_flower", id("end_aetherium_ore"),
            id("end_niobium_ore"), id("end_dense_niobium_ore")]) assert.ok(allowed.includes(block));
        const offset = buf.indexOf(Buffer.from("\x09\x0d\x00block_indices\x09")) + 17;
        assert.equal(buf.readInt32LE(offset+5),w*h*d);
        const index = (x,y,z) => buf.readInt32LE(offset+9+4*((x*h+y)*d+z));
        // Palette entry 11 is Nacre Stone with the habitat candidate state.
        const at = (x,y,z) => index(x,y,z) === 11 ? 2 : index(x,y,z);
        assert.ok(buf.includes(id("habitat")));
        let cursor = offset;
        for (const name of ["minecraft:air","minecraft:water", ...["nacre_stone","pearl_shelf","dawn_coral",
            "rose_coral","pearl_bud","nacre_fan","nacre_colony","nacre_colony","nacre_colony","nacre_stone"].map(id)]) {
            cursor = buf.indexOf(name,cursor+1);
            assert.ok(cursor > 0);
        }
        const depths = new Set();
        let colonies = 0, candidates = 0;
        for (let x=0; x<w; x++) for (let z=0; z<d; z++) {
            const around = y => [at(x-1,y,z),at(x+1,y,z),at(x,y,z-1),at(x,y,z+1)];
            let depth = 0;
            for (let y=0; y<h; y++) {
                const block = at(x,y,z);
                if (index(x,y,z) === 11) candidates++;
                if (block === 1) {
                    depth++;
                    assert.ok(x && z && y && x<w-1 && z<d-1);
                    assert.ok([...around(y),at(x,y-1,z)].every(t => [1,2,3].includes(t)));
                }
                if (block >= 8) {
                    colonies++;
                    assert.equal(at(x,y-1,z),2);
                    assert.ok(around(y-1).includes(1));
                }
            }
            if (depth) depths.add(depth);
        }
        assert.deepEqual(depths,new Set([1,2,3]));
        assert.equal(colonies,9);
        assert.equal(candidates,1);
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
