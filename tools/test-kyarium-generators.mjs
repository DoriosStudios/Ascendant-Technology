import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { decayTiers, resolveDecaySource } from "../BP/scripts/config/decayGenerator.js";

const read = path => readFileSync(path, "utf8").replace(/^\uFEFF/, "");
const json = path => JSON.parse(read(path));
const terrain = json("RP/textures/terrain_texture.json").texture_data;
const crafter = read("BP/scripts/config/recipes/crafter.js");
const folders = {
    solar_panel: "solar",
    thermo_generator: "thermo",
    furnator: "furnator",
    magmator: "magmator",
    wind_turbine: "wind_turbine",
    decay_generator: "decay_generator",
};

for (const [name, folder] of Object.entries(folders)) {
    test(`Kyarium ${name} scales Absolute by 128 and resolves both states and crafting`, () => {
        const id = `kyarium_${name}`;
        const block = tier => json(`BP/blocks/machinery/generators/${folder}/${tier}_${name}.json`)["minecraft:block"];
        const settings = tier => {
            const params = block(tier).components["utilitycraft:" + name];
            if (params.generator) return params.generator;
            const data = decayTiers[params.tier];
            assert.equal(data.id, block(tier).description.identifier);
            return { rate_speed_base: data.rate, energy_cap: data.capacity };
        };
        for (const key of ["rate_speed_base", "energy_cap"]) {
            assert.equal(settings("kyarium")[key], 128 * settings("absolute")[key]);
        }
        const machine = block("kyarium");
        assert.equal(machine.description.identifier, "utilitycraft:" + id);
        for (const state of ["off", "on"]) {
            const materials = state === "off" ? machine.components : machine.permutations
                .find(p => p.components["minecraft:material_instances"])?.components;
            const faces = Object.values(materials["minecraft:material_instances"]);
            for (const {texture} of faces.filter(f => f.texture !== "utilitycraft_wind_turbine" && f.texture !== "utilitycraft_wind_turbine_still")) {
                assert.ok(texture.startsWith(`utilitycraft_${id}_${state}`), texture);
                const path = terrain[texture].textures;
                assert.ok(path.includes("kyarium_"), path);
                const image = PNG.sync.read(readFileSync(`RP/${path}.png`));
                assert.equal(image.width, name === "decay_generator" ? 48 : faces.length > 2 ? 16 : 64);
                assert.equal(image.width, image.height);
            }
        }
        const subdir = name === "decay_generator" ? "decay_generator/" : "";
        const recipe = json(`BP/recipes/blocks/machinery/generators/${subdir}${id}.json`)["minecraft:recipe_shaped"];
        assert.equal(recipe.result.item, machine.description.identifier);
        const pattern = [...recipe.pattern.join("")].map(c => recipe.key[c].item.split(":")[1]).join(",");
        assert.ok(crafter.split('"' + pattern + '":')[1]?.trim().startsWith('{ output: "' + recipe.result.item + '"'));
    });
}

test("Kyarium decay keeps the niobium multiplier", () => {
    assert.equal(resolveDecaySource(6, "utilitycraft:niobium_block").rate, 4_096_000);
});

test("AT generators share a single localized creative group without duplicate entries", () => {
    const key = "at:itemGroup.name.generators";
    const categories = json("BP/item_catalog/crafting_item_catalog.json")["minecraft:crafting_items_catalog"].categories;
    const groups = categories.flatMap(category => category.groups);
    const matches = groups.filter(group => group.group_identifier?.name === key);
    assert.equal(matches.length, 1);
    const [group] = matches;
    const expected = [];
    for (const [name, folder] of Object.entries(folders)) {
        const tiers = name === "decay_generator" ? ["basic", "advanced", "expert", "ultimate", "absolute", "pure", "kyarium"] : ["absolute", "kyarium"];
        for (const tier of tiers) {
            const file = `BP/blocks/machinery/generators/${folder}/${tier}_${name}.json`;
            const { identifier, menu_category } = json(file)["minecraft:block"].description;
            assert.equal(menu_category.group, key, identifier);
            assert.ok(categories.find(c => c.category_name === menu_category.category)?.groups.includes(group));
            expected.push(identifier);
        }
    }
    assert.ok(expected.includes(group.group_identifier.icon));
    assert.deepEqual([...group.items].sort(), expected.sort());
    const entries = groups.flatMap(g => g.items ?? []);
    assert.deepEqual(entries.filter(id => expected.includes(id)).sort(), expected);
    for (const locale of json("RP/texts/languages.json")) {
        const labels = read(`RP/texts/${locale}.lang`).split(/\r?\n/).filter(line => line.startsWith(key + "="));
        assert.equal(labels.length, 1, locale);
        assert.ok(labels[0].includes("Ascendant Technology"), locale);
    }
});
