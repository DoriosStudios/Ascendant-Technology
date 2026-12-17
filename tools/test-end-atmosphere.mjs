import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const read = file => readFileSync(file, "utf8");
const code = read("BP/scripts/features/environment/endAtmosphere.js").replace(/^import .*;$/m, "").replace("export { sample as sampleEndSurface };", "");
const stack = "utilitycraft_at_end_atmosphere";
const remove = "fog @s remove " + stack;
const peaks = "fog @s push utilitycraft:soul_peaks " + stack;
const cliffs = "fog @s push utilitycraft:amber_cliffs " + stack;

function visitor(id, surface) {
    const properties = new Map();
    const player = {
        id, surface, commands: [], particles: [], probes: 0,
        location: { x: 42, y: 88, z: 20 }, isOnGround: true,
        dimension: {
            id: "minecraft:the_end", heightRange: { min: 0, max: 256 },
            getBlock() {},
            getTopmostBlock({ x, z }) {
                player.probes++;
                const typeId = typeof player.surface === "function" ? player.surface(x, z) : player.surface;
                if (typeId) return { typeId, y: 87 };
            },
        },
        getDynamicProperty: key => properties.get(key),
        setDynamicProperty: (key, value) => properties.set(key, value),
        runCommand(command) {
            player.commands.push(command);
            return { successCount: 1 };
        },
        spawnParticle(name, pos) { player.particles.push({ name, pos }); },
    };
    return player;
}

function start(...players) {
    const events = {};
    let run, interval;
    const system = { currentTick: 0, runInterval(fn, ticks) { run = fn; interval = ticks; } };
    const world = { getAllPlayers: () => players, afterEvents: {} };
    for (const key of ["playerLeave", "playerSpawn", "playerDimensionChange"]) {
        world.afterEvents[key] = { subscribe(fn) { events[key] = fn; } };
    }
    runInNewContext(code, { system, world, console });
    return { events, advance(ticks = interval) {
        for (let i = 0; i < ticks; i += interval) {
            system.currentTick += interval;
            run();
        }
    } };
}

test("Each player sees their own terrain without a repeated push or shared particles", () => {
    const a = visitor("cold", "utilitycraft:dark_matter_ice");
    const b = visitor("warm", "utilitycraft:amber_grass");
    const c = visitor("forest-floor", "utilitycraft:corrupted_grass");
    const sim = start(a, b, c);
    sim.advance(100);
    assert.deepEqual(a.commands, [peaks]);
    assert.deepEqual(b.commands, [cliffs]);
    assert.deepEqual(c.commands, ["fog @s push utilitycraft:corrupted_forest " + stack]);
    assert.equal(a.probes, 50);
    assert.equal(a.particles.length, 10);
    assert.ok(a.particles.every(({ name, pos }) => name === "utilitycraft:glacier_wisp" && pos.y === 88.05));
    assert.equal(b.particles.length + c.particles.length, 0);
    a.surface = "utilitycraft:soul_grass";
    sim.advance();
    assert.equal(a.particles.length, 10);
    a.surface = "utilitycraft:amber_shale";
    sim.advance();
    assert.deepEqual(a.commands, [peaks, remove, cliffs]);
});

test("Forest fog follows tall canopies and clears on shared soil", () => {
    const p = visitor("forest", "utilitycraft:corrupted_leaves");
    p.location.y = 68;
    const sim = start(p);
    sim.advance();
    p.location.y = 88;
    p.surface = "utilitycraft:veil_orchid";
    sim.advance();
    p.surface = "utilitycraft:end_sand";
    sim.advance(60);
    assert.deepEqual(p.commands, ["fog @s push utilitycraft:corrupted_forest " + stack, remove]);
    assert.deepEqual(p.particles, []);
});

test("An isolated block or shared material cannot tint the End", () => {
    const p = visitor("edge", (x, z) => x === 42 && z === 20 ? "utilitycraft:dark_matter_ice" : "utilitycraft:duskstone");
    const sim = start(p);
    sim.advance(80);
    assert.deepEqual(p.commands, []);
    assert.deepEqual(p.particles, []);
    p.surface = () => { throw Error("Unloaded"); };
    sim.advance();
    assert.deepEqual(p.commands, []);
});

