const materials = {
    A: "utilitycraft:aetherium_plate",
    N: "utilitycraft:niobium",
    L: "minecraft:glowstone_dust",
    K: "utilitycraft:kyarium",
    C: "utilitycraft:resonant_casing",
    E: "utilitycraft:advanced_energy_core",
    T: "utilitycraft:advanced_thermal_regulator",
    M: "utilitycraft:advanced_containment_matrix",
    I: "utilitycraft:incandescent_niobium",
    B: "utilitycraft:divine_rod_blank",
    R: "utilitycraft:divine_rod",
    P: "utilitycraft:kyarium_pickaxe",
    X: "utilitycraft:kyarium_axe",
    S: "utilitycraft:kyarium_shovel",
    H: "utilitycraft:kyarium_hoe",
    W: "utilitycraft:kyarium_sword",
    F: "utilitycraft:kyarium_paxel",
};

function matrixRecipe(family, pattern, amount = 1) {
    const symbols = new Set(pattern.join("").replaceAll(".", ""));
    return {
        family,
        pattern,
        ingredients: Object.fromEntries([...symbols].map(symbol => [
            symbol, { typeId: materials[symbol], amount: 1 },
        ])),
        output: { typeId: `utilitycraft:${family}`, amount },
    };
}

function equipment(part, head, lower) {
    return matrixRecipe(`kyarium_${part}`, [
        "..AAAAA..", ".A..T..A.", `A${head[0]}A`, `A${head[1]}A`, `A${head[2]}A`,
        `A${lower[0]}A`, `A${lower[1]}A`, ".A..E..A.", "..AACAA..",
    ]);
}

export const kyariumEquipmentRecipes = [
    matrixRecipe("incandescent_niobium", [
        ".........", "..L.L.L..", ".LAN.NAL.", ".A.NLN.A.", ".LNLELNL.",
        ".A.NLN.A.", ".LAN.NAL.", "..L.L.L..", ".........",
    ], 4),
    matrixRecipe("divine_rod_blank", [
        "....A....", "...ALA...", "..A.I.A..", ".A..I..A.", "AT.ICI.TA",
        ".A..I..A.", "..A.I.A..", "...ALA...", "....A....",
    ], 4),
    matrixRecipe("divine_rod", [
        "..LLLLL..", ".L..T..L.", "L...B...L", "L.N.B.N.L", "L.N.M.N.L",
        "L.N.B.N.L", "L...B...L", ".L..E..L.", "..LLLLL..",
    ], 8),
    equipment("sword", ["...K...", "..ANA..", "...K..."], [".NNRNN.", "...R..."]),
    equipment("pickaxe", [".ANKNA.", ".K.R.N.", "...R..."], ["..NRN..", "...R..."]),
    equipment("axe", [".ANK...", ".ANKR..", "..N.R.."], ["..N.R..", "....R.."]),
    equipment("shovel", ["..NKN..", "..ARA..", "...N..."], ["...R...", "..NRN.."]),
    equipment("hoe", [".NKNN..", ".A..R..", "....R.."], ["...NR..", "....R.."]),
    equipment("hammer", [".NNKNN.", "NAKRKAN", ".NNRNN."], ["...R...", "..NRN.."]),
    equipment("paxel", ["..NPN..", ".XKRNS.", "..NRN.."], ["..NRN..", "...R..."]),
    equipment("aiot", [".NWHFN.", ".NKRNN.", "..NRN.."], ["..NRN..", "...R..."]),
    equipment("helmet", [".NAKAN.", ".KN.NK.", ".NN.NN."], ["..N.N..", "...M..."]),
    equipment("chestplate", [".KNMNK.", ".ANANA.", "..NKN.."], ["..NAN..", "..NKN.."]),
    equipment("leggings", [".NNKNN.", ".NNMNN.", ".NK.KN."], [".NN.NN.", ".NN.NN."]),
    equipment("boots", [".N...N.", ".NN.NN.", ".NN.NN."], [".NK.KN.", ".NNMNN."]),
];
