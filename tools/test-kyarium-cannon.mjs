import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveMatrixRecipes, matchMatrixRecipe } from "../BP/scripts/config/recipes/kyariumMatrix.js";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const item = read("BP/items/tools/kyarium/kyarium_cannon.json")["minecraft:item"];
const id = item.description.identifier;

test("The cannon guide covers exactly the required Kyarium Matrix slots", () => {
    const recipes = resolveMatrixRecipes(() => true, true);
    const recipe = recipes.find(r => r.output.typeId === id);
    assert.equal(recipe.grid.length, 81);
    assert.equal(matchMatrixRecipe(recipe.grid, recipes).recipe, recipe);
    const guide = read("RP/ui/kyarium_matrix.json").kyarium_cannon_guide;
    const slots = guide.controls.map(control => {
        const panel = Object.values(control)[0];
        const icon = panel.controls[0]["icon@kyarium_matrix.ghost_icon"];
        const slot = Number(icon.$slot_control.split("_").at(-1));
        assert.deepEqual(panel.offset, [16 * (slot % 9), 16 * Math.floor(slot / 9)]);
        assert.ok(Object.hasOwn(guide, icon.$ingredient + "|default"));
        return slot;
    });
    assert.deepEqual(slots, recipe.grid.flatMap((value, i) => value ? [i] : []));
});

test("Cannon poses and cycle resolve to the held model and match use and cooldown", () => {
    const attach = read("RP/attachables/kyarium_cannon.json")["minecraft:attachable"].description;
    const [geo] = read("RP/models/entity/kyarium_cannon.geo.json")["minecraft:geometry"];
    assert.equal(attach.identifier, id);
    assert.equal(attach.geometry.default, geo.description.identifier);
    const bones = new Set(geo.bones.map(b => b.name));
    for (const b of geo.bones) if (b.parent) assert.ok(bones.has(b.parent));
    const { animations } = read("RP/animations/kyarium_cannon.animation.json");
    const { states } = read("RP/animation_controllers/kyarium_cannon.json").animation_controllers[attach.animations.cycle];
    for (const [key, name] of Object.entries(attach.animations)) {
        if (key === "cycle") continue;
        for (const bone of Object.keys(animations[name].bones)) assert.ok(bones.has(bone), bone);
    }
    const duration = key => animations[attach.animations[states[key].animations[0]]].animation_length;
    assert.equal(duration("charge") + duration("fire"), item.components["minecraft:use_modifiers"].use_duration);
    assert.equal(duration("overheat") + duration("cool"), item.components["minecraft:cooldown"].duration);
});

test("Only first person reverses the barrel relative to the grip", () => {
    const [geo] = read("RP/models/entity/kyarium_cannon.geo.json")["minecraft:geometry"];
    const parents = Object.fromEntries(geo.bones.map(b => [b.name, b.parent]));
    assert.equal(parents.frame, "view_mount");
    assert.equal(parents.view_mount, "grip");
    const { animations } = read("RP/animations/kyarium_cannon.animation.json");
    const mount = animations["animation.at.cannon.first"].bones.view_mount;
    assert.deepEqual(mount.rotation, [0, 180, 0]);
    assert.ok(mount.position[1] < 0);
    for (const [name, animation] of Object.entries(animations)) {
        if (name !== "animation.at.cannon.first") assert.ok(!animation.bones.view_mount);
    }
});

test("The main-hand mount stays visible in third person throughout use", () => {
    const [geo] = read("RP/models/entity/kyarium_cannon.geo.json")["minecraft:geometry"];
    const attach = read("RP/attachables/kyarium_cannon.json")["minecraft:attachable"].description;
    const render = read("RP/render_controllers/kyarium_cannon.json").render_controllers[attach.render_controllers[0]];
    assert.equal(geo.bones.find(b => b.name === "grip").binding, "'rightitem'");
    assert.deepEqual(render.part_visibility, [{ "*": true }]);
    assert.equal(render.geometry, "Geometry.default");
    assert.ok(attach.scripts.animate.some(entry => entry.third === "!c.is_first_person"));
    const { animations } = read("RP/animations/kyarium_cannon.animation.json");
    const grip = animations[attach.animations.third].bones.grip;
    assert.ok(grip.scale > 0);
    // Bedrock offsets bound items by -24 along the local Y axis before posing the arm.
    assert.deepEqual(grip.position, [0, 24, 0]);
    assert.match(grip.rotation[0], /main_hand_item_use_duration/);
});
