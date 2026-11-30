import * as THREE from 'three';
import { audio } from './AudioManager.js';
import { EGGS } from './ExodusCatalog.js';

export class EasterEggManager {
    constructor(battle) {
        this.battle = battle;
        this.stats = {
            formationSwitches: 0,
            lastSwitchTime: 0,
            drillCounter: 0,
            perfectTimingWindow: false,
            timeSinceLastPurchase: 0,
            totalKills: 0,
            stationaryTime: 0,
            hasFoundLostPatrol: false,
            found: new Set()
        };

        this.activeBuffs = new Set();
        this.catalogEggs = Array.isArray(EGGS) ? EGGS : [];
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const n = this.catalogEggs.length || 48;
        this.sessionEggIndex = (poly && typeof poly.eggSlot === 'function')
            ? poly.eggSlot(8888, 48, n)
            : 0;
        this.sessionEggId = (this.catalogEggs[this.sessionEggIndex] && this.catalogEggs[this.sessionEggIndex].id) || null;
    }

    update(deltaTime) {
        const now = performance.now() / 1000;
        
        // 1. "Stationary Camouflage" (Passive)
        // Standing still in HIVE_NEST makes you "invisible" to non-bosses after 5s
        const vel = this.battle.player.controller.velocity;
        if (vel.length() < 0.1 && this.battle.currentRegionId === 'HIVE_NEST') {
            this.stats.stationaryTime += deltaTime;
            if (this.stats.stationaryTime > 5.0 && !this.activeBuffs.has('CAMO')) {
                this.triggerPassiveEgg('PHEROMONAL CLOAK', 'Standing still has masked your heat signature. Enemies are struggling to track you.');
                this.activeBuffs.add('CAMO');
                this.battle.enemies.forEach(e => { if(!e.isBoss) e.accuracy *= 0.2; });
            }
        } else {
            if (this.activeBuffs.has('CAMO')) {
                this.activeBuffs.delete('CAMO');
                this.battle.enemies.forEach(e => { if(!e.isBoss) e.accuracy = e.baseAccuracy; });
            }
            this.stats.stationaryTime = 0;
        }

        // 2. "Resourceful Hoarder" (Passive)
        // Don't spend chitin for 3 minutes to get higher drop rates
        this.stats.timeSinceLastPurchase += deltaTime;
        if (this.stats.timeSinceLastPurchase > 180 && !this.activeBuffs.has('HOARDER')) {
            this.triggerPassiveEgg('LOGISTICAL STEWARDSHIP', 'Prolonged resource conservation has optimized your supply lines. Drop quality increased.');
            this.activeBuffs.add('HOARDER');
            // Logic handled in TacticalBattle pickup spawning
        }

        // 3. "The Lost Patrol" (Secret Location)
        // Hidden coordinate in the Peaks (-500, -3800)
        if (!this.stats.hasFoundLostPatrol && this.battle.currentRegionId === 'THE_PEAKS') {
            const secretPos = new THREE.Vector3(-500, 0, -3800);
            if (this.battle.player.mesh.position.distanceTo(secretPos) < 50) {
                this.stats.hasFoundLostPatrol = true;
                this.triggerPassiveEgg('SECURE CHANNEL RECOVERED', 'You have located the wreckage of the 1st Exterminator Squad. A legacy TANK unit has rebooted and joined your command.');
                const ally = new (this.battle.allies[0].constructor)(this.battle.scene, this.battle.player, this.battle.player.mesh.position.clone(), 'TANK', 'STAUNCH');
                ally.maxHealth *= 2;
                ally.health = ally.maxHealth;
                ally.damage *= 2;
                this.battle.allies.push(ally);
            }
        }

        // v5.00 catalog location eggs (48-entry doctrine)
        const pos = this.battle.player.mesh.position;
        for (let i = 0; i < this.catalogEggs.length; i++) {
            const egg = this.catalogEggs[i];
            if (!egg || this.stats.found.has(egg.id)) continue;
            if (egg.kind === 'LOCATION' && egg.x != null) {
                const dx = pos.x - egg.x, dz = pos.z - egg.z;
                if (dx * dx + dz * dz < (egg.r || 60) * (egg.r || 60)) {
                    this.stats.found.add(egg.id);
                    this.triggerPassiveEgg(egg.title, egg.msg, egg.id);
                }
            } else if (egg.kind === 'LOCATION' && egg.region && !egg.x && egg.region === this.battle.currentRegionId) {
                // centre of the named theatre — first visit after 8s on station
                if (this.stats.stationaryTime > 8) {
                    this.stats.found.add(egg.id);
                    this.triggerPassiveEgg(egg.title, egg.msg, egg.id);
                }
            }
        }
    }

