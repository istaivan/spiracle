import { audio } from './AudioManager.js';
import { EntomologyNamer } from './EntomologyNamer.js';
import { PLOT_ARC } from './lore.js';

export class RadioManager {
    constructor(game) {
        this.game = game;
        this.isIntercepting = false;
        this.decryptProgress = 0;
        this.currentFaction = 'COMMAND';
        this.messageQueue = [];
        this.isDisplaying = false;
        
        // --- Individual Tracking for "Factor of 20" variety ---
        this.individuals = new Map(); // name -> Individual data
        this.individualCounter = 0;
        this._voiceBank = null;
        this.loadVoiceBank();

        this.factions = {
            COMMAND: {
                name: 'CENTRAL COMMAND',
                portraits: [
                    'assets/portrait_command_uniform.webp',
                    'assets/portrait_command-png.webp',
                    'assets/portrait_commander_male_senior-webp.webp',
                    'assets/portrait_commander_female_stern-webp.webp'
                ],
                color: '#00ccff',
                style: 'formal'
            },
            CARTEL: {
                name: 'CHITIN CARTEL',
                portraits: [
                    'assets/portrait_cartel_uniform.webp',
                    'assets/portrait_mercenary_female_tough-webp.webp',
                    'assets/portrait_heavy-png.webp'
                ],
                color: '#ffaa00',
                style: 'rugged'
            },
            ANALYST: {
                name: 'BIO ANALYST',
                portraits: [
                    'assets/portrait_analyst_uniform.webp',
                    'assets/portrait_analyst_female_young-webp.webp'
                ],
                color: '#00ffaa',
                style: 'clinical'
            },
            SIGNALS: {
                name: 'SIGNALS INTEL',
                portraits: [
                    'assets/portrait_signals_uniform.webp',
                    'assets/portrait_signals_male_tech-webp.webp',
                    'assets/portrait_scout-png.webp'
                ],
                color: '#4488ff',
                style: 'tech'
            },
            SWARM: {
                name: 'HMBT INTERCEPT',
                portraits: ['assets/portrait_swarm_intercept.webp'],
                color: '#ff00ff',
                style: 'glitch'
            },
            NEUTRAL: {
                name: 'CIVILIAN RELIEF',
                portraits: [
                    'assets/portrait_civilian_male_scared-webp.webp',
                    'assets/portrait_civilian_female_brave-webp.webp'
                ],
                color: '#ffffff',
                style: 'rugged'
            },
            VANGUARD: {
                name: 'EXTERMINATOR VANGUARD',
                portraits: [
                    'assets/portrait_vanguard-png.webp',
                    'assets/portrait_vanguard_masked-webp.webp'
                ],
                color: '#00ffcc',
                style: 'tech'
            }
        };

        this.setupUI();
    }

    getIndividual(factionKey) {
        // Create an individual key to keep people persistent within a session
        // We'll generate a few dozen individuals per faction over time
        const faction = this.factions[factionKey];
        if (!faction) return null;

        // Roughly 20 individuals per major faction
        const individualId = Math.floor(Math.random() * 20);
        const key = `${factionKey}_${individualId}`;

        if (!this.individuals.has(key)) {
            const name = EntomologyNamer.generate(key);
            const portrait = faction.portraits[Math.floor(Math.random() * faction.portraits.length)];
            const pitchShift = 0.8 + Math.random() * 0.4; // 0.8 to 1.2
            const rateShift = 0.9 + Math.random() * 0.2; // 0.9 to 1.1

            this.individuals.set(key, { name, portrait, pitchShift, rateShift });
        }

        return this.individuals.get(key);
    }

