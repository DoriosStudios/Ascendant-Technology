<p align="center">
  <img src="https://raw.githubusercontent.com/DoriosStudios/Ascendant-Technology/b1c7dc6e06ba2ec99998b053d00cf18fcb2c9504/RP/minecraft_title.png" alt="UtilityCraft — Ascendant Technology" width="1000">
</p>

The road to your first **Kyarium Ingot** begins in the outer End. Mine **Niobium**, turn a warehouse full of materials into **Singularities**, then bring them together in the **Kyarium Matrix**.

<!-- Release: 1.0 draft. -->
<!-- Previous release: extras/past_changelogs/changelog_v0.9.4d.md -->

> [!NOTE]
> This is a work in progress. These notes cover the current 1.0 development build. Recipes and balance may change before release.

## HIGHLIGHTS

- Build a **Fluid Crystallizer** to grow two kinds of crystals at once.
- Craft **Kyarium** equipment in the powered 9×9 **Kyarium Matrix**.
- Cross gaps with a **Laser Bridge** and choose who takes damage from either laser field.
- Explore six **End** regions, tame a **Shardling** and challenge the champions of a Fallen training tower.
- Generate power around the clock with seven tiers of **Decay Generator**.
- Produce resources with the **Particle Condenser** by matching a cartridge to its surroundings.

## BLOCKS

### Generators

- Added the **Decay Generator** in Basic, Advanced, Expert, Ultimate, Absolute, Pure and Kyarium tiers.
    - Place a source block directly underneath the generator. It supplies power continuously and stays in place.
    - Start with a **Block of Redstone** at 1× output. Advanced unlocks **Energized Iron** at 2× and Absolute unlocks **Aetherium** at 3×.
    - Pure and Kyarium also accept **Uranium** at 2.5× and **Niobium** at 4×.

- Added the **Kyarium Solar Panel**. Upgrade an Absolute Solar Panel at the UtilityCraft Workbench for up to **1,228,800 DE/t** and **3,276,800,000 DE** of storage.

### Machines

- Added the **Fluid Crystallizer**.
    - Turn **Liquified Aetherium** and **Dark Matter** into crystals in the same machine. You can process both liquids at once.
    - Build a rectangular Aetherium shell around an **Energy Cell**, a **Fluid Cell** and a **Processing Module**. Fit the controller into the shell and activate it with a wrench.
    - Choose the dimensions to fit your base. Add more cells for storage or extra modules to speed up production and reduce energy use.
- Added the **Kyarium Matrix**.
    - Craft your first **Kyarium Ingot**, machine components and equipment on a 9×9 grid.
    - The Matrix needs power to craft and draws **400 DE/s** even when the crafting screen is closed.
    - The recipe book shows which Singularities you still need for your first ingot.
- Added the **Laser Bridge**.
    - The wider controller projects a thin blue walking surface.
    - Place the controller level with the walking surface to project a 3×3 floor. Fully upgrading both size slots extends it to 11×11.
    - The bridge starts with zero damage. Damage Upgrades affect entities on its surface, leaving anyone passing underneath unharmed.
    - Keep the controller powered while crossing. The floor disappears if the controller loses power or switches off.
- Added the **Particle Condenser**.
    - Insert one reusable cartridge in its own slot and supply power. Use **Sediment** on beaches for sand, **Mineral** underground for ores, **Aerosol** in cold regions or high skies, and **Planar** in the Nether or the End.
    - Each base batch draws four times from the local resource pool. An optional sample in the second slot doubles the weight of a matching resource. Both the sample and the cartridge stay in the machine.
    - When the 18 output slots fill up, the machine saves the pending drops and pauses power use until space opens up.
- **Laser Barrier** and **Laser Bridge**.
    - Both fields clear snow and replaceable plants while leaving solid obstacles in place.
    - Each Damage Upgrade adds 2 damage per pulse, up to eight levels.
    - Install a Filter Upgrade, then sneak and interact with an empty hand. Include or exclude entity types and individual players by name. The filter controls damage only.
- **Duplicator** — Finished Singularities and Dark Matter Crystals cannot be duplicated.
- **Overclock Tower**.
    - Added **Niobium** and **Unstable Niobium** as fuels. Eight slots of Unstable Niobium bring a powered tower to its maximum overclock level of 100.
    - Blocks of Titanium, Copper, Energized Iron and Niobium last nine times as long as a single ingot.
