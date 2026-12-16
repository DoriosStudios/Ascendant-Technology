import { system, world } from "@minecraft/server";

const END = "minecraft:the_end";
const PEAKS = "utilitycraft:soul_peaks";
const CLIFFS = "utilitycraft:amber_cliffs";
const FOREST = "utilitycraft:corrupted_forest";
const ICE = "utilitycraft:dark_matter_ice";
const STACK = "utilitycraft_at_end_atmosphere";
const MARKER = "utilitycraft:has_end_fog";
const INTERVAL = 10;
const states = new Map();

// Only use distinctive surfaces. End Sand, Duskstone and ores occur in other regions.
const peaks = new Set([
    ICE, "utilitycraft:soul_grass", "utilitycraft:soul_riverbank", "utilitycraft:soul_deadwood",
    "utilitycraft:soul_tuft", "utilitycraft:frostbell",
]);
const cliffs = new Set([
    "utilitycraft:amber_grass", "utilitycraft:amber_shale", "utilitycraft:banded_shale",
    "utilitycraft:emberwood", "utilitycraft:emberwood_leaves", "utilitycraft:amber_tuft",
    "utilitycraft:sunbell", "utilitycraft:skybell",
]);

const forest = new Set([
    "utilitycraft:corrupted_leaves", "utilitycraft:corrupted_grass", "utilitycraft:corrupted_tuft",
    "utilitycraft:corrupted_plume", "utilitycraft:dusk_lily", "utilitycraft:veil_orchid",
]);

function sample(dimension, position, angle) {
    let cold = 0, warm = 0, wooded = 0, ice;
    // A higher island can hide the surface under a player.
    const ceiling = Math.min(dimension.heightRange.max - 1, Math.floor(position.y) + 24);
    // Rotate two perpendicular pairs to avoid depending on a single block underfoot.
    for (const radius of [0, 4, -4, 11, -11]) {
        const theta = Math.abs(radius) === 11 ? angle + Math.PI / 2 : angle;
        const x = Math.floor(position.x + radius * Math.cos(theta));
        const z = Math.floor(position.z + radius * Math.sin(theta));
        try {
            const block = dimension.getTopmostBlock({ x, z }, ceiling);
            if (!block || block.y < position.y - 36) continue;
            const id = block.typeId;
            // The canopy can be well above a visitor walking between the trunks.
            if (block.y > position.y + (id === "utilitycraft:corrupted_leaves" ? 24 : 12)) continue;
            if (forest.has(id)) wooded++;
            if (peaks.has(id)) cold++;
            if (cliffs.has(id)) warm++;
            if (!ice && id === ICE && radius && Math.abs(block.y - position.y) <= 12) {
                ice = { x: x + 0.5, y: block.y + 1.05, z: z + 0.5 };
            }
        } catch {
            // A sample can cross an unloaded chunk at the edge of the simulation.
        }
    }
    let fog;
    if (cold >= 2 && cold > Math.max(warm, wooded)) fog = PEAKS;
    if (warm >= 2 && warm > Math.max(cold, wooded)) fog = CLIFFS;
    if (wooded >= 2 && wooded > Math.max(cold, warm)) fog = FOREST;
    return { fog, ice };
}

function clearFog(player) {
    try {
        player.runCommand(`fog @s remove ${STACK}`);
    } catch {
        // The engine may have cleared this entry already on respawn.
    }
    player.setDynamicProperty(MARKER, undefined);
}

function changeFog(player, state, next) {
    if (state.fog === next) return;
    if (state.fog) {
        clearFog(player);
        state.fog = undefined;
    }
    if (next) {
        const result = player.runCommand(`fog @s push ${next} ${STACK}`);
        if (!result.successCount) throw new Error("Cannot apply " + next);
        state.fog = next;
        player.setDynamicProperty(MARKER, true);
    }
}

function update(player) {
    let state = states.get(player.id);
    if (!state) {
        // The command stack can outlive the script. Reconcile only our own entry.
        state = { angle: 0 };
        if (player.getDynamicProperty(MARKER)) {
            clearFog(player);
        }
        states.set(player.id, state);
    }
    if (player.dimension.id !== END) {
        changeFog(player, state, undefined);
        return;
    }

    if (state.retryAt > system.currentTick) return;
    const position = player.location;
    const { fog, ice } = sample(player.dimension, position, state.angle);
    state.angle = (state.angle + 0.61) % (2 * Math.PI);
    if (fog) {
        state.last = { ...position };
        state.seen = system.currentTick;
    } else if (state.fog) {
        // Bridge Skybell flights, but never carry the haze through a long teleport.
        const grace = state.fog === CLIFFS && !player.isOnGround ? 200 : 40;
        const { x, y, z } = state.last;
        if (system.currentTick - state.seen < grace &&
            Math.hypot(position.x - x, position.y - y, position.z - z) <= 48) return;
    }
    changeFog(player, state, fog);
    if (fog === PEAKS && ice) {
        try {
            player.spawnParticle("utilitycraft:glacier_wisp", ice);
        } catch {
            // Unloading the emitter's chunk must not delay fog removal.
        }
    }
}

function refresh(player) {
    try {
        update(player);
    } catch (error) {
        const state = states.get(player.id);
        if (state) state.retryAt = system.currentTick + 100;
        console.warn(`[AT] End atmosphere: ${error}`);
    }
}

system.runInterval(() => {
    for (const player of world.getAllPlayers()) refresh(player);
}, INTERVAL);

world.afterEvents.playerLeave.subscribe(({ playerId }) => states.delete(playerId));
world.afterEvents.playerDimensionChange.subscribe(({ player }) => refresh(player));
world.afterEvents.playerSpawn.subscribe(({ player }) => {
    states.delete(player.id);
    refresh(player);
});