    setupUI() {
        if (document.getElementById('radio-interface')) return;

        const container = document.createElement('div');
        container.id = 'radio-interface';
        container.style.cssText = `
            position: fixed;
            bottom: 115px;
            left: 20px;
            width: 420px;
            height: 140px;
            background: rgba(0, 10, 20, 0.9);
            border: 2px solid #00ccff;
            border-radius: 4px;
            display: none;
            flex-direction: row;
            align-items: center;
            padding: 12px;
            font-family: 'Courier New', Courier, monospace;
            color: #fff;
            z-index: 1000;
            overflow: hidden;
            box-shadow: 0 0 30px rgba(0, 204, 255, 0.2);
            pointer-events: auto;
            cursor: pointer;
        `;

        container.innerHTML = `
            <div id="radio-portrait-container" style="width: 110px; height: 110px; border: 1px solid #00ccff; margin-right: 15px; position: relative; background: #000; overflow: hidden; flex-shrink: 0;">
                <img id="radio-portrait" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.9; display: none; filter: sepia(0.3) contrast(1.1);">
                <div id="radio-cockpit-overlay" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 8px solid rgba(34,34,34,0.5); border-radius: 5px; box-sizing: border-box; display: none; pointer-events: none; z-index: 5;">
                    <div style="position: absolute; top: -2px; left: -2px; width: 15px; height: 15px; border-top: 2px solid #00ffcc; border-left: 2px solid #00ffcc;"></div>
                    <div style="position: absolute; top: -2px; right: -2px; width: 15px; height: 15px; border-top: 2px solid #00ffcc; border-right: 2px solid #00ffcc;"></div>
                </div>
                <div id="radio-glitch-overlay" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: repeating-linear-gradient(0deg, rgba(0,255,204,0.05), rgba(0,255,204,0.05) 1px, transparent 1px, transparent 2px); pointer-events: none; opacity: 0.5;"></div>
            </div>
            <div style="flex: 1; display: flex; flex-direction: column; height: 100%;">
                <div id="radio-faction-name" style="font-size: 0.65rem; opacity: 0.7; color: #00ccff; margin-bottom: 2px; text-transform: uppercase; letter-spacing: 2px;"></div>
                <div id="radio-individual-name" style="font-size: 0.9rem; font-weight: bold; color: #fff; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 1px; text-shadow: 0 0 5px currentColor;"></div>
                <div id="radio-message" style="font-size: 0.8rem; line-height: 1.3; flex: 1; overflow: hidden; font-family: 'Share Tech Mono';"></div>
                <div id="radio-decrypt-bar-container" style="width: 100%; height: 12px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 2px; margin-top: 5px; display: none; overflow: hidden;">
                    <div id="radio-decrypt-bar" style="width: 0%; height: 100%; background: #ff00ff; box-shadow: 0 0 15px #ff00ff; transition: width 0.1s;"></div>
                </div>
            </div>
        `;

        document.body.appendChild(container);
        
        const interference = document.getElementById('full-screen-interference') || document.createElement('div');
        if (!interference.id) {
            interference.className = 'bug-interference';
            interference.id = 'full-screen-interference';
            document.body.appendChild(interference);
        }

        this.ui = {
            container,
            portrait: document.getElementById('radio-portrait'),
            cockpit: document.getElementById('radio-cockpit-overlay'),
            factionName: document.getElementById('radio-faction-name'),
            individualName: document.getElementById('radio-individual-name'),
            message: document.getElementById('radio-message'),
            decryptBarContainer: document.getElementById('radio-decrypt-bar-container'),
            decryptBar: document.getElementById('radio-decrypt-bar'),
            glitch: document.getElementById('radio-glitch-overlay'),
            interference: interference
        };

        this.skipRequested = false;
        this._tape = [];
        this._ensureTape();

        container.onclick = () => {
            if (this.isDisplaying) {
                this.skipRequested = true;
                audio.playUIClick();
            }
        };
    }

    _ensureTape() {
        if (document.getElementById('radio-tape')) return;
        const tape = document.createElement('div');
        tape.id = 'radio-tape';
        tape.style.cssText = 'position:fixed;bottom:8px;left:50%;transform:translateX(-50%);width:min(720px,90vw);font-family:"Share Tech Mono",monospace;font-size:0.7rem;color:#00ffcc;opacity:0.7;pointer-events:none;z-index:90;text-align:left;text-shadow:0 0 6px #003333;';
        document.body.appendChild(tape);
    }