    notifyManualCommand(type) {
        const now = performance.now() / 1000;

        if (type === 'FORMATION') {
            // 4. "Formation Drill" (Manual)
            // Cycle formations 5 times in 5 seconds
            if (now - this.stats.lastSwitchTime < 1.0) {
                this.stats.drillCounter++;
                if (this.stats.drillCounter >= 5) {
                    this.triggerActiveEgg('FORMATION DRILL', 'Your rapid tactical directives have sharpened squad reflexes. +30% Fire Rate for 60s.');
                    this.battle.allies.forEach(a => a.buffs.fireRateMult *= 1.3);
                    setTimeout(() => {
                        this.battle.allies.forEach(a => a.buffs.fireRateMult /= 1.3);
                    }, 60000);
                    this.stats.drillCounter = 0;
                }
            } else {
                this.stats.drillCounter = 0;
            }
            this.stats.lastSwitchTime = now;

            // 5. "Perfect Timing" (Manual)
            // Switching to AGGRESSIVE right when a boss shield breaks
            if (this.stats.perfectTimingWindow && this.battle.alliedCommandMode.name === 'AGGRESSIVE') {
                this.triggerActiveEgg('TACTICAL SYNERGY', 'Commanding an assault during a structural breach! Squad damage tripled for 10s!');
                this.battle.allies.forEach(a => a.buffs.damageMult *= 3.0);
                setTimeout(() => {
                    this.battle.allies.forEach(a => a.buffs.damageMult /= 3.0);
                }, 10000);
                this.stats.perfectTimingWindow = false;
            }
        }

        if (type === 'AUTONOMY' && this.battle.autonomyLevel === 'SOVEREIGN') {
            // 6. "Brave New World" (Manual)
            // Enabling Sovereign mode while in the Deep Hive
            if (this.battle.currentRegionId === 'HIVE_NEST') {
                this.triggerActiveEgg('TOTAL DELEGATION', 'Trusting your squad in the heart of the swarm. Allies have gained "Hunter" protocols: +50% Speed.');
                this.battle.allies.forEach(a => a.speed *= 1.5);
            }
        }
    }

    triggerBossShieldBreak() {
        this.stats.perfectTimingWindow = true;
        setTimeout(() => { this.stats.perfectTimingWindow = false; }, 3000); // 3 second window
    }

    triggerActiveEgg(title, msg) {
        this.battle.showUpgradeNotification(`[ACTIVE REWARD] ${title}`, msg);
        audio.playRadioMessage("Outstanding tactical oversight, Exterminator. Keep leading from the front.", 0);
    }

    triggerPassiveEgg(title, msg, eggId) {
        const marked = eggId && this.sessionEggId && eggId === this.sessionEggId;
        const head = marked ? '[MARKED DOCTRINE] ' : '[HIDDEN DISCOVERY] ';
        if (this.battle && this.battle._say) this.battle._say('EGG_FOUND', {}, 15000);
        this.battle.showUpgradeNotification(head + title, marked ? (msg + ' This was the session brief.') : msg);
        audio.playRadioMessage(marked
            ? "Confirmed. That brief was the one the mix marked for this sortie."
            : "We've picked up an anomaly in your sector. Whatever you're doing, it's working.", 0);
        const paPlay = typeof window !== 'undefined' && window.SPIRACLE_POLYASSET;
        if (paPlay && typeof paPlay.playOrnament === 'function') paPlay.playOrnament(marked ? 'flourish' : 'pulse');
    }
}