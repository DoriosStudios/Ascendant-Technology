"""Check the two lab configurations against the unmodified End spawn rules."""

import json
import tempfile
import unittest
from pathlib import Path

from build_spawn_trial import AMBER, CAVES, FOREST, SOURCE, build


class NativeSpawnStudy(unittest.TestCase):
    def test_lab_variants(self):
        with tempfile.TemporaryDirectory() as tmp:
            control = Path(tmp) / "control"
            pilot = Path(tmp) / "pilot"
            build(control, control=True)
            build(pilot)
            for bp in (pilot, control):
                features = bp / "scripts/features"
                self.assertIn("onTick() {}", (features / "blocks/endHabitat.js").read_text())
                for script in ("endWildlife", "ascentRisk", "fallen"):
                    self.assertNotIn("spawnEntity", (features / f"mobs/{script}.js").read_text())
            changed = set()
            for original in (SOURCE / "spawn_rules").glob("*.json"):
                name = original.stem
                rel = original.relative_to(SOURCE)
                self.assertEqual(original.read_bytes(), (control / rel).read_bytes())
                before = json.loads(original.read_text())["minecraft:spawn_rules"]
                after = json.loads((pilot / rel).read_text())["minecraft:spawn_rules"]
                if before == after:
                    continue
                changed.add(name)
                extra = after["conditions"].pop()
                self.assertEqual(before, after)
                self.assertEqual(extra["minecraft:spawns_underground"], {})
                self.assertNotIn("minecraft:spawns_on_surface", extra)
                self.assertEqual(extra["minecraft:biome_filter"]["value"], "the_end")
                self.assertIn(extra["minecraft:density_limit"]["underground"], range(1, 5))
                blocks = extra["minecraft:spawns_on_block_filter"]
                if name in CAVES:
                    self.assertEqual(extra["minecraft:height_filter"], {"min": 30, "max": 64})
                    self.assertEqual(blocks, ["utilitycraft:ossuary_ash", "utilitycraft:mineralized_bone"])
                elif name in FOREST:
                    self.assertEqual(blocks, ["utilitycraft:corrupted_grass"])
                else:
                    self.assertIn("utilitycraft:amber_grass", blocks)
            self.assertEqual(changed, AMBER | FOREST | CAVES)


if __name__ == "__main__":
    unittest.main()
