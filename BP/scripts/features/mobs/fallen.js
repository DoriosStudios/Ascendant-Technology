import { world, system, Difficulty, ItemStack } from "@minecraft/server";

const SEAL = "minecraft:crying_obsidian";
const VILLAGER = "utilitycraft:fallen";
const GUARD = "utilitycraft:fallen_champion";
const SLOT = "utilitycraft:trial_slot";
const legacyWards = [1, 2, 2, 3];
const towerWards = [1, 2, 2, 3, 3, 3, 4, 4];
const PLAZA = "minecraft:chiseled_polished_blackstone";
const residents = [[10,0],[-10,0],[0,10],[0,-10],[14,0],[0,-14]];
const village = [
    ...residents, [-14,0], [0,14],
    [4,0,"guard"], [-4,0,"guard"], [0,4,"merchant"], [0,-4,"merchant"],
];

// A street may climb or descend from the fixed plaza. A three-way plaza
// can also leave one of the four approaches as bare vitrified stone.
const streetFloors = new Set([
    "minecraft:polished_blackstone_bricks", "minecraft:cracked_polished_blackstone_bricks",
    "utilitycraft:vitrified_stone", "utilitycraft:refractory_bricks", PLAZA,
]);
function streetLevel(d, at, dx, dz) {
    for (let y = 80; y >= 74; y--) {
        if (streetFloors.has(d.getBlock(at(y, dx, dz))?.typeId)) return y + 1;
    }
}

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (deadEntity.typeId !== GUARD) return;
    const key = deadEntity.getDynamicProperty(SLOT);
    if (key && world.getDynamicProperty(key) === deadEntity.id) world.setDynamicProperty(key, true);
});

export function visitVillage(player) {
    const d = player.dimension;
    const p = player.location;
    if (d.id !== "minecraft:the_end") return;
    const center = Math.floor(p.x / 768) * 768 + 448;
    const z = Math.floor(p.z / 256) * 256 + 136;
    const isolated = p.x < center;
    const x = center + (isolated ? -104 : 88);
    const distance = Math.max(Math.abs(x + 0.5 - p.x), Math.abs(z + 0.5 - p.z));
    if (distance > 64) return;
    const key = 'utilitycraft:fallen_' + x + '_' + z + '_';
    const at = (y, dx = 0, dz = 0) => ({ x: x + dx, y, z: z + dz });
    if (!d.isChunkLoaded(at(77))) return;
    if (d.getBlock(at(77))?.typeId === "utilitycraft:fallen_anchor") {
        // The longest branch ends 52 blocks from the plaza.
        const bound = isolated ? 16 : 48;
        for (let dx = -bound; dx <= bound; dx += 16) for (let dz = -bound; dz <= bound; dz += 16) {
            if (!d.isChunkLoaded(at(77, dx, dz))) return;
        }
        if (isolated) {
            world.structureManager.place("utilitycraft:fallen/vigil", d, at(77,-11,-11));
        } else {
            world.structureManager.placeJigsaw("utilitycraft:fallen_heart", "utilitycraft:origin", 5, d, at(78));
        }
    }
    const marker = d.getBlock(at(77))?.typeId;
    const modern = !isolated && marker === PLAZA;
    const wards = isolated ? towerWards : legacyWards;
    const stride = isolated ? 8 : 7;
    const roof = 78 + stride * wards.length;
    if (!modern && (marker !== SEAL || d.getBlock(at(roof-1))?.typeId !== SEAL)) return;
    if (distance > 38) return;
    if (!isolated && world.gameRules.doMobSpawning) {
        for (const [dx, dz, role] of modern ? village : residents) {
            const legacy = dx === 14 ? [10,10] : dz === -14 ? [-10,-10] : [dx,dz];
            const home = key + 'home_' + legacy.join('_');
            if (world.getDynamicProperty(home) || !d.isChunkLoaded(at(78,dx,dz))) continue;
            const y = modern && !role ? streetLevel(d, at, dx, dz) : 78;
            if (y === undefined || !d.getBlock(at(y,dx,dz))?.isAir ||
                !d.getBlock(at(y+1,dx,dz))?.isAir) continue;
            const npc = d.spawnEntity(VILLAGER, at(y,dx+.5,dz+.5));
            if (role) npc.triggerEvent("utilitycraft:" + role);
            world.setDynamicProperty(home, true);
        }
    }
    if (modern || distance >= (isolated ? 11 : 7) || (player.getGameMode &&
        !["survival", "adventure"].includes(player.getGameMode().toLowerCase()))) return;
    for (let level = 0; level < wards.length; level++) {
        const y = 78 + stride * level;
        let clear = true;
        for (let i = 0; i < wards[level]; i++) {
            const slot = key + level + '_' + i;
            const id = world.getDynamicProperty(slot);
            if (id === true) continue;
            clear = false;
            if (p.y < y - 0.1 || p.y >= y + stride - 0.1 || !world.gameRules.doMobSpawning ||
                world.getDifficulty() === Difficulty.Peaceful || (id && world.getEntity(id))) continue;
            // The four cardinal lanes remain open in every tower orientation.
            const dx = [-3, 3, 0, 0][i], dz = [0, 0, 3, -3][i];
            if (!d.getBlock(at(y, dx, dz))?.isAir || !d.getBlock(at(y+1, dx, dz))?.isAir) continue;
            const guard = d.spawnEntity(GUARD, at(y,dx+.5,dz+.5));
            guard.setDynamicProperty(SLOT, slot);
            if (level === 1 || level === 4 || level === 7) guard.addEffect("speed", 400, { amplifier: 0 });
            if (level === 2 || level === 5 || level === 7) guard.addEffect("resistance", 400, { amplifier: 0 });
            if ((level === 3 || level >= 6) && i === 0) guard.addEffect("strength", 400, { amplifier: 0 });
            world.setDynamicProperty(slot, guard.id);
        }
        if (!clear) {
            if (p.y >= y + stride) player.onScreenDisplay.setActionBar('§6↓ §f' + (level + 1) + ' / ' + wards.length);
            return;
        }
    }
    if (p.y < roof || p.y > roof + 4 || world.getDynamicProperty(key+'reward')) return;
    const chest = d.getBlock(at(roof));
    if (!chest?.isAir) return;
    chest.setType("minecraft:chest");
    const inventory = chest.getComponent("minecraft:inventory").container;
    for (const [item, count] of [["utilitycraft:aetherium_shard",12], ["utilitycraft:frozen_dark_matter_shard",16],
        ["utilitycraft:vitrified_slag",32], ["minecraft:ender_pearl",8], ["minecraft:experience_bottle",32]]) {
        inventory.addItem(new ItemStack(item, count));
    }
    world.setDynamicProperty(key+'reward', true);
}

system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        try { visitVillage(player); }
        catch (error) { console.warn("[AT] Fallen village", error); }
    }
}, 20);
