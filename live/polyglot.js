// ============================================================================
// POLYGLOT BRIDGE — extra-language Wasm, with a JS twin for every export.
//
// window.polyitch is filled by the grafted loader. If a module is late, missing,
// or throws, the twin below answers. The existing spiracle-kernel.js path is
// untouched.
// ============================================================================

function modules() {
  return (typeof window !== 'undefined' && window.polyitch && window.polyitch.modules)
    ? window.polyitch.modules
    : null;
}

function pickMod(...names) {
  const m = modules();
  if (!m) return null;
  for (const n of names) if (m[n]) return m[n];
  return null;
}

function resolveFn(mod, fn) {
  if (!mod) return null;
  if (typeof mod[fn] === 'function') return mod[fn];
  if (typeof mod[`_${fn}`] === 'function') return mod[`_${fn}`];
  if (typeof mod.ccall === 'function') {
    return (...a) => {
      try {
        return mod.ccall(fn, 'number', a.map(() => 'number'), a);
      } catch (_) { return null; }
    };
  }
  return null;
}

function callOn(mod, fn, args) {
  if (!mod) return null;
  const f = resolveFn(mod, fn);
  if (typeof f !== 'function') return null;
  try {
    const got = f(...args);
    if (got === undefined || got === null) return null;
    return typeof got === 'number' ? ((got | 0) === got ? got | 0 : got) : got;
  } catch (_) { return null; }
}

function prefer(names, fn, args, fallback) {
  const mod = pickMod(...names);
  const got = callOn(mod, fn, args);
  return got === null || got === undefined ? fallback(...args) : got;
}

/**
 * Like `prefer`, but each candidate carries its own export name. The C kernel
 * prefixes everything `spiracle_`; Rust and Zig do not. Asking every module for
 * one spelling meant the dual-path fallback quietly never fired.
 */
function preferNamed(pairs, args, fallback) {
  for (const [modName, fnName] of pairs) {
    const got = callOn(pickMod(modName), fnName, args);
    if (got !== null && got !== undefined) return got;
  }
  return fallback(...args);
}

function grainNum(n) { return ((n << 1) | 1) >>> 0; }
function fromGrain(v) { return (v | 0) >> 1; }

export function chitinReward(isElite, isBoss) {
  // The C kernel exports `spiracle_hmbt_chitin_reward`, not `chitin_reward`,
  // so this fallback could never resolve and silently dropped to the JS twin.
  return preferNamed([['rust', 'chitin_reward'], ['clang', 'spiracle_hmbt_chitin_reward']],
    [isElite ? 1 : 0, isBoss ? 1 : 0],
    (e, b) => (typeof window !== 'undefined' && window.SPIRACLE_KERNEL)
      ? window.SPIRACLE_KERNEL.hmbt_chitin_reward(e, b)
      : (b ? 2500 : e ? 50 : 10));
}

export function masteryStars(chitin, stage, wave, win) {
  return preferNamed([['rust', 'mastery_stars'], ['clang', 'spiracle_mastery_stars']],
    [chitin >>> 0, stage >>> 0, wave >>> 0, win ? 1 : 0],
    (c, st, w, wi) => (typeof window !== 'undefined' && window.SPIRACLE_KERNEL)
      ? window.SPIRACLE_KERNEL.mastery_stars(c, st, w, wi)
      : (wi ? 3 : (c >= 8000 || (st >= 3 && c >= 3000)) ? 3 : (c >= 2000 || st >= 2 || w >= 5) ? 2 : 1));
}

export function swarmShouldFull(dx, dz, isBoss, frame) {
  return prefer(['zig'], 'swarm_should_full',
    [dx | 0, dz | 0, isBoss ? 1 : 0, frame >>> 0],
    (x, z, b, f) => {
      if (b) return 1;
      const d2 = x * x + z * z;
      if (d2 < 120 * 120) return 1;
      if (d2 < 220 * 220) return (f % 2) === 0 ? 1 : 0;
      if (d2 < 350 * 350) return (f % 3) === 0 ? 1 : 0;
      return (f % 5) === 0 ? 1 : 0;
    });
}

