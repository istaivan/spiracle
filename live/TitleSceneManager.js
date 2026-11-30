import * as THREE from 'three';

export class TitleSceneManager {
    constructor(leftContainerId, rightContainerId) {
        this.leftContainer = document.getElementById(leftContainerId);
        this.rightContainer = document.getElementById(rightContainerId);
        
        if (!this.leftContainer || !this.rightContainer) return;

        this.textureLoader = new THREE.TextureLoader();
        this.textures = {
            chitin: this.textureLoader.load('assets/texture_chitin_armor-webp.webp'),
            mech: this.textureLoader.load('assets/texture_mech_hull-webp.webp'),
            flesh: this.textureLoader.load('assets/texture_alien_flesh-webp.webp'),
            waste: this.textureLoader.load('assets/texture_corroded_waste-webp.webp'),
            ground: this.textureLoader.load('assets/ground_texture-png.webp')
        };

        // Configure textures for tiling
        Object.values(this.textures).forEach(tex => {
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        });

        this.scenes = [];
        this.initScene(this.leftContainer);
        this.initScene(this.rightContainer);
        
        this.lastTime = performance.now();
        this.animate();
    }

    initScene(container) {
        const width = container.clientWidth || 320;
        const height = container.clientHeight || 240;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 2000);
        
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        renderer.setClearColor(0x000a0a);
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        
        if (container.firstChild) {
            container.insertBefore(renderer.domElement, container.firstChild);
        } else {
            container.appendChild(renderer.domElement);
        }

