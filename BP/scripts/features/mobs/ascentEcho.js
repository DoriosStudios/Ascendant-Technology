import { ascentDamage } from "../../ATCore/StatsCore/shared/ascentDamage.js";
import { BlockVolume, EasingType, EntityDamageCause, HudElement, HudVisibility, InputPermissionCategory, Player, system, world } from "@minecraft/server";
import { distance } from "./spellTarget.js";

const ECHO = "utilitycraft:ascent_echo";
const CAMERA = "utilitycraft:echo_camera";
const FRAME = "§0§8§0§r"; // Formatting-only signals for the localized cinematic HUD.
const CAMERA_OUT = 204;
const INTRO = 214; // Keep the shield through the final fade.
const RANGE = 32;
const message = key => ({ translate: "ascent.echo." + key });
const sound = (player, key) => player.playSound("ascendant.ascent." + key, { volume: .8 });
const above = (p, height) => ({ ...p, y: p.y + height });
const particle = (player, name, p) => player.spawnParticle("utilitycraft:" + name, p);
let duel;

// Keep a persistent receipt for disconnects and script reloads. Only restore
// the permissions and HUD elements this shot actually changed.
function lockCamera(player) {
    const permissions = [InputPermissionCategory.Camera, InputPermissionCategory.LateralMovement,
        InputPermissionCategory.Jump, InputPermissionCategory.Sneak]
        .filter(key => player.inputPermissions.isPermissionCategoryEnabled(key));
    const hidden = player.onScreenDisplay.getHiddenHudElements();
    const hud = Object.values(HudElement).filter(key => typeof key === "number" && !hidden.includes(key));
    player.setDynamicProperty(CAMERA, JSON.stringify({ permissions, hud }));
    for (const key of permissions) player.inputPermissions.setPermissionCategory(key, false);
    if (hud.length) player.onScreenDisplay.setHudVisibility(HudVisibility.Hide, hud);
}

function releaseCamera(player) {
    if (!player?.isValid) return;
    const receipt = player.getDynamicProperty(CAMERA);
    if (!receipt) return;
    const { permissions = [], hud = [] } = receipt === true ? {} : JSON.parse(receipt);
    for (const key of permissions) player.inputPermissions.setPermissionCategory(key, true);
    player.camera.clear();
    if (hud.length) player.onScreenDisplay.setHudVisibility(HudVisibility.Reset, hud);
    player.onScreenDisplay.setTitle(" ", { fadeInDuration: 0, stayDuration: 1, fadeOutDuration: 0, subtitle: " " });
    player.setDynamicProperty(CAMERA, undefined);
}

function shake(player, strength, duration) {
    // Bedrock respects the player's Camera Shake setting.
    try {
        player.runCommand(`camerashake add @s ${strength} ${duration} positional`);
    } catch {
        // Camera shake is optional on servers with commands restricted.
    }
}

function finish(result) {
    const { player, boss, job, origin, age, cast } = duel;
    duel = undefined;
    if (job !== undefined) system.clearRun(job);
    try {
        releaseCamera(player);
        if (!player.isValid) return;
        if (age < INTRO || cast) {
            try {
                if (cast) player.runCommand("stopsound @s ascendant.ascent.vorago_" + cast.name);
                player.runCommand("stopsound @s ascendant.ascent.vorago_wake");
                player.runCommand("stopsound @s ascendant.ascent.vorago_roar");
            } catch {
                // An interrupted sound may finish normally on restricted servers.
            }
        }
        if (!result) return;
        player.onScreenDisplay.setTitle(message(result), {
            subtitle: message(result + ".line"), fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 15,
        });
        if (result === "victory") {
            sound(player, "vorago_fall");
            particle(player, "vorago_cinders", origin);
            for (const h of [4, 8, 12]) particle(player, "vorago_shards", above(origin, h));
        }
    } finally {
        if (boss.isValid && result !== "victory") boss.remove();
    }
}

