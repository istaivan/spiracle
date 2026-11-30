import * as THREE from 'three';
import { VarietyManager } from './VarietyManager.js';
import { FAILURE_LOGS } from './lore.js';
import { buildRegions, OBJECTIVES_V4, layoutAt, heightBias, LAYOUTS } from './SectorDoctrine.js';
import { THEME_COLORS, hiddenEggFor, SECTORS } from './ExodusCatalog.js';
import { houseStill, canvasTexture, loadAccent } from './polyassetPlay.js';
import { themeAllows } from './realityRules.js';

const OBJECTIVE_LOCATIONS = (typeof OBJECTIVES_V4 !== 'undefined' && OBJECTIVES_V4.length)
    ? OBJECTIVES_V4.map(o => ({ x: o.x, z: o.z, label: o.label }))
    : [
    { x: -2000, z: 500, label: 'RELAY' },
    { x: 3500, z: -500, label: 'NURSERY' },
    { x: 3500, z: 3500, label: 'CORE' },
    { x: 0, z: -4000, label: 'PEAK' },
    { x: -3500, z: -3500, label: 'SILO' },
    { x: 0, z: 3500, label: 'MARSH' },
    { x: -3500, z: 3500, label: 'YARD' },
    { x: 2000, z: -3500, label: 'CREST' }
];

export class World {
    constructor(scene, config) {
        this.scene = scene;
        this.config = config;
        this.regions = [];
        this.chunks = new Map();
        this.chunkSize = 100;
        this.visibleRadius = 4;
        this.destructibleObjects = []; 
        this.objectiveMarkers = []; // Locations of bosses
        
        this.textureLoader = new THREE.TextureLoader();
        
        // --- Surface Skinning System: High-Fidelity Seamless Textures ---
        this.textures = {
            chitin: this.textureLoader.load('assets/texture_chitin_armor-webp.webp'),
            mech: this.textureLoader.load('assets/texture_mech_hull-webp.webp'),
            flesh: this.textureLoader.load('assets/texture_alien_flesh-webp.webp'),
            waste: this.textureLoader.load('assets/texture_corroded_waste-webp.webp'),
            rock: this.textureLoader.load('assets/terrain_rock_v3.webp')
        };

        // Configure for seamless tiling
        Object.values(this.textures).forEach(tex => {
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        });

        this.assetPool = {
            'CITY': [
                'assets/terrain_rock_v3.webp',
                'assets/infra_ruined_v3.webp',
                'assets/infra_tanker_v3.webp',
                'assets/terrain_infra_concrete_barrier.webp'
            ],
            'HIVE': [
                'assets/hive_egg_cluster_v3.webp',
                'assets/hive_spire_v3.webp',
                'assets/hive_orifice_v3.webp',
                'assets/terrain_biologic_pulsing_veins.webp'
            ],
            'MOUNTAIN': [
                'assets/terrain_rock_v3.webp',
                'assets/terrain_peaks_ice_spire.webp',
                'assets/terrain_geologic_basalt_columns.webp'
            ],
            'CAVERN': [
                'assets/terrain_lava_v3.webp',
                'assets/hive_orifice_v3.webp',
                'assets/terrain_cavern_fungus.webp'
            ],
            'MILITARY': [
                'assets/infra_ruined_v3.webp',
                'assets/terrain_military_paneling.webp',
                'assets/terrain_infra_transformer_box_rusted.webp'
            ],
            'OUTPOST': [
                'assets/terrain_rock_v3.webp',
                'assets/terrain_outpost_dry_earth.webp',
                'assets/relic_data_core_v3.webp'
            ],
            'TUNDRA': ['assets/terrain_peaks_ice_spire.webp', 'assets/terrain_geologic_ice_boulder.webp', 'assets/terrain_rock_v3.webp'],
            'VOLCANIC': ['assets/terrain_lava_v3.webp', 'assets/terrain_lava_fissure.webp', 'assets/terrain_geologic_magma_vent.webp'],
            'SPIRACLE': ['assets/hive_orifice_v3.webp', 'assets/terrain_biologic_pulsing_veins.webp', 'assets/terrain_industrial_pipes_rusted.webp'],
            'ASH': ['assets/terrain_city_rubble.webp', 'assets/infra_ruined_v3.webp', 'assets/terrain_outpost_dry_earth.webp'],
            'GLASS': ['assets/terrain_geologic_quartz_vein.webp', 'assets/terrain_alien_crystal_cluster_gold.webp', 'assets/terrain_peaks_obsidian_rock.webp'],
            'NEON': ['assets/terrain_infra_billboard_destroyed.webp', 'assets/terrain_infra_street_lamp_flickering.webp', 'assets/city_ruins_bg-png.webp'],
            'SALT': ['assets/terrain_outpost_dry_earth.webp', 'assets/terrain_geologic_sedimentary_rock.webp', 'assets/terrain_geologic_weathered_boulder.webp'],
            'REEF': ['assets/terrain_cavern_fungus.webp', 'assets/terrain_biologic_glow_moss.webp', 'assets/terrain_hive_sludge_pool.webp'],
            'FUNGAL': ['assets/terrain_cavern_fungus.webp', 'assets/terrain_biologic_mycelial_network.webp', 'assets/terrain_biologic_spore_mound.webp'],
            'TRACHEAL': ['assets/terrain_industrial_pipes_rusted.webp', 'assets/hive_orifice_v3.webp', 'assets/terrain_biologic_pulsing_veins.webp'],
            'PUPAL': ['assets/hive_egg_cluster_v3.webp', 'assets/terrain_biologic_fleshy_pod.webp', 'assets/hive_spire_v3.webp'],
            'HEMOLYMPH': ['assets/terrain_hive_sludge_pool.webp', 'assets/terrain_biologic_toxic_bloom.webp', 'assets/texture_alien_flesh-webp.webp'],
            'BONEYARD': ['assets/terrain_city_rubble.webp', 'assets/terrain_geologic_weathered_boulder.webp', 'assets/terrain_chitin_roots_entangled_red.webp'],
            'AMBER': ['assets/terrain_alien_crystal_cluster_gold.webp', 'assets/terrain_biologic_mutated_cactus.webp', 'assets/terrain_geologic_sandstone_arch.webp']
        };
        
        this.setupRegions();
        this._hydrateHouseGround();
        this._hydrateAccents();
    }

