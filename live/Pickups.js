import * as THREE from 'three';
import { audio } from './AudioManager.js';
import { VarietyManager } from './VarietyManager.js';
import { CATALOG_PICKUPS } from './ExodusCatalog.js';

export const PICKUP_TYPES = {
    // Stat restoration
    'HEALTH_SM': { color: 0x00ff00, label: 'BIOLOGICAL RECOVERY', effect: (p) => p.health = Math.min(p.maxHealth, p.health + 10) },
    'HEALTH_MD': { color: 0x00ff00, label: 'CELLULAR REPAIR', effect: (p) => p.health = Math.min(p.maxHealth, p.health + 25) },
    'HEALTH_LG': { color: 0x00ff00, label: 'TOTAL RECONSTRUCTION', effect: (p) => p.health = Math.min(p.maxHealth, p.health + 50) },
    'ARMOR_SM': { color: 0x888888, label: 'PLATE PATCH', effect: (p) => p.armor = Math.min(p.maxArmor, p.armor + 10) },
    'ARMOR_MD': { color: 0x888888, label: 'ABLATIVE REINFORCE', effect: (p) => p.armor = Math.min(p.maxArmor, p.armor + 25) },
    'ARMOR_LG': { color: 0x888888, label: 'FULL PLATING', effect: (p) => p.armor = Math.min(p.maxArmor, p.armor + 50) },
    'SHIELD_SM': { color: 0x00ffff, label: 'CAPACITOR PULSE', effect: (p) => p.shield = Math.min(p.maxShield, p.shield + 20) },
    'SHIELD_LG': { color: 0x00ffff, label: 'OVERCHARGE CELL', effect: (p) => p.shield = p.maxShield },
    
    // Max stat upgrades
    'MAX_HEALTH': { color: 0x00ff55, label: 'GENETIC EXPANSION', effect: (p) => p.maxHealth += 20 },
    'MAX_ARMOR': { color: 0xaaaaaa, label: 'STRUCTURAL BULK', effect: (p) => p.maxArmor += 20 },
    'MAX_SHIELD': { color: 0x00aaff, label: 'FIELD STABILITY', effect: (p) => p.maxShield += 20 },
    
    // Combat buffs (Permanent or semi-perm increments)
    'FIRE_RATE': { color: 0xffaa00, label: 'RAPID CYCLER', effect: (p) => p.shootDelay *= 0.95 },
    'BULLET_SPEED': { color: 0xffcc00, label: 'MUZZLE BOOST', effect: (p) => p.bulletSpeed += 20 },
    'O2_EFFICIENCY': { color: 0x00ccff, label: 'LUNG CAPACITY', effect: (p) => p.oxygenConsumptionRate *= 0.95 },
    'MOVE_SPEED': { color: 0xffff00, label: 'ADRENALINE DRIVE', effect: (p) => p.controller.moveSpeed += 0.5 },
    'DODGE_SPEED': { color: 0xff00ff, label: 'SYNAPTIC REFLEX', effect: (p) => p.dodgeCooldown *= 0.95 },
    
    // Currency (Chitin)
    'CHITIN_10': { color: 0x884400, label: 'CHITIN FLAKE', effect: (p) => p.chitinBonus = 10 },
    'CHITIN_50': { color: 0x884400, label: 'CHITIN SHELL', effect: (p) => p.chitinBonus = 50 },
    'CHITIN_100': { color: 0x884400, label: 'CHITIN HULL', effect: (p) => p.chitinBonus = 100 },
    
    // Mutation / Temporary (applied as small buffs)
    'BIO_GLOW': { color: 0x00ff00, label: 'BIOLUMINESCENT PULSE', effect: (p) => p.emissiveIntensity = 2.0 },
    'ACID_BLOOD': { color: 0x77ff00, label: 'HEMOLYMPH TOXICITY', effect: (p) => p.acidBlood = (p.acidBlood || 0) + 1 },
    'SONIC_BURST': { color: 0xffffff, label: 'ACOUSTIC SHOCK', effect: (p) => p.sonicBurst = true },
    
    // Additional variety for the count of 36
    'HEAT_SINK': { color: 0xff5500, label: 'THERMAL RADIATOR', effect: (p) => p.heatSink = (p.heatSink || 0) + 1 },
    'OXYGEN_CAN': { color: 0x00ccff, label: 'O2 CYLINDER', effect: (p) => p.oxygen = Math.min(100, p.oxygen + 30) },
    'REPAIR_NANO': { color: 0x00ffaa, label: 'NANITE SWARM', effect: (p) => p.healthRegen += 0.5 },
    'CHITIN_PLATE': { color: 0x555555, label: 'HARDENED SHEATH', effect: (p) => p.armor = Math.min(p.maxArmor, p.armor + 15) },
    'COPPER_SURGE': { color: 0xff8800, label: 'COPPER INFUSION', effect: (p) => p.bulletSpeed += 10 },
    'TRACHEAL_BYPASS': { color: 0x00ffff, label: 'ACTIVE VENTILATION', effect: (p) => p.oxygenConsumptionRate *= 0.98 },
    'WING_NANO': { color: 0xffffaa, label: 'AERIAL STABILIZER', effect: (p) => p.controller.jumpForce += 0.5 },
    'GANGLIONIC_LINK': { color: 0xff0000, label: 'NEURAL LINK', effect: (p) => p.shootDelay *= 0.98 },
    'PHEROMONE_DRIP': { color: 0xaa00ff, label: 'PHEROMONE TRAIL', effect: (p) => p.dodgeCooldown *= 0.98 },
    'METABOLIC_FLARE': { color: 0xff0044, label: 'METABOLIC OVERCLOCK', effect: (p) => { p.health -= 5; p.shootDelay *= 0.8; } },
    'CHITIN_SHARD': { color: 0x333333, label: 'MINERAL SHARD', effect: (p) => p.chitinBonus = 5 },
    'BIO_CAPACITOR': { color: 0x0088ff, label: 'BIO-CAPACITOR', effect: (p) => p.maxShield += 10 },
    'HULL_SEAL': { color: 0x444444, label: 'HULL SEALANT', effect: (p) => p.maxArmor += 10 },
    'VITAL_FLUID': { color: 0xff0000, label: 'VITAL FLUIDS', effect: (p) => p.maxHealth += 10 },
    
    // Easter Egg / Hidden Terrain Powerups
    'TERRAIN_BREAKER': { color: 0xff4400, label: 'KINETIC RESONATOR', effect: (p) => { p.canDestroyTerrain = true; p.powerups.terrainBreaker = true; } },
    'OVERPRESSURE': { color: 0xff8800, label: 'OVER-PRESSURE CANNISTER', effect: (p) => p.powerups.overpressure = true },
    'ACIDIC_BLOOD': { color: 0x00ff00, label: 'ACIDIC HEMOLYMPH', effect: (p) => p.powerups.acidicBlood = true },
    'FLIGHT_STABILIZERS': { color: 0x00ffff, label: 'AERIAL STABILIZERS', effect: (p) => p.powerups.stabilizers = true },
    'CHRONO_STUTTER': { color: 0xffff00, label: 'CHRONO-STUTTER CORE', effect: (p) => p.powerups.chronoStutter = true }
};

