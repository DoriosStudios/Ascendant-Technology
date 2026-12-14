import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const script = readFileSync("BP/scripts/features/environment/repairSoulPeaks.js", "utf8")
    .replace(/^import .*;$/gm, "").replace("export function*", "function*");

function world(x = 4288, z = 1152) {
    const writes = [], messages = [], players = [], obstacles = [], loaded = new Map();
    let command;
    class BlockVolume {
        constructor(from, to) { this.from = from; this.to = to; }
    }
    runInNewContext(script, {
        BlockVolume, registry: { customCommand(definition) { command = definition; } },
        system: { runJob(job) { for (const _ of job) { /* exhaust the generator */ } } },
        console,
    });
    function chunk(dx, dz, count) { loaded.set([x + dx * 16, z + dz * 16].join(), count); }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) chunk(i, j, 256);
    chunk(0, 0, 0);
    const dimension = {
        id: "minecraft:the_end",
        isChunkLoaded: p => loaded.has([p.x,p.z].join()),
        getPlayers: () => players,
        getBlock: p => p,
        getBlocks({from, to}, filter) {
            const key = [from.x, from.z].join();
            return {
                getCapacity: () => loaded.get(key),
                getBlockLocationIterator: () => obstacles.filter(p =>
                    p.x >= from.x && p.x <= to.x && p.z >= from.z && p.z <= to.z &&
                    (filter.includeTypes?.includes(p.typeId) || (filter.excludeTypes && !filter.excludeTypes.includes(p.typeId)))),
            };
        },
        placeFeature(id, p) {
            writes.push({id, ...p});
            const key = [Math.floor(p.x/16)*16, Math.floor(p.z/16)*16].join();
            loaded.set(key, loaded.get(key) + 1);
        },
    };
    const player = { isValid: true, dimension, typeId: "minecraft:player", location: {x,y:150,z},
        sendMessage: text => messages.push(text) };
    const run = mode => command.callback({ sourceEntity: player }, mode);
    return { x, z, command, run, dimension, players, writes, obstacles, messages, loaded, chunk };
}

test("Peak repair is manual, operator-only and idempotent in both coordinate signs", () => {
    for (const [x,z] of [[4288,1152], [-1920,128]]) {
        const w = world(x,z);
        assert.equal(w.command.permissionLevel, "admin");
        assert.ok(w.command.cheatsRequired);
        w.run("scan");
        assert.match(w.messages[0], /Found 1/);
        assert.equal(w.writes.length, 0);
        w.run("apply");
        w.run("apply");
        assert.equal(w.writes.length, 256);
        for (const p of w.writes) {
            assert.equal(p.id, "utilitycraft:soul_peaks_column");
            assert.ok(p.x >= x && p.x < x + 16 && p.z >= z && p.z < z + 16);
            assert.equal(p.y, 130);
        }
    }
});

test("Only enclosed gaps are eligible, including two neighboring missing chunks", () => {
    const w = world();
    for (let dz = -1; dz <= 1; dz++) w.chunk(2, dz, 256);
    w.chunk(1, 0, 0);
    w.run("apply");
    assert.equal(w.writes.length, 512);
    const edge = world();
    edge.chunk(1, 0, 0);
    edge.chunk(0, 1, 0);
    edge.run("apply");
    assert.equal(edge.writes.length, 0);
});

test("Existing cover, buildings, occupants, unloaded borders and unrelated regions block repair", () => {
    for (const scenario of ["building", "player", "border", "surface", "dimension", "central", "forest"]) {
        const w = scenario === "central" ? world(1152,128) : scenario === "forest" ? world(1920,128) : world();
        if (scenario === "building") w.obstacles.push({x:w.x,y:78,z:w.z,typeId:"minecraft:planks"});
        if (scenario === "player") w.players.push({location:{x:w.x,y:84,z:w.z}});
        if (scenario === "border") w.loaded.delete([w.x+16,w.z+16].join());
        if (scenario === "surface") w.chunk(0,0,1);
        if (scenario === "dimension") w.dimension.id = "minecraft:overworld";
        w.run("apply");
        assert.equal(w.writes.length, 0, scenario);
    }
});

test("City clearance respects low rooms and bridges across a chunk boundary", () => {
    const w = world();
    w.obstacles.push({x:w.x-1,y:90,z:w.z,typeId:"minecraft:purpur_block"},
        {x:w.x+15,y:65,z:w.z+15,typeId:"minecraft:chest"});
    w.run("apply");
    assert.equal(w.writes.find(p => p.x === w.x && p.z === w.z).y, 84);
    assert.ok(!w.writes.some(p => p.x >= w.x+11 && p.z >= w.z+11));
    assert.equal(w.writes.length, 256-25);
});
