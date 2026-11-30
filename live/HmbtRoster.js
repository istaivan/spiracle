// HmbtRoster.js — Spiracle v5.00: catalog-backed rosters (72 theatres, 300+ taxa)
import * as THREE from 'three';
import { pickType as catalogPick, rosterFor, TAXA, LAYOUTS } from './ExodusCatalog.js';

/** Region → weighted-ish type pools (v4 expands every sector) */
export const REGION_ROSTERS = {
  OVERWORLD_CITY: [
    'WASP', 'DRAGONFLY', 'PARASITE', 'SWARMER', 'STEALTH', 'GNAT_SWARM',
    'CENTIPEDE_SEGMENT', 'COCKROACH_SCOUT', 'BOMB_GNAT', 'RADIOACTIVE_WASP',
    'ANOMALOCARIS', 'OPABINIA', 'HALLUCIGENIA', 'WIWAXIA', 'PALAEOCHARINUS',
    'ARCHIPOLPODA', 'MEGANEURA_LARVA', 'TITANOMYMA', 'FORMICIUM',
    // v4.00
    'PHEROMONE_SCOUT', 'GLASSWING_DRONE', 'RUST_MITE', 'NEON_MOSQUITO', 'CINDER_FLEA',
  ],
  HIVE_NEST: [
    'MANTIS', 'BEETLE', 'SCORPION', 'MORTAR', 'WEAVER', 'MANTIS_ELITE',
    'BEETLE_LAVA', 'BROOD_GUARDIAN', 'ARMORED_MITE', 'SPORE_SPREADER', 'VOID_BEETLE', 'SWARM_HOST',
    'ARTHROPLEURA', 'PULMONOSCORPIUS', 'JAEKELOPTERUS', 'BRONTOSCORPIO', 'ISOTELUS_REX',
    'COLOSSEUM_BEETLE', 'ABYSSAL_AMMONITE', 'PRIMORDIAL_CENTIPEDE', 'CARBON_CRAB', 'PERMIAN_PINCER',
    'CHITIN_RAM', 'LARVAL_BOMBARD', 'QUEEN_GUARD', 'MYCELIAL_CRAWLER',
  ],
  THE_PEAKS: [
    'DRAGONFLY', 'WASP', 'STEALTH', 'DRAGONFLY_SONIC', 'FIREFLY_BOMBER',
    'SKY_QUEEN', 'SILK_SNIPER', 'LIGHTNING_BUG', 'ACID_QUEEN_ELITE',
    'MAZOTHAIROS', 'TITANOPTERAN', 'GIGATITAN', 'HADENOGRYLLACRIS',
    'ALPINE_WASP', 'THERMAL_GLIDER', 'HAIL_MOTH',
  ],
  THE_CAVERNS: [
    'MEGARACHNE', 'MONGOLARACHNE', 'TRIGONOTARBID', 'EOPHRYNUS', 'PLEURONCOMA',
    'EUTHYCARCINOID', 'XIPHOSURA_TITAN', 'PTERYGO_MAXIMUS', 'STYLONURUS',
    'ARCHIMYLACRIS', 'PROLITHODES', 'PALAEOISOPUS', 'DEVONIAN_DREDGE',
    'CAVE_BURROWER', 'BLIND_PINCER', 'GEODE_TICK',
  ],
  THE_OUTPOST: [
    'WASP', 'BEETLE', 'MORTAR', 'COCKROACH_SCOUT', 'ARMORED_MITE', 'SCORPION',
    'SIGNAL_STRIDER', 'STEALTH', 'FORMICIUM', 'TITANOMYMA',
    'RUST_MITE', 'CHITIN_RAM', 'PHEROMONE_SCOUT', 'CINDER_FLEA',
  ],
  WEST_SILO: [
    'MORTAR', 'BEETLE', 'ARMORED_MITE', 'COCKROACH_SCOUT', 'STEALTH',
    'SIGNAL_STRIDER', 'RUST_MITE', 'CHITIN_RAM', 'LARVAL_BOMBARD', 'VOID_BEETLE',
  ],
  SOUTH_MARSH: [
    'SWARMER', 'SPORE_SPREADER', 'WEAVER', 'PARASITE', 'GNAT_SWARM',
    'MYCELIAL_CRAWLER', 'SWARM_HOST', 'RADIOACTIVE_WASP', 'BOMB_GNAT', 'QUEEN_GUARD',
  ],
  NW_YARD: [
    'WASP', 'DRAGONFLY', 'BEETLE', 'MORTAR', 'COCKROACH_SCOUT',
    'NEON_MOSQUITO', 'RUST_MITE', 'PHEROMONE_SCOUT', 'CINDER_FLEA', 'GLASSWING_DRONE',
  ],
  SE_CREST: [
    'DRAGONFLY', 'DRAGONFLY_SONIC', 'FIREFLY_BOMBER', 'SILK_SNIPER', 'LIGHTNING_BUG',
    'ALPINE_WASP', 'THERMAL_GLIDER', 'HAIL_MOTH', 'MAZOTHAIROS', 'TITANOPTERAN',
  ],
};

