import { ItemStack, ScriptEventSource, system } from "@minecraft/server";

const NOTICE_DISCOVER = "insight:deposit_notice_discover_v1";
const NOTICE_READY = "insight:deposit_notice_ready_v1";
const NOTICE_SEND = "insight:deposit_notice_v1";
const DRAWER_RESULT = "utilitycraft:distribution_pad_result";
const pendingDrawers = new Map();
let insightReady = false;
let sequence = 0;

export function recordDeposit(entries, item, amount) {
    if (amount <= 0) return;
    const type = item.typeId;
    const name = item.nameTag?.replace(/\u00a7./g, "").replace(/[\r\n]/g, " ").trim().slice(0, 80);
    const translate = item.localizationKey;
    const key = JSON.stringify([type, name, translate]);
    const entry = entries.get(key);
    if (entry) entry.amount += amount;
    else entries.set(key, { type, name, translate, amount });
}

function finishDrawers(notice) {
    const pending = pendingDrawers.get(notice);
    if (!pending) return;
    pendingDrawers.delete(notice);
    showDeposits(pending.player, pending.entries);
}

export function beginDrawerFeedback(player, entries, batchCount) {
    const notice = ++sequence;
    pendingDrawers.set(notice, { player, entries, batchCount, received: new Set() });
    system.runTimeout(() => finishDrawers(notice), 5);
    return notice;
}

export function showDeposits(player, entries) {
    if (!entries.size || !player.isValid) return;
    try {
        player.playSound("utilitycraft.distribution_pad.portal_spawn", { volume: 0.6 });
    } catch {
        // A sound error cannot interrupt the transfer or the notice.
    }

    const rawtext = [];
    for (const entry of entries.values()) {
        try {
            system.sendScriptEvent(NOTICE_SEND, JSON.stringify({ playerId: player.id, ...entry }));
            if (insightReady) continue;
        } catch {
            // Fall back to the regular actionbar if Insight could not receive the notice.
        }
        if (rawtext.length) rawtext.push({ text: "  ·  " });
        rawtext.push({ text: `×${entry.amount} ` }, entry.name
            ? { text: entry.name }
            : { translate: entry.translate });
    }
    if (rawtext.length) {
        try {
            player.onScreenDisplay.setActionBar({ rawtext });
        } catch {
            // The screen can become unavailable while the player leaves.
        }
    }
}

system.afterEvents.scriptEventReceive.subscribe(event => {
    if (event.sourceType !== ScriptEventSource.Server) return;
    if (event.id === NOTICE_READY) {
        insightReady = true;
        return;
    }
    if (event.id !== DRAWER_RESULT) return;
    try {
        const { notice, playerId, batch, amounts } = JSON.parse(event.message);
        const pending = pendingDrawers.get(notice);
        if (pending?.player.id !== playerId || !Number.isInteger(batch) || batch < 0 ||
            batch >= pending.batchCount || pending.received.has(batch) || !Array.isArray(amounts)) return;
        pending.received.add(batch);
        for (const { type, amount } of amounts) {
            if (Number.isSafeInteger(amount) && amount > 0) {
                recordDeposit(pending.entries, new ItemStack(type), amount);
            }
        }
        if (pending.received.size === pending.batchCount) finishDrawers(notice);
    } catch {
        // Ignore malformed results from another addon.
    }
}, { namespaces: ["insight", "utilitycraft"] });

system.run(() => system.sendScriptEvent(NOTICE_DISCOVER, "distribution_pad"));
