import { ItemStack, system } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { EnergyStorage } from "DoriosCore/index.js";
import { registerIOInterface } from "../../ATCore/machinery/ioRegistration.js";
import { Machine, registerATMachine } from "../../ATCore/machinery/atMachine.js";
import {
    advanceProcess,
    createPooledOutputReservation,
    insertPooledOutput,
} from "../../ATCore/processing/index.js";
import { filters, selectCondensate, rollCondensate } from "../../config/recipes/particleCondenser.js";
import {
    setRunning,
    setDynamicNumber,
    setDynamicString,
    setUiItem,
} from "./runtime.js";

import { setLocalizedMachineInfo } from "./localizedInfo.js";
import { sampleEndSurface } from "../environment/endAtmosphere.js";

const PENDING = "ascendant:particle_condenser_pending";
const ID = "utilitycraft:particle_condenser";
const INVENTORY_SIZE = 33;
const CARTRIDGE = 3;
const SAMPLE = 4;
const INPUTS = Object.freeze([CARTRIDGE, SAMPLE]);
const OUTPUTS = Object.freeze([16, 17, 18, 19, 20, 21, 22, 23, 24, 5, 6, 7, 8, 9, 10, 11, 31, 32]);
const cartridgeIds = new Set(Object.values(filters));

function migrateInputs(machine, environment) {
    const legacy = [3, 4, 5, 6, 7, 8, 9, 10, 11];
    const ids = legacy.map(slot => machine.container.getItem(slot)?.typeId);
    const active = selectCondensate(ids, environment);
    const cartridge = legacy[ids.findIndex(id => cartridgeIds.has(id))] ?? -1;
    const sample = legacy[ids.findIndex(id => active.sample ? id === active.sample : id && !cartridgeIds.has(id))] ?? -1;
    // Target -> source. Keep upgrades, existing output stacks and I/O buttons in place.
    const layout = Array.from({ length: INVENTORY_SIZE }, (_, slot) => slot < 31 ? slot : -1);
    layout[CARTRIDGE] = cartridge;
    layout[SAMPLE] = sample;
    const surplus = legacy.filter(slot => slot !== cartridge && slot !== sample);
    OUTPUTS.slice(9).forEach((slot, i) => { layout[slot] = surplus[i] ?? -1; });
    const { entity } = machine;
    const config = DoriosLib.container.getConfig(entity);
    machine.ensureInventoryLayout(INVENTORY_SIZE, layout);
    if (config?.type !== "complex") return;
    // Publish only after the resize has restored the inventory. The old input
    // face becomes cartridge input, while samples get a separate mode.
    system.run(() => {
        if (!entity.isValid || entity.getComponent("minecraft:inventory")?.container?.size !== INVENTORY_SIZE) return;
        config.anyInputSlots = [...INPUTS];
        config.anyOutputSlots = [...OUTPUTS];
        for (const [face, slots] of Object.entries(config.inputConfig)) {
            if (slots.length) config.inputConfig[face] = [CARTRIDGE];
        }
        for (const [face, slots] of Object.entries(config.outputConfig)) {
            if (slots.length) config.outputConfig[face] = [...OUTPUTS];
        }
        DoriosLib.container.setConfig(entity, config);
    });
}

function readInputs(container) {
    let cartridge = container.getItem(CARTRIDGE);
    let sample = container.getItem(SAMPLE);
    // Shift-click and unsided insertion may fill the two inputs in reverse order.
    if ((!cartridge || !cartridgeIds.has(cartridge.typeId)) && (!sample || cartridgeIds.has(sample.typeId)) && (cartridge || sample)) {
        container.setItem(CARTRIDGE, sample);
        container.setItem(SAMPLE, cartridge);
        [cartridge, sample] = [sample, cartridge];
    }
    return [cartridgeIds.has(cartridge?.typeId) ? cartridge.typeId : undefined,
        cartridgeIds.has(sample?.typeId) ? undefined : sample?.typeId].filter(Boolean);
}
const PROGRESS_SLOT = 2;
const RECIPE_KEY = "ascendant:particle_condenser_recipe";

registerIOInterface(ID, {
    automaticDefaults: true,
    items: {
        buttonSlots: [25, 26, 27, 28, 29, 30],
        anyInputSlots: INPUTS,
        anyOutputSlots: OUTPUTS,
        modes: [
            { id: "disabled" },
            { id: "input_1", inputSlots: [CARTRIDGE] },
            { id: "input_2", inputSlots: [SAMPLE] },
            { id: "output_1", outputSlots: OUTPUTS },
        ],
    },
});

