import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../BP/scripts/" + path, import.meta.url), "utf8");
const load = path => import("data:text/javascript;base64," + Buffer.from(read(path)).toString("base64"));
const { filters, selectCondensate, rollCondensate } = await load("config/recipes/particleCondenser.js");

function select(filter, y, biome = "plains", dimension = "overworld", samples = []) {
    return selectCondensate([filters[filter], ...samples], {
        y, biome: "minecraft:" + biome, dimension: "minecraft:" + dimension,
    });
}

test("Cartridges alone select all 23 environmental tables", () => {
    const zones = new Set();
    function check(result, expected) {
        assert.equal(result.zone, expected);
        assert.equal(result.total, 100);
        zones.add(expected);
        const counts = new Map();
        for (let i = 0; i < 100; i++) {
            const [[id]] = rollCondensate(result, 1, () => (i + 0.5) / 100);
            counts.set(id, (counts.get(id) ?? 0) + 1);
        }
        for (const { id, weight } of result.drops) assert.equal(counts.get(id), weight);
    }
    for (const id of ["plains", "desert", "beach", "river", "mesa"]) check(select("sediment", 60, id), id);
    for (const [y, id] of [[128, "peaks"], [127, "hills"], [64, "hills"], [63, "surface"],
        [0, "surface"], [-1, "caves"], [-32, "caves"], [-33, "depths"]]) check(select("mineral", y), id);
    check(select("aerosol", 120), "sky");
    check(select("aerosol", 119, "frozen_ocean"), "frost");
    check(select("aerosol", 120, "snowy_slopes"), "glacier");
    check(select("aerosol", 40, "soul_peaks", "the_end"), "soul_peaks");
    for (const id of ["hell", "soulsand_valley", "basalt_deltas", "crimson_forest", "warped_forest"])
        check(select("planar", 40, id, "nether"), id);
    for (const id of ["end", "corrupted_forest", "amber_cliffs", "aetherium_ossuary"])
        check(select("planar", 40, id, "the_end"), id);
    assert.equal(zones.size, 23);
});

test("Only the first compatible sample doubles its weight, never unlocking an output", () => {
    const result = select("mineral", -50, "plains", "overworld",
        ["minecraft:sand", "minecraft:diamond", "minecraft:diamond", "minecraft:raw_gold"]);
    assert.equal(result.total, 106);
    assert.equal(result.sample, "minecraft:diamond");
    assert.equal(result.drops.find(d => d.id === result.sample).weight, 12);
    assert.equal(select("mineral", 90, "plains", "overworld", ["minecraft:diamond"]).total, 100);
    assert.equal(select("mineral", -50, "hell", "nether").drops, undefined);
    assert.equal(select("aerosol", 119).drops, undefined);
    assert.equal(selectCondensate(["minecraft:sand"], {}).drops, undefined);
    assert.equal(selectCondensate([filters.sediment], { dimension: "minecraft:overworld",
        biome: "minecraft:plains", coast: true }).zone, "beach");
});

