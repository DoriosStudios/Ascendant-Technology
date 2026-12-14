import { EntityTypes, system, world } from "@minecraft/server";
import { ModalFormData, FormCancelationReason } from "@minecraft/server-ui";

const PROPERTY = "ascendant:laser_filter";
const MACHINE = "utilitycraft:machine_entity";
const FILTER = "utilitycraft:filter_upgrade";
const DAMAGE = "utilitycraft:damage_upgrade";
const SIZE = "utilitycraft:size_upgrade";
const sessions = new Set();
const tr = key => ({ translate: "ui.ascendant.laser." + key });
const inventory = entity => entity.getComponent("minecraft:inventory")?.container;
const installed = container => container?.size === 8 && container.getItem(7)?.typeId === FILTER;

export function parseLaserFilter(allow, types, names) {
    const ids = String(types).trim().toLowerCase().split(/[\s,]+/).filter(Boolean)
        .map(id => id.includes(":") ? id : "minecraft:" + id);
    const players = String(names).split(",").map(name => name.trim().toLowerCase()).filter(Boolean);
    if (ids.length + players.length > 64 || ids.some(id => id.length > 128 || !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id))
        || players.some(name => name.length > 32 || /[\r\n§]/.test(name))) return;
    return { allow: !!allow, types: [...new Set(ids)], names: [...new Set(players)] };
}

function readFilter(entity) {
    const raw = entity.getDynamicProperty(PROPERTY);
    if (typeof raw === "string") {
        try {
            const { allow, types, names } = JSON.parse(raw);
            if (typeof allow === "boolean" && Array.isArray(types) && Array.isArray(names)) return { allow, types, names };
        } catch { /* Ignore malformed legacy settings. */ }
    }
    return { allow: false, types: [], names: [] };
}

export function acceptsTarget(filter, target) {
    if (!filter) return true;
    const listed = filter.types.includes(target.typeId)
        || (target.typeId === "minecraft:player" && filter.names.includes(target.name.toLowerCase()));
    return filter.allow ? listed : !listed;
}

export function laserSettings(container, entity, bridge) {
    const item = container.getItem(6);
    const level = item?.typeId === DAMAGE ? Math.min(8, item.amount) : 0;
    return { damage: (bridge ? 0 : 2) + 2 * level, filter: installed(container) ? readFilter(entity) : undefined };
}

async function editFilter(player, entity, block) {
    if (!installed(inventory(entity))) return player.sendMessage(tr("missing"));
    const original = entity.getDynamicProperty(PROPERTY);
    const filter = readFilter(entity);
    const form = new ModalFormData()
        .title(tr(block.typeId === "utilitycraft:laser_bridge" ? "bridge" : "barrier"))
        .dropdown(tr("mode"), [tr("except"), tr("only")], { defaultValueIndex: filter.allow ? 1 : 0 })
        .textField(tr("types"), "minecraft:zombie, minecraft:skeleton", { defaultValue: filter.types.join(", ") })
        .textField(tr("players"), "Alex, Steve", { defaultValue: filter.names.join(", ") })
        .submitButton(tr("apply"));
    const result = await form.show(player);
    if (!player.isValid) return;
    if (result.cancelationReason === FormCancelationReason.UserBusy) return player.sendMessage(tr("busy"));
    if (result.canceled || !result.formValues) return;
    if (!entity.isValid || !block.isValid || !installed(inventory(entity))
        || player.dimension.id !== block.dimension.id || entity.getDynamicProperty(PROPERTY) !== original
        || !block.dimension.getEntitiesAtBlockLocation(block.location).some(other => other.id === entity.id)) {
        return player.sendMessage(tr("stale"));
    }
    const [mode, types, names] = result.formValues;
    const next = parseLaserFilter(mode === 1, types, names);
    if (!next || next.types.some(id => id !== "minecraft:player" && !EntityTypes.get(id))) return player.sendMessage(tr("invalid"));
    entity.setDynamicProperty(PROPERTY, JSON.stringify(next));
    player.onScreenDisplay.setActionBar(tr("saved"));
}

// These three items have no UC machine_upgrade component. Keep their
// one-at-a-time installation local to laser machines. UC handles Energy.
function install(player, entity, id) {
    const container = inventory(entity);
    const gear = player.getComponent("minecraft:equippable");
    const hand = gear?.getEquipment("Mainhand");
    if (container?.size !== 8 || !hand || hand.typeId !== id) return;
    const slots = id === SIZE ? [3, 4] : id === DAMAGE ? [6] : [7];
    for (const slot of slots) {
        const before = container.getItem(slot);
        if (before && (!before.isStackableWith(hand) || before.amount >= (id === FILTER ? 1 : 8))) continue;
        const next = hand.clone();
        next.amount = (before?.amount ?? 0) + 1;
        const remainder = hand.amount === 1 ? undefined : hand.clone();
        if (remainder) remainder.amount--;
        container.setItem(slot, next);
        try {
            if (!gear.setEquipment("Mainhand", remainder)) {
                container.setItem(slot, before);
                return;
            }
        } catch (error) {
            container.setItem(slot, before);
            throw error;
        }
        player.onScreenDisplay.setActionBar(tr("installed"));
        return;
    }
    player.onScreenDisplay.setActionBar(tr("full"));
}

export function registerLaserInteractions(ids) {
    function handle(event, block) {
        if (event.cancel || !block || !ids.includes(block.typeId)) return;
        const { player, itemStack } = event;
        const sneak = player.isSneaking;
        const id = itemStack?.typeId;
        if (sneak && itemStack) return;
        if (!sneak && id !== SIZE && id !== DAMAGE && id !== FILTER) return;
        event.cancel = true;
        if (event.isFirstEvent === false || sessions.has(player.id)) return;
        const key = player.id;
        const type = block.typeId;
        sessions.add(key);
        system.run(async () => {
            try {
                if (!player.isValid || !block.isValid || block.typeId !== type || player.dimension.id !== block.dimension.id) return;
                const entity = block.dimension.getEntitiesAtBlockLocation(block.location).find(e => e.typeId === MACHINE);
                if (!entity) return;
                if (sneak) {
                    if (!player.getComponent("minecraft:equippable")?.getEquipment("Mainhand")) await editFilter(player, entity, block);
                }
                else install(player, entity, id);
            } finally { sessions.delete(key); }
        });
    }
    world.beforeEvents.playerInteractWithBlock.subscribe(event => handle(event, event.block));
    // Another viewer may keep the helper selectable while this player sneaks.
    world.beforeEvents.playerInteractWithEntity.subscribe(event => {
        const target = event.target;
        if (target.typeId === MACHINE) handle(event, target.dimension.getBlock(target.location));
    });
}
