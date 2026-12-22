<p align="center">
  <img src="https://raw.githubusercontent.com/DoriosStudios/Ascendant-Technology/b1c7dc6e06ba2ec99998b053d00cf18fcb2c9504/RP/minecraft_title.png" alt="UtilityCraft — Ascendant Technology" width="1000">
</p>

Ascension expands the End with six regions and adds new machines, materials and equipment.

<!-- Release: 1.0 draft. -->
<!-- Previous release: extras/past_changelogs/changelog_v0.9.4d.md -->

> [!NOTE]
> This is a work in progress. These notes cover the current 1.0 development build. Recipes and balance may change before release.

## HIGHLIGHTS

- Generate continuous power with seven tiers of **Decay Generator**.
- Explore six **End** regions with new terrain, wildlife and structures.
- Produce two types of crystals independently in the **Fluid Crystallizer**.
- Craft ingredients, components and equipment on the powered 9×9 grid of the **Kyarium Matrix**.
- Project a walkable laser field with the **Laser Bridge**.
- Collect resources from the local environment with the **Particle Condenser**.

## BLOCKS

### Generators

- Added the **Decay Generator**
    - Generates power continuously from the block directly beneath it without consuming the block.
    - Available in Basic, Advanced, Expert, Ultimate, Absolute, Pure and Kyarium tiers.
    - All tiers accept a Block of Redstone (1×). Advanced adds Energized Iron (2×) and Absolute adds Aetherium (3×).
    - Pure and Kyarium also accept Uranium (2.5×) and Niobium (4×).
- Added the **Kyarium Solar Panel**
    - Generates up to **1.23 MDE/t** in sunlight.
    - Stores **3.28 GDE**.

### Machines (Additions)

- Added the **Distribution Pad**
    - Transfers matching stacks from a sneaking player's inventory into nearby storage within 15 blocks horizontally and 5 blocks vertically.
    - Supports chests, trapped chests, barrels, shulker boxes and compatible Better Containers storage, including drawers.
    - Skips hotbar slots, locked items, non-stackable items and items kept on death.
- Added the **Fluid Crystallizer**
    - Converts Liquified Aetherium and Dark Matter into their respective crystals on two independent production lines.
    - Uses a variable-size rectangular Aetherium shell with a controller and at least one Energy Cell, Fluid Cell and Processing Module.
    - Additional cells increase storage. Additional processing modules increase speed and reduce energy consumption.
    - Assembles when the controller is activated with a wrench.
- Added the **Kyarium Matrix**
    - Provides a powered **9×9 crafting grid** for shaped and shapeless recipes.
    - Crafts new ingredients, machine components, casings and equipment.
    - Requires power to craft and draws **400 DE/s** even while the interface is closed.
    - Includes a recipe book that identifies missing ingredients.
- Added the **Laser Bridge**
    - Projects a walkable 3×3 field that expands to 11×11 with Size Upgrades.
    - Deactivates when switched off or disconnected from power.
    - Deals no damage by default. Damage Upgrades affect entities on the surface, while entities below it remain unaffected.
    - Supports the same damage filters as the Laser Barrier. Filters do not affect collision.
- Added the **Particle Condenser**
    - Generates resources from a pool determined by the cartridge, dimension, elevation and biome.
    - Draws four times per base batch. An optional sample doubles the weight of a matching resource.
    - Holds one reusable cartridge, one reusable sample and 18 output stacks.
    - Pauses energy consumption and retains pending drops when the output is blocked.

### Machines (Changes)

- **Duplicator**
    - Disabled duplication of Singularities and Dark Matter Crystals.
- **Industrial Crucible**
    - Added a recipe that converts four Vitrified Slag blocks into four Refractory Bricks.
- **Laser Barrier**
    - Added support for Damage Upgrades and Filter Upgrades.
    - Each Damage Upgrade adds 2 damage per pulse, up to eight levels on either laser field.
    - Sneaking and interacting with an empty hand opens the installed filter. It can include or exclude entity types and individual players.
    - Both laser fields clear snow and replaceable plants without replacing solid blocks.
