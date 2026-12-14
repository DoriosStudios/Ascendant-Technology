import { world } from "@minecraft/server";

// Only the natural herd event checks for a shoreline. Eggs and summons remain unrestricted.
export function nearWater(entity) {
    const { x, y, z } = entity.location;
    const ground = (dx, dz) => entity.dimension.getBlock({
        x: Math.floor(x) + dx, y: Math.floor(y) - 1, z: Math.floor(z) + dz,
    })?.typeId;
    if (ground(0, 0) !== "utilitycraft:nacre_stone") return false;
    for (let r = 1; r <= 6; r++) {
        for (let i = -r; i < r; i++) {
            if (r * r + i * i > 36) continue;
            for (const [dx, dz] of [[r, i], [-i, r], [-r, -i], [i, -r]]) {
                const type = ground(dx, dz);
                if (type === "minecraft:water" || type === "minecraft:flowing_water") return true;
            }
        }
    }
    return false;
}

world.afterEvents.dataDrivenEntityTrigger.subscribe(({ entity }) => {
    if (!entity.isValid || entity.typeId !== "utilitycraft:reefling") return;
    try {
        if (nearWater(entity)) return;
    } catch {
        // Unloaded shorelines can be tried again by the natural spawner.
    }
    if (entity.isValid) entity.remove();
}, { eventTypes: ["utilitycraft:reefling_natural_spawn"] });