function introduction({ player, origin, age, at }) {
    const shot = (from, to, seconds = 0) => {
        const options = { location: at(...from), facingLocation: at(...to) };
        if (seconds) options.easeOptions = { easeTime: seconds, easeType: EasingType.InOutSine };
        player.camera.setCamera("minecraft:free", options);
    };
    if (age % 16 === 0) particle(player, "vorago_cinders", origin);
    if (age === 0) lockCamera(player);
    // Refresh a short lease in case another HUD writes to the shared title channel.
    // Never replay a spoken title or restart a fade on each refresh.
    if (age % 4 === 0) {
        const cue = age < 64 ? "§1" : age >= 144 ? "§2" : "";
        player.onScreenDisplay.setTitle(FRAME + cue, {
            subtitle: " ", fadeInDuration: 0, stayDuration: 10, fadeOutDuration: 0,
        });
    }
    switch (age) {
        case 0:
            particle(player, "vorago_crown", above(origin, .08));
            shot([9, .65, -4], [18, 2, 0]);
            sound(player, "vorago_wake");
            break;
        case 2:
            shot([12, 1.45, 1], [18, 2.45, 0], 1.8);
            break;
        case 40:
            // Cut across the altar as the six limbs unfold.
            shot([10, 2, 10], [18, 5, 0]);
            shake(player, .21, .56);
            particle(player, "vorago_shards", above(origin, 4));
            break;
        case 42:
            shot([8, 12, 6], [18, 10, 0], 2.5);
            break;
        case 96:
            shot([11, 11.4, 0], [18, 11.55, 0]);
            break;
        case 105:
            particle(player, "vorago_iris", at(14.65, 11.55, 0));
            shake(player, .13, .24);
            break;
        case 120:
            shot([4, 1.1, -2], [18, 8.2, 0]);
            sound(player, "vorago_roar");
            break;
        case 122:
            shot([1, 4.2, -5], [18, 8.5, 0], 2.4);
            break;
        case 126:
            shake(player, .46, .82);
            particle(player, "vorago_shards", above(origin, 11));
            particle(player, "vorago_wave", origin);
            break;
        case 194:
            player.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 },
                fadeTime: { fadeInTime: .38, holdTime: .19, fadeOutTime: .38 } });
            break;
    }
}

// Each charge locks its aim, hit box and damage until the animation lands.
const MOVES = {
    seal:  { ticks: 24, damage: 12, animation: "strike" },
    gaze:  { ticks: 32, damage: 16, animation: "gaze" },
    claws: { ticks: 28, damage: 14, animation: "claws" },
    wall:  { ticks: 32, damage: 14, animation: "gaze" },
    crown: { ticks: 32, damage: 15, animation: "tide" },
    tide:  { ticks: 32, damage: 10, animation: "tide" },
};
const GAP_RADIUS = 1.75;
const CYCLE = ["seal", "gaze", "claws", "tide", "wall", "crown"];
const FRACTURED = ["seal", "wall", "claws", "crown", "tide", "gaze", "wall", "seal", "tide", "crown", "claws", "gaze"];

function linePoint(cast, along, side, height = .12) {
    const { start, dx, dz } = cast;
    return { x: start.x + along*dx - side*dz, y: start.y + height, z: start.z + along*dz + side*dx };
}

// Project the warning onto the floor even if the player jumps during targeting.
function ground(player, point) {
    const floor = player.dimension.getBlockFromRay(above(point, 1), { x: 0, y: -1, z: 0 },
        { maxDistance: 5, includePassableBlocks: false, includeLiquidBlocks: false });
    return floor ? { ...point, y: floor.block.y + 1 } : point;
}

function wallRow(player, cast, along, warning) {
    for (let side = -8; side <= 8; side += .5) {
        if (Math.abs(side - cast.gap) < GAP_RADIUS) continue;
        const point = linePoint(cast, along, side, .08);
        particle(player, warning ? "vorago_brand" : "vorago_fire", point);
    }
}

