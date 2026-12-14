import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

test("seven Decay Generator blocks resolve their shared geometry without a namespace",()=>{
    const read = file => JSON.parse(readFileSync(file,"utf8").replace(/^\uFEFF/,""));
    const model=read(resolve(process.env.AT_RP ?? "RP","models/blocks/decay_generator.geo.json"));
    const id=model["minecraft:geometry"][0].description.identifier;
    assert.match(id,/^geometry\.[a-z0-9_.]+$/);
    for(const tier of ["basic","advanced","expert","ultimate","absolute","pure","kyarium"]){
        const name=tier+"_decay_generator.json";
        const block=read(resolve(process.env.AT_BP ?? "BP","blocks/machinery/generators/decay_generator",name));
        assert.equal(block["minecraft:block"].components["minecraft:geometry"],id,tier);
    }
});
