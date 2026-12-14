import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("End grass tops use distinct weighted 16x16 textures for each habitat", () => {
    const atlas = JSON.parse(readFileSync("RP/textures/terrain_texture.json", "utf8")).texture_data;
    for (const [name, count] of [["corrupted", 6], ["amber", 4], ["soul", 3]]) {
        const tiles = atlas["utilitycraft_" + name + "_grass_top"].textures.variations;
        assert.equal(tiles.length, count);
        assert.equal(new Set(tiles.map(t => t.path)).size, count);
        for (const tile of tiles) {
            assert.ok(Number.isInteger(tile.weight) && tile.weight > 0);
            const png = readFileSync("RP/" + tile.path + ".png");
            assert.equal(png.readUInt32BE(16), 16);
            assert.equal(png.readUInt32BE(20), 16);
        }
    }
});