test("Skybell travel keeps the haze across a gap, with bounded time and distance", () => {
    const p = visitor("flight", "utilitycraft:amber_grass");
    const sim = start(p);
    sim.advance();
    p.isOnGround = false;
    p.surface = undefined;
    sim.advance(190);
    assert.deepEqual(p.commands, [cliffs]);
    sim.advance();
    assert.deepEqual(p.commands, [cliffs, remove]);
    p.surface = "utilitycraft:amber_grass";
    sim.advance();
    p.location.x += 100;
    p.surface = undefined;
    sim.advance();
    assert.deepEqual(p.commands, [cliffs, remove, cliffs, remove]);
});

test("Rejoin, script reload and dimension changes remove only AT fog", () => {
    const p = visitor("return", "utilitycraft:soul_riverbank");
    const sim = start(p);
    sim.advance();
    sim.events.playerLeave({ playerId: p.id });
    sim.events.playerSpawn({ player: p });
    assert.deepEqual(p.commands, [peaks, remove, peaks]);
    const reload = start(p);
    reload.advance();
    assert.deepEqual(p.commands, [peaks, remove, peaks, remove, peaks]);
    p.dimension.id = "minecraft:overworld";
    const probes = p.probes;
    reload.events.playerDimensionChange({ player: p });
    reload.advance(100);
    assert.equal(p.probes, probes);
    assert.equal(p.commands.at(-1), remove);
    assert.equal(p.commands.length, 6);
});

test("Fog stays at the edge of the render distance in air and particle art resolves", () => {
    for (const name of ["soul_peaks", "amber_cliffs", "corrupted_forest", "aetherium_ossuary"]) {
        const fog = JSON.parse(read("RP/fogs/" + name + ".json"))["minecraft:fog_settings"];
        assert.equal(fog.description.identifier, "utilitycraft:" + name);
        assert.deepEqual(Object.keys(fog.distance), ["air"]);
        const air = fog.distance.air;
        assert.equal(air.render_distance_type, "render");
        assert.ok(air.fog_start < air.fog_end);
        assert.ok(air.fog_start >= 0.85);
        assert.equal(air.fog_end, 1);
    }
    const particle = JSON.parse(read("RP/particles/glacier_wisp.json")).particle_effect;
    assert.equal(particle.description.identifier, "utilitycraft:glacier_wisp");
    assert.ok(existsSync("RP/" + particle.description.basic_render_parameters.texture + ".png"));
});

test("The lower Amber ledge remains visible beneath another island", () => {
    const p = visitor("lower", "utilitycraft:amber_grass");
    p.dimension.getTopmostBlock = (_, ceiling) => ({
        typeId: "utilitycraft:amber_grass", y: ceiling < 200 ? 87 : 200,
    });
    start(p).advance();
    assert.deepEqual(p.commands, [cliffs]);
});

const ossuary = "fog @s push utilitycraft:aetherium_ossuary " + stack;
const fragment = "utilitycraft:ossuary_fragment";
const dust = "utilitycraft:ossuary_dust";

test("Ossuary ash gives local dust, never crystal fragments on its own", () => {
    const p = visitor("ash", "utilitycraft:ossuary_ash");
    const sim = start(p);
    sim.advance(100);
    assert.deepEqual(p.commands, [ossuary]);
    assert.equal(p.particles.length, 5);
    assert.ok(p.particles.every(e => e.name === dust && e.pos.y > 87));
    p.surface = "utilitycraft:fossil_bone";
    sim.advance(80);
    assert.equal(p.particles.length, 5);
    p.surface = "utilitycraft:ossuary_nest";
    sim.advance(50);
    p.surface = "utilitycraft:amber_shale";
    sim.advance();
    assert.deepEqual(p.commands, [ossuary, remove, cliffs]);
});

