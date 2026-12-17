import { system, world } from "@minecraft/server";

const END = "minecraft:the_end";
const PEAKS = "utilitycraft:soul_peaks";
const CLIFFS = "utilitycraft:amber_cliffs";
const FOREST = "utilitycraft:corrupted_forest";
const OSSUARY = "utilitycraft:aetherium_ossuary";
const BARRENS = "utilitycraft:obsidian_barrens";
const HOT = "utilitycraft:incandescent_crust";
const barrens = new Set([
    HOT, "utilitycraft:vitrified_stone", "utilitycraft:scorched_crust",
    "utilitycraft:fluted_obsidian", "utilitycraft:vitrified_slag",
]);
const ASH = "utilitycraft:ossuary_ash";
const CRYSTAL = "utilitycraft:fossil_crystal";
const TIP = "utilitycraft:fossil_crystal_tip";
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

const ossuary = new Set([
    "utilitycraft:bone_fern", "utilitycraft:crystal_grit",
    ASH, "utilitycraft:ossuary_nest", "utilitycraft:ossuary_frond",
    "utilitycraft:fossil_bone", "utilitycraft:mineralized_bone",
]);

export { sample as sampleEndSurface };

function sample(dimension, position, angle) {
    let cold = 0, warm = 0, wooded = 0, fossil = 0, scorched = 0, ember, ice, ash, crystal;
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
            if (id === CRYSTAL || id === TIP) {
                // Tall spires may reach the sample ceiling.
                crystal ??= { x, z };
                fossil++;
                continue;
            }
            // The canopy can be well above a visitor walking between the trunks.
            if (block.y > position.y + (id === "utilitycraft:corrupted_leaves" ? 24 : 12)) continue;
            if (barrens.has(id)) scorched++;
            if (id === HOT && !ember) ember = { x: x + 0.5, y: block.y + 1.05, z: z + 0.5 };
            if (ossuary.has(id)) fossil++;
            if (!ash && (id === ASH || id === "utilitycraft:crystal_grit") && radius && Math.abs(block.y - position.y) <= 8) {
                ash = { x: x + 0.5, y: block.y + 1.25, z: z + 0.5 };
            }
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
    if (cold >= 2 && cold > Math.max(warm, wooded, fossil, scorched)) fog = PEAKS;
    if (warm >= 2 && warm > Math.max(cold, wooded, fossil, scorched)) fog = CLIFFS;
    if (wooded >= 2 && wooded > Math.max(cold, warm, fossil, scorched)) fog = FOREST;
    if (fossil >= 2 && fossil > Math.max(cold, warm, wooded, scorched)) fog = OSSUARY;
    if (scorched >= 2 && scorched > Math.max(cold, warm, wooded, fossil)) fog = BARRENS;
    return { fog, ice, ash, crystal, ember };
}

// Test a single spire, then walk out to its exposed face on the visitor's side.
function fragmentSource(dimension, position, column, angle) {
    const { x, z } = column;
    if (Math.hypot(x + 0.5 - position.x, z + 0.5 - position.z) > 21) return;
    try {
        const top = dimension.getTopmostBlock(column, Math.min(dimension.heightRange.max - 1, Math.floor(position.y) + 32));
        if (!top || top.y < position.y - 6 || (top.typeId !== TIP && top.typeId !== CRYSTAL)) return;
        for (let dy = 1; dy <= 7; dy++) {
            const id = dimension.getBlock({ x, y: top.y - dy, z })?.typeId;
            if (id !== TIP && id !== CRYSTAL) return;
        }
        const y = top.y - 4 - Math.round(2 * Math.sin(angle));
        const direction = Math.atan2(position.z - z - 0.5, position.x - x - 0.5) + 0.65 * Math.cos(angle);
        for (let step = 1; step <= 6; step++) {
            const point = { x: x + Math.round(step * Math.cos(direction)), y, z: z + Math.round(step * Math.sin(direction)) };
            const side = dimension.getBlock(point);
            if (!side || (!side.isAir && side.typeId !== CRYSTAL && side.typeId !== TIP)) return;
            if (side.isAir && side.above()?.isAir) return { x: point.x + 0.5, y: y + 0.65, z: point.z + 0.5 };
        }
    } catch {
        // A spire can straddle the simulation boundary.
    }
}

function drift(player, state, position, ash, crystal) {
    if (state.nextDrift > system.currentTick) return;
    state.nextDrift = system.currentTick + 20;
    try {
        if (ash) player.spawnParticle("utilitycraft:ossuary_dust", ash);
        // Revalidate a recent hit instead of searching the entire formation.
        const columns = [];
        if (crystal) columns.push(crystal);
        if (state.spire && state.spireUntil > system.currentTick) columns.push(state.spire);
        for (const radius of [7, -7, 16, -16]) {
            const theta = state.angle + (Math.abs(radius) === 16 ? Math.PI / 2 : 0);
            columns.push({ x: Math.floor(position.x + radius * Math.cos(theta)),
                z: Math.floor(position.z + radius * Math.sin(theta)) });
        }
        for (const column of columns) {
            const point = fragmentSource(player.dimension, position, column, state.angle);
            if (!point) continue;
            if (column !== state.spire) state.spireUntil = system.currentTick + 120;
            state.spire = column;
            player.spawnParticle("utilitycraft:ossuary_fragment", point);
            break;
        }
    } catch {
        // Particles are optional and must not delay a fog change.
    }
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
        state.spire = undefined;
        state.nextDrift = 0;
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
        state.hotSince = undefined;
        changeFog(player, state, undefined);
        return;
    }

    if (state.retryAt > system.currentTick) return;
    const position = player.location;
    const { fog, ice, ash, crystal, ember } = sample(player.dimension, position, state.angle);
    // Check the block underfoot separately, even under a natural bridge.
    let onCrust = false;
    try {
        onCrust = player.isOnGround && player.dimension.getBlock({
            x: Math.floor(position.x), y: Math.floor(position.y - 0.05), z: Math.floor(position.z),
        })?.typeId === HOT;
        if (ember) player.spawnParticle("utilitycraft:barrens_ember", ember);
    } catch {
        // An unloaded chunk must not prevent fog removal.
    }
    if (!onCrust) state.hotSince = undefined;
    else {
        state.hotSince ??= system.currentTick;
        if (system.currentTick - state.hotSince >= 20) {
            state.hotSince = system.currentTick;
            if (["survival", "adventure"].includes(player.getGameMode().toLowerCase()) &&
                !player.getEffect("fire_resistance")) player.applyDamage(1, { cause: "fire" });
        }
    }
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
    if (fog === OSSUARY) drift(player, state, position, ash, crystal);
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