- **Overclock Tower**
    - Added Niobium and Unstable Niobium as fuels.
    - Eight slots of Unstable Niobium provide the maximum overclock level of 100.
    - Titanium, Copper, Energized Iron and Niobium blocks last nine times as long as their respective ingots.
- **Singularity Fabricator**
    - Accepts loose materials, storage blocks and compressed blocks of the same resource in a single batch.
    - Stores up to one billion units of one material. Surplus can be withdrawn and stored materials are retained when the machine is moved.
    - Increased energy capacity from 1 GDE to 128 GDE.
    - Each Singularity requires 1 TDE and 240 mB of Dark Matter at base efficiency.
    - Speed Upgrades and overclocking increase production speed and power draw.

### Construction

- Added **Vitrified Slag** and **Refractory Bricks**.

### Storage

- Added **Aetherium Casings**, plated blocks, bricks, hazard blocks, tempered and reinforced glass, vent panels and ports for energy, fluids and items.
- Added **Niobium Blocks** and **Raw Niobium Blocks** for compact storage.
- Added the **Resonant Casing** and recipes to recover it from older tiered casings.

## ITEMS

### Food

- Added **Raw Crystal Venison**. Dropped by Shardharts. Restores 2 hunger points.
- Added **Cooked Crystal Venison**. Cooked from Raw Crystal Venison. Restores 7 hunger points.
- Added **Raw Dusk Ribs**. Dropped by Duskbacks. Restores 4 hunger points.
- Added **Roasted Dusk Ribs**. Cooked from Raw Dusk Ribs. Restores 13 hunger points.
- Added **Raw End Chop**. Dropped by End Pigs. Restores 3 hunger points.
- Added **Cooked End Chop**. Cooked from Raw End Chop. Restores 10 hunger points.
- Added **Raw Soul Haunch**. Dropped by Soul Goats. Restores 2 hunger points.
- Added **Roasted Soul Haunch**. Cooked from Raw Soul Haunch. Restores 8 hunger points.
- Added **Raw Void Steak**. Dropped by End Cows. Restores 4 hunger points.
- Added **Cooked Void Steak**. Cooked from Raw Void Steak. Restores 14 hunger points.
- Added **Golden Void Steak**. Crafted from Cooked Void Steak and eight gold nuggets. Restores 16 hunger points and up to 20 saturation points.

### Materials

- Added **Dark Matter Crystals**. The Singularity Fabricator compresses 1,024 crystals into one Dark Matter Crystal Singularity.
- Added **Divine Rod Blanks**. Dropped exclusively by Prism Flares in the Aetherium Ossuary.
- Added **Divine Rods**. Used as handles for Kyarium tools.
- Added **Frozen Dark Matter Shards**. Dark Matter Ice drops 1–3 shards when mined with a pickaxe. Fortune increases the yield and Silk Touch preserves the block.
- Added **Niobium** in six forms
    - **Raw Niobium**
    - **Raw Niobium Dust**
    - **Unstable Niobium**
    - **Conditioned Niobium**
    - **Niobium Ingot**
    - **Incandescent Niobium**

### Machine Components

- Added **Containment Cells** in six tiers from Basic through Pure.
- Added **Energy Cores** in six tiers from Basic through Pure.
- Added **Thermal Regulators** in six tiers from Basic through Pure.

### Particle Condenser Cartridges

- Added the **Aerosol Cartridge**. Collects airborne resources in cold regions and at high elevations.
- Added the **Mineral Cartridge**. Selects mineral drops from five Overworld elevation bands.
- Added the **Planar Cartridge**. Collects resources specific to the Nether and the End.
- Added the **Sediment Cartridge**. Collects surface materials based on the local Overworld biome.

### Singularities

- Added **46 Singularities**, including Cobblestone, Deepslate and Wood.
    - **Deepslate Singularity** accepts Deepslate and Cobbled Deepslate.
    - **Wood Singularity** accepts logs, wood blocks, Nether stems, hyphae, bamboo blocks and their stripped variants.

### Armor

