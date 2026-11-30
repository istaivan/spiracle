import * as THREE from 'three';
import { Player } from './Player.js';
import { Enemy } from './Enemy.js';
import { CONFIG } from './config.js';
import { ThirdPersonCameraController } from './rosie/controls/rosieControls.js';
import { World, Elevator } from './World.js';
import { audio } from './AudioManager.js';
import { ParticleManager } from './Effects.js';
import { Pickup } from './Pickups.js';
import { PLOT_ARC, LORE } from './lore.js';
import { MapSystem } from './MapSystem.js';
import { Ally, FORMATION_MODES, AUTONOMY_LEVELS, ALLY_TYPES } from './Ally.js';
import { EasterEggManager } from './EasterEggManager.js';
import { pickType, pickFormation, formationOffsets, spawnCountFor, REGION_ROSTERS, lastFormationRefusal } from './HmbtRoster.js';
import { HmbtSpatial } from './HmbtSpatial.js';
import { layoutAt } from './SectorDoctrine.js';

function chitinFor(enemy) {
    const boss = !!(enemy && enemy.isBoss);
    const elite = !!(enemy && enemy.isElite);
    const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
    if (poly && typeof poly.chitinReward === 'function') return poly.chitinReward(elite ? 1 : 0, boss ? 1 : 0);
    if (typeof window !== 'undefined' && window.SPIRACLE_KERNEL) return window.SPIRACLE_KERNEL.hmbt_chitin_reward(elite ? 1 : 0, boss ? 1 : 0);
    return boss ? 2500 : elite ? 50 : 10;
}

export class TacticalBattle {
    constructor(gameManager, stage = 1, continueState = null) {
        this.gameManager = gameManager;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 2000);
        this.renderer = gameManager.renderer;
        this.currentStage = stage;

        this.particles = new ParticleManager(this.scene);
        this.setupLights(); 
        
        this.world = new World(this.scene, CONFIG);
        this.world.completedObjectives = continueState ? continueState.objectives : []; 

        this.player = new Player(this.scene, this.camera, this.renderer, this.particles, this.world);
        this.player.battleReference = this; // Set reference for damage comms

        if (continueState) {
            this.player.mesh.position.copy(continueState.position);
            // Restore abilities
            Object.assign(this.player.abilities, continueState.abilities);
            
            this.restoreUpgrades(continueState.upgrades);

            // Full restore for arcade continue
            this.player.health = this.player.maxHealth;
            this.player.shield = this.player.maxShield;
            this.player.armor = this.player.maxArmor;
            this.player.oxygen = 100;
            
            // Set invulnerable immediately for a moment longer than countdown
            this.player.setInvulnerable(5.0); 
            this.isPaused = true; // Pause world during countdown
            this.startContinueCountdown();
        }

        this.cameraController = new ThirdPersonCameraController(this.camera, this.player.mesh, this.renderer.domElement, {
            distance: 12,
            height: 5
        });

        // Connect player controller to the world for slope calculations
        if (this.player && this.player.controller) {
            this.player.controller.world = this.world;
        }

        this.pickups = [];
        this.activeTractorBeams = new Map(); // pickup -> beam object
        this.elevators = [];
        this.setupElevators();

        this.enemies = [];
        this.hmbtSpatial = new HmbtSpatial(80);
        this._spatialFrame = 0;
        this.enemyProjectiles = [];
        this.allies = [];
        this.alliedCommandMode = FORMATION_MODES.DEFENSIVE;
        this.autonomyLevel = 'DIRECT';
        this.chitinSamples = continueState ? continueState.chitin : 0;
        this.totalChitinCollected = continueState ? continueState.chitin : 0;
        this.totalMindControlledEvents = 0;
        this.nextUpgradeThreshold = 100 + (continueState ? (continueState.upgrades.length * 200) : 0);
        this.appliedUpgrades = continueState ? continueState.upgrades : [];
        this.completedObjectives = continueState ? continueState.objectives : [];
        this.waveCount = 0;
        this.isPaused = false;
        this.currentRegionId = '';
        this.guardianCheckpoints = new Set(); // Track distance-based elite spawns
        
        this.waypoints = []; // Active 3D markers

        this.easterEggs = new EasterEggManager(this);

        this.setupEnvironment();
        this.spawnWave();
        
        // Start with an initial ally for immediate tactical presence
        const startPos = this.player.mesh.position.clone().add(new THREE.Vector3(20, 0, 20));
        this.allies.push(new Ally(this.scene, this.player, this.world, startPos, 'SOLDIER', 'STAUNCH', this.particles));

        // Add HUD element for current region
        this.createRegionLabel();
        this.createObjectiveHUD();
        this.createCommandHUD();
        // The opening line — the first thing a new player hears. Delayed a beat
        // so it lands after the drop rather than under it.
        setTimeout(() => this._say('SORTIE_START', {}, 0), 1800);
        this.createThreatHUD();

        // Initialize Map System - Passing 'this' for chitin/cooldown access
        this.mapSystem = new MapSystem(this, this.player, this.world, this.enemies);

        this.createCompassHUD();

        // Keyboard listener for command toggle
        this.keydownHandler = (e) => {
            if (this.isPaused) return; // Prevent interaction when paused or in interstitial menus

            if (e.code === 'KeyC') {
                this.toggleCommandMode();
            }
            if (e.code === 'KeyX') {
                this.toggleAutonomyLevel();
            }
            if (e.code === 'KeyV') {
                this.triggerScan();
            }
            if (e.code === 'KeyR') {
                this.requestReinforcements();
            }
            // --- DEVELOPER CHEATS: F-Keys ---
            if (e.code === 'F4') {
                e.preventDefault();
                this.teleportToBoss();
            }
            if (e.code === 'F6') {
                e.preventDefault();
                this.damageBossCheat();
            }
            if (e.code === 'F7') {
                e.preventDefault();
                this.grantMaxUpgradesCheat();
            }
        };
        window.addEventListener('keydown', this.keydownHandler);

        // Radio UI Listeners
        this.interceptTimer = 30 + Math.random() * 60; // Next intercept in 30-90s

        // Welcome comms
        setTimeout(() => this.triggerRadioComms('START'), 2000);

        // --- Pre-allocated scratch objects (avoid per-frame GC pressure) ---
        this._fwd        = new THREE.Vector3();
        this._lightOff   = new THREE.Vector3();
        this._projStep   = new THREE.Vector3();
        this._bossPos    = new THREE.Vector3();

        // --- Throttle counters for expensive HUD updates (not every frame) ---
        this._hudThrottle         = 0;
        this._objectiveThrottle   = 0;
        this._threatThrottle      = 0;
        this._compassThrottle     = 0;
        this._abilityThrottle     = 0;

        // --- Cached DOM refs (avoid getElementById every frame) ---
        this._domChitin    = null; // populated lazily on first use
        this._domShieldBar = null;
        this._domArmorBar  = null;
        this._domHealthBar = null;
        this._domOxVal     = null;
        this._domStats     = null;
        this._domTracheal  = null;
        this._domObjHud    = null;
        this._domThreatBar = null;
        this._domThreatLbl = null;
        this._domThreatPct = null;
        this._domProfBar   = null;
        this._domProfLbl   = null;
        this._domBossHud   = null;
        this._domBossBar   = null;
        this._domBossName  = null;
        this._domBossStatus= null;
        this._domShieldCont= null;
        this._domBossShield= null;
        this._domAbilityHud= null;

