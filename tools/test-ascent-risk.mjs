import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));
const source = read("BP/scripts/features/mobs/ascentRisk.js").replace(/^import .*;$/m, "");
const type = "utilitycraft:end_phantom";

function scenario(y) {
    let update;
    const hunters = [], events = {}, players = [];
    const dimension = {
        id: "minecraft:the_end",
        heightRange: { min: 0, max: 256 },
        isChunkLoaded: () => true,
        getBlockFromRay(head) { if (head.y >= 256) throw Error("outside world"); },
        getBlock: () => ({ isAir: true }),
        getEntities: ({ type: filter, location: p, maxDistance }) => hunters.filter(({ location: q, id }) =>
            (!filter || filter === id) && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) <= maxDistance),
        spawnEntity: (id, location, options) => hunters.push({ id, location, options }),
    };
    const player = {
        id: "alice", dimension, location: { x: 0, y, z: 0 },
        getHeadLocation() { return { ...this.location, y: this.location.y + 1.6 }; },
        getGameMode: () => "Survival",
        getComponent: () => ({ currentValue: 20 }),
    };
    players.push(player);
    const world = {
        gameRules: { doMobSpawning: true },
        getAllPlayers: () => players,
        getDifficulty: () => "Normal",
        afterEvents: Object.fromEntries(["playerLeave", "playerSpawn", "playerDimensionChange"].map(name =>
            [name, { subscribe(handler) { events[name] = handler; } }])),
    };
    const system = { runInterval(handler, period) { assert.equal(period, 40); update = handler; } };
    const math = Object.create(Math);
    math.random = () => 0.5;
    runInNewContext(source, { system, world, Math: math, Difficulty: { Peaceful: "Peaceful" },
        GameMode: { Survival: "Survival", Adventure: "Adventure" } });
    function wait(seconds) {
        for (let i = 0; i < seconds; i += 2) update();
    }
    return { player, players, hunters, dimension, world, events, wait };
}

for (const [y, delay, limit] of [[120, 60, 1], [160, 36, 2], [200, 22, 3], [225, 14, 4], [250, 14, 4], [256, 14, 4]]) {
    test("Exposure at Y " + y + " respects the shared cap and approach distance", () => {
        const { players, player, hunters, wait } = scenario(y);
        players.push({ ...player, id: "bob", getGameMode: () => "Adventure" });
        wait(delay - 2);
        assert.equal(hunters.length, 0);
        wait(2);
        assert.equal(hunters.length, Math.min(limit, 2));
        wait(delay * limit);
        assert.equal(hunters.length, limit);
        for (const { id, location, options } of hunters) {
            assert.equal(id, type);
            assert.equal(options.initialPersistence, false);
            assert.equal(options.spawnEvent, "utilitycraft:ascent_hunt");
            assert.ok(location.y <= 252);
            assert.ok(location.y >= Math.min(252, y + 15));
            const distance = Math.hypot(location.x, location.z);
            assert.ok(distance > 16 && distance < 26);
        }
    });
}

test("Risk follows the ascent and shelter, descent or a new life clears exposure", () => {
    const { player, hunters, events, wait, dimension } = scenario(120);
    wait(30);
    player.location.y = 225;
    wait(8);
    assert.equal(hunters.length, 1);
    wait(12);
    player.location.y = 119;
    wait(4);
    player.location.y = 225;
    wait(12);
    dimension.getBlockFromRay = (_, dir) => dir.y === 1 ? {} : undefined;
    wait(4);
    dimension.getBlockFromRay = () => undefined;
    for (const event of Object.values(events)) {
        wait(12);
        event({ player, playerId: player.id });
    }
    wait(12);
    assert.equal(hunters.length, 1);
    wait(2);
    assert.equal(hunters.length, 2);
});

