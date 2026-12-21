import { system, world } from "@minecraft/server";
import { peekActiveEffect, upsertStatsCoreEffect } from "./state.js";

const ID = "crystallized";
const PLAYER = "minecraft:player";
const DURATION = 90 * 20;
const ATTACKS = new Set(["entityAttack", "projectile", "maceSmash", "ramAttack", "sonicBoom", "charging"]);
const pending = new Map();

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

// Bedrock 1.26.70 can expose post-hit HP even in beforeEvents.entityHurt.
// Keep the source (bolts can despawn) and pair the two after-events in either
// order. Each new hit discards any unmatched, e.g. fully absorbed, attack.
function rememberSource({ hurtEntity, damageSource, cancel }) {
    if (hurtEntity.typeId !== PLAYER) return;
    pending.delete(hurtEntity.id);
    if (cancel || !ATTACKS.has(damageSource.cause)) return;
    pending.set(hurtEntity.id, {
        tick: system.currentTick,
        cause: damageSource.cause,
        inflicts: isInflictor(damageSource),
    });
}

function matchLoss(player, hit) {
    if (hit.damage === undefined || hit.loss === undefined) return;
    pending.delete(player.id);
    if (hit.hp !== hit.newValue) return;
    const lost = Math.min(hit.damage, hit.loss);
    if (!(lost >= 1)) return;
    if (hit.inflicts) return applyCrystallization(player, DURATION, lost);
    const active = peekActiveEffect(player, ID);
    if (active) applyCrystallization(player, active.expiresAtTick - system.currentTick, lost);
}

function recordHit({ hurtEntity: player, damageSource, damage }) {
    const hit = pending.get(player.id);
    if (hit?.tick !== system.currentTick || hit.cause !== damageSource.cause) return;
    hit.hp = player.getComponent("minecraft:health")?.currentValue;
    hit.damage = damage;
    matchLoss(player, hit);
}

function recordHealthChange(event) {
    const { entity, oldValue, newValue } = event;
    if (entity.typeId !== PLAYER) return;
    if (newValue >= oldValue) return limitDirectWrite(event);
    const hit = pending.get(entity.id);
    if (hit?.tick !== system.currentTick) return;
    hit.newValue = newValue;
    hit.loss = oldValue - newValue;
    matchLoss(entity, hit);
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
    world.beforeEvents.entityHurt.subscribe(rememberSource);
    world.afterEvents.entityHurt.subscribe(recordHit);
    world.beforeEvents.entityHeal?.subscribe(limitHealing);
    world.afterEvents.entityHealthChanged.subscribe(recordHealthChange);
    world.afterEvents.entityDie.subscribe(({ deadEntity }) => pending.delete(deadEntity.id));
    world.afterEvents.playerLeave.subscribe(({ playerId }) => pending.delete(playerId));
}
