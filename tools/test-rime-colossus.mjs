import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as targeting from "../BP/scripts/features/mobs/spellTarget.js";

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
        for (const g of event.remove?.component_groups ?? []) {
            assert.ok(groups[g], g);
            active.delete(g); // Fracture clears all mutually exclusive wind-ups.
        }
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
    assert.deepEqual([...active], ["utilitycraft:breaking"]);
    assert.equal(transition["minecraft:movement"].value, 0);
    assert.ok(!transition["minecraft:behavior.delayed_attack"]);
    assert.ok(props["utilitycraft:awakening"] && props["utilitycraft:fractured"]);
    const timer = transition["minecraft:timer"];
    assert.equal(timer.time, clips[rp.animations.fracture].animation_length);
    const last = trigger(timer.time_down_event.event);
    assert.ok(!props["utilitycraft:awakening"] && props["utilitycraft:fractured"]);
    assert.ok(!last["minecraft:environment_sensor"]);
    assert.ok(last["minecraft:attack"].damage > first["minecraft:attack"].damage);
    const attack = "minecraft:behavior.delayed_attack";
    assert.ok(last[attack].attack_duration < first[attack].attack_duration);
    for (const [phase, alias] of [[first, "slam"], [last, "crush"]]) {
        const clip = clips[rp.animations[alias]];
        const hit = phase[attack];
        assert.equal(hit.attack_duration, clip.animation_length);
        const impact = hit.attack_duration * hit.hit_delay_pct;
        assert.ok(Object.keys(clip.bones.chest.rotation).some(t => Math.abs(Number(t) - impact) < 0.001));
    }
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
    const system = { runTimeout(fn, ticks) {
        if (ticks === 12 || ticks === 14) return; // The combo follow-up has a separate test.
        system.fire = fn;
        system.ticks = ticks;
    } };
    const world = { afterEvents: { dataDrivenEntityTrigger: { subscribe() {} }, entityHurt: { subscribe(fn) { hit = fn; } } } };
    runInNewContext(read("BP/scripts/features/mobs/rimeColossus.js").replace(/^import .*;/gm, ""),
        { ...targeting, world, system, EntityDamageCause: { entityAttack: "melee", magic: "magic" } });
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
        assert.equal(damage, scenario === "inside" ? 12 : 0, scenario);
    }
});

function arena(range, fractured = false) {
    const queue = [], marks = [], damage = [], effects = [], pushes = [], events = [], players = [];
    let survey, hit, blocked = false, missing = false;
    const world = { afterEvents: { dataDrivenEntityTrigger: { subscribe(fn) { survey = fn; } }, entityHurt: { subscribe(fn) { hit = fn; } } } };
    const system = { runTimeout(fn, ticks) { queue.push({ fn, ticks }); } };
    runInNewContext(read("BP/scripts/features/mobs/rimeColossus.js").replace(/^import .*;/gm, ""),
        { ...targeting, world, system, EntityDamageCause: { entityAttack: "melee", magic: "magic" } });
    const dimension = {
        id: "end", getPlayers: () => players, getEntities: () => [], getBlockFromRay() { return blocked; },
        spawnParticle(id, p) { if (missing) throw Error("unloaded"); marks.push({ id, p }); },
    };
    function actor(id, z) {
        const props = { "utilitycraft:fractured": fractured, "utilitycraft:technique": 0 };
        return {
            id, dimension, typeId: id, isValid: true, location: { x: 0, y: 70, z }, props,
            getHeadLocation() { return this.location; },
            getProperty: k => props[k], getDynamicProperty: k => props[k],
            setDynamicProperty(k, v) { props[k] = v; },
            getComponent: () => ({ currentValue: 100 }),
            setRotation(v) { this.yaw = v.y; },
            triggerEvent(id) {
                events.push(id);
                const event = bp.events[id];
                for (const step of event.sequence ?? [event]) Object.assign(props, step.set_property);
            },
            applyDamage(amount, options) {
                assert.equal(options.damagingEntity, boss);
                assert.equal(options.cause, "magic");
                damage.push(amount);
                return true;
            },
            applyKnockback(force, y) { pushes.push([force, y]); },
            addEffect(type, duration) { effects.push([type, duration]); },
        };
    }
    const boss = actor(rp.identifier, 0), opponent = actor("minecraft:warden", range);
    return {
        boss, opponent, queue, marks, damage, effects, pushes, events, players, actor,
        survey() { survey({ entity: boss }); },
        strike(source = opponent) {
            hit({ hurtEntity: source === boss ? opponent : boss, damageSource: { damagingEntity: source, cause: "melee" } });
        },
        tick(ticks) {
            const index = queue.findIndex(task => task.ticks === ticks);
            assert.notEqual(index, -1, "expected a callback at " + ticks);
            queue.splice(index, 1)[0].fn();
        },
        wall() { blocked = true; }, unload() { missing = true; },
    };
}

