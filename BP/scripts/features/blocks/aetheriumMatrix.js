import { ItemStack } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";

const MATRIX = "utilitycraft:aetherium_budding_matrix";
const BUD = "utilitycraft:aetherium_bud";
const AGE = "utilitycraft:age";

// Only the matrix ticks. An empty face, a young bud and a ripe bud are distinct states.
DoriosLib.registry.blockComponent("utilitycraft:aetherium_growth", {
    onTick({ block }) {
        if (block.y + 1 >= block.dimension.heightRange.max) return;
        const bud = block.above();
        if (!bud) return;
        if (bud.isAir) {
            bud.setType(BUD);
        } else if (bud.typeId === BUD) {
            const current = bud.permutation;
            const age = current.getState(AGE);
            if (age < 2) bud.setPermutation(current.withState(AGE, age + 1));
        }
    },
});

DoriosLib.registry.blockComponent("utilitycraft:aetherium_harvest", {
    onPlayerInteract({ block, player }) {
        if (!player || player.isSneaking || block.typeId !== BUD || block.below()?.typeId !== MATRIX) return;
        const ripe = block.permutation;
        if (ripe.getState(AGE) !== 2) return;
        const item = new ItemStack("utilitycraft:aetherium_shard", 1);
        block.setType("minecraft:air");
        try {
            block.dimension.spawnItem(item, block.center());
        } catch {
            block.setPermutation(ripe);
        }
    },
});