test("Machine retains a blocked roll, reserves all outputs and charges once per batch", () => {
    const slots = [], props = new Map();
    let energy = 160000, tick, panel, io, migratedIO, size = 31;
    class ItemStack {
        constructor(typeId) { Object.assign(this, { typeId, amount: 1, maxAmount: 64 }); }
        isStackableWith(other) { return other.typeId === this.typeId; }
    }
    class Machine {
        valid = true;
        shouldUpdateUI = true;
        rate = 80000;
        boosts = { process_batch: 2 };
        entity = { isValid: true, getComponent: () => ({ container: { size } }), getDynamicProperty: k => props.get(k) };
        container = { size, getItem: i => slots[i], setItem: (i, v) => slots[i] = v };
        energy = { get: () => energy, consume: n => energy -= n, display() {} };
        getProgress() { return props.get("dorios:progress_0") || 0; }
        processIO() {}
        ensureInventoryLayout(target, layout) {
            assert.equal(target, 33);
            const migrated = layout.map(i => slots[i]);
            assert.equal(new Set(migrated.filter(Boolean)).size, 31);
            slots.splice(0, slots.length, ...migrated);
            size = target;
        }
        displayProgress(cost, options) {
            assert.equal(options.type, "condensation");
            assert.equal(options.slot, 2);
            assert.equal(options.scale, 16);
        }
    }
    const stub = () => {};
    const set = (_, k, v) => props.set(k, v);
    const imports = { ItemStack, Machine, registerIOInterface: (_, config) => io = config.items, registerATMachine: (_, obj) => tick = obj.onTick,
        setRunning: stub, setDynamicString: set, setDynamicNumber: set,
        setLocalizedMachineInfo: (_, lines) => panel = lines, EnergyStorage: { formatEnergyToText: String },
        system: { run: fn => fn() },
        DoriosLib: { text: { formatIdentifier: String }, container: {
            getConfig: () => ({ type: "complex", inputConfig: { up: [3,4,5,6,7,8,9,10,11] },
                outputConfig: { down: [16,17,18,19,20,21,22,23,24] } }),
            setConfig: (_, cfg) => migratedIO = cfg,
        } } };
    const code = ["config/recipes/particleCondenser", "ATCore/processing/itemPools", "ATCore/processing/processEngine",
        "features/machines/particleCondenser"].map(f => read(f + ".js").replace(/^import [^;]+;/gm, "").replace(/^export /gm, "")).join("\n");
    new Function(...Object.keys(imports), code)(...Object.values(imports));
    const run = () => tick({ block: { location: { y: -50 }, dimension: {
        id: "minecraft:overworld", isChunkLoaded: () => false, getBiome: () => ({ id: "minecraft:plains" }),
    }}}, { params: { machine: { energy_cost: 64000 } } });
    assert.deepEqual(io.anyInputSlots, [3, 4]);
    assert.equal(new Set(io.anyOutputSlots).size, 18);
    assert.deepEqual(io.modes.find(m => m.id === "input_2").inputSlots, [4]);
    for (let i = 0; i < size; i++) slots[i] = new ItemStack("minecraft:sand");
    slots[6] = new ItemStack(filters.mineral);
    slots[9] = new ItemStack(filters.planar);
    slots[11] = new ItemStack("minecraft:diamond");
    const original = [...slots];
    props.set("dorios:progress_0", 100);
    run();
    assert.deepEqual(migratedIO.inputConfig.up, [3]);
    assert.deepEqual(migratedIO.outputConfig.down, io.anyOutputSlots);
    assert.equal(slots[3], original[6]);
    assert.equal(slots[4], original[11]);
    assert.equal(props.get("dorios:progress_0"), 100);
    assert.ok(original.every(item => slots.includes(item)));
    for (const i of [0,1,2,12,13,14,15,16,24,25,30]) assert.equal(slots[i], original[i]);
    slots[4] = undefined;
    for (const i of io.anyOutputSlots) slots[i] = new ItemStack("minecraft:sand");
    run();
    const pending = props.get("ascendant:particle_condenser_pending");
    run();
    assert.equal(panel[0], "§eOutput Full");
    assert.equal(props.get("ascendant:particle_condenser_pending"), pending);
    assert.equal(energy, 160000);
    for (const i of io.anyOutputSlots.slice(9)) slots[i] = undefined;
    run(); run();
    assert.equal(energy, 0);
    assert.equal(panel.some(line => line.includes("6%")), true);
    assert.equal(io.anyOutputSlots.slice(9).map(i => slots[i]).reduce((n, item) => n + (item?.amount ?? 0), 0), 8);
    assert.equal(slots[3].amount, 1);
    slots[4] = new ItemStack("minecraft:diamond");
    run();
    assert.ok(panel.some(line => line.includes("11.3%")));
    assert.equal(slots[4].amount, 1);
    [slots[3], slots[4]] = [slots[4], slots[3]];
    run();
    assert.equal(slots[3].typeId, filters.mineral);
    assert.equal(slots[4].typeId, "minecraft:diamond");
});

test("Condenser console preserves all slots and resolves the circular gauge", () => {
    const json = file => JSON.parse(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
    const ui = json("RP/ui/particle_condenser.json").particle_condenser_top;
    const controls = Object.assign({}, ...ui.controls);
    const cells = Object.entries(controls).filter(([key]) => /^(drop|sample|cartridge)_/.test(key));
    assert.ok(cells.every(([key, cell]) => key.endsWith("@common.container_item") && !("$slot_background_texture" in cell)));
    assert.deepEqual(cells.map(([, c]) => c.collection_index).sort((a,b) => a-b),
        [3,4,5,6,7,8,9,10,11,16,17,18,19,20,21,22,23,24,31,32]);
    assert.deepEqual(controls.grid_outline.size, [110,56]);
    assert.deepEqual(controls.input_outline.size, [38,20]);
    assert.equal(cells.filter(([key]) => key.startsWith("drop_")).length, 18);
    const occupied = new Set();
    for (const [key, control] of [...cells, ["gauge", controls["chamber@uc.progress_display"]]]) {
        const size = key === "gauge" ? 34 : 18;
        const [left, top] = control.offset;
        for (let y = top; y < top + size; y++) for (let x = left; x < left + size; x++) {
            assert.ok(!occupied.has(x + 200*y), key);
            occupied.add(x + 200*y);
        }
    }
    const atlas = json("RP/textures/item_texture.json").texture_data;
    for (let i = 0; i <= 16; i++) {
        const name = "condensation_" + String(i).padStart(2, "0");
        const item = json("BP/items/ui/condensation/" + name + ".json")["minecraft:item"];
        assert.equal(item.description.identifier, "utilitycraft:" + name);
        const path = atlas[item.components["minecraft:icon"]].textures;
        const png = readFileSync(new URL("../RP/" + path + ".png", import.meta.url));
        assert.equal(png.readUInt32BE(16), 32);
        assert.equal(png.readUInt32BE(20), 32);
    }
});
