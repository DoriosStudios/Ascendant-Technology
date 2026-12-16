import { EntityDamageCause, system, world } from "@minecraft/server";

const CASTER = "utilitycraft:geode_caller";
const SEEK = "utilitycraft:seek_crystal_target";
const cooldown = new Set();

function alive(entity, dimension) {
    if (!entity?.isValid || entity.dimension.id !== dimension.id ||
        !(entity.getComponent("minecraft:health")?.currentValue > 0)) return false;
    if (entity.typeId !== "minecraft:player") return true;
    return ["survival", "adventure"].includes(entity.getGameMode().toLowerCase());
}

function visible(source, target) {
    const a = source.getHeadLocation(), b = target.getHeadLocation();
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
    const distance = Math.hypot(x, y, z);
    if (distance < 0.1 || distance > 18) return false;
    try {
        return !source.dimension.getBlockFromRay(a, { x: x / distance, y: y / distance, z: z / distance },
            { maxDistance: distance - 0.05, includePassableBlocks: false, includeLiquidBlocks: false });
    } catch {
        return false;
    }
}

function cast(caster, target) {
    const dimension = caster.dimension;
    if (cooldown.has(caster.id) || caster.getProperty("utilitycraft:casting") ||
        !alive(caster, dimension) || !alive(target, dimension) ||
        target.id === caster.id || !visible(caster, target)) return;
    const id = caster.id;
    cooldown.add(id);
    system.runTimeout(() => cooldown.delete(id), 110);
    caster.triggerEvent("utilitycraft:invoke_crystal");

    // Lock the point when the warning appears. The crystal never follows a dodge.
    system.runTimeout(() => {
        if (!alive(caster, dimension) || !alive(target, dimension) || !visible(caster, target)) return;
        const point = target.location;
        let marker;
        try {
            marker = dimension.spawnEntity("utilitycraft:prism_fall", point);
        } catch {
            return;
        }
        system.runTimeout(() => {
            if (!marker.isValid || !alive(caster, dimension) || !alive(target, dimension) || !visible(caster, target)) return;
            const p = target.location;
            if (Math.abs(p.y - point.y) > 1.8 || Math.hypot(p.x - point.x, p.z - point.z) > 1.5) return;
            if (target.applyDamage(11, { cause: EntityDamageCause.magic, damagingEntity: caster }) && alive(target, dimension)) {
                target.addEffect("minecraft:slowness", 60);
            }
        }, 24);
    }, 11);
}

world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource }) => {
    if (hurtEntity.isValid && hurtEntity.typeId === CASTER) cast(hurtEntity, damageSource.damagingEntity);
});

world.afterEvents.dataDrivenEntityTrigger.subscribe(({ entity }) => {
    if (!entity.isValid || entity.typeId !== CASTER || cooldown.has(entity.id)) return;
    for (const player of entity.dimension.getPlayers({ location: entity.location, maxDistance: 18 })) {
        if (!alive(player, entity.dimension) || !visible(entity, player)) continue;
        cast(entity, player);
        break;
    }
}, { eventTypes: [SEEK] });
