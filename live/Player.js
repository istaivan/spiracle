import * as THREE from 'three';
import { PlayerController } from './rosie/controls/rosieControls.js';
import { audio } from './AudioManager.js';
import { VarietyManager } from './VarietyManager.js';

export class Player {
    constructor(scene, camera, renderer, particles, world) {
        this.scene = scene;
        this.camera = camera;
        this.particles = particles;
        this.world = world;
        
        // Unique ID for player (could be fixed but session seed makes it unique)
        this.id = 'player_exterminator';

        this.loader = new THREE.TextureLoader();
        this.suitTexture = this.loader.load('assets/player_suit_texture-webp.webp');
        
        // --- Create Fancy Exterminator Suit (Metroid Inspired) ---
        this.createComplexSuit();
        
        this.controller = new PlayerController(this.mesh, {
            moveSpeed: 12,
            jumpForce: 14,
            groundLevel: 0.9,
            world: this.world
        });

        this.projectiles = [];
        this.lastShootTime = 0;
        this.shootDelay = 0.2;
        this.bulletSpeed = 150;
        
        // --- Enhanced Survival Stats ---
        this.maxHealth = 100;
        this.health = 100;
        this.maxShield = 100;
        this.shield = 100;
        this.maxArmor = 100;
        this.armor = 50; 
        this.shieldRegenRate = 15; 
        this.shieldRegenDelay = 3.0; 
        this.lastDamageTime = 0;

        this.activeAmmo = 'KINETIC'; 
        this.proficiency = 20; // Starts at 20%
        this.targetLockRange = 100;

        this.isShooting = false;
        this.mouseY = 0; // Normalized -1 to 1 (center is 0)
        this.mouseX = 0; // Normalized -1 to 1 (center is 0)

        // --- Active Abilities ---
        this.abilities = {
            OVERDRIVE: { unlocked: false, active: false, timer: 0, duration: 5, cooldown: 15, lastUsed: -99, key: 'KeyQ', color: '#ffaa00' },
            SHIELD: { unlocked: false, active: false, timer: 0, duration: 3, cooldown: 20, lastUsed: -99, key: 'KeyF', color: '#00ffff' },
            SCAN: { unlocked: true, active: false, timer: 0, duration: 1.5, cooldown: 8, lastUsed: -99, key: 'KeyV', color: '#00ffcc' }
        };

        this.isDodging = false;
        this.dodgeTimer = 0;
        this.dodgeDuration = 0.3;
        this.dodgeCooldown = 0.6;
        this.lastDodgeTime = 0;
        this.dodgeDirection = new THREE.Vector3();

        // --- Suit Oxygen (Environmental Pressure) ---
        this.oxygen = 100; // Start at 100%
        this.oxygenConsumptionRate = 1.0; // Consumed over time
        this.themeCode = 0; // CITY until the battle names the theatre
        this.theatreIndex = 31; // Odin cadastre cell for the city; the battle updates it
        this.beltDrainX100 = 100; // belt law in force, x100 of nominal drain
        this.healthRegen = 0; // Mutation reward
        this.chitinBonus = 0; // Temporary for pickups
        this.canDestroyTerrain = false; // Initially locked
        
        // Extended stats for Easter Egg powerups
        this.powerups = {
            terrainBreaker: false,
            overpressure: false, // Large bullets
            acidicBlood: false,  // DOT effects
            stabilizers: false,  // Enhanced air control
            chronoStutter: false // Chance to slow enemies on hit
        };

        this.setupShooting();
        this.setupDodge();
        this.setupRespawnShield();

        // --- Assistor Drones ---
        this.droneLevel = 0;
        this.drones = [];
    }

