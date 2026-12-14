import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const bp = resolve(process.env.AT_BP ?? "BP");
const rp = resolve(process.env.AT_RP ?? "RP");
const script = name => import(pathToFileURL(resolve(bp, "scripts", name + ".js")));
const { RECIPES, ID, CASE, STEP, advanceLane, REQUIREMENTS } = await script("features/multiblocks/fluidCrystallizer/process");
const { singularityCompressionInputs: inputs } = await script("config/recipes/singularityCompression");
const { liquifierRecipes } = await script("config/recipes/liquifier");
const { resolveMatrixRecipes, matchMatrixRecipe, kyariumFamilyOrder, matrixGuideToken, matrixBookToken } = await script("config/recipes/kyariumMatrix");
const read = file => readFileSync(file, "utf8").replace(/^\uFEFF/, "");
const stack = typeId => ({ typeId, amount: 1, maxAmount: 64, isStackableWith(other) { return other.typeId === this.typeId; } });
const store = (amount, type) => ({
    getType: () => type, get: () => amount, set: n => { amount = n; },
    consume(n) { if (amount < n) return 0; amount -= n; return n; },
});
const inventory = () => ({
    getItem(i) { return this[i]; }, setItem(i, value) { this[i] = value; },
});

// Exercise the same detector and requirements as Heavy Machinery without a Bedrock runtime.
const Constants = await script("DoriosCore/multiblock/constants");
function coreClass(file, name) {
    const deps = { Constants, BasicMachine: class {}, system: { waitTicks: async () => {} },
        isLinkNode: block => block.hasTag("dorios:link_node"), createLinkNodeTag: p => JSON.stringify(p) };
    const code = read(resolve(bp, "scripts/DoriosCore/multiblock", file + ".js"))
        .replace(/^import [\s\S]*?;/gm, "").replace("export class", "class");
    return Function(...Object.keys(deps), code + "\nreturn " + name)(...Object.values(deps));
}
const definition = path => JSON.parse(read(resolve(bp, "blocks/multiblock", path+".json")))["minecraft:block"];
const glass = definition("casings/aetherium/tempered_aetherium_glass");
const controller = definition("fluid_crystallizer/fluid_crystallizer");
assert.equal(controller.description.identifier, ID);
const detector = coreClass("structureDetection", "StructureDetector");
const machine = coreClass("multiblockMachine", "MultiblockMachine");

for (const [w,h,d] of [[3,5,3], [5,3,3], [3,3,5], [4,4,6]]) {
    test('free shell ' + [w,h,d].join("x") + ' accepts any controller face and optional parts', async () => {
        const min = {x:0,y:0,z:0}, max = {x:w-1,y:h-1,z:d-1};
        const parts = ["processing_module","fluid_cell","energy_cell","fluid_cell","speed_module","efficiency_module"];
        const blocks = new Map(), shell = [];
        const key = p => [p.x,p.y,p.z].join();
        const dim = {getBlock: p => blocks.get(key(p))};
        for (let x=0;x<w;x++) for (let y=0;y<h;y++) for (let z=0;z<d;z++) {
            const outside = !x || !y || !z || x===w-1 || y===h-1 || z===d-1;
            const name = outside ? "tempered_aetherium_glass" : parts.shift();
            const b = {x,y,z, typeId:name ? "utilitycraft:"+name : "minecraft:air",
                hasTag(tag) {
                    if (!outside) return !!name && tag === Constants.MULTIBLOCK_COMPONENT_TAG;
                    return ("tag:" + tag) in (this.typeId === ID ? controller : glass).components;
                }};
            blocks.set(key(b), b);
            if (outside) shell.push(b);
        }
        for (const b of shell) {
            const old = b.typeId;
            b.typeId = ID;
            assert.deepEqual(await detector.findMultiblockBounds({x:b.x,y:b.y,z:b.z},dim,CASE), {min,max});
            const scan = await detector.scanStructure(min,max,dim,b,CASE);
            assert.equal(typeof scan,"object");
            b.typeId = old;
        }
        shell[0].typeId = ID;
        const scan = () => detector.scanStructure(min,max,dim,min,CASE);
        const data = await scan();
        assert.equal(machine.validateRequirements(data.components, REQUIREMENTS), undefined);
        assert.equal(data.ventBlocks.length + data.inputBlocks.length, 0);
        assert.equal(data.components.fluid_cell, w===4 ? 2 : 1);
        for (const id of ["energy_cell","fluid_cell","processing_module"]) {
            const missing = {...data.components, [id]:0};
            assert.equal(machine.validateRequirements(missing, REQUIREMENTS).warning.translate, "at.crystallizer.need_"+id);
        }
        shell[1].hasTag = tag => tag === CASE || tag === "dorios:link_node";
        assert.equal((await scan()).inputBlocks.length, 1);
        shell[1].hasTag = () => false;
        assert.equal(typeof await scan(), "string");
    });
}

