import { EntityDamageCause, system, world } from "@minecraft/server";

const COLOSSUS = "utilitycraft:rime_colossus";
const RADIUS = 2.5;
const DELAY = 18;

// A second impact stays where the first hit landed. Only the struck opponent is marked.
world.afterEvents.entityHurt.subscribe(({ damageSource, hurtEntity: victim }) => {
    const source = damageSource.damagingEntity;
    if (damageSource.cause !== EntityDamageCause.entityAttack || !source?.isValid || source.typeId !== COLOSSUS ||
        !source.getProperty("utilitycraft:fractured") || !victim.isValid ||
        !(victim.getComponent("minecraft:health")?.currentValue > 0)) return;
    const center = victim.location;
    const dimension = victim.dimension;
    try {
        dimension.spawnParticle("utilitycraft:rime_echo", { ...center, y: center.y + 0.15 });
    } catch {
        return; // Never deal a delayed hit without its warning.
    }
    system.runTimeout(() => {
        if (!source.isValid || !victim.isValid || source.dimension.id !== dimension.id || victim.dimension.id !== dimension.id ||
            !(source.getComponent("minecraft:health")?.currentValue > 0) ||
            !(victim.getComponent("minecraft:health")?.currentValue > 0)) return;
        const { x, y, z } = victim.location;
        if (Math.abs(y - center.y) > 2 || Math.hypot(x - center.x, z - center.z) > RADIUS) return;
        victim.applyDamage(10, { cause: EntityDamageCause.magic, damagingEntity: source });
    }, DELAY);
});
