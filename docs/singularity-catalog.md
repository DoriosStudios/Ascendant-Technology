# Singularity catalog and initial material costs

Each row is one proposed Singularity family. Costs are per output, in the unit shown. The initial catalog covers Vanilla, UtilityCraft, Ascendant Technology and the locally inspected UtilityCraft expansions. It also includes the three crystals that UtilityCraft already integrates from Applied Energistics 2 Bedrock. A family may have several valid input forms and compatibility aliases.

## How costs were assigned

Use the best repeatable route available **before the first Kyarium craft**. Availability, rolls per input, output per roll, conversion ratios, shared ingredients, processing stages and the ability to run lines in parallel matter more than raw ore rarity alone. Reliable bulk routes can carry million-unit costs. Gated alloys, rare loot and sequential crystal recipes use lower costs. The amounts are initial balance targets based on source inspection. Actual output per hour still needs a Survival benchmark with a recorded machine tier, feed and upgrade setup.

For repeatable routes, measure the final canonical units per hour after the slowest stage. Divide the proposed cost by that throughput to find the active line time. Compare both standalone and shared production loads before choosing what the Matrix requires. Related materials such as Quartz and Silicon or Netherite Scrap and Aetherium Metal compete for the same upstream inputs.

## Vanilla

| Family | Unit | Cost | Acquisition and bottleneck |
| --- | --- | ---: | --- |
| Cobblestone | Cobblestone | 4,000,000 | Renewable through cobblestone generators. Accepts UtilityCraft's reversible compressed Cobblestone. |
| Deepslate | Cobbled Deepslate | 1,000,000 | Deep mining supplies the bulk. Natural and Cobbled Deepslate count equally, including their reversible compressed forms. |
| Wood | Oak Log equivalent | 1,000,000 | Mix Overworld logs and wood, Nether stems and hyphae, bamboo blocks, their stripped variants, and Ascendant's End woods. UtilityCraft compressed wood counts by decompression yield. |
| Coal | Coal | 4,000,000 | Common Overworld ore and low-tier sieve chunks. Charcoal is a separate fuel and has no coal credit. |
| Iron | Iron Ingot | 4,000,000 | Ore, UtilityCraft sieve chunks and renewable golem production. Steel and Energized Iron also draw from the iron line. |
| Copper | Copper Ingot | 4,000,000 | Overworld ore and sieve chunks support large batches. Bronze adds a second demand when Heavy Machinery is installed. |
| Gold | Gold Ingot | 2,000,000 | Ore, Nether Gold Ore, sieve chunks and renewable mob drops. The same supply feeds Netherite production. |
| Redstone | Redstone Dust | 3,000,000 | Ore processing and Dust sieving have multi-item outputs. Energized Iron and Flux draw from the same stock. |
| Lapis Lazuli | Lapis Lazuli | 1,500,000 | Ore processing and suitable sieves give multiple pieces per result. Fewer independent bulk routes than iron. |
| Diamond | Diamond | 32,768 | Deep mining and Crusher output help. The renewable sieve route produces shards, which must be converted before they count as diamonds. |
| Emerald | Emerald | 131,072 | Ore and sieve shards are supplemented by renewable trading. Sustained supply depends on the trade or automation setup. |
| Nether Quartz | Quartz | 2,000,000 | Abundant Nether ore, multi-output Crusher processing and sieve chunks. Silicon and Fluxite also use Quartz. |
| Ancient Debris | Netherite Scrap | 16,384 | Deep Nether mining or gated sieve chunks, then processing. Credit Scrap as the canonical output of the ore family. |
| Netherite | Netherite Ingot | 4,096 | Four Scrap plus four Gold Ingots per Vanilla ingot. Count the finished alloy separately from the Ancient Debris family. |
| Amethyst | Amethyst Shard | 65,536 | Renewable clusters from Budding Amethyst and UtilityCraft geodes fed through the Crusher. The growth or sieve route limits throughput. |
| Echo | Echo Shard | 2,048 | Ancient City loot and a tier-5 sieve roll. Shared with Darloonite and Null Crystal when their expansions are present. |
| Glowstone | Glowstone Dust | 262,144 | Nether clusters and UtilityCraft Sand sieving. Dust is the canonical unit. |
| Prismarine Crystal | Prismarine Crystals | 65,536 | Guardian drops or the UtilityCraft sieve route. Keep Prismarine Shards as a distinct drop without crystal credit. |
| Sulfur | Sulfur Block | 262,144 | Sulfur Caves and springs provide native blocks. UtilityCraft also sieves Sulfur Spikes from Crushed Blackstone at 12%, and four spikes craft into one block. |
| Cinnabar | Cinnabar Block | 524,288 | Sulfur Caves and springs provide natural deposits. The UtilityCraft Infuser also combines Redstone with Stone to make it. |

