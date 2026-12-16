import { STATSCORE_ICONS } from "./config/presentation.js";
export { STATSCORE_ICONS } from "./config/presentation.js";

function normalizeLabel(label) {
    return String(label ?? "")
        .replace(/§./g, "")
        .trim()
        .toLowerCase();
}

export function getElementIcon(elementId) {
    switch (normalizeLabel(elementId)) {
        case "plant":
            return STATSCORE_ICONS.plant;
        case "poison":
            return STATSCORE_ICONS.poison;
        case "frost":
        case "ice":
            return STATSCORE_ICONS.ice;
        case "fire":
            return STATSCORE_ICONS.fire;
        case "lightning":
        case "shock":
            return STATSCORE_ICONS.lightning;
        case "darkness":
        case "dark":
            return STATSCORE_ICONS.darkness;
        case "light":
        case "blessing":
        case "blessed":
            return STATSCORE_ICONS.holy;
        case "wind":
            return STATSCORE_ICONS.wind;
        case "void":
            return STATSCORE_ICONS.void;
        case "earth":
            return STATSCORE_ICONS.earth;
        case "water":
            return STATSCORE_ICONS.water;
        default:
            return STATSCORE_ICONS.unknown;
    }
}

const attributeGlyphs = {
    "attack multiplier": "attackMulti", "damage multiplier": "attackMulti",
    "armor penetration": "armorPenetration", "knockback": "knockback",
    "knockback resistance": "knockbackRes", "projectile damage": "projectileDamage",
    "projectile protection": "projectileResistance", "projectile resistance": "projectileResistance",
    "poison resistance": "potionResistance", "potion resistance": "potionResistance",
    "fire protection": "fireProtection", "fire resistance": "fireProtection",
    "ranged critical chance": "rangedCritChance", "ranged crit chance": "rangedCritChance",
    "thorns": "thorns", "healing efficiency": "healingEfficiency",
    "health regeneration": "healthRegen", "cooldown reduction": "cooldownReduction",
    "extra jumps": "extraJumps", "extra jump": "extraJumps", "max mana": "mana",
    "mana regeneration": "manaRegen", "mana steal": "manaSteal",
};

export function getAttributeIcon(label, context = "") {
    const normalized = normalizeLabel(label);
    const normalizedContext = normalizeLabel(context);
    const key = attributeGlyphs[normalized];
    if (key) return STATSCORE_ICONS[key];

    if (normalized.includes("critical multiplier")) return STATSCORE_ICONS.criticalMultiplier;
    if (normalized.includes("critical chance")) return STATSCORE_ICONS.criticalChance;
    if (normalized.includes("critical damage")) return STATSCORE_ICONS.criticalDamage;
    if (normalized.includes("damage reduction") || normalized.includes("resilience")) return STATSCORE_ICONS.damageReduction;
    if (normalized.includes("attack damage") || normalized.includes("bonus damage") || normalized.includes("extra damage")) {
        return STATSCORE_ICONS.attackDamage;
    }
    if (normalized.includes("preserv")) {
        return normalizedContext === "support" ? STATSCORE_ICONS.preservingArmor : STATSCORE_ICONS.preservingTool;
    }
    if (normalized.includes("evasion") || normalized.includes("negate")) return STATSCORE_ICONS.evasion;
    if (normalized.includes("scaveng")) return STATSCORE_ICONS.scavenger;
    if (normalized.includes("luck") || normalized.includes("xp")) return STATSCORE_ICONS.luck;
    if (normalized.includes("ore") || normalized.includes("yield") || normalized.includes("drop")) return STATSCORE_ICONS.oreYield;
    if (normalized.includes("lifesteal") || normalized.includes("heal")) return STATSCORE_ICONS.healedHeart;
    if (normalized.includes("penetration") || normalized.includes("armor")) return STATSCORE_ICONS.fullArmor;
    if (normalized.includes("walk") || normalized.includes("feather")) return STATSCORE_ICONS.walkingSpeed;
    if (normalized.includes("swim") || normalized.includes("water")) return STATSCORE_ICONS.swimmingSpeed;
    if (normalized.includes("sweep")) return STATSCORE_ICONS.sweeping;
    if (normalized.includes("charge") || normalized.includes("projectile")) return STATSCORE_ICONS.unknown;
    if (normalized.includes("dimension")) return STATSCORE_ICONS.darkness;
    return STATSCORE_ICONS.unknown;
}

