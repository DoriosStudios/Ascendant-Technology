// A spell may target a visible survival/adventure player or the creature
// that actually provoked its caster. Never select a passive bystander.
export function alive(entity, dimension) {
    if (!entity?.isValid || entity.dimension.id !== dimension.id ||
        !(entity.getComponent("minecraft:health")?.currentValue > 0)) return false;
    return entity.typeId !== "minecraft:player" ||
        ["survival", "adventure"].includes(entity.getGameMode().toLowerCase());
}

export function distance(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
}

export function visible(caster, target, range = Infinity) {
    const dimension = caster.dimension;
    if (!alive(target, dimension) || caster.id === target.id) return false;
    const a = caster.getHeadLocation(), b = target.getHeadLocation();
    const length = distance(a, b);
    if (length > range) return false;
    if (length < 0.1) return true;
    try {
        return !dimension.getBlockFromRay(a,
            { x: (b.x - a.x) / length, y: (b.y - a.y) / length, z: (b.z - a.z) / length },
            { maxDistance: length - 0.05, includePassableBlocks: false, includeLiquidBlocks: false });
    } catch {
        return false;
    }
}

export function spellTarget(caster, range, attacker) {
    if (attacker && visible(caster, attacker, range)) return attacker;
    const location = caster.location;
    return caster.dimension.getPlayers({ location, maxDistance: range })
        .sort((a, b) => distance(location, a.location) - distance(location, b.location))
        .find(player => visible(caster, player, range));
}