    createComplexSuit() {
        this.mesh = new THREE.Group();
        this.mesh.position.y = 0.9;
        this.scene.add(this.mesh);

        // Visual Wrapper for bobbing
        this.visualGroup = new THREE.Group();
        this.mesh.add(this.visualGroup);

        const suitMat = new THREE.MeshStandardMaterial({
            map: this.suitTexture,
            metalness: 0.8,
            roughness: 0.2,
            emissive: 0x00ffcc,
            emissiveIntensity: 0.2
        });

        const blackMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9, roughness: 0.1 });
        const glowMat = new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x00ffcc, emissiveIntensity: 2.0 });

        // Torso
        const torsoGeo = new THREE.CapsuleGeometry(0.35, 0.6, 4, 8);
        const torso = new THREE.Mesh(torsoGeo, suitMat);
        torso.position.y = 0.3;
        this.visualGroup.add(torso);

        // Chest Plate (Fancy)
        const chestGeo = new THREE.BoxGeometry(0.5, 0.4, 0.3);
        const chest = new THREE.Mesh(chestGeo, suitMat);
        chest.position.set(0, 0.45, 0.1);
        this.visualGroup.add(chest);

        // Shoulder Pads (Pauldrons)
        const padGeo = new THREE.IcosahedronGeometry(0.25, 0);
        const leftPad = new THREE.Mesh(padGeo, suitMat);
        leftPad.position.set(-0.5, 0.6, 0);
        this.visualGroup.add(leftPad);

        const rightPad = new THREE.Mesh(padGeo, suitMat);
        rightPad.position.set(0.5, 0.6, 0);
        this.visualGroup.add(rightPad);

        // Helmet
        const helmetGeo = new THREE.SphereGeometry(0.22, 16, 16);
        const helmet = new THREE.Mesh(helmetGeo, suitMat);
        helmet.position.set(0, 0.85, 0);
        this.visualGroup.add(helmet);

        // Visor
        const visorGeo = new THREE.BoxGeometry(0.3, 0.1, 0.15);
        const visor = new THREE.Mesh(visorGeo, glowMat);
        visor.position.set(0, 0.88, 0.15);
        this.visualGroup.add(visor);

        // Jetpack / Thrusters
        const packGeo = new THREE.BoxGeometry(0.4, 0.5, 0.2);
        const pack = new THREE.Mesh(packGeo, suitMat);
        pack.position.set(0, 0.4, -0.25);
        this.visualGroup.add(pack);

        // Thruster Nozzles
        const nozzleGeo = new THREE.CylinderGeometry(0.08, 0.12, 0.15, 8);
        const nozzleL = new THREE.Mesh(nozzleGeo, blackMat);
        nozzleL.position.set(-0.15, 0.15, -0.35);
        this.visualGroup.add(nozzleL);

        const nozzleR = new THREE.Mesh(nozzleGeo, blackMat);
        nozzleR.position.set(0.15, 0.15, -0.35);
        this.visualGroup.add(nozzleR);

        // Arms
        const armGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8);
        const leftArm = new THREE.Mesh(armGeo, blackMat);
        leftArm.position.set(-0.45, 0.3, 0);
        leftArm.rotation.z = Math.PI / 8;
        this.visualGroup.add(leftArm);

        const rightArm = new THREE.Mesh(armGeo, blackMat);
        rightArm.position.set(0.45, 0.3, 0);
        rightArm.rotation.z = -Math.PI / 8;
        this.visualGroup.add(rightArm);

        // Legs
        const legGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8);
        const leftLeg = new THREE.Mesh(legGeo, blackMat);
        leftLeg.position.set(-0.2, -0.4, 0);
        this.visualGroup.add(leftLeg);

        const rightLeg = new THREE.Mesh(legGeo, blackMat);
        rightLeg.position.set(0.2, -0.4, 0);
        this.visualGroup.add(rightLeg);

        // Feet (Boots)
        const bootGeo = new THREE.BoxGeometry(0.15, 0.1, 0.25);
        const leftBoot = new THREE.Mesh(bootGeo, suitMat);
        leftBoot.position.set(-0.2, -0.85, 0.05);
        this.visualGroup.add(leftBoot);

        const rightBoot = new THREE.Mesh(bootGeo, suitMat);
        rightBoot.position.set(0.2, -0.85, 0.05);
        this.visualGroup.add(rightBoot);

        // Weapon
        this.weapon = new THREE.Group();
        const barrelGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8);
        const barrel = new THREE.Mesh(barrelGeo, blackMat);
        barrel.rotation.x = Math.PI / 2;
        this.weapon.add(barrel);
        
        const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8), glowMat);
        muzzle.rotation.x = Math.PI / 2;
        muzzle.position.z = -0.4;
        this.weapon.add(muzzle);

        this.weapon.position.set(0.5, 0.3, 0.3);
        this.visualGroup.add(this.weapon);

        // Apply shadows
        this.mesh.traverse(child => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                // Unique variety per part
                VarietyManager.applyVariety(child, 'PLAYER_SUIT_PART', this.id + '_' + child.type + '_' + Math.random());
            }
        });
    }

    setupRespawnShield() {
        const shieldGeo = new THREE.SphereGeometry(1.5, 32, 32);
        const shieldMat = new THREE.MeshStandardMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0,
            emissive: 0x00ffff,
            emissiveIntensity: 2.0,
            side: THREE.DoubleSide
        });
        this.respawnShieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
        this.mesh.add(this.respawnShieldMesh);
        this.isInvulnerable = false;
        this.invulnerabilityTimer = 0;
    }

    setDroneLevel(level) {
        this.droneLevel = Math.min(8, level);
        this.syncDrones();
    }

    syncDrones() {
        // Clear existing drones
        this.drones.forEach(d => d.destroy());
        this.drones = [];

        if (this.droneLevel <= 0) return;

        // Level-based config
        // Level 1: 1 Drone, Kinetic
        // Level 2: 2 Drones, Kinetic
        // Level 3: 2 Drones, Plasma
        // Level 4: 3 Drones, Plasma
        // Level 5: 3 Drones, Homing
        // Level 6: 4 Drones, Homing
        // Level 7: 4 Drones, Rocket
        // Level 8: 6 Drones, Mixed (Fast)

        const configs = [
            null, // Level 0
            { count: 1, type: 'KINETIC' }, // Level 1
            { count: 2, type: 'KINETIC' }, // Level 2
            { count: 2, type: 'PLASMA' },  // Level 3
            { count: 3, type: 'PLASMA' },  // Level 4
            { count: 3, type: 'HOMING_MISSILE' }, // Level 5
            { count: 4, type: 'HOMING_MISSILE' }, // Level 6
            { count: 4, type: 'ROCKET' }, // Level 7
            { count: 6, type: 'HYPER_MIX' }  // Level 8
        ];

        const cfg = configs[this.droneLevel];
        for (let i = 0; i < cfg.count; i++) {
            const drone = new AssistorDrone(this.scene, this, i, cfg.count, cfg.type, this.particles);
            this.drones.push(drone);
        }
    }

    setInvulnerable(duration) {
        this.isInvulnerable = true;
        this.invulnerabilityTimer = duration;
        this.respawnShieldMesh.material.opacity = 0.4;
        audio.playUIClick();
    }

    setupShooting() {
        this._onMouseDown = (e) => {
            if (this.battleReference?.isPaused) return;
            if (e.button === 0) this.isShooting = true;
        };
        this._onMouseUp = (e) => {
            if (e.button === 0) this.isShooting = false;
        };
        this._onMouseMove = (e) => {
            this.mouseY = -((e.clientY / window.innerHeight) * 2 - 1);
            this.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
        };

        window.addEventListener('mousedown', this._onMouseDown);
        window.addEventListener('mouseup', this._onMouseUp);
        window.addEventListener('mousemove', this._onMouseMove);
    }

    setupDodge() {
        this._onKeyDown = (e) => {
            if (this.battleReference?.isPaused) return;

            if (e.code === 'ShiftLeft' || e.code === 'KeyE') {
                this.startDodge();
            }
            
            // Ability keys
            if (e.code === 'KeyQ') this.useAbility('OVERDRIVE');
            if (e.code === 'KeyF') this.useAbility('SHIELD');
            if (e.code === 'KeyV') this.useAbility('SCAN');
        };
        window.addEventListener('keydown', this._onKeyDown);
    }

    cleanup() {
        window.removeEventListener('mousedown', this._onMouseDown);
        window.removeEventListener('mouseup', this._onMouseUp);
        window.removeEventListener('mousemove', this._onMouseMove);
        window.removeEventListener('keydown', this._onKeyDown);
    }

    setSuitEmissive(intensity, color = null) {
        if (!this.mesh) return;
        this.mesh.traverse(child => {
            if (child.isMesh && child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(m => {
                        if (m.emissiveIntensity !== undefined) m.emissiveIntensity = intensity;
                        if (color && m.emissive) m.emissive.set(color);
                    });
                } else {
                    if (child.material.emissiveIntensity !== undefined) child.material.emissiveIntensity = intensity;
                    if (color && child.material.emissive) child.material.emissive.set(color);
                }
            }
        });
    }

    useAbility(type) {
        const ability = this.abilities[type];
        if (!ability || !ability.unlocked) return;
        
        const now = performance.now() / 1000;
        if (now - ability.lastUsed < ability.cooldown) return;

        if (type === 'SCAN') {
            const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
            if (poly && typeof poly.vscanRange === 'function') {
                this.targetLockRange = poly.vscanRange(this.proficiency | 0);
            }
        }

        ability.active = true;
        ability.timer = ability.duration;
        ability.lastUsed = now;
        
        // Visual feedback
        if (type !== 'SCAN') {
            this.setSuitEmissive(3.0, ability.color);
        }
        audio.playUIClick();
    }

    startDodge() {
        const now = performance.now() / 1000;
        if (this.isDodging || now - this.lastDodgeTime < this.dodgeCooldown) return;

        this.isDodging = true;
        this.dodgeTimer = this.dodgeDuration;
        this.lastDodgeTime = now;

        // Try to dodge in movement direction, else dodge forward
        const keys = this.controller.keys;
        const moveX = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
        const moveZ = (keys['KeyS'] ? 1 : 0) - (keys['KeyW'] ? 1 : 0);

        if (moveX !== 0 || moveZ !== 0) {
            const yaw = this.lastCameraRotation || 0;
            const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
            const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
            this.dodgeDirection.copy(forward.multiplyScalar(-moveZ).add(right.multiplyScalar(moveX))).normalize();
        } else {
            this.dodgeDirection.set(0, 0, -1).applyQuaternion(this.mesh.quaternion);
        }
        
        // Visual feedback
        this.setSuitEmissive(2.0);
        setTimeout(() => { 
            if (this.mesh && !this.abilities.OVERDRIVE.active && !this.abilities.SHIELD.active) {
                this.setSuitEmissive(0.2, 0x00ffcc);
            }
        }, 300);
    }

    shoot(enemies = []) {
        const now = performance.now() / 1000;
        
        let currentShootDelay = this.shootDelay;
        if (this.abilities.OVERDRIVE.active) {
            currentShootDelay *= 0.3; // 70% faster
        }

        if (now - this.lastShootTime < currentShootDelay) return;
        this.lastShootTime = now;

        audio.playShoot();

        let pColor = 0x00ffff;
        let pSize = 0.35;
        let isHoming = false;
        let isRocket = false;
        let isPlasma = false;
        let pSpeed = this.bulletSpeed;

        if (this.activeAmmo === 'THERMOBARIC') pColor = 0xffaa00;
        if (this.activeAmmo === 'PYRETHROID') pColor = 0x00ff00;
        if (this.activeAmmo === 'PLASMA') { pColor = 0x00ff88; pSize = 0.6; isPlasma = true; pSpeed *= 1.2; }
        if (this.activeAmmo === 'ROCKET') { pColor = 0xff4400; pSize = 0.8; isRocket = true; pSpeed *= 0.6; }
        if (this.activeAmmo === 'HOMING_MISSILE') { pColor = 0xffff00; pSize = 0.5; isHoming = true; pSpeed *= 0.8; }

        const projectile = new THREE.Mesh(
            isRocket ? new THREE.CylinderGeometry(0.2, 0.4, 1.2) : new THREE.SphereGeometry(pSize, 12, 12), 
            new THREE.MeshStandardMaterial({ 
                color: pColor,
                emissive: pColor,
                emissiveIntensity: 5.0,
                toneMapped: false
            })
        );
        if (isRocket) projectile.rotation.x = Math.PI / 2;
        
        const tipPos = new THREE.Vector3();
        this.weapon.getWorldPosition(tipPos);
        projectile.position.copy(tipPos);

        const cameraDirection = new THREE.Vector3();
        this.camera.getWorldDirection(cameraDirection);
        
        const cameraYaw = Math.atan2(cameraDirection.x, cameraDirection.z);
        const cameraPitch = Math.asin(cameraDirection.y);
        
        const aimYaw = cameraYaw - (this.mouseX * Math.PI * 0.95);
        const aimPitch = cameraPitch + (this.mouseY * Math.PI * 0.95);
        
        const finalAimDir = new THREE.Vector3(
            Math.sin(aimYaw) * Math.cos(aimPitch),
            Math.sin(aimPitch),
            Math.cos(aimYaw) * Math.cos(aimPitch)
        );

        // --- ENHANCED ARCADE AIM MAGNETISM ---
        // Magnetism strength depends on proficiency
        let bestDir = finalAimDir.clone();
        // Magnetism starts working at 0.85 (30deg) and gets more aggressive with proficiency
        const magnetismThreshold = 0.85 - (this.proficiency / 100) * 0.25; 
        let bestScore = magnetismThreshold;
        let lockedEnemy = null;

        if (enemies && enemies.length > 0) {
            enemies.forEach(enemy => {
                if (enemy.isAlive && !enemy.isDying) {
                    const toEnemy = enemy.mesh.position.clone().sub(tipPos).normalize();
                    const dot = finalAimDir.dot(toEnemy);
                    const dist = tipPos.distanceTo(enemy.mesh.position);
                    
                    if (dot > bestScore && dist < this.targetLockRange) {
                        bestScore = dot;
                        bestDir.copy(toEnemy);
                        lockedEnemy = enemy;
                    }
                }
            });
        }
        
        // At 100% proficiency, the snap is near-perfect to the target
        const snapStrength = 0.3 + (this.proficiency / 100) * 0.7;
        const velocity = finalAimDir.clone().lerp(bestDir, snapStrength).normalize().multiplyScalar(pSpeed);

        this.projectiles.push({
            mesh: projectile,
            velocity: velocity,
            life: 3.0,
            type: this.activeAmmo,
            isHoming: isHoming,
            isRocket: isRocket,
            isPlasma: isPlasma,
            target: lockedEnemy
        });

        this.scene.add(projectile);
        
        if (this.particles) {
            this.particles.createMuzzleFlash(tipPos, pColor, 1.2);
        }
    }

    update(deltaTime, cameraData, enemies = [], isLocked = false) {
        const { rotation, pitch } = cameraData;
        this.lastCameraRotation = rotation;
        this.lastCameraPitch = pitch;
        const now = performance.now() / 1000;

        // Mutation Regen
        if (this.healthRegen > 0) {
            this.health = Math.min(this.maxHealth, this.health + this.healthRegen * deltaTime);
        }

        // --- Update Active Abilities ---
        Object.keys(this.abilities).forEach(key => {
            const ability = this.abilities[key];
            if (ability.active) {
                ability.timer -= deltaTime;
                if (ability.timer <= 0) {
                    ability.active = false;
                    this.setSuitEmissive(0.2, 0x00ffcc);
                }
            }
        });

        // Consuming oxygen (Environmental constraint). C kernel millitick when present.
        const polyOx = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        if (polyOx && typeof polyOx.oxygenAfterTick === 'function') {
            const ox1000 = Math.round(this.oxygen * 1000);
            const rate1000 = Math.round(this.oxygenConsumptionRate * 1000);
            const dtMs = Math.max(0, Math.round(deltaTime * 1000));
            const alt = this.mesh ? (this.mesh.position.y | 0) : 0;
            const next = (typeof polyOx.oxygenAfterTickBelt === 'function')
                ? polyOx.oxygenAfterTickBelt(ox1000, rate1000, dtMs, alt, this.themeCode | 0, this.theatreIndex | 0)
                : polyOx.oxygenAfterTick(ox1000, rate1000, dtMs, alt, this.themeCode | 0);
            this.oxygen = Math.max(0, next / 1000);
        } else {
            this.oxygen = Math.max(0, this.oxygen - this.oxygenConsumptionRate * deltaTime);
        }

        // --- Update Invulnerability ---
        if (this.isInvulnerable) {
            this.invulnerabilityTimer -= deltaTime;
            const pulse = 0.4 + Math.sin(now * 15) * 0.1; // Rapid flicker
            this.respawnShieldMesh.material.opacity = pulse;
            this.respawnShieldMesh.rotation.y += deltaTime * 5;
            this.respawnShieldMesh.rotation.x += deltaTime * 2;
            
            if (this.invulnerabilityTimer <= 0) {
                this.isInvulnerable = false;
                this.respawnShieldMesh.material.opacity = 0;
            }
        }

        // Arcade Shooting
        if (this.isShooting && !isLocked) {
            this.shoot(enemies);
        }

        // Shield Regeneration
        if (now - this.lastDamageTime > this.shieldRegenDelay) {
            this.shield = Math.min(this.maxShield, this.shield + this.shieldRegenRate * deltaTime);
        }

        // Cap values to max (in case of upgrades or pickups)
        this.health = Math.min(this.health, this.maxHealth);
        this.shield = Math.min(this.shield, this.maxShield);
        this.armor = Math.min(this.armor, this.maxArmor);

        if (this.isDodging && !isLocked) {
            this.dodgeTimer -= deltaTime;
            if (this.dodgeTimer <= 0) {
                this.isDodging = false;
            }
            const dodgeSpeed = this.controller.moveSpeed * 2.5;
            this.mesh.position.add(this.dodgeDirection.clone().multiplyScalar(dodgeSpeed * deltaTime));
        }

        if (!isLocked) {
            this.controller.update(deltaTime, rotation);
        }

        // --- VISUAL POLISH: Thruster Bobbing & Recoil ---
        if (this.visualGroup) {
            const speed = this.controller.velocity ? this.controller.velocity.length() : 0;
            const bobFreq = 10;
            const bobAmp = 0.05 * (speed / this.controller.moveSpeed);
            const bob = Math.sin(now * bobFreq) * bobAmp;
            this.visualGroup.position.y = bob;
            
            // Subtle tilt based on movement
            const tiltX = (this.controller.keys['KeyW'] ? 0.05 : 0) - (this.controller.keys['KeyS'] ? 0.05 : 0);
            const tiltZ = (this.controller.keys['KeyA'] ? 0.05 : 0) - (this.controller.keys['KeyD'] ? 0.05 : 0);
            this.visualGroup.rotation.x = THREE.MathUtils.lerp(this.visualGroup.rotation.x, tiltX, deltaTime * 5);
            this.visualGroup.rotation.z = THREE.MathUtils.lerp(this.visualGroup.rotation.z, tiltZ, deltaTime * 5);

            // Weapon Recoil
            if (this.weapon) {
                const recoil = Math.max(0, (this.shootDelay - (now - this.lastShootTime)) * 2);
                this.weapon.position.z = 0.3 - recoil * 0.2;
            }
        }

        // --- MECHANICAL STRAIN AUDIO ---
        // Based on speed and slope (engine/hydraulics working harder)
        if (this.controller.velocity) {
            const speed = this.controller.velocity.length();
            
            // Calculate slope by comparing current height to height slightly ahead in movement direction
            let slopeFactor = 0;
            if (speed > 1.0) {
                const moveDir = this.controller.velocity.clone().normalize();
                const aheadPos = this.mesh.position.clone().add(moveDir.multiplyScalar(2.0));
                const currentHeight = this.world.getGroundHeight(this.mesh.position.x, this.mesh.position.z);
                const aheadHeight = this.world.getGroundHeight(aheadPos.x, aheadPos.z);
                slopeFactor = Math.max(0, (aheadHeight - currentHeight) * 0.5); // Only positive slopes (uphill)
            }
            
            // Intensity is a mix of speed and uphill struggle
            const strainIntensity = (speed / this.controller.moveSpeed) * 0.5 + slopeFactor;
            audio.updateMechanicalStrain(strainIntensity);
        }

        // Update drones
        this.drones.forEach(drone => drone.update(deltaTime, enemies));

        // Rotate weapon to match arcade aim pitch and yaw
        if (this.weapon) {
            const cameraDirection = new THREE.Vector3();
            this.camera.getWorldDirection(cameraDirection);
            const cameraYaw = Math.atan2(cameraDirection.x, cameraDirection.z);
            const cameraPitch = Math.asin(cameraDirection.y);
            
            const aimYaw = cameraYaw - (this.mouseX * Math.PI * 0.95);
            const aimPitch = cameraPitch + (this.mouseY * Math.PI * 0.95);
            
            // Vertical pitch of the gun (local X)
            // The weapon is a cylinder pointing up (+Y local). 
            // We rotate it so it points along aim direction.
            const relativePitch = aimPitch;
            this.weapon.rotation.x = Math.PI/2 - relativePitch;
            
            // Horizontal swivel (local Z acts as yaw because of X rotation)
            const relativeYaw = aimYaw - this.mesh.rotation.y;
            this.weapon.rotation.z = relativeYaw; 

            // If shooting, force the player to face the aim direction (Twin Stick feel)
            if (this.isShooting) {
                let diff = aimYaw - this.mesh.rotation.y;
                while (diff < -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;
                this.mesh.rotation.y += diff * deltaTime * 15;
            }
        }

        // Update projectiles
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            
            // --- Homing Logic ---
            if (p.isHoming && p.target && p.target.isAlive) {
                const targetPos = p.target.mesh.position.clone();
                const currentDir = p.velocity.clone().normalize();
                const toTarget = targetPos.sub(p.mesh.position).normalize();
                
                // Turn rate depends on proficiency
                const turnRate = 0.05 + (this.proficiency / 100) * 0.15;
                const newDir = currentDir.lerp(toTarget, turnRate).normalize();
                p.velocity.copy(newDir.multiplyScalar(p.velocity.length()));
                
                // Orient mesh
                p.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), newDir);
            }

            p.mesh.position.add(p.velocity.clone().multiplyScalar(deltaTime));

            // --- Unique Weapon VFX (Smoke Trails) ---
            if (this.particles && (p.isRocket || p.isHoming)) {
                // Drone rockets have distinct neon trails, player has industrial grey
                const trailColor = p.isDroneShot ? 0xff00ff : 0xcccccc;
                const trailSize = p.isDroneShot ? 0.4 : 0.6;
                this.particles.createSmokeTrail(p.mesh.position, trailColor, trailSize);
            }

            p.life -= deltaTime;
            if (p.life <= 0) {
                this.scene.remove(p.mesh);
                this.projectiles.splice(i, 1);
            }
        }
    }

    takeDamage(amount) {
        if (this.isDodging || this.abilities.SHIELD.active || this.isInvulnerable) return false;

        audio.playHit();

        const prevHealth = this.health;
        this.lastDamageTime = performance.now() / 1000;

        // 1. Damage Shield First
        if (this.shield > 0) {
            const shieldDamage = Math.min(this.shield, amount);
            this.shield -= shieldDamage;
            amount -= shieldDamage;
        }

        // 2. Damage Armor/Health
        if (amount > 0) {
            // Armor reduces health damage by up to 50%
            const armorReduction = (this.armor / 100) * 0.5;
            const healthDamage = amount * (1 - armorReduction);
            
            // Armor also takes damage
            this.armor = Math.max(0, this.armor - (amount * 0.1));
            
            this.health -= healthDamage;
        }

        if (this.health < 0) this.health = 0;

        // Radio triggers for damage
        if (this.battleReference) {
            const healthPct = (this.health / this.maxHealth) * 100;
            if (this.health < prevHealth) {
                if (healthPct < 25) {
                    if (!this.lastCriticalTime || performance.now() - this.lastCriticalTime > 5000) {
                        this.battleReference.triggerRadioComms('DAMAGE_CRITICAL');
                        this.lastCriticalTime = performance.now();
                    }
                } else if (healthPct < 80) {
                    if (!this.lastLowTime || performance.now() - this.lastLowTime > 10000) {
                        this.battleReference.triggerRadioComms('DAMAGE_LOW');
                        this.lastLowTime = performance.now();
                    }
                }
            }
        }

        return this.health === 0;
    }
}

