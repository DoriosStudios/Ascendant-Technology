import * as DoriosLib from "DoriosLib/index.js";

const LIFT_TICKS = 3 * 20;
const GLIDE_TICKS = 10 * 20;

function launch(player) {
    if (!player?.isValid || player.typeId !== "minecraft:player" || player.isSneaking) return;
    if (player.getEffect("minecraft:levitation")) return;

    // Cover the entire flight even if the flower or its chunk unloads during ascent.
    const protection = LIFT_TICKS + GLIDE_TICKS;
    const current = player.getEffect("minecraft:slow_falling");
    if (!current || current.duration < protection) {
        player.addEffect("minecraft:slow_falling", protection, {
            amplifier: current?.amplifier ?? 0,
            showParticles: false,
        });
    }
    player.addEffect("minecraft:levitation", LIFT_TICKS, { amplifier: 11 });
}

DoriosLib.registry.blockComponent("utilitycraft:skybell_launch", {
    onStepOn({ entity }) {
        launch(entity);
    },
    onPlayerInteract({ player }) {
        launch(player);
    },
});
