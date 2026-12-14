import { BlockPermutation, EquipmentSlot, GameMode, ItemStack, system, world } from "@minecraft/server";
import { crusherRecipes } from "../../ATCore/processing/recipeTables.js";

const blockTag = "minecraft:is_pickaxe_item_destructible";
const ores = /(?:_ore|:ancient_debris)$/;
const logs = /(?:_log|_wood|_stem|_hyphae|:bamboo_block|^utilitycraft:(?:stripped_)?(?:emberwood|soul_deadwood)(?:_bark)?)$/;
const tillable = new Set(["minecraft:grass_block", "minecraft:dirt", "minecraft:dirt_path"]);
const growth = new Map([
    ["minecraft:wheat", 7], ["minecraft:carrots", 7], ["minecraft:potatoes", 7], ["minecraft:beetroot", 7],
]);
const earthDrops = new Map([
    ["minecraft:dirt", "minecraft:bone_meal"], ["minecraft:grass_block", "minecraft:bone_meal"],
    ["minecraft:gravel", "minecraft:flint"], ["minecraft:clay", "minecraft:clay_ball"],
    ["minecraft:sand", "minecraft:quartz"], ["minecraft:red_sand", "minecraft:quartz"],
    ["minecraft:soul_sand", "minecraft:glowstone_dust"],
]);
const soil = new Set([...earthDrops.keys(), "minecraft:coarse_dirt", "minecraft:rooted_dirt", "minecraft:podzol",
    "minecraft:mycelium", "minecraft:mud", "minecraft:soul_soil", "minecraft:snow", "minecraft:snow_layer",
    "utilitycraft:end_sand", "utilitycraft:corrupted_grass", "utilitycraft:soul_grass"]);
const hammerStones = /^minecraft:(?:stone|cobblestone|andesite|diorite|granite|deepslate|cobbled_deepslate|tuff|calcite|dripstone_block|blackstone|basalt|netherrack|end_stone|sandstone|red_sandstone)$/;
const adjacent = [[-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1], [0, -1, 0], [0, 1, 0]];
const branches = [...adjacent, [-1, 1, 0], [1, 1, 0], [0, 1, -1], [0, 1, 1],
    [-1, -1, 0], [1, -1, 0], [0, -1, -1], [0, -1, 1]];
const profiles = {
    "utilitycraft:kyarium_axe": { tree: 48, strip: 48 },
    "utilitycraft:kyarium_pickaxe": { vein: 48 },
    "utilitycraft:kyarium_shovel": { dig: 2, bonus: true },
    "utilitycraft:kyarium_hammer": { hammer: true },
    "utilitycraft:kyarium_hoe": { farm: 2, doubleHarvest: true },
    "utilitycraft:kyarium_paxel": { tree: 12, vein: 12, strip: 12, dig: 1 },
    "utilitycraft:kyarium_aiot": { tree: 12, vein: 12, strip: 12, dig: 1, farm: 1 },
};

const active = new Set();

function survival(player) {
    return player?.isValid && player.getGameMode() === GameMode.Survival;
}

function at(dimension, location) {
    try {
        const block = dimension.getBlock(location);
        return block?.isValid ? block : undefined;
    } catch {
        return undefined;
    }
}

function offset({ x, y, z }, dx, dy, dz) {
    return { x: x + dx, y: y + dy, z: z + dz };
}

function plane(player, origin, radius) {
    const { x, y, z } = player.getViewDirection();
    const axis = Math.abs(y) >= Math.max(Math.abs(x), Math.abs(z)) ? "y" : Math.abs(x) > Math.abs(z) ? "x" : "z";
    const positions = [];
    for (let a = -radius; a <= radius; a++) {
        for (let b = -radius; b <= radius; b++) {
            if (a || b) positions.push(offset(origin, axis === "x" ? 0 : a, axis === "y" ? 0 : axis === "x" ? a : b, axis === "z" ? 0 : b));
        }
    }
    return positions;
}

function flat(origin, radius) {
    const positions = [origin];
    for (let x = -radius; x <= radius; x++) {
        for (let z = -radius; z <= radius; z++) {
            if (x || z) positions.push(offset(origin, x, 0, z));
        }
    }
    return positions;
}

function* connected(dimension, origin, matches, limit, offsets) {
    const pending = [origin];
    const seen = new Set([`${origin.x},${origin.y},${origin.z}`]);
    let found = 0;
    for (const location of pending) {
        if (location !== origin) {
            const block = at(dimension, location);
            if (!block || !matches(block)) continue;
            yield block;
            if (++found === limit) return;
        }
        for (const [x, y, z] of offsets) {
            const next = offset(location, x, y, z);
            const key = `${next.x},${next.y},${next.z}`;
            if (seen.has(key)) continue;
            seen.add(key);
            pending.push(next);
        }
    }
}

