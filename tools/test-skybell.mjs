import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(path, "utf8");
const block = JSON.parse(read("BP/blocks/nature/skybell.json"))["minecraft:block"];
let hooks;
runInNewContext(read("BP/scripts/features/blocks/skybell.js").replace(/^import .*;$/m, ""), {
    DoriosLib: { registry: { blockComponent(id, component) {
        assert.ok(block.components[id]);
        hooks = component;
    } } },
});

function player() {
    const effects = new Map();
    return {
        typeId: "minecraft:player", isValid: true,
        getEffect: id => effects.get(id),
        addEffect: (id, duration, { amplifier }) => effects.set(id, { duration, amplifier }),
    };
}

test("Skybell protects both ascent and ten seconds of descent", () => {
    assert.ok(block.components["minecraft:collision_box"].size[1] > 0);
    const entity = player();
    hooks.onStepOn({ entity });
    const lift = entity.getEffect("minecraft:levitation");
    assert.deepEqual(lift, { duration: 60, amplifier: 11 });
    assert.equal(entity.getEffect("minecraft:slow_falling").duration - lift.duration, 200);
    lift.duration = 12;
    hooks.onStepOn({ entity });
    hooks.onPlayerInteract({ player: entity });
    assert.equal(entity.getEffect("minecraft:levitation").duration, 12);
});

test("Skybell respects sneaking, existing protection and non-player visitors", () => {
    const p = player();
    hooks.onStepOn({ entity: { ...p, typeId: "minecraft:enderman" } });
    hooks.onStepOn({ entity: { ...p, isSneaking: true } });
    assert.equal(p.getEffect("minecraft:levitation"), undefined);
    p.addEffect("minecraft:slow_falling", 400, { amplifier: 1 });
    hooks.onPlayerInteract({ player: p });
    assert.equal(p.getEffect("minecraft:levitation").duration, 60);
    assert.equal(p.getEffect("minecraft:slow_falling").duration, 400);
});
