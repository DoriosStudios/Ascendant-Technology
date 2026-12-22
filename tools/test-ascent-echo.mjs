import { ascentDamage, mitigateAscentHit } from "../BP/scripts/ATCore/StatsCore/shared/ascentDamage.js";
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { distance } from "../BP/scripts/features/mobs/spellTarget.js";

const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));

function arena(blocked = false, floor = () => 0) {
    const hooks = {}, effects = [], titles = [], shots = [], damage = [];
    const disabled = new Set([6]), hidden = new Set([2]);
    const events = new Proxy({}, { get: (_, name) => ({ subscribe(fn) { hooks[name] = fn; } }) });
    let job, camera, marker, hp = 360;
    const system = { afterEvents: events, runInterval(fn) { job = fn; return 1; }, clearRun() { job = null; } };
    const boss = {
        id: "boss", isValid: true, setRotation() {}, playAnimation() {},
        getComponent: () => ({ currentValue: hp }),
        triggerEvent(name) { effects.push(name); }, remove() { this.isValid = false; },
    };
    class Player {
        id = "owner";
        isValid = true;
        dimension = {
            id: "end", getBlockFromRay: p => ({ block: { y: floor(p) - 1 } }), getBlock: p => ({ isAir: p.y >= floor(p) }), containsBlock: () => blocked,
            spawnEntity: () => boss,
        };
        location = { x: 0, y: 0, z: 0 };
        camera = {
            setCamera(_, pose) { camera = true; shots.push(pose); },
            clear() { camera = false; }, fade() { effects.push("fade"); },
        };
        inputPermissions = {
            isPermissionCategoryEnabled: key => !disabled.has(key),
            setPermissionCategory: (key, value) => value ? disabled.delete(key) : disabled.add(key),
        };
        onScreenDisplay = {
            setActionBar(m) { effects.push(m.translate); },
            setTitle(t) { titles.push(t.translate ?? t); },
            getHiddenHudElements: () => [...hidden],
            setHudVisibility(mode, elements) {
                for (const e of elements) mode === 0 ? hidden.add(e) : hidden.delete(e);
            },
        };
        armor = 0;
        getComponent() { return { totalArmor: this.armor }; }
        applyDamage(amount, source) { damage.push({ amount, ...source }); }
        getRotation() { return { y: 0 }; }
        setDynamicProperty(_, value) { marker = value; }
        getDynamicProperty() { return marker; }
        runCommand(text) { effects.push(text); }
        sendMessage(m) { effects.push(m.translate); }
        spawnParticle(key) { effects.push(key); }
        playSound(key) { effects.push(key); }
    }
    const player = new Player();
    runInNewContext(read("BP/scripts/features/mobs/ascentEcho.js").replace(/^import .*;/gm, ""), {
        ascentDamage, distance, Player, system, world: { afterEvents: events, beforeEvents: events },
        BlockVolume: class {}, EntityDamageCause: { magic: "magic" }, EasingType: {}, console,
        InputPermissionCategory: { Camera: 1, LateralMovement: 4, Jump: 6, Sneak: 5 },
        HudElement: { Armor: 1, ToolTips: 2 }, HudVisibility: { Hide: 0, Reset: 1 },
    });
    const command = (message, sourceEntity = player) =>
        hooks.scriptEventReceive({ id: "utilitycraft:ascent", message, sourceEntity });
    command("start");
    const shielded = hurtEntity => {
        const event = { hurtEntity, cancel: false };
        hooks.entityHurt(event);
        return event.cancel;
    };
    return { player, boss, command, effects, hooks, titles, shots, damage, shielded, disabled, hidden,
        camera: () => camera, active: () => !!job, weaken() { hp = 180; },
        advance(count) { while (count-- && job) job(); } };
}

test("The camera cuts, iris reveal and return fade protect only the two participants", () => {
    const a = arena();
    assert.ok(a.disabled.has(1) && a.hidden.has(1));
    assert.equal(a.shielded({ id: "other" }), false);
    assert.ok(a.shielded(a.boss) && a.shielded(a.player));
    a.advance(203);
    assert.equal(a.camera(), true);
    assert.equal(a.shots.filter(s => !s.easeOptions).length, 4);
    assert.ok(a.effects.includes("fade") && a.effects.some(x => x.startsWith("camerashake add")));
    a.advance(1);
    assert.equal(a.camera(), false);
    assert.deepEqual([...a.disabled], [6]);
    assert.deepEqual([...a.hidden], [2]);
    assert.ok(a.shielded(a.player));
    a.advance(10);
    assert.ok(a.effects.includes("utilitycraft:begin"));
    assert.equal(a.shielded(a.boss) || a.shielded(a.player), false);
});