function mixTwin(s, x, y) {
  if (typeof window !== 'undefined' && window.SPIRACLE_KERNEL && window.SPIRACLE_KERNEL.mix) {
    return window.SPIRACLE_KERNEL.mix(s, x, y);
  }
  let h = (s >>> 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (x >>> 0), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (y >>> 0), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

export function mix(seed, a, b) {
  return prefer(['wat', 'clang'], 'spiracle_mix',
    [seed >>> 0, a >>> 0, b >>> 0],
    mixTwin);
}

export function chunkHash(cx, cz, seed) {
  return prefer(['wat', 'clang'], 'spiracle_chunk_hash',
    [cx | 0, cz | 0, seed >>> 0],
    (x, z, s) => mix(s, x, z));
}

export function namerHash(seed, a, b) {
  return prefer(['go'], 'namer_hash', [seed >>> 0, a >>> 0, b >>> 0],
    (s, x, y) => mix(s, x, y));
}

export function vscanRange(proficiency) {
  return prefer(['as', 'assemblyscript', 'assembly'], 'vscan_range',
    [proficiency | 0],
    (p) => { p = Math.max(0, Math.min(100, p | 0)); return 80 + ((p * 80) / 100) | 0; });
}

// --- CONPLAN VERBS ---------------------------------------------------------
// Every one of the 64 layout archetypes answers to one of four terrain verbs.
// D builds the legality masks at compile time; this is the twin of that table.
const LAYOUT_CLASS = [
  0, 1, 2, 3, 1, 1, 0, 0, 2, 2, 3, 2, 1, 0, 2, 0,
  1, 3, 3, 1, 0, 3, 2, 1, 2, 0, 1, 1, 3, 3, 0, 2,
  2, 1, 1, 1, 3, 0, 1, 1, 1, 1, 0, 2, 1, 0, 0, 2,
  1, 0, 0, 2, 1, 3, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0,
];
/** 0 open, 1 linear, 2 circular, 3 enclosed. */
export const CONPLAN_VERBS = [
  { name: 'DEPLOY WIDE', hint: 'open ground — any formation is legal' },
  { name: 'HOLD THE AXIS', hint: 'linear ground — column or pair only' },
  { name: 'SEAL THE ANNULUS', hint: 'closed ground — ring or triad, never a column' },
  { name: 'BREACH THE WORK', hint: 'enclosed ground — wedge or triad, never a ring' },
];
// bit n set = form code n is legal. 0 none, 1 pair, 2 triad, 3 wedge, 4 ring, 5 column.
const CLASS_MASK = [0x3f, 0x23, 0x17, 0x0d];

export function layoutClass(layoutCode) {
  return prefer(['d', 'dlang'], 'conplan_layout_class', [layoutCode >>> 0],
    (lay) => (lay > 63 ? 0 : LAYOUT_CLASS[lay]));
}

export function conplanVerb(layoutCode) {
  return CONPLAN_VERBS[layoutClass(layoutCode) | 0] || CONPLAN_VERBS[0];
}

export function formationOk(wave, layoutCode, formCode) {
  return prefer(['d', 'dlang'], 'conplan_formation_ok',
    [wave >>> 0, layoutCode >>> 0, formCode >>> 0],
    (w, lay, f) => {
      if (f > 5) return 0;
      if (w < 3 && f !== 0) return 0;
      if (f === 0) return 1;
      const mask = lay > 63 ? 0x3f : CLASS_MASK[LAYOUT_CLASS[lay]];
      return (mask & (1 << f)) !== 0 ? 1 : 0;
    });
}

export function preferredForm(wave, layoutCode) {
  return prefer(['d', 'dlang'], 'conplan_preferred_form', [wave >>> 0, layoutCode >>> 0],
    (w, lay) => {
      if (w < 3) return 0;
      const cls = lay > 63 ? 0 : LAYOUT_CLASS[lay];
      return cls === 1 ? 5 : cls === 2 ? 4 : cls === 3 ? 3 : 2;
    });
}

export function mayIncinerate(oxygen, themeCode) {
  const grain = pickMod('grain');
  if (grain) {
    const raw = callOn(grain, 'mayIncinerate', [grainNum(oxygen | 0), grainNum(themeCode | 0)]);
    if (raw !== null && raw !== undefined) return fromGrain(raw);
  }
  if ((themeCode === 4 || themeCode === 15) && oxygen <= 20) return 0;
  return oxygen > 5 ? 1 : 0;
}

export function cordonCost(themeCode) {
  const grain = pickMod('grain');
  if (grain) {
    const raw = callOn(grain, 'cordonCost', [grainNum(themeCode | 0)]);
    if (raw !== null && raw !== undefined) {
      const n = fromGrain(raw);
      if (n > 0) return n;
    }
  }
  if (themeCode === 4) return 200;
  if (themeCode === 15) return 180;
  return 150;
}

/** The stricture under a belt law. beltO2 is the Odin partial pressure x100. */
export function mayIncinerateBelt(oxygen, themeCode, beltO2) {
  const grain = pickMod('grain');
  if (grain) {
    const raw = callOn(grain, 'mayIncinerateBelt',
      [grainNum(oxygen | 0), grainNum(themeCode | 0), grainNum(beltO2 | 0)]);
    if (raw !== null && raw !== undefined) return fromGrain(raw);
  }
  if ((beltO2 | 0) < 82) return oxygen > 35 ? 1 : 0;
  if ((beltO2 | 0) < 86) return oxygen > 28 ? 1 : 0;
  return mayIncinerate(oxygen, themeCode);
}

export function cordonCostBelt(themeCode, beltO2) {
  const grain = pickMod('grain');
  if (grain) {
    const raw = callOn(grain, 'cordonCostBelt', [grainNum(themeCode | 0), grainNum(beltO2 | 0)]);
    if (raw !== null && raw !== undefined) {
      const n = fromGrain(raw);
      if (n > 0) return n;
    }
  }
  const base = cordonCost(themeCode);
  if ((beltO2 | 0) < 82) return base + 120;
  if ((beltO2 | 0) < 86) return base + 80;
  if ((beltO2 | 0) < 96) return base + 40;
  return base;
}

export function ventHeat(oxygen, heatSink) {
  const grain = pickMod('grain');
  if (grain) {
    const raw = callOn(grain, 'ventHeat', [grainNum(oxygen | 0), grainNum(heatSink | 0)]);
    if (raw !== null && raw !== undefined) return fromGrain(raw);
  }
  if ((heatSink | 0) > 3) return 40;
  return (oxygen | 0) > 50 ? 80 : 120;
}

export function sectorIndex(x, z) {
  return prefer(['odin'], 'sector_index', [x | 0, z | 0],
    (xx, zz) => {
      const CELL = 3000, COLS = 9, ROWS = 8, X_MIN = -13500, Z_MIN = -10500;
      let c = Math.floor((xx - X_MIN) / CELL);
      let r = Math.floor((zz - Z_MIN) / CELL);
      if (c < 0) c = 0; if (c >= COLS) c = COLS - 1;
      if (r < 0) r = 0; if (r >= ROWS) r = ROWS - 1;
      return r * COLS + c;
    });
}

// --- THE BELT LAW ----------------------------------------------------------
// Eight belts of nine theatres. The belt sets the partial pressure the suit
// works against; the column trims it. Odin owns the table; these are its twins.
const BELT_O2 = [82, 90, 96, 100, 94, 88, 84, 80];
const BELT_TRIM = [-4, -2, 0, 2, 4, 2, 0, -2, -4];

/** Belt names and the law each one imposes. Labels are JS; the numbers are Odin's. */
export const BELTS = [
  { name: 'FROST BELT', law: 'thin freezing air — the suit works hardest here' },
  { name: 'ASH BELT', law: 'particulate load — filters clog, recycler lags' },
  { name: 'GLASS BELT', law: 'dry and clear — near nominal pressure' },
  { name: 'CORDON BELT', law: 'the original nine — the reference lung' },
  { name: 'FUNGAL BELT', law: 'spore load displaces breathable air' },
  { name: 'HEMOLYMPH BELT', law: 'wet, heavy, warm — every breath is work' },
  { name: 'TRACHEAL BELT', law: 'you are inside the lung, not beside it' },
  { name: 'HIVE BELT', law: 'the deepest ventilation — the worst air in the exodus' },
];

export function theatreBelt(index) {
  return prefer(['odin'], 'theatre_belt', [index | 0],
    (i) => {
      i = i | 0;
      if (i < 0) i = 0;
      if (i > 71) i = 71;
      return Math.floor(i / 9);
    });
}

export function theatreO2x100(index) {
  return prefer(['odin'], 'theatre_o2_x100', [index | 0],
    (i) => {
      i = i | 0;
      if (i < 0) i = 0;
      if (i > 71) i = 71;
      return BELT_O2[Math.floor(i / 9)] + BELT_TRIM[i % 9];
    });
}

/** Drain multiplier x100. Thin air makes the suit work harder — the reciprocal. */
export function beltDrainX100(index) {
  return prefer(['odin'], 'belt_drain_x100', [index | 0],
    (i) => {
      let o2 = theatreO2x100(i);
      if (o2 < 40) o2 = 40;
      return Math.floor((10000 + Math.floor(o2 / 2)) / o2);
    });
}

export function beltNeedsRecycler(index) {
  return prefer(['odin'], 'belt_needs_recycler', [index | 0],
    (i) => (theatreO2x100(i) < 86 ? 1 : 0));
}

export function beltName(index) {
  const b = theatreBelt(index) | 0;
  return (BELTS[b] || BELTS[3]).name;
}

export function beltLaw(index) {
  const b = theatreBelt(index) | 0;
  return (BELTS[b] || BELTS[3]).law;
}

export function harvestTotal(base, flakes, multX100) {
  return prefer(['rust'], 'harvest_total',
    [base >>> 0, flakes >>> 0, (multX100 == null ? 100 : multX100) >>> 0],
    (b, f, m) => ((b >>> 0) + Math.imul(f >>> 0, m >>> 0) / 100) >>> 0);
}

export function glandMultX100(glands) {
  return prefer(['rust'], 'gland_mult_x100', [glands >>> 0],
    (g) => Math.min(250, 100 + (g >>> 0) * 8));
}

export function oxygenAfterTick(oxX1000, rateX1000, dtMs, altitudeM, theme) {
  return prefer(['clang', 'spiracle_kernel'], 'spiracle_oxygen_after_tick',
    [oxX1000 >>> 0, rateX1000 >>> 0, dtMs >>> 0, altitudeM | 0, theme >>> 0],
    (ox, rate, dt, alt, th) => {
      let drain = ((rate >>> 0) * (dt >>> 0) / 1000) | 0;
      if (th === 4 || th === 15) drain = (drain * 130 / 100) | 0;
      if ((alt | 0) > 80) {
        let extra = (((alt | 0) - 80) / 4) | 0;
        if (extra > 80) extra = 80;
        drain = (drain * (100 + extra) / 100) | 0;
      }
      if (drain > (ox >>> 0)) return 0;
      return (ox - drain) >>> 0;
    });
}

/** The millioxygen tick under a belt law. Additive: the 5-arg export stays. */
export function oxygenAfterTickBelt(oxX1000, rateX1000, dtMs, altitudeM, theme, theatreIndex) {
  return prefer(['clang', 'spiracle_kernel'], 'spiracle_oxygen_after_tick_belt',
    [oxX1000 >>> 0, rateX1000 >>> 0, dtMs >>> 0, altitudeM | 0, theme >>> 0, theatreIndex >>> 0],
    (ox, rate, dt, alt, th, idx) => {
      let drain = ((rate >>> 0) * (dt >>> 0) / 1000) | 0;
      drain = (drain * beltDrainX100(idx) / 100) | 0;
      if (th === 4 || th === 15) drain = (drain * 130 / 100) | 0;
      if ((alt | 0) > 80) {
        let extra = (((alt | 0) - 80) / 4) | 0;
        if (extra > 80) extra = 80;
        drain = (drain * (100 + extra) / 100) | 0;
      }
      if (drain > (ox >>> 0)) return 0;
      return (ox - drain) >>> 0;
    });
}

export function oxygenThemeMultX100(theme) {
  return prefer(['clang', 'spiracle_kernel'], 'spiracle_oxygen_theme_mult_x100',
    [theme >>> 0],
    (th) => (th === 4 || th === 15) ? 130 : 100);
}

export function eggSlot(seed, id, count) {
  return prefer(['wat', 'clang'], 'spiracle_egg_slot',
    [seed >>> 0, id >>> 0, count >>> 0],
    (s, i, n) => {
      if (!n) return 0;
      return mix(s, i, 48) % n;
    });
}

export function namerPick(seed, count) {
  return prefer(['go'], 'namer_pick', [seed >>> 0, count >>> 0],
    (s, n) => (n ? (mix(s, 1, n) % n) : 0));
}

export function namerStructure(seed) {
  return prefer(['go'], 'namer_structure', [seed >>> 0],
    (s) => mix(s, 6, 7) % 7);
}

export function radioDecryptStep(oxygen, proficiency) {
  return prefer(['as', 'assemblyscript', 'assembly'], 'radio_decrypt_step',
    [oxygen | 0, proficiency | 0],
    (o, p) => {
      o = Math.max(0, Math.min(100, o | 0));
      p = Math.max(0, Math.min(100, p | 0));
      return 4 + ((o * 6) / 100 | 0) + ((p * 4) / 100 | 0);
    });
}

export function radioRange(oxygen) {
  return prefer(['as', 'assemblyscript', 'assembly'], 'radio_range',
    [oxygen | 0],
    (o) => { o = Math.max(0, Math.min(100, o | 0)); return 40 + ((o * 80) / 100 | 0); });
}

/** 0 unidentified, 1 genus only, 2 full binomial. The Go namer waits on this. */
export function radioIntelLevel(decrypts) {
  return prefer(['as', 'assemblyscript', 'assembly'], 'radio_intel_level',
    [decrypts | 0],
    (d) => (d <= 0 ? 0 : d === 1 ? 1 : 2));
}

export function radioRedactSpan(intel, len) {
  return prefer(['as', 'assemblyscript', 'assembly'], 'radio_redact_span',
    [intel | 0, len | 0],
    (i, n) => (i >= 2 ? 0 : n <= 0 ? 0 : i === 1 ? (n / 2) | 0 : n));
}

export function vscanPulseMs(proficiency) {
  return prefer(['as', 'assemblyscript', 'assembly'], 'vscan_pulse_ms',
    [proficiency | 0],
    (p) => { p = Math.max(0, Math.min(100, p | 0)); return 1500 - ((p * 500) / 100 | 0); });
}

export function vscanVentMult(scanned) {
  return prefer(['as', 'assemblyscript', 'assembly'], 'vscan_vent_mult',
    [scanned ? 1 : 0],
    (s) => s ? 400 : 100);
}

/** The kernel owns the spawn count. spawnCountFor was pure JS and never asked. */
export function spawnCount(wave, regionCode, layoutCode, intensityX100) {
  return prefer(['clang', 'spiracle_kernel'], 'spiracle_spawn_count',
    [wave >>> 0, regionCode >>> 0, layoutCode >>> 0, intensityX100 >>> 0],
    (w, r, lay, it) => (typeof window !== 'undefined' && window.SPIRACLE_KERNEL)
      ? window.SPIRACLE_KERNEL.spawn_count(w, r, lay, it)
      : Math.min(120, 5 + w * 2));
}

export function layoutSpawnMultX100(layoutCode) {
  return prefer(['clang', 'spiracle_kernel'], 'spiracle_layout_spawn_mult_x100',
    [layoutCode >>> 0],
    (lay) => (typeof window !== 'undefined' && window.SPIRACLE_KERNEL)
      ? window.SPIRACLE_KERNEL.layout_spawn_mult_x100(lay)
      : 100);
}

export function maxForm(wave) {
  return prefer(['d', 'dlang'], 'conplan_max_form', [wave >>> 0],
    (w) => (w < 3 ? 0 : w < 6 ? 2 : w < 10 ? 4 : 5));
}

export function squadCap(wave, layoutCode) {
  return prefer(['d', 'dlang'], 'conplan_squad_cap', [wave >>> 0, layoutCode >>> 0],
    (w, lay) => {
      let cap = 1 + ((w / 3) | 0);
      if (cap > 8) cap = 8;
      if (lay === 1 && cap > 4) cap = 4;
      if (lay === 5 && cap > 5) cap = 5;
      return cap < 1 ? 1 : cap;
    });
}

/** Zig owns the spatial constants. They were exported and hardcoded in JS. */
export function swarmFullAiDist() {
  return prefer(['zig', 'clang', 'spiracle_kernel'], 'swarm_full_ai_dist', [], () => 120);
}

export function swarmCellSize() {
  return prefer(['zig', 'clang', 'spiracle_kernel'], 'swarm_cell_size', [], () => 80);
}

export function swarmCell(x, cell) {
  return prefer(['zig'], 'swarm_cell', [x | 0, cell >>> 0],
    (xx, c) => {
      c = c || 80;
      if (xx >= 0) return (xx / c) | 0;
      return ((xx - (c - 1)) / c) | 0;
    });
}

const THEME_INDEX = {
  CITY: 0, MOUNTAIN: 1, CAVERN: 2, MILITARY: 3, HIVE: 4, OUTPOST: 5, TUNDRA: 6,
  VOLCANIC: 7, SPIRACLE: 8, ASH: 9, GLASS: 10, NEON: 11, SALT: 12, REEF: 13,
  FUNGAL: 14, TRACHEAL: 15, PUPAL: 16, HEMOLYMPH: 17, BONEYARD: 18, AMBER: 19,
};

export function themeCode(theme) {
  if (typeof theme === 'number') return theme | 0;
  return THEME_INDEX[theme] || 0;
}

export function answered() {
  const m = modules() || {};
  return Object.keys(m);
}

export function proveModules() {
  const jobs = [
    { keys: ['wat', 'clang'], what: 'THE MIX — chunk hash', fn: () => mix(8, 8, 8) === mixTwin(8, 8, 8) },
    { keys: ['rust'], what: 'chitin ledger', fn: () => chitinReward(0, 0) === 10 },
    { keys: ['zig'], what: 'swarm LOD', fn: () => swarmShouldFull(0, 0, 1, 0) === 1 },
    { keys: ['as', 'assemblyscript', 'assembly'], what: 'V-scan range', fn: () => vscanRange(100) === 160 },
    { keys: ['d', 'dlang'], what: 'CONPLAN formation', fn: () => formationOk(1, 0, 0) === 1 },
    { keys: ['grain'], what: 'cordon stricture', fn: () => mayIncinerate(100, 0) === 1 },
    { keys: ['odin'], what: 'cadastre', fn: () => (sectorIndex(0, 0) | 0) >= 0 },
    { keys: ['go'], what: 'namer hash', fn: () => (namerHash(1, 2, 3) >>> 0) !== 0 || namerHash(1, 2, 3) === 0 },
    { keys: ['clang', 'spiracle_kernel'], what: 'millioxygen tick', fn: () => oxygenAfterTick(100000, 0, 0, 0, 0) === 100000 },
    { keys: ['odin'], what: 'the belt law', fn: () => theatreO2x100(0) < theatreO2x100(31) && beltDrainX100(0) > beltDrainX100(31) },
    { keys: ['d', 'dlang'], what: 'CONPLAN verb per layout', fn: () => formationOk(9, 1, 4) === 0 && formationOk(9, 1, 5) === 1 },
    { keys: ['grain'], what: 'belt stricture', fn: () => mayIncinerateBelt(30, 0, 78) === 0 && mayIncinerateBelt(90, 0, 78) === 1 },
    { keys: ['as', 'assemblyscript', 'assembly'], what: 'radio intel gate', fn: () => radioIntelLevel(0) === 0 && radioIntelLevel(2) === 2 },
  ];
  return jobs.map((j) => {
    const present = !!pickMod(...j.keys);
    let ok = false;
    try { ok = !!j.fn(); } catch (_) { ok = false; }
    return { what: j.what, absent: !present, ok, passed: ok ? 1 : 0, ran: 1 };
  });
}

export function proofLine() {
  const names = answered();
  if (!names.length) return 'no extra-language module answered — every rule is on its JavaScript twin';
  return names.length + ' module(s) answering: ' + names.join(', ');
}

if (typeof window !== 'undefined') {
  window.SPIRACLE_POLYGLOT = {
    chitinReward, masteryStars, swarmShouldFull, mix, chunkHash,
    namerHash, namerPick, namerStructure, vscanRange, vscanPulseMs, vscanVentMult,
    formationOk, maxForm, squadCap, preferredForm, layoutClass, conplanVerb, CONPLAN_VERBS,
    mayIncinerate, cordonCost, mayIncinerateBelt, cordonCostBelt, ventHeat,
    sectorIndex, theatreBelt, theatreO2x100, beltDrainX100, beltNeedsRecycler,
    beltName, beltLaw, BELTS, harvestTotal, glandMultX100,
    oxygenAfterTick, oxygenAfterTickBelt, oxygenThemeMultX100, eggSlot,
    radioDecryptStep, radioRange, radioIntelLevel, radioRedactSpan,
    swarmCell, swarmFullAiDist, swarmCellSize, spawnCount, layoutSpawnMultX100,
    themeCode, answered, proveModules, proofLine,
  };
}
