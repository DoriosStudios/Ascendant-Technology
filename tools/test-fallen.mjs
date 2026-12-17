import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

function script(file, api) {
    const code = readFileSync("BP/scripts/features/mobs/" + file + ".js", "utf8");
    const ctx = { system: { runInterval() {} }, Difficulty: { Peaceful: "peaceful" }, ...api };
    runInNewContext(code.replace(/^import .*$/gm, "").replaceAll("export function", "function"), ctx);
    return ctx;
}

test("Tower slots survive repeated visits and award only one chest", () => {
    const props = new Map(), entities = new Map(), loot = [];
    let die, count = 0;
    const world = {
        gameRules: { doMobSpawning: true }, getDifficulty: () => "normal",
        getDynamicProperty: k => props.get(k), setDynamicProperty: (k,v) => props.set(k,v),
        getEntity: id => entities.get(id),
        afterEvents: { entityDie: { subscribe(fn) { die = fn; } } },
    };
    const dimension = {
        id: "minecraft:the_end",
        getBlock: ({y}) => ({
            typeId: y === 77 || y === 105 ? "minecraft:crying_obsidian" : "minecraft:air",
            isAir: true, setType() {},
            getComponent: () => ({ container: { addItem(item) { loot.push(item); } } }),
        }),
        spawnEntity(typeId) {
            const id = String(++count);
            const e = { typeId, id, setDynamicProperty(k,v) { this[k] = v; }, getDynamicProperty(k) { return this[k]; } };
            entities.set(id,e);
            return e;
        },
    };
    const { visitVillage } = script("fallen",{ world, ItemStack: class {} });
    const visit = y => visitVillage({ dimension, location: {x:2072,y,z:136}, onScreenDisplay:{setActionBar(){}} });
    visit(106);
    assert.equal(loot.length,0);
    assert.equal(count,6);
    for (const [i,n] of [1,2,2,3].entries()) {
        visit(78+i*7);
        visit(78+i*7);
        assert.equal(entities.size,6+n);
        for (const e of entities.values()) if (e.typeId.endsWith("champion")) {
            die({deadEntity:e});
            entities.delete(e.id);
        }
    }
    visit(106);
    visit(106);
    assert.equal(loot.length,5);
});

test("Wilderness fills gaps only behind players and respects population and difficulty", () => {
    const world = { gameRules: {doMobSpawning:true}, getDifficulty: () => "peaceful" };
    const { replenish } = script("endWildlife",{ world });
    const mobs = [];
    const player = {
        getGameMode: () => "Survival", location:{x:0,y:80,z:0}, getViewDirection: () => ({x:1,z:0}),
        dimension: {
            id: "minecraft:the_end", heightRange: {max:256}, getEntities: q => q.maxDistance === 56 ? mobs : [],
            isChunkLoaded: () => true, getPlayers: () => [player],
            getTopmostBlock: () => ({y:79,typeId:"utilitycraft:vitrified_stone",above:()=>({isAir:true})}),
            spawnEntity(typeId, p) { assert.ok(p.x < 0); mobs.push({typeId}); },
        },
    };
    replenish(player);
    assert.equal(mobs.length,0);
    world.getDifficulty = () => "normal";
    world.gameRules.doMobSpawning = false;
    replenish(player);
    assert.equal(mobs.length,0);
    world.gameRules.doMobSpawning = true;
    for (let i=0;i<8;i++) replenish(player);
    assert.equal(mobs.length,3);
});
