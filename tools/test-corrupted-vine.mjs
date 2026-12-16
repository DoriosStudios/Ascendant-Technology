import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { PNG } from "pngjs";

const id = "utilitycraft:corrupted_vine";
const script = readFileSync("BP/scripts/features/blocks/corruptedVine.js", "utf8");
const components = {};
runInNewContext(script.slice(script.indexOf("const VINE")), {
    DoriosLib: { registry: { blockComponent(key, handlers) { components[key] = handlers; } } },
    system: { run: fn => fn() }, Math: { random: () => 0 }, GameMode: { Creative: "creative" },
});
const vine = components[id];
const init = components["utilitycraft:vine_init"];
const json = path => JSON.parse(readFileSync(path, "utf8"));

function column(length) {
    const dimension = { heightRange: { min: -64, max: 320 }, spawnParticle() {} };
    const blocks = Array.from({ length: 12 }, (_, i) => ({
        typeId: i === 0 ? "utilitycraft:corrupted_leaves" : i <= length ? id : "minecraft:air",
        x: -5, z: 1, y: 30 - i, dimension, isValid: true,
        get isAir() { return this.typeId === "minecraft:air"; },
        above: () => blocks[i-1], below: () => blocks[i+1],
        part: "auto", center: () => ({x:-4.5,y:30.5-i,z:1.5}),
        get permutation() {
            return { getState: () => this.part, withState: (_, part) => part };
        },
        setPermutation(part) { this.part = part; this.typeId = id; },
    }));
    for (const block of blocks.slice(1, length+1)) init.onTick({ block });
    return blocks;
}

test("Vine geometry spans a full block and all segments share loot and stem alignment", () => {
    const g = json("RP/models/blocks/corrupted_vine.geo.json")["minecraft:geometry"][0];
    const b = json("BP/blocks/nature/corrupted_vine.json")["minecraft:block"];
    const atlas = json("RP/textures/terrain_texture.json").texture_data;
    assert.equal(b.components["minecraft:geometry"], g.description.identifier);
    for (const cube of g.bones[0].cubes) {
        assert.equal(cube.origin[1], 0);
        assert.equal(cube.size[1], 16);
    }
    assert.equal(json("BP/"+b.components["minecraft:loot"]).pools[0].entries[0].name, id);
    for (const {components: c} of b.permutations) assert.ok(!c["minecraft:loot"]);
    for (const name of ["base","middle_0","middle_1","middle_2","tip"]) {
        const key = "utilitycraft_corrupted_vine_"+name;
        assert.ok(b.permutations.some(p => p.components["minecraft:material_instances"]?.["*"].texture === key));
        const png = PNG.sync.read(readFileSync("RP/"+atlas[key].textures+".png"));
        for (const y of [0,15]) {
            if ((y === 0 && name === "base") || (y === 15 && name === "tip")) continue;
            for (const x of [7,8]) assert.equal(png.data[(16*y+x)*4+3],255);
        }
    }
});

test("Generated vines, cuts and manual extensions resolve the correct ends", () => {
    const b = column(5);
    assert.equal(b[1].part,"base");
    assert.equal(new Set(b.slice(2,5).map(x=>x.part)).size,3);
    assert.equal(b[5].part,"tip");
    b[5].typeId = "minecraft:air";
    vine.onBreak({block:b[5]});
    assert.equal(b[4].part,"tip");
    b[5].typeId = id;
    vine.onPlace({block:b[5]});
    assert.match(b[4].part,/^middle_/);
    assert.equal(b[5].part,"tip");
});

test("Growth respects obstacles, the length cap and bone meal costs", () => {
    const b = column(1);
    assert.equal(b[1].part,"single");
    vine.onRandomTick({block:b[1]});
    assert.equal(b[1].part,"base");
    assert.equal(b[2].part,"tip");
    let held = { typeId:"minecraft:bone_meal", amount:2 };
    const player = { selectedSlotIndex:0, getGameMode:()=>"survival",
        getComponent:()=>({container:{getItem:()=>held,setItem:(_,v)=>held=v}}) };
    b[3].typeId = "minecraft:stone";
    vine.onPlayerInteract({block:b[1],player});
    assert.equal(held.amount,2);
    b[3].typeId = "minecraft:air";
    vine.onPlayerInteract({block:b[1],player});
    assert.equal(held.amount,1);
    for (let i=3;i<=8;i++) vine.onRandomTick({block:b[i]});
    assert.equal(b[8].part,"tip");
    assert.ok(b[9].isAir);
});
