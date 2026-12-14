import { BlockVolume, system } from "@minecraft/server";
import { registry } from "DoriosLib/index.js";

const END = "minecraft:the_end";
const COLUMN = "utilitycraft:soul_peaks_column";
const SURFACES = ["utilitycraft:soul_grass", "utilitycraft:soul_riverbank", "utilitycraft:dark_matter_ice"];
const TERRAIN = [
    "minecraft:air", "minecraft:end_stone", "minecraft:chorus_plant", "minecraft:chorus_flower",
    "utilitycraft:end_sand", "utilitycraft:end_aetherium_ore", "utilitycraft:end_niobium_ore",
    "utilitycraft:end_dense_niobium_ore",
];
const CITY = new Set([
    "purpur_block", "purpur_pillar", "purpur_stairs", "purpur_slab", "end_bricks", "end_rod",
    "magenta_stained_glass", "ladder", "chest", "obsidian", "frame", "brewing_stand", "dragon_head",
].map(name => "minecraft:" + name));
const RADIUS = 5;
const CLEARANCE = 4;
let busy = false;

function volume(x, z, low, high, margin = 0) {
    return new BlockVolume({ x: x - margin, y: low, z: z - margin },
        { x: x + 15 + margin, y: high, z: z + 15 + margin });
}

// Require intact peaks on opposite sides of a gap, in the same active cell.
// A surface at even one position rules out reapplying a completed chunk.
function coverage(dimension, x, z) {
    const blocks = dimension.getBlocks(volume(x, z, 68, 132), { includeTypes: SURFACES });
    return blocks.getCapacity();
}

function* findGaps(dimension, position) {
    const ox = Math.floor(position.x / 16) * 16, oz = Math.floor(position.z / 16) * 16;
    const cx = Math.floor(ox / 768), cz = Math.floor(oz / 256);
    const mx = cx * 768 + 384, mz = cz * 256 + 128;
    if (Math.abs(cx + cz) % 2 !== 1 || mx * mx + mz * mz <= 2250000) return [];
    const samples = new Map();
    for (let x = ox - RADIUS * 16; x <= ox + RADIUS * 16; x += 16) {
        for (let z = oz - RADIUS * 16; z <= oz + RADIUS * 16; z += 16) {
            if (Math.abs(x + 8 - mx) >= 240 || Math.abs(z + 8 - mz) >= 112) continue;
            if (!dimension.isChunkLoaded({ x, y: 80, z })) continue;
            samples.set(x + "," + z, { x, z, count: coverage(dimension, x, z) });
            yield;
        }
    }
    function flank(x, z, dx, dz) {
        for (let step = 1; step <= 3; step++) {
            const tile = samples.get((x + step * dx) + "," + (z + step * dz));
            if (!tile) break;
            if (tile.count >= 192) return true;
        }
        return false;
    }
    return [...samples.values()].filter(({ x, z, count }) => !count &&
        ((flank(x, z, -16, 0) && flank(x, z, 16, 0)) || (flank(x, z, 0, -16) && flank(x, z, 0, 16))));
}

// Refuse unknown materials. Lower the ceiling below End City rooms and bridges,
// including pieces across a chunk boundary. The last two blocks allow for ice tips.
function ceilings(dimension, x, z) {
    for (const dx of [-16, 0, 16]) for (const dz of [-16, 0, 16]) {
        if (!dimension.isChunkLoaded({ x: x + dx, y: 80, z: z + dz })) return;
    }
    const limits = new Uint8Array(256).fill(130);
    const blocks = dimension.getBlocks(volume(x, z, 35, 144), { excludeTypes: TERRAIN });
    for (const p of blocks.getBlockLocationIterator()) {
        const id = dimension.getBlock(p)?.typeId;
        if (id !== "utilitycraft:soul_deadwood" && !CITY.has(id)) return;
    }
    const city = dimension.getBlocks(volume(x, z, 35, 144, CLEARANCE), { includeTypes: [...CITY] });
    for (const p of city.getBlockLocationIterator()) {
        for (let i = Math.max(0, p.x - x - CLEARANCE); i <= Math.min(15, p.x - x + CLEARANCE); i++) {
            for (let j = Math.max(0, p.z - z - CLEARANCE); j <= Math.min(15, p.z - z + CLEARANCE); j++) {
                const index = i * 16 + j;
                limits[index] = Math.min(limits[index], p.y - CLEARANCE - 2);
            }
        }
    }
    return limits;
}

function occupied(dimension, x, z) {
    return dimension.getPlayers().some(({ location: p }) =>
        p.x >= x - 1 && p.x <= x + 17 && p.z >= z - 1 && p.z <= z + 17 && p.y >= 34 && p.y < 135);
}

// No automatic world edits. Limit each invocation to the loaded neighborhood.
export function* repairSoulPeaks(player, apply) {
    if (busy || !player.isValid || player.dimension.id !== END) return;
    busy = true;
    const dimension = player.dimension;
    try {
        const gaps = yield* findGaps(dimension, player.location);
        const completed = [];
        for (const { x, z } of gaps) {
            if (!player.isValid || player.dimension.id !== END) return;
            if (occupied(dimension, x, z) || coverage(dimension, x, z)) continue;
            const limits = ceilings(dimension, x, z);
            if (!limits?.some(y => y >= 72)) continue;
            if (apply) {
                for (let i = 0; i < 256; i++) {
                    const y = limits[i];
                    if (y >= 72) dimension.placeFeature(COLUMN, { x: x + Math.floor(i / 16), y, z: z + i % 16 });
                }
                if (!coverage(dimension, x, z)) continue;
            }
            completed.push(x + ", " + z);
            yield;
        }
        if (player.isValid) player.sendMessage("Soul Peaks • " + (apply ? "Repaired " : "Found ") +
            completed.length + " / " + gaps.length + " chunks. " + completed.join(" | "));
    } catch (error) {
        if (player.isValid) player.sendMessage("Soul Peaks • Repair stopped. Keep the area loaded.");
        console.warn("[Ascendant Technology] Soul Peaks repair stopped", error);
    } finally {
        busy = false;
    }
}

registry.customCommand({
    name: "sc:repair_peaks",
    description: "Scan or restore isolated gaps in loaded Soul Peaks terrain",
    permissionLevel: "admin",
    cheatsRequired: true,
    parameters: [{ name: "mode", type: "enum", values: ["scan", "apply"] }],
    callback(origin, mode) {
        const player = origin.sourceEntity;
        if (!player?.isValid || player.typeId !== "minecraft:player") return;
        if (busy || player.dimension.id !== END) {
            player.sendMessage(busy ? "Soul Peaks • Repair already running." : "Soul Peaks • Travel to the End first.");
            return;
        }
        system.runJob(repairSoulPeaks(player, mode === "apply"));
    },
});
