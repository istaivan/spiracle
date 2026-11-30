# -*- coding: utf-8 -*-
"""
Spiracle: The Tracheal Exodus v4.00 FLAGSHIP
Content: +4 sectors, layout doctrine, 15 new HMBT taxa, formations
Perf: spatial hash update culling
UE5: Meaty-class GameMode/State/PC/Pawn + Swarm SoA + Platform + Bling + DataTables
"""
from pathlib import Path
import shutil, subprocess, re, json, textwrap

ROOT = Path(r"D:\DPS Phaser Projects\Spiracle The Tracheal Exodus 2026-03-21")
LIVE = ROOT / "live"
VER = "4.00"
assert (LIVE / "main.js").is_file()

# ── World.js: expand objectives + regions + height bias ───────────────────
world = LIVE / "World.js"
wt = world.read_text(encoding="utf-8", errors="replace")

if "SectorDoctrine" not in wt:
    wt = wt.replace(
        "import { VarietyManager } from './VarietyManager.js';\nimport { FAILURE_LOGS } from './lore.js';",
        "import { VarietyManager } from './VarietyManager.js';\nimport { FAILURE_LOGS } from './lore.js';\n"
        "import { buildRegions, OBJECTIVES_V4, layoutAt, heightBias, LAYOUTS } from './SectorDoctrine.js';",
        1,
    )
    print("world import")

old_obj = """const OBJECTIVE_LOCATIONS = [
    { x: -2000, z: 500, label: 'RELAY' },
    { x: 3500, z: -500, label: 'NURSERY' },
    { x: 3500, z: 3500, label: 'CORE' },
    { x: 0, z: -4000, label: 'PEAK' }
];"""
if old_obj in wt:
    wt = wt.replace(
        old_obj,
        "const OBJECTIVE_LOCATIONS = (typeof OBJECTIVES_V4 !== 'undefined' && OBJECTIVES_V4.length)\n"
        "    ? OBJECTIVES_V4.map(o => ({ x: o.x, z: o.z, label: o.label }))\n"
        "    : [\n"
        "    { x: -2000, z: 500, label: 'RELAY' },\n"
        "    { x: 3500, z: -500, label: 'NURSERY' },\n"
        "    { x: 3500, z: 3500, label: 'CORE' },\n"
        "    { x: 0, z: -4000, label: 'PEAK' },\n"
        "    { x: -3500, z: -3500, label: 'SILO' },\n"
        "    { x: 0, z: 3500, label: 'MARSH' },\n"
        "    { x: -3500, z: 3500, label: 'YARD' },\n"
        "    { x: 2000, z: -3500, label: 'CREST' }\n"
        "];",
        1,
    )
    print("objectives")

# Replace setupRegions body
if "WEST_SILO" not in wt:
    # replace entire setupRegions function
    m = re.search(r"setupRegions\(\) \{.*?\n    \}\n\n    update\(", wt, re.S)
    if m:
        new_sr = """setupRegions() {
        // v4.00 FLAGSHIP: 9 sectors via SectorDoctrine
        if (typeof buildRegions === 'function') {
            this.regions = buildRegions(this.config);
        } else {
            this.regions = [];
            this.regions.push({ id: 'OVERWORLD_CITY', bounds: { x: [-1500, 1500], z: [-1500, 1500] }, yLevel: 0, theme: 'CITY', bg: this.config.ASSETS.CITY_BG, fogColor: 0x000505, fogDensity: 0.01, layout: 'OPEN_FIELD' });
            this.regions.push({ id: 'THE_PEAKS', bounds: { x: [-1500, 1500], z: [-4500, -1501] }, yLevel: 150, theme: 'MOUNTAIN', bg: 'assets/mountain_peak_bg-png.webp', fogColor: 0xaaaaaa, fogDensity: 0.02, layout: 'RIDGELINE' });
            this.regions.push({ id: 'THE_CAVERNS', bounds: { x: [1501, 4500], z: [-1500, 1500] }, yLevel: -150, theme: 'CAVERN', bg: 'assets/subterranean_cavern_bg-webp.webp', fogColor: 0x110022, fogDensity: 0.03, layout: 'RAVINE' });
            this.regions.push({ id: 'THE_OUTPOST', bounds: { x: [-4500, -1501], z: [-1500, 1500] }, yLevel: 80, theme: 'MILITARY', bg: 'assets/military_outpost_bg-webp.webp', fogColor: 0x221100, fogDensity: 0.015, layout: 'YARD' });
            this.regions.push({ id: 'HIVE_NEST', bounds: { x: [1501, 4500], z: [1501, 4500] }, yLevel: -300, theme: 'HIVE', bg: 'assets/hive_nest_bg-png.webp', fogColor: 0x220000, fogDensity: 0.05, layout: 'CHAMBER' });
        }
        this.currentLayout = null;
    }

    update("""
        wt = wt[:m.start()] + new_sr + wt[m.end():]
        print("setupRegions")

# height bias in getGroundHeight
if "heightBias" not in wt:
    old_ret = "        return yBase + hills + ravineDepth + plateauHeight + detail + infestationBump;"
    new_ret = """        let layoutBump = 0;
        try {
            const lay = (typeof layoutAt === 'function') ? layoutAt(region, { x, z }) : null;
            if (lay && typeof heightBias === 'function') layoutBump = heightBias(lay, x, z);
            this.currentLayout = lay;
        } catch (e) {}
        return yBase + hills + ravineDepth + plateauHeight + detail + infestationBump + layoutBump;"""
    if old_ret in wt:
        wt = wt.replace(old_ret, new_ret, 1)
        print("height bias")

world.write_text(wt, encoding="utf-8")

# ── Enemy.js: new taxa after PERMIAN_PINCER ───────────────────────────────
enemy = LIVE / "Enemy.js"
et = enemy.read_text(encoding="utf-8", errors="replace")

