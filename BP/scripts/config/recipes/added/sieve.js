import * as DoriosLib from "DoriosLib/index.js";

// Niobium rolls at 0.005% with the Aetherium Mesh's 10x chance multiplier.
/** @type {Record<string, Array<{ item: string, amount: number, chance: number, tier: number }>>} */
export const sieveDropAdditions = {
    "utilitycraft:crushed_cobbled_deepslate": [
        { item: "utilitycraft:aetherium_shard", amount: 1, chance: 0.005, tier: 7 },
        { item: "utilitycraft:titanium_chunk", amount: 1, chance: 0.1, tier: 4 },
        { item: "utilitycraft:deepslate_tungsten_chunk", amount: 1, chance: 0.075, tier: 5 },
    ],
    "utilitycraft:compressed_crushed_cobbled_deepslate": [
        { item: "utilitycraft:aetherium_shard", amount: 9, chance: 0.005, tier: 7 },
        { item: "utilitycraft:titanium_chunk", amount: 9, chance: 0.1, tier: 4 },
        { item: "utilitycraft:deepslate_tungsten_chunk", amount: 9, chance: 0.075, tier: 5 },
    ],
    "utilitycraft:crushed_endstone": [
        { item: "utilitycraft:aetherium_shard", amount: 1, chance: 0.1, tier: 5 },
        { item: "utilitycraft:raw_niobium", amount: 1, chance: 0.000005, tier: 8 },
    ],
    "utilitycraft:compressed_crushed_endstone": [
        { item: "utilitycraft:aetherium_shard", amount: 9, chance: 0.1, tier: 5 },
        { item: "utilitycraft:raw_niobium", amount: 9, chance: 0.000005, tier: 8 },
    ],
    "utilitycraft:crushed_netherrack": [
        { item: "utilitycraft:nether_tungsten_chunk", amount: 1, chance: 0.15, tier: 5 },
    ],
    "utilitycraft:compressed_crushed_netherrack": [
        { item: "utilitycraft:nether_tungsten_chunk", amount: 9, chance: 0.15, tier: 5 },
    ],
};

DoriosLib.registry.registerSieveDrop(sieveDropAdditions);
