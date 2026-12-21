import { EFFECT_STATE_VALUES } from "../config/values.js";
import { DEFAULT_EFFECT_SOURCE } from "../config/definitions.js";
import { system, world } from "@minecraft/server";
import {
    getStatsCoreEffectDefinition,
    normalizeStatsCoreEffectId,
} from "./catalog.js";
import {
    initializeStatsCoreEffectsBridge,
    publishStatsCoreEffects,
} from "./insightBridge.js";

const CLEANUP_INTERVAL_TICKS = EFFECT_STATE_VALUES.cleanupIntervalTicks;
const INSIGHT_RESYNC_INTERVAL_TICKS = EFFECT_STATE_VALUES.insightResyncIntervalTicks;
const MAX_EFFECT_LEVEL = EFFECT_STATE_VALUES.maxEffectLevel;
const SAVED_EFFECTS_PROPERTY = "ascendant:statscore_timed_effects_v1";
const SAVED_EFFECTS_TAG = "ascendant:statscore_timed_effects";
const RESTORABLE_EFFECT_IDS = new Set([
    "marked",
    "blessed",
    "cursed",
    "crystallized",
    "berserk",
    "adaptive_resilience",
    "soul_collector",
]);

const statesByEntity = new Map();
let sequence = 0;
let initialized = false;
let loadedEffectsRestored = false;

function entityKey(entity) {
    return String(entity?.id ?? "");
}

function normalizeEffectSource(value) {
    const source = String(value ?? DEFAULT_EFFECT_SOURCE)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_.-]+/g, "_")
        .slice(0, 48);
    return source || DEFAULT_EFFECT_SOURCE;
}

function effectKey(effectId, source = DEFAULT_EFFECT_SOURCE) {
    const id = normalizeStatsCoreEffectId(effectId);
    return id ? `${normalizeEffectSource(source)}:${id}` : "";
}

function sanitizeText(value, maxLength = 48) {
    return String(value ?? "")
        .replace(/§.?/g, "")
        .replace(/[\r\n]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength);
}

function ensureEntityState(entity) {
    const key = entityKey(entity);
    if (!key) return undefined;
    const restored = restoreEntityState(entity);
    if (restored) return restored;
    const state = createState(entity);
    statesByEntity.set(key, state);
    return state;
}

function createState(entity, savedEffects) {
    return {
        entity,
        effects: new Map(),
        dirty: true,
        lastInsightSyncTick: -Infinity,
        savedEffects,
        saveQueued: false,
    };
}

function resolveExpiresAt(effect) {
    if (effect?.persistent === true && effect?.expiresAtTick == null) {
        return Infinity;
    }
    if (Object.prototype.hasOwnProperty.call(effect, "expiresAtTick")) {
        const absolute = Math.floor(Number(effect.expiresAtTick));
        return Number.isFinite(absolute) && absolute > system.currentTick
            ? absolute
            : undefined;
    }

    const durationSource = effect?.durationTicks
        ?? effect?.remainingTicks
        ?? effect?.duration;
    if (durationSource !== undefined) {
        const duration = Math.floor(Number(durationSource));
        return Number.isFinite(duration) && duration > 0
            ? system.currentTick + duration
            : undefined;
    }

    return effect?.persistent === true ? Infinity : undefined;
}

