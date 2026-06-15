// Zenith Audio Synthesis System using Web Audio API
class AudioSynthManager {
    constructor() {
        this.ctx = null;
        this.masterVolume = null;
        this.sfxVolume = null;
        this.musicVolume = null;
        
        this.sfxEnabled = true;
        this.musicEnabled = true;
        
        this.musicIntervalId = null;
        this.currentMusicNodes = [];
        this.currentChordIndex = 0;
        this.bgMusic = null;
        this.musicSource = null;
        
        // Ambient chord progression (warm synth pads)
        // Chord notes in Hz: Am9, Fmaj9, Cmaj9, Em7
        this.chords = [
            [110.00, 164.81, 220.00, 261.63, 329.63, 392.00], // Am9 (A2, E3, A3, C4, E4, G4)
            [87.31, 130.81, 174.61, 218.08, 261.63, 349.23],  // Fmaj9 (F2, C3, F3, A3, C4, F4)
            [130.81, 196.00, 261.63, 329.63, 392.00, 493.88], // Cmaj9 (C3, G3, C4, E4, G4, B4)
            [82.41, 146.83, 196.00, 246.94, 293.66, 392.00]   // Em7 (E2, D3, G3, B3, D4, G4)
        ];
    }

    init() {
        if (this.ctx) return;
        
        // Create context
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContextClass();
        
        // Master Volume
        this.masterVolume = this.ctx.createGain();
        this.masterVolume.gain.setValueAtTime(0.8, this.ctx.currentTime);
        this.masterVolume.connect(this.ctx.destination);
        
        // SFX Gain Node
        this.sfxVolume = this.ctx.createGain();
        this.sfxVolume.gain.setValueAtTime(0.7, this.ctx.currentTime);
        this.sfxVolume.connect(this.masterVolume);
        
        // Music Gain Node
        this.musicVolume = this.ctx.createGain();
        this.musicVolume.gain.setValueAtTime(0.25, this.ctx.currentTime);
        this.musicVolume.connect(this.masterVolume);

        // Load background music file and route through Web Audio context
        try {
            this.bgMusic = new Audio('bgm/spaceost.mp3');
            this.bgMusic.loop = true;
            this.musicSource = this.ctx.createMediaElementSource(this.bgMusic);
            this.musicSource.connect(this.musicVolume);
        } catch (e) {
            console.error("Failed to load space BGM asset: bgm/spaceost.mp3", e);
        }

        console.log("Audio System Initialized");
    }

    resumeContext() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setSFXEnabled(enabled) {
        this.sfxEnabled = enabled;
        if (!enabled && this.sfxVolume) {
            this.sfxVolume.gain.setValueAtTime(0, this.ctx.currentTime);
        } else if (enabled && this.sfxVolume) {
            this.sfxVolume.gain.setValueAtTime(0.7, this.ctx.currentTime);
        }
    }

    setMusicEnabled(enabled) {
        this.musicEnabled = enabled;
        if (!enabled) {
            this.stopAmbientMusic();
        } else {
            this.startAmbientMusic();
        }
    }

    // --- SOUND EFFECTS SYNTHESIS ---

    // 1. Launch Sound: rising pitch sweep
    playLaunch(powerRatio) {
        if (!this.ctx || !this.sfxEnabled) return;
        this.resumeContext();

        const now = this.ctx.currentTime;
        const duration = 0.25 + powerRatio * 0.15;
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'triangle';
        // Base frequency sweeps up
        const startFreq = 180 + powerRatio * 80;
        const endFreq = 400 + powerRatio * 300;
        
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
        
        // Gain envelope: fast attack, decays to zero
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.35 + powerRatio * 0.15, now + 0.03);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        osc.connect(gainNode);
        gainNode.connect(this.sfxVolume);
        
