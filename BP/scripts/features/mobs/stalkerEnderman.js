import { EntityDamageCause, system, world } from "@minecraft/server";

const TYPE = "utilitycraft:stalker_enderman";
const END = "minecraft:the_end";
const THINK_TICKS = 4;
const WATCH_DISTANCE = 72;
const DESPAWN_DISTANCE = 84;
const STARE_TICKS = 32;
const RAGE_DISTANCE = 3.6;
const HIT_DISTANCE = 2.8;
const HIT_DAMAGE = 12;
const RUN_SPEED = 0.26;
const RETALIATE_TICKS = 20 * 12;
const MAX_HUNT_TICKS = 20 * 55;
const RAD_TO_DEG = 180 / Math.PI;
const ANGRY = "utilitycraft:stalker_angry";
const STRIKING = "utilitycraft:stalker_striking";
const NATURAL = "utilitycraft:stalker_natural";
const GEOMETRY_TEST = "utilitycraft:stalker_geometry_test";
const FOOTING = new Set([
    "minecraft:end_stone", "utilitycraft:end_sand", "utilitycraft:corrupted_grass",
    "utilitycraft:soul_grass", "utilitycraft:soul_riverbank", "utilitycraft:dark_matter_ice",
    "utilitycraft:amber_grass", "utilitycraft:amber_shale", "utilitycraft:banded_shale",
    "utilitycraft:end_dirt", "utilitycraft:nacre_stone",
]);

const hunts = new Map();
const stalkerByPlayer = new Map();
let job;

function vector(a, b) {
    const x = b.x - a.x;
    const y = b.y - a.y;
    const z = b.z - a.z;
    return { x, y, z, length: Math.hypot(x, y, z) };
}

function isHuntable(player) {
    if (!player.isValid || player.dimension.id !== END) return false;
    const mode = player.getGameMode().toLowerCase();
    return (mode === "survival" || mode === "adventure") &&
        (player.getComponent("minecraft:health")?.currentValue ?? 0) > 0;
}

function portal(dimension, point) {
    try {
        dimension.spawnParticle("minecraft:basic_portal_particle", point);
        dimension.playSound("mob.endermen.portal", point, { volume: 0.35, pitch: 0.86 });
    } catch {
        // A teleport still succeeds if its effect is out of range.
    }
}

function release(id) {
    const hunt = hunts.get(id);
    if (!hunt) return;
    hunts.delete(id);
    if (hunt.player && stalkerByPlayer.get(hunt.player.id) === id) stalkerByPlayer.delete(hunt.player.id);
    if (!hunts.size && job !== undefined) {
        system.clearRun(job);
        job = undefined;
    }
}

function vanish(hunt, animate) {
    release(hunt.id);
    if (!hunt.stalker.isValid) return;
    if (animate) portal(hunt.stalker.dimension, hunt.stalker.location);
    hunt.stalker.remove();
}

function clearLine(dimension, start, line) {
    if (line.length <= 0.12) return true;
    const direction = { x: line.x / line.length, y: line.y / line.length, z: line.z / line.length };
    return !dimension.getBlockFromRay(start, direction, {
        maxDistance: line.length - 0.12, includePassableBlocks: false, includeLiquidBlocks: false,
    });
}

function isStaring(player, stalker) {
    const eye = player.getHeadLocation();
    const line = vector(eye, stalker.getHeadLocation());
    if (line.length < 0.01 || line.length > WATCH_DISTANCE) return false;
    const view = player.getViewDirection();
    const dot = (view.x * line.x + view.y * line.y + view.z * line.z) / line.length;
    return dot >= 0.983 && clearLine(player.dimension, eye, line);
}

function faceTarget(stalker, player) {
    const line = vector(stalker.getHeadLocation(), player.getHeadLocation());
    stalker.setRotation({
        x: -Math.atan2(line.y, Math.hypot(line.x, line.z)) * RAD_TO_DEG,
        y: Math.atan2(-line.x, line.z) * RAD_TO_DEG,
    });
}