function normalizeEffect(effect, source, existing) {
    if (!effect || typeof effect !== "object") return undefined;
    const id = normalizeStatsCoreEffectId(effect.id ?? effect.key ?? effect.kind);
    const definition = getStatsCoreEffectDefinition(id);
    if (!id || !definition) return undefined;

    const expiresAtTick = resolveExpiresAt(effect);
    if (expiresAtTick === undefined) return undefined;

    const polarity = ["buff", "debuff", "neutral"].includes(
        String(effect.polarity ?? definition.polarity).toLowerCase(),
    )
        ? String(effect.polarity ?? definition.polarity).toLowerCase()
        : definition.polarity;
    const requestedDisplayMode = String(
        effect.displayMode
            ?? effect.display?.mode
            ?? existing?.displayMode
            ?? definition.displayMode
            ?? "duration",
    ).trim().toLowerCase();
    const maxCharges = Math.max(0, Math.floor(Number(
        effect.maxCharges
            ?? effect.display?.max
            ?? existing?.maxCharges
            ?? definition.maxCharges
            ?? 0,
    ) || 0));
    const showsCharges = maxCharges > 0 &&
        (requestedDisplayMode === "charges" || requestedDisplayMode === "charges_and_duration");
    const displayMode = showsCharges ? requestedDisplayMode : "duration";
    const currentCharges = showsCharges
        ? Math.min(maxCharges, Math.max(0, Math.floor(Number(
            effect.currentCharges
                ?? effect.charges
                ?? effect.display?.current
                ?? effect.level
                ?? existing?.currentCharges
                ?? 0,
        ) || 0)))
        : 0;

    return {
        id,
        key: effectKey(id, source),
        source,
        name: sanitizeText(effect.name ?? definition.name),
        polarity,
        icon: sanitizeText(effect.icon ?? definition.icon, 32),
        glyph: sanitizeText(effect.glyph ?? definition.glyph, 4),
        level: Math.max(
            1,
            Math.min(MAX_EFFECT_LEVEL, Math.floor(Number(
                effect.level ?? effect.stacks,
            ) || 1)),
        ),
        order: Number.isFinite(Number(effect.order))
            ? Number(effect.order)
            : definition.order,
        expiresAtTick,
        displayMode,
        currentCharges,
        maxCharges: showsCharges ? maxCharges : 0,
        data: effect.data ?? existing?.data,
        appliedAtTick: existing?.appliedAtTick ?? system.currentTick,
        lastParticleTick: existing?.lastParticleTick ?? -Infinity,
        sequence: existing?.sequence ?? sequence++,
    };
}

function canRestoreEffect(effect) {
    // Bleeding and offensive Blessing depend on separate combat processors.
    // Their display entries would outlive their gameplay if restored here.
    return RESTORABLE_EFFECT_IDS.has(effect.id) &&
        Number.isFinite(effect.expiresAtTick) &&
        (effect.id !== "blessed" || effect.polarity === "buff");
}

function queueEffectSave(state) {
    if (state.saveQueued) return;
    state.saveQueued = true;
    // Some mutations originate in before-events, where entity writes are restricted.
    system.run(() => {
        state.saveQueued = false;
        try {
            const effects = [...state.effects.values()]
                .filter(canRestoreEffect)
                .map(({ key, appliedAtTick, lastParticleTick, sequence, ...effect }) => effect);
            const savedEffects = effects.length ? JSON.stringify(effects) : undefined;
            if (savedEffects === state.savedEffects || state.entity.isValid === false) return;
            state.entity.setDynamicProperty(SAVED_EFFECTS_PROPERTY, savedEffects);
            if (savedEffects) state.entity.addTag(SAVED_EFFECTS_TAG);
            else state.entity.removeTag(SAVED_EFFECTS_TAG);
            state.savedEffects = savedEffects;
        } catch {
            // The entity may have died or unloaded before the write.
        }
    });
}

function restoreEntityState(entity) {
    const key = entityKey(entity);
    if (!key || entity.isValid === false) return undefined;
    const existing = statesByEntity.get(key);
    if (existing) {
        existing.entity = entity;
        return existing;
    }

    let savedEffects;
    let effects;
    try {
        if (!entity.hasTag(SAVED_EFFECTS_TAG)) return undefined;
        savedEffects = entity.getDynamicProperty(SAVED_EFFECTS_PROPERTY);
        effects = JSON.parse(savedEffects ?? "null");
    } catch {
        // Ignore an unavailable entity or a malformed snapshot.
    }
    if (typeof savedEffects !== "string") return undefined;

    const state = createState(entity, savedEffects);
    for (const effect of Array.isArray(effects) ? effects : []) {
        // Script ticks can restart with the runtime. Restore the remaining world
        // ticks, including time spent disconnected while the world kept running.
        if (effect?.id === "crystallized" && Number.isFinite(effect.data?.endWorldTick)) {
            effect.expiresAtTick = system.currentTick + effect.data.endWorldTick - world.getAbsoluteTime();
        }
        const normalized = normalizeEffect(effect, normalizeEffectSource(effect?.source));
        if (normalized && canRestoreEffect(normalized)) state.effects.set(normalized.key, normalized);
    }
    statesByEntity.set(key, state);
    queueEffectSave(state);
    return state;
}