export const FORMATIONS = {
  PAIR: [{ x: -20, z: 0 }, { x: 20, z: 0 }],
  TRIAD: [{ x: 0, z: 0 }, { x: -25, z: -20 }, { x: 25, z: -20 }],
  WEDGE: [{ x: 0, z: 0 }, { x: -30, z: -25 }, { x: 30, z: -25 }, { x: -55, z: -50 }, { x: 55, z: -50 }],
  RING: (() => {
    const o = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      o.push({ x: Math.cos(a) * 35, z: Math.sin(a) * 35 });
    }
    return o;
  })(),
  COLUMN: [{ x: 0, z: 0 }, { x: 0, z: -25 }, { x: 0, z: -50 }, { x: 0, z: -75 }],
};

/** New v4 taxa visual/stat templates consumed by Enemy.applyRosterProfile if present */
export const NEW_TAXA = {
  PHEROMONE_SCOUT: { asset: 'assets/parasite_drone-png.webp', scale: [10, 8, 1], color: 0xff66cc, hp: 90, speed: 28, bullet: 0xff66cc },
  GLASSWING_DRONE: { asset: 'assets/dragonfly_interceptor-png.webp', scale: [12, 6, 1], color: 0xaaddff, hp: 110, speed: 30, bullet: 0x88eeff },
  RUST_MITE: { asset: 'assets/hive_swarmer_mite.webp', scale: [8, 8, 1], color: 0xcc6633, hp: 140, speed: 18, bullet: 0xff8800 },
  NEON_MOSQUITO: { asset: 'assets/giant_wasp-png.webp', scale: [9, 7, 1], color: 0x00ff99, hp: 70, speed: 32, bullet: 0x00ff99 },
  CINDER_FLEA: { asset: 'assets/hive_swarmer_mite.webp', scale: [7, 7, 1], color: 0xff4400, hp: 60, speed: 34, bullet: 0xff2200 },
  CHITIN_RAM: { asset: 'assets/beetle_tank-png.webp', scale: [18, 14, 1], color: 0x665544, hp: 700, speed: 12, bullet: 0xaa8866 },
  LARVAL_BOMBARD: { asset: 'assets/mortar_shell_bug.webp', scale: [14, 12, 1], color: 0x88ff00, hp: 320, speed: 9, bullet: 0xccff00 },
  QUEEN_GUARD: { asset: 'assets/mantis_stalker-png.webp', scale: [16, 16, 1], color: 0xffd700, hp: 900, speed: 16, bullet: 0xffee88, elite: true },
  MYCELIAL_CRAWLER: { asset: 'assets/web_weaver_spider.webp', scale: [14, 14, 1], color: 0x66ffaa, hp: 280, speed: 14, bullet: 0x44ff88 },
  ALPINE_WASP: { asset: 'assets/giant_wasp-png.webp', scale: [12, 10, 1], color: 0xddeeff, hp: 150, speed: 26, bullet: 0xaaccff },
  THERMAL_GLIDER: { asset: 'assets/dragonfly_interceptor-png.webp', scale: [16, 7, 1], color: 0xffaa66, hp: 200, speed: 24, bullet: 0xff8844 },
  HAIL_MOTH: { asset: 'assets/dragonfly_interceptor-png.webp', scale: [15, 10, 1], color: 0xccddff, hp: 180, speed: 20, bullet: 0xffffff },
  CAVE_BURROWER: { asset: 'assets/beetle_tank-png.webp', scale: [16, 12, 1], color: 0x443322, hp: 550, speed: 11, bullet: 0x886644 },
  BLIND_PINCER: { asset: 'assets/scorpion_stalker.webp', scale: [14, 12, 1], color: 0x222233, hp: 480, speed: 17, bullet: 0x6666aa },
  GEODE_TICK: { asset: 'assets/hive_swarmer_mite.webp', scale: [11, 11, 1], color: 0x88aaff, hp: 260, speed: 13, bullet: 0x6688ff },
};

