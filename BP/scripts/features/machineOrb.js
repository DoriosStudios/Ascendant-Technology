// Bedrock draws zero-width Unicode as missing glyphs. Use only native
// formatting codes for routing, with localized labels supplied by the UI.
// Keep these values in sync with RP/ui/chest_screen.json.
const orbTitles = new Map([
    ["utilitycraft:basic_power_beacon", "§a§7§b§0§r"],
    ["utilitycraft:advanced_power_beacon", "§a§7§b§1§r"],
    ["utilitycraft:expert_power_beacon", "§a§7§b§2§r"],
    ["utilitycraft:ultimate_power_beacon", "§a§7§b§3§r"],
    ["utilitycraft:absolute_power_beacon", "§a§7§b§4§r"],
    ["utilitycraft:kyarium_power_beacon", "§a§7§b§5§r"],
    ["utilitycraft:enchantment_station", "§a§7§b§6§r"],
]);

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

        const title = orbTitles.get(block.typeId);
        if (title && entity.nameTag !== title) entity.nameTag = title;
        if (animated !== running) entity.setProperty("utilitycraft:orb_active", running);
    }

    const permutation = block.permutation;
    if (permutation.getState("utilitycraft:animated_orb") !== visible) {
        block.setPermutation(permutation.withState("utilitycraft:animated_orb", visible));
    }
}
