import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as targeting from "../BP/scripts/features/mobs/spellTarget.js";

const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));

function arena(name) {
    const hooks = {}, jobs = new Map(), particles = [], players = [], events = [];
    const world = { afterEvents: new Proxy({}, { get: (_, key) => ({ subscribe(f) { hooks[key] = f; } }) }) };
    const system = { runTimeout(f, delay) { jobs.set(delay, f); } };
    runInNewContext(read("BP/scripts/features/mobs/" + name + ".js").replace(/^import .*;/gm, ""),
        { ...targeting, world, system, EntityDamageCause: { magic: "magic" } });
    const dimension = {
        id: "end", getPlayers: () => players, getBlock: () => ({ isAir: true }),
        spawnParticle(key, p) { particles.push([key, p]); },
        getBlockFromRay(_, dir) {
            if (dir.y === -1) return { block: { typeId: "minecraft:end_stone", y: 64 } };
        },
    };
    const actor = (typeId, x, mode = "survival") => ({
        typeId, id: typeId + x, location: { x, y: 65, z: 0 }, isValid: true, dimension,
        getComponent: () => ({ currentValue: 20 }), getGameMode: () => mode,
        getHeadLocation() { return { ...this.location, y: 66.5 }; },
        lookAt() {}, getProperty: () => false, triggerEvent(id) { events.push(id); },
    });
    return { jobs, players, events, hooks, dimension, particles, actor };
}

test("Pursuit telegraphs both ends and rechecks footing, cover and target before blinking", () => {
    for (const scenario of ["clear", "void", "blocked", "cover", "lost", "creative", "dodge"]) {
        const a = arena("riftcallerDefense");
        const mage = a.actor("utilitycraft:riftcaller", 0);
        const player = a.actor("minecraft:player", 24);
        a.players.push(a.actor("minecraft:player", 1, "spectator"), player);
        const calls = [];
        mage.tryTeleport = (pos, options) => { calls.push([pos, options]); return true; };
        const hunt = () => a.hooks.dataDrivenEntityTrigger({ entity: mage, eventId: "utilitycraft:hunt" });
        hunt();
        assert.equal(a.particles.length, 2);
        assert.ok(a.particles.every(([key]) => key === "utilitycraft:rift_gate"));
        assert.equal(calls.length, 0);
        if (scenario === "void") a.dimension.getBlockFromRay = () => undefined;
        if (scenario === "blocked") a.dimension.getBlock = () => ({ isAir: false });
        if (scenario === "cover") a.dimension.getBlockFromRay = () => ({});
        if (scenario === "lost") player.isValid = false;
        if (scenario === "creative") player.getGameMode = () => "creative";
        if (scenario === "dodge") player.location.x = 7;
        a.jobs.get(9)();
        assert.equal(calls.length, scenario === "clear" ? 1 : 0, scenario);
        if (calls.length) {
            assert.deepEqual(calls[0][0], a.particles[0][1]);
            assert.equal(calls[0][1].checkForBlocks, true);
            hunt();
            assert.deepEqual(a.events, ["utilitycraft:cast_seal"]);
        }
    }
});

test("The Herald can lift without being hit and the Geode Caller only brawls when cornered", () => {
    const a = arena("riftcallerDefense");
    const mage = a.actor("utilitycraft:riftcaller", 0);
    a.players.push(a.actor("minecraft:player", 3));
    const hunt = () => a.hooks.dataDrivenEntityTrigger({ entity: mage, eventId: "utilitycraft:hunt" });
    hunt();
    hunt();
    assert.deepEqual(a.events, ["utilitycraft:invoke"]);
    const b = arena("geodeCaller");
    const entity = b.actor("utilitycraft:geode_caller", 0);
    b.players.push(b.actor("minecraft:player", 30));
    const seek = () => b.hooks.dataDrivenEntityTrigger({ entity });
    seek();
    seek();
    assert.deepEqual(b.events, ["utilitycraft:invoke_crystal"]);
    b.players[0].location.x = 2;
    seek();
    assert.equal(b.events.at(-1), "utilitycraft:close_defense");
    entity.getProperty = k => k === "utilitycraft:cornered";
    b.players[0].location.x = 7;
    seek();
    assert.equal(b.events.at(-1), "utilitycraft:keep_distance");
});

test("Only prism bolts shatter at block and entity impacts, including already removed projectiles", () => {
    const a = arena("prismBolt");
    let removed = 0;
    for (const [hook, isValid] of [[a.hooks.projectileHitEntity, true], [a.hooks.projectileHitBlock, false]]) {
        for (const typeId of ["minecraft:arrow", "utilitycraft:prism_bolt"]) {
            const projectile = { typeId, isValid, remove() { removed++; } };
            hook({ projectile, dimension: a.dimension, location: { x: 0, y: 5, z: 2 } });
        }
    }
    assert.equal(removed, 1);
    assert.deepEqual(a.particles.map(([id]) => id), ["utilitycraft:prism_shatter", "utilitycraft:prism_shatter"]);
});

test("Spell particle aliases and impact textures resolve in the resource pack", () => {
    const bolt = json("RP/entity/utilitycraft_prism_bolt.json")["minecraft:client_entity"].description;
    const pulse = json("RP/animations/utilitycraft_prism_bolt.animation.json").animations[bolt.animations.pulse];
    assert.equal(bolt.particle_effects[pulse.particle_effects["0.0"].effect], "utilitycraft:prism_trail");
    for (const id of ["prism_trail", "prism_focus", "prism_shatter", "prism_warning", "rift_gate",
        "rift_sparks", "rift_edict", "rift_focus", "rift_warning", "rime_sweep", "rime_rift", "rime_guard",
        "rime_echo", "rime_burst", "rime_shock", "rime_slash", "rime_spike"]) {
        const { description } = json("RP/particles/" + id + ".particle.json").particle_effect;
        assert.equal(description.identifier, "utilitycraft:" + id);
        assert.ok(existsSync("RP/" + description.basic_render_parameters.texture + ".png"));
    }
});
