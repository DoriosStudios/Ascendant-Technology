import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const bp = process.env.AT_BP ?? "BP";
const rp = process.env.AT_RP ?? "RP";
const read = file => JSON.parse(readFileSync(file, "utf8"));

function descriptions(folder, type) {
    return readdirSync(folder, { recursive: true })
        .filter(file => file.endsWith(".json"))
        .map(file => read(join(folder, file))[type].description);
}

const clients = descriptions(join(rp, "entity"), "minecraft:client_entity");
const atlas = read(join(rp, "textures/item_texture.json")).texture_data;

test("Every spawnable mob has a client spawn egg", () => {
    const eggs = new Set(clients.filter(d => d.spawn_egg).map(d => d.identifier));
    for (const mob of descriptions(join(bp, "entities"), "minecraft:entity")) {
        if (mob.is_spawnable) assert.ok(eggs.has(mob.identifier), mob.identifier);
    }
});

test("Each client egg references a distinct 16x16 item icon", () => {
    const seen = new Map();
    for (const { identifier, spawn_egg } of clients) {
        if (!spawn_egg) continue;
        const path = "textures/items/mobs/" + identifier.split(":")[1];
        assert.deepEqual(spawn_egg, { texture: identifier, texture_index: 0 }, identifier);
        assert.equal(atlas[identifier]?.textures, path, identifier);
        const png = readFileSync(join(rp, path + ".png"));
        assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", path);
        assert.equal(png.readUInt32BE(16), 16, path);
        assert.equal(png.readUInt32BE(20), 16, path);
        const hash = createHash("sha256").update(png).digest("hex");
        assert.ok(!seen.has(hash), identifier + " duplicates " + seen.get(hash));
        seen.set(hash, identifier);
    }
});
