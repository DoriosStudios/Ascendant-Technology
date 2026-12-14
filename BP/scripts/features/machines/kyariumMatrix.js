import { ItemStack, system, world } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { EnergyStorage, Machine } from "DoriosCore/index.js";
import { getResourcesFromItem, restoreResourceSnapshot } from "../../DoriosCore/machinery/resourceLore.js";
import { spawnEntity, tryGetBlockFromEntity, updateAdjacentNetwork } from "../../DoriosCore/utils/entity.js";
import { registerIOInterface } from "../../ATCore/machinery/ioRegistration.js";
import {
    kyariumFamilyOrder, matchMatrixRecipe, matrixBookToken, matrixGuideToken, providesUraniumSieveRoute, resolveMatrixRecipes,
} from "../../config/recipes/kyariumMatrix.js";
import { setRunning } from "./runtime.js";
import {
    commitMatrixResult, prepareMatrixResult, previewKey, MATRIX_ENERGY_SLOT, MATRIX_GRID_SIZE, MATRIX_MARKER,
    MATRIX_OUTPUT_SLOT, MATRIX_STATE_PREFIX, MATRIX_STATE_SLOT,
} from "./kyariumMatrix/result.js";

const ID = "utilitycraft:kyarium_matrix";
const HELPER = "utilitycraft:kyarium_matrix_entity";
const RUNNING_STATE = "utilitycraft:on";
const SELECTION_STATE = "utilitycraft:has_selection";

registerIOInterface(ID, {
    items: { anyInputSlots: [], anyOutputSlots: [], modes: [{ id: "disabled" }] },
});

const sessions = new Map();
let pollRun;
let uraniumSieveAvailable = false;
let recipeBook;

function getRecipeBook() {
    if (recipeBook) return recipeBook;
    const recipes = resolveMatrixRecipes(DoriosLib.item.isType, uraniumSieveAvailable);
    const recipeTokens = recipes.map(recipe => `r${matrixBookToken(recipe.index)}`);
    const singularities = recipes.find(recipe => recipe.singularities)?.singularities;
    const guide = kyariumFamilyOrder.flatMap((family, index) => {
        const typeId = `utilitycraft:${family}_singularity`;
        return singularities?.has(typeId) ? [{ typeId, token: matrixGuideToken(index) }] : [];
    });
    recipeBook = { recipes, available: recipeTokens.join("|"), guide };
    return recipeBook;
}

system.afterEvents.scriptEventReceive.subscribe(({ id, message }) => {
    if (id !== "utilitycraft:register_sieve_drop" || uraniumSieveAvailable) return;
    if (!providesUraniumSieveRoute(message, DoriosLib.item.isType)) return;
    uraniumSieveAvailable = true;
    recipeBook = undefined;
}, { namespaces: ["utilitycraft"] });

function findHelper(block) {
    return block.dimension.getEntitiesAtBlockLocation(block.location)
        .find(entity => entity.isValid && entity.typeId === HELPER);
}

function placeMatrix(block, settings, resources) {
    if (!block.isValid || block.typeId !== ID || findHelper(block)) return;
    const entity = spawnEntity(block, { ...settings, spawn_offset: { x: 0, y: -0.5, z: 0 } });
    const energy = new EnergyStorage(entity);
    energy.setCap(settings.machine.energy_cap);
    restoreResourceSnapshot(resources, { energy });
    energy.display(MATRIX_ENERGY_SLOT);
    DoriosLib.container.setConfig(entity, { version: 1, type: "simple", inputConfig: [], outputConfig: [] });
    updateAdjacentNetwork(block, block.permutation);
}