    _pushTape(who, text) {
        this._ensureTape();
        const line = String(text || '').replace(/<[^>]+>/g, '').slice(0, 96);
        this._tape = this._tape || [];
        this._tape.unshift((who || 'COMM') + ': ' + line);
        if (this._tape.length > 3) this._tape.length = 3;
        const el = document.getElementById('radio-tape');
        if (el) el.innerHTML = this._tape.map((t) => '<div>' + t + '</div>').join('');
    }

    /**
     * THE VOICE LEDGER. Load the tokenised dialogue bank once. VLD first, JSON
     * twin second — the radio must still speak if the decoder never loads.
     */
    async loadVoiceBank() {
        if (this._voiceBank || this._voiceBankPending) return this._voiceBank;
        this._voiceBankPending = true;
        try {
            const pa = typeof window !== 'undefined' && window.polyasset;
            if (pa && typeof pa.voices === 'function') {
                const hit = await pa.voices('./polyasset/voice/spiracle.vld');
                if (hit && hit.ok) {
                    this._voiceBank = hit.bank;
                    this._voiceBankFrom = hit.from;
                }
            }
        } catch (_) { /* the game speaks its inline lines instead */ }
        return this._voiceBank;
    }

    /**
     * Speak a line for an EVENT POINT rather than a hard-coded string.
     *
     * Picks among the bank's lines for this event, prefers a faction if one is
     * asked for, fills the runtime slots from live state, and hands it to the
     * existing radio path — so the timbre is unchanged: same voice profile,
     * same squelch, same bitcrusher. Only the words are new.
     *
     * Returns false when the bank has nothing for this event, so callers can
     * fall back to whatever they said before.
     */
    speakEvent(eventName, opts = {}) {
        const bank = this._voiceBank;
        if (!bank || !bank.byEvent) { this.loadVoiceBank(); return false; }
        let pool = bank.byEvent[eventName];
        if (!pool || !pool.length) return false;
        if (opts.faction) {
            const narrowed = pool.filter((l) => l.faction === opts.faction);
            if (narrowed.length) pool = narrowed;
        }
        // Do not repeat the last line for this event back-to-back, and prefer a
        // different SPEAKER from the one who just talked — a changed voice reads
        // as variety far faster than a changed sentence.
        this._lastSpoken = this._lastSpoken || Object.create(null);
        // THE EARLY TILT. Band 1 lines are written for the first fifth of the
        // campaign by stage order — they assume the player has not seen this
        // before, which stops being true around stage 7 of 32. While the
        // campaign is early we prefer them, so the density a new player meets
        // is the highest density in the game; after that they fall away and
        // never sound wrong.
        let pool2 = pool;
        if (this.isEarlyCampaign()) {
            const early = pool.filter((l) => l.band === 1);
            // Keep some band-0 in the mix so early does not mean monotonous.
            if (early.length && Math.random() < 0.7) pool2 = early;
        } else {
            const anyBand = pool.filter((l) => !l.band);
            if (anyBand.length) pool2 = anyBand;
        }
        pool = pool2;

        let candidates = pool;
        if (!opts.faction && this._lastFaction && pool.length > 1) {
            const others = pool.filter((l) => l.faction !== this._lastFaction);
            if (others.length) candidates = others;
        }
        let pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (candidates.length > 1 && pick.text === this._lastSpoken[eventName]) {
            pick = candidates[(candidates.indexOf(pick) + 1) % candidates.length];
        }
        this._lastSpoken[eventName] = pick.text;
        this._lastFaction = pick.faction;

        const text = this.fillSlots(pick.text, opts);
        this.queueMessage(pick.faction, text, false, opts.emotion || 'NEUTRAL');
        return true;
    }

    /** First fifth of the campaign by stage order: stages 1-6 of 32. */
    isEarlyCampaign() {
        const battle = this.game && this.game.battle;
        const done = (battle && battle.completedObjectives) ? battle.completedObjectives.length : 0;
        return done < 7;
    }

