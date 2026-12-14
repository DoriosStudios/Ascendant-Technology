// @ts-check

import * as DoriosLib from "DoriosLib/index.js";
import { EntityDamageCause, system, world } from "@minecraft/server";

export const LASER_BARRIER_FIELD_ID = "utilitycraft:laser_barrier_field";

export const LASER_BRIDGE_FIELD_ID = "utilitycraft:laser_bridge_field";

const FIELD_MAINTENANCE_TICKS = 100;
const BLOCKED_RETRY_TICKS = 20;

const records = new Map();
const claimsByDimension = new Map();

world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => {
    const record = records.get(removedEntityId);
    if (record) releaseRecord(record);
});

export function getLaserBarrierDirection(block) {
    const direction = block?.permutation.getState("minecraft:cardinal_direction");
    return normalizeDirection(direction);
}

export function buildLaserBarrierPositions(origin, direction, length, height, bridge = false) {
    const forward = getForward(direction);
    if (!forward) return [];

    const normalizedLength = Math.max(1, Math.floor(Number(length) || 1));
    const normalizedHeight = Math.max(1, Math.floor(Number(height) || 1));
    const positions = new Array(normalizedLength * normalizedHeight);
    let index = 0;

    for (let vertical = 0; vertical < normalizedHeight; vertical++) {
        // For even widths, the extra strip is on the right in the facing direction.
        const lateral = bridge ? vertical - Math.floor((normalizedHeight - 1) / 2) : 0;
        for (let distance = 1; distance <= normalizedLength; distance++) {
            positions[index++] = {
                x: origin.x + forward.x * distance - forward.z * lateral,
                y: origin.y + (bridge ? 0 : vertical),
                z: origin.z + forward.z * distance + forward.x * lateral,
            };
        }
    }

    return positions;
}

export function syncLaserBarrierField(entity, block, length, height) {
    const direction = getLaserBarrierDirection(block);
    if (!entity?.id || !direction) return null;

    const bridge = block.typeId === "utilitycraft:laser_bridge";
    const signature = `${bridge}|${direction}|${length}|${height}`;
    let record = records.get(entity.id);

    if (!record || record.signature !== signature) {
        if (record) releaseRecord(record);
        record = createRecord(entity.id, block, direction, length, height, signature, bridge);
        records.set(entity.id, record);
        claimRecord(record);
        maintainProjection(record);
        return record;
    }

    record.dimension = block.dimension;
    record.origin = { ...block.location };

    if (system.currentTick >= record.nextMaintenanceTick) {
        maintainProjection(record);
    }

    return record;
}

export function removeLaserBarrierField(entityOrId, fallback) {
    const entityId = typeof entityOrId === "string" ? entityOrId : entityOrId?.id;
    if (!entityId) return;

    const record = records.get(entityId);
    if (record) releaseRecord(record);

    if (!fallback?.dimension || !fallback?.origin) return;
    const bridge = fallback.bridge ?? record?.bridge ?? false;
    clearUnclaimedPositions(
        entityId,
        fallback.dimension,
        buildLaserBarrierPositions(
            fallback.origin,
            fallback.direction,
            fallback.length,
            fallback.height,
            bridge,
        ),
        bridge ? LASER_BRIDGE_FIELD_ID : LASER_BARRIER_FIELD_ID,
    );
}

// Use a single broad query, then check the real occupied cells. Standing on
// a bridge counts as contact. A solid obstacle in a hole never deals damage.
function touchesField(record, target) {
    const { center, extent } = target.getAABB();
    const { minX, minY, minZ, maxX, maxY, maxZ } = record.bounds;
    const pad = record.bridge ? 0 : 0.06;
    const x0 = Math.max(minX, Math.floor(center.x - extent.x - pad));
    const x1 = Math.min(maxX, Math.floor(center.x + extent.x + pad));
    const z0 = Math.max(minZ, Math.floor(center.z - extent.z - pad));
    const z1 = Math.min(maxZ, Math.floor(center.z + extent.z + pad));
    const feet = center.y - extent.y;
    if (record.bridge && Math.abs(feet - (minY + 1)) > 0.08) return false;
    const y0 = Math.max(minY, Math.floor(feet - 0.08));
    const y1 = Math.min(maxY, Math.floor(center.y + extent.y + pad));
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const pos = { x, y, z };
        if (record.projectedKeys.has(positionKey(pos)) && getBlock(record.dimension, pos)?.typeId === record.fieldId) return true;
    }
    return false;
}

