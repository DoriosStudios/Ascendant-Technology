import { system, world } from "@minecraft/server";
import { peekActiveEffect, upsertStatsCoreEffect } from "./state.js";

const ID = "crystallized";
const PLAYER = "minecraft:player";
const DURATION = 90 * 20;
const ATTACKS = new Set(["entityAttack", "projectile", "maceSmash", "ramAttack", "sonicBoom", "charging"]);
const beforeHit = new Map();

function isInflictor(source) {
    if (source.cause === "entityAttack") return source.damagingEntity?.typeId === "utilitycraft:echo_scorpion";
    if (source.cause !== "projectile") return false;
    return source.damagingEntity?.typeId === "utilitycraft:prism_flare"
        || source.damagingProjectile?.typeId === "utilitycraft:prism_bolt";
}

// One charge represents one HP (half a heart). All hits share a single timer.
// The admin command arms the effect without manufacturing damage.
export function applyCrystallization(player, durationTicks, lost = 0) {
    if (player.typeId !== PLAYER) return false;
    const health = player.getComponent("minecraft:health");
    if (!health || health.currentValue <= 0 || durationTicks <= 0) return false;
    const previous = peekActiveEffect(player, ID);
    const maxCharges = Math.max(1, Math.floor(health.effectiveMax));
    const currentCharges = Math.min(maxCharges - 1, (previous?.currentCharges ?? 0) + Math.round(lost));
    return upsertStatsCoreEffect(player, {
        id: ID,
        currentCharges,
        maxCharges,
        durationTicks,
        data: { endWorldTick: world.getAbsoluteTime() + durationTicks },
    });
}

function rememberHealth({ hurtEntity, damageSource, cancel }) {
    if (cancel || hurtEntity.typeId !== PLAYER || !ATTACKS.has(damageSource.cause)) return;
    // Prism bolts can be removed on impact before the after-event runs.
    const inflicts = isInflictor(damageSource);
    if (!inflicts && !peekActiveEffect(hurtEntity, ID)) return;
    const health = hurtEntity.getComponent("minecraft:health");
    if (health) beforeHit.set(hurtEntity.id, { tick: system.currentTick, hp: health.currentValue, inflicts, cause: damageSource.cause });
}

function recordHit({ hurtEntity: player, damageSource, damage }) {
    if (player.typeId !== PLAYER || !ATTACKS.has(damageSource.cause)) return;
    const before = beforeHit.get(player.id);
    beforeHit.delete(player.id);
    if (!before || before.cause !== damageSource.cause || system.currentTick - before.tick > 1 || !(damage > 0)) return;
    const health = player.getComponent("minecraft:health");
    if (!health || health.currentValue <= 0) return;

    // Absorption and mitigation must never turn blocked damage into locked red HP.
    const lost = Math.min(damage, before.hp - health.currentValue);
    if (!(lost >= 1)) return;
    const active = peekActiveEffect(player, ID);
    if (before.inflicts) applyCrystallization(player, DURATION, lost);
    else if (active) applyCrystallization(player, active.expiresAtTick - system.currentTick, lost);
}

function ceiling(health, effect) {
    return Math.max(1, health.effectiveMax - effect.currentCharges);
}

function limitHealing(event) {
    const player = event.healedEntity;
    if (event.cancel || player.typeId !== PLAYER || event.healSource?.cause === "TotemOfUndying") return;
    const effect = peekActiveEffect(player, ID);
    if (!effect?.currentCharges) return;
    const health = player.getComponent("minecraft:health");
    if (!health) return;
    const room = ceiling(health, effect) - health.currentValue;
    if (room <= 0) event.cancel = true;
    else event.healing = Math.min(room, event.healing);
}

// Lifesteal and other scripts can write health directly, bypassing entityHeal.
// Undo only excess healing. Never round a hit into additional damage or heal
// the player in response to a delayed callback.
function limitDirectWrite({ entity, oldValue, newValue }) {
    if (entity.typeId !== PLAYER || newValue <= oldValue || oldValue <= 0) return;
    const effect = peekActiveEffect(entity, ID);
    if (!effect?.currentCharges) return;
    const health = entity.getComponent("minecraft:health");
    if (!health || health.currentValue !== newValue) return;
    const cap = Math.max(oldValue, ceiling(health, effect));
    if (newValue > cap) health.setCurrentValue(cap);
}

export function initializeCrystallization() {
    world.beforeEvents.entityHurt.subscribe(rememberHealth);
    world.afterEvents.entityHurt.subscribe(recordHit);
    world.beforeEvents.entityHeal?.subscribe(limitHealing);
    world.afterEvents.entityHealthChanged.subscribe(limitDirectWrite);
    world.afterEvents.playerLeave.subscribe(({ playerId }) => beforeHit.delete(playerId));
}