function warn(state) {
    const { player, boss, origin, fractured, age } = state;
    const cycle = fractured ? FRACTURED : CYCLE;
    const name = cycle[state.volley++ % cycle.length];
    const move = MOVES[name];
    const p = ground(player, { ...player.location });
    const angle = Math.atan2(p.z - origin.z, p.x - origin.x);
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const cast = { name, dx, dz, start: origin, damage: move.damage * (fractured ? 1.3 : 1),
        impact: age + move.ticks, marks: [], length: 0, width: 0 };

    if (name === "wall") {
        cast.start = p;
        cast.gap = state.rightGap ? -3 : 3;
        state.rightGap = !state.rightGap;
        for (const along of [-4, 0, 4]) wallRow(player, cast, along, true);
    } else if (name === "crown") {
        // Offset the safe center away from the altar, or inward near the arena boundary.
        const offset = distance(p, origin) > RANGE - 5 ? -3.5 : 3.5;
        cast.start = ground(player, { x: p.x + dx*offset, y: p.y, z: p.z + dz*offset });
        particle(player, "vorago_crown", above(cast.start, .08));
    } else if (name === "seal") {
        cast.marks.push(p);
        if (fractured) {
            for (const sign of [-1, 1]) {
                cast.marks.push({ x: p.x + 3.6*sign*dx, y: p.y, z: p.z + 3.6*sign*dz });
                cast.marks.push({ x: p.x - 3.6*sign*dz, y: p.y, z: p.z + 3.6*sign*dx });
            }
        }
        for (const mark of cast.marks) {
            mark.y = ground(player, mark).y;
            particle(player, "vorago_seal", above(mark, .09));
            particle(player, "vorago_rune", above(mark, .06));
        }
    } else if (name === "tide") {
        particle(player, "vorago_charge", origin);
    } else {
        if (name === "gaze") {
            cast.start = { ...origin, y: p.y };
            cast.length = RANGE;
            cast.width = 1.6;
        } else {
            // The hands close from opposite sides across the player's original position.
            cast.start = { x: p.x + 8*dz, y: p.y, z: p.z - 8*dx };
            cast.dx = -dz;
            cast.dz = dx;
            cast.length = 16;
            cast.width = 2.2;
        }
        for (let i = 0; i <= cast.length; i++) {
            if (i % 3 === 0) particle(player, "vorago_brand", linePoint(cast, i, 0, .06));
            for (const side of [-cast.width, cast.width]) {
                particle(player, "vorago_" + name, linePoint(cast, i, side));
            }
        }
    }
    boss.playAnimation("animation.utilitycraft_ascent_echo." + move.animation);
    player.onScreenDisplay.setActionBar(message(name));
    sound(player, "vorago_" + name);
    state.cast = cast;
}

function recover(state) {
    state.cast = undefined;
    state.next = state.age + (state.fractured ? 19 : 32);
}