if (CATALOG_PICKUPS) {
    Object.keys(CATALOG_PICKUPS).forEach((k) => {
        if (!PICKUP_TYPES[k]) PICKUP_TYPES[k] = CATALOG_PICKUPS[k];
    });
}

export class Pickup {
    constructor(scene, position, typeId) {
        this.scene = scene;
        this.id = 'pickup_' + Math.random().toString(36).substr(2, 9);
        this.typeId = typeId || this.getRandomType();
        this.config = PICKUP_TYPES[this.typeId];
        this.isCollected = false;
        this.velocity = new THREE.Vector3();
        this.isTractored = false;

        const color = this.config.color;
        const geometry = new THREE.IcosahedronGeometry(0.8, 0);
        const material = new THREE.MeshStandardMaterial({ 
            color: color, 
            emissive: color, 
            emissiveIntensity: 0.8 
        });
        this.mesh = new THREE.Mesh(geometry, material);
        
        // --- Procedural Variety Engine ---
        VarietyManager.applyVariety(this.mesh, this.typeId, this.id);
        
        this.mesh.position.copy(position);
        this.mesh.position.y += 1.5;
        this.scene.add(this.mesh);

        // Floating animation
        this.startTime = performance.now() / 1000;
    }

    getRandomType() {
        const keys = Object.keys(PICKUP_TYPES);
        return keys[Math.floor(Math.random() * keys.length)];
    }

