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

test("Bloomling cues follow temptation, interaction and the flower timer", () => {
    const { components, component_groups } = entity("bloomling");
    checkVoice("bloomling", {
        notice: components["minecraft:behavior.tempt"].on_tempt_start,
        open: components["minecraft:interact"].interactions[0].on_interact,
        close: component_groups["utilitycraft:flower_open"]["minecraft:timer"].time_down_event,
    });
});
