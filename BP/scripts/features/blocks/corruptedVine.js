import { GameMode, system } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";

const VINE = "utilitycraft:corrupted_vine";
const PART = "utilitycraft:vine_part";
const LIMIT = 8;

function below(block) {
    return block.y > block.dimension.heightRange.min ? block.below() : undefined;
}

function above(block) {
    return block.y + 1 < block.dimension.heightRange.max ? block.above() : undefined;
}

function refresh(block) {
    if (block?.typeId !== VINE) return;
    const first = above(block)?.typeId !== VINE;
    const last = below(block)?.typeId !== VINE;
    const variant = ((block.x * 13 + block.z * 7 + block.y) % 3 + 3) % 3;
    const part = last ? (first ? "single" : "tip") : first ? "base" : "middle_" + variant;
    if (block.permutation.getState(PART) !== part) {
        block.setPermutation(block.permutation.withState(PART, part));
    }
}

function grow(tip) {
    const next = below(tip);
    if (!next?.isAir) return false;
    let root = tip;
    for (let length = 1; length < LIMIT; length++) {
        const support = above(root);
        if (support?.typeId === "utilitycraft:corrupted_leaves") {
            next.setPermutation(tip.permutation.withState(PART, "tip"));
            refresh(tip);
            return true;
        }
        if (support?.typeId !== VINE) break;
        root = support;
    }
    return false;
}

// Schedule one update only for unresolved structures and older worlds.
DoriosLib.registry.blockComponent("utilitycraft:vine_init", {
    onTick({ block }) {
        refresh(block);
    },
});

DoriosLib.registry.blockComponent(VINE, {
    onPlace({ block }) {
        refresh(block);
        refresh(above(block));
        refresh(below(block));
    },
    onBreak({ block }) {
        const parent = above(block);
        system.run(() => {
            if (parent?.isValid) refresh(parent);
        });
    },
    onRandomTick({ block }) {
        refresh(block);
        if (Math.random() < 0.1) grow(block);
    },
    onPlayerInteract({ block, player }) {
        if (!player) return;
        const inventory = player.getComponent("minecraft:inventory")?.container;
        const slot = player.selectedSlotIndex;
        const item = inventory?.getItem(slot);
        if (item?.typeId !== "minecraft:bone_meal") return;
        let tip = block;
        for (let i = 1; i < LIMIT; i++) {
            const child = below(tip);
            if (child?.typeId !== VINE) break;
            tip = child;
        }
        if (!grow(tip)) return;
        block.dimension.spawnParticle("minecraft:crop_growth_emitter", tip.center());
        if (player.getGameMode() === GameMode.Creative) return;
        if (item.amount === 1) inventory.setItem(slot);
        else {
            item.amount--;
            inventory.setItem(slot, item);
        }
    },
});