    _hydrateHouseGround() {
        // Tile Ledger / DOI first; webp twin stays if the decoder misses.
        const jobs = [
            ['chitin', 'texture_chitin_armor-webp'],
            ['mech', 'texture_mech_hull-webp'],
            ['flesh', 'texture_alien_flesh-webp'],
            ['waste', 'texture_corroded_waste-webp'],
            ['rock', 'terrain_rock_v3'],
        ];
        jobs.forEach(([key, stem]) => {
            houseStill(stem, ['doi', 'qoi', 'tld']).then((hit) => {
                if (!hit.ok) return;
                const src = hit.canvas || hit.image;
                if (!src) return;
                const tex = canvasTexture(src);
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                this.textures[key] = tex;
            }).catch(() => {});
        });
    }

    _hydrateAccents() {
        // Civ-style z-layer: frost/cinder/verdigris overlays, base art untouched.
        const jobs = [
            ['rock', 'frost'],
            ['flesh', 'cinder'],
            ['chitin', 'verdigris'],
            ['mech', 'rimlight'],
        ];
        jobs.forEach(([key, kind]) => {
            loadAccent(kind).then((hit) => {
                if (!hit || !hit.ok) return;
                const src = hit.canvas || hit.image;
                if (!src || !this.textures[key]) return;
                const base = this.textures[key];
                const w = src.width || 256, h = src.height || 256;
                const cnv = document.createElement('canvas');
                cnv.width = w; cnv.height = h;
                const ctx = cnv.getContext('2d');
                try {
                    if (base.image) ctx.drawImage(base.image, 0, 0, w, h);
                    else if (base.source && base.source.data) { /* keep house canvas */ }
                } catch (_) {}
                ctx.globalCompositeOperation = 'source-over';
                ctx.drawImage(src, 0, 0, w, h);
                const tex = canvasTexture(cnv);
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                this.textures[key] = tex;
            }).catch(() => {});
        });
    }

    getTerrainTexture(theme) {
        switch(theme) {
            case 'HIVE':
            case 'FUNGAL':
            case 'PUPAL':
            case 'HEMOLYMPH':
            case 'REEF':
                return this.textures.flesh;
            case 'MILITARY':
            case 'NEON':
            case 'TRACHEAL':
            case 'SPIRACLE':
                return this.textures.mech;
            case 'CITY':
            case 'ASH':
            case 'BONEYARD':
                return this.textures.waste;
            default: return this.textures.rock;
        }
    }