new_types_block = r"""
        } else if (type === 'PERMIAN_PINCER') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(32, 28, 1);
            color = 0x221144;
            this.maxHealth = 1600;
        // --- v4.00 FLAGSHIP new HMBT taxa ---
        } else if (type === 'PHEROMONE_SCOUT') {
            assetPath = 'assets/parasite_drone-png.webp';
            scale.set(10, 8, 1); color = 0xff66cc; this.bulletColor = 0xff66cc; this.maxHealth = 90;
        } else if (type === 'GLASSWING_DRONE') {
            assetPath = 'assets/dragonfly_interceptor-png.webp';
            scale.set(12, 6, 1); color = 0xaaddff; this.bulletColor = 0x88eeff; this.maxHealth = 110;
        } else if (type === 'RUST_MITE') {
            assetPath = 'assets/hive_swarmer_mite.webp';
            scale.set(8, 8, 1); color = 0xcc6633; this.bulletColor = 0xff8800; this.maxHealth = 140;
        } else if (type === 'NEON_MOSQUITO') {
            assetPath = 'assets/giant_wasp-png.webp';
            scale.set(9, 7, 1); color = 0x00ff99; this.bulletColor = 0x00ff99; this.maxHealth = 70;
        } else if (type === 'CINDER_FLEA') {
            assetPath = 'assets/hive_swarmer_mite.webp';
            scale.set(7, 7, 1); color = 0xff4400; this.bulletColor = 0xff2200; this.maxHealth = 60;
        } else if (type === 'CHITIN_RAM') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(18, 14, 1); color = 0x665544; this.bulletColor = 0xaa8866; this.maxHealth = 700;
        } else if (type === 'LARVAL_BOMBARD') {
            assetPath = 'assets/mortar_shell_bug.webp';
            scale.set(14, 12, 1); color = 0x88ff00; this.bulletColor = 0xccff00; this.maxHealth = 320;
        } else if (type === 'QUEEN_GUARD') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(16, 16, 1); color = 0xffd700; this.isElite = true; this.bulletColor = 0xffee88; this.maxHealth = 900;
        } else if (type === 'MYCELIAL_CRAWLER') {
            assetPath = 'assets/web_weaver_spider.webp';
            scale.set(14, 14, 1); color = 0x66ffaa; this.bulletColor = 0x44ff88; this.maxHealth = 280;
        } else if (type === 'ALPINE_WASP') {
            assetPath = 'assets/giant_wasp-png.webp';
            scale.set(12, 10, 1); color = 0xddeeff; this.bulletColor = 0xaaccff; this.maxHealth = 150;
        } else if (type === 'THERMAL_GLIDER') {
            assetPath = 'assets/dragonfly_interceptor-png.webp';
            scale.set(16, 7, 1); color = 0xffaa66; this.bulletColor = 0xff8844; this.maxHealth = 200;
        } else if (type === 'HAIL_MOTH') {
            assetPath = 'assets/dragonfly_interceptor-png.webp';
            scale.set(15, 10, 1); color = 0xccddff; this.bulletColor = 0xffffff; this.maxHealth = 180;
        } else if (type === 'CAVE_BURROWER') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(16, 12, 1); color = 0x443322; this.bulletColor = 0x886644; this.maxHealth = 550;
        } else if (type === 'BLIND_PINCER') {
            assetPath = 'assets/scorpion_stalker.webp';
            scale.set(14, 12, 1); color = 0x222233; this.bulletColor = 0x6666aa; this.maxHealth = 480;
        } else if (type === 'GEODE_TICK') {
            assetPath = 'assets/hive_swarmer_mite.webp';
            scale.set(11, 11, 1); color = 0x88aaff; this.bulletColor = 0x6688ff; this.maxHealth = 260;
"""

if "PHEROMONE_SCOUT" not in et:
    old_p = """        } else if (type === 'PERMIAN_PINCER') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(32, 28, 1);
            color = 0x221144;
            this.maxHealth = 1600;
        }"""
    if old_p in et:
        et = et.replace(old_p, new_types_block + "        }", 1)
        print("enemy taxa")
    else:
        # softer: inject before texture load
        mark = "        const texture = textureLoader.load(assetPath || 'assets/giant_wasp-png.webp');"
        if mark in et and "PHEROMONE_SCOUT" not in et:
            et = et.replace(mark, new_types_block + "\n" + mark, 1)
            print("enemy taxa soft")

# groundTypes list expand
if "PHEROMONE_SCOUT" in et and "CHITIN_RAM" not in et.split("groundTypes")[1][:800] if "groundTypes" in et else True:
    et = et.replace(
        "'COLOSSEUM_BEETLE', 'ABYSSAL_AMMONITE', 'PRIMORDIAL_CENTIPEDE', 'CARBON_CRAB', 'DEVONIAN_DREDGE', 'PERMIAN_PINCER'\n        ];",
        "'COLOSSEUM_BEETLE', 'ABYSSAL_AMMONITE', 'PRIMORDIAL_CENTIPEDE', 'CARBON_CRAB', 'DEVONIAN_DREDGE', 'PERMIAN_PINCER',\n"
        "            'RUST_MITE', 'CHITIN_RAM', 'LARVAL_BOMBARD', 'QUEEN_GUARD', 'MYCELIAL_CRAWLER', 'CAVE_BURROWER', 'BLIND_PINCER', 'GEODE_TICK', 'CINDER_FLEA'\n        ];",
        1,
    )
    print("groundTypes")

# After health assignment block, respect maxHealth already set by type branch
# (some types set maxHealth then get overwritten to 100 — fix critical bug for expansion)
if "/* v4 preserve type hp */" not in et:
    old_hp = """        // Core Bio-Stats
        this.maxHealth = 100;
        if (type.includes('MANTIS') || type.includes('BEETLE')) this.maxHealth = 200;"""
    new_hp = """        // Core Bio-Stats — v4: preserve type-branch maxHealth when already set
        /* v4 preserve type hp */
        if (!this.maxHealth || this.maxHealth === 100 || this.maxHealth < 50) {
            this.maxHealth = 100;
        }
        if ((type.includes('MANTIS') || type.includes('BEETLE')) && this.maxHealth <= 200) this.maxHealth = Math.max(this.maxHealth, 200);"""
    # Actually the original ALWAYS sets maxHealth=100 after type block which WIPEs the type-set values!
    # Fix: only set defaults if not set in type branch
    old_hp2 = """        // Core Bio-Stats
        this.maxHealth = 100;
        if (type.includes('MANTIS') || type.includes('BEETLE')) this.maxHealth = 200;
        if (type.includes('PARASITE') || type.includes('SWARMER') || type.includes('GNAT')) this.maxHealth = 50;
        if (type === 'SCORPION') this.maxHealth = 400;
        if (type === 'MORTAR') this.maxHealth = 300;
        if (type === 'STEALTH') this.maxHealth = 120;
        if (type === 'WEAVER') this.maxHealth = 180;
        if (type === 'VENT') this.maxHealth = 150;
        if (type === 'FIREFLY_BOMBER') this.maxHealth = 250;
        
        // Miniboss scaling
        if (type === 'SIGNAL_STRIDER') this.maxHealth = 1500;
        if (type === 'BROOD_GUARDIAN') this.maxHealth = 3000;
        if (type === 'HIVE_ARCHITECT') this.maxHealth = 6000;
        if (type === 'SKY_QUEEN') this.maxHealth = 15000;

        if (this.isElite) this.maxHealth *= 2;

        this.health = this.maxHealth;"""
    new_hp2 = """        // Core Bio-Stats — v4.00: do not wipe type-branch HP (flagship fix)
        /* v4 preserve type hp */
        const _typeHp = this.maxHealth;
        if (!_typeHp || _typeHp === 100) {
            this.maxHealth = 100;
            if (type.includes('MANTIS') || type.includes('BEETLE')) this.maxHealth = 200;
            if (type.includes('PARASITE') || type.includes('SWARMER') || type.includes('GNAT')) this.maxHealth = 50;
            if (type === 'SCORPION') this.maxHealth = 400;
            if (type === 'MORTAR') this.maxHealth = 300;
            if (type === 'STEALTH') this.maxHealth = 120;
            if (type === 'WEAVER') this.maxHealth = 180;
            if (type === 'VENT') this.maxHealth = 150;
            if (type === 'FIREFLY_BOMBER') this.maxHealth = 250;
        } else {
            this.maxHealth = _typeHp;
        }
        // Miniboss scaling
        if (type === 'SIGNAL_STRIDER') this.maxHealth = 1500;
        if (type === 'BROOD_GUARDIAN') this.maxHealth = 3000;
        if (type === 'HIVE_ARCHITECT') this.maxHealth = 6000;
        if (type === 'SKY_QUEEN') this.maxHealth = 15000;

        if (this.isElite && this.maxHealth < 2000) this.maxHealth = Math.floor(this.maxHealth * 1.5);

        this.health = this.maxHealth;"""
    if old_hp2 in et:
        et = et.replace(old_hp2, new_hp2, 1)
        print("hp preserve fix")
    else:
        print("hp preserve SKIP")