        // --- Pre-build the ally thresholds array ONCE (not every frame) ---
        this._allyThresholds = this._buildAllyThresholds();
    }

    _buildAllyThresholds() {
        const thresholds = [];
        for (let i = 0; i < 32; i++) {
            thresholds.push({
                amount: 500 + (i * 1200),
                type: ALLY_TYPES[i % ALLY_TYPES.length],
                personality: ['STAUNCH', 'MERCENARY', 'HALFEARTED'][i % 3]
            });
        }
        for (let i = 0; i < 32; i++) {
            thresholds.push({
                amount: 40000 + (i * 5000),
                type: ALLY_TYPES[(i + 32) % ALLY_TYPES.length] || ALLY_TYPES[i % ALLY_TYPES.length],
                personality: 'STAUNCH'
            });
        }
        return thresholds;
    }

    _getDom(field, id) {
        if (!this[field]) this[field] = document.getElementById(id);
        return this[field];
    }



    startContinueCountdown() {
        const overlay = document.getElementById('countdown-overlay');
        const text = document.getElementById('countdown-text');
        if (!overlay || !text) return;

        overlay.style.display = 'block';
        let count = 3;
        text.innerText = count;

        const interval = setInterval(() => {
            count--;
            if (count > 0) {
                text.innerText = count;
                audio.playUIClick();
            } else if (count === 0) {
                text.innerText = "ENGAGE";
                text.style.color = "#00ffcc";
                audio.playUIClick();
                this.isPaused = false; // World resumes
            } else {
                overlay.style.display = 'none';
                clearInterval(interval);
            }
        }, 1000);
    }

    triggerScan() {
        if (!this.player) return;
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const range = (poly && typeof poly.vscanRange === 'function')
            ? poly.vscanRange(Math.min(100, 20 + Math.floor((this.chitinSamples || 0) / 500)))
            : 250;
        const scanRadiusSq = range * range;
        const paPlay = typeof window !== 'undefined' && window.SPIRACLE_POLYASSET;
        if (paPlay && typeof paPlay.playOrnament === 'function') paPlay.playOrnament('pulse');
        const playerPos = this.player.mesh.position;
        let foundAny = false;

        // --- Performance Optimization: O(N) loop with squared distance ---
        // We only flash special objectives or objects with drop types to reduce frame stall
        this.world.destructibleObjects.forEach(obj => {
            const worldPos = obj.userData.worldPos;
            const distSq = worldPos.distanceToSquared(playerPos);
            
            if (distSq < scanRadiusSq) {
                obj.userData.scanned = true;
                foundAny = true;
                
                // Visual effect on the cache/objective - LIMITED to prevent stall
                if (this.particles && (obj.userData.isSpecial || obj.userData.dropType)) {
                    this.particles.createMuzzleFlash(worldPos, obj.userData.isSpecial ? 0xffff00 : 0x00ffcc, 1.5);
                }
            }
        });

        if (foundAny) {
            const hasSpecial = this.world.destructibleObjects.some(obj => obj.userData.scanned && obj.userData.isSpecial);
            this.showUpgradeNotification(
                hasSpecial ? "SPECIAL OBJECTIVE LOCALIZED" : "SCAN COMPLETE", 
                hasSpecial ? "High-value tactical target identified. Deploy Engineers for interaction." : "Bio-material caches localized and tagged for demolition."
            );
            this.triggerRadioComms('SCAN');
        } else {
            this.showUpgradeNotification("SCAN NEGATIVE", "No biological anomalies detected in immediate proximity.", true);
        }

        // Visual scan pulse
        if (this.particles) {
            this.particles.createMuzzleFlash(this.player.mesh.position, 0x00ffcc, 5.0);
        }
        
        // Red October Sonar Ping
        audio.playScan();

        // --- NEW: Mark Vents and Pulse Minimap ---
        if (this.mapSystem) {
            this.mapSystem.triggerMinimapScanPulse(playerPos, range, (poly && typeof poly.vscanPulseMs === 'function') ? poly.vscanPulseMs(Math.min(100, 20 + Math.floor((this.chitinSamples || 0) / 500))) / 1000 : 1.5);
        }

        // --- Vent detection: always tag ALL vents when a shielded boss is active ---
        const shieldedBoss = this.enemies.find(e => e.isBoss && e.isAlive && !e.isDying && e.isShielded);
        const ventsSeen = [];
        this.enemies.forEach(enemy => {
            if (enemy.type === 'VENT' && enemy.isAlive) {
                const distSq = enemy.mesh.position.distanceToSquared(playerPos);
                // Always scan all vents when shield is up; otherwise respect radius
                if (shieldedBoss || distSq < scanRadiusSq) {
                    if (!enemy.scanned) {
                        enemy.scanned = true;
                        this._attachVentMarker(enemy);
                    }
                    ventsSeen.push(enemy);
                    if (this.particles) {
                        this.particles.createMuzzleFlash(enemy.mesh.position, 0x00ffff, 2.0);
                    }
                }
            }
        });

        if (ventsSeen.length > 0) {
            this.showUpgradeNotification(
                'COOLING VENTS LOCATED',
                `${ventsSeen.length} METABOLIC VENT${ventsSeen.length > 1 ? 'S' : ''} TAGGED — destroy them to break the shield. Drones auto-targeting.`
            );
            // Force minimap open so player can see vent positions
            if (this.mapSystem && this.mapSystem.showOvermap) {
                this.mapSystem.showOvermap();
                // Auto-close after 4 seconds so it's informative, not disruptive
                setTimeout(() => {
                    if (this.mapSystem && this.mapSystem.hideOvermap) this.mapSystem.hideOvermap();
                }, 4000);
            }
        }

        // Store scanned vent list so drones can access it
        this._scannedVents = this.enemies.filter(e => e.type === 'VENT' && e.isAlive && e.scanned);
        if (this._scannedVents.length) this._say('VENT_TAGGED', {}, 30000);
    }

    // Attach a glowing 3D world-space marker above a scanned vent
    _attachVentMarker(enemy) {
        if (enemy._ventMarker) return; // Already has one

        const group = new THREE.Group();

        // Pulsing cyan ring
        const ringGeo = new THREE.RingGeometry(3, 3.6, 24);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 6;
        group.add(ring);

        // Vertical beam pillar
        const pillarGeo = new THREE.CylinderGeometry(0.15, 0.15, 12, 8, 1, true);
        const pillarMat = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.3,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.y = 6;
        group.add(pillar);

        group.position.copy(enemy.mesh.position);
        this.scene.add(group);

        // Animate the marker each frame via a stored reference
        enemy._ventMarker = group;
        enemy._ventMarkerRing = ring;
        enemy._ventMarkerT = 0;
    }

    requestReinforcements() {
        const now = performance.now() / 1000;
        if (this.lastReinforcementRequest && now - this.lastReinforcementRequest < 10) return; // 10s cooldown
        this.lastReinforcementRequest = now;

        const polySq = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const layCode = (this.currentLayout && this.currentLayout.code) || 0;
        const MAX_ALLIES = (polySq && typeof polySq.squadCap === 'function')
            ? polySq.squadCap(this.waveCount || 1, layCode)
            : 8;
        if (this.allies.filter(a => !a.isTemporary).length >= MAX_ALLIES) {
            this.showUpgradeNotification("REINFORCEMENT LIMIT REACHED", "Tactical saturation achieved. Focus on current unit coordination.", true);
            this._say('SQUAD_CAP_REACHED', {}, 25000);
            return;
        }

        audio.playUIClick();
        
        // 1. Check for Proximity to Boss for Bioscientists
        const activeBoss = this.enemies.find(e => e.isBoss && e.isAlive && e.mesh.position.distanceTo(this.player.mesh.position) < 300);
        const bioscientists = this.allies.filter(a => a.isBioscientist && a.isAlive);

        if (activeBoss && bioscientists.length > 0) {
            bioscientists.forEach(bio => {
                bio.assignedBoss = activeBoss;
                bio.forceHelpPlayer(30.0);
            });
            this.showUpgradeNotification("BIOSCIENTIFIC INTERVENTION", "Bioscientists are calibrating super-weapons for shield penetration.");
            this.triggerRadioComms('OBJECTIVE', "Exterminator, the Bioscientists are on target. Shields won't last much longer.");
        } 
        // 2. Check for Engineers and Scanned Caches/Special Objectives
        else {
            const engineers = this.allies.filter(a => a.isEngineer && a.isAlive);
            const scannedSpecials = this.world.destructibleObjects.filter(obj => obj.userData.scanned && obj.userData.isSpecial && !obj.userData.completed);
            const scannedCaches = this.world.destructibleObjects.filter(obj => obj.userData.scanned && !obj.userData.isSpecial);
            
            if (engineers.length > 0 && (scannedSpecials.length > 0 || scannedCaches.length > 0)) {
                engineers.forEach((eng, idx) => {
                    if (scannedSpecials.length > 0) {
                        eng.assignedSpecialObjective = scannedSpecials[idx % scannedSpecials.length];
                    } else {
                        eng.assignedCache = scannedCaches[idx % scannedCaches.length];
                    }
                    // Force aggressive mode effectively
                    eng.forceHelpPlayer(20.0);
                });
                this.showUpgradeNotification("DEPLOYMENT ASSIGNED", "Engineers moving to high-value tactical targets.");
                this.triggerRadioComms('COMMAND_AGGRESSIVE', "Engineers, focus on those primary objectives! Break them down.");
            } else if (this.allies.length > 0) {
                // Normal help
                this.allies.forEach(ally => {
                    ally.forceHelpPlayer(15.0); 
                });
                this.showUpgradeNotification("SQUAD COHESION: AGGRESSIVE", "Allies are breaking formation to prioritize targets near your position.");
            }
        }

        // 3. Chance to spawn a new unit or be denied
        const success = Math.random() > 0.35; // 65% success rate
        
        if (success) {
            const type = ALLY_TYPES[Math.floor(Math.random() * ALLY_TYPES.length)];
            const personalities = ['STAUNCH', 'HALFEARTED', 'MERCENARY'];
            const personality = personalities[Math.floor(Math.random() * personalities.length)];
            
            const spawnPos = this.player.mesh.position.clone().add(new THREE.Vector3((Math.random()-0.5)*50, 0, (Math.random()-0.5)*50));
            const ally = new Ally(this.scene, this.player, this.world, spawnPos, type, personality, this.particles);
            this.allies.push(ally);
            
            const acceptMessages = [
                "Copy that Exterminator, a fresh unit is dropping in your sector now.",
                "Reinforcements are inbound! We're not letting you fight alone today.",
                "Tactical support unit deployed. Watch your flanks, they're coming in hot!",
                "Roger, Exterminator. Sending a squad to bolster your position."
            ];
            const msg = acceptMessages[Math.floor(Math.random() * acceptMessages.length)];
            this.triggerRadioComms('REINFORCEMENTS', `${ally.name}: ${msg}`, ally.hasCockpit);
            this.showUpgradeNotification("REINFORCEMENTS DEPLOYED", `${ally.name} (${personality} ${type.replace(/_/g, ' ')}) has arrived.`);
        } else {
            const denyMessages = [
                "Request for reinforcements, denied. we have problems ourselves!",
                "Negative, Exterminator. All units are currently engaged in Sector 4.",
                "Sorry pilot, we're spread too thin. You're on your own for now.",
                "Command can't authorize a drop at this time. Sector intelligence is too high."
            ];
            const msg = denyMessages[Math.floor(Math.random() * denyMessages.length)];
            this.triggerRadioComms('COMMAND_DEFENSIVE', msg, false); // No cockpit for denial usually
            this.showUpgradeNotification("REINFORCEMENT REQUEST DENIED", "Command unable to allocate biological resources at this time.", true);
        }
    }

    createObjectiveHUD() {
        const hud = document.createElement('div');
        hud.id = 'objective-hud';
        hud.style.position = 'absolute';
        hud.style.bottom = '420px';
        hud.style.right = '30px';
        hud.style.textAlign = 'right';
        hud.style.color = '#00ffcc';
        hud.style.fontFamily = 'Share Tech Mono';
        hud.style.pointerEvents = 'none';
        document.body.appendChild(hud);
    }

    createCommandHUD() {
        const hud = document.createElement('div');
        hud.id = 'command-hud';
        hud.style.position = 'absolute';
        hud.style.bottom = '115px';
        hud.style.left = '30px'; 
        hud.innerHTML = `
            <div style="font-size: 0.65rem; opacity: 0.6; margin-bottom: 2px;">SQUAD DOCTRINE [X]</div>
            <div id="autonomy-status" style="font-weight: bold; font-size: 0.9rem; color: #ffff00; margin-bottom: 12px; cursor: pointer; pointer-events: auto;">DIRECT</div>
            
            <div style="font-size: 0.65rem; opacity: 0.6; margin-bottom: 5px;">TACTICAL FORMATION [C]</div>
            <div id="formation-controls" style="display: flex; gap: 8px; pointer-events: auto;">
                <div class="formation-btn" id="btn-defensive" data-mode="DEFENSIVE">DEFENSE</div>
                <div class="formation-btn" id="btn-aggressive" data-mode="AGGRESSIVE">OFFENSE</div>
                <div class="formation-btn" id="btn-follow" data-mode="FOLLOW">FOLLOW</div>
            </div>
            <div style="font-size: 0.65rem; opacity: 0.6; margin-top: 10px;">SCAN REGION [V] | REINFORCE [R]</div>
            <div style="font-size: 0.65rem; opacity: 0.6; margin-top: 10px;">CONPLAN VERB</div>
            <div id="conplan-verb" style="font-weight: bold; font-size: 0.85rem; color: #00ffcc;">DEPLOY WIDE</div>
            <div id="conplan-legal" style="font-size: 0.6rem; opacity: 0.7; color: #00ffcc;">open ground &mdash; any formation is legal</div>
            <div id="conplan-refusal" style="font-size: 0.62rem; color: #ff4444; min-height: 0.8rem;"></div>
        `;
        document.body.appendChild(hud);

        // UI Event Listeners
        hud.querySelectorAll('.formation-btn').forEach(btn => {
            btn.onclick = (e) => {
                const mode = e.target.dataset.mode;
                this.setCommandMode(mode);
            };
        });

        document.getElementById('autonomy-status').onclick = () => this.toggleAutonomyLevel();
        
        // Initial sync
        setTimeout(() => this.updateFormationUI(), 100);
    }

    setCommandMode(modeKey) {
        if (!FORMATION_MODES[modeKey]) return;
        this.alliedCommandMode = FORMATION_MODES[modeKey];
        
        this.updateFormationUI();
        
        audio.playUIClick();
        this.showUpgradeNotification("FORMATION UPDATED", `Allied units switching to ${this.alliedCommandMode.name} protocol.`);
        
        const commType = `COMMAND_${this.alliedCommandMode.name}`;
        this.triggerRadioComms(commType);
        this.easterEggs.notifyManualCommand('FORMATION');
    }

    updateFormationUI() {
        document.querySelectorAll('.formation-btn').forEach(btn => {
            if (btn.dataset.mode === this.alliedCommandMode.name) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    toggleCommandMode() {
        const modes = Object.keys(FORMATION_MODES);
        const currentModeName = this.alliedCommandMode.name;
        const currentIndex = modes.indexOf(currentModeName);
        const nextIndex = (currentIndex + 1) % modes.length;
        this.setCommandMode(modes[nextIndex]);
    }

    /**
     * The CONPLAN verb the ground answers to. D holds the legality masks for
     * all 64 archetypes; when it refuses a formation the squad says so here
     * instead of quietly dropping the order.
     */
    /**
     * THE RADIO IS THE BRIEFING. A theatre's HMBTs are UNIDENTIFIED until a
     * signal is broken: one intercept buys the genus, two buy the binomial.
     * AssemblyScript owns the gate; the Go namer waits behind it.
     */
    /**
     * The taxon plate on the V-scan panel: a real Quake SPR decoded in-page.
     * Loaded once, lazily, the first time the scanner opens. The plate only
     * lights when the radio has released naming rights — an unidentified HMBT
     * has no plate, which is the point of the briefing.
     */
    _blitTaxonPlate(intel) {
        const cnv = this._getDom('_domTaxonPlate', 'taxon-plate');
        if (!cnv) return;
        if (!this._taxonPlate && !this._taxonPlatePending) {
            this._taxonPlatePending = true;
            const pa = typeof window !== 'undefined' && window.SPIRACLE_POLYASSET;
            if (pa && typeof pa.loadTaxonPlate === 'function') {
                pa.loadTaxonPlate().then((hit) => {
                    if (hit && hit.ok) this._taxonPlate = hit;
                }).catch(() => {});
            }
        }
        if (!this._taxonPlate) return;
        if (!this._taxonPlateDrawn) {
            const src = this._taxonPlate.canvas || this._taxonPlate.image;
            if (!src) return;
            const ctx = cnv.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, 64, 64);
            ctx.drawImage(src, 0, 0, 64, 64);
            this._taxonPlateDrawn = true;
        }
        cnv.style.opacity = intel >= 2 ? '0.95' : intel === 1 ? '0.45' : '0.12';
    }

    /**
     * Say a line for an EVENT POINT from the Voice Ledger.
     *
     * Per-event cooldowns, because these fire from hot paths — a wave start or
     * a hit can happen many times a second and the radio should stay a radio,
     * not a stream. Returns false if the bank had nothing, so a caller can keep
     * whatever it said before.
     */
    _say(eventName, opts = {}, cooldownMs = 12000) {
        const radio = this.gameManager && this.gameManager.radio;
        if (!radio || typeof radio.speakEvent !== 'function') return false;
        const now = performance.now();
        this._sayAt = this._sayAt || Object.create(null);
        if (this._sessionStart == null) this._sessionStart = now;

        // WARMUP. A player forms their impression of the radio in the first
        // ninety seconds, and almost every event with a long cooldown is a
        // late-game event — bosses, decrypts, belt crossings. Without this the
        // opening minute is nearly silent and the 2,111-line bank reads as the
        // same three lines. For the first 90 s cooldowns run at a third, so the
        // early events (sortie, wave, hurt, pickup, clear) actually rotate.
        const warm = (now - this._sessionStart) < 90000;
        const gate = warm ? Math.max(3500, cooldownMs / 3) : cooldownMs;
        if (this._sayAt[eventName] && now - this._sayAt[eventName] < gate) return false;
        // One radio voice at a time: a queue three deep stops being dialogue.
        if (radio.messageQueue && radio.messageQueue.length > 2) return false;
        const spoke = radio.speakEvent(eventName, opts);
        if (spoke) this._sayAt[eventName] = now;
        return spoke;
    }

    _radioIntelLevel() {
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const n = this._decryptCount | 0;
        if (poly && typeof poly.radioIntelLevel === 'function') return poly.radioIntelLevel(n) | 0;
        return n <= 0 ? 0 : n === 1 ? 1 : 2;
    }

    _redactName(name, intel) {
        const src = String(name || '');
        if (intel >= 2) return src;
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const span = (poly && typeof poly.radioRedactSpan === 'function')
            ? poly.radioRedactSpan(intel | 0, src.length) | 0
            : (intel === 1 ? (src.length / 2) | 0 : src.length);
        if (span <= 0) return src;
        const keep = src.length - span;
        if (keep <= 0) return 'UNIDENTIFIED HMBT';
        return src.slice(0, keep).trimEnd() + ' ' + '▓'.repeat(Math.min(18, span));
    }

    _updateConplanHud(layout, issuedForm) {
        const verbEl = this._getDom('_domVerb', 'conplan-verb');
        if (!verbEl) return;
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const code = (layout && layout.code) | 0;
        const verb = (poly && typeof poly.conplanVerb === 'function')
            ? poly.conplanVerb(code)
            : { name: 'DEPLOY WIDE', hint: 'open ground' };
        const cap = (poly && typeof poly.squadCap === 'function')
            ? poly.squadCap(this.waveCount >>> 0, code) : 8;
        this._squadCap = cap;
        verbEl.innerText = `${verb.name} · ${(layout && layout.id) || 'OPEN_FIELD'} · [R] CAP ${cap}`;
        const legalEl = this._getDom('_domVerbLegal', 'conplan-legal');
        if (legalEl) legalEl.innerText = verb.hint + (issuedForm ? ` — issued ${issuedForm}` : '');
        const refuseEl = this._getDom('_domVerbRefuse', 'conplan-refusal');
        if (refuseEl) {
            const r = (typeof lastFormationRefusal === 'function') ? lastFormationRefusal() : null;
            refuseEl.innerText = r
                ? `ILLEGAL: ${r.form} refused in ${r.layout} — ${r.verb}`
                : '';
            if (r) this._say('FORMATION_ILLEGAL', { form: r.form }, 25000);
            else if (issuedForm) this._say('FORMATION_SET', { form: issuedForm }, 30000);
        }
    }

    createThreatHUD() {
        const hud = document.createElement('div');
        hud.id = 'threat-hud';
        hud.innerHTML = `
            <div style="font-size: 0.7rem; color: #ff4444; opacity: 0.8; letter-spacing: 2px;">SWARM INTELLIGENCE</div>
            <div id="threat-intel-label" style="font-size: 1.0rem; font-weight: bold; color: #ffcc00; margin-top: 2px;">BASIC-HIVE</div>
            <div class="threat-bar-container">
                <div id="threat-bar-fill" class="threat-bar-fill"></div>
            </div>
            <div id="threat-percent" style="font-size: 0.7rem; color: #ff4444; margin-top: 3px; font-family: 'Share Tech Mono';">INTELLIGENCE: 20%</div>
            
            <div style="font-size: 0.7rem; color: #00ffcc; opacity: 0.8; letter-spacing: 2px; margin-top: 15px;">TARGETING PROFICIENCY</div>
            <div id="proficiency-label" style="font-size: 1.0rem; font-weight: bold; color: #00ffcc; margin-top: 2px;">STANDARD (20%)</div>
            <div class="threat-bar-container" style="border-color: #00ffcc;">
                <div id="proficiency-bar-fill" class="threat-bar-fill" style="background: #00ffcc; width: 20%;"></div>
            </div>
        `;
        document.body.appendChild(hud);
    }

    updateCachePointer() {
        const pointer = document.getElementById('cache-pointer');
        if (!pointer) return;

        let closestCache = null;

        // Find nearest scanned cache — use squared distance to avoid sqrt per object
        let minDistSq = Infinity;
        this.world.destructibleObjects.forEach(obj => {
            if (obj.userData.scanned) {
                const dSq = obj.userData.worldPos.distanceToSquared(this.player.mesh.position);
                if (dSq < minDistSq) {
                    minDistSq = dSq;
                    closestCache = obj;
                }
            }
        });
        // Resolve actual distance only once for the winner
        const minDist = closestCache ? Math.sqrt(minDistSq) : Infinity;

        if (closestCache) {
            const cachePos = closestCache.userData.worldPos.clone();
            
            // Call proximity audio logic
            audio.updateProximityBeep(minDist);

            // Project cache position to screen
            const screenPos = cachePos.project(this.camera);
            
            // Check if it's outside the central "immediate view"
            // screenPos x and y are -1 to 1. 0 is center.
            const margin = 0.5; // If it's further than 50% from center, show pointer
            const isOutside = Math.abs(screenPos.x) > margin || Math.abs(screenPos.y) > margin || screenPos.z > 1;

            if (isOutside) {
                pointer.style.display = 'block';
                
                // Calculate 2D direction from center of screen to cache
                // Note: screenPos.z > 1 means it's behind the camera
                let dirX = screenPos.x;
                let dirY = screenPos.y;
                
                if (screenPos.z > 1) {
                    dirX = -dirX;
                    dirY = -dirY;
                }
                
                const angle = Math.atan2(dirX, dirY);
                pointer.style.transform = `translate(-50%, -50%) rotate(${angle}rad)`;
            } else {
                pointer.style.display = 'none';
            }
        } else {
            audio.updateProximityBeep(null);
            pointer.style.display = 'none';
        }
    }

    createCompassHUD() {
        const strip = document.getElementById('compass-strip');
        if (!strip) return;
        
        strip.innerHTML = '';
        
        // Width for 360 degrees. Let's say 2px per degree.
        const widthPerDegree = 2;
        const totalWidth = 360 * widthPerDegree;
        
        // Create 3 segments to handle seamless wrap
        for (let s = -1; s <= 1; s++) {
            const segment = document.createElement('div');
            segment.style.position = 'absolute';
            segment.style.left = `${s * totalWidth}px`;
            segment.style.width = `${totalWidth}px`;
            segment.style.height = '100%';
            segment.style.display = 'flex';
            segment.style.alignItems = 'center';
            
            for (let i = 0; i < 360; i += 15) {
                const tick = document.createElement('div');
                tick.style.position = 'absolute';
                tick.style.left = `${i * widthPerDegree}px`;
                tick.style.width = '2px';
                tick.style.height = i % 45 === 0 ? '15px' : '8px';
                tick.style.backgroundColor = '#ff4444';
                tick.style.opacity = '0.8';
                segment.appendChild(tick);
                
                if (i % 45 === 0) {
                    const label = document.createElement('div');
                    label.style.position = 'absolute';
                    label.style.left = `${i * widthPerDegree}px`;
                    label.style.bottom = '2px';
                    label.style.transform = 'translateX(-50%)';
                    label.style.color = '#ff4444';
                    label.style.fontSize = '12px';
                    label.style.fontWeight = 'bold';
                    label.style.fontFamily = 'Share Tech Mono';
                    
                    let text = i.toString();
                    if (i === 0) text = 'N';
                    if (i === 90) text = 'E';
                    if (i === 180) text = 'S';
                    if (i === 270) text = 'W';
                    
                    label.innerText = text;
                    segment.appendChild(label);
                }
            }
            strip.appendChild(segment);
        }
    }

    updateCompassHUD() {
        const strip = document.getElementById('compass-strip');
        const headingText = document.getElementById('compass-heading-text');
        const proximityAlert = document.getElementById('compass-proximity-alert');
        const container = document.getElementById('compass-container');
        if (!strip || !this.player) return;
        
        // In Three.js, mesh rotation.y = 0 is facing -Z (North).
        let headingRad = -this.player.mesh.rotation.y;
        let headingDeg = headingRad * (180 / Math.PI);
        while (headingDeg < 0) headingDeg += 360;
        while (headingDeg >= 360) headingDeg -= 360;
        
        const widthPerDegree = 2;
        const totalWidth = 360 * widthPerDegree;
        
        const offset = -(headingDeg * widthPerDegree);
        strip.style.transform = `translateX(${offset}px)`;
        
        if (headingText) {
            headingText.innerText = `HEADING: ${Math.floor(headingDeg).toString().padStart(3, '0')}`;
        }

        // --- Distance-based Proximity Warning ---
        // Only search for boss every 4 frames to reduce find() cost at high enemy counts
        if (!this._compassBossCheck) this._compassBossCheck = 0;
        this._compassBossCheck++;
        if (this._compassBossCheck >= 4) {
            this._compassBossCheck = 0;
            this._cachedActiveBoss = this.enemies.find(e =>
                (e.type === 'SIGNAL_STRIDER' || e.type === 'BROOD_GUARDIAN' ||
                 e.type === 'HIVE_ARCHITECT' || e.type === 'SKY_QUEEN') &&
                e.isAlive && !e.isDying
            ) || null;
        }
        const activeBoss = this._cachedActiveBoss;

        if (activeBoss && proximityAlert && container) {
            const dist = activeBoss.mesh.position.distanceTo(this.player.mesh.position);
            const warningRange = 250;
            const criticalRange = 80;

            // Trigger ominous audio beep
            audio.updateBossProximityBeep(dist);

            if (dist < warningRange) {
                proximityAlert.style.display = 'block';
                proximityAlert.innerText = `! ${activeBoss.type.replace('_', ' ')}: ${Math.floor(dist)}M !`;
                
                if (dist < criticalRange) {
                    proximityAlert.classList.add('pulse-fast');
                    proximityAlert.style.color = '#ff0000';
                    container.classList.add('glitch-active');
                    container.style.borderColor = '#ff0000';
                    // Subtle camera shake if boss is very close
                    if (Math.random() < 0.1) this.cameraController.shake(0.2, 0.1);
                } else {
                    proximityAlert.classList.remove('pulse-fast');
                    proximityAlert.classList.add('warning-text');
                    proximityAlert.style.color = '#ffff00';
                    container.classList.remove('glitch-active');
                    container.style.borderColor = '#ff4444';
                }
            } else {
                proximityAlert.style.display = 'none';
                container.classList.remove('glitch-active');
                container.style.borderColor = '#ff4444';
            }
        } else if (proximityAlert) {
            audio.updateBossProximityBeep(null);
            proximityAlert.style.display = 'none';
            if (container) {
                container.classList.remove('glitch-active');
                container.style.borderColor = '#ff4444';
            }
        }
    }

    getCurrentObjective() {
        return PLOT_ARC.find(o => !this.completedObjectives.includes(o.id));
    }

    updateThreatHUD() {
        const bar     = this._getDom('_domThreatBar', 'threat-bar-fill');
        const label   = this._getDom('_domThreatLbl', 'threat-intel-label');
        const percent = this._getDom('_domThreatPct', 'threat-percent');
        const hud     = this._getDom('_domThreatHud', 'threat-hud');
        if (!bar || !label || !percent) return;

        const progression = this.completedObjectives.length;
        const intelligence = Math.min(1.0, 0.2 + (progression * 0.2));
        const intPct = Math.floor(intelligence * 100);

        // Only update DOM if value changed
        if (intPct !== this._lastIntPct) {
            this._lastIntPct = intPct;
            bar.style.width = intPct + '%';
            percent.innerText = `COGNITION: ${intPct}% | AGGRESSION: ${intPct}%`;
        }

        // --- PROFICIENCY UPDATE ---
        const proficiency = Math.min(100, 20 + Math.floor(this.chitinSamples / 500));
        this.player.proficiency = proficiency;
        const profBar   = this._getDom('_domProfBar', 'proficiency-bar-fill');
        const profLabel = this._getDom('_domProfLbl', 'proficiency-label');
        if (profBar && profLabel && proficiency !== this._lastProficiency) {
            this._lastProficiency = proficiency;
            profBar.style.width = proficiency + '%';
            let pText = 'RECRUIT';
            if (proficiency > 80) pText = 'ELITE EXTERMINATOR';
            else if (proficiency > 60) pText = 'VETERAN';
            else if (proficiency > 40) pText = 'QUALIFIED';
            profLabel.innerText = `${pText} (${proficiency}%)`;
        }

        let statusText = 'PRIMITIVE';
        let statusColor = '#ffcc00';

        if (progression >= 4) {
            statusText = 'ADAPTIVE OMNIPOTENCE';
            statusColor = '#ff0000';
            hud.classList.add('threat-glitch');
        } else if (progression >= 3) {
            statusText = 'EVOLVED COORDINATION';
            statusColor = '#ff4444';
        } else if (progression >= 2) {
            statusText = 'TACTICAL SYNCHRONICITY';
            statusColor = '#ff8844';
        } else if (progression >= 1) {
            statusText = 'LEARNING SWARM';
            statusColor = '#ffaa44';
        }

        label.innerText = statusText;
        label.style.color = statusColor;
        hud.style.borderColor = statusColor;
    }

    toggleAutonomyLevel() {
        const levels = Object.keys(AUTONOMY_LEVELS);
        const currentIndex = levels.indexOf(this.autonomyLevel);
        const nextIndex = (currentIndex + 1) % levels.length;
        this.autonomyLevel = levels[nextIndex];
        
        const statusEl = document.getElementById('autonomy-status');
        if (statusEl) {
            statusEl.innerText = this.autonomyLevel;
            statusEl.style.color = AUTONOMY_LEVELS[this.autonomyLevel].color;
        }
        audio.playUIClick();
        this.showUpgradeNotification("SQUAD AUTONOMY SHIFT", AUTONOMY_LEVELS[this.autonomyLevel].desc);
        this.triggerRadioComms('OBJECTIVE', `Allied autonomy level set to ${this.autonomyLevel}.`);
        this.easterEggs.notifyManualCommand('AUTONOMY');
    }

    createRegionLabel() {
        const label = document.createElement('div');
        label.id = 'region-label';
        label.style.position = 'absolute';
        label.style.bottom = '215px';
        label.style.left = '50%';
        label.style.transform = 'translateX(-50%)';
        label.style.color = '#00ffcc';
        label.style.fontFamily = 'monospace';
        label.style.fontSize = '24px';
        label.style.textShadow = '0 0 10px #00ffcc';
        label.style.letterSpacing = '4px';
        label.style.pointerEvents = 'none';
        document.body.appendChild(label);
    }

    setupElevators() {
        // Connect Overworld to Northern Peaks
        this.elevators.push(new Elevator(this.scene, new THREE.Vector3(0, 0, -1450), new THREE.Vector3(0, 150, -1550)));
        // Connect Overworld to Eastern Caverns
        this.elevators.push(new Elevator(this.scene, new THREE.Vector3(1450, 0, 0), new THREE.Vector3(1550, -150, 0)));
        // Connect Overworld to Western Outpost
        this.elevators.push(new Elevator(this.scene, new THREE.Vector3(-1450, 0, 0), new THREE.Vector3(-1550, 80, 0)));
        // Connect Caverns to Hive Nest
        this.elevators.push(new Elevator(this.scene, new THREE.Vector3(3000, -150, 1450), new THREE.Vector3(3000, -300, 1550)));
    }

    setupLights() {
        this.scene.fog = new THREE.FogExp2(0x000505, 0.01);
        
        // Hemisphere light for wholesome natural lighting (sky/ground separation)
        const hemiLight = new THREE.HemisphereLight(0xaaaaee, 0x443322, 1.2);
        this.scene.add(hemiLight);

        const ambient = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(ambient);

        this.directionalLight = new THREE.DirectionalLight(0xffccaa, 2.5);
        this.directionalLight.position.set(50, 200, 50);
        this.directionalLight.castShadow = true;
        // Improve shadow quality for the geologic features
        this.directionalLight.shadow.mapSize.width = 2048;
        this.directionalLight.shadow.mapSize.height = 2048;
        this.directionalLight.shadow.camera.left = -500;
        this.directionalLight.shadow.camera.right = 500;
        this.directionalLight.shadow.camera.top = 500;
        this.directionalLight.shadow.camera.bottom = -500;
        this.scene.add(this.directionalLight);

        this.regionLight = new THREE.PointLight(0x00ffcc, 3, 200);
        this.scene.add(this.regionLight);
    }

    setupEnvironment() {
        const skyGeo = new THREE.SphereGeometry(1000, 32, 32);
        const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, opacity: 0.8 });
        this.skydome = new THREE.Mesh(skyGeo, skyMat);
        this.scene.add(this.skydome);
        this.updateRegionVisuals(this.world.regions[0]);
    }

    /**
     * THE BELT LAW. The Odin cadastre says which of the 72 theatres this region
     * is, and what partial pressure it breathes under. Everything downstream —
     * the millioxygen tick, TRACHEAL STATUS, the cordon stricture, the warp
     * price — takes its number from here, so warping from CITY to a frost
     * tracheal tunnel is a different lung, not a different skybox.
     */
    _applyBeltLaw(region, poly) {
        if (!this.player) return;
        let idx = 31; // the city cell, until the cadastre says otherwise
        if (poly && typeof poly.sectorIndex === 'function' && region && region.bounds) {
            const cx = ((region.bounds.x[0] + region.bounds.x[1]) / 2) | 0;
            const cz = ((region.bounds.z[0] + region.bounds.z[1]) / 2) | 0;
            idx = poly.sectorIndex(cx, cz) | 0;
        }
        const prevBelt = this._beltIndex;
        this.player.theatreIndex = idx;
        this._theatreIndex = idx;
        this._beltO2 = (poly && typeof poly.theatreO2x100 === 'function') ? poly.theatreO2x100(idx) : 100;
        this._beltDrain = (poly && typeof poly.beltDrainX100 === 'function') ? poly.beltDrainX100(idx) : 100;
        this._beltIndex = (poly && typeof poly.theatreBelt === 'function') ? poly.theatreBelt(idx) : 3;
        this._beltName = (poly && typeof poly.beltName === 'function') ? poly.beltName(idx) : 'CORDON BELT';
        this._beltNeedsRecycler = (poly && typeof poly.beltNeedsRecycler === 'function')
            ? poly.beltNeedsRecycler(idx) : 0;
        this.player.beltDrainX100 = this._beltDrain;
        if (this.mapSystem && typeof this.mapSystem.refreshCordon === 'function') {
            this.mapSystem.refreshCordon();
        }
        if (prevBelt !== undefined && prevBelt !== this._beltIndex) {
            const law = (poly && typeof poly.beltLaw === 'function') ? poly.beltLaw(idx) : '';
            this.showUpgradeNotification(
                `${this._beltName} — O2 LAW ${this._beltO2}`,
                `${law}. Suit drain x${(this._beltDrain / 100).toFixed(2)}.` +
                (this._beltNeedsRecycler ? ' RECYCLER BELT: cordon authority is restricted.' : '')
            );
            const radio = this.gameManager && this.gameManager.radio;
            if (radio && typeof radio._pushTape === 'function') {
                radio._pushTape('CADASTRE', `${this._beltName} — partial pressure ${this._beltO2}%`);
            }
            this._say('BELT_ENTER', {}, 4000);
            if (this._beltNeedsRecycler) this._say('BELT_THIN_WARNING', {}, 30000);
        }
    }

    updateRegionVisuals(region) {
        if (this.currentRegionId === region.id) return;
        this.currentRegionId = region.id;
        if (this.player) {
            const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
            this.player.themeCode = (poly && typeof poly.themeCode === 'function')
                ? poly.themeCode(region.theme)
                : 0;
            this._applyBeltLaw(region, poly);
        }
        const textureLoader = new THREE.TextureLoader();
        this.skydome.material.map = textureLoader.load(region.bg);
        this.skydome.material.needsUpdate = true;
        this.scene.fog.color.setHex(region.fogColor);
        this.scene.fog.density = region.fogDensity;
        
        // --- Audio Region Transition ---
        audio.updateRegionEffects(region.id);

        const label = document.getElementById('region-label');
        if (label) {
            label.innerText = `[ SECTOR: ${region.id} ]`;
            label.style.opacity = '1';
            setTimeout(() => { label.style.opacity = '0.5'; }, 2000);
        }
    }

    spawnWave() {
        this.waveCount++;
        this._say('WAVE_START', {}, 28000);
        const currentRegion = this.world.getRegionAt(this.player.mesh.position);
        
        // v4.00 FLAGSHIP: HmbtRoster + layout-aware formations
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
        this._updateConplanHud(lay, formName);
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
    }

    updateAllies(deltaTime) {
        // --- Battlefield Frontline Logic ---
        // As player approaches boss, spawn temporary "distraction" allies and enemies in the distance
        const MAX_TOTAL_ALLIES = 15;
        if (this.allies.length < MAX_TOTAL_ALLIES && this.bossIntensityFactor > 0.3 && Math.random() < 0.01) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 120 + Math.random() * 80;
            const spawnPos = this.player.mesh.position.clone().add(new THREE.Vector3(Math.cos(angle)*dist, 0, Math.sin(angle)*dist));
            
            // Spawn a temporary frontline ally
            const frontAlly = new Ally(this.scene, this.player, this.world, spawnPos, 'SOLDIER', 'STAUNCH', this.particles);
            frontAlly.maxHealth = 50; // Weaker frontline soldiers
            frontAlly.health = 50;
            frontAlly.isTemporary = true;
            this.allies.push(frontAlly);
            
            // Spawn a cluster of enemies for them to fight
            for (let i = 0; i < 3; i++) {
                const eOffset = new THREE.Vector3((Math.random()-0.5)*20, 0, (Math.random()-0.5)*20);
                const enemy = new Enemy(this.scene, this.player, this.world, spawnPos.clone().add(eOffset), 'SWARMER', this.completedObjectives.length);
                this.enemies.push(enemy);
            }
        }

        // Use pre-built thresholds array (not rebuilt every frame).
        // Track which thresholds have already been triggered with a Set
        // to avoid the O(N²) filter that ran every frame previously.
        if (!this._triggeredThresholds) this._triggeredThresholds = new Set();
        for (const t of this._allyThresholds) {
            if (this.chitinSamples >= t.amount && !this._triggeredThresholds.has(t.amount + t.type + t.personality)) {
                this._triggeredThresholds.add(t.amount + t.type + t.personality);
                const spawnPos = this.player.mesh.position.clone().add(
                    new THREE.Vector3((Math.random()-0.5)*20, 0, (Math.random()-0.5)*20)
                );
                const ally = new Ally(this.scene, this.player, this.world, spawnPos, t.type, t.personality, this.particles);
                this.allies.push(ally);
                this.showUpgradeNotification("REINFORCEMENTS ARRIVED", `FORTUNES OF WAR: A ${t.personality} ${t.type.replace(/_/g, ' ')} unit has joined the engagement.`);
                this.triggerRadioComms('REINFORCEMENTS', null, ally.hasCockpit);
            }
        }

        const globalProficiency = this.player.proficiency || 20;

        for (let i = this.allies.length - 1; i >= 0; i--) {
            const ally = this.allies[i];
            ally.update(deltaTime, this.enemies, this.allies, this.alliedCommandMode, this.autonomyLevel, globalProficiency);
            if (!ally.isAlive || (ally.isTemporary && ally.mesh.position.distanceTo(this.player.mesh.position) > 250)) {
                this.allies.splice(i, 1);
                ally.die();
                continue;
            }

            // Mercenaries gain loyalty as chitin grows
            if (ally.personality.name === 'MERCENARY') {
                ally.loyalty = Math.min(1.0, 0.5 + (this.chitinSamples / 20000));
            }

            ally.projectiles.forEach((p, pIdx) => {
                if (p.isHostile) {
                    // Allied projectile attacking player (Mind Control)
                    if (p.mesh.position.distanceTo(this.player.mesh.position) < 5) {
                        this.player.takeDamage(p.damage);
                        this._say(this.player.health / this.player.maxHealth < 0.25
                            ? 'PLAYER_CRITICAL' : 'PLAYER_HURT', {}, 24000);
                        this.scene.remove(p.mesh);
                        ally.projectiles.splice(pIdx, 1);
                        audio.playHit();
                    }
                } else {
                    // 1. Check for Assigned Cache/Objective hits (Engineers)
                    const targetObj = p.targetSpecial || p.targetCache;
                    if (targetObj && targetObj.parent) {
                        if (p.mesh.position.distanceTo(targetObj.userData.worldPos) < targetObj.userData.radius) {
                            audio.playHit();
                            targetObj.userData.health -= p.damage;
                            this.particles.createDebris(p.mesh.position, targetObj.material.color, 8, 1.2);
                            
                            // Visual feedback for interaction
                            if (targetObj.userData.isSpecial) {
                                targetObj.material.emissiveIntensity = 2.0;
                                setTimeout(() => { if(targetObj.parent) targetObj.material.emissiveIntensity = 0.5; }, 100);
                            } else {
                                targetObj.scale.multiplyScalar(0.9);
                            }
                            
                            if (targetObj.userData.health <= 0) {
                                if (targetObj.userData.isSpecial) {
                                    this.completeSpecialObjective(targetObj);
                                } else {
                                    this.particles.createExplosion(targetObj.userData.worldPos, targetObj.material.color, 3.0);
                                    if (targetObj.userData.dropType) {
                                        this.pickups.push(new Pickup(this.scene, targetObj.userData.worldPos.clone(), targetObj.userData.dropType));
                                    } else if (Math.random() < 0.2) {
                                        this.pickups.push(new Pickup(this.scene, targetObj.userData.worldPos.clone()));
                                    }
                                }
                                const k = this.world.destructibleObjects.indexOf(targetObj);
                                if (k !== -1) {
                                    this.scene.remove(targetObj);
                                    this.world.destructibleObjects.splice(k, 1);
                                }
                            }
                            this.scene.remove(p.mesh);
                            ally.projectiles.splice(pIdx, 1);
                            return;
                        }
                    }

                    // 2. Check for Enemy hits
                    this.enemies.forEach(enemy => {
                        if (!enemy.isAlive || enemy.isDying) return;
                        if (p.mesh.position.distanceTo(enemy.mesh.position) < (p.isRocket || p.isPlasma ? 8 : 5)) {
                            let damage = p.damage;
                            
                            // Vent vulnerability check — AssemblyScript owns the multiplier
                            if (enemy.type === 'VENT') {
                                const polyV = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
                                const ventMult = (polyV && typeof polyV.vscanVentMult === 'function')
                                    ? polyV.vscanVentMult(enemy.scanned ? 1 : 0) / 100
                                    : (enemy.scanned ? 4.0 : 1.0);
                                if (enemy.scanned) {
                                    if (enemy.health - damage <= 0) this._say('VENT_DESTROYED', {}, 12000);
                                    damage *= ventMult; // scanned vents are very weak
                                } else {
                                    damage *= 0.1; // unscanned vents are heavily armored
                                    if (Math.random() < 0.05) this.showUpgradeNotification("VENTS ARMORED", "Target the cooling vents and SCAN [V] to reveal metabolic weaknesses.", true);
                                }
                            }
                            
                            if (p.isRocket) {
                                this.particles.createExplosion(p.mesh.position, p.bulletColor, 4.0);
                                // Splash damage logic for rockets
                                this.enemies.forEach(nearEnemy => {
                                    if (nearEnemy.isAlive && !nearEnemy.isDying && nearEnemy.mesh.position.distanceTo(p.mesh.position) < 12) {
                                        nearEnemy.takeDamage(damage * 0.5);
                                    }
                                });
                            }
                            
                            // Bioscientist Shield Breaker Logic
                            if (p.isShieldBreaker && enemy.isShielded) {
                                // Direct damage to shield vents
                                if (enemy.activeVents.length > 0) {
                                    const vent = enemy.activeVents[Math.floor(Math.random() * enemy.activeVents.length)];
                                    vent.takeDamage(damage * 3);
                                    if (this.particles.createSuperWeaponImpact) {
                                        this.particles.createSuperWeaponImpact(vent.mesh.position, p.weaponType, p.bulletColor);
                                    } else {
                                        this.particles.createMuzzleFlash(vent.mesh.position, p.mesh.material.color, 2.0);
                                    }
                                }
                                damage *= 0.1; // Reduced direct boss damage while shielded
                            }

                            if (enemy.takeDamage(damage)) {
                                const bonus = chitinFor(enemy);
                                this.chitinSamples += bonus;
                                this.totalChitinCollected += bonus;
                                if (enemy.isBoss) {
                                    this.showUpgradeNotification("BOSS TERMINATED", `Massive bio-material recovery confirmed. +${bonus} Chitin.`);
                                    if (this.particles.createSuperWeaponImpact && p.isShieldBreaker) {
                                        this.particles.createSuperWeaponImpact(enemy.mesh.position, p.weaponType, p.bulletColor);
                                    }
                                }
                                this.updateChitinUI();
                                if (!p.isShieldBreaker) this.particles.createExplosion(enemy.mesh.position, 0x00ff00, 2.0);
                            }
                            this.scene.remove(p.mesh);
                            ally.projectiles.splice(pIdx, 1);
                            audio.playHit();
                        }
                    });
                }
            });
        }
    }

    updateChitinUI() {
        const chitinEl = this._getDom('_domChitin', 'chitin-count');
        if (chitinEl) chitinEl.innerText = this.chitinSamples;
    }

    processPickup(pickup) {
        let isRedundant = false;
        const typeId = pickup.typeId;
        
        // Match specific types from PICKUP_TYPES in Pickups.js
        if (typeId.startsWith('HEALTH') && this.player.health >= this.player.maxHealth) isRedundant = true;
        if (typeId.startsWith('ARMOR') && this.player.armor >= this.player.maxArmor) isRedundant = true;
        if (typeId.startsWith('SHIELD') && this.player.shield >= this.player.maxShield) isRedundant = true;

        if (isRedundant && this.allies.length > 0) {
            this.allies.forEach(a => a.applyRedundantPickup(typeId.split('_')[0]));
            this.showUpgradeNotification("REDUNDANT RESOURCE FILTERED", "Excess biological material transferred to tactical allies.");
            return true; // Handled here
        }
        
        // Special currency handling
        if (typeId.startsWith('CHITIN')) {
            const currentChitin = this.chitinSamples;
            pickup.config.effect(this.player);
            const bonus = this.player.chitinBonus || 0;
            const polyH = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
            const glands = (this.player.heatSink || 0) + (this.player.acidBlood || 0);
            const mult = (polyH && typeof polyH.glandMultX100 === 'function')
                ? polyH.glandMultX100(glands)
                : 100;
            if (polyH && typeof polyH.harvestTotal === 'function') {
                this.chitinSamples = polyH.harvestTotal(currentChitin, bonus, mult);
            } else {
                this.chitinSamples += bonus;
            }
            this.player.chitinBonus = 0;
            this.updateChitinUI();
            const paPlay = typeof window !== 'undefined' && window.SPIRACLE_POLYASSET;
            if (paPlay && typeof paPlay.playOrnament === 'function') paPlay.playOrnament('sting');
            return false; // Let the pickup show its own notification
        }

        return false; // Let default logic handle it
    }

    spawnEnemyProjectile(enemy, type) {
        let pColor = enemy.bulletColor || 0xff3300;
        let pSize = enemy.bulletSize || 0.8;
        
        if (type === 'PHEROMONE') { pColor = 0xff00ff; pSize = 1.5; }
        if (type === 'WEB') { pColor = 0xffff00; pSize = 1.2; }
        if (type === 'MORTAR') { pColor = 0x00ff00; pSize = 1.5; }

        const geo = new THREE.SphereGeometry(pSize, 8, 8);
        const mat = new THREE.MeshBasicMaterial({ 
            color: pColor,
            transparent: true,
            opacity: 0.8
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(enemy.mesh.position);
        // Offset starting position upward for ground units
        if (['MANTIS', 'BEETLE', 'SCORPION', 'MORTAR', 'STEALTH', 'COCKROACH_SCOUT'].includes(enemy.type)) {
            mesh.position.y += 4;
        }

        this.scene.add(mesh);

        // Muzzle flash for enemy projectile
        this.particles.createMuzzleFlash(mesh.position, pColor, 1.5);

        let target;
        if (type === 'PHEROMONE' && this.allies.length > 0) {
            // Target a random ally
            const ally = this.allies[Math.floor(Math.random() * this.allies.length)];
            target = ally.mesh.position.clone().add(new THREE.Vector3(0, 2, 0));
        } else {
            target = this.player.mesh.position.clone().add(new THREE.Vector3(0, 2, 0));
        }

        const velocity = target.sub(mesh.position).normalize().multiplyScalar(type === 'MORTAR' || type === 'PHEROMONE' ? 40 : 70);
        
        this.enemyProjectiles.push({
            mesh,
            velocity,
            type,
            timer: 0,
            maxLife: 5.0
        });

        this.particles.createDebris(mesh.position, mat.color, 5, 0.5);
    }

    addWaypoint(position, color = 0x00ffcc, duration = 15.0) {
        if (this.particles) {
            const wpEffect = this.particles.createWaypoint(position, color);
            this.waypoints.push({
                effect: wpEffect,
                life: duration,
                maxLife: duration
            });
            audio.playUIClick();
        }
    }

    update(deltaTime) {
        this._spatialFrame = (this._spatialFrame || 0) + 1;
        if (this.hmbtSpatial && (this._spatialFrame % 2 === 0)) {
            this.hmbtSpatial.rebuild(this.enemies);
        }
        const cameraRotation = this.cameraController.update();
        if (this.isPaused) {
            this.player.update(deltaTime, cameraRotation, [], true); // isLocked = true
            return;
        }

        // --- Update Audio Listener for 3D Spatialization ---
        // Reuse scratch vector — no allocation per frame
        this._fwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
        audio.updateListener(this.player.mesh.position, this._fwd);

        // --- Keep scanned-vent list current (remove dead vents) ---
        if (this._scannedVents && this._scannedVents.length > 0) {
            this._scannedVents = this._scannedVents.filter(v => v.isAlive);
        }

        // --- Update Waypoints ---
        for (let i = this.waypoints.length - 1; i >= 0; i--) {
            const wp = this.waypoints[i];
            wp.life -= deltaTime;
            wp.effect.update(deltaTime);
            if (wp.life <= 0) {
                wp.effect.remove();
                this.waypoints.splice(i, 1);
            }
        }

        if (this.interceptTimer !== undefined) {
            this.interceptTimer -= deltaTime;
            if (this.interceptTimer <= 0) {
                this.gameManager.radio.queueMessage('SWARM', '', true); // True for intercept
                this.interceptTimer = 60 + Math.random() * 120; // 1-3 mins between intercepts
            }
        }

        // Random Civilian SOS / World Comms
        if (Math.random() < 0.0005) {
            this.triggerRadioComms('NEUTRAL');
        }

        this.easterEggs.update(deltaTime);
        
        // Update enemy projectiles
        for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
            const p = this.enemyProjectiles[i];
            this._projStep.copy(p.velocity).multiplyScalar(deltaTime);
            p.mesh.position.add(this._projStep);
            
            if (p.type === 'MORTAR' || p.type === 'PHEROMONE') {
                p.velocity.y -= 30 * deltaTime;
            }

            p.timer += deltaTime;
            
            // Check collision with Allies for PHEROMONE
            if (p.type === 'PHEROMONE') {
                for (let ally of this.allies) {
                    if (p.mesh.position.distanceTo(ally.mesh.position) < 6) {
                        if (ally.applyMindControl(5.0)) {
                            this.totalMindControlledEvents++;
                            this.showUpgradeNotification("ALLIED UNIT COMPROMISED", "Warning: Pheromonal hijacking detected. An ally has turned hostile!");
                            this.triggerRadioComms('DAMAGE_CRITICAL');
                        }
                        this.scene.remove(p.mesh);
                        this.enemyProjectiles.splice(i, 1);
                        return; // Break out of this projectile update
                    }
                }
            }

            const distToPlayer = p.mesh.position.distanceTo(this.player.mesh.position);
            if (distToPlayer < 4) {
                if (p.type === 'MORTAR') {
                    this.player.takeDamage(15);
                    this.particles.createExplosion(p.mesh.position, 0x00ff00, 3.0);
                } else {
                    this.player.takeDamage(5);
                    // Slow effect for WEB
                    if (p.type === 'WEB') {
                        const originalSpeed = this.player.controller.moveSpeed;
                        this.player.controller.moveSpeed *= 0.4;
                        setTimeout(() => {
                            if (this.player.controller) this.player.controller.moveSpeed = originalSpeed;
                        }, 2500);
                    }
                }
                this.scene.remove(p.mesh);
                this.enemyProjectiles.splice(i, 1);
                continue;
            }

            // --- Ally Hit Detection ---
            for (let ally of this.allies) {
                if (!ally.isAlive) continue;
                if (p.mesh.position.distanceTo(ally.mesh.position) < 5) {
                    const damage = p.type === 'MORTAR' ? 30 : 10;
                    ally.takeDamage(damage);
                    if (p.type === 'MORTAR') this.particles.createExplosion(p.mesh.position, 0x00ff00, 2.0);
                    this.scene.remove(p.mesh);
                    this.enemyProjectiles.splice(i, 1);
                    return; // Break out of this projectile update
                }
            }

            if (p.timer > p.maxLife || p.mesh.position.y < -10) {
                this.scene.remove(p.mesh);
                this.enemyProjectiles.splice(i, 1);
            }
        }

        // Share scanned vent list with drones for priority targeting
        this.player._battleScannedVents = this._scannedVents || [];
        this.player._battleShieldedBoss = this.enemies.find(
            e => e.isBoss && e.isAlive && !e.isDying && e.isShielded
        ) || null;
        this.player.update(deltaTime, cameraRotation, this.enemies);
        
        // --- Pheromone Scan Integration ---
        const isScanning = this.player.abilities.SCAN.active;
        this.particles.update(deltaTime, isScanning);

        // Update Scan HUD
        if (isScanning) {
            document.body.classList.add('scan-active');
            
            // Genetic Variance Detection: Scan the nearest enemy within a certain range
            let nearestEnemy = null;
            let minDist = 60; // Max scan distance for genetic variance
            
            this.enemies.forEach(enemy => {
                if (!enemy.isAlive) return;
                const dist = this.player.mesh.position.distanceTo(enemy.mesh.position);
                if (dist < minDist) {
                    minDist = dist;
                    nearestEnemy = enemy;
                }
            });

            const nameEl = document.getElementById('mutation-name');
            const detailEl = document.getElementById('mutation-details');
            if (nearestEnemy) {
                const intel = this._radioIntelLevel();
                this._blitTaxonPlate(intel);
                nameEl.innerText = this._redactName(nearestEnemy.mutation, intel);
                detailEl.innerText = intel >= 2
                    ? `TYPE: ${nearestEnemy.type} | METABOLISM: ${nearestEnemy.isBoss ? 'HYPER' : 'ACCELERATED'}`
                    : intel === 1
                        ? `TYPE: ${nearestEnemy.type} | METABOLISM: [ENCRYPTED — INTERCEPT AGAIN]`
                        : `TYPE: UNIDENTIFIED HMBT | DECRYPT A SIGNAL TO NAME IT`;
            } else {
                nameEl.innerText = "--- ANALYZING ---";
                detailEl.innerText = "SCANNING CHITIN DENSITY...";
            }
        } else {
            document.body.classList.remove('scan-active');
        }
        
        // --- Throttled HUD updates ---
        // Cache pointer and compass: every frame (movement-dependent)
        this.updateCachePointer();
        this.updateCompassHUD();

        // Objectives: every 6 frames (~10 Hz at 60fps) — distance text
        this._objectiveThrottle = (this._objectiveThrottle + 1) % 6;
        if (this._objectiveThrottle === 0) this.updateObjectives();

        // Threat / proficiency: every 12 frames (~5 Hz) — slowly changing
        this._threatThrottle = (this._threatThrottle + 1) % 12;
        if (this._threatThrottle === 0) this.updateThreatHUD();

        // Ability HUD: every 4 frames (~15 Hz) — cooldown bars
        this._abilityThrottle = (this._abilityThrottle + 1) % 4;
        if (this._abilityThrottle === 0) this.updateAbilityHUD();

        // Boss HUD: every 3 frames (~20 Hz) — health bars
        this._hudThrottle = (this._hudThrottle + 1) % 3;
        if (this._hudThrottle === 0) this.updateBossHUD();

        this.mapSystem.update();
        this.updateAllies(deltaTime);
        this.updateSuitBreachEffects();

        this.world.destructibleObjects.forEach(obj => {
            if (obj.userData.isNarrativeLog && !obj.userData.isPlayed) {
                const distSq = this.player.mesh.position.distanceToSquared(obj.userData.worldPos);
                
                // --- HUD Signal Jitter (only within 40 units) ---
                if (distSq < 1600) {
                    const dist = Math.sqrt(distSq);
                    const jitter = Math.max(0, 1.0 - (dist / 40));
                    const uiContainer = document.getElementById('ui-container');
                    if (uiContainer) {
                        const amount = jitter * 3;
                        uiContainer.style.transform = `translate(${(Math.random()-0.5)*amount}px, ${(Math.random()-0.5)*amount}px)`;
                        
                        // Faint static effect on compass
                        const compass = document.getElementById('compass-container');
                        if (compass && Math.random() < jitter * 0.2) {
                            compass.classList.add('glitch-active');
                            setTimeout(() => compass.classList.remove('glitch-active'), 50);
                        }
                    }
                    
                    // Proximity audio beep for logs
                    if (Math.random() < jitter * 0.1) audio.playUIClick();
                }

                if (distSq < 225) { // 15^2 = 225
                    obj.userData.isPlayed = true;
                    const log = obj.userData.logData;
                    this.gameManager.radio.queueMessage(log.faction, log.text, false, log.emotion);
                    this.showUpgradeNotification("FAILURE LOG RECOVERED", log.title);
                    this.chitinSamples += 500; // Reward for finding logs
                    this.updateChitinUI();
                    
                    // Visual feedback: make the icon green or turn it off
                    obj.children.forEach(c => {
                        if (c.isMesh) c.material.color.set(0x00ff00);
                        if (c.isPointLight) c.color.set(0x00ff00);
                    });
                }
            }
        });

        const weaponTip = new THREE.Vector3();
        this.player.weapon.getWorldPosition(weaponTip);

        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const pickup = this.pickups[i];
            pickup.update(deltaTime, this.player, this); // Pass 'this' (battle)
            if (pickup.isTractored) {
                if (!this.activeTractorBeams.has(pickup)) {
                    this.activeTractorBeams.set(pickup, this.particles.createTractorBeam(weaponTip, pickup.mesh.position, pickup.config.color));
                }
                const beam = this.activeTractorBeams.get(pickup);
                beam.update(weaponTip, pickup.mesh.position);
            } else if (this.activeTractorBeams.has(pickup)) {
                this.activeTractorBeams.get(pickup).remove();
                this.activeTractorBeams.delete(pickup);
            }
            if (pickup.isCollected) {
                if (this.activeTractorBeams.has(pickup)) {
                    this.activeTractorBeams.get(pickup).remove();
                    this.activeTractorBeams.delete(pickup);
                }
                //processPickup was called inside collect
                this.pickups.splice(i, 1);
            }
        }

        this.skydome.position.copy(this.player.mesh.position);
        const currentRegion = this.world.update(this.player.mesh.position);
        this.updateRegionVisuals(currentRegion);
        
        this.elevators.forEach(e => e.update(deltaTime, this.player));
        
        // --- Light Maintenance ---
        this._lightOff.set(0, 15, 0);
        this.regionLight.position.copy(this.player.mesh.position).add(this._lightOff);
        if (this.directionalLight) {
            this._lightOff.set(50, 200, 50);
            this.directionalLight.position.copy(this.player.mesh.position).add(this._lightOff);
            this.directionalLight.target.position.copy(this.player.mesh.position);
            this.directionalLight.target.updateMatrixWorld();
        }
        
        if (currentRegion.id === 'HIVE_NEST') {
            const pulse = 1.0 + Math.sin(performance.now() * 0.005) * 0.5;
            this.regionLight.intensity = 2.0 * pulse;
            this.regionLight.color.setHex(0xff0000);
        } else {
            this.regionLight.intensity = 2.0;
            this.regionLight.color.setHex(0x00ffcc);
        }

        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];
            enemy.update(deltaTime, this.allies);

            // --- Pheromone Trail Dropping ---
            if (enemy.shouldDropPheromone) {
                enemy.shouldDropPheromone = false;
                const pColor = enemy.isBoss ? 0xff0000 : 0xff00ff;
                this.particles.createPheromoneNode(enemy.mesh.position, pColor);
            }

            if (enemy.shouldSpawnGnats) {
                enemy.shouldSpawnGnats = false;
                const spawnPos = enemy.mesh.position.clone();
                for (let s = 0; s < 3; s++) {
                    const sOffset = new THREE.Vector3((Math.random()-0.5)*5, 0, (Math.random()-0.5)*5);
                    const gnat = new Enemy(this.scene, this.player, this.world, spawnPos.clone().add(sOffset), 'GNAT_SWARM', this.completedObjectives.length);
                    this.enemies.push(gnat);
                }
            }

            if (enemy.shouldFireMortar) {
                enemy.shouldFireMortar = false;
                if (enemy.shouldFirePheromone && this.allies.length > 0) {
                    this.spawnEnemyProjectile(enemy, 'PHEROMONE');
                } else {
                    this.spawnEnemyProjectile(enemy, 'MORTAR');
                }
            }
            if (enemy.shouldFireWeb) {
                enemy.shouldFireWeb = false;
                this.spawnEnemyProjectile(enemy, 'WEB');
            }

            if (!enemy.isAlive) {
                // Clean up world-space vent marker if present
                if (enemy._ventMarker) {
                    this.scene.remove(enemy._ventMarker);
                    enemy._ventMarker = null;
                    enemy._ventMarkerRing = null;
                }
                this.enemies.splice(i, 1);
                continue;
            }

            // Animate vent marker if present
            if (enemy._ventMarker && enemy._ventMarkerRing) {
                enemy._ventMarkerT = (enemy._ventMarkerT || 0) + 0.05;
                const pulse = 0.6 + Math.sin(enemy._ventMarkerT * 3) * 0.4;
                enemy._ventMarkerRing.material.opacity = pulse;
                enemy._ventMarkerRing.scale.setScalar(1 + Math.sin(enemy._ventMarkerT * 2) * 0.08);
                enemy._ventMarker.position.copy(enemy.mesh.position);
            }
            if (!enemy.isDying) {
                for (let j = this.player.projectiles.length - 1; j >= 0; j--) {
                    const p = this.player.projectiles[j];
                    const hitDist = (p.isRocket || p.isPlasma) ? (enemy.mesh.scale.x * 0.8) : (enemy.mesh.scale.x * 0.5);
                    // Use squared distance to avoid sqrt in the hot collision path
                    if (p.mesh.position.distanceToSquared(enemy.mesh.position) < hitDist * hitDist) { 
                        audio.playHit();
                        this.particles.createDebris(p.mesh.position, 0x00ff00, 5, 0.8);
                        let damage = 25;

                        // Vent vulnerability check
                        if (enemy.type === 'VENT') {
                            if (enemy.scanned) {
                                damage *= 5.0; // Scanned vents are very weak
                                // Extra multiplier for drone vent-targeted shots
                                if (p.isVentShot) damage *= 2.5;
                            } else {
                                damage *= 0.1; // Unscanned vents are heavily armored
                                if (Math.random() < 0.02) this.showUpgradeNotification("VENTS ARMORED", "Vents are reinforced. SCAN [V] to identify metabolic weak points.", true);
                            }
                        }

                        if (p.isRocket) {
                            this.particles.createExplosion(p.mesh.position, p.mesh.material.color, 5.0);
                            damage = 60;
                            // Splash damage for player rockets
                            this.enemies.forEach(nearEnemy => {
                                if (nearEnemy !== enemy && nearEnemy.isAlive && !nearEnemy.isDying && nearEnemy.mesh.position.distanceTo(p.mesh.position) < 15) {
                                    nearEnemy.takeDamage(damage * 0.4);
                                }
                            });
                        }
                        if (p.isPlasma) damage = 45;

                        if (p.type === 'THERMOBARIC' && (enemy.type === 'MANTIS' || enemy.type === 'BEETLE')) damage *= 3.0;
                        else if (p.type === 'PYRETHROID' && (enemy.type === 'DRAGONFLY' || enemy.type === 'PARASITE')) damage *= 3.0;

                        if (enemy.takeDamage(damage)) {
                            const bonus = chitinFor(enemy);
                            this.chitinSamples += bonus;
                            this.totalChitinCollected += bonus;
                            if (enemy.isBoss) {
                                this.showUpgradeNotification("BOSS TERMINATED", `Massive bio-material recovery confirmed. +${bonus} Chitin.`);
                            } else {
                                /* non-boss harvest already applied */
                            }
                            this.updateChitinUI();
                            this.particles.createExplosion(enemy.mesh.position, 0x00ff00, enemy.isBoss ? 8.0 : 2.0);
                            const dropCount = enemy.isBoss ? 15 : (Math.random() < 0.35 ? 1 : 0);
                            for(let d=0; d<dropCount; d++) {
                                const offset = new THREE.Vector3((Math.random()-0.5)*15, (Math.random()-0.5)*15, (Math.random()-0.5)*15);
                                this.pickups.push(new Pickup(this.scene, enemy.mesh.position.clone().add(offset)));
                            }
                            this.checkUpgrades(enemy.type);
                        }

                        // Check for shielded hit feedback
                        if (enemy.isShielded && enemy.shieldImpact) {
                            enemy.shieldImpact = false;
                            this.particles.createDebris(p.mesh.position, 0x00ffff, 5, 0.5);
                            if (!this.lastShieldAlert || performance.now() - this.lastShieldAlert > 8000) {
                                this.triggerRadioComms('BOSS_PHASE');
                                this.lastShieldAlert = performance.now();
                            }
                        }

                        // Check for boss partial destruction drops
                        if (enemy.shouldDropLoot) {
                            enemy.shouldDropLoot = false;
                            this.showUpgradeNotification("PARTIAL DESTRUCTION", "Biological armor failing. Harvesting localized materials.");
                            for(let d=0; d<3; d++) {
                                const offset = new THREE.Vector3((Math.random()-0.5)*10, (Math.random()-0.5)*10, (Math.random()-0.5)*10);
                                this.pickups.push(new Pickup(this.scene, enemy.mesh.position.clone().add(offset)));
                            }
                        }

                        // Check for boss shield phase trigger
                        if (enemy.shouldSpawnVents) {
                            enemy.shouldSpawnVents = false;
                            this.showPlotModal("SHIELD ACTIVE", "The HMBT has activated a metabolic heat-shield. Destroy the external cooling vents to penetrate its armor.");
                            this.triggerRadioComms('BOSS_PHASE');
                            
                            // Spawn 3-4 cooling vents around the boss
                            const ventCount = 3 + enemy.shieldPhaseCount;
                            for (let v = 0; v < ventCount; v++) {
                                const angle = (v / ventCount) * Math.PI * 2;
                                const dist = enemy.mesh.scale.x * 0.8;
                                const spawnPos = enemy.mesh.position.clone().add(new THREE.Vector3(
                                    Math.cos(angle) * dist,
                                    (Math.random() - 0.5) * 10,
                                    Math.sin(angle) * dist
                                ));
                                const vent = new Enemy(this.scene, this.player, this.world, spawnPos, 'VENT', this.completedObjectives.length);
                                this.enemies.push(vent);
                                enemy.activeVents.push(vent);
                            }
                        }

                        // Sky Queen Phase III: Molting Phase Transition
                        if (enemy.shouldNotifyMolting) {
                            enemy.shouldNotifyMolting = false;
                            this.showPlotModal("SKY QUEEN: MOLTING PHASE", "Critical biomass shedding detected. The target is transitioning to a high-altitude aerial chase. Suit oxygen recycling engaged for altitude compensation.");
                            this.triggerRadioComms('BOSS_PHASE', "She's shedding her carapace! Sky Queen is going into aerial pursuit! Follow her up!");
                            
                            // Visual flourish: Camera shake and particle blast
                            this.cameraController.shake(4, 1.5);
                            this.particles.createExplosion(enemy.mesh.position, 0xff0000, 10.0);
                        }

                        this.scene.remove(p.mesh);
                        this.player.projectiles.splice(j, 1);
                        break;
                    }
                }
            }
            if (enemy.mesh.position.distanceTo(this.player.mesh.position) > 400) {
                this.scene.remove(enemy.mesh);
                this.enemies.splice(i, 1);
            }
        }

        for (let j = this.player.projectiles.length - 1; j >= 0; j--) {
            const p = this.player.projectiles[j];
            let projectileHit = false;
            for (let k = this.world.destructibleObjects.length - 1; k >= 0; k--) {
                const obj = this.world.destructibleObjects[k];
                if (p.mesh.position.distanceTo(obj.userData.worldPos) < obj.userData.radius) {
                    
                    if (this.player.canDestroyTerrain) {
                        audio.playHit();
                        obj.userData.health -= 50;
                        this.particles.createDebris(p.mesh.position, obj.material.color, 8, 1.2);
                        obj.scale.multiplyScalar(0.9);
                        if (obj.userData.health <= 0) {
                            this.particles.createExplosion(obj.userData.worldPos, obj.material.color, 3.0);
                            
                            // Easter Egg drop logic
                            if (obj.userData.dropType) {
                                this.pickups.push(new Pickup(this.scene, obj.userData.worldPos.clone(), obj.userData.dropType));
                            } else if (Math.random() < 0.2) {
                                this.pickups.push(new Pickup(this.scene, obj.userData.worldPos.clone()));
                            }

                            this.scene.remove(obj);
                            this.world.destructibleObjects.splice(k, 1);
                        }
                    } else {
                        // Impact but no damage if not unlocked
                        this.particles.createDebris(p.mesh.position, 0x555555, 3, 0.4);
                        if (j % 5 === 0) this.showUpgradeNotification("WEAPON INEFFECTIVE", "Standard kinetic rounds are deflecting off reinforced terrain. Kinetic Resonator required.", true);
                    }

                    this.scene.remove(p.mesh);
                    this.player.projectiles.splice(j, 1);
                    projectileHit = true;
                    break;
                }
            }
            if (projectileHit) continue;
        }

        if (this.enemies.length === 0) this._say('WAVE_CLEAR', {}, 22000);
        if (this.enemies.length < 3) this.spawnWave();
        
        const oxValue = Math.floor(this.player.oxygen);
        const oxEl = this._getDom('_domOxVal', 'ox-val');
        if (oxEl) {
            oxEl.innerText = oxValue + '%';
            const statsPanel = this._getDom('_domStats', 'stats');
            const trachealStatus = this._getDom('_domTracheal', 'tracheal-status');
            if (oxValue < 10) this._say('OXYGEN_CRITICAL', {}, 20000);
            else if (oxValue < 30) this._say('OXYGEN_LOW', {}, 35000);
            if (oxValue < 20) {
                statsPanel.classList.add('warning-critical');
                trachealStatus.innerText = 'FAILING';
                trachealStatus.classList.add('warning-text');
                trachealStatus.style.color = '#ff4444';
            } else {
                statsPanel.classList.remove('warning-critical');
                trachealStatus.innerText = oxValue < 50 ? 'UNSTABLE' : 'STABLE';
                trachealStatus.classList.remove('warning-text');
                trachealStatus.style.color = oxValue < 50 ? '#ffcc00' : '#00ffcc';
            }
        }
        this._tickMetabolicRack();

        // Ability HUD is now throttled above (every 4 frames)
        // Health/shield/armor bars: use cached DOM refs
        const shieldBar = this._getDom('_domShieldBar', 'shield-bar');
        if (shieldBar) shieldBar.style.width = (this.player.shield / this.player.maxShield * 100) + '%';
        const armorBar = this._getDom('_domArmorBar', 'armor-bar');
        if (armorBar) armorBar.style.width = (this.player.armor / this.player.maxArmor * 100) + '%';
        const healthBar = this._getDom('_domHealthBar', 'health-bar');
        if (healthBar) healthBar.style.width = (this.player.health / this.player.maxHealth * 100) + '%';

        if (this.player.health <= 0) this.gameManager.showGameOver();
    }

    _tickMetabolicRack() {
        const el = this._getDom('_domRack', 'metabolic-rack');
        if (!el || !this.player) return;
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const glands = (this.player.heatSink || 0) + (this.player.acidBlood || 0);
        const mult = (poly && typeof poly.glandMultX100 === 'function') ? poly.glandMultX100(glands) : 100;
        const heat = (poly && typeof poly.ventHeat === 'function')
            ? poly.ventHeat(this.player.oxygen | 0, this.player.heatSink || 0)
            : 80;
        el.innerText = `METABOLIC RACK  GLANDS ${glands}  HARVEST ×${(mult / 100).toFixed(2)}  VENT ${heat}`;
        this._tickBeltLawHud();
        this._tickHarvestVoice();
        this._blitHudChrome();
    }

    /** The belt law on glass: which lung you are in and what it charges you. */
    /** Harvest milestones. Chitin is the score; crossing a band deserves a voice. */
    _tickHarvestVoice() {
        const band = Math.floor((this.chitinSamples | 0) / 2500);
        if (this._harvestBand === undefined) { this._harvestBand = band; return; }
        if (band > this._harvestBand) {
            this._harvestBand = band;
            this._say('HARVEST_MILESTONE', {}, 30000);
        }
    }

    _tickBeltLawHud() {
        const el = this._getDom('_domBeltLaw', 'belt-law');
        if (!el) return;
        const name = this._beltName || 'CORDON BELT';
        const o2 = this._beltO2 == null ? 100 : this._beltO2;
        const drain = this._beltDrain == null ? 100 : this._beltDrain;
        el.innerText = `${name} · O2 LAW ${o2} · DRAIN ×${(drain / 100).toFixed(2)}`
            + (this._beltNeedsRecycler ? ' · RECYCLER' : '');
        el.style.color = drain >= 120 ? '#ff4444' : drain >= 108 ? '#ffcc00' : '#00ffcc';
        this._lightHudChrome();
    }

    /** The six chrome plates are a state readout, not decoration. */
    _lightHudChrome() {
        if (!this._pipEls) {
            this._pipEls = {};
            for (const k of ['ox', 'chitin', 'scan', 'cordon', 'egg', 'radio']) {
                this._pipEls[k] = document.getElementById('hud-pip-' + k);
            }
        }
        const set = (k, on) => {
            const el = this._pipEls[k];
            if (el) el.style.opacity = on ? '0.95' : '0.28';
        };
        set('ox', (this.player.oxygen || 0) > 25);
        set('chitin', ((this.player.heatSink || 0) + (this.player.acidBlood || 0)) > 0);
        set('scan', !!(this._scannedVents && this._scannedVents.length));
        set('cordon', !!(this.mapSystem && this.mapSystem._canCordon));
        set('egg', !!(this.easterEggs && this.easterEggs.stats && this.easterEggs.stats.found.size > 0));
        set('radio', this._radioIntelLevel() > 0);
    }

    /** hud_chrome.sld — six 32×32 indexed plates, all six now on the rack. */
    _blitHudChrome() {
        if (this._hudIconsBlit) return;
        if (!this.mapSystem || !this.mapSystem._hudBank) return;
        const pa = typeof window !== 'undefined' && window.SPIRACLE_POLYASSET;
        if (!pa || typeof pa.blitHmbt !== 'function') return;
        const pips = ['ox', 'chitin', 'scan', 'cordon', 'egg', 'radio'];
        let drawn = 0;
        for (const key of pips) {
            const cnv = document.getElementById('hud-pip-' + key);
            if (!cnv) continue;
            const img = pa.blitHmbt(this.mapSystem._hudBank, 'hud-' + key);
            if (!img) continue;
            const ctx = cnv.getContext('2d');
            ctx.clearRect(0, 0, 24, 24);
            ctx.drawImage(img, 0, 0, 24, 24);
            drawn++;
        }
        if (drawn) this._hudIconsBlit = true;
    }

    updateAbilityHUD() {
        const hud = this._getDom('_domAbilityHud', 'ability-hud');
        if (!hud) return;
        const now = performance.now() / 1000;
        let html = '';
        Object.keys(this.player.abilities).forEach(key => {
            const ability = this.player.abilities[key];
            if (!ability.unlocked) return;
            const cooldownProgress = Math.min(1, (now - ability.lastUsed) / ability.cooldown);
            const isReady = cooldownProgress >= 1;
            html += `
                <div style="margin-top: 5px; text-align: right; color: ${isReady ? ability.color : '#444'};">
                    <span style="font-size: 0.6rem;">[${ability.key.replace('Key', '')}]</span> 
                    <span style="font-size: 0.8rem; font-weight: bold;">${key}</span>
                    <div style="width: 100px; height: 3px; background: #222; border: 1px solid ${isReady ? ability.color : '#444'};">
                        <div style="width: ${ability.active ? (ability.timer / ability.duration * 100) : (cooldownProgress * 100)}%; height: 100%; background: ${ability.active ? '#fff' : ability.color};"></div>
                    </div>
                </div>
            `;
        });
        hud.innerHTML = html;
    }

    updateBossHUD() {
        const bossHud        = this._getDom('_domBossHud',    'boss-hud');
        const bossBar        = this._getDom('_domBossBar',    'boss-health-bar');
        const bossName       = this._getDom('_domBossName',   'boss-name');
        const bossStatus     = this._getDom('_domBossStatus', 'boss-status');
        const shieldContainer= this._getDom('_domShieldCont', 'boss-shield-container');
        const shieldBar      = this._getDom('_domBossShield', 'boss-shield-bar');
        
        // Reuse the cached boss from compass update (throttled search)
        const activeBoss = this._cachedActiveBoss &&
            this._cachedActiveBoss.mesh.position.distanceTo(this.player.mesh.position) < 200
            ? this._cachedActiveBoss : null;

        if (activeBoss) {
            bossHud.style.display = 'block';
            const healthPct = (activeBoss.health / activeBoss.maxHealth) * 100;
            bossBar.style.width = healthPct + '%';
            bossName.innerText = activeBoss.type.replace('_', ' ');
            
            if (activeBoss.isShielded) {
                activeBoss.wasShieldedLastFrame = true;
                shieldContainer.style.display = 'block';
                // Shield health is mapped to active vents
                const aliveVents = activeBoss.activeVents.filter(v => v.isAlive).length;
                const totalVents = activeBoss.activeVents.length || 1;
                const shieldPct = (aliveVents / totalVents) * 100;
                shieldBar.style.width = shieldPct + '%';
                bossStatus.innerText = 'THERMAL SHIELD ACTIVE';
                bossStatus.style.color = '#00ffff';
            } else {
                shieldContainer.style.display = activeBoss.shieldDownTimer > 0 ? 'block' : 'none';
                if (activeBoss.shieldDownTimer > 0) {
                    const shieldPct = (1 - (activeBoss.shieldDownTimer / activeBoss.shieldDownDuration)) * 100;
                    shieldBar.style.width = shieldPct + '%';
                    shieldBar.style.backgroundColor = '#ff4444';
                    bossStatus.innerText = 'SHIELD RECHARGING...';
                    bossStatus.style.color = '#ff4444';
                } else {
                    shieldBar.style.backgroundColor = '#00ffff';
                    // --- SHIELD COLLAPSE EFFECT ---
                    if (activeBoss.wasShieldedLastFrame) {
                        activeBoss.wasShieldedLastFrame = false;
                        this.triggerShieldCollapseEffects(activeBoss.mesh.position);
                    }

                    if (healthPct < 25) {
                        bossStatus.innerText = 'CRITICAL STRUCTURAL FAILURE';
                        bossStatus.style.color = '#ff4444';
                    } else if (healthPct < 50) {
                        bossStatus.innerText = 'EXOSKELETON BREACHED';
                        bossStatus.style.color = '#ffcc00';
                    } else {
                        bossStatus.innerText = 'ACTIVE METABOLIC SIGNATURE';
                        bossStatus.style.color = '#ff00ff';
                    }
                }
            }
        } else {
            bossHud.style.display = 'none';
        }
    }

    triggerShieldCollapseEffects(position) {
        this.easterEggs.triggerBossShieldBreak();
        // 1. Camera Shake
        const dist = this.player.mesh.position.distanceTo(position);
        const shakePower = Math.max(0, 1.5 - (dist / 200)); // Localized power
        if (shakePower > 0) {
            this.cameraController.shake(shakePower * 2, 0.8);
        }

        // 2. HUD Glitch/Distortion
        const hud = document.getElementById('ui-container');
        if (hud) {
            hud.classList.add('glitch-active');
            setTimeout(() => hud.classList.remove('glitch-active'), 800);
        }

        // 3. Visual Burst
        this.particles.createExplosion(position, 0x00ffff, 5.0);
        this.triggerRadioComms('OBJECTIVE', "Shield collapsed! Hit them now!");
    }

    updateObjectives() {
        const hud = this._getDom('_domObjHud', 'objective-hud');
        if (!hud) return;
        const currentObj = PLOT_ARC.find(o => !this.completedObjectives.includes(o.id));
        if (!currentObj) {
            if (this._lastObjId !== 'DONE') {
                hud.innerHTML = '<span style="color:gold">ALL OBJECTIVES SECURED</span>';
                this._lastObjId = 'DONE';
            }
            this.bossIntensityFactor = 0;
            return;
        }
        
        // Reuse scratch vector — no allocation
        this._bossPos.set(currentObj.coordinates.x, this.player.mesh.position.y, currentObj.coordinates.z);
        const dist = this.player.mesh.position.distanceTo(this._bossPos);
        
        // --- Intensity Factor ---
        this.bossIntensityFactor = Math.max(0, 1.0 - (dist / 800)); // Ramp up within 800m
        
        // --- Guardian (Elite) Spawning System ---
        // Intervals: 0.75 (25% closer), 0.5 (50%), 0.25 (75%)
        const totalDistance = 3000; // Baseline for region size
        const distRatios = [0.75, 0.5, 0.25];
        
        distRatios.forEach(ratio => {
            const checkpointKey = `${currentObj.id}_${ratio}`;
            if (dist < totalDistance * ratio && !this.guardianCheckpoints.has(checkpointKey)) {
                this.guardianCheckpoints.add(checkpointKey);
                this.spawnEliteGuardian(currentObj.bossType);
            }
        });
        // ----------------------------------------

        // Only rebuild DOM when distance changes by ≥1m or objective changes
        const distFloor = Math.floor(dist);
        if (currentObj.id !== this._lastObjId || distFloor !== this._lastObjDist) {
            this._lastObjId = currentObj.id;
            this._lastObjDist = distFloor;
            hud.innerHTML = `
            <div style="font-size: 0.8rem; opacity: 0.8;">CURRENT MISSION:</div>
            <div style="font-size: 1.1rem; font-weight: bold;">${currentObj.title}</div>
            <div style="font-size: 0.9rem;">DISTANCE: ${distFloor}M</div>
            <div style="font-size: 0.7rem; color: #ffcc00; margin-top: 5px;">${currentObj.description}</div>
        `;
        }
        if (dist < 100) {
            if (!this.enemies.find(e => e.type === currentObj.bossType)) {
                const spawnPos = new THREE.Vector3(currentObj.coordinates.x, this.player.mesh.position.y + 20, currentObj.coordinates.z);
                const boss = new Enemy(this.scene, this.player, this.world, spawnPos, currentObj.bossType, this.completedObjectives.length);
                this.enemies.push(boss);
                
                // --- ENHANCED BOSS INTRO ---
                this.showPlotModal("THREAT DETECTED", `EMERGENCY: High-Metabolic signature confirmed. Engaging ${currentObj.bossType.replace('_', ' ')}...`);
                this.triggerRadioComms('BOSS_PHASE', `Contact! We have eyes on the ${currentObj.bossType.replace('_', ' ')}. Exterminator, you are weapons free!`);
                this._say('BOSS_SPAWN', { boss: currentObj.bossType.replace(/_/g, ' ') }, 20000);
                
                // Visual Intro Flair
                this.cameraController.shake(3, 1.0);
                const ui = document.getElementById('ui-container');
                if (ui) {
                    ui.classList.add('glitch-critical');
                    setTimeout(() => ui.classList.remove('glitch-critical'), 1500);
                }
                
                // Add an objective waypoint directly on the boss
                this.addWaypoint(spawnPos, 0xff0000, 30);
            }
        }
    }

    spawnEliteGuardian(bossType) {
        this.showUpgradeNotification("ELITE GUARDIAN DETECTED", "A specialized heavy class is intercepting your trajectory.");
        const angle = Math.random() * Math.PI * 2;
        const dist = 60;
        const spawnPos = this.player.mesh.position.clone().add(new THREE.Vector3(Math.cos(angle)*dist, 15, Math.sin(angle)*dist));
        
        // Elites are 2x normal size and 3x HP
        let type = 'MANTIS';
        if (bossType === 'SKY_QUEEN') type = 'DRAGONFLY';
        if (bossType === 'BROOD_GUARDIAN') type = 'BEETLE';
        
        const elite = new Enemy(this.scene, this.player, this.world, spawnPos, type, this.completedObjectives.length);
        elite.maxHealth *= 3;
        elite.health = elite.maxHealth;
        elite.mesh.scale.multiplyScalar(2.0);
        elite.isElite = true;
        this.enemies.push(elite);
    }

    showPlotModal(title, text) {
        if (document.getElementById('plot-modal')) return;

        const modal = document.createElement('div');
        modal.id = 'plot-modal';
        modal.style.position = 'absolute';
        modal.style.top = '50%';
        modal.style.left = '50%';
        modal.style.transform = 'translate(-50%, -50%)';
        modal.style.background = 'rgba(0, 10, 10, 0.95)';
        modal.style.border = '2px solid #00ffcc';
        modal.style.padding = '40px';
        modal.style.color = '#00ffcc';
        modal.style.fontFamily = 'Orbitron';
        modal.style.textAlign = 'center';
        modal.style.zIndex = '2000';
        modal.style.width = '500px';
        modal.style.pointerEvents = 'auto';
        modal.style.cursor = 'pointer';

        modal.innerHTML = `
            <div id="close-plot-x" style="position: absolute; top: 10px; right: 10px; font-size: 20px; cursor: pointer; color: #ff4444; font-weight: bold; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; border: 1px solid #ff4444; border-radius: 50%;">X</div>
            <h2 style="margin-top:0">${title}</h2>
            <p style="font-family: Share Tech Mono; line-height: 1.6;">${text}</p>
            <div style="font-size: 0.7rem; opacity: 0.6; margin-bottom: 20px;">[ AUTO-DISMISSING IN 8s | CLICK TO SKIP ]</div>
            <button class="choice-btn" id="close-plot-btn" style="cursor: pointer; pointer-events: auto;">ACKNOWLEDGE</button>
        `;
        document.body.appendChild(modal);

        const dismiss = () => {
            if (modal.parentNode) {
                modal.remove();
                audio.playUIClick();
            }
        };

        modal.onclick = dismiss;
        document.getElementById('close-plot-x').onclick = (e) => {
            e.stopPropagation();
            dismiss();
        };
        document.getElementById('close-plot-btn').onclick = (e) => {
            e.stopPropagation();
            dismiss();
        };

        // Auto-dismiss after 8 seconds
        setTimeout(dismiss, 8000);
    }

    checkUpgrades(lastEnemyType) {
        const bossObj = PLOT_ARC.find(o => o.bossType === lastEnemyType);
        if (bossObj && !this.completedObjectives.includes(bossObj.id)) {
            this.completedObjectives.push(bossObj.id);
            if (this.world) this.world.completedObjectives = this.completedObjectives;
            this.showPlotModal("OBJECTIVE COMPLETE", `<strong>${bossObj.unlockMsg}</strong><br><br>${bossObj.plotLog}`);
            this._say('BOSS_DOWN', { boss: String(lastEnemyType).replace(/_/g, ' ') }, 5000);
            this._say('STAGE_CLEAR', {}, 5000);
            
            // Trigger Stage Progression Radio
            const progressionText = `Primary Mission Objective Completed. Onward now to [STAGE_NEXT_TITLE]. Target is [DISTANCE_NEXT_STAGE] away, [HEADING_NEXT_STAGE].`;
            this.triggerRadioComms('STAGE_PROGRESSION', progressionText);

            if (bossObj.id === 'LARVAL_INFUSION') this.player.healthRegen = 2;
            else if (bossObj.id === 'THE_GREAT_RESPIRATION') setTimeout(() => this.gameManager.winGame(), 5000);
        }
        if (this.chitinSamples >= this.nextUpgradeThreshold) {
            this.nextUpgradeThreshold += 200;
            this.applyRandomUpgrade(lastEnemyType);
            this.triggerRadioComms('UPGRADE');
        }
    }

    triggerRadioComms(type, forceText = null, hasCockpit = false) {
        const messages = {
            'STAGE_PROGRESSION': [
                { text: forceText || "Objective complete. Proceed to next sector.", emotion: 'AUTHORITATIVE', faction: 'COMMAND' }
            ],
            'START': [
                { text: "Exterminator, you are clear for engagement. CONPLAN 8888 is active.", emotion: 'CALM', faction: 'COMMAND' },
                { text: "Uplink established. Sector scan shows high biomass activity. Stay alert.", emotion: 'NEUTRAL', faction: 'COMMAND' },
                { text: "This is Command. Atmospheric respirators at max efficiency. Good luck.", emotion: 'CALM', faction: 'COMMAND' }
            ],
            'UPGRADE': [
                { text: "Excellent recovery, Exterminator. Material synthesis complete.", emotion: 'NEUTRAL', faction: 'ANALYST' },
                { text: "Equipment efficiency increased. Chitin density analyzed.", emotion: 'NEUTRAL', faction: 'ANALYST' },
                { text: "Bio-material integration confirmed. You're hitting harder now.", emotion: 'CALM', faction: 'COMMAND' }
            ],
            'REINFORCEMENTS': [
                { text: "Reinforcements on station! Chitin Cartel moving to intercept!", emotion: 'STRESS', faction: 'CARTEL' },
                { text: "Soldier unit deployed. We've got your six, Exterminator!", emotion: 'STRESS', faction: 'SIGNALS' },
                { text: "Heavy armor incoming. Establishing defensive perimeter now!", emotion: 'STRESS', faction: 'COMMAND' }
            ],
            'OBJECTIVE': [
                { text: "Objective secured. Moving to next strategic waypoint.", emotion: 'CALM', faction: 'COMMAND' },
                { text: "Target neutralized. Sector stabilization proceeding at expected rates.", emotion: 'CALM', faction: 'ANALYST' }
            ],
            'BOSS_KILL': [
                { text: "Massive metabolic signature terminated. Outstanding work, pilot.", emotion: 'NEUTRAL', faction: 'COMMAND' },
                { text: "The Hive Queen's influence is receding. Tactical victory confirmed.", emotion: 'CALM', faction: 'SIGNALS' }
            ],
            'BOSS_PHASE': [
                { text: "Thermal shield detected! Target the cooling vents now!", emotion: 'STRESS', faction: 'SIGNALS' },
                { text: "Armor's too thick! Focus fire on their external regulators!", emotion: 'STRESS', faction: 'COMMAND' }
            ],
            'SCAN': [
                { text: "Scanner pulse active. Detecting hidden biological anomalies.", emotion: 'NEUTRAL', faction: 'SIGNALS' },
                { text: "Energy spike located in the terrain. Marking caches now.", emotion: 'CALM', faction: 'SIGNALS' }
            ],
            'DAMAGE_LOW': [
                { text: "Suit integrity at eighty percent. Watch your positioning.", emotion: 'STRESS', faction: 'COMMAND' },
                { text: "Armor's taking hits! Fall back to cover!", emotion: 'STRESS', faction: 'SIGNALS' }
            ],
            'DAMAGE_CRITICAL': [
                { text: "Critical damage! Bio-hazard breach in Sector 4!", emotion: 'STRESS', faction: 'COMMAND' },
                { text: "Fall back! We're losing your metabolic signature!", emotion: 'STRESS', faction: 'ANALYST' }
            ],
            'COMMAND_FOLLOW': [
                { text: "Squad, form up! Escort the Exterminator at all costs!", emotion: 'STRESS', faction: 'SIGNALS' },
                { text: "Affirmative, Command. Tucking in for support.", emotion: 'CALM', faction: 'CARTEL' }
            ],
            'COMMAND_AGGRESSIVE': [
                { text: "Going offensive! Light those bugs up!", emotion: 'STRESS', faction: 'CARTEL' },
                { text: "Search and destroy protocol active. Let's hunt.", emotion: 'CALM', faction: 'SIGNALS' }
            ],
            'COMMAND_DEFENSIVE': [
                { text: "Hold the line! Protect the Exterminator!", emotion: 'STRESS', faction: 'COMMAND' },
                { text: "Shields up! Guard the flanks!", emotion: 'STRESS', faction: 'SIGNALS' }
            ],
            'NEUTRAL': [
                { text: "Is anyone out there? The HMBTs... they're everywhere.", emotion: 'STRESS', faction: 'NEUTRAL' },
                { text: "SOS! Sector 9 is falling! Please, send help!", emotion: 'STRESS', faction: 'NEUTRAL' },
                { text: "We're trapped in the ruins. They're coming through the walls.", emotion: 'STRESS', faction: 'NEUTRAL' }
            ]
        };

        const pool = messages[type] || [{ text: "Copy that. Proceeding.", emotion: 'NEUTRAL', faction: 'COMMAND' }];
        let entry = pool[Math.floor(Math.random() * pool.length)];
        
        if (forceText) {
            entry = { text: forceText, emotion: entry.emotion, faction: entry.faction };
        }
        
        // --- RANDOM FLAVOR & TACTICAL COMMS (1/5th as often: 0.16 probability) ---
        if (Math.random() < 0.16 && !forceText) { 
            const rand = Math.random();
            if (rand < 0.2) { 
                // Rare Jokes (1/5th of flavor pool)
                const joke = LORE.ACADEMIC_BANTER[Math.floor(Math.random() * LORE.ACADEMIC_BANTER.length)];
                this.gameManager.radio.queueMessage('ANALYST', `[OFF-FREQUENCY] ${joke}`, false, 'JOKE');
            } else if (rand < 0.6) {
                // Field Research (2/5th of flavor pool)
                const fact = LORE.FIELD_RESEARCH[Math.floor(Math.random() * LORE.FIELD_RESEARCH.length)];
                this.gameManager.radio.queueMessage('ANALYST', `[FIELD RESEARCH] ${fact}`, false, 'CALM');
            } else {
                // Tactical Advisories (2/5th of flavor pool)
                const hint = LORE.TACTICAL_ADVISORIES[Math.floor(Math.random() * LORE.TACTICAL_ADVISORIES.length)];
                this.gameManager.radio.queueMessage('SIGNALS', `[TACTICAL ADVISORY] ${hint}`, false, 'NEUTRAL');
            }
        }

        // Late game Cryptology Arc
        if (this.completedObjectives.length >= 3 && Math.random() < 0.5) {
            const insectComms = [
                "RESONANCE DETECTED... PULSE... EXTERMINATE...",
                "OXYGEN RICH... CONSUME... THE EXODUS...",
                "THE QUEEN BREATHES... WE ARE MANY...",
                "PHEROMONE GRADIENT SATURATED... TRAPPING...",
                "ECDYSIS ABORTED... PURE CHITIN ASCENDANT...",
                "TRACHEAL COLLAPSE IMMINENT... FOR THE HIVE...",
                "HOLOMETABOLOUS ASCENSION... FEAR THE INSTARS..."
            ];
            this.gameManager.radio.queueMessage('SWARM', insectComms[Math.floor(Math.random() * insectComms.length)], false, 'GLITCH');
        } else {
            this.gameManager.radio.queueMessage(entry.faction, entry.text, false, entry.emotion, hasCockpit);
        }
    }

    getPossibleUpgrades(enemyContext) {
        const upgrades = [
            { name: 'RAPID DIFFUSION VENTS', effect: () => this.player.shootDelay *= 0.85, msg: 'Weapon cycle rate increased' },
            { name: 'CHITIN-PIERCING TIP', effect: () => this.player.bulletSpeed *= 1.25, msg: 'Muzzle velocity boosted' },
            { name: 'REACTIVE PLATING', effect: () => this.player.maxArmor += 20, msg: 'Armor capacity upgraded' },
            { name: 'O2 RECYCLER', effect: () => this.player.oxygenConsumptionRate *= 0.9, msg: 'Oxygen efficiency improved' },
            { name: 'SHIELD OVERCLOCK', effect: () => this.player.shieldRegenRate *= 1.25, msg: 'Shield recharge speed increased' },
            { name: 'KINETIC DAMPENERS', effect: () => this.player.controller.moveSpeed += 10, msg: 'Locomotion speed boosted' }
        ];

        // Weapon Unlocks
        if (this.player.activeAmmo !== 'PLASMA') {
            upgrades.push({ name: 'PLASMA CORE', effect: () => { this.player.activeAmmo = 'PLASMA'; }, msg: 'Unlocked: High-energy Plasma rounds' });
        }
        if (this.player.activeAmmo !== 'ROCKET') {
            upgrades.push({ name: 'HE-ROCKET PODS', effect: () => { this.player.activeAmmo = 'ROCKET'; }, msg: 'Unlocked: High-Explosive Rockets' });
        }
        if (this.player.activeAmmo !== 'HOMING_MISSILE') {
            upgrades.push({ name: 'SIGHT-LOCK MISSILES', effect: () => { this.player.activeAmmo = 'HOMING_MISSILE'; }, msg: 'Unlocked: Intelligent Homing Missiles' });
        }

        if (!this.player.abilities.OVERDRIVE.unlocked) upgrades.push({ name: 'ENERGY OVERLOAD [Q]', effect: () => this.player.abilities.OVERDRIVE.unlocked = true, msg: 'Active ability: Press Q for 70% faster fire rate' });
        if (!this.player.abilities.SHIELD.unlocked) upgrades.push({ name: 'KINETIC REPEL [F]', effect: () => this.player.abilities.SHIELD.unlocked = true, msg: 'Active ability: Press F for 3s invulnerability' });
        if (enemyContext === 'MANTIS' || enemyContext === 'BEETLE') upgrades.push({ name: 'HMBT HARDPOINT', effect: () => this.player.maxHealth += 25, msg: 'Biological integrity reinforced' });
        if (enemyContext === 'DRAGONFLY') upgrades.push({ name: 'SYNAPTIC ACCELERATOR', effect: () => this.player.dodgeCooldown *= 0.8, msg: 'Dodge reflex optimized' });
        
        // Assistor Drones - Multi-level
        const currentDroneLevel = this.player.droneLevel || 0;
        if (currentDroneLevel < 8) {
            const nextLevel = currentDroneLevel + 1;
            upgrades.push({ 
                name: `ASSISTOR DRONE MK ${nextLevel}`, 
                effect: () => this.player.setDroneLevel(nextLevel), 
                msg: `Orbital assistor system upgraded to Level ${nextLevel}` 
            });
        }
        
        return upgrades;
    }

    restoreUpgrades(applied) {
        // We need to handle drone levels specially because their names change per level
        applied.forEach(app => {
            if (app.name.startsWith('ASSISTOR DRONE MK')) {
                const level = parseInt(app.name.split('MK ')[1]);
                if (!isNaN(level)) {
                    this.player.setDroneLevel(Math.max(this.player.droneLevel || 0, level));
                }
            } else {
                const pool = this.getPossibleUpgrades();
                const up = pool.find(u => u.name === app.name);
                if (up) up.effect();
            }
        });
    }

    applyRandomUpgrade(enemyContext) {
        const upgrades = this.getPossibleUpgrades(enemyContext);
        const upgrade = upgrades[Math.floor(Math.random() * upgrades.length)];
        upgrade.effect();
        this.appliedUpgrades.push({ name: upgrade.name, msg: upgrade.msg, timestamp: Date.now() });
        this.showUpgradeNotification(upgrade.name, upgrade.msg);
        audio.playUIClick();
    }

    showUpgradeNotification(title, sub, isWarning = false) {
        if (!isWarning) this._say('UPGRADE', {}, 40000);
        const notify = document.createElement('div');
        notify.className = `ui-notification ${isWarning ? 'ui-notification-warning' : 'ui-notification-upgrade'}`;
        notify.innerHTML = `
            <div style="font-size: 1.2rem; font-weight: bold; letter-spacing: 2px;">${title}</div>
            <div style="font-size: 0.8rem; opacity: 0.9; margin-top: 5px; font-family: 'Share Tech Mono'; max-width: 250px;">${sub}</div>
        `;
        document.body.appendChild(notify);
        setTimeout(() => notify.remove(), 4000);
    }

    completeSpecialObjective(obj) {
        const type = obj.userData.type;
        const label = obj.userData.label;
        const desc = obj.userData.description;
        
        this.particles.createExplosion(obj.userData.worldPos, 0x00ffcc, 5.0);
        this.showPlotModal(label, `TACTICAL SUCCESS: ${desc}\n\nOperation complete. Biological data integrated.`);
        this.triggerRadioComms('OBJECTIVE', `Objective ${label} secured. Outstanding work, Engineers.`);
        
        // Specific mechanical rewards
        switch(type) {
            case 'DATA_TERMINAL': 
                this.chitinSamples += 500; 
                this.showUpgradeNotification("RECOVERY SUCCESS", "+500 Chitin from recovered failure logs.");
                break;
            case 'BEACON': 
                this.allies.forEach(a => a.loyalty = Math.min(1.0, a.loyalty + 0.3));
                this.showUpgradeNotification("MORALE BOOST", "Survivor beacon active. Allied loyalty significantly increased.");
                break;
            case 'RECORDER':
                this.nextUpgradeThreshold = Math.max(0, this.nextUpgradeThreshold - 100);
                this.showUpgradeNotification("ANALYTICS DATA", "Troop carrier telemetry recovered. Next upgrade cost reduced.");
                break;
            case 'FUEL_CELL':
                this.enemies.forEach(e => {
                    if (e.mesh.position.distanceTo(obj.userData.worldPos) < 200) {
                        e.takeDamage(100); // Massive explosion damage
                    }
                });
                this.showUpgradeNotification("DISTRACTION DETONATION", "Volatile cell explosion neutralized local swarm concentrations.");
                break;
            case 'DRILL':
                this.player.canDestroyTerrain = true;
                this.showUpgradeNotification("ACCESS GRANTED", "Short-range mining protocol enabled. Player can now breach terrain.");
                break;
            case 'FOSSIL':
                this.player.damage *= 1.2;
                this.showUpgradeNotification("GENETIC INTEGRATION", "Prehistoric DNA extracted. Kinetic damage increased by 20%.");
                break;
            case 'ANCHOR':
                this.requestReinforcements();
                this.requestReinforcements(); // Double drop
                this.showUpgradeNotification("RELIEF INBOUND", "Sky-hook anchored. Command has authorized an emergency double-drop.");
                break;
            case 'WEATHER_ARRAY':
                this.scene.fog.density *= 0.5;
                this.showUpgradeNotification("VISIBILITY IMPROVED", "Atmospheric sensors repaired. Fog density reduced by 50%.");
                break;
            case 'POD':
                this.waveCount = Math.max(0, this.waveCount - 2);
                this.showUpgradeNotification("SABOTAGE SUCCESS", "Incubation pods neutralized. Swarm reinforcement rate slowed.");
                break;
            case 'GLAND':
                const originalHealth = this.player.health;
                this.player.isStealthed = true;
                setTimeout(() => { this.player.isStealthed = false; }, 15000);
                this.showUpgradeNotification("PHEROMONE MASK", "Scent profile masked. Small bugs will ignore you for 15 seconds.");
                break;
            case 'VALVE':
                this.chitinSamples += 1000;
                this.showUpgradeNotification("RESOURCE DRAIN", "Reservoirs breached. 1000 Chitin harvested from the biomass slurry.");
                break;
            case 'NEXUS':
                this.enemies.forEach(e => {
                    if (!e.isBoss) e.applyMindControl(10); // Virus causes hive confusion
                });
                this.showUpgradeNotification("VIRAL INJECTION", "Neural nexus compromised. Hive mind link severed: nearby bugs are confused!");
                break;
        }

        // Cleanup references in engineers
        this.allies.forEach(eng => {
            if (eng.assignedSpecialObjective === obj) eng.assignedSpecialObjective = null;
        });
    }

    teleportToBoss() {
        const currentObj = PLOT_ARC.find(o => !this.completedObjectives.includes(o.id));
        if (!currentObj) {
            this.showUpgradeNotification("CHEAT FAILED", "No active boss detected in the plot line.", true);
            return;
        }

        const targetX = currentObj.coordinates.x + 100;
        const targetZ = currentObj.coordinates.z;
        
        // Find region to get correct Y level
        const dummyPos = { x: targetX, z: targetZ };
        const region = this.world.getRegionAt(dummyPos);
        const targetY = region ? region.yLevel + 0.9 : 0.9;

        // Apply teleport
        this.player.mesh.position.set(targetX, targetY, targetZ);
        this.player.controller.groundLevel = targetY;
        
        // Visual/Audio Feedback
        if (this.particles) {
            this.particles.createExplosion(this.player.mesh.position, 0x00ffff, 5.0);
        }
        audio.playEvent('DEPLOY');
        this.showUpgradeNotification("ADMIN TELEPORT", `Relocated 0.10 KM from ${currentObj.bossType}.`);
        this.triggerRadioComms('OBJECTIVE', "Exterminator, tactical jump successful. Boss metabolic signature localized.");
    }

    damageBossCheat() {
        const activeBoss = this.enemies.find(e => e.isBoss && e.isAlive && !e.isDying);
        if (!activeBoss) {
            this.showUpgradeNotification("CHEAT FAILED", "No active boss detected in engagement range.", true);
            return;
        }

        // Set health to 3%
        activeBoss.health = activeBoss.maxHealth * 0.03;
        
        // Remove shields and destroy all active vents
        activeBoss.isShielded = false;
        if (activeBoss.activeVents) {
            activeBoss.activeVents.forEach(vent => {
                if (vent.isAlive) {
                    vent.health = 0;
                    vent.takeDamage(1000); // Trigger destruction logic
                }
            });
            activeBoss.activeVents = [];
        }

        // Visual feedback
        this.particles.createExplosion(activeBoss.mesh.position, 0xff0000, 10.0);
        this.cameraController.shake(2.0, 0.5);
        audio.playEvent('EXPLOSION');
        
        this.showUpgradeNotification("ADMIN OVERRIDE: F6", `Target ${activeBoss.type} structural integrity reduced to 3%. Shields offline.`);
        this.triggerRadioComms('BOSS_PHASE', "Thermal signature collapsing! The target is critically unstable! Finish it!");
    }

    grantMaxUpgradesCheat() {
        // Unlock all weapon types and set to Homing Missiles
        this.player.activeAmmo = 'HOMING_MISSILE';
        
        // Unlock abilities
        this.player.abilities.OVERDRIVE.unlocked = true;
        this.player.abilities.SHIELD.unlocked = true;
        
        // Max Drones
        this.player.setDroneLevel(8);
        
        // Apply several stacks of passive weapon upgrades
        for (let i = 0; i < 10; i++) {
            this.player.shootDelay *= 0.85;
            this.player.bulletSpeed *= 1.25;
            this.player.maxHealth += 25;
            this.player.maxArmor += 20;
            this.player.shieldRegenRate *= 1.25;
        }

        this.player.health = this.player.maxHealth;
        this.player.shield = this.player.maxShield;
        this.player.armor = this.player.maxArmor;

        // Feedback
        this.particles.createMuzzleFlash(this.player.mesh.position, 0xff00ff, 5.0);
        audio.playEvent('UPGRADE');
        this.showUpgradeNotification("ADMIN OVERRIDE: F7", "Maximum weapon proficiency and hardware upgrades granted.");
        this.triggerRadioComms('UPGRADE', "Exterminator, tactical suite fully optimized. You are now the apex predator in this sector.");
    }

    onWaveCleared() {
        this.isPaused = true;
        this.gameManager.showStrategicHub(this.chitinSamples);
    }

    cleanup() {
        if (this.player) this.player.cleanup();
        if (this.mapSystem) this.mapSystem.cleanup();
        if (this.cameraController) this.cameraController.destroy();
        window.removeEventListener('keydown', this.keydownHandler);
        const label = document.getElementById('region-label');
        if (label) label.remove();
        const cmdHud = document.getElementById('command-hud');
        if (cmdHud) cmdHud.remove();
        const threatHud = document.getElementById('threat-hud');
        if (threatHud) threatHud.remove();
        const objHud = document.getElementById('objective-hud');
        if (objHud) objHud.remove();
    }

    updateSuitBreachEffects() {
        const ox = this.player.oxygen || 100;
        const crack = document.getElementById('suit-crack');
        const condensation = document.getElementById('suit-condensation');
        const oxVal = document.getElementById('ox-val');
        const status = document.getElementById('tracheal-status');

        if (oxVal) oxVal.innerText = `${Math.floor(ox)}%`;

        if (ox < 10) {
            crack.style.opacity = '0.8';
            condensation.style.opacity = '1';
            status.innerText = 'CRITICAL BREACH';
            status.style.color = '#ff4444';
            status.classList.add('warning-text');
        } else if (ox < 25) {
            crack.style.opacity = '0';
            condensation.style.opacity = '0.6';
            status.innerText = 'LOW PRESSURE';
            status.style.color = '#ffaa00';
            status.classList.remove('warning-text');
        } else {
            crack.style.opacity = '0';
            condensation.style.opacity = '0';
            status.innerText = 'STABLE';
            status.style.color = '#00ffcc';
            status.classList.remove('warning-text');
        }
    }
}
