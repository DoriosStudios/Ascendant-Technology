import { EntityDamageCause, system, world } from "@minecraft/server";

const COLOSSUS = "utilitycraft:rime_colossus";
const TECHNIQUE = "utilitycraft:technique";
const FRACTURED = "utilitycraft:fractured";
const ECHO_RADIUS = 2.5;
const GUARD_RADIUS = 4.25;
const SWEEP_RADIUS = 4.75;
const RIFT_RADIUS = 1.6;
const cooling = new Set();

// Impact ticks match the animation keys. The entity timers also cover the recovery poses.
const GUARD = { name: "guard", id: 1, ticks: 22, damage: 14 };
const SWEEP = { name: "sweep", id: 2, ticks: 15, damage: 18 };
const RIFT = { name: "rift", id: 3, ticks: 20, damage: 16 };

function alive(entity, dimension) {
    return entity?.isValid && entity.dimension.id === dimension.id &&
        entity.getComponent("minecraft:health")?.currentValue > 0;
}

function inDisc(point, center, radius) {
    return Math.abs(point.y - center.y) <= 2 && Math.hypot(point.x - center.x, point.z - center.z) <= radius;
}

function warn(dimension, name, centers) {
    try {
        for (const p of centers) dimension.spawnParticle("utilitycraft:rime_" + name, { ...p, y: p.y + 0.15 });
        return true;
    } catch {
        return false; // Never deal a delayed hit without its warning.
    }
}

function echo(source, victim) {
    const center = victim.location;
    const dimension = victim.dimension;
    if (!warn(dimension, "echo", [center])) return;
    system.runTimeout(() => {
        if (alive(source, dimension) && alive(victim, dimension) && inDisc(victim.location, center, ECHO_RADIUS)) {
            victim.applyDamage(12, { cause: EntityDamageCause.magic, damagingEntity: source });
        }
    }, 18);
}

// Snapshot the danger zone at wind-up. Moving around the Colossus evades the frontal sweep.
function footprint(move, origin, target, yaw, fractured) {
    if (move === GUARD) {
        return { marks: [origin], contains: p => inDisc(p, origin, GUARD_RADIUS) };
    }
    const x = -Math.sin(yaw), z = Math.cos(yaw);
    if (move === SWEEP) {
        const marks = Array.from({ length: 17 }, (_, i) => {
            const angle = yaw + (i - 8) * Math.PI / 16;
            return { x: origin.x - Math.sin(angle) * SWEEP_RADIUS, y: origin.y, z: origin.z + Math.cos(angle) * SWEEP_RADIUS };
        });
        return { marks, contains: p => inDisc(p, origin, SWEEP_RADIUS) &&
            (p.x - origin.x) * x + (p.z - origin.z) * z >= 0 };
    }
    // The second phase adds two side branches. Overlapping circles still hit only once.
    const marks = [target];
    for (const sign of [-1, 1]) {
        const step = sign * 2.75;
        marks.push({ x: target.x + step * x, y: target.y, z: target.z + step * z });
        if (fractured) marks.push({ x: target.x - step * z, y: target.y, z: target.z + step * x });
    }
    return { marks, contains: p => marks.some(center => inDisc(p, center, RIFT_RADIUS)) };
}

function visible(source, target) {
    const start = source.getHeadLocation(), end = target.getHeadLocation();
    const x = end.x - start.x, y = end.y - start.y, z = end.z - start.z;
    const length = Math.hypot(x, y, z);
    try {
        return length < 0.1 || !source.dimension.getBlockFromRay(start, { x: x / length, y: y / length, z: z / length },
            { maxDistance: length - 0.05, includePassableBlocks: false, includeLiquidBlocks: false });
    } catch {
        return false;
    }
}

function counter(source, target, followUp) {
    if (!source.isValid || cooling.has(source.id) || source.getProperty(TECHNIQUE) ||
        source.getProperty("utilitycraft:awakening")) return;
    const dimension = source.dimension;
    if (!alive(source, dimension) || !alive(target, dimension) || source.id === target.id) return;
    const origin = source.location, point = target.location;
    const dx = point.x - origin.x, dz = point.z - origin.z;
    const range = Math.hypot(dx, dz);
    if (range > 24 || Math.abs(point.y - origin.y) > 8 || !visible(source, target)) return;
    const far = range > GUARD_RADIUS || Math.abs(point.y - origin.y) > 2;
    if (followUp && far) return;
    let move = RIFT;
    if (!far) move = followUp || source.getDynamicProperty("utilitycraft:last_guard") ? SWEEP : GUARD;
    const fractured = source.getProperty(FRACTURED);
    const yaw = Math.atan2(-dx, dz);
    const zone = footprint(move, origin, point, yaw, fractured);
    if (!warn(dimension, move.name, zone.marks)) return;
    source.setRotation({ x: 0, y: yaw * 180 / Math.PI });
    source.triggerEvent("utilitycraft:" + move.name);
    if (!far) source.setDynamicProperty("utilitycraft:last_guard", move === GUARD);
    const id = source.id;
    cooling.add(id);
    system.runTimeout(() => cooling.delete(id), fractured ? 80 : 120);

    system.runTimeout(() => {
        if (!alive(source, dimension) || source.getProperty(TECHNIQUE) !== move.id ||
            source.getProperty("utilitycraft:awakening")) return;
        warn(dimension, "burst", move === RIFT ? zone.marks : [origin]);
        // Only the opponent who provoked the response can be hit.
        if (!alive(target, dimension) || !zone.contains(target.location) || !visible(source, target)) return;
        if (!target.applyDamage(fractured ? Math.round(move.damage * 1.2) : move.damage, { cause: EntityDamageCause.magic, damagingEntity: source }) ||
            !alive(target, dimension)) return;
        if (move === SWEEP) target.applyKnockback({ x: -Math.sin(yaw) * 1.25, z: Math.cos(yaw) * 1.25 }, 0.32);
        else target.addEffect("minecraft:slowness", move === RIFT ? 50 : 30, { amplifier: 1 });
    }, move.ticks);
}

world.afterEvents.entityHurt.subscribe(({ damageSource, hurtEntity: victim }) => {
    const source = damageSource.damagingEntity;
    if (!source?.isValid || !victim.isValid) return;
    if (victim.typeId === COLOSSUS) counter(victim, source, false);
    if (source.typeId !== COLOSSUS || damageSource.cause !== EntityDamageCause.entityAttack ||
        !alive(victim, source.dimension)) return;
    if (source.getProperty(FRACTURED)) echo(source, victim);
    // Leave eleven ticks between the echo and sweep to clear damage immunity.
    if (!cooling.has(source.id)) system.runTimeout(() => counter(source, victim, true), source.getProperty(FRACTURED) ? 14 : 12);
});