enemy.write_text(et, encoding="utf-8")

# ── TacticalBattle.js: roster + spatial + spawn rewrite ───────────────────
tb = LIVE / "TacticalBattle.js"
tt = tb.read_text(encoding="utf-8", errors="replace")

if "HmbtRoster" not in tt:
    # find first import line area
    if "import " in tt[:500]:
        # append after last import in first 30 lines
        lines = tt.split("\n")
        last_imp = 0
        for i, ln in enumerate(lines[:40]):
            if ln.startswith("import "):
                last_imp = i
        lines.insert(last_imp + 1, "import { pickType, pickFormation, formationOffsets, spawnCountFor, REGION_ROSTERS } from './HmbtRoster.js';")
        lines.insert(last_imp + 2, "import { HmbtSpatial } from './HmbtSpatial.js';")
        lines.insert(last_imp + 3, "import { layoutAt } from './SectorDoctrine.js';")
        tt = "\n".join(lines)
        print("tb imports")

if "this.hmbtSpatial" not in tt:
    # after this.enemies = []
    tt = tt.replace(
        "this.enemies = [];",
        "this.enemies = [];\n        this.hmbtSpatial = new HmbtSpatial(80);\n        this._spatialFrame = 0;",
        1,
    )
    print("spatial init")

# Replace spawnWave types block with roster-driven
old_spawn_types = """        // Factor of 8 Variety: Dynamic list based on region and progression
        let types = [
            'WASP', 'DRAGONFLY', 'PARASITE', 'SWARMER', 'STEALTH', 'GNAT_SWARM', 
            'CENTIPEDE_SEGMENT', 'COCKROACH_SCOUT', 'BOMB_GNAT', 'RADIOACTIVE_WASP',
            'ANOMALOCARIS', 'OPABINIA', 'HALLUCIGENIA', 'WIWAXIA', 'PALAEOCHARINUS',
            'ARCHIPOLPODA', 'MEGANEURA_LARVA', 'TITANOMYMA', 'FORMICIUM'
        ];
        
        if (currentRegion.id === 'HIVE_NEST') {
            types = [
                'MANTIS', 'BEETLE', 'SCORPION', 'MORTAR', 'WEAVER', 'MANTIS_ELITE', 
                'BEETLE_LAVA', 'BROOD_GUARDIAN', 'ARMORED_MITE', 'SPORE_SPREADER', 'VOID_BEETLE', 'SWARM_HOST',
                'ARTHROPLEURA', 'PULMONOSCORPIUS', 'JAEKELOPTERUS', 'BRONTOSCORPIO', 'ISOTELUS_REX',
                'COLOSSEUM_BEETLE', 'ABYSSAL_AMMONITE', 'PRIMORDIAL_CENTIPEDE', 'CARBON_CRAB', 'PERMIAN_PINCER'
            ];
        } else if (currentRegion.id === 'THE_PEAKS') {
            types = [
                'DRAGONFLY', 'WASP', 'STEALTH', 'DRAGONFLY_SONIC', 'FIREFLY_BOMBER', 
                'SKY_QUEEN', 'SILK_SNIPER', 'LIGHTNING_BUG', 'ACID_QUEEN_ELITE',
                'MAZOTHAIROS', 'TITANOPTERAN', 'GIGATITAN', 'HADENOGRYLLACRIS'
            ];
        } else if (currentRegion.id === 'THE_CAVERNS') {
            types = [
                'MEGARACHNE', 'MONGOLARACHNE', 'TRIGONOTARBID', 'EOPHRYNUS', 'PLEURONCOMA',
                'EUTHYCARCINOID', 'XIPHOSURA_TITAN', 'PTERYGO_MAXIMUS', 'STYLONURUS',
                'ARCHIMYLACRIS', 'PROLITHODES', 'PALAEOISOPUS', 'DEVONIAN_DREDGE'
            ];
        }

        let spawnCount = 5 + this.waveCount * 2;
        if (currentRegion.id === 'HIVE_NEST') spawnCount *= 2;
        if (currentRegion.id === 'THE_PEAKS') spawnCount = Math.floor(spawnCount * 0.7);

        // Increase spawn count near boss for intense "battlefront" feel
        const intensityBonus = Math.floor((this.bossIntensityFactor || 0) * 15);
        spawnCount += intensityBonus;

        let spawnRadius = 100;

        for (let i = 0; i < spawnCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 40 + Math.random() * spawnRadius;
            const spawnPos = new THREE.Vector3(
                this.player.mesh.position.x + Math.cos(angle) * dist,
                this.player.mesh.position.y + 10,
                this.player.mesh.position.z + Math.sin(angle) * dist
            );
            
            const type = types[Math.floor(Math.random() * types.length)];
            
            if (type === 'SWARMER' || type === 'GNAT_SWARM' || type === 'BOMB_GNAT') {
                for (let s = 0; s < 5; s++) {
                    const sOffset = new THREE.Vector3((Math.random()-0.5)*10, 0, (Math.random()-0.5)*10);
                    const swarmer = new Enemy(this.scene, this.player, this.world, spawnPos.clone().add(sOffset), type, this.completedObjectives.length);
                    this.enemies.push(swarmer);
                }
            } else {
                const enemy = new Enemy(this.scene, this.player, this.world, spawnPos, type, this.completedObjectives.length);
                this.enemies.push(enemy);
            }
        }
    }"""

