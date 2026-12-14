import { EntityDamageCause, EntitySwingSource, EquipmentSlot, GameMode, system, world } from "@minecraft/server";
import { applyPreparedBlessing, isProcDamageTarget, isUndeadTarget } from "../../ATCore/StatsCore/combat/effects.js";

const sword = "utilitycraft:kyarium_sword";
const hoe = "utilitycraft:kyarium_hoe";
const blessing = { mobDurationTicks: 80, blessingDamage: 3, tickInterval: 10 };
const lastExtendedAttack = new Map();

function held(player) {
    return player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
}

world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource }) => {
    const attacker = damageSource.damagingEntity;
    if (damageSource.cause !== EntityDamageCause.entityAttack || !attacker?.isValid
        || attacker.typeId !== "minecraft:player" || !hurtEntity.isValid || isProcDamageTarget(hurtEntity)
        || held(attacker)?.typeId !== sword || !isUndeadTarget(hurtEntity)) return;
    applyPreparedBlessing({
        attacker,
        target: hurtEntity,
        prepared: { aspect: blessing, undead: true, source: sword },
    });
});

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: player, hitEntity: target }) => {
    if (!player.isValid || player.typeId !== "minecraft:player" || !target.isValid || held(player)?.typeId !== hoe
        || !target.getComponent("minecraft:health")
        || (target.typeId === "minecraft:player" && world.gameRules.pvp === false)) return;
    const dx = player.location.x - target.location.x;
    const dz = player.location.z - target.location.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 0.4) target.applyImpulse({ x: 0.8 * dx / distance, y: 0.11, z: 0.8 * dz / distance });
});

function extendSwordSwing({ player, heldItemStack }) {
    if (heldItemStack?.typeId !== sword || !player.isValid || player.getGameMode() !== GameMode.Survival) return;
    const level = heldItemStack.getComponent("minecraft:enchantable")?.getEnchantment("sharpness")?.level ?? 0;
    if (!level || system.currentTick - (lastExtendedAttack.get(player.id) ?? -20) < 12) return;
    const maxDistance = 3 + Math.min(level, 5) * 0.3;
    const hit = player.getEntitiesFromViewDirection({ maxDistance })
        .reduce((nearest, found) => !nearest || found.distance < nearest.distance ? found : nearest, undefined);
    if (!hit || hit.distance <= 3 || !hit.entity.isValid || !hit.entity.getComponent("minecraft:health")
        || hit.entity.typeId === "minecraft:player") return;
    if (player.getBlockFromViewDirection({ maxDistance: hit.distance })) return;
    const tool = held(player);
    if (tool?.typeId !== sword) return;
    if (!hit.entity.applyDamage(16 + level * 1.25, { cause: EntityDamageCause.entityAttack, damagingEntity: player })) return;
    lastExtendedAttack.set(player.id, system.currentTick);
    const durability = tool.getComponent("minecraft:durability");
    const unbreaking = tool.getComponent("minecraft:enchantable")?.getEnchantment("unbreaking")?.level ?? 0;
    if (!durability || Math.random() >= 1 / (1 + unbreaking)) return;
    const equipment = player.getComponent("minecraft:equippable");
    if (durability.damage + 1 >= durability.maxDurability) {
        equipment.setEquipment(EquipmentSlot.Mainhand);
        player.playSound("random.break");
    } else {
        durability.damage++;
        equipment.setEquipment(EquipmentSlot.Mainhand, tool);
    }
}

const swings = world.afterEvents.playerSwingStart;
swings?.subscribe(extendSwordSwing, { swingSource: EntitySwingSource.Attack });
swings?.subscribe(extendSwordSwing, { swingSource: EntitySwingSource.None });

world.afterEvents.playerLeave.subscribe(({ playerId }) => lastExtendedAttack.delete(playerId));
