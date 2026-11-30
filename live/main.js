/* SPIRACLE: THE TRACHEAL EXODUS v5.10 */
const SPIRACLE_VERSION = '6.30';
import * as THREE from 'three';
import { TacticalBattle } from './TacticalBattle.js';
import { StrategicHub } from './StrategicHub.js';
import { audio } from './AudioManager.js';
import { RadioManager } from './RadioManager.js';
import { EntomologyNamer } from './EntomologyNamer.js';
import { LORE } from './lore.js';
import { TitleSceneManager } from './TitleSceneManager.js';
import { MusicManager } from './MusicManager.js';
import { TALLY_VERSION, TALLY_ROWS, TALLY_TOTALS } from './linecount.js';
import './polyglot.js';
import './polyassetPlay.js';
import './realityRules.js';

class GameManager {
    constructor() {
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        document.body.appendChild(this.renderer.domElement);

        this.radio = new RadioManager(this);
        this.strategicHub = new StrategicHub(this);
        this.battle = null;
        this.chitin = 0;
        this.wave = 1;
        this.stage = 1; 
        this.lastTime = performance.now();
        this.started = false;
        this.isWinner = false;

        this.introSlides = [
            {
                title: "THE BOTTLENECK HAS BREACHED",
                text: "For millions of years, insects were kept small by their tracheal systems. Passive diffusion of oxygen could only travel so far. Humanity ruled by default.",
                img: "assets/city_ruins_bg-png.webp"
            },
            {
                title: "THE GREAT RESPIRATION",
                text: "Evolution found a way. Rhythmic thoracic pumping. Active ventilation. Hemoglobin-equivalent copper proteins. The insects are no longer small.",
                img: "assets/giant_wasp-png.webp"
            },
            {
                title: "CONPLAN 8888",
                text: "The military has classified this as a Hyper-Metabolic Biological Threat (HMBT). As an Exterminator, your goal is simple: Cordon and Incinerate.",
                img: "assets/command_center_bg-png.webp"
            },
            {
                title: "TARGETING PROFICIENCY",
                text: "Your targeting computer adapts as you collect samples. <span style='color: #00ffcc'>Proficiency</span> scales from 20% to 100%, enabling magnetic projectile snapping and enhanced accuracy. <i>Note: Does not help with academic tenure.</i>",
                img: "assets/military_outpost_bg-webp.webp"
            },
            {
                title: "ASSISTOR DRONES",
                text: "Invest in <span style='color: #ff00ff'>Assistor Drones</span> (8 Levels). From kinetic stingers to homing hyper-mix swarms, these orbital platforms provide autonomous cover fire. <i>Field Report: They are surprisingly bad at pollinating flowers.</i>",
                img: "assets/command_center_bg-png.webp"
            },
            {
                title: "TACTICAL CHITIN REVENUE",
                text: "Harvesting biological material is essential for the war effort:<br>• <span style='color: #00ffcc'>HMBT BUG</span>: 10 Chitin<br>• <span style='color: #ffff00'>ELITE GUARDIAN</span>: 50 Chitin<br>• <span style='color: #ff00ff'>SECTOR BOSS</span>: 2500 Chitin<br>• <span style='color: #00ff00'>RESOURCE CACHE</span>: 100-1000 Chitin",
                img: "assets/beetle_tank-png.webp"
            },
            {
                title: "SQUAD DOCTRINE",
                text: "Command your tactical allies using the battle-link:<br><span style='color:#00ffcc'>[C]</span>: Toggle Formation (Defend/Offense/Follow)<br><span style='color:#ffff00'>[X]</span>: Toggle Autonomy Level<br><span style='color:#00ffcc'>[V]</span>: Regional Scan (Locate Caches)<br><span style='color:#00ffcc'>[R]</span>: Request Drop Reinforcements",
                img: "assets/military_outpost_bg-webp.webp"
            },
            {
                title: "BIOLOGICAL HIJACKING",
                text: "Beware of <span style='color: #ff00ff'>Pheromonal Hijacking</span>. High-tier HMBTs can mind-control your allies. Maintain squad loyalty to prevent betrayals.",
                img: "assets/subterranean_cavern_bg-webp.webp"
            },
            {
                title: "ENGAGEMENT COMMANDS",
                text: "<span style='color:#00ffcc'>[W][A][S][D]</span>: Locomotion<br><span style='color:#00ffcc'>[SPACE]</span>: Vertical Thrust<br><span style='color:#00ffcc'>[MOUSE]</span>: Aim & Fire<br><span style='color:#00ffcc'>[Q] / [F]</span>: Active Abilities<br><span style='color:#00ffcc'>[M]</span>: Tactical Overmap<br><span style='color:#00ffcc'>[T]</span>: Tech Tree Uplink",
                img: "assets/command_center_bg-png.webp"
            },
            {
                title: "ADMIN COMMANDS [DEV]",
                text: "<span style='color:#ff00ff'>[F4]</span>: Tactical Jump (0.10km from current Boss)<br><span style='color:#ff00ff'>[F6]</span>: Structural Override (Damage Boss to 3% HP, No Shields)<br><span style='color:#ff00ff'>[F7]</span>: Tactical Suite Optimization (Grant Max Upgrades)",
                img: "assets/command_center_bg-png.webp"
            },
            {
                title: "SEVENTY-TWO THEATRES",
                text: "CONPLAN 8888 now maps <span style='color:#00ffcc'>72 named theatres</span> across a nine-by-eight grid. The original nine keep their coordinates. New belts: frost mandibles, tracheal tunnels, hemolymph seas, salt navies, glass switchbacks, pupal stacks. [M] still opens the overmap. Warp still costs chitin.",
                img: "assets/military_outpost_bg-webp.webp"
            },
            {
                title: "METABOLIC HARVEST",
                text: "Field caches now carry <span style='color:#ffff00'>glands, plates, ichor and vents</span> named for the theatre that grew them. Tractor [Right-Click] still pulls. Redundant stats still redirect to allies. Hidden relics still sit in the dirt.",
                img: "assets/beetle_tank-png.webp"
            },
            {
                title: "HIDDEN DOCTRINE",
                text: "Forty-eight silent briefings. Stand still in the hive. Hoard chitin. Find the lost patrol. Cycle formations until the squad snaps to. Walk the mandible. Do not shoot the ticking pupae. The overmap will not mark them.",
                img: "assets/hive_nest_bg-png.webp"
            }
        ];
        this.currentSlide = 0;
        
        // Add Score Board right before jokes
        this.introSlides.push({
            type: 'SCORE_BOARD',
            title: "BATTLE RECORDS",
            text: "Historical engagement outcomes across all sectors.",
            img: "assets/command_center_bg-png.webp"
        });

        // Add additional field note slides with jokes from LORE
        if (LORE && LORE.ACADEMIC_BANTER) {
            // Expand to 15 jokes (5 originally + 10 more as requested)
            LORE.ACADEMIC_BANTER.slice(0, 15).forEach((joke, i) => {
                this.introSlides.push({
                    title: `FIELD NOTE #${101 + i}`,
                    text: `<span style="color:#ffff00">${joke}</span>`,
                    img: "assets/subterranean_cavern_bg-webp.webp"
                });
            });
        }

        // HOW THIS WAS MADE — last in the deck (splash playbook polyglot exception).
        this.introSlides.push({
            type: 'TALLY',
            title: "HOW THIS WAS MADE",
            text: "Hand-written source, regenerated every version.",
            img: "assets/command_center_bg-png.webp"
        });

        this.isAttractMode = true;
        this.attractTimer = null;

        // --- MUSIC MANAGER ---
        this.music = new MusicManager();
        this.music.playTitleMusic();

        // --- TITLE BATTLE SCENE MANAGER ---
        this.titleSceneManager = new TitleSceneManager('battle-scene-left', 'battle-scene-right');
        this.initTitleEffects();

        window.addEventListener('resize', () => {
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            if (this.battle) {
                this.battle.camera.aspect = window.innerWidth / window.innerHeight;
                this.battle.camera.updateProjectionMatrix();
            }
            if (this.strategicHub && this.strategicHub.camera) {
                this.strategicHub.camera.aspect = window.innerWidth / window.innerHeight;
                this.strategicHub.camera.updateProjectionMatrix();
            }
        });

        document.getElementById('start-btn').onclick = () => {
            this.stopAttractMode();
            document.getElementById('start-screen').style.display = 'none';
            this.showSlide();
        };

        document.getElementById('slide-next-btn').onclick = async () => {
            this.nextSlide();
        };

        document.getElementById('save-score-btn').onclick = () => this.saveHighScore();
        document.getElementById('close-score-btn').onclick = () => document.getElementById('high-score-modal').style.display = 'none';
        document.getElementById('close-tech-btn').onclick = () => this.toggleTechTree(false);
        document.getElementById('continue-btn').onclick = () => this.continueGame();

        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyT') {
                this.toggleTechTree();
            }
            if (e.code === 'KeyX') {
                // Advance briefing if visible
                const briefing = document.getElementById('intro-slideshow');
                if (briefing && briefing.style.display === 'flex') {
                    this.nextSlide();
                }
                // Exit highscore scroll back to title (music switches to titlebgm)
                if (this._highscoreScrollActive) {
                    this._exitHighscoreScroll();
                }
            }
            if (e.code === 'Space') {
                // Space starts game from menus or jumps in game
                if (!this.started) {
                    // If on highscore scroll screen, exit it then start game
                    if (this._highscoreScrollActive) {
                        this._exitHighscoreScroll(true); // true = start game immediately
                        return;
                    }
                    const startScreen = document.getElementById('start-screen');
                    const briefing = document.getElementById('intro-slideshow');
                    const gameOver = document.getElementById('game-over');
                    const winScreen = document.getElementById('win-screen');
                    
                    const isTitleVisible = startScreen && startScreen.style.display !== 'none';
                    const isBriefingVisible = briefing && briefing.style.display === 'flex';
                    const isGameOverVisible = gameOver && gameOver.style.display === 'flex';
                    const isWinVisible = !!winScreen;

                    if (isTitleVisible || isBriefingVisible || isGameOverVisible || isWinVisible) {
                        e.preventDefault(); 
                        this.startGame();
                    }
                }
            }
            if (e.code === 'Escape') {
                if (this.started) {
                    this.endGameManually();
                }
            }
            if (e.code === 'Enter') {
                if (document.getElementById('high-score-entry').style.display !== 'none') {
                    this.saveHighScore();
                }
            }
            if (e.code === 'F5') {
                // Check if we are on the high score screen or start screen
                const scoreVisible = document.getElementById('high-score-modal').style.display === 'flex';
                const startVisible = document.getElementById('start-screen').style.display === 'flex';
                
                if (scoreVisible || startVisible) {
                    e.preventDefault(); // Prevent browser refresh
                    if (confirm("RESET ALL BATTLE RECORDS (HIGH SCORES)?")) {
                        localStorage.removeItem('spiracle_scores');
                        if (scoreVisible) this.showHighScores();
                        audio.playHit();
                    }
                }
            }
        });

        this.startAttractMode();
        this.updateScrollingScores();
        this.animate(performance.now());
    }

    initTitleEffects() {
        const leftEl = document.getElementById('battle-scene-left');
        const rightEl = document.getElementById('battle-scene-right');
        if (!leftEl || !rightEl) return;

        // Random Glitches
        const randomGlitch = () => {
            if (this.started) return;
            const target = Math.random() > 0.5 ? leftEl : rightEl;
            this.triggerMonitorEffect(target, true); // true for "heavy" glitch
            setTimeout(randomGlitch, 2000 + Math.random() * 5000);
        };
        setTimeout(randomGlitch, 3000);
    }

    triggerMonitorEffect(el, heavy = false) {
        el.classList.remove('monitor-glitch', 'neon-pulse');
        void el.offsetWidth; // Force reflow
        
        if (heavy) {
            el.classList.add('monitor-glitch');
            setTimeout(() => el.classList.remove('monitor-glitch'), 300 + Math.random() * 500);
            
            // Swap to a new procedural battle on heavy glitch/pulse
            if (this.titleSceneManager) {
                this.titleSceneManager.swapScene(el.id);
            }
        }
        
        el.classList.add('neon-pulse');
    }

    startGame(continueState = null) {
        if (this.started) return;
        this.stopAttractMode();
        
        if (this.titleSceneManager) {
            this.titleSceneManager.dispose();
            this.titleSceneManager = null;
        }

        // Ensure audio is initialized on first real interaction
        audio.init();

        // Clean up any existing battle
        if (this.battle) {
            this.battle.cleanup();
            this.battle = null;
        }

        // Ensure all UI screens are hidden before starting the game
        document.getElementById('start-screen').style.display = 'none';
        document.getElementById('intro-slideshow').style.display = 'none';
        document.getElementById('game-over').style.display = 'none';
        document.getElementById('strategic-hub').style.display = 'none';
        document.getElementById('tech-tree-modal').style.display = 'none';
        document.getElementById('high-score-modal').style.display = 'none';
        
        const winScreen = document.getElementById('win-screen');
        if (winScreen) winScreen.remove();
        
        this.started = true;
        this.isWinner = false;
        if (continueState) {
            this.chitin = continueState.chitin;
            this.stage = continueState.stage || 1;
        } else {
            this.chitin = 0; // Reset score for new game
            this.stage = 1;
        }
        this.wave = 1;

        this.startWave(continueState);
        audio.playEvent('DEPLOY');
        audio.playUIClick();

        // Switch to gameplay music
        if (this.music) this.music.playGameplayMusic();
    }

    continueGame() {
        if (!this.continueData) return;
        this.startGame(this.continueData);
    }

    startWave(continueState = null) {
        if (!this.battle) {
            this.battle = new TacticalBattle(this, this.stage, continueState);
        } else {
            this.battle.isPaused = false;
            // Update stage if needed
            if (this.wave > 3 && this.stage === 1) this.stage = 2;
            if (this.wave > 6 && this.stage === 2) this.stage = 3;
            
            this.battle.currentStage = this.stage;
            this.battle.spawnWave();
        }
        document.getElementById('ui-container').style.display = 'flex'; 
        document.getElementById('battle-stats').classList.remove('hidden');
        
        // Add Loyalty Bar to UI if it doesn't exist
        if (!document.getElementById('loyalty-hud')) {
            const loyaltyHud = document.createElement('div');
            loyaltyHud.id = 'loyalty-hud';
            loyaltyHud.style.position = 'absolute';
            loyaltyHud.style.top = '140px';
            loyaltyHud.style.left = '30px';
            loyaltyHud.style.color = '#00ffcc';
            loyaltyHud.style.fontFamily = 'Share Tech Mono';
            loyaltyHud.style.fontSize = '0.7rem';
            loyaltyHud.style.pointerEvents = 'none';
            document.body.appendChild(loyaltyHud);
        }
        
        audio.playAmbientHive();
    }

    endGameManually() {
        if (!this.started) return;
        
        // Sync final score if battle exists
        if (this.battle) {
            this.chitin = this.battle.chitinSamples;
            this.battle.isPaused = true;
            this.battle.cleanup();
        }

        this.started = false;
        
        if (this.isHighScoreQualified(this.chitin) && this.chitin > 0) {
            this.showGameOver(); // This shows initials entry
        } else {
            this.returnToTitle();
        }
    }

    isHighScoreQualified(score) {
        const highScores = JSON.parse(localStorage.getItem('spiracle_scores') || '[]');
        if (highScores.length < 10) return true;
        return score > highScores[highScores.length - 1].score;
    }

    returnToTitle() {
        // Clear game state
        if (this.battle) {
            this.battle.cleanup();
            this.battle = null;
        }
        this.started = false;
        this._highscoreScrollActive = false;

        // Clean up highscore scroll overlay if present
        const overlay = document.getElementById('hiscore-overlay');
        if (overlay) overlay.remove();

        this.stopAttractMode(); // Ensure clean state
        
        // Hide game UI
        document.getElementById('ui-container').style.display = 'none';
        document.getElementById('game-over').style.display = 'none';
        document.getElementById('high-score-modal').style.display = 'none';
        document.getElementById('strategic-hub').style.display = 'none';
        document.getElementById('tech-tree-modal').style.display = 'none';
        document.getElementById('intro-slideshow').style.display = 'none';
        
        // Show title
        document.getElementById('start-screen').style.display = 'flex';
        
        if (!this.titleSceneManager) {
            this.titleSceneManager = new TitleSceneManager('battle-scene-left', 'battle-scene-right');
            this.initTitleEffects();
        }

        this.updateScrollingScores();
        this.startAttractMode();
        audio.stopAmbient();

        // Clear any radio queue so no game messages appear on the title screen
        if (this.radio) this.radio.clearQueue();

        // Switch to title music (no-op if already playing)
        if (this.music) this.music.playTitleMusic();
    }

    startAttractMode() {
        this.isAttractMode = true;
        this.currentSlide = 0;
        const cycle = () => {
            if (!this.isAttractMode) return;
            this.showSlide(true); // true means attract mode (no blocking)
            this.currentSlide = (this.currentSlide + 1) % this.introSlides.length;
            this.attractTimer = setTimeout(cycle, 5000);
        };
        cycle();
    }

    stopAttractMode() {
        this.isAttractMode = false;
        if (this.attractTimer) {
            clearTimeout(this.attractTimer);
            this.attractTimer = null;
        }
        this.currentSlide = 0;
        document.getElementById('intro-slideshow').style.display = 'none';
    }

    async nextSlide() {
        await audio.init();
        
        // Manual navigation stops attract mode loop to prevent erratic skipping
        if (this.isAttractMode) {
            this.stopAttractMode();
            this.isAttractMode = false; // explicitly disable even if stopAttractMode is called
        }

        if (this.currentSlide < this.introSlides.length - 1) {
            this.currentSlide++;
            this.showSlide();
        } else {
            // Reached the end: return to title screen
            this.currentSlide = 0;
            document.getElementById('intro-slideshow').style.display = 'none';
            document.getElementById('start-screen').style.display = 'flex';
            this.updateScrollingScores(); // Refresh scores on title
            this.startAttractMode();
        }
        audio.playUIClick();
    }

    toggleTechTree(force) {
        if (!this.battle) return;
        const modal = document.getElementById('tech-tree-modal');
        const show = force !== undefined ? force : modal.style.display !== 'flex';
        
        modal.style.display = show ? 'flex' : 'none';
        this.battle.isPaused = show;
        
        if (show) {
            this.renderTechTree();
            audio.playUIClick();
        }
    }

    renderTechTree() {
        const grid = document.getElementById('tech-grid');
        grid.innerHTML = '';
        
        const possibleUpgrades = [
            { name: 'RAPID DIFFUSION VENTS', category: 'WEAPONS' },
            { name: 'CHITIN-PIERCING TIP', category: 'WEAPONS' },
            { name: 'REACTIVE PLATING', category: 'SURVIVAL' },
            { name: 'O2 RECYCLER', category: 'SURVIVAL' },
            { name: 'SHIELD OVERCLOCK', category: 'SURVIVAL' },
            { name: 'KINETIC DAMPENERS', category: 'LOCOMOTION' },
            { name: 'HMBT HARDPOINT', category: 'EVOLUTION' },
            { name: 'SYNAPTIC ACCELERATOR', category: 'EVOLUTION' }
        ];

        const applied = this.battle.appliedUpgrades;
        const abilities = this.battle.player.abilities;
        
        // Render Passive Nodes
        possibleUpgrades.forEach(tech => {
            const count = applied.filter(a => a.name === tech.name).length;
            this.createTechNode(grid, tech.name, tech.category, count);
        });

        // Render Active Ability Nodes
        this.createTechNode(grid, 'ENERGY OVERLOAD [Q]', 'ACTIVE ABILITY', abilities.OVERDRIVE.unlocked ? 1 : 0);
        this.createTechNode(grid, 'KINETIC REPEL [F]', 'ACTIVE ABILITY', abilities.SHIELD.unlocked ? 1 : 0);
    }

    createTechNode(container, name, category, count) {
        const node = document.createElement('div');
        node.className = `tech-node ${count > 0 ? 'active' : ''}`;
        node.innerHTML = `
            <div style="color: #00ffcc; font-weight: bold;">${name}</div>
            <div style="font-size: 0.7rem; opacity: 0.7;">CATEGORY: ${category}</div>
            <div style="margin-top: 5px; color: ${count > 0 ? '#00ffcc' : '#444'};">LEVEL: ${count}</div>
            ${count > 0 ? '<div style="position: absolute; top: 5px; right: 10px; color: #00ffcc;">✓</div>' : ''}
        `;
        container.appendChild(node);
    }

    showSlide(isAttract = false) {
        if (!this.introSlides || this.introSlides.length === 0) return;
        
        const index = Math.max(0, Math.min(this.currentSlide, this.introSlides.length - 1));
        const slide = this.introSlides[index];
        if (!slide) return;

        const container = document.getElementById('slide-container');
        const slideshow = document.getElementById('intro-slideshow');
        if (!slideshow || !container) return;

        slideshow.style.display = 'flex';
        slideshow.style.backgroundImage = `url(${slide.img})`;
        slideshow.style.backgroundSize = 'cover';
        slideshow.style.backgroundPosition = 'center';
        
        const scoreContainer = document.getElementById('scrolling-scores-container');
        if (scoreContainer) {
            const isScoreBoard = slide.type === 'SCORE_BOARD';
            scoreContainer.style.display = isScoreBoard ? 'block' : 'none';
            if (isScoreBoard) this.updateScrollingScores();
        }

        const isScoreBoard = slide.type === 'SCORE_BOARD';
        const isTally = slide.type === 'TALLY';
        let tallyHtml = '';
        if (isTally && typeof TALLY_ROWS !== 'undefined' && TALLY_ROWS) {
            const rows = TALLY_ROWS.map((r) =>
                `<tr><td style="color:#00ffcc;padding:2px 8px 2px 0;white-space:nowrap">${r.lang}</td><td style="text-align:right;color:#ffff00;padding:2px 8px">${r.lines.toLocaleString()}</td><td style="text-align:right;color:#aaa;padding:2px 8px">${r.files}</td><td style="color:#ccc;padding:2px 0;font-size:0.7rem">${r.what}</td></tr>`
            ).join('');
            tallyHtml = `<div style="max-height:320px;overflow:auto;text-align:left;font-family:'Share Tech Mono',monospace;font-size:0.75rem;margin-top:10px">
              <div style="color:#ffff00;margin-bottom:6px">hand-written source, v${TALLY_VERSION} — regenerated by tools/linecount.py</div>
              <table style="width:100%;border-collapse:collapse">${rows}
              <tr><td style="color:#00ffcc;padding-top:8px"><b>HAND-WRITTEN</b></td><td style="text-align:right;color:#ffff00;padding-top:8px"><b>${(TALLY_TOTALS.codeLines||0).toLocaleString()}</b></td><td></td><td></td></tr>
              </table>
              <div style="margin-top:8px;color:#00ffcc">GRAND TOTAL: ${(TALLY_TOTALS.grand||0).toLocaleString()} lines</div>
              <div style="margin-top:6px;color:#888;font-size:0.7rem">Zig hashes the swarm. Rust keeps the chitin ledger. Go names the taxa. WAT mixes the chunk. C ticks the oxygen. Grain prices the cordon. Each language has a job.</div>
              <div style="margin-top:6px;color:#888;font-size:0.7rem">Odin holds the belt law: eight belts of nine theatres, each with its own partial pressure, so the frost flank drains a suit a third faster than the city spine. D builds the CONPLAN legality of all sixty-four layout archetypes at compile time — a column is illegal in a ring before the swarm is spawned. AssemblyScript gates the taxon name behind a broken signal.</div>
              <div style="margin-top:6px;color:#888;font-size:0.7rem">The ground is a Tile Ledger. Accents frost and cinder the theatres. The overmap traces a CONPLAN plate and a pen-plotter rose. The 72 theatres sit in a cube. Ornaments quote the score. Each format has a job.</div>
              <div style="margin-top:6px;color:#888;font-size:0.7rem">The radio speaks from a Voice Ledger: the same tokenising trick the ground tiles use, applied to phrases. Two thousand one hundred and eleven lines across twenty-eight event points share twelve hundred words, so the bank is smaller than its own plain text. The voices are your own browser's, shaped by a pitch profile and a bitcrusher &mdash; nothing was ever uploaded to make them.</div>
              <div style="margin-top:6px;color:#888;font-size:0.7rem">The V-scan taxon plate is a Quake sprite — IDSP v1, indices in the .spr and colours in a 768-byte palette lump beside it, the way id shipped gfx/palette.lmp. The HUD chrome is a Sprite Ledger of six 32&times;32 indexed plates sharing one tile dictionary.</div>
              <div style="margin-top:8px;color:#00ffcc;font-size:0.7rem">${(typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT && typeof window.SPIRACLE_POLYGLOT.proofLine === 'function') ? window.SPIRACLE_POLYGLOT.proofLine() : 'modules still loading — the twins answer'}</div>
              <div style="margin-top:4px;color:#666;font-size:0.65rem">F3 field audio. Esc exits.</div>
            </div>`;
        }
        
        const metadata = `
            <div style="margin-top: 10px; display: flex; justify-content: space-between; align-items: center; width: 100%; font-size: 0.8rem; color: #00ffcc; opacity: 0.6; font-weight: bold;">
                <div>[LOG VERSION 6.30]</div>
                <div>${index + 1} / ${this.introSlides.length}</div>
            </div>
        `;

        const engagementPrompt = !isAttract ? `
            <div style="margin-top: 15px; font-size: 1.1rem; color: #00ffcc; text-align: center; border: 1px dashed #00ffcc; padding: 10px; background: rgba(0, 20, 20, 0.5);">
                PRESS [SPACE] TO <span style="color:#ffff00">ENGAGE</span> IMMEDIATELY
            </div>
            <div style="margin-top: 8px; font-size: 0.8rem; color: #ffff00; text-align: center; opacity: 0.8;">
                PRESS [X] OR CLICK CONTINUE TO VIEW MORE INTEL
            </div>
            ${metadata}
        ` : metadata;

        container.innerHTML = `
            <div style="background: rgba(0,0,0,0.85); padding: 40px; border: 3px solid #00ffcc; border-radius: 4px; width: 600px; box-shadow: 0 0 30px rgba(0,255,204,0.3); position: relative; z-index: 100;">
                <h1 style="color: #00ffcc; margin-top: 0; font-size: 2.5rem; border-bottom: 2px solid #00ffcc; padding-bottom: 10px;">${slide.title}</h1>
                <p style="font-size: 1.3rem; line-height: 1.6; font-family: 'Share Tech_Mono'; color: #eee; margin-bottom: 10px;">${isTally ? '' : slide.text}</p>
                ${tallyHtml}
                
                ${isScoreBoard ? engagementPrompt : ''}

                <div style="${isScoreBoard ? 'height: 320px;' : 'margin-top: 20px;'}">
                    <!-- Scrolling Corridor -->
                </div>

                ${!isScoreBoard ? engagementPrompt : ''}
            </div>
        `;
        
        if (isAttract) {
            slideshow.style.zIndex = '50';
            const nextBtnParent = document.getElementById('slide-next-btn')?.parentElement;
            if (nextBtnParent) nextBtnParent.style.display = 'none';
        } else {
            slideshow.style.zIndex = '110';
            const nextBtnParent = document.getElementById('slide-next-btn')?.parentElement;
            if (nextBtnParent) nextBtnParent.style.display = 'block';
        }
    }

    saveHighScore() {
        const name = document.getElementById('player-name').value || "AAA";
        const score = this.chitin;
        const stage = this.stage;
        const isWinner = this.isWinner || false;
        
        const highScores = JSON.parse(localStorage.getItem('spiracle_scores') || '[]');
        highScores.push({ name, score, stage, isWinner });
        highScores.sort((a, b) => b.score - a.score);
        const hsMax = window.spiDesktop ? 20 : 10;
        localStorage.setItem('spiracle_scores', JSON.stringify(highScores.slice(0, hsMax)));
        try { if (window.spiSteam) window.spiSteam.consider({ score: true, chitin: score, stage: stage, win: isWinner }); } catch (e) {}

        // Hide game-over entry screen and show the high score scroll
        // hiscorebgm keeps playing — we don't switch to title yet
        this._enterHighscoreScroll();
    }

    // Transition into the looping high score scroll display.
    // hiscorebgm continues playing. X exits to title, Space exits to new game.
    _enterHighscoreScroll() {
        this._highscoreScrollActive = true;

        // Hide the initials-entry game-over screen
        document.getElementById('game-over').style.display = 'none';
        document.getElementById('ui-container').style.display = 'none';

        // Rebuild the title screen underneath (3D scenes, scrolling scores)
        if (!this.titleSceneManager) {
            this.titleSceneManager = new TitleSceneManager('battle-scene-left', 'battle-scene-right');
            this.initTitleEffects();
        }
        this.updateScrollingScores();
        this.startAttractMode(); // attract mode scrolls slides including SCORE_BOARD

        document.getElementById('start-screen').style.display = 'flex';

        // Inject a small overlay hint so the player knows their controls
        if (!document.getElementById('hiscore-overlay')) {
            const overlay = document.createElement('div');
            overlay.id = 'hiscore-overlay';
            overlay.style.cssText = `
                position: fixed;
                bottom: 80px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(0,10,5,0.92);
                border: 2px solid #00ffaa;
                color: #00ffaa;
                font-family: 'Press Start 2P', cursive;
                font-size: 8px;
                padding: 10px 20px;
                z-index: 9999;
                text-align: center;
                line-height: 16px;
                pointer-events: none;
                box-shadow: 0 0 15px rgba(0,255,170,0.4);
            `;
            overlay.innerHTML = '[SPACE] NEW MISSION &nbsp;|&nbsp; [X] RETURN TO TITLE';
            document.body.appendChild(overlay);
        }

        // hiscorebgm is already playing — no music switch here
        console.log('[GameManager] Entered highscore scroll — hiscorebgm continues');
    }

    // Exit the highscore scroll state.
    // startGame = true: switch directly to gameplay music and start session.
    // startGame = false: switch to titlebgm and sit on the title screen.
    _exitHighscoreScroll(startNewGame = false) {
        this._highscoreScrollActive = false;

        const overlay = document.getElementById('hiscore-overlay');
        if (overlay) overlay.remove();

        if (startNewGame) {
            // Space path: go straight into a new game session
            this.startGame();
        } else {
            // X path: return to title with titlebgm
            this.returnToTitle();
        }
    }

    showHighScores() {
        const highScores = JSON.parse(localStorage.getItem('spiracle_scores') || '[]');
        const list = document.getElementById('high-score-list');
        list.innerHTML = highScores.map((s, i) => {
            const winnerIcon = s.isWinner ? '<span class="winner-icon">★</span>' : '';
            return `<li>${i + 1}. ${winnerIcon}${s.name} --- ${s.score} CHITIN (STAGE ${s.stage || 1})</li>`;
        }).join('');
        document.getElementById('high-score-modal').style.display = 'flex';
        this.updateScrollingScores();
    }

    updateScrollingScores() {
        const highScores = JSON.parse(localStorage.getItem('spiracle_scores') || '[]');
        const container = document.getElementById('scrolling-scores-content');
        if (!container) return;

        if (highScores.length === 0) {
            container.innerHTML = '<div class="score-item">NO BATTLE RECORDS FOUND</div>';
            return;
        }

        container.innerHTML = highScores.map((s, i) => {
            const winnerIcon = s.isWinner ? '<span class="winner-icon">★</span>' : '';
            return `<div class="score-item">${i + 1}. ${winnerIcon}${s.name} --- ${s.score} [S${s.stage || 1}]</div>`;
        }).join('');
    }

    showStrategicHub(currentChitin) {
        this.chitin += currentChitin;
        this.wave++;
        this.battle.isPaused = true;
        this.strategicHub.show(this.chitin);
        document.getElementById('ui-container').style.display = 'none'; // Hide all HUD in hub
        audio.stopAmbient();
    }

    upgradeWeapon(type) {
        audio.playUIClick();
        if (type === 'SLAP') {
            this.battle.player.shootDelay *= 0.5;
            this.battle.player.weapon.material.color.set(0xff4400);
        }
    }

    setAmmoType(type) {
        audio.playUIClick();
        this.battle.player.activeAmmo = type;
    }

    upgradePlayer(type) {
        audio.playUIClick();
        if (type === 'ARMOR') {
            this.battle.player.health = Math.min(this.battle.player.health + 50, 150);
        }
    }

    upgradeDrones() {
        audio.playUIClick();
        const currentLevel = this.battle.player.droneLevel || 0;
        if (currentLevel < 8) {
            this.battle.player.setDroneLevel(currentLevel + 1);
            this.battle.appliedUpgrades.push({ 
                name: `ASSISTOR DRONE MK ${currentLevel + 1}`, 
                msg: `Orbital assistor system upgraded to Level ${currentLevel + 1}`,
                timestamp: Date.now()
            });
        }
    }

    modifyEnvironment(type) {
        audio.playUIClick();
        if (type === 'THERMOBARIC') {
            this.battle.waveCount = Math.max(0, this.battle.waveCount - 1);
            this.battle.scene.fog.color.set(0x330000);
        }
    }

    modifyEnemyAI(type) {
        audio.playUIClick();
        if (type === 'PYRETHROID') {
            this.battle.enemies.forEach(e => {
                e.speed *= 0.5;
            });
        }
    }

    winGame() {
        audio.playUIClick();
        if (this.strategicHub) this.strategicHub.hide();
        this.started = false;
        if (this.battle) {
            this.battle.isPaused = true;
            this.chitin = this.battle.chitinSamples;
        }

        // SUPER BONUS for winning the game
        const superBonus = 25000;
        this.chitin += superBonus;
        
        // Calculate Ending based on Loyalty
        let avgLoyalty = 0;
        let mindControlEvents = 0;
        if (this.battle) {
            const livingAllies = this.battle.allies;
            if (livingAllies.length > 0) {
                avgLoyalty = livingAllies.reduce((sum, a) => sum + a.loyalty, 0) / livingAllies.length;
            }
            mindControlEvents = this.battle.totalMindControlledEvents;
        }

        import('./lore.js').then(module => {
            const { ENDINGS } = module;
            let finalEnding = ENDINGS.HALFEARTED_BETRAYAL;

            if (mindControlEvents > 5) {
                finalEnding = ENDINGS.SWARM_SUBJUGATION;
            } else if (avgLoyalty > 0.8) {
                finalEnding = ENDINGS.STAUNCH_LOYALTY;
            } else if (avgLoyalty > 0.5 && this.chitin > 10000) {
                finalEnding = ENDINGS.MERCENARY_ASCENDANCE;
            }

            const winUI = document.createElement('div');
            winUI.id = 'win-screen'; 
            winUI.style.position = 'absolute';
            winUI.style.top = '0';
            winUI.style.left = '0';
            winUI.style.width = '100%';
            winUI.style.height = '100%';
            winUI.style.background = 'rgba(0, 10, 10, 0.95)';
            winUI.style.color = '#00ffcc';
            winUI.style.display = 'flex';
            winUI.style.flexDirection = 'column';
            winUI.style.alignItems = 'center';
            winUI.style.justifyContent = 'center';
            winUI.style.padding = '40px';
            winUI.style.textAlign = 'center';
            winUI.style.zIndex = '2000';
            winUI.style.fontFamily = 'Orbitron';
            
            winUI.innerHTML = `
                <h1 style="font-size: 3rem; margin-bottom: 10px; border-bottom: 2px solid #00ffcc; color: #ffff00; text-shadow: 0 0 20px rgba(255,255,0,0.5);">CELEBRATORY PROTOCOL ENGAGED</h1>
                <h2 style="font-size: 2rem; margin-bottom: 20px;">${finalEnding.title}</h2>
                <p style="font-family: 'Share Tech Mono'; font-size: 1.4rem; max-width: 800px; line-height: 1.6; margin-bottom: 30px;">${finalEnding.description}</p>
                <div style="background: rgba(0,255,204,0.1); padding: 20px; border: 1px dashed #00ffcc; margin-bottom: 30px;">
                    <div style="font-size: 0.9rem; opacity: 0.7;">MISSION STATISTICS:</div>
                    <div style="font-size: 1.2rem; color: #ffff00;">WINNER SUPER BONUS: +${superBonus}</div>
                    <div style="font-size: 1.2rem;">FINAL CHITIN RECOVERED: ${this.chitin}</div>
                    <div style="font-size: 1.2rem;">AVERAGE SQUAD LOYALTY: ${Math.floor(avgLoyalty * 100)}%</div>
                    <div style="font-size: 1.2rem;">BIOLOGICAL HIJACKINGS: ${mindControlEvents}</div>
                </div>
                <button class="choice-btn" id="win-record-btn" style="padding: 15px 40px; font-size: 1.2rem;">SUBMIT TO BATTLE RECORDS</button>
            `;
            document.body.appendChild(winUI);
            
            document.getElementById('win-record-btn').onclick = () => {
                winUI.remove();
                this.showGameOver(true);
            };
        });
    }

    showGameOver(isWin = false) {
        this.isWinner = isWin;
        const paPlay = typeof window !== 'undefined' && window.SPIRACLE_POLYASSET;
        if (paPlay && typeof paPlay.playOrnament === 'function') paPlay.playOrnament(isWin ? 'flourish' : 'toll');
        const gameOverEl = document.getElementById('game-over');
        const titleEl = gameOverEl.querySelector('h1');
        const descEl = gameOverEl.querySelector('p');

        // v3.50 SPIRACLE MASTERY
        let masteryStr = '\u2605';
        try {
            const poly = (typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT) ? window.SPIRACLE_POLYGLOT : null;
            const K = (typeof window !== 'undefined' && window.SPIRACLE_KERNEL) ? window.SPIRACLE_KERNEL : null;
            const ch = (this.chitin || (this.battle && this.battle.chitinSamples) || 0) | 0;
            const st = (this.stage || 1) | 0;
            const wv = (this.wave || 1) | 0;
            const stars = (poly && typeof poly.masteryStars === 'function')
                ? poly.masteryStars(ch, st, wv, isWin ? 1 : 0)
                : (K ? K.mastery_stars(ch, st, wv, isWin ? 1 : 0)
                : (isWin ? 3 : (ch >= 5000 || st >= 3 ? 2 : 1)));
            masteryStr = stars >= 3 ? '\u2605\u2605\u2605' : (stars === 2 ? '\u2605\u2605' : '\u2605');
            this._spiracleMastery = stars;
        } catch (e) {}

        if (isWin) {
            titleEl.innerText = "CHITIN ASCENDANCE";
            titleEl.style.color = "#ffff00";
            descEl.innerText = "The Hive has been pacified... for now.  SPIRACLE MASTERY " + masteryStr;
        } else {
            titleEl.innerText = "EXTINCTION EVENT";
            titleEl.style.color = "#ff4444";
            descEl.innerText = "Humanity has failed to adapt.  SPIRACLE MASTERY " + masteryStr;
        }

        if (this.battle) {
            if (!isWin) this.chitin = this.battle.chitinSamples; // Sync score only if not win (win already boosted)
            
            // Arcade Continue Detection: Near boss or boss active
            const nearBoss = this.battle.bossIntensityFactor > 0.2;
            const hasBoss = this.battle.enemies.some(e => e.isBoss && e.isAlive);
            
            if (nearBoss || hasBoss) {
                this.continueData = {
                    chitin: this.battle.chitinSamples,
                    upgrades: [...this.battle.appliedUpgrades],
                    objectives: [...this.battle.completedObjectives],
                    position: this.battle.player.mesh.position.clone(),
                    abilities: JSON.parse(JSON.stringify(this.battle.player.abilities)),
                    stage: this.stage
                };
                document.getElementById('continue-btn').style.display = 'inline-block';
            } else {
                this.continueData = null;
                document.getElementById('continue-btn').style.display = 'none';
            }

            this.battle.isPaused = true;
            this.battle.cleanup();
        }
        this.started = false;
        document.getElementById('game-over').style.display = 'flex';
        document.getElementById('ui-container').style.display = 'none'; // Hide HUD on game over
        audio.stopAmbient();

        // Clear any queued radio messages so they don't bleed into the splash screen
        if (this.radio) this.radio.clearQueue();

        // Switch to high score music
        if (this.music) this.music.playHighScoreMusic();

        // Auto-focus the name input for initials
        setTimeout(() => {
            const input = document.getElementById('player-name');
            if (input) {
                input.focus();
                input.value = "";
            }
        }, 100);
    }

    animate(currentTime) {
        requestAnimationFrame((t) => this.animate(t));
        const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.1);
        this.lastTime = currentTime;

        if (this.strategicHub && this.strategicHub.isActive) {
            this.strategicHub.update(deltaTime);
            this.renderer.render(this.strategicHub.scene, this.strategicHub.camera);
            return;
        }

        if (this.started && this.battle) {
            this.battle.update(deltaTime);
            this.renderer.render(this.battle.scene, this.battle.camera);

            // Update Loyalty HUD
            const loyaltyHud = document.getElementById('loyalty-hud');
            if (loyaltyHud && this.battle.allies.length > 0) {
                let html = '<div style="margin-bottom:5px; border-bottom:1px solid #00ffcc;">SQUAD COHESION</div>';
                this.battle.allies.forEach(ally => {
                    const color = ally.isMindControlled ? '#ff00ff' : ally.personality.color;
                    const status = ally.isMindControlled ? 'COMPROMISED' : ally.personality.name;
                    html += `
                        <div style="margin-bottom: 2px; color: ${color}">
                            ${ally.name} (${ally.type.replace(/_/g, ' ')}) [${status}]: ${Math.floor(ally.loyalty * 100)}%
                        </div>
                    `;
                });
                loyaltyHud.innerHTML = html;
            } else if (loyaltyHud) {
                loyaltyHud.innerHTML = '';
            }

            const ticker = document.getElementById('intel-ticker-content');
            if (ticker && Math.random() < 0.01) {
                const lines = [
                    "[CONPLAN 8888] IN EFFECT...",
                    `${EntomologyNamer.generate('INTEL_1')}: THERMOBARICS OPTIMAL FOR NESTS`,
                    `${EntomologyNamer.generate('INTEL_2')}: LOGISTICAL FAILURE IMMINENT`,
                    `${EntomologyNamer.generate('INTEL_3')}: THE QUEEN BREATHES...`,
                    "HMBT CLASS: MANTIS DETECTED",
                    "PYRETHROID LEVELS: NOMINAL",
                    "TRACHEAL DIAMETER: 5.2MM AND INCREASING",
                    "GANGLIONIC ACTIVITY: HYPER-REFLEXIVE",
                    "PHEROMONE DENSITY: LETHAL CONCENTRATION",
                    "HEMOLYMPH TOXICITY: 45% ACIDIC",
                    "METABOLIC HEAT: EXCEEDING VENTING CAPACITY",
                    "THORACIC PUMPING FREQUENCY: 250HZ",
                    "CHITIN DENSITY: MINERALIZED CALCIUM OVERFLOW",
                    "SWARM INTELLIGENCE: DECENTRALIZED OVERRIDE"
                ];
                ticker.innerText = "INTEL: " + lines[Math.floor(Math.random() * lines.length)] + " --- " + lines[Math.floor(Math.random() * lines.length)];
            }
        }
    }
}

// Hold the instance on window. It was constructed and dropped, so nothing —
// not the console, not tools/smoke_page.mjs — could reach the running session
// to drive or inspect it.
window.SPIRACLE_GAME = new GameManager();
try { if (window.spiSteam) window.spiSteam.consider({ launch: true }); } catch (e) {}