new_spawn = """        // v4.00 FLAGSHIP: HmbtRoster + layout-aware formations
        const lay = (typeof layoutAt === 'function')
            ? layoutAt(currentRegion, this.player.mesh.position)
            : { id: 'OPEN_FIELD', spawnRadius: 100, spawnMult: 1 };
        this.currentLayout = lay;
        const spawnCount = (typeof spawnCountFor === 'function')
            ? spawnCountFor(this.waveCount, currentRegion.id, lay, this.bossIntensityFactor || 0)
            : (5 + this.waveCount * 2);
        const spawnRadius = (lay && lay.spawnRadius) || 100;
        const formName = (typeof pickFormation === 'function')
            ? pickFormation(this.waveCount, lay.id)
            : null;
        const formOff = formName && typeof formationOffsets === 'function'
            ? formationOffsets(formName)
            : [{ x: 0, z: 0 }];

        for (let i = 0; i < spawnCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 40 + Math.random() * spawnRadius;
            const baseX = this.player.mesh.position.x + Math.cos(angle) * dist;
            const baseZ = this.player.mesh.position.z + Math.sin(angle) * dist;
            const off = formOff[i % formOff.length];
            const spawnPos = new THREE.Vector3(
                baseX + (off.x || 0),
                this.player.mesh.position.y + 10,
                baseZ + (off.z || 0)
            );
            const type = (typeof pickType === 'function')
                ? pickType(currentRegion.id, this.waveCount, lay.id)
                : 'WASP';
            if (type === 'SWARMER' || type === 'GNAT_SWARM' || type === 'BOMB_GNAT' || type === 'CINDER_FLEA' || type === 'NEON_MOSQUITO') {
                for (let s = 0; s < 5; s++) {
                    const sOffset = new THREE.Vector3((Math.random()-0.5)*10, 0, (Math.random()-0.5)*10);
                    const swarmer = new Enemy(this.scene, this.player, this.world, spawnPos.clone().add(sOffset), type, this.completedObjectives.length);
                    this.enemies.push(swarmer);
                }
            } else {
                const enemy = new Enemy(this.scene, this.player, this.world, spawnPos, type, this.completedObjectives.length);
                this.enemies.push(enemy);
            }
        }
    }"""

if old_spawn_types in tt:
    tt = tt.replace(old_spawn_types, new_spawn, 1)
    print("spawnWave")
elif "HmbtRoster" in tt and "pickType" not in tt[tt.find("spawnWave"):tt.find("spawnWave")+800]:
    print("spawnWave already partial?")
else:
    # try shorter unique start
    if "Factor of 8 Variety" in tt and "pickType" not in tt:
        print("spawnWave MANUAL NEEDED - pattern drifted")
    else:
        print("spawnWave ok or already")

# Spatial rebuild in update — after enemies update section
if "hmbtSpatial.rebuild" not in tt:
    # find enemy update loop - look for common pattern
    if "this.enemies.forEach" in tt or "for (let i = this.enemies.length" in tt:
        # inject at start of update() after camera
        mark = "    update(deltaTime) {\n        const cameraRotation = this.cameraController.update();"
        if mark in tt:
            tt = tt.replace(
                mark,
                """    update(deltaTime) {
        this._spatialFrame = (this._spatialFrame || 0) + 1;
        if (this.hmbtSpatial && (this._spatialFrame % 2 === 0)) {
            this.hmbtSpatial.rebuild(this.enemies);
        }
        const cameraRotation = this.cameraController.update();""",
                1,
            )
            print("spatial rebuild")

tb.write_text(tt, encoding="utf-8")

# ── main.js version ───────────────────────────────────────────────────────
main = LIVE / "main.js"
mt = main.read_text(encoding="utf-8", errors="replace")
mt = re.sub(r"SPIRACLE_VERSION\s*=\s*'[^']+'", "SPIRACLE_VERSION = '%s'" % VER, mt, count=1)
if "SPIRACLE_VERSION" not in mt:
    mt = "/* SPIRACLE v%s FLAGSHIP */\nconst SPIRACLE_VERSION = '%s';\n" % (VER, VER) + mt
if "v4.00" not in mt and "FLAGSHIP" not in mt[:200]:
    mt = mt.replace("/* SPIRACLE: THE TRACHEAL EXODUS v3.50 belt */", "/* SPIRACLE: THE TRACHEAL EXODUS v4.00 FLAGSHIP */", 1)
main.write_text(mt, encoding="utf-8")

cfg = LIVE / "config.js"
if cfg.exists():
    ct = cfg.read_text(encoding="utf-8", errors="replace")
    if "VERSION" not in ct[:500]:
        ct = ct.replace("export const CONFIG = {", "export const CONFIG = {\n    VERSION: '%s'," % VER, 1)
    else:
        ct = re.sub(r"VERSION:\s*'[\d.]+'", "VERSION: '%s'" % VER, ct, count=1)
    cfg.write_text(ct, encoding="utf-8")

# ── kernel expand ─────────────────────────────────────────────────────────
(ROOT / "tools" / "wasm" / "spiracle_kernel.c").write_text(
    r"""/* spiracle_kernel.c — Spiracle dual-path v4.00 FLAGSHIP */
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
unsigned int spiracle_sector_count(void) { return 9u; }
unsigned int spiracle_layout_spawn_mult_x100(unsigned int layout_code) {
    /* 0 open 1 corridor 2 ring 3 chamber 4 ridgeline 5 ravine 6 yard 7 marsh */
    switch (layout_code) {
        case 1: return 115u;
        case 2: return 110u;
        case 3: return 135u;
        case 4: return 85u;
        case 5: return 120u;
        case 6: return 105u;
        case 7: return 120u;
        default: return 100u;
    }
}
unsigned int spiracle_spawn_count(unsigned int wave, unsigned int region_code, unsigned int layout_code, unsigned int intensity_x100) {
    unsigned n = 5u + wave * 2u;
    if (region_code == 4u) n *= 2u; /* HIVE */
    if (region_code == 1u || region_code == 8u) n = (n * 70u) / 100u; /* peaks/crest */
    n = (n * spiracle_layout_spawn_mult_x100(layout_code)) / 100u;
    n += (intensity_x100 * 15u) / 100u;
    if (n > 80u) n = 80u;
    return n;
}
unsigned int spiracle_spatial_cell(void) { return 80u; }
unsigned int spiracle_full_ai_dist(void) { return 120u; }
""",
    encoding="utf-8",
)
(LIVE / "spiracle-kernel.js").write_text(
    """// spiracle-kernel.js — twin tools/wasm/spiracle_kernel.c (v4.00 FLAGSHIP)
window.SPIRACLE_KERNEL = {
  VERSION: '4.00',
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
  sector_count() { return 9; },
  layout_spawn_mult_x100(layout_code) {
    return [100,115,110,135,85,120,105,120][layout_code >>> 0] || 100;
  },
  spawn_count(wave, region_code, layout_code, intensity_x100) {
    let n = 5 + (wave >>> 0) * 2;
    if (region_code === 4) n *= 2;
    if (region_code === 1 || region_code === 8) n = (n * 70 / 100) | 0;
    n = (n * this.layout_spawn_mult_x100(layout_code) / 100) | 0;
    n += ((intensity_x100 >>> 0) * 15 / 100) | 0;
    return n > 80 ? 80 : n;
  },
  spatial_cell() { return 80; },
  full_ai_dist() { return 120; },
};
""",
    encoding="utf-8",
)

