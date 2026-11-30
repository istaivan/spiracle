import * as THREE from 'three';
import { audio } from './AudioManager.js';
import { VarietyManager } from './VarietyManager.js';
import { EntomologyNamer } from './EntomologyNamer.js';

export const FORMATION_MODES = {
    AGGRESSIVE: {
        name: 'AGGRESSIVE',
        idealDist: 35,
        targetRange: 200,
        fireCooldownMult: 0.8,
        color: '#ff4444'
    },
    DEFENSIVE: {
        name: 'DEFENSIVE',
        idealDist: 15,
        targetRange: 100,
        fireCooldownMult: 1.0,
        color: '#00ffcc'
    },
    FOLLOW: {
        name: 'FOLLOW',
        idealDist: 8,
        targetRange: 40,
        fireCooldownMult: 1.2,
        color: '#ffff00'
    }
};

export const AUTONOMY_LEVELS = {
    DIRECT: { name: 'DIRECT', color: '#00ffcc', desc: 'Allies strictly follow manual formation commands.' },
    ADAPTIVE: { name: 'ADAPTIVE', color: '#ffff00', desc: 'Allies switch formations based on local threat levels.' },
    SOVEREIGN: { name: 'SOVEREIGN', color: '#ff4444', desc: 'Allies hunt high-value targets independently.' }
};

export const ALLY_PERSONALITIES = {
    STAUNCH: {
        name: 'STAUNCH',
        loyalty: 1.0,
        loyaltyDrain: 0.05,
        mindControlResist: 0.9,
        combatMult: 1.2,
        color: '#ffffff'
    },
    HALFEARTED: {
        name: 'HALFEARTED',
        loyalty: 0.5,
        loyaltyDrain: 0.2,
        mindControlResist: 0.3,
        combatMult: 0.8,
        color: '#aaaaaa'
    },
    MERCENARY: {
        name: 'MERCENARY',
        loyalty: 0.7,
        loyaltyDrain: 0.1,
        mindControlResist: 0.6,
        combatMult: 1.0,
        color: '#ffcc00'
    }
};

export const ALLY_TYPES = [
    'SOLDIER', 'SOLDIER_ELITE', 'SOLDIER_MEDIC', 'SOLDIER_ENGINEER', 'SOLDIER_BIOSCIENTIST', 'SOLDIER_HEAVY', 'SOLDIER_SCOUT',
    'SOLDIER_SNIPER', 'SOLDIER_COMMANDO', 'APC', 'APC_FLAME', 'APC_CRYO', 'APC_MISSILE', 'TANK', 'TANK_RAILGUN', 'TANK_TESLA', 
    'TANK_PLASMA', 'SUPPORT_DRONE', 'HUMVEE', 'HUMVEE_RECON', 'HUMVEE_TOW', 'MECH_LIGHT', 'MECH_HEAVY', 'MECH_SIEGE',
    'RADAR_TRUCK', 'AMBULANCE', 'REPAIR_VEHICLE', 'MORTAR_CARRIER', 'FLAME_TANK', 'CRYO_TANK', 'TESLA_APC', 'PLASMA_APC',
    'SENTINEL_TANK', 'VANGUARD_APC', 'STRIKER_BIKE', 'REAPER_MECH', 'GHOST_HUMVEE', 'TITAN_TANK', 'BEHEMOTH_TANK',
    'SONIC_APC', 'ACID_TANK', 'TOXIC_APC', 'DRILL_MECH', 'SAW_VEHICLE', 'BARRAGE_APC', 'WALKER_LIGHT', 'TRIPOD_HEAVY',
    'HOVER_TANK', 'DUNE_RACER', 'JUNGLE_STRIKER', 'ARCTIC_WARDEN', 'VOLCANO_APC', 'STORM_TANK', 'VOID_MECH', 'COBALT_STRIKER',
    'EMERALD_SENTINEL', 'RUBY_REAPER', 'ONYX_VANGUARD', 'IVORY_TOWER', 'CHROME_COMMANDER', 'NEON_KNIGHT', 'SOLAR_STRIKER',
    'LUNAR_SCOUT', 'STELLAR_SNIPER', 'GALAXY_GUARDIAN', 'NEBULA_NAVIGATOR', 'QUASAR_QUELLER', 'PULSAR_PROTECTOR'
];

