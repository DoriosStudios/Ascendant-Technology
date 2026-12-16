import { Difficulty, world } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { nearWater } from "../mobs/reeflingSpawn.js";

const STATE = "utilitycraft:habitat";
const PREFIX = "utilitycraft:habitat_";
const habitats = [
    { terrain: "corrupted_grass", nest: "corrupted_nest", original: "bloomling",
        species: ["bloomling", "end_cow", "end_pig", "end_cow", "hushling", "end_pig"] },
    { terrain: "soul_grass", nest: "soul_nest", original: "soul_goat",
        species: ["soul_goat", "soul_goat", "pitch_lizard", "soul_goat"] },
    { terrain: "amber_grass", nest: "amber_nest", original: "cragling", species: ["cragling", "soul_goat"] },
    { terrain: "ossuary_ash", nest: "ossuary_nest",
        species: ["marrowsworn", "shardhart", "prism_flare", "duskback", "geode_caller", "shardling"] },
    { terrain: "nacre_stone", nest: "nacre_nest", original: "reefling", species: ["reefling"] },
];
const byBlock = new Map();
for (const habitat of habitats) {
    byBlock.set("utilitycraft:" + habitat.terrain, habitat);
    byBlock.set("utilitycraft:" + habitat.nest, habitat);
}
const hostile = new Set(["hushling", "pitch_lizard", "cragling", "marrowsworn", "prism_flare", "geode_caller"]);

// Retain the old 768 × 256 origins and split each biome along its natural axes.
function sector(habitat, { x, y, z }) {
    const amber = habitat.terrain === "amber_grass";
    const reef = habitat.terrain === "nacre_stone";
    const col = Math.floor((x + (amber ? 384 : 0)) / 768);
    if (habitat.terrain === "ossuary_ash") {
        // Four by three sectors inside the paired End cells. Each species has two sectors.
        const pair = Math.floor(z / 512);
        const east = Math.floor((x - col * 768 - 224) / 96);
        const south = Math.floor((z - pair * 512 - 88) / 112);
        const index = east + 4 * south + col + pair;
        const count = habitat.species.length;
        return { region: col + "_" + pair, cell: east + "_" + south,
            mob: habitat.species[((index % count) + count) % count] };
    }
    const row = Math.floor((z + (reef ? 128 : 0)) / 256);
    const east = amber ? 0 : reef ? Number(x >= col * 768 + 192) : Math.floor((x - col * 768) / 96);
    const south = Number(z >= row * 256 + (reef ? 0 : 128));
    const layer = amber ? (y < 130 ? 0 : y < 191 ? 1 : 2) : 0;
    const index = amber ? Number(layer === 1) : Math.abs(col * 7 + row * 5 + east + south * 3);
    return {
        region: col + "_" + row,
        cell: east + "_" + south + "_" + layer,
        mob: habitat.species[index % habitat.species.length],
    };
}

