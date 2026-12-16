import { Direction, EquipmentSlot, GameMode } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";

const LAYERS = "utilitycraft:layers";

DoriosLib.registry.blockComponent("utilitycraft:stack_grit", {
    onPlayerInteract({ block, player, face }) {
        if (!player || face !== Direction.Up) return;
        const gear = player.getComponent("minecraft:equippable");
        const item = gear?.getEquipment(EquipmentSlot.Mainhand);
        if (item?.typeId !== block.typeId) return;
        const current = block.permutation;
        const layers = current.getState(LAYERS);
        if (!(layers >= 1 && layers < 8)) return;
        block.setPermutation(current.withState(LAYERS, layers + 1));
        if (player.getGameMode() !== GameMode.Creative) {
            if (item.amount > 1) {
                item.amount--;
                gear.setEquipment(EquipmentSlot.Mainhand, item);
            } else gear.setEquipment(EquipmentSlot.Mainhand);
        }
        block.dimension.playSound("dig.sand", block.center());
    },
});
