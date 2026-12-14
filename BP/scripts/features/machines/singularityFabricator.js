// @ts-check

import { resourceCost } from "../../ATCore/machinery/upgradeEffects.js";

import { ItemStack, ItemTypes } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { FluidStorage } from "DoriosCore/index.js";
import { registerIOInterface } from "../../ATCore/machinery/ioRegistration.js";
import { Machine, registerATMachine } from "../../ATCore/machinery/atMachine.js";
import { singularityCompressionInputs, singularityCompressionRecipes } from "../../config/recipes/singularityCompression.js";
import { createResourceLore } from "../../DoriosCore/machinery/resourceLore.js";
import { CREATIVE_TAG, DEFAULT_PROGRESS_TYPE, INFINITE_STORAGE_TAG, MODERN_PROGRESS_SCALE } from "../../DoriosCore/machinery/constants.js";
import { TickScheduler } from "../../DoriosCore/machinery/tickScheduler.js";
import { dropAllItems } from "../../DoriosCore/utils/entity.js";
import { queueBlockDestruction, replaceNativeBlockDrop, takeNativeDropSnapshot } from "../../DoriosCore/utils/nativeDrops.js";
import {
    ensureMachineInventoryLayout,
    renderStatus,
    setDynamicNumber,
    setDynamicString,
    setUiItem,
} from "./runtime.js";

const ID = "utilitycraft:singularity_fabricator";
const INVENTORY_SIZE = 24;
const WITHDRAW_SLOT = 23;
const SLOT_LAYOUTS = {
    22: [
        0, 1, 2, 3, 4, 5, 6, -1,
        7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    ],
    21: [
        0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 8,
        9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    ],
    32: [
        0, 1, 2, 3, 4, 5, -1, -1, 11, 18, 19,
        20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
    ],
};
const PREVIOUS_SLOT_LAYOUT = [
    0, 1, 2, 3, 4, 5, 6, 22,
    7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
];
const LAYOUT_KEY = "ascendant:singularity_fabricator_layout";
const LAYOUT_VERSION = "contiguous_upgrades_v1";
const INPUT_SLOT = 3;
const FLUID_DISPLAY_SLOT = 8;
const OUTPUT_SLOT = 9;
const LEGACY_OUTPUT_SLOT = 10;
const DARK_MATTER = "dark_matter";
const STOCK_KEY = "ascendant:singularity_fabricator_stock";
const STOCK_LORE_PREFIX = "§r§5§r§f";
// The old progress value represented efficiency-adjusted work, not energy drawn.
const PROGRESS_KEY = "ascendant:singularity_fabricator_energy_paid";
const ENERGY_STEP = 1_000;
const CAPACITY = 1_000_000_000;
const FLUID_PER_CRAFT = 240;
const FLUID_IO_RATE = 128000;


registerIOInterface(ID, {
    automaticDefaults: true,
    items: {
        buttonSlots: [11, 12, 13, 14, 15, 16],
        anyInputSlots: [INPUT_SLOT],
        anyOutputSlots: [OUTPUT_SLOT, LEGACY_OUTPUT_SLOT],
        modes: [
            { id: "disabled" },
            { id: "input_1", inputSlots: [INPUT_SLOT] },
            { id: "output_1", outputSlots: [OUTPUT_SLOT] },
            { id: "output_2", outputSlots: [LEGACY_OUTPUT_SLOT] },
            { id: "output_3", outputSlots: [OUTPUT_SLOT, LEGACY_OUTPUT_SLOT] },
        ],
    },
    liquids: {
        buttonSlots: [17, 18, 19, 20, 21, 22],
        anyInputIndices: [0],
        anyOutputIndices: [],
        modes: [
            { id: "disabled" },
            { id: "input_1", inputIndices: [0] },
        ],
    },
});

