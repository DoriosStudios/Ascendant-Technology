import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const read = file => readFileSync("BP/" + file, "utf8");
const source = read("scripts/features/blocks/endHabitat.js").replace(/^import .*;$/gm, "");

function habitat() {
    const properties = new Map(), mobs = [], players = [];
    let hooks, death;
    const world = {
        gameRules: { doMobSpawning: true },
        getDifficulty: () => "Normal",
        afterEvents: { entityDie: { subscribe(fn) { death = fn; } } },
        getDynamicProperty: key => properties.get(key),
        setDynamicProperty: (key, value) => properties.set(key, value),
        getEntity: id => mobs.find(e => e.id === id && e.loaded),
    };
    const dimension = {
        id: "minecraft:the_end",
        getPlayers: () => players,
        getEntities: ({ location: p }) => mobs.filter(({location: q}) => Math.hypot(p.x-q.x,p.z-q.z) <= 1.5),
        getTopmostBlock: () => ({ typeId: "utilitycraft:amber_grass", y: 90, above: () => ({ isAir: true }) }),
        spawnEntity(typeId, location, options) {
            assert.equal(options.initialPersistence, true);
            const tags = new Set();
            const entity = {
                id: String(mobs.length + 1), location, typeId, loaded: true, isValid: true,
                getTags: () => [...tags], hasTag: t => tags.has(t), addTag: t => tags.add(t),
            };
            mobs.push(entity);
            return entity;
        },
    };
    runInNewContext(source, {
        world, Difficulty: { Peaceful: "Peaceful" },
        DoriosLib: {registry: {blockComponent(id, callback) {
            assert.equal(id, "utilitycraft:end_habitat");
            hooks = callback;
        }}},
    });
    function block(x) {
        return {
            typeId: "utilitycraft:amber_grass", x, y: 90, z: 120, dimension, state: 1,
            get permutation() { return { getState: () => this.state, withState: (_, v) => v }; },
            setType(value) { this.typeId = value; },
            setPermutation(value) { this.state = value; },
        };
    }
    return { world, players, mobs, block, hooks, tick: block => hooks.onTick({ block }), kill: deadEntity => death({ deadEntity }) };
}

test("Only one active block owns two independent persistent slots per sector", () => {
    const { tick, mobs, block, hooks } = habitat();
    const first = block(-2300), other = block(-2260);
    tick(first);
    tick(other);
    assert.deepEqual([first.typeId, other.state, mobs.length], ["utilitycraft:amber_nest", 0, 2]);
    assert.notEqual(mobs[0].getTags()[0], mobs[1].getTags()[0]);
    mobs[0].loaded = false;
    tick(first);
    hooks.onBreak({ block:first, brokenBlockPermutation: {type:{id:first.typeId}} });
    const successor = block(-2240);
    tick(successor);
    assert.equal(successor.typeId, "utilitycraft:amber_nest");
    assert.equal(mobs.length, 2);
    tick(block(-1530));
    assert.equal(mobs.length, 4);
});

test("A confirmed death frees just its slot and every observer must look away", () => {
    const { tick, kill, mobs, block, players } = habitat();
    const home = block(2330);
    tick(home);
    const observer = x => ({
        getHeadLocation: () => ({x: 2280, y: 92, z:120}),
        getViewDirection: () => ({x, y:0, z:0}),
    });
    players.push(observer(-1),observer(1));
    kill(mobs[0]);
    tick(home);
    assert.equal(mobs.length, 2);
    players.pop();
    tick(home);
    assert.equal(mobs.length, 3);
    assert.equal(mobs[0].getTags()[0], mobs[2].getTags()[0]);
    kill(mobs[0]);
    tick(home);
    assert.equal(mobs.length, 3);
});

test("Difficulty, dimension and mob spawning rule prevent hostile launches", () => {
    const { tick, mobs, block, world } = habitat();
    const home = block(2330);
    home.dimension.id = "minecraft:overworld";
    tick(home);
    home.dimension.id = "minecraft:the_end";
    world.gameRules.doMobSpawning = false;
    tick(home);
    world.gameRules.doMobSpawning = true;
    world.getDifficulty = () => "Peaceful";
    tick(home);
    assert.equal(mobs.length, 0);
});

test("Ordinary terrain does not tick and active sites check every 600 ticks", () => {
    for (const name of ["amber_grass","corrupted_grass","soul_grass","nacre_stone"]) {
        const b = JSON.parse(read("blocks/nature/" + name + ".json"))["minecraft:block"];
        assert.equal(b.description.states["utilitycraft:habitat"][0], 0);
        assert.equal(b.components["minecraft:tick"], undefined);
        assert.deepEqual(b.permutations.filter(p => p.components["minecraft:tick"]).map(p => p.components["minecraft:tick"].interval_range), [[10,10],[600,600]]);
    }
});

