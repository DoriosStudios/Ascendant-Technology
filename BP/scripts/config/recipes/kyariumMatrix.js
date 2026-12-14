import { matrixComponentRecipes } from "./matrixComponents.js";
import { kyariumEquipmentRecipes } from "./kyariumEquipment.js";

export const kyariumIngotOutput = { typeId: "utilitycraft:kyarium", amount: 1 };

const baseFamilies = [
    "coal", "iron", "copper", "gold", "redstone", "lapis_lazuli", "diamond", "emerald",
    "nether_quartz", "ancient_debris", "netherite", "amethyst", "echo", "glowstone",
    "prismarine_crystal", "steel", "energized_iron", "lead", "silicon", "titanium",
    "tungsten", "aetherium_crystal", "refined_aetherium_crystal", "aetherium_metal",
    "niobium", "incandescent_niobium",
];
const bulkFamilies = ["cobblestone", "deepslate", "wood"];

// These are the material IDs needed by the known Survival routes. The AT
// Singularity IDs are always present, even with the supplying pack disabled.
const optionalRoutes = {
    sulfur: ["minecraft:sulfur"],
    cinnabar: ["minecraft:cinnabar"],
    // Heavy Machinery
    tin: ["utilitycraft:tin_ingot"],
    bronze: ["utilitycraft:tin_ingot", "utilitycraft:bronze_ingot"],
    fluorite: ["utilitycraft:fluorite_crystal"],
    darloonite: ["utilitycraft:darloonite_crystal"],
    charged_darloonite: ["utilitycraft:darloonite_crystal", "utilitycraft:charged_darloonite_crystal"],
    // Digital Storage and Energy Amplified
    fluxite: ["utilitycraft:fluxite"],
    flux: ["utilitycraft:flux"],
    null_crystal: ["utilitycraft:flux", "utilitycraft:null_crystal"],
    flux_crystal: ["utilitycraft:flux", "utilitycraft:null_crystal", "utilitycraft:flux_crystal"],
    // AE2 Bedrock is an independent add-on integrated by UtilityCraft.
    certus_quartz: ["ae2be:certus_quartz_crystal"],
    charged_certus: ["ae2be:charged_certus_quartz_crystal"],
    fluix: ["ae2be:charged_certus_quartz_crystal", "ae2be:fluix_crystal"],
};

// Append new guide slots to keep the existing UI tokens stable.
export const kyariumFamilyOrder = [...baseFamilies, ...Object.keys(optionalRoutes), "uranium", ...bulkFamilies, "dark_matter_crystal"];

const uraniumSieveOutputs = new Set([
    "utilitycraft:uranium_chunk",
    "utilitycraft:deepslate_uranium_chunk",
]);

export function providesUraniumSieveRoute(message, hasItem) {
    let payload;
    try {
        payload = JSON.parse(message);
    } catch {
        return false;
    }
    return Object.entries(payload ?? {}).some(([feed, drops]) =>
        Array.isArray(drops) && hasItem(feed) && drops.some(drop =>
            uraniumSieveOutputs.has(drop?.item) && hasItem(drop.item)
            && (drop.amount ?? 1) > 0 && (drop.chance ?? 0.1) > 0));
}

export function getKyariumIngredients(hasItem, uraniumSieveAvailable) {
    const ingredients = new Set([...baseFamilies, ...bulkFamilies].map(family => `utilitycraft:${family}_singularity`));
    for (const [family, route] of Object.entries(optionalRoutes)) {
        if (route.every(hasItem)) ingredients.add(`utilitycraft:${family}_singularity`);
    }
    if (uraniumSieveAvailable && hasItem("utilitycraft:uranium_ingot")) {
        ingredients.add("utilitycraft:uranium_singularity");
    }
    // Require the pre-Kyarium production chain, not just the shipped output item.
    if (["liquifier", "fluid_crystallizer", "energy_cell", "fluid_cell", "processing_module", "dark_matter_crystal"]
        .every(id => hasItem("utilitycraft:" + id))) {
        ingredients.add("utilitycraft:dark_matter_crystal_singularity");
    }
    return ingredients;
}

export function matchKyariumIngredients(items, ingredients) {
    const missing = new Set(ingredients);
    const slots = [];
    for (const [slot, item] of items.entries()) {
        if (!item) continue;
        if (!missing.delete(item.typeId)) return undefined;
        slots.push(slot);
    }
    return missing.size === 0 ? slots : undefined;
}

export const kyariumMatrixRecipes = [...matrixComponentRecipes, ...kyariumEquipmentRecipes];

export function matrixBookToken(index) {
    return index.toString(36);
}

export function matrixGuideToken(index) {
    return `~${"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"[index]}`;
}

export function resolveMatrixRecipes(hasItem, uraniumSieveAvailable) {
    const recipes = kyariumMatrixRecipes.flatMap(({ pattern, ingredients, output }, index) => {
        if (!hasItem(output.typeId) || !Object.values(ingredients).every(({ typeId }) => hasItem(typeId))) return [];
        const grid = pattern.flatMap(row => Array.from(row, symbol => ingredients[symbol]));
        return [{ index, grid, output }];
    });
    const singularities = getKyariumIngredients(hasItem, uraniumSieveAvailable);
    if (hasItem(kyariumIngotOutput.typeId) && [...singularities].every(hasItem)) {
        recipes.push({ index: kyariumMatrixRecipes.length, singularities, output: kyariumIngotOutput });
    }
    return recipes;
}

export function matchMatrixRecipe(items, recipes) {
    for (const recipe of recipes) {
        if (recipe.singularities) {
            const slots = matchKyariumIngredients(items, recipe.singularities);
            if (slots) return { recipe, inputs: slots.map(slot => ({ slot, amount: 1 })) };
            continue;
        }
        if (recipe.grid.every((ingredient, slot) => {
            const item = items[slot];
            return ingredient ? item?.typeId === ingredient.typeId && item.amount >= ingredient.amount : !item;
        })) {
            return {
                recipe,
                inputs: recipe.grid.flatMap((ingredient, slot) => ingredient ? [{ slot, amount: ingredient.amount }] : []),
            };
        }
    }
}