    setupRegions() {
        // v4.00 FLAGSHIP: 9 sectors via SectorDoctrine
        if (typeof buildRegions === 'function') {
            this.regions = buildRegions(this.config);
        } else {
            this.regions = [];
            this.regions.push({ id: 'OVERWORLD_CITY', bounds: { x: [-1500, 1500], z: [-1500, 1500] }, yLevel: 0, theme: 'CITY', bg: this.config.ASSETS.CITY_BG, fogColor: 0x000505, fogDensity: 0.01, layout: 'OPEN_FIELD' });
            this.regions.push({ id: 'THE_PEAKS', bounds: { x: [-1500, 1500], z: [-4500, -1501] }, yLevel: 150, theme: 'MOUNTAIN', bg: 'assets/mountain_peak_bg-png.webp', fogColor: 0xaaaaaa, fogDensity: 0.02, layout: 'RIDGELINE' });
            this.regions.push({ id: 'THE_CAVERNS', bounds: { x: [1501, 4500], z: [-1500, 1500] }, yLevel: -150, theme: 'CAVERN', bg: 'assets/subterranean_cavern_bg-webp.webp', fogColor: 0x110022, fogDensity: 0.03, layout: 'RAVINE' });
            this.regions.push({ id: 'THE_OUTPOST', bounds: { x: [-4500, -1501], z: [-1500, 1500] }, yLevel: 80, theme: 'MILITARY', bg: 'assets/military_outpost_bg-webp.webp', fogColor: 0x221100, fogDensity: 0.015, layout: 'YARD' });
            this.regions.push({ id: 'HIVE_NEST', bounds: { x: [1501, 4500], z: [1501, 4500] }, yLevel: -300, theme: 'HIVE', bg: 'assets/hive_nest_bg-png.webp', fogColor: 0x220000, fogDensity: 0.05, layout: 'CHAMBER' });
        }
        this.currentLayout = null;
    }

    update(playerPosition) {
        const px = Math.floor(playerPosition.x / this.chunkSize);
        const pz = Math.floor(playerPosition.z / this.chunkSize);

        for (let x = px - this.visibleRadius; x <= px + this.visibleRadius; x++) {
            for (let z = pz - this.visibleRadius; z <= pz + this.visibleRadius; z++) {
                const key = `${x},${z}`;
                if (!this.chunks.has(key)) {
                    this.createChunk(x, z);
                }
            }
        }
        
        // Remove far destructibles to keep the list manageable
        this.cleanupDestructibles(playerPosition);

        // Determine current region for visuals
        const currentRegion = this.getRegionAt(playerPosition);
        this._tickBiolume(currentRegion);
        return currentRegion;
    }

    _tickBiolume(region) {
        const theme = region && region.theme;
        const living = theme === 'HIVE' || theme === 'FUNGAL' || theme === 'PUPAL'
            || theme === 'HEMOLYMPH' || theme === 'REEF' || theme === 'SPIRACLE' || theme === 'TRACHEAL';
        const tex = this.textures && this.textures.flesh;
        if (!tex || !tex.offset) return;
        if (!living) {
            tex.offset.set(0, 0);
            return;
        }
        const t = performance.now() * 0.001;
        tex.offset.x = Math.sin(t * 0.15) * 0.02;
        tex.offset.y = Math.cos(t * 0.11) * 0.02;
        tex.needsUpdate = true;
    }

    cleanupDestructibles(pos) {
        for (let i = this.destructibleObjects.length - 1; i >= 0; i--) {
            const obj = this.destructibleObjects[i];
            if (obj.userData.worldPos.distanceTo(pos) > 600) {
                this.destructibleObjects.splice(i, 1);
            }
        }
    }

    getRegionAt(pos) {
        return this.regions.find(r => 
            pos.x >= r.bounds.x[0] && pos.x <= r.bounds.x[1] &&
            pos.z >= r.bounds.z[0] && pos.z <= r.bounds.z[1]
        ) || this.regions[0];
    }

