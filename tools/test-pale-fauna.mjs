import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = p => readFileSync(p, "utf8");
const json = p => JSON.parse(read(p));
const mob = id => json("BP/entities/mobs/" + id + ".json")["minecraft:entity"];

for (const id of ["echo_scorpion", "pallid_skitter", "veil_moth"]) {
    test(id + " uses one texel per model unit, rigid segments and a complete spawn chain", () => {
        const bp = mob(id);
        const client = json("RP/entity/utilitycraft_" + id + ".json")["minecraft:client_entity"].description;
        const model = json("RP/models/entity/utilitycraft_" + id + ".geo.json")["minecraft:geometry"][0];
        const rules = json("BP/spawn_rules/" + id + ".json")["minecraft:spawn_rules"];
        assert.equal(bp.description.identifier, rules.description.identifier);
        assert.equal(client.identifier, rules.description.identifier);
        assert.ok(rules.conditions.every(c => c["minecraft:spawns_on_block_filter"].includes("utilitycraft:pale_sand")));
        assert.equal(model.description.identifier, client.geometry.default);
        const egg = json("RP/textures/item_texture.json").texture_data[client.spawn_egg.texture];
        const image = name => readFileSync("RP/" + name + ".png");
        assert.equal(image(egg.textures).readUInt32BE(16), 16);
        const texture = image(client.textures.default);
        const bones = new Set(model.bones.map(b => b.name));
        assert.equal(bones.size,model.bones.length);
        for (const bone of model.bones) {
            if (bone.parent) assert.ok(bones.has(bone.parent));
            for (const cube of bone.cubes ?? []) {
                const [x,y,z] = cube.size;
                assert.equal(Object.keys(cube.uv).length,6);
                for (const [side,face] of Object.entries(cube.uv)) {
                    const dimensions = ["north","south"].includes(side) ? [x,y] :
                        ["east","west"].includes(side) ? [z,y] : [x,z];
                    assert.deepEqual(face.uv_size,dimensions);
                    dimensions.forEach((size,i) => assert.ok(face.uv[i]>=0 && size>0 &&
                        face.uv[i]+size <= texture.readUInt32BE(16+i*4)));
                }
            }
        }
        const anim = json("RP/animations/utilitycraft_" + id + ".animation.json").animations;
        for (const key of Object.values(client.animations).filter(k=>k.startsWith("animation."))) {
            for (const [name, channels] of Object.entries(anim[key].bones)) {
                assert.ok(bones.has(name));
                assert.equal(channels.scale,undefined);
            }
        }
    });
}

test("Only natural sand spawns hide. Sneaking is safe, walking or mining releases one ambush", () => {
    const hooks = {};
    const afterEvents = new Proxy({}, {get: (_,k) => ({subscribe: f => hooks[k]=f})});
    let pulses=0, update;
    const system = {run: f=>f(), runTimeout: f=>f(),runInterval: f=>update=f};
    runInNewContext(read("BP/scripts/features/mobs/echoScorpion.js").replace(/^import .*;/m,""),
        { system, world:{afterEvents}, EntityInitializationCause:{Spawned:"spawn"}, GameMode:{Survival:0} });
    const dimension = {id:"minecraft:the_end", getBlock:()=>({typeId:"utilitycraft:pale_sand"}),
        getPlayers:()=>[player],getEntities:()=>[entity],spawnParticle:()=>pulses++};
    const player = { dimension, location:{y:60}, getGameMode:()=>0,isOnGround:true,isSneaking:true,
        getVelocity:()=>({x:.12,z:0}) };
    const bp = mob("echo_scorpion");
    let state=0;
    const entity = { dimension, location:{y:60},typeId:"utilitycraft:echo_scorpion",id:"s",isValid:true,
        getProperty:()=>state, triggerEvent:e=>state=bp.events[e].set_property["utilitycraft:ambush"] };
    hooks.entitySpawn({entity,cause:"event"});
    assert.equal(state,0);
    hooks.entitySpawn({entity,cause:"spawn"});
    update();
    assert.equal(state,1);
    player.isSneaking=false;
    update(); update();
    assert.equal(state,2);
    assert.equal(pulses,3);
    state=1;
    hooks.entityLoad({entity});
    hooks.playerBreakBlock({player,block:{location:player.location}});
    assert.equal(state,2);
    assert.equal(pulses,6);
    state=1;
    hooks.entityLoad({entity});
    player.isOnGround=false;
    player.fallDistance=2;
    player.getVelocity=()=>({x:0,z:0});
    update();
    assert.equal(state,1);
    player.isOnGround=true;
    player.fallDistance=0;
    update();
    assert.equal(state,2);
    assert.equal(pulses,9);
    const rising=bp.component_groups["utilitycraft:rising"];
    assert.equal(rising["minecraft:behavior.delayed_attack"],undefined);
    const timer=rising["minecraft:timer"];
    assert.equal(timer.time, json("RP/animations/utilitycraft_echo_scorpion.animation.json")
        .animations["animation.utilitycraft_echo_scorpion.emerge"].animation_length);
    entity.triggerEvent(timer.time_down_event.event);
    assert.equal(state,0);
});