    /** Runtime slots. Build-time slots are already gone from the bank. */
    fillSlots(text, opts = {}) {
        const battle = this.game && this.game.battle;
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const idx = (battle && battle._theatreIndex != null) ? battle._theatreIndex : 31;
        const map = {
            $BELT: (battle && battle._beltName) || (poly && poly.beltName ? poly.beltName(idx) : 'CORDON BELT'),
            $O2: String(Math.floor((battle && battle.player && battle.player.oxygen) || 100)),
            $THEATRE: (battle && battle.currentRegionId) || 'THE CITY',
            $LAYOUT: (battle && battle.currentLayout && battle.currentLayout.id) || 'OPEN FIELD',
            $VERB: (poly && poly.conplanVerb && battle && battle.currentLayout)
                ? poly.conplanVerb((battle.currentLayout.code | 0)).name : 'DEPLOY WIDE',
            $LAWWORD: (poly && poly.beltLaw) ? String(poly.beltLaw(idx)).split(' — ')[0] : 'thin',
            $BOSS: opts.boss || 'the named engine',
            $FORM: opts.form || 'that formation',
            $TAXON: opts.taxon || 'an unidentified HMBT',
        };
        return String(text).replace(/\$[A-Z0-9_]+/g, (m) => (m in map ? map[m] : m));
    }

    queueMessage(factionKey, text, isIntercept = false, emotion = 'NEUTRAL', hasCockpit = false) {
        const individual = this.getIndividual(factionKey);
        this.messageQueue.push({ factionKey, text, isIntercept, emotion, hasCockpit, individual });
        if (!this.isDisplaying) {
            this.processQueue();
        }
    }

    async processQueue() {
        if (this.messageQueue.length === 0) {
            this.hide();
            return;
        }

        this.isDisplaying = true;
        this.skipRequested = false;
        const msg = this.messageQueue.shift();
        const faction = this.factions[msg.factionKey];
        const individual = msg.individual;

        // --- DYNAMIC HEADING & DISTANCE REPLACEMENT ---
        msg.text = this.processPlaceholders(msg.text);

        const interferenceFactor = audio.getInterferenceFactor ? audio.getInterferenceFactor() : 0.1;
        this.ui.interference.style.opacity = (interferenceFactor * 0.5).toString();
        
        if (interferenceFactor > 0.4) this.ui.container.classList.add('glitch-critical');
        else this.ui.container.classList.remove('glitch-critical');

        this.ui.factionName.innerText = faction.name;
        this.ui.factionName.style.color = faction.color;
        this.ui.individualName.innerText = individual ? individual.name : faction.name;
        this.ui.individualName.style.color = faction.color;
        this.ui.portrait.src = individual ? individual.portrait : faction.portraits[0];
        this.ui.portrait.style.display = 'block';
        this.ui.cockpit.style.display = msg.hasCockpit ? 'block' : 'none';
        this.ui.container.style.borderColor = faction.color;
        this.ui.container.style.display = 'flex';
        this.ui.container.classList.add('radio-active');
        this._pushTape(faction.name, msg.text);

        // Duck background music under radio voice
        if (this.game && this.game.music) {
            this.game.music.duck(0.72, 0.15);
        }

        await audio.init();
        
        // Pass individual voice traits
        const audioTraits = individual ? { pitch: individual.pitchShift, rate: individual.rateShift } : {};
        audio.playRadioMessage(msg.text, msg.factionKey, msg.emotion || 'NEUTRAL', audioTraits);
        
        if (msg.isIntercept) {
            this.startInterceptMode();
        } else {
            this.ui.decryptBarContainer.style.display = 'none';
            this.ui.interference.style.display = faction.style === 'glitch' ? 'block' : 'none';
            
            await this.typeWriter(msg.text);
            
            const waitTime = 2500;
            const startWait = Date.now();
            while (Date.now() - startWait < waitTime && !this.skipRequested) {
                await new Promise(r => setTimeout(r, 50));
            }

            this.isDisplaying = false;
            // Restore music volume after radio message ends
            if (this.game && this.game.music) {
                this.game.music.unduck(1.2);
            }
            this.processQueue();
        }
    }