    getGroundHeight(x, z) {
        // Find region to get base yLevel
        const region = this.getRegionAt({x, z});
        const yBase = region ? region.yLevel : 0;
        
        // --- Multi-Octave Noise Logic for "Real World" Topology ---
        
        // 1. Large scale topological variation (Rolling Hills / Mountains)
        const hills = Math.sin(x * 0.005) * Math.cos(z * 0.005) * 40;
        
        // 2. Ravines (deep narrow cuts)
        // We use a combination of sine frequencies to create a "river-like" narrow valley effect
        const ravineFreq = 0.004;
        const ravineNoise = Math.sin(x * ravineFreq + Math.cos(z * ravineFreq * 0.5) * 2);
        const ravineMask = Math.max(0, 1.0 - Math.abs(ravineNoise) * 10); // Sharp narrow cut
        const ravineDepth = ravineMask * -60; 

        // 3. Medium noise (Rocks/Plateaus)
        const plateauFreq = 0.02;
        const plateauNoise = Math.sin(x * plateauFreq) * Math.sin(z * plateauFreq);
        const plateauHeight = (plateauNoise > 0.5) ? 15 : 0;
        
        // 4. Fine detail
        const detail = Math.sin(x * 0.1) * Math.cos(z * 0.1) * 3;
        
        // 5. Infestation factor (proximity to objectives)
        let minDistToObj = 999999;
        OBJECTIVE_LOCATIONS.forEach(obj => {
            const dist = Math.sqrt(Math.pow(x - obj.x, 2) + Math.pow(z - obj.z, 2));
            if (dist < minDistToObj) minDistToObj = dist;
        });
        const proximityFactor = Math.max(0, 1 - (minDistToObj / 800));
        const infestationBump = proximityFactor * Math.sin(x * 0.2) * 5;

        // v4.00 layout-specific height bias (corridor/ravine/marsh/chamber…)
        let layoutBump = 0;
        try {
            const lay = layoutAt(region, { x, z });
            if (lay) layoutBump = heightBias(lay, x, z);
            this.currentLayout = lay;
        } catch (e) {}

        return yBase + hills + ravineDepth + plateauHeight + detail + infestationBump + layoutBump;
    }

    /**
     * Calculates a movement penalty factor based on the slope of the terrain.
     * @param {number} x Current X
     * @param {number} z Current Z
     * @param {number} dx Target displacement X
     * @param {number} dz Target displacement Z
     * @returns {number} Speed multiplier (0.2 to 1.0)
     */
    getSlopeFactor(x, z, dx, dz) {
        if (dx === 0 && dz === 0) return 1.0;
        
        const h1 = this.getGroundHeight(x, z);
        const h2 = this.getGroundHeight(x + dx, z + dz);
        const dh = h2 - h1;
        const dist = Math.sqrt(dx * dx + dz * dz);
        
        const slope = dh / dist;
        
        // Positive slope (uphill) -> slower
        // Negative slope (downhill) -> normal or slightly faster (clamped to 1.0 for stability)
        // Steepness sensitivity: 2.0 means a 0.5 slope (26 degrees) reduces speed to 0.
        // We clamp it to a minimum of 0.2 so units aren't completely stuck.
        const factor = Math.max(0.2, 1.0 - Math.max(0, slope) * 2.5);
        
        return factor;
    }

    getRegionColor(theme) {
        if (THEME_COLORS && THEME_COLORS[theme] != null) return THEME_COLORS[theme];
        switch(theme) {
            case 'CITY': return 0x333b45;
            case 'MOUNTAIN': return 0x5a6069;
            case 'CAVERN': return 0x2e1d13;
            case 'MILITARY': return 0x424340;
            case 'HIVE': return 0x4a0a0a;
            default: return 0x555555;
        }
    }

    getProximityFactor(x, z) {
        let minDistToObj = 999999;
        OBJECTIVE_LOCATIONS.forEach(obj => {
            const dist = Math.sqrt(Math.pow(x - obj.x, 2) + Math.pow(z - obj.z, 2));
            if (dist < minDistToObj) minDistToObj = dist;
        });
        return Math.max(0, 1 - (minDistToObj / 800));
    }

