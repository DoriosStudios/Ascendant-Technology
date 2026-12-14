# Laser Barrier

[![](../pics/laser_barrier.png)](../pics/laser_barrier.png)

Defensive controller that projects a laser wall in the block's facing direction and periodically damages entities in the area.

## Operation

Supply energy and use the power button to toggle the wall. The 320,000 DE buffer pays 400 DE every 10 ticks at base efficiency, or 800 DE/s at 20 ticks/s. The field starts at 3 blocks long and 3 high. It clears snow and replaceable vegetation, skips solid obstacles and stops when disabled or out of power.

## Upgrade slots

| Slot | Upgrade | Effect |
|---|---|---|
| 1 | Size | Up to eight additional blocks of length |
| 2 | Size | Up to eight additional blocks of height, or width on a [Laser Bridge](laser-bridge.md) |
| 3 | Energy | Reduces upkeep |
| 4 | Damage | Adds 2 damage per level, up to eight levels |
| 5 | Filter | Enables the damage filter |

Place upgrades directly in the panel to choose a specific slot. Using a Size Upgrade on the machine fills the length slot first. Remove upgrades through the panel.

## Damage filter

The wall deals 2 base damage per pulse. Only contact with a projected cell counts. Sneak and interact with the controller with an empty hand after installing a Filter Upgrade. Choose whether the list identifies targets to exclude or the only targets to damage. Enter entity IDs and player names in their separate fields, separated by commas. Use **minecraft:player** to match all players.

An empty exclusion list spares nobody. An empty inclusion list selects nobody. Removing the upgrade suspends filtering and keeps the saved list on that controller. Filtering does not change collision.
