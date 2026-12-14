import { ItemStack } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";

export const COLONY = "utilitycraft:nacre_colony";
const AGE = "utilitycraft:age";
const STONE = "utilitycraft:nacre_stone";

export function canGrowNacre(block) {
    const { x, y, z } = block.location;
    const at = (dx, dz) => block.dimension.getBlock({ x: x + dx, y: y - 1, z: z + dz })?.typeId;
    try {
        return at(0, 0) === STONE && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
            const id = at(dx, dz);
            return id === "minecraft:water" || id === "minecraft:flowing_water";
        });
    } catch {
        // Defer growth while a neighboring chunk is unloaded.
        return false;
    }
}

export function harvestNacre(block) {
    const mature = block.permutation;
    if (mature.getState(AGE) !== 2 || !canGrowNacre(block)) return false;
    block.setPermutation(mature.withState(AGE, 0));
    try {
        block.dimension.spawnItem(new ItemStack("utilitycraft:end_nacre", 1), block.center());
        return true;
    } catch {
        block.setPermutation(mature);
        return false;
    }
}

DoriosLib.registry.blockComponent("utilitycraft:nacre_growth", {
    onTick({ block }) {
        const age = block.permutation.getState(AGE);
        if (age < 2 && canGrowNacre(block)) {
            block.setPermutation(block.permutation.withState(AGE, age + 1));
        }
    },
    onPlayerInteract({ block, player }) {
        if (player && !player.isSneaking) harvestNacre(block);
    },
});
