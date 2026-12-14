const UC = "utilitycraft:";

export const decayTiers = [
    { name: "Basic", id: UC + "basic_decay_generator", rate: 10, capacity: 256_000 },
    { name: "Advanced", id: UC + "advanced_decay_generator", rate: 40, capacity: 1_024_000 },
    { name: "Expert", id: UC + "expert_decay_generator", rate: 160, capacity: 4_096_000 },
    { name: "Ultimate", id: UC + "ultimate_decay_generator", rate: 1_000, capacity: 25_600_000 },
    { name: "Absolute", id: UC + "absolute_decay_generator", rate: 8_000, capacity: 163_840_000 },
    // Extrapolate the Absolute reference pair by 4x per tier above Absolute.
    { name: "Pure", id: UC + "pure_decay_generator", rate: 32_000, capacity: 655_360_000 },
    { name: "Kyarium", id: UC + "kyarium_decay_generator", rate: 128_000, capacity: 2_621_440_000 },
];

const decaySources = new Map([
    ["minecraft:redstone_block", { name: "Redstone", minimumTier: 0, multiplier: 1 }],
    [UC + "energized_iron_block", { name: "Energized Iron", minimumTier: 1, multiplier: 2 }],
    [UC + "aetherium_block", { name: "Aetherium", minimumTier: 4, multiplier: 3 }],
    [UC + "niobium_block", { name: "Niobium", minimumTier: 5, multiplier: 4 }],
    [UC + "uranium_block", { name: "Uranium", minimumTier: 5, multiplier: 2.5 }],
]);

export function resolveDecaySource(tierIndex, blockId) {
    const source = decaySources.get(blockId);
    const tier = decayTiers[tierIndex];
    const rate = tier && source && tierIndex >= source.minimumTier ? Math.round(tier.rate * source.multiplier) : 0;
    return { source, rate };
}