registerATMachine(ID, {
    beforeOnPlayerPlace(event, { params: settings }) {
        const held = event.player.getComponent("equippable")?.getEquipment("Mainhand");
        const carried = held?.typeId === ID && DoriosLib.player.isSurvival(event.player)
            ? readCarriedStock(held)
            : undefined;
        Machine.spawnEntity(event, settings, () => {
            const machine = new Machine(event.block, { ...settings, ignoreTick: true });
            if (!machine.valid) return;

            machine.blockSlots([FLUID_DISPLAY_SLOT]);
            setUiItem(machine.container, 2, "utilitycraft:progress_right_big_bar_00");
            setDynamicNumber(machine.entity, "dorios:energy_cost_0", settings.machine.energy_cost);
            if (carried) writeStock(machine.entity, carried);
            setDynamicString(machine.entity, LAYOUT_KEY, LAYOUT_VERSION);

            const tank = new FluidStorage(machine.entity, 0);
            tank.setType(DARK_MATTER);
            tank.display(FLUID_DISPLAY_SLOT);
        });
    },

    onTick(event, { params: settings }) {
        const machine = new Machine(event.block, settings);
        if (!machine.valid) return;
        // Complete the previous 23-slot permutation before appending the withdrawal slot.
        if (machine.container.size !== INVENTORY_SIZE) {
            if (!ensureMachineInventoryLayout(machine, 23, SLOT_LAYOUTS[machine.container.size] ?? [],
                LAYOUT_KEY, LAYOUT_VERSION, PREVIOUS_SLOT_LAYOUT)) return;
            machine.ensureInventoryLayout(INVENTORY_SIZE, Array.from({ length: 23 }, (_, slot) => slot));
            return;
        }

        machine.processIO({ maxFluidMovedPerTick: FLUID_IO_RATE });
        const tank = new FluidStorage(machine.entity, 0);
        if (tank.getType() === "empty") tank.setType(DARK_MATTER);

        const reserve = readStock(machine.entity.getDynamicProperty(STOCK_KEY));
        const displayed = machine.container.getItem(WITHDRAW_SLOT);
        const input = machine.container.getItem(INPUT_SLOT);
        const deposit = input && singularityCompressionInputs.get(input.typeId);
        const displayedMaterial = displayed && singularityCompressionInputs.get(displayed.typeId);
        // Touch swaps and quick moves can place a deposit directly in the withdrawal slot.
        const displayedUnits = displayedMaterial ? displayed.amount * displayedMaterial.units : 0;
        const convertible = displayedMaterial
            && displayed.isStackableWith(new ItemStack(displayed.typeId))
            && (!reserve?.amount || reserve.family === displayedMaterial.recipe.family)
            && (reserve?.amount ?? 0) + displayedUnits <= CAPACITY;
        const stored = (reserve?.amount ?? 0) + (convertible ? displayedUnits : 0);
        const family = convertible ? displayedMaterial.recipe.family : reserve?.family;
        const accepted = deposit && (!stored || family === deposit.recipe.family)
            && input.isStackableWith(new ItemStack(input.typeId))
            ? Math.min(input.amount, Math.max(0, Math.floor((CAPACITY - stored) / deposit.units))) : 0;
        const recipe = accepted ? deposit.recipe : singularityCompressionRecipes.get(family);
        let total = stored + (accepted ? accepted * deposit.units : 0);
        const cost = settings.machine.energy_cost;
        // The shared rate includes the energy-cost multiplier. Compression
        // keeps its fixed DE requirement and uses only the speed multiplier.
        const compressionRate = settings.machine.rate_speed_base * machine.boosts.speed;
        let running = false;
        let status = "Insert Material";
        let progress = machine.entity.getDynamicProperty(PROGRESS_KEY);
        progress = typeof progress === "number" && reserve?.family === recipe?.family && total ? progress : 0;
        if (!recipe && input) status = "Invalid Material";
        if (recipe) {
            const energyBeforeTick = machine.energy.get();
            const fluidBeforeTick = tank.get();
            const storedOutput = machine.container.getItem(OUTPUT_SLOT);
            const output = new ItemStack(recipe.output);
            const outputCapacity = !storedOutput || storedOutput.isStackableWith(output)
                ? output.maxAmount - (storedOutput?.amount ?? 0)
                : 0;
            try {
                const fluidCrafts = tank.getType() === DARK_MATTER
                    ? Math.floor(tank.get() / FLUID_PER_CRAFT)
                    : 0;
                const available = Math.floor(total / recipe.required);
                if (!available) status = input && deposit?.recipe.family !== recipe.family
                    ? "Different Material"
                    : "Needs More Input";
                else if (!outputCapacity) status = "Output Full";
                else if (!fluidCrafts) status = "Needs Dark Matter";
                else {
                    const craftLimit = Math.min(available, outputCapacity, fluidCrafts);
                    const remainingCost = craftLimit * cost - progress;
                    const unlimited = machine.entity.hasTag(INFINITE_STORAGE_TAG) || machine.entity.hasTag(CREATIVE_TAG);
                    // The energy scoreboard stores GDE-scale balances in steps of 1 kDE.
                    // Debit in those same steps so stored energy and recipe progress agree.
                    const budget = Math.min(unlimited ? Infinity : energyBeforeTick,
                        compressionRate * machine.processingInterval, remainingCost);
                    const energyPaid = Math.floor(budget / ENERGY_STEP) * ENERGY_STEP;
                    if (energyPaid > 0 && !unlimited) machine.energy.set(energyBeforeTick - energyPaid);
                    progress += energyPaid;

                    const crafted = Math.floor(progress / cost);
                    if (crafted > 0) {
                        output.amount = (storedOutput?.amount ?? 0) + crafted;
                        tank.consume(resourceCost(machine, crafted * FLUID_PER_CRAFT, FLUID_PER_CRAFT));
                        machine.container.setItem(OUTPUT_SLOT, output);
                        total -= crafted * recipe.required;
                    }
                    progress = total > 0 ? progress - crafted * cost : 0;
                    running = energyPaid > 0 || crafted > 0;
                    status = running ? "Compressing" : "No Energy";
                }
                if (accepted) {
                    const rest = input.amount > accepted ? input.clone() : undefined;
                    if (rest) rest.amount -= accepted;
                    machine.container.setItem(INPUT_SLOT, rest);
                }
                settleReserve(machine, recipe, total, displayed, convertible);
            } catch (error) {
                if (accepted) machine.container.setItem(INPUT_SLOT, input);
                machine.container.setItem(OUTPUT_SLOT, storedOutput);
                tank.set(fluidBeforeTick);
                machine.energy.set(energyBeforeTick);
                throw error;
            }
        }
        setDynamicNumber(machine.entity, PROGRESS_KEY, progress);
        setDynamicNumber(machine.entity, "dorios:energy_cost_0", cost);
        if (machine.shouldUpdateUI) {
            tank.display(FLUID_DISPLAY_SLOT);
        }
        renderFabricatorUI(machine, recipe, total, cost, progress);
        renderStatus(machine, running, status, [], {
            batch: 1, fixedEnergyCost: true, rateMultiplier: 1 / machine.boosts.consumption,
        });
    },

    onPlayerBreak(event) {
        const { block, dimension } = event;
        const entity = dimension.getEntitiesAtBlockLocation(block.location).find(candidate =>
            candidate.getComponent("minecraft:type_family")?.hasTypeFamily("utilitycraft:block_container"));
        if (!readStock(entity?.getDynamicProperty(STOCK_KEY))) {
            Machine.onDestroy(event);
            return;
        }
        const nativeDrop = takeNativeDropSnapshot(dimension, block.location, ID);
        const position = block.center();
        queueBlockDestruction(entity, () => {
            const item = new ItemStack(ID);
            const stock = readStock(entity.getDynamicProperty(STOCK_KEY));
            const lore = createResourceLore(entity);
            const inv = entity.getComponent("minecraft:inventory").container;
            const visible = inv.size > WITHDRAW_SLOT ? inv.getItem(WITHDRAW_SLOT) : undefined;
            const recipe = singularityCompressionRecipes.get(stock.family);
            const packStack = visible?.typeId === recipe.input && visible.isStackableWith(new ItemStack(recipe.input))
                && stock.amount + visible.amount <= CAPACITY;
            const amount = stock.amount + (packStack ? visible.amount : 0);
            if (amount) lore.push(`${STOCK_LORE_PREFIX}${amount} × ${stock.family.replaceAll("_", " ")}`);
            item.setLore(lore);
            if (!replaceNativeBlockDrop(nativeDrop, item)) dimension.spawnItem(item, position);
            if (packStack) inv.setItem(WITHDRAW_SLOT, undefined);
            TickScheduler.releaseTickGroup(entity);
            dropAllItems(entity);
            entity.remove();
        });
    },
});