function updateMatrix(session) {
    const { entity, viewers } = session;
    const block = tryGetBlockFromEntity(entity);
    const container = entity.getComponent("minecraft:inventory")?.container;
    if (block?.typeId !== ID || !container) {
        session.preview = undefined;
        return;
    }
    const marker = container.getItem(MATRIX_STATE_SLOT);
    if (marker && marker.typeId !== MATRIX_MARKER) {
        session.preview = undefined;
        return;
    }
    const book = getRecipeBook();
    const cost = block.getComponent(ID)?.customComponentParameters?.params?.machine?.energy_cost;
    const powered = cost !== undefined && DoriosLib.block.getState(block, RUNNING_STATE) === true
        && new EnergyStorage(entity).has(cost);
    const items = Array.from({ length: MATRIX_GRID_SIZE }, (_, slot) => container.getItem(slot));
    const previous = session.grid;
    if (previous?.book !== book || items.some((item, slot) =>
        item?.typeId !== previous.items[slot]?.typeId || item?.amount !== previous.items[slot]?.amount)) {
        const present = new Set(items.map(item => item?.typeId));
        session.grid = {
            book,
            items,
            plan: matchMatrixRecipe(items, book.recipes),
            missing: book.guide.flatMap(({ typeId, token }) => present.has(typeId) ? [] : [token]).join(""),
        };
    }
    let paid = Boolean(container.getItem(MATRIX_OUTPUT_SLOT));
    const plan = powered && !paid ? session.grid.plan : undefined;
    const result = prepareMatrixResult(plan, items);
    let currentPreview = previewKey(plan, items, result);
    if (!marker && currentPreview !== undefined && currentPreview === session.preview) {
        // A click consumes only the UI marker. Clear its authorization before
        // touching inventory and require the current grid to match the preview.
        session.preview = undefined;
        if (commitMatrixResult(container, viewers, session.anonymous, items, plan, result)) {
            paid = Boolean(container.getItem(MATRIX_OUTPUT_SLOT));
            currentPreview = undefined;
        }
    }
    const state = paid ? "paid" : currentPreview ? `p${matrixBookToken(plan.recipe.index)}` : "empty";
    // ItemStack.nameTag is limited to 255 characters. The guide uses a
    // separate two-character alphabet so its tokens need no delimiters.
    const name = `${MATRIX_STATE_PREFIX}${book.available}|${state}|${session.grid.missing}`;
    if (marker?.nameTag !== name) {
        const nextMarker = new ItemStack(MATRIX_MARKER);
        nextMarker.nameTag = name;
        container.setItem(MATRIX_STATE_SLOT, nextMarker);
    }
    session.preview = currentPreview;
}

function pollMatrices() {
    for (const [id, session] of sessions) {
        if (!session.entity.isValid) {
            sessions.delete(id);
            continue;
        }
        try {
            updateMatrix(session);
        } catch (error) {
            session.preview = undefined;
            console.warn(`[AT] Kyarium Matrix transaction stopped: ${error}`);
        }
    }
    if (sessions.size) return;
    system.clearRun(pollRun);
    pollRun = undefined;
}

world.afterEvents.entityContainerOpened.subscribe(({ entity, openSource }) => {
    const player = openSource?.entity;
    if (entity.typeId !== HELPER || (player && player.typeId !== "minecraft:player")) return;
    const session = sessions.get(entity.id) ?? { entity, viewers: new Map(), anonymous: 0, preview: undefined };
    if (player) session.viewers.set(player.id, player);
    else session.anonymous++;
    sessions.set(entity.id, session);
    pollRun ??= system.runInterval(pollMatrices, 1);
});

world.afterEvents.entityContainerClosed.subscribe(({ entity, closeSource }) => {
    const session = sessions.get(entity.id);
    const player = closeSource?.entity;
    if (!session || (player && player.typeId !== "minecraft:player")) return;
    if (player) session.viewers.delete(player.id);
    else if (session.anonymous) session.anonymous--;
    else {
        // With no actor on close we cannot safely credit a tracked viewer.
        session.anonymous = Math.max(0, session.viewers.size - 1);
        session.viewers.clear();
    }
    if (!session.anonymous && !session.viewers.size) sessions.delete(entity.id);
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    for (const [id, session] of sessions) {
        session.viewers.delete(playerId);
        if (!session.anonymous && !session.viewers.size) sessions.delete(id);
    }
});

DoriosLib.registry.blockComponent(ID, {
    beforeOnPlayerPlace(event, { params: settings }) {
        const { block, player } = event;
        const hand = player?.getComponent("equippable")?.getEquipment("Mainhand");
        const resources = getResourcesFromItem(hand);
        system.run(() => placeMatrix(block, settings, resources));
    },
    onPlace({ block, previousBlock }, { params: settings }) {
        if (previousBlock?.type.id === ID) return;
        // Let player placement restore any stored energy before handling command placement.
        system.runTimeout(() => placeMatrix(block, settings), 2);
    },
    onTick({ block }, { params: settings }) {
        const entity = findHelper(block);
        if (!entity) {
            DoriosLib.block.setState(block, SELECTION_STATE, true);
            setRunning({ block }, false);
            return;
        }

        const energy = new EnergyStorage(entity);
        // This component ticks every four game ticks, including while the UI is closed.
        const operatingCost = settings.machine.energy_cost;
        setRunning({ block }, energy.consume(operatingCost) === operatingCost);

        if (sessions.has(entity.id)) energy.display(MATRIX_ENERGY_SLOT);
    },
    onPlayerBreak(event) {
        const entity = findHelper(event.block);
        if (entity) sessions.delete(entity.id);
        Machine.onDestroy(event);
    },
});