function site(habitat, block) {
    const { region, cell, mob } = sector(habitat, block);
    const previous = PREFIX + habitat.original + "_" + region;
    const oldOwner = habitat.original && world.getDynamicProperty(previous);
    if (oldOwner) {
        // Keep the original pair and its death notifications in an upgraded world.
        const [x, y, z] = oldOwner.split(",").map(Number);
        if (sector(habitat, { x, y, z }).cell === cell) return { key: previous, mob: habitat.original };
    }
    return { key: PREFIX + habitat.nest + "_" + region + "_" + cell, mob };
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

function ground(block, terrain, x, z) {
    // Dense canopies can hide the ground from the heightmap.
    if (terrain === "corrupted_grass") {
        for (const dy of [0, 1, -1, 2, -2]) {
            const candidate = block.dimension.getBlock({ x, y: block.y + dy, z });
            if (candidate?.typeId === "utilitycraft:" + terrain) return candidate;
        }
    }
    // Search around this nest's ledge even if a second island shares its X/Z.
    if (terrain === "amber_grass") {
        const surface = block.dimension.getTopmostBlock({ x, z }, block.y + 10);
        return surface && surface.y >= block.y - 10 ? surface : undefined;
    }
    return block.dimension.getTopmostBlock({ x, z });
}

function landing(block, habitat, mob, replacement, players) {
    const { terrain } = habitat;
    const home = sector(habitat, block);
    const dimension = block.dimension;
    const start = Math.random() * 2 * Math.PI;
    for (let i = 0; i < 48; i++) {
        const angle = start + i * 2.4;
        const radius = i < 24 ? i % 8 : 8 + (i % 17);
        const x = block.x + Math.round(Math.cos(angle) * radius);
        const z = block.z + Math.round(Math.sin(angle) * radius);

        try {
            const surface = ground(block, terrain, x, z);
            if (!surface || surface.typeId !== "utilitycraft:" + terrain) continue;
            const y = surface.y + 1;
            const target = sector(habitat, { x, y: surface.y, z });
            if (target.region !== home.region || target.cell !== home.cell) continue;
            if (terrain === "soul_grass" && (y < 86 || y > 142)) continue;
            if ((mob === "hushling" || mob === "geode_caller") && !surface.above(3)?.isAir) continue;
            if (mob === "duskback" && !wideEnough(dimension, x, y, z)) continue;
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

// The Duskback is wider than a single block. Reject ledges against solid walls.
function wideEnough(dimension, x, y, z) {
    for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
            if (!dx && !dz) continue;
            for (const height of [y, y + 1]) {
                const neighbor = dimension.getBlock({ x: x + dx, y: height, z: z + dz });
                if (!neighbor || neighbor.isSolid) return false;
            }
        }
    }
    return true;
}

function positionKey({ x, y, z }) {
    return x + "," + y + "," + z;
}

function update({ block }) {
    if (block.dimension.id !== "minecraft:the_end") return;
    const habitat = byBlock.get(block.typeId);
    if (!habitat) return;
    const { key, mob } = site(habitat, block);
    const owner = positionKey(block);
    const active = world.getDynamicProperty(key);
    if (active && active !== owner) {
        if (block.typeId === "utilitycraft:" + habitat.nest) block.setType("utilitycraft:" + habitat.terrain);
        else block.setPermutation(block.permutation.withState(STATE, 0));
        return;
    }
    // Bedrock also calls onBreak when setType replaces the candidate. Claim after conversion.
    if (block.typeId !== "utilitycraft:" + habitat.nest) block.setType("utilitycraft:" + habitat.nest);
    if (!active) world.setDynamicProperty(key, owner);
    if (!world.gameRules.doMobSpawning || (hostile.has(mob) && world.getDifficulty() === Difficulty.Peaceful)) return;
    let players;
    for (const slot of [0, 1]) {
        const tag = key + "_" + slot;
        const id = world.getDynamicProperty(tag);
        // Undefined means a first visit. An empty string is a confirmed death.
        // A missing entity may just be unloaded, so never release its ID on a failed lookup.
        if (id) {
            const resident = world.getEntity(id);
            if (resident?.isValid && mob === "shardling" && resident.getComponent("minecraft:is_tamed")) {
                release(resident, true);
                world.setDynamicProperty(tag, "");
            } else if (resident?.isValid && !resident.hasTag(tag)) resident.addTag(tag);
            continue;
        }
        players ??= block.dimension.getPlayers();
        const location = landing(block, habitat, mob, id === "", players);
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

const residentTypes = new Set(habitats.flatMap(h => h.species.map(mob => "utilitycraft:" + mob)));
function release(entity, tamed = false) {
    for (const tag of entity.getTags()) {
        if (tag.startsWith(PREFIX) && world.getDynamicProperty(tag) === entity.id) {
            world.setDynamicProperty(tag, "");
            if (tamed) entity.removeTag(tag);
        }
    }
}

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (residentTypes.has(deadEntity.typeId)) release(deadEntity);
});

// A companion belongs to its owner, even if the owner leaves the End.
world.afterEvents.dataDrivenEntityTrigger.subscribe(({ entity }) => {
    if (entity.isValid && entity.typeId === "utilitycraft:shardling") release(entity, true);
}, { eventTypes: ["utilitycraft:befriend"] });

DoriosLib.registry.blockComponent("utilitycraft:end_habitat", {
    onTick: update,
    onBreak({ block, brokenBlockPermutation }) {
        if (block.dimension.id !== "minecraft:the_end") return;
        const habitat = byBlock.get(brokenBlockPermutation.type.id);
        if (!habitat || brokenBlockPermutation.type.id !== "utilitycraft:" + habitat.nest) return;
        const { key } = site(habitat, block);
        // A later candidate can take over, but must inherit both occupied slots.
        if (world.getDynamicProperty(key) === positionKey(block)) world.setDynamicProperty(key, undefined);
    },
});
