(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    const AudioSystem = {
        ctx: null,
        masterGain: null,
        musicGain: null,
        ambienceGain: null,
        sfxGain: null,
        noiseBuffer: null,
        currentMode: "none",
        isPaused: false,
        _unlocked: false,
        _activeNodes: [],
        _creakTimer: null,
        _volumes: {
            masterVolume: 0.8,
            musicVolume: 0.7,
            sfxVolume: 0.85,
            ambienceVolume: 0.75
        },

        init() {
            if (this._unlockBound) return;
            this._unlockBound = true;
            const startPendingAudio = () => {
                this._unlocked = true;
                if (this.currentMode !== "none" && this._activeNodes.length === 0) {
                    const mode = this.currentMode;
                    this.currentMode = "none";
                    this.playSceneAudio(mode);
                }
            };
            const unlock = () => {
                this._ensureContext();
                if (this.ctx && this.ctx.state === "suspended") {
                    this.ctx.resume().then(startPendingAudio).catch(() => {});
                } else if (this.ctx && this.ctx.state === "running") {
                    startPendingAudio();
                }
            };
            global.addEventListener("pointerdown", unlock, { passive: true });
            global.addEventListener("keydown", unlock, { passive: true });
            global.addEventListener("touchstart", unlock, { passive: true });

            if (TLN.SettingsSystem) {
                this.applySettings(TLN.SettingsSystem.getAll());
            }
        },

        _ensureContext() {
            if (this.ctx) return this.ctx;
            const AudioCtx = global.AudioContext || global.webkitAudioContext;
            if (!AudioCtx) return null;
            try {
                this.ctx = new AudioCtx();
                this.masterGain = this.ctx.createGain();
                this.musicGain = this.ctx.createGain();
                this.ambienceGain = this.ctx.createGain();
                this.sfxGain = this.ctx.createGain();

                this.musicGain.connect(this.masterGain);
                this.ambienceGain.connect(this.masterGain);
                this.sfxGain.connect(this.masterGain);
                this.masterGain.connect(this.ctx.destination);

                // Shared 3-second noise buffer for rain/wind/static
                const len = this.ctx.sampleRate * 3;
                this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
                const data = this.noiseBuffer.getChannelData(0);
                for (let i = 0; i < len; i++) {
                    data[i] = Math.random() * 2 - 1;
                }

                this._syncGains();
                return this.ctx;
            } catch (err) {
                this.ctx = null;
                return null;
            }
        },

        applySettings(cfg) {
            if (!cfg) return;
            this._volumes = {
                masterVolume: Number.isFinite(cfg.masterVolume) ? cfg.masterVolume : this._volumes.masterVolume,
                musicVolume: Number.isFinite(cfg.musicVolume) ? cfg.musicVolume : this._volumes.musicVolume,
                sfxVolume: Number.isFinite(cfg.sfxVolume) ? cfg.sfxVolume : this._volumes.sfxVolume,
                ambienceVolume: Number.isFinite(cfg.ambienceVolume) ? cfg.ambienceVolume : this._volumes.ambienceVolume
            };
            this._syncGains();
        },

        _syncGains() {
            if (!this.ctx || !this.masterGain) return;
            const now = this.ctx.currentTime;
            const pauseMult = this.isPaused ? 0.2 : 1.0;
            this.masterGain.gain.setTargetAtTime(this._volumes.masterVolume, now, 0.04);
            this.musicGain.gain.setTargetAtTime(this._volumes.musicVolume * pauseMult, now, 0.06);
            this.ambienceGain.gain.setTargetAtTime(this._volumes.ambienceVolume * pauseMult, now, 0.06);
            this.sfxGain.gain.setTargetAtTime(this._volumes.sfxVolume, now, 0.03);
        },

        setPaused(paused) {
            this.isPaused = !!paused;
            this._syncGains();
        },

        stopAllLoops() {
            if (this._creakTimer) {
                clearInterval(this._creakTimer);
                this._creakTimer = null;
            }
            if (this._chasePulseTimer) {
                clearInterval(this._chasePulseTimer);
                this._chasePulseTimer = null;
            }
            this._chaseGain = null;
            this._chaseIntensity = 0;
            this._activeNodes.forEach((node) => {
                try {
                    if (node.stop) node.stop();
                } catch (_) {}
                try {
                    if (node.disconnect) node.disconnect();
                } catch (_) {}
            });
            this._activeNodes = [];
        },

        playSceneAudio(mode) {
            if (this.currentMode === mode && this._activeNodes.length > 0) {
                return;
            }
            this.stopAllLoops();
            this.currentMode = mode || "none";
            if (this.currentMode === "none") return;

            const ctx = this._ensureContext();
            if (!ctx || ctx.state !== "running") return;

            if (mode === "loading") {
                this._startDrone(48, 0.045, "sine", this.ambienceGain);
            } else if (mode === "splash") {
                this._startDrone(55, 0.055, "triangle", this.musicGain);
                this._playTone(220, 146.8, 1.4, 0.045, "sine", this.musicGain);
            } else if (mode === "menu") {
                // Rain + wind + eerie low horror drone + occasional house creak
                this._startNoiseLoop(1100, "bandpass", 0.7, 0.055, this.ambienceGain);
                this._startNoiseLoop(260, "lowpass", 1.2, 0.045, this.ambienceGain);
                this._startDrone(46, 0.065, "sine", this.musicGain);
                this._startDrone(69, 0.03, "triangle", this.musicGain);
                this._creakTimer = setInterval(() => {
                    if (this.currentMode === "menu" && !this.isPaused && this.ctx && this.ctx.state === "running") {
                        this._playCreak();
                    }
                }, 8500);
            } else if (mode === "gameplay") {
                // Subtle storm rain, wind, low electrical hum, and dynamic chase layer
                this._startNoiseLoop(900, "bandpass", 0.9, 0.028, this.ambienceGain);
                this._startNoiseLoop(180, "lowpass", 1.1, 0.018, this.ambienceGain);
                this._startDrone(42, 0.042, "sine", this.ambienceGain);
                this._setupChaseLayer();
            } else if (mode === "gameover") {
                this._startDrone(38, 0.08, "sawtooth", this.musicGain, 140);
            } else if (mode === "ending") {
                this._startDrone(65.4, 0.05, "sine", this.musicGain);
                this._startNoiseLoop(850, "lowpass", 0.8, 0.025, this.ambienceGain);
            }
        },

        _setupChaseLayer() {
            if (!this.ctx || !this.musicGain) return;
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();
            osc.type = "sawtooth";
            osc.frequency.value = 52;
            filter.type = "lowpass";
            filter.frequency.value = 175;
            gain.gain.value = 0.0001;

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.musicGain);
            osc.start();

            this._chaseGain = gain;
            this._chaseIntensity = 0;
            this._activeNodes.push(osc, filter, gain);

            // Heartbeat / tension pulse during chases
            this._chasePulseTimer = setInterval(() => {
                if (this.currentMode !== "gameplay" || this.isPaused || this._chaseIntensity < 0.15) return;
                const vol = 0.05 * this._chaseIntensity;
                this._playTone(58, 34, 0.14, vol, "sine", this.musicGain);
                setTimeout(() => {
                    if (!this.isPaused && this._chaseIntensity >= 0.15) {
                        this._playTone(50, 32, 0.12, vol * 0.72, "sine", this.musicGain);
                    }
                }, 150);
            }, 640);
        },

        setChaseIntensity(ratio) {
            const clamped = Math.min(1, Math.max(0, Number(ratio) || 0));
            this._chaseIntensity = clamped;
            if (!this.ctx || !this._chaseGain) return;
            const target = clamped > 0.02 ? 0.068 * clamped : 0.0001;
            this._chaseGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
        },

        _startDrone(freq, gainVal, type, targetBus, filterFreq = 260) {
            if (!this.ctx || !targetBus) return;
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();
            const lfo = this.ctx.createOscillator();
            const lfoGain = this.ctx.createGain();

            osc.type = type || "sine";
            osc.frequency.value = freq;

            filter.type = "lowpass";
            filter.frequency.value = filterFreq;

            gain.gain.value = 0.0001;
            gain.gain.linearRampToValueAtTime(gainVal, this.ctx.currentTime + 0.8);

            lfo.frequency.value = 0.14;
            lfoGain.gain.value = gainVal * 0.25;
            lfo.connect(lfoGain);
            lfoGain.connect(gain.gain);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(targetBus);

            osc.start();
            lfo.start();
            this._activeNodes.push(osc, lfo, filter, gain, lfoGain);
        },

        _startNoiseLoop(freq, filterType, qVal, gainVal, targetBus) {
            if (!this.ctx || !this.noiseBuffer || !targetBus) return;
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuffer;
            src.loop = true;

            const filter = this.ctx.createBiquadFilter();
            filter.type = filterType;
            filter.frequency.value = freq;
            filter.Q.value = qVal;

            const gain = this.ctx.createGain();
            gain.gain.value = 0.0001;
            gain.gain.linearRampToValueAtTime(gainVal, this.ctx.currentTime + 0.6);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(targetBus);

            src.start();
            this._activeNodes.push(src, filter, gain);
        },

        _playCreak() {
            if (!this.ctx || !this.ambienceGain) return;
            const t = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(128, t);
            osc.frequency.exponentialRampToValueAtTime(84, t + 0.55);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.025, t + 0.12);
            gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.6);
            osc.connect(gain);
            gain.connect(this.ambienceGain);
            osc.start(t);
            osc.stop(t + 0.62);
        },

        _playTone(startFreq, endFreq, duration, volume, type = "sine", bus = null) {
            const ctx = this._ensureContext();
            if (!ctx || ctx.state !== "running") return;
            const target = bus || this.sfxGain;
            if (!target) return;

            const t = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(startFreq, t);
            if (endFreq && endFreq !== startFreq) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
            }
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
            osc.connect(gain);
            gain.connect(target);
            osc.start(t);
            osc.stop(t + duration + 0.02);
        },

        _playNoiseBurst(freq, filterType, qVal, duration, volume, bus = null) {
            const ctx = this._ensureContext();
            if (!ctx || ctx.state !== "running" || !this.noiseBuffer) return;
            const target = bus || this.sfxGain;
            if (!target) return;

            const t = ctx.currentTime;
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer;

            const filter = ctx.createBiquadFilter();
            filter.type = filterType || "bandpass";
            filter.frequency.value = freq || 600;
            filter.Q.value = qVal || 1.0;

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(target);
            src.start(t, Math.random() * 1.5, duration + 0.05);
        },

        // --- UI & CORE GAMEPLAY SFX ---
        playHover() {
            this._playTone(320, 280, 0.05, 0.04, "sine");
        },

        playClick() {
            this._playTone(210, 110, 0.09, 0.08, "triangle");
        },

        playBack() {
            this._playTone(170, 95, 0.1, 0.07, "sine");
        },

        playFlashlight() {
            this._playTone(620, 220, 0.05, 0.09, "square");
        },

        playPickup() {
            this._playTone(440, 660, 0.14, 0.07, "triangle");
        },

        playDoorOpen() {
            this._playTone(135, 72, 0.24, 0.09, "sawtooth");
        },

        playDoorLocked() {
            this._playTone(110, 82, 0.11, 0.09, "square");
        },

        playKeypadBeep() {
            this._playTone(760, 740, 0.05, 0.06, "sine");
        },

        playKeypadError() {
            this._playTone(180, 120, 0.22, 0.1, "sawtooth");
        },

        playRitual() {
            this._playTone(220, 440, 0.9, 0.08, "sine");
            setTimeout(() => this._playTone(330, 660, 0.85, 0.06, "triangle"), 110);
        },

        playGameOver() {
            this._playTone(140, 46, 1.3, 0.14, "sawtooth");
        },

        playEnding(type) {
            if (type === "true") {
                this._playTone(261.6, 392.0, 1.2, 0.08, "sine", this.musicGain);
            } else if (type === "normal") {
                this._playTone(196.0, 246.9, 1.0, 0.07, "triangle", this.musicGain);
            } else {
                this._playTone(130.8, 65.4, 1.4, 0.1, "sawtooth", this.musicGain);
            }
        },

        // --- FOOTSTEPS & HORROR AUDIO (TAHAP 4) ---
        playFootstep(surface = "wood", isSprint = false, volumeMult = 1.0) {
            const mult = Math.min(1, Math.max(0.05, volumeMult));
            const baseVol = (isSprint ? 0.045 : 0.026) * mult;
            if (surface === "tile") {
                this._playNoiseBurst(1250, "bandpass", 1.8, 0.055, baseVol * 0.9);
                this._playTone(190, 115, 0.045, baseVol * 0.6, "triangle");
            } else {
                this._playNoiseBurst(520, "lowpass", 1.2, 0.07, baseVol);
                this._playTone(105, 58, 0.06, baseVol * 0.75, "sine");
            }
        },

        playPhantomFootsteps() {
            [0, 340, 690].forEach((delay, idx) => {
                setTimeout(() => {
                    if (!this.isPaused && this.currentMode === "gameplay") {
                        this.playFootstep("wood", false, 0.35 + idx * 0.08);
                    }
                }, delay);
            });
        },

        playHideToggle(entering) {
            this._playNoiseBurst(420, "lowpass", 0.9, 0.18, 0.05);
            this._playTone(entering ? 160 : 120, entering ? 95 : 175, 0.16, 0.045, "sine");
        },

        playMonsterStep(volumeMult = 0.6) {
            const mult = Math.min(1, Math.max(0.05, volumeMult));
            this._playTone(76, 36, 0.14, 0.07 * mult, "sine");
            this._playNoiseBurst(340, "lowpass", 1.0, 0.09, 0.035 * mult);
        },

        playMonsterBreath(volumeMult = 0.5) {
            const mult = Math.min(1, Math.max(0.05, volumeMult));
            this._playNoiseBurst(480, "bandpass", 2.4, 0.55, 0.042 * mult, this.ambienceGain);
        },

        playMonsterDetect() {
            this._playTone(145, 290, 0.38, 0.11, "sawtooth");
            this._playNoiseBurst(920, "bandpass", 1.6, 0.32, 0.07);
        },

        playMonsterAttack() {
            this._playTone(190, 52, 0.34, 0.14, "sawtooth");
            this._playNoiseBurst(1200, "highpass", 0.9, 0.25, 0.11);
        },

        playDamageHit() {
            this._playTone(110, 42, 0.28, 0.14, "square");
            this._playNoiseBurst(650, "lowpass", 1.2, 0.22, 0.09);
        },

        playMonsterStunned() {
            this._playTone(480, 175, 0.45, 0.09, "sawtooth");
            this._playNoiseBurst(1500, "bandpass", 2.0, 0.38, 0.07);
        },

        playMonsterDisappear() {
            this._playNoiseBurst(780, "bandpass", 1.2, 0.65, 0.06);
            this._playTone(180, 55, 0.6, 0.055, "sine");
        },

        playHouseCreak() {
            this._playCreak();
        },

        playWhisper() {
            this._playNoiseBurst(1600, "bandpass", 4.5, 0.75, 0.04, this.ambienceGain);
            setTimeout(() => {
                if (!this.isPaused) this._playNoiseBurst(1350, "bandpass", 5.0, 0.6, 0.03, this.ambienceGain);
            }, 280);
        },

        playFemaleWhisper() {
            this._playTone(520, 440, 0.65, 0.022, "sine", this.ambienceGain);
            this._playNoiseBurst(1900, "bandpass", 5.5, 0.8, 0.032, this.ambienceGain);
        },

        playDoorKnock() {
            [0, 160, 320].forEach((d) => {
                setTimeout(() => {
                    if (!this.isPaused) {
                        this._playTone(140, 68, 0.08, 0.085, "triangle");
                        this._playNoiseBurst(380, "lowpass", 1.4, 0.06, 0.05);
                    }
                }, d);
            });
        },

        playDoorSlam() {
            this._playTone(95, 34, 0.26, 0.14, "sawtooth");
            this._playNoiseBurst(450, "lowpass", 0.8, 0.24, 0.12);
        },

        playPhoneRing() {
            [0, 140, 620, 760].forEach((d) => {
                setTimeout(() => {
                    if (!this.isPaused && this.currentMode === "gameplay") {
                        this._playTone(980, 940, 0.09, 0.045, "sine");
                    }
                }, d);
            });
        },

        playTvStatic() {
            this._playNoiseBurst(2200, "bandpass", 0.7, 0.65, 0.05);
        },

        playObjectDrop() {
            this._playTone(260, 90, 0.12, 0.075, "triangle");
            setTimeout(() => {
                if (!this.isPaused) this._playTone(180, 75, 0.08, 0.045, "triangle");
            }, 120);
        },

        playWaterDrip() {
            this._playTone(880, 1320, 0.06, 0.03, "sine", this.ambienceGain);
        },

        playJumpscare(soft = false) {
            const mult = soft ? 0.55 : 1.0;
            this._playTone(240, 75, 0.42, 0.12 * mult, "sawtooth");
            this._playTone(620, 290, 0.36, 0.08 * mult, "square");
            this._playNoiseBurst(1700, "bandpass", 0.9, 0.35, 0.10 * mult);
        }
    };

    AudioSystem.init();
    TLN.AudioSystem = AudioSystem;
})(window);
