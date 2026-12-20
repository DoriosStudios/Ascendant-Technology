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
    if (visible && animated !== running) entity?.setProperty("utilitycraft:orb_active", running);

    const permutation = block.permutation;
    if (permutation.getState("utilitycraft:animated_orb") !== visible) {
        block.setPermutation(permutation.withState("utilitycraft:animated_orb", visible));
    }
}