test("The cinematic keeps the camera ahead of the player and renews each HUD cue", () => {
    const a = arena();
    const hud = json("RP/ui/hud_screen.json");
    assert.equal(hud.utilitycraft_vorago_bar.keep_ratio, false);
    assert.equal(hud.utilitycraft_vorago_bar.fill, true);
    const marker = "§0§8§0§r";
    for (let tick = 0; tick < 204; tick += 4) {
        if (tick) a.advance(4);
        const signal = marker + (tick < 64 ? "§1" : tick >= 144 ? "§2" : "");
        assert.equal(a.titles.length, tick / 4 + 1);
        assert.equal(a.titles.at(-1), signal);
        assert.ok(JSON.stringify(hud).includes("'" + signal + "'"));
    }
    assert.ok(a.shots.every(shot => shot.location.z > 0));
    assert.equal(a.effects.filter(name => name === "utilitycraft:vorago_iris").length, 1);
    a.advance(4);
    assert.equal(a.titles.at(-1), " ");
});

test("The altar can bridge a step but rejects a drop under its front edge", () => {
    assert.ok(arena(false, p => p.z < 18 ? -1 : 0).active());
    const drop = arena(false, p => p.z < 18 ? -2 : 0);
    assert.ok(drop.effects.includes("ascent.echo.space"));
    assert.equal(drop.camera(), undefined);
});

test("The six arm beams follow the slope from the shoulder to the claw in Bedrock", () => {
    const { bones } = json("RP/models/entity/utilitycraft_ascent_echo.geo.json")["minecraft:geometry"][0];
    for (const arm of bones.filter(b => /^(left|right)[012]$/.test(b.name))) {
        const [x, y] = bones.find(b => b.name === arm.name + "_claw").pivot;
        const beam = arm.cubes[0];
        const slope = Math.tan(-beam.rotation[2] * Math.PI / 180);
        assert.ok(Math.abs(beam.pivot[1] + slope * (x - beam.pivot[0]) - y) < .01, arm.name);
    }
});

test("Six distinct attacks deal damage once each with no hit counter", () => {
    const a = arena();
    a.advance(275);
    assert.equal(a.damage.length, 0);
    a.advance(1);
    assert.deepEqual(a.damage, [{ amount: 12, cause: "magic", damagingEntity: a.boss }]);
    a.advance(484 - 276);
    assert.deepEqual(a.damage.map(x => x.amount), [12, 16, 14]);
    assert.ok(a.active());
    a.advance(1);
    assert.deepEqual(a.damage.map(x => x.amount), [12, 16, 14, 10]);
    a.advance(629 - 485);
    assert.deepEqual(a.damage.map(x => x.amount), [12, 16, 14, 10, 14, 15]);
    const defs = json("RP/sounds/sound_definitions.json").sound_definitions;
    for (const name of ["seal", "gaze", "claws", "tide", "wall", "crown"]) {
        const cue = "ascendant.ascent.vorago_" + name;
        assert.ok(a.effects.indexOf(cue) >= 0 && a.effects.indexOf(cue) < a.effects.indexOf(cue + "_hit"));
        assert.notDeepEqual(defs[cue].sounds, defs[cue + "_hit"].sounds);
    }
    a.hooks.entityDie({ deadEntity: a.player });
    assert.equal(a.active(), false);
    assert.equal(a.boss.isValid, false);
});

test("The moving wall leaves its marked passage open, and the crown spares both exits", () => {
    const a = arena();
    a.advance(517);
    assert.ok(a.effects.includes("utilitycraft:vorago_rune"));
    a.player.location.x = 3;
    a.advance(48);
    assert.equal(a.damage.length, 4);
    assert.ok(a.effects.includes("utilitycraft:vorago_fire"));
    for (const [z, hits] of [[-3.5, 5], [2, 5], [-1.5, 6], [1.5, 6]]) {
        const b = arena();
        b.advance(597);
        b.player.location.z = z;
        b.advance(32);
        assert.equal(b.damage.length, hits);
    }
});

test("Armor protects only the ordinary share, including StatsCore negation", () => {
    const a = arena();
    a.player.armor = 20;
    a.advance(276);
    assert.equal(a.damage.length, 1);
    const raw = a.damage[0].amount;
    assert.ok(Math.abs(raw - 12 * .36) < 1e-6);
    assert.ok(Math.abs(mitigateAscentHit(a.player, raw, .5) - 12 * .28) < 1e-6);
    assert.ok(Math.abs(mitigateAscentHit(a.player, raw, 1) - 12 * .2) < 1e-6);
    a.player.armor = 0;
    assert.ok(Math.abs(mitigateAscentHit(a.player, 12, .5) - 12 * .6) < 1e-6);
});

