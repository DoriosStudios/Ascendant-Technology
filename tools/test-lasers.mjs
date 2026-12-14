import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { build } from "esbuild";

const bp = resolve(process.env.AT_BP ?? "BP"), rp = resolve(process.env.AT_RP ?? "RP");
const json = file => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const uc = name => "utilitycraft:" + name;
const bridge = uc("laser_bridge"), barrier = uc("laser_barrier");
const entry = join(bp, "scripts/features/machines/laserBarrier.js");
const result = await build({
    stdin: { contents: 'import "./features/machines/laserBarrier.js"; export * from "./features/machines/laserFilter.js"; export * from "./ATCore/security/laserBarrierField.js"; export * from "mocks";', resolveDir: join(bp,"scripts") },
    bundle: true, write: false, format: "esm", platform: "node",
    plugins: [{name:"mock-bedrock",setup(b){
        b.onResolve({filter:/^(@minecraft\/server(-ui)?|Dorios(Lib|Core)\/index.js|.*\/atMachine.js|mocks)$/},()=>({path:"host",namespace:"mock"}));
        b.onLoad({filter:/.*/,namespace:"mock"},()=>({contents:readFileSync(new URL("./fixtures/laser-host.js",import.meta.url),"utf8")}));
    }}],
});
const runtime = await import("data:text/javascript;base64,"+Buffer.from(result.outputFiles[0].contents).toString("base64"));
const { buildLaserBarrierPositions: positions, handlers, buttons, system, world, host, ItemStack, laserSettings, acceptsTarget, parseLaserFilter } = runtime;
const origin = {x:0,y:0,z:0};
const key = p => [p.x,p.y,p.z].join("/");
const field = (type) => type+"_field";
function dimension(){
    const blocks = new Map();
    return { id: String(++host.dims), targets: [], blocks, getEntities(){return this.targets;},
        getBlock(p){
            const id=key(p);
            if(!blocks.has(id))blocks.set(id,{typeId:"minecraft:air",get isAir(){return this.typeId==="minecraft:air";},setType(type){this.typeId=type;}});
            return blocks.get(id);
        },
        getEntitiesAtBlockLocation(p){return [this.getBlock(p).machine?.entity].filter(Boolean);},
    };
}
function create(type,dim=dimension(),location=origin,direction="north"){
    const block=dim.getBlock(location);
    const data=new Map(), items=[], container={size:8,getItem:i=>items[i],setItem:(i,v)=>items[i]=v};
    const entity={id:String(++host.ids),typeId:uc("machine_entity"),location,dimension:dim,isValid:true,
        getComponent:()=>({container}),getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>data.set(k,v)};
    Object.assign(block,{location,isValid:true,typeId:type,dimension:dim,permutation:{type:{id:type},getState:k=>k==="minecraft:cardinal_direction"?direction:false}});
    const machine = block.machine={valid:true,block,dimension:dim,container,entity,boosts:{consumption:1},
        energy:{value:20000,has(n){return this.value>=n;},consume(n){this.value-=n;}},
        on(){this.active=true;},off(){this.active=false;},setEnergyCost(){},
        ensureInventoryLayout(size,layout){if(container.size===size)return true;this.layout=layout[container.size];return false;}};
    const params=json(join(bp,"blocks/machinery/machines",type.split(":")[1]+".json"))["minecraft:block"].components[type];
    const event={block,dimension:dim,brokenBlockPermutation:block.permutation};
    function tick(){ system.currentTick+=10;handlers[type].onTick(event,{params}); }
    return {block,entity,items,dim,container,machine,tick,break:()=>handlers[type].onPlayerBreak(event)};
}
function target(typeId,x,y,z,name){
    return {typeId,isValid:true,name,getComponent:()=>true,getAABB:()=>({center:{x,y:y+0.9,z},extent:{x:0.3,y:0.9,z:0.3}}),
        damage:0,applyDamage(n){this.damage+=n;return true;}};
}
test("both orientations, all four directions and every size generate unique cells",()=>{
    for(const d of ["north","south","east","west"])for(let l=3;l<=11;l++)for(let w=3;w<=11;w++)for(const flat of [false,true]){
        const cells=positions(origin,d,l,w,flat);
        assert.equal(new Set(cells.map(key)).size,l*w);
        assert.equal(Math.max(...cells.map(c=>c.y)),flat?0:w-1);
        const axis=d==="north"||d==="south"?"z":"x";
        const sign=d==="south"||d==="east"?1:-1;
        assert.ok(cells.every(c=>sign*c[axis]>=1&&sign*c[axis]<=l));
    }
});
test("bridge is safe by default, respects obstructions and never hits below it",()=>{
    const a=create(bridge);
    const stone=a.dim.getBlock({x:0,y:0,z:-2});stone.setType("minecraft:stone");
    const above=target("minecraft:zombie",.5,1,-.5), below=target("minecraft:zombie",.5,-2,-.5), hole=target("minecraft:zombie",.5,1,-1.5);
    a.dim.targets=[above,below,hole];
    a.tick();assert.equal(a.machine.energy.value,19600);assert.equal(above.damage,0);
    a.items[6]=new ItemStack(uc("damage_upgrade"),3);
    a.tick();assert.deepEqual(a.dim.targets.map(t=>t.damage),[6,0,0]);
    a.items[3]=new ItemStack(uc("size_upgrade"),8);
    a.items[4]=new ItemStack(uc("size_upgrade"),8);
    a.tick();assert.equal([...a.dim.blocks.values()].filter(b=>b.typeId===field(bridge)).length,120);
    a.items[3]=a.items[4]=undefined;a.tick();
    assert.equal([...a.dim.blocks.values()].filter(b=>b.typeId===field(bridge)).length,8);
    a.machine.energy.value=0;a.tick();assert.equal(stone.typeId,"minecraft:stone");
    assert.equal([...a.dim.blocks.values()].filter(b=>b.typeId===field(bridge)).length,0);
});
test("legacy slots and damage, power toggle and overlapping ownership",()=>{
    const a=create(barrier);
    a.container.size=6;a.tick();assert.deepEqual(a.machine.layout,[0,1,2,3,4,5]);
    a.container.size=7;a.tick();assert.deepEqual(a.machine.layout,[0,1,2,4,5,6]);
    a.container.size=8;
    const mob=target("minecraft:zombie",1.3,0,-.5);
    a.dim.targets=[mob];a.tick();assert.equal(mob.damage,2);
    a.items[6]=new ItemStack(uc("damage_upgrade"),64);a.tick();assert.equal(mob.damage,20);
    buttons[barrier]({entity:a.entity});a.tick();assert.equal(a.machine.active,false);
    const b=create(bridge),c=create(bridge,b.dim,{x:0,y:0,z:-4},"south");
    b.tick();c.tick();b.break();
    assert.equal(b.dim.getBlock({x:0,y:0,z:-2}).typeId,field(bridge));
    c.break();assert.equal(b.dim.getBlock({x:0,y:0,z:-2}).typeId,"minecraft:air");
});
test("damage filter handles entity types, names, empty lists, removal and reinstallation",()=>{
    const filter=parseLaserFilter(true,"zombie, minecraft:zombie, other:boss","Alex, A Player");
    assert.deepEqual(filter.types,["minecraft:zombie","other:boss"]);
    assert.ok(acceptsTarget(filter,{typeId:"minecraft:player",name:"a player"}));
    assert.ok(!acceptsTarget(filter,{typeId:"minecraft:player",name:"Steve"}));
    assert.ok(!acceptsTarget(parseLaserFilter(true,"",""),{typeId:"minecraft:zombie"}));
    assert.ok(!parseLaserFilter(true,"x:!bad",""));
    for(const type of [bridge,barrier]){
        const a=create(type);
        a.entity.setDynamicProperty("ascendant:laser_filter",JSON.stringify(filter));
        a.items[6]=new ItemStack(uc("damage_upgrade"));
        const enabled=()=>laserSettings(a.container,a.entity,type===bridge).filter;
        assert.equal(enabled(),undefined);
        a.items[7]=new ItemStack(uc("filter_upgrade"));assert.deepEqual(enabled(),filter);
        a.items[7]=undefined;assert.equal(enabled(),undefined);
        a.items[7]=new ItemStack(uc("filter_upgrade"));assert.deepEqual(enabled(),filter);
    }
});
test("sneak interaction works on the block and the container, with concurrent changes guarded",async()=>{
    const a=create(bridge);
    const player={id:"player",isValid:true,isSneaking:false,dimension:a.dim,sendMessage(m){this.message=m.translate;},onScreenDisplay:{setActionBar(){}},
        getComponent:()=>({getEquipment:()=>player.hand,setEquipment:(_,item)=>{player.hand=item;return true;}})};
    const click=async (entity=false)=>{
        const e={player,block:a.block,target:a.entity,itemStack:player.hand};
        (entity?world.beforeEvents.playerInteractWithEntity:world.beforeEvents.playerInteractWithBlock).callback(e);
        await system.pending;
        return e.cancel;
    };
    assert.equal(await click(),undefined);
    player.isSneaking=true;assert.equal(await click(),true);assert.ok(player.message.endsWith("missing"));
    player.isSneaking=false;player.hand=new ItemStack(uc("filter_upgrade"),2);
    await click();assert.equal(a.items[7].amount,1);assert.equal(player.hand.amount,1);
    player.isSneaking=true;host.values=[0,"cow","Alex"];
    assert.equal(await click(),undefined);
    assert.equal(await click(true),undefined);
    assert.equal(a.entity.getDynamicProperty("ascendant:laser_filter"),undefined);
    player.hand=undefined;
    await click(true);
    const filter=()=>laserSettings(a.container,a.entity,true).filter;
    assert.deepEqual(filter().types,["minecraft:cow"]);
    host.values=[1,"skeleton",""];host.onShow=()=>{a.items[7]=undefined;};
    await click();assert.ok(player.message.endsWith("stale"));
    a.items[7]=new ItemStack(uc("filter_upgrade"));assert.deepEqual(filter().types,["minecraft:cow"]);host.onShow=undefined;
});
test("catalog, UI, geometry and registered slots match both machines",()=>{
    const groups=json(join(bp,"item_catalog/crafting_item_catalog.json"))["minecraft:crafting_items_catalog"].categories.flatMap(c=>c.groups);
    const size=json(join(bp,"items/machinery/size_upgrade.json"));
    const reference=json(join(bp,"items/machinery/multi_processing_upgrade.json"));
    assert.equal(size.format_version,reference.format_version);
    const category=size["minecraft:item"].description.menu_category;
    assert.deepEqual(category,reference["minecraft:item"].description.menu_category);
    assert.ok(groups.some(g=>g.group_identifier?.name===category.group && g.items.includes(uc("size_upgrade"))));
    for(const name of ["laser_bridge","laser_barrier"]){
        const type=uc(name);
        const b=json(join(bp,"blocks/machinery/machines",name+".json"))["minecraft:block"];
        const body=b.components[type];
        assert.equal(body.entity.inventory_size,8);
        assert.equal(b.description.menu_category.category,"construction");
        assert.ok(groups.find(g=>g.group_identifier?.name===b.description.menu_category.group).items.includes(type));
        assert.equal(json(join(bp,"blocks/construction",name+"_field.json"))["minecraft:block"].description.menu_category.category,"none");
        const geo=json(join(rp,"models/blocks",name+".geo.json"))["minecraft:geometry"][0];
        assert.equal(geo.description.identifier,b.components["minecraft:geometry"]);
        const ui=json(join(rp,"ui",name+".json"));
        const controls=Object.assign({},...ui[name+"_top"].controls);
        assert.ok(controls["upgrades_tab@laser_upgrades.tab"]);
        const shared=json(join(rp,"ui/laser_upgrades.json"));
        const panel=shared.tab.controls[2].laser_upgrade_panel;
        const slots=panel.controls.slice(2).map(c=>Object.values(c)[0]);
        assert.deepEqual(slots.map(s=>s.$slot),[3,4,5,6,7]);
        assert.deepEqual(slots.map(s=>s.offset),[[10,18],[32,18],[10,39],[32,39],[21,60]]);
        // Bedrock reads collection_index only on direct children of a collection panel.
        assert.equal(shared.slot.type,"collection_panel");
        assert.equal(shared.slot.collection_name,"container_items");
        assert.equal(shared.slot.controls[0]["item@uc.upgrade_slot"].collection_index,"$slot");
        assert.ok(readFileSync(join(rp,"ui/chest_screen.json"),"utf8").includes(name+".utility_panel"));
        assert.ok(handlers[type]&&buttons[type]);
    }
});
test("filter applies to actual pulses and a disabled field leaves existing blocks alone",()=>{
    for (const type of [barrier,bridge]) {
        const a=create(type);
        const feet=type===bridge?1:0;
        const x = type === bridge ? 0.5 : 1.3;
        const steve=target("minecraft:player",x,feet,-.5,"Steve");
        const zombie=target("minecraft:zombie",x,feet,-.5);
        a.dim.targets=[steve,zombie];
        a.items[6]=new ItemStack(uc("damage_upgrade"));
        a.items[7]=new ItemStack(uc("filter_upgrade"));
        a.entity.setDynamicProperty("ascendant:laser_filter",JSON.stringify(parseLaserFilter(false,"","steve")));
        a.tick();
        assert.equal(steve.damage,0);
        assert.equal(zombie.damage,type===bridge?2:4);
        a.entity.setDynamicProperty("ascendant:laser_filter",JSON.stringify(parseLaserFilter(true,"player","")));
        a.tick();
        assert.equal(zombie.damage,steve.damage);
        const existing=a.dim.getBlock({x:0,y:0,z:-1});
        existing.setType("minecraft:stone");
        // A standing player also touches the second row of a vertical wall.
        if (type===barrier) a.dim.getBlock({x:0,y:1,z:-1}).setType("minecraft:stone");
        a.tick();assert.equal(zombie.damage,steve.damage);
        a.break();assert.equal(existing.typeId,"minecraft:stone");
    }
});


test("both lasers clear the same vegetation and snow, preserving protected or waterlogged structures",()=>{
    for(const type of [bridge,barrier]){
        for (const [name,replace,tag] of [["snow_layer",true],["short_grass",true],["oak_sapling",true],["pink_tulip",true],["vine",true],["fern",true],["custom",true,"minecraft:plant"],["bedrock",false,"minecraft:replaceable"],["oak_stairs",false],["stone",false]]) {
            const a=create(type),cell=a.dim.getBlock({x:0,y:0,z:-1});
            const original="minecraft:"+name;
            cell.setType(original);
            cell.hasTag=t=>tag===t;
            cell.isWaterlogged=name==="oak_stairs";
            a.tick();
            assert.equal(cell.typeId,replace?field(type):original);
            a.break();
            assert.equal(cell.typeId,replace?"minecraft:air":original);
        }
    }
});
