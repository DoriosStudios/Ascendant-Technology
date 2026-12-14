export const ID = "utilitycraft:fluid_crystallizer";
export const CASE = "dorios:multiblock.case.aetherium";
export const STEP = 5;
export const TANK_CAP = 128_000;
export const RECIPES = [
    // One crystal liquifies to 100 mB, as do its four shards or two dusts.
    { fluid: "liquified_aetherium", amount: 100, cost: 16_000, ticks: 80, output: "utilitycraft:aetherium_crystal", slot: 5 },
    { fluid: "dark_matter", amount: 4_000, cost: 160_000, ticks: 200, output: "utilitycraft:dark_matter_crystal", slot: 6 },
];
// Same minimum component contract as Heavy Machinery's Reaction Chamber.
// The Core detector owns dimensions, shell tags, link nodes and optional vents.
export const REQUIREMENTS = Object.fromEntries(["energy_cell", "fluid_cell", "processing_module"].map(id =>
    [id, { amount: 1, warning: { translate: "at.crystallizer.need_" + id } }]));

export function workPerStep(stats) {
    return STEP * (stats?.processing?.amount ?? 2) / 2 * (stats?.speed?.multiplier ?? 1);
}

export function energyCost(recipe, stats) {
    return Math.ceil(recipe.cost * (stats?.efficiency?.multiplier ?? 1));
}

// The two lanes share DE only. Each timer pauses on backpressure and charges
// once, synchronously, when the corresponding result is inserted.
export function advanceLane(recipe, progress, energy, tank, container, createItem, stats = undefined) {
    const cost = energyCost(recipe, stats);
    if (tank.getType() !== recipe.fluid || tank.get() < recipe.amount || energy.get() < cost) return progress;
    const previous = container.getItem(recipe.slot);
    if (previous && (previous.typeId !== recipe.output || previous.amount >= previous.maxAmount)) return progress;
    const next = progress + workPerStep(stats);
    if (next < recipe.ticks) return next;
    const result = createItem(recipe.output);
    if (previous && !previous.isStackableWith(result)) return progress;
    result.amount = (previous?.amount ?? 0) + 1;
    const de = energy.get(), fluid = tank.get();
    try {
        if (energy.consume(cost) !== cost) return progress;
        if (tank.consume(recipe.amount) !== recipe.amount) {
            energy.set(de);
            return progress;
        }
        container.setItem(recipe.slot, result);
        return Math.min(recipe.ticks - 1, next - recipe.ticks);
    } catch (error) {
        energy.set(de);
        tank.set(fluid);
        container.setItem(recipe.slot, previous);
        throw error;
    }
}