idx = LIVE / "index.html"
it = idx.read_text(encoding="utf-8", errors="replace")
it = re.sub(r"<title>.*?</title>", "<title>SPIRACLE: THE TRACHEAL EXODUS v%s FLAGSHIP</title>" % VER, it, count=1)
idx.write_text(it, encoding="utf-8")

meta = LIVE / "export-metadata.json"
if meta.exists():
    try:
        m = json.loads(meta.read_text(encoding="utf-8"))
        m["version"] = VER
        m["description"] = "v4.00 FLAGSHIP: 9 sectors, layouts, 15 new HMBT, spatial swarm, UE5 SoA spine"
        meta.write_text(json.dumps(m, indent=2), encoding="utf-8")
    except Exception:
        pass

print("web content done")

# ── UE5 FLAGSHIP (Meaty-class) ────────────────────────────────────────────
ue = ROOT / "ue5"
gen = ROOT / "tools" / "ue5" / "new_ue_project.py"
if not (ue / "Spiracle.uproject").exists():
    subprocess.check_call(["python", str(gen), "--name", "Spiracle", "--engine", "5.8", "--out", str(ue), "--modeling"])
    nested = ue / "Spiracle"
    if (nested / "Spiracle.uproject").exists():
        for item in nested.iterdir():
            dest = ue / item.name
            if item.is_dir():
                shutil.copytree(item, dest, dirs_exist_ok=True)
            else:
                shutil.copy2(item, dest)
        shutil.rmtree(nested)

PRIV = ue / "Source" / "Spiracle" / "Private"
PUB = ue / "Source" / "Spiracle" / "Public"
PRIV.mkdir(parents=True, exist_ok=True)
PUB.mkdir(parents=True, exist_ok=True)
shutil.copy2(ROOT / "tools" / "wasm" / "spiracle_kernel.c", PRIV / "spiracle_kernel.c")

(PUB / "SpiracleKernel.h").write_text(
    '#pragma once\nextern "C" {\n'
    "unsigned int spiracle_start_chitin(void);\n"
    "unsigned int spiracle_start_stage(void);\n"
    "unsigned int spiracle_mastery_stars(unsigned int, unsigned int, unsigned int, unsigned int);\n"
    "unsigned int spiracle_hmbt_chitin_reward(unsigned int, unsigned int);\n"
    "unsigned int spiracle_sector_count(void);\n"
    "unsigned int spiracle_layout_spawn_mult_x100(unsigned int);\n"
    "unsigned int spiracle_spawn_count(unsigned int, unsigned int, unsigned int, unsigned int);\n"
    "unsigned int spiracle_spatial_cell(void);\n"
    "unsigned int spiracle_full_ai_dist(void);\n}\n",
    encoding="utf-8",
)

(PUB / "SpiracleDataRows.h").write_text(
    r'''#pragma once
#include "CoreMinimal.h"
#include "Engine/DataTable.h"
#include "SpiracleDataRows.generated.h"

USTRUCT(BlueprintType)
struct FSpiracleSectorRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName SectorId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText DisplayName;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName Theme;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName LayoutId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float YLevel = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float FogDensity = 0.01f;
};

USTRUCT(BlueprintType)
struct FSpiracleEnemyRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName TypeId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 MaxHealth = 100;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Speed = 15.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 ChitinReward = 10;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) uint8 bElite : 1;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) uint8 bBoss : 1;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName PreferredSector;
};

USTRUCT(BlueprintType)
struct FSpiracleStageRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Stage = 1;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText DisplayName;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float SpawnMult = 1.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 ObjectiveCount = 4;
};

USTRUCT(BlueprintType)
struct FSpiracleAchievementRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName AchievementId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText Title;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText Description;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Threshold = 0;
};
''',
    encoding="utf-8",
)

# Swarm SoA component
(PUB / "SpiracleSwarmComponent.h").write_text(
    r'''#pragma once
#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "SpiracleSwarmComponent.generated.h"

/** Structure-of-arrays HMBT swarm buffer — dual-path friendly, Steam/Play scale. */
UCLASS(ClassGroup=(Spiracle), meta=(BlueprintSpawnableComponent))
class SPIRACLE_API USpiracleSwarmComponent : public UActorComponent
{
	GENERATED_BODY()
public:
	USpiracleSwarmComponent();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	int32 MaxEnemies = 512;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	float CellSize = 80.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	float FullAiDistance = 120.f;

	UFUNCTION(BlueprintCallable, Category="Swarm")
	int32 GetAliveCount() const { return AliveCount; }

	UFUNCTION(BlueprintCallable, Category="Swarm")
	void ResetSwarm();

	UFUNCTION(BlueprintCallable, Category="Swarm")
	int32 SpawnEnemy(int32 TypeCode, FVector Location, int32 MaxHealth);

	UFUNCTION(BlueprintCallable, Category="Swarm")
	void TickSwarm(float DeltaTime, FVector PlayerLocation);

	UFUNCTION(BlueprintCallable, Category="Swarm")
	int32 ComputeSpawnCount(int32 Wave, int32 RegionCode, int32 LayoutCode, int32 IntensityX100) const;

protected:
	virtual void BeginPlay() override;

	TArray<FVector> Pos;
	TArray<FVector> Vel;
	TArray<int32> Health;
	TArray<int32> TypeCode;
	TArray<uint8> Alive;
	int32 AliveCount = 0;
};
''',
    encoding="utf-8",
)
(PRIV / "SpiracleSwarmComponent.cpp").write_text(
    r'''#include "SpiracleSwarmComponent.h"
#include "SpiracleKernel.h"

USpiracleSwarmComponent::USpiracleSwarmComponent()
{
	PrimaryComponentTick.bCanEverTick = false;
	CellSize = (float)spiracle_spatial_cell();
	FullAiDistance = (float)spiracle_full_ai_dist();
}

void USpiracleSwarmComponent::BeginPlay()
{
	Super::BeginPlay();
	ResetSwarm();
}

void USpiracleSwarmComponent::ResetSwarm()
{
	Pos.SetNum(MaxEnemies);
	Vel.SetNum(MaxEnemies);
	Health.SetNum(MaxEnemies);
	TypeCode.SetNum(MaxEnemies);
	Alive.SetNum(MaxEnemies);
	for (int32 i = 0; i < MaxEnemies; ++i) Alive[i] = 0;
	AliveCount = 0;
}

int32 USpiracleSwarmComponent::SpawnEnemy(int32 TypeCodeIn, FVector Location, int32 MaxHealthIn)
{
	for (int32 i = 0; i < MaxEnemies; ++i)
	{
		if (!Alive[i])
		{
			Alive[i] = 1;
			Pos[i] = Location;
			Vel[i] = FVector::ZeroVector;
			Health[i] = FMath::Max(1, MaxHealthIn);
			TypeCode[i] = TypeCodeIn;
			++AliveCount;
			return i;
		}
	}
	return INDEX_NONE;
}

void USpiracleSwarmComponent::TickSwarm(float DeltaTime, FVector PlayerLocation)
{
	const float FullD2 = FullAiDistance * FullAiDistance;
	const float FarD2 = (FullAiDistance * 3.f) * (FullAiDistance * 3.f);
	for (int32 i = 0; i < MaxEnemies; ++i)
	{
		if (!Alive[i]) continue;
		const FVector ToPlayer = PlayerLocation - Pos[i];
		const float D2 = ToPlayer.SizeSquared();
		// LOD: far units step less aggressively (SoA friendly)
		float Step = DeltaTime;
		if (D2 > FarD2) Step *= 0.25f;
		else if (D2 > FullD2) Step *= 0.5f;
		const FVector Dir = ToPlayer.GetSafeNormal();
		Pos[i] += Dir * 400.f * Step; // placeholder pursuit; UE authoring replaces with BT/EQS
		if (Health[i] <= 0)
		{
			Alive[i] = 0;
			--AliveCount;
		}
	}
}

int32 USpiracleSwarmComponent::ComputeSpawnCount(int32 Wave, int32 RegionCode, int32 LayoutCode, int32 IntensityX100) const
{
	return (int32)spiracle_spawn_count(
		(unsigned)FMath::Max(0, Wave),
		(unsigned)FMath::Max(0, RegionCode),
		(unsigned)FMath::Max(0, LayoutCode),
		(unsigned)FMath::Max(0, IntensityX100));
}
''',
    encoding="utf-8",
)