    update(deltaTime, player, battle) {
        if (this.isCollected) return;

        const time = (performance.now() / 1000) - this.startTime;
        
        const dist = this.mesh.position.distanceTo(player.mesh.position);
        
        // Tractor Beam Logic
        const tractorRadius = 60;
        if (dist < tractorRadius) {
            this.isTractored = true;
            const dir = player.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)).sub(this.mesh.position).normalize();
            const pullStrength = 50 * (1 - dist / tractorRadius);
            this.velocity.add(dir.multiplyScalar(pullStrength * deltaTime));
            this.mesh.position.add(this.velocity.clone().multiplyScalar(deltaTime));
            this.velocity.multiplyScalar(0.9); // Friction
        } else {
            this.isTractored = false;
            this.mesh.position.y += Math.sin(time * 3) * 0.01;
            this.mesh.rotation.y += deltaTime * 2;
        }

        if (dist < 2.5) {
            this.collect(player, battle);
        }
    }

    collect(player, battle) {
        this.isCollected = true;
        this.scene.remove(this.mesh);
        
        audio.playEvent('PICKUP', this.mesh.position);
        const paPlay = typeof window !== 'undefined' && window.SPIRACLE_POLYASSET;
        if (paPlay && typeof paPlay.playOrnament === 'function') {
            paPlay.playOrnament('sting');
        } else {
            const pa = typeof window !== 'undefined' && window.polyasset;
            // Share the one house AudioContext. This used to build a fresh
            // AudioContext per pickup, which burns through the browser's
            // per-document cap in seconds and then logs on every collect.
            const ctx = (paPlay && typeof paPlay.ornamentContext === 'function')
                ? paPlay.ornamentContext()
                : null;
            if (pa && typeof pa.sound === 'function' && ctx) {
                try {
                    pa.sound('./polyasset/invented/pickup_tick.doa', ctx).catch(() => {
                        pa.sound('./polyasset/invented/pickup_tick.gld', ctx).catch(() => {});
                    });
                } catch (_) {}
            }
        }

        // Check if battle manager wants to redirect this pickup (e.g. redundant stats to allies)
        if (battle && battle.processPickup && battle.processPickup(this)) {
            // Battle manager handled the effect (redirection)
            return;
        }

        // Special handling for Chitin currency
        if (this.typeId.startsWith('CHITIN')) {
            this.config.effect(player);
        } else {
            this.config.effect(player);
        }
        
        this.showNotification(this.config.label);
        // Glands and rare pickups get a voice; plain chitin does not, or the
        // radio would talk over every flake the player walks across.
        if (battle && battle._say && !this.typeId.startsWith('CHITIN')) {
            battle._say('PICKUP_RARE', {}, 26000);
        }
    }

    showNotification(text) {
        const notify = document.createElement('div');
        notify.style.position = 'absolute';
        notify.style.bottom = '150px';
        notify.style.left = '50%';
        notify.style.transform = 'translateX(-50%)';
        notify.style.color = this.config.color ? `#${this.config.color.toString(16).padStart(6, '0')}` : '#00ffcc';
        notify.style.fontFamily = 'Orbitron';
        notify.style.fontSize = '18px';
        notify.style.padding = '10px 20px';
        notify.style.background = 'rgba(0, 20, 20, 0.8)';
        notify.style.border = `1px solid ${notify.style.color}`;
        notify.style.zIndex = '1000';
        notify.innerText = `ACQUIRED: ${text}`;
        document.body.appendChild(notify);
        setTimeout(() => notify.remove(), 2000);
    }
}
