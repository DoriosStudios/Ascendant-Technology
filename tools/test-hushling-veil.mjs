import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = file => JSON.parse(readFileSync(resolve(process.env.AT_RP ?? "RP", file), "utf8"));
const aliases = read("entity/utilitycraft_hushling.json")["minecraft:client_entity"].description.animations;
const clips = read("animations/utilitycraft_hushling.animation.json").animations;
const { states } = read("animation_controllers/utilitycraft_hushling.animation_controllers.json")
    .animation_controllers[aliases.behavior];

test("Hushling holds both hands over its eye after the veil finishes", () => {
    const raise = clips[aliases.veil];
    const hold = clips[aliases.covered];
    assert.equal(raise.loop, false);
    assert.equal(hold.loop, true);
    assert.deepEqual(states.watched.animations, ["veil"]);
    assert.deepEqual(states.watched.transitions.at(-1), { covered: "query.any_animation_finished" });
    assert.deepEqual(states.covered.animations, ["covered"]);
    for (const side of ["left", "right"]) {
        for (const joint of ["arm", "fore", "hand"]) {
            const bone = side + "_" + joint;
            const last = raise.bones[bone].rotation[raise.animation_length].post;
            assert.deepEqual(hold.bones[bone].rotation, last, bone);
            assert.ok(last.some(angle => angle !== 0), bone);
        }
    }
});

test("The veil can be interrupted and stays closed until the last observer leaves", () => {
    const unseen = "!query.property('utilitycraft:watched')";
    const exits = [{ stalking: unseen + " && query.ground_speed > 0.08" }, { idle: unseen }];
    assert.deepEqual(states.watched.transitions.slice(0, -1), exits);
    assert.deepEqual(states.covered.transitions, exits);
    for (const state of ["idle", "stalking", "attacking"]) {
        assert.deepEqual(states[state].transitions[0], { watched: "query.property('utilitycraft:watched')" });
    }
});
