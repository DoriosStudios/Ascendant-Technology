// Quantities are canonical units from docs/singularity-catalog.md. Extra
// inputs are block equivalents, credited in the same canonical units.
const vanilla = "minecraft:";
const utility = "utilitycraft:";
const treeSpecies = ["oak", "spruce", "birch", "jungle", "acacia", "dark_oak", "mangrove", "cherry", "pale_oak", "poplar"];
const woodBlocks = [
    ...treeSpecies.flatMap(species => [`${species}_log`, `${species}_wood`]),
    "crimson_stem", "crimson_hyphae", "warped_stem", "warped_hyphae", "bamboo_block",
];
const woodInputs = Object.fromEntries([
    ...woodBlocks.flatMap(block => [[vanilla + block, 1], [vanilla + "stripped_" + block, 1]]),
    [utility + "corrupted_log", 1],
    [utility + "soul_deadwood", 1],
]);
// UtilityCraft's Cobblestone chain uses named tiers instead of numeric suffixes.
const cobblestoneInputs = Object.fromEntries([
    "", "double_", "triple_", "quadruple_", "quintuple_", "sextuple_", "septuple_", "octuple_", "nonuple_",
].map((prefix, index) => [utility + prefix + "compressed_cobblestone", 9 ** (index + 1)]));
const definitions = [
    ["coal", vanilla + "coal", 4_000_000, { "minecraft:coal_block": 9 }],
    ["iron", vanilla + "iron_ingot", 4_000_000, { "minecraft:iron_block": 9 }],
    ["copper", vanilla + "copper_ingot", 4_000_000, { "minecraft:copper_block": 9 }],
    ["gold", vanilla + "gold_ingot", 2_000_000, { "minecraft:gold_block": 9 }],
    ["redstone", vanilla + "redstone", 3_000_000, { "minecraft:redstone_block": 9 }],
    ["lapis_lazuli", vanilla + "lapis_lazuli", 1_500_000, { "minecraft:lapis_block": 9 }],
    ["diamond", vanilla + "diamond", 32_768, { "minecraft:diamond_block": 9 }],
    ["emerald", vanilla + "emerald", 131_072, { "minecraft:emerald_block": 9 }],
    ["nether_quartz", vanilla + "quartz", 2_000_000, { "minecraft:quartz_block": 4 }],
    ["ancient_debris", vanilla + "netherite_scrap", 16_384],
    ["netherite", vanilla + "netherite_ingot", 4_096, { "minecraft:netherite_block": 9 }],
    ["amethyst", vanilla + "amethyst_shard", 65_536, { "minecraft:amethyst_block": 4 }],
    ["echo", vanilla + "echo_shard", 2_048],
    ["glowstone", vanilla + "glowstone_dust", 262_144, { "minecraft:glowstone": 4 }],
    ["prismarine_crystal", vanilla + "prismarine_crystals", 65_536],
    ["sulfur", vanilla + "sulfur", 262_144],
    ["cinnabar", vanilla + "cinnabar", 524_288],
    ["steel", utility + "steel_ingot", 1_000_000, { "utilitycraft:steel_block": 9 }],
    ["energized_iron", utility + "energized_iron_ingot", 750_000, { "utilitycraft:energized_iron_block": 9 }],
    ["lead", utility + "lead_ingot", 250_000],
    ["uranium", utility + "uranium_ingot", 65_536, { "utilitycraft:uranium_block": 9 }],
    ["silicon", utility + "silicon", 262_144],
    ["titanium", utility + "titanium", 250_000, { "utilitycraft:titanium_block": 9 }],
    ["tungsten", utility + "tungsten", 196_608, { "utilitycraft:tungsten_block": 9 }],
    ["aetherium_crystal", utility + "aetherium_crystal", 65_536, { "utilitycraft:aetherium_crystal_block": 4 }],
    ["dark_matter_crystal", utility + "dark_matter_crystal", 1_024],
    ["refined_aetherium_crystal", utility + "refined_aetherium_crystal", 4_096],
    ["aetherium_metal", utility + "aetherium", 4_096, { "utilitycraft:aetherium_block": 9 }],
    ["niobium", utility + "niobium", 4_096, { "utilitycraft:niobium_block": 9 }],
    ["incandescent_niobium", utility + "incandescent_niobium", 1_024],
    ["kyarium", utility + "kyarium", 16],
    ["tin", utility + "tin_ingot", 196_608, { "utilitycraft:tin_block": 9 }],
    ["bronze", utility + "bronze_ingot", 24_576, { "utilitycraft:bronze_block": 9 }],
    ["fluorite", utility + "fluorite_crystal", 4_096],
    ["darloonite", utility + "darloonite_crystal", 512],
    ["charged_darloonite", utility + "charged_darloonite_crystal", 192],
    ["fluxite", utility + "fluxite", 16_384],
    ["flux", utility + "flux", 65_536],
    ["null_crystal", utility + "null_crystal", 384],
    ["flux_crystal", utility + "flux_crystal", 192],
    ["certus_quartz", "ae2be:certus_quartz_crystal", 65_536],
    ["charged_certus", "ae2be:charged_certus_quartz_crystal", 8_192],
    ["fluix", "ae2be:fluix_crystal", 4_096],
    ["cobblestone", vanilla + "cobblestone", 4_000_000, cobblestoneInputs],
    ["deepslate", vanilla + "cobbled_deepslate", 1_000_000, { "minecraft:deepslate": 1 }],
    ["wood", vanilla + "oak_log", 1_000_000, woodInputs],
];