test("Special attacks warn until contact, stop melee, recover and yield to fracture", () => {
    const ctrl = json("RP/animation_controllers/utilitycraft_rime_colossus.animation_controllers.json")
        .animation_controllers[rp.animations.action];
    const expected = ["idle", "walk", "rage", "rush", "slam", "crush", "fracture", "guard", "sweep", "rift"];
    assert.deepEqual(new Set(Object.keys(ctrl.states)), new Set(expected));
    const technique = "utilitycraft:technique";
    assert.equal(bp.description.properties[technique].client_sync, true);
    for (const [name, range, time] of [["guard", 2, 1.1], ["sweep", 2, 0.75], ["rift", 12, 1]]) {
        const a = arena(range);
        if (name === "sweep") a.boss.setDynamicProperty("utilitycraft:last_guard", true);
        a.strike();
        a.strike();
        assert.deepEqual(a.events, ["utilitycraft:" + name]);
        const event = bp.events[a.events[0]];
        assert.deepEqual(event.remove.component_groups, ["utilitycraft:combat", "utilitycraft:frenzy"]);
        const timer = groups[event.add.component_groups[0]]["minecraft:timer"];
        assert.equal(timer.time, clips[rp.animations[name]].animation_length);
        assert.ok(Object.keys(clips[rp.animations[name]].bones.chest.rotation).map(Number).includes(time));
        assert.ok(ctrl.states.walk.transitions.some(t => t[name]?.endsWith("== " + event.set_property[technique])));
        const particle = json("RP/particles/rime_" + name + ".particle.json")["particle_effect"];
        assert.ok(a.marks.length && a.marks.every(m => m.id === particle.description.identifier));
        assert.equal(particle.components["minecraft:particle_lifetime_expression"].max_lifetime, time);
        assert.deepEqual(a.damage, []);
        a.tick(time * 20);
        assert.equal(a.damage.length, 1);
        const recovery = bp.events[timer.time_down_event.event];
        const [reset, armored, unbound] = recovery.sequence;
        assert.ok(reset.remove.component_groups.includes(a.events[0]));
        assert.equal(reset.set_property[technique], 0);
        for (const [step, fractured, group] of [[armored, false, "combat"], [unbound, true, "frenzy"]]) {
            assert.equal(step.filters.domain, "utilitycraft:fractured");
            assert.equal(step.filters.value, fractured);
            assert.deepEqual(step.add.component_groups, ["utilitycraft:" + group]);
        }
        assert.ok(bp.events["utilitycraft:fracture"].remove.component_groups.includes(a.events[0]));
        assert.equal(bp.events["utilitycraft:fracture"].set_property[technique], 0);
    }
});

test("Guard slows attackers, alternates with a frontal sweep and respects cooldown", () => {
    const a = arena(3);
    a.strike();
    a.tick(22);
    assert.deepEqual(a.effects, [["minecraft:slowness", 30]]);
    a.boss.triggerEvent("utilitycraft:recover");
    a.strike();
    assert.equal(a.events.length, 2);
    a.tick(120);
    a.strike();
    assert.equal(a.events.at(-1), "utilitycraft:sweep");
    a.tick(15);
    assert.equal(a.pushes.length, 1);
    assert.ok(a.pushes[0][0].z > 0);
    for (const dodge of [false, true]) {
        const b = arena(3);
        b.strike(b.boss);
        assert.equal(b.events.length, 0);
        b.tick(12);
        if (dodge) b.opponent.location.z = -2;
        b.tick(15);
        assert.equal(b.pushes.length, dodge ? 0 : 1);
    }
});