    createChunk(cx, cz) {
        const x = cx * this.chunkSize;
        const z = cz * this.chunkSize;
        
        const region = this.getRegionAt({x, z});
        if (!region) return;

        const group = new THREE.Group();
        group.position.set(x, 0, z); // Chunk group stays at world Y=0, vertices handle offset

        // Ground Mesh - Displaced Topologically
        const segments = 24; // Higher resolution for ravines
        const groundGeo = new THREE.PlaneGeometry(this.chunkSize, this.chunkSize, segments, segments);
        const posAttr = groundGeo.attributes.position;
        const colorAttr = new THREE.BufferAttribute(new Float32Array(posAttr.count * 3), 3);
        groundGeo.setAttribute('color', colorAttr);
        
        const baseColor = new THREE.Color(this.getRegionColor(region.theme));
        const bossColor = new THREE.Color(0x330000); 

        for (let i = 0; i < posAttr.count; i++) {
            const vx = posAttr.getX(i);
            const vy = posAttr.getY(i); // vy is Z in world space
            
            const worldX = x + vx;
            const worldZ = z + vy;
            const h = this.getGroundHeight(worldX, worldZ);
            posAttr.setZ(i, h);

            // Color Calculation for "Geologic" Variety
            const colorNoise = (Math.sin(worldX * 0.1) * Math.cos(worldZ * 0.1) + 1.0) * 0.5;
            const hR = this.getGroundHeight(worldX + 2, worldZ);
            const hF = this.getGroundHeight(worldX, worldZ + 2);
            const slope = Math.min(1.0, (Math.abs(hR - h) + Math.abs(hF - h)) * 0.15);

            const vColor = baseColor.clone();
            
            // Add noise-based highlights/stains
            if (colorNoise > 0.8) vColor.offsetHSL(0.02, 0.1, 0.15);
            else if (colorNoise < 0.2) vColor.offsetHSL(-0.02, -0.1, -0.15);

            // Altitude coloring
            if (h < region.yLevel - 30) vColor.lerp(new THREE.Color(0x000000), 0.3); // Deep cuts
            if (h > region.yLevel + 80) vColor.lerp(new THREE.Color(0xccddee), 0.2); // Frozen peaks/dusty plateaus

            // Slope highlighting (exposed rock)
            if (slope > 0.4) vColor.lerp(new THREE.Color(0x999999), 0.25);

            // Hive Proximity
            const proxFactor = this.getProximityFactor(worldX, worldZ);
            vColor.lerp(bossColor, proxFactor);
            
            // Darken road thoroughfares slightly for contrast
            const isOnRoad = (Math.floor(worldX / this.chunkSize) % 8 === 0) || (Math.floor(worldZ / this.chunkSize) % 8 === 0);
            if (isOnRoad) vColor.lerp(new THREE.Color(0x111111), 0.2);

            colorAttr.setXYZ(i, vColor.r, vColor.g, vColor.b);
        }
        
        groundGeo.computeVertexNormals();

        // Apply Surface Skinning
        const terrainTex = this.getTerrainTexture(region.theme);
        terrainTex.repeat.set(2, 2);

        const groundMat = new THREE.MeshStandardMaterial({ 
            map: terrainTex,
            vertexColors: true,
            roughness: 0.8,
            metalness: region.theme === 'MILITARY' ? 0.5 : 0.1,
            bumpMap: terrainTex,
            bumpScale: 1.0,
            flatShading: false 
        });
        
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        group.add(ground);

        this.addObjectiveDetail(group, region, x, z);
        this.addChunkDetail(group, region, cx, cz, x, z, this.getProximityFactor(x, z));

        this.scene.add(group);
        this.chunks.set(`${cx},${cz}`, group);
    }