function enchant(tool, name) {
    return tool.getComponent("minecraft:enchantable")?.getEnchantment(name)?.level ?? 0;
}

function spendDurability(tool, player, amount) {
    if (!amount) return;
    const durability = tool.getComponent("minecraft:durability");
    if (!durability) return;
    if (durability.damage + amount >= durability.maxDurability) {
        player.getComponent("minecraft:equippable").setEquipment(EquipmentSlot.Mainhand);
        player.playSound("random.break");
    } else {
        durability.damage += amount;
        player.getComponent("minecraft:equippable").setEquipment(EquipmentSlot.Mainhand, tool);
    }
}

function runArea(player, toolId, blocks, action, onStart) {
    if (active.has(player.id)) return;
    const playerId = player.id;
    active.add(playerId);
    system.runJob((function* () {
        try {
            if (!survival(player)) return;
            const dimension = player.dimension;
            const slot = player.selectedSlotIndex;
            const createToolSnapshot = () => player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
            let tool = createToolSnapshot();
            if (tool?.typeId !== toolId || (onStart && !onStart(tool))) return;
            const useChance = 1 / (1 + enchant(tool, "unbreaking"));
            let damage = 0;
            let count = 0;
            for (const block of blocks) {
                if (block?.isValid && action(block, tool) && Math.random() < useChance) damage++;
                if (damage) {
                    const durability = tool.getComponent("minecraft:durability");
                    if (durability.damage + damage >= durability.maxDurability) break;
                }
                if (++count % 6 !== 0) continue;
                spendDurability(tool, player, damage);
                damage = 0;
                yield;
                if (!survival(player) || player.dimension.id !== dimension.id || player.selectedSlotIndex !== slot) return;
                tool = createToolSnapshot();
                if (tool?.typeId !== toolId) return;
            }
            spendDurability(tool, player, damage);
        } catch (error) {
            console.warn(`[AT] Kyarium tool action stopped: ${error}`);
        } finally {
            active.delete(playerId);
        }
    })());
}

function mine(block, tool, drops, multiplier = 1, replacement = "minecraft:air") {
    const loot = drops ?? world.getLootTableManager().generateLootFromBlock(block, tool);
    if (!loot) return false;
    const center = block.center();
    block.setType(replacement);
    if (world.gameRules.doTileDrops !== false) {
        for (const stack of loot) {
            let remaining = stack.amount * multiplier;
            while (remaining > 0) {
                const item = stack.clone();
                item.amount = Math.min(remaining, item.maxAmount);
                block.dimension.spawnItem(item, center);
                remaining -= item.amount;
            }
        }
    }
    return true;
}

function processed(block, tool) {
    if (enchant(tool, "silk_touch")) return undefined;
    const id = block.typeId.replace(/^minecraft:lit_(?=(?:deepslate_)?redstone_ore$)/, "minecraft:");
    const recipe = crusherRecipes[id];
    if (!recipe?.output || (recipe.required ?? 1) !== 1 || (recipe.tier ?? 0) > 6) return undefined;
    const amount = (recipe.amount ?? 1) * (Math.random() < 0.33 * enchant(tool, "fortune") ? 2 : 1);
    const output = new ItemStack(recipe.output);
    const stacks = [];
    for (let remaining = amount; remaining > 0; remaining -= output.amount) {
        output.amount = Math.min(remaining, output.maxAmount);
        stacks.push(output.clone());
    }
    return stacks;
}

function hammerTarget(permutation) {
    return permutation.hasTag(blockTag) && (ores.test(permutation.type.id) || hammerStones.test(permutation.type.id)
        || permutation.hasTag("utilitycraft:compressed_siftable"));
}

function byPosition(dimension, positions) {
    return positions.map(location => at(dimension, location));
}

