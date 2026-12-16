import { EntityDamageCause, system, world } from "@minecraft/server";
import { alive, distance, spellTarget, visible } from "./spellTarget.js";

const CASTER = "utilitycraft:geode_caller";
const RANGE = 32;
const cooldown = new Set();
const attackers = new Map();

function cast(caster, target) {
    const dimension = caster.dimension;
    if (caster.getProperty("utilitycraft:casting") || !alive(caster, dimension) ||
        !visible(caster, target, RANGE)) return;
    const id = caster.id;
    if (cooldown.has(id)) return;
    cooldown.add(id);
    system.runTimeout(() => cooldown.delete(id), 76);
    caster.lookAt(target.getHeadLocation());
    caster.triggerEvent("utilitycraft:invoke_crystal");
    dimension.spawnParticle("utilitycraft:prism_focus", caster.getHeadLocation());

    // Lock the point as the crystal appears. Contact is at 1.2 s on the plunge clip.
    system.runTimeout(() => {
        if (!alive(caster, dimension) || !visible(caster, target, RANGE)) return;
        const point = target.location;
        let marker;
        try {
            marker = dimension.spawnEntity("utilitycraft:prism_fall", point);
            dimension.spawnParticle("utilitycraft:prism_warning", { ...point, y: point.y + 0.1 });
        } catch {
            return;
        }
        system.runTimeout(() => {
            if (!marker.isValid || !alive(caster, dimension)) return;
            dimension.spawnParticle("utilitycraft:prism_shatter", { ...point, y: point.y + 0.4 });
            if (!visible(caster, target, RANGE)) return;
            const p = target.location;
            if (Math.abs(p.y - point.y) > 1.8 || Math.hypot(p.x - point.x, p.z - point.z) > 1.5) return;
            if (target.applyDamage(11, { cause: EntityDamageCause.magic, damagingEntity: caster }) && alive(target, dimension)) {
                target.addEffect("minecraft:slowness", 60);
            }
        }, 24);
    }, 11);
}

world.afterEvents.entityHurt.subscribe(({ hurtEntity: caster, damageSource }) => {
    if (!caster.isValid || caster.typeId !== CASTER) return;
    const target = damageSource.damagingEntity;
    if (!alive(target, caster.dimension) || target.id === caster.id) return;
    const id = caster.id;
    const memory = { target };
    attackers.set(id, memory);
    system.runTimeout(() => {
        if (attackers.get(id) === memory) attackers.delete(id);
    }, 240);
    cast(caster, target);
});

world.afterEvents.dataDrivenEntityTrigger.subscribe(({ entity }) => {
    if (!entity.isValid || entity.typeId !== CASTER) return;
    const target = spellTarget(entity, RANGE, attackers.get(entity.id)?.target);
    if (target && !cooldown.has(entity.id)) return cast(entity, target);
    const close = Boolean(target && distance(entity.location, target.location) <= 3);
    if (entity.getProperty("utilitycraft:cornered") === close) return;
    entity.triggerEvent(close ? "utilitycraft:close_defense" : "utilitycraft:keep_distance");
}, { eventTypes: ["utilitycraft:seek_crystal_target"] });