- Added the **Kyarium Armor Set**
    - All four pieces have custom models and an enchantability of 30.
    - **Kyarium Boots**
        - 10 armor points.
        - 13,325 durability.
    - **Kyarium Chestplate**
        - 20 armor points.
        - 16,400 durability.
    - **Kyarium Helmet**
        - 12 armor points.
        - 11,275 durability.
    - **Kyarium Leggings**
        - 18 armor points.
        - 15,375 durability.
- **Aetherium Armor Set**
    - **Aetherium Boots** — Durability increased from 1,125 to 1,222 (7 armor points).
    - **Aetherium Chestplate** — Durability increased from 1,387 to 1,504 (12 armor points).
    - **Aetherium Helmet** — Durability decreased from 1,276 to 1,034 (7 armor points).
    - **Aetherium Leggings** — Durability increased from 1,316 to 1,410 (10 armor points).
- **Titanium Armor Set**
    - **Titanium Boots** — Durability increased from 363 to 455 (3 armor points).
    - **Titanium Chestplate** — Durability decreased from 561 to 560 (8 armor points).
    - **Titanium Helmet** — Durability decreased from 429 to 385 (4 armor points).
    - **Titanium Leggings** — Durability increased from 495 to 525 (7 armor points).

### Tools

- Added **Kyarium Tools**
    - **Kyarium Sword**
        - 15 attack damage and 9,980 durability.
        - Sweeps nearby targets, applies Blessing to undead enemies and gains reach against mobs with Sharpness.
    - **Kyarium Axe**
        - 13 attack damage and 9,980 durability.
        - Fells trees and strips connected logs, up to 48 blocks per use.
    - **Kyarium Pickaxe**
        - 12 attack damage and 9,980 durability.
        - Mines connected ore veins up to 48 blocks per use.
    - **Kyarium Shovel**
        - 12 attack damage and 9,980 durability.
        - Digs a wide area.
    - **Kyarium Hoe**
        - 7 attack damage and 9,980 durability.
        - Tills a 5×5 area, doubles eligible harvests and pulls struck targets closer.
    - **Kyarium Hammer**
        - 17 attack damage and 9,980 durability.
        - Processes eligible blocks while mining.
    - **Kyarium Paxel**
        - 18 attack damage and 24,940 durability.
        - Combines mining, digging, felling and stripping.
    - **Kyarium AIOT**
        - 20 attack damage and 32,767 durability.
        - Combines the Paxel’s abilities with tilling and harvesting.
- **Aetherium Tools**
    - Updated mining compatibility for the following tools, including support for Niobium ore.
    - **Aetherium Pickaxe**
        - 7 attack damage and 3,579 durability.
    - **Aetherium Hammer**
        - 10 attack damage and 3,579 durability.
    - **Aetherium Paxel**
        - 11 attack damage and 10,737 durability.
    - **Aetherium AIOT**
        - 12 attack damage and 17,895 durability.
- **Titanium Tools**
    - Updated mining compatibility for the following tools.
    - **Titanium Pickaxe**
        - 5 attack damage and 1,561 durability.
    - **Titanium Hammer**
        - 8 attack damage and 1,561 durability.
    - **Titanium Paxel**
        - 9 attack damage and 4,683 durability.
    - **Titanium AIOT**
        - 10 attack damage and 7,805 durability.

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

Damage values are base points per hit before armor and other reductions. Drop counts exclude Looting bonuses. Hidden nests replenish local wildlife outside player view.

Bloomlings, Cinderbacks, Craglings, End Phantoms, Hushlings, Reeflings, Riftcallers and Rime Colossi each have a separate 1% chance to drop an Enderling Tear. Ordinary Endermen have a 0.01% chance.

### End wildlife

- **End Cow** (20 HP) retaliates for 4 damage. Drops 0–2 Leather and 1–3 Raw Void Steaks.
- **End Pig** (20 HP) retaliates for 3 damage. Drops 1–3 Raw End Chops.
- **End Phantom** (24 HP) dives for 7 damage and drops a Phantom Membrane. Exposure from Y 120 upward increases the risk of an attack as altitude rises.
- **Pitch Lizard** (24 HP) hunts players and Soul Goats. Its bite deals 7 damage.
- **Soul Goat** (16 HP) can be lured and bred with wheat. Drops 1–2 Raw Soul Haunches.
- **Stalker Enderman** (12 HP) approaches unseen and strikes for 12 damage. A sustained gaze makes it vanish.

