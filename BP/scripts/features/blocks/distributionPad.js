import { BlockTypes, BlockVolume, GameMode, ItemLockMode, system, world } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { beginDrawerFeedback, recordDeposit, showDeposits } from "./distributionFeedback.js";

const HORIZONTAL_RANGE = 15;
const VERTICAL_RANGE = 5;
const LAYOUT_TICKS = 300;
const CONTENT_TICKS = 100;
const MAX_CACHED_PADS = 64;
const DRAWER_EVENT = "better_containers:distribution_pad_deposit";
const PAD_ID = "utilitycraft:distribution_pad";
const DEPOSIT_INTERVAL = 5;
const SURFACE_HEIGHT = 3 / 16;
const TOUCH_TOLERANCE = 1 / 16;
const contacts = new Map();
const activeDeposits = new Map();
const tiers = ["iron", "gold", "emerald", "diamond", "netherite"];
const storageTypes = [
    "minecraft:chest", "minecraft:trapped_chest", "minecraft:barrel", "minecraft:shulker_box",
    ...["undyed", "white", "orange", "magenta", "light_blue", "yellow", "lime", "pink", "gray",
        "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black"]
        .map(color => `minecraft:${color}_shulker_box`),
    ...tiers.flatMap(tier => ["chest", "barrel", "shulker", "drawer"].map(kind => `better_containers:${tier}_${kind}`)),
    "better_containers:drawer", "better_containers:copper_drawer",
];
const layouts = new Map();
let storageFilter;

function betterContainer(block) {
    if (!block.typeId.startsWith("better_containers:")) return undefined;
    const { x, y, z } = block;
    const coords = `${x}_${y}_${z}`;
    const [tier, kind = "drawer"] = block.typeId.split(":")[1].split("_");
    const dimension = block.dimension;
    if (kind === "drawer") {
        return dimension.getEntitiesAtBlockLocation(block.location)
            .find(entity => entity.typeId === "better_containers:drawer_entity");
    }

    const type = `better_containers:${tier}_${kind}_entity`;
    if (kind === "chest") {
        const double = dimension.getEntities({
            type: `better_containers:${tier}_double_chest_entity`,
            tags: [`chest_${tier}_double_part_at_${coords}`], closest: 1, location: block.location,
        })[0];
        if (double) return double;
    }
    return dimension.getEntities({
        type, tags: [`${kind}_${tier}_at_${coords}`], closest: 1, location: block.location,
    })[0];
}

function nearbyStorage(block) {
    const { dimension, x, y, z } = block;
    const key = `${dimension.id}:${x},${y},${z}`;
    const tick = system.currentTick;
    const cached = layouts.get(key);
    if (cached?.expires > tick) return cached.targets;

    storageFilter ??= { includeTypes: storageTypes.filter(type => BlockTypes.get(type)) };
    const { min, max } = dimension.heightRange;
    const volume = new BlockVolume(
        { x: x - HORIZONTAL_RANGE, y: Math.max(y - VERTICAL_RANGE, min), z: z - HORIZONTAL_RANGE },
        { x: x + HORIZONTAL_RANGE, y: Math.min(y + VERTICAL_RANGE, max - 1), z: z + HORIZONTAL_RANGE },
    );
    const positions = dimension.getBlocks(volume, storageFilter, true).getBlockLocationIterator();
    const targets = [];
    const seen = new Set();
    for (const location of positions) {
        const horizontal = (location.x - x) ** 2 + (location.z - z) ** 2;
        if (horizontal > HORIZONTAL_RANGE ** 2) continue;
        const target = dimension.getBlock(location);
        if (!target) continue;
        const type = target.typeId;
        const entity = betterContainer(target);
        if (type.startsWith("better_containers:") && (!entity || seen.has(entity.id))) continue;
        if (entity) seen.add(entity.id);
        targets.push({ location, type, entity, block: target, distance: horizontal + (location.y - y) ** 2 });
    }
    targets.sort((a, b) => a.distance - b.distance);
    layouts.delete(key);
    layouts.set(key, { expires: tick + LAYOUT_TICKS, targets });
    if (layouts.size > MAX_CACHED_PADS) layouts.delete(layouts.keys().next().value);
    return targets;
}

function storageIndex(target, storage) {
    const tick = system.currentTick;
    if (target.contentExpires > tick) return target.items;
    const items = new Map();
    if (storage) {
        for (let slot = 0; slot < storage.size; slot++) {
            const item = storage.getItem(slot);
            if (!item?.isStackable) continue;
            if (!items.has(item.typeId)) items.set(item.typeId, []);
            items.get(item.typeId).push(slot);
        }
    } else {
        for (const tag of target.entity.getTags()) {
            const match = /^bc:item_\d+:(.+)$/.exec(tag);
            if (match) items.set(match[1], []);
        }
    }
    target.items = items;
    target.contentExpires = tick + CONTENT_TICKS;
    return items;
}

function canDeposit(item) {
    return item?.isStackable && item.lockMode === ItemLockMode.none && !item.keepOnDeath;
}