test("Nest candidates and active nests resist mining and never inherit tool tags or loot", () => {
    for (const name of ["amber_grass","corrupted_grass","soul_grass","nacre_stone"]) {
        const block = JSON.parse(read("blocks/nature/" + name + ".json"))["minecraft:block"];
        for (const state of [0,1,2]) {
            const permutation = block.permutations.find(p => p.condition.endsWith("== " + state));
            const c = { ...block.components, ...permutation.components };
            assert.equal(Object.keys(c).some(k => k.startsWith("tag:minecraft:is_")), state === 0);
            if (state === 0) continue;
            assert.equal(c["minecraft:destructible_by_mining"].seconds_to_destroy,120);
            assert.equal(c["minecraft:destructible_by_explosion"],false);
            assert.deepEqual(JSON.parse(read(c["minecraft:loot"])).pools,[]);
        }
    }
});

test("Each ore inherits its host texture and Nacre nests cannot become ore", () => {
    const atlas = JSON.parse(readFileSync("RP/textures/terrain_texture.json","utf8")).texture_data;
    for (const ore of ["niobium","aetherium"]) {
        const block = JSON.parse(read("blocks/ores/end_" + ore + "_ore.json"))["minecraft:block"];
        const rules = JSON.parse(read("features/local_" + ore + ".json"))["minecraft:ore_feature"].replace_rules;
        assert.equal(rules.length,6);
        for (const {places_block,may_replace} of rules) {
            const host = places_block.states["utilitycraft:host"];
            assert.equal(places_block.name,block.description.identifier);
            assert.deepEqual(may_replace, [host === "nacre_stone" ?
                {name:"utilitycraft:nacre_stone",states:{"utilitycraft:habitat":0}} : "utilitycraft:" + host]);
            const perm = block.permutations.find(p => p.condition.endsWith("'" + host + "'"));
            const key = perm.components["minecraft:material_instances"]["*"].texture;
            const image = readFileSync("RP/" + atlas[key].textures + ".png");
            assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [16,16]);
        }
    }
});

test("Craglings stay on the nest's level when Amber islands overlap", () => {
    const { tick, mobs, block } = habitat();
    const home = block(2330);
    const ground = home.dimension.getTopmostBlock;
    home.dimension.getTopmostBlock = (_, ceiling) => ({
        ...ground(), y: ceiling < 190 ? home.y : 190,
    });
    tick(home);
    assert.deepEqual(mobs.map(m => m.location.y), [91, 91]);
});

test("Dedicated nests are hidden, tool independent and drop nothing", () => {
    for (const name of ["amber", "corrupted", "soul", "nacre"]) {
        const { description, components: c } = JSON.parse(read("blocks/nature/" + name + "_nest.json"))["minecraft:block"];
        assert.equal(description.menu_category.category, "none");
        assert.equal(description.identifier, "utilitycraft:" + name + "_nest");
        assert.deepEqual(c["minecraft:tick"].interval_range, [600, 600]);
        assert.ok(c["utilitycraft:end_habitat"]);
        assert.equal(c["minecraft:destructible_by_mining"].seconds_to_destroy, 120);
        assert.equal(c["minecraft:destructible_by_explosion"], false);
        assert.ok(!Object.keys(c).some(k => k.startsWith("tag:")));
        assert.deepEqual(JSON.parse(read(c["minecraft:loot"])).pools, []);
    }
});

test("Legacy pairs retain their tags while new sectors fill independently", () => {
    const { tick, world, block, mobs } = habitat();
    const prefix = "utilitycraft:habitat_cragling_3_0";
    world.setDynamicProperty(prefix, "2330,90,120");
    world.setDynamicProperty(prefix + "_0", "unloaded");
    const home = block(2330);
    home.state = 2;
    tick(home);
    assert.equal(home.typeId, "utilitycraft:amber_nest");
    assert.deepEqual(mobs.map(m => m.getTags()[0]), [prefix + "_1"]);
    for (const y of [152, 210]) {
        const upper = block(2330);
        upper.y = y;
        upper.dimension.getTopmostBlock = () => ({ typeId: "utilitycraft:amber_grass", y, above: () => ({ isAir: true }) });
        tick(upper);
    }
    assert.deepEqual(mobs.map(m => m.typeId.split(":")[1]), ["cragling", "soul_goat", "soul_goat", "cragling", "cragling"]);
});

test("Forest and peak sectors rotate their residents on either side of zero", () => {
    for (const [terrain, expected] of [["corrupted_grass", ["bloomling", "end_cow", "end_pig", "hushling"]], ["soul_grass", ["soul_goat", "pitch_lizard"]]]) {
        const { tick, mobs, block } = habitat();
        for (let x = -720; x < 768; x += 96) {
            const home = block(x);
            const typeId = home.typeId = "utilitycraft:" + terrain;
            home.dimension.getBlock = home.dimension.getTopmostBlock = () => ({ typeId, y: 90, above: () => ({ isAir: true }) });
            tick(home);
        }
        assert.equal(new Set(mobs.map(m => m.getTags()[0])).size, 32);
        assert.deepEqual(new Set(mobs.map(m => m.typeId.split(":")[1])), new Set(expected));
    }
});
