export const matrixComponentTiers = ["basic", "advanced", "expert", "ultimate", "absolute", "pure"];

const frames = [
    "minecraft:copper_ingot", "utilitycraft:steel_ingot", "utilitycraft:titanium",
    "utilitycraft:tungsten", "utilitycraft:aetherium_plate", "utilitycraft:aetherium_block",
];

const families = [
    {
        name: "thermal_regulator",
        pattern: [".X.X.", "XNSNX", ".SUS.", "XNSNX", ".X.X."],
        foundation: "utilitycraft:aetherium_plate",
        catalyst: ["minecraft:packed_ice", "utilitycraft:cryofluid_capsule_8"],
    },
    {
        name: "energy_core",
        pattern: ["..X..", ".SNS.", "XNUNX", ".SNS.", "..X.."],
        foundation: "utilitycraft:absolute_chip",
        catalyst: ["minecraft:redstone_block", "utilitycraft:energized_iron_block"],
    },
    {
        name: "containment_matrix",
        pattern: ["X...X", ".SNS.", ".SUS.", ".SNS.", "X...X"],
        foundation: "utilitycraft:refined_aetherium_crystal",
        catalyst: ["utilitycraft:reinforced_titanium_glass", "utilitycraft:reinforced_titanium_glass"],
    },
];

// The untiered IDs already exist in development saves. Keep them for Basic.
export function matrixComponentId(family, tier) {
    return `utilitycraft:${tier === 0 ? family : `${matrixComponentTiers[tier]}_${family}`}`;
}

function centered(pattern) {
    const blank = ".........";
    return [blank, blank, ...pattern.map(row => `..${row}..`), blank, blank];
}

export const matrixComponentRecipes = families.flatMap(({ name, pattern, foundation, catalyst }) =>
    matrixComponentTiers.map((tier, index) => ({
        family: name,
        tier,
        pattern: centered(pattern),
        ingredients: {
            X: { typeId: frames[index], amount: 1 },
            N: { typeId: "utilitycraft:niobium", amount: 1 },
            S: { typeId: catalyst[index >= 3 ? 1 : 0], amount: 1 },
            U: { typeId: index > 0 ? matrixComponentId(name, index - 1) : foundation, amount: 1 },
        },
        output: { typeId: matrixComponentId(name, index), amount: 1 },
    })));

matrixComponentRecipes.push({
    family: "resonant_casing",
    pattern: [
        "..PPPPP..", ".PAAAAAP.", "PA.N.N.AP", "PAN.T.NAP", "PA.ECE.AP",
        "PAN.T.NAP", "PA.N.N.AP", ".PAAAAAP.", "..PPPPP..",
    ],
    ingredients: {
        P: { typeId: "utilitycraft:aetherium_plate", amount: 1 },
        A: { typeId: "utilitycraft:aetherium", amount: 1 },
        N: { typeId: "utilitycraft:niobium", amount: 1 },
        T: { typeId: "utilitycraft:thermal_regulator", amount: 1 },
        E: { typeId: "utilitycraft:energy_core", amount: 1 },
        C: { typeId: "utilitycraft:reinforced_machine_case", amount: 1 },
    },
    output: { typeId: "utilitycraft:resonant_casing", amount: 1 },
});