function activeEffects(state) {
    const now = system.currentTick;
    for (const [id, effect] of state.effects) {
        if (Number.isFinite(effect.expiresAtTick) && effect.expiresAtTick <= now) {
            state.effects.delete(id);
            state.dirty = true;
            queueEffectSave(state);
        }
    }
    return [...state.effects.values()].sort((left, right) =>
        left.order - right.order
        || left.sequence - right.sequence
        || left.name.localeCompare(right.name)
    );
}

function toPublicEffect(effect) {
    const remainingTicks = Number.isFinite(effect.expiresAtTick)
        ? Math.max(0, effect.expiresAtTick - system.currentTick)
        : null;
    return {
        id: effect.id,
        name: effect.name,
        polarity: effect.polarity,
        icon: effect.icon,
        glyph: effect.glyph,
        level: effect.level,
        order: effect.order,
        expiresAtTick: Number.isFinite(effect.expiresAtTick)
            ? effect.expiresAtTick
            : null,
        remainingTicks,
        persistent: !Number.isFinite(effect.expiresAtTick),
        displayMode: effect.displayMode,
        currentCharges: effect.currentCharges,
        maxCharges: effect.maxCharges,
    };
}

function collapseEffectsForDisplay(effects) {
    const byId = new Map();
    for (const effect of effects) {
        const existing = byId.get(effect.id);
        if (!existing) {
            byId.set(effect.id, { ...effect });
            continue;
        }

        // The timed potion replaces the HUD row while active; equipment
        // charges keep their own state and are shown again after it expires.
        if ((effect.displayMode === "charges_and_duration") !== (existing.displayMode === "charges_and_duration")) {
            if (effect.displayMode === "charges_and_duration") byId.set(effect.id, { ...effect });
            continue;
        }
        const existingExpiry = Number.isFinite(existing.expiresAtTick)
            ? existing.expiresAtTick
            : Infinity;
        const nextExpiry = Number.isFinite(effect.expiresAtTick)
            ? effect.expiresAtTick
            : Infinity;
        const longer = nextExpiry > existingExpiry ? effect : existing;
        byId.set(effect.id, {
            ...longer,
            level: Math.max(existing.level, effect.level),
            order: Math.min(existing.order, effect.order),
            sequence: Math.min(existing.sequence, effect.sequence),
            expiresAtTick: Math.max(existingExpiry, nextExpiry),
        });
    }

    return [...byId.values()].sort((left, right) =>
        left.order - right.order
        || left.sequence - right.sequence
        || left.name.localeCompare(right.name)
    );
}

function syncState(state, forceInsight = false) {
    const effects = activeEffects(state);
    const displayedEffects = collapseEffectsForDisplay(effects);

    const insightSyncDue = forceInsight
        || state.dirty
        || system.currentTick - state.lastInsightSyncTick >= INSIGHT_RESYNC_INTERVAL_TICKS;
    let insightSynced = true;
    if (insightSyncDue) {
        insightSynced = publishStatsCoreEffects(
            state.entity,
            displayedEffects.map(toPublicEffect),
        );
        if (insightSynced) state.lastInsightSyncTick = system.currentTick;
    }
    state.dirty = !insightSynced;
    return effects;
}

export function upsertStatsCoreEffect(entity, effect) {
    const state = ensureEntityState(entity);
    if (!state) return false;

    const id = normalizeStatsCoreEffectId(effect?.id ?? effect?.key ?? effect?.kind);
    const source = normalizeEffectSource(effect?.source);
    const key = effectKey(id, source);
    const normalized = normalizeEffect(effect, source, state.effects.get(key));
    if (!normalized) {
        if (key && state.effects.delete(key)) {
            state.dirty = true;
            queueEffectSave(state);
            syncState(state, true);
        }
        return false;
    }

    state.effects.set(normalized.key, normalized);
    state.dirty = true;
    if (canRestoreEffect(normalized) || state.savedEffects) queueEffectSave(state);
    syncState(state, true);
    return true;
}