function approach(stalker, player, distance, angry) {
    if (distance < HIT_DISTANCE) return false;
    const from = stalker.location;
    const target = player.location;
    const angle = Math.atan2(from.z - target.z, from.x - target.x);
    const radius = Math.max(angry ? 1.9 : 2.7, distance - (angry ? 10 : Math.max(5, distance * 0.27)));
    for (const offset of [0, 0.48, -0.48, 0.95, -0.95]) {
        const x = Math.floor(target.x + Math.cos(angle + offset) * radius) + 0.5;
        const z = Math.floor(target.z + Math.sin(angle + offset) * radius) + 0.5;
        try {
            const hit = stalker.dimension.getBlockFromRay({ x, y: target.y + 7, z }, { x: 0, y: -1, z: 0 }, {
                maxDistance: 15, includeLiquidBlocks: false, includePassableBlocks: false,
            });
            if (!hit || !FOOTING.has(hit.block.typeId)) continue;
            const destination = { x, y: hit.block.y + 1, z };
            const remaining = vector(target, destination).length;
            if (remaining < 1.8 || remaining >= distance - 0.5) continue;
            if (!stalker.tryTeleport(destination, { facingLocation: player.getHeadLocation(), checkForBlocks: true })) continue;
            portal(stalker.dimension, from);
            portal(stalker.dimension, destination);
            return true;
        } catch {
            // A candidate can be outside the loaded area.
        }
    }
    return false;
}

function runTowards(stalker, player, distance) {
    if (!stalker.isOnGround || distance > 9) return false;
    const origin = stalker.location;
    const line = vector(origin, player.location);
    const length = Math.hypot(line.x, line.z);
    if (Math.abs(line.y) > 1 || length < 0.5) return false;

    const dx = line.x / length;
    const dz = line.z / length;
    const y = Math.floor(origin.y + 0.1);
    try {
        for (const step of [0.55, 1.1]) {
            const x = Math.floor(origin.x + dx * step);
            const z = Math.floor(origin.z + dz * step);
            const floor = stalker.dimension.getBlock({ x, y: y - 1, z });
            if (!floor || !FOOTING.has(floor.typeId)) return false;
            for (let dy = 0; dy < 3; dy++) {
                if (!stalker.dimension.getBlock({ x, y: y + dy, z })?.isAir) return false;
            }
        }
    } catch {
        return false; // An unloaded step is unsuitable for the rush.
    }

    const velocity = stalker.getVelocity();
    stalker.applyImpulse({ x: dx * RUN_SPEED - velocity.x, y: 0, z: dz * RUN_SPEED - velocity.z });
    return true;
}

function attack(hunt, player, now, distance, hasLine) {
    const { stalker } = hunt;
    if (hunt.strikeAt && now >= hunt.strikeAt) {
        hunt.strikeAt = 0;
        if (distance <= HIT_DISTANCE && hasLine) {
            player.applyDamage(HIT_DAMAGE, { cause: EntityDamageCause.entityAttack, damagingEntity: stalker });
        }
    }
    if (hunt.poseUntil && now >= hunt.poseUntil) {
        hunt.poseUntil = 0;
        stalker.setProperty(STRIKING, false);
    }
    if (now < hunt.nextAttack) return;
    if (distance <= HIT_DISTANCE && hasLine) {
        hunt.nextAttack = now + 16;
        hunt.strikeAt = now + THINK_TICKS;
        hunt.poseUntil = now + 12;
        stalker.setProperty(STRIKING, true);
        return;
    }
    if (distance > HIT_DISTANCE && runTowards(stalker, player, distance)) return;
    if (now >= hunt.nextApproach) {
        approach(stalker, player, distance, true);
        hunt.nextApproach = now + 16;
    }
}

function think(hunt, now) {
    const { stalker, player } = hunt;
    if (!stalker.isValid) return release(hunt.id);
    if (hunt.aggressor) {
        const target = hunt.aggressor;
        if (now < hunt.defendUntil && canRetaliate(stalker, target)) {
            if (target.typeId === "minecraft:player") {
                hunt.stareSince = isStaring(target, stalker) ? (hunt.stareSince ?? now) : undefined;
                if (hunt.stareSince !== undefined && now - hunt.stareSince >= STARE_TICKS) return vanish(hunt, true);
            }
            const distance = vector(stalker.location, target.location).length;
            const sight = distance <= HIT_DISTANCE && clearLine(stalker.dimension, stalker.getHeadLocation(),
                vector(stalker.getHeadLocation(), target.getHeadLocation()));
            faceTarget(stalker, target);
            return attack(hunt, target, now, distance, sight);
        }
        hunt.aggressor = hunt.stareSince = undefined;
        hunt.strikeAt = hunt.poseUntil = 0;
        stalker.setProperty(STRIKING, false);
        stalker.setProperty(ANGRY, hunt.angry);
        if (!player) return release(hunt.id);
    }
    if (!isHuntable(player) || now >= hunt.expires) return vanish(hunt, false);
    const distance = vector(stalker.location, player.location).length;
    if (distance > DESPAWN_DISTANCE) return vanish(hunt, false);

    const watched = isStaring(player, stalker);
    hunt.stareSince = watched ? (hunt.stareSince ?? now) : undefined;
    if (watched && now - hunt.stareSince >= STARE_TICKS) return vanish(hunt, true);
    faceTarget(stalker, player);

    const near = distance <= RAGE_DISTANCE + 0.5;
    const sight = near && clearLine(stalker.dimension, stalker.getHeadLocation(),
        vector(stalker.getHeadLocation(), player.getHeadLocation()));
    if (!hunt.angry && sight && distance <= RAGE_DISTANCE && now >= hunt.readyAt) {
        hunt.angry = true;
        hunt.nextAttack = now + 6;
        stalker.setProperty(ANGRY, true);
        stalker.dimension.playSound("mob.endermen.scream", stalker.location, { volume: 0.85, pitch: 1.25 });
    }
    if (hunt.angry) return attack(hunt, player, now, distance, sight);
    if (!watched && now >= hunt.nextApproach) {
        approach(stalker, player, distance, false);
        hunt.nextApproach = now + 42 + Math.floor(Math.random() * 19);
    }
}

