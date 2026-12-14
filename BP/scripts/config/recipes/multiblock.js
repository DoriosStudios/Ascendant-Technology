import * as DoriosLib from "DoriosLib/index.js";

DoriosLib.registry.registerCrafterRecipe({
    "aetherium_plate,tungsten,aetherium_plate,tungsten,titanium_case,tungsten,aetherium_plate,tungsten,aetherium_plate": {
        "output": "utilitycraft:aetherium_case",
        "amount": 4
    },
    "air,aetherium_plate,air,aetherium_plate,titanium_plated_block,aetherium_plate,air,aetherium_plate,air": {
        "output": "utilitycraft:aetherium_plated_block",
        "amount": 4
    },
    "aetherium_plated_block,aetherium_plated_block,air,aetherium_plated_block,aetherium_plated_block,air,air,air,air": {
        "output": "utilitycraft:aetherium_bricks",
        "amount": 4
    },
    "glass,glass,glass,glass,aetherium_plate,glass,glass,glass,glass": {
        "output": "utilitycraft:tempered_aetherium_glass",
        "amount": 8
    },
    "tungsten,tempered_aetherium_glass,tungsten,tempered_aetherium_glass,aetherium_plate,tempered_aetherium_glass,tungsten,tempered_aetherium_glass,tungsten": {
        "output": "utilitycraft:reinforced_aetherium_glass",
        "amount": 4
    },
    "black_dye,aetherium_plated_block,yellow_dye,air,air,air,air,air,air": {
        "output": "utilitycraft:aetherium_hazard_block",
        "amount": 1
    },
    "aetherium_plate,tungsten,aetherium_plate,tungsten,air,tungsten,aetherium_plate,tungsten,aetherium_plate": {
        "output": "utilitycraft:aetherium_vent_panel",
        "amount": 4
    },
    "aetherium_plate,absolute_chip,aetherium_plate,refined_aetherium_crystal,aetherium_case,refined_aetherium_crystal,aetherium_plate,expert_fluid_tank,aetherium_plate": {
        "output": "utilitycraft:fluid_crystallizer",
        "amount": 1
    },
    "air,energy_cable,air,energy_cable,aetherium_case,energy_cable,air,energy_cable,air": {
        "output": "utilitycraft:aetherium_energy_port",
        "amount": 1
    },
    "air,fluid_pipe,air,fluid_pipe,aetherium_case,fluid_pipe,air,fluid_pipe,air": {
        "output": "utilitycraft:aetherium_fluid_port",
        "amount": 1
    },
    "air,item_conduit,air,item_conduit,aetherium_case,item_conduit,air,item_conduit,air": {
        "output": "utilitycraft:aetherium_item_port",
        "amount": 1
    },
    "titanium,tungsten,titanium,tungsten,glass,tungsten,titanium,tungsten,titanium": {
        "output": "utilitycraft:reinforced_titanium_glass",
        "amount": 1
    },
    "titanium_plated_block,titanium_plated_block,air,titanium_plated_block,titanium_plated_block,air,air,air,air": {
        "output": "utilitycraft:titanium_bricks",
        "amount": 4
    },
    "titanium_plate,diamond_dust,titanium_plate,diamond_dust,tungsten,diamond_dust,titanium_plate,diamond_dust,titanium_plate": {
        "output": "utilitycraft:titanium_case",
        "amount": 1
    },
    "titanium_plate,energy_cable,titanium_plate,energy_cable,titanium_case,energy_cable,titanium_plate,energy_cable,titanium_plate": {
        "output": "utilitycraft:titanium_energy_port",
        "amount": 1
    },
    "titanium_plate,fluid_pipe,titanium_plate,fluid_pipe,titanium_case,fluid_pipe,titanium_plate,fluid_pipe,titanium_plate": {
        "output": "utilitycraft:titanium_fluid_port",
        "amount": 1
    },
    "black_dye,titanium_plated_block,yellow_dye,air,air,air,air,air,air": {
        "output": "utilitycraft:titanium_hazard_block",
        "amount": 1
    },
    "titanium_plate,item_conduit,titanium_plate,item_conduit,titanium_case,item_conduit,titanium_plate,item_conduit,titanium_plate": {
        "output": "utilitycraft:titanium_item_port",
        "amount": 1
    },
    "titanium_plate,tungsten,titanium_plate,tungsten,titanium_plate,tungsten,titanium_plate,tungsten,titanium_plate": {
        "output": "utilitycraft:titanium_plated_block",
        "amount": 1
    },
    "titanium_plate,tungsten,titanium_plate,tungsten,air,tungsten,titanium_plate,tungsten,titanium_plate": {
        "output": "utilitycraft:titanium_vent_panel",
        "amount": 1
    }
});

DoriosLib.registry.registerInfuserRecipe({
    "utilitycraft:titanium_dust|minecraft:glass": { output: "utilitycraft:tempered_titanium_glass", required: 8 },
});
