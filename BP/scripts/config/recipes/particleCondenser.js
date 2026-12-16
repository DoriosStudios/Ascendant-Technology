export const filters = {
    sediment: "utilitycraft:sediment_cartridge",
    mineral: "utilitycraft:mineral_cartridge",
    aerosol: "utilitycraft:aerosol_cartridge",
    planar: "utilitycraft:planar_cartridge",
};

const costs = { sediment: 64000, mineral: 160000, aerosol: 48000, planar: 128000 };

// Each row totals 100 before the optional sample bonus.
const tables = {
    plains: { dirt: 45, gravel: 30, flint: 15, clay_ball: 10 },
    desert: { sand: 75, flint: 20, gold_nugget: 5 },
    beach: { sand: 64, clay_ball: 24, prismarine_shard: 9, gold_nugget: 3 },
    river: { clay_ball: 50, gravel: 35, raw_iron: 12, raw_gold: 3 },
    mesa: { red_sand: 52, hardened_clay: 38, raw_gold: 10 },
    peaks: { raw_iron: 52, coal: 42, emerald: 6 },
    hills: { coal: 45, raw_copper: 35, raw_iron: 20 },
    surface: { raw_iron: 38, raw_copper: 36, raw_gold: 14, lapis_lazuli: 12 },
    caves: { raw_gold: 23, redstone: 45, lapis_lazuli: 28, diamond: 4 },
    depths: { cobbled_deepslate: 28, raw_iron: 22, redstone: 18, raw_gold: 12,
        lapis_lazuli: 10, diamond: 6, "utilitycraft:raw_tungsten": 3, "utilitycraft:raw_niobium": 1 },
    sky: { snowball: 85, ice: 15 },
    frost: { snowball: 40, ice: 50, packed_ice: 10 },
    glacier: { snowball: 20, ice: 45, packed_ice: 32, blue_ice: 3 },
    soul_peaks: { ice: 50, packed_ice: 38, blue_ice: 10, "utilitycraft:dark_matter_ice": 2 },
    hell: { netherrack: 60, quartz: 32, gold_nugget: 8 },
    soulsand_valley: { soul_sand: 48, soul_soil: 37, bone: 15 },
    basalt_deltas: { basalt: 54, blackstone: 38, magma: 8 },
    crimson_forest: { crimson_fungus: 35, crimson_roots: 45, nether_wart_block: 20 },
    warped_forest: { warped_fungus: 35, warped_roots: 45, warped_wart_block: 20 },
    end: { end_stone: 80, chorus_fruit: 20 },
    corrupted_forest: { end_stone: 35, "utilitycraft:corrupted_leaves": 45, "utilitycraft:corrupted_vine": 20 },
    amber_cliffs: { end_stone: 45, "utilitycraft:amber_shale": 52, "utilitycraft:sunamber_ore": 3 },
    aetherium_ossuary: { end_stone: 44, "utilitycraft:ossuary_ash": 54, "utilitycraft:aetherium_shard": 2 },
};

function region(filter, { dimension, biome, y, coast }) {
    const id = biome.split(":").pop();
    if (dimension === "minecraft:the_end") {
        if (filter === "aerosol" && id === "soul_peaks") return id;
        if (filter === "planar") return ["corrupted_forest", "amber_cliffs", "aetherium_ossuary"].includes(id) ? id : "end";
        return;
    }
    if (dimension === "minecraft:nether") {
        if (filter === "planar") return ["soulsand_valley", "basalt_deltas", "crimson_forest", "warped_forest"].includes(id) ? id : "hell";
        return;
    }
    if (dimension !== "minecraft:overworld") return;
    if (filter === "mineral") return y >= 128 ? "peaks" : y >= 64 ? "hills" : y >= 0 ? "surface" : y >= -32 ? "caves" : "depths";
    if (filter === "sediment") {
        if (coast || id.includes("beach")) return "beach";
        if (/mesa|badlands/.test(id)) return "mesa";
        if (/desert/.test(id)) return "desert";
        if (/river|swamp/.test(id)) return "river";
        return "plains";
    }
    if (filter === "aerosol") {
        if (/cold|frozen|snow|ice|grove|jagged/.test(id)) return y >= 120 ? "glacier" : "frost";
        if (y >= 120) return "sky";
    }
}

export function selectCondensate(inputs, environment) {
    const cartridge = inputs.find(id => Object.values(filters).includes(id));
    if (!cartridge) return { reason: "Insert Filter Cartridge" };
    const filter = Object.keys(filters).find(key => filters[key] === cartridge);
    const zone = region(filter, environment);
    if (!zone) return { filter, reason: filter === "planar" ? "Needs Nether or End" :
        filter === "aerosol" ? "Cold biome or high sky" : "Needs Overworld" };
    const drops = Object.entries(tables[zone]).map(([id, weight]) => ({
        id: id.includes(":") ? id : "minecraft:" + id, weight,
    }));
    const sample = inputs.find(id => drops.some(drop => drop.id === id));
    if (sample) drops.find(drop => drop.id === sample).weight *= 2;
    const total = drops.reduce((sum, entry) => sum + entry.weight, 0);
    return { filter, zone, sample, cost: costs[filter], drops, total };
}

export function rollCondensate(recipe, draws, random = Math.random) {
    const counts = new Map();
    for (let i = 0; i < draws; i++) {
        let roll = random() * recipe.total;
        for (const { id, weight } of recipe.drops) {
            roll -= weight;
            if (roll >= 0) continue;
            counts.set(id, (counts.get(id) ?? 0) + 1);
            break;
        }
    }
    return [...counts];
}
