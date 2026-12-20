import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { PNG } from "pngjs";

const read = file => readFileSync(file, "utf8");
const json = file => JSON.parse(read(file));
const folder = "blocks/machinery/generators";
const atlas = json("RP/textures/terrain_texture.json").texture_data;
const crafter = read("BP/scripts/config/recipes/crafter.js");

function block(name, tier) {
    const file = name === "battery" ? "battery_" + tier : tier + "_power_beacon";
    return json(`BP/${folder}/${name}/${file}.json`)["minecraft:block"];
}

for (const name of ["battery", "power_beacon"]) {
    test(`Kyarium ${name} scales energy by 128 and resolves all states and recipes`, () => {
        const machine = block(name, "kyarium");
        const params = tier => {
            const settings = block(name, tier).components["utilitycraft:" + name];
            return settings.generator ?? settings;
        };
        for (const key of ["energy_cap", "rate_speed_base"]) {
            assert.equal(params("kyarium")[key], params("absolute")[key] * 128);
        }
        const battery = name === "battery";
        if (!battery) assert.equal(params("kyarium").range, 72);
        const textures = new Set();
        for (const { components } of [machine, ...machine.permutations]) {
            for (const { texture } of Object.values(components["minecraft:material_instances"] ?? {})) {
                const path = atlas[texture].textures;
                assert.ok(path.includes("kyarium"));
                const image = PNG.sync.read(readFileSync("RP/" + path + ".png"));
                assert.equal(image.width, battery ? 16 : 64);
                assert.equal(image.width, image.height);
                textures.add(path);
            }
        }
        assert.equal(textures.size, battery ? 21 : 2);
        const recipe = json(`BP/recipes/${folder}/${battery ? "" : "power_beacon/"}kyarium_${name}.json`)["minecraft:recipe_shaped"];
        assert.equal(recipe.result.item, machine.description.identifier);
        const pattern = [...recipe.pattern.join("")].map(c => recipe.key[c].item.split(":")[1]);
        assert.equal(pattern[4], "absolute_" + name);
        assert.ok(crafter.split('"' + pattern.join(",") + '":')[1]?.trim().startsWith('{ output: "' + recipe.result.item + '"'));
    });
}

test("Reloaded Kyarium beacon delivers a full four-tick budget inside a 72-block sphere", () => {
    const events = {};
    const subscribe = name => ({ subscribe(fn) { events[name] = fn; } });
    const context = {
        world: { afterEvents: { entityLoad: subscribe("load"), entitySpawn: subscribe("spawn"), entityRemove: subscribe("remove") } },
        system: { currentTick: 1, run: callback => callback() },
        EnergyStorage: class {
            constructor(entity) { this.entity = entity; }
            getFreeSpace() { return 10_000_000_000; }
        },
    };
    const network = read("BP/scripts/ATCore/networks/powerBeacons.js")
        .replace(/^import .*$/gm, "").replace(/^export /gm, "");
    const { beacons, transferPowerBeaconEnergy } = runInNewContext(
        network + "\n({ beacons, transferPowerBeaconEnergy })", context);
    const dimension = {
        id: "overworld",
        getBlock: () => ({ typeId: "utilitycraft:kyarium_power_beacon" }),
        getEntities: query => query.type ? [beacon] : [],
    };
    const beacon = { id: "source", typeId: "utilitycraft:power_beacon_entity", isValid: true,
        location: { x: 0, y: 0, z: 0 }, dimension };
    events.load({ entity: beacon });
    const record = beacons.get(beacon.id);
    assert.equal(record.range, 72);
    for (const [x, y] of [[72, 0], [72, 1], [73, 0]]) {
        events.spawn({ entity: {
            id: x + "/" + y, typeId: "utilitycraft:machine_entity", isValid: true, dimension,
            location: { x, y, z: 0 },
            getComponent: () => ({ hasTypeFamily: family => ["dorios:machine", "dorios:energy_container"].includes(family) }),
        } });
    }
    assert.deepEqual([...record.targets.keys()], ["72/0"]);
    const config = block("power_beacon", "kyarium").components["utilitycraft:power_beacon"].generator;
    const source = { get: () => config.energy_cap, transferTo: (_, amount) => amount };
    const result = transferPowerBeaconEnergy(record, source, config.rate_speed_base * 4);
    assert.equal(result.transferred, 4_096_000_000);
    assert.equal(result.targetCount, 1);
});