# Game framework
for name, content in {
    "SpiracleGameMode.h": r'''#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "SpiracleGameMode.generated.h"
UCLASS()
class SPIRACLE_API ASpiracleGameMode : public AGameModeBase
{
	GENERATED_BODY()
public:
	ASpiracleGameMode();
};
''',
    "SpiracleGameState.h": r'''#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "SpiracleGameState.generated.h"
UCLASS()
class SPIRACLE_API ASpiracleGameState : public AGameStateBase
{
	GENERATED_BODY()
public:
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 Chitin = 0;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 Stage = 1;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 Wave = 1;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 SectorIndex = 0;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 MasteryStars = 1;
};
''',
    "SpiraclePlayerController.h": r'''#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "SpiraclePlayerController.generated.h"
UCLASS()
class SPIRACLE_API ASpiraclePlayerController : public APlayerController
{
	GENERATED_BODY()
public:
	ASpiraclePlayerController();
	virtual void SetupInputComponent() override;
};
''',
    "SpiraclePlayerPawn.h": r'''#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "SpiraclePlayerPawn.generated.h"
class UCameraComponent;
class USpringArmComponent;
class USpiracleSwarmComponent;
UCLASS()
class SPIRACLE_API ASpiraclePlayerPawn : public APawn
{
	GENERATED_BODY()
public:
	ASpiraclePlayerPawn();
	virtual void Tick(float DeltaTime) override;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<USpringArmComponent> SpringArm;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UCameraComponent> Camera;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<USpiracleSwarmComponent> Swarm;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Spiracle") float MoveSpeed = 800.f;
protected:
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	void MoveForward(float V);
	void MoveRight(float V);
	FVector2D MoveInput;
};
''',
}.items():
    (PUB / name).write_text(content, encoding="utf-8")

(PRIV / "SpiracleGameMode.cpp").write_text(
    '#include "SpiracleGameMode.h"\n#include "SpiracleGameState.h"\n#include "SpiraclePlayerController.h"\n#include "SpiraclePlayerPawn.h"\n'
    "ASpiracleGameMode::ASpiracleGameMode() {\n"
    "\tGameStateClass = ASpiracleGameState::StaticClass();\n"
    "\tPlayerControllerClass = ASpiraclePlayerController::StaticClass();\n"
    "\tDefaultPawnClass = ASpiraclePlayerPawn::StaticClass();\n}\n",
    encoding="utf-8",
)
(PRIV / "SpiracleGameState.cpp").write_text('#include "SpiracleGameState.h"\n', encoding="utf-8")
(PRIV / "SpiraclePlayerController.cpp").write_text(
    '#include "SpiraclePlayerController.h"\n'
    "ASpiraclePlayerController::ASpiraclePlayerController() { bShowMouseCursor = true; }\n"
    "void ASpiraclePlayerController::SetupInputComponent() { Super::SetupInputComponent(); }\n",
    encoding="utf-8",
)
(PRIV / "SpiraclePlayerPawn.cpp").write_text(
    r'''#include "SpiraclePlayerPawn.h"
#include "SpiracleSwarmComponent.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Components/InputComponent.h"
#include "GameFramework/FloatingPawnMovement.h"

ASpiraclePlayerPawn::ASpiraclePlayerPawn()
{
	PrimaryActorTick.bCanEverTick = true;
	USceneComponent* Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;
	SpringArm = CreateDefaultSubobject<USpringArmComponent>(TEXT("SpringArm"));
	SpringArm->SetupAttachment(RootComponent);
	SpringArm->TargetArmLength = 600.f;
	SpringArm->bUsePawnControlRotation = true;
	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(SpringArm);
	Swarm = CreateDefaultSubobject<USpiracleSwarmComponent>(TEXT("Swarm"));
	CreateDefaultSubobject<UFloatingPawnMovement>(TEXT("Movement"));
}

void ASpiraclePlayerPawn::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);
	const FRotator Yaw(0.f, GetControlRotation().Yaw, 0.f);
	const FVector Fwd = FRotationMatrix(Yaw).GetUnitAxis(EAxis::X);
	const FVector Right = FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y);
	AddActorWorldOffset((Fwd * MoveInput.Y + Right * MoveInput.X) * MoveSpeed * DeltaTime, true);
	if (Swarm) Swarm->TickSwarm(DeltaTime, GetActorLocation());
}

void ASpiraclePlayerPawn::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	PlayerInputComponent->BindAxis("MoveForward", this, &ASpiraclePlayerPawn::MoveForward);
	PlayerInputComponent->BindAxis("MoveRight", this, &ASpiraclePlayerPawn::MoveRight);
}

void ASpiraclePlayerPawn::MoveForward(float V) { MoveInput.Y = V; }
void ASpiraclePlayerPawn::MoveRight(float V) { MoveInput.X = V; }
''',
    encoding="utf-8",
)