function resolveAttack(state) {
    const { cast, player, boss, age, origin } = state;
    const { name, start, dx, dz, damage, impact } = cast;
    const p = player.location;
    const elapsed = age - impact;
    // Give even melee players a jump cue before the leading edge arrives.
    if (name === "tide" && !cast.cued && Math.hypot(p.x-origin.x, p.z-origin.z) <= 2.5 + .75*(elapsed + 6)) {
        cast.cued = true;
        player.onScreenDisplay.setActionBar(message("jump"));
        sound(player, "vorago_jump");
    }
    if (elapsed < 0) return;
    if (elapsed === 0) sound(player, "vorago_" + name + "_hit");
    let hit;
    if (name === "wall") {
        // Sweep eight blocks over sixteen ticks. Use the same opening for the art and hit test.
        const front = -4 + .5*elapsed;
        if (elapsed % 2 === 0) wallRow(player, cast, front, false);
        const x = p.x - start.x, z = p.z - start.z;
        const side = z*dx - x*dz;
        if (!cast.hit && Math.abs(x*dx + z*dz - front) <= .65 && Math.abs(side) <= 8 &&
            Math.abs(side - cast.gap) >= GAP_RADIUS && Math.abs(p.y - start.y) < 3) {
            cast.hit = true;
            shake(player, .33, .27);
            strike(player, boss, damage);
        }
        if (elapsed >= 16) recover(state);
        return;
    } else if (name === "crown") {
        for (const r of [2, 3.5, 5]) {
            const count = Math.ceil(2 * Math.PI * r / .8);
            for (let i = 0; i < count; i++) {
                const angle = 2 * Math.PI * i / count;
                particle(player, "vorago_fire", linePoint(cast, r*Math.cos(angle), r*Math.sin(angle), .05));
            }
        }
        const radius = Math.hypot(p.x - start.x, p.z - start.z);
        hit = radius >= 2 && radius <= 5 && Math.abs(p.y - start.y) < 3;
    } else if (name === "tide") {
        // The ground front starts at the altar edge and travels 15 blocks/second.
        if (elapsed === 0) {
            particle(player, "vorago_tide", origin);
            shake(player, .16, .25);
        }
        const radius = 2.5 + .75*elapsed;
        if (Math.hypot(p.x-origin.x, p.z-origin.z) > radius && elapsed < 40) return;
        hit = p.y - origin.y < .55 && p.y >= origin.y - 1;
    } else if (name === "seal") {
        for (const mark of cast.marks) particle(player, "vorago_eruption", mark);
        hit = cast.marks.some(m => Math.abs(p.y-m.y) < 2.75 && Math.hypot(p.x-m.x, p.z-m.z) <= 2);
    } else {
        for (let i = 0; i <= cast.length; i++) {
            particle(player, name === "gaze" ? "vorago_ray" : "vorago_cut", linePoint(cast, i, 0));
        }
        const x = p.x - start.x, z = p.z - start.z;
        const along = x*dx + z*dz;
        hit = along >= 0 && along <= cast.length && Math.abs(z*dx - x*dz) <= cast.width &&
            Math.abs(p.y-start.y) < (name === "gaze" ? 12 : 3);
    }
    recover(state);
    shake(player, hit ? .33 : .09, .27);
    if (hit) strike(player, boss, damage);
}

function strike(player, boss, damage) {
    player.applyDamage(ascentDamage(player, damage), { cause: EntityDamageCause.magic, damagingEntity: boss });
}

function tick(state) {
    const { player, boss, origin, dimension } = state;
    if (!player.isValid || !boss.isValid || player.dimension.id !== dimension ||
        distance(player.location, origin) > RANGE || ++state.age >= INTRO + 6000) return finish("end");
    if (state.age < CAMERA_OUT) return introduction(state);
    if (state.age === CAMERA_OUT) releaseCamera(player);
    if (state.age < INTRO) return;
    if (state.age === INTRO) {
        boss.triggerEvent("utilitycraft:begin");
        player.sendMessage(message("rules"));
    }
    if (state.cast) return resolveAttack(state);
    const p = player.location;
    boss.setRotation({ x: 0, y: Math.atan2(origin.x - p.x, p.z - origin.z) * 180 / Math.PI });
    if (!state.fractured && boss.getComponent("minecraft:health").currentValue <= 180) {
        state.fractured = true;
        state.volley = 0;
        state.next = state.age + 48;
        sound(player, "vorago_fracture");
        boss.playAnimation("animation.utilitycraft_ascent_echo.fracture");
        shake(player, .32, .53);
        particle(player, "vorago_shards", above(origin, 11));
        player.sendMessage(message("fracture"));
    }
    if (state.age % 40 === 0) particle(player, "vorago_cinders", origin);
    if (state.age >= state.next) warn(state);
}