// UtilityCraft's four reversible compression levels unpack nine blocks
// at a time. Only include families with a verified decompression chain.
const compressedBlocks = {
    "utilitycraft:aetherium_crystal_block": "aetherium_crystal_block",
    "minecraft:coal_block": "coal_block",
    "minecraft:iron_block": "iron_block",
    "minecraft:copper_block": "copper_block",
    "minecraft:gold_block": "gold_block",
    "minecraft:redstone_block": "redstone_block",
    "minecraft:lapis_block": "lapislazuli_block",
    "minecraft:diamond_block": "diamond_block",
    "minecraft:emerald_block": "emerald_block",
    "minecraft:quartz_block": "quartz_block",
    "utilitycraft:steel_block": "steel_block",
    "utilitycraft:energized_iron_block": "energized_iron_block",
    "minecraft:cobbled_deepslate": "cobbled_deepslate",
    "minecraft:deepslate": "deepslate",
    "minecraft:oak_wood": "oak_wood",
    "minecraft:spruce_wood": "spruce_wood",
    "minecraft:birch_wood": "birch_wood",
    "minecraft:jungle_wood": "jungle_wood",
    "minecraft:acacia_wood": "acacia_wood",
    "minecraft:dark_oak_wood": "dark_oak_wood",
    "minecraft:mangrove_wood": "mangrove_wood",
    "minecraft:cherry_wood": "cherry_wood",
    "minecraft:pale_oak_wood": "pale_oak_wood",
    "minecraft:crimson_hyphae": "crimson_wood",
    "minecraft:warped_hyphae": "warped_wood",
    "minecraft:bamboo_block": "bamboo_block",
};

export const singularityCompressionRecipes = new Map();
export const singularityCompressionInputs = new Map();
for (const [family, input, required, equivalents] of definitions) {
    const recipe = { family, input, required, output: `${utility}${family}_singularity` };
    singularityCompressionRecipes.set(family, recipe);
    for (const [typeId, units] of Object.entries({ [input]: 1, ...equivalents })) {
        singularityCompressionInputs.set(typeId, { recipe, units });
        const compressed = compressedBlocks[typeId];
        if (!compressed) continue;
        for (let level = 1; level <= 4; level++) {
            const suffix = level === 1 ? "" : "_" + level;
            singularityCompressionInputs.set(utility + "compressed_" + compressed + suffix, { recipe, units: units * 9 ** level });
        }
    }
}
