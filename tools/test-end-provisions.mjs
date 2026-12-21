import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));
const id = name => "utilitycraft:" + name;
const items = {
    nacre_pastille: [["end_nacre","end_nacre"], [["regeneration",200,0]]],
    dusk_preserve: [["dusk_lily","minecraft:chorus_fruit"], [["night_vision",3600,0],["speed",1800,0]]],
    frostbell_candy: [["frostbell","frozen_dark_matter_shard"], [["haste",1800,1],["slow_falling",600,0]]],
};

test("The three provisions use local ingredients and only Nacre removes Crystallized", () => {
    let onConsume;
    const effects = [], removed = [];
    const player = { typeId:"minecraft:player", addEffect:(name,ticks,opts) =>
        effects.push([name,ticks,opts?.amplifier ?? 0]) };
    runInNewContext(read("BP/scripts/features/endProvisions.js").replace(/^import .*;$/gm, ""), {
        DoriosLib:{registry:{itemComponent(key, handlers) {
            assert.equal(key,"ascendant:end_provision");
            onConsume = handlers.onConsume;
        }}},
        removeStatsCoreEffect(source,key) { assert.equal(source,player); removed.push(key); },
    });
    for (const [name,[ingredients,expected]] of Object.entries(items)) {
        const item = json("BP/items/food/"+name+".json")["minecraft:item"];
        assert.ok(item.components["ascendant:end_provision"]);
        assert.equal(item.components["minecraft:food"].can_always_eat,true);
        const recipe = json("BP/recipes/items/"+name+".json")["minecraft:recipe_shapeless"];
        assert.equal(recipe.result.item,item.description.identifier);
        assert.deepEqual(recipe.ingredients.map(i=>i.item),
            [...ingredients.map(i=>i.includes(":")?i:id(i)), "minecraft:sugar"]);
        assert.deepEqual(recipe.unlock,[recipe.ingredients[0]]);
        onConsume({source:player,itemStack:{typeId:id(name)}});
        assert.deepEqual(effects.splice(0),expected);
        assert.deepEqual(removed.splice(0),name==="nacre_pastille"?["crystallized"]:[]);
    }
});

test("Reefling life cycle, flower lures and goat breeding retain existing foods", () => {
    const entity = name => json("BP/entities/"+name+".json")["minecraft:entity"];
    const r = entity("mobs/reefling");
    for (const name of ["minecraft:entity_spawned",id("reefling_natural_spawn"),"minecraft:ageable_grow_up"])
        assert.ok(r.events[name].add.component_groups.includes(id("adult")));
    assert.ok(r.events["minecraft:entity_born"].add.component_groups.includes(id("baby")));
    assert.deepEqual(r.component_groups[id("adult")]["minecraft:breedable"].breed_items,[id("end_nacre")]);
    const goat = entity("soul_goat").component_groups[id("adult")]["minecraft:breedable"];
    assert.deepEqual(goat.breed_items,["minecraft:wheat",id("frostbell")]);
    assert.ok(entity("mobs/bloomling").components["minecraft:behavior.tempt"].items.includes(id("dusk_lily")));
});

test("New terrain and provisions resolve to 16px sprites and translated names", () => {
    const blocks = ["shell_band","shell_limestone","coral_rim","tide_vine","tide_drop","sea_lace","rime_chimes","dusk_catkin"];
    for (const name of blocks.concat(Object.keys(items))) {
        const block = blocks.includes(name);
        const atlas = json("RP/textures/"+(block?"terrain":"item")+"_texture.json").texture_data;
        const png = readFileSync("RP/"+atlas["utilitycraft_"+name].textures+".png");
        assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[16,16]);
        const key = block ? "tile."+id(name)+".name=" : "item."+id(name)+"=";
        for (const lang of json("RP/texts/languages.json"))
            assert.equal(read("RP/texts/"+lang+".lang").split(key).length,2,lang+" "+name);
        if (block) {
            const def = json("BP/blocks/nature/"+name+".json")["minecraft:block"];
            assert.equal(def.description.identifier,id(name));
            assert.ok(json("BP/"+def.components["minecraft:loot"]).pools.length);
        }
    }
});