    addObjectiveDetail(group, region, wx, wz) {
        OBJECTIVE_LOCATIONS.forEach(obj => {
            const dist = Math.sqrt(Math.pow(wx - obj.x, 2) + Math.pow(wz - obj.z, 2));
            if (dist < 50) {
                const pedestalGeo = new THREE.CylinderGeometry(15, 20, 5, 8);
                const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x00ffcc, emissiveIntensity: 0.5 });
                const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
                pedestal.position.y = 2.5;
                group.add(pedestal);

                const beamGeo = new THREE.CylinderGeometry(2, 2, 1000, 8); // Taller beam
                const beamMat = new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.3 });
                const beam = new THREE.Mesh(beamGeo, beamMat);
                beam.position.y = 500;
                group.add(beam);
            }
        });
    }

    getHiddenEasterEgg(regionId) {
        if (typeof hiddenEggFor === 'function') {
            const hit = hiddenEggFor(regionId);
            if (hit) return hit;
        }
        const eggs = {
            'OVERWORLD_CITY': 'TERRAIN_BREAKER',
            'THE_OUTPOST': 'OVERPRESSURE',
            'THE_CAVERNS': 'ACIDIC_BLOOD',
            'THE_PEAKS': 'FLIGHT_STABILIZERS',
            'HIVE_NEST': 'CHRONO_STUTTER'
        };
        return eggs[regionId] || null;
    }

    getSpecialObjective(regionId) {
        const pool = {
            'OVERWORLD_CITY': [
                { type: 'DATA_TERMINAL', label: 'EXODUS LOGS', description: 'Decrypt encrypted failure reports from the initial retreat.' },
                { type: 'BEACON', label: 'SURVIVOR BEACON', description: 'Re-broadcast an SOS signal to local civilian holdouts.' }
            ],
            'THE_OUTPOST': [
                { type: 'RECORDER', label: 'BLACK BOX', description: 'Retrieve telemetry from a downed Troop Carrier.' },
                { type: 'FUEL_CELL', label: 'VOLATILE CELL', description: 'Overcharge cell to create a high-decibel metabolic distraction.' }
            ],
            'THE_CAVERNS': [
                { type: 'DRILL', label: 'ANCIENT DRILL', description: 'Restore power to a heavy mining rig for a tactical shortcut.' },
                { type: 'FOSSIL', label: 'PREHISTORIC CHITIN', description: 'Extract genetic material from a massive ancient insect fossil.' }
            ],
            'THE_PEAKS': [
                { type: 'ANCHOR', label: 'SKY-HOOK', description: 'Secure an extraction tether point for orbital relief.' },
                { type: 'WEATHER_ARRAY', label: 'FOG SCRUBBER', description: 'Repair sensors to reduce atmospheric fog and improve visibility.' }
            ],
            'HIVE_NEST': [
                { type: 'POD', label: 'INCUBATION POD', description: 'Sabotage biological vents to prevent Gnat reinforcements.' },
                { type: 'GLAND', label: 'PHEROMONE GLAND', description: 'Harvest volatile hormones to temporarily mask your presence.' },
                { type: 'VALVE', label: 'ORGANIC VALVE', description: 'Breach internal reservoirs to drain hazardous acid lakes.' },
                { type: 'NEXUS', label: 'NEURAL NEXUS', description: 'Inject an electronic virus to sever the Hive mind link.' }
            ]
        };
        const choices = pool[regionId];
        if (!choices) return null;
        return choices[Math.floor(Math.random() * choices.length)];
    }

    addChunkDetail(group, region, cx, cz, worldX, worldZ, proximityFactor = 0) {
        const seed = Math.abs((cx * 13 + cz * 17) % 100);
        
        // --- Narrative Log Spawning ---
        if (seed === 42 && proximityFactor < 0.3) {
            this.addNarrativeLogDetail(group, region, worldX, worldZ, seed);
        }

        // --- Easter Egg / Relic Update ---
        if (seed === 77 && proximityFactor > 0.4) {
            this.addRelicDetail(group, region, worldX, worldZ);
        }

        // --- 3D TOPOLOGICAL PREFABS ---
        const themePool = this.assetPool[region.theme] || this.assetPool['CITY'] || [];
        const lay = LAYOUTS[region.layout] || { propMult: 1 };
        const detailCount = 2 + Math.floor(seed % 3) + Math.floor((lay.propMult || 1) * 2);
        
        for (let i = 0; i < detailCount; i++) {
            const isInfested = (Math.random() < proximityFactor);
            const hivePool = this.assetPool['HIVE'] || themePool;
            const assetPath = isInfested && themeAllows(region.theme, 'hive_orifice') ?
                hivePool[Math.floor(Math.random() * hivePool.length)] :
                themePool[i % Math.max(themePool.length, 1)];
                
            this.create3DProp(group, assetPath, i, seed, proximityFactor);
        }

        // --- Infrastructure (only in non-hive stage) ---
        const isOnRoad = (cx % 8 === 0) || (cz % 8 === 0);
        if (isOnRoad && proximityFactor < 0.7) {
            this.addInfrastructureDetail(group, cx, cz, seed, proximityFactor);
        } else if (isOnRoad && proximityFactor >= 0.7) {
            this.addInfestedRoadDetail(group, seed);
        }
    }

    create3DProp(group, path, index, seed, proximityFactor) {
        const tex = this.textureLoader.load(path);
        
        let geo;
        const typeRoll = (seed + index) % 3;
        const size = 10 + (seed % 15) + (proximityFactor * 10);
        
        if (path.includes('hive') || proximityFactor > 0.6) {
            geo = new THREE.IcosahedronGeometry(size, 1); 
        } else if (path.includes('infra')) {
            geo = new THREE.BoxGeometry(size, size * 0.5, size); 
        } else {
            geo = new THREE.DodecahedronGeometry(size, 0); 
        }

        const mat = new THREE.MeshStandardMaterial({ 
            map: tex,
            bumpMap: tex,
            bumpScale: 2,
            metalness: path.includes('infra') ? 0.6 : 0.1,
            roughness: 0.8,
            color: new THREE.Color(1, 1, 1).lerp(new THREE.Color(0xff0000), proximityFactor * 0.5)
        });
        
        const mesh = new THREE.Mesh(geo, mat);
        const lx = ((seed * (index+1)) % 80) - 40;
        const lz = ((seed + index) % 80) - 40;
        mesh.position.set(lx, size * 0.4, lz);
        mesh.rotation.set(Math.random(), Math.random(), Math.random());
        
        // --- Procedural Variety Engine ---
        VarietyManager.applyVariety(mesh, 'PROP_' + path.split('/').pop(), `prop_${lx}_${lz}_${seed}`);
        
        mesh.userData = {
            health: 200 + (proximityFactor * 300),
            radius: size,
            worldPos: new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld)
        };
        
        this.destructibleObjects.push(mesh);
        group.add(mesh);
    }

    addNarrativeLogDetail(group, region, wx, wz, seed) {
        const log = FAILURE_LOGS[seed % FAILURE_LOGS.length];
        const tex = this.textures.mech;
        const geo = new THREE.BoxGeometry(12, 6, 12);
        const mat = new THREE.MeshStandardMaterial({ 
            map: tex, 
            color: 0x222222,
            metalness: 0.9,
            roughness: 0.2
        });
        const mesh = new THREE.Mesh(geo, mat);
        
        mesh.position.y = 3;
        mesh.rotation.z = Math.PI / 4; // Tilted, as if fallen
        
        mesh.userData = {
            isNarrativeLog: true,
            logData: log,
            health: 300,
            worldPos: new THREE.Vector3(wx, region.yLevel + 3, wz)
        };
        
        this.destructibleObjects.push(mesh);
        group.add(mesh);
        
        // Add a pulsing red emergency light
        const light = new THREE.PointLight(0xff0000, 100, 30);
        light.position.y = 4;
        mesh.add(light);
        
        // Add a floating holographic icon (simple sprite-like box)
        const iconGeo = new THREE.BoxGeometry(2, 2, 2);
        const iconMat = new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.8 });
        const icon = new THREE.Mesh(iconGeo, iconMat);
        icon.position.y = 8;
        mesh.add(icon);
    }

    addRelicDetail(group, region, wx, wz) {
        const relicPath = 'assets/relic_data_core_v3.webp';
        const tex = this.textureLoader.load(relicPath);
        const geo = new THREE.OctahedronGeometry(8, 0);
        const mat = new THREE.MeshStandardMaterial({ 
            map: tex, 
            emissive: 0x00ccff, 
            emissiveIntensity: 2,
            metalness: 1,
            roughness: 0
        });
        const relic = new THREE.Mesh(geo, mat);
        
        // --- Procedural Variety Engine ---
        VarietyManager.applyVariety(relic, 'RELIC', `relic_${wx}_${wz}`);
        
        relic.position.y = 10;
        
        relic.userData = {
            isSpecial: true,
            label: 'ANCIENT EXODUS CORE',
            description: 'A high-capacity data storage unit from the first generation of Exterminators.',
            health: 500,
            worldPos: new THREE.Vector3(wx, region.yLevel + 10, wz)
        };
        this.destructibleObjects.push(relic);
        group.add(relic);
        
        const glow = new THREE.PointLight(0x00ccff, 200, 50);
        relic.add(glow);
    }

    addInfestedRoadDetail(group, seed) {
        const roadGeo = new THREE.PlaneGeometry(100, 20);
        const roadMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 1 });
        const road = new THREE.Mesh(roadGeo, roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.y = 0.05;
        group.add(road);

        for (let i = 0; i < 5; i++) {
            const spikeGeo = new THREE.ConeGeometry(2, 15, 4);
            const spikeMat = new THREE.MeshStandardMaterial({ color: 0x440000 });
            const spike = new THREE.Mesh(spikeGeo, spikeMat);
            const sx = (Math.random()-0.5)*80;
            const sz = (Math.random()-0.5)*15;
            spike.position.set(sx, 5, sz);
            
            // --- Procedural Variety Engine ---
            VarietyManager.applyVariety(spike, 'INFESTED_SPIKE', `spike_${sx}_${sz}_${seed}`);
            
            spike.rotation.x = (Math.random()-0.5);
            group.add(spike);
        }
    }

    addTransitDetail(group, region, seed) {
        // Add rusted girders and industrial junk to interconnecting spaces
        const girderCount = 2 + (seed % 3);
        const girderGeo = new THREE.BoxGeometry(2, 40, 2);
        const girderMat = new THREE.MeshStandardMaterial({ color: 0x443322, metalness: 0.5 });
        
        for (let i = 0; i < girderCount; i++) {
            const gx = (Math.random()-0.5)*70;
            const gz = (Math.random()-0.5)*70;
            const girder = new THREE.Mesh(girderGeo, girderMat);
            girder.position.set(gx, 0, gz);
            girder.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
            
            // --- Procedural Variety Engine ---
            VarietyManager.applyVariety(girder, 'TRANSIT_GIRDER', `girder_${gx}_${gz}_${seed}`);
            
            group.add(girder);
        }
        
        // Add some glowing warning lights
        const lightGeo = new THREE.SphereGeometry(1, 8, 8);
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
        for (let i = 0; i < 2; i++) {
            const light = new THREE.Mesh(lightGeo, lightMat);
            light.position.set((Math.random()-0.5)*90, 5, (Math.random()-0.5)*90);
            group.add(light);
        }
    }

    addInfrastructureDetail(group, cx, cz, seed, proximityFactor) {
        const roadGeo = new THREE.PlaneGeometry(100, 20);
        const roadMat = new THREE.MeshStandardMaterial({ 
            color: 0x222222, 
            roughness: 0.9, 
            transparent: true, 
            opacity: 1.0 - (proximityFactor * 0.5) 
        });
        const road = new THREE.Mesh(roadGeo, roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.y = 0.2;
        if (cz % 8 === 0) road.rotation.z = Math.PI / 2; 
        group.add(road);

        // Power Poles
        if (seed % 4 === 0) {
            this.create3DProp(group, 'assets/terrain_infra_power_pole.webp', 1, seed, proximityFactor);
        }
        
        // Street Lamps
        if (seed % 6 === 0) {
            const lx = (Math.random()-0.5)*30;
            const lz = (Math.random()-0.5)*30;
            const lampLight = new THREE.PointLight(0xffaa44, 200 * (1-proximityFactor), 60);
            lampLight.position.set(lx, 15, lz);
            group.add(lampLight);
        }
    }

    createStaticAsset(group, path, w, h, x, y, z) {
        const tex = this.textureLoader.load(path);
        const geo = new THREE.PlaneGeometry(w, h);
        const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);
        mesh.rotation.y = Math.random() * Math.PI;
        group.add(mesh);
    }
}