export function damageLaserBarrierContacts(record, damage = 2, accepts = () => true) {
    if (!record?.projectedKeys.size || damage <= 0) return 0;
    const { minX, minY, minZ, maxX, maxY, maxZ } = record.bounds;
    const targets = record.dimension.getEntities({
        location: { x: minX - 1, y: minY - 1, z: minZ - 1 },
        volume: { x: maxX - minX + 3, y: maxY - minY + 3, z: maxZ - minZ + 3 },
        excludeTypes: ["minecraft:item", "minecraft:xp_orb", "utilitycraft:machine_entity",
            "utilitycraft:power_beacon_entity", "utilitycraft:machine_area_outline"],
        excludeFamilies: ["inanimate", "projectile", "item", "dorios:machine", "utilitycraft:block_container"],
    });
    let hits = 0;
    for (const target of targets) {
        try {
            if (!target.isValid || !target.getComponent("minecraft:health") || !accepts(target)) continue;
            if (touchesField(record, target) && target.applyDamage(damage, { cause: EntityDamageCause.contact })) hits++;
        } catch {
            // One entity despawning during a pulse must not stop the other contacts.
        }
    }
    return hits;
}

function createRecord(entityId, block, direction, length, height, signature, bridge) {
    const positions = buildLaserBarrierPositions(block.location, direction, length, height, bridge);
    const positionMap = new Map();

    for (const position of positions) positionMap.set(positionKey(position), position);

    return {
        entityId,
        dimension: block.dimension,
        origin: { ...block.location },
        direction,
        bridge,
        fieldId: bridge ? LASER_BRIDGE_FIELD_ID : LASER_BARRIER_FIELD_ID,
        length,
        height,
        signature,
        positions: positionMap,
        projectedKeys: new Set(),
        bounds: getBounds(positions),
        total: positions.length,
        projected: 0,
        blocked: 0,
        nextMaintenanceTick: system.currentTick,
    };
}

function claimRecord(record) {
    const claims = getDimensionClaims(record.dimension.id + "|" + record.fieldId);
    for (const key of record.positions.keys()) {
        let owners = claims.get(key);
        if (!owners) {
            owners = new Set();
            claims.set(key, owners);
        }
        owners.add(record.entityId);
    }
}

function releaseRecord(record) {
    records.delete(record.entityId);
    const claims = claimsByDimension.get(record.dimension.id + "|" + record.fieldId);

    for (const [key, position] of record.positions) {
        const owners = claims?.get(key);
        owners?.delete(record.entityId);
        if (owners?.size) continue;
        claims?.delete(key);
        clearFieldBlock(record.dimension, position, record.fieldId);
    }

    if (claims?.size === 0) claimsByDimension.delete(record.dimension.id + "|" + record.fieldId);
}

const protectedBlocks = new Set(DoriosLib.constants.UNBREAKABLE_BLOCKS);
const clearable = new Set([
    "air", "cave_air", "void_air", "snow", "snow_layer", "grass", "tallgrass", "short_grass", "tall_grass",
    "fern", "large_fern", "deadbush", "dandelion", "poppy", "blue_orchid", "allium", "azure_bluet",
    "oxeye_daisy", "cornflower", "lily_of_the_valley", "wither_rose", "sunflower", "lilac", "rose_bush",
    "peony", "seagrass", "tall_seagrass", "kelp", "kelp_plant", "waterlily", "vine", "glow_lichen",
    "cave_vines", "cave_vines_body_with_berries", "cave_vines_head_with_berries", "small_dripleaf",
    "big_dripleaf", "big_dripleaf_stem",
].map(name => "minecraft:" + name));

