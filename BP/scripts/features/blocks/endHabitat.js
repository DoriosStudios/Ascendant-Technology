import { Difficulty, world } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { nearWater } from "../mobs/reeflingSpawn.js";

const STATE = "utilitycraft:habitat";
const PREFIX = "utilitycraft:habitat_";
const residents = new Map([
    ["utilitycraft:corrupted_grass", "bloomling"],
    ["utilitycraft:soul_grass", "soul_goat"],
    ["utilitycraft:amber_grass", "cragling"],
    ["utilitycraft:nacre_stone", "reefling"],
]);

// Match the origins of the four feature rules, including negative coordinates.
function regionKey(mob, { x, z }) {
    const col = Math.floor((x + (mob === "cragling" ? 384 : 0)) / 768);
    const row = Math.floor((z + (mob === "reefling" ? 128 : 0)) / 256);
    return PREFIX + mob + "_" + col + "_" + row;
}

function hidden(position, players, replacement) {
    for (const player of players) {
        const head = player.getHeadLocation();
        const x = position.x - head.x, y = position.y + 1 - head.y, z = position.z - head.z;
        const distance = Math.hypot(x, y, z);
        if (distance < 8) return false;
        if (!replacement || distance > 512) continue;
        // Require the whole body to be behind the player's viewing plane.
        const view = player.getViewDirection();
        if (x * view.x + y * view.y + z * view.z >= -1.5) return false;
    }
    return true;
}

function ground(block, x, z) {
    // Dense canopies can hide the ground from the heightmap.
    if (block.typeId === "utilitycraft:corrupted_grass") {
        for (const dy of [0, 1, -1, 2, -2]) {
            const candidate = block.dimension.getBlock({ x, y: block.y + dy, z });
            if (candidate?.typeId === block.typeId) return candidate;
        }
    }
    // Search around this nest's ledge even if a second island shares its X/Z.
    if (block.typeId === "utilitycraft:amber_grass") {
        const surface = block.dimension.getTopmostBlock({ x, z }, block.y + 10);
        return surface && surface.y >= block.y - 10 ? surface : undefined;
    }
    return block.dimension.getTopmostBlock({ x, z });
}

function landing(block, mob, key, replacement, players) {
    const dimension = block.dimension;
    const start = Math.random() * 2 * Math.PI;
    for (let i = 0; i < 48; i++) {
        const angle = start + i * 2.4;
        const radius = i < 24 ? i % 8 : 8 + (i % 17);
        const x = block.x + Math.round(Math.cos(angle) * radius);
        const z = block.z + Math.round(Math.sin(angle) * radius);
        if (regionKey(mob, { x, z }) !== key) continue;
        try {
            const surface = ground(block, x, z);
            if (!surface || surface.typeId !== block.typeId) continue;
            const y = surface.y + 1;
            if (mob === "soul_goat" && (y < 86 || y > 142)) continue;
            const location = { x: x + 0.5, y, z: z + 0.5 };
            if (!hidden(location, players, replacement)) continue;
            if (!surface.above()?.isAir || !surface.above(2)?.isAir) continue;
            if (dimension.getEntities({ location, maxDistance: 1.5 }).length) continue;
            if (mob === "reefling" && !nearWater({ dimension, location })) continue;
            return location;
        } catch {
            // The search can cross an unloaded chunk.
        }
    }
}

function positionKey({ x, y, z }) {
    return x + "," + y + "," + z;
}

function update({ block }) {
    if (block.dimension.id !== "minecraft:the_end") return;
    const mob = residents.get(block.typeId);
    if (!mob) return;
    const key = regionKey(mob, block);
    const owner = positionKey(block);
    const active = world.getDynamicProperty(key);
    if (active && active !== owner) {
        block.setPermutation(block.permutation.withState(STATE, 0));
        return;
    }
    if (!active) world.setDynamicProperty(key, owner);
    if (block.permutation.getState(STATE) === 1) {
        block.setPermutation(block.permutation.withState(STATE, 2));
    }
    if (!world.gameRules.doMobSpawning || (mob === "cragling" && world.getDifficulty() === Difficulty.Peaceful)) return;
    let players;
    for (const slot of [0, 1]) {
        const tag = key + "_" + slot;
        const id = world.getDynamicProperty(tag);
        // Undefined means a first visit. An empty string is a confirmed death.
        // A missing entity may just be unloaded, so never release its ID on a failed lookup.
        if (id) {
            const resident = world.getEntity(id);
            if (resident?.isValid && !resident.hasTag(tag)) resident.addTag(tag);
            continue;
        }
        players ??= block.dimension.getPlayers();
        const location = landing(block, mob, key, id === "", players);
        if (!location) continue;
        const entity = block.dimension.spawnEntity("utilitycraft:" + mob, location, { initialPersistence: true });
        try {
            if (!entity.addTag(tag)) throw new Error("Cannot tag " + mob);
            world.setDynamicProperty(tag, entity.id);
        } catch (error) {
            entity.remove();
            throw error;
        }
    }
}

const residentTypes = new Set([...residents.values()].map(mob => "utilitycraft:" + mob));
world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (!residentTypes.has(deadEntity.typeId)) return;
    for (const tag of deadEntity.getTags()) {
        if (tag.startsWith(PREFIX) && world.getDynamicProperty(tag) === deadEntity.id) {
            world.setDynamicProperty(tag, "");
        }
    }
});

DoriosLib.registry.blockComponent("utilitycraft:end_habitat", {
    onTick: update,
    onBreak({ block, brokenBlockPermutation }) {
        if (block.dimension.id !== "minecraft:the_end") return;
        const mob = residents.get(brokenBlockPermutation.type.id);
        if (!mob) return;
        const key = regionKey(mob, block);
        // A later candidate can take over, but must inherit both occupied slots.
        if (world.getDynamicProperty(key) === positionKey(block)) world.setDynamicProperty(key, undefined);
    },
});
