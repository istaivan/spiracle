import * as THREE from 'three';

export class ParticleManager {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];
        this.pool = [];
    }

    createDebris(position, color, count = 10, scale = 1.0) {
        // Hard cap: never exceed 400 live particles to prevent boss-fight frame drops
        const MAX_PARTICLES = 400;
        if (this.particles.length >= MAX_PARTICLES) return;
        count = Math.min(count, MAX_PARTICLES - this.particles.length);
        for (let i = 0; i < count; i++) {
            let p;
            if (this.pool.length > 0) {
                p = this.pool.pop();
            } else {
                const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
                const mat = new THREE.MeshBasicMaterial({ color: color });
                p = new THREE.Mesh(geo, mat);
            }

            p.position.copy(position);
            p.scale.setScalar(scale * (0.5 + Math.random() * 0.5));
            
            // Random velocity
            const velocity = new THREE.Vector3(
                (Math.random() - 0.5) * 15,
                (Math.random() * 10) + 5,
                (Math.random() - 0.5) * 15
            );
            
            const life = 0.5 + Math.random() * 1.0;
            
            p.userData = {
                velocity: velocity,
                life: life,
                maxLife: life,
                rotationSpeed: new THREE.Euler(
                    Math.random() * 10,
                    Math.random() * 10,
                    Math.random() * 10
                )
            };

            this.scene.add(p);
            this.particles.push(p);
        }
    }

    createExplosion(position, color, size = 1.0) {
        // Flash effect
        const light = new THREE.PointLight(color, 20, 15);
        light.position.copy(position);
        this.scene.add(light);
        setTimeout(() => this.scene.remove(light), 100);

        this.createDebris(position, color, 20, size);
    }

    createTractorBeam(start, end, color = 0x00ffcc) {
        const geo = new THREE.CylinderGeometry(0.05, 0.2, 1, 8);
        const mat = new THREE.MeshBasicMaterial({ 
            color: color, 
            transparent: true, 
            opacity: 0.5,
            blending: THREE.AdditiveBlending 
        });
        const beam = new THREE.Mesh(geo, mat);
        this.scene.add(beam);
        
        return {
            mesh: beam,
            update: (p1, p2) => {
                const dir = p2.clone().sub(p1);
                const len = dir.length();
                beam.position.copy(p1).add(dir.multiplyScalar(0.5));
                beam.scale.set(1, len, 1);
                beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
                beam.material.opacity = 0.3 + Math.sin(performance.now() * 0.01) * 0.2;
            },
            remove: () => this.scene.remove(beam)
        };
    }

    createMuzzleFlash(position, color = 0xffff00, size = 1.0) {
        const geo = new THREE.PlaneGeometry(size, size);
        const mat = new THREE.MeshBasicMaterial({ 
            color: color, 
            transparent: true, 
            opacity: 1.0, 
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        });
        const flash = new THREE.Mesh(geo, mat);
        flash.position.copy(position);
        
        // Add a point light for the flash
        const light = new THREE.PointLight(color, 10, 5);
        light.position.copy(position);
        this.scene.add(light);
        this.scene.add(flash);

        this.particles.push(flash);
        flash.userData = {
            life: 0.1,
            maxLife: 0.1,
            isFlash: true,
            light: light
        };
    }

    createWaypoint(position, color = 0x00ffcc) {
        const group = new THREE.Group();
        group.position.copy(position);
        
        // Holographic vertical pillar
        const pillarGeo = new THREE.CylinderGeometry(0.5, 0.5, 50, 8, 1, true);
        const pillarMat = new THREE.MeshBasicMaterial({ 
            color: color, 
            transparent: true, 
            opacity: 0.2, 
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.y = 25;
        group.add(pillar);

        // Rotating rings
        const ringGeo = new THREE.RingGeometry(2, 2.2, 32);
        const ringMat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
        
        const rings = [];
        for (let i = 0; i < 3; i++) {
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.position.y = i * 2;
            ring.rotation.x = Math.PI / 2;
            group.add(ring);
            rings.push(ring);
        }

        // Diamond icon at top
        const iconGeo = new THREE.OctahedronGeometry(1.5);
        const iconMat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.8 });
        const icon = new THREE.Mesh(iconGeo, iconMat);
        icon.position.y = 10;
        group.add(icon);

        this.scene.add(group);
        
        return {
            group: group,
            update: (deltaTime) => {
                icon.rotation.y += deltaTime * 2;
                icon.position.y = 10 + Math.sin(performance.now() * 0.005) * 0.5;
                rings.forEach((r, idx) => {
                    r.rotation.z += deltaTime * (idx + 1);
                    r.scale.setScalar(1 + Math.sin(performance.now() * 0.003 + idx) * 0.1);
                });
                pillar.material.opacity = 0.1 + Math.sin(performance.now() * 0.01) * 0.05;
            },
            remove: () => this.scene.remove(group)
        };
    }

    createSmokeTrail(position, color, size = 0.5, life = 0.6) {
        let p;
        if (this.pool.length > 0) {
            p = this.pool.pop();
        } else {
            const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
            const mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.6 });
            p = new THREE.Mesh(geo, mat);
        }

        p.position.copy(position);
        p.position.x += (Math.random() - 0.5) * 0.2;
        p.position.y += (Math.random() - 0.5) * 0.2;
        p.position.z += (Math.random() - 0.5) * 0.2;
        
        p.scale.setScalar(size);
        p.material.color.set(color);
        p.material.opacity = 0.6;
        
        p.userData = {
            velocity: new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() * 0.5), (Math.random() - 0.5) * 1.5),
            life: life,
            maxLife: life,
            rotationSpeed: new THREE.Euler(Math.random(), Math.random(), Math.random()),
            isSmoke: true
        };

        this.scene.add(p);
        this.particles.push(p);
    }

    createPheromoneNode(position, color = 0xff00ff) {
        const geo = new THREE.SphereGeometry(0.3, 8, 8);
        const mat = new THREE.MeshBasicMaterial({ 
            color: color, 
            transparent: true, 
            opacity: 0, // Hidden by default
            blending: THREE.AdditiveBlending 
        });
        const node = new THREE.Mesh(geo, mat);
        node.position.copy(position);
        node.position.y += 0.5;
        this.scene.add(node);

        this.particles.push(node);
        node.userData = {
            life: 8.0, // Lasts 8 seconds
            maxLife: 8.0,
            isPheromone: true,
            originalColor: color
        };
    }

    update(deltaTime, isScanning = false) {
        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            const data = p.userData;

            if (data.isPheromone) {
                data.life -= deltaTime;
                
                // Opacity is controlled by scanning and age
                const ageAlpha = data.life / data.maxLife;
                const scanAlpha = isScanning ? 1.0 : 0.05; // Faintly visible if not scanning
                p.material.opacity = ageAlpha * scanAlpha * 0.8;
                
                // Pulse size
                const pulse = 1.0 + Math.sin(performance.now() * 0.01) * 0.3;
                p.scale.setScalar(pulse * ageAlpha);

                if (data.life <= 0) {
                    this.scene.remove(p);
                    this.particles.splice(i, 1);
                }
                continue;
            }

            if (data.isFlash) {
                data.life -= deltaTime;
                p.scale.multiplyScalar(1.2); // Expands rapidly
                p.material.opacity = data.life / data.maxLife;
                
                if (data.life <= 0) {
                    this.scene.remove(p);
                    if (data.light) this.scene.remove(data.light);
                    this.particles.splice(i, 1);
                }
                continue;
            }

            // Physics
            if (data.isSmoke) {
                // Smoke rises slightly and has low gravity
                data.velocity.y += 2 * deltaTime;
                data.velocity.multiplyScalar(0.95); // Friction
            } else {
                // Gravity for debris
                data.velocity.y -= 25 * deltaTime;
            }

            p.position.addScaledVector(data.velocity, deltaTime);
            
            // Rotation
            p.rotation.x += data.rotationSpeed.x * deltaTime;
            p.rotation.y += data.rotationSpeed.y * deltaTime;
            p.rotation.z += data.rotationSpeed.z * deltaTime;

            data.life -= deltaTime;
            
            // Fade out
            const alpha = data.life / data.maxLife;
            if (data.isSmoke) {
                p.scale.setScalar(p.scale.x * (1 + deltaTime * 2)); // Smoke expands
                p.material.opacity = alpha * 0.6;
            } else {
                p.scale.setScalar(alpha * (p.scale.x / (alpha + 0.1))); // Debris shrinks
            }

            if (data.life <= 0) {
                this.scene.remove(p);
                this.particles.splice(i, 1);
                this.pool.push(p);
            }
        }

        // Update pulses
        if (this.pulses) {
            for (let i = this.pulses.length - 1; i >= 0; i--) {
                const pulse = this.pulses[i];
                pulse.life -= deltaTime;
                pulse.scale += pulse.speed * deltaTime;
                pulse.mesh.scale.setScalar(pulse.scale);
                
                const alpha = Math.max(0, pulse.life / pulse.maxLife);
                pulse.mesh.material.opacity = alpha * 0.4;

                if (pulse.life <= 0) {
                    this.scene.remove(pulse.mesh);
                    this.pulses.splice(i, 1);
                }
            }
        }
    }

    createScanningPulse(position, color = 0x00ffcc, maxRadius = 100) {
        if (!this.pulses) this.pulses = [];

        const geo = new THREE.RingGeometry(0.9, 1, 64);
        const mat = new THREE.MeshBasicMaterial({ 
            color: color, 
            transparent: true, 
            opacity: 0.5, 
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(position);
        mesh.position.y += 1.0;
        mesh.rotation.x = -Math.PI / 2;
        this.scene.add(mesh);

        this.pulses.push({
            mesh: mesh,
            life: 1.5,
            maxLife: 1.5,
            scale: 1,
            speed: maxRadius / 1.5
        });
    }

    createSuperWeaponEffect(position, type, color) {
        // Create distinct particle trails or bursts based on weapon type
        const count = 30;
        const size = 2.0;
        
        if (type === 'CYAN_PULSE') {
            // Expanding rings around the shot
            for (let i = 0; i < 3; i++) {
                setTimeout(() => {
                    this.createScanningPulse(position, color, 15);
                }, i * 150);
            }
        } else if (type === 'MAGENTA_DISSOLVE') {
            // Lingering floating "dissolve" dust
            for (let i = 0; i < count; i++) {
                this.createDebris(position, color, 1, 0.8);
            }
        } else if (type === 'YELLOW_CORROSIVE') {
            // Gooey dripping particles
            for (let i = 0; i < count; i++) {
                this.createDebris(position, color, 1, 0.5);
                // Standard update handles gravity, which fits "dripping"
            }
        } else if (type === 'RED_IMPACT') {
            // High intensity burst
            this.createExplosion(position, color, size);
            // Add extra sharp shards
            for (let i = 0; i < 15; i++) {
                this.createDebris(position, 0xffffff, 1, 0.3);
            }
        }
    }

    createSuperWeaponImpact(position, type, color) {
        this.createExplosion(position, color, 4.0);
        
        if (type === 'CYAN_PULSE') {
            this.createScanningPulse(position, color, 30);
        } else if (type === 'MAGENTA_DISSOLVE') {
            this.createDebris(position, color, 40, 1.5);
        } else if (type === 'YELLOW_CORROSIVE') {
            // Splatter effect
            for (let i = 0; i < 20; i++) {
                const p = this.createDebris(position, color, 1, 0.8);
                p.userData.velocity.multiplyScalar(1.5);
            }
        } else if (type === 'RED_IMPACT') {
            this.createDebris(position, 0xffffff, 20, 0.5);
            this.createDebris(position, color, 20, 1.0);
        }
    }
}