function canProject(block, fieldId) {
    const id = block.typeId;
    if (id === fieldId || block.isAir) return true;
    if (id === LASER_BARRIER_FIELD_ID || id === LASER_BRIDGE_FIELD_ID || protectedBlocks.has(id)) return false;
    // Waterlogging alone must never make a building block disposable.
    return clearable.has(id) || /_(sapling|fungus|mushroom|flower|tulip)$/.test(id)
        || block.hasTag?.("minecraft:replaceable") || block.hasTag?.("minecraft:replaceable_plants")
        || block.hasTag?.("minecraft:plant");
}

function maintainProjection(record) {
    record.projectedKeys.clear();
    record.projected = 0;
    record.blocked = 0;

    for (const [key, position] of record.positions) {
        const block = getBlock(record.dimension, position);
        if (!block) {
            record.blocked++;
            continue;
        }

        if (!canProject(block, record.fieldId)) {
            record.blocked++;
            continue;
        }

        if (block.typeId !== record.fieldId) {
            try {
                block.setType(record.fieldId);
            } catch {
                record.blocked++;
                continue;
            }
        }

        record.projectedKeys.add(key);
        record.projected++;
    }

    record.nextMaintenanceTick = system.currentTick
        + (record.blocked > 0 ? BLOCKED_RETRY_TICKS : FIELD_MAINTENANCE_TICKS)
        + stableOffset(record.entityId);
}

function clearUnclaimedPositions(entityId, dimension, positions, fieldId) {
    const claims = claimsByDimension.get(dimension.id + "|" + fieldId);

    for (const position of positions) {
        const key = positionKey(position);
        const owners = claims?.get(key);
        owners?.delete(entityId);
        if (owners?.size) continue;
        claims?.delete(key);
        clearFieldBlock(dimension, position, fieldId);
    }
}

function clearFieldBlock(dimension, position, fieldId) {
    const block = getBlock(dimension, position);
    if (block?.typeId !== fieldId) return;
    try {
        block.setType("minecraft:air");
    } catch {
        // Unloaded or invalid blocks will be reconciled on a later machine tick.
    }
}

function getDimensionClaims(dimensionId) {
    let claims = claimsByDimension.get(dimensionId);
    if (!claims) {
        claims = new Map();
        claimsByDimension.set(dimensionId, claims);
    }
    return claims;
}

function getBounds(positions) {
    if (positions.length === 0) {
        return { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 };
    }

    let minX = positions[0].x;
    let minY = positions[0].y;
    let minZ = positions[0].z;
    let maxX = minX;
    let maxY = minY;
    let maxZ = minZ;

    for (let index = 1; index < positions.length; index++) {
        const position = positions[index];
        minX = Math.min(minX, position.x);
        minY = Math.min(minY, position.y);
        minZ = Math.min(minZ, position.z);
        maxX = Math.max(maxX, position.x);
        maxY = Math.max(maxY, position.y);
        maxZ = Math.max(maxZ, position.z);
    }

    return { minX, minY, minZ, maxX, maxY, maxZ };
}

function getForward(direction) {
    if (direction === "north") return { x: 0, y: 0, z: -1 };
    if (direction === "south") return { x: 0, y: 0, z: 1 };
    if (direction === "east") return { x: 1, y: 0, z: 0 };
    if (direction === "west") return { x: -1, y: 0, z: 0 };
    return null;
}

function normalizeDirection(direction) {
    return direction === "north"
        || direction === "south"
        || direction === "east"
        || direction === "west"
        ? direction
        : null;
}

function getBlock(dimension, position) {
    try {
        return dimension.getBlock(position);
    } catch {
        return undefined;
    }
}

function positionKey(position) {
    return `${position.x}|${position.y}|${position.z}`;
}

function stableOffset(value) {
    let hash = 0;
    for (let index = 0; index < value.length; index++) {
        hash = (hash * 31 + value.charCodeAt(index)) | 0;
    }
    return Math.abs(hash) % 20;
}
