// @ts-check

import { registerOverclockFuels } from "../../ATCore/overclock/index.js";

const fuels = {
    "utilitycraft:titanium": {
        duration: 500,
        power: 1,
        effectiveness: 1.25,
    },
    "minecraft:copper_ingot": {
        duration: 400,
        power: 0.5,
        effectiveness: 2,
    },
    "utilitycraft:energized_iron_ingot": {
        duration: 50,
        power: 3,
        effectiveness: 1.5,
    },
    "utilitycraft:niobium": {
        duration: 600,
        power: 4,
        effectiveness: 2.25,
    },
    "utilitycraft:unstable_niobium": {
        duration: 720,
        power: 5,
        effectiveness: 2.5,
    },
};

const fuelBlocks = {
    "utilitycraft:titanium_block": "utilitycraft:titanium",
    "minecraft:copper_block": "minecraft:copper_ingot",
    "utilitycraft:energized_iron_block": "utilitycraft:energized_iron_ingot",
    "utilitycraft:niobium_block": "utilitycraft:niobium",
};

registerOverclockFuels(fuels);
registerOverclockFuels(Object.fromEntries(Object.entries(fuelBlocks).map(([block, ingot]) => {
    const fuel = fuels[ingot];
    return [block, { ...fuel, duration: fuel.duration * 9 }];
})));
