import { BlockVolume, EasingType, EntityDamageCause, HudElement, HudVisibility, InputPermissionCategory, Player, system, world } from "@minecraft/server";
import { distance } from "./spellTarget.js";

const ECHO = "utilitycraft:ascent_echo";
const CAMERA = "utilitycraft:echo_camera";
const FRAME = "§0§8§0§r"; // hud_screen.json only frames titles carrying this formatting prefix.
const CAMERA_OUT = 204;
const INTRO = 214; // Keep the shield through the final fade.
const RANGE = 32;
const WINDUP = 24;
const message = key => ({ translate: "ascent.echo." + key });
const sound = (player, key) => player.playSound("ascendant.ascent." + key);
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
    const { player, boss, job, origin, age } = duel;
    duel = undefined;
    if (job !== undefined) system.clearRun(job);
    try {
        releaseCamera(player);
        if (!player.isValid) return;
        if (age < INTRO) {
            try {
                player.runCommand("stopsound @s ascendant.ascent.nadir_wake");
                player.runCommand("stopsound @s ascendant.ascent.nadir_roar");
            } catch {
                // An interrupted sound may finish normally on restricted servers.
            }
        }
        if (!result) return;
        player.onScreenDisplay.setTitle(message(result), {
            subtitle: message(result + ".line"), fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 15,
        });
        if (result === "victory") {
            sound(player, "rise");
            particle(player, "nadir_cinders", origin);
            for (const h of [4, 8, 12]) particle(player, "nadir_shards", above(origin, h));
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
    if (age % 16 === 0) particle(player, "nadir_cinders", origin);
    switch (age) {
        case 0:
            lockCamera(player);
            player.onScreenDisplay.setTitle(FRAME, {
                subtitle: message("intro"), fadeInDuration: 6, stayDuration: 46, fadeOutDuration: 9,
            });
            shot([9, .65, -4], [18, 2, 0]);
            sound(player, "nadir_wake");
            break;
        case 2:
            shot([12, 1.45, 1], [18, 2.45, 0], 1.8);
            break;
        case 40:
            // Cut across the altar as the six limbs unfold.
            player.onScreenDisplay.setTitle(FRAME, { subtitle: " ", fadeInDuration: 0, stayDuration: 120, fadeOutDuration: 0 });
            shot([10, 2, 10], [18, 5, 0]);
            shake(player, .21, .56);
            particle(player, "nadir_shards", above(origin, 4));
            break;
        case 42:
            shot([8, 12, 6], [18, 10, 0], 2.5);
            break;
        case 96:
            shot([11, 11.4, 0], [18, 11.55, 0]);
            break;
        case 105:
            particle(player, "nadir_shards", at(14.75, 11.55, 0));
            shake(player, .13, .24);
            break;
        case 120:
            shot([4, 1.1, -2], [18, 8.2, 0]);
            sound(player, "nadir_roar");
            break;
        case 122:
            shot([-4, 4.2, -6], [18, 8.5, 0], 2.4);
            break;
        case 126:
            shake(player, .46, .82);
            particle(player, "nadir_shards", above(origin, 11));
            particle(player, "nadir_wave", origin);
            break;
        case 145:
            player.onScreenDisplay.setTitle({ rawtext: [{ text: FRAME + "§6" }, message("title")] }, {
                subtitle: message("epithet"), fadeInDuration: 8, stayDuration: 41, fadeOutDuration: 10,
            });
            break;
        case 194:
            player.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 },
                fadeTime: { fadeInTime: .38, holdTime: .19, fadeOutTime: .38 } });
            break;
    }
}

function attack(state) {
    const { boss, player, age, origin, fractured } = state;
    if (age < state.next) return;
    if (!state.marks) {
        const p = player.location;
        const angle = Math.atan2(p.z - origin.z, p.x - origin.x);
        const side = state.volley++ % 2 === 1;
        const dx = 3.6 * Math.cos(angle + (side ? Math.PI/2 : 0));
        const dz = 3.6 * Math.sin(angle + (side ? Math.PI/2 : 0));
        const marks = [p];
        if (side || fractured) {
            for (const sign of [-1, 1]) marks.push({ x: p.x + dx*sign, y: p.y, z: p.z + dz*sign });
        }
        // In phase two the cross still leaves diagonal escape routes.
        if (side && fractured) {
            for (const sign of [-1, 1]) marks.push({ x: p.x + dz*sign, y: p.y, z: p.z - dx*sign });
        }
        for (const mark of marks) particle(player, "nadir_seal", above(mark, .09));
        boss.playAnimation("animation.utilitycraft_ascent_echo.strike");
        sound(player, "warn");
        state.marks = marks;
        state.next = age + WINDUP;
        return;
    }

    const marks = state.marks;
    state.marks = undefined;
    state.next = age + (fractured ? 17 : 33);
    for (const mark of marks) particle(player, "nadir_eruption", mark);
    sound(player, "impact");
    const p = player.location;
    const hit = marks.some(m => Math.abs(p.y-m.y) < 2.75 && Math.hypot(p.x-m.x, p.z-m.z) <= 2);
    shake(player, hit ? .33 : .09, .27);
    if (hit) player.applyDamage(fractured ? 16 : 12, { cause: EntityDamageCause.magic, damagingEntity: boss });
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
    const p = player.location;
    boss.setRotation({ x: 0, y: Math.atan2(origin.x - p.x, p.z - origin.z) * 180 / Math.PI });
    if (!state.fractured && boss.getComponent("minecraft:health").currentValue <= 180) {
        state.fractured = true;
        sound(player, "nadir_roar");
        particle(player, "nadir_shards", above(origin, 11));
        player.sendMessage(message("fracture"));
    }
    if (state.age % 40 === 0) particle(player, "nadir_cinders", origin);
    attack(state);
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
    const floor = d.getBlock(above(origin, -1));
    if (!floor || floor.isAir || floor.isLiquid) return player.sendMessage(message("space"));
    // Reserve air for the dial, claws and camera without modifying terrain.
    const clear = (point, radius, height) => {
        const x = Math.floor(point.x), y = Math.floor(point.y), z = Math.floor(point.z);
        return !d.containsBlock(new BlockVolume({ x: x-radius, y, z: z-radius },
            { x: x+radius, y: y+height-1, z: z+radius }), { excludeTypes: ["minecraft:air"] });
    };
    if (!clear(origin, 9, 19) || !clear(at(6, 0, 0), 11, 14) || !clear(at(-4, 0, -6), 2, 6)) {
        return player.sendMessage(message("space"));
    }

    const boss = d.spawnEntity(ECHO, origin);
    const state = { player, boss, origin, at, dimension: d.id, age: 0, next: INTRO + 38,
        fractured: false, volley: 0, marks: undefined, job: undefined };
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
    if (!duel || duel.age >= INTRO) return;
    const id = event.hurtEntity.id;
    if (id === duel.player.id || id === duel.boss.id) event.cancel = true;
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