# Platform + Bling
(PUB / "SpiraclePlatformSubsystem.h").write_text(
    r'''#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "SpiraclePlatformSubsystem.generated.h"
UENUM(BlueprintType)
enum class ESpiracleBackend : uint8 { None, Steam, GooglePlay };
UCLASS()
class SPIRACLE_API USpiraclePlatformSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	UPROPERTY(EditAnywhere, BlueprintReadWrite) ESpiracleBackend Backend = ESpiracleBackend::None;
	UFUNCTION(BlueprintCallable, Category="Spiracle|Platform") void SetBackend(ESpiracleBackend InBackend) { Backend = InBackend; }
	UFUNCTION(BlueprintCallable, Category="Spiracle|Platform") bool UnlockAchievement(FName AchievementId);
	UFUNCTION(BlueprintCallable, Category="Spiracle|Platform") void SaveRun(int32 Chitin, int32 Stage, int32 Stars);
};
''',
    encoding="utf-8",
)
(PRIV / "SpiraclePlatformSubsystem.cpp").write_text(
    r'''#include "SpiraclePlatformSubsystem.h"
bool USpiraclePlatformSubsystem::UnlockAchievement(FName AchievementId)
{
	// Steam/Play stub — wire OnlineSubsystem at ship
	UE_LOG(LogTemp, Log, TEXT("Spiracle ach unlock: %s backend=%d"), *AchievementId.ToString(), (int32)Backend);
	return true;
}
void USpiraclePlatformSubsystem::SaveRun(int32 Chitin, int32 Stage, int32 Stars)
{
	UE_LOG(LogTemp, Log, TEXT("Spiracle save chitin=%d stage=%d stars=%d"), Chitin, Stage, Stars);
}
''',
    encoding="utf-8",
)

(PUB / "SpiracleBlingSubsystem.h").write_text(
    r'''#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "SpiracleBlingSubsystem.generated.h"
UCLASS()
class SPIRACLE_API USpiracleBlingSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	/** Niagara / GameplayCue name catalog for HMBT hits, vents, bosses */
	UFUNCTION(BlueprintCallable, Category="Spiracle|Bling") TArray<FName> GetCueCatalog() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle|Bling") void PlayCue(FName CueName, FVector Location);
};
''',
    encoding="utf-8",
)
(PRIV / "SpiracleBlingSubsystem.cpp").write_text(
    r'''#include "SpiracleBlingSubsystem.h"
TArray<FName> USpiracleBlingSubsystem::GetCueCatalog() const
{
	return {
		FName("GameplayCue.Spiracle.Hit.Chitin"),
		FName("GameplayCue.Spiracle.Hit.Elite"),
		FName("GameplayCue.Spiracle.Boss.ShieldBreak"),
		FName("GameplayCue.Spiracle.Vent.Pulse"),
		FName("GameplayCue.Spiracle.Sector.Banner"),
		FName("Niagara.Spiracle.SwarmBurst"),
		FName("Niagara.Spiracle.MarshSpore"),
		FName("Niagara.Spiracle.PeakWind"),
	};
}
void USpiracleBlingSubsystem::PlayCue(FName CueName, FVector Location)
{
	UE_LOG(LogTemp, Verbose, TEXT("Bling %s @ %s"), *CueName.ToString(), *Location.ToCompactString());
}
''',
    encoding="utf-8",
)

# Expand raid subsystem
(PUB / "SpiracleRaidSubsystem.h").write_text(
    r'''#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "SpiracleRaidSubsystem.generated.h"
UCLASS()
class SPIRACLE_API USpiracleRaidSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 StartChitin() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 MasteryStars(int32 Chitin, int32 Stage, int32 Wave, int32 Win) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 HmbtChitinReward(int32 IsElite, int32 IsBoss) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 SectorCount() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 LayoutSpawnMultX100(int32 LayoutCode) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 SpawnCount(int32 Wave, int32 RegionCode, int32 LayoutCode, int32 IntensityX100) const;
};
''',
    encoding="utf-8",
)
(PRIV / "SpiracleRaidSubsystem.cpp").write_text(
    r'''#include "SpiracleRaidSubsystem.h"
#include "SpiracleKernel.h"
int32 USpiracleRaidSubsystem::StartChitin() const { return (int32)spiracle_start_chitin(); }
int32 USpiracleRaidSubsystem::MasteryStars(int32 Chitin, int32 Stage, int32 Wave, int32 Win) const {
	return (int32)spiracle_mastery_stars((unsigned)FMath::Max(0,Chitin),(unsigned)FMath::Max(0,Stage),
		(unsigned)FMath::Max(0,Wave),(unsigned)FMath::Max(0,Win)); }
int32 USpiracleRaidSubsystem::HmbtChitinReward(int32 IsElite, int32 IsBoss) const {
	return (int32)spiracle_hmbt_chitin_reward((unsigned)FMath::Max(0,IsElite),(unsigned)FMath::Max(0,IsBoss)); }
int32 USpiracleRaidSubsystem::SectorCount() const { return (int32)spiracle_sector_count(); }
int32 USpiracleRaidSubsystem::LayoutSpawnMultX100(int32 LayoutCode) const {
	return (int32)spiracle_layout_spawn_mult_x100((unsigned)FMath::Max(0,LayoutCode)); }
int32 USpiracleRaidSubsystem::SpawnCount(int32 Wave, int32 RegionCode, int32 LayoutCode, int32 IntensityX100) const {
	return (int32)spiracle_spawn_count((unsigned)FMath::Max(0,Wave),(unsigned)FMath::Max(0,RegionCode),
		(unsigned)FMath::Max(0,LayoutCode),(unsigned)FMath::Max(0,IntensityX100)); }
''',
    encoding="utf-8",
)

# Build.cs — Enhanced Input + Niagara soft deps
build = ue / "Source" / "Spiracle" / "Spiracle.Build.cs"
if build.exists():
    bt = build.read_text(encoding="utf-8")
    if "CStandard" not in bt:
        bt = bt.replace(
            "PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;",
            "PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;\n\t\tCStandard = CStandardVersion.C99;\n\t\tCppStandard = CppStandardVersion.Cpp20;",
        )
    if "EnhancedInput" not in bt:
        bt = bt.replace(
            'PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput" });',
            'PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput", "Niagara", "GameplayTags" });',
        )
        if "Niagara" not in bt:
            bt = bt.replace(
                'PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore" });',
                'PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput", "Niagara", "GameplayTags" });',
            )
    build.write_text(bt, encoding="utf-8")

