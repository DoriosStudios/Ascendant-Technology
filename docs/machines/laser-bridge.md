# Laser Bridge

Craft the controller in the UtilityCraft Workbench or Assembler using the [Laser Barrier](laser-barrier.md) pattern with Light Blue Stained Glass in place of Red Stained Glass. Both controllers appear in Construction under Ascendant Technology machines.

## Crossing a gap

Place the controller with its top level with the walking surface. The bridge projects from the front at the same height as the controller. Its 3×3 floor can grow to 11×11. The field clears snow and replaceable vegetation just like the Barrier. Solid obstacles remain in place. Keep the controller powered while crossing. Turning it off or running out of energy removes the floor.

Both machines store 320,000 DE and consume 800 DE/s before upgrades at 20 ticks/s. The first two Size slots change length and width. Each level adds one block. Even widths extend one block farther to the right when looking along the projection.

## Damage and filtering

The bridge starts with zero damage. Each Damage Upgrade adds 2 damage per pulse, up to 16. Contact is checked at the top surface, so walking underneath does not trigger damage.

Install a Filter Upgrade, sneak and interact with the controller with an empty hand. To affect only zombies and skeletons, select the inclusion mode and enter **minecraft:zombie, minecraft:skeleton**. To protect all players, choose exclusion mode and enter **minecraft:player**. To protect individual players instead, enter their names in the separate names field. The filter controls damage only.