test("extra modules accelerate the lanes and reduce the energy bill", () => {
    const stats = machine.computeMachineStats({processing_module:4,speed_module:4,efficiency_module:2});
    const r = RECIPES[0], tank = store(r.amount,r.fluid), energy = store(r.cost), slots = inventory();
    let progress = 0;
    for (let i=0;i<4;i++) progress = advanceLane(r,progress,energy,tank,slots,stack,stats);
    assert.equal(slots[r.slot].amount,1);
    assert.equal(tank.get(),0);
    assert.equal(energy.get(),r.cost-Math.ceil(r.cost*stats.efficiency.multiplier));
    assert.ok(energy.get()>0);
});

test("parallel lines charge once per completed operation and do not block each other", () => {
    const energy = store(1_000_000), slots = inventory();
    const tanks = RECIPES.map(r => store(10 * r.amount, r.fluid));
    const progress = [0, 0];
    slots[5] = stack(RECIPES[0].output);
    slots[5].amount = 64;
    for (let t=0; t<200; t+=STEP) RECIPES.forEach((r,i) => {
        progress[i] = advanceLane(r, progress[i], energy, tanks[i], slots, stack);
    });
    assert.equal(slots[5].amount,64);
    assert.equal(slots[6].amount,1);
    assert.equal(tanks[0].get(),1000);
    assert.equal(tanks[1].get(),36000);
    assert.equal(energy.get(),840000);
    assert.deepEqual(progress,[0,0]);
});

test("each line pauses on shortage, rejects wrong fluid and rolls back a failed insertion", () => {
    for (const r of RECIPES) {
        const slots = inventory(), tank = store(r.amount,r.fluid), energy = store(r.cost);
        const last = r.ticks - STEP;
        assert.equal(advanceLane(r,last,store(0),tank,slots,stack), last);
        assert.equal(advanceLane(r,last,energy,store(r.amount,"water"),slots,stack),last);
        assert.equal(advanceLane(r,last,energy,store(r.amount-1,r.fluid),slots,stack),last);
        slots[r.slot] = stack("minecraft:dirt");
        assert.equal(advanceLane(r,last,energy,tank,slots,stack),last);
        slots[r.slot] = undefined;
        assert.throws(() => advanceLane(r,last,energy,tank,{...slots,setItem(i,v){ if(v) throw Error("full"); }},stack), /full/);
        assert.equal(energy.get(),r.cost);
        assert.equal(tank.get(),r.amount);
        let progress = 0;
        for(let t=0;t<r.ticks;t+=STEP) progress = advanceLane(r,progress,energy,tank,slots,stack);
        assert.equal(progress,0);
        assert.equal(slots[r.slot].typeId,r.output);
        assert.equal(energy.get()+tank.get(),0);
    }
});