test("No hunters in excluded modes, dimensions, unloaded space or blocked approaches", () => {
    for (const change of [
        ({ player }) => player.getGameMode = () => "Creative",
        ({ player }) => player.getGameMode = () => "Spectator",
        ({ player }) => player.getComponent = () => ({ currentValue: 0 }),
        ({ dimension }) => dimension.id = "minecraft:overworld",
        ({ world }) => world.getDifficulty = () => "Peaceful",
        ({ world }) => world.gameRules.doMobSpawning = false,
        ({ dimension }) => dimension.isChunkLoaded = () => false,
        ({ dimension }) => dimension.getBlock = () => undefined,
        ({ dimension }) => dimension.getBlockFromRay = (_, dir) => dir.y !== 1 ? {} : undefined,
        ({ dimension }) => dimension.getEntities = ({ maxDistance }) => maxDistance === 8 ? [{}] : [],
    ]) {
        const env = scenario(230);
        change(env);
        env.wait(100);
        assert.equal(env.hunters.length, 0, String(change));
    }
});

test("Only ascent hunts expire and the flight controller references the rig", () => {
    const entity = json("BP/entities/mobs/end_phantom.json")["minecraft:entity"];
    assert.equal(entity.description.identifier, type);
    assert.ok(entity.components["minecraft:behavior.swoop_attack"]);
    assert.ok(entity.components["minecraft:behavior.circle_around_anchor"]);
    const orbit = entity.components["minecraft:behavior.circle_around_anchor"];
    assert.equal(orbit.height_above_target_range.min + orbit.height_offset_range.min, 13);
    assert.ok(Math.hypot(orbit.radius_range.max, orbit.height_above_target_range.max + orbit.height_offset_range.max) < entity.components["minecraft:follow_range"].value);
    assert.ok(entity.components["minecraft:behavior.hurt_by_target"]);
    assert.equal(entity.components["minecraft:timer"], undefined);
    const group = event => entity.component_groups[entity.events[event].add.component_groups[0]];
    const timer = group("utilitycraft:ascent_hunt")["minecraft:timer"];
    assert.equal(timer.time, 100);
    assert.ok(group(timer.time_down_event.event)["minecraft:instant_despawn"]);
    assert.match(read("BP/scripts/features/index.js"), /import ".\/mobs\/ascentRisk.js"/);
    const client = json("RP/entity/utilitycraft_end_phantom.json")["minecraft:client_entity"].description;
    assert.equal(client.identifier, type);
    const geometry = json("RP/models/entity/utilitycraft_end_phantom.geo.json")["minecraft:geometry"][0];
    assert.equal(geometry.description.identifier, client.geometry.default);
    const png = readFileSync("RP/" + client.textures.default + ".png");
    assert.equal(png.readUInt32BE(16), geometry.description.texture_width);
    assert.equal(png.readUInt32BE(20), geometry.description.texture_height);
    const { animation_controllers } = json("RP/animation_controllers/utilitycraft_end_phantom.animation_controllers.json");
    const { animations } = json("RP/animations/utilitycraft_end_phantom.animation.json");
    const states = animation_controllers[client.animations.action].states;
    assert.equal(client.materials.default, "entity_emissive_alpha");
    assert.equal(animations[client.animations.flight].animation_length, 2.4);
    assert.equal(animations[client.animations.glide].animation_length, 3.2);
    assert.match(states.flight.transitions.find(t => t.glide).glide, /query.state_time >= 4\.8/);
    assert.ok(states.glide.transitions.some(t => t.flight));
    for (const state of [states.flight, states.glide]) assert.ok(state.transitions[0].dive);
    for (const name of ["flight", "glide", "dive"]) {
        const clip = animations[client.animations[states[name].animations[0]]];
        assert.ok(clip.loop);
        for (const bone of Object.keys(clip.bones)) assert.ok(geometry.bones.some(b => b.name === bone));
    }
    for (const locale of json("RP/texts/languages.json")) {
        const lang = read("RP/texts/" + locale + ".lang");
        for (const prefix of ["", "item.spawn_egg."]) {
            assert.equal(lang.split("\n").filter(l => l.startsWith(prefix + "entity." + type + ".name=")).length, 1);
        }
    }
});