    processPlaceholders(text) {
        // Only process if we have a battle/game reference
        if (!this.game || !this.game.battle || !this.game.battle.player) return text;
        
        const battle = this.game.battle;
        const playerPos = battle.player.mesh.position;
        
        // --- STAGE PROGRESSION PLACEHOLDERS ---
        const currentProgression = battle.completedObjectives.length;
        const nextStageIdx = currentProgression; // since it was just pushed, or if we use the length after push
        const nextStage = PLOT_ARC[nextStageIdx];

        if (text.includes('[STAGE_NEXT_NUMBER]')) {
            text = text.replace('[STAGE_NEXT_NUMBER]', (currentProgression + 1).toString());
        }
        if (text.includes('[STAGE_NEXT_TITLE]')) {
            text = text.replace('[STAGE_NEXT_TITLE]', nextStage ? nextStage.title : "FINAL VICTORY");
        }
        if (text.includes('[DISTANCE_NEXT_STAGE]')) {
            if (nextStage) {
                const dist = Math.floor(playerPos.distanceTo({ x: nextStage.coordinates.x, y: playerPos.y, z: nextStage.coordinates.z }) / 100);
                text = text.replace('[DISTANCE_NEXT_STAGE]', `${dist} CLICKS`);
            } else {
                text = text.replace('[DISTANCE_NEXT_STAGE]', '0 CLICKS');
            }
        }
        if (text.includes('[HEADING_NEXT_STAGE]')) {
            if (nextStage) {
                const objPos = { x: nextStage.coordinates.x, z: nextStage.coordinates.z };
                const heading = this.calculateHeading(playerPos, objPos);
                text = text.replace('[HEADING_NEXT_STAGE]', `HEADING ${this.formatHeading(heading)}`);
            } else {
                text = text.replace('[HEADING_NEXT_STAGE]', 'STATIONARY');
            }
        }

        // 1. Heading to Boss
        if (text.includes('[HEADING_BOSS]')) {
            const boss = battle.enemies.find(e => e.isBoss && e.isAlive);
            if (boss) {
                const heading = this.calculateHeading(playerPos, boss.mesh.position);
                text = text.replace('[HEADING_BOSS]', `HEADING ${this.formatHeading(heading)}`);
            } else {
                text = text.replace('[HEADING_BOSS]', 'UNKNOWN HEADING');
            }
        }

        // 2. Heading to Objective
        if (text.includes('[HEADING_OBJECTIVE]')) {
            const currentObj = battle.getCurrentObjective ? battle.getCurrentObjective() : null;
            if (currentObj) {
                const objPos = { x: currentObj.coordinates.x, z: currentObj.coordinates.z };
                const heading = this.calculateHeading(playerPos, objPos);
                text = text.replace('[HEADING_OBJECTIVE]', `HEADING ${this.formatHeading(heading)}`);
                
                // --- NEW: Add 3D Waypoint toward Objective ---
                const dir = new THREE.Vector3(Math.sin(heading * Math.PI / 180), 0, -Math.cos(heading * Math.PI / 180));
                const wpPos = playerPos.clone().add(dir.multiplyScalar(200)); // Place 200m away in that direction
                battle.addWaypoint(wpPos, 0x00ffcc, 15);
            } else {
                text = text.replace('[HEADING_OBJECTIVE]', 'UNKNOWN HEADING');
            }
        }

        // 3. Heading to Nearest Threat
        if (text.includes('[HEADING_THREAT]')) {
            const threat = battle.enemies.find(e => e.isAlive && !e.isDying);
            if (threat) {
                const heading = this.calculateHeading(playerPos, threat.mesh.position);
                text = text.replace('[HEADING_THREAT]', `HEADING ${this.formatHeading(heading)}`);
                
                // --- NEW: Add 3D Waypoint toward Threat ---
                const dir = new THREE.Vector3(Math.sin(heading * Math.PI / 180), 0, -Math.cos(heading * Math.PI / 180));
                const wpPos = playerPos.clone().add(dir.multiplyScalar(150));
                battle.addWaypoint(wpPos, 0xff4444, 10);
            } else {
                text = text.replace('[HEADING_THREAT]', 'NO IMMEDIATE THREATS');
            }
        }

        // 4. Distance to Objective
        if (text.includes('[DISTANCE_OBJECTIVE]')) {
            const currentObj = battle.getCurrentObjective ? battle.getCurrentObjective() : null;
            if (currentObj) {
                const dist = Math.floor(playerPos.distanceTo({ x: currentObj.coordinates.x, y: playerPos.y, z: currentObj.coordinates.z }) / 100);
                text = text.replace('[DISTANCE_OBJECTIVE]', `${dist} CLICKS`);
            } else {
                text = text.replace('[DISTANCE_OBJECTIVE]', 'UNKNOWN DISTANCE');
            }
        }

        return text;
    }

