(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class GameOverScene extends Phaser.Scene {
        constructor() {
            super({ key: "GameOverScene" });
        }

        init(data) {
            this.reason = (data && data.reason) || "Kegelapan menelan kesadaran Elias sebelum malam berakhir.";
        }

        create() {
            this.isLeaving = false;
            this.openedAt = performance.now();
            this.cameras.main.setBackgroundColor("#040305");
            this.cameras.main.fadeIn(700, 4, 3, 5);

            if (TLN.AudioSystem) {
                TLN.AudioSystem.setPaused(false);
                TLN.AudioSystem.playSceneAudio("gameover");
                TLN.AudioSystem.playGameOver();
            }

            const w = this.scale.width;
            const h = this.scale.height;

            this.bg = this.add.rectangle(0, 0, w, h, 0x050305).setOrigin(0, 0);
            this.grain = this.add.tileSprite(0, 0, w, h, "ui-grain").setOrigin(0, 0).setAlpha(0.18);
            this.vignette = this.add.image(0, 0, "ui-vignette").setOrigin(0, 0);

            // Faint Elias silhouette (player sprite tinted dark)
            this.silhouette = this.add.image(w / 2, h * 0.42, "player-down-idle-0")
                .setScale(3.5)
                .setTint(0x1b1114)
                .setAlpha(0.55);

            this.titleText = this.add.text(w / 2, h * 0.25, "GAME OVER", {
                fontFamily: "monospace",
                fontSize: "40px",
                fontStyle: "bold",
                color: "#a82d2d",
                stroke: "#040204",
                strokeThickness: 6,
                letterSpacing: 6
            }).setOrigin(0.5);

            this.reasonText = this.add.text(w / 2, h * 0.56, this.reason, {
                fontFamily: "monospace",
                fontSize: "12px",
                color: "#9c948c",
                align: "center",
                wordWrap: { width: Math.min(460, w - 48) }
            }).setOrigin(0.5);

            const hasSave = TLN.SaveSystem ? TLN.SaveSystem.hasSave() : false;
            const defs = [
                { id: "retry", label: "RETRY", enabled: true },
                { id: "checkpoint", label: "LOAD CHECKPOINT", enabled: hasSave },
                { id: "menu", label: "MAIN MENU", enabled: true }
            ];

            this.buttons = [];
            this.selectedIndex = 0;

            defs.forEach((def, idx) => {
                const bg = this.add.rectangle(0, 0, 220, 32, 0x110c0e, def.enabled ? 0.92 : 0.45)
                    .setStrokeStyle(1, def.enabled ? 0x5c2424 : 0x262022);
                const arrow = this.add.text(0, 0, ">", {
                    fontFamily: "monospace",
                    fontSize: "13px",
                    fontStyle: "bold",
                    color: "#b83b3b"
                }).setOrigin(0, 0.5).setVisible(false);
                const txt = this.add.text(0, 0, def.label, {
                    fontFamily: "monospace",
                    fontSize: "12px",
                    fontStyle: "bold",
                    color: def.enabled ? "#e2dad4" : "#4f4a48"
                }).setOrigin(0.5);

                if (def.enabled) {
                    bg.setInteractive({ useHandCursor: true });
                    bg.on("pointerover", () => {
                        if (this.isLeaving) return;
                        if (this.selectedIndex !== idx) {
                            this.selectedIndex = idx;
                            this._refreshButtons();
                            if (TLN.AudioSystem) TLN.AudioSystem.playHover();
                        }
                    });
                    bg.on("pointerdown", () => {
                        if (this.isLeaving) return;
                        this.selectedIndex = idx;
                        this._refreshButtons();
                        this._activate(def.id);
                    });
                }

                this.buttons.push({ def, bg, arrow, txt });
            });

            this._refreshButtons();

            this._onKeyDown = (ev) => {
                if (this.isLeaving) return;
                if (performance.now() - this.openedAt < 200) return;

                if (ev.code === "ArrowUp" || ev.code === "KeyW") {
                    ev.preventDefault();
                    this._move(-1);
                } else if (ev.code === "ArrowDown" || ev.code === "KeyS") {
                    ev.preventDefault();
                    this._move(1);
                } else if (ev.code === "Enter" || ev.code === "Space") {
                    if (ev.repeat) return;
                    ev.preventDefault();
                    const cur = this.buttons[this.selectedIndex];
                    if (cur && cur.def.enabled) this._activate(cur.def.id);
                }
            };
            window.addEventListener("keydown", this._onKeyDown);

            this._onResize = (size) => this._layout(size.width, size.height);
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                this.scale.off("resize", this._onResize);
                window.removeEventListener("keydown", this._onKeyDown);
            });

            this._layout(w, h);
        }

        _move(dir) {
            const len = this.buttons.length;
            let next = this.selectedIndex;
            for (let i = 0; i < len; i++) {
                next = (next + dir + len) % len;
                if (this.buttons[next].def.enabled) break;
            }
            if (next !== this.selectedIndex) {
                this.selectedIndex = next;
                this._refreshButtons();
                if (TLN.AudioSystem) TLN.AudioSystem.playHover();
            }
        }

        _refreshButtons() {
            this.buttons.forEach((b, idx) => {
                const sel = idx === this.selectedIndex && b.def.enabled;
                b.arrow.setVisible(sel);
                if (!b.def.enabled) return;
                b.bg.setFillStyle(sel ? 0x261114 : 0x110c0e, 0.92);
                b.bg.setStrokeStyle(1, sel ? 0xa83838 : 0x4f2424);
                b.txt.setColor(sel ? "#f5ede8" : "#c7beb8");
            });
        }

        _activate(id) {
            if (this.isLeaving) return;
            this.isLeaving = true;
            if (TLN.AudioSystem) TLN.AudioSystem.playClick();

            this.cameras.main.fadeOut(360, 4, 3, 5);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                if (id === "retry") {
                    if (TLN.SaveSystem) TLN.SaveSystem.clearRunSave();
                    if (TLN.AudioSystem) TLN.AudioSystem.playSceneAudio("gameplay");
                    this.scene.start("GameScene", { isNewGame: true });
                } else if (id === "checkpoint") {
                    if (TLN.AudioSystem) TLN.AudioSystem.playSceneAudio("gameplay");
                    this.scene.start("GameScene", { isNewGame: false, fromContinue: true, restoreHpIfZero: true });
                } else {
                    if (TLN.AudioSystem) TLN.AudioSystem.playSceneAudio("menu");
                    this.scene.start("MenuScene");
                }
            });
        }

        _layout(w, h) {
            this.bg.setSize(w, h);
            this.grain.setSize(w, h);
            this.vignette.setDisplaySize(w, h);

            this.titleText.setFontSize(w < 520 ? "28px" : "42px").setPosition(w / 2, h * 0.22);
            this.silhouette.setPosition(w / 2, h * 0.41);
            this.reasonText.setPosition(w / 2, h * 0.56).setWordWrapWidth(Math.min(460, w - 48));

            const startY = Math.max(this.reasonText.y + 42, h * 0.66);
            this.buttons.forEach((b, idx) => {
                const by = startY + idx * 40;
                b.bg.setPosition(w / 2, by);
                b.arrow.setPosition(w / 2 - 96, by);
                b.txt.setPosition(w / 2, by);
            });
        }

        update(time) {
            this.grain.tilePositionX = Math.floor((time * 0.06) % 128);
            this.grain.tilePositionY = Math.floor((time * 0.09) % 128);
        }
    }

    TLN.GameOverScene = GameOverScene;
})(window);
