import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";

test("The menu uses six square faces and twelve matching Bedrock edges", () => {
    const edges = {};
    for (let i = 0; i < 6; i++) {
        const { width, height, data } = PNG.sync.read(readFileSync("RP/textures/ui/panorama_" + i + ".png"));
        assert.equal(width, 1024);
        assert.equal(height, width);
        const hdr = readFileSync("RP/textures/ui/panoramahdr_" + i + ".hdr");
        assert.match(hdr.toString("ascii", 0, 128), /FORMAT=32-bit_rle_rgbe\n\n-Y 512 \+X 512/);
        for (const [side, offset] of Object.entries({
            l: k => k * width, r: k => (k + 1) * width - 1,
            t: k => k, b: k => width * (height - 1) + k,
        })) {
            edges[i + side] = Array.from({ length: width }, (_, k) => data.readUInt32BE(offset(k) * 4));
        }
    }
    for (const pair of ["0r1l", "1r2l", "2r3l", "3r0l", "0t4b", "1t4r-", "2t4t-",
        "3t4l", "0b5t", "1b5r", "2b5b-", "3b5l-"]) {
        const other = edges[pair.slice(2, 4)];
        assert.deepEqual(edges[pair.slice(0, 2)], pair.endsWith("-") ? [...other].reverse() : other, pair);
    }
});
