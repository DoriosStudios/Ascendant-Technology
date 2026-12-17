import { world, system, Difficulty, ItemStack } from "@minecraft/server";

const SEAL = "minecraft:crying_obsidian";
const VILLAGER = "utilitycraft:fallen";
const GUARD = "utilitycraft:fallen_champion";
const SLOT = "utilitycraft:trial_slot";
const wards = [1, 2, 2, 3];

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (deadEntity.typeId !== GUARD) return;
    const key = deadEntity.getDynamicProperty(SLOT);
    if (key && world.getDynamicProperty(key) === deadEntity.id) world.setDynamicProperty(key, true);
});

export function visitVillage(player) {
    const d = player.dimension;
    const p = player.location;
    const x = Math.floor(p.x / 768) * 768 + 536;
    const z = Math.floor(p.z / 256) * 256 + 136;
    const distance = Math.max(Math.abs(x + 0.5 - p.x), Math.abs(z + 0.5 - p.z));
    if (distance > 64 || d.id !== "minecraft:the_end") return;
    const key = 'utilitycraft:fallen_' + x + '_' + z + '_';
    const at = (y, dx = 0, dz = 0) => ({ x: x + dx, y, z: z + dz });
    // The terrain pass marks only new, unoccupied terraces. Old towers retain their seals.
    if (!d.isChunkLoaded(at(77))) return;
    if (d.getBlock(at(77))?.typeId === "utilitycraft:fallen_anchor") {
        for (let dx = -32; dx <= 32; dx += 16) for (let dz = -32; dz <= 32; dz += 16) {
            if (!d.isChunkLoaded(at(77, dx, dz))) return;
        }
        // The downward origin connector lands one block below the requested location.
        world.structureManager.placeJigsaw("utilitycraft:fallen_heart", "utilitycraft:origin", 4, d, at(78));
    }
    if (d.getBlock(at(77))?.typeId !== SEAL || d.getBlock(at(105))?.typeId !== SEAL) return;
    if (distance > 38) return;
    if (world.gameRules.doMobSpawning) {
        // Populate the streets once. Death does not reopen a resident slot.
        for (const [dx, dz] of [[10,0],[-10,0],[0,10],[0,-10],[14,0],[0,-14]]) {
            // Preserve the two former diagonal slots in existing worlds.
            const legacy = dx === 14 ? [10,10] : dz === -14 ? [-10,-10] : [dx,dz];
            const home = key + 'home_' + legacy.join('_');
            if (world.getDynamicProperty(home) || !d.getBlock(at(78,dx,dz))?.isAir) continue;
            d.spawnEntity(VILLAGER, at(78,dx+.5,dz+.5));
            world.setDynamicProperty(home, true);
        }
    }
    if (distance >= 7 || (player.getGameMode &&
        !["survival", "adventure"].includes(player.getGameMode().toLowerCase()))) return;
    for (let level = 0; level < wards.length; level++) {
        const y = 78 + 7 * level;
        let clear = true;
        for (let i = 0; i < wards[level]; i++) {
            const slot = key + level + '_' + i;
            const id = world.getDynamicProperty(slot);
            if (id === true) continue;
            clear = false;
            if (p.y < y - 0.1 || p.y >= y + 6.9 || !world.gameRules.doMobSpawning ||
                world.getDifficulty() === Difficulty.Peaceful || (id && world.getEntity(id))) continue;
            // The four cardinal lanes remain open in every tower orientation.
            const dx = [-3, 3, 0][i], dz = [0, 0, 3][i];
            if (!d.getBlock(at(y, dx, dz))?.isAir || !d.getBlock(at(y+1, dx, dz))?.isAir) continue;
            const guard = d.spawnEntity(GUARD, at(y,dx+.5,dz+.5));
            guard.setDynamicProperty(SLOT, slot);
            if (level === 1) guard.addEffect("speed", 400, { amplifier: 0 });
            if (level === 2) guard.addEffect("resistance", 400, { amplifier: 0 });
            if (level === 3 && i === 0) guard.addEffect("strength", 400, { amplifier: 0 });
            world.setDynamicProperty(slot, guard.id);
        }
        if (!clear) {
            if (p.y >= y + 7) player.onScreenDisplay.setActionBar('§6↓ §f' + (level + 1) + ' / 4');
            return;
        }
    }
    if (p.y < 106 || p.y > 110 || world.getDynamicProperty(key+'reward')) return;
    const chest = d.getBlock(at(106));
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