- **Singularity Fabricator**.
    - Combine loose materials, storage blocks and compressed blocks of the same material to make a **Singularity**.
    - The Fabricator holds up to a billion units of one material. You can withdraw the surplus or move the machine with its contents.
    - Increased energy storage from 1 GDE to 128 GDE. Each Singularity takes 1 TDE and 240 mB of Dark Matter at base efficiency.
    - Speed upgrades and overclocking shorten crafting time but draw more power while the machine runs.

### Automation

- Added the **Distribution Pad**.
    - Sneak on the pad to deposit matching stacks into nearby storage. It searches up to 15 blocks horizontally and 5 vertically.
    - Your hotbar, locked items, non-stackable items and items kept on death stay with you.
    - Supports chests, trapped chests, barrels, shulker boxes and compatible **Better Containers** storage, including drawers.

### Construction

- Added **Vitrified Slag** and **Refractory Bricks**. Process four slag blocks in the Industrial Crucible to make four bricks.

### Storage

- Added **Aetherium Casings**, plated blocks, bricks, hazard blocks, tempered and reinforced glass, vent panels and ports for energy, fluids and items.
- Added **Niobium Blocks** and **Raw Niobium Blocks** for compact storage.
- Added the **Resonant Casing** and recipes to recover it from older tiered casings.

## ITEMS

### Food

- Cook **End Chops** from End Pigs, **Soul Haunches** from Soul Goats, **Crystal Venison** from Shardharts and **Dusk Ribs** from Duskbacks.
- Updated the textures for **Raw Void Steak** and **Cooked Void Steak**.
- Surround a **Cooked Void Steak** with eight gold nuggets at a crafting table to make **Golden Void Steak**. It restores 16 hunger points and up to 20 saturation points.

### Materials

- Added **Frozen Dark Matter Shards**. A pickaxe drops 1–3 shards from Dark Matter Ice. Fortune increases the yield and Silk Touch preserves the block. The Liquifier extracts 125 mB per shard or 375 mB per block.
- Added **Dark Matter Crystals**. Compress 1,024 crystals to make one **Dark Matter Crystal Singularity**.
- Added **Divine Rod Blanks** and **Divine Rods** for Kyarium equipment. Hunt **Prism Flares** in the Aetherium Ossuary for blanks. Polish four blanks with six Incandescent Niobium and the other Matrix ingredients to make eight rods.
- Added **Energy Cores**, **Thermal Regulators** and **Containment Cells** in six tiers from Basic through Pure.
- Added **Niobium** in raw, powdered, unstable, conditioned, refined and incandescent forms.
- Added 46 **Singularities**, including Cobblestone, Deepslate and Wood. Both regular and cobbled Deepslate count. Wood accepts logs, wood blocks, Nether stems, hyphae, bamboo blocks and their stripped variants.

### Armor

- Added the **Kyarium Armor Set**.
    - All four pieces have custom models and an enchantability of 30.
    - **Kyarium Boots** — 10 armor points and 13,325 durability.
    - **Kyarium Chestplate** — 20 armor points and 16,400 durability.
    - **Kyarium Helmet** — 12 armor points and 11,275 durability.
    - **Kyarium Leggings** — 18 armor points and 15,375 durability.
- **Aetherium Armor Set**
    - **Aetherium Boots** — 7 armor points. Increased durability from 1,125 to 1,222.
    - **Aetherium Chestplate** — 12 armor points. Increased durability from 1,387 to 1,504.
    - **Aetherium Helmet** — 7 armor points. Decreased durability from 1,276 to 1,034.
    - **Aetherium Leggings** — 10 armor points. Increased durability from 1,316 to 1,410.
- **Titanium Armor Set**
    - **Titanium Boots** — 3 armor points. Increased durability from 363 to 455.
    - **Titanium Chestplate** — 8 armor points. Decreased durability from 561 to 560.
    - **Titanium Helmet** — 4 armor points. Decreased durability from 429 to 385.
    - **Titanium Leggings** — 7 armor points. Increased durability from 495 to 525.

### Tools

