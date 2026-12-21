import * as DoriosLib from "DoriosLib/index.js";
import { removeStatsCoreEffect } from "../ATCore/StatsCore/effects/state.js";

// Resolve only after eating. The pastille unlocks HP without restoring it
// instantly or clearing unrelated StatsCore effects.
DoriosLib.registry.itemComponent("ascendant:end_provision", {
    onConsume({ source, itemStack }) {
        if (source.typeId !== "minecraft:player") return;
        switch (itemStack.typeId) {
            case "utilitycraft:nacre_pastille":
                removeStatsCoreEffect(source, "crystallized");
                source.addEffect("regeneration", 10 * 20);
                break;
            case "utilitycraft:dusk_preserve":
                source.addEffect("night_vision", 180 * 20);
                source.addEffect("speed", 90 * 20);
                break;
            case "utilitycraft:frostbell_candy":
                source.addEffect("haste", 90 * 20, { amplifier: 1 });
                source.addEffect("slow_falling", 30 * 20);
                break;
        }
    },
});
