import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));
const bp = json("BP/entities/mobs/rime_colossus.json")["minecraft:entity"];
const rp = json("RP/entity/utilitycraft_rime_colossus.json")["minecraft:client_entity"].description;
const clips = json("RP/animations/utilitycraft_rime_colossus.animation.json").animations;
const groups = bp.component_groups;

test("Rime Colossus spawns alone by End glaciers, hunts Wardens and prioritizes retaliation", () => {
    const { description, conditions: [rule] } = json("BP/spawn_rules/rime_colossus.json")["minecraft:spawn_rules"];
    assert.equal(description.identifier, bp.description.identifier);
    assert.equal(description.population_control, "monster");
    assert.equal(rule["minecraft:biome_filter"].value, "the_end");
    assert.deepEqual(rule["minecraft:spawns_on_block_filter"], ["utilitycraft:soul_riverbank", "utilitycraft:dark_matter_ice"]);
    assert.equal(rule["minecraft:herd"].max_size, 1);
    assert.equal(rule["minecraft:density_limit"].surface, 1);
    const hunt = bp.components["minecraft:behavior.nearest_attackable_target"];
    assert.deepEqual(hunt.entity_types.map(t => t.filters.value), ["warden", "player"]);
    const revenge = bp.components["minecraft:behavior.hurt_by_target"];
    assert.ok(revenge.priority < hunt.priority && !revenge.entity_types);
    for (const { entries } of json("BP/" + bp.components["minecraft:loot"].table).pools) {
        const name = entries[0].name.split(":")[1];
        const dir = name === "enderling_tear" ? "misc" : "ore_related";
        assert.equal(json("BP/items/" + dir + "/" + name + ".json")["minecraft:item"].description.identifier, entries[0].name);
    }
});

test("Fracture interrupts combat once at half health and restores a stronger attack", () => {
    const active = new Set();
    const props = {};
    function trigger(id) {
        const event = bp.events[id];
        for (const g of event.remove?.component_groups ?? []) assert.ok(active.delete(g), g);
        for (const g of event.add.component_groups) {
            assert.ok(groups[g], g);
            active.add(g);
        }
        Object.assign(props, event.set_property);
        return Object.assign({}, ...Array.from(active, g => groups[g]));
    }
    const first = trigger("minecraft:entity_spawned");
    const [sensor] = first["minecraft:environment_sensor"].triggers;
    assert.deepEqual(sensor.filters, { test: "actor_health", subject: "self", operator: "<=",
        value: bp.components["minecraft:health"].max / 2 });
    const transition = trigger(sensor.event);
    assert.equal(transition["minecraft:movement"].value, 0);
    assert.ok(!transition["minecraft:behavior.delayed_attack"]);
    assert.ok(props["utilitycraft:awakening"] && props["utilitycraft:fractured"]);
    const timer = transition["minecraft:timer"];
    assert.equal(timer.time, clips[rp.animations.fracture].animation_length);
    const last = trigger(timer.time_down_event.event);
    assert.ok(!props["utilitycraft:awakening"] && props["utilitycraft:fractured"]);
    assert.ok(!last["minecraft:environment_sensor"]);
    assert.ok(last["minecraft:attack"].damage > first["minecraft:attack"].damage);
    const slam = last["minecraft:behavior.delayed_attack"];
    assert.equal(slam.attack_duration, clips[rp.animations.slam].animation_length);
    const impact = (slam.attack_duration * slam.hit_delay_pct).toFixed(1);
    assert.ok(clips[rp.animations.slam].bones.chest.rotation[impact]);
});

test("Both skins, the rig and each action controller state resolve", () => {
    const geo = json("RP/models/entity/utilitycraft_rime_colossus.geo.json")["minecraft:geometry"][0];
    assert.equal(rp.identifier, bp.description.identifier);
    assert.equal(rp.geometry.default, geo.description.identifier);
    const bones = new Set(geo.bones.map(b => b.name));
    for (const path of Object.values(rp.textures)) {
        const png = readFileSync("RP/" + path + ".png");
        assert.equal(png.readUInt32BE(16), geo.description.texture_width);
        assert.equal(png.readUInt32BE(20), geo.description.texture_height);
    }
    const controller = json("RP/animation_controllers/utilitycraft_rime_colossus.animation_controllers.json")
        .animation_controllers[rp.animations.action];
    assert.ok(controller.states[controller.initial_state]);
    for (const state of Object.values(controller.states)) {
        for (const alias of state.animations) {
            const clip = clips[rp.animations[alias]];
            for (const name in clip.bones) assert.ok(bones.has(name), name);
        }
        for (const next of state.transitions) assert.ok(controller.states[Object.keys(next)[0]]);
    }
});

test("The echo warns only after fracture, misses dodges and stops on death or dimension changes", () => {
    let hit;
    const system = { runTimeout(fn, ticks) { system.fire = fn; system.ticks = ticks; } };
    const world = { afterEvents: { entityHurt: { subscribe(fn) { hit = fn; } } } };
    runInNewContext(read("BP/scripts/features/mobs/rimeColossus.js").replace(/^import .*;/, ""),
        { world, system, EntityDamageCause: { entityAttack: "melee", magic: "magic" } });
    const particle = json("RP/particles/rime_echo.particle.json")["particle_effect"];
    const radius = particle.components["minecraft:emitter_shape_disc"].radius;
    for (const scenario of ["inside", "dodge", "dead", "unloaded", "changed", "no warning"]) {
        system.fire = undefined;
        let warned, damage = 0, fractured = false;
        const dimension = { id: "end", spawnParticle(id) {
            if (scenario === "no warning") throw Error("unloaded");
            warned = id;
        } };
        const source = { typeId: rp.identifier, dimension, isValid: true, getProperty: () => fractured,
            getComponent: () => ({ currentValue: 100 }) };
        const target = { dimension, isValid: true, location: { x: 5, y: 70, z: -2 },
            getComponent: () => ({ currentValue: 50 }), applyDamage(amount, cause) {
                damage += amount;
                assert.equal(cause.damagingEntity, source);
                assert.equal(cause.cause, "magic");
            } };
        const strike = cause => hit({ hurtEntity: target, damageSource: { damagingEntity: source, cause } });
        strike("melee");
        fractured = true;
        strike("magic");
        assert.equal(system.fire, undefined);
        strike("melee");
        if (scenario === "no warning") {
            assert.equal(system.fire, undefined);
            continue;
        }
        assert.equal(warned, particle.description.identifier);
        assert.equal(system.ticks / 20, particle.components["minecraft:particle_lifetime_expression"].max_lifetime);
        target.location = { ...target.location, x: 5 + radius + (scenario === "dodge" ? 0.01 : 0) };
        if (scenario === "dead") source.getComponent = () => ({ currentValue: 0 });
        if (scenario === "unloaded") target.isValid = false;
        if (scenario === "changed") target.dimension = { id: "nether" };
        system.fire();
        assert.equal(damage, scenario === "inside" ? 10 : 0, scenario);
    }
});
