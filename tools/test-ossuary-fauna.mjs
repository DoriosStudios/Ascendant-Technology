import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import * as targeting from "../BP/scripts/features/mobs/spellTarget.js";

const text = path => readFileSync(path, "utf8");
const read = path => JSON.parse(text(path));
const hostiles = ["marrowsworn", "prism_flare", "geode_caller"];
const neutral = ["duskback", "shardhart"];
const fauna = [...hostiles, ...neutral, "shardling"];
const helpers = ["prism_fall", "prism_bolt"];
const entity = id => read("BP/entities/mobs/" + id + ".json")["minecraft:entity"];
const uc = id => "utilitycraft:" + id;

test("Only hostiles hunt players and the six spawn rules target Ossuary surfaces", () => {
    for (const id of fauna) {
        const { description, components } = entity(id);
        const { description: spawn, conditions } = read("BP/spawn_rules/" + id + ".json")["minecraft:spawn_rules"];
        assert.equal(spawn.identifier, description.identifier);
        const hostile = hostiles.includes(id);
        assert.equal(spawn.population_control, hostile ? "monster" : "animal");
        for (const condition of conditions) {
            assert.equal(condition["minecraft:biome_filter"].value, "the_end");
            const floor = condition["minecraft:spawns_on_block_filter"];
            assert.ok(floor.includes(uc("ossuary_ash")));
            assert.ok(floor.every(value => /^utilitycraft:(ossuary_ash|fossil_bone|mineralized_bone|fossil_crystal(_tip)?)$/.test(value)));
            assert.equal(condition["minecraft:difficulty_filter"]?.min, hostile ? "easy" : undefined);
        }
        const hunt = components["minecraft:behavior.nearest_attackable_target"];
        const revenge = components["minecraft:behavior.hurt_by_target"];
        assert.equal(Boolean(hunt), hostile);
        assert.equal(Boolean(revenge), id !== "shardling");
        assert.equal(revenge?.entity_types, undefined);
        if (hunt) {
            assert.ok(revenge.priority < hunt.priority);
            assert.deepEqual(hunt.entity_types.map(t => t.filters.value), ["player"]);
        }
        if (id !== "shardling") assert.ok(read("BP/" + components["minecraft:loot"].table).pools.length);
    }
});

test("The Shardling trades wild temptation and distance despawn for a persistent bond", () => {
    const { events, component_groups: groups } = entity("shardling");
    const wild = groups[events["minecraft:entity_spawned"].add.component_groups[0]];
    const tame = wild["minecraft:tameable"];
    assert.deepEqual(tame.tame_items, [uc("aetherium_shard")]);
    assert.deepEqual(wild["minecraft:behavior.tempt"].items, tame.tame_items);
    const bond = events[tame.tame_event.event];
    assert.deepEqual(bond.remove.component_groups, [uc("wild")]);
    const pet = groups[bond.add.component_groups[0]];
    for (const key of ["is_tamed", "persistent", "sittable", "behavior.follow_owner", "behavior.stay_while_sitting"]) {
        assert.ok(pet["minecraft:" + key], key);
    }
    assert.equal(pet["minecraft:healable"].items[0].item, tame.tame_items[0]);
});

test("Each client rig resolves its textures, controller states, motion tracks and localized names", () => {
    const langs = read("RP/texts/languages.json").map(lang => text("RP/texts/" + lang + ".lang"));
    for (const id of [...fauna, ...helpers]) {
        const file = "utilitycraft_" + id;
        const client = read("RP/entity/" + file + ".json")["minecraft:client_entity"].description;
        const { description, bones } = read("RP/models/entity/" + file + ".geo.json")["minecraft:geometry"][0];
        assert.equal(client.identifier, entity(id).description.identifier);
        assert.equal(client.geometry.default, description.identifier);
        const texture = readFileSync("RP/" + client.textures.default + ".png");
        assert.equal(texture.readUInt32BE(16), description.texture_width);
        assert.equal(texture.readUInt32BE(20), description.texture_height);
        const clips = read("RP/animations/" + file + ".animation.json").animations;
        for (const lang of langs) {
            assert.ok(lang.includes("entity." + uc(id) + ".name="));
            if (fauna.includes(id)) assert.ok(lang.includes("item.spawn_egg.entity." + uc(id) + ".name="));
        }
        for (const [key, name] of Object.entries(client.animations)) {
            if (key === "action") {
                const { initial_state, states } = read("RP/animation_controllers/" + file + ".animation_controllers.json").animation_controllers[name];
                assert.ok(states[initial_state]);
                for (const state of Object.values(states)) {
                    for (const alias of state.animations) assert.ok(clips[client.animations[alias]], alias);
                    for (const to of state.transitions) assert.ok(states[Object.keys(to)[0]]);
                }
            } else {
                for (const bone of Object.keys(clips[name].bones)) assert.ok(bones.some(b => b.name === bone), bone);
            }
        }
    }
});

test("Prism Flare fires three nonexplosive bolts that expire", () => {
    const c = entity("prism_flare").components;
    assert.equal(c["minecraft:behavior.ranged_attack"].burst_shots, 3);
    assert.equal(c["minecraft:shooter"].def, uc("prism_bolt"));
    const bolt = entity("prism_bolt");
    const impact = bolt.components["minecraft:projectile"].on_hit;
    assert.equal(impact.remove_on_hit, undefined);
    assert.equal(impact.impact_damage.damage, 5);
    assert.equal(impact.explode, undefined);
    assert.ok(bolt.components["minecraft:timer"].time <= 6);
    assert.ok(!bolt.description.is_spawnable);
});

