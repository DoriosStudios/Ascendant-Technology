import { system } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { EnergyStorage, Generator } from "DoriosCore/index.js";
import { registerIOInterface } from "../../ATCore/machinery/ioRegistration.js";
import { spawnEntity, updateAdjacentNetwork } from "../../DoriosCore/utils/entity.js";
import { decayTiers, resolveDecaySource } from "../../config/decayGenerator.js";
import { setRunning } from "../machines/runtime.js";

const ID = "utilitycraft:decay_generator";
const HELPER = "utilitycraft:machine_entity";
const TITLE = "entity.utilitycraft:decay_generator.name";
const SELECTION = "utilitycraft:has_selection";
const TIER_SLOT = 1;
const SOURCE_SLOT = 2;
const GENERATION_SLOT = 3;
const SENT_SLOT = 4;
const BUFFER_SLOT = 5;
const settingsByTier = decayTiers.map(({ capacity, rate }) => ({
    entity: { name: "decay_generator", type: "generator", inventory_size: 9 },
    generator: { energy_cap: capacity, rate_speed_base: rate },
}));

for (const { id } of decayTiers) {
    registerIOInterface(id, {
        items: { anyInputSlots: [], anyOutputSlots: [], modes: [{ id: "disabled" }] },
    });
}

function findHelper(block) {
    return block.dimension.getEntitiesAtBlockLocation(block.location)
        .find(entity => entity.typeId === HELPER && entity.nameTag === TITLE);
}

function showLabel(generator, slot, text) {
    if (generator.container.getItem(slot)?.nameTag !== text) generator.setLabel(text, slot);
}

const formatEnergy = amount => EnergyStorage.formatEnergyToText(amount);

DoriosLib.registry.blockComponent(ID, {
    beforeOnPlayerPlace(event, { params: { tier } }) {
        const settings = settingsByTier[tier];
        if (settings) Generator.spawnEntity(event, settings);
    },

    onPlace({ block, previousBlock }, { params: { tier } }) {
        const settings = settingsByTier[tier];
        if (!settings) return;
        const typeId = decayTiers[tier].id;
        if (previousBlock?.type.id === typeId) return;
        // Player placement restores carried energy before this command-placement fallback.
        system.runTimeout(() => {
            if (!block.isValid || block.typeId !== typeId || findHelper(block)) return;
            const entity = spawnEntity(block, settings);
            const energy = new EnergyStorage(entity);
            energy.setCap(settings.generator.energy_cap);
            DoriosLib.container.setConfig(entity, { version: 1, type: "simple", inputConfig: [], outputConfig: [] });
            updateAdjacentNetwork(block, block.permutation);
        }, 2);
    },

    onTick({ block }, { params: { tier } }) {
        const settings = settingsByTier[tier];
        if (!settings) return;
        const entity = findHelper(block);
        if (!entity || entity.getProperty("utilitycraft:selection_empty") === true) {
            DoriosLib.block.setState(block, SELECTION, true);
        }
        const generator = new Generator(block, settings, () => entity);
        if (!generator.valid) return;

        // Upgrade the buffer on already placed Kyarium generators without losing charge.
        if (tier === 6 && generator.energy.cap !== settings.generator.energy_cap) {
            generator.energy.setCap(settings.generator.energy_cap);
        }
        const interval = generator.processingInterval;
        const sourceId = block.location.y > block.dimension.heightRange.min ? block.below()?.typeId : undefined;
        const { source, rate } = resolveDecaySource(tier, sourceId);
        // A source keeps supplying power without being consumed. Export buffered energy
        // first so a full buffer can accept generation in the same processing cycle.
        const energy = generator.energy;
        const capacity = settings.generator.energy_cap;
        if (energy.getCap() !== capacity) energy.setCap(capacity);
        const sent = energy.transferToNetwork(Math.max(generator.rate, rate * interval));
        // Existing buffers can export their old surplus before generating again.
        const generated = rate > 0 && energy.get() < capacity ? energy.add(rate * interval) : 0;
        setRunning(generator, generated > 0);
        if (!generator.shouldUpdateUI) return;

        showLabel(generator, TIER_SLOT, decayTiers[tier].name);
        showLabel(generator, SOURCE_SLOT, source ? `§${rate ? "b" : "c"}${source.name}` : "§7—");
        showLabel(generator, GENERATION_SLOT, `§b${formatEnergy(Math.floor(generated / interval))}/t §7/ §f${formatEnergy(rate)}/t`);
        showLabel(generator, SENT_SLOT, `§b${formatEnergy(Math.floor(sent / interval))}/t`);
        showLabel(generator, BUFFER_SLOT, `§b${formatEnergy(generator.energy.get())} §7/ §f${formatEnergy(generator.energy.getCap())}`);
    },

    onPlayerBreak(event) {
        Generator.onDestroy(event);
    },
});
