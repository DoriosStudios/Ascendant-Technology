import { ItemStack, ItemLockMode, system } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { Multiblock, MultiblockMachine, FluidStorage, EnergyStorage, registerLinkNodeIO, setFluidConfig } from "DoriosCore/index.js";
import { getResourcesFromItem, restoreResourceSnapshot } from "DoriosCore/machinery/resourceLore.js";
import { spawnEntity } from "DoriosCore/utils/entity.js";
import { CASE, ID, TANK_CAP, RECIPES, REQUIREMENTS, advanceLane, workPerStep, energyCost, STEP } from "./process.js";

const { Constants, EntityManager, DeactivationManager } = Multiblock;
const CONFIG = {
    required_case: CASE,
    requirements: REQUIREMENTS,
    entity: { name: "fluid_crystallizer", identifier: "at:fluid_crystallizer_machine",
        type: "complex_machine_fluid", inventory_size: 7, fixed_fluid_types: true },
    machine: { energy_cap: 4_000_000, fluid_cap: TANK_CAP, fluid_types: 2 },
    spawn_offset: { x: 0, y: -0.5, z: 0 },
};
const outputs = RECIPES.map(r => r.slot);
const indices = RECIPES.map((_, i) => i);
const names = ["Aetherium", "Dark Matter"];
const timers = RECIPES.map(r => "at:crystal_" + r.fluid);
const scanning = new Set();
const active = entity => entity?.getDynamicProperty(Constants.STATE_PROPERTY_ID) === Constants.ACTIVE_STATE_VALUE;
const tell = (player, key) => player.sendMessage({ translate: "at.crystallizer." + key });

registerLinkNodeIO(ID, {
    items: { anyInputSlots: [], anyOutputSlots: outputs, inputs: [],
        outputs: RECIPES.map((r, i) => ({ id: r.fluid, label: names[i], color: "§a", slots: [r.slot] })) },
    liquids: { anyInputIndices: indices, anyOutputIndices: [], outputs: [],
        inputs: RECIPES.map((r, i) => ({ id: r.fluid, label: names[i], color: "§b", indices: [i] })) },
});

function place(block, snapshot) {
    if (!block.isValid || block.typeId !== ID || EntityManager.getControllerEntityFromBlock(block)) return;
    const entity = spawnEntity(block, CONFIG);
    entity.triggerEvent(Constants.HIDE_EVENT_ID);
    const energy = new EnergyStorage(entity);
    energy.setCap(Math.max(CONFIG.machine.energy_cap, snapshot?.energy ?? 0));
    const fluids = FluidStorage.initializeMultiple(entity, 2);
    fluids.forEach((tank, i) => {
        tank.setCap(Math.max(TANK_CAP, snapshot?.fluids?.find(f => f.index === i)?.amount ?? 0));
        tank.setType(RECIPES[i].fluid);
    });
    restoreResourceSnapshot(snapshot, { energy, fluids });
}

function configure({ entity, components, energyCap, player }) {
    const tanks = FluidStorage.initializeMultiple(entity, 2);
    const capacity = TANK_CAP * components.fluid_cell;
    // Refuse a smaller structure before setCap can truncate stored liquid.
    if (tanks.some((tank, i) => tank.get() > capacity || (tank.get() && tank.getType() !== RECIPES[i].fluid))
        || new EnergyStorage(entity).get() > energyCap) {
        tell(player, "capacity");
        return false;
    }
    tanks.forEach((tank, i) => {
        tank.setType(RECIPES[i].fluid);
        tank.setCap(capacity);
    });
    const common = { version: 1, type: "complex", networkFaces: "explicit", inputConfig: {}, outputConfig: {} };
    DoriosLib.container.setConfig(entity, { ...common, anyInputSlots: [], anyOutputSlots: outputs });
    setFluidConfig(entity, { ...common, anyInputIndices: indices, anyOutputIndices: [] });
    tell(player, "ready");
}

function display(container, slot, text, type = "utilitycraft:ui_filler") {
    const current = container.getItem(slot);
    if (current && !/^utilitycraft:(ui_filler|progress_right_big_bar_\d+)$/.test(current.typeId)) return;
    if (current?.typeId === type && current.nameTag === text) return;
    const item = new ItemStack(type);
    item.lockMode = ItemLockMode.slot;
    item.nameTag = text;
    container.setItem(slot, item);
}

function tick(block) {
    if (!globalThis.worldLoaded) return;
    const entity = EntityManager.getControllerEntityFromBlock(block);
    if (!active(entity)) return;
    const container = entity.getComponent("minecraft:inventory")?.container;
    if (container?.size !== CONFIG.entity.inventory_size) return;
    const energy = new EnergyStorage(entity);
    const stats = JSON.parse(entity.getDynamicProperty("components") ?? "null");
    for (const [i, recipe] of RECIPES.entries()) {
        const tank = new FluidStorage(entity, i);
        const before = entity.getDynamicProperty(timers[i]) ?? 0;
        const next = advanceLane(recipe, before, energy, tank, container, id => new ItemStack(id), stats);
        if (next !== before) entity.setDynamicProperty(timers[i], next);
        const frame = String(Math.floor(next * 22 / recipe.ticks)).padStart(2, "0");
        display(container, 1 + i, tank.get() + " / " + tank.getCap() + " mB");
        const seconds = Math.max(1, recipe.ticks / workPerStep(stats)) * STEP / 20;
        const cost = EnergyStorage.formatEnergyToText(energyCost(recipe, stats));
        display(container, 3 + i, `${recipe.amount} mB   ${cost}   ${+seconds.toFixed(2)} s`, "utilitycraft:progress_right_big_bar_" + frame);
    }
    display(container, 0, EnergyStorage.formatEnergyToText(energy.get()) + " / " + EnergyStorage.formatEnergyToText(energy.getCap()));
}

DoriosLib.registry.blockComponent(ID, {
    beforeOnPlayerPlace({ player, block }) {
        const held = player?.getComponent("equippable")?.getEquipment("Mainhand");
        const snapshot = held?.typeId === ID ? getResourcesFromItem(held) : undefined;
        system.run(() => place(block, snapshot));
    },
    onPlace({ block, previousBlock }) {
        if (previousBlock?.type.id !== ID) system.runTimeout(() => place(block), 2);
    },
    async onPlayerInteract(event) {
        const { block } = event;
        if (!EntityManager.getControllerEntityFromBlock(block)) place(block);
        const entity = EntityManager.getControllerEntityFromBlock(block);
        if (!entity || scanning.has(entity.id)) return;
        const key = entity.id;
        scanning.add(key);
        try {
            return await MultiblockMachine.handlePlayerInteract(event, CONFIG, {
                onActivate: configure,
                onInteractWithoutWrench({ player, entity }) {
                    if (!active(entity)) tell(player, "structure");
                },
            });
        } catch (error) {
            if (entity.isValid) DeactivationManager.deactivateEntity(entity);
            throw error;
        } finally {
            scanning.delete(key);
        }
    },
    onPlayerBreak(event) {
        const entity = EntityManager.getControllerEntityFromBlock(event.block, event.brokenBlockPermutation);
        if (!entity) return;
        DeactivationManager.deactivateEntity(entity);
        MultiblockMachine.onDestroy(event);
    },
    onTick({ block }) { tick(block); },
});