test("The rift locks its aim, branches after fracture and cannot stack damage", () => {
    for (const fractured of [false, true]) {
        for (const x of [0, 2.75, 6]) {
            const a = arena(15, fractured);
            a.strike();
            assert.equal(a.marks.length, fractured ? 5 : 3);
            assert.ok(a.queue.some(task => task.ticks === (fractured ? 80 : 120)));
            a.opponent.location = { x, y: 70, z: 15 };
            a.tick(20);
            const landed = !x || (fractured && x === 2.75);
            assert.deepEqual(a.damage, landed ? [fractured ? 19 : 16] : []);
            assert.deepEqual(a.effects, landed ? [["minecraft:slowness", 50]] : []);
        }
    }
});

test("Dodge, cover, interruption, lost targets and missing warnings cancel a counter", () => {
    for (const scenario of ["dodge", "cover", "break", "lost", "away", "unloaded", "too far"]) {
        const a = arena(scenario === "too far" ? 26 : 3);
        if (scenario === "unloaded") a.unload();
        a.strike();
        if (scenario === "unloaded" || scenario === "too far") {
            assert.deepEqual(a.events, []);
            continue;
        }
        if (scenario === "dodge") a.opponent.location.z = 5;
        if (scenario === "cover") a.wall();
        if (scenario === "break") a.boss.triggerEvent("utilitycraft:fracture");
        if (scenario === "lost") a.boss.isValid = false;
        if (scenario === "away") a.opponent.dimension = { id: "overworld" };
        a.tick(22);
        assert.deepEqual(a.damage, [], scenario);
    }
});

test("Fury opens the arms before changing skins and reduces incoming damage after recovery", () => {
    const fracture = clips[rp.animations.fracture];
    assert.ok(fracture.bones.left_arm.rotation["0.6"] && fracture.bones.left_arm.rotation["0.77"]);
    assert.deepEqual(fracture.timeline["0.7"], ["variable.rime_open = 1;"]);
    const renderer = json("RP/render_controllers/utilitycraft_rime_colossus.render_controllers.json");
    const [texture] = renderer.render_controllers[rp.render_controllers[0]].textures;
    assert.match(texture, /fractured'\) && \(!query.property\('utilitycraft:awakening'\) \|\| variable.rime_open\)/);
    const rage = groups["utilitycraft:unbound"];
    assert.equal(rage["minecraft:attack"].damage, 54);
    const defense = rage["minecraft:damage_sensor"].triggers;
    for (const [i, t] of defense.entries()) {
        assert.equal(t.cause, "all");
        assert.ok(t.damage_multiplier < bp.components["minecraft:damage_sensor"].triggers[i].damage_multiplier);
    }
});

test("A proactive rift warns first and only hits exposed players inside its marks once", () => {
    const a = arena(14, true);
    for (const [id, x, mode] of [["target", 0, "survival"], ["second", 2.75, "adventure"],
        ["observer", 0, "creative"], ["outside", 6, "survival"]]) {
        const p = a.actor(id, 14);
        p.typeId = "minecraft:player";
        p.getGameMode = () => mode;
        p.location.x = x;
        a.players.push(p);
    }
    a.survey();
    a.survey();
    assert.deepEqual(a.events, ["utilitycraft:rift"]);
    assert.equal(a.damage.length, 0);
    a.tick(20);
    assert.deepEqual(a.damage, [19, 19]);
    assert.equal(a.marks.filter(m => m.id === "utilitycraft:rime_spike").length, 5);
    const covered = arena(12);
    covered.players.push(a.players[0]);
    covered.wall();
    covered.survey();
    assert.deepEqual(covered.events, []);
});

test("The Colossus can open with guard against a nearby player before taking damage", () => {
    const a = arena(2);
    const player = a.actor("minecraft:player", 2);
    player.getGameMode = () => "survival";
    a.players.push(player);
    a.survey();
    assert.deepEqual(a.events, ["utilitycraft:guard"]);
    a.tick(22);
    assert.deepEqual(a.damage, [14]);
});
