import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const json = path => JSON.parse(readFileSync(path, "utf8"));

function matches(condition, enchantments) {
    assert.equal(condition.condition, "match_tool");
    const [{ enchantment, levels }] = condition.enchantments;
    const level = enchantments[enchantment];
    const hit = level >= levels.range_min && level <= (levels.range_max ?? Infinity);
    return condition.operator === "not" ? !hit : hit;
}

for (const [host, bonus] of [["deepslate", 15], ["end", 25]]) {
    test(`${host} Aetherium has one exclusive drop and scales Fortune through X`, () => {
        const ore = `${host}_aetherium_ore`;
        const block = json(`BP/blocks/ores/${ore}.json`)["minecraft:block"];
        const { pools } = json("BP/" + block.components["minecraft:loot"]);
        for (const permutation of block.permutations ?? []) {
            assert.equal(permutation.components["minecraft:loot"], undefined);
        }
        for (let fortune = 0; fortune <= 12; fortune++) {
            for (const silk_touch of [0, 1]) {
                const active = pools.filter(pool => pool.conditions.every(c => matches(c, { fortune, silk_touch })));
                assert.equal(active.length, 1);
                const [{ rolls, entries }] = active;
                assert.equal(rolls, 1);
                if (silk_touch) {
                    assert.deepEqual(entries, [{ type: "item", name: block.description.identifier }]);
                    continue;
                }
                const expected = 100 + Math.min(fortune, 10) * bonus;
                let total = 0;
                let yieldSum = 0;
                for (const entry of entries) {
                    assert.equal(entry.name, "utilitycraft:aetherium_crystal");
                    const [{ count, function: fn }] = entry.functions;
                    assert.equal(fn, "set_count");
                    assert.ok(count === Math.floor(expected / 100) || count === Math.ceil(expected / 100));
                    assert.ok(entry.weight > 0);
                    total += entry.weight;
                    yieldSum += count * entry.weight;
                }
                assert.equal(total, 100);
                assert.equal(yieldSum, expected);
            }
        }
    });
}
