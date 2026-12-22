import { system, world } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";
import { ItemEnergyStorage } from "../../DoriosCore/machinery/itemEnergyStorage.js";
import { EnergyStorage } from "../../DoriosCore/machinery/energyStorage.js";

const CANNON = "utilitycraft:kyarium_cannon";
const BATTERIES = new Set(["utilitycraft:absolute_battery", "utilitycraft:kyarium_battery"]);
const CHARGE = 24, FIRE = 40, PERIOD = 10, COST = 1_000_000, RANGE = 48;
const active = new Map();

function held(player) {
    const slot = player.getComponent("inventory").container.getSlot(player.selectedSlotIndex);
    const item = slot.getItem();
    if (item?.typeId === CANNON) return { slot, item, energy: new ItemEnergyStorage(item) };
}

// The use component gives Bedrock a continuous use action, including on touch.
DoriosLib.registry.itemComponent("ascendant:cannon", {
    onCompleteUse({ source }) {
        source.startItemCooldown("at_cannon", 64);
    },
});

world.afterEvents.itemStartUse.subscribe(({source, itemStack}) => {
    if (itemStack?.typeId !== CANNON) return;
    active.set(source.id, {
        player: source, index: source.selectedSlotIndex, dimension: source.dimension.id,
        start: system.currentTick,
    });
});
world.afterEvents.itemStopUse.subscribe(({source}) => active.delete(source.id));
world.afterEvents.playerLeave.subscribe(({playerId}) => active.delete(playerId));
world.afterEvents.entityDie.subscribe(({deadEntity}) => active.delete(deadEntity.id));

function trace(player, pulse) {
    const eye = player.getHeadLocation(), dir = player.getViewDirection();
    const wall = player.getBlockFromViewDirection({maxDistance:RANGE});
    let length = RANGE;
    if (wall) {
        const b = wall.block.location, f = wall.faceLocation;
        length = Math.hypot(b.x+f.x-eye.x, b.y+f.y-eye.y, b.z+f.z-eye.z);
    }
    let target;
    for (const {entity,distance} of player.getEntitiesFromViewDirection({maxDistance:RANGE})) {
        if (distance >= length || entity.id === player.id || !entity.hasComponent("health")) continue;
        const family = entity.getComponent("type_family");
        if (family?.hasTypeFamily("utilitycraft:block_container") || family?.hasTypeFamily("machine")) continue;
        target = entity;
        length = distance;
    }
    if (pulse && target && target.typeId !== "minecraft:player"
        && !target.getComponent("tameable")?.isTamed) {
        target.applyDamage(24, {cause:"magic", damagingEntity:player});
    }
    // Start on the weapon side, converging on the crosshair at impact.
    const yaw = player.getRotation().y * Math.PI / 180;
    for (let d=1.35; d<length; d+=0.45) {
        const offset = 0.20 * (1 - d / length);
        player.dimension.spawnParticle("utilitycraft:kyarium_ray", {
            x: eye.x + dir.x*d - Math.cos(yaw)*offset,
            y: eye.y + dir.y*d - offset,
            z: eye.z + dir.z*d - Math.sin(yaw)*offset,
        });
    }
}

system.runInterval(() => {
    for (const [id, state] of active) {
        const {player, index, dimension, start} = state;
        const elapsed = system.currentTick-start-CHARGE;
        if (!player.isValid || player.selectedSlotIndex !== index ||
            player.dimension.id !== dimension || elapsed >= FIRE) {
            active.delete(id);
            continue;
        }
        if (elapsed < 0 || elapsed % 2) continue;
        const gun = held(player);
        const pulse = elapsed % PERIOD === 0;
        if (!gun || (pulse && gun.energy.get() < COST)) {
            active.delete(id);
            continue;
        }
        if (pulse) {
            gun.energy.consume(COST);
            gun.energy.display();
            gun.slot.setItem(gun.item);
        }
        try {
            trace(player, pulse);
        } catch (error) {
            // A player may be looking out of the loaded area at a chunk boundary.
            if (error.name !== "LocationInUnloadedChunkError" && error.name !== "LocationOutOfWorldBoundariesError") throw error;
        }
    }
}, 1);

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const {player,block,itemStack} = event;
    if (itemStack?.typeId !== CANNON || !player.isSneaking || !BATTERIES.has(block.typeId)) return;
    event.cancel = true;
    if (!event.isFirstEvent) return;
    system.run(() => {
        if (!player.isValid || !block.isValid || !BATTERIES.has(block.typeId)) return;
        const gun = held(player);
        if (!gun) return;
        const battery = block.dimension.getEntitiesAtBlockLocation(block.location)
            .find(e => e.getComponent("type_family")?.hasTypeFamily("utilitycraft:block_container"));
        if (!battery) return;
        const store = new EnergyStorage(battery);
        const unit = ItemEnergyStorage.ENERGY_PER_POINT;
        const amount = Math.min(gun.energy.getFreeSpace(), Math.floor(store.get()/unit)*unit);
        if (amount > 0) gun.energy.add(store.consume(amount));
        gun.energy.display();
        gun.slot.setItem(gun.item);
    });
});
