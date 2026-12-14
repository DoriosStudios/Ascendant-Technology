import { world } from "@minecraft/server";

const ground = new Set(["amber_grass", "amber_shale", "banded_shale", "duskstone", "sunamber_ore", "end_sand"]
    .map(id => "utilitycraft:" + id));
const clear = block => block?.isAir || block?.typeId === "utilitycraft:amber_tuft" || block?.typeId === "utilitycraft:sunbell";

// Sample the inner ring and four exits once. A one-block step is still walkable.
function hasFooting(dimension, x, y, z) {
    for (const floor of [y + 1, y, y - 1]) {
        if (!ground.has(dimension.getBlock({ x, y: floor, z })?.typeId)) continue;
        return clear(dimension.getBlock({ x, y: floor + 1, z }))
            && clear(dimension.getBlock({ x, y: floor + 2, z }))
            && clear(dimension.getBlock({ x, y: floor + 3, z }));
    }
    return false;
}

function onTerrace(dimension, position) {
    const x = Math.floor(position.x), y = Math.floor(position.y) - 1, z = Math.floor(position.z);
    let exits = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!hasFooting(dimension, x + dx, y, z + dz)
            || !hasFooting(dimension, x + dx - dz, y, z + dz + dx)) return false;
        if (hasFooting(dimension, x + dx * 2, y, z + dz * 2)) exits++;
    }
    return exits >= 2;
}

// Only the natural herd triggers this event. Eggs, summons and reloads bypass it.
world.afterEvents.dataDrivenEntityTrigger.subscribe(({ entity }) => {
    if (!entity.isValid || entity.typeId !== "utilitycraft:riftcaller") return;
    let suitable = false;
    try {
        suitable = onTerrace(entity.dimension, entity.location);
    } catch {
        // A sample can cross into an unloaded chunk. Skip the spawn without loading it.
    }
    if (!suitable && entity.isValid) entity.remove();
}, { eventTypes: ["utilitycraft:riftcaller_natural_spawn"] });
