(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});
    const SETTINGS_KEY = "the_last_night_settings_v1";

    const DEFAULTS = {
        masterVolume: 0.8,
        musicVolume: 0.7,
        sfxVolume: 0.85,
        ambienceVolume: 0.75,
        fullscreen: false,
        displayScale: 1.0, // 0.85 | 1.0 | 1.2
        screenShake: true
    };

    const VALID_SCALES = [0.85, 1.0, 1.2];

    const SettingsSystem = {
        SETTINGS_KEY,
        DEFAULTS: { ...DEFAULTS },
        VALID_SCALES,
        _current: null,

        load() {
            const cfg = { ...DEFAULTS };
            try {
                const raw = global.localStorage.getItem(SETTINGS_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === "object") {
                        ["masterVolume", "musicVolume", "sfxVolume", "ambienceVolume"].forEach((k) => {
                            const v = Number(parsed[k]);
                            if (Number.isFinite(v)) {
                                cfg[k] = Math.min(1, Math.max(0, v));
                            }
                        });
                        if (typeof parsed.fullscreen === "boolean") {
                            cfg.fullscreen = parsed.fullscreen;
                        }
                        const sc = Number(parsed.displayScale);
                        if (VALID_SCALES.includes(sc)) {
                            cfg.displayScale = sc;
                        }
                        if (typeof parsed.screenShake === "boolean") {
                            cfg.screenShake = parsed.screenShake;
                        }
                    }
                }
            } catch (err) {
                // fallback to defaults
            }
            this._current = cfg;
            return { ...this._current };
        },

        getAll() {
            if (!this._current) this.load();
            return { ...this._current };
        },

        get(key) {
            if (!this._current) this.load();
            return this._current[key];
        },

        set(key, val) {
            if (!this._current) this.load();
            if (["masterVolume", "musicVolume", "sfxVolume", "ambienceVolume"].includes(key)) {
                const v = Number(val);
                if (Number.isFinite(v)) {
                    this._current[key] = Math.min(1, Math.max(0, v));
                }
            } else if (key === "fullscreen" || key === "screenShake") {
                this._current[key] = !!val;
            } else if (key === "displayScale") {
                const sc = Number(val);
                if (VALID_SCALES.includes(sc)) {
                    this._current[key] = sc;
                }
            }
            this.applyAudio();
            return this._current[key];
        },

        save() {
            if (!this._current) this.load();
            try {
                global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this._current));
                return true;
            } catch (err) {
                return false;
            }
        },

        resetToDefault(scene) {
            this._current = { ...DEFAULTS };
            this.save();
            this.applyAll(scene);
            return this.getAll();
        },

        applyAudio() {
            if (!this._current) this.load();
            if (TLN.AudioSystem && TLN.AudioSystem.applySettings) {
                TLN.AudioSystem.applySettings(this._current);
            }
        },

        applyDisplay(scene) {
            if (!this._current) this.load();
            const game = (scene && scene.game) || TLN.game;
            if (!game) return;

            const scaleMgr = game.scale;
            if (scaleMgr) {
                try {
                    if (this._current.fullscreen && !scaleMgr.isFullscreen && scaleMgr.fullscreen && scaleMgr.fullscreen.available) {
                        scaleMgr.startFullscreen();
                    } else if (!this._current.fullscreen && scaleMgr.isFullscreen) {
                        scaleMgr.stopFullscreen();
                    }
                } catch (err) {
                    // Browser may block fullscreen outside direct gesture
                }
            }

            const gs = game.scene && game.scene.getScene("GameScene");
            if (gs && gs.scene && (gs.scene.isActive() || gs.scene.isPaused()) && gs._applyResponsiveCamera) {
                gs._applyResponsiveCamera(game.scale.width, game.scale.height);
            }
        },

        applyAll(scene) {
            this.applyAudio();
            this.applyDisplay(scene);
        },

        restoreSnapshot(snap, scene) {
            if (!snap || typeof snap !== "object") return this.load();
            this._current = { ...DEFAULTS, ...snap };
            this.applyAll(scene);
            return this.getAll();
        }
    };

    TLN.SettingsSystem = SettingsSystem;
})(window);
