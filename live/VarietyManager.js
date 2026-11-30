import * as THREE from 'three';

// Generate a session-wide seed that changes every time the game is loaded
const SESSION_SEED = Math.random() * 1000000;

export const VarietyManager = {
    /**
     * Applies procedural variety to a mesh based on its type and unique ID.
     * @param {THREE.Mesh} mesh The mesh to modify (usually a Sprite-like Plane)
     * @param {string} type The unit type (e.g., 'WASP', 'TANK')
     * @param {string} id Unique identifier for the entity
     */
    applyVariety(mesh, type, id) {
        if (!mesh || !mesh.material) return;

        // 1. Stable random seed per entity instance
        const entitySeed = this.hashString(id + type + SESSION_SEED);
        const random = (offset = 0) => {
            const x = Math.sin(entitySeed + offset) * 10000;
            return x - Math.floor(x);
        };

        // 2. Aspect Ratio Variations in 3 dimensions
        // We jitter the scale by ±15%
        const jitterX = 0.85 + random(1) * 0.3;
        const jitterY = 0.85 + random(2) * 0.3;
        const jitterZ = 0.85 + random(3) * 0.3;
        
        mesh.scale.x *= jitterX;
        mesh.scale.y *= jitterY;
        mesh.scale.z *= jitterZ;

        // 3. Color Variations (Mottling)
        // We mutate the base material color slightly
        const baseColor = mesh.material.color.clone();
        const hueJitter = (random(4) - 0.5) * 0.1; // ±5% hue
        const satJitter = (random(5) - 0.5) * 0.2; // ±10% saturation
        const valJitter = (random(6) - 0.5) * 0.2; // ±10% value
        
        const hsl = { h: 0, s: 0, l: 0 };
        baseColor.getHSL(hsl);
        hsl.h = (hsl.h + hueJitter + 1.0) % 1.0;
        hsl.s = THREE.MathUtils.clamp(hsl.s + satJitter, 0, 1);
        hsl.l = THREE.MathUtils.clamp(hsl.l + valJitter, 0, 1);
        mesh.material.color.setHSL(hsl.h, hsl.s, hsl.l);

        // Also mutate emissive if it exists (for MeshStandardMaterial like Pickups)
        if (mesh.material.emissive) {
            mesh.material.emissive.setHSL(hsl.h, hsl.s, hsl.l);
        }

        // 4. Procedural Graphics & Surface Re-mottling
        // Use onBeforeCompile to inject a "Detail Mottling" shader
        // This takes the base texture and re-applies it at a different scale/offset/rotation
        // to create unique patterns without extra textures.
        
        const mottleScale = 2.0 + random(7) * 3.0;
        const mottleOffsetX = random(8);
        const mottleOffsetY = random(9);
        const mottleRotation = random(10) * Math.PI * 2;
        const mottleStrength = 0.15 + random(11) * 0.2; // 15% to 35% blend

        mesh.material.onBeforeCompile = (shader) => {
            shader.uniforms.uMottleParams = { value: new THREE.Vector4(mottleScale, mottleOffsetX, mottleOffsetY, mottleStrength) };
            shader.uniforms.uMottleRotation = { value: mottleRotation };
            
            // Injects the mottle logic into the fragment shader
            // For MeshBasicMaterial it's <map_fragment>, for MeshStandardMaterial it's <map_fragment> or <emissivemap_fragment>
            // We'll target <map_fragment> as the primary source of mottling
            
            const mottleLogic = `
                #ifdef USE_MAP
                    vec4 texelColor = texture2D( map, vMapUv );
                    
                    // Procedural Re-mottling: Sample the texture again with transformed UVs
                    float s = sin(uMottleRotation);
                    float c = cos(uMottleRotation);
                    mat2 rot = mat2(c, -s, s, c);
                    
                    vec2 mottleUv = (vMapUv - 0.5) * uMottleParams.x;
                    mottleUv = rot * mottleUv + 0.5 + uMottleParams.yz;
                    
                    vec4 mottleColor = texture2D( map, mottleUv );
                    
                    // Apply a partial "re-mottle" blend
                    // We only mottle the RGB, preserving alpha from the primary sample
                    // We also use a simple luminance-based mask to make it look "organic"
                    float lum = dot(mottleColor.rgb, vec3(0.299, 0.587, 0.114));
                    texelColor.rgb = mix(texelColor.rgb, texelColor.rgb * (mottleColor.rgb * 1.5), lum * uMottleParams.w);
                    
                    diffuseColor *= texelColor;
                #endif
            `;

            shader.fragmentShader = `
                uniform vec4 uMottleParams;
                uniform float uMottleRotation;
                ${shader.fragmentShader}
            `.replace('#include <map_fragment>', mottleLogic);
        };
        
        mesh.material.needsUpdate = true;
    },

    /**
     * Helper to generate a stable number from a string.
     */
    hashString(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return Math.abs(hash);
    }
};