class AssistorDrone {
    constructor(scene, player, index, total, type, particles) {
        this.scene = scene;
        this.player = player;
        this.index = index;
        this.total = total;
        this.type = type;
        this.particles = particles;
        
        // --- Unique ID for Audio Tracking ---
        this.id = 'drone_' + index + '_' + Math.random().toString(36).substr(2, 5);

        // Visuals
        const geo = new THREE.OctahedronGeometry(0.3, 0);
        const mat = new THREE.MeshStandardMaterial({
            color: this.getDroneColor(),
            metalness: 1.0,
            roughness: 0.2,
            emissive: this.getDroneColor(),
            emissiveIntensity: 1.0
        });
        this.mesh = new THREE.Mesh(geo, mat);
        
        // --- Procedural Variety Engine ---
        VarietyManager.applyVariety(this.mesh, 'DRONE_' + this.type, this.id);
        
        this.scene.add(this.mesh);

        // Core light
        const light = new THREE.PointLight(this.getDroneColor(), 1, 5);
        this.mesh.add(light);

        this.orbitRadius = 2.5;
        this.orbitSpeed = 2.0 + (index * 0.2);
        this.heightOffset = 1.5 + (Math.sin(index) * 0.5);
        this.angle = (index / total) * Math.PI * 2;

        this.lastShootTime = 0;
        this.shootDelay = 0.5 + Math.random() * 0.5;
        this.range = 60;
    }

