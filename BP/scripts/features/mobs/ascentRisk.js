import { Difficulty, GameMode, system, world } from "@minecraft/server";

const TYPE = "utilitycraft:end_phantom";
const END = "minecraft:the_end";
const exposure = new Map();
const INTERVAL = 40;

// One unit of exposure attracts one hunter. Nearby explorers share a local cap.
const bands = [
    { floor: 225, seconds: 14, limit: 4 },
    { floor: 200, seconds: 22, limit: 3 },
    { floor: 160, seconds: 36, limit: 2 },
    { floor: 120, seconds: 60, limit: 1 },
];

function clearFlight(dimension, head, point) {
    const ray = { x: point.x - head.x, y: point.y - head.y, z: point.z - head.z };
    const length = Math.hypot(ray.x, ray.y, ray.z);
    const direction = { x: ray.x / length, y: ray.y / length, z: ray.z / length };
    if (dimension.getBlockFromRay(head, direction, { maxDistance: length })) return false;
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
        for (const dy of [-1, 0, 1]) {
            if (!dimension.getBlock({ x: point.x + dx, y: point.y + dy, z: point.z + dz })?.isAir) return false;
        }
    }
    return !dimension.getEntities({ location: point, maxDistance: 8 }).length;
}

function approach(player, head) {
    const d = player.dimension;
    const start = Math.random() * 2 * Math.PI;
    for (let i = 0; i < 8; i++) {
        const angle = start + i * 2.4;
        const distance = 17 + Math.random() * 8;
        const point = {
            x: Math.floor(head.x + distance * Math.cos(angle)) + 0.5,
            y: Math.min(d.heightRange.max - 4, Math.floor(head.y + 14 + Math.random() * 7)),
            z: Math.floor(head.z + distance * Math.sin(angle)) + 0.5,
        };
        try {
            if (!d.isChunkLoaded(point) || !clearFlight(d, head, point)) continue;
            d.spawnEntity(TYPE, point, { initialPersistence: false, spawnEvent: "utilitycraft:ascent_hunt" });
            return true;
        } catch {
            // A ray or wingtip can cross the simulation boundary.
        }
    }
    return false;
}

function watch(player) {
    const { dimension, id, location } = player;
    const band = bands.find(b => location.y >= b.floor);
    if (!band || dimension.id !== END || ![GameMode.Survival, GameMode.Adventure].includes(player.getGameMode())
        || location.y > dimension.heightRange.max + 20 || player.getComponent("minecraft:health")?.currentValue <= 0) {
        exposure.delete(id);
        return;
    }
    // Keep ray origins inside the dimension when a Skybell carries the player over build height.
    const head = player.getHeadLocation();
    head.y = Math.min(head.y, dimension.heightRange.max - 0.1);
    const cover = Math.min(12, dimension.heightRange.max - 1 - head.y);
    if (cover > 0 && dimension.getBlockFromRay(head, { x: 0, y: 1, z: 0 }, { maxDistance: cover })) {
        exposure.delete(id);
        return;
    }
    const previous = exposure.get(id) ?? 0;
    const risk = Math.min(1, previous + INTERVAL / (20 * band.seconds));
    exposure.set(id, risk);
    if (risk < 1 - 1e-6) return;
    if (dimension.getEntities({ type: TYPE, location, maxDistance: 80 }).length >= band.limit) {
        exposure.delete(id);
        return;
    }
    if (approach(player, head)) exposure.delete(id);
    else exposure.set(id, 0.75);
}

system.runInterval(() => {
    if (!world.gameRules.doMobSpawning || world.getDifficulty() === Difficulty.Peaceful) {
        exposure.clear();
        return;
    }
    for (const player of world.getAllPlayers()) {
        try {
            watch(player);
        } catch {
            // The player can leave or change dimension during the check.
            exposure.delete(player.id);
        }
    }
}, INTERVAL);

world.afterEvents.playerLeave.subscribe(({ playerId }) => exposure.delete(playerId));
world.afterEvents.playerDimensionChange.subscribe(({ player }) => exposure.delete(player.id));
world.afterEvents.playerSpawn.subscribe(({ player }) => exposure.delete(player.id));
