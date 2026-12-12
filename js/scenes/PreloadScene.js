(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class PreloadScene extends Phaser.Scene {
        constructor() {
            super({ key: "PreloadScene" });
        }

        init() {
            this.hasError = false;
            this.errorMessage = "";
            this.loaderRatio = 0;
            this.textureRatio = 0;
            this.transitioning = false;
        }

        preload() {
            this.cameras.main.setBackgroundColor("#050608");
            this._buildUI();

            if (TLN.AudioSystem) {
                TLN.AudioSystem.playSceneAudio("loading");
            }

            // Track Phaser Loader events for any external assets
            this.load.on("progress", (val) => {
                this.loaderRatio = Phaser.Math.Clamp(val, 0, 1);
                this._updateProgressUI();
            });

            this.load.on("loaderror", (file) => {
                this.hasError = true;
                const name = file && (file.key || file.url) ? (file.key || file.url) : "asset";
                this.errorMessage = `Failed to load resource: ${name}`;
                this._showErrorState(this.errorMessage);
            });

            // Optional external asset manifest (empty by default when using procedural pixel art)
            const externalAssets = Array.isArray(TLN.EXTERNAL_ASSETS) ? TLN.EXTERNAL_ASSETS : [];
            externalAssets.forEach((entry) => {
                if (!entry || !entry.key || !entry.url) return;
                if (entry.type === "audio") {
                    this.load.audio(entry.key, entry.url);
                } else {
                    this.load.image(entry.key, entry.url);
                }
            });
        }

        create() {
            if (this.hasError) return;
            this.loaderRatio = 1;
            this._updateProgressUI();

            // Run procedural pixel-art generation batches step-by-step for real progress tracking
            this._runTextureBatches();
        }

        _buildUI() {
            const w = this.scale.width;
            const h = this.scale.height;

            this.bgRect = this.add.rectangle(0, 0, w, h, 0x050608).setOrigin(0, 0);

            // Subtle film grain generated directly on a lightweight Graphics overlay
            this.grainGfx = this.add.graphics().setAlpha(0.08);
            this._drawGrainOverlay(w, h);

            // Subtle vignette frame
            this.flickerOverlay = this.add.rectangle(0, 0, w, h, 0x0b0c10, 0).setOrigin(0, 0);

            this.titleText = this.add.text(w / 2, h * 0.38, "THE LAST NIGHT", {
                fontFamily: "monospace",
                fontSize: "28px",
                fontStyle: "bold",
                color: "#d8d4ca",
                letterSpacing: 4
            }).setOrigin(0.5);

            this.loadingLabel = this.add.text(w / 2, h * 0.50, "LOADING...", {
                fontFamily: "monospace",
                fontSize: "13px",
                color: "#8a877e"
            }).setOrigin(0.5);

            // Minimalist loading indicator (3 subtle pixel dots)
            this.spinnerText = this.add.text(w / 2, h * 0.56, "[ ·  ·  · ]", {
                fontFamily: "monospace",
                fontSize: "12px",
                color: "#6e6b64"
            }).setOrigin(0.5);

            // Progress bar
            this.barW = Math.min(340, Math.max(200, w - 80));
            this.barH = 8;
            this.barBg = this.add.rectangle(w / 2, h * 0.66, this.barW, this.barH, 0x11131a, 1)
                .setStrokeStyle(1, 0x383633);
            this.barFill = this.add.rectangle(w / 2 - this.barW / 2 + 1, h * 0.66, 0, this.barH - 2, 0x9c9689, 1)
                .setOrigin(0, 0.5);

            this.pctText = this.add.text(w / 2, h * 0.71, "0%", {
                fontFamily: "monospace",
                fontSize: "12px",
                color: "#b8b3a6"
            }).setOrigin(0.5);

            this.statusText = this.add.text(w / 2, h * 0.76, "Preparing assets...", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#5c5a54"
            }).setOrigin(0.5);

            // Error container (hidden unless asset load fails)
            this.errorGroup = this.add.container(0, 0).setVisible(false);
            this.errorText = this.add.text(w / 2, h * 0.56, "", {
                fontFamily: "monospace",
                fontSize: "12px",
                color: "#c96565",
                align: "center",
                wordWrap: { width: Math.min(440, w - 48) }
            }).setOrigin(0.5);

            this.retryBtnBg = this.add.rectangle(w / 2, h * 0.67, 150, 32, 0x1a1114, 1)
                .setStrokeStyle(1, 0x8c2f2f)
                .setInteractive({ useHandCursor: true });
            this.retryBtnText = this.add.text(w / 2, h * 0.67, "RETRY", {
                fontFamily: "monospace",
                fontSize: "12px",
                fontStyle: "bold",
                color: "#e6dcd8"
            }).setOrigin(0.5);

            this.retryBtnBg.on("pointerover", () => this.retryBtnBg.setFillStyle(0x2b171b, 1));
            this.retryBtnBg.on("pointerout", () => this.retryBtnBg.setFillStyle(0x1a1114, 1));
            this.retryBtnBg.on("pointerdown", () => this._retry());

            this.errorGroup.add([this.errorText, this.retryBtnBg, this.retryBtnText]);

            this._onResize = (size) => this._layout(size.width, size.height);
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                this.scale.off("resize", this._onResize);
            });

            this._layout(w, h);
        }

        _drawGrainOverlay(w, h) {
            this.grainGfx.clear();
            for (let i = 0; i < 240; i++) {
                const gx = Math.floor(Math.random() * w);
                const gy = Math.floor(Math.random() * h);
                this.grainGfx.fillStyle(0xffffff, Math.random() * 0.28);
                this.grainGfx.fillRect(gx, gy, 2, 2);
            }
        }

        _layout(w, h) {
            this.bgRect.setSize(w, h);
            this.flickerOverlay.setSize(w, h);

            const compact = w < 520;
            this.titleText.setFontSize(compact ? "22px" : "30px");
            this.titleText.setPosition(w / 2, h * 0.37);
            this.loadingLabel.setPosition(w / 2, h * 0.49);
            this.spinnerText.setPosition(w / 2, h * 0.55);

            this.barW = Math.min(340, Math.max(180, w - 72));
            this.barBg.setPosition(w / 2, h * 0.65).setSize(this.barW, this.barH);
            this.barFill.setPosition(w / 2 - this.barW / 2 + 1, h * 0.65);
            this.pctText.setPosition(w / 2, h * 0.70);
            this.statusText.setPosition(w / 2, h * 0.75);

            this.errorText.setPosition(w / 2, h * 0.56).setWordWrapWidth(Math.min(440, w - 48));
            this.retryBtnBg.setPosition(w / 2, h * 0.67);
            this.retryBtnText.setPosition(w / 2, h * 0.67);

            this._updateProgressUI();
        }

        _updateProgressUI() {
            const hasExt = Array.isArray(TLN.EXTERNAL_ASSETS) && TLN.EXTERNAL_ASSETS.length > 0;
            const total = hasExt ? (this.loaderRatio * 0.35 + this.textureRatio * 0.65) : this.textureRatio;
            const clamped = Phaser.Math.Clamp(total, 0, 1);
            const pct = Math.round(clamped * 100);

            if (this.barFill) {
                const maxFill = Math.max(0, this.barW - 2);
                this.barFill.setSize(Math.round(maxFill * clamped), this.barH - 2);
            }
            if (this.pctText) {
                this.pctText.setText(`${pct}%`);
            }
        }

        _runTextureBatches() {
            const batches = TLN.TextureGenerator && TLN.TextureGenerator.getGenerationBatches
                ? TLN.TextureGenerator.getGenerationBatches()
                : [{ label: "Generating textures...", run: (s) => TLN.TextureGenerator.generateAllTextures(s) }];

            let idx = 0;
            const step = () => {
                if (this.hasError || !this.scene || !this.scene.isActive()) return;
                if (idx >= batches.length) {
                    this.textureRatio = 1;
                    this._updateProgressUI();
                    this.statusText.setText("Ready.");
                    this._finishLoading();
                    return;
                }

                const batch = batches[idx];
                this.statusText.setText(batch.label);
                try {
                    batch.run(this);
                } catch (err) {
                    this.hasError = true;
                    this._showErrorState(`Failed while ${batch.label.toLowerCase()} (${err && err.message ? err.message : "unknown error"})`);
                    return;
                }

                idx += 1;
                this.textureRatio = idx / batches.length;
                this._updateProgressUI();

                this.time.delayedCall(60, step);
            };

            this.time.delayedCall(40, step);
        }

        _showErrorState(msg) {
            this.loadingLabel.setText("LOADING FAILED");
            this.loadingLabel.setColor("#b55050");
            this.spinnerText.setVisible(false);
            this.barBg.setVisible(false);
            this.barFill.setVisible(false);
            this.pctText.setVisible(false);
            this.statusText.setVisible(false);
            this.errorText.setText(msg || "An error occurred while loading assets.");
            this.errorGroup.setVisible(true);
        }

        _retry() {
            if (TLN.AudioSystem) TLN.AudioSystem.playClick();
            this.scene.restart();
        }

        _finishLoading() {
            if (this.transitioning) return;
            this.transitioning = true;

            this.time.delayedCall(260, () => {
                this.cameras.main.fadeOut(420, 5, 6, 8);
                this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                    this.scene.start("SplashScene");
                });
            });
        }

        update(time) {
            // Subtle light flicker & minimalist animated indicator
            if (!this.hasError) {
                const flick = Math.sin(time * 0.008) * 0.015 + (Math.sin(time * 0.037) > 0.96 ? 0.04 : 0);
                this.flickerOverlay.setAlpha(Math.max(0, flick));

                const frame = Math.floor(time / 320) % 4;
                const frames = ["[ ·  ·  · ]", "[ •  ·  · ]", "[ ·  •  · ]", "[ ·  ·  • ]"];
                this.spinnerText.setText(frames[frame]);
            }
        }
    }

    TLN.PreloadScene = PreloadScene;
})(window);
