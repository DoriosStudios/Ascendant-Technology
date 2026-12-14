import { ItemStack } from "@minecraft/server";

export const MATRIX_GRID_SIZE = 81;
export const MATRIX_OUTPUT_SLOT = 81;
export const MATRIX_ENERGY_SLOT = 82;
export const MATRIX_STATE_SLOT = 83;
export const MATRIX_MARKER = "utilitycraft:ui_filler";
export const MATRIX_STATE_PREFIX = "at:matrix:v2|";

export function prepareMatrixResult(plan, items) {
    if (!plan) return;
    const output = new ItemStack(plan.recipe.output.typeId);
    const units = plan.recipe.output.amount;
    const crafts = Math.min(
        Math.floor(output.maxAmount / units),
        ...plan.inputs.map(({ slot, amount }) => Math.floor(items[slot].amount / amount))
    );
    if (crafts < 1) return;
    output.amount = crafts * units;
    return { output, crafts };
}

export function previewKey(plan, items, result) {
    if (!result) return;
    return JSON.stringify([
        plan.recipe.index,
        result.crafts,
        ...plan.inputs.map(({ slot }) => [slot, items[slot].typeId]),
    ]);
}

function destinationFor(output, container, viewers, anonymous) {
    // The native slot action exposes no actor. Only route directly when the
    // container-open events identify exactly one player.
    if (!anonymous && viewers.size === 1) {
        const player = viewers.values().next().value;
        const inventory = player?.isValid && player.getComponent("minecraft:inventory")?.container;
        if (inventory) {
            let emptySlot;
            for (let slot = 0; slot < inventory.size; slot++) {
                const item = inventory.getItem(slot);
                if (!item) {
                    emptySlot ??= slot;
                } else if (item.isStackableWith(output) && item.amount + output.amount <= item.maxAmount) {
                    output.amount += item.amount;
                    return { container: inventory, slot };
                }
            }
            if (emptySlot !== undefined) return { container: inventory, slot: emptySlot };
        }
    }
    return { container, slot: MATRIX_OUTPUT_SLOT };
}

export function commitMatrixResult(container, viewers, anonymous, items, plan, { output, crafts }) {
    if (container.getItem(MATRIX_OUTPUT_SLOT)) return false;
    const target = destinationFor(output, container, viewers, anonymous);
    const writtenSlots = [];
    try {
        for (const { slot, amount } of plan.inputs) {
            const remainder = items[slot].amount - amount * crafts;
            const updated = remainder > 0 ? items[slot].clone() : undefined;
            if (updated) updated.amount = remainder;
            container.setItem(slot, updated);
            writtenSlots.push(slot);
        }
        target.container.setItem(target.slot, output);
    } catch (error) {
        for (const slot of writtenSlots) container.setItem(slot, items[slot]);
        throw error;
    }
    return true;
}