world.beforeEvents.playerBreakBlock.subscribe(event => {
    const { block, itemStack, player } = event;
    if (event.cancel || itemStack?.typeId !== "utilitycraft:kyarium_hammer" || !survival(player)
        || active.has(player.id) || !hammerTarget(block.permutation) || enchant(itemStack, "silk_touch")) return;
    const id = block.typeId;
    const recipe = crusherRecipes[id.replace(/^minecraft:lit_(?=(?:deepslate_)?redstone_ore$)/, "minecraft:")];
    if (!recipe?.output || (recipe.required ?? 1) !== 1 || (recipe.tier ?? 0) > 6) return;
    const { dimension, location } = block;
    const positions = [location, ...plane(player, location, 1)];
    event.cancel = true;
    system.run(() => {
        if (at(dimension, location)?.typeId !== id || !survival(player) || player.dimension.id !== dimension.id) return;
        runArea(player, itemStack.typeId, byPosition(dimension, positions), (candidate, tool) =>
            hammerTarget(candidate.permutation) && mine(candidate, tool, processed(candidate, tool)),
        () => at(dimension, location)?.typeId === id);
    });
});

world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation, itemStackBeforeBreak, player }) => {
    const toolId = itemStackBeforeBreak?.typeId;
    const profile = profiles[toolId];
    if (!profile || !survival(player) || active.has(player.id)) return;
    const id = brokenBlockPermutation.type.id;
    const { dimension, location } = block;
    const bonus = profile.bonus && earthDrops.get(id);
    if (bonus && world.gameRules.doTileDrops !== false && Math.random() < 0.2) {
        dimension.spawnItem(new ItemStack(bonus), block.center());
    }
    if (profile.hammer && hammerTarget(brokenBlockPermutation)) {
        runArea(player, toolId, byPosition(dimension, plane(player, location, 1)), (candidate, tool) =>
            hammerTarget(candidate.permutation) && mine(candidate, tool, processed(candidate, tool)));
    } else if (!player.isSneaking) return;
    else if (profile.vein && ores.test(id)) {
        const veinId = id.replace(":lit_", ":");
        const matches = candidate => candidate.typeId.replace(":lit_", ":") === veinId;
        runArea(player, toolId, connected(dimension, location, matches, profile.vein, adjacent), mine);
    } else if (profile.tree && logs.test(id)) {
        const matches = candidate => candidate.typeId === id;
        runArea(player, toolId, connected(dimension, location, matches, profile.tree, branches), mine);
    } else if (profile.dig && soil.has(id)) {
        runArea(player, toolId, byPosition(dimension, plane(player, location, profile.dig)), (candidate, tool) =>
            soil.has(candidate.typeId) && mine(candidate, tool));
    }
});

function strip(block, strippedType) {
    const states = block.permutation.getAllStates();
    const axis = states["minecraft:block_face"] !== undefined ? "minecraft:block_face" : "pillar_axis";
    block.setPermutation(BlockPermutation.resolve(strippedType, states[axis] ? { [axis]: states[axis] } : undefined));
    return true;
}

function canTill(block) {
    return tillable.has(block.typeId) && at(block.dimension, offset(block.location, 0, 1, 0))?.isAir;
}

world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    const { block, itemStack, player } = event;
    const profile = profiles[itemStack?.typeId];
    if (event.cancel || event.isFirstEvent === false || !profile || !survival(player) || active.has(player.id)) return;
    const id = block.typeId;
    const { dimension, location } = block;
    const growthStage = growth.get(id);
    const crop = profile.farm && growthStage !== undefined && block.permutation.getState("growth") === growthStage;
    const till = profile.farm && event.blockFace !== "Down" && canTill(block);
    const strippedType = profile.strip && logs.test(id) && !id.includes(":stripped_")
        ? id.replace(":", ":stripped_") : undefined;
    if (strippedType) {
        try {
            BlockPermutation.resolve(strippedType);
        } catch {
            return;
        }
    }
    if (!crop && !till && !strippedType) return;
    event.cancel = true;
    system.run(() => {
        if (!survival(player) || player.dimension.id !== dimension.id || at(dimension, location)?.typeId !== id) return;
        if (strippedType) {
            const origin = at(dimension, location);
            const neighbors = connected(dimension, location, candidate => candidate.typeId === id, profile.strip - 1, branches);
            const targets = (function* () { yield origin; yield* neighbors; })();
            runArea(player, itemStack.typeId, targets, candidate => candidate.typeId === id && strip(candidate, strippedType));
        } else {
            runArea(player, itemStack.typeId, byPosition(dimension, flat(location, profile.farm)), (candidate, tool) => {
                if (crop) {
                    const age = growth.get(candidate.typeId);
                    if (age === undefined || candidate.permutation.getState("growth") !== age) return false;
                    return mine(candidate, tool, undefined, profile.doubleHarvest ? 2 : 1);
                }
                if (!canTill(candidate)) return false;
                candidate.setType("minecraft:farmland");
                return true;
            });
        }
    });
});
