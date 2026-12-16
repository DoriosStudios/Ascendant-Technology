import { world } from "@minecraft/server";

// Native impact_damage resolves before these callbacks. remove_on_hit would kill
// the bolt as a living entity, producing a red flash and an entityDie event.
function shatter({ projectile, dimension, location }) {
    if (projectile.typeId !== "utilitycraft:prism_bolt") return;
    if (projectile.isValid) projectile.remove();
    dimension.spawnParticle("utilitycraft:prism_shatter", location);
}

world.afterEvents.projectileHitBlock.subscribe(shatter);
world.afterEvents.projectileHitEntity.subscribe(shatter);