test("StatsCore armor negation leaves the piercing share only for Vórago spells", () => {
    const code = read("BP/scripts/ATCore/StatsCore/support/armor.js");
    const start = code.indexOf("function applyArmorMitigation(");
    const mitigate = runInNewContext(code.slice(start, code.indexOf("\n}", start) + 2) + "\napplyArmorMitigation", {
        getArmorMitigationProfile: () => ({ totalNegation: 1 }),
        getEventDamageType: () => "magic", rollChance: () => true, mitigateAscentHit,
    });
    const { player } = arena();
    player.armor = 20;
    for (const typeId of ["utilitycraft:ascent_echo", "minecraft:witch"]) {
        const event = { damage: ascentDamage(player, 10), hurtEntity: player, cancel: false,
            damageSource: { cause: "magic", damagingEntity: { typeId } } };
        mitigate(event, [{}]);
        assert.equal(event.cancel, typeId === "minecraft:witch");
        assert.ok(Math.abs(event.damage - (event.cancel ? 0 : 2)) < 1e-6);
    }
});

test("Fracture reduces incoming boss damage only and boosts the armored hit", () => {
    const a = arena();
    const hurt = hurtEntity => {
        const event = { hurtEntity, damage: 20, cancel: false };
        a.hooks.entityHurt(event);
        return event.damage;
    };
    a.advance(214);
    assert.equal(hurt(a.boss), 20);
    a.weaken();
    a.player.armor = 20;
    a.advance(73);
    assert.equal(hurt(a.boss), 15);
    assert.equal(hurt(a.player), 20);
    assert.ok(Math.abs(a.damage[0].amount - 12 * 1.3 * .36) < 1e-6);
});

test("Only Vórago rejects poison and levitation, while Wither and other effects remain", () => {
    const a = arena();
    const entity = json("BP/entities/mobs/ascent_echo.json")["minecraft:entity"];
    assert.ok(entity.components["minecraft:fire_immune"]);
    assert.ok(entity.components["minecraft:breathable"].breathes_water);
    for (const effectType of ["poison", "minecraft:poison", "fatal_poison", "minecraft:levitation", "wither", "minecraft:slowness"]) {
        for (const typeId of [entity.description.identifier, "minecraft:player"]) {
            const event = { entity: { typeId }, effectType, cancel: false };
            a.hooks.effectAdd(event);
            assert.equal(event.cancel, typeId !== "minecraft:player" && /poison|levitation/.test(effectType));
        }
    }
});

test("The gaze locks its direction and the claws lock the transverse lane", () => {
    const a = arena();
    a.advance(308);
    a.player.location = { x: 2, y: 0, z: 0 };
    a.advance(64);
    assert.equal(a.damage.length, 1);
    a.player.location = { x: 2, y: 0, z: 3 };
    a.advance(28);
    assert.equal(a.damage.length, 1);
});

test("A jump clears the moving front at melee and ranged distances", () => {
    for (const [distance, arrival] of [[2.5, 464], [18, 485], [31, 502]]) {
        const a = arena();
        a.advance(431);
        a.player.location = { x: 0, y: 0, z: 18 - distance };
        a.advance(arrival - 431 - 1);
        assert.equal(a.effects.filter(x => x === "ascendant.ascent.vorago_jump").length, 1);
        a.player.location.y = .9;
        a.advance(1);
        a.player.location.y = 0;
        a.advance(18);
        assert.equal(a.damage.length, 3);
    }
});

test("Fracture waits for the pending attack, then warns before the five-seal cross", () => {
    const a = arena();
    a.advance(252);
    a.weaken();
    a.player.location = { x: 2.1, y: 0, z: 0 };
    a.advance(24);
    assert.equal(a.damage.length, 0);
    assert.ok(!a.effects.includes("ascendant.ascent.vorago_fracture"));
    a.advance(49);
    assert.equal(a.effects.filter(x => x === "utilitycraft:vorago_seal").length, 6);
    a.advance(24);
    assert.equal(a.damage.length, 1);
    assert.ok(Math.abs(a.damage[0].amount - 15.6) < 1e-6);
    a.hooks.entityDie({ deadEntity: a.boss });
    assert.equal(a.titles.at(-1), "ascent.echo.victory");
    assert.equal(a.active(), false);
});

