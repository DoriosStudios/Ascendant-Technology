"""Build a separate native-spawn laboratory BP without touching the working pack."""

import argparse
import copy
import json
import shutil
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "BP"
CAVES = {"marrowsworn", "prism_flare", "shardling"}
FOREST = {"end_cow", "end_pig", "bloomling", "hushling"}
AMBER = {"cragling", "soul_goat"}


def covered_condition(name, conditions):
    # Only copy the Amber altitude band for goats. Peaks keep their surface rule.
    terrain = "utilitycraft:amber_grass" if name in AMBER else (
        "utilitycraft:ossuary_ash" if name in CAVES else "utilitycraft:corrupted_grass"
    )
    source, = [c for c in conditions if terrain in c["minecraft:spawns_on_block_filter"]]
    rule = copy.deepcopy(source)
    del rule["minecraft:spawns_on_surface"]
    rule["minecraft:spawns_underground"] = {}
    limit = rule["minecraft:density_limit"]["surface"]
    rule["minecraft:density_limit"] = {"underground": min(4, limit)}
    if name in CAVES:
        rule["minecraft:height_filter"] = {"min": 30, "max": 64}
        # Duskstone is shared with the Barrens and Soul Peaks.
        rule["minecraft:spawns_on_block_filter"] = [terrain, "utilitycraft:mineralized_bone"]
    elif name in FOREST:
        rule["minecraft:spawns_on_block_filter"] = [terrain]
    return rule


def build(destination, control=False):
    destination = destination.resolve()
    if destination.is_relative_to(SOURCE):
        raise ValueError("Choose a new directory outside BP")
    shutil.copytree(SOURCE, destination)
    # Keep component registration so Bedrock accepts the habitat blocks.
    features = destination / "scripts/features"
    habitat = features / "blocks/endHabitat.js"
    text = habitat.read_text(encoding="utf-8")
    if text.count("onTick: update") != 1:
        raise ValueError("Review the habitat tick registration before testing")
    habitat.write_text(text.replace("onTick: update", "onTick() {}"), encoding="utf-8")
    for name in ("endWildlife", "ascentRisk", "fallen"):
        (features / f"mobs/{name}.js").write_text("export {};\n", encoding="utf-8")
    if control:
        return
    for name in sorted(CAVES | FOREST | AMBER):
        path = destination / f"spawn_rules/{name}.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        conditions = data["minecraft:spawn_rules"]["conditions"]
        conditions.append(covered_condition(name, conditions))
        path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New development BP directory")
    parser.add_argument("--control", action="store_true", help="Use only existing surface rules")
    args = parser.parse_args()
    build(args.destination, args.control)
