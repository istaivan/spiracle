import * as THREE from 'three';
import { PLOT_ARC } from './lore.js';
import { loadConplanVectors, loadTheatreCube, loadPlotterPaths, loadHudBank, blitHmbt } from './polyassetPlay.js';

export class MapSystem {
    constructor(battle, player, world, enemies) {
        this.battle = battle;
        this.player = player;
        this.world = world;
        this.enemies = enemies;
        
        this.minimapCanvas = document.getElementById('minimap-canvas');
        this.overmapContainer = document.getElementById('overmap-container');
        this.overmapCanvas = document.getElementById('overmap-canvas');
        
        this.ctxMinimap = this.minimapCanvas.getContext('2d');
        this.ctxOvermap = this.overmapCanvas.getContext('2d');
        
        this.isOvermapOpen = false;
        
        // Map constants
        this.minimapScale = 0.5; // Pixels per meter
        this.overmapScale = 0.05; // Pixels per meter for the big map
        
        // Warp Balancing: Cost (Chitin) and Cooldown (Seconds)
        this.warpCost = 150; 
        this.warpCooldown = 30; // 30-second recovery between warps
        this.lastWarpTime = -30; // Ready at start
        this._canCordon = 1;

        this.overmapCanvas.addEventListener('click', (e) => this.handleOvermapClick(e));
        this.overmapCanvas.addEventListener('mousemove', (e) => this.handleOvermapHover(e));
        this.hoveredObjective = null;
        this._conplanPaths = null;
        this._theatreCube = null;
        this._plotterPaths = null;
        this._hudBank = null;
        loadConplanVectors().then((p) => { this._conplanPaths = p; }).catch(() => {});
        loadTheatreCube().then((c) => { this._theatreCube = c; }).catch(() => {});
        loadPlotterPaths().then((p) => { this._plotterPaths = p; }).catch(() => {});
        loadHudBank().then((b) => { this._hudBank = b; }).catch(() => {});

        // Pulse system for minimap
        this.scanPulses = [];

        this._onKeyDown = (e) => {
            if (this.battle?.isPaused) return;
            if (e.key.toLowerCase() === 'm') {
                this.toggleOvermap();
            }
        };
        window.addEventListener('keydown', this._onKeyDown);
        
        this._onResize = () => {
            if (this.isOvermapOpen) {
                this.resizeOvermap();
            }
        };
        window.addEventListener('resize', this._onResize);
    }