test("The Ossuary needs two matching samples and cannot win a tie with another biome", () => {
    const p = visitor("seam", (x, z) => x === 42 && z === 20 ? "utilitycraft:fossil_crystal_tip" : "utilitycraft:duskstone");
    const sim = start(p);
    sim.advance();
    const mix = ["ossuary_frond", "mineralized_bone", "soul_grass", "soul_grass", "end_sand"];
    p.surface = () => "utilitycraft:" + mix.shift();
    sim.advance();
    assert.deepEqual(p.commands, []);
    assert.deepEqual(p.particles, []);
});

test("A fragment needs a tall continuous crystal and room outside its face, including on cache hits", () => {
    const p = visitor("crystals", "utilitycraft:ossuary_ash");
    let base = 105, wall = false, gap = false;
    p.dimension.getTopmostBlock = ({ x, z }) => {
        p.probes++;
        return x === 42 && z === 20 ? { typeId: "utilitycraft:fossil_crystal_tip", y: 108 }
            : { typeId: "utilitycraft:ossuary_ash", y: 87 };
    };
    p.dimension.getBlock = ({ x, y, z }) => {
        if (x === 42 && z === 20 && y >= base && !(gap && y === 104)) return { typeId: "utilitycraft:fossil_crystal" };
        return { isAir: !wall, above: () => ({ isAir: !wall }) };
    };
    const sim = start(p);
    const emitted = () => p.particles.filter(e => e.name === fragment);
    sim.advance(40);
    assert.equal(emitted().length, 0);
    base = 101;
    sim.advance(60);
    assert.equal(emitted().length, 3);
    assert.ok(emitted().every(({ pos }) => pos.y < 108 && (pos.x !== 42.5 || pos.z !== 20.5)));
    wall = true;
    sim.advance(20);
    wall = false;
    gap = true;
    sim.advance(20);
    assert.equal(emitted().length, 3);
    assert.ok(p.probes <= 14 * 5 + 7 * 6);
    p.dimension.getBlock = () => { throw Error("Unloaded"); };
    sim.advance(20);
    p.dimension.id = "minecraft:overworld";
    sim.events.playerDimensionChange({ player: p });
    assert.deepEqual(p.commands, [ossuary, remove]);
});

test("Ossuary emitters are short, single bursts using the native sprite dimensions", () => {
    for (const name of ["ossuary_fragment", "ossuary_dust"]) {
        const effect = JSON.parse(read("RP/particles/" + name + ".json")).particle_effect;
        assert.equal(effect.description.identifier, "utilitycraft:" + name);
        const png = readFileSync("RP/" + effect.description.basic_render_parameters.texture + ".png");
        const c = effect.components;
        assert.equal(c["minecraft:emitter_rate_instant"].num_particles, 2);
        assert.ok(c["minecraft:emitter_lifetime_once"].active_time <= 0.1);
        const uv = c["minecraft:particle_appearance_billboard"].uv;
        assert.deepEqual(uv.uv_size, [png.readUInt32BE(16), png.readUInt32BE(20)]);
    }
});

test("Barrens signal hot crust and require sustained contact to burn", () => {
    const p = visitor("hot", "utilitycraft:incandescent_crust");
    p.dimension.getBlock = () => ({ typeId: p.surface });
    p.getGameMode = () => "Survival";
    p.getEffect = () => undefined;
    let damage = 0;
    p.applyDamage = n => damage += n;
    const sim = start(p);
    sim.advance(20);
    assert.equal(damage, 0);
    assert.deepEqual(p.commands, ["fog @s push utilitycraft:obsidian_barrens " + stack]);
    assert.equal(p.particles[0].name, "utilitycraft:barrens_ember");
    p.surface = "utilitycraft:vitrified_stone";
    sim.advance(10);
    p.surface = "utilitycraft:incandescent_crust";
    sim.advance(30);
    assert.equal(damage, 1);
    p.getEffect = () => ({});
    sim.advance(40);
    assert.equal(damage, 1);
});