test("Crystal fall warns, locks its impact point, and only hurts a visible, undodged target", () => {
    const callbacks = {}, timers = new Map(), hits = [], marks = [];
    const world = { afterEvents: new Proxy({}, { get: (_, k) => ({ subscribe(fn) { callbacks[k] = fn; } }) }) };
    const system = { runTimeout(fn, ticks) { timers.set(ticks, fn); } };
    runInNewContext(text("BP/scripts/features/mobs/geodeCaller.js").replace(/^import .*;/gm, ""), {
        ...targeting,
        system, world, EntityDamageCause: { magic: "magic" },
    });
    const dimension = {
        id: "minecraft:the_end", getBlockFromRay() {}, spawnParticle() {},
        spawnEntity(id, p) { marks.push([id, p.x]); return { isValid: true }; },
    };
    const actor = (typeId, x) => ({
        typeId, dimension, id: typeId, isValid: true, location: { x, y: 72, z: 0 },
        lookAt() {}, getGameMode: () => "survival", getProperty: () => false, getHeadLocation() { return this.location; },
        getComponent: () => ({ currentValue: 20 }), triggerEvent() {}, addEffect() {},
        applyDamage(n, source) { hits.push([this.typeId, n, source.damagingEntity.id]); return true; },
    });
    const caster = actor(uc("geode_caller"), 0), mob = actor("minecraft:cow", 8);
    const retaliate = () => callbacks.entityHurt({ hurtEntity: caster, damageSource: { damagingEntity: mob } });
    retaliate();
    timers.get(11)();
    mob.location = { ...mob.location, x: 11 };
    timers.get(24)();
    assert.deepEqual(marks, [[uc("prism_fall"), 8]]);
    assert.deepEqual(hits, []);
    timers.get(76)();
    retaliate();
    timers.get(11)();
    timers.get(24)();
    assert.deepEqual(hits, [["minecraft:cow", 11, caster.id]]);
    timers.get(76)();
    mob.isValid = false;
    const player = actor("minecraft:player", 29);
    dimension.getPlayers = () => [player];
    callbacks.dataDrivenEntityTrigger({ entity: caster });
    timers.get(11)();
    assert.deepEqual(marks.at(-1), [uc("prism_fall"), 29]);
    dimension.getBlockFromRay = () => ({});
    timers.get(24)();
    assert.equal(hits.length, 1);
});

test("Geode Caller restores its looping search timer after casting", () => {
    const { component_groups: groups, events } = entity("geode_caller");
    const waiting = events["minecraft:entity_spawned"].add.component_groups;
    const casting = events[uc("invoke_crystal")];
    assert.deepEqual(casting.remove.component_groups, [...waiting, uc("cornered")]);
    const melee = "minecraft:behavior.delayed_attack";
    assert.ok(groups[uc("cornered")][melee]);
    assert.ok(!groups[waiting[0]][melee] && !groups[uc("casting")][melee]);
    assert.ok(groups[waiting[0]]["minecraft:behavior.avoid_mob_type"]);
    const windup = groups[casting.add.component_groups[0]]["minecraft:timer"];
    const release = events[windup.time_down_event.event];
    assert.equal(release.set_property[uc("casting")], false);
    assert.deepEqual(release.add.component_groups, waiting);
    const timer = groups[waiting[0]]["minecraft:timer"];
    assert.ok(timer.looping);
    assert.equal(timer.time_down_event.event, uc("seek_crystal_target"));
});

test("Only healthy bonded adults breed and the offspring must grow before breeding", () => {
    const { component_groups: groups, events } = entity("shardling");
    const active = new Set();
    const apply = event => {
        const { remove, add } = events[event];
        for (const group of remove?.component_groups ?? []) active.delete(group);
        for (const group of add.component_groups) active.add(group);
        return Object.assign({}, ...Array.from(active, group => groups[group]));
    };
    const wild = apply("minecraft:entity_spawned");
    assert.equal(wild["minecraft:breedable"], undefined);
    const pet = apply(wild["minecraft:tameable"].tame_event.event);
    const breed = pet["minecraft:breedable"];
    assert.ok(breed.require_tame && breed.require_full_health);
    assert.deepEqual(breed.breed_items, [uc("aetherium_shard")]);
    assert.ok(pet["minecraft:behavior.breed"].priority < pet["minecraft:behavior.follow_owner"].priority);
    // In 1.26 the entity key defaults to same-species offspring and minecraft:entity_born.
    assert.deepEqual(breed.breeds_with, { [uc("shardling")]: {} });
    active.clear();
    const baby = apply("minecraft:entity_born");
    assert.ok(baby["minecraft:is_baby"] && baby["minecraft:is_tamed"] && baby["minecraft:persistent"]);
    assert.equal(baby["minecraft:breedable"], undefined);
    assert.deepEqual(baby["minecraft:ageable"].feed_items, breed.breed_items);
    assert.deepEqual(apply(baby["minecraft:ageable"].grow_up.event), pet);
});