function isOnPadHeight(y, blockY) {
    return Math.abs(y - blockY - SURFACE_HEIGHT) <= TOUCH_TOLERANCE;
}

function depositStack(inventory, block, player, slot, item) {
    const deposits = new Map();
    const drawers = [];
    for (const target of nearbyStorage(block)) {
        if (target.type.endsWith("drawer")) {
            if (target.entity.isValid && storageIndex(target).has(item.typeId)) drawers.push(target.location);
            continue;
        }
        if (!target.block.isValid || target.block.typeId !== target.type ||
            (target.entity && !target.entity.isValid)) continue;
        if (target.contentExpires > system.currentTick && !target.items.has(item.typeId)) continue;
        const storage = (target.entity ?? target.block).getComponent("minecraft:inventory")?.container;
        if (!storage?.isValid) continue;

        const slots = storageIndex(target, storage).get(item.typeId);
        if (!slots) continue;
        if (!slots.some(index => storage.getItem(index)?.isStackableWith(item))) {
            target.contentExpires = 0;
            continue;
        }
        // transferItem can leave the client showing the old player stack.
        // Write the exact remainder explicitly, including an empty slot.
        const leftover = storage.addItem(item.clone());
        const moved = item.amount - (leftover?.amount ?? 0);
        if (moved <= 0) continue;
        inventory.setItem(slot, leftover);
        recordDeposit(deposits, item, moved);
        item = leftover;
        if (!item) break;
    }

    if (!item || !drawers.length) {
        showDeposits(player, deposits);
        return deposits.size > 0;
    }

    const batchCount = Math.ceil(drawers.length / 32);
    const notice = beginDrawerFeedback(player, deposits, batchCount);
    const { typeId, amount } = item;
    for (let batch = 0; batch < batchCount; batch++) {
        system.sendScriptEvent(DRAWER_EVENT, JSON.stringify({
            player: player.id, origin: block.location, slots: [slot], notice, batch, silent: true,
            expected: { typeId, amount },
            drawers: drawers.slice(batch * 32, (batch + 1) * 32)
                .map(({ x, y, z }) => [x - block.x, y - block.y, z - block.z]),
        }));
    }
    return true;
}

function activate(block, player, contact) {
    if (activeDeposits.has(player.id)) return;
    const inventory = player.getComponent("minecraft:inventory")?.container;
    if (!inventory?.isValid) return;

    const stacks = [];
    for (let slot = 9; slot < inventory.size; slot++) {
        const item = inventory.getItem(slot);
        if (canDeposit(item)) stacks.push({ slot, item });
    }
    if (!stacks.length) return;

    activeDeposits.set(player.id, contact);
    let index = 0;
    function depositNext() {
        if (activeDeposits.get(player.id) !== contact) return;
        let rescheduled = false;
        try {
            if (!player.isValid || !block.isValid || block.typeId !== PAD_ID || !inventory.isValid ||
                player.dimension.id !== block.dimension.id || player.getGameMode() === GameMode.Spectator) return;
            const { x, y, z } = player.location;
            if (Math.abs(x - block.x - 0.5) > 2 || Math.abs(y - block.y) > 2 ||
                Math.abs(z - block.z - 0.5) > 2) return;

            while (index < stacks.length) {
                const { slot, item } = stacks[index++];
                const live = inventory.getItem(slot);
                if (!canDeposit(live) || !live.isStackableWith(item)) continue;
                if (!depositStack(inventory, block, player, slot, live)) continue;
                if (index < stacks.length) {
                    system.runTimeout(depositNext, DEPOSIT_INTERVAL);
                    rescheduled = true;
                    return;
                }
                break;
            }
        } finally {
            if (!rescheduled) activeDeposits.delete(player.id);
        }
    }
    depositNext();
}

function touch(block, player) {
    if (!player.isSneaking || player.isFlying || player.getGameMode() === GameMode.Spectator) return;
    const key = `${block.dimension.id}:${block.x},${block.y},${block.z}`;
    if (contacts.get(player.id)?.key === key) return;
    const contact = { key };
    contacts.set(player.id, contact);
    activate(block, player, contact);
}

// Walking across a thin surface can leave the engine's step callback on the
// neighboring block. Sample feet near the pad's height and reuse the same contact.
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        const feet = player.location;
        const y = Math.floor(feet.y - (SURFACE_HEIGHT - TOUCH_TOLERANCE));
        if (!player.isSneaking || player.isFlying ||
            !isOnPadHeight(feet.y, y)) {
            contacts.delete(player.id);
            continue;
        }
        const block = player.dimension.getBlock({ x: Math.floor(feet.x), y, z: Math.floor(feet.z) });
        if (block?.typeId === PAD_ID) touch(block, player);
        else contacts.delete(player.id);
    }
}, 2);

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    contacts.delete(playerId);
    activeDeposits.delete(playerId);
});

DoriosLib.registry.blockComponent(PAD_ID, {
    onStepOn({ block, entity }) {
        if (entity?.typeId === "minecraft:player") touch(block, entity);
    },
});