// Slot 23 holds paid physical items. Only the rest belongs in the persistent reserve.
function settleReserve(machine, recipe, amount, displayed, convertible) {
    const canFill = (!displayed || convertible) && amount > 0 && ItemTypes.get(recipe.input);
    const next = canFill ? new ItemStack(recipe.input) : undefined;
    if (next) next.amount = Math.min(next.maxAmount, amount);
    const physical = next?.amount ?? 0;
    const remaining = amount - physical;
    if (remaining > CAPACITY) throw new Error("Fabricator reserve exceeds capacity");
    const replace = (convertible || !displayed) && (displayed?.amount !== next?.amount || displayed?.typeId !== next?.typeId);
    if (replace) machine.container.setItem(WITHDRAW_SLOT, next);
    try {
        writeStock(machine.entity, { family: recipe.family, amount: remaining });
    } catch (error) {
        if (replace) machine.container.setItem(WITHDRAW_SLOT, displayed);
        throw error;
    }
}

function readStock(value) {
    if (typeof value !== "string" || !value) return;
    try {
        const stock = JSON.parse(value);
        if (validStock(stock)) return stock;
    } catch {}
}

function readCarriedStock(item) {
    const line = item.getLore().find(value => value.startsWith(STOCK_LORE_PREFIX));
    const match = line?.slice(STOCK_LORE_PREFIX.length).match(/^(\d+) × ([a-z0-9 ]+)$/);
    if (!match) return;
    const stock = { family: match[2].replaceAll(" ", "_"), amount: Number(match[1]) };
    if (validStock(stock) && stock.amount > 0) return stock;
}

function validStock(stock) {
    return singularityCompressionRecipes.has(stock?.family)
        && Number.isSafeInteger(stock.amount) && stock.amount >= 0 && stock.amount <= CAPACITY;
}

function writeStock(entity, stock) {
    setDynamicString(entity, STOCK_KEY, JSON.stringify(stock));
}

function renderFabricatorUI(machine, recipe, total, cost, progress) {
    const frame = Math.min(MODERN_PROGRESS_SCALE, Math.floor(progress / cost * MODERN_PROGRESS_SCALE));
    const typeId = `utilitycraft:${DEFAULT_PROGRESS_TYPE}_${String(frame).padStart(2, "0")}`;
    const count = recipe ? `§f${total} §7/ §e${recipe.required}` : " ";
    const previous = machine.container.getItem(2);
    if (previous?.typeId !== typeId || previous.nameTag !== count) setUiItem(machine.container, 2, typeId, count);
}
