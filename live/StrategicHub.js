import * as THREE from 'three';
import { CONFIG } from './config.js';
import { EntomologyNamer } from './EntomologyNamer.js';

export class StrategicHub {
    constructor(gameManager) {
        this.gameManager = gameManager;
        this.container = document.getElementById('strategic-hub');
        this.title = document.getElementById('hub-title');
        this.desc = document.getElementById('hub-desc');
        this.choicesContainer = document.getElementById('choices');
        
        this.isActive = false;
        this.setupScene();
    }

    setupScene() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 5, 15);
        this.camera.lookAt(0, 3, 0);

        // Ambient Light
        const ambient = new THREE.AmbientLight(0x001111, 0.5);
        this.scene.add(ambient);

        // Point lights for terminal glow
        const glow = new THREE.PointLight(0x00ffcc, 5, 20);
        glow.position.set(0, 4, 4);
        glow.castShadow = true;
        glow.shadow.mapSize.width = 1024;
        glow.shadow.mapSize.height = 1024;
        this.scene.add(glow);

        // Simple Bunker Geometry
        const floorGeo = new THREE.PlaneGeometry(50, 50);
        const floorMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.scene.add(floor);

        const wallMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 });
        const wallGeo = new THREE.BoxGeometry(50, 20, 1);
        
        const backWall = new THREE.Mesh(wallGeo, wallMat);
        backWall.position.set(0, 10, -10);
        backWall.receiveShadow = true;
        this.scene.add(backWall);

        // Central Terminal
        const terminalGeo = new THREE.BoxGeometry(6, 4, 4);
        const terminalMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        this.terminal = new THREE.Mesh(terminalGeo, terminalMat);
        this.terminal.position.set(0, 2, 0);
        this.terminal.castShadow = true;
        this.terminal.receiveShadow = true;
        this.scene.add(this.terminal);

        // Holographic Screen Plane
        const screenGeo = new THREE.PlaneGeometry(8, 5);
        const screenMat = new THREE.MeshBasicMaterial({ 
            color: 0x00ffcc, 
            transparent: true, 
            opacity: 0.1, 
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        const screen = new THREE.Mesh(screenGeo, screenMat);
        screen.position.set(0, 6, -1);
        this.scene.add(screen);

        // Decorative background image as a screen
        const loader = new THREE.TextureLoader();
        const bgTexture = loader.load('assets/command_center_bg-png.webp');
        const bgScreenGeo = new THREE.PlaneGeometry(20, 12);
        const bgScreenMat = new THREE.MeshBasicMaterial({ map: bgTexture, transparent: true, opacity: 0.3 });
        const bgScreen = new THREE.Mesh(bgScreenGeo, bgScreenMat);
        bgScreen.position.set(0, 8, -9);
        this.scene.add(bgScreen);

        this.createSkirmishMonitors();
    }

    createSkirmishMonitors() {
        this.monitors = [];
        const monitorPositions = [
            { pos: [-8, 6, -5], rot: [0, 0.4, 0] },
            { pos: [8, 6, -5], rot: [0, -0.4, 0] },
            { pos: [-10, 3, -2], rot: [0, 0.8, 0] },
            { pos: [10, 3, -2], rot: [0, -0.8, 0] }
        ];

        monitorPositions.forEach((data, i) => {
            const canvas = document.createElement('canvas');
            canvas.width = 128;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');
            const texture = new THREE.CanvasTexture(canvas);
            
            const geo = new THREE.PlaneGeometry(3, 3);
            const mat = new THREE.MeshBasicMaterial({ 
                map: texture, 
                transparent: true, 
                opacity: 0.7,
                blending: THREE.AdditiveBlending 
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(...data.pos);
            mesh.rotation.set(...data.rot);
            this.scene.add(mesh);

            this.monitors.push({ mesh, canvas, ctx, texture, offset: Math.random() * 100 });
        });
    }

    updateMonitors(time) {
        this.monitors.forEach(m => {
            const { ctx, canvas, texture, offset } = m;
            
            // Clear
            ctx.fillStyle = 'rgba(0, 20, 20, 0.2)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // Draw grid
            ctx.strokeStyle = 'rgba(0, 255, 204, 0.1)';
            ctx.lineWidth = 1;
            for(let i=0; i<canvas.width; i+=16) {
                ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
            }

            // Draw "Blips" (combatants)
            const t = time * 0.001 + offset;
            ctx.fillStyle = '#00ffcc';
            for(let i=0; i<5; i++) {
                const x = (Math.sin(t * (0.5 + i*0.1)) * 0.4 + 0.5) * canvas.width;
                const y = (Math.cos(t * (0.3 + i*0.1)) * 0.4 + 0.5) * canvas.height;
                ctx.fillRect(x, y, 4, 4);
                
                // Pulsing ring
                ctx.beginPath();
                ctx.arc(x+2, y+2, (t*20 % 20), 0, Math.PI*2);
                ctx.stroke();
            }

            // "Enemy" Blips (Red)
            ctx.fillStyle = '#ff4444';
            for(let i=0; i<3; i++) {
                const x = (Math.cos(t * (0.8 + i*0.2)) * 0.3 + 0.5) * canvas.width;
                const y = (Math.sin(t * (0.6 + i*0.2)) * 0.3 + 0.5) * canvas.height;
                ctx.fillRect(x, y, 3, 3);
            }

            // Text overlay
            ctx.fillStyle = '#00ffcc';
            ctx.font = '10px monospace';
            ctx.fillText(`SECTOR ${Math.floor(offset % 99)}`, 5, 15);
            ctx.fillText(`THREAT: ${(Math.sin(t) * 50 + 50).toFixed(1)}%`, 5, 120);

            // Scan line
            const scanY = (t * 60) % canvas.height;
            ctx.strokeStyle = 'rgba(0, 255, 204, 0.5)';
            ctx.beginPath(); ctx.moveTo(0, scanY); ctx.lineTo(canvas.width, scanY); ctx.stroke();

            // Noise
            if (Math.random() > 0.95) {
                ctx.fillStyle = 'rgba(0, 255, 204, 0.2)';
                ctx.fillRect(0, Math.random()*canvas.height, canvas.width, 2);
            }

            texture.needsUpdate = true;
        });
    }

    show(chitinSamples) {
        this.isActive = true;
        this.container.style.display = 'flex';
        this.choicesContainer.innerHTML = '';

        if (this.title) {
            this.title.innerText = EntomologyNamer.generateCommander('HUB_COMMANDER');
        }

        const currentDroneLevel = this.gameManager.battle.player.droneLevel || 0;
        const droneCost = 50 + (currentDroneLevel * 50);

        const choices = [
            {
                label: 'ASSISTOR DRONE UPGRADE',
                cost: currentDroneLevel < 8 ? droneCost : 0,
                description: currentDroneLevel < 8 ? `MK ${currentDroneLevel + 1}: Enhances orbital support platforms. Current: MK ${currentDroneLevel}` : "DRONE SYSTEM MAXIMIZED",
                action: () => {
                    this.gameManager.upgradeDrones();
                    this.startNextWave();
                },
                disabled: currentDroneLevel >= 8
            },
            {
                label: '.50 BMG SLAP ROUNDS',
                cost: 25,
                description: 'Saboted Light Armor Penetrator rounds. Permanent boost to firing rate.',
                action: () => {
                    this.gameManager.upgradeWeapon('SLAP');
                    this.startNextWave();
                }
            },
            {
                label: 'DEPLOY THERMOBARIC LOADOUT',
                cost: 35,
                description: 'HMBT Protocol: High-heat payloads. x3 Damage vs Heavy classes (Beetles, Mantises).',
                action: () => {
                    this.gameManager.setAmmoType('THERMOBARIC');
                    this.startNextWave();
                }
            },
            {
                label: 'AEROSOLIZED PYRETHROID+',
                cost: 35,
                description: 'Neurotoxin disruption. x3 Damage vs Fast classes (Dragonflies, Parasites).',
                action: () => {
                    this.gameManager.setAmmoType('PYRETHROID');
                    this.startNextWave();
                }
            },
            {
                label: 'MINERALIZED CHITIN ARMOR',
                cost: 20,
                description: 'Reinforce Integrity. Increases maximum health by 50.',
                action: () => {
                    this.gameManager.upgradePlayer('ARMOR');
                    this.startNextWave();
                }
            },
            {
                label: 'PHEROMONE PROTOCOL [VANCE]',
                cost: 80,
                description: 'Deploy chemical handshake. Attempt final negotiation with the Hive Mind.',
                action: () => {
                    this.gameManager.winGame();
                }
            }
        ];

        choices.forEach(choice => {
            const btn = document.createElement('button');
            btn.className = 'choice-btn';
            btn.innerHTML = `${choice.label} <span style="font-size:0.8rem; opacity:0.7">(${choice.cost} CHITIN)</span><br><span style="font-size:0.7rem; color:#888">${choice.description}</span>`;
            
            if (chitinSamples < choice.cost || choice.disabled) {
                btn.disabled = true;
                btn.style.opacity = '0.3';
                btn.style.cursor = 'not-allowed';
            } else {
                btn.onclick = () => {
                    this.gameManager.chitin -= choice.cost;
                    choice.action();
                };
            }
            this.choicesContainer.appendChild(btn);
        });
    }

    update(deltaTime) {
        if (!this.isActive) return;
        // Subtle terminal "breathing" light
        this.terminal.position.y = 2 + Math.sin(performance.now() * 0.002) * 0.1;

        this.updateMonitors(performance.now());
    }

    startNextWave() {
        this.isActive = false;
        this.container.style.display = 'none';
        this.gameManager.startWave();
    }

    hide() {
        this.isActive = false;
        this.container.style.display = 'none';
    }
}
