import { system } from "@minecraft/server";
import * as DoriosLib from "DoriosLib/index.js";

const BLOCK_ID = "utilitycraft:dark_matter_liquid";
const SLOWNESS = "minecraft:slowness";
const AMPLIFIER = 4;
const REFRESH_TICKS = 5;
const EFFECT_TICKS = 10;

const contacts = new Map();
let refreshJob;

function slow(entity) {
    if (entity.getComponent("minecraft:health")) {
        const effect = entity.getEffect(SLOWNESS);
        if (effect && (effect.amplifier > AMPLIFIER ||
            (effect.amplifier === AMPLIFIER && effect.duration > EFFECT_TICKS))) return;

        entity.addEffect(SLOWNESS, EFFECT_TICKS, { amplifier: AMPLIFIER, showParticles: false });
        return;
    }

    const velocity = entity.getVelocity();
    if (Math.abs(velocity.x) + Math.abs(velocity.z) < 0.01) return;
    entity.applyImpulse({ x: -velocity.x * 0.75, y: 0, z: -velocity.z * 0.75 });
}

function refreshContacts() {
    for (const [id, entity] of contacts) {
        try {
            if (entity.isValid) {
                const { x, y, z } = entity.location;
                const block = entity.dimension.getBlock({
                    x: Math.floor(x), y: Math.floor(y - 0.05), z: Math.floor(z),
                });
                const surfaceY = block && block.y + 14 / 16;
                if (block?.typeId === BLOCK_ID && Math.abs(y - surfaceY) <= 0.14) {
                    slow(entity);
                    continue;
                }
            }
        } catch {
            // An entity or its chunk can become unavailable during the refresh.
        }
        contacts.delete(id);
    }
    if (!contacts.size) {
        system.clearRun(refreshJob);
        refreshJob = undefined;
    }
}

DoriosLib.registry.blockComponent("utilitycraft:dark_matter_drag", {
    onStepOn({ entity }) {
        if (!entity?.isValid || contacts.has(entity.id)) return;
        try {
            slow(entity);
        } catch {
            return;
        }
        contacts.set(entity.id, entity);
        refreshJob ??= system.runInterval(refreshContacts, REFRESH_TICKS);
    },
});
