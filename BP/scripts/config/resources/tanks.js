export const ABSOLUTE_TANK_CAPACITY = 40_960_000;
export const KYARIUM_TANK_CAPACITY = ABSOLUTE_TANK_CAPACITY * 128;

// DoriosCore scales amounts above 1e9 by 1000, losing sub-bucket transfers.
// Keep a bidirectional pipe buffer in its exact range and persist the rest.
export const TANK_BUFFER = 1_000_000_000;
export function splitTankAmount(total) {
    const reserve = Math.min(KYARIUM_TANK_CAPACITY - TANK_BUFFER, Math.max(0, total - TANK_BUFFER / 2));
    return { reserve, buffer: total - reserve };
}

export const tankVisualTypes = {
    fluid: [
        "milk", "water", "lava", "xp", "heavy_water", "saline_coolant",
        "crude_oil", "petroleum", "diesel", "sulfuric_acid",
        "liquified_aetherium", "dark_matter", "cryofluid",
    ],
    gas: [
        "steam", "hydrogen_gas", "oxygen_gas", "methane_gas",
        "heated_saline_coolant_gas", "fluorine_gas", "hydrogen_fluoride_gas",
        "natural_uranium_hexafluoride_gas", "enriched_uranium_hexafluoride_gas",
        "depleted_uranium_hexafluoride_gas", "nuclear_waste_gas",
    ],
};
