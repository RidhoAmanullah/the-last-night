(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class SettingsScene extends Phaser.Scene {
        constructor() {
            super({ key: "SettingsScene" });
        }

        init(data) {
            this.returnTo = (data && data.returnTo) || "MenuScene";
        }

        create() {
            this.isLeaving = false;
            this.openedAt = performance.now();
            this.activeTab = "audio"; // "audio" | "display" | "controls"
            this.draggingSlider = null;
            this.dirty = false;

            if (TLN.SettingsSystem) {
                this.savedSnapshot = TLN.SettingsSystem.load();
            } else {
                this.savedSnapshot = {};
            }

            if (this.returnTo === "MenuScene") {
                this.cameras.main.setBackgroundColor("#050608");
                this.cameras.main.fadeIn(300, 5, 6, 8);
                this.backdrop = new TLN.MenuBackdrop(this, {
                    shadeAlpha: 0.78,
                    parallaxAmount: 6,
                    showRain: true
                });
            } else {
                // Over paused gameplay
                this.dimOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x030407, 0.82)
                    .setOrigin(0, 0)
                    .setDepth(5)
                    .setInteractive();
            }

            const w = this.scale.width;
            const h = this.scale.height;

            this.panel = this.add.rectangle(0, 0, 560, 400, 0x0b0c11, 0.96)
                .setStrokeStyle(2, 0x453937)
                .setDepth(15);

            this.headerText = this.add.text(0, 0, "SETTINGS", {
                fontFamily: "monospace",
                fontSize: "20px",
                fontStyle: "bold",
                color: "#e2ded4",
                letterSpacing: 3
            }).setOrigin(0.5).setDepth(20);

            // Tabs
            this.tabButtons = [];
            const tabs = [
                { id: "audio", label: "AUDIO" },
                { id: "display", label: "DISPLAY" },
                { id: "controls", label: "CONTROLS" }
            ];
            tabs.forEach((t) => {
                const bg = this.add.rectangle(0, 0, 120, 28, 0x12141b, 1)
                    .setStrokeStyle(1, 0x343640)
                    .setDepth(20)
                    .setInteractive({ useHandCursor: true });
                const txt = this.add.text(0, 0, t.label, {
                    fontFamily: "monospace",
                    fontSize: "11px",
                    fontStyle: "bold",
                    color: "#a8a398"
                }).setOrigin(0.5).setDepth(21);

                bg.on("pointerdown", () => {
                    if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                    this._switchTab(t.id);
                });
                bg.on("pointerover", () => {
                    if (this.activeTab !== t.id && TLN.AudioSystem) TLN.AudioSystem.playHover();
                });

                this.tabButtons.push({ id: t.id, bg, txt });
            });

            // Tab containers
            this.audioGroup = this.add.container(0, 0).setDepth(25);
            this.displayGroup = this.add.container(0, 0).setDepth(25);
            this.controlsGroup = this.add.container(0, 0).setDepth(25);

            this._buildAudioTab();
            this._buildDisplayTab();
            this._buildControlsTab();

            // Status / Toast label inside panel
            this.feedbackText = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#c7a454"
            }).setOrigin(0.5).setDepth(25);

            // Footer buttons: APPLY, RESET TO DEFAULT, BACK
            this.footerButtons = [];
            const footerDefs = [
                { id: "apply", label: "APPLY", accent: true },
                { id: "reset", label: "RESET TO DEFAULT", accent: false },
                { id: "back", label: "BACK", accent: false }
            ];
            footerDefs.forEach((f) => {
                const bg = this.add.rectangle(0, 0, 140, 32, f.accent ? 0x261416 : 0x13151c, 1)
                    .setStrokeStyle(1, f.accent ? 0x8c2e2e : 0x454752)
                    .setDepth(25)
                    .setInteractive({ useHandCursor: true });
                const txt = this.add.text(0, 0, f.label, {
                    fontFamily: "monospace",
                    fontSize: "11px",
                    fontStyle: "bold",
                    color: f.accent ? "#f0e6e4" : "#d8d3c8"
                }).setOrigin(0.5).setDepth(26);

                bg.on("pointerover", () => {
                    bg.setFillStyle(f.accent ? 0x3b1b1e : 0x1d202b, 1);
                    if (TLN.AudioSystem) TLN.AudioSystem.playHover();
                });
                bg.on("pointerout", () => {
                    bg.setFillStyle(f.accent ? 0x261416 : 0x13151c, 1);
                });
                bg.on("pointerdown", () => this._handleFooterAction(f.id));

                this.footerButtons.push({ id: f.id, bg, txt });
            });

            // Global pointer drag for sliders
            this._onPointerMove = (pointer) => {
                if (this.draggingSlider) {
                    this._updateSliderFromPointer(this.draggingSlider, pointer.x);
                }
            };
            this._onPointerUp = () => {
                this.draggingSlider = null;
            };
            this.input.on("pointermove", this._onPointerMove);
            this.input.on("pointerup", this._onPointerUp);

            this._onKeyDown = (ev) => {
                if (ev.repeat) return;
                if (performance.now() - this.openedAt < 140) return;
                if (ev.code === "Escape") {
                    ev.preventDefault();
                    this._handleFooterAction("back");
                }
            };
            window.addEventListener("keydown", this._onKeyDown);

            this._onResize = (size) => this._layout(size.width, size.height);
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                this.scale.off("resize", this._onResize);
                this.input.off("pointermove", this._onPointerMove);
                this.input.off("pointerup", this._onPointerUp);
                window.removeEventListener("keydown", this._onKeyDown);
                if (this.backdrop) this.backdrop.destroy();
            });

            this._switchTab("audio");
            this._syncUIValues();
            this._layout(w, h);
        }

        _buildAudioTab() {
            this.sliders = [];
            const defs = [
                { key: "masterVolume", label: "MASTER VOLUME" },
                { key: "musicVolume", label: "MUSIC VOLUME" },
                { key: "sfxVolume", label: "SFX VOLUME" },
                { key: "ambienceVolume", label: "AMBIENCE VOLUME" }
            ];

            defs.forEach((def) => {
                const label = this.add.text(0, 0, def.label, {
                    fontFamily: "monospace",
                    fontSize: "12px",
                    color: "#d4cfc4"
                }).setOrigin(0, 0.5);

                const trackBg = this.add.rectangle(0, 0, 210, 10, 0x181a22, 1)
                    .setOrigin(0, 0.5)
                    .setStrokeStyle(1, 0x3b3d48);
                const trackFill = this.add.rectangle(0, 0, 100, 8, 0x8c2e2e, 1)
                    .setOrigin(0, 0.5);
                const knob = this.add.rectangle(0, 0, 10, 18, 0xd8d3c8, 1)
                    .setStrokeStyle(1, 0x050608);

                const hitArea = this.add.rectangle(0, 0, 226, 26, 0x000000, 0.001)
                    .setOrigin(0, 0.5)
                    .setInteractive({ useHandCursor: true });

                const valText = this.add.text(0, 0, "80%", {
                    fontFamily: "monospace",
                    fontSize: "12px",
                    color: "#b8b3a6"
                }).setOrigin(1, 0.5);

                const sliderObj = { key: def.key, label, trackBg, trackFill, knob, hitArea, valText, trackW: 210 };

                hitArea.on("pointerdown", (pointer) => {
                    this.draggingSlider = sliderObj;
                    this._updateSliderFromPointer(sliderObj, pointer.x);
                    if (TLN.AudioSystem && def.key === "sfxVolume") {
                        TLN.AudioSystem.playClick();
                    }
                });

                this.audioGroup.add([label, trackBg, trackFill, knob, hitArea, valText]);
                this.sliders.push(sliderObj);
            });
        }

        _updateSliderFromPointer(sliderObj, pointerX) {
            const left = sliderObj.trackBg.x;
            const ratio = Phaser.Math.Clamp((pointerX - left) / sliderObj.trackW, 0, 1);
            const stepped = Math.round(ratio * 20) / 20; // 5% increments for clean UI
            if (TLN.SettingsSystem) {
                TLN.SettingsSystem.set(sliderObj.key, stepped);
            }
            this._markDirty();
            this._syncUIValues();
        }

        _buildDisplayTab() {
            this.displayRows = [];

            // 1. Fullscreen toggle
            const fsRow = this._createDisplayToggleRow("FULLSCREEN", () => {
                if (!TLN.SettingsSystem) return;
                const next = !TLN.SettingsSystem.get("fullscreen");
                TLN.SettingsSystem.set("fullscreen", next);
                // Apply fullscreen immediately inside user gesture
                TLN.SettingsSystem.applyDisplay(this);
                this._markDirty();
                this._syncUIValues();
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
            });
            fsRow.id = "fullscreen";

            // 2. Display Scale selector (0.85 | 1.0 | 1.2)
            const scaleRow = this._createDisplayToggleRow("DISPLAY SCALE", () => {
                if (!TLN.SettingsSystem) return;
                const scales = TLN.SettingsSystem.VALID_SCALES || [0.85, 1.0, 1.2];
                const cur = TLN.SettingsSystem.get("displayScale");
                const idx = scales.indexOf(cur);
                const next = scales[(idx + 1) % scales.length];
                TLN.SettingsSystem.set("displayScale", next);
                TLN.SettingsSystem.applyDisplay(this);
                this._markDirty();
                this._syncUIValues();
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
            });
            scaleRow.id = "displayScale";

            // 3. Screen Shake toggle
            const shakeRow = this._createDisplayToggleRow("SCREEN SHAKE", () => {
                if (!TLN.SettingsSystem) return;
                const next = !TLN.SettingsSystem.get("screenShake");
                TLN.SettingsSystem.set("screenShake", next);
                this._markDirty();
                this._syncUIValues();
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
            });
            shakeRow.id = "screenShake";

            this.displayNote = this.add.text(0, 0, "Display changes apply immediately. Press APPLY to save permanently.", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#78746c",
                align: "center",
                wordWrap: { width: 460 }
            }).setOrigin(0.5);

            this.displayGroup.add(this.displayNote);
            this.displayRows.push(fsRow, scaleRow, shakeRow);
        }

        _createDisplayToggleRow(labelStr, onToggle) {
            const label = this.add.text(0, 0, labelStr, {
                fontFamily: "monospace",
                fontSize: "12px",
                color: "#d4cfc4"
            }).setOrigin(0, 0.5);

            const btnBg = this.add.rectangle(0, 0, 130, 28, 0x161822, 1)
                .setStrokeStyle(1, 0x454854)
                .setInteractive({ useHandCursor: true });
            const btnText = this.add.text(0, 0, "ON", {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: "#e6e1d5"
            }).setOrigin(0.5);

            btnBg.on("pointerover", () => {
                btnBg.setStrokeStyle(1, 0x8c2e2e);
                if (TLN.AudioSystem) TLN.AudioSystem.playHover();
            });
            btnBg.on("pointerout", () => {
                btnBg.setStrokeStyle(1, 0x454854);
            });
            btnBg.on("pointerdown", onToggle);

            this.displayGroup.add([label, btnBg, btnText]);
            return { label, btnBg, btnText };
        }

        _buildControlsTab() {
            const bindings = [
                ["W / A / S / D", "Movement"],
                ["Arrow Keys", "Movement"],
                ["E", "Interact"],
                ["F", "Flashlight"],
                ["R", "Recharge Flashlight"],
                ["TAB / I", "Inventory"],
                ["ESC", "Pause Menu"],
                ["Click / Tap", "Move to Point / Interact"]
            ];

            this.controlRows = [];
            bindings.forEach(([keyLabel, actionLabel]) => {
                const keyTxt = this.add.text(0, 0, keyLabel, {
                    fontFamily: "monospace",
                    fontSize: "11px",
                    fontStyle: "bold",
                    color: "#d9b86c"
                }).setOrigin(0, 0.5);

                const actTxt = this.add.text(0, 0, actionLabel, {
                    fontFamily: "monospace",
                    fontSize: "11px",
                    color: "#cfcac0"
                }).setOrigin(1, 0.5);

                const line = this.add.rectangle(0, 0, 420, 1, 0x1d1f26, 0.9);

                this.controlsGroup.add([keyTxt, actTxt, line]);
                this.controlRows.push({ keyTxt, actTxt, line });
            });
        }

        _switchTab(tabId) {
            this.activeTab = tabId;
            this.audioGroup.setVisible(tabId === "audio");
            this.displayGroup.setVisible(tabId === "display");
            this.controlsGroup.setVisible(tabId === "controls");

            this.tabButtons.forEach((tb) => {
                const active = tb.id === tabId;
                tb.bg.setFillStyle(active ? 0x241417 : 0x11131a, 1);
                tb.bg.setStrokeStyle(1, active ? 0x993535 : 0x343640);
                tb.txt.setColor(active ? "#f0eae0" : "#8a857c");
            });
        }

        _markDirty() {
            this.dirty = true;
            this.feedbackText.setText("* Unsaved changes — press APPLY to save").setColor("#c7a454");
        }

        _syncUIValues() {
            const cfg = TLN.SettingsSystem ? TLN.SettingsSystem.getAll() : {};

            this.sliders.forEach((s) => {
                const val = Number.isFinite(cfg[s.key]) ? cfg[s.key] : 0.8;
                const fillW = Math.round(s.trackW * val);
                s.trackFill.setVisible(fillW > 0);
                if (fillW > 0) s.trackFill.setSize(fillW, 8);
                s.knob.setPosition(s.trackBg.x + fillW, s.trackBg.y);
                s.valText.setText(`${Math.round(val * 100)}%`);
            });

            this.displayRows.forEach((row) => {
                if (row.id === "fullscreen") {
                    const isFs = !!cfg.fullscreen;
                    row.btnText.setText(isFs ? "ON" : "OFF").setColor(isFs ? "#e6c76e" : "#9c988e");
                } else if (row.id === "displayScale") {
                    const sc = cfg.displayScale || 1.0;
                    row.btnText.setText(`${sc.toFixed(2).replace(/\.00$/, ".0")}x`).setColor("#e6e1d5");
                } else if (row.id === "screenShake") {
                    const on = cfg.screenShake !== false;
                    row.btnText.setText(on ? "ON" : "OFF").setColor(on ? "#e6c76e" : "#9c988e");
                }
            });
        }

        _handleFooterAction(id) {
            if (this.isLeaving) return;
            if (id === "apply") {
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                if (TLN.SettingsSystem) {
                    TLN.SettingsSystem.save();
                    TLN.SettingsSystem.applyAll(this);
                    this.savedSnapshot = TLN.SettingsSystem.getAll();
                }
                this.dirty = false;
                this.feedbackText.setText("Settings saved.").setColor("#7ec483");
            } else if (id === "reset") {
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                if (TLN.SettingsSystem) {
                    this.savedSnapshot = TLN.SettingsSystem.resetToDefault(this);
                }
                this.dirty = false;
                this._syncUIValues();
                this.feedbackText.setText("Settings reset to defaults.").setColor("#d9b86c");
            } else if (id === "back") {
                if (TLN.AudioSystem) TLN.AudioSystem.playBack();
                if (this.dirty && TLN.SettingsSystem) {
                    TLN.SettingsSystem.restoreSnapshot(this.savedSnapshot, this);
                }
                this._leave();
            }
        }

        _leave() {
            if (this.isLeaving) return;
            this.isLeaving = true;

            if (this.returnTo === "PauseScene") {
                this.scene.stop();
                const pause = this.scene.get("PauseScene");
                if (pause) {
                    this.scene.resume("PauseScene");
                    this.scene.setVisible(true, "PauseScene");
                    if (pause.onReturnFromSettings) pause.onReturnFromSettings();
                }
            } else {
                this.cameras.main.fadeOut(280, 5, 6, 8);
                this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                    this.scene.start("MenuScene");
                });
            }
        }

        _layout(w, h) {
            if (this.backdrop) this.backdrop.resize(w, h);
            if (this.dimOverlay) this.dimOverlay.setSize(w, h);

            const pw = Math.min(560, w - 24);
            const ph = Math.min(410, h - 24);
            const cx = w / 2;
            const cy = h / 2;

            this.panel.setPosition(cx, cy).setSize(pw, ph);
            this.headerText.setPosition(cx, cy - ph / 2 + 26);

            // Tabs
            const tabW = Math.min(130, Math.floor((pw - 48) / 3));
            const tabY = cy - ph / 2 + 60;
            this.tabButtons.forEach((tb, idx) => {
                const tx = cx + (idx - 1) * (tabW + 8);
                tb.bg.setPosition(tx, tabY).setSize(tabW, 26);
                tb.txt.setPosition(tx, tabY).setFontSize(pw < 420 ? "10px" : "11px");
            });

            const contentTop = tabY + 34;
            const contentLeft = cx - pw / 2 + 24;
            const contentRight = cx + pw / 2 - 24;
            const contentW = pw - 48;

            // Audio tab layout
            const trackW = Math.min(220, Math.max(110, contentW - 185));
            this.sliders.forEach((s, idx) => {
                const ry = contentTop + idx * 44;
                s.trackW = trackW;
                s.label.setPosition(contentLeft, ry).setFontSize(pw < 440 ? "10px" : "12px");
                const trackX = contentRight - trackW - 44;
                s.trackBg.setPosition(trackX, ry).setSize(trackW, 10);
                s.trackFill.setPosition(trackX, ry);
                s.hitArea.setPosition(trackX - 8, ry).setSize(trackW + 16, 26);
                s.valText.setPosition(contentRight, ry).setFontSize(pw < 440 ? "10px" : "12px");
            });

            // Display tab layout
            this.displayRows.forEach((row, idx) => {
                const ry = contentTop + idx * 48;
                row.label.setPosition(contentLeft, ry).setFontSize(pw < 440 ? "10px" : "12px");
                const btnW = Math.min(130, Math.max(96, contentW * 0.34));
                row.btnBg.setPosition(contentRight - btnW / 2, ry).setSize(btnW, 28);
                row.btnText.setPosition(row.btnBg.x, ry);
            });
            this.displayNote.setPosition(cx, contentTop + 165).setWordWrapWidth(contentW);

            // Controls tab layout
            const rowGap = ph < 360 ? 22 : 25;
            this.controlRows.forEach((row, idx) => {
                const ry = contentTop - 6 + idx * rowGap;
                row.keyTxt.setPosition(contentLeft, ry).setFontSize(pw < 440 ? "10px" : "11px");
                row.actTxt.setPosition(contentRight, ry).setFontSize(pw < 440 ? "10px" : "11px");
                row.line.setPosition(cx, ry + rowGap * 0.5).setSize(contentW, 1);
            });

            // Feedback & footer
            this.feedbackText.setPosition(cx, cy + ph / 2 - 58);

            const fBtnW = Math.min(156, Math.floor((pw - 48) / 3));
            const fY = cy + ph / 2 - 28;
            this.footerButtons.forEach((fb, idx) => {
                const fx = cx + (idx - 1) * (fBtnW + 10);
                fb.bg.setPosition(fx, fY).setSize(fBtnW, 30);
                fb.txt.setPosition(fx, fY).setFontSize(fBtnW < 120 ? "9px" : "11px");
            });

            this._syncUIValues();
        }

        update(time, delta) {
            if (this.backdrop) this.backdrop.update(time, delta);
        }
    }

    TLN.SettingsScene = SettingsScene;
})(window);
