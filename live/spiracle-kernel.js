// spiracle-kernel.js — twin tools/wasm/spiracle_kernel.c (v5.52)
window.SPIRACLE_KERNEL = {
  VERSION: '6.30',
  start_chitin() { return 0; },
  start_stage() { return 1; },
  mastery_stars(chitin, stage, wave, win) {
    const c = chitin >>> 0, st = stage >>> 0, w = wave >>> 0;
    if (win) return 3;
    if (c >= 8000 || (st >= 3 && c >= 3000)) return 3;
    if (c >= 2000 || st >= 2 || w >= 5) return 2;
    return 1;
  },
  hmbt_chitin_reward(is_elite, is_boss) {
    if (is_boss) return 2500;
    if (is_elite) return 50;
    return 10;
  },
  sector_count() { return 72; },
  layout_count() { return 64; },
  layout_spawn_mult_x100(layout_code) {
    const table = [
      100, 115, 110, 135, 85, 120, 105, 120,
      118, 130, 125, 128, 112, 115, 122, 90,
      132, 118, 140, 116, 108, 126, 114, 95,
      134, 110, 113, 117, 124, 121, 98, 138,
      111, 119, 123, 117, 114, 104, 127, 108,
      96, 125, 107, 131, 120, 94, 92, 116,
      110, 90, 106, 115, 102, 122, 113, 99,
      118, 126, 91, 105, 124, 112, 115, 93
    ];
    return table[layout_code >>> 0] || 100;
  },
  spawn_count(wave, region_code, layout_code, intensity_x100) {
    let n = 5 + (wave >>> 0) * 2;
    if (region_code === 4 || region_code >= 48) n *= 2;
    if (region_code === 1 || region_code === 8) n = (n * 70 / 100) | 0;
    n = (n * this.layout_spawn_mult_x100(layout_code) / 100) | 0;
    n += ((intensity_x100 >>> 0) * 15 / 100) | 0;
    return n > 120 ? 120 : n;
  },
  spatial_cell() { return 80; },
  full_ai_dist() { return 120; },
  objective_count() { return 64; },
  plot_stages() { return 32; },
  egg_count() { return 48; },
  mix(seed, a, b) {
    let h = (seed >>> 0) ^ 0x9e3779b9;
    h = Math.imul(h ^ (a >>> 0), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (b >>> 0), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 15)) >>> 0;
  },
  chunk_hash(cx, cz, seed) { return this.mix(seed >>> 0, cx >>> 0, cz >>> 0); },
  sector_col(x) {
    let c = Math.floor((x - (-13500)) / 3000);
    if (c < 0) c = 0; if (c > 8) c = 8; return c;
  },
  sector_row(z) {
    let r = Math.floor((z - (-10500)) / 3000);
    if (r < 0) r = 0; if (r > 7) r = 7; return r;
  },
  sector_index(x, z) { return this.sector_row(z) * 9 + this.sector_col(x); },
  oxygen_after_tick(ox_x1000, rate_x1000, dt_ms, altitude_m, theme) {
    let drain = ((ox_x1000, rate_x1000, dt_ms) => ((rate_x1000 >>> 0) * (dt_ms >>> 0) / 1000) | 0)(ox_x1000, rate_x1000, dt_ms);
    if (theme === 4 || theme === 15) drain = (drain * 130 / 100) | 0;
    if ((altitude_m | 0) > 80) {
      let extra = (((altitude_m | 0) - 80) / 4) | 0;
      if (extra > 80) extra = 80;
      drain = (drain * (100 + extra) / 100) | 0;
    }
    if (drain > (ox_x1000 >>> 0)) return 0;
    return (ox_x1000 - drain) >>> 0;
  },
  oxygen_theme_mult_x100(theme) { return (theme === 4 || theme === 15) ? 130 : 100; },

  // --- belt law (v5.52) — same table as odin/cadastre.odin ---
  BELT_O2: [82, 90, 96, 100, 94, 88, 84, 80],
  BELT_TRIM: [-4, -2, 0, 2, 4, 2, 0, -2, -4],
  theatre_belt(index) {
    let i = index >>> 0; if (i > 71) i = 71;
    return Math.floor(i / 9);
  },
  theatre_o2_x100(index) {
    let i = index >>> 0; if (i > 71) i = 71;
    return this.BELT_O2[Math.floor(i / 9)] + this.BELT_TRIM[i % 9];
  },
  belt_drain_x100(index) {
    let o2 = this.theatre_o2_x100(index);
    if (o2 < 40) o2 = 40;
    return Math.floor((10000 + Math.floor(o2 / 2)) / o2);
  },
  belt_needs_recycler(index) { return this.theatre_o2_x100(index) < 86 ? 1 : 0; },
  oxygen_after_tick_belt(ox_x1000, rate_x1000, dt_ms, altitude_m, theme, theatre_index) {
    let drain = ((rate_x1000 >>> 0) * (dt_ms >>> 0) / 1000) | 0;
    drain = (drain * this.belt_drain_x100(theatre_index) / 100) | 0;
    if (theme === 4 || theme === 15) drain = (drain * 130 / 100) | 0;
    if ((altitude_m | 0) > 80) {
      let extra = (((altitude_m | 0) - 80) / 4) | 0;
      if (extra > 80) extra = 80;
      drain = (drain * (100 + extra) / 100) | 0;
    }
    if (drain > (ox_x1000 >>> 0)) return 0;
    return (ox_x1000 - drain) >>> 0;
  },
};