    getDroneColor() {
        switch (this.type) {
            case 'KINETIC': return 0x00ffff;
            case 'PLASMA': return 0x00ff88;
            case 'HOMING_MISSILE': return 0xffff00;
            case 'ROCKET': return 0xff4400;
            case 'HYPER_MIX': return 0xff00ff;
            default: return 0x00ffff;
        }
    }

    destroy() {
        audio.stopAmbientSource(this.id);
        this.scene.remove(this.mesh);
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
    }

    update(deltaTime, enemies) {
        if (!this.mesh) return;

        // --- Procedural Ambient Audio (Drone Humming) ---
        audio.updateEntityAmbient(this.id, this.mesh.position, this.player.mesh.position, 'DRONE', { index: this.index });

        // Update orbit position
        this.angle += this.orbitSpeed * deltaTime;
        const x = this.player.mesh.position.x + Math.cos(this.angle) * this.orbitRadius;
        const z = this.player.mesh.position.z + Math.sin(this.angle) * this.orbitRadius;
        const y = this.player.mesh.position.y + this.heightOffset + Math.sin(performance.now() * 0.003 + this.index) * 0.3;

        this.mesh.position.set(x, y, z);
        this.mesh.rotation.y += deltaTime * 5;
        this.mesh.rotation.z += deltaTime * 2;

        // Shooting logic
        const now = performance.now() / 1000;
        if (now - this.lastShootTime > this.shootDelay) {
            this.shoot(enemies);
        }
    }