export class Ally {
    constructor(scene, player, world, position, type = 'SOLDIER', personalityType = 'STAUNCH', particles = null) {
        this.scene = scene;
        this.player = player;
        this.world = world;
        this.type = type;
        this.personality = ALLY_PERSONALITIES[personalityType] || ALLY_PERSONALITIES.STAUNCH;
        this.particles = particles;
        
        // --- Unique ID for Variety & Audio Tracking ---
        this.id = 'ally_' + Math.random().toString(36).substr(2, 9);
        this.name = EntomologyNamer.generate(this.id);
        
        // Initial loyalty from personality
        this.loyalty = this.personality.loyalty;

        const textureLoader = new THREE.TextureLoader();
        let assetPath = 'assets/allied_soldier.webp';
        let scale = new THREE.Vector3(8, 8, 1);
        this.maxHealth = 100;
        this.damage = 10;
        this.fireCooldown = 1.0;
        this.speed = 12;
        this.bulletColor = 0x00ffff;
        this.bulletSize = 0.3;

        // Condition for "Cockpit" visuals on radio - tracked in Battle
        this.isVehicle = type.includes('APC') || type.includes('TANK') || type.includes('HUMVEE') || type.includes('MECH') || 
                         type.includes('TRUCK') || type.includes('VEHICLE') || type.includes('CARRIER') || type.includes('BIKE') ||
                         type.includes('RACER') || type.includes('STRIKER') || type.includes('WARDEN') || type.includes('TOWER') ||
                         type.includes('KNIGHT') || type.includes('COMMANDER') || type.includes('GUARDIAN') || type.includes('NAVIGATOR');
        
        this.hasCockpit = this.isVehicle;

        // --- Procedural Variant Logic for Massive Variety (Factor of 32 Expansion) ---
        // We use a pseudo-random seed based on the type string and position to ensure consistency
        const typeHash = type.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const seed = (typeHash + Math.floor(position.x + position.z)) % 1000;
        this.variantSeed = seed;

        // Base Configuration
        if (type.includes('SOLDIER') || type.includes('SNIPER') || type.includes('COMMANDO') || type.includes('SCOUT') || type.includes('MEDIC')) {
            assetPath = 'assets/allied_soldier.webp';
            scale.set(8, 8, 1);
        } else if (type.includes('TANK') || type.includes('MECH') || type.includes('BEHEMOTH') || type.includes('TITAN') || type.includes('TOWER')) {
            assetPath = 'assets/allied_tank.webp';
            scale.set(16, 10, 1);
            this.maxHealth = 600;
            this.damage = 50;
            this.speed = 8;
        } else if (type.includes('APC') || type.includes('HUMVEE') || type.includes('TRUCK') || type.includes('VEHICLE') || type.includes('CARRIER')) {
            assetPath = 'assets/allied_apc.webp';
            scale.set(12, 8, 1);
            this.maxHealth = 300;
            this.damage = 25;
            this.speed = 12;
        } else {
            assetPath = 'assets/allied_soldier.webp';
            scale.set(8, 8, 1);
        }

        // Specific Type Modifiers
        if (type.includes('ELITE')) { this.maxHealth *= 1.5; this.damage *= 1.5; this.bulletColor = 0x4488ff; }
        if (type.includes('MEDIC') || type.includes('AMBULANCE')) { this.isMedic = true; this.bulletColor = 0x00ff88; }
        if (type.includes('ENGINEER') || type.includes('DRILL') || type.includes('SAW') || type.includes('REPAIR')) { 
            this.isEngineer = true; this.damage *= 2; this.bulletColor = 0xff8800; 
        }
        if (type.includes('BIOSCIENTIST') || type.includes('VOID') || type.includes('QUASAR')) { 
            this.isBioscientist = true; this.damage *= 5; this.fireCooldown *= 3; this.bulletColor = 0xff00ff; 
        }
        if (type.includes('HEAVY') || type.includes('TITAN') || type.includes('BEHEMOTH')) { 
            this.maxHealth *= 2; this.speed *= 0.7; this.bulletSize *= 1.5; 
        }
        if (type.includes('SCOUT') || type.includes('BIKE') || type.includes('RACER')) { 
            this.speed *= 1.5; this.fireCooldown *= 0.6; this.bulletColor = 0xccff00; 
        }
        if (type.includes('FLAME') || type.includes('VOLCANO')) { 
            this.damage *= 0.5; this.fireCooldown = 0.1; this.bulletColor = 0xff4400; 
            this.activeAmmo = 'FLAME';
        }
        if (type.includes('CRYO') || type.includes('ARCTIC')) { 
            this.isCryo = true; this.bulletColor = 0x00ffff; 
            this.activeAmmo = 'CRYO';
        }
        if (type.includes('TESLA') || type.includes('STORM') || type.includes('PULSAR')) { 
            this.isTesla = true; this.bulletColor = 0x8800ff; 
            this.activeAmmo = 'TESLA';
        }
        if (type.includes('RAILGUN') || type.includes('SONIC') || type.includes('STELLAR')) { 
            this.damage *= 3; this.fireCooldown *= 4; this.bulletColor = 0x0088ff; this.bulletSize *= 2; 
            this.activeAmmo = 'RAILGUN';
        }
        if (type.includes('PLASMA') || type.includes('GALAXY')) { 
            this.damage *= 4; this.fireCooldown *= 5; this.bulletColor = 0x00ff88; this.bulletSize *= 2.5; 
            this.activeAmmo = 'PLASMA';
        }
        if (type.includes('MISSILE') || type.includes('BARRAGE') || type.includes('STRIKER')) {
            this.activeAmmo = 'HOMING_MISSILE';
            this.bulletColor = 0xffff00;
        }
        if (type.includes('MORTAR') || type.includes('SIEGE') || type.includes('TITAN')) {
            this.activeAmmo = 'ROCKET';
            this.bulletColor = 0xff4400;
        }
        if (!this.activeAmmo) this.activeAmmo = 'KINETIC';

        // Apply procedural variety (Factor of 32 variety by slightly jittering stats and colors)
        this.maxHealth *= (0.8 + (seed % 40) / 100);
        this.damage *= (0.8 + ((seed + 10) % 40) / 100);
        this.speed *= (0.9 + ((seed + 20) % 20) / 100);
        this.bulletSize *= (0.8 + ((seed + 30) % 40) / 100);
        
        // Randomize bullet color slightly if not a special type
        if (this.bulletColor === 0x00ffff) {
            const r = (seed % 100) / 100;
            const g = ((seed * 2) % 100) / 100;
            const b = ((seed * 3) % 100) / 100;
            this.bulletColor = new THREE.Color(r, g, b).getHex();
        }

        const texture = textureLoader.load(assetPath);
        const spriteMat = new THREE.MeshBasicMaterial({ 
            map: texture, 
            transparent: true,
            color: new THREE.Color(this.personality.color),
            alphaTest: 0.5,
            side: THREE.DoubleSide
        });
        
        const geometry = new THREE.PlaneGeometry(1, 1);
        // Fix: All allies (soldiers and vehicles) need a pivot adjustment 
        // to prevent them from being half-buried in the ground.
        geometry.translate(0, 0.5, 0);
        
        this.mesh = new THREE.Mesh(geometry, spriteMat);
        this.mesh.scale.copy(scale);
        this.mesh.position.copy(position);
        
        // --- Procedural Variety Engine ---
        // Ensure no single entity in any of the game ever appears to repeat itself.
        VarietyManager.applyVariety(this.mesh, this.type, this.id);
        
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.scene.add(this.mesh);

        // --- Tank "3D" effect: Add a turret mesh ---
        if (this.isVehicle) {
            const turretGeo = new THREE.PlaneGeometry(0.6, 0.4);
            const turretMat = spriteMat.clone();
            this.turret = new THREE.Mesh(turretGeo, turretMat);
            this.turret.position.set(0, 0.1, 0.1); 
            this.mesh.add(this.turret);
        }

        // Track movement for visual rotation
        this.lastPosition = position.clone();
        this.facingDirection = new THREE.Vector3(1, 0, 0);

        this.health = this.maxHealth;
        this.lastFireTime = 0;
        this.isAlive = true;
        this.isMindControlled = false;
        this.mindControlTimer = 0;
        
        // Help mode for R key
        this.helpingPlayer = false;
        this.helpingTimer = 0;
        this.assignedCache = null;
        this.assignedSpecialObjective = null;
        this.assignedBoss = null;
        
        // Allied buffs from redundant pickups
        this.buffs = {
            damageMult: 1.0 * this.personality.combatMult,
            fireRateMult: 1.0,
            regen: (this.buffs && this.buffs.regen) || 0
        };

        // Projectiles fired by this ally
        this.projectiles = [];

        // --- Visual UI: Health Bar ---
        this.healthBarBg = new THREE.Mesh(
            new THREE.PlaneGeometry(8, 1),
            new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.7 })
        );
        this.healthBarFill = new THREE.Mesh(
            new THREE.PlaneGeometry(8, 1),
            new THREE.MeshBasicMaterial({ color: 0x00ff88 })
        );
        this.healthBarBg.position.y = this.isVehicle ? 8 : 10;
        this.healthBarBg.position.z = 0.1;
        this.healthBarBg.add(this.healthBarFill);
        this.mesh.add(this.healthBarBg);

        // --- Visual UI: Medic Aura ---
        if (this.isMedic) {
            const auraGeo = new THREE.RingGeometry(15, 16, 32);
            const auraMat = new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
            this.auraMesh = new THREE.Mesh(auraGeo, auraMat);
            this.auraMesh.rotation.x = -Math.PI / 2;
            this.auraMesh.position.y = -0.1;
            this.scene.add(this.auraMesh);
        }
    }

    update(deltaTime, enemies, allies, formationMode = FORMATION_MODES.DEFENSIVE, autonomyLevel = 'DIRECT', globalProficiency = 20) {
        if (!this.isAlive) {
            audio.stopAmbientSource(this.id);
            return;
        }

        // --- Procedural Ambient Audio (Engines for Vehicles) ---
        if (this.isVehicle) {
            audio.updateEntityAmbient(this.id, this.mesh.position, this.player.mesh.position, 'ENGINE', { size: Math.abs(this.mesh.scale.x) });
        }

        this.proficiency = globalProficiency;

        // --- Safety: Immediate Death if health hit 0 ---
        if (this.health <= 0) {
            this.die();
            return;
        }

        // Update Aura position if medic
        if (this.isMedic && this.auraMesh) {
            this.auraMesh.position.x = this.mesh.position.x;
            this.auraMesh.position.z = this.mesh.position.z;
            this.auraMesh.position.y = this.mesh.position.y + 0.1; // Slightly above ground to prevent z-fighting
            this.auraMesh.rotation.z += deltaTime * 0.5;
            this.auraMesh.scale.setScalar(1 + Math.sin(performance.now() * 0.005) * 0.05);
        }

        // Update Health Bar UI
        const healthPercent = Math.max(0, this.health / this.maxHealth);
        this.healthBarFill.scale.x = healthPercent;
        this.healthBarFill.position.x = -4 * (1 - healthPercent); // Adjust pivot offset
        this.healthBarBg.visible = healthPercent < 1.0; // Hide when full? Or always show? Let's show when damaged.

        // Help Timer update
        if (this.helpingPlayer) {
            this.helpingTimer -= deltaTime;
            if (this.helpingTimer <= 0) this.helpingPlayer = false;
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

        // --- Tank "3D" driving feel ---
        if (this.isVehicle) {
            const speed = moveDir.length() / deltaTime;
            
            // Subtle rocking motion when driving
            const rock = Math.sin(performance.now() * 0.01) * Math.min(0.05, speed * 0.005);
            this.mesh.rotation.z = rock;
            
            // Turret slightly faces the target if attacking
            if (this.turret && this.currentTarget) {
                // Turret needs to look at target but relative to parent mesh rotation
                // A simpler way: use global position and then undo mesh rotation effect?
                // Actually, the turret is already a child, let's just make it lookAt the target in world space
                const targetWorldPos = this.currentTarget.mesh ? this.currentTarget.mesh.position.clone() : 
                                      (this.currentTarget.position ? this.currentTarget.position.clone() : null);
                
                if (targetWorldPos) {
                    const localTarget = this.mesh.worldToLocal(targetWorldPos);
                    this.turret.lookAt(this.mesh.localToWorld(localTarget));
                }
            }
        }

        // --- Core Logic ---
        // Loyalty Drift
        if (!this.isMindControlled) {
            // Halfhearted allies lose loyalty if player is damaged
            if (this.player.health < 30) {
                this.loyalty -= this.personality.loyaltyDrain * deltaTime * 2;
            }
        }

        // --- Autonomy Strategy ---
        let activeMode = formationMode;

        // R Key override: Helping Player
        if (this.helpingPlayer && !this.isMindControlled) {
            activeMode = FORMATION_MODES.AGGRESSIVE;
        } else if (autonomyLevel === 'ADAPTIVE' && !this.isMindControlled) {
            // Adaptive switching
            const distToPlayerVal = this.mesh.position.distanceTo(this.player.mesh.position);
            if (this.player.health < 40) {
                activeMode = FORMATION_MODES.DEFENSIVE;
            } else if (enemies.length > 5 && distToPlayerVal < 60) {
                activeMode = FORMATION_MODES.AGGRESSIVE;
            } else if (distToPlayerVal > 40) {
                activeMode = FORMATION_MODES.FOLLOW;
            }
        } else if (autonomyLevel === 'SOVEREIGN' && !this.isMindControlled) {
            // High-value target hunting
            const eliteOrBoss = enemies.find(e => e.isBoss || e.isElite);
            if (eliteOrBoss) {
                activeMode = { ...FORMATION_MODES.AGGRESSIVE, target: eliteOrBoss };
            }
        }

        // Mind Control Logic
        if (this.isMindControlled) {
            this.mindControlTimer -= deltaTime;
            this.mesh.material.color.setHex(0xff00ff); // Magenta for mind control
            if (this.mindControlTimer <= 0) {
                this.isMindControlled = false;
                this.mesh.material.color.set(this.personality.color);
            }
        }

        // Passive regen
        if (this.buffs.regen > 0) {
            this.health = Math.min(this.maxHealth, this.health + this.buffs.regen * deltaTime);
        }

        // --- Medic Logic ---
        const distToPlayerFinal = this.mesh.position.distanceTo(this.player.mesh.position);
        if (this.isMedic && !this.isMindControlled) {
            this.medTimer = (this.medTimer || 0) + deltaTime;
            if (this.medTimer > 1.0) {
                this.medTimer = 0;
                const auraRadius = 16;
                
                // Heal player if close
                if (distToPlayerFinal < auraRadius) {
                    this.player.health = Math.min(this.player.maxHealth, this.player.health + 3);
                    if (this.particles && Math.random() < 0.3) {
                        this.particles.createMuzzleFlash(this.player.mesh.position, 0x00ff88, 0.5);
                    }
                }

                // Heal nearby allies
                allies.forEach(otherAlly => {
                    if (otherAlly !== this && otherAlly.isAlive) {
                        const dist = this.mesh.position.distanceTo(otherAlly.mesh.position);
                        if (dist < auraRadius) {
                            otherAlly.health = Math.min(otherAlly.maxHealth, otherAlly.health + 5);
                            if (this.particles && Math.random() < 0.2) {
                                this.particles.createMuzzleFlash(otherAlly.mesh.position, 0x00ff88, 0.3);
                            }
                        }
                    }
                });
            }
        }

        // 1. Movement: Maintain position near player based on formation mode
        
        if (this.isMindControlled) {
            if (distToPlayerFinal > 20) {
                const dir = new THREE.Vector3().subVectors(this.player.mesh.position, this.mesh.position).normalize();
                this.moveTowards(dir, this.speed * 1.5, deltaTime);
            }
        } else {
            // Normal movement or Autonomous hunting
            const modeParams = activeMode;
            let baseIdeal = modeParams.idealDist;
            if (this.isVehicle) baseIdeal += 15;

            const moveTarget = modeParams.target ? modeParams.target.mesh.position : this.player.mesh.position;
            const distToTarget = this.mesh.position.distanceTo(moveTarget);

            if (distToTarget > baseIdeal + 5) {
                const dir = new THREE.Vector3().subVectors(moveTarget, this.mesh.position).normalize();
                this.moveTowards(dir, this.speed, deltaTime);
            } else if (distToTarget < baseIdeal - 5 && !modeParams.target) {
                const dir = new THREE.Vector3().subVectors(this.mesh.position, moveTarget).normalize();
                this.moveTowards(dir, this.speed, deltaTime);
            }
            
            // Desertion Logic: Very low loyalty allies might stop fighting or run away
            if (this.loyalty < 0.2 && this.personality.name === 'HALFEARTED') {
                const retreatDir = new THREE.Vector3().subVectors(this.mesh.position, this.player.mesh.position).normalize();
                this.moveTowards(retreatDir, this.speed * 0.5, deltaTime);
                this.clampToGround(deltaTime); // Still need to clamp
                return; // Stop attacking
            }
        }

        // --- Ground Clamping Logic ---
        this.clampToGround(deltaTime);

        // 2. Combat
        let target = null;
        let minDist = activeMode.targetRange || 250; // Increased range for more natural combat

        // Bioscientist Logic: Prioritize Boss
        if (this.isBioscientist && !this.isMindControlled) {
            if (this.assignedBoss && this.assignedBoss.isAlive) {
                const distToBoss = this.mesh.position.distanceTo(this.assignedBoss.mesh.position);
                if (distToBoss < 200) {
                    target = this.assignedBoss;
                } else {
                    const dir = new THREE.Vector3().subVectors(this.assignedBoss.mesh.position, this.mesh.position).normalize();
                    this.moveTowards(dir, this.speed, deltaTime);
                }
            }
        }

        if (!target) {
            // Engineer Logic: Prioritize Assigned Cache or Special Objective
            if (this.isEngineer && !this.isMindControlled) {
                const targetObj = this.assignedSpecialObjective || this.assignedCache;
                if (targetObj && targetObj.parent) {
                    const targetWorldPos = targetObj.userData.worldPos;
                    const distToTarget = this.mesh.position.distanceTo(targetWorldPos);
                    
                    if (distToTarget < 80) { // Mining/Interaction range
                        target = { 
                            userData: targetObj.userData, 
                            isCache: targetObj.userData.isSpecial ? false : true,
                            isSpecial: targetObj.userData.isSpecial ? true : false,
                            mesh: targetObj 
                        };
                    } else {
                        // Move closer to target
                        const dir = new THREE.Vector3().subVectors(targetWorldPos, this.mesh.position).normalize();
                        this.moveTowards(dir, this.speed, deltaTime);
                    }
                }
            }
        }

        if (!target) {
            if (this.isMindControlled) {
                target = { mesh: this.player.mesh, isPlayer: true };
            } else {
                // Priority targeting for Sovereign mode or Helping Player
                if (this.helpingPlayer) {
                    // Focus on closest enemy to player
                    let minPlayerDist = 150;
                    enemies.forEach(enemy => {
                        if (!enemy.isAlive || enemy.isDying) return;
                        const d = enemy.mesh.position.distanceTo(this.player.mesh.position);
                        if (d < minPlayerDist) {
                            minPlayerDist = d;
                            target = enemy;
                        }
                    });
                } else if (activeMode.target && activeMode.target.isAlive && !activeMode.target.isDying) {
                    target = activeMode.target;
                } else {
                    enemies.forEach(enemy => {
                        if (!enemy.isAlive || enemy.isDying) return;
                        const dist = this.mesh.position.distanceTo(enemy.mesh.position);
                        if (dist < minDist) {
                            minDist = dist;
                            target = enemy;
                        }
                    });
                }
            }
        }

        this.currentTarget = target;
        const now = performance.now() / 1000;
        const fireCooldownMult = this.isMindControlled ? 0.5 : (activeMode.fireCooldownMult || 1.0);
        const finalFireCooldown = (this.fireCooldown * fireCooldownMult) / this.buffs.fireRateMult;
        
        if (target && now - this.lastFireTime > finalFireCooldown) {
            this.fire(target);
            this.lastFireTime = now;
        }

        // 3. Update Projectiles
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];

            // --- Homing Logic for Allies ---
            if (p.isHoming && p.target && (p.target.isAlive || p.target.mesh)) {
                const targetMesh = p.target.mesh || p.target;
                const targetPos = targetMesh.position.clone();
                const currentDir = p.velocity.clone().normalize();
                const toTarget = targetPos.sub(p.mesh.position).normalize();
                
                const turnRate = 0.05 + (this.proficiency / 100) * 0.15;
                const newDir = currentDir.lerp(toTarget, turnRate).normalize();
                p.velocity.copy(newDir.multiplyScalar(p.velocity.length()));
                
                p.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), newDir);
            }

            p.mesh.position.add(p.velocity.clone().multiplyScalar(deltaTime));
            p.life -= deltaTime;
            
            // Trail effects for super weapons
            if (p.weaponType !== 'STANDARD' && this.particles) {
                if (Math.random() < 0.4) {
                    this.particles.createDebris(p.mesh.position, p.bulletColor, 1, 0.4);
                }
                // Specific trail logic
                if (p.weaponType === 'CYAN_PULSE' && Math.random() < 0.1) {
                     this.particles.createScanningPulse(p.mesh.position, p.bulletColor, 5);
                }
            }

            if (p.life <= 0) {
                this.scene.remove(p.mesh);
                this.projectiles.splice(i, 1);
            }
        }
    }

    forceHelpPlayer(duration) {
        this.helpingPlayer = true;
        this.helpingTimer = duration;
        // Visual feedback
        if (this.mesh) {
            const originalColor = this.mesh.material.color.clone();
            this.mesh.material.color.setHex(0xffff00); // Flash yellow
            setTimeout(() => { if(this.mesh) this.mesh.material.color.copy(originalColor); }, 200);
        }
    }

    moveTowards(dir, speed, deltaTime) {
        let slopeFactor = 1.0;
        if (this.world) {
            slopeFactor = this.world.getSlopeFactor(this.mesh.position.x, this.mesh.position.z, dir.x, dir.z);
        }
        this.mesh.position.add(dir.clone().multiplyScalar(speed * slopeFactor * deltaTime));
    }

    clampToGround(deltaTime) {
        if (this.world) {
            const groundHeight = this.world.getGroundHeight(this.mesh.position.x, this.mesh.position.z);
            // Vehicles have some "hover" or ground clearance? 
            // Most allies are ground bound. Let's snap them.
            this.mesh.position.y = groundHeight;
        }
    }

    fire(target) {
        const muzzlePos = this.mesh.position.clone();
        // Dynamic muzzle height based on current mesh scale (accounting for pivot at bottom)
        const halfHeight = Math.abs(this.mesh.scale.y) * 0.5;
        muzzlePos.y += halfHeight;

        const targetPos = target.mesh ? (target.isCache || target.isSpecial ? target.userData.worldPos.clone() : target.mesh.position.clone()) : target.mesh.position.clone();
        if (target.isPlayer) {
            // Already set
        } else if (!target.isCache && !target.isSpecial) {
            targetPos.y += 2; // Aim for body
        }

        const dir = new THREE.Vector3().subVectors(targetPos, muzzlePos).normalize();
        
        let bulletColor = this.isMindControlled ? 0xff00ff : (this.bulletColor || 0x00ffff);
        let bulletSize = this.bulletSize || 0.3;
        let isSuperWeapon = false;
        let weaponType = 'STANDARD';
        let isHoming = this.activeAmmo === 'HOMING_MISSILE';
        let isRocket = this.activeAmmo === 'ROCKET';
        let isPlasma = this.activeAmmo === 'PLASMA';
        let pSpeed = 120;

        if (isPlasma) { bulletColor = 0x00ff88; bulletSize = 0.6; pSpeed *= 1.2; }
        if (isRocket) { bulletColor = 0xff4400; bulletSize = 0.8; pSpeed *= 0.6; }
        if (isHoming) { bulletColor = 0xffff00; bulletSize = 0.5; pSpeed *= 0.8; }

        // --- ENHANCED ARCADE AIM MAGNETISM FOR ALLIES ---
        let bestDir = dir.clone();
        const magnetismThreshold = 0.85 - (this.proficiency / 100) * 0.25; 
        const snapStrength = 0.3 + (this.proficiency / 100) * 0.7;
        const velocity = dir.clone().lerp(bestDir, snapStrength).normalize().multiplyScalar(pSpeed);

        // --- Bioscientist Super Weapons ---
        if (this.isBioscientist && target.isBoss && !this.isMindControlled) {
            isSuperWeapon = true;
            bulletSize = 3.0;
            if (target.type === 'SIGNAL_STRIDER') {
                bulletColor = 0x00ffcc; // Cyan pulse
                weaponType = 'CYAN_PULSE';
            } else if (target.type === 'BROOD_GUARDIAN') {
                bulletColor = 0xff00ff; // Magenta dissolve
                weaponType = 'MAGENTA_DISSOLVE';
            } else if (target.type === 'HIVE_ARCHITECT') {
                bulletColor = 0xffff00; // Yellow corrosive
                weaponType = 'YELLOW_CORROSIVE';
            } else if (target.type === 'SKY_QUEEN') {
                bulletColor = 0xff4444; // Red impact
                weaponType = 'RED_IMPACT';
            }
        }
        
        const bulletGeo = isSuperWeapon ? new THREE.IcosahedronGeometry(bulletSize, 1) : 
                         isRocket ? new THREE.CylinderGeometry(0.2, 0.4, 1.2) :
                         new THREE.SphereGeometry(bulletSize, 8, 8);
        const bulletMat = new THREE.MeshBasicMaterial({ color: bulletColor, transparent: isSuperWeapon, opacity: isSuperWeapon ? 0.8 : 1.0 });
        const bulletMesh = new THREE.Mesh(bulletGeo, bulletMat);
        bulletMesh.position.copy(muzzlePos);
        if (isRocket) bulletMesh.rotation.x = Math.PI/2;
        this.scene.add(bulletMesh);

        this.projectiles.push({
            mesh: bulletMesh,
            velocity: velocity,
            damage: (this.damage * (isSuperWeapon ? 5 : 1)) * this.buffs.damageMult,
            life: 3.0,
            isHostile: this.isMindControlled,
            targetCache: target.isCache ? target.mesh : null,
            targetSpecial: target.isSpecial ? target.mesh : null,
            isShieldBreaker: isSuperWeapon,
            weaponType: weaponType,
            bulletColor: bulletColor,
            isHoming: isHoming,
            isRocket: isRocket,
            isPlasma: isPlasma,
            target: target
        });

        if (this.particles) {
            if (isSuperWeapon && this.particles.createSuperWeaponEffect) {
                this.particles.createSuperWeaponEffect(muzzlePos, weaponType, bulletColor);
            } else {
                this.particles.createMuzzleFlash(muzzlePos, bulletColor, isSuperWeapon ? 3.0 : 1.0);
            }
        }
    }

    applyMindControl(duration) {
        if (Math.random() < this.personality.mindControlResist) return false;
        
        this.isMindControlled = true;
        this.mindControlTimer = duration;
        this.loyalty -= 0.1; // Being mind controlled shakes faith
        return true;
    }

    takeDamage(amount, sourceIsPlayer = false) {
        this.health -= amount;
        if (sourceIsPlayer) {
            this.loyalty -= 0.2; // Shooting your own allies is bad for morale
        }
        if (this.health <= 0 && this.isAlive) {
            this.die();
        }
    }

    applyRedundantPickup(pickupType) {
        // Redundant pickups for player benefit allies
        switch(pickupType) {
            case 'HEALTH': 
                this.health = Math.min(this.maxHealth, this.health + 20);
                this.buffs.regen += 0.5;
                break;
            case 'DAMAGE':
                this.buffs.damageMult += 0.1;
                break;
            case 'SPEED':
                this.buffs.fireRateMult += 0.1;
                break;
            case 'SHIELD':
                this.maxHealth += 20;
                this.health += 20;
                break;
        }
    }

    die() {
        this.isAlive = false;
        audio.stopAmbientSource(this.id);
        audio.playEvent('EXPLOSION', this.mesh.position);
        // The squad notices its own dead. This event had lines and no trigger.
        const b = (typeof window !== 'undefined' && window.SPIRACLE_GAME) ? window.SPIRACLE_GAME.battle : null;
        if (b && b._say) b._say('ALLY_DOWN', {}, 20000);
        this.scene.remove(this.mesh);
        if (this.auraMesh) this.scene.remove(this.auraMesh);
        this.projectiles.forEach(p => this.scene.remove(p.mesh));
    }
}
