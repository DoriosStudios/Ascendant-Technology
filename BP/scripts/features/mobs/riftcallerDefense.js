import { EntityDamageCause, system, world } from "@minecraft/server";
import { alive, distance, spellTarget, visible } from "./spellTarget.js";

const CASTER = "utilitycraft:riftcaller";
const SEAL = "utilitycraft:riftcaller_seal";
const RANGE = 36;
const HUNT = "utilitycraft:hunt";
const LIFT = "utilitycraft:lift";
const ERUPT = "utilitycraft:erupt";
const attackers = new Map();
const cooldowns = new Set();

function reserve(id, ticks) {
    cooldowns.add(id);
    system.runTimeout(() => cooldowns.delete(id), ticks);
}

world.afterEvents.entityHurt.subscribe(({ hurtEntity: caster, damageSource }) => {
    if (!caster.isValid || caster.typeId !== CASTER) return;
    const target = damageSource.damagingEntity;
    if (!alive(target, caster.dimension) || target.id === caster.id) return;
    const id = caster.id;
    const previous = attackers.get(id);
    if (previous) system.clearRun(previous.timeout);
    const timeout = system.runTimeout(() => attackers.delete(id), 300);
    attackers.set(id, { target, timeout });
});

// The Herald is 1.1 blocks wide and 2.65 high. Check the floor and the
// entire landing volume again at arrival, even when the telegraph succeeded.
function landing(dimension, x, y, z) {
    try {
        const hit = dimension.getBlockFromRay({ x, y: y + 3, z }, { x: 0, y: -1, z: 0 },
            { maxDistance: 6, includeLiquidBlocks: true, includePassableBlocks: false });
        if (!hit || hit.block.isLiquid || /lava|fire|cactus|magma|dark_matter_liquid/.test(hit.block.typeId)) return;
        const foot = hit.block.y + 1;
        for (let i = -1; i <= 1; i++) {
            for (let k = -1; k <= 1; k++) {
                for (let h = 0; h < 3; h++) {
                    if (!dimension.getBlock({ x: x + i, y: foot + h, z: z + k })?.isAir) return;
                }
            }
        }
        return { x, y: foot, z };
    } catch {
        // Never load a chunk to pursue a target.
    }
}

function pursue(caster, target) {
    const d = caster.dimension, from = caster.location, aim = target.location;
    const bearing = Math.atan2(from.z - aim.z, from.x - aim.x);
    for (const turn of [0.65, -0.65, 0, 1.2, -1.2]) {
        const x = Math.floor(aim.x + 5 * Math.cos(bearing + turn)) + 0.5;
        const z = Math.floor(aim.z + 5 * Math.sin(bearing + turn)) + 0.5;
        const spot = landing(d, x, aim.y, z);
        if (!spot) continue;
        d.spawnParticle("utilitycraft:rift_gate", spot);
        d.spawnParticle("utilitycraft:rift_gate", from);
        reserve(caster.id + "/blink", 110);
        system.runTimeout(() => {
            if (!alive(caster, d) || !visible(caster, target, RANGE) ||
                distance(spot, target.location) < 2 || distance(spot, target.location) > 10) return;
            const safe = landing(d, x, spot.y, z);
            if (!safe || safe.y !== spot.y) return;
            if (caster.tryTeleport(spot, { checkForBlocks: true, facingLocation: target.getHeadLocation() })) {
                d.spawnParticle("utilitycraft:rift_sparks", spot);
            }
        }, 9);
        return true;
    }
    return false;
}

function hunt(caster) {
    const id = caster.id, d = caster.dimension;
    if (caster.getProperty("utilitycraft:edict") || caster.getProperty("utilitycraft:channeling")) return;
    const target = spellTarget(caster, RANGE, attackers.get(id)?.target);
    if (!target) return;
    const range = distance(caster.location, target.location);
    if (range >= 12 && !cooldowns.has(id + "/blink") && pursue(caster, target)) return;
    if (range <= 3.8) {
        if (cooldowns.has(id + "/lift")) return;
        reserve(id + "/lift", 120);
        caster.triggerEvent("utilitycraft:invoke");
        d.spawnParticle("utilitycraft:rift_edict", caster.location);
        return;
    }
    if (cooldowns.has(id + "/seal")) return;
    reserve(id + "/seal", 88);
    caster.lookAt(target.getHeadLocation());
    caster.triggerEvent("utilitycraft:cast_seal");
    d.spawnParticle("utilitycraft:rift_focus", caster.getHeadLocation());
    // The hands open at 0.8 s. After placement the seal stays fixed for 1.2 s.
    system.runTimeout(() => {
        if (!alive(caster, d) || !caster.getProperty("utilitycraft:channeling") || !visible(caster, target, RANGE)) return;
        const point = target.location;
        const seal = d.spawnEntity(SEAL, point);
        seal.setDynamicProperty("utilitycraft:caster", id);
        seal.setDynamicProperty("utilitycraft:opponent", target.id);
        d.spawnParticle("utilitycraft:rift_warning", { ...point, y: point.y + 0.12 });
    }, 16);
}

function linkedEntity(seal, property) {
    const id = seal.getDynamicProperty(property);
    if (typeof id !== "string" || !id) return;
    try {
        return world.getEntity(id);
    } catch {
        // The seal can outlive its caster or opponent.
        return;
    }
}

world.afterEvents.dataDrivenEntityTrigger.subscribe(({ entity, eventId }) => {
    if (!entity.isValid || entity.typeId !== (eventId === ERUPT ? SEAL : CASTER)) return;
    if (eventId === HUNT) return hunt(entity);
    const d = entity.dimension;
    d.spawnParticle("utilitycraft:rift_sparks", entity.location);
    // The native area components already handle players. Bind each seal
    // to its own caster and opponent, even when two spells overlap.
    const lift = eventId === LIFT;
    const caster = lift ? entity : linkedEntity(entity, "utilitycraft:caster");
    if (!alive(caster, d)) return;
    const mob = lift ? attackers.get(caster.id)?.target : linkedEntity(entity, "utilitycraft:opponent");
    if (!alive(mob, d) || mob.typeId === "minecraft:player" || !visible(caster, mob, RANGE)) return;
    if (lift) {
        if (distance(entity.location, mob.location) <= 4) mob.addEffect("minecraft:levitation", 40);
    } else if (distance(entity.location, mob.location) <= 1.5) {
        mob.applyDamage(14, { cause: EntityDamageCause.magic, damagingEntity: caster });
    }
}, { eventTypes: [HUNT, LIFT, ERUPT] });
