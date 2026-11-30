import * as THREE from 'three';
import { CONFIG } from './config.js';
import { audio } from './AudioManager.js';
import { VarietyManager } from './VarietyManager.js';
import { EntomologyNamer } from './EntomologyNamer.js';
import { getTaxon } from './ExodusCatalog.js';
import { houseStill, canvasTexture } from './polyassetPlay.js';

export class Enemy {
    constructor(scene, player, world, position, type = 'WASP', progressionLevel = 0) {
        this.scene = scene;
        this.player = player;
        this.world = world;
        this.type = type;
        this.progressionLevel = progressionLevel; // 0 to 4 based on bosses killed
        
        // --- Unique ID for Variety & Audio Tracking ---
        this.id = 'enemy_' + Math.random().toString(36).substr(2, 9);
        this.mutation = EntomologyNamer.generateMutation(this.id);

        const textureLoader = new THREE.TextureLoader();
        let assetPath = CONFIG.ASSETS.GIANT_WASP || 'assets/giant_wasp-png.webp';
        let scale = new THREE.Vector3(10, 8, 1);
        let color = 0xffffff;

        // --- Expansion: Factor of 8 Variety & Distinct Projectiles ---
        this.bulletColor = 0xff3300;
        this.bulletSize = 0.4;
        this.isElite = false;

        if (type === 'MANTIS') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(12, 12, 1);
            this.bulletColor = 0x00ff00;
        } else if (type === 'MANTIS_ELITE') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(15, 15, 1);
            color = 0xffcc00;
            this.isElite = true;
            this.bulletColor = 0xffff00;
        } else if (type === 'DRAGONFLY') {
            assetPath = 'assets/dragonfly_interceptor-png.webp';
            scale.set(14, 6, 1);
            this.bulletColor = 0x00ffff;
        } else if (type === 'DRAGONFLY_SONIC') {
            assetPath = 'assets/dragonfly_interceptor-png.webp';
            color = 0x8800ff;
            this.bulletColor = 0xff00ff;
            this.bulletSize = 0.8;
        } else if (type === 'BEETLE') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(15, 12, 1);
            this.bulletColor = 0x888888;
        } else if (type === 'BEETLE_LAVA') {
            assetPath = 'assets/beetle_tank-png.webp';
            color = 0xff4400;
            this.bulletColor = 0xffaa00;
            this.bulletSize = 0.6;
        } else if (type === 'PARASITE') {
            assetPath = 'assets/parasite_drone-png.webp';
            scale.set(5, 3, 1);
            this.bulletColor = 0xff00ff;
        } else if (type === 'SCORPION') {
            assetPath = CONFIG.ASSETS.SCORPION || 'assets/scorpion_stalker.webp';
            scale.set(20, 15, 1);
            this.bulletColor = 0xaa0000;
        } else if (type === 'MORTAR') {
            assetPath = CONFIG.ASSETS.MORTAR || 'assets/mortar_shell_bug.webp';
            scale.set(12, 12, 1);
            this.bulletColor = 0x00ff00; // Acid
        } else if (type === 'SWARMER') {
            assetPath = CONFIG.ASSETS.SWARMER || 'assets/hive_swarmer_mite.webp';
            scale.set(4, 4, 1);
        } else if (type === 'STEALTH') {
            assetPath = CONFIG.ASSETS.STEALTH || 'assets/stealth_phasm_mantis.webp';
            scale.set(12, 12, 1);
            this.bulletColor = 0x444444;
        } else if (type === 'WEAVER') {
            assetPath = CONFIG.ASSETS.WEAVER || 'assets/web_weaver_spider.webp';
            scale.set(14, 12, 1);
            this.bulletColor = 0xffffff; // Web
        } else if (type === 'FIREFLY_BOMBER') {
            assetPath = CONFIG.ASSETS.GIANT_WASP || 'assets/giant_wasp-png.webp';
            color = 0xffcc00;
            scale.set(12, 10, 1);
            this.bulletColor = 0xff8800;
            this.isBomber = true;
        } else if (type === 'COCKROACH_SCOUT') {
            assetPath = 'assets/beetle_tank-png.webp';
            color = 0x8b4513;
            scale.set(8, 6, 1);
            this.bulletColor = 0x552200;
        } else if (type === 'GNAT_SWARM') {
            assetPath = 'assets/parasite_drone-png.webp';
            scale.set(3, 3, 1);
            color = 0x222222;
        } else if (type === 'CENTIPEDE_SEGMENT') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(10, 8, 1);
            color = 0xcc0000;
        } else if (type === 'SILK_SNIPER') {
            assetPath = CONFIG.ASSETS.WEAVER || 'assets/web_weaver_spider.webp';
            color = 0x0088ff;
            scale.set(12, 12, 1);
            this.bulletColor = 0x00ccff;
            this.bulletSize = 1.0;
        } else if (type === 'BOMB_GNAT') {
            assetPath = 'assets/parasite_drone-png.webp';
            color = 0xff0000;
            scale.set(4, 4, 1);
            this.isKamikaze = true;
        } else if (type === 'ARMORED_MITE') {
            assetPath = 'assets/beetle_tank-png.webp';
            color = 0x444444;
            scale.set(18, 14, 1);
            this.bulletColor = 0x666666;
        } else if (type === 'SPORE_SPREADER') {
            assetPath = CONFIG.ASSETS.GIANT_WASP || 'assets/giant_wasp-png.webp';
            color = 0x00ff00;
            scale.set(15, 12, 1);
            this.bulletColor = 0x00ff44;
            this.bulletSize = 1.5;
        } else if (type === 'LIGHTNING_BUG') {
            assetPath = 'assets/dragonfly_interceptor-png.webp';
            color = 0x00aaff;
            scale.set(14, 6, 1);
            this.bulletColor = 0x00ffff;
            this.isElectric = true;
        } else if (type === 'VOID_BEETLE') {
            assetPath = 'assets/beetle_tank-png.webp';
            color = 0x1a0033;
            scale.set(20, 16, 1);
            this.bulletColor = 0x8800ff;
        } else if (type === 'RADIOACTIVE_WASP') {
            assetPath = CONFIG.ASSETS.GIANT_WASP || 'assets/giant_wasp-png.webp';
            color = 0xccff00;
            scale.set(12, 10, 1);
            this.bulletColor = 0xccff00;
        } else if (type === 'ACID_QUEEN_ELITE') {
            assetPath = 'assets/dragonfly_interceptor-png.webp';
            color = 0x22ff22;
            scale.set(60, 30, 1);
            this.bulletColor = 0x00ff00;
            this.bulletSize = 2.0;
        } else if (type === 'SWARM_HOST') {
            assetPath = 'assets/beetle_tank-png.webp';
            color = 0x663300;
            scale.set(25, 20, 1);
            this.isSpawner = true;
        }
        // Bosses
        else if (type === 'SIGNAL_STRIDER') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(30, 30, 1);
            color = 0x00ffcc;
            this.bulletColor = 0x00ffcc;
        } else if (type === 'BROOD_GUARDIAN') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(40, 30, 1);
            color = 0xff00ff;
            this.bulletColor = 0xff00ff;
        } else if (type === 'HIVE_ARCHITECT') {
            assetPath = 'assets/giant_wasp-png.webp';
            scale.set(50, 40, 1);
            color = 0x8800ff;
            this.bulletColor = 0x8800ff;
        } else if (type === 'SKY_QUEEN') {
            assetPath = 'assets/dragonfly_interceptor-png.webp';
            scale.set(100, 40, 1);
            color = 0xff0000;
            this.bulletColor = 0xff0000;
        } else if (type === 'VENT') {
            assetPath = 'assets/parasite_drone-png.webp';
            scale.set(6, 6, 1);
            color = 0xffaa00;
        }
        
        // --- 36 Gargantuan Ground Crawlers (Fossil & Modern Records) ---
        else if (type === 'ARTHROPLEURA') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(25, 10, 1);
            color = 0x554433;
            this.maxHealth = 800;
            this.baseSpeed = 12;
        } else if (type === 'PULMONOSCORPIUS') {
            assetPath = CONFIG.ASSETS.SCORPION || 'assets/scorpion_stalker.webp';
            scale.set(30, 20, 1);
            color = 0x221100;
            this.maxHealth = 1200;
            this.bulletColor = 0xff00ff;
        } else if (type === 'JAEKELOPTERUS') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(35, 25, 1);
            color = 0x003366;
            this.maxHealth = 1500;
        } else if (type === 'BRONTOSCORPIO') {
            assetPath = CONFIG.ASSETS.SCORPION || 'assets/scorpion_stalker.webp';
            scale.set(40, 30, 1);
            color = 0x000000;
            this.maxHealth = 2000;
        } else if (type === 'MEGARACHNE') {
            assetPath = CONFIG.ASSETS.WEAVER || 'assets/web_weaver_spider.webp';
            scale.set(25, 25, 1);
            color = 0x442200;
            this.maxHealth = 700;
        } else if (type === 'MONGOLARACHNE') {
            assetPath = CONFIG.ASSETS.WEAVER || 'assets/web_weaver_spider.webp';
            scale.set(20, 20, 1);
            color = 0x888844;
            this.maxHealth = 600;
        } else if (type === 'ISOTELUS_REX') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(22, 18, 1);
            color = 0x334455;
            this.maxHealth = 900;
        } else if (type === 'ANOMALOCARIS') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(20, 15, 1);
            color = 0xaa4444;
            this.maxHealth = 500;
            this.baseSpeed = 22;
        } else if (type === 'OPABINIA') {
            assetPath = 'assets/parasite_drone-png.webp';
            scale.set(12, 8, 1);
            color = 0xdd88ff;
            this.maxHealth = 400;
        } else if (type === 'HALLUCIGENIA') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(15, 15, 1);
            color = 0xffffff;
            this.maxHealth = 450;
        } else if (type === 'WIWAXIA') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(12, 10, 1);
            color = 0xcccccc;
            this.maxHealth = 1000;
        } else if (type === 'PALAEOCHARINUS') {
            assetPath = CONFIG.ASSETS.WEAVER || 'assets/web_weaver_spider.webp';
            scale.set(15, 15, 1);
            color = 0xaa6600;
            this.maxHealth = 350;
        } else if (type === 'TRIGONOTARBID') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(14, 12, 1);
            color = 0x663300;
            this.maxHealth = 550;
        } else if (type === 'EOPHRYNUS') {
            assetPath = CONFIG.ASSETS.WEAVER || 'assets/web_weaver_spider.webp';
            scale.set(18, 18, 1);
            color = 0xffaa00;
            this.maxHealth = 650;
        } else if (type === 'PLEURONCOMA') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(16, 10, 1);
            color = 0x444444;
            this.maxHealth = 500;
        } else if (type === 'ARCHIPOLPODA') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(22, 12, 1);
            color = 0x224422;
            this.maxHealth = 850;
        } else if (type === 'EUTHYCARCINOID') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(20, 15, 1);
            color = 0x008888;
            this.maxHealth = 950;
        } else if (type === 'XIPHOSURA_TITAN') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(30, 25, 1);
            color = 0x333333;
            this.maxHealth = 1800;
        } else if (type === 'PTERYGO_MAXIMUS') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(35, 15, 1);
            color = 0x660000;
            this.maxHealth = 1600;
        } else if (type === 'STYLONURUS') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(25, 40, 1); // Long legs feel
            color = 0x886644;
            this.maxHealth = 1400;
        } else if (type === 'MEGANEURA_LARVA') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(18, 12, 1);
            color = 0xccffaa;
            this.maxHealth = 400;
        } else if (type === 'TITANOMYMA') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(15, 12, 1);
            color = 0xff3300;
            this.maxHealth = 500;
            this.baseSpeed = 25;
        } else if (type === 'FORMICIUM') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(20, 15, 1);
            color = 0x880000;
            this.maxHealth = 750;
        } else if (type === 'ARCHIMYLACRIS') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(16, 14, 1);
            color = 0x8b4513;
            this.maxHealth = 600;
        } else if (type === 'MAZOTHAIROS') {
            assetPath = 'assets/giant_wasp-png.webp'; // Using wasp as base for giant insects
            scale.set(30, 25, 1);
            color = 0xaa8866;
            this.maxHealth = 1100;
        } else if (type === 'TITANOPTERAN') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(25, 25, 1);
            color = 0x00ff88;
            this.maxHealth = 900;
        } else if (type === 'GIGATITAN') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(35, 30, 1);
            color = 0x444444;
            this.maxHealth = 1700;
        } else if (type === 'HADENOGRYLLACRIS') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(20, 20, 1);
            color = 0xccaa44;
            this.maxHealth = 800;
            this.baseSpeed = 28;
        } else if (type === 'PROLITHODES') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(25, 20, 1);
            color = 0xaa0000;
            this.maxHealth = 1300;
        } else if (type === 'PALAEOISOPUS') {
            assetPath = 'assets/parasite_drone-png.webp';
            scale.set(22, 10, 1);
            color = 0x00ccff;
            this.maxHealth = 600;
        } else if (type === 'COLOSSEUM_BEETLE') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(45, 35, 1);
            color = 0x111111;
            this.maxHealth = 2500;
        } else if (type === 'ABYSSAL_AMMONITE') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(30, 30, 1);
            color = 0x1a0033;
            this.maxHealth = 1900;
        } else if (type === 'PRIMORDIAL_CENTIPEDE') {
            assetPath = 'assets/mantis_stalker-png.webp';
            scale.set(40, 12, 1);
            color = 0xff0000;
            this.maxHealth = 2200;
        } else if (type === 'CARBON_CRAB') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(28, 22, 1);
            color = 0xaa6644;
            this.maxHealth = 1400;
        } else if (type === 'DEVONIAN_DREDGE') {
            assetPath = 'assets/beetle_tank-png.webp';
            scale.set(24, 20, 1);
            color = 0x443322;
            this.maxHealth = 1100;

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
        } else {
            const cat = typeof getTaxon === 'function' ? getTaxon(type) : null;
            if (cat) {
                assetPath = cat.asset;
                scale.set(cat.scale[0], cat.scale[1], cat.scale[2] || 1);
                color = cat.color;
                this.bulletColor = cat.bullet;
                this.maxHealth = cat.hp;
                if (cat.elite) this.isElite = true;
                if (cat.kamikaze) this.isKamikaze = true;
                if (cat.spawner) this.isSpawner = true;
                if (cat.bomber) this.isBomber = true;
                if (cat.electric) this.isElectric = true;
                if (cat.ground) this._catalogGround = true;
            }
        }

        const texture = textureLoader.load(assetPath || 'assets/giant_wasp-png.webp');
        const spriteMat = new THREE.MeshBasicMaterial({ 
            map: texture, 
            transparent: true, 
            color: color,
            alphaTest: 0.5,
            side: THREE.DoubleSide 
        });
        
        const geometry = new THREE.PlaneGeometry(1, 1);
        // Pivot adjustment for all ground-based enemies to sit on the terrain
        const groundTypes = [
            'MANTIS', 'MANTIS_ELITE', 'BEETLE', 'BEETLE_LAVA', 'SCORPION', 'MORTAR', 'STEALTH', 'COCKROACH_SCOUT', 'BROOD_GUARDIAN', 'SIGNAL_STRIDER', 'VENT', 'ARMORED_MITE', 'SWARM_HOST', 'VOID_BEETLE', 'CENTIPEDE_SEGMENT',
            'ARTHROPLEURA', 'PULMONOSCORPIUS', 'JAEKELOPTERUS', 'BRONTOSCORPIO', 'MEGARACHNE', 'MONGOLARACHNE', 'ISOTELUS_REX', 'ANOMALOCARIS', 'OPABINIA', 'HALLUCIGENIA', 'WIWAXIA', 'PALAEOCHARINUS', 'TRIGONOTARBID',
            'EOPHRYNUS', 'PLEURONCOMA', 'ARCHIPOLPODA', 'EUTHYCARCINOID', 'XIPHOSURA_TITAN', 'PTERYGO_MAXIMUS', 'STYLONURUS', 'MEGANEURA_LARVA', 'TITANOMYMA', 'FORMICIUM', 'ARCHIMYLACRIS', 'MAZOTHAIROS', 'TITANOPTERAN',
            'GIGATITAN', 'HADENOGRYLLACRIS', 'PROLITHODES', 'PALAEOISOPUS', 'COLOSSEUM_BEETLE', 'ABYSSAL_AMMONITE', 'PRIMORDIAL_CENTIPEDE', 'CARBON_CRAB', 'DEVONIAN_DREDGE', 'PERMIAN_PINCER',
            'RUST_MITE', 'CHITIN_RAM', 'LARVAL_BOMBARD', 'QUEEN_GUARD', 'MYCELIAL_CRAWLER', 'CAVE_BURROWER', 'BLIND_PINCER', 'GEODE_TICK', 'CINDER_FLEA'
        ];
        if (groundTypes.includes(type) || this._catalogGround) {
            geometry.translate(0, 0.5, 0);
        }
        
        this.mesh = new THREE.Mesh(geometry, spriteMat);
        this.mesh.scale.copy(scale);
        this.mesh.position.copy(position);
        
        // --- Procedural Variety Engine ---
        // Ensure no single entity in any of the game ever appears to repeat itself.
        VarietyManager.applyVariety(this.mesh, this.type, this.id);
        
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.scene.add(this.mesh);
        const stem = (assetPath || '').split('/').pop().replace(/\.[^.]+$/, '');
        if (stem) {
            houseStill(stem, ['doi', 'qoi', 'tld']).then((hit) => {
                if (!hit.ok || !this.mesh || !this.mesh.material) return;
                const src = hit.canvas || hit.image;
                if (!src) return;
                const tex = canvasTexture(src);
                tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
                this.mesh.material.map = tex;
                this.mesh.material.needsUpdate = true;
            }).catch(() => {});
        }

        // Track movement for visual rotation
        this.lastPosition = position.clone();
        this.facingDirection = new THREE.Vector3(1, 0, 0);

        // Core Bio-Stats — v4.00: do not wipe type-branch HP (flagship fix)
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

        this.health = this.maxHealth;
        const catBoss = typeof getTaxon === 'function' ? getTaxon(type) : null;
        this.isBoss = ['SIGNAL_STRIDER', 'BROOD_GUARDIAN', 'HIVE_ARCHITECT', 'SKY_QUEEN'].includes(type) || !!(catBoss && catBoss.boss);

        // --- Intelligence & Aggression System ---
        this.intelligence = 0.2 + (this.progressionLevel * 0.2);
        this.intelligence = Math.min(1.0, this.intelligence);
        
        this.pursuitOffset = new THREE.Vector3(
            (Math.random() - 0.5) * (1.0 - this.intelligence) * 50,
            0,
            (Math.random() - 0.5) * (1.0 - this.intelligence) * 50
        );

        this.velocity = new THREE.Vector3();
        this.baseSpeed = type.includes('DRAGONFLY') || type === 'PARASITE' || type === 'SWARMER' || type === 'GNAT_SWARM' ? 25 : 15;
        if (type.includes('BEETLE') || type === 'MORTAR') this.baseSpeed = 10;
        if (type === 'SCORPION' || type === 'STEALTH' || type === 'COCKROACH_SCOUT') this.baseSpeed = 20;
        if (type === 'VENT') this.baseSpeed = 0;
        if (catBoss && catBoss.speed) this.baseSpeed = catBoss.speed;
        this.speed = this.baseSpeed * (0.5 + (this.intelligence * 0.5));
        
        this.state = 'HOVER';
        this.timer = 0;
        this.isAlive = true;
        this.isDying = false;
        this.deathTimer = 0;
        
        this.isShielded = false;
        this.shieldPhaseCount = 0;
        this.activeVents = [];
        this.shieldVisual = null;
        this.shieldDownTimer = 0;
        this.shieldDownDuration = 15.0; // Seconds shield stays down
        this.wasShieldedLastFrame = false;

        this.currentPhase = 1; 
        this.moltingTriggered = false;
        this.chaseTimer = 0;
        this.targetAltitude = 15;
        
        this.heatLevel = 0;
        this.isVenting = false;
        
        const lineMat = new THREE.LineBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0 });
        const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
        this.warningLine = new THREE.Line(lineGeo, lineMat);
        this.scene.add(this.warningLine);

        this.baseAccuracy = 0.15 + (this.progressionLevel * 0.2);
        if (this.isBoss) this.baseAccuracy += 0.3;
        this.accuracy = Math.min(0.95, this.baseAccuracy);
        
        this.targetOffset = new THREE.Vector3();
        this.lastJitterTime = 0;

        this.clickTimer = Math.random() * 2;
        this.clickInterval = 0.5 + Math.random() * 1.5;

        this.spawnTimer = 0; // For spawners
        this.scanned = false;
    }

    update(deltaTime, allies = []) {
        if (!this.isAlive) {
            audio.stopAmbientSource(this.id);
            return;
        }

        // --- PHEROMONE TRAIL LOGIC ---
        if (this.type === 'STEALTH' || this.isBoss) {
            if (!this.lastPheromoneTime) this.lastPheromoneTime = 0;
            this.lastPheromoneTime += deltaTime;
            if (this.lastPheromoneTime > 0.4) { // Drop node every 0.4s
                this.lastPheromoneTime = 0;
                // Signal to world via custom event or if we had a direct particles reference
                // For now, we'll use a property that TacticalBattle can check
                this.shouldDropPheromone = true;
            }
        }

        const groundEnemyTypes = [
            'MANTIS', 'MANTIS_ELITE', 'BEETLE', 'BEETLE_LAVA', 'SCORPION', 'MORTAR', 'STEALTH', 'COCKROACH_SCOUT', 'CENTIPEDE_SEGMENT', 'BROOD_GUARDIAN', 'SIGNAL_STRIDER', 'VENT', 'ARMORED_MITE', 'SWARM_HOST', 'VOID_BEETLE',
            'ARTHROPLEURA', 'PULMONOSCORPIUS', 'JAEKELOPTERUS', 'BRONTOSCORPIO', 'MEGARACHNE', 'MONGOLARACHNE', 'ISOTELUS_REX', 'ANOMALOCARIS', 'OPABINIA', 'HALLUCIGENIA', 'WIWAXIA', 'PALAEOCHARINUS', 'TRIGONOTARBID',
            'EOPHRYNUS', 'PLEURONCOMA', 'ARCHIPOLPODA', 'EUTHYCARCINOID', 'XIPHOSURA_TITAN', 'PTERYGO_MAXIMUS', 'STYLONURUS', 'MEGANEURA_LARVA', 'TITANOMYMA', 'FORMICIUM', 'ARCHIMYLACRIS', 'MAZOTHAIROS', 'TITANOPTERAN',
            'GIGATITAN', 'HADENOGRYLLACRIS', 'PROLITHODES', 'PALAEOISOPUS', 'COLOSSEUM_BEETLE', 'ABYSSAL_AMMONITE', 'PRIMORDIAL_CENTIPEDE', 'CARBON_CRAB', 'DEVONIAN_DREDGE', 'PERMIAN_PINCER'
        ];
        const isGroundUnit = groundEnemyTypes.includes(this.type);

        // --- Procedural Ambient Audio ---
        audio.updateEntityAmbient(this.id, this.mesh.position, this.player.mesh.position, 'INSECT', { seed: this.type.length });

        // --- Targeting Logic: Focus on Allies if no player proximity or for variety ---
        let target = this.player;
        let targetDist = this.mesh.position.distanceTo(this.player.mesh.position);

        // Enemies will attack nearby allies if they are closer than the player
        if (allies.length > 0) {
            allies.forEach(ally => {
                if (!ally.isAlive) return;
                const dist = this.mesh.position.distanceTo(ally.mesh.position);
                if (dist < targetDist) {
                    target = ally;
                    targetDist = dist;
                }
            });
        }

        this.currentTarget = target;

        // Stealth Check: If player is target and stealthed, non-boss enemies lose tracking
        if (target === this.player && this.player.isStealthed && !this.isBoss) {
            const idlePos = this.mesh.position.clone().add(new THREE.Vector3(
                Math.sin(performance.now() * 0.001) * 20,
                0,
                Math.cos(performance.now() * 0.001) * 20
            ));
            this.moveTowards(idlePos, deltaTime, this.speed * 0.5);
            this.warningLine.visible = false;
            return;
        }

        // --- Spawner Logic ---
        if (this.isSpawner && !this.isDying) {
            this.spawnTimer += deltaTime;
            if (this.spawnTimer > 4.0) {
                this.spawnTimer = 0;
                this.shouldSpawnGnats = true; // Signal for TacticalBattle
            }
        }

        // --- Kamikaze Logic ---
        if (this.isKamikaze && !this.isDying) {
            const dist = this.mesh.position.distanceTo(this.currentTarget.mesh.position);
            if (dist < 5) {
                this.currentTarget.takeDamage(20);
                this.health = 0;
                this.takeDamage(1000); // Trigger death
                return;
            }
        }

        // Click-Drone Sound System
        this.clickTimer += deltaTime;
        if (this.clickTimer > this.clickInterval) {
            this.clickTimer = 0;
            const dist = this.mesh.position.distanceTo(this.player.mesh.position);
            if (dist < 200) {
                audio.play3DClick(this.mesh.position, this.player.mesh.position);
            }
        }

        // --- Simulated 3D View Angle Logic ---
        const currentPos = this.mesh.position.clone();
        const moveDir = currentPos.clone().sub(this.lastPosition);
        if (moveDir.lengthSq() > 0.0001) {
            this.facingDirection.copy(moveDir).normalize();
        }
        this.lastPosition.copy(currentPos);

        // --- 360 Degree Orientation Logic ---
        const targetRotation = Math.atan2(this.facingDirection.x, this.facingDirection.z);
        let rotationDiff = targetRotation - this.mesh.rotation.y;
        while (rotationDiff < -Math.PI) rotationDiff += Math.PI * 2;
        while (rotationDiff > Math.PI) rotationDiff -= Math.PI * 2;
        this.mesh.rotation.y += rotationDiff * deltaTime * 5;

        // Visual tilt/rocking for ground units
        if (isGroundUnit) {
            const speed = moveDir.length() / deltaTime;
            const rock = Math.sin(performance.now() * 0.012) * (speed * 0.008);
            this.mesh.rotation.z = rock;
        } else {
            // Air units lean into movement
            const speedFactor = moveDir.length() / deltaTime / this.speed;
            const leanAmount = speedFactor * 0.15;
            this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, leanAmount, deltaTime * 2);
        }

        this.mesh.position.y += Math.sin(performance.now() * 0.005) * 0.01;

        // --- Core Logic ---
        const correctionSpeed = 0.1 * this.intelligence;
        this.pursuitOffset.lerp(new THREE.Vector3(0, 0, 0), deltaTime * correctionSpeed);

        if (this.isShielded) {
            this.updateShield(deltaTime);
        }

        if (this.isDying) {
            this.updateDying(deltaTime);
            return;
        }

        this.timer += deltaTime;
        targetDist = this.mesh.position.distanceTo(this.currentTarget.mesh.position);

        this.updateThermoregulation(deltaTime);
        if (this.isVenting) return;

        this.updateWarningLine(targetDist);

        // Movement & Attack mapping
        if (isGroundUnit) {
            this.updateHeavy(deltaTime, targetDist);
        } else if (this.type === 'SKY_QUEEN') {
            this.updateSkyQueen(deltaTime, targetDist);
        } else if (['DRAGONFLY', 'DRAGONFLY_SONIC', 'PARASITE', 'SWARMER', 'GNAT_SWARM', 'FIREFLY_BOMBER', 'BOMB_GNAT', 'SPORE_SPREADER', 'LIGHTNING_BUG', 'RADIOACTIVE_WASP', 'ACID_QUEEN_ELITE', 'WASP'].includes(this.type)) {
            this.updateFast(deltaTime, targetDist);
        } else if (this.type === 'MORTAR') {
            this.updateMortar(deltaTime, targetDist);
        } else if (this.type === 'WEAVER') {
            this.updateWeaver(deltaTime, targetDist);
        } else {
            this.updateWasp(deltaTime, targetDist);
        }

        // --- Ground Clamping & Hovering Logic ---
        if (this.world) {
            const groundHeight = this.world.getGroundHeight(this.mesh.position.x, this.mesh.position.z);
            if (isGroundUnit) {
                // Ground units snap to terrain
                this.mesh.position.y = groundHeight;
            } else {
                // Air units maintain altitude relative to terrain
                const desiredY = groundHeight + this.targetAltitude;
                this.mesh.position.y = THREE.MathUtils.lerp(this.mesh.position.y, desiredY, deltaTime * 2.0);
            }
        }
    }

    updateShield(deltaTime) {
        if (!this.isShielded) {
            if (this.shieldDownTimer > 0) {
                this.shieldDownTimer -= deltaTime;
                if (this.shieldDownTimer <= 0 && this.isBoss && !this.isDying) {
                    this.activateShield(); // Reactivate shield and spawn new vents
                }
            }
            return;
        }

        const totalVents = this.activeVents.length || 1;
        this.activeVents = this.activeVents.filter(v => v.isAlive);
        const aliveVents = this.activeVents.length;
        const shieldIntegrity = aliveVents / totalVents;

        if (aliveVents === 0) {
            this.deactivateShield(true); // temporary = true
        }
        
        if (this.shieldVisual) {
            this.shieldVisual.rotation.y += deltaTime * (1 + (1 - shieldIntegrity) * 5);
            this.shieldVisual.position.copy(this.mesh.position);
            const stableColor = new THREE.Color(0x00ffff);
            const unstableColor = new THREE.Color(0xff3300);
            this.shieldVisual.material.color.copy(stableColor).lerp(unstableColor, 1 - shieldIntegrity);
            const pulse = Math.sin(performance.now() * 0.01 * (1 + (1 - shieldIntegrity) * 10)) * 0.2;
            this.shieldVisual.material.opacity = (0.3 * shieldIntegrity) + 0.1 + pulse;
            const jitter = (1 - shieldIntegrity) * 0.1;
            this.shieldVisual.scale.setScalar(1 + Math.sin(performance.now() * 0.05) * jitter);
        }
    }

    updateSkyQueen(deltaTime, distToTarget) {
        if (this.currentPhase === 3) {
            this.chaseTimer += deltaTime;
            
            // Aerial Chase: High speed, high altitude, circling movement
            this.targetAltitude = 60 + Math.sin(this.chaseTimer * 0.5) * 20;
            const orbitRadius = 80;
            const orbitSpeed = 0.8;
            
            const targetPos = this.currentTarget.mesh.position.clone().add(new THREE.Vector3(
                Math.cos(this.chaseTimer * orbitSpeed) * orbitRadius,
                this.targetAltitude,
                Math.sin(this.chaseTimer * orbitSpeed) * orbitRadius
            ));

            // Rapid movement towards the orbit point
            this.moveTowards(targetPos, deltaTime, this.speed * 2.5);

            // Phase 3 Attack: Rapid burst fire (simulated via timer)
            if (this.timer > 0.8) {
                this.shouldFireMortar = true; 
                this.timer = 0;
            }

            // Pulse color for "soft" molted state
            const pulse = 0.7 + Math.sin(performance.now() * 0.01) * 0.3;
            this.mesh.material.color.setRGB(1, pulse, pulse); // Red-to-Pink pulsing
        } else {
            // Phases 1 & 2: Use Dragonfly intercept logic but at a boss scale
            this.updateFast(deltaTime, distToTarget);
            
            // Phase 3 Transition check
            if (this.health < this.maxHealth * 0.25 && !this.moltingTriggered) {
                this.moltingTriggered = true;
                this.currentPhase = 3;
                this.speed *= 1.5;
                this.shouldNotifyMolting = true; // Signal for TacticalBattle to show radio/modal
                this.mesh.material.transparent = true;
                this.mesh.material.opacity = 0.8;
            }
        }
    }

    updateStealth(deltaTime, distToTarget) {
        // Stealth: Fades out when not attacking
        const isAttacking = distToTarget < 15;
        const targetOpacity = isAttacking ? 1.0 : 0.15;
        this.mesh.material.opacity = THREE.MathUtils.lerp(this.mesh.material.opacity, targetOpacity, deltaTime * 2);
        
        this.updateHeavy(deltaTime, distToTarget);
    }

    updateMortar(deltaTime, distToTarget) {
        // Mortar: Stationary artillery logic
        const targetPos = this.currentTarget.mesh.position.clone().add(this.pursuitOffset);
        if (distToTarget > 80) {
            this.moveTowards(targetPos, deltaTime, this.speed);
        } else if (distToTarget < 30) {
            // Back away if too close
            this.moveTowards(targetPos, deltaTime, -this.speed * 0.5);
        }

        if (this.timer > 4.0) {
            this.shouldFireMortar = true; // Handled in TacticalBattle
            this.timer = 0;
            
            // Hive Architect and Mortars have a chance to fire Pheromone shots at allies
            this.shouldFirePheromone = Math.random() < 0.3;
        }
    }

    updateWeaver(deltaTime, distToTarget) {
        // Weaver: Keeps distance and fires slowing webs
        const targetPos = this.currentTarget.mesh.position.clone().add(this.pursuitOffset);
        if (distToTarget > 40) {
            this.moveTowards(targetPos, deltaTime, this.speed);
        } else if (distToTarget < 20) {
            this.moveTowards(targetPos, deltaTime, -this.speed);
        }

        if (this.timer > 3.0 && distToTarget < 60) {
            this.shouldFireWeb = true; // Handled in TacticalBattle
            this.timer = 0;
        }
    }

    updateDying(deltaTime) {
        this.deathTimer += deltaTime;
        // Random spasmodic movement (decentralized nervous system)
        this.mesh.position.add(new THREE.Vector3(
            (Math.random() - 0.5) * 5,
            (Math.random() - 0.5) * 5,
            (Math.random() - 0.5) * 5
        ).multiplyScalar(deltaTime));
        this.mesh.material.opacity = 1 - (this.deathTimer / 2);
        
        if (this.deathTimer > 2) {
            this.isAlive = false;
            this.scene.remove(this.mesh);
            this.scene.remove(this.warningLine);
        }
    }

    updateThermoregulation(deltaTime) {
        if (this.isVenting) {
            this.heatLevel -= deltaTime * 40;
            this.mesh.material.color.setRGB(1, 0.5 + (this.heatLevel / 200), 0.5); // Glow white-hot while venting
            if (this.heatLevel <= 0) {
                this.isVenting = false;
                this.mesh.material.color.set(0xffffff);
            }
            return;
        }

        // Generate heat based on activity
        this.heatLevel += deltaTime * (this.speed > 20 ? 15 : 5);
        if (this.heatLevel > 100) {
            this.isVenting = true;
            this.timer = 0; // Reset tactical timer
        }
    }

    updateWarningLine(distToTarget) {
        let showLine = false;
        let lineOpacity = 0;

        if (this.type === 'WASP' && this.state === 'HOVER' && this.timer > 2 && distToTarget < 40) {
            showLine = true;
            lineOpacity = (this.timer - 2);
        } else if (this.type === 'WASP' && this.state === 'DIVE') {
            showLine = true;
            lineOpacity = 1.0;
        }

        if ((this.type === 'MANTIS' || this.type === 'BEETLE') && distToTarget <= 15 && this.timer > 1.5) {
            showLine = true;
            lineOpacity = (this.timer - 1.5) * 2;
        }

        if (showLine) {
            // Update aim jitter: Worse shots at low progression
            if (this.timer - this.lastJitterTime > 0.5) {
                const jitterRange = (1.0 - this.accuracy) * 20; // 20m jitter at 0% accuracy
                this.targetOffset.set(
                    (Math.random() - 0.5) * jitterRange,
                    (Math.random() - 0.5) * jitterRange,
                    (Math.random() - 0.5) * jitterRange
                );
                this.lastJitterTime = this.timer;
            }

            const points = [
                this.mesh.position.clone(),
                this.currentTarget.mesh.position.clone().add(new THREE.Vector3(0, 0.5, 0)).add(this.targetOffset)
            ];
            this.warningLine.geometry.setFromPoints(points);
            this.warningLine.material.opacity = Math.min(lineOpacity, 1.0);
            this.warningLine.visible = true;
        } else {
            this.warningLine.visible = false;
        }
    }

    updateHeavy(deltaTime, distToTarget) {
        const targetPos = this.currentTarget.mesh.position.clone().add(this.pursuitOffset);
        // Keep targetPos at roughly same height as enemy for horizontal movement
        targetPos.y = this.mesh.position.y;
        
        if (this.type === 'BEETLE') {
            this.mesh.rotation.z = Math.sin(this.timer) * 0.2;
        }

        if (distToTarget > 12) {
            this.moveTowards(targetPos, deltaTime, this.speed);
        } else {
            if (this.timer > 2.5) {
                if (Math.random() < this.accuracy) {
                    this.currentTarget.takeDamage(this.type === 'BEETLE' ? 10 : 8);
                }
                this.timer = 0;
            }
        }
    }

    updateFast(deltaTime, distToTarget) {
        const targetVel = this.currentTarget.controller ? (this.currentTarget.controller.velocity || new THREE.Vector3()) : new THREE.Vector3();
        const interceptPoint = this.currentTarget.mesh.position.clone().add(this.pursuitOffset).add(targetVel.clone().multiplyScalar(0.5));
        
        const strafeTarget = interceptPoint.add(new THREE.Vector3(
            Math.sin(this.timer * 4) * 30,
            0,
            Math.cos(this.timer * 4) * 30
        ));
        // Altitude handled in TacticalBattle for air units
        strafeTarget.y = this.mesh.position.y; 
        
        this.moveTowards(strafeTarget, deltaTime, this.speed);

        if (this.timer % 2.0 < 0.1 && distToTarget < 35) {
            if (Math.random() < this.accuracy) {
                this.currentTarget.takeDamage(this.type === 'PARASITE' ? 1 : 2);
            }
        }
    }

    updateWasp(deltaTime, distToTarget) {
        switch (this.state) {
            case 'HOVER':
                const hoverTarget = this.currentTarget.mesh.position.clone().add(this.pursuitOffset).add(new THREE.Vector3(
                    Math.cos(this.timer) * 20,
                    0, 
                    Math.sin(this.timer) * 20
                ));
                hoverTarget.y = this.mesh.position.y;
                this.moveTowards(hoverTarget, deltaTime, this.speed * 0.8);
                if (this.timer > 3 && distToTarget < 45) {
                    this.state = 'DIVE';
                    this.timer = 0;
                }
                break;
            case 'DIVE':
                const diveTarget = this.currentTarget.mesh.position.clone().add(this.pursuitOffset);
                // Wasp dives towards player's Y level
                this.moveTowards(diveTarget, deltaTime, this.speed * 2.2);
                if (distToTarget < 6) {
                    this.state = 'STING';
                    this.timer = 0;
                    if (Math.random() < this.accuracy) {
                        this.currentTarget.takeDamage(4);
                    }
                } else if (this.timer > 2.5) {
                    this.state = 'HOVER';
                    this.timer = 0;
                }
                break;
            case 'STING':
                // Retreat upwards
                const retreatTarget = this.mesh.position.clone().add(new THREE.Vector3(0, 25, 0));
                this.moveTowards(retreatTarget, deltaTime, this.speed * 1.8);
                if (this.timer > 2) {
                    this.state = 'HOVER';
                    this.timer = 0;
                }
                break;
        }
    }

    moveTowards(target, deltaTime, speed) {
        const dir = target.clone().sub(this.mesh.position).normalize();
        
        // --- Slope Movement Penalty ---
        let slopeFactor = 1.0;
        const groundEnemyTypes = ['MANTIS', 'MANTIS_ELITE', 'BEETLE', 'BEETLE_LAVA', 'SCORPION', 'MORTAR', 'STEALTH', 'COCKROACH_SCOUT', 'BROOD_GUARDIAN', 'SIGNAL_STRIDER', 'VENT'];
        if (this.world && groundEnemyTypes.includes(this.type)) {
            // Sample slope in movement direction
            slopeFactor = this.world.getSlopeFactor(this.mesh.position.x, this.mesh.position.z, dir.x, dir.z);
        }

        this.mesh.position.add(dir.multiplyScalar(speed * slopeFactor * deltaTime));
    }

    applyPheromoneBuff() {
        if (!this.isAlive || this.isDying) return;
        this.speed = this.baseSpeed * 1.5;
        this.mesh.material.color.setHex(0xffaa00); // Visual indicator of pheromonal frenzy
        setTimeout(() => {
            if (this.mesh) {
                this.speed = this.baseSpeed;
                this.mesh.material.color.setHex(0xffffff);
            }
        }, 5000);
    }

    takeDamage(amount) {
        if (this.isShielded) {
            this.shieldImpact = true; // Flag for visual feedback in TacticalBattle
            return false; 
        }
        if (this.isVenting) amount *= 1.5; // Vulnerable during thermoregulation pause
        
        const oldHealthPct = this.health / this.maxHealth;
        this.health -= amount;
        const newHealthPct = this.health / this.maxHealth;

        // Visual feedback for hits
        const originalColor = this.mesh.material.color.clone();
        this.mesh.material.color.set(0xff0000); // Flash red
        setTimeout(() => {
            if (this.mesh) this.mesh.material.color.copy(originalColor);
        }, 100);

        // Boss specific: Check for shield phases at 75% and 40%
        if (this.isBoss && !this.isShielded) {
            if ((this.shieldPhaseCount === 0 && newHealthPct <= 0.75) || 
                (this.shieldPhaseCount === 1 && newHealthPct <= 0.40)) {
                this.activateShield();
            }

            // Drop loot on thresholds (every 20% health)
            const threshold = 0.2;
            if (Math.floor(oldHealthPct / threshold) > Math.floor(newHealthPct / threshold)) {
                this.shouldDropLoot = true;
            }
        }

        if (this.health <= 0 && !this.isDying) {
            this.isDying = true;
            this.deathTimer = 0;
            this.warningLine.visible = false;
            audio.playEvent('EXPLOSION', this.mesh.position);
            return true;
        }
        return false;
    }

    activateShield() {
        if (this.isShielded) return;
        this.isShielded = true;
        this.shieldPhaseCount++;
        this.activeVents = []; // Clear old vents before new ones are spawned by TacticalBattle
        
        // Create shield visual
        const shieldGeo = new THREE.SphereGeometry(this.mesh.scale.x * 0.7, 16, 16);
        const shieldMat = new THREE.MeshBasicMaterial({ 
            color: 0x00ffff, 
            transparent: true, 
            opacity: 0.3,
            wireframe: true 
        });
        this.shieldVisual = new THREE.Mesh(shieldGeo, shieldMat);
        this.shieldVisual.position.copy(this.mesh.position);
        this.scene.add(this.shieldVisual);

        // Trigger vent spawning in TacticalBattle
        this.shouldSpawnVents = true; 
    }

    deactivateShield(isTemporary = false) {
        this.isShielded = false;
        if (isTemporary) {
            this.shieldDownTimer = this.shieldDownDuration;
        } else {
            this.shieldDownTimer = 0;
        }
        
        if (this.shieldVisual) {
            this.scene.remove(this.shieldVisual);
            this.shieldVisual = null;
        }
    }

    die() {
        // This is now handled by the reflex timer in updateDying
    }
}
