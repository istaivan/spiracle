import * as Tone from 'tone';

class AudioManager {
    constructor() {
        this.initialized = false;
        this.lastProximityBeepTime = 0;
        this.lastBossProximityBeepTime = 0;
        this.lastClickTime = 0; // Track last click for scheduling
        this.lastEventTimes = new Map(); // Track strictly increasing times for synths
        this.ambientSources = new Map(); // Track persistent 3D ambient sounds
        this.maxAmbientDist = 150;
    }

    async init() {
        if (this.initialized) return;
        await Tone.start();
        
        // --- AUDIO BUSSES ---
        this.masterBus = new Tone.Gain(1).toDestination();
        
        // Region Filter for environmental acoustics (Low-pass for caves, High-pass for peaks)
        this.regionFilter = new Tone.Filter(20000, "lowpass").connect(this.masterBus);
        
        this.ambientBus = new Tone.Gain(1).connect(this.regionFilter);
        this.uiBus = new Tone.Gain(0.8).connect(this.masterBus);
        this.sfxBus = new Tone.Gain(1).connect(this.masterBus);

        this.synth = new Tone.PolySynth(Tone.Synth).connect(this.sfxBus);
        // Tone's PolySynth defaults to 32 voices and warns "Max polyphony
        // exceeded. Note dropped." for every note past that. A wave of 120
        // HMBTs shooting and dying blows through 32 instantly, so the console
        // fills and notes vanish arbitrarily. Two defences: a slightly larger
        // budget on the shared synth, and the allocator below, which drops a
        // note deliberately (and quietly) instead of letting Tone drop it loudly.
        this.synth.maxPolyphony = 48;
        this.noise = new Tone.Noise("white").start();
        this.noiseFilter = new Tone.Filter(2000, "lowpass").connect(this.ambientBus);
        this.noise.connect(this.noiseFilter);
        this.noise.volume.value = -Infinity; // Muted by default

        // Main 3D Panner for localized sounds
        this.panner = new Tone.Panner3D({
            panningModel: "HRTF",
            distanceModel: "exponential",
            rolloffFactor: 1,
            refDistance: 1,
            maxDistance: 200
        }).connect(this.sfxBus);

        this.proximitySynth = new Tone.MonoSynth({
            oscillator: { type: "square" },
            envelope: { attack: 0.01, decay: 0.1, sustain: 0, release: 0.1 }
        }).connect(this.sfxBus);
        this.proximitySynth.volume.value = -15;

        // Specialized drone synth for enemies - use PolySynth to handle overlapping clicks
        this.droneSynth = new Tone.PolySynth(Tone.MembraneSynth, {
            pitchDecay: 0.05,
            octaves: 4,
            oscillator: { type: "sine" },
            envelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.1 }
        }).connect(this.panner);
        this.droneSynth.volume.value = -10;
        this.droneSynth.maxPolyphony = 24;

        // --- NEW EVENT SYNTHS ---
        this.explosionSynth = new Tone.PolySynth(Tone.NoiseSynth, {
            noise: { type: "pink" },
            envelope: { attack: 0.005, decay: 0.5, sustain: 0 }
        }).connect(this.sfxBus);
        