    cleanup() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('resize', this._onResize);
    }

    refreshCordon() {
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const theme = (this.player && this.player.themeCode) || 0;
        const ox = (this.player && this.player.oxygen) || 100;
        // The belt law rides with the theme: a fire in a thin lung costs more
        // chitin to authorise, and Grain refuses it outright below the line.
        const idx = (this.player && this.player.theatreIndex != null) ? this.player.theatreIndex | 0 : 31;
        const beltO2 = (poly && typeof poly.theatreO2x100 === 'function') ? poly.theatreO2x100(idx) : 100;
        this._beltO2 = beltO2;
        if (poly && typeof poly.cordonCostBelt === 'function') {
            this.warpCost = poly.cordonCostBelt(theme | 0, beltO2 | 0);
        } else if (poly && typeof poly.cordonCost === 'function') {
            this.warpCost = poly.cordonCost(theme | 0);
        }
        if (poly && typeof poly.mayIncinerateBelt === 'function') {
            this._canCordon = poly.mayIncinerateBelt(ox | 0, theme | 0, beltO2 | 0);
        } else if (poly && typeof poly.mayIncinerate === 'function') {
            this._canCordon = poly.mayIncinerate(ox | 0, theme | 0);
        } else {
            this._canCordon = ox > 5 ? 1 : 0;
        }
    }

    _cubeFillFor(region) {
        const cube = this._theatreCube;
        if (!cube || !cube.cells || !cube.cells.length) return null;
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        let idx = 0;
        if (poly && typeof poly.sectorIndex === 'function' && region && region.bounds) {
            const cx = ((region.bounds.x[0] + region.bounds.x[1]) / 2) | 0;
            const cz = ((region.bounds.z[0] + region.bounds.z[1]) / 2) | 0;
            idx = poly.sectorIndex(cx, cz);
        }
        const v = cube.cells[((idx % cube.cells.length) + cube.cells.length) % cube.cells.length];
        let mx = cube._mx, mn = cube._mn;
        if (mx == null) {
            mx = -Infinity; mn = Infinity;
            for (let k = 0; k < cube.cells.length; k++) {
                const c = cube.cells[k];
                if (c > mx) mx = c;
                if (c < mn) mn = c;
            }
            cube._mx = mx; cube._mn = mn;
        }
        const t = ((v - mn) / ((mx - mn) || 1));
        const r = (30 + t * 220) | 0;
        const g = (20 + t * 80) | 0;
        const b = (40 + (1 - t) * 80) | 0;
        return `rgba(${r},${g},${b},0.18)`;
    }

    toggleOvermap() {
        this.isOvermapOpen = !this.isOvermapOpen;
        this.overmapContainer.style.display = this.isOvermapOpen ? 'flex' : 'none';
        if (this.isOvermapOpen) {
            this.resizeOvermap();
        }
    }

    showOvermap() {
        if (this.isOvermapOpen) return;
        this.isOvermapOpen = true;
        this.overmapContainer.style.display = 'flex';
        this.resizeOvermap();
    }

    hideOvermap() {
        if (!this.isOvermapOpen) return;
        this.isOvermapOpen = false;
        this.overmapContainer.style.display = 'none';
    }

    resizeOvermap() {
        this.overmapCanvas.width = window.innerWidth * 0.8;
        this.overmapCanvas.height = window.innerHeight * 0.8;
    }

    update() {
        this.drawMinimap();
        if (this.isOvermapOpen) {
            this.drawOvermap();
        }
    }

    triggerMinimapScanPulse(pos, rangeM, durationS) {
        const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const range = rangeM || (poly && typeof poly.vscanRange === 'function' ? poly.vscanRange(50) : 150);
        const dur = durationS || (poly && typeof poly.vscanPulseMs === 'function' ? poly.vscanPulseMs(50) / 1000 : 1.5);
        this.scanPulses.push({
            pos: pos.clone(),
            radius: 0,
            maxRadius: range,
            duration: dur,
            opacity: 1.0,
            startTime: performance.now()
        });
    }

    drawMinimap() {
        const ctx = this.ctxMinimap;
        const w = this.minimapCanvas.width;
        const h = this.minimapCanvas.height;
        const centerX = w / 2;
        const centerY = h / 2;
        
        ctx.clearRect(0, 0, w, h);
        
        // Background grid
        ctx.strokeStyle = 'rgba(0, 255, 204, 0.1)';
        ctx.lineWidth = 1;
        const gridSize = 50 * this.minimapScale;
        const offsetX = (this.player.mesh.position.x * this.minimapScale) % gridSize;
        const offsetY = (this.player.mesh.position.z * this.minimapScale) % gridSize;
        
        for (let x = -offsetX; x < w; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = -offsetY; y < h; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // --- Draw Scan Pulses ---
        const now = performance.now();
        for (let i = this.scanPulses.length - 1; i >= 0; i--) {
            const p = this.scanPulses[i];
            const elapsed = (now - p.startTime) / 1000;
            const duration = p.duration || 1.5;
            const progress = elapsed / duration;

            if (progress >= 1) {
                this.scanPulses.splice(i, 1);
                continue;
            }

            const currentRadius = p.maxRadius * progress * this.minimapScale * 4; // Scaling for drama
            const currentOpacity = (1 - progress);

            const dx = (p.pos.x - this.player.mesh.position.x) * this.minimapScale;
            const dy = (p.pos.z - this.player.mesh.position.z) * this.minimapScale;

            ctx.beginPath();
            ctx.arc(centerX + dx, centerY + dy, currentRadius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(0, 255, 204, ${currentOpacity})`;
            ctx.lineWidth = 3;
            ctx.stroke();

            // Inner faint pulse
            ctx.beginPath();
            ctx.arc(centerX + dx, centerY + dy, currentRadius * 0.8, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(0, 255, 204, ${currentOpacity * 0.5})`;
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        // Draw current region name
        const currentRegion = this.world.getRegionAt(this.player.mesh.position);
        if (currentRegion) {
            ctx.fillStyle = '#00ffcc';
            ctx.font = '10px "Share Tech Mono"';
            ctx.fillText(currentRegion.id, 10, 20);
        }

        // Draw Player (Center)
        ctx.save();
        ctx.translate(centerX, centerY);
        // Player icon (triangle pointing forward)
        const playerRot = this.player.mesh.rotation.y;
        ctx.rotate(-playerRot + Math.PI); 
        ctx.fillStyle = '#00ffcc'; // PLAYER: CYAN
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(5, 5);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Draw Allies / Our Forces
        this.battle.allies.forEach(ally => {
            const dx = (ally.mesh.position.x - this.player.mesh.position.x) * this.minimapScale;
            const dy = (ally.mesh.position.z - this.player.mesh.position.z) * this.minimapScale;
            
            const dist = Math.sqrt(dx*dx + dy*dy);
            const margin = w/2 - 5;

            // Faction-based colors
            if (ally.isMindControlled) {
                ctx.fillStyle = '#ff00ff'; // COMPROMISED: MAGENTA
            } else if (ally.personality.name === 'STAUNCH') {
                ctx.fillStyle = '#0066ff'; // OUR ELITE FORCES: BLUE
            } else if (ally.personality.name === 'MERCENARY') {
                ctx.fillStyle = '#ffcc00'; // CONTRACTORS: GOLD
            } else {
                ctx.fillStyle = '#00ffaa'; // OTHER ALLIES: SPRING GREEN
            }

            if (dist < margin) {
                ctx.beginPath();
                ctx.arc(centerX + dx, centerY + dy, 3, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Show ally arrow at the edge if they are far away
                const angle = Math.atan2(dy, dx);
                ctx.save();
                ctx.translate(centerX + Math.cos(angle) * margin, centerY + Math.sin(angle) * margin);
                ctx.rotate(angle);
                ctx.beginPath();
                ctx.moveTo(5, 0);
                ctx.lineTo(-3, -3);
                ctx.lineTo(-3, 3);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
        });

        // Draw Enemies
        this.enemies.forEach(enemy => {
            const dx = (enemy.mesh.position.x - this.player.mesh.position.x) * this.minimapScale;
            const dy = (enemy.mesh.position.z - this.player.mesh.position.z) * this.minimapScale;
            
            const dist = Math.sqrt(dx*dx + dy*dy);
            if (dist < w/2) {
                // Highlight scanned vents
                if (enemy.type === 'VENT' && enemy.scanned) {
                    const flicker = Math.sin(now * 0.01) * 0.3 + 0.7;
                    ctx.fillStyle = `rgba(0, 255, 255, ${flicker})`; // VENTS: CYAN when scanned
                    ctx.shadowBlur = 10;
                    ctx.shadowColor = '#00ffff';
                    
                    // Draw a square for vents to distinguish from regular dots
                    ctx.fillRect(centerX + dx - 4, centerY + dy - 4, 8, 8);
                    ctx.shadowBlur = 0;
                    
                    // Label
                    ctx.font = '7px "Share Tech Mono"';
                    ctx.fillText('VENT', centerX + dx + 6, centerY + dy + 3);
                } else {
                    // ENEMIES: RED / DEEP PINK
                    ctx.fillStyle = enemy.isBoss || enemy.isElite ? '#ff0055' : '#ff4444';
                    ctx.beginPath();
                    ctx.arc(centerX + dx, centerY + dy, 3, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        });

        // Draw Neutrals (Placeholder for ambient bio-mass or neutral tech)
        if (this.battle.neutrals) {
            this.battle.neutrals.forEach(neutral => {
                const dx = (neutral.position.x - this.player.mesh.position.x) * this.minimapScale;
                const dy = (neutral.position.z - this.player.mesh.position.z) * this.minimapScale;
                const dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < w/2) {
                    ctx.fillStyle = '#ffffff'; // NEUTRALS: WHITE
                    ctx.beginPath();
                    ctx.arc(centerX + dx, centerY + dy, 2, 0, Math.PI * 2);
                    ctx.fill();
                }
            });
        }

        // Draw Scanned Caches
        this.world.destructibleObjects.forEach(obj => {
            if (obj.userData.scanned) {
                const dx = (obj.userData.worldPos.x - this.player.mesh.position.x) * this.minimapScale;
                const dy = (obj.userData.worldPos.z - this.player.mesh.position.z) * this.minimapScale;
                
                const dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < w/2 - 5) {
                    // Interesting symbol: Pulsing Star-Cross in Magenta/Gold
                    const flicker = Math.sin(now * 0.01) * 0.3 + 0.7;
                    ctx.strokeStyle = `rgba(255, 0, 255, ${flicker})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    // Horizontal line
                    ctx.moveTo(centerX + dx - 5, centerY + dy);
                    ctx.lineTo(centerX + dx + 5, centerY + dy);
                    // Vertical line
                    ctx.moveTo(centerX + dx, centerY + dy - 5);
                    ctx.lineTo(centerX + dx, centerY + dy + 5);
                    ctx.stroke();

                    // Inner dot
                    ctx.fillStyle = '#ffff00';
                    ctx.beginPath();
                    ctx.arc(centerX + dx, centerY + dy, 2, 0, Math.PI * 2);
                    ctx.fill();
                    
                    // Glow
                    ctx.shadowBlur = 8;
                    ctx.shadowColor = '#ff00ff';
                    ctx.stroke();
                    ctx.shadowBlur = 0;
                }
            }
        });

        // Draw Objectives / Boss Markers
        const nextObjective = PLOT_ARC.find(o => !this.world.completedObjectives?.includes(o.id));
        if (nextObjective) {
            const dx = (nextObjective.coordinates.x - this.player.mesh.position.x) * this.minimapScale;
            const dy = (nextObjective.coordinates.z - this.player.mesh.position.z) * this.minimapScale;
            
            const dist = Math.sqrt(dx*dx + dy*dy);
            const worldDist = this.player.mesh.position.distanceTo(new THREE.Vector3(nextObjective.coordinates.x, this.player.mesh.position.y, nextObjective.coordinates.z));
            const margin = w/2 - 10;
            
            // Draw Range in Km
            ctx.fillStyle = '#ffff00';
            ctx.font = 'bold 10px "Share Tech Mono"';
            ctx.fillText(`RANGE: ${(worldDist/1000).toFixed(2)}KM`, 10, h - 20);

            if (dist < margin) {
                // Draw icon on map
                ctx.fillStyle = '#ffff00';
                ctx.shadowBlur = 10;
                ctx.shadowColor = '#ffff00';
                ctx.beginPath();
                ctx.arc(centerX + dx, centerY + dy, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                
                ctx.font = 'bold 10px Orbitron';
                ctx.fillText('TARGET', centerX + dx + 8, centerY + dy + 4);
            } else {
                // Draw arrow at edge
                const angle = Math.atan2(dy, dx);
                ctx.save();
                ctx.translate(centerX + Math.cos(angle) * margin, centerY + Math.sin(angle) * margin);
                ctx.rotate(angle);
                ctx.fillStyle = '#ffff00';
                ctx.beginPath();
                ctx.moveTo(8, 0);
                ctx.lineTo(-4, -4);
                ctx.lineTo(-4, 4);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
        }
    }

    handleOvermapClick(e) {
        if (!this.isOvermapOpen) return;
        
        // Check cooldown and cost
        const now = performance.now() / 1000;
        const cooldownRemaining = Math.max(0, this.warpCooldown - (now - this.lastWarpTime));
        this.refreshCordon();
        const canAfford = this.battle.chitinSamples >= this.warpCost;
        const canCordon = this._canCordon !== 0;

        if (!canCordon && this.battle._say) this.battle._say('CORDON_DENIED', {}, 20000);
        if (cooldownRemaining > 0 || !canAfford || !canCordon) return;

        const rect = this.overmapCanvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        const w = this.overmapCanvas.width;
        const h = this.overmapCanvas.height;
        const centerX = w / 2;
        const centerY = h / 2;
        const worldSize = 10000;
        const scale = Math.min(w, h) / worldSize;

        PLOT_ARC.forEach(obj => {
            const ox = centerX + obj.coordinates.x * scale;
            const oz = centerY + obj.coordinates.z * scale;
            const distToClick = Math.sqrt(Math.pow(mouseX - ox, 2) + Math.pow(mouseY - oz, 2));

            // Check if objective is completed and within click radius
            if (distToClick < 15 && this.world.completedObjectives?.includes(obj.id)) {
                this.fastTravelTo(obj);
            }
        });
    }

    handleOvermapHover(e) {
        if (!this.isOvermapOpen) return;
        
        const rect = this.overmapCanvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        const w = this.overmapCanvas.width;
        const h = this.overmapCanvas.height;
        const centerX = w / 2;
        const centerY = h / 2;
        const worldSize = 10000;
        const scale = Math.min(w, h) / worldSize;

        let found = null;
        PLOT_ARC.forEach(obj => {
            const ox = centerX + obj.coordinates.x * scale;
            const oz = centerY + obj.coordinates.z * scale;
            const dist = Math.sqrt(Math.pow(mouseX - ox, 2) + Math.pow(mouseY - oz, 2));
            
            if (dist < 15) {
                found = obj;
            }
        });
        
        this.hoveredObjective = found;
        this.overmapCanvas.style.cursor = found && this.world.completedObjectives?.includes(found.id) ? 'pointer' : 'default';
    }

    fastTravelTo(objective) {
        console.log(`FAST TRAVEL TO ${objective.title}`);
        
        // Deduct cost and set cooldown
        this.battle.chitinSamples -= this.warpCost;
        if (this.battle._say) this.battle._say('WARP_COMMIT', {}, 8000);
        this.lastWarpTime = performance.now() / 1000;

        // Update UI
        const chitinEl = document.getElementById('chitin-count');
        if (chitinEl) chitinEl.innerText = this.battle.chitinSamples;

        // Find region for new y-level snap
        const targetPos = new THREE.Vector3(objective.coordinates.x, 0, objective.coordinates.z);
        const region = this.world.getRegionAt(targetPos);
        const targetY = (region ? region.yLevel : 0) + 10; // Arrive slightly above ground
        
        // Update player position
        this.player.mesh.position.set(objective.coordinates.x, targetY, objective.coordinates.z);
        if (this.player.controller) {
            this.player.controller.velocity.set(0, 0, 0);
            this.player.controller.groundLevel = targetY - 9.1;
        }

        // Close overmap
        this.toggleOvermap();

        // Optional: Show warp effect in TacticalBattle if possible, 
        // or just rely on the instant teleport which works fine with regional logic.
    }

    drawOvermap() {
        const ctx = this.ctxOvermap;
        const w = this.overmapCanvas.width;
        const h = this.overmapCanvas.height;
        const centerX = w / 2;
        const centerY = h / 2;
        
        ctx.fillStyle = 'rgba(0, 10, 10, 0.9)';
        ctx.fillRect(0, 0, w, h);

        // Warp Status Bar
        const now = performance.now() / 1000;
        const cooldownRemaining = Math.max(0, this.warpCooldown - (now - this.lastWarpTime));
        const cooldownPct = 1 - (cooldownRemaining / this.warpCooldown);
        this.refreshCordon();
        const canAfford = this.battle.chitinSamples >= this.warpCost;
        const canCordon = this._canCordon !== 0;
        
        ctx.fillStyle = '#00ffcc';
        ctx.font = '14px Orbitron';
        ctx.fillText(`WARP DRIVE: ${cooldownPct >= 1 ? 'READY' : 'CHARGING (' + Math.ceil(cooldownRemaining) + 'S)'}`, 20, 30);
        ctx.fillStyle = '#222';
        ctx.fillRect(20, 40, 200, 10);
        ctx.fillStyle = cooldownPct >= 1 ? '#00ffcc' : '#006666';
        ctx.fillRect(20, 40, 200 * cooldownPct, 10);
        
        ctx.fillStyle = !canCordon ? '#ff4444' : (canAfford ? '#00ffcc' : '#ff4444');
        ctx.fillText(!canCordon
            ? `CORDON DENIED: OXYGEN ${Math.floor(this.battle.player?.oxygen || 0)}%`
            : `WARP COST: ${this.warpCost} CHITIN (CURRENT: ${this.battle.chitinSamples})`, 20, 70);

        // THE BELT LAW on the cadastre. The Odin register tells the brief what
        // each theatre breathes before the player spends chitin to warp into it.
        const polyB = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
        const hereIdx = (this.player && this.player.theatreIndex != null) ? this.player.theatreIndex | 0 : 31;
        if (polyB && typeof polyB.beltName === 'function') {
            ctx.font = '11px "Share Tech Mono"';
            ctx.fillStyle = 'rgba(0,255,204,0.85)';
            ctx.fillText(`BELT LAW: ${polyB.beltName(hereIdx)} · O2 ${polyB.theatreO2x100(hereIdx)} · DRAIN x${(polyB.beltDrainX100(hereIdx) / 100).toFixed(2)}`, 20, 90);
            ctx.fillStyle = 'rgba(0,255,204,0.5)';
            ctx.fillText(polyB.beltLaw(hereIdx), 20, 104);
        }
        
        // v5.00: 72 theatres, 9x8 of 3000m. Fit the full cartography.
        // GRID_COLS/GRID_ROWS/worldBounds are exported by ExodusCatalog and were
        // never imported — the extent was a magic number that would not follow
        // the catalog if the grid ever changed.
        const wb = (typeof window !== 'undefined' && window.EXODUS && window.EXODUS.worldBounds)
            ? window.EXODUS.worldBounds() : null;
        const worldSize = wb
            ? Math.max(wb.x1 - wb.x0, wb.z1 - wb.z0) * 1.04
            : 28000;
        const scale = Math.min(w, h) / worldSize;
        
        // Draw Regions from bounds (catalog theatres)
        this.world.regions.forEach(region => {
            const b = region.bounds || { x: [-1500, 1500], z: [-1500, 1500] };
            const x0 = centerX + b.x[0] * scale;
            const z0 = centerY + b.z[0] * scale;
            const rw = (b.x[1] - b.x[0]) * scale;
            const rh = (b.z[1] - b.z[0]) * scale;
            
            ctx.strokeStyle = 'rgba(0, 255, 204, 0.25)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x0, z0, rw, rh);

            const fill = this._cubeFillFor(region);
            ctx.fillStyle = fill || 'rgba(0, 255, 204, 0.06)';
            ctx.fillRect(x0, z0, rw, rh);
            
            ctx.fillStyle = 'rgba(0, 255, 204, 0.7)';
            ctx.font = '8px "Share Tech Mono"';
            ctx.fillText(region.display || region.id, x0 + 3, z0 + 12);

            // Each theatre wears its own partial pressure. Recycler belts get a
            // warning rule so the brief is legible without opening a submenu.
            if (polyB && typeof polyB.theatreO2x100 === 'function' && region.bounds) {
                const cx = ((region.bounds.x[0] + region.bounds.x[1]) / 2) | 0;
                const cz = ((region.bounds.z[0] + region.bounds.z[1]) / 2) | 0;
                const tIdx = (typeof polyB.sectorIndex === 'function') ? polyB.sectorIndex(cx, cz) | 0 : 31;
                const o2 = polyB.theatreO2x100(tIdx) | 0;
                const thin = (typeof polyB.beltNeedsRecycler === 'function') ? polyB.beltNeedsRecycler(tIdx) : 0;
                ctx.fillStyle = thin ? 'rgba(255, 120, 80, 0.85)' : 'rgba(0, 255, 204, 0.45)';
                ctx.fillText(`O2 ${o2}`, x0 + 3, z0 + rh - 4);
                if (thin) {
                    ctx.strokeStyle = 'rgba(255, 120, 80, 0.45)';
                    ctx.strokeRect(x0 + 1, z0 + 1, rw - 2, rh - 2);
                }
                if (tIdx === hereIdx) {
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(x0, z0, rw, rh);
                    ctx.lineWidth = 1;
                }
            }
        });

        // CONPLAN plate — DXF vectors on the overmap (house format in the play loop)
        if (this._conplanPaths && this._conplanPaths.length) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 204, 0, 0.35)';
            ctx.lineWidth = 1;
            const fit = Math.min(w, h) * 0.7;
            this._conplanPaths.forEach((path) => {
                if (!path || path.length < 2) return;
                ctx.beginPath();
                path.forEach((pt, i) => {
                    const px = centerX + (pt.x || pt[0] || 0) * fit * 0.002;
                    const py = centerY + (pt.y || pt[1] || 0) * fit * 0.002;
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                });
                ctx.stroke();
            });
            ctx.restore();
        }

        if (this._plotterPaths && this._plotterPaths.length) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 80, 160, 0.45)';
            ctx.lineWidth = 1;
            const fitP = Math.min(w, h) * 0.55;
            this._plotterPaths.forEach((path) => {
                if (!path || path.length < 2) return;
                ctx.beginPath();
                path.forEach((pt, i) => {
                    const px = centerX + ((pt.x || pt[0] || 0) - 4400) * fitP * 0.00012;
                    const py = centerY + ((pt.y || pt[1] || 0) - 4400) * fitP * 0.00012;
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                });
                ctx.stroke();
            });
            ctx.restore();
        }

        if (this._hudBank) {
            const oxIcon = blitHmbt(this._hudBank, 'hud-ox');
            if (oxIcon) ctx.drawImage(oxIcon, w - 48, 16, 32, 32);
        }

        if (this._theatreCube && this._theatreCube.cells) {
            ctx.fillStyle = 'rgba(0,255,204,0.55)';
            ctx.font = '10px "Share Tech Mono"';
            ctx.fillText('CUBE SLICE · 72 THEATRES', w - 220, h - 28);
            ctx.fillStyle = 'rgba(255,80,160,0.55)';
            ctx.fillText('HP-GL ROSE · DXF GOLD', w - 220, h - 14);
        }

        // Draw Objectives
        PLOT_ARC.forEach(obj => {
            const ox = centerX + obj.coordinates.x * scale;
            const oz = centerY + obj.coordinates.z * scale;
            
            const isCompleted = this.world.completedObjectives?.includes(obj.id);
            
            ctx.fillStyle = isCompleted ? '#00ff00' : '#ffff00';
            ctx.beginPath();
            ctx.arc(ox, oz, 6, 0, Math.PI * 2);
            ctx.fill();

            // Hover tooltip / instruction
            if (this.hoveredObjective === obj) {
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.strokeRect(ox - 8, oz - 8, 16, 16);
                
                ctx.fillStyle = '#fff';
                ctx.font = '12px Orbitron';
                
                let label = '[TARGET SECTOR LOCKED]';
                if (isCompleted) {
                    if (cooldownPct < 1) label = `[WARP CHARGING: ${Math.ceil(cooldownRemaining)}S]`;
                    else if (!canAfford) label = `[INSUFFICIENT CHITIN: ${this.warpCost}]`;
                    else label = '[CLICK TO WARP]';
                }
                ctx.fillText(label, ox + 15, oz + 20);
            }
            
            ctx.font = '10px "Share Tech Mono"';
            ctx.fillStyle = isCompleted ? '#00ff00' : '#ffff00';
            ctx.fillText(obj.title, ox + 10, oz + 4);
        });

        // Draw Player
        const px = centerX + this.player.mesh.position.x * scale;
        const pz = centerY + this.player.mesh.position.z * scale;
        
        ctx.fillStyle = '#00ffcc';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00ffcc';
        ctx.beginPath();
        ctx.arc(px, pz, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, pz, 8, 0, Math.PI * 2);
        ctx.stroke();

        // Compass / Legend
        ctx.fillStyle = '#fff';
        ctx.font = '12px "Share Tech Mono"';
        ctx.fillText('N', centerX, centerY - worldSize/2 * scale - 10);
        ctx.fillText('S', centerX, centerY + worldSize/2 * scale + 20);
        ctx.fillText('W', centerX - worldSize/2 * scale - 20, centerY);
        ctx.fillText('E', centerX + worldSize/2 * scale + 10, centerY);
    }
}
