import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../BP/scripts/features/blocks/distributionPad.js", import.meta.url), "utf8");
const body = source.slice(source.indexOf("function depositStack"), source.indexOf("function activate"));
const stack = amount => ({
    amount, typeId: "minecraft:stone", nameTag: "Named stone",
    isStackableWith(other) { return this.nameTag === other.nameTag; },
    clone() { return { ...this }; },
});

for (const [label, capacities, expected] of [
    ["complete", [64], [0]],
    ["partial", [5], [11]],
    ["full destination", [0], []],
    ["multiple destinations", [5, 0, 11], [11, 0]],
]) {
    test("Distribution Pad writes the player slot after " + label, () => {
        const writes = [];
        let stored = 0, reported = 0;
        const targets = capacities.map(space => {
            const container = {
                isValid: true, getItem: () => stack(1),
                addItem(item) {
                    assert.equal(item.nameTag, "Named stone");
                    const moved = Math.min(space, item.amount);
                    stored += moved;
                    item.amount -= moved;
                    return item.amount ? item : undefined;
                },
            };
            const type = "minecraft:chest";
            return { type, block: { isValid: true, typeId: type, getComponent: () => ({ container }) } };
        });
        const deposit = vm.runInNewContext(body + "\ndepositStack", {
            system: { currentTick: 1 }, nearbyStorage: () => targets,
            storageIndex: () => new Map([["minecraft:stone", [0]]]),
            recordDeposit(entries, item, n) { reported += n; entries.set(item.typeId, n); },
            showDeposits() {},
        });
        const inventory = { setItem(slot, item) {
            assert.equal(slot, 9);
            if (item) assert.equal(item.nameTag, "Named stone");
            writes.push(item?.amount ?? 0);
        }};
        assert.equal(deposit(inventory, {}, {}, 9, stack(16)), expected.length > 0);
        assert.deepEqual(writes, expected);
        assert.equal(stored + (writes.at(-1) ?? 16), 16);
        assert.equal(reported, stored);
    });
}
