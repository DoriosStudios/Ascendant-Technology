import { BlockPermutation, Direction, EquipmentSlot, GameMode } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";

const FACE = "minecraft:block_face";
const FACING = "minecraft:cardinal_direction";
const UPPER = "utilitycraft:upper";
const OPEN = "utilitycraft:open";
const POWERED = "utilitycraft:powered";
const DOUBLE = "utilitycraft:double";

DoriosLib.registry.blockComponent("utilitycraft:strip_log", {
    onPlayerInteract({ block, player }, { params }) {
        const gear = player?.getComponent("minecraft:equippable");
        const axe = gear?.getEquipment(EquipmentSlot.Mainhand);
        if (!axe || !(axe.hasTag("minecraft:is_axe") || axe.typeId.endsWith("_axe"))) return;
        const face = block.permutation.getState(FACE);
        block.setPermutation(BlockPermutation.resolve(params.result, { [FACE]: face }));
        block.dimension.playSound("use.wood", block.center());
        if (player.getGameMode() === GameMode.Creative) return;
        const durability = axe.getComponent("minecraft:durability");
        const level = axe.getComponent("minecraft:enchantable")?.getEnchantment("unbreaking")?.level ?? 0;
        if (!durability || Math.random() >= 1 / (level + 1)) return;
        if (durability.damage + 1 >= durability.maxDurability) {
            gear.setEquipment(EquipmentSlot.Mainhand);
            player.playSound("random.break");
        } else {
            durability.damage++;
            gear.setEquipment(EquipmentSlot.Mainhand, axe);
        }
    },
});

DoriosLib.registry.blockComponent("utilitycraft:stack_slab", {
    onPlayerInteract({ block, player, face }) {
        const slab = block.permutation;
        if (!player || slab.getState(DOUBLE)) return;
        const top = slab.getState("minecraft:vertical_half") === "top";
        if (face !== (top ? Direction.Down : Direction.Up)) return;
        const gear = player.getComponent("minecraft:equippable");
        const item = gear?.getEquipment(EquipmentSlot.Mainhand);
        if (item?.typeId !== block.typeId) return;
        if (player.getGameMode() !== GameMode.Creative) {
            if (item.amount > 1) {
                item.amount--;
                gear.setEquipment(EquipmentSlot.Mainhand, item);
            } else gear.setEquipment(EquipmentSlot.Mainhand);
        }
        block.setPermutation(slab.withState(DOUBLE, true));
        block.dimension.playSound("place.wood", block.center());
    },
});

// A trapdoor has no UPPER state. Never change a neighbor based on position alone.
function partner(block, permutation) {
    const upper = permutation.getState(UPPER);
    if (upper === undefined) return;
    const other = upper ? block.below() : block.above();
    if (other?.typeId === permutation.type.id && other.permutation.getState(UPPER) === !upper &&
        other.permutation.getState(FACING) === permutation.getState(FACING)) return other;
}

function toggle(block, open, powered) {
    const current = block.permutation;
    const other = partner(block, current);
    if (other && other.permutation.getState(OPEN) !== open) {
        other.setPermutation(other.permutation.withState(OPEN, open));
    }
    let next = current.withState(OPEN, open);
    if (powered !== undefined) next = next.withState(POWERED, powered);
    block.setPermutation(next);
    if (current.getState(OPEN) !== open) block.dimension.playSound(open ? "open.wooden_door" : "close.wooden_door", block.center());
}

DoriosLib.registry.blockComponent("utilitycraft:wood_hinge", {
    beforeOnPlayerPlace(event, { params }) {
        if (!params.tall) return;
        try {
            const floor = event.block.below();
            if (!floor || floor.isAir || floor.isLiquid || !event.block.above()?.isAir) event.cancel = true;
        } catch {
            event.cancel = true; // Outside build height.
        }
    },
    onPlace({ block }, { params }) {
        if (!params.tall || block.permutation.getState(UPPER)) return;
        const above = block.above();
        if (above?.isAir) above.setPermutation(block.permutation.withState(UPPER, true));
    },
    onBreak({ block, brokenBlockPermutation }, { params }) {
        if (params.tall) partner(block, brokenBlockPermutation)?.setType("minecraft:air");
    },
    onPlayerInteract({ block, player }) {
        if (player && !player.isSneaking) toggle(block, !block.permutation.getState(OPEN));
    },
    onRedstoneUpdate({ block, powerLevel }) {
        const powered = powerLevel > 0;
        if (powered === block.permutation.getState(POWERED)) return;
        const other = partner(block, block.permutation);
        toggle(block, powered || !!other?.permutation.getState(POWERED), powered);
    },
});
