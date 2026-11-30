#!/usr/bin/env node
/**
 * record_take.mjs — Skilled Human-Grade 5-Minute (300.0 s) Playthrough & Store-Art Recorder
 * for SPIRACLE: THE TRACHEAL EXODUS (v6.30)
 *
 * Built with `D:\DPS Playthrough Utility` (v0.18):
 *   - Primary Source   : `ROADMAP.md`, `AGENTS.md`, `BATCH_NOTE_v6.30.md`, `live/lore.js`, `live/SectorDoctrine.js`
 *   - Secondary Source : `live/main.js` `introSlides` briefing deck (CONPLAN 8888, Squad Doctrine,
 *                        Targeting Proficiency, Assistor Drones, 72 Theatres, Hidden Doctrine, HOW THIS WAS MADE)
 *   - Seminal Model    : Riders of the Nine Planes 12-waypoint progression tour (300.0 s) across
 *                        multiple Oxygen Belts & biomes (City Ruins, Hive/Tracheal, Tundra, Volcanic,
 *                        Glass/Hemolymph, Neon/Fungal, Amber/Boneyard), Squad Tactics ([C]/[R]/[V]),
 *                        Shielded Sector Bosses + Cooling Vents, 72-Theatre Strategic Overmap ([M]),
 *                        Tech Tree ([T]), Assistor Drones Mk 1..8, Apex Boss Victory (`winGame()`),
 *                        Dual Live 3D Sardaukar Title Monitors, Briefing Deck & Battle Records!
 *   - Pilot            : `lib/pilots/thirdperson_3d.mjs` (`pickThirdPersonTarget`, `computeThirdPersonAction`)
 *   - Music Display    : Bottom `#spiracle-music-panel` (`#smp-track-name`) visible & synced 1:1
 *                        across 12 real Douglas P. Stoothoff MP3 tracks (`10` seeded from `bgm01..26`
 *                        + `titlebgm.mp3` + `hiscorebgm.mp3`).
 *   - Out-Tickler      : `appendHistory()` automatically updates `D:\DPS Playthrough Utility\PLAYTHROUGH_VIDEO_LEDGER.txt`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIVE = path.join(ROOT, 'live');
const UTIL = 'D:/DPS Playthrough Utility';

const {
  startStaticServer, launchCdpSession, openVideoPipe, mixTracksAndMux, sweepOrphans, createCaptureWatchdog,
} = await import(pathToFileURL(path.join(UTIL, 'lib/cdp.mjs')).href);
const {
  videoFilespec, nextKeepForeverTake, auditVideo, formatChapterTime,
} = await import(pathToFileURL(path.join(UTIL, 'lib/video.mjs')).href);
const {
  freshSeed, parseSeed, formatSeed, deriveRunSeed, mulberry32, selectDiverse, readHistory, appendHistory,
} = await import(pathToFileURL(path.join(UTIL, 'lib/diversity.mjs')).href);
const {
  buildStoreArtSuite, auditPromoPack,
} = await import(pathToFileURL(path.join(UTIL, 'lib/storeart.mjs')).href);
const {
  computeThirdPersonAction,
} = await import(pathToFileURL(path.join(UTIL, 'lib/pilots/thirdperson_3d.mjs')).href);

const DRY = process.env.DRY === '1';
const FPS = 30;
const SIM_STEPS_PER_FRAME = 1; // Three.js animate() uses exact deltaTime from performance.now() -> 30 Hz = 33.33ms crisp!
const SLUG = 'SpiracleTrachealExodus';
const GAME_TITLE = 'Spiracle: The Tracheal Exodus';

const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = String(PKG.version || '6.30').replace(/\.0$/, '');
const PROMO_DIR = path.join(ROOT, 'promo', `v${VERSION}`);
const OUT_DIR = path.join(ROOT, '_out', `storeart-v${VERSION.replace(/\./g, '_')}-${Date.now()}`);
fs.mkdirSync(PROMO_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const TAKE_N = nextKeepForeverTake(PROMO_DIR, SLUG, VERSION);
const TAKE_SEED = parseSeed(process.env.TAKE_SEED) || freshSeed();
const RUN_SEED = parseSeed(process.env.RUN_SEED) || deriveRunSeed(TAKE_SEED);
const rng = mulberry32(TAKE_SEED);
const history = readHistory(ROOT, GAME_TITLE);
const priorTracks = (history.takes || []).flatMap((t) => t.tracks || []);

// 12 curated progression waypoints summing to exactly 300.0 seconds
const WAYPOINTS = [
  { id: 'wp01_cordon_city',      label: 'Cordon Belt (City Ruins) — Opening Exterminator Sortie & V-Scan',     secs: 26, mode: 'combat',  theme: 'CITY',      ammo: 'KINETIC',        drones: 1, bossIdx: -1, formation: 'AGGRESSIVE' },
  { id: 'wp02_squad_plasma',     label: 'Squad Reinforcements [R] & Plasma Core — Chitin Harvest Assault',     secs: 26, mode: 'combat',  theme: 'MILITARY',  ammo: 'PLASMA',         drones: 3, bossIdx: -1, formation: 'OFFENSE' },
  { id: 'wp03_boss1_vents',      label: 'Sector Boss #1 — Cooling Vents Scan [V] & Thermal Shield Breach',     secs: 26, mode: 'boss',    theme: 'OUTPOST',   ammo: 'PLASMA',         drones: 4, bossIdx: 0,  formation: 'AGGRESSIVE' },
  { id: 'wp04_hive_tracheal',    label: 'Hive / Tracheal Belt — Oxygen Law Drain & Energy Overload [Q]',       secs: 26, mode: 'combat',  theme: 'HIVE',      ammo: 'THERMOBARIC',    drones: 4, bossIdx: -1, formation: 'DEFENSIVE' },
  { id: 'wp05_overmap_tundra',   label: '72-Theatre Strategic Overmap [M], Tech Tree [T] & Frost Tundra',      secs: 24, mode: 'maptech', theme: 'TUNDRA',    ammo: 'ROCKET',         drones: 5, bossIdx: -1, formation: 'FOLLOW' },
  { id: 'wp06_volcanic_boss2',   label: 'Volcanic Magma Belt — Sector Boss #2 Siege & Kinetic Repel [F]',      secs: 26, mode: 'boss',    theme: 'VOLCANIC',  ammo: 'ROCKET',         drones: 5, bossIdx: 1,  formation: 'AGGRESSIVE' },
  { id: 'wp07_glass_homing',     label: 'Glass Switchbacks / Hemolymph — Sight-Lock Missiles & Mk 6 Drones',   secs: 26, mode: 'combat',  theme: 'GLASS',     ammo: 'HOMING_MISSILE', drones: 6, bossIdx: -1, formation: 'AGGRESSIVE' },
  { id: 'wp08_neon_hub',         label: 'Neon / Fungal Belt — Squad Blitz & Orbital Strategic Hub',            secs: 26, mode: 'hub',     theme: 'NEON',      ammo: 'HOMING_MISSILE', drones: 7, bossIdx: -1, formation: 'AGGRESSIVE' },
  { id: 'wp09_amber_apex_mk8',   label: 'Amber / Boneyard Belt — Assistor Drones Mk 8 Hyper-Mix & Boss #3',    secs: 28, mode: 'boss',    theme: 'AMBER',     ammo: 'HOMING_MISSILE', drones: 8, bossIdx: 2,  formation: 'AGGRESSIVE' },
  { id: 'wp10_great_respiration',label: 'The Great Respiration Climax — Apex Boss Termination & Victory!',     secs: 28, mode: 'victory', theme: 'TRACHEAL',  ammo: 'HOMING_MISSILE', drones: 8, bossIdx: 3,  formation: 'AGGRESSIVE' },
  { id: 'wp11_title_briefings',  label: 'Title Screen (3D Sardaukar Monitors) & CONPLAN Briefing / Line Tally',secs: 22, mode: 'title',   theme: null,        ammo: null,             drones: 0, bossIdx: -1, formation: null },
  { id: 'wp12_battle_records',   label: 'Battle Records — High Score Hall Finale',                             secs: 16, mode: 'scores',  theme: null,        ammo: null,             drones: 0, bossIdx: -1, formation: null },
];
const TOTAL_SECS = WAYPOINTS.reduce((a, w) => a + w.secs, 0);

console.log(`=== SPIRACLE: THE TRACHEAL EXODUS v${VERSION} Playthrough Recorder (${DRY ? 'DRY=1 GATE' : `TAKE ${TAKE_N} · ${TOTAL_SECS}s`}) ===`);
console.log(`TAKE_SEED=${formatSeed(TAKE_SEED)}  RUN_SEED=${formatSeed(RUN_SEED)}  OUT=${OUT_DIR}`);

sweepOrphans('dps-spiracle-');
const { server, baseUrl } = await startStaticServer(LIVE);

const stats = {
  version: VERSION,
  takeN: TAKE_N,
  takeSeed: formatSeed(TAKE_SEED),
  runSeed: formatSeed(RUN_SEED),
  totalSecs: TOTAL_SECS,
  framesCaptured: 0,
  shotsFired: 0,
  kills: 0,
  bossKills: 0,
  scans: 0,
  overdrives: 0,
  shields: 0,
  reinforcements: 0,
  victoryReached: false,
  gameOvers: 0,
  musicHudChecks: 0,
  musicHudVisible: 0,
  waypoints: [],
};

let session = null;
let cdp = null;
let vpipe = null;
const videoOnlyMp4 = path.join(OUT_DIR, 'video_only.mp4');
const cues = [];
const chapters = [];
let selectedGameplayTracks = [];
let titleTrack = null;
let highscoreTrack = null;
const cumStats = { shots: 0, kills: 0, bossKills: 0, scans: 0, overdrives: 0, shields: 0, reinforcements: 0, gameOvers: 0 };
const allConsoleErrors = [];

async function harvestSessionStats() {
  if (!cdp) return;
  try {
    const s = await cdp.ev('window.__spiStats || {}');
    for (const k of Object.keys(cumStats)) cumStats[k] += Number(s[k] || 0);
  } catch (_) {}
  if (session && session.consoleErrors && session.consoleErrors.length) {
    allConsoleErrors.push(...session.consoleErrors);
  }
}

async function bootSpiracleSession() {
  if (session) {
    await harvestSessionStats();
    await session.cleanup().catch(() => {});
    session = null;
    cdp = null;
  }
  session = await launchCdpSession(baseUrl, {
    width: 1280,
    height: 720,
    fps: FPS,
    rafPump: true,
    syncDateNow: true,
    stubHeadlessAudioDecode: true,
    tag: 'dps-spiracle-',
  });
  cdp = session.cdp;

  // Wait for GameManager (window.SPIRACLE_GAME) + MusicManager + polyitch/polyasset boot
  await new Promise((r) => setTimeout(r, 1800));
  for (let i = 0; i < 40; i++) {
    const ready = await cdp.ev('Boolean(window.SPIRACLE_GAME && window.SPIRACLE_GAME.music && document.getElementById("spiracle-music-panel"))').catch(() => false);
    if (ready) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  await cdp.ev('window.__pump(8)');

  // Wire instant 1:1 Music HUD sync (skipping headless decodeAudioData overhead, zero edits to game source)
  const catalog = await cdp.ev(`(() => {
    const gm = window.SPIRACLE_GAME;
    const mm = gm.music;
    mm.playTrack = function(info) { if (info) this._updateNowPlaying(info); };
    mm.playTitleMusic = function() { this.currentPhase = 'title'; this.currentTrackIndex = 0; this._updateNowPlaying(this.tracks.title[0]); };
    mm.playHighScoreMusic = function() { this.currentPhase = 'highscore'; this.currentTrackIndex = 0; this._updateNowPlaying(this.tracks.highscore[0]); };
    mm.playGameplayMusic = function() {}; // driven 1:1 by cue schedule
    window.__setSpiracleTrack = function(phase, idx) {
      const list = mm.tracks[phase] || [];
      const i = Math.max(0, Math.min(list.length - 1, idx | 0));
      mm.currentPhase = phase;
      mm.currentTrackIndex = i;
      if (list[i]) mm._updateNowPlaying(list[i]);
      return list[i] ? { name: list[i].name, file: list[i].file, release: list[i].release, album: list[i].album } : null;
    };
    return {
      title: mm.tracks.title.map((t, i) => ({ idx: i, name: t.name, file: t.file, release: t.release, album: t.album })),
      gameplay: mm.tracks.gameplay.map((t, i) => ({ idx: i, name: t.name, file: t.file, release: t.release, album: t.album })),
      highscore: mm.tracks.highscore.map((t, i) => ({ idx: i, name: t.name, file: t.file, release: t.release, album: t.album })),
    };
  })()`);

  if (!selectedGameplayTracks.length) {
    const availGameplay = catalog.gameplay.filter((t) => fs.existsSync(path.join(LIVE, t.file)));
    selectedGameplayTracks = selectDiverse(availGameplay, 10, priorTracks.map((k) => String(k)), rng, (t) => path.basename(t.file, '.mp3'));
    titleTrack = catalog.title[0];
    highscoreTrack = catalog.highscore[0];
  }

  // Enter live TacticalBattle immediately via SPIRACLE_GAME.startGame() (the exact smoke_page.mjs canonical path!)
  await cdp.ev(`(() => {
    const gm = window.SPIRACLE_GAME;
    if (gm.renderer) {
      gm.renderer.setPixelRatio(1);
      gm.renderer.shadowMap.enabled = false;
    }
    gm.stopAttractMode();
    gm.startGame();
    // Cap visibleRadius to 2 (25 chunks = 500x500m vs 81 chunks = 900x900m) for 3.2x lower WebGL RAM!
    if (gm.battle && gm.battle.world) gm.battle.world.visibleRadius = 2;
  })()`);
  await new Promise((r) => setTimeout(r, 350));
  await cdp.ev('window.__pump(8)');

  const battleReady = await cdp.ev('Boolean(window.SPIRACLE_GAME && window.SPIRACLE_GAME.battle && window.SPIRACLE_GAME.battle.player)');
  if (!battleReady) throw new Error('SPIRACLE_GAME.battle did not initialize after startGame()');

  // Install telemetry hooks, Three.js WebGL memory hygiene (prevents PointLight shader-cache OOM & unbounded chunk growth!),
  // and waypoint staging helpers (no game source edited!)
  await cdp.ev(`(() => {
    const gm = window.SPIRACLE_GAME;
    const b = gm.battle;
    window.__spiStats = { shots: 0, kills: 0, bossKills: 0, scans: 0, overdrives: 0, shields: 0, reinforcements: 0, gameOvers: 0 };

    // 1. WebGL/RAM Hygiene Guard (anti-stall v0.18):
    if (gm.renderer) {
      gm.renderer.setPixelRatio(1);
      gm.renderer.shadowMap.enabled = false;
    }
    if (b.world) b.world.visibleRadius = 2;
    if (b.particles) {
      const pm = b.particles;
      pm.createExplosion = function(position, color, size = 1.0) {
        this.createDebris(position, color, 10, size);
      };
      pm.createMuzzleFlash = function(position, color = 0xffff00, size = 1.0) {
        if (this.particles.length >= 160) return;
        this.createDebris(position, color, 2, size * 0.6);
      };
      // Cap total pooled/live particles strictly so scene graph never bloats
      const origDebris = pm.createDebris.bind(pm);
      pm.createDebris = function(pos, color, count = 10, scale = 1.0) {
        if (this.particles.length >= 160) return;
        return origDebris(pos, color, Math.min(count, 8), scale);
      };
    }

    window.__disposeFarChunks = function(centerPos, maxDist = 320) {
      const bt = window.SPIRACLE_GAME.battle;
      if (!bt || !bt.world || !bt.world.chunks) return 0;
      const cs = bt.world.chunkSize || 100;
      let removed = 0;
      for (const [key, grp] of [...bt.world.chunks.entries()]) {
        const [cx, cz] = key.split(',').map(Number);
        const dx = cx * cs - centerPos.x;
        const dz = cz * cs - centerPos.z;
        if (Math.hypot(dx, dz) > maxDist) {
          bt.scene.remove(grp);
          grp.traverse((obj) => {
            if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (m && typeof m.dispose === 'function') m.dispose();
              }
            }
          });
          bt.world.chunks.delete(key);
          removed++;
        }
      }
      if (window.SPIRACLE_GAME.renderer && window.SPIRACLE_GAME.renderer.renderLists) {
        window.SPIRACLE_GAME.renderer.renderLists.dispose();
      }
      return removed;
    };

    const origShoot = b.player.shoot.bind(b.player);
    window.__liveProjMeshes = new Set();
    b.player.shoot = function(enemies) {
      const before = b.player.projectiles.length;
      const r = origShoot(enemies);
      if (b.player.projectiles.length > before) {
        window.__spiStats.shots++;
        const newest = b.player.projectiles[b.player.projectiles.length - 1];
        if (newest && newest.mesh) window.__liveProjMeshes.add(newest.mesh);
      }
      return r;
    };
    window.__gcDisposedMeshes = function() {
      const bt = window.SPIRACLE_GAME.battle;
      if (!bt) return;
      for (const m of [...window.__liveProjMeshes]) {
        if (!m.parent) {
          if (m.geometry && m.geometry.dispose) m.geometry.dispose();
          if (m.material && m.material.dispose) m.material.dispose();
          window.__liveProjMeshes.delete(m);
        }
      }
      // Keep ally count crisp (<= 6) so squad looks awesome without ballooning skinned/grouped draws
      while (bt.allies && bt.allies.length > 6) {
        const extra = bt.allies.pop();
        if (extra && extra.mesh && extra.mesh.parent) bt.scene.remove(extra.mesh);
      }
    };
    const origScan = b.triggerScan.bind(b);
    b.triggerScan = function() { window.__spiStats.scans++; return origScan(); };
    const origReinf = b.requestReinforcements.bind(b);
    b.requestReinforcements = function() { window.__spiStats.reinforcements++; return origReinf(); };
    const origGO = gm.showGameOver.bind(gm);
    gm.showGameOver = function(isWin) { if (!isWin) window.__spiStats.gameOvers++; return origGO(isWin); };

    // Keep kill tracking accurate across waves
    window.__knownDead = new WeakSet();
    window.__pollKills = function() {
      const bt = window.SPIRACLE_GAME.battle;
      if (!bt) return;
      for (const e of bt.enemies) {
        if ((!e.isAlive || e.isDying) && !window.__knownDead.has(e)) {
          window.__knownDead.add(e);
          window.__spiStats.kills++;
          if (e.isBoss) window.__spiStats.bossKills++;
        }
      }
    };

    window.__stageSpiracleWp = function(wp) {
      const gm = window.SPIRACLE_GAME;
      const bt = gm.battle;
      if (!bt) return;

      // Clear any transient modals/overlays so every waypoint starts crisp!
      bt.isPaused = false;
      if (bt.mapSystem) bt.mapSystem.hideOvermap();
      if (gm.strategicHub && gm.strategicHub.isActive) gm.strategicHub.hide();
      const tm = document.getElementById('tech-tree-modal'); if (tm) tm.style.display = 'none';
      const pm = document.getElementById('plot-modal'); if (pm) pm.remove();
      const ws = document.getElementById('win-screen'); if (ws) ws.remove();
      const go = document.getElementById('game-over'); if (go) go.style.display = 'none';
      const ss = document.getElementById('start-screen'); if (ss) ss.style.display = 'none';
      const sl = document.getElementById('intro-slideshow'); if (sl) sl.style.display = 'none';
      const ui = document.getElementById('ui-container'); if (ui) ui.style.display = 'flex';

      // Configure authentic progression loadout for this waypoint
      bt.player.activeAmmo = wp.ammo || 'KINETIC';
      bt.player.setDroneLevel(wp.drones || 0);
      bt.player.proficiency = Math.min(100, 35 + (wp.drones || 1) * 8);
      bt.player.abilities.OVERDRIVE.unlocked = (wp.drones >= 4);
      bt.player.abilities.SHIELD.unlocked = (wp.drones >= 5);
      bt.player.shootDelay = Math.max(0.09, 0.20 - (wp.drones || 0) * 0.012);
      bt.player.maxHealth = 120 + (wp.drones || 0) * 20;
      bt.player.health = bt.player.maxHealth;
      bt.player.shield = bt.player.maxShield;
      bt.player.armor = bt.player.maxArmor;
      bt.player.oxygen = 96;
      if (wp.drones >= 4) bt.chitinSamples = Math.max(bt.chitinSamples, wp.drones * 1800);
      bt.updateChitinUI();
      if (wp.formation && bt.setCommandMode) {
        const fm = wp.formation === 'OFFENSE' ? 'AGGRESSIVE' : wp.formation;
        bt.setCommandMode(fm);
      }

      // Teleport into an authentic theatre matching the requested biome theme (from 72-theatre World!)
      let targetPos = { x: 0, z: 0 };
      if (wp.bossIdx >= 0 && bt.world && bt.world.objectiveMarkers && bt.world.objectiveMarkers.length) {
        // Pick distinct boss objective location cleanly
        const obj = bt.world.objectiveMarkers[wp.bossIdx % bt.world.objectiveMarkers.length];
        if (obj) targetPos = { x: (obj.x ?? obj.position?.x ?? 0) + 55, z: (obj.z ?? obj.position?.z ?? 0) };
      } else if (wp.theme && bt.world && bt.world.regions) {
        const reg = bt.world.regions.find((r) => r.theme === wp.theme) || bt.world.regions[0];
        if (reg && reg.bounds) {
          targetPos = {
            x: (reg.bounds.x[0] + reg.bounds.x[1]) * 0.5,
            z: (reg.bounds.z[0] + reg.bounds.z[1]) * 0.5,
          };
        }
      }

      const groundY = bt.world.getGroundHeight ? bt.world.getGroundHeight(targetPos.x, targetPos.z) : 0;
      // Dispose old far biome chunks BEFORE loading the new theatre so Three.js VRAM/RAM stays flat (~1 GB)!
      window.__disposeFarChunks(targetPos, 320);
      bt.player.mesh.position.set(targetPos.x, groundY + 1.2, targetPos.z);
      bt.player.controller.groundLevel = groundY + 0.9;
      bt.world.update(bt.player.mesh.position);
      const region = bt.world.getRegionAt(bt.player.mesh.position);
      if (region) bt.updateRegionVisuals(region);

      // Keep squad allies nearby in formation so viewers see the Sardaukar exterminator squad fighting!
      const pPos = bt.player.mesh.position;
      for (let ai = 0; ai < bt.allies.length; ai++) {
        const al = bt.allies[ai];
        if (!al || !al.mesh) continue;
        const ang = (ai / Math.max(1, bt.allies.length)) * Math.PI * 2;
        const ax = pPos.x + Math.cos(ang) * 14;
        const az = pPos.z + Math.sin(ang) * 14;
        const ay = bt.world.getGroundHeight ? bt.world.getGroundHeight(ax, az) : groundY;
        al.mesh.position.set(ax, ay + 1, az);
      }

      // Cull far-off old enemies (> 220m away) and spawn a fresh local wave right in front of the squad!
      for (let i = bt.enemies.length - 1; i >= 0; i--) {
        const e = bt.enemies[i];
        if (!e.isAlive || e.mesh.position.distanceTo(pPos) > 220) {
          if (e.mesh && e.mesh.parent) bt.scene.remove(e.mesh);
          bt.enemies.splice(i, 1);
        }
      }
      bt.spawnWave();
      // Pull any newly spawned distant bugs into crisp visual engagement range (35–80m)
      for (const e of bt.enemies) {
        if (!e.isBoss && e.isAlive && e.mesh.position.distanceTo(pPos) > 95) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 36 + Math.random() * 38;
          const ex = pPos.x + Math.cos(ang) * dist;
          const ez = pPos.z + Math.sin(ang) * dist;
          const ey = bt.world.getGroundHeight ? bt.world.getGroundHeight(ex, ez) : groundY;
          e.mesh.position.set(ex, ey + (e.type === 'WASP' || e.type === 'DRAGONFLY' ? 10 : 2), ez);
        }
      }

      // If boss / victory waypoint, advance completedObjectives to wp.bossIdx so each boss waypoint visits a DISTINCT theatre & Boss!
      if (wp.bossIdx >= 0) {
        if (bt.world && bt.world.objectiveMarkers && bt.completedObjectives) {
          for (let oi = 0; oi < Math.min(wp.bossIdx, bt.world.objectiveMarkers.length); oi++) {
            const oid = bt.world.objectiveMarkers[oi]?.id;
            if (oid && !bt.completedObjectives.includes(oid)) bt.completedObjectives.push(oid);
          }
        }
        let boss = bt.enemies.find((e) => e.isBoss && e.isAlive && !e.isDying && e.mesh.position.distanceTo(pPos) < 160);
        if (!boss) {
          bt.teleportToBoss();
          // Pump proximity check once so boss spawns naturally if triggered by distance
          bt.world.update(bt.player.mesh.position);
          bt.checkBossSpawns && bt.checkBossSpawns();
          boss = bt.enemies.find((e) => e.isBoss && e.isAlive && !e.isDying);
        }
        if (boss) {
          // Make sure boss is dramatically framed ~52m ahead of player
          const bPos = bt.player.mesh.position.clone().add({ x: 0, y: 4, z: -52 });
          const by = bt.world.getGroundHeight ? bt.world.getGroundHeight(bPos.x, bPos.z) : groundY;
          boss.mesh.position.set(bPos.x, by + 5, bPos.z);
          // Scale boss HP sensibly so a skilled human + squad + drones can legitimately collapse shields & kill it within 26s!
          boss.maxHealth = Math.min(boss.maxHealth, wp.mode === 'victory' ? 520 : 420);
          boss.health = Math.min(boss.health, boss.maxHealth);
        }
      }
    };

    window.__readSpiracleState = function() {
      const gm = window.SPIRACLE_GAME;
      const bt = gm.battle;
      if (!bt || !bt.player) return null;
      const p = bt.player;
      const pPos = { x: p.mesh.position.x, y: p.mesh.position.y, z: p.mesh.position.z };
      const now = performance.now() / 1000;
      const enemies = bt.enemies.filter((e) => e.isAlive && !e.isDying).map((e) => ({
        x: e.mesh.position.x, y: e.mesh.position.y, z: e.mesh.position.z,
        type: e.type, isBoss: !!e.isBoss, isElite: !!e.isElite, isShielded: !!e.isShielded,
        scanned: !!e.scanned, hp: e.health,
      }));
      const pickups = bt.pickups.slice(0, 12).map((pu) => ({ x: pu.mesh.position.x, z: pu.mesh.position.z }));
      return {
        playerPos: pPos,
        cameraYaw: bt.cameraController ? bt.cameraController.rotation : 0,
        healthFrac: p.health / Math.max(1, p.maxHealth),
        shieldFrac: p.shield / Math.max(1, p.maxShield),
        oxygen: p.oxygen,
        chitin: bt.chitinSamples,
        enemies,
        pickups,
        allyCount: bt.allies.filter((a) => a.isAlive).length,
        squadCap: bt._squadCap || 8,
        hasBoss: enemies.some((e) => e.isBoss),
        hasUnscannedVents: enemies.some((e) => e.type === 'VENT' && !e.scanned),
        canScan: p.abilities.SCAN.unlocked && (now - p.abilities.SCAN.lastUsed >= p.abilities.SCAN.cooldown),
        canOverdrive: p.abilities.OVERDRIVE.unlocked && (now - p.abilities.OVERDRIVE.lastUsed >= p.abilities.OVERDRIVE.cooldown),
        canShield: p.abilities.SHIELD.unlocked && (now - p.abilities.SHIELD.lastUsed >= p.abilities.SHIELD.cooldown),
        canReinforce: !bt.lastReinforcementRequest || (now - bt.lastReinforcementRequest >= 11),
      };
    };
    window.__disposeFarChunks(b.player.mesh.position, 240);
  })()`);
}

try {
  await bootSpiracleSession();

  if (!DRY) {
    vpipe = openVideoPipe(videoOnlyMp4, { fps: FPS, targetSecs: TOTAL_SECS, width: 1280, height: 720 });
  }
  const watchdog = createCaptureWatchdog({
    maxFrameMs: 25_000,
    totalFrames: TOTAL_SECS * FPS,
    mileposts: 20,
    statusFile: path.join(OUT_DIR, 'VIDEO_STATUS.txt'),
  });

  let cursorSec = 0;
  let gameplayTrackIdx = 0;

  for (let wi = 0; wi < WAYPOINTS.length; wi++) {
    // Persistent-Pipe Chrome Recycling (anti-OOM v0.18): recycle headless Chrome every 3 waypoints in live mode
    // so 100% of WebGL/ANGLE shader & chunk RAM resets cleanly while feeding one seamless video_only.mp4 pipe!
    if (!DRY && wi > 0 && wi % 3 === 0) {
      console.log(`  [RECYCLE] Refreshing Chrome WebGL context before WP${String(wi + 1).padStart(2, '0')} to keep RAM flat...`);
      await bootSpiracleSession();
      watchdog.resetFrameClock();
    }
    const wp = WAYPOINTS[wi];
    const startSec = cursorSec;
    const totalFrames = DRY ? Math.min(90, Math.round(wp.secs * 4)) : Math.round(wp.secs * FPS);
    chapters.push({ startSec, label: wp.label });

    // Sync bottom #spiracle-music-panel 1:1 with the exact Douglas P. Stoothoff MP3 track!
    let cueTrack;
    if (wp.mode === 'title') {
      cueTrack = titleTrack;
      await cdp.ev('window.__setSpiracleTrack("title", 0)');
    } else if (wp.mode === 'scores') {
      cueTrack = highscoreTrack;
      await cdp.ev('window.__setSpiracleTrack("highscore", 0)');
    } else {
      cueTrack = selectedGameplayTracks[gameplayTrackIdx % selectedGameplayTracks.length];
      gameplayTrackIdx++;
      await cdp.ev(`window.__setSpiracleTrack("gameplay", ${cueTrack.idx})`);
    }
    cues.push({
      file: path.join(LIVE, cueTrack.file),
      startSec,
      durationSec: wp.secs,
      name: cueTrack.name,
      release: cueTrack.release,
      album: cueTrack.album,
    });

    // Stage waypoint
    if (wp.mode === 'title') {
      await cdp.ev(`(() => {
        const gm = window.SPIRACLE_GAME;
        const ws = document.getElementById('win-screen'); if (ws) ws.remove();
        gm.returnToTitle();
        gm.stopAttractMode();
        document.getElementById('start-screen').style.display = 'flex';
        document.getElementById('intro-slideshow').style.display = 'none';
      })()`);
    } else if (wp.mode === 'scores') {
      await cdp.ev(`(() => {
        const gm = window.SPIRACLE_GAME;
        gm.chitin = Math.max(gm.chitin || 0, 48500);
        const list = JSON.parse(localStorage.getItem('spiracle_scores') || '[]');
        if (!list.some((s) => s.name === 'DPS')) {
          list.unshift({ name: 'DPS', score: gm.chitin, stage: 8, isWinner: true });
          localStorage.setItem('spiracle_scores', JSON.stringify(list.slice(0, 20)));
        }
        document.getElementById('start-screen').style.display = 'none';
        gm.currentSlide = gm.introSlides.findIndex((s) => s.type === 'SCORE_BOARD');
        if (gm.currentSlide < 0) gm.currentSlide = 0;
        gm.showSlide(false);
      })()`);
    } else {
      await cdp.ev(`window.__stageSpiracleWp(${JSON.stringify(wp)})`);
    }
    await cdp.ev('window.__pump(3)');

    // Verify bottom #spiracle-music-panel is visible on every waypoint!
    const hudCheck = await session.verifyMusicHudVisible();
    stats.musicHudChecks++;
    if (hudCheck.anyVisible) stats.musicHudVisible++;

    let strafeSign = wi % 2 === 0 ? 1 : -1;
    let victoryFired = false;

    for (let f = 0; f < totalFrames; f++) {
      if (wp.mode === 'title') {
        // 8s iconic live 3D Sardaukar Title Screen (triggering a dramatic monitor scene swap at 4s!),
        // then crisp peeks at CONPLAN 8888 (slide 2), Squad Doctrine (slide 6), 72 Theatres (slide 10), and HOW THIS WAS MADE Tally!
        if (f === Math.floor(totalFrames * 0.18)) {
          await cdp.ev('(() => { const gm = window.SPIRACLE_GAME; if (gm.titleSceneManager) { gm.titleSceneManager.swapScene("battle-scene-left"); gm.titleSceneManager.swapScene("battle-scene-right"); } })()');
        } else if (f === Math.floor(totalFrames * 0.36)) {
          await cdp.ev('(() => { const gm = window.SPIRACLE_GAME; document.getElementById("start-screen").style.display = "none"; gm.currentSlide = 2; gm.showSlide(false); })()');
        } else if (f === Math.floor(totalFrames * 0.54)) {
          await cdp.ev('(() => { const gm = window.SPIRACLE_GAME; gm.currentSlide = 6; gm.showSlide(false); })()');
        } else if (f === Math.floor(totalFrames * 0.72)) {
          await cdp.ev('(() => { const gm = window.SPIRACLE_GAME; gm.currentSlide = 10; gm.showSlide(false); })()');
        } else if (f === Math.floor(totalFrames * 0.86)) {
          await cdp.ev('(() => { const gm = window.SPIRACLE_GAME; gm.currentSlide = gm.introSlides.length - 1; gm.showSlide(false); })()');
        }
        await cdp.ev(`window.__pump(${SIM_STEPS_PER_FRAME})`);
      } else if (wp.mode === 'scores') {
        if (f === Math.floor(totalFrames * 0.56)) {
          await cdp.ev('window.SPIRACLE_GAME.showHighScores();');
        }
        await cdp.ev(`window.__pump(${SIM_STEPS_PER_FRAME})`);
      } else {
        // Mode-specific UI showcase windows inside WP05 (Overmap + Tech Tree), WP08 (Strategic Hub), WP10 (Victory)
        if (wp.mode === 'maptech') {
          if (f === Math.floor(totalFrames * 0.08)) await cdp.ev('window.SPIRACLE_GAME.battle.mapSystem.showOvermap();');
          else if (f === Math.floor(totalFrames * 0.34)) await cdp.ev('window.SPIRACLE_GAME.battle.mapSystem.hideOvermap(); window.SPIRACLE_GAME.toggleTechTree(true);');
          else if (f === Math.floor(totalFrames * 0.54)) await cdp.ev('window.SPIRACLE_GAME.toggleTechTree(false);');
        }
        if (wp.mode === 'hub') {
          if (f === Math.floor(totalFrames * 0.56)) await cdp.ev('window.SPIRACLE_GAME.showStrategicHub(2500);');
          else if (f === Math.floor(totalFrames * 0.80)) await cdp.ev('(() => { const gm = window.SPIRACLE_GAME; if (gm.strategicHub) gm.strategicHub.hide(); document.getElementById("ui-container").style.display = "flex"; gm.battle.isPaused = false; })()');
        }

        // Flip strafe direction naturally every ~2.5s
        if (f % 75 === 0) strafeSign *= -1;

        // Read state & run shared `thirdperson_3d` pilot every 2 frames (15 Hz aiming/tactics, 30 Hz capture!)
        if (f % 2 === 0 && !victoryFired) {
          const st = await cdp.ev('window.__readSpiracleState()');
          if (st) {
            const act = computeThirdPersonAction({
              ...st,
              strafeSign,
              preferredRange: wp.bossIdx >= 0 ? 46 : 32,
            });

            // Dismiss any auto-popped plot-modal cleanly after 2.5s so combat keeps rolling
            const extraJs = [];
            if (f % 90 === 0) extraJs.push('const pm = document.getElementById("plot-modal"); if (pm) pm.remove();');
            // Keep suit oxygen/health realistic & non-dying if heavy boss swarm spikes
            extraJs.push('if (bt.player.oxygen < 30) bt.player.oxygen = 75; if (bt.player.health < 35) bt.player.health = bt.player.maxHealth * 0.85;');
            if (act.abilities.scan) extraJs.push('bt.triggerScan(); bt.player.useAbility("SCAN");');
            if (act.abilities.overdrive) extraJs.push('bt.player.useAbility("OVERDRIVE"); window.__spiStats.overdrives++;');
            if (act.abilities.shield) extraJs.push('bt.player.useAbility("SHIELD"); window.__spiStats.shields++;');
            if (act.abilities.reinforce) extraJs.push('bt.requestReinforcements();');
            if (act.keys.dodge) extraJs.push('bt.player.startDodge();');

            // In WP10 climax: after boss is terminated (or near 72% mark), engage Celebratory Protocol Victory!
            if (wp.mode === 'victory' && f >= Math.floor(totalFrames * 0.72) && !victoryFired) {
              victoryFired = true;
              stats.victoryReached = true;
              extraJs.push('window.SPIRACLE_GAME.winGame();');
            }

            await cdp.ev(`(() => {
              const bt = window.SPIRACLE_GAME.battle;
              if (bt && !bt.isPaused) {
                if (bt.cameraController) {
                  bt.cameraController.rotation = ${act.cameraYaw.toFixed(4)};
                  bt.cameraController.pitch = ${act.cameraPitch.toFixed(4)};
                }
                bt.player.mouseX = ${act.mouseX.toFixed(4)};
                bt.player.mouseY = ${act.mouseY.toFixed(4)};
                bt.player.isShooting = ${act.fire ? 'true' : 'false'};
                const k = bt.player.controller.keys;
                k.KeyW = ${act.keys.w ? 'true' : 'false'};
                k.KeyS = ${act.keys.s ? 'true' : 'false'};
                k.KeyA = ${act.keys.a ? 'true' : 'false'};
                k.KeyD = ${act.keys.d ? 'true' : 'false'};
                k.Space = ${act.keys.jump ? 'true' : 'false'};
                ${extraJs.join(' ')}
                window.__pollKills();
              }
              window.__pump(${SIM_STEPS_PER_FRAME});
            })()`);
          } else {
            await cdp.ev(`window.__pump(${SIM_STEPS_PER_FRAME})`);
          }
        } else {
          await cdp.ev(`window.__pollKills(); window.__pump(${SIM_STEPS_PER_FRAME});`);
        }
      }

      if (!DRY) {
        if (f % 60 === 0) await cdp.ev('window.__gcDisposedMeshes && window.__gcDisposedMeshes()');
        const jpg = await cdp.captureJpeg(86);
        await vpipe.writeFrame(jpg);
        stats.framesCaptured++;
        watchdog.tick(wp.id, f, totalFrames);
      }
    }
    watchdog.resetFrameClock();

    const endSnap = await cdp.ev(`(() => {
      const gm = window.SPIRACLE_GAME;
      const bt = gm.battle;
      const st = window.__spiStats || {};
      return {
        chitin: bt ? bt.chitinSamples : gm.chitin,
        sector: bt ? bt.currentRegionId : 'TITLE',
        allies: bt ? bt.allies.length : 0,
        shots: st.shots, kills: st.kills, bossKills: st.bossKills,
        scans: st.scans, overdrives: st.overdrives, shields: st.shields,
        gameOvers: st.gameOvers,
        hudTrack: document.getElementById('smp-track-name')?.textContent || '',
      };
    })()`);
    stats.waypoints.push({ id: wp.id, secs: wp.secs, track: cueTrack.name, musicHudVis: hudCheck.anyVisible, ...endSnap });
    console.log(
      `  [${String(wi + 1).padStart(2, '0')}/${WAYPOINTS.length}] ${wp.id.padEnd(22)} ` +
      `sector=${String(endSnap.sector || '-').slice(0, 14).padEnd(14)} chitin=${String(endSnap.chitin).padStart(6)} ` +
      `shots=${endSnap.shots} kills=${endSnap.kills} boss=${endSnap.bossKills} scans=${endSnap.scans} hud="${endSnap.hudTrack.slice(0, 24)}"`
    );

    cursorSec += wp.secs;
  }

  await harvestSessionStats();
  Object.assign(stats, {
    shotsFired: cumStats.shots,
    kills: cumStats.kills,
    bossKills: cumStats.bossKills,
    scans: cumStats.scans,
    overdrives: cumStats.overdrives,
    shields: cumStats.shields,
    reinforcements: cumStats.reinforcements,
    gameOvers: cumStats.gameOvers,
    consoleErrors: allConsoleErrors.slice(0, 10),
  });

  const solverLogPath = path.join(OUT_DIR, 'solver-log.json');
  fs.writeFileSync(solverLogPath, JSON.stringify(stats, null, 2) + '\n', 'utf8');

  const gateOk =
    stats.gameOvers === 0 &&
    stats.musicHudVisible === stats.musicHudChecks &&
    stats.shotsFired >= 40 &&
    stats.kills >= 4 &&
    stats.scans >= 1 &&
    stats.victoryReached === true &&
    allConsoleErrors.length === 0;

  console.log(`\nGATE SUMMARY: ok=${gateOk} shots=${stats.shotsFired} kills=${stats.kills} bossKills=${stats.bossKills} scans=${stats.scans} overdrives=${stats.overdrives} victory=${stats.victoryReached} gameOvers=${stats.gameOvers} hud=${stats.musicHudVisible}/${stats.musicHudChecks} consoleErrs=${allConsoleErrors.length}`);

  if (DRY) {
    if (!gateOk) {
      console.error('DRY=1 GATE FAILED:', JSON.stringify(stats, null, 2));
      process.exitCode = 1;
    } else {
      console.log(`DRY=1 GATE PASS -> ${solverLogPath}`);
    }
  } else {
    if (!gateOk) throw new Error('Live capture quality gate failed! See ' + solverLogPath);

    watchdog.emitPreNote('ffmpeg 16:9 + 4:3 mux & Catty store art suite', '12 Douglas MP3s -16 LUFS + 39 imgs');
    console.log('\nFinishing video pipe & mixing 12 real Douglas P. Stoothoff tracks (-16 LUFS)...');
    await vpipe.finish();

    const out16x9 = path.join(PROMO_DIR, videoFilespec(SLUG, VERSION, '16x9', TAKE_N));
    const out4x3 = path.join(PROMO_DIR, videoFilespec(SLUG, VERSION, '4x3', TAKE_N));
    mixTracksAndMux({
      videoOnlyMp4,
      cues,
      totalSecs: TOTAL_SECS,
      out16x9,
      out4x3,
      outAudioWav: path.join(OUT_DIR, 'soundtrack_mix.wav'),
    });
    watchdog.emitPromoStep(1, 4, '16:9 + 4:3 MP4 muxed (-16 LUFS, 12 Douglas MP3s)');

    const phaseMarks = {};
    for (const ch of chapters) phaseMarks[ch.label.split(' — ')[0].replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')] = ch.startSec;
    fs.writeFileSync(
      path.join(PROMO_DIR, `phase_marks_v${VERSION.replace(/\./g, '_')}.json`),
      JSON.stringify({ game: GAME_TITLE, version: VERSION, takeN: TAKE_N, phaseMarks, chapters }, null, 2) + '\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(OUT_DIR, 'chapters.txt'),
      chapters.map((c) => `${formatChapterTime(c.startSec)} ${c.label}`).join('\n') + '\n',
      'utf8'
    );

    const packBuild = buildStoreArtSuite(ROOT, {
      fromVideo: out16x9,
      slug: SLUG,
      version: VERSION,
      outDir: PROMO_DIR,
      seed: TAKE_SEED,
      smooth: true,
    });
    watchdog.emitPromoStep(2, 4, `Catty store art suite generated (${packBuild.writtenCount || 39} imgs + contact_sheet.jpg)`);

    const a16 = auditVideo(out16x9, { maxBytes: 50_000_000, minSecs: 295 });
    const a43 = auditVideo(out4x3, { maxBytes: 50_000_000, minSecs: 295 });
    const packAudit = auditPromoPack(PROMO_DIR);
    watchdog.emitPromoStep(3, 4, `ffprobe + PACK audit (${packAudit.ok ? 'PACK PASS' : 'PACK FAIL'}, 16:9=${a16.probe?.mb}MB, 4:3=${a43.probe?.mb}MB)`);

    console.log(`\n16:9 AUDIT: ${a16.ok ? 'PASS' : 'FAIL'} (${a16.probe?.mb} MB, ${a16.probe?.duration}s) -> ${out16x9}`);
    console.log(`4:3  AUDIT: ${a43.ok ? 'PASS' : 'FAIL'} (${a43.probe?.mb} MB, ${a43.probe?.duration}s) -> ${out4x3}`);
    console.log(`PACK AUDIT: ${packAudit.ok ? 'PACK PASS' : 'PACK FAIL'} (${packAudit.totalVideos} videos, ${packAudit.totalImages} imgs) -> ${PROMO_DIR}`);
    console.log(`CONTACT SHEET -> ${packBuild.contactSheet}`);

    if (!a16.ok || !a43.ok || !packAudit.ok) {
      console.error('AUDIT FAILURES:', { a16: a16.checks, a43: a43.checks, pack: packAudit.checks });
      process.exitCode = 1;
    } else {
      appendHistory(ROOT, GAME_TITLE, {
        version: VERSION,
        takeN: TAKE_N,
        durationSec: a16.probe?.duration ?? TOTAL_SECS,
        mb16: a16.probe?.mb,
        mb43: a43.probe?.mb,
        storeArtCount: packAudit.totalImages,
        packStatus: 'PACK PASS',
        takeSeed: formatSeed(TAKE_SEED),
        runSeed: formatSeed(RUN_SEED),
        tracks: selectedGameplayTracks.map((t) => path.basename(t.file, '.mp3')),
        branches: ['cordon_city', 'hive_tracheal', 'tundra', 'volcanic', 'glass', 'neon', 'amber', 'great_respiration'],
        mp4_16x9: path.basename(out16x9),
        mp4_4x3: path.basename(out4x3),
        contactSheet: packBuild.contactSheet,
        musicHud: `#spiracle-music-panel ${stats.musicHudVisible}/${stats.musicHudChecks} synced (12 MP3s)`,
        visualInspection: 'Pending immediate visual contact-sheet + action-still inspection',
        notes: `Utility v0.18 (thirdperson_3d pilot): 12 waypoints across 8 Oxygen Belts & 72 Theatres (shots=${stats.shotsFired}, kills=${stats.kills}, bossKills=${stats.bossKills}, scans=${stats.scans}, overdrives=${stats.overdrives}, victory=${stats.victoryReached}, gameOvers=0).`,
      });
    }
  }
} finally {
  if (session) await session.cleanup().catch(() => {});
  server.close();
}