test("Only the owner can stop. Interruptions restore prior controls, HUD and damage", () => {
    for (const exit of [
        a => a.command("stop"),
        a => a.hooks.entityDie({ deadEntity: a.player }),
        a => { a.player.isValid = false; a.hooks.playerLeave({ playerId: a.player.id });
            a.player.isValid = true; a.hooks.playerSpawn({ player: a.player }); },
        a => { a.player.dimension.id = "overworld"; a.advance(1); },
        a => { a.player.location.x = 48; a.advance(1); },
    ]) {
        const a = arena();
        a.command("stop", Object.assign(new a.player.constructor(), { id: "other" }));
        assert.ok(a.active());
        exit(a);
        assert.equal(a.camera(), false);
        assert.deepEqual([...a.disabled], [6]);
        assert.deepEqual([...a.hidden], [2]);
        assert.equal(a.shielded(a.player), false);
        assert.equal(a.boss.isValid, false);
        assert.equal(a.active(), false);
    }
    const blocked = arena(true);
    assert.equal(blocked.active(), false);
    assert.ok(blocked.effects.includes("ascent.echo.space"));
});

test("Rig, material, film bars and telegraphs resolve in the resource pack", () => {
    const client = json("RP/entity/utilitycraft_ascent_echo.json")["minecraft:client_entity"].description;
    const rig = json("RP/models/entity/utilitycraft_ascent_echo.geo.json")["minecraft:geometry"][0];
    const animations = json("RP/animations/utilitycraft_ascent_echo.animation.json").animations;
    assert.equal(rig.description.identifier, client.geometry.default);
    const bones = new Set(rig.bones.map(b => b.name));
    for (const anim of [...Object.values(client.animations), ...["strike", "claws", "tide", "gaze", "fracture"].map(x => "animation.utilitycraft_ascent_echo." + x)]) {
        for (const name of Object.keys(animations[anim].bones)) assert.ok(bones.has(name), name);
    }
    const png = readFileSync("RP/" + client.textures.default + ".png");
    assert.equal(png.readUInt32BE(16), rig.description.texture_width);
    assert.equal(png.readUInt32BE(20), rig.description.texture_height);
    assert.match(JSON.stringify(json("RP/ui/hud_screen.json")), /§0§8§0§r/);
    for (const name of ["cinders", "wave", "seal", "eruption", "shards", "iris", "brand", "fire", "rune", "crown", "gaze", "claws", "charge", "tide", "ray", "cut"]) {
        const p = json("RP/particles/vorago_" + name + ".particle.json").particle_effect;
        assert.equal(p.description.identifier, "utilitycraft:vorago_" + name);
        assert.ok(existsSync("RP/" + p.description.basic_render_parameters.texture + ".png"));
        if (name === "seal") {
            assert.equal(p.components["minecraft:emitter_shape_disc"].radius, 2);
            assert.equal(p.components["minecraft:particle_lifetime_expression"].max_lifetime, 24 / 20);
        }
    }
});

test("End creature events resolve to Ogg audio", () => {
    const entities = json("RP/sounds.json").entity_sounds.entities;
    const defs = json("RP/sounds/sound_definitions.json").sound_definitions;
    for (const file of readdirSync("BP/entities/mobs")) {
        const { description, components } = json("BP/entities/mobs/" + file)["minecraft:entity"];
        if (!description.is_spawnable) continue;
        assert.equal(components["minecraft:ambient_sound_interval"].event_name, "ambient");
        for (const event of ["ambient", "hurt", "death"]) {
            const entry = entities[description.identifier].events[event];
            const id = entry.sound ?? entry;
            assert.ok(defs[id], description.identifier + " " + event);
        }
    }
    for (const [key, def] of Object.entries(defs)) {
        if (!key.startsWith("ascendant.ascent.")) continue;
        for (const path of def.sounds) assert.equal(read("RP/" + path + ".ogg").slice(0, 4), "OggS");
    }
});

test("Each wildlife voice has two independent calls and a hurt clip", () => {
    const entities = json("RP/sounds.json").entity_sounds.entities;
    const defs = json("RP/sounds/sound_definitions.json").sound_definitions;
    const mobs = ["fallen_champion", "rime_colossus", "end_phantom", "shardhart", "hushling",
        "bloomling", "reefling", "riftcaller", "cinderback", "shardling"];
    const clips = new Set();
    for (const mob of mobs) {
        const { ambient, hurt } = entities["utilitycraft:" + mob].events;
        const prefix = "sounds/mob/ascent/" + mob + "_";
        assert.deepEqual(defs[ambient.sound].sounds, [prefix + "ambient1", prefix + "ambient2"]);
        assert.deepEqual(defs[hurt.sound].sounds, [prefix + "hurt"]);
        for (const event of [ambient, hurt]) {
            for (const path of defs[event.sound].sounds) clips.add(readFileSync("RP/" + path + ".ogg", "base64"));
        }
    }
    assert.equal(clips.size, mobs.length * 3);
});
