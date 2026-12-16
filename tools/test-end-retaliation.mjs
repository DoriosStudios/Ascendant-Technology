import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import * as targeting from "../BP/scripts/features/mobs/spellTarget.js";

const read = path => readFileSync("BP/" + path, "utf8");
const components = id => JSON.parse(read("entities/" + id + ".json"))["minecraft:entity"].components;

test("Retaliation takes precedence without expanding normal prey lists", () => {
    for (const id of ["end_cow", "end_pig", "pitch_lizard", "mobs/reefling", "mobs/hushling", "mobs/cragling", "mobs/riftcaller"]) {
        const mob = components(id);
        const revenge = mob["minecraft:behavior.hurt_by_target"];
        assert.ok(revenge && !revenge.entity_types, id);
        const hunt = mob["minecraft:behavior.nearest_attackable_target"];
        if (["end_cow", "end_pig", "mobs/reefling"].includes(id)) assert.equal(hunt, undefined);
        else {
            assert.ok(revenge.priority < hunt.priority && !hunt.reselect_targets, id);
            assert.deepEqual(hunt.entity_types.map(e => e.filters.value), id === "pitch_lizard" ? ["player", "soul_goat"] : ["player"]);
        }
    }
    for (const id of ["soul_goat", "mobs/bloomling"]) {
        assert.equal(components(id)["minecraft:behavior.hurt_by_target"], undefined);
    }
});

test("A Stalker redirects a pending strike to the aggressor, then resumes its player hunt", () => {
    const handlers = {};
    const world = { afterEvents: new Proxy({}, { get: (_, name) => ({ subscribe(fn) { handlers[name] = fn; } }) }) };
    const system = { currentTick: 0, run: fn => fn(), runInterval(fn) { handlers.tick = fn; return 1; } };
    const dimension = { id: "minecraft:the_end", getBlockFromRay() {}, getPlayers: () => [player], playSound() {} };
    const hits = [];
    const actor = (id, x) => ({
        id, dimension, isValid: true, location: { x, y: 65, z: 0 }, getHeadLocation() { return this.location; },
        getComponent: () => ({ currentValue: 20 }), applyDamage(n, cause) { hits.push([id, n, cause.damagingEntity.id]); },
    });
    const player = { ...actor("player", 2), typeId: "minecraft:player", getGameMode: () => "survival",
        getViewDirection: () => ({ x: 1, y: 0, z: 0 }) };
    const stalker = { ...actor("stalker", 0), typeId: "utilitycraft:stalker_enderman",
        getProperty: () => true, getDynamicProperty() {}, setProperty() {}, setRotation() {} };
    const golem = actor("golem", -2);
    runInNewContext(read("scripts/features/mobs/stalkerEnderman.js").replace(/^import .*;/, ""),
        { world, system, EntityDamageCause: { entityAttack: "entityAttack" } });
    const tick = t => { system.currentTick = t; handlers.tick(); };
    handlers.entitySpawn({ entity: stalker });
    tick(20); tick(28);
    for (const damagingEntity of [golem, undefined, stalker]) {
        handlers.entityHurt({ hurtEntity: stalker, damageSource: { damagingEntity } });
    }
    // The interrupted swing at tick 28 still consumes the original 16-tick cooldown.
    tick(32); tick(36); tick(40); tick(44);
    assert.equal(hits.length, 0);
    tick(48);
    assert.deepEqual(hits, [["golem", 12, "stalker"]]);
    tick(52);
    assert.deepEqual(hits, [["golem", 12, "stalker"]]);
    golem.isValid = false;
    tick(60); tick(64);
    assert.deepEqual(hits.at(-1), ["player", 12, "stalker"]);
});

