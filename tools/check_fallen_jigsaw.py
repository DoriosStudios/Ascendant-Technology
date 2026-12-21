"""Audit Bedrock connectors and the standalone tower. Requires nbtlib."""
import json
from pathlib import Path

import nbtlib
import numpy as np

BP = Path(__file__).resolve().parents[1] / "BP"
pools = {}
roads = {"procession", "steps", "cloister", "fork", "bend", "turn", "lane", "alley", "row"}
processor = json.loads((BP / "worldgen/processors/fallen_paving.json").read_text())
paving = processor["minecraft:processor_list"]["description"]["identifier"]
for path in (BP / "worldgen/template_pools").glob("fallen_*.json"):
    pool = json.loads(path.read_text())["minecraft:template_pool"]
    for entry in pool["elements"]:
        element = entry["element"]
        if Path(element["location"]).name in roads:
            assert element["projection"] == "terrain_matching"
            assert element["processors"] == paving
        else:
            assert element["projection"] == "rigid"
    pools[pool["description"]["identifier"]] = [
        item["element"]["location"] for item in pool["elements"]
    ]


def inspect(location):
    file = BP / "structures" / (location + ".mcstructure")
    data = nbtlib.load(file, byteorder="little")
    shape = tuple(map(int, data["size"]))
    blocks = np.array(data["structure"]["block_indices"][0]).reshape(shape)
    palette = data["structure"]["palette"]["default"]
    names = [str(b["name"]) for b in palette["block_palette"]]
    connectors = []
    for i, tag in palette["block_position_data"].items():
        point = np.unravel_index(int(i), shape)
        assert names[blocks[point]] == "minecraft:jigsaw"
        block = tag["block_entity_data"]
        assert tuple(block[k] for k in "xyz") == point
        connectors.append(block)
    if Path(location).name in roads:
        assert shape[1] == 1 and (blocks >= 0).all()
    elif any(b["name"] == "utilitycraft:door" for b in connectors):
        assert len(connectors) == 1 and connectors[0]["y"] == 4
        assert (blocks[:, :5, :] >= 0).all()
        assert all(names[blocks[4, y, 0]] == "minecraft:air" for y in range(5, 8))
    if location.endswith("/vigil"):
        assert shape == (23, 78, 23) and not connectors
        for level in range(8):
            y = 8 * level
            for x, z in [(8, 11), (14, 11), (11, 8), (11, 14)]:
                assert blocks[x, y, z] >= 0
                assert (blocks[x, y+1:y+3, z] == -1).all()
            for step in range(8):
                h = y + step + 1
                assert (blocks[18:21, h, 7+step] >= 0).all()
                assert (blocks[18:21, h+1:h+4, 7+step] == -1).all()
        assert names[blocks[11, 64, 11]] == "minecraft:crying_obsidian"
        assert blocks[11, 65, 11] == -1
    if location.endswith(("/refuge", "/cottage")):
        assert "minecraft:bed" in names and "minecraft:wooden_door" in names
    return connectors


parts = {name: inspect(name) for choices in pools.values() for name in choices}
visited = set()


def walk(pool, target, depth):
    assert depth <= 4
    for name in pools[pool]:
        visited.add(name)
        assert any(b["name"] == target for b in parts[name]), name
        for block in parts[name]:
            child = str(block["target_pool"])
            if child != "minecraft:empty":
                walk(child, str(block["target"]), depth + 1)


walk("utilitycraft:fallen_heart", "utilitycraft:origin", 0)
assert visited == set(parts) and "utilitycraft/fallen/vigil" not in parts
inspect("utilitycraft/fallen/vigil")
print(f"Verified {len(pools)} pools, {len(parts)} pieces and eight independent trial floors.")