    calculateHeading(from, to) {
        // standard navigation: N=0, E=90, S=180, W=270
        // In this game's world: -Z is North
        const dx = to.x - from.x;
        const dz = to.z - from.z;
        
        // atan2(x, -z) gives angle in radians from North
        let angle = Math.atan2(dx, -dz) * (180 / Math.PI);
        if (angle < 0) angle += 360;
        return Math.floor(angle);
    }

    formatHeading(deg) {
        // Format as phonetic components: "one nine five"
        const s = deg.toString().padStart(3, '0');
        const words = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];
        return s.split('').map(digit => words[parseInt(digit)]).join(' ');
    }

    startInterceptMode() {
        if (this.game && this.game.battle && this.game.battle._say) {
            this.game.battle._say('INTERCEPT_OPEN', {}, 30000);
        }
        this.isIntercepting = true;
        this.decryptProgress = 0;
        this.ui.decryptBarContainer.style.display = 'block';
        this.ui.decryptBar.style.width = '0%';
        this.ui.message.innerHTML = '<span style="color: #ff00ff; font-weight: bold; animation: blink 0.5s infinite;">[BIOLOGICAL FREQUENCY BREACHED]</span><br>Reroute metabolic signal: Tap <span style="color: #00ffcc">[SPACE]</span>...';
        this.ui.interference.style.display = 'block';
        
        const onKeyPress = (e) => {
            if (e.code === 'Space' && this.isIntercepting) {
                const battle = this.game && this.game.battle;
                const ox = (battle && battle.player && battle.player.oxygen) || 100;
                const prof = (battle && typeof battle.chitinSamples === 'number')
                    ? Math.min(100, 20 + Math.floor(battle.chitinSamples / 500))
                    : 20;
                const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
                const step = (poly && typeof poly.radioDecryptStep === 'function')
                    ? poly.radioDecryptStep(ox | 0, prof | 0)
                    : 7;
                this.decryptProgress += step;
                this.ui.decryptBar.style.width = `${this.decryptProgress}%`;
                audio.playUIClick();
                
                // Visual feedback for each tap
                this.ui.container.style.transform = `scale(${1 + Math.random() * 0.1})`;
                setTimeout(() => { this.ui.container.style.transform = 'scale(1)'; }, 50);

                if (this.decryptProgress >= 100) {
                    window.removeEventListener('keydown', onKeyPress);
                    this.completeIntercept();
                }
            }
        };
        window.addEventListener('keydown', onKeyPress);

        // Auto-fail if not completed in 6 seconds (more urgency)
        setTimeout(() => {
            if (this.isIntercepting) {
                window.removeEventListener('keydown', onKeyPress);
                this.failIntercept();
            }
        }, (typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT && typeof window.SPIRACLE_POLYGLOT.vscanPulseMs === 'function')
            ? Math.max(3500, window.SPIRACLE_POLYGLOT.vscanPulseMs(50) * 4)
            : 6000);
    }

    async completeIntercept() {
        this.isIntercepting = false;
        this.ui.decryptBarContainer.style.display = 'none';
        this.ui.interference.style.display = 'none';

        // The briefing, not flavour: every broken signal buys naming rights.
        // AssemblyScript turns this count into an intel level; the Go namer
        // stays withheld until it clears.
        if (this.game && this.game.battle) {
            this.game.battle._decryptCount = (this.game.battle._decryptCount | 0) + 1;
            const lvl = this.game.battle._radioIntelLevel
                ? this.game.battle._radioIntelLevel() : 0;
            this._pushTape('SIGINT', lvl >= 2
                ? 'BINOMIAL NOMENCLATURE RELEASED — V-scan names the taxon'
                : 'GENUS RECOVERED — one more intercept for the binomial');
            if (this.game.battle._say) {
                this.game.battle._say(lvl >= 2 ? 'DECRYPT_BINOMIAL' : 'DECRYPT_GENUS', {}, 6000);
            }
        }
        
        const rewards = [
            "HMBT COORDINATES ACQUIRED. RADAR PINGS UPDATED.",
            "FREQ HIJACKED. ALLY METABOLISM STABILIZED.",
            "SWARM AMBUSH PREDICTED. SHIELD ARRAY OVERCLOCKED.",
            "PHEROMONE ENCRYPTION BROKEN. +250 CHITIN HARVESTED."
        ];
        const msg = rewards[Math.floor(Math.random() * rewards.length)];
        
        if (this.game.battle) {
            if (msg.includes("CHITIN")) {
                this.game.chitin += 250;
                this.game.battle.chitinSamples += 250;
            }
            if (msg.includes("STABILIZED")) {
                this.game.battle.allies.forEach(a => { if (a.loyalty < 1) a.loyalty += 0.15; });
            }
            if (msg.includes("SHIELD")) {
                this.game.battle.player.shield = this.game.battle.player.maxShield;
            }
        }

        await this.typeWriter(`DECRYPT SUCCESS: ${msg}`);
        await new Promise(r => setTimeout(r, 3000));
        this.isDisplaying = false;
        this.processQueue();
    }

    async failIntercept() {
        if (this.game && this.game.battle && this.game.battle._say) {
            this.game.battle._say('INTERCEPT_FAIL', {}, 20000);
        }
        this.isIntercepting = false;
        this.ui.decryptBarContainer.style.display = 'none';
        this.ui.interference.style.display = 'none';
        this.ui.message.innerHTML = '<span style="color: #ff0000; font-weight: bold;">[SIGNAL COLLAPSE - DECRYPTION ABORTED]</span>';
        await new Promise(r => setTimeout(r, 2000));
        this.isDisplaying = false;
        this.processQueue();
    }

    async typeWriter(text) {
        this.ui.message.innerHTML = '';
        const chars = text.split('');
        for (const char of chars) {
            if (!this.isDisplaying) return;
            if (this.skipRequested) {
                this.ui.message.innerHTML = text;
                return;
            }
            this.ui.message.innerHTML += char;
            if (Math.random() > 0.8) await new Promise(r => setTimeout(r, 10)); // Variable speed
            await new Promise(r => setTimeout(r, 20));
        }
    }

    hide() {
        this.ui.container.style.display = 'none';
        this.ui.container.classList.remove('radio-active');
        this.ui.interference.style.display = 'none';
        this.isDisplaying = false;
        // Restore music when radio fully closes
        if (this.game && this.game.music) {
            this.game.music.unduck(1.2);
        }
    }

    // Flush the queue and hide immediately — call when the game session ends
    // so no backlogged messages bleed into the splash/title screen.
    clearQueue() {
        this.messageQueue = [];
        this.skipRequested = true; // abort any in-progress typewriter
        this.isIntercepting = false;
        this.isDisplaying = false;
        this.hide();
    }
}
