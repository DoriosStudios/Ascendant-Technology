import * as DoriosLib from "DoriosLib/index.js";

// Old saves can still load these retired block IDs. Restore the original floor once.
const terrain = {
    "utilitycraft:amber_nest": "utilitycraft:amber_grass",
    "utilitycraft:soul_nest": "utilitycraft:soul_grass",
    "utilitycraft:corrupted_nest": "utilitycraft:corrupted_grass",
    "utilitycraft:ossuary_nest": "utilitycraft:ossuary_ash",
    "utilitycraft:nacre_nest": "utilitycraft:nacre_stone",
};

DoriosLib.registry.blockComponent("utilitycraft:restore_end_terrain", {
    onTick({ block }) {
        const target = terrain[block.typeId];
        if (target) block.setType(target);
    },
});