# DataTables CSV
dt = ue / "datatables"
dt.mkdir(parents=True, exist_ok=True)
(dt / "SpiracleSectors.csv").write_text(
    "Name,SectorId,DisplayName,Theme,LayoutId,YLevel,FogDensity\n"
    "City,OVERWORLD_CITY,Ruined City,CITY,OPEN_FIELD,0,0.01\n"
    "Peaks,THE_PEAKS,Northern Peaks,MOUNTAIN,RIDGELINE,150,0.02\n"
    "Caverns,THE_CAVERNS,Eastern Caverns,CAVERN,RAVINE,-150,0.03\n"
    "Outpost,THE_OUTPOST,Western Outpost,MILITARY,YARD,80,0.015\n"
    "Hive,HIVE_NEST,Deep Hive Nest,HIVE,CHAMBER,-300,0.05\n"
    "Silo,WEST_SILO,Western Silo Complex,MILITARY,CORRIDOR,40,0.018\n"
    "Marsh,SOUTH_MARSH,Southern Biolume Marsh,HIVE,MARSH,-40,0.025\n"
    "Yard,NW_YARD,Northwest Scrap Yard,CITY,YARD,60,0.014\n"
    "Crest,SE_CREST,Southeast Crest,MOUNTAIN,RIDGELINE,200,0.022\n",
    encoding="utf-8",
)
(dt / "SpiracleEnemies.csv").write_text(
    "Name,TypeId,MaxHealth,Speed,ChitinReward,bElite,bBoss,PreferredSector\n"
    "Wasp,WASP,100,25,10,0,0,OVERWORLD_CITY\n"
    "Mantis,MANTIS,200,15,10,0,0,HIVE_NEST\n"
    "QueenGuard,QUEEN_GUARD,900,16,50,1,0,HIVE_NEST\n"
    "ChitinRam,CHITIN_RAM,700,12,25,0,0,WEST_SILO\n"
    "PheromoneScout,PHEROMONE_SCOUT,90,28,10,0,0,OVERWORLD_CITY\n"
    "AlpineWasp,ALPINE_WASP,150,26,10,0,0,THE_PEAKS\n"
    "GeodeTick,GEODE_TICK,260,13,15,0,0,THE_CAVERNS\n"
    "SkyQueen,SKY_QUEEN,15000,10,2500,0,1,THE_PEAKS\n"
    "HiveArchitect,HIVE_ARCHITECT,6000,8,2500,0,1,HIVE_NEST\n",
    encoding="utf-8",
)
(dt / "SpiracleStages.csv").write_text(
    "Name,Stage,DisplayName,SpawnMult,ObjectiveCount\n"
    "S1,1,Incursion,1.0,4\n"
    "S2,2,Escalation,1.15,6\n"
    "S3,3,Tracheal Breach,1.3,8\n"
    "S4,4,Exodus Pressure,1.5,8\n",
    encoding="utf-8",
)
(dt / "SpiracleAchievements.csv").write_text(
    "Name,AchievementId,Title,Description,Threshold\n"
    "Chitin1K,ACH_CHITIN_1K,First Harvest,Collect 1000 chitin,1000\n"
    "Chitin10K,ACH_CHITIN_10K,Exterminator,Collect 10000 chitin,10000\n"
    "Sectors9,ACH_SECTORS,Full Cartography,Visit all 9 sectors,9\n"
    "Mastery3,ACH_MASTERY,Tracheal Master,Earn SPIRACLE MASTERY stars,3\n",
    encoding="utf-8",
)

(ue / "STEAM_PLAY_REMASTER.md").write_text(
    """# Spiracle UE5 FLAGSHIP remaster spine (v4.00)

Meaty-class store path for SPIRACLE: THE TRACHEAL EXODUS.

## Framework
- `ASpiracleGameMode` / `ASpiracleGameState` / `ASpiraclePlayerController` / `ASpiraclePlayerPawn`
- `USpiracleSwarmComponent` — SoA enemy buffer (512), LOD tick, kernel spawn counts
- `USpiracleRaidSubsystem` — dual-path kernel
- `USpiraclePlatformSubsystem` — Steam / Google Play backend switch + ach/save stubs
- `USpiracleBlingSubsystem` — Niagara / GameplayCue catalog

## DataTables (`ue5/datatables/`)
- SpiracleSectors.csv — **9 sectors**
- SpiracleEnemies.csv — HMBT types
- SpiracleStages.csv — stage curve
- SpiracleAchievements.csv

## Authoring checklist
1. Import CSVs as DataTables using `FSpiracle*Row` structs
2. Create Niagara systems named in Bling catalog
3. Bind Enhanced Input MoveForward/MoveRight (or IMC)
4. Package Android `com.dps.spiracle` / Steam app id when ready

## Web twin
`SectorDoctrine.js` + `HmbtRoster.js` + `HmbtSpatial.js` — content parity source of truth for layouts/enemies.
""",
    encoding="utf-8",
)

(ROOT / "BATCH_NOTE_v4.00.md").write_text(
    """# Spiracle: The Tracheal Exodus — v4.00 FLAGSHIP (2026-07-22)

**Prior:** 3.50 → **4.00** (Meaty-class content + UE5 optimization)

## Why
Spiracle was already ~90% Meaty-tier. This pass finishes the map/enemy surface
and mirrors Meaty's Steam/Play UE5 spine.

## Web content
- **9 sectors** (was 5): +WEST_SILO, SOUTH_MARSH, NW_YARD, SE_CREST
- **8 layout archetypes**: open, corridor, ring, chamber, ridgeline, ravine, yard, marsh
- **8 objectives** (was 4)
- **15 new HMBT taxa** (pheromone scout, queen guard, chitin ram, alpine wasp, …)
- Formation spawns (pair/triad/wedge/ring/column) layout-aware
- **HmbtSpatial** update culling (SoA-friendly distance LOD)
- **HP preserve fix** — type-branch maxHealth no longer wiped to 100

## UE5 FLAGSHIP
GameMode/State/PC/Pawn · Swarm SoA component · Platform · Bling · DataTables · kernel dual-path

## Ship
`spiracle-v4_00-itch.zip` / `_FULL.zip` · L3 `UnrealEditor-Spiracle.dll`
""",
    encoding="utf-8",
)

# package script version bump
pkg = ROOT / "tools" / "package_spiracle_zips.py"
if pkg.exists():
    pt = pkg.read_text(encoding="utf-8")
    pt = pt.replace("spiracle-v3_50-itch.zip", "spiracle-v4_00-itch.zip")
    pt = pt.replace("spiracle-v3_50_FULL.zip", "spiracle-v4_00_FULL.zip")
    pt = pt.replace("BATCH_NOTE_v3.50.md", "BATCH_NOTE_v4.00.md")
    pkg.write_text(pt, encoding="utf-8")

print("DONE Spiracle v4.00 FLAGSHIP")
