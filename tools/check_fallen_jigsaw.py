"""Audit Bedrock connectors and all four arena orientations. Requires nbtlib."""
import json
from pathlib import Path

import nbtlib
import numpy as np

BP = Path(__file__).resolve().parents[1] / "BP"
pools = {}
for path in (BP / "worldgen/template_pools").glob("fallen_*.json"):
    pool = json.loads(path.read_text())["minecraft:template_pool"]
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
    if location.endswith("/vigil"):
        for turn in range(4):
            arena = np.rot90(blocks, turn, axes=(0, 2))
            for level in range(4):
                y = 7 * level
                for x, z in [(4, 7), (10, 7), (7, 10)]:
                    assert arena[x, y, z] >= 0
                    assert (arena[x, y+1:y+3, z] == -1).all()
            assert names[arena[7, 28, 7]] == "minecraft:crying_obsidian"
            assert arena[7, 29, 7] == -1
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
assert visited == set(parts)
print(f"Verified {len(pools)} pools, {len(parts)} pieces and all arena rotations.")
