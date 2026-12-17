import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolveMatrixRecipes, matrixBookToken, matchMatrixRecipe } from "../BP/scripts/config/recipes/kyariumMatrix.js";
const read = file => JSON.parse(readFileSync(file, "utf8"));
const blank = "utilitycraft:divine_rod_blank";
const rod = "utilitycraft:divine_rod";
const recipes = resolveMatrixRecipes(() => true, true);

test("The Prism Flare supplies a single blank and polishing consumes six Incandescent Niobium", () => {
    const dir = "BP/loot_tables/";
    const sources = readdirSync(dir, { recursive: true }).filter(f => f.endsWith(".json") && readFileSync(dir + f, "utf8").includes(blank));
    assert.deepEqual(sources, ["entities/prism_flare.json"]);
    assert.deepEqual(read(dir + sources[0]).pools.at(-1), { rolls: 1, entries: [{ type: "item", name: blank }] });
    assert.ok(!recipes.some(r => r.output.typeId === blank));
    const recipe = recipes.find(r => r.output.typeId === rod);
    assert.equal(recipe.output.amount, 8);
    const items = recipe.grid.map(i => i && { ...i });
    assert.equal(items.filter(i => i?.typeId === blank).length, 4);
    const hot = items.filter(i => i?.typeId === "utilitycraft:incandescent_niobium");
    assert.equal(hot.length, 6);
    assert.equal(matchMatrixRecipe(items, recipes).recipe, recipe);
    hot[0].typeId = "utilitycraft:niobium";
    assert.equal(matchMatrixRecipe(items, recipes), undefined);
    for (const id of [blank, rod]) assert.ok(readFileSync("BP/scripts/config/recipes/duplicator.js", "utf8").includes('["' + id + '"'));
});

test("Matrix selectors, previews and rod guides stay aligned after removal of the blank recipe", () => {
    const ui = read("RP/ui/kyarium_matrix.json");
    const panels = {};
    function visit(node) {
        if (!node || typeof node !== "object") return;
        for (const [key, value] of Object.entries(node)) {
            panels[key] = value;
            visit(value);
        }
    }
    visit(ui);
    assert.ok(!ui.divine_rod_blank_guide);
    for (const { index, output } of recipes) {
        const key = matrixBookToken(index);
        const result = panels["result_" + index + "@kyarium_matrix.result_button"];
        assert.ok(JSON.stringify(result).includes("|p" + key + "|"));
        assert.ok(JSON.stringify(panels["option_" + index]).includes("|r" + key + "|"));
        if (index >= 19) assert.ok(result.$output_name.endsWith(output.typeId), result.$output_name);
    }
    const recipe = recipes.find(r => r.output.typeId === rod);
    const slots = ui.divine_rod_guide.controls;
    const icons = panels["available@kyarium_matrix.divine_rod_guide"];
    assert.equal(slots.length, recipe.grid.filter(Boolean).length);
    for (const slot of slots) {
        const icon = Object.values(slot)[0].controls[0]["icon@kyarium_matrix.ghost_icon"];
        const item = recipe.grid[Number(icon.$slot_control.split("_").at(-1))].typeId;
        if ([blank, "utilitycraft:incandescent_niobium"].includes(item))
            assert.equal(icons[icon.$ingredient], "textures/items/ores/" + item.split(":")[1]);
    }
});
