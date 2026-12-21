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
        id: "minecraft:the_end", isChunkLoaded: () => true,
        getBlock: ({y}) => ({
            typeId: y === 77 || y === 105 ? "minecraft:crying_obsidian" : "minecraft:air",
            isAir: true, setType() {},
            getComponent: () => ({ container: { addItem(item) { loot.push(item); } } }),
        }),
        spawnEntity(typeId) {
            const id = String(++count);
            const e = { typeId, id, addEffect() {}, setDynamicProperty(k,v) { this[k] = v; }, getDynamicProperty(k) { return this[k]; } };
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


test("Only an intact generation marker can assemble a loaded village", () => {
    let loaded = false, calls = 0, marker = "utilitycraft:fallen_anchor";
    const world = {
        gameRules: {doMobSpawning: false}, afterEvents: {entityDie: {subscribe() {}}},
        structureManager: {placeJigsaw(pool, origin, depth, d, pos) {
            assert.equal(pool, "utilitycraft:fallen_heart");
            assert.equal(origin, "utilitycraft:origin");
            assert.equal(depth, 5);
            assert.deepEqual([pos.x,pos.y,pos.z], [-1768,78,1416]);
            marker = "minecraft:crying_obsidian";
            calls++;
        }},
    };
    const { visitVillage } = script("fallen", {world});
    const player = {location: {x:-1750,y:78,z:1416},dimension:{
        id:"minecraft:the_end", isChunkLoaded: ({x}) => loaded || x !== -1752,
        getBlock: () => ({typeId:marker}),
    }};
    visitVillage(player);
    assert.equal(calls,0);
    loaded = true;
    visitVillage(player);
    visitVillage(player);
    assert.equal(calls,1);
});

test("The Fallen have dedicated animation tracks and valid atlas rectangles", () => {
    const read = p => JSON.parse(readFileSync("RP/" + p, "utf8"));
    for (const name of ["fallen","fallen_champion"]) {
        const id = "utilitycraft_" + name;
        const geo = read("models/entity/"+id+".geo.json")["minecraft:geometry"][0];
        const client = read("entity/"+id+".json")["minecraft:client_entity"].description;
        const animations = read("animations/"+id+".animation.json").animations;
        const bones = new Set(geo.bones.map(b => b.name));
        assert.ok(bones.has("halo") && bones.has(name === "fallen" ? "censer" : "gavel"));
        for (const track of ["idle","walk","strike"]) {
            const anim = animations[client.animations[track]];
            for (const b of Object.keys(anim.bones)) assert.ok(bones.has(b));
        }
        for (const b of geo.bones) for (const cube of b.cubes ?? []) {
            for (const {uv,uv_size} of Object.values(cube.uv)) {
                assert.ok(uv[0]+uv_size[0] <= geo.description.texture_width);
                assert.ok(uv[1]+uv_size[1] <= geo.description.texture_height);
            }
        }
    }
});

test("Standalone tower slots survive repeated visits and award only one chest", () => {
    const props = new Map(), entities = new Map(), loot = [];
    let die, count = 0;
    const world = {
        gameRules: { doMobSpawning: true }, getDifficulty: () => "normal",
        getDynamicProperty: k => props.get(k), setDynamicProperty: (k,v) => props.set(k,v),
        getEntity: id => entities.get(id),
        afterEvents: { entityDie: { subscribe(fn) { die = fn; } } },
    };
    const dimension = {
        id: "minecraft:the_end", isChunkLoaded: () => true,
        getBlock: ({y}) => ({
            typeId: y === 77 || y === 141 ? "minecraft:crying_obsidian" : "minecraft:air",
            isAir: true, setType() {},
            getComponent: () => ({ container: { addItem(item) { loot.push(item); } } }),
        }),
        spawnEntity(typeId) {
            const id = String(++count);
            const e = { typeId, id, addEffect() {}, setDynamicProperty(k,v) { this[k] = v; }, getDynamicProperty(k) { return this[k]; } };
            entities.set(id,e);
            return e;
        },
    };
    const { visitVillage } = script("fallen",{ world, ItemStack: class {} });
    const visit = y => visitVillage({ dimension, location: {x:1880,y,z:136}, onScreenDisplay:{setActionBar(){}} });
    visit(142);
    assert.equal(loot.length,0);
    assert.equal(count,0);
    for (const [i,n] of [1,2,2,3,3,3,4,4].entries()) {
        visit(78+i*8);
        visit(78+i*8);
        assert.equal(entities.size,n);
        for (const e of entities.values()) if (e.typeId.endsWith("champion")) {
            die({deadEntity:e});
            entities.delete(e.id);
        }
    }
    visit(142);
    visit(142);
    assert.equal(loot.length,5);
});

test("A plaza creates two guards, two merchants and eight residents without a trial", () => {
    const props = new Map(), roles = [];
    const world = {
        gameRules: {doMobSpawning:true}, afterEvents: {entityDie: {subscribe() {}}},
        getDynamicProperty:k => props.get(k), setDynamicProperty:(k,v) => props.set(k,v),
    };
    const {visitVillage} = script("fallen", {world});
    const dimension = {
        id:"minecraft:the_end", isChunkLoaded: () => true,
        getBlock: ({y}) => ({typeId:y===77?"minecraft:chiseled_polished_blackstone":"minecraft:air", isAir:y>77}),
        spawnEntity(id) {
            assert.equal(id,"utilitycraft:fallen");
            const i = roles.push("resident") - 1;
            return {triggerEvent(event) { roles[i] = event; }};
        },
    };
    for (let i=0; i<3; i++) visitVillage({dimension,location:{x:2072,y:78,z:136}});
    assert.equal(roles.length,12);
    for (const role of ["utilitycraft:merchant","utilitycraft:guard"]) {
        assert.equal(roles.filter(r => r === role).length,2);
    }
    const groups = JSON.parse(readFileSync("BP/entities/mobs/fallen.json"))["minecraft:entity"].component_groups;
    const trade = groups["utilitycraft:merchant"]["minecraft:trade_table"];
    assert.equal(JSON.parse(readFileSync("BP/"+trade.table)).tiers[0].trades.length,5);
    assert.ok(groups["utilitycraft:guard"]["minecraft:behavior.nearest_attackable_target"]);
});

test("Residents use local paving, skip blocked entrances and keep their home keys", () => {
    const props = new Map(), spawned = [];
    const world = {
        gameRules: {doMobSpawning:true}, afterEvents: {entityDie: {subscribe() {}}},
        getDynamicProperty:k => props.get(k), setDynamicProperty:(k,v) => props.set(k,v),
    };
    const {visitVillage} = script("fallen", {world});
    let blocked = true;
    const dimension = {
        id:"minecraft:the_end", isChunkLoaded: () => true,
        getBlock: ({x,y}) => {
            const dx=x-2072;
            const floor = Math.abs(dx)>7 ? 77+Math.sign(dx)*2 : 77;
            if (y===floor) return {typeId:dx>7 ? "minecraft:cracked_polished_blackstone_bricks" :
                dx < -7 ? "utilitycraft:vitrified_stone" : "minecraft:chiseled_polished_blackstone"};
            return {isAir:y>floor && !(blocked && dx===14 && y===floor+2)};
        },
        spawnEntity(id,pos) { spawned.push(pos); return {triggerEvent() {}}; },
    };
    const visit = () => visitVillage({dimension,location:{x:2072,y:78,z:136}});
    visit();
    assert.equal(spawned.length,11);
    blocked=false;
    visit();
    visit();
    assert.equal(spawned.length,12);
    assert.equal(spawned.filter(p=>p.y===80).length,2);
    assert.equal(spawned.filter(p=>p.y===76).length,2);
});
