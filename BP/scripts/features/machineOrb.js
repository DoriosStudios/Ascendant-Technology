// Keep the block crystal as a fallback for inventory models, command placement
// and stations whose existing shared helper still owns their items and XP.
/**
 * @param {import("@minecraft/server").Block} block
 * @param {import("@minecraft/server").Entity | undefined} entity
 * @param {boolean} running
 */
export function syncMachineOrb(block, entity, running) {
    const animated = entity?.getProperty("utilitycraft:orb_active");
    const visible = typeof animated === "boolean";
    if (visible && entity) {
        // UtilityCraft centers the selection hitbox at the block floor on aim.
        // Correct older helpers in place to preserve their inventory and energy.
        const { x, y, z } = block.location;
        const pos = entity.location;
        if (pos.x !== x + 0.5 || pos.y !== y || pos.z !== z + 0.5) {
            entity.teleport({ x: x + 0.5, y, z: z + 0.5 });
        }

        // The chest screen routes by title. Keep distinct zero-width titles
        // for the two panels so aiming at the visible helper shows no text.
        const title = entity.typeId === "utilitycraft:power_beacon_entity"
            ? "\u200b\u2060\u200b"
            : "\u200b\u2060\u2060";
        if (entity.nameTag !== title) entity.nameTag = title;
        if (animated !== running) entity.setProperty("utilitycraft:orb_active", running);
    }

    const permutation = block.permutation;
    if (permutation.getState("utilitycraft:animated_orb") !== visible) {
        block.setPermutation(permutation.withState("utilitycraft:animated_orb", visible));
    }
}