registerATMachine(ID, {
    beforeOnPlayerPlace(event, { params: settings }) {
        Machine.spawnEntity(event, settings, () => {
            const machine = new Machine(event.block, { ...settings, ignoreTick: true });
            if (!machine.valid) return;
            setUiItem(machine.container, PROGRESS_SLOT, "utilitycraft:condensation_00");
            setDynamicNumber(machine.entity, "dorios:energy_cost_0", settings.machine.energy_cost);
            setDynamicString(machine.entity, RECIPE_KEY, "");
        });
    },

    onTick(event, { params: settings }) {
        const machine = new Machine(event.block, settings);
        if (!machine.valid) return;
        const legacy = machine.container.size === 31;
        if (!legacy && machine.container.size !== INVENTORY_SIZE) return;
        if (!legacy) machine.processIO();

        const inputs = legacy ? [] : readInputs(machine.container);
        const block = event.block;
        const { dimension, location } = block;
        const biome = (legacy || inputs.length > 0) && dimension.id === "minecraft:the_end"
            ? sampleEndSurface(dimension, location, 0).fog ?? "minecraft:the_end"
            : dimension.getBiome(location).id;
        const coast = (legacy || inputs.includes(filters.sediment)) && dimension.id === "minecraft:overworld" && nearBeach(block, biome);
        const environment = { dimension: dimension.id, biome, coast, y: location.y };
        if (legacy) return migrateInputs(machine, environment);
        const recipe = selectCondensate(inputs, environment);
        const draws = 4 * Math.max(1, Math.floor(machine.boosts.process_batch ?? 1));
        const show = (active, title) => {
            setRunning(machine, active);
            if (!machine.shouldUpdateUI) return;
            machine.energy.display(0);
            machine.displayProgress(recipe.cost ?? settings.machine.energy_cost, {
                slot: PROGRESS_SLOT, type: "condensation", scale: 16,
            });
            const name = id => DoriosLib.text.formatIdentifier(id);
            const lines = [
                (active ? "§a" : "§e") + title,
                "§b" + name(dimension.id) + " §7Y " + location.y,
                "§f" + name(biome),
            ];
            if (recipe.filter) lines.push("§6" + name(filters[recipe.filter]));
            if (recipe.drops) {
                lines.push("§7Rolls: §f" + draws + " §7/ " + EnergyStorage.formatEnergyToText(recipe.cost * (machine.boosts.consumption ?? 1)));
                lines.push(recipe.sample ? "§a×2 " + name(recipe.sample) : "§7Optional Sample");
                for (const drop of recipe.drops) {
                    const chance = Math.round(drop.weight * 1000 / recipe.total) / 10;
                    lines.push((drop.id === recipe.sample ? "§a" : "§f") + chance + "% §7" + name(drop.id));
                }
            }
            setLocalizedMachineInfo(machine, lines);
        };
        const key = recipe.drops ? [recipe.filter, recipe.zone, recipe.sample, draws].join("|") : "";
        if (machine.entity.getDynamicProperty(RECIPE_KEY) !== key) {
            setDynamicString(machine.entity, RECIPE_KEY, key);
            setDynamicNumber(machine.entity, "dorios:progress_0", 0);
            setDynamicString(machine.entity, PENDING, "");
        }
        if (!recipe.drops) return show(false, recipe.reason);
        setDynamicNumber(machine.entity, "dorios:energy_cost_0", recipe.cost);

        // Persist one unpaid draw so a blocked output cannot reroll rare resources.
        const pending = machine.entity.getDynamicProperty(PENDING);
        const loot = pending ? JSON.parse(pending) : rollCondensate(recipe, draws);
        if (!pending) setDynamicString(machine.entity, PENDING, JSON.stringify(loot));
        const slots = OUTPUTS.filter(slot => {
            const item = machine.container.getItem(slot);
            return !item || (loot.some(([id]) => id === item.typeId) && item.isStackableWith(new ItemStack(item.typeId)));
        });
        const space = createPooledOutputReservation(machine.container, slots);
        if (!loot.every(([id, amount]) => space.reserve(id, amount, new ItemStack(id).maxAmount))) {
            return show(false, "Output Full");
        }
        const result = advanceProcess(machine, {
            progress: machine.getProgress(), cost: recipe.cost, batch: 1, maxCrafts: 1,
        });
        if (result.processCount) {
            for (const [id, amount] of loot) insertPooledOutput(machine.container, slots, id, amount);
            setDynamicString(machine.entity, PENDING, "");
        }
        setDynamicNumber(machine.entity, "dorios:progress_0", result.progress);
        const active = result.energyUsed > 0 || result.processCount > 0;
        show(active, active ? "Condensing" : "No Energy");
    },

    onPlayerBreak: Machine.onDestroy,
});

function nearBeach({ dimension, location }, biome) {
    if (biome.includes("beach")) return true;
    for (const [dx, dz] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) {
        const point = { x: location.x + dx, y: location.y, z: location.z + dz };
        if (dimension.isChunkLoaded(point) && dimension.getBiome(point).id.includes("beach")) return true;
    }
    return false;
}
