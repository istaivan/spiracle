/* spiracle_kernel.c — Spiracle dual-path v6.30 (8x layouts + cadastre + belt law) */
unsigned int spiracle_start_chitin(void) { return 0u; }
unsigned int spiracle_start_stage(void) { return 1u; }
unsigned int spiracle_mastery_stars(unsigned int chitin, unsigned int stage,
                                    unsigned int wave, unsigned int win) {
    if (win) return 3u;
    if (chitin >= 8000u || (stage >= 3u && chitin >= 3000u)) return 3u;
    if (chitin >= 2000u || stage >= 2u || wave >= 5u) return 2u;
    return 1u;
}
unsigned int spiracle_hmbt_chitin_reward(unsigned int is_elite, unsigned int is_boss) {
    if (is_boss) return 2500u;
    if (is_elite) return 50u;
    return 10u;
}
unsigned int spiracle_sector_count(void) { return 72u; }
unsigned int spiracle_layout_count(void) { return 64u; }
unsigned int spiracle_layout_spawn_mult_x100(unsigned int layout_code) {
    static const unsigned char table[64] = {
        100, 115, 110, 135, 85, 120, 105, 120,
        118, 130, 125, 128, 112, 115, 122, 90,
        132, 118, 140, 116, 108, 126, 114, 95,
        134, 110, 113, 117, 124, 121, 98, 138,
        111, 119, 123, 117, 114, 104, 127, 108,
        96, 125, 107, 131, 120, 94, 92, 116,
        110, 90, 106, 115, 102, 122, 113, 99,
        118, 126, 91, 105, 124, 112, 115, 93
    };
    if (layout_code > 63u) return 100u;
    return (unsigned int)table[layout_code];
}
unsigned int spiracle_spawn_count(unsigned int wave, unsigned int region_code, unsigned int layout_code, unsigned int intensity_x100) {
    unsigned n = 5u + wave * 2u;
    if (region_code == 4u || region_code >= 48u) n *= 2u;
    if (region_code == 1u || region_code == 8u) n = (n * 70u) / 100u;
    n = (n * spiracle_layout_spawn_mult_x100(layout_code)) / 100u;
    n += (intensity_x100 * 15u) / 100u;
    if (n > 120u) n = 120u;
    return n;
}
unsigned int spiracle_spatial_cell(void) { return 80u; }
unsigned int spiracle_full_ai_dist(void) { return 120u; }
unsigned int spiracle_objective_count(void) { return 64u; }
unsigned int spiracle_plot_stages(void) { return 32u; }
unsigned int spiracle_egg_count(void) { return 48u; }
unsigned int spiracle_mix(unsigned int seed, unsigned int a, unsigned int b) {
    unsigned int h = seed ^ 0x9e3779b9u;
    h = (h ^ a) * 0x85ebca6bu;
    h = (h ^ b) * 0xc2b2ae35u;
    h = h ^ (h >> 15);
    return h;
}
unsigned int spiracle_chunk_hash(unsigned int cx, unsigned int cz, unsigned int seed) {
    return spiracle_mix(seed, cx, cz);
}

#define SPIRACLE_CELL 3000
#define SPIRACLE_COLS 9
#define SPIRACLE_ROWS 8
#define SPIRACLE_X_MIN (-13500)
#define SPIRACLE_Z_MIN (-10500)

int spiracle_sector_col(int x) {
    int c = (x - SPIRACLE_X_MIN) / SPIRACLE_CELL;
    if (c < 0) return 0;
    if (c >= SPIRACLE_COLS) return SPIRACLE_COLS - 1;
    return c;
}
int spiracle_sector_row(int z) {
    int r = (z - SPIRACLE_Z_MIN) / SPIRACLE_CELL;
    if (r < 0) return 0;
    if (r >= SPIRACLE_ROWS) return SPIRACLE_ROWS - 1;
    return r;
}
int spiracle_sector_index(int x, int z) {
    return spiracle_sector_row(z) * SPIRACLE_COLS + spiracle_sector_col(x);
}

/* millipercent oxygen after one tick. rate_x1000 is % per second * 1000.
   Hive (4) and tracheal (15) theatres drain faster — the insects ventilate.
   Altitude above 80 m adds a thin-air surcharge. Twin: live/polyglot.js */
unsigned int spiracle_oxygen_after_tick(unsigned int ox_x1000, unsigned int rate_x1000,
                                        unsigned int dt_ms, int altitude_m, unsigned int theme) {
    unsigned drain = (rate_x1000 * dt_ms) / 1000u;
    if (theme == 4u || theme == 15u) drain = (drain * 130u) / 100u;
    if (altitude_m > 80) {
        unsigned extra = (unsigned)(altitude_m - 80) / 4u;
        if (extra > 80u) extra = 80u;
        drain = (drain * (100u + extra)) / 100u;
    }
    if (drain > ox_x1000) return 0u;
    return ox_x1000 - drain;
}

unsigned int spiracle_oxygen_theme_mult_x100(unsigned int theme) {
    if (theme == 4u || theme == 15u) return 130u;
    return 100u;
}

/* ---- BELT LAW (v5.52) -----------------------------------------------------
   Eight belts of nine theatres. The belt sets the partial pressure the suit
   works against; the column trims it. Odin owns the same table in
   odin/cadastre.odin; this is the dual-path copy UE5 links.               */

unsigned int spiracle_theatre_belt(unsigned int index) {
    if (index > 71u) index = 71u;
    return index / (unsigned)SPIRACLE_COLS;
}

unsigned int spiracle_theatre_o2_x100(unsigned int index) {
    static const unsigned char belt[8] = { 82, 90, 96, 100, 94, 88, 84, 80 };
    static const signed char trim[9] = { -4, -2, 0, 2, 4, 2, 0, -2, -4 };
    unsigned int row, col;
    if (index > 71u) index = 71u;
    row = index / (unsigned)SPIRACLE_COLS;
    col = index % (unsigned)SPIRACLE_COLS;
    return (unsigned int)((int)belt[row] + (int)trim[col]);
}

unsigned int spiracle_belt_drain_x100(unsigned int index) {
    unsigned int o2 = spiracle_theatre_o2_x100(index);
    if (o2 < 40u) o2 = 40u;
    return (10000u + o2 / 2u) / o2;
}

unsigned int spiracle_belt_needs_recycler(unsigned int index) {
    return spiracle_theatre_o2_x100(index) < 86u ? 1u : 0u;
}

/* The millioxygen tick under a belt law. Same shape as
   spiracle_oxygen_after_tick, plus the theatre the suit is standing in.
   The old five-argument export stays for callers that predate the belts. */
unsigned int spiracle_oxygen_after_tick_belt(unsigned int ox_x1000, unsigned int rate_x1000,
                                             unsigned int dt_ms, int altitude_m,
                                             unsigned int theme, unsigned int theatre_index) {
    unsigned drain = (rate_x1000 * dt_ms) / 1000u;
    unsigned belt = spiracle_belt_drain_x100(theatre_index);
    drain = (drain * belt) / 100u;
    if (theme == 4u || theme == 15u) drain = (drain * 130u) / 100u;
    if (altitude_m > 80) {
        unsigned extra = (unsigned)(altitude_m - 80) / 4u;
        if (extra > 80u) extra = 80u;
        drain = (drain * (100u + extra)) / 100u;
    }
    if (drain > ox_x1000) return 0u;
    return ox_x1000 - drain;
}