### Corrupted Forest

- **Bloomling** (12 HP) follows players holding an Enderling Tear or Pure Enderling Tear. Interacting with either opens its flower.
- **Hushling** (30 HP) freezes under a player's gaze and resumes pursuit when the player looks away. Its melee attack deals 6 damage.

### Amber Cliffs

- **Cragling** (32 HP) attacks players for 9 damage and seeks shade in daylight.
- **Riftcaller** (110 HP) pursues targets and summons Rift Seals. Its melee attack deals 15 damage and seal eruptions deal 14. Drops 2–4 Ender Pearls.

### Nacre Reefs

- **Reefling** (26 HP) spawns in groups of 2–4 on Nacre Stone near water. It returns to water and retaliates for 7 damage.

### Soul Peaks

- **Rime Colossus** (560 HP)
    - Hunts players and Wardens. Its melee strike deals 32 damage, guard counter 14, sweep 18 and ice fissure 16.
    - At 280 HP or less its ice turns violet, fissures branch and attacks accelerate. Melee damage rises to 54, guard counter to 17, sweep to 22 and fissure to 19.
    - A delayed echo after a melee hit deals 12 additional damage during this phase.
    - Drops 6–10 Frozen Dark Matter Shards and 1–2 Enderling Tears.

### Aetherium Ossuary

- **Duskback** (44 HP) retaliates for 8 damage. Drops 1–2 Fossil Bones and 1–2 Raw Dusk Ribs.
- **Geode Caller** (42 HP) marks a position before dropping a slowing crystal for 11 magic damage. Its melee attack deals 6 damage. Drops an Aetherium Shard.
- **Marrowsworn** (36 HP) slows targets with a 9-damage melee hit. Drops 1–2 Bones and 1–2 Corrupted Flesh.
- **Prism Flare** (30 HP) fires bursts of three bolts dealing 5 damage each. Drops one Divine Rod Blank and 1–2 Fossil Crystal Tips.
- **Shardhart** (28 HP) travels in herds and retaliates for 7 damage. Drops 1–2 Ossuary Fronds and 1–2 Raw Crystal Venison.
- **Shardling** (14 HP) can be tamed, healed and bred with Aetherium Shards. Tamed Shardlings can sit or follow their owner.

### Obsidian Barrens

- **Cinderback** (40 HP) raises its shell and lowers its head before charging for 8 damage. Drops 1–2 Vitrified Slag.
- **The Fallen** inhabit villages with six masked residents. Residents have 26 HP and deal 5 melee damage.
- **Fallen Champions** (56 HP) guard four training tower trials and deal 11 melee damage. Both residents and champions drop 1–2 Vitrified Slag. Completing the trials grants access to a rooftop cache.
- Summon **Vórago, Devourer of Halos** with `/scriptevent utilitycraft:ascent start` on open ground. The cinematic protects both participants and frames the opening eye with sparks. The altar accommodates a one-block step. Listen for distinct cues to dodge seals, sidestep the gaze, evade closing claws and jump the approaching wave. Follow the floor runes through the gap in the **Sift Wall** or escape the **Crown of Ash** through its center or outer edge.
- Vórago pierces armor with 20% of each hit. At 180 of 360 HP, the halo fractures, the attack order changes and Vórago deals 30% more damage while taking 25% less. Fire, drowning, poison and levitation no longer affect Vórago. Wither still works.
- Added ambient, hurt and death sounds for 16 End creatures. Ten of them use two ambient calls and a distinct hurt sound mixed from Yellowstone wildlife recordings.
- Bloomlings make soft, leafy calls and rustle their petals in time with the flower animation. Shardlings purr and rattle their crystals when drawn to shards, tamed, seated, standing up, born or growing up.

## FLUIDS

- Added pockets of **Liquid Dark Matter** beneath the thickest ice in Soul Peaks. Contact with the liquid slows you down. Collect 1,000 mB per source with an empty or partially filled Dark Matter capsule. Breaking the liquid drops nothing.

## RECIPES

### UtilityCraft Workbench

