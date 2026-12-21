import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { distance } from "../BP/scripts/features/mobs/spellTarget.js";

const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));

function arena() {
    const hooks = {}, effects = [], titles = [];
    const afterEvents = new Proxy({}, { get: (_, name) => ({ subscribe(fn) { hooks[name] = fn; } }) });
    let job, camera, marker, hp = 100;
    const system = { afterEvents, runInterval(fn) { job = fn; return 1; }, clearRun() { job = null; } };
    const boss = {
        id: "boss", isValid: true, lookAt() {}, playAnimation() {},
        getHeadLocation: () => ({ x: 0, y: 2, z: 6 }),
        getComponent: () => ({ currentValue: hp }),
        triggerEvent(name) { effects.push(name); }, remove() { this.isValid = false; },
    };
    class Player {
        id = "owner";
        isValid = true;
        dimension = { id: "end", getBlock: p => ({ isAir: p.y >= 0 }), spawnEntity: () => boss };
        location = { x: 0, y: 0, z: 0 };
        camera = { setCamera() { camera = true; }, clear() { camera = false; } };
        onScreenDisplay = { setTitle(t) { titles.push(t.translate); }, setActionBar() {} };
        getRotation() { return { y: 0 }; }
        getHeadLocation() { return this.location; }
        setDynamicProperty(_, value) { marker = value; }
        getDynamicProperty() { return marker; }
        sendMessage() {}
        spawnParticle(key) { effects.push(key); }
        playSound(key) { effects.push(key); }
    }
    const player = new Player();
    runInNewContext(read("BP/scripts/features/mobs/ascentEcho.js").replace(/^import .*;/gm, ""),
        { distance, Player, system, world: { afterEvents }, EasingType: {}, console });
    const command = (message, sourceEntity = player) =>
        hooks.scriptEventReceive({ id: "utilitycraft:ascent", message, sourceEntity });
    command("start");
    return { player, boss, command, effects, hooks, titles, camera: () => camera, active: () => !!job,
        weaken() { hp = 50; }, advance(count) { while (count-- && job) job(); } };
}

test("Intro releases the camera, then three stationary hits end the simulation", () => {
    const a = arena();
    a.advance(59);
    assert.equal(a.camera(), true);
    a.advance(1);
    assert.equal(a.camera(), false);
    assert.ok(a.effects.includes("utilitycraft:begin"));
    a.advance(173);
    assert.ok(a.active());
    a.advance(1);
    assert.equal(a.titles.at(-1), "ascent.echo.defeat");
    assert.equal(a.boss.isValid, false);
    assert.equal(a.active(), false);
});

test("Dodging a locked mark and accelerating recovery at half health", () => {
    const a = arena();
    a.advance(90);
    a.weaken();
    a.player.location = { x: 2, y: 0, z: 0 };
    a.advance(40);
    assert.equal(a.effects.filter(x => x === "utilitycraft:rift_warning").length, 2);
    a.advance(80);
    assert.ok(a.active());
    a.hooks.entityDie({ deadEntity: a.boss });
    assert.equal(a.titles.at(-1), "ascent.echo.victory");
    assert.equal(a.active(), false);
});

test("Only the owner can cancel. Death, disconnect and dimension changes clean up", () => {
    for (const exit of [
        a => a.command("stop"),
        a => a.hooks.entityDie({ deadEntity: a.player }),
        a => a.hooks.playerLeave({ playerId: a.player.id }),
        a => { a.player.dimension.id = "overworld"; a.advance(1); },
    ]) {
        const a = arena();
        a.command("stop", Object.assign(new a.player.constructor(), { id: "other" }));
        assert.ok(a.active());
        exit(a);
        assert.equal(a.camera(), false);
        assert.equal(a.boss.isValid, false);
        assert.equal(a.active(), false);
    }
});

test("End creature events resolve to Ogg audio", () => {
    const entities = json("RP/sounds.json").entity_sounds.entities;
    const defs = json("RP/sounds/sound_definitions.json").sound_definitions;
    for (const file of readdirSync("BP/entities/mobs")) {
        const { description, components } = json("BP/entities/mobs/" + file)["minecraft:entity"];
        if (!description.is_spawnable) continue;
        assert.equal(components["minecraft:ambient_sound_interval"].event_name, "ambient");
        for (const event of ["ambient", "hurt", "death"]) {
            const entry = entities[description.identifier].events[event];
            const id = entry.sound ?? entry;
            assert.ok(defs[id], description.identifier + " " + event);
        }
    }
    for (const [key, def] of Object.entries(defs)) {
        if (!key.startsWith("ascendant.ascent.")) continue;
        for (const path of def.sounds) assert.equal(read("RP/" + path + ".ogg").slice(0, 4), "OggS");
    }
});

test("Each wildlife voice has two independent calls and a hurt clip", () => {
    const entities = json("RP/sounds.json").entity_sounds.entities;
    const defs = json("RP/sounds/sound_definitions.json").sound_definitions;
    const mobs = ["fallen_champion", "rime_colossus", "end_phantom", "shardhart", "hushling",
        "bloomling", "reefling", "riftcaller", "cinderback", "shardling"];
    const clips = new Set();
    for (const mob of mobs) {
        const { ambient, hurt } = entities["utilitycraft:" + mob].events;
        const prefix = "sounds/mob/ascent/" + mob + "_";
        assert.deepEqual(defs[ambient.sound].sounds, [prefix + "ambient1", prefix + "ambient2"]);
        assert.deepEqual(defs[hurt.sound].sounds, [prefix + "hurt"]);
        for (const event of [ambient, hurt]) {
            for (const path of defs[event.sound].sounds) clips.add(readFileSync("RP/" + path + ".ogg", "base64"));
        }
    }
    assert.equal(clips.size, mobs.length * 3);
});