// Read-only lookup for restricted before-events. Expiry and publication stay
// in syncState, where dynamic properties and script events may be written.
export function peekActiveEffect(entity, id) {
    const effect = statesByEntity.get(entityKey(entity))?.effects.get(effectKey(id));
    return effect?.expiresAtTick > system.currentTick ? effect : undefined;
}

export function getStatsCoreEffect(
    entity,
    effectId,
    source = DEFAULT_EFFECT_SOURCE,
) {
    const state = statesByEntity.get(entityKey(entity));
    if (!state) return undefined;
    state.entity = entity;
    activeEffects(state);
    if (state.dirty) syncState(state);
    return state.effects.get(effectKey(effectId, source));
}

export function getStatsCoreEffects(entity) {
    const state = statesByEntity.get(entityKey(entity));
    if (!state) return [];
    state.entity = entity;
    return activeEffects(state).map((effect) => ({
        ...toPublicEffect(effect),
        key: effect.key,
        source: effect.source,
        data: effect.data,
    }));
}

export function removeStatsCoreEffect(
    entity,
    effectId,
    source = DEFAULT_EFFECT_SOURCE,
) {
    const state = statesByEntity.get(entityKey(entity));
    if (!state) return false;
    state.entity = entity;
    const removed = state.effects.delete(effectKey(effectId, source));
    if (removed) {
        state.dirty = true;
        queueEffectSave(state);
        syncState(state, true);
    }
    return removed;
}

export function clearStatsCoreEffects(entity) {
    const key = entityKey(entity);
    const state = statesByEntity.get(key) ?? restoreEntityState(entity);
    if (state) {
        state.entity = entity;
        state.effects.clear();
        state.dirty = true;
        queueEffectSave(state);
        syncState(state, true);
    }
    return true;
}

function cleanupStates() {
    for (const [key, state] of statesByEntity) {
        const effects = syncState(state);
        if (!effects.length && !state.dirty && !state.saveQueued) statesByEntity.delete(key);
    }
}

function emitPersistentEffectParticles() {
    const now = system.currentTick;
    for (const state of statesByEntity.values()) {
        const entity = state?.entity;
        if (!entity || entity.isValid === false || entity.typeId === "minecraft:player") continue;

        for (const effect of activeEffects(state)) {
            if (effect.id !== "marked") continue;
            if (now - Number(effect.appliedAtTick ?? now) < 20) continue;
            if (now - Number(effect.lastParticleTick ?? -Infinity) < 2) continue;

            try {
                entity.dimension?.spawnParticle?.(
                    "ascendant_technology:marked_particle",
                    {
                        x: Number(entity.location?.x ?? 0),
                        y: Number(entity.location?.y ?? 0) + 2.5,
                        z: Number(entity.location?.z ?? 0),
                    },
                );
                effect.lastParticleTick = now;
            } catch { }
        }
    }
}

function publishRestoredEffects(entity) {
    const state = restoreEntityState(entity);
    if (state) syncState(state, true);
}

function restoreLoadedEffects() {
    if (loadedEffectsRestored) return;
    try {
        for (const id of ["overworld", "nether", "the_end"]) {
            const entities = world.getDimension(id).getEntities({ tags: [SAVED_EFFECTS_TAG] });
            for (const entity of entities) publishRestoredEffects(entity);
        }
        loadedEffectsRestored = true;
    } catch {
        // Startup can reach this callback before world access is available.
    }
}

export function initializeStatsCoreEffects() {
    if (initialized) return;
    initialized = true;

    initializeStatsCoreEffectsBridge();
    system.runInterval(cleanupStates, CLEANUP_INTERVAL_TICKS);
    system.runInterval(emitPersistentEffectParticles, 2);

    world.afterEvents.worldLoad.subscribe(restoreLoadedEffects);
    system.run(restoreLoadedEffects);
    world.afterEvents.entityLoad.subscribe(({ entity }) => publishRestoredEffects(entity));
    world.afterEvents.entityDie.subscribe((event) => {
        clearStatsCoreEffects(event.deadEntity);
    });
    world.afterEvents.playerLeave.subscribe((event) => {
        statesByEntity.delete(event.playerId);
    });
    world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
        if (initialSpawn) publishRestoredEffects(player);
        else clearStatsCoreEffects(player);
    });
}
