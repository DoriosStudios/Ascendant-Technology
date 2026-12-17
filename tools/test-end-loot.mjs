import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { residueProcessorRecipes } from "../BP/scripts/config/recipes/residueProcessor.js";

const read = file => JSON.parse(readFileSync(file, "utf8"));
const atlas = read("RP/textures/item_texture.json").texture_data;
function loot(name, adult = false) {
    const mob = read("BP/entities/" + (adult ? "" : "mobs/") + name + ".json")["minecraft:entity"];
    if (adult) assert.ok(!mob.component_groups["utilitycraft:baby"]["minecraft:loot"]);
    const source = adult ? mob.component_groups["utilitycraft:adult"] : mob.components;
    return read("BP/" + source["minecraft:loot"].table).pools.flatMap(pool => pool.entries.map(e => e.name));
}

function checkItem(folder, id) {
    const item = read("BP/items/" + folder + "/" + id + ".json")["minecraft:item"];
    assert.equal(item.description.identifier, "utilitycraft:" + id);
    const icon = atlas[item.components["minecraft:icon"]].textures;
    const png = readFileSync("RP/" + icon + ".png");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [16, 16]);
    for (const lang of read("RP/texts/languages.json")) {
        const text = readFileSync("RP/texts/" + lang + ".lang", "utf8");
        assert.equal(text.split("item.utilitycraft:" + id + "=").length, 2);
    }
    return item.components;
}

test("Each End cut has a raw drop, four cooking stations and a more nutritious cooked item", () => {
    for (const [name, cut, adult] of [["end_pig", "end_chop", true], ["soul_goat", "soul_haunch", true],
        ["shardhart", "crystal_venison"], ["duskback", "dusk_ribs"]]) {
        const recipe = read("BP/recipes/items/" + cut + ".json")["minecraft:recipe_furnace"];
        assert.ok(loot(name, adult).includes(recipe.input));
        assert.equal(recipe.input, "utilitycraft:raw_" + cut);
        assert.equal(recipe.output, "utilitycraft:" + cut);
        assert.deepEqual(recipe.tags, ["furnace", "smoker", "campfire", "soul_campfire"]);
        const raw = checkItem("food", "raw_" + cut);
        const cooked = checkItem("food", cut);
        assert.ok(cooked["minecraft:food"].nutrition > raw["minecraft:food"].nutrition);
    }
});

test("Marrowsworn flesh produces leather and End elites retain separate loot tables", () => {
    checkItem("misc", "corrupted_flesh");
    assert.deepEqual(loot("marrowsworn"), ["minecraft:bone", "utilitycraft:corrupted_flesh"]);
    assert.deepEqual(residueProcessorRecipes["utilitycraft:corrupted_flesh"].outputs,
        [{ item: "minecraft:leather", amount: 1, chance: 1 }]);
    assert.equal(residueProcessorRecipes["utilitycraft:corrupted_flesh"].required, 1);
    assert.ok(loot("riftcaller").includes("minecraft:ender_pearl"));
    assert.ok(loot("end_phantom").includes("minecraft:phantom_membrane"));
});
