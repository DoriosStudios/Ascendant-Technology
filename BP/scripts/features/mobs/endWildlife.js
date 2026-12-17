import { Difficulty, system, world } from "@minecraft/server";
import { nearWater } from "./reeflingSpawn.js";

// Only supplement thin populations. Native herds and nest residents count too.
const surfaces = {
    corrupted_grass: ["end_cow", "bloomling", "end_pig"],
    end_dirt: ["end_pig", "end_cow"],
    amber_grass: ["soul_goat", "cragling"],
    soul_grass: ["soul_goat", "pitch_lizard"],
    ossuary_ash: ["shardhart", "duskback", "marrowsworn"],
    nacre_stone: ["reefling"],
    vitrified_stone: ["cinderback"],
    scorched_crust: ["cinderback"],
};
const hostile = new Set(["pitch_lizard", "marrowsworn", "cragling", "cinderback"]);
const wildlife = new Set(Object.values(surfaces).flat().map(name => "utilitycraft:" + name));

export function replenish(player) {
    const d = player.dimension;
    if (d.id !== "minecraft:the_end" || !world.gameRules.doMobSpawning ||
        player.getGameMode().toLowerCase() === "spectator") return;
    const location = player.location;
    const nearby = d.getEntities({ location, maxDistance: 56 }).filter(e => wildlife.has(e.typeId));
    if (nearby.length >= 6) return;
    const players = d.getPlayers({ location, maxDistance: 92 });
    const start = Math.random() * 2 * Math.PI;
    for (let i = 0; i < 12; i++) {
        const angle = start + i * 2.4;
        const radius = 26 + Math.random() * 13;
        const x = Math.floor(location.x + radius * Math.cos(angle));
        const z = Math.floor(location.z + radius * Math.sin(angle));
        if (!d.isChunkLoaded({ x, y: 64, z })) continue;
        const floor = d.getTopmostBlock({ x, z }, Math.min(d.heightRange.max - 3, Math.floor(location.y) + 12));
        if (!floor || Math.abs(floor.y - location.y) > 18 || !floor.typeId.startsWith("utilitycraft:")) continue;
        const choices = surfaces[floor.typeId.slice(13)];
        if (!choices) continue;
        const mob = choices[Math.floor(Math.random() * choices.length)];
        if (hostile.has(mob) && world.getDifficulty() === Difficulty.Peaceful) continue;
        if (mob === "soul_goat" && (floor.y < 76 || floor.y > 190)) continue;
        const id = "utilitycraft:" + mob;
        if (nearby.filter(e => e.typeId === id).length >= 3) continue;
        const point = { x: x + 0.5, y: floor.y + 1, z: z + 0.5 };
        if (players.some(p => {
            const dx = point.x - p.location.x, dz = point.z - p.location.z;
            const view = p.getViewDirection();
            return Math.hypot(dx, dz) < 24 || dx * view.x + dz * view.z > 0;
        })) continue;
        if (!floor.above()?.isAir || !floor.above(2)?.isAir ||
            d.getEntities({ location: point, maxDistance: 4 }).length) continue;
        if (mob === "reefling" && !nearWater({ dimension: d, location: point })) continue;
        return d.spawnEntity(id, point, { initialPersistence: false });
    }
}

system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        try { replenish(player); } catch {
            // An adjacent chunk can unload during the shoreline search.
        }
    }
}, 300);