export function pickType(regionId, wave, layoutId) {
  if (typeof catalogPick === 'function') {
    try { return catalogPick(regionId, wave, layoutId); } catch (e) {}
  }
  const pool = REGION_ROSTERS[regionId] || REGION_ROSTERS.OVERWORLD_CITY;
  // late-wave bias toward last third of pool (heavier taxa)
  if (wave >= 8 && Math.random() < 0.35) {
    const start = Math.floor(pool.length * 0.55);
    return pool[start + Math.floor(Math.random() * (pool.length - start))];
  }
  if (layoutId === 'CHAMBER' && Math.random() < 0.25) {
    const heavies = pool.filter((t) => /BEETLE|GUARD|RAM|QUEEN|TITAN|HOST/.test(t));
    if (heavies.length) return heavies[Math.floor(Math.random() * heavies.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

const FORM_CODE = { PAIR: 1, TRIAD: 2, WEDGE: 3, RING: 4, COLUMN: 5 };

const FORM_NAME = [null, 'PAIR', 'TRIAD', 'WEDGE', 'RING', 'COLUMN'];

/**
 * The last formation D refused, and why. The command HUD prints it, so an
 * illegal doctrine is a thing the squad says out loud rather than a silent
 * null. Cleared every time a legal formation is issued.
 */
let _lastRefusal = null;
export function lastFormationRefusal() { return _lastRefusal; }

export function pickFormation(wave, layoutId) {
  const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
  const layoutCode = (LAYOUTS && LAYOUTS[layoutId] && LAYOUTS[layoutId].code) || 0;
  if (poly && typeof poly.maxForm === 'function' && poly.maxForm(wave >>> 0) === 0) return null;
  if (wave < 3) return null;
  const roll = Math.random();
  let name = null;
  // The verb the layout answers to gets first refusal on the roll.
  const preferred = (poly && typeof poly.preferredForm === 'function')
    ? FORM_NAME[poly.preferredForm(wave >>> 0, layoutCode) | 0]
    : null;
  if (preferred && roll < 0.4) name = preferred;
  else if (roll < 0.55) name = 'WEDGE';
  else if (roll < 0.70) name = 'TRIAD';
  else if (roll < 0.85) name = 'PAIR';
  if (!name) return null;
  if (poly && typeof poly.formationOk === 'function') {
    const ok = poly.formationOk(wave >>> 0, layoutCode, FORM_CODE[name] || 0);
    if (!ok) {
      const verb = (typeof poly.conplanVerb === 'function') ? poly.conplanVerb(layoutCode) : null;
      _lastRefusal = {
        form: name,
        layout: layoutId,
        verb: verb ? verb.name : 'DEPLOY WIDE',
        hint: verb ? verb.hint : '',
      };
      return null;
    }
  }
  _lastRefusal = null;
  return name;
}

export function formationOffsets(name) {
  return FORMATIONS[name] || [{ x: 0, z: 0 }];
}

export function spawnCountFor(wave, regionId, layout, bossIntensity) {
  // The C kernel owns the spawn curve — `spiracle_spawn_count` has been in the
  // dual-path kernel since v5.00 and this function never once asked it, so the
  // wasm and the JS could disagree and nobody would know. Ask first; the JS
  // below is the twin, not the implementation.
  const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
  if (poly && typeof poly.spawnCount === 'function') {
    const layCode = (layout && layout.code) || 0;
    const regionCode = (typeof poly.sectorIndex === 'function' && layout && layout._sectorIndex != null)
      ? layout._sectorIndex | 0
      : 0;
    const k = poly.spawnCount(wave >>> 0, regionCode, layCode,
                              Math.round((bossIntensity || 0) * 100) >>> 0);
    if (k > 0) return Math.min(120, k);
  }
  let n = 5 + wave * 2;
  if (regionId === 'HIVE_NEST' || /HIVE|NEST|BROOD|QUEEN|VOID/.test(regionId || '')) n *= 2;
  if (regionId === 'THE_PEAKS' || regionId === 'SE_CREST' || /CREST|RIDGE|SUMMIT|PEAK|FROST/.test(regionId || '')) n = Math.floor(n * 0.7);
  if (regionId === 'SOUTH_MARSH' || /MARSH|DELTA|SEA|REEF/.test(regionId || '')) n = Math.floor(n * 1.25);
  if (layout) n = Math.floor(n * (layout.spawnMult || 1));
  n += Math.floor((bossIntensity || 0) * 15);
  return Math.min(120, n);
}

/** Apply NEW_TAXA profile onto an Enemy instance after construction defaults */
export function applyNewTaxon(enemy) {
  const cat = TAXA && TAXA[enemy.type];
  const p = cat || NEW_TAXA[enemy.type];
  if (!p) return false;
  enemy.maxHealth = p.hp;
  enemy.health = p.hp;
  enemy.baseSpeed = p.speed;
  enemy.speed = p.speed * (0.5 + (enemy.intelligence || 0.5) * 0.5);
  enemy.bulletColor = p.bullet;
  if (p.elite) enemy.isElite = true;
  if (p.boss) enemy.isBoss = true;
  return true;
}

if (typeof window !== 'undefined') {
  window.HMBT_ROSTER = { VERSION: '5.10', REGION_ROSTERS, FORMATIONS, NEW_TAXA, pickType, pickFormation, rosterFor };
}