test("Riftcaller spells include recent mob attackers without double-hitting players or bystanders", () => {
    const caster = JSON.parse(read("entities/mobs/riftcaller.json"))["minecraft:entity"];
    const seal = JSON.parse(read("entities/mobs/riftcaller_seal.json"))["minecraft:entity"];
    const pulse = caster.component_groups["utilitycraft:pulse"]["minecraft:mob_effect"];
    const attack = seal.component_groups["utilitycraft:pulse"]["minecraft:area_attack"];
    const handlers = {};
    const world = { afterEvents: new Proxy({}, { get: (_, name) => ({ subscribe(fn) { handlers[name] = fn; } }) }) };
    const timers = new Map();
    const system = {
        runTimeout(fn) { timers.set(fn, fn); return fn; },
        clearRun(id) { timers.delete(id); },
    };
    runInNewContext(read("scripts/features/mobs/riftcallerDefense.js").replace(/^import .*;/gm, ""),
        { ...targeting, world, system, EntityDamageCause: { magic: "magic" } });
    const effects = [];
    const actor = (id, x) => ({
        id, typeId: id, isValid: true, dimension: { id: "end", spawnParticle() {}, getBlockFromRay() {} }, location: { x, y: 65, z: 4 },
        getHeadLocation() { return this.location; }, getGameMode: () => "survival",
        getComponent: () => ({ currentValue: 30 }), addEffect(name, ticks) { effects.push([id, name, ticks]); },
        applyDamage(amount, cause) { effects.push([id, amount, cause.damagingEntity.id]); },
    });
    const mage = actor(caster.description.identifier, 0);
    const target = actor("skeleton", pulse.effect_range);
    const rune = actor(seal.description.identifier, target.location.x + attack.damage_range);
    const actors = new Map([[mage.id, mage], [target.id, target]]);
    world.getEntity = id => actors.get(id);
    rune.getDynamicProperty = name => name === "utilitycraft:caster" ? mage.id : "distant";
    const hit = damagingEntity => handlers.entityHurt({ hurtEntity: mage, damageSource: { damagingEntity } });
    const cast = () => {
        handlers.dataDrivenEntityTrigger({ entity: mage, eventId: "utilitycraft:lift" });
        handlers.dataDrivenEntityTrigger({ entity: rune, eventId: "utilitycraft:erupt" });
    };
    hit(actor("minecraft:player", 4));
    hit(actor("distant", 8));
    cast();
    assert.deepEqual(effects, []);
    hit(target);
    hit(target);
    assert.equal(timers.size, 1);
    rune.getDynamicProperty = name => name === "utilitycraft:caster" ? mage.id : target.id;
    cast();
    assert.deepEqual(effects, [["skeleton", "minecraft:levitation", pulse.effect_time * 20],
        ["skeleton", attack.damage_per_tick, mage.id]]);
    for (const timeout of timers.values()) timeout();
    actors.delete(mage.id);
    cast();
    assert.equal(effects.length, 2);
});

test("Melee damage lands on a contact pose before recovery, including both Colossus phases", () => {
    // A tick is 50 ms. These are offsets from attack start, independent of pathfinding.
    const attacks = [
        ["pitch_lizard", "bite", 3, "jaw"],
        ["marrowsworn", "strike", 4, "arm_r"],
        ["geode_caller", "strike", 3, "arm_r", "utilitycraft:cornered"],
        ["duskback", "strike", 6, "head"],
        ["shardhart", "strike", 4, "head"],
        ["hushling", "strike", 5, "right_arm", "utilitycraft:hunting"],
        ["reefling", "strike", 4, "right_arm"],
        ["cragling", "strike", 6, "right_arm"],
        ["riftcaller", "strike", 6, "right_arm", "utilitycraft:combat"],
        ["rime_colossus", "slam", 9, "right_arm", "utilitycraft:combat"],
        ["rime_colossus", "crush", 6, "left_arm", "utilitycraft:frenzy"],
    ];
    for (const [name, action, ticks, bone, group] of attacks) {
        const lizard = name === "pitch_lizard";
        const entity = JSON.parse(read("entities/" + (lizard ? "" : "mobs/") + name + ".json"))["minecraft:entity"];
        const source = group ? entity.component_groups[group] : entity.components;
        const hit = source["minecraft:behavior.delayed_attack"];
        const file = lizard ? "soul_peaks_fauna" : "utilitycraft_" + name;
        const animations = JSON.parse(readFileSync("RP/animations/" + file + ".animation.json", "utf8")).animations;
        const clip = animations["animation.utilitycraft_" + name + "." + action];
        assert.equal(hit.attack_duration, clip.animation_length, name);
        assert.ok(Math.abs(hit.attack_duration * hit.hit_delay_pct * 20 - ticks) < 0.001, name);
        const keys = Object.keys(clip.bones[bone].rotation).map(Number);
        assert.ok(keys.includes(ticks / 20) && keys.at(-1) > ticks / 20, name);
        assert.ok(hit.hit_delay_pct < 0.35, name);
    }
});