export function getAbilityIcon(label) {
    const normalized = normalizeLabel(label);

    if (normalized.includes("triple trouble")) return STATSCORE_ICONS.tripleTrouble;
    if (normalized.includes("double trouble")) return STATSCORE_ICONS.doubleTrouble;
    if (normalized.includes("bunny jump")) return STATSCORE_ICONS.walkingSpeed;
    if (normalized.includes("ingniter") || normalized.includes("igniter") || normalized.includes("fire")) {
        return STATSCORE_ICONS.fire;
    }
    if (normalized.includes("sweep")) return STATSCORE_ICONS.sweeping;
    if (normalized.includes("bleed")) return STATSCORE_ICONS.blood;
    if (normalized.includes("luck")) return STATSCORE_ICONS.luck;
    if (normalized.includes("mark") || normalized.includes("skewer")) return STATSCORE_ICONS.mark;
    if (normalized.includes("retaliat")) return STATSCORE_ICONS.retaliation;
    if (normalized.includes("operator")) return STATSCORE_ICONS.operator;
    if (normalized.includes("berserk") || normalized.includes("rage")) return STATSCORE_ICONS.rage;
    if (normalized.includes("wind launch")) return STATSCORE_ICONS.wind;
    if (normalized.includes("poison")) return STATSCORE_ICONS.poison;
    if (normalized.includes("feather") || normalized.includes("dash")) return STATSCORE_ICONS.walkingSpeed;
    if (normalized.includes("armored") || normalized.includes("tough") || normalized.includes("spikes")) return STATSCORE_ICONS.fullArmor;
    if (normalized.includes("clarity")) return STATSCORE_ICONS.healedHeart;
    if (normalized.includes("perfect guard") || normalized.includes("blast ward")) return STATSCORE_ICONS.fullArmor;
    if (normalized.includes("overcharge")) return STATSCORE_ICONS.lightning;
    if (normalized.includes("soul collector")) return STATSCORE_ICONS.soul;
    if (normalized.includes("dimensional")) return STATSCORE_ICONS.darkness;
    if (normalized.includes("phase step")) return STATSCORE_ICONS.walkingSpeed;
    if (normalized.includes("scaveng")) return STATSCORE_ICONS.scavenger;
    if (normalized.includes("reaper")) return STATSCORE_ICONS.death;
    if (
        normalized.includes("crush")
        || normalized.includes("gardener")
        || normalized.includes("forger")
        || normalized.includes("aftershock")
        || normalized.includes("worm")
    ) {
        return STATSCORE_ICONS.pickaxe;
    }
    if (
        normalized.includes("harpoon")
        || normalized.includes("pinning shot")
        || normalized.includes("ballista")
        || normalized.includes("arrow volley")
        || normalized.includes("primal")
    ) {
        return STATSCORE_ICONS.sword;
    }
    return STATSCORE_ICONS.unknown;
}

export function getProgressionIcon(category) {
    switch (normalizeLabel(category)) {
        case "offensive":
            return STATSCORE_ICONS.offensiveLevelUp;
        case "mining":
            return STATSCORE_ICONS.miningLevelUp;
        case "defensive":
            return STATSCORE_ICONS.defensiveLevelUp;
        case "utility":
            return STATSCORE_ICONS.abilityLevelUp;
        default:
            return STATSCORE_ICONS.unknown;
    }
}

export function uniqueIcons(values) {
    return [...new Set((values ?? []).map(value => String(value ?? "").trim()).filter(Boolean))].join(" ");
}
