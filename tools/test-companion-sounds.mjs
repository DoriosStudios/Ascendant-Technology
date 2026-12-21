import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const json = path => JSON.parse(readFileSync(path, "utf8"));
const entity = name => json("BP/entities/mobs/" + name + ".json")["minecraft:entity"];
const entities = json("RP/sounds.json").entity_sounds.entities;
const definitions = json("RP/sounds/sound_definitions.json").sound_definitions;

function checkVoice(mob, triggers) {
    const { events } = entity(mob);
    const sounds = entities["utilitycraft:" + mob].events;
    const clips = new Set();
    for (const [action, trigger] of Object.entries(triggers)) {
        const name = typeof trigger === "string" ? trigger : trigger.event;
        const event = events[name].play_sound.sound;
        const { sound } = sounds[event];
        assert.equal(sound, "ascendant.ascent." + mob + "_" + action);
        const { category, sounds: paths } = definitions[sound];
        assert.equal(category, "neutral");
        assert.equal(paths.length, 2);
        for (const path of paths) {
            const data = readFileSync("RP/" + path + ".ogg");
            assert.equal(data.toString("ascii", 0, 4), "OggS");
            clips.add(data.toString("base64"));
        }
    }
    assert.equal(clips.size, 2 * Object.keys(triggers).length);
}

test("Shardling cues follow the wild, bonded and baby states", () => {
    const groups = entity("shardling").component_groups;
    const wild = groups["utilitycraft:wild"];
    const sit = groups["utilitycraft:bonded"]["minecraft:sittable"];
    checkVoice("shardling", {
        notice: wild["minecraft:behavior.tempt"].on_tempt_start,
        bond: wild["minecraft:tameable"].tame_event,
        sit: sit.sit_event,
        stand: sit.stand_event,
        born: "minecraft:entity_born",
        grow: groups["utilitycraft:baby"]["minecraft:ageable"].grow_up,
    });
});

test("Bloomling reacts to a tear and plays each flower cue once on the animation", () => {
    const { components, component_groups, events } = entity("bloomling");
    checkVoice("bloomling", { notice: components["minecraft:behavior.tempt"].on_tempt_start });
    const client = json("RP/entity/utilitycraft_bloomling.json")["minecraft:client_entity"].description;
    const bloom = json("RP/animations/utilitycraft_bloomling.animation.json").animations[client.animations.bloom];
    const timer = component_groups["utilitycraft:flower_open"]["minecraft:timer"];
    assert.equal(timer.time, bloom.animation_length);
    const open = components["minecraft:interact"].interactions[0].on_interact.event;
    assert.equal(events[open].play_sound, undefined);
    assert.equal(events[timer.time_down_event.event].play_sound, undefined);
    const timeline = bloom.sound_effects;
    assert.deepEqual(Object.keys(timeline), ["0.0", "4.44"]);
    assert.ok(bloom.bones.petal_1.rotation["4.44"]);
    for (const [time, action] of [["0.0", "open"], ["4.44", "close"]]) {
        const sound = client.sound_effects[timeline[time].effect];
        assert.equal(sound, "ascendant.ascent.bloomling_" + action);
        const paths = definitions[sound].sounds;
        assert.equal(paths.length, 2);
        assert.notDeepEqual(...paths.map(path => readFileSync("RP/" + path + ".ogg")));
    }
});

test("Both companions have dedicated death sounds", () => {
    for (const mob of ["bloomling", "shardling"]) {
        const id = entities["utilitycraft:" + mob].events.death;
        assert.deepEqual(definitions[id].sounds, ["sounds/mob/ascent/" + mob + "_death"]);
    }
});