- Added **Kyarium Tools**.
    - **Kyarium Sword** — 15 attack damage and 9,980 durability.
    - **Kyarium Axe** — 13 attack damage and 9,980 durability.
    - **Kyarium Pickaxe** — 12 attack damage and 9,980 durability.
    - **Kyarium Shovel** — 12 attack damage and 9,980 durability.
    - **Kyarium Hoe** — 7 attack damage and 9,980 durability.
    - **Kyarium Hammer** — 17 attack damage and 9,980 durability.
    - **Kyarium Paxel** — 18 attack damage and 24,940 durability.
    - **Kyarium AIOT** — 20 attack damage and 32,767 durability.
    - The **Axe** fells trees and strips connected logs. The **Pickaxe** follows ore veins. Both can reach up to 48 blocks per use.
    - The **Shovel** digs a wide area, the **Hammer** processes eligible blocks as it mines and the **Hoe** tills a 5×5 area, doubles eligible harvests and pulls struck targets closer.
    - The **Paxel** and **AIOT** combine several gathering abilities. The AIOT can also till soil.
    - The **Sword** sweeps nearby targets, applies Blessing to undead enemies and gains reach against mobs with Sharpness.
- Updated mining compatibility for **Titanium** and **Aetherium** pickaxes, hammers, paxels and AIOTs. The Aetherium versions can harvest Niobium. Current stats for these tools are shown below.
    - **Aetherium Pickaxe** — 7 attack damage and 3,579 durability.
    - **Aetherium Hammer** — 10 attack damage and 3,579 durability.
    - **Aetherium Paxel** — 11 attack damage and 10,737 durability.
    - **Aetherium AIOT** — 12 attack damage and 17,895 durability.
    - **Titanium Pickaxe** — 5 attack damage and 1,561 durability.
    - **Titanium Hammer** — 8 attack damage and 1,561 durability.
    - **Titanium Paxel** — 9 attack damage and 4,683 durability.
    - **Titanium AIOT** — 10 attack damage and 7,805 durability.

## WORLD GENERATION

- Added **Aetherium Ossuary**. Follow rivers of Dark Matter through ash basins and fossil arches to pink crystal spires. Look for bone ferns, layers of crystal grit and geodes in the galleries below.
- Added **Amber Cliffs** with ochre terraces, natural arches and spiraling routes between floating islands.
    - Step on a **Skybell** or interact with it for three seconds of Levitation XII followed by ten seconds of Slow Falling. Sneak to avoid launching.
- Added **Corrupted Forest** with three large tree shapes, exposed roots and hanging vines with connected bases, varied middle sections and tapered tips. Corrupted Tufts, Corrupted Plumes, Dusk Lilies and Veil Orchids grow on Corrupted Grass and patches of End Dirt above End Sand.
- Updated corrupted tree bark, leaves and Soul Tufts. Corrupted Grass now has six surface textures, Amber Grass has four and Soul Grass has three.
- Added **End Niobium Ore** and **Dense End Niobium Ore** in the outer End.
- Added local textures for **Aetherium** and **Niobium** veins so they blend into the surrounding rock.
- Added **Nacre Reefs** with shallow water, branching corals and harvestable Nacre Colonies. Grow colonies on Nacre Stone next to water, harvest them by hand or with the Verdant Cultivator, and combine one colony with four End Nacres to make two colonies.
- Added a soft violet sky tint to the **Corrupted Forest**, including under tall canopies.
- Added **Obsidian Barrens** with fractured ridges, heated seams and natural arches. Search the region for **Fallen villages** and **training towers**.
- Added an operator tool to restore isolated gaps in previously generated **Soul Peaks**. Back up the world, preview nearby chunks with `/sc:repair_peaks scan`, then run `/sc:repair_peaks apply` in the same spot.
- Added **Soul Peaks** as islands with gradual slopes, Dark Matter Ice, Frostbells and deadwood groves. The ridges extend across gaps in the End terrain. Pitch Lizards hunt on Frosted Soul Grass along glacier edges.
- Added stripped logs, all-bark wood, stripped wood, planks, slabs, stairs, doors and trapdoors for Corrupted, Emberwood and Soul Deadwood trees. Use an axe to strip bark. Doors and trapdoors also respond to redstone.
- Tinted the distant horizon blue in **Soul Peaks** and copper in **Amber Cliffs**. Glowing fragments drift up from exposed Dark Matter Ice in the peaks.
- Increased the **Aetherium Ore** placement chance from 1 in 48 to 1 in 36 across all three Overworld height bands.

## MOBS

- Added **End Phantoms**. Watch the sky from Y 120 upward. The higher you climb in the open, the greater the risk of a diving attack.
- Added six creatures to the **Aetherium Ossuary**.
    - Tame **Shardlings** with Aetherium Shards. Use more shards to heal them or breed a tamed pair.
    - **Shardharts** travel in herds. Armored **Duskbacks** fight back when hurt.
    - **Marrowsworn** slow you on contact. Move away from the **Geode Caller**’s mark and dodge three bolts at a time from **Prism Flares**.
