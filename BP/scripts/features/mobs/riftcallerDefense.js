import { EntityDamageCause, system, world } from "@minecraft/server";

const CASTER = "utilitycraft:riftcaller";
const SEAL = "utilitycraft:riftcaller_seal";
const LIFT = "utilitycraft:lift";
const ERUPT = "utilitycraft:erupt";
const attackers = new Map();

// Player effects stay in the pack. Track only mobs that actually hit a caster.
world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource }) => {
    if (!hurtEntity.isValid || hurtEntity.typeId !== CASTER) return;
    const mob = damageSource.damagingEntity;
    if (!mob?.isValid || mob.typeId === "minecraft:player" || mob.id === hurtEntity.id ||
        !mob.getComponent("minecraft:health")) return;
    const key = hurtEntity.id + "/" + mob.id;
    const previous = attackers.get(key);
    if (previous) system.clearRun(previous.timeout);
    const timeout = system.runTimeout(() => attackers.delete(key), 20 * 15);
    attackers.set(key, { caster: hurtEntity, mob, timeout });
});

function within(a, b, radius) {
    if (a.dimension.id !== b.dimension.id) return false;
    const p = a.location, q = b.location;
    return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) <= radius;
}

world.afterEvents.dataDrivenEntityTrigger.subscribe(({ entity, eventId }) => {
    const lift = eventId === LIFT;
    if (!entity.isValid || entity.typeId !== (lift ? CASTER : SEAL)) return;
    const affected = new Set();
    for (const { caster, mob } of attackers.values()) {
        if (!caster.isValid || !mob.isValid || affected.has(mob.id)) continue;
        if (lift) {
            if (caster.id === entity.id && within(entity, mob, 4)) mob.addEffect("minecraft:levitation", 40);
        } else if (within(caster, entity, 24) && within(entity, mob, 1.5)) {
            // A seal is a separate entity. Attribute retaliation to the living caster.
            affected.add(mob.id);
            mob.applyDamage(14, { cause: EntityDamageCause.magic, damagingEntity: caster });
        }
    }
}, { eventTypes: [LIFT, ERUPT] });