- **Kyarium Matrix**
    - Combines four Aetherium Blocks, two Absolute Chips, one Crafting Table, one Catalyst Weaver and one Reinforced Machine Case.
- **Kyarium Solar Panel**
    - Upgrades one Absolute Solar Panel with two Reinforced Titanium Glass blocks, one Kyarium Ingot, two Incandescent Niobium, two Resonant Casings and one Pure Energy Core.
- **Particle Condenser**
    - Requires two Reinforced Titanium Glass blocks, two Resonant Casings, one Kyarium Ingot, one Pure Thermal Regulator, two Pure Containment Cells and one Pure Energy Core.

### Liquifier

- Extracts 125 mB of Dark Matter per Frozen Dark Matter Shard or 375 mB per block of Dark Matter Ice.

### Niobium

- **Sieving**
    - A tier 8 Aetherium Mesh has a 0.0005% chance to yield one Raw Niobium from Crushed End Stone or nine from the compressed version.
- **Crusher**
    - Processes one Raw Niobium Block made from nine raw pieces into 18 Raw Niobium Dust.
- **Energizer**
    - Converts one Raw Niobium or Raw Niobium Dust into one Unstable Niobium for 24,000 DE (24 kDE) in 6 seconds at base speed.
- **Catalyst Weaver**
    - Converts one Unstable Niobium and 1,000 mB of Liquified Aetherium into one Conditioned Niobium for 48,000 DE (48 kDE).
- **Stabilizer**
    - Converts one Conditioned Niobium and 1,600 mB of Cryofluid into one Niobium Ingot for 24,000 DE (24 kDE) in 8 seconds at base speed.

### Fluid Crystallizer

- Produces one **Aetherium Crystal** from 100 mB of Liquified Aetherium for 16,000 DE (16 kDE) in 4 seconds at base speed.
- Produces one **Dark Matter Crystal** from 4,000 mB of Dark Matter for 160,000 DE (160 kDE) in 10 seconds at base speed.

### Kyarium Matrix

- **Incandescent Niobium**
    - Produces four from 10 Niobium Ingots, eight Aetherium Plates, 16 Glowstone Dust and one Advanced Energy Core.
- **Divine Rods**
    - Produces eight from four Divine Rod Blanks, six Incandescent Niobium, 24 Glowstone Dust and one each of the Advanced Thermal Regulator, Advanced Containment Cell and Advanced Energy Core.
- **Kyarium Ingot**
    - Requires one of each supported Singularity in any arrangement. The recipe adapts to the installed add-ons.
    - The Uranium Singularity is required only when Uranium is available through sieving.
- Added shaped recipes for Resonant Casings, tiered components and Kyarium equipment.

## UI/UX

- Added a menu panorama featuring the six End regions.
- Updated **Kyarium Armor**, **Divine Rods** and the panels on Aetherium multiblocks.
- **Arcane Enchanter**
    - Added input hints for lapis lazuli, enchantability modules and curse protection modules.
- **Fluid gauges**
    - Updated all fill levels for Cryofluid, Dark Matter and Liquified Aetherium.
- **Laser controls**
    - Moved the five upgrade slots to a side panel beside the inventory.
- **Recipe books**
    - Added 3D previews of vanilla and custom blocks with the updated UtilityCraft resource pack.
- **Residue Processor**
    - Updated active and idle textures.
    - Grouped possible drops below each recipe input.
    - Arranged the four output slots in a 2×2 grid.

## BUG FIXES

- Fixed Reeflings, Hushlings, Craglings, Riftcallers and Stalker Endermen ignoring attacks from other mobs. Stalkers resume their original hunt once the threat passes.
- Fixed **Soul Peaks** stopping below their summits, leaving exposed sand in place of glacial ridges, grass and deadwood groves.
- Fixed items still appearing in your inventory after the **Distribution Pad** moved them into storage.
- Fixed several effects disappearing when you rejoin a world or return to an area. This includes **Marked**, **Blessing**, **Curse**, **Berserk**, **Adaptive Resilience** and **Soul Collector**.
- Fixed laser controls opening menus while the player holds an item.

Contributors: @Kauziin
