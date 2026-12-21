import { EntityInitializationCause, GameMode, system, world } from "@minecraft/server";

const TYPE = "utilitycraft:echo_scorpion";
const SAND = new Set(["utilitycraft:pale_sand", "utilitycraft:rose_sand"]);
const traps = new Map();
const falling = new Set();
const buried = mob => mob?.isValid && mob.getProperty("utilitycraft:ambush") === 1;
const foot = entity => entity.dimension.getBlock({ ...entity.location, y: entity.location.y - 0.1 })?.typeId;
const survival = player => [GameMode.Survival, GameMode.Adventure].includes(player.getGameMode());

world.afterEvents.entitySpawn.subscribe(({ entity, cause }) => {
    if (entity.typeId !== TYPE || cause !== EntityInitializationCause.Spawned) return;
    system.run(() => {
        if (!entity.isValid || entity.dimension.id !== "minecraft:the_end" || !SAND.has(foot(entity))) return;
        entity.triggerEvent("utilitycraft:hide");
        traps.set(entity.id, entity);
    });
});

world.afterEvents.entityLoad.subscribe(({ entity }) => {
    if (entity.typeId === TYPE && buried(entity)) traps.set(entity.id, entity);
});

function emerge(mob) {
    traps.delete(mob.id);
    mob.triggerEvent("utilitycraft:emerge");
    for (const delay of [1, 10, 19]) {
        system.runTimeout(() => {
            if (mob.isValid) mob.dimension.spawnParticle("utilitycraft:pale_spray", mob.location);
        }, delay);
    }
}

// A broken block transmits a vibration even when the miner is sneaking.
world.afterEvents.playerBreakBlock.subscribe(({ player, block }) => {
    if (!traps.size || !survival(player)) return;
    for (const mob of player.dimension.getEntities({ type: TYPE, location: block.location, maxDistance: 7 })) {
        if (traps.has(mob.id) && buried(mob)) emerge(mob);
    }
});

system.runInterval(() => {
    const previous = new Set(falling);
    falling.clear();
    for (const [id, mob] of traps) {
        if (!buried(mob)) {
            traps.delete(id);
            continue;
        }
        if (!SAND.has(foot(mob))) {
            emerge(mob);
            continue;
        }
        for (const player of mob.dimension.getPlayers({ location: mob.location, maxDistance: 6 })) {
            if (!survival(player) || player.isSneaking) continue;
            if (!player.isOnGround) {
                if (player.fallDistance > 0.5) falling.add(player.id);
                continue;
            }
            if (!SAND.has(foot(player))) continue;
            const velocity = player.getVelocity();
            if (Math.hypot(velocity.x, velocity.z) > 0.025 || previous.has(player.id)) {
                emerge(mob);
                break;
            }
        }
    }
}, 4);