test("Echo scorpion segments touch and each animated hinge sits inside both parts", () => {
    const { bones } = json("RP/models/entity/utilitycraft_echo_scorpion.geo.json")["minecraft:geometry"][0];
    const dot = (a,b) => a.reduce((sum,x,i) => sum + x*b[i], 0);
    const sub = (a,b) => a.map((x,i) => x-b[i]);
    const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];

    function box({origin, size, pivot, rotation}) {
        // Bedrock geometry uses Rz(-z) Ry(y) Rx(-x) in model coordinates.
        const [x,y,z] = rotation.map((v,i) => v*Math.PI/180*(i===1 ? 1 : -1));
        const {sin,cos} = Math;
        function rotate([a,b,c]) {
            [b,c] = [b*cos(x)-c*sin(x), b*sin(x)+c*cos(x)];
            [a,c] = [a*cos(y)+c*sin(y), c*cos(y)-a*sin(y)];
            return [a*cos(z)-b*sin(z), a*sin(z)+b*cos(z), c];
        }
        const axes = [[1,0,0],[0,1,0],[0,0,1]].map(rotate);
        const offset = rotate(sub(origin,pivot).map((v,i) => v+size[i]/2));
        const center = pivot.map((v,i) => v+offset[i]);
        const radius = axis => axes.reduce((r,u,i) => r + Math.abs(dot(u,axis))*size[i]/2,0);
        return {axes,center,radius};
    }

    // Separating axis test, including edge/edge gaps on angled tips.
    function touches(a,b) {
        const axes = [...a.axes,...b.axes,...a.axes.flatMap(u => b.axes.map(v => cross(u,v)))];
        return axes.every(u => Math.abs(dot(sub(a.center,b.center),u)) <= a.radius(u)+b.radius(u)+1e-6);
    }

    const parts = new Map();
    for (const {name,parent,pivot,cubes} of bones) {
        if (!cubes) continue;
        const boxes = cubes.map(box);
        parts.set(name,boxes);
        const connected = new Set([boxes[0]]);
        for (const a of connected) {
            for (const b of boxes) if (!connected.has(b) && touches(a,b)) connected.add(b);
        }
        assert.equal(connected.size,boxes.length,name+" has a floating cube");
        // The pivot stays fixed through any rotation. Allow for 3-decimal exports.
        if (!parts.has(parent)) continue // The body rotates relative to an empty root.
        for (const side of [boxes,parts.get(parent)]) {
            assert.ok(side.some(b => b.axes.every(u =>
                Math.abs(dot(sub(pivot,b.center),u)) <= b.radius(u)+0.002)),name+" hinge");
        }
    }
});