        osc.start(now);
        osc.stop(now + duration);
    }

    // 2. Bounce Sound: short percussive ping
    playBounce(velocityRatio) {
        if (!this.ctx || !this.sfxEnabled || velocityRatio < 0.05) return;
        this.resumeContext();

        const now = this.ctx.currentTime;
        const volume = Math.min(0.8, velocityRatio * 0.7);
        const duration = 0.08 + velocityRatio * 0.12;
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'sine';
        // Harder hit -> higher pitched, sharper sound
        const basePitch = 120 + velocityRatio * 350;
        osc.frequency.setValueAtTime(basePitch, now);
        osc.frequency.exponentialRampToValueAtTime(basePitch * 0.6, now + duration);
        
        gainNode.gain.setValueAtTime(volume, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        osc.connect(gainNode);
        gainNode.connect(this.sfxVolume);
        
        osc.start(now);
        osc.stop(now + duration);
    }

    // 3. Sticky Wall Collision: squelchy dampening pop
    playSticky() {
        if (!this.ctx || !this.sfxEnabled) return;
        this.resumeContext();

        const now = this.ctx.currentTime;
        const duration = 0.15;
        
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.linearRampToValueAtTime(60, now + duration);
        
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.exponentialRampToValueAtTime(80, now + duration);
        
        gainNode.gain.setValueAtTime(0.4, now);
        gainNode.gain.linearRampToValueAtTime(0.001, now + duration);
        
        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.sfxVolume);
        
        osc.start(now);
        osc.stop(now + duration);
    }

    // 4. Bumper Collision: neon retro ping
    playBumper() {
        if (!this.ctx || !this.sfxEnabled) return;
        this.resumeContext();

        const now = this.ctx.currentTime;
        const duration = 0.4;
        
        // Two oscillators for a metallic resonant FM ping
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const modGain = this.ctx.createGain();
        const mainGain = this.ctx.createGain();
        
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(880, now);
        osc1.frequency.exponentialRampToValueAtTime(440, now + duration);
        
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1320, now); // Harmonic multiplier
        
        modGain.gain.setValueAtTime(500, now);
        modGain.gain.exponentialRampToValueAtTime(0.1, now + 0.2);
        
        mainGain.gain.setValueAtTime(0.5, now);
        mainGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        // FM routing: osc2 modulates osc1 frequency
        osc2.connect(modGain);
        modGain.connect(osc1.frequency);
        
        osc1.connect(mainGain);
        mainGain.connect(this.sfxVolume);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + duration);
        osc2.stop(now + duration);
    }

    // 5. Spike Death: noisy dramatic sweep
    playDeath() {
        if (!this.ctx || !this.sfxEnabled) return;
        this.resumeContext();

        const now = this.ctx.currentTime;
        const duration = 0.7;
        
        // Generate white noise buffer
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noiseNode = this.ctx.createBufferSource();
        noiseNode.buffer = buffer;
        
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.Q.setValueAtTime(3.0, now);
        noiseFilter.frequency.setValueAtTime(1000, now);
        noiseFilter.frequency.exponentialRampToValueAtTime(100, now + duration);
        
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.6, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        // Descending pitch synth crash
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.linearRampToValueAtTime(30, now + duration);
        
        oscGain.gain.setValueAtTime(0.3, now);
        oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration - 0.1);
        
        // Connect noise
        noiseNode.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.sfxVolume);
        
        // Connect pitch crash
        osc.connect(oscGain);
        oscGain.connect(this.sfxVolume);
        
        noiseNode.start(now);
        osc.start(now);
        
        noiseNode.stop(now + duration);
        osc.stop(now + duration);
    }

    // 6. Win Sound: rising musical arpeggio
    playWin() {
        if (!this.ctx || !this.sfxEnabled) return;
        this.resumeContext();

        const now = this.ctx.currentTime;
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // C4, E4, G4, C5, E5, G5, C6
        const noteLength = 0.12;
        
        notes.forEach((freq, index) => {
            const time = now + index * noteLength;
            
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, time);
            
            gainNode.gain.setValueAtTime(0.35, time);
            gainNode.gain.exponentialRampToValueAtTime(0.001, time + noteLength * 1.5);
            
            osc.connect(gainNode);
            gainNode.connect(this.sfxVolume);
            
            osc.start(time);
            osc.stop(time + noteLength * 2.0);
        });
    }

    // 7. Boost Pad Sound: rising synth laser sweep
    playBoost() {
        if (!this.ctx || !this.sfxEnabled) return;
        this.resumeContext();

        const now = this.ctx.currentTime;
        const duration = 0.35;
        
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(150, now);
        osc1.frequency.exponentialRampToValueAtTime(900, now + duration);
        
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(300, now);
        osc2.frequency.exponentialRampToValueAtTime(1800, now + duration);
        
        gainNode.gain.setValueAtTime(0.15, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(this.sfxVolume);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + duration);
        osc2.stop(now + duration);
    }

    // 8. Portal Sound: futuristic teleport whoosh
    playPortal() {
        if (!this.ctx || !this.sfxEnabled) return;
        this.resumeContext();

        const now = this.ctx.currentTime;
        const duration = 0.35;
        
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.15);
        osc.frequency.exponentialRampToValueAtTime(800, now + duration);
        
        gainNode.gain.setValueAtTime(0.01, now);
        gainNode.gain.linearRampToValueAtTime(0.12, now + 0.15);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        osc.connect(gainNode);
        gainNode.connect(this.sfxVolume);
        
        osc.start(now);
        osc.stop(now + duration);
    }

    // --- AMBIENT SYNTH PAD LOOP ---

    startAmbientMusic() {
        if (!this.ctx || !this.musicEnabled) return;
        this.resumeContext();
        
        if (this.bgMusic) {
            this.bgMusic.play().catch(e => {
                console.warn("Autoplay blocked or BGM play failed", e);
            });
        }
    }

    stopAmbientMusic() {
        if (this.bgMusic) {
            this.bgMusic.pause();
        }
    }
}

// Global Single Instance
const audio = new AudioSynthManager();
window.audio = audio;