- Added the **Cinderback** to the Obsidian Barrens. When its shell rises and its head drops, sidestep the charge. It drops Vitrified Slag.
- Added **The Fallen**. Meet six masked residents in their villages and face the champions through four trials for a rooftop cache.
- Added hidden nests that replenish local wildlife when players are out of sight.
- Added the **Bloomling** to the Corrupted Forest. Hold an Enderling Tear or Pure Enderling Tear to lure it closer and interact with it to open its flower.
- Added the **Cragling**, a hostile Amber Cliffs creature that seeks shelter from sunlight.
- Added **End Cows** with lilac patches and **End Pigs** with dark stripes. Cook the **Raw Void Steak** dropped by End Cows for a new food source.
- Added the **Hushling** to the Corrupted Forest. It freezes when you look at it and moves again when you turn away.
- Added the **Pitch Lizard**, a predator that hunts players and Soul Goats.
- Added the **Reefling**. It spawns in groups of 2–4 in the Nacre Reefs on Nacre Stone near water and fights back when attacked.
- Added the **Riftcaller** to the Amber Cliffs. It pursues players and summons Rift Seals in combat.
- Added the **Rime Colossus**, a rare Soul Peaks elite. Sidestep marked ice fissures and circle behind its guard. At half health its ice turns violet, fissures branch and a second impact follows the first. It drops Frozen Dark Matter Shards and Enderling Tears.
- Added the **Soul Goat**. Use wheat to lure and breed it.
- Added the **Stalker Enderman**. It closes the distance when you look away. Hold its gaze to make it vanish before it gets close enough to attack.

## FLUIDS

- Added pockets of **Liquid Dark Matter** beneath the thickest ice in Soul Peaks. Contact with the liquid slows you down. Collect 1,000 mB per source with an empty or partially filled Dark Matter capsule. Breaking the liquid drops nothing.

## RECIPES

### Niobium

- Mine **Raw Niobium** or sieve Crushed End Stone with an Aetherium Mesh for a rare alternative source.
- Press nine raw pieces into a block. A **Crusher** can turn that block into 18 **Raw Niobium Dust**.
- Charge raw pieces or dust in the **Energizer** to make **Unstable Niobium**.
- Weave each piece with 1,000 mB of Liquified Aetherium in the **Catalyst Weaver**. Finish the **Conditioned Niobium** in a **Stabilizer** with 1,600 mB of Cryofluid.

### Fluid Crystallizer

- Grow one **Aetherium Crystal** from 100 mB of Liquified Aetherium for 16 kDE in 4 seconds at base speed.
- Grow one **Dark Matter Crystal** from 4,000 mB of Dark Matter for 160 kDE in 10 seconds at base speed.

### Kyarium Matrix

- For the first **Kyarium Ingot**, place one of each required Singularity anywhere in the grid. The required Singularities depend on which add-ons you play with.
- For example, the **Uranium Singularity** only appears in the recipe if your world supports obtaining Uranium through sieving.
- Use shaped recipes for **Incandescent Niobium**, Divine Rods, Resonant Casings, tiered components and Kyarium equipment.

## UI/UX

- Added a menu panorama featuring the six End regions.
- Updated **Kyarium Armor**, **Divine Rods** and the panels on Aetherium multiblocks.
- **Arcane Enchanter** — Added input hints for lapis lazuli, enchantability modules and curse protection modules.
- **Fluid gauges** — Updated all fill levels for Cryofluid, Dark Matter and Liquified Aetherium.
- **Laser controls** — Moved the five upgrade slots to a side panel beside the inventory.
- **Recipe books** — Added 3D previews of vanilla and custom blocks with the updated UtilityCraft resource pack.
- **Residue Processor** — Updated its active and idle textures, grouped possible drops below each recipe input and arranged the four output slots in a 2×2 grid.

## BUG FIXES

- Fixed Reeflings, Hushlings, Craglings, Riftcallers and Stalker Endermen ignoring attacks from other mobs. Stalkers resume their original hunt once the threat passes.
- Fixed **Soul Peaks** stopping below their summits, leaving exposed sand in place of glacial ridges, grass and deadwood groves.
- Fixed items still appearing in your inventory after the **Distribution Pad** moved them into storage.
- Fixed several effects disappearing when you rejoin a world or return to an area. This includes **Marked**, **Blessing**, **Curse**, **Berserk**, **Adaptive Resilience** and **Soul Collector**.
- Fixed laser controls opening menus while the player holds an item.

Contributors: @Kauziin
