import { EasingType, Player, system, world } from "@minecraft/server";
import { distance } from "./spellTarget.js";

const ECHO = "utilitycraft:ascent_echo";
const CAMERA = "utilitycraft:echo_camera";
const message = key => ({ translate: "ascent.echo." + key });
const sound = (player, key) => player.playSound("ascendant.ascent." + key);
let duel;

function releaseCamera(player) {
    if (player?.isValid && player.getDynamicProperty(CAMERA)) {
        player.camera.clear();
        player.setDynamicProperty(CAMERA, undefined);
    }
}

function finish(result) {
    const { player, boss, job, origin } = duel;
    duel = undefined;
    system.clearRun(job);
    try {
        releaseCamera(player);
        if (!player.isValid || !result) return;
        player.onScreenDisplay.setTitle(message(result), {
            subtitle: message(result + ".line"), fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 15,
        });
        if (result === "victory") {
            sound(player, "rise");
            player.spawnParticle("utilitycraft:rift_gate", origin);
            player.spawnParticle("utilitycraft:prism_shatter", { ...origin, y: origin.y + 2.5 });
        }
    } finally {
        if (boss.isValid && result !== "victory") boss.remove();
    }
}

function tick(state) {
    const { player, boss, origin, dimension } = state;
    if (!player.isValid || !boss.isValid || player.dimension.id !== dimension ||
        distance(player.location, origin) > 16 || ++state.age >= 2400) return finish("end");

    boss.lookAt(player.getHeadLocation());
    if (state.age < 60) {
        if (state.age % 12 === 0) player.spawnParticle("utilitycraft:rift_gate", origin);
        return;
    }
    if (state.age === 60) {
        releaseCamera(player);
        boss.triggerEvent("utilitycraft:begin");
        player.sendMessage(message("rules"));
    }

    const hp = boss.getComponent("minecraft:health").currentValue;
    if (hp <= 50 && !state.fractured) {
        state.fractured = true;
        player.spawnParticle("utilitycraft:prism_shatter", boss.getHeadLocation());
        player.sendMessage(message("fracture"));
    }
    if (state.age % 10 === 0) {
        player.onScreenDisplay.setActionBar("§b" + "◆ ".repeat(3 - state.hits) + "§8" + "◇ ".repeat(state.hits));
    }
    if (state.age < state.next) return;
    if (!state.mark) {
        // Lock the aim for the entire 1.2 s lifetime of rift_warning.
        state.mark = player.location;
        player.spawnParticle("utilitycraft:rift_warning", { ...state.mark, y: state.mark.y + 0.08 });
        sound(player, "warn");
        state.next += 24;
        return;
    }

    const mark = state.mark;
    state.mark = undefined;
    state.next += state.fractured ? 16 : 36;
    boss.playAnimation("animation.utilitycraft_fallen_champion.strike");
    player.spawnParticle("utilitycraft:rift_sparks", mark);
    sound(player, "impact");
    const p = player.location;
    if (Math.abs(p.y - mark.y) < 2 && Math.hypot(p.x - mark.x, p.z - mark.z) <= 1.5) {
        if (++state.hits === 3) return finish("defeat");
        player.sendMessage(message("hit"));
    }
}

function start(player) {
    const d = player.dimension;
    const p = player.location;
    const yaw = player.getRotation().y * Math.PI / 180;
    const at = (forward, height) => ({
        x: p.x - forward * Math.sin(yaw), y: p.y + height, z: p.z + forward * Math.cos(yaw),
    });
    const origin = at(6, 0);
    for (let i = 1; i <= 6; i++) {
        for (let h = 0; h < 3; h++) {
            if (!d.getBlock(at(i, h))?.isAir) return player.sendMessage(message("space"));
        }
    }
    const floor = d.getBlock(at(6, -1));
    if (!floor || floor.isAir || floor.isLiquid) return player.sendMessage(message("space"));

    const boss = d.spawnEntity(ECHO, origin);
    const state = { player, boss, origin, dimension: d.id, age: 0, hits: 0, next: 90, fractured: false, mark: undefined, job: 0 };
    duel = state;
    state.job = system.runInterval(() => {
        try {
            tick(state);
        } catch (error) {
            if (duel === state) finish("end");
            console.warn("[Ascent Echo] " + error);
        }
    }, 1);
    player.setDynamicProperty(CAMERA, true);
    player.camera.setCamera("minecraft:free", {
        location: at(2.8, 1), facingLocation: at(6, 1.9),
        easeOptions: { easeTime: 2.3, easeType: EasingType.InOutSine },
    });
    player.onScreenDisplay.setTitle(message("title"), {
        subtitle: message("intro"), fadeInDuration: 8, stayDuration: 40, fadeOutDuration: 12,
    });
    sound(player, "open");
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
});