test("liquifier, crystallizer and fabricator use compatible quantities", () => {
    const [a,d] = RECIPES;
    assert.equal(a.amount,liquifierRecipes[a.output].amount);
    assert.equal(a.amount,4*liquifierRecipes["utilitycraft:aetherium_shard"].amount);
    assert.equal(a.amount,2*liquifierRecipes["utilitycraft:aetherium_crystal_dust"].amount);
    assert.equal(d.amount,8*liquifierRecipes["utilitycraft:void_essence"].amount);
    assert.equal(d.amount,16*liquifierRecipes["minecraft:obsidian"].amount);
    assert.equal(inputs.get(d.output).recipe.required,1024);
    for(let n=0;n<=4;n++) {
        const id = "utilitycraft:"+(n?"compressed_":"")+"aetherium_crystal_block"+(n>1?"_"+n:"");
        assert.equal(inputs.get(id).units,4*9**n);
    }
});

test("Matrix validates the active set and the guide covers it without overflowing its state marker", () => {
    const dark = inputs.get(RECIPES[1].output).recipe.output;
    const all = resolveMatrixRecipes(()=>true,true);
    const recipe = all.find(r=>r.singularities);
    const off = resolveMatrixRecipes(id=>id!=="utilitycraft:fluid_crystallizer",true).find(r=>r.singularities);
    assert.ok(!off.singularities.has(dark));
    assert.ok(recipe.singularities.has(dark));
    assert.equal(recipe.singularities.size,kyariumFamilyOrder.length);
    const grid = Array(81).fill(undefined);
    [...recipe.singularities].reverse().forEach((id,i)=>grid[i]=stack(id));
    assert.equal(matchMatrixRecipe(grid,all).recipe.output.typeId,"utilitycraft:kyarium");
    grid[grid.findIndex(i=>i?.typeId===dark)] = undefined;
    assert.equal(matchMatrixRecipe(grid,all),undefined);
    const guide = read(resolve(rp,"ui/kyarium_matrix.json")).split("\n").filter(l=>l.includes("/singularities/"));
    kyariumFamilyOrder.forEach((family,i) => {
        const line = guide.find(l=>l.includes('"ghost_'+i+'"'));
        assert.ok(line?.includes("/"+family+"_singularity\"") && line.includes(matrixGuideToken(i)),family);
    });
    const book = all.map(r=>"r"+matrixBookToken(r.index)).join("|");
    const name = "at:matrix:v2|"+book+"|empty|"+kyariumFamilyOrder.map((_,i)=>matrixGuideToken(i)).join("");
    assert.ok(name.length<=255, String(name.length));
});

test("every Aetherium shell and controller recipe matches the Assembler and its artwork", () => {
    const defs = read(resolve(bp,"scripts/config/recipes/multiblock.js"));
    const atlas = read(resolve(rp,"textures/terrain_texture.json"));
    const catalog = JSON.parse(read(resolve(bp,"item_catalog/crafting_item_catalog.json")));
    const group = catalog["minecraft:crafting_items_catalog"].categories[0].groups.find(g=>g.group_identifier?.icon==="utilitycraft:aetherium_case");
    assert.equal(group.items.length,11);
    for(const id of group.items) {
        const n = id.split(":")[1];
        const r=JSON.parse(read(resolve(bp,"recipes/blocks/multiblock/aetherium",n+".json")))["minecraft:recipe_shaped"];
        const grid = r.pattern.map(x=>x.padEnd(3)).join("").padEnd(9);
        const key = [...grid].map(c=>r.key[c]?.item.split(":")[1]??"air").join(",");
        const result = JSON.parse(defs.split('"'+key+'": ')[1].split("}")[0]+"}");
        assert.deepEqual(result,{output:id,amount:r.result.count});
        const block=JSON.parse(read(resolve(bp,"blocks/multiblock",id===ID?"fluid_crystallizer":"casings/aetherium",n+".json")))["minecraft:block"];
        for(const {texture} of Object.values(block.components["minecraft:material_instances"])) {
            assert.ok(!texture.includes("titanium"));
            const path=atlas.split('"'+texture+'": {')[1].split('"textures": "')[1].split('"')[0];
            assert.ok(readFileSync(resolve(rp,path+".png")).length>0);
        }
    }
});