function tickHunts() {
    const now = system.currentTick;
    for (const hunt of hunts.values()) {
        try {
            think(hunt, now);
        } catch {
            try { vanish(hunt, false); } catch { release(hunt.id); }
        }
    }
}

function watch(stalker) {
    if (!stalker?.isValid || stalker.typeId !== TYPE || hunts.has(stalker.id) || stalker.dimension.id !== END) return;
    if (stalker.getDynamicProperty(GEOMETRY_TEST)) return;
    const origin = stalker.location;
    const candidates = stalker.dimension.getPlayers({ location: origin, maxDistance: WATCH_DISTANCE })
        .filter(candidate => candidate.isValid)
        .sort((a, b) => vector(origin, a.location).length - vector(origin, b.location).length);
    if (!stalker.getProperty(NATURAL) && candidates[0]?.getGameMode().toLowerCase() === "creative") {
        stalker.setDynamicProperty(GEOMETRY_TEST, true);
        return;
    }
    const player = candidates.find(candidate => isHuntable(candidate) && !stalkerByPlayer.has(candidate.id));
    if (!player) {
        stalker.remove();
        return;
    }
    const now = system.currentTick;
    stalker.setProperty(ANGRY, false);
    stalker.setProperty(STRIKING, false);
    const hunt = { id: stalker.id, stalker, player, angry: false, readyAt: now + 18,
        nextApproach: now + 48, nextAttack: 0, strikeAt: 0, poseUntil: 0, expires: now + MAX_HUNT_TICKS };
    hunts.set(stalker.id, hunt);
    stalkerByPlayer.set(player.id, stalker.id);
    job ??= system.runInterval(tickHunts, THINK_TICKS);
}

// Keep the original player reservation while fighting off another attacker.
function canRetaliate(stalker, target) {
    if (!target?.isValid || target.id === stalker.id || target.dimension.id !== stalker.dimension.id) return false;
    if (target.typeId === "minecraft:player" && !isHuntable(target)) return false;
    return (target.getComponent("minecraft:health")?.currentValue ?? 0) > 0 &&
        vector(stalker.location, target.location).length <= WATCH_DISTANCE;
}

world.afterEvents.entityHurt.subscribe(({ hurtEntity: stalker, damageSource }) => {
    if (!stalker.isValid || stalker.typeId !== TYPE || stalker.dimension.id !== END) return;
    const target = damageSource.damagingEntity;
    if (!canRetaliate(stalker, target)) return;
    const now = system.currentTick;
    const hunt = hunts.get(stalker.id) ?? { id: stalker.id, stalker, angry: false, nextAttack: 0, nextApproach: 0 };
    if (hunt.aggressor?.id !== target.id) {
        hunt.stareSince = undefined;
        hunt.strikeAt = hunt.poseUntil = 0;
        stalker.setProperty(STRIKING, false);
    }
    hunt.aggressor = target;
    hunt.defendUntil = now + RETALIATE_TICKS;
    stalker.setProperty(ANGRY, true);
    hunts.set(stalker.id, hunt);
    job ??= system.runInterval(tickHunts, THINK_TICKS);
});

function queueWatch(entity) {
    if (entity?.isValid && entity.typeId === TYPE) system.run(() => watch(entity));
}

// Let the natural spawn event set its entity property before selecting a target.
world.afterEvents.entitySpawn.subscribe(({ entity }) => queueWatch(entity));
world.afterEvents.entityLoad.subscribe(({ entity }) => queueWatch(entity));
world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => release(removedEntityId));
world.afterEvents.worldLoad.subscribe(() => {
    for (const entity of world.getDimension("the_end").getEntities({ type: TYPE })) queueWatch(entity);
});
