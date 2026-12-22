// A single magic hit avoids Bedrock's hurt cooldown swallowing a second damage packet.
// Apply vanilla armor points to the ordinary portion here, then let StatsCore mitigate
// only what remains of that portion. Other defenses still see the whole hit.
function ordinaryShare(player) {
    const armor = Math.min(20, Math.max(0, player.getComponent("minecraft:equippable")?.totalArmor ?? 0));
    return .8 * (1 - .04 * armor);
}

export function ascentDamage(player, base) {
    return base * (.2 + ordinaryShare(player));
}

export function mitigateAscentHit(player, damage, reduction) {
    // The incoming amount already includes vanilla armor and any earlier event modifiers.
    const ordinary = ordinaryShare(player);
    return damage * ((.2 + ordinary * (1 - reduction)) / (.2 + ordinary));
}