        this.pickupSynth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "triangle" },
            envelope: { attack: 0.01, decay: 0.2, sustain: 0 }
        }).connect(this.sfxBus);

        this.shootNoiseSynth = new Tone.PolySynth(Tone.NoiseSynth, {
            noise: { type: "white" },
            envelope: { attack: 0.001, decay: 0.05, sustain: 0 }
        }).connect(this.sfxBus);

        this.hitNoiseSynth = new Tone.PolySynth(Tone.NoiseSynth, {
            noise: { type: "pink" },
            envelope: { attack: 0.001, decay: 0.1, sustain: 0 }
        }).connect(this.sfxBus);

        // --- RADIO STATIC SYSTEM ---
        this.radioStaticGain = new Tone.Gain(0).connect(this.uiBus);
        this.radioStaticFilter = new Tone.Filter(1500, "bandpass").connect(this.radioStaticGain);
        this.radioStatic = new Tone.Noise("white").connect(this.radioStaticFilter).start();
        
        // --- MECHANICAL STRAIN SYSTEM ---
        this.strainGain = new Tone.Gain(0).connect(this.sfxBus);
        this.strainSynth = new Tone.FMSynth({
            harmonicity: 0.5,
            modulationIndex: 10,
            oscillator: { type: "sine" },
            envelope: { attack: 0.1, decay: 0.2, sustain: 0.8, release: 0.5 },
            modulation: { type: "square" },
            modulationEnvelope: { attack: 0.5, decay: 0, sustain: 1, release: 0.5 }
        }).connect(this.strainGain);
        this.strainSynth.volume.value = -20;

        this.initialized = true;
    }

    updateRegionEffects(regionId) {
        if (!this.initialized) return;
        
        this.currentRegionId = regionId;
        const now = Tone.now();
        switch(regionId) {
            case 'THE_PEAKS':
                // Thin air: crisp, high-passed
                this.regionFilter.type = "highpass";
                this.regionFilter.frequency.rampTo(600, 2, now);
                this.regionFilter.Q.rampTo(0.5, 2, now);
                break;
            case 'THE_CAVERNS':
            case 'HIVE_NEST':
                // Muffled, heavy atmosphere: low-passed
                this.regionFilter.type = "lowpass";
                this.regionFilter.frequency.rampTo(800, 2, now);
                this.regionFilter.Q.rampTo(1.5, 2, now); // Add a bit of resonant "echo" feel
                break;
            default: // OVERWORLD, OUTPOST
                // Open air: transparent
                this.regionFilter.type = "lowpass";
                this.regionFilter.frequency.rampTo(20000, 2, now);
                this.regionFilter.Q.rampTo(0.7, 2, now);
                break;
        }
    }

    triggerDucking(targetGain = 0.2, duckTime = 0.05, recoverTime = 1.5) {
        if (!this.initialized) return;
        const now = Tone.now();
        // Quickly duck ambient bus
        this.ambientBus.gain.cancelScheduledValues(now);
        this.ambientBus.gain.rampTo(targetGain, duckTime, now);
        // Gradually recover
        this.ambientBus.gain.rampTo(1.0, recoverTime, now + duckTime + 0.1);
    }

    updateListener(pos, orientation) {
        if (!this.initialized) return;
        Tone.getContext().listener.positionX.value = pos.x;
        Tone.getContext().listener.positionY.value = pos.y;
        Tone.getContext().listener.positionZ.value = pos.z;
        
        // Use orientation (forward vector) to update listener orientation
        Tone.getContext().listener.forwardX.value = orientation.x;
        Tone.getContext().listener.forwardY.value = orientation.y;
        Tone.getContext().listener.forwardZ.value = orientation.z;
    }

    updateEntityAmbient(id, sourcePos, listenerPos, type = 'INSECT', options = {}) {
        if (!this.initialized) return;

        const dist = sourcePos.distanceTo(listenerPos);
        
        if (dist > this.maxAmbientDist) {
            if (this.ambientSources.has(id)) this.stopAmbientSource(id);
            return;
        }

        let source = this.ambientSources.get(id);

        if (!source) {
            // Create new spatial source
            const volumeNode = new Tone.Volume(0).connect(this.ambientBus);
            const panner = new Tone.Panner3D({
                panningModel: "HRTF",
                distanceModel: "exponential",
                rolloffFactor: 2,
                refDistance: 10,
                maxDistance: this.maxAmbientDist
            }).connect(volumeNode); // Connect to volume node for per-entity control

            let synth = null;
            let lfo = null;
            let noise = null;
            let filter = null;

            if (type === 'INSECT') {
                const baseFreq = 100 + (options.seed || 0) * 10 + Math.random() * 50;
                synth = new Tone.Oscillator(baseFreq, "sawtooth").connect(panner).start();
                lfo = new Tone.LFO(Math.random() * 5 + 5, baseFreq * 0.9, baseFreq * 1.1).connect(synth.frequency).start();
                volumeNode.volume.value = -45;
            } else if (type === 'ENGINE') {
                const baseFreq = 40 + (20 / ((options.size || 10) / 10));
                synth = new Tone.Oscillator(baseFreq, "sine").connect(panner).start();
                noise = new Tone.Noise("pink").connect(panner).start();
                filter = new Tone.Filter(150, "lowpass").connect(panner);
                noise.connect(filter);
                volumeNode.volume.value = -35;
            } else if (type === 'DRONE') {
                const baseFreq = 200 + (options.index || 0) * 100;
                synth = new Tone.Oscillator(baseFreq, "sine").connect(panner).start();
                lfo = new Tone.LFO(10, baseFreq * 0.95, baseFreq * 1.05).connect(synth.frequency).start();
                volumeNode.volume.value = -40;
            }

            source = { panner, volumeNode, synth, lfo, noise, filter, type };
            this.ambientSources.set(id, source);
        }

        // Update Panner Position
        source.panner.positionX.value = sourcePos.x;
        source.panner.positionY.value = sourcePos.y;
        source.panner.positionZ.value = sourcePos.z;
        
        // Distance-based gain (additional scaling for more natural dropoff)
        const volBase = type === 'INSECT' ? -35 : -25;
        const gain = Math.max(-80, volBase - (dist / this.maxAmbientDist) * 40);
        source.volumeNode.volume.value = gain;
    }

    stopAmbientSource(id) {
        const source = this.ambientSources.get(id);
        if (source) {
            if (source.synth) source.synth.stop().dispose();
            if (source.noise) source.noise.stop().dispose();
            if (source.lfo) { source.lfo.stop().dispose(); }
            if (source.filter) source.filter.dispose();
            if (source.panner) source.panner.dispose();
            if (source.volumeNode) source.volumeNode.dispose();
            this.ambientSources.delete(id);
        }
    }

    playEvent(eventName, position = null) {
        if (!this.initialized) return;
        const now = Tone.now();
        const lastTime = this.lastEventTimes.get(eventName) || 0;
        const scheduleTime = Math.max(now, lastTime + 0.001);
        this.lastEventTimes.set(eventName, scheduleTime);

        switch(eventName) {
            case 'EXPLOSION':
                this.explosionSynth.triggerAttackRelease("4n", scheduleTime);
                this.triggerDucking(0.3, 0.05, 1.2); // Duck ambient sounds during explosion
                break;
            case 'PICKUP':
                this.pickupSynth.triggerAttackRelease(["C4", "E4", "G4"], "16n", scheduleTime);
                break;
            case 'DEPLOY':
                this.synth.triggerAttackRelease("G3", "8n", scheduleTime);
                break;
            case 'ERROR':
                this.synth.triggerAttackRelease("C2", "4n", scheduleTime);
                break;
        }
    }

    play3DClick(sourcePos, listenerPos, listenerRot) {
        if (!this.initialized) return;

        // Throttling: Don't play too many clicks per second to avoid audio artifacts and scheduling errors
        const now = Tone.now();
        if (now - this.lastClickTime < 0.05) return;
        if (!this._takeVoice(12, 180)) return;

        // Calculate relative position for Tone.Panner3D
        const relX = sourcePos.x - listenerPos.x;
        const relY = sourcePos.y - listenerPos.y;
        const relZ = sourcePos.z - listenerPos.z;

        // Update Panner
        this.panner.positionX.value = relX;
        this.panner.positionY.value = relY;
        this.panner.positionZ.value = relZ;

        // Trigger a procedural "click"
        const freq = 100 + Math.random() * 200;
        
        // Ensure strictly increasing time for Tone.js scheduler
        const scheduleTime = Math.max(now, this.lastClickTime + 0.001);
        this.droneSynth.triggerAttackRelease(freq, "32n", scheduleTime);
        this.lastClickTime = scheduleTime;
    }

    updateProximityBeep(distance) {
        if (!this.initialized || distance === null || distance > 150) {
            return;
        }

        const now = Tone.now();
        
        // Map distance (0 to 150) to interval (0.05s to 1.5s)
        const interval = 0.05 + (distance / 150) * 1.45;
        
        // Map distance (0 to 150) to frequency (1500Hz to 200Hz)
        const frequency = 1500 - (distance / 150) * 1300;

        if (now - this.lastProximityBeepTime > interval) {
            this.proximitySynth.triggerAttackRelease(frequency, "32n");
            this.lastProximityBeepTime = now;
        }
    }

    updateBossProximityBeep(distance) {
        if (!this.initialized || distance === null || distance > 250) {
            return;
        }

        const now = Tone.now();
        
        // Slower, more ominous beep
        const interval = 0.2 + (distance / 250) * 1.8;
        
        // Lower pitch
        const frequency = 200 - (distance / 250) * 100;

        if (now - this.lastBossProximityBeepTime > interval) {
            // Using a darker sound
            const droneFreq = frequency;
            this.droneSynth.triggerAttackRelease(droneFreq, "16n", undefined, 0.5);
            this.lastBossProximityBeepTime = now;
        }
    }

    updateMechanicalStrain(intensity) {
        if (!this.initialized) return;
        const now = Tone.now();
        const targetGain = Math.min(0.15, intensity * 0.15); // Maximum gain cap
        this.strainGain.gain.rampTo(targetGain, 0.2, now);
        
        if (targetGain > 0.01) {
            const freq = 40 + intensity * 60; // Map intensity to pitch
            if (this.strainSynth.state !== "started") {
                this.strainSynth.triggerAttack(freq, now);
            } else {
                this.strainSynth.frequency.rampTo(freq, 0.1, now);
            }
        } else if (this.strainSynth.state === "started") {
            this.strainSynth.triggerRelease(now + 0.2);
        }
    }

    getInterferenceFactor() {
        switch(this.currentRegionId) {
            case 'HIVE_NEST': return 0.6; // High interference
            case 'THE_CAVERNS': return 0.3; // Medium interference
            case 'THE_PEAKS': return 0.1; // Low interference
            default: return 0.05; // Base static
        }
    }

    /**
     * Voice budget. A note costs a slot for roughly its own length; when the
     * slots are gone the note is refused here rather than inside Tone, which
     * would log. Nearest-first is handled by the callers, which already skip
     * distant sources — this is the backstop that keeps a 120-HMBT wave from
     * turning the console into a wall of dropped notes.
     */
    _takeVoice(budget = 24, holdMs = 260) {
        if (!this._voiceWindow) this._voiceWindow = [];
        const t = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        // Drop expired slots. The window is small, so a linear filter is fine.
        while (this._voiceWindow.length && this._voiceWindow[0] <= t) this._voiceWindow.shift();
        if (this._voiceWindow.length >= budget) {
            this._voicesDropped = (this._voicesDropped || 0) + 1;
            return false;
        }
        this._voiceWindow.push(t + holdMs);
        return true;
    }

    /** How many notes the budget refused this session — surfaced on F3. */
    voicesDropped() { return this._voicesDropped || 0; }

    playShoot() {
        if (!this.initialized) return;
        if (!this._takeVoice(20, 200)) return;
        const now = Tone.now();
        const scheduleTime = Math.max(now, (this.lastEventTimes.get('shoot') || 0) + 0.005);
        this.lastEventTimes.set('shoot', scheduleTime);

        const freq = 100 + Math.random() * 50;
        this.synth.triggerAttackRelease(freq, "16n", scheduleTime, 0.4);
        this.shootNoiseSynth.triggerAttackRelease("16n", scheduleTime);
    }

    playHit() {
        if (!this.initialized) return;
        if (!this._takeVoice(20, 160)) return;
        const now = Tone.now();
        const scheduleTime = Math.max(now, (this.lastEventTimes.get('hit') || 0) + 0.005);
        this.lastEventTimes.set('hit', scheduleTime);

        const freq = 50 + Math.random() * 20;
        this.synth.triggerAttackRelease(freq, "32n", scheduleTime, 0.3);
        this.hitNoiseSynth.triggerAttackRelease("16n", scheduleTime);
    }

    playAmbientHive() {
        if (!this.initialized) return;
        this.noise.volume.rampTo(-20, 2);
    }

    stopAmbient() {
        if (!this.initialized) return;
        this.noise.volume.rampTo(-Infinity, 1);
    }

    playUIClick() {
        if (!this.initialized) return;
        this.synth.triggerAttackRelease("E4", "32n", undefined, 0.2);
    }

    playScan() {
        if (!this.initialized) return;
        
        // --- Red October Style Sonar Ping ---
        // High frequency "Ching"
        const sonarPitch = 1200;
        const now = Tone.now();
        
        const pingSynth = new Tone.MonoSynth({
            oscillator: { type: "sine" },
            envelope: {
                attack: 0.001,
                decay: 2.0,
                sustain: 0,
                release: 2.0
            }
        }).connect(this.sfxBus);
        
        const filter = new Tone.Filter({
            type: "lowpass",
            frequency: 2000,
            rolloff: -24,
            Q: 10
        }).connect(this.sfxBus);
        
        pingSynth.connect(filter);
        pingSynth.volume.value = -12;
        
        // The sharp attack ping
        pingSynth.triggerAttackRelease(sonarPitch, "16n", now);
        
        // The hollow resonance "oong" tail
        const resonance = new Tone.Oscillator(sonarPitch * 0.98, "sine").connect(this.sfxBus);
        const resEnv = new Tone.AmplitudeEnvelope({
            attack: 0.1,
            decay: 2.5,
            sustain: 0,
            release: 2.5
        }).connect(this.sfxBus);
        
        resonance.connect(resEnv);
        resonance.start(now + 0.05).stop(now + 4);
        resEnv.triggerAttackRelease("4n", now + 0.05);
        resonance.volume.value = -20;

        // Cleanup
        setTimeout(() => {
            pingSynth.dispose();
            filter.dispose();
            resonance.dispose();
            resEnv.dispose();
        }, 5000);
    }

    async playRadioMessage(text, profileKey = 'COMMAND', emotion = 'NEUTRAL', traits = {}) {
        if (!this.initialized) return;
        
        const profiles = {
            'COMMAND': { pitch: 0.9, rate: 1.0, color: '#00ccff', gender: 'male' },
            'CARTEL': { pitch: 0.7, rate: 0.85, color: '#ffaa00', gender: 'male' },
            'ANALYST': { pitch: 1.1, rate: 1.05, color: '#00ffaa', gender: 'female' },
            'SIGNALS': { pitch: 0.85, rate: 1.0, color: '#4488ff', gender: 'male' },
            'SWARM': { pitch: 0.4, rate: 0.6, color: '#ff00ff', gender: 'male' }, // Monster/Alien
            'NEUTRAL': { pitch: 1.1, rate: 0.9, color: '#ffffff', gender: 'female' },
            'VANGUARD': { pitch: 0.9, rate: 1.1, color: '#00ffcc', gender: 'male' }
        };

        const profile = profiles[profileKey] || profiles.COMMAND;
        
        let pitchMod = traits.pitch || 1.0;
        let rateMod = traits.rate || 1.0;
        
        if (emotion === 'STRESS') { pitchMod *= 1.1; rateMod *= 1.2; }
        if (emotion === 'CALM') { pitchMod *= 0.9; rateMod *= 0.9; }
        if (emotion === 'GLITCH') { pitchMod *= (Math.random() * 0.3 + 0.5); rateMod *= 1.4; }
        if (emotion === 'JOKE') { pitchMod *= 1.05; rateMod *= 1.05; }
        if (emotion === 'AUTHORITATIVE') { pitchMod *= 0.85; rateMod *= 0.95; } // Forceful, slightly lower and slower

        // Squelch start
        const noise = new Tone.Noise("pink").start();
        const filter = new Tone.Filter(1500, "bandpass").connect(this.uiBus);
        const crusher = new Tone.BitCrusher(4).connect(filter);
        noise.connect(crusher);
        noise.volume.value = -12;
        setTimeout(() => noise.stop(), 100);

        const click = new Tone.MembraneSynth().connect(this.uiBus);
        click.triggerAttackRelease("C1", "32n", undefined, 0.1);

        const interference = this.getInterferenceFactor();
        this.radioStaticGain.gain.rampTo(interference * 0.15, 0.2);

        const onEnd = () => {
            const endNoise = new Tone.Noise("white").start();
            endNoise.connect(crusher);
            endNoise.volume.value = -15;
            setTimeout(() => endNoise.stop(), 50);
            this.radioStaticGain.gain.rampTo(0, 0.5);
            window.dispatchEvent(new CustomEvent('radioMessageEnd'));
        };

        const voices = window.speechSynthesis.getVoices();
        let voicePool = voices.filter(v => v.lang.includes('en'));
        if (profile.gender === 'female') {
            const females = voicePool.filter(v => v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('samantha') || v.name.toLowerCase().includes('victoria'));
            if (females.length > 0) voicePool = females;
        } else if (profile.gender === 'male') {
            const males = voicePool.filter(v => v.name.toLowerCase().includes('male') || v.name.toLowerCase().includes('david') || v.name.toLowerCase().includes('mark') || v.name.toLowerCase().includes('alex'));
            if (males.length > 0) voicePool = males;
        }
        
        let selectedVoice = null;
        if (voicePool.length > 0) {
            const seed = String(profileKey || 'A').charCodeAt(0);
            selectedVoice = voicePool[seed % voicePool.length];
        }

        const configure = (utterance, isPunchline = false) => {
            if (selectedVoice) {
                utterance.voice = selectedVoice;
            }
            utterance.pitch = profile.pitch * pitchMod * (isPunchline ? 1.15 : 1.0);
            utterance.rate = profile.rate * rateMod * (isPunchline ? 0.9 : 1.0);
            utterance.volume = emotion === 'AUTHORITATIVE' ? 1.0 : 0.7; // Higher volume for authoritative messages
        };

        if (emotion === 'JOKE') {
            const parts = text.split(/([.?!,])\s+/);
            const combined = [];
            for (let i = 0; i < parts.length; i += 2) {
                if (parts[i]) combined.push(parts[i] + (parts[i+1] || ''));
            }

            let idx = 0;
            const speakPart = () => {
                if (idx >= combined.length) {
                    onEnd();
                    return;
                }
                const isPunchline = (idx === combined.length - 1 && combined.length > 1);
                const utterance = new SpeechSynthesisUtterance(combined[idx]);
                configure(utterance, isPunchline);
                utterance.onend = () => {
                    idx++;
                    const pause = isPunchline ? 200 : (combined[idx-1].endsWith(',') ? 300 : 700);
                    setTimeout(speakPart, pause);
                };
                window.speechSynthesis.speak(utterance);
            };
            speakPart();
        } else {
            const utterance = new SpeechSynthesisUtterance(text);
            configure(utterance);
            utterance.onend = onEnd;
            window.speechSynthesis.speak(utterance);
        }
    }
}

export const audio = new AudioManager();
// Reachable for the console and tools/smoke_page.mjs — voicesDropped() is how
// you tell a voice budget that is working from one that is starving the mix.
if (typeof window !== 'undefined') window.SPIRACLE_AUDIO = audio;
