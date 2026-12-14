# Fluid Crystallizer

The Fluid Crystallizer turns Liquifier output into crystals. The Aetherium Metal stage unlocks the controller and its shell. UtilityCraft supplies the Energy Cell, Fluid Cell and Processing Module.

## Assembly

Use the UtilityCraft Workbench or the Assembler to make the controller and Aetherium shell parts. Build a closed rectangular Aetherium shell with room inside for at least one Energy Cell, one Fluid Cell and one Processing Module. Place the controller anywhere on the shell where you can reach it. The interior can contain extra modules and empty spaces. A 5×3×3 horizontal build works just like the vertical example below.

Ports and vents are optional for assembly. Add energy and fluid ports to supply the machine and an item port for automated extraction. Put them anywhere on the shell.

The example below uses 37 Tempered Aetherium Glass blocks, three ports, one controller, one vent and three internal components. Each square is a top view. The bottom row faces the player.

| Layer | Back | Center | Front |
|---|---|---|---|
| 5 · Roof | G G G | G V G | G G G |
| 4 | G G G | G F G | G G G |
| 3 | G I G | E P L | G C G |
| 2 | G G G | G B G | G G G |
| 1 · Floor | G G G | G G G | G G G |

- **C** is the Fluid Crystallizer. **V** is an Aetherium Vent Panel.
- **E**, **L** and **I** are Aetherium Energy, Fluid and Item Ports.
- **B** is an Energy Cell, **P** a Processing Module and **F** a Fluid Cell.
- **G** can be any plain Aetherium casing, brick, plated block, hazard block, vent or either Aetherium glass. Additional ports are allowed. Solid storage blocks of Aetherium do not count as casings.

Use a wrench on the controller. Connect power and supply one or both liquids through the fluid port. Collect crystals from the two output slots or extract them through the item port. Removing a shell block or internal component deactivates the structure. Replace the part and scan again.

## Operating costs

Each Energy Cell adds 4,000,000 DE to the shared buffer. Each Fluid Cell adds 128,000 mB to each of the two dedicated tanks. Extra Processing Modules and Speed Modules affect production speed. Efficiency Modules reduce energy consumption. The table shows base rates. They can finish operations on the same tick. Missing resources or a full output pause that line. A successful operation charges the full cost once.

| Output | Liquid | DE | Time at 20 ticks/s |
|---|---:|---:|---:|
| 1 Aetherium Crystal | 100 mB Liquified Aetherium | 16,000 | 4 s |
| 1 Dark Matter Crystal | 4,000 mB Dark Matter | 160,000 | 10 s |

At base speed the two lines average 1,000 DE/t together. The buffer must hold enough energy for each individual payment. Aetherium crystallization recovers the liquid from four shards, two crystal dusts or one crystal.

## First Kyarium

The Singularity Fabricator accepts 1,024 Dark Matter Crystals for one Singularity. A continuously supplied machine at base speed needs 2 h 50 min 40 s and 163,840,000 DE to crystallize that batch. Liquification and final compression have separate costs. See the [Singularity catalog](../singularity-catalog.md) for the material totals.

The development recipe counts this family when its production route is present. Before release, verify wrench activation, pipe routing for both liquids, simultaneous production, unloading and reloading, breaking and replacing the controller, and Matrix crafting in a Survival world.