function start(player) {
    const d = player.dimension;
    const p = player.location;
    const yaw = player.getRotation().y * Math.PI / 180;
    const at = (forward, height, side) => ({
        x: p.x - forward * Math.sin(yaw) + side * Math.cos(yaw), y: p.y + height,
        z: p.z + forward * Math.cos(yaw) + side * Math.sin(yaw),
    });
    const origin = at(18, 0, 0);
    // The recessed base bridges one block of relief. Keep the center at ground level.
    const supported = point => {
        const block = d.getBlock(point);
        return block && !block.isAir && !block.isLiquid;
    };
    if (!supported(above(origin, -1))) return player.sendMessage(message("space"));
    for (const x of [-2, 0, 2]) {
        for (const z of [-2, 0, 2]) {
            const foot = at(18 + z, -1, x);
            if (!supported(foot) && !supported(above(foot, -1))) return player.sendMessage(message("space"));
        }
    }
    // Reserve air for the dial, claws and camera without modifying terrain.
    const clear = (point, radius, height) => {
        const x = Math.floor(point.x), y = Math.floor(point.y), z = Math.floor(point.z);
        return !d.containsBlock(new BlockVolume({ x: x-radius, y, z: z-radius },
            { x: x+radius, y: y+height-1, z: z+radius }), { excludeTypes: ["minecraft:air"] });
    };
    if (!clear(origin, 9, 19) || !clear(at(6, 0, 0), 11, 14) || !clear(at(1, 0, -5), 2, 6)) {
        return player.sendMessage(message("space"));
    }

    const boss = d.spawnEntity(ECHO, origin);
    const state = { player, boss, origin, at, dimension: d.id, age: 0, next: INTRO + 38,
        fractured: false, rightGap: false, volley: 0, cast: undefined, job: undefined };
    duel = state;
    boss.setRotation({ x: 0, y: Math.atan2(origin.x - p.x, p.z - origin.z) * 180 / Math.PI });
    state.job = system.runInterval(() => {
        try {
            tick(state);
        } catch (error) {
            if (duel === state) finish("end");
            console.warn("[Ascent Echo] " + error);
        }
    }, 1);
    introduction(state);
}

system.afterEvents.scriptEventReceive.subscribe(({ id, message: action, sourceEntity: player }) => {
    if (id !== "utilitycraft:ascent" || !(player instanceof Player)) return;
    if (action === "stop") {
        if (duel?.player.id === player.id) finish("end");
    } else if (action === "start") {
        if (duel) return player.sendMessage(message("busy"));
        try {
            start(player);
        } catch (error) {
            if (duel) finish("end");
            player.sendMessage(message("space"));
            console.warn("[Ascent Echo] " + error);
        }
    }
});

world.beforeEvents.entityHurt.subscribe(event => {
    if (!duel) return;
    const id = event.hurtEntity.id;
    if (duel.age < INTRO) {
        if (id === duel.player.id || id === duel.boss.id) event.cancel = true;
    } else if (duel.fractured && id === duel.boss.id) {
        event.damage *= .75;
    }
});

const immuneEffects = new Set(["poison", "fatal_poison", "levitation"]);
world.beforeEvents.effectAdd.subscribe(event => {
    if (event.entity.typeId === ECHO && immuneEffects.has(event.effectType.replace(/^minecraft:/, ""))) {
        event.cancel = true;
    }
});
world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (!duel) return;
    if (deadEntity.id === duel.player.id) finish();
    else if (deadEntity.id === duel.boss.id) finish("victory");
});
world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    if (duel?.player.id === playerId) finish();
});
world.afterEvents.playerSpawn.subscribe(({ player }) => {
    if (duel?.player.id !== player.id) releaseCamera(player);
});
world.afterEvents.worldLoad.subscribe(() => {
    for (const player of world.getAllPlayers()) releaseCamera(player);
    for (const id of ["overworld", "nether", "the_end"]) {
        for (const boss of world.getDimension(id).getEntities({ type: ECHO })) {
            if (boss.id !== duel?.boss.id) boss.remove();
        }
    }
});

// An unloaded altar can outlive a cancelled scene. Do not leave an invulnerable boss behind.
world.afterEvents.entityLoad.subscribe(({ entity }) => {
    if (entity.typeId !== ECHO) return;
    system.run(() => {
        if (entity.isValid && entity.id !== duel?.boss.id) entity.remove();
    });
});
