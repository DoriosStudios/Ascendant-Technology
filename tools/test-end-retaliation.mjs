import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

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
    tick(36); tick(44); tick(52);
    assert.deepEqual(hits, [["golem", 12, "stalker"]]);
    golem.isValid = false;
    tick(60); tick(68);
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
    runInNewContext(read("scripts/features/mobs/riftcallerDefense.js").replace(/^import .*;/, ""),
        { world, system, EntityDamageCause: { magic: "magic" } });
    const effects = [];
    const actor = (id, x) => ({
        id, typeId: id, isValid: true, dimension: { id: "end" }, location: { x, y: 65, z: 4 },
        getComponent: () => ({}), addEffect(name, ticks) { effects.push([id, name, ticks]); },
        applyDamage(amount, cause) { effects.push([id, amount, cause.damagingEntity.id]); },
    });
    const mage = actor(caster.description.identifier, 0);
    const target = actor("skeleton", pulse.effect_range);
    const rune = actor(seal.description.identifier, target.location.x + attack.damage_range);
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
    assert.equal(timers.size, 2);
    cast();
    assert.deepEqual(effects, [["skeleton", "minecraft:levitation", pulse.effect_time * 20],
        ["skeleton", attack.damage_per_tick, mage.id]]);
    for (const timeout of timers.values()) timeout();
    cast();
    assert.equal(effects.length, 2);
});