        const sceneData = {
            containerId: container.id,
            scene,
            camera,
            renderer,
            objects: [],
            bullets: [],
            vfx: [],
            cameraTarget: new THREE.Vector3(0, 4, 0),
            shake: 0,
            baseCameraPos: new THREE.Vector3(0, 15, 35),
            orbitAngle: Math.random() * Math.PI * 2,
            orbitSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.1 + Math.random() * 0.4)
        };

        this.generateProceduralBattle(sceneData);
        this.scenes.push(sceneData);
    }

    swapScene(containerId) {
        const data = this.scenes.find(s => s.containerId === containerId);
        if (data) {
            this.generateProceduralBattle(data);
        }
    }

    generateProceduralBattle(data) {
        const scene = data.scene;
        while(scene.children.length > 0){ 
            const obj = scene.children[0];
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                else obj.material.dispose();
            }
            scene.remove(obj); 
        }
        data.objects = [];
        data.bullets = [];
        data.vfx = [];
        
        const themes = ['MILITARY', 'ORGANIC', 'WASTE'];
        const theme = themes[Math.floor(Math.random() * themes.length)];
        data.theme = theme;

        const hue = theme === 'ORGANIC' ? 0.9 : (theme === 'WASTE' ? 0.1 : 0.55);
        const themeColor = new THREE.Color().setHSL(hue, 0.8, 0.5);
        const groundColor = theme === 'ORGANIC' ? new THREE.Color(0x330022) : (theme === 'WASTE' ? new THREE.Color(0x221100) : new THREE.Color(0x050a10));
        
        scene.fog = new THREE.FogExp2(groundColor.getHex(), 0.005 + Math.random() * 0.01);
        scene.add(new THREE.AmbientLight(0xffffff, 0.8));
        
        const sun = new THREE.DirectionalLight(themeColor, 8);
        sun.position.set(Math.random() * 40 - 20, 50, Math.random() * 40 - 20);
        scene.add(sun);
        
        const rim = new THREE.DirectionalLight(0xffffff, 3);
        rim.position.set(0, 20, -40);
        scene.add(rim);

        // Ground with Surface Skinning
        const groundTex = theme === 'ORGANIC' ? this.textures.flesh : (theme === 'WASTE' ? this.textures.waste : this.textures.ground);
        const groundMat = new THREE.MeshStandardMaterial({ 
            map: groundTex, 
            color: groundColor.clone().multiplyScalar(2),
            roughness: 0.9,
            metalness: 0.1,
            bumpMap: groundTex,
            bumpScale: 0.5
        });
        if (groundTex) {
            groundTex.repeat.set(40, 40);
        }

        const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), groundMat);
        ground.rotation.x = -Math.PI / 2;
        scene.add(ground);
        
        const grid = new THREE.GridHelper(1000, 50, themeColor, groundColor.clone().multiplyScalar(4));
        grid.position.y = 0.2;
        grid.material.opacity = 0.3;
        grid.material.transparent = true;
        scene.add(grid);

        // Terrain Features (Skinning Applied)
        const featCount = 15 + Math.floor(Math.random() * 20);
        const featTex = theme === 'MILITARY' ? this.textures.mech : (theme === 'ORGANIC' ? this.textures.flesh : this.textures.waste);
        for(let i=0; i<featCount; i++) {
            const h = 10 + Math.random() * 40;
            const w = 5 + Math.random() * 15;
            const geo = Math.random() > 0.4 ? new THREE.BoxGeometry(w, h, w) : new THREE.CylinderGeometry(w/2, w/2, h, 8);
            const feat = new THREE.Mesh(
                geo,
                new THREE.MeshStandardMaterial({ 
                    map: featTex,
                    color: 0x666666, 
                    metalness: theme === 'MILITARY' ? 0.9 : 0.2,
                    roughness: 0.5
                })
            );
            feat.position.set(Math.random() * 250 - 125, h/2, Math.random() * 250 - 125);
            // Skip spawning near the central battle area
            if (feat.position.length() < 30) feat.position.set(100, h/2, 100);
            scene.add(feat);
        }

        // Allies (Exterminators - Re-engineered Models)
        const allyCount = 3 + Math.floor(Math.random() * 3);
        const heroColor = new THREE.Color().setHSL(Math.random(), 1, 0.5).getHex();
        for(let i=0; i<allyCount; i++) {
            const hero = this.createExterminator(heroColor);
            hero.position.set(-35 - Math.random() * 20, 0, (i - (allyCount-1)/2) * 18);
            hero.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.3;
            scene.add(hero);
            data.objects.push({ 
                mesh: hero, 
                type: 'ALLY', 
                actionTimer: Math.random(), 
                weaponColor: heroColor,
                fireRate: 0.15 + Math.random() * 0.3,
                bobFreq: 8 + Math.random() * 4,
                bobAmp: 0.4 + Math.random() * 0.4
            });
        }

        // Boss Selection (Scolopendra Upgraded)
        const bossRoll = Math.random();
        let boss;
        let bossType = 'BOSS';
        const bossColor = new THREE.Color().setHSL((hue + 0.3) % 1, 1, 0.5).getHex();

        if (bossRoll < 0.4) {
            boss = this.createScolopendra(bossColor);
            bossType = 'SCOLOPENDRA';
        } else if (bossRoll < 0.7) {
            boss = this.createStrider(bossColor);
            bossType = 'STRIDER';
        } else {
            boss = this.createBug(bossColor, 8 + Math.random() * 4);
            bossType = 'BUG';
        }

        boss.position.set(40 + Math.random() * 20, 0, (Math.random() - 0.5) * 10);
        boss.rotation.y = -Math.PI / 2;
        scene.add(boss);
        data.objects.push({ 
            mesh: boss, 
            type: 'BOSS', 
            bossType,
            actionTimer: Math.random(), 
            weaponColor: 0xff3300,
            fireRate: 0.4 + Math.random() * 0.5
        });

        data.baseCameraPos.set(0, 30, 80);
        data.orbitAngle = Math.random() * Math.PI * 2;
        data.orbitSpeed = (Math.random() > 0.5 ? 1 : -1) * (0.15 + Math.random() * 0.2);
    }

    createExterminator(glowColor) {
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ 
            map: this.textures.mech, 
            color: 0x444444,
            metalness: 0.9,
            roughness: 0.2
        });
        
        // Multi-part Articulated Hull
        const torso = new THREE.Group();
        torso.position.y = 3.5;
        group.add(torso);

        const bodyMain = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4, 2.2), mat);
        torso.add(bodyMain);
        
        // Hydraulic Weapon Mounts
        const mountMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 1 });
        const leftMount = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.5), mountMat);
        leftMount.rotation.z = Math.PI / 2;
        leftMount.position.set(1.8, 1, 0);
        torso.add(leftMount);

        const rightMount = leftMount.clone();
        rightMount.position.x = -1.8;
        torso.add(rightMount);

        // Power-cell Backpack
        const pack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 1.2), mat);
        pack.position.set(0, 0.5, -1.5);
        torso.add(pack);

        const batteryGlow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 0.2), new THREE.MeshBasicMaterial({ color: glowColor }));
        batteryGlow.position.z = -0.75;
        pack.add(batteryGlow);

        // Articulated Arms/Cannons
        const weaponGroup = new THREE.Group();
        weaponGroup.position.set(2.5, 1, 0.5);
        torso.add(weaponGroup);
        
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 6, 8), mat);
        cannon.rotation.x = Math.PI / 2;
        cannon.position.z = 2.5;
        weaponGroup.add(cannon);
        
        const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 6.2), new THREE.MeshBasicMaterial({ color: glowColor }));
        railGlow.position.z = 2.6;
        weaponGroup.add(railGlow);
        
        group.weapon = weaponGroup; // Ref for firing

        // Heavy Head/Helmet
        const head = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), mat);
        head.position.y = 2.8;
        torso.add(head);
        
        const visor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.6), new THREE.MeshBasicMaterial({ color: glowColor }));
        visor.position.set(0, 0.2, 0.9);
        head.add(visor);

        return group;
    }

    createBug(color, scale = 1.0) {
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ 
            map: this.textures.chitin, 
            color, 
            roughness: 0.1,
            metalness: 0.5
        });
        
        const body = new THREE.Mesh(new THREE.SphereGeometry(scale, 24, 24), mat);
        body.scale.set(1.2, 1, 2.5);
        body.position.y = scale;
        group.add(body);
        
        const head = new THREE.Mesh(new THREE.SphereGeometry(scale * 0.7, 16, 16), mat);
        head.position.set(0, scale, scale * 1.8);
        group.add(head);
        
        // Mandibles
        for(let i=0; i<2; i++) {
            const side = i === 0 ? 1 : -1;
            const man = new THREE.Mesh(new THREE.BoxGeometry(scale * 0.2, scale * 0.2, scale * 1.5), mat);
            man.position.set(side * scale * 0.4, scale * 0.8, scale * 2.5);
            man.rotation.y = side * 0.3;
            group.add(man);
        }

        // MeshBasicMaterial is unlit and has no `emissive` — passing one made
        // Three warn on every title frame and drew a flat yellow ball. The
        // intended hot core plus red glow is a bright unlit core with an
        // additive halo around it.
        const eye = new THREE.Mesh(
            new THREE.SphereGeometry(scale * 0.3, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xffdd00, toneMapped: false })
        );
        eye.position.set(scale * 0.5, scale * 1.4, scale * 2.1);
        eye.add(new THREE.Mesh(
            new THREE.SphereGeometry(scale * 0.52, 8, 8),
            new THREE.MeshBasicMaterial({
                color: 0xff2200, transparent: true, opacity: 0.45,
                blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
            })
        ));
        group.add(eye);
        const eye2 = eye.clone();
        eye2.position.x *= -1;
        group.add(eye2);

        return group;
    }

    createScolopendra(color) {
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ 
            map: this.textures.chitin, 
            color, 
            roughness: 0.1,
            metalness: 0.6
        });
        
        const segments = 16;
        const segmentSize = 3.5;
        group.segments = [];
        
        for(let i=0; i<segments; i++) {
            const segGroup = new THREE.Group();
            segGroup.position.z = -i * segmentSize * 1.6;
            group.add(segGroup);
            
            const seg = new THREE.Mesh(new THREE.SphereGeometry(segmentSize, 16, 16), mat);
            seg.scale.set(1.2, 0.7, 1);
            segGroup.add(seg);
            
            // Articulated Legs
            for(let j=0; j<2; j++) {
                const side = j === 0 ? 1 : -1;
                const legGroup = new THREE.Group();
                legGroup.position.set(side * segmentSize * 0.8, 0, 0);
                segGroup.add(legGroup);
                
                const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 6), mat);
                upper.rotation.z = side * 1.1;
                upper.position.set(side * 2.5, 0, 0);
                legGroup.add(upper);
                
                const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.1, 8), mat);
                lower.position.set(side * 5, -4, 0);
                lower.rotation.z = side * 0.4;
                legGroup.add(lower);
                
                segGroup[`leg${j}`] = legGroup;
            }
            
            group.segments.push(segGroup);
        }
        
        // Apex Predator Head
        const headGroup = group.segments[0];
        const head = new THREE.Mesh(new THREE.SphereGeometry(segmentSize * 1.3, 24, 24), mat);
        head.position.z = segmentSize;
        headGroup.add(head);
        
        // Massive Mandibles
        for(let i=0; i<2; i++) {
            const side = i === 0 ? 1 : -1;
            const man = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 6), mat);
            man.position.set(side * 2.5, -1, segmentSize + 3.5);
            man.rotation.y = side * 0.6;
            headGroup.add(man);
        }
        
        const eyes = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), new THREE.MeshBasicMaterial({ color: 0x00ffcc }));
        eyes.scale.set(1, 0.5, 1);
        eyes.position.set(2, 1.5, segmentSize + 2);
        headGroup.add(eyes);
        const eyes2 = eyes.clone(); eyes2.position.x *= -1; headGroup.add(eyes2);
        
        return group;
    }

    createStrider(color) {
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ map: this.textures.mech, color, metalness: 0.9, roughness: 0.3 });
        
        const hull = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 18), mat);
        hull.position.y = 30;
        group.add(hull);
        
        const core = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }));
        core.position.set(0, 30, 0);
        group.add(core);
        
        // Massive Cannons
        const cannonGeo = new THREE.CylinderGeometry(1.5, 1.5, 12);
        cannonGeo.rotateX(Math.PI/2);
        const cannon1 = new THREE.Mesh(cannonGeo, mat);
        cannon1.position.set(12, 30, 10);
        group.add(cannon1);
        const cannon2 = cannon1.clone();
        cannon2.position.x = -12;
        group.add(cannon2);

        for (let i = 0; i < 4; i++) {
            const side = i < 2 ? 1 : -1;
            const leg = new THREE.Group();
            const upper = new THREE.Mesh(new THREE.CylinderGeometry(2, 1.5, 20), mat);
            upper.position.y = 10;
            leg.add(upper);
            const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.5, 30), mat);
            lower.position.y = -10;
            leg.add(lower);
            
            leg.position.set(side * 15, 15, (i % 2 === 0 ? 12 : -12));
            leg.rotation.z = side * 0.4;
            group.add(leg);
        }
        return group;
    }

    animate() {
        const currentTime = performance.now();
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        this.scenes.forEach(data => {
            this.updateScene(data, deltaTime);
            data.renderer.render(data.scene, data.camera);
        });
        this.frameId = requestAnimationFrame(() => this.animate());
    }

    updateScene(data, dt) {
        const time = performance.now() * 0.001;
        data.orbitAngle += dt * data.orbitSpeed;
        
        data.objects.forEach(obj => {
            obj.actionTimer += dt;
            if (obj.type === 'ALLY') {
                // Thruster Bobbing & Inertia
                const bob = Math.sin(time * obj.bobFreq + obj.actionTimer) * obj.bobAmp;
                obj.mesh.position.y = 4 + bob;
                
                // Rotation reaction to movement/bob
                obj.mesh.rotation.x = Math.sin(time * 5) * 0.05;
                obj.mesh.rotation.z = Math.sin(time * 3) * 0.08;

                // Hydraulic Weapon Recoil
                if (obj.mesh.weapon) {
                    obj.mesh.weapon.position.z = 0.5 - Math.max(0, (obj.fireRate - obj.actionTimer) * 5);
                }
                
                if (obj.actionTimer > obj.fireRate) {
                    obj.actionTimer = 0;
                    const firePos = new THREE.Vector3();
                    obj.mesh.weapon.getWorldPosition(firePos);
                    this.fireProjectile(data, firePos, new THREE.Vector3(1, (Math.random()-0.5)*0.1, 0), obj.weaponColor);
                    data.shake = 2.0;
                }
            } else if (obj.type === 'BOSS') {
                if (obj.bossType === 'SCOLOPENDRA') {
                    // Undulating Segmented Body Logic
                    obj.mesh.segments.forEach((seg, idx) => {
                        const phase = time * 4 - idx * 0.5;
                        seg.position.y = Math.sin(phase) * 2 + 3;
                        seg.position.x = Math.cos(phase * 0.5) * 3;
                        seg.rotation.z = Math.sin(phase) * 0.2;
                        
                        // Leg movement
                        if (seg.leg0) seg.leg0.rotation.x = Math.sin(phase * 2) * 0.5;
                        if (seg.leg1) seg.leg1.rotation.x = Math.cos(phase * 2) * 0.5;
                    });
                } else {
                    const bounce = obj.bossType === 'STRIDER' ? 2 : 1.5;
                    obj.mesh.position.y = Math.sin(time * 2.5) * bounce + (obj.bossType === 'STRIDER' ? 0 : 5);
                }
                
                if (obj.actionTimer > obj.fireRate) {
                    obj.actionTimer = 0;
                    let yOffset = 6;
                    if (obj.bossType === 'STRIDER') yOffset = 35;
                    else if (obj.bossType === 'SCOLOPENDRA') yOffset = 4;
                    
                    const firePos = obj.mesh.position.clone().add(new THREE.Vector3(-20, yOffset, 0));
                    this.fireProjectile(data, firePos, new THREE.Vector3(-1, (Math.random()-0.5)*0.2, 0), 0xff3300);
                    data.shake = 4.0;
                }
            }
        });

        const radius = 100;
        data.camera.position.set(Math.sin(data.orbitAngle) * radius, 30 + Math.sin(time * 0.4) * 15, Math.cos(data.orbitAngle) * radius);
        data.camera.lookAt(0, 15, 0);

        if (data.shake > 0) {
            data.camera.position.x += (Math.random() - 0.5) * data.shake;
            data.camera.position.y += (Math.random() - 0.5) * data.shake;
            data.shake *= 0.93;
        }

        // Update Projectiles
        for (let i = data.bullets.length - 1; i >= 0; i--) {
            const b = data.bullets[i];
            b.mesh.position.add(b.velocity.clone().multiplyScalar(dt));
            b.life -= dt;
            if (b.life <= 0) {
                this.createHitEffect(data, b.mesh.position.clone(), b.color);
                data.scene.remove(b.mesh);
                data.bullets.splice(i, 1);
            }
        }

        // Update VFX
        for (let i = data.vfx.length - 1; i >= 0; i--) {
            const v = data.vfx[i];
            v.life -= dt;
            v.mesh.scale.multiplyScalar(1.0 + dt * 12);
            v.mesh.material.opacity = v.life * 4;
            if (v.life <= 0) {
                data.scene.remove(v.mesh);
                data.vfx.splice(i, 1);
            }
        }
    }

    fireProjectile(data, pos, dir, color) {
        const geo = new THREE.CylinderGeometry(0.4, 0.4, 12);
        geo.rotateX(Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        data.scene.add(mesh);
        data.bullets.push({ mesh, velocity: dir.multiplyScalar(160), life: 0.6, color });
        this.createHitEffect(data, pos.clone(), color, 0.2);
    }

    createHitEffect(data, pos, color, life = 0.4) {
        const geo = new THREE.SphereGeometry(6, 24, 24);
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        data.scene.add(mesh);
        data.vfx.push({ mesh, life });
    }

    dispose() {
        if (this.frameId) cancelAnimationFrame(this.frameId);
        this.scenes.forEach(data => {
            data.renderer.dispose();
            data.renderer.domElement.remove();
        });
        this.scenes = [];
    }
}
