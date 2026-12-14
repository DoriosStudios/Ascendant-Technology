import * as DoriosLib from "DoriosLib/index.js";

/** @type {Record<string, { output: string, required?: number, amount: number, cost: number, tier: number }>} */
export const crusherRecipeAdditions = {
    "utilitycraft:raw_niobium_block": {
        output: "utilitycraft:raw_niobium_dust",
        amount: 18,
        cost: 21600,
        tier: 6,
    },
    "utilitycraft:tungsten": {
        output: "utilitycraft:tungsten_dust",
        amount: 1,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:tungsten_plate": {
        output: "utilitycraft:tungsten_dust",
        amount: 1,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:raw_tungsten": {
        output: "utilitycraft:raw_tungsten_dust",
        amount: 2,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:tungsten_block": {
        output: "utilitycraft:tungsten_dust",
        amount: 6,
        cost: 14400,
        tier: 5,
    },
    "utilitycraft:raw_tungsten_block": {
        output: "utilitycraft:raw_tungsten_dust",
        amount: 12,
        cost: 14400,
        tier: 5,
    },
    "utilitycraft:deepslate_tungsten_ore": {
        output: "utilitycraft:raw_tungsten_dust",
        amount: 2,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:nether_tungsten_ore": {
        output: "utilitycraft:raw_tungsten_dust",
        amount: 2,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:deepslate_titanium_ore": {
        output: "utilitycraft:titanium_dust",
        amount: 2,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:titanium": {
        output: "utilitycraft:titanium_dust",
        amount: 1,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:titanium_plate": {
        output: "utilitycraft:titanium_dust",
        amount: 1,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:raw_titanium": {
        output: "utilitycraft:titanium_dust",
        amount: 2,
        cost: 1600,
        tier: 5,
    },
    "utilitycraft:titanium_block": {
        output: "utilitycraft:titanium_dust",
        amount: 6,
        cost: 14400,
        tier: 5,
    },
    "utilitycraft:raw_titanium_block": {
        output: "utilitycraft:titanium_dust",
        amount: 12,
        cost: 14400,
        tier: 5,
    },
    "utilitycraft:aetherium_plate": {
        output: "utilitycraft:aetherium_dust",
        amount: 1,
        cost: 2400,
        tier: 6,
    },
    "utilitycraft:aetherium": {
        output: "utilitycraft:aetherium_dust",
        amount: 1,
        cost: 2400,
        tier: 6,
    },
    "utilitycraft:end_aetherium_ore": {
        output: "utilitycraft:aetherium_shard",
        amount: 2,
        cost: 2400,
        tier: 6,
    },
    "utilitycraft:deepslate_aetherium_ore": {
        output: "utilitycraft:aetherium_shard",
        amount: 2,
        cost: 2400,
        tier: 6,
    },
    "utilitycraft:aetherium_shard": {
        output: "utilitycraft:aetherium_crystal_dust",
        required: 2,
        amount: 1,
        cost: 2400,
        tier: 6,
    },
    "utilitycraft:aetherium_crystal": {
        output: "utilitycraft:aetherium_crystal_dust",
        amount: 2,
        cost: 2400,
        tier: 6,
    },
    "utilitycraft:aetherium_crystal_block": {
        output: "utilitycraft:aetherium_crystal_dust",
        amount: 8,
        cost: 9600,
        tier: 6,
    },
    "utilitycraft:aetherium_block": {
        output: "utilitycraft:aetherium_dust",
        amount: 9,
        cost: 21600,
        tier: 6,
    },
};

DoriosLib.registry.registerCrusherRecipe(crusherRecipeAdditions);
