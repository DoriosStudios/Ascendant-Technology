import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Load the real catalog, persistence, bridge and combat hooks in an isolated
// module graph. Only the Bedrock host is replaced.
async function fixture(t) {
    const dir = mkdtempSync(join(tmpdir(), "at-crystal-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    for (const part of ["config", "effects"]) {
        cpSync("BP/scripts/ATCore/StatsCore/" + part, join(dir, part), { recursive: true });
    }
    writeFileSync(join(dir, "package.json"), JSON.stringify({
        name: "@minecraft/server", type: "module", exports: "./host.js",
    }));
    writeFileSync(join(dir, "host.js"), "export const world = {}, system = {};");
    const load = file => import(pathToFileURL(join(dir, file)).href);
    const { world, system } = await load("host.js");
    const jobs = [], snapshots = [], intervals = [];
    const events = () => new Proxy({}, {
        get: (bus, k) => bus[k] ??= {
            listeners: [],
            subscribe(fn) { this.listeners.push(fn); },
            fire(event) { this.listeners.forEach(fn => fn(event)); },
        },
    });
    const before = world.beforeEvents = events();
    const after = world.afterEvents = events();
    world.getAbsoluteTime = () => 4000 + system.currentTick;
    Object.assign(system, {
        currentTick: 100, run: fn => jobs.push(fn),
        runInterval: (fn, n) => intervals.push({fn,n}),
        sendScriptEvent(id, data) {
            if (id === "insight:effects_send_v1") snapshots.push(JSON.parse(data));
        },
    });
    const state = await load("effects/state.js");
    const crystal = await load("effects/crystallized.js");
    state.initializeStatsCoreEffects();
    crystal.initializeCrystallization();
    const health = {
        currentValue: 20, effectiveMax: 20,
        setCurrentValue(value) {
            const oldValue = this.currentValue;
            this.currentValue = value;
            after.entityHealthChanged.fire({entity: player, oldValue, newValue: value});
        },
    };
    const props = new Map(), tags = new Set();
    const player = {
        id:"A", typeId:"minecraft:player", isValid:true,
        getComponent: () => health,
        addTag: tag => tags.add(tag), removeTag: tag => tags.delete(tag), hasTag: tag => tags.has(tag),
        getDynamicProperty: key => props.get(key), setDynamicProperty: (key,value) => props.set(key,value),
    };
    function hit(amount, typeId = "utilitycraft:echo_scorpion", cause = "entityAttack", damage = amount) {
        const damageSource = { cause, damagingEntity:{typeId} };
        const event = {hurtEntity: player, damageSource, damage};
        before.entityHurt.fire(event);
        health.setCurrentValue(Math.max(0, health.currentValue - amount));
        after.entityHurt.fire(event);
    }
    function heal(healing) {
        const event = { healedEntity:player, healing, healSource:{cause:"Regeneration"} };
        before.entityHeal.fire(event);
        if (!event.cancel) health.setCurrentValue(Math.min(health.effectiveMax,health.currentValue+event.healing));
    }
    function flush() { while (jobs.length) jobs.shift()(); }
    function tick(n) {
        system.currentTick += n;
        for (const {fn} of intervals) fn();
        flush();
    }
    flush();
    return {player,system,health,snapshots,hit,heal,tick,before,after,flush,state,crystal,world,
        effect: () => state.getStatsCoreEffect(player,"crystallized")};
}

test("Only real direct damage of at least one HP starts the 90 second lock", async t => {
    const f = await fixture(t);
    f.hit(2,"minecraft:zombie");
    f.hit(0,undefined,"entityAttack",8);
    f.hit(.75);
    assert.equal(f.effect(),undefined);
    f.hit(3.6,undefined,"entityAttack",8);
    assert.equal(f.effect().currentCharges,4);
    assert.equal(f.effect().expiresAtTick,1900);
    f.heal(10);
    assert.equal(f.health.currentValue,16);
    f.heal(1);
    assert.equal(f.health.currentValue,16);
    f.tick(1800);
    assert.equal(f.effect(),undefined);
    assert.equal(f.health.currentValue,16);
    assert.deepEqual(f.snapshots.at(-1).effects,[]);
    f.heal(4);
    assert.equal(f.health.currentValue,20);
});

test("Poison and falling remain healable, other attacks stack without refreshing", async t => {
    const f = await fixture(t);
    f.hit(2);
    f.tick(300);
    f.hit(1,undefined,"magic");
    f.hit(2,undefined,"fall");
    f.hit(3.2,"minecraft:skeleton","projectile");
    assert.equal(f.effect().currentCharges,5);
    assert.equal(f.effect().expiresAtTick,1900);
    f.health.setCurrentValue(20);
    assert.equal(f.health.currentValue,15);
    f.hit(5,"utilitycraft:prism_flare","projectile");
    assert.equal(f.effect().expiresAtTick,2200);
    assert.equal(f.effect().currentCharges,10);
    const snap = f.snapshots.at(-1);
    assert.equal(snap.namespace,"ascendant.statscore");
    assert.equal(snap.playerId,"A");
    assert.equal(snap.action,"replace");
    assert.equal(snap.effects.length,1);
    assert.equal(snap.effects[0].id,"crystallized");
    assert.equal(snap.effects[0].currentCharges,10);
    assert.equal(snap.effects[0].displayMode,"charges_and_duration");
    assert.equal(snap.effects[0].remainingTicks,1800);
});

test("Rounding and max health changes never inflict damage or lock the final HP", async t => {
    const f = await fixture(t);
    f.hit(1.6);
    f.heal(10);
    assert.equal(f.health.currentValue,18.4);
    f.health.setCurrentValue(20);
    assert.equal(f.health.currentValue,18.4);
    f.health.effectiveMax=28;
    f.heal(10);
    assert.equal(f.health.currentValue,26);
    f.hit(25.75);
    assert.equal(f.effect().currentCharges,27);
    f.heal(9);
    assert.equal(f.health.currentValue,1);
});

test("A rejoin restores the original deadline and death clears only this player's state", async t => {
    const f = await fixture(t);
    f.hit(5);
    f.flush();
    f.after.playerLeave.fire({playerId:"A"});
    f.system.currentTick=5;
    f.world.getAbsoluteTime=()=>4700;
    f.after.playerSpawn.fire({player:f.player,initialSpawn:true});
    assert.equal(f.effect().expiresAtTick,1205);
    f.heal(10);
    assert.equal(f.health.currentValue,15);
    f.after.entityDie.fire({deadEntity:f.player});
    f.flush();
    f.after.playerSpawn.fire({player:f.player,initialSpawn:false});
    assert.equal(f.effect(),undefined);
    f.heal(10);
    assert.equal(f.health.currentValue,20);
});

test("Admin effect arms an empty lock without damage and respects its supplied duration", async t => {
    const f = await fixture(t);
    f.crystal.applyCrystallization(f.player,200);
    assert.equal(f.effect().currentCharges,0);
    f.hit(3,"minecraft:zombie");
    assert.equal(f.effect().currentCharges,3);
    assert.equal(f.effect().expiresAtTick,300);
    f.state.removeStatsCoreEffect(f.player,"crystallized");
    f.heal(3);
    assert.equal(f.health.currentValue,20);
});

test("A despawned prism bolt still registers once and the lock remains per player", async t => {
    const f = await fixture(t);
    const source = {cause:"projectile", damagingProjectile:{typeId:"utilitycraft:prism_bolt"}};
    const event = {damageSource:source, hurtEntity:f.player, damage:5};
    f.before.entityHurt.fire(event);
    delete source.damagingProjectile;
    f.health.setCurrentValue(15);
    f.after.entityHurt.fire(event);
    f.after.entityHurt.fire(event);
    assert.equal(f.effect().currentCharges,5);
    const other = {...f.player, id:"B"};
    const heal = {healedEntity:other, healing:5, cancel:false};
    f.before.entityHeal.fire(heal);
    assert.equal(heal.cancel,false);
    assert.equal(heal.healing,5);
    f.after.entityDie.fire({deadEntity:other});
    assert.equal(f.effect().currentCharges,5);
    const totem = {...heal,healedEntity:f.player,healSource:{cause:"TotemOfUndying"}};
    f.before.entityHeal.fire(totem);
    assert.equal(totem.cancel,false);
});

test("A cancelled hit and a lethal hit do not arm the next life", async t => {
    const f = await fixture(t);
    f.before.entityHurt.fire({hurtEntity:f.player,cancel:true,
        damageSource:{cause:"entityAttack",damagingEntity:{typeId:"utilitycraft:echo_scorpion"}}});
    f.hit(1,"minecraft:zombie");
    assert.equal(f.effect(),undefined);
    f.hit(19);
    assert.equal(f.effect(),undefined);
});

test("BDS scorpion hit exposes post-hit HP to both hurt events before healthChanged", async t => {
    const f = await fixture(t);
    const event = {hurtEntity:f.player, damage:8,
        damageSource:{cause:"entityAttack", damagingEntity:{typeId:"utilitycraft:echo_scorpion"}}};
    f.health.currentValue = 12;
    f.before.entityHurt.fire(event);
    f.after.entityHurt.fire(event);
    f.after.entityHealthChanged.fire({entity:f.player, oldValue:20, newValue:12});
    assert.equal(f.effect().currentCharges,8);
    assert.equal(f.effect().expiresAtTick,1900);
    f.health.setCurrentValue(20);
    assert.equal(f.health.currentValue,12);
    f.hit(0,undefined,"entityAttack",8);
    f.hit(2,undefined,"poison");
    f.heal(5);
    assert.equal(f.health.currentValue,12);
    assert.equal(f.effect().currentCharges,8);
});