    shoot(enemies) {
        if (!enemies || enemies.length === 0) return;

        // --- VENT PRIORITY: when boss is shielded, target scanned vents first ---
        const scannedVents = this.player._battleScannedVents;
        const shieldedBoss = this.player._battleShieldedBoss;
        let closest = null;
        let minDist = this.range;
        let isVentShot = false;

        if (shieldedBoss && scannedVents && scannedVents.length > 0) {
            // Find closest scanned live vent within range
            scannedVents.forEach(vent => {
                if (vent.isAlive && !vent.isDying) {
                    const dist = this.mesh.position.distanceTo(vent.mesh.position);
                    if (dist < minDist) {
                        minDist = dist;
                        closest = vent;
                        isVentShot = true;
                    }
                }
            });
        }

        // Fall back to closest enemy if no vent targeted
        if (!closest) {
            isVentShot = false;
            enemies.forEach(enemy => {
                if (enemy.isAlive && !enemy.isDying) {
                    const dist = this.mesh.position.distanceTo(enemy.mesh.position);
                    if (dist < minDist) {
                        minDist = dist;
                        closest = enemy;
                    }
                }
            });
        }

        if (closest) {
            this.lastShootTime = performance.now() / 1000;
            
            // Vent shots: fire faster and with boosted damage
            if (isVentShot) {
                this.shootDelay = 0.2 + Math.random() * 0.15; // Rapid-fire at vents
            } else {
                this.shootDelay = (this.type === 'HYPER_MIX' ? 0.3 : 0.8) + Math.random() * 0.4;
            }

            let ammoType = this.type;
            if (this.type === 'HYPER_MIX') {
                const types = ['PLASMA', 'HOMING_MISSILE', 'ROCKET'];
                ammoType = types[Math.floor(Math.random() * types.length)];
            }

            // Vent shots always use plasma for best lethality
            if (isVentShot) ammoType = 'PLASMA';

            // Create projectile
            let pColor = isVentShot ? 0x00ffff : this.getDroneColor(); // Cyan for vent shots
            let pSize = 0.25;
            let isHoming = ammoType === 'HOMING_MISSILE';
            let isRocket = ammoType === 'ROCKET';
            let isPlasma = ammoType === 'PLASMA';
            let pSpeed = 60;

            if (isPlasma) { pColor = isVentShot ? 0x00ffff : 0x00ff88; pSize = isVentShot ? 0.5 : 0.4; pSpeed = 90; }
            if (isRocket) { pColor = 0xff4400; pSize = 0.6; pSpeed = 40; }
            if (isHoming) { pColor = 0xffff00; pSize = 0.3; pSpeed = 50; }

            const projectile = new THREE.Mesh(
                isRocket ? new THREE.CylinderGeometry(0.15, 0.3, 0.8) : new THREE.SphereGeometry(pSize, 8, 8),
                new THREE.MeshStandardMaterial({
                    color: pColor,
                    emissive: pColor,
                    emissiveIntensity: 3.0,
                    toneMapped: false
                })
            );
            if (isRocket) projectile.rotation.x = Math.PI / 2;
            projectile.position.copy(this.mesh.position);

            const toEnemy = closest.mesh.position.clone().sub(this.mesh.position).normalize();
            const velocity = toEnemy.clone().multiplyScalar(pSpeed);

            this.player.projectiles.push({
                mesh: projectile,
                velocity: velocity,
                life: 3.0,
                type: ammoType,
                isHoming: isHoming,
                isRocket: isRocket,
                isPlasma: isPlasma,
                isDroneShot: true,  // Mark as drone shot
                isVentShot: isVentShot, // Mark as vent-targeted for damage boost
                target: closest
            });

            this.scene.add(projectile);
            if (this.particles) {
                this.particles.createMuzzleFlash(this.mesh.position, pColor, 0.8);
            }
            audio.playShoot();
        }
    }
}