Vanilla acquisition references include [Bedrock amethyst and raw ores](https://feedback.minecraft.net/hc/en-us/articles/4402427632013-Minecraft-Caves-Cliffs-Part-I-1-17-0-Bedrock), [Mojang's Netherite Scrap recipe](https://www.minecraft.net/en-us/article/taking-inventory--netherite-scrap) and the [Chaos Cubed Bedrock changelog](https://www.minecraft.net/en-us/article/minecraft-26-30-bedrock-changelog). The alternative processing routes are in UtilityCraft's `BP/scripts/config/recipes/sieve.js`, `crusher.js`, and `infuser.js`.

## UtilityCraft

| Family | Unit | Cost | Acquisition and bottleneck |
| --- | --- | ---: | --- |
| Steel | Steel Ingot | 1,000,000 | Infuser combines iron and coal or charcoal. The block recipe helps throughput, and charcoal provides a renewable carbon source. |
| Energized Iron | Energized Iron Ingot | 750,000 | The direct Infuser recipe uses four Redstone per Iron Ingot. Redstone is also needed directly for its own Singularity and several other families. |
| Lead | Lead Ingot | 250,000 | Ordinary and deepslate ores, Crusher output and tier-4 sieve chunks. |
| Uranium | Uranium Ingot | 65,536 | UtilityCraft 3.6.3 defines the ore, chunk, ingot, and processing recipes. The base pack has no world-generation definition or sieve drop that supplies the first ore or chunk. Heavy Machinery registers a 1% tier-4 drop from crushed cobbled deepslate and its compressed form. Four chunks make one ore, which can be smelted. Its requirement activates through Heavy Machinery or another verified Survival source. |
| Silicon | Silicon | 262,144 | Smelt Quartz Dust. The route scales using normal quartz processing, with an extra step and competition for quartz. |

Sources include UtilityCraft's `BP/scripts/config/recipes/infuser.js`, `sieve.js`, `crusher.js` and `BP/recipes/materials/silicon/silicon_from_quartz_dust.json`.

## Ascendant Technology

| Family | Unit | Cost | Acquisition and bottleneck |
| --- | --- | ---: | --- |
| Titanium | Titanium Ingot | 250,000 | Deepslate ore and tier-4 sieve chunks plus metal processing. The sieve lists a 10% chance on the relevant feed. |
| Tungsten | Tungsten Ingot | 196,608 | Nether or deepslate ore and tier-5 sieve chunks. The listed rolls are 15% for its Nether feed and 7.5% for its deepslate feed. |
| Aetherium Crystal | Aetherium Crystal | 65,536 | Overworld or End deposits and mesh-gated Aetherium Shards. Four Shards form one Crystal. The Fabricator credits four Crystals per Crystal Block and nine blocks per compression level through level four. The crystal crop is an optional expansion route. |
| Refined Aetherium Crystal | Refined Aetherium Crystal | 4,096 | Catalyst Weaver uses one Crystal, one Amethyst Shard and 800 mB Dark Matter per unit. All three inputs need supply. |
| Aetherium Metal | Aetherium Ingot | 4,096 | Catalyst Weaver uses one Netherite Ingot, metal powders, Ender Pearl Dust, Crystal or Shards, and 1,600 mB Cryofluid per ingot. |
| Niobium | Finished Niobium | 4,096 | End mining, Energizer activation, Catalyst Weaver conditioning and cryogenic stabilization. |
| Incandescent Niobium | Finished Incandescent Niobium | 1,024 | Made in batches of four in the Matrix. It is also used to polish Divine Rod Blanks from Prism Flares. |
| Dark Matter Crystal | Dark Matter Crystal | 1,024 | [Fluid Crystallizer](machines/fluid-crystallizer.md) output. Each crystal needs 4,000 mB of Dark Matter. |
| Kyarium | Kyarium Gem | 16 | Post-Kyarium family. Each gem comes from the Matrix and consumes upstream Singularities. Unlock its compression after the first gem. |

Sources include `BP/scripts/config/recipes/added/sieve.js`, `catalystWeaver.js`, `liquifier.js`, and the [1.0 progression plan](../Roadmap.md#version-10-progression-plan). Titanium & Tungsten Mixed Dust is an alternative synthesis input made from two existing metals. Its use belongs to those metal and Aetherium recipes.

## UtilityCraft expansions

| Add-on | Family | Unit | Cost | Acquisition and bottleneck |
| --- | --- | --- | ---: | --- |
| Heavy Machinery | Tin | Tin Ingot | 196,608 | Ordinary and deepslate ore plus a 5% tier-4 sieve roll. Bronze adds another demand on Tin. |
| Heavy Machinery | Bronze | Bronze Ingot | 24,576 | The Infuser combines five Tin Dust with two Copper units for Brute Bronze, followed by smelting. Raw and finished Bronze are one family. |
| Heavy Machinery | Fluorite | Fluorite Crystal | 4,096 | The source lists a 1.5% tier-5 sieve roll on Crushed Cobbled Deepslate, with a compressed alternative. Feed and roll count dominate the cost. |
| Heavy Machinery | Darloonite | Darloonite Crystal | 512 | One Echo Shard and one Amethyst Shard per Infuser craft. Echo supply is already used by its own family. |
| Heavy Machinery | Charged Darloonite | Charged Darloonite Crystal | 192 | Requires a Darloonite Crystal plus eight Diamond Dust per charge. Ascendant can decharge it, so use explicit input forms for each family. |
| Digital Storage | Fluxite | Fluxite | 16,384 | Infuse one Quartz with one Diamond Dust. Diamond supply is the limiting input. |
| Energy Amplified | Flux | Flux | 65,536 | The expansion loads an Incinerator recipe that converts 16 Redstone into one Flux, with a block recipe for bulk processing. |
| Energy Amplified | Null Crystal | Null Crystal | 384 | The crafting recipe consumes Amethyst, Flux Blocks and Echo Shard. Echo and processed Flux constrain scale. |
| Energy Amplified | Flux Crystal | Flux Crystal | 192 | Requires a Null Crystal plus Flux Blocks and Obsidian. It shares the full Null Crystal supply chain. |

## Independent add-on integration

| Add-on | Family | Unit | Cost | Acquisition and bottleneck |
| --- | --- | --- | ---: | --- |
| Applied Energistics 2 Bedrock | Certus Quartz | Certus Quartz Crystal | 65,536 | UtilityCraft registers a 17% sieve roll and a compressed alternative with the integration. |
| Applied Energistics 2 Bedrock | Charged Certus | Charged Certus Quartz Crystal | 8,192 | UtilityCraft registers a 1% sieve roll and an Infuser charging recipe using Blaze Powder. Both output paths count toward one family. |
| Applied Energistics 2 Bedrock | Fluix | Fluix Crystal | 4,096 | UtilityCraft's integration infuses Charged Certus with Redstone, adding another processing step. |

Expansion sources include Heavy Machinery's `BP/scripts/config/recipesRegister/{sieve,infuser,furnace}.js`, Digital Storage's `BP/scripts/Config/recipes/infuser.js` and Energy Amplified's `BP/scripts/config/recipes/new/incinerator_new.js` and `BP/recipes/items/fluxes/`. AE2 Bedrock is an independent add-on. Its UtilityCraft integration is in `BP/scripts/config/recipes/{sieve,infuser}.js`. ProjectU, Quarry, Tiered Machinery, UtilitySky Core and Bountiful Bonsais contribute machines or alternate supply routes, with no independent ore, alloy or gem families in the inspected pack definitions.

## Fabricator and Matrix integration

- Treat normal ore, deepslate ore, raw drops, dust, ingots, nuggets and storage blocks as forms of a material where the recipe graph supports an equivalence. Credit reversible forms directly. For ores whose yield varies with Fortune or processing, use the canonical processed output or an explicitly authored ore value. Give each submitted item a single credit path.
- Use a registry with a stable family ID, canonical unit, unit cost and checked conversion values. As examples, one Iron Block is nine Iron Ingots, one Amethyst Block is four Shards, and four Aetherium Shards are one Aetherium Crystal. Use integer accounting with a common denominator where fractional input ratios are needed.
- Ascendant Technology ships the output item definitions for every family in this catalog. Optional packs supply eligible inputs or acquisition routes. They are not dependencies of Ascendant Technology. The Nuclear expansion and its proposed material families are outside this catalog.
- Benchmark transmutation, farming and duplication routes separately from the standard mining and production setup. For example, ProjectU can change the supply of materials with an EMC value. Check its value table and exclude finished Singularities from any conversion loop that bypasses their material cost.
- The first Kyarium Ingot requires **one Singularity from every catalog family with a verified pre-Kyarium Survival acquisition and compression route in the active pack stack**. Resolve that set once from the available routes and share it between the Matrix's displayed requirements and its craft validation. An item ID alone proves registration, as Uranium demonstrates. Item possession and Creative availability do not determine the requirement.
- Count each family once if several packs provide its materials or supply routes. Inactive families remain in the shipped catalog and are omitted from that world's recipe. Kyarium's own Singularity remains post-Kyarium to avoid a circular first craft. Benchmark the cumulative cost of the active set, including simultaneous demand for shared raw inputs.
- The Matrix accepts one Singularity per active family in any order across the 9×9 grid and requires operating power. Niobium and Incandescent Niobium are active families. Dark Matter Crystal joins the development recipe when the Liquifier, Fluid Crystallizer, its three UtilityCraft components and the crystal are registered.
- The recipe book overlays translucent ingredients on empty slots in the crafting grid. The shapeless Kyarium guide only shows missing, active Singularities. A powered Matrix previews the matching result. Selecting that preview revalidates the current grid before consuming the ingredients. The finished stack remains in the output slot when the viewer cannot be identified uniquely or has no room for it.
- The Fabricator accepts canonical materials and explicitly registered block variants through one 24×24 input. It keeps up to 1,000,000,000 equivalent units of one family, pauses on full output and stores the remaining balance on the collected block. Finished Singularities are excluded from the Duplicator. The Duplicator also excludes individual Dark Matter Crystals.
- Speed upgrades and overclock increase the Fabricator's compression rate, so faster operation requires more energy per tick. Each singularity requires 1 TDE of energy paid over the full cycle.

### Examples of cumulative demand

- **4,096 Aetherium Ingots** require 4,096 Netherite Ingots and **6,553,600 mB of Cryofluid** through the Catalyst Weaver recipe. The Netherite Singularity brings the total on this route to **8,192 Netherite Ingots** before other uses.
- **4,096 Fluorite Crystals** at 1.5% imply roughly **273,067 ordinary eligible rolls**, or **30,341 compressed rolls** at nine crystals on a successful roll. These are expected roll counts before machine speed, feed cost or upgrades.
- A **Darloonite** and **Charged Darloonite** Singularity together require **704 Echo Shards** and **1,536 Diamond Dust** via the currently registered recipes. The separate Echo family adds another 2,048 Echo Shards when those families are active together.
- **1,024 Dark Matter Crystals** require **4,096,000 mB of Dark Matter**. That is **65,536 Obsidian** or **8,192 Void Essence** for crystallization. Budget another 240 mB for one standard Fabricator operation.