export class Elevator {
    constructor(scene, startPos, endPos) {
        this.scene = scene;
        this.startPos = startPos.clone();
        this.endPos = endPos.clone();
        
        this.mesh = new THREE.Mesh(
            new THREE.BoxGeometry(15, 2, 15),
            new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x00ffcc, emissiveIntensity: 0.5 })
        );
        
        // --- Procedural Variety Engine ---
        VarietyManager.applyVariety(this.mesh, 'ELEVATOR', `elevator_${startPos.x}_${startPos.z}`);
        
        this.mesh.position.copy(this.startPos);
        this.scene.add(this.mesh);
        
        this.speed = 20;
        this.direction = 1; 
        this.moving = false;
        this.pauseTimer = 0;
    }

    update(deltaTime, player) {
        if (this.pauseTimer > 0) {
            this.pauseTimer -= deltaTime;
            return;
        }

        const distToPlayer = player.mesh.position.distanceTo(this.mesh.position);
        
        if (!this.moving) {
            if (distToPlayer < 10) {
                this.moving = true;
            }
            return;
        }

        const target = this.direction === 1 ? this.endPos : this.startPos;
        const toTarget = new THREE.Vector3().subVectors(target, this.mesh.position);
        const distToTarget = toTarget.length();

        if (distToTarget < 1) {
            this.mesh.position.copy(target);
            this.direction *= -1;
            this.moving = false;
            this.pauseTimer = 3.0; // Wait 3s before next trip
            return;
        }

        const step = toTarget.normalize().multiplyScalar(this.speed * deltaTime);
        this.mesh.position.add(step);

        // Snap player to elevator if on board
        if (distToPlayer < 8) {
            player.mesh.position.x = this.mesh.position.x;
            player.mesh.position.z = this.mesh.position.z;
            player.mesh.position.y = this.mesh.position.y + 1.9;
            player.controller.groundLevel = this.mesh.position.y + 0.9;
        }
    }
}
