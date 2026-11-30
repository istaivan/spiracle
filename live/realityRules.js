// realityRules.js — a scene may only contain what belongs in it.
// Spiracle has 20 themes and 72 theatres. Unsigned anachronism is the bug.
export const MODE = 'coherent';

export const THEME_WHY = {
    CITY: { themes: ['CITY'], why: 'Ruined human streets. Concrete, neon wreckage, payphones.' },
    HIVE: { themes: ['HIVE'], why: 'Living nest. Flesh, eggs, orifices. Not a city street.' },
    MOUNTAIN: { themes: ['MOUNTAIN', 'TUNDRA'], why: 'Altitude, ice, ridgelines.' },
    CAVERN: { themes: ['CAVERN', 'TRACHEAL', 'SPIRACLE'], why: 'Below grade. Pipes, valves, no skyline.' },
    MILITARY: { themes: ['MILITARY', 'OUTPOST'], why: 'Human cordon hardware. Crates, paneling, silos.' },
    VOLCANIC: { themes: ['VOLCANIC', 'ASH'], why: 'Heat, cinder, magma. Not salt, not reef.' },
    SALT: { themes: ['SALT'], why: 'Evaporite flats. Crystalline ticks. No hive flesh.' },
    REEF: { themes: ['REEF', 'HEMOLYMPH'], why: 'Wet biologic. Copper sea, coral chamber.' },
    FUNGAL: { themes: ['FUNGAL', 'PUPAL'], why: 'Mycelium and stacked pupae.' },
    GLASS: { themes: ['GLASS', 'AMBER'], why: 'Translucent mineral / resin. Not ash.' },
    NEON: { themes: ['NEON', 'CITY'], why: 'Night signage on human wreckage.' },
    BONEYARD: { themes: ['BONEYARD', 'ASH'], why: 'Dry remains. No living hive walls.' },
    TUNDRA: { themes: ['TUNDRA', 'MOUNTAIN'], why: 'Ice and altitude. Same belt as the peaks.' },
    ASH: { themes: ['ASH', 'VOLCANIC'], why: 'Cinder after heat. Not salt, not reef.' },
    TRACHEAL: { themes: ['TRACHEAL', 'SPIRACLE', 'CAVERN'], why: 'Below grade living airway.' },
    SPIRACLE: { themes: ['SPIRACLE', 'TRACHEAL'], why: 'Valves and orifices. Not a city street.' },
    PUPAL: { themes: ['PUPAL', 'FUNGAL', 'HIVE'], why: 'Stacked unhatched brood.' },
    HEMOLYMPH: { themes: ['HEMOLYMPH', 'REEF'], why: 'Copper sea. Wet biologic.' },
};

export const PROP_WHY = {
    hive_orifice: { themes: ['HIVE', 'TRACHEAL', 'SPIRACLE', 'PUPAL'], why: 'A living valve. It belongs in flesh theatres.' },
    ice_spire: { themes: ['MOUNTAIN', 'TUNDRA'], why: 'Ice. It does not belong in the marsh or the hive.' },
    military_crate: { themes: ['MILITARY', 'OUTPOST', 'CITY'], why: 'Human logistics. Not a brood cistern.' },
    amber_resin: { themes: ['AMBER', 'GLASS'], why: 'Trapped chitin in honey-gold. Salt flats do not grow resin.' },
    reef_plate: { themes: ['REEF', 'HEMOLYMPH'], why: 'Wet armor. Not a ridgeline.' },
};

export const DELIBERATE = [
    {
        prop: 'CONPLAN_PLATE',
        themes: ['*'],
        why: 'The cadastre overlay is a command layer, not scenery. It may draw on any theatre.',
    },
];

export function themeAllows(theme, family) {
    const rule = PROP_WHY[family] || THEME_WHY[theme];
    if (!rule) return true;
    if (rule.themes.includes('*')) return true;
    return rule.themes.includes(theme);
}

if (typeof window !== 'undefined') {
    window.SPIRACLE_REALITY = { MODE, THEME_WHY, PROP_WHY, DELIBERATE, themeAllows };
}
