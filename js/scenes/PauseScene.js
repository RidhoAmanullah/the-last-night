(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class PauseScene extends Phaser.Scene {
        constructor() {
            super({ key: "PauseScene" });
        }

        create() {
            this.openedAt = performance.now();
            this.confirmOpen = false;
            this.confirmIndex = 1; // CANCEL default
            this.selectedIndex = 0;
            this.isLeaving = false;

            const w = this.scale.width;
            const h = this.scale.height;

            // Block all pointer events from falling through to paused GameScene/UIScene
            this.backdrop = this.add.rectangle(0, 0, w, h, 0x030407, 0.76)
                .setOrigin(0, 0)
                .setDepth(0)
                .setInteractive();
            this.backdrop.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
            });

            this.panel = this.add.rectangle(0, 0, 320, 310, 0x0b0c11, 0.96)
                .setStrokeStyle(2, 0x5c2929)
                .setDepth(5);

            this.titleText = this.add.text(0, 0, "PAUSED", {
                fontFamily: "monospace",
                fontSize: "22px",
                fontStyle: "bold",
                color: "#e2ded4",
                letterSpacing: 4
            }).setOrigin(0.5).setDepth(10);

            this.ruleLine = this.add.rectangle(0, 0, 180, 1, 0x6b2828, 0.7).setDepth(10);

            this.menuButtons = [];
            const defs = [
                { id: "resume", label: "RESUME" },
                { id: "settings", label: "SETTINGS" },
                { id: "save", label: "SAVE GAME" },
                { id: "main_menu", label: "MAIN MENU" }
            ];

            defs.forEach((def, idx) => {
                const bg = this.add.rectangle(0, 0, 220, 34, 0x12141b, 1)
                    .setStrokeStyle(1, 0x33353e)
                    .setDepth(10)
                    .setInteractive({ useHandCursor: true });
                const arrow = this.add.text(0, 0, ">", {
                    fontFamily: "monospace",
                    fontSize: "13px",
                    fontStyle: "bold",
                    color: "#b83b3b"
                }).setOrigin(0, 0.5).setDepth(11).setVisible(false);
                const txt = this.add.text(0, 0, def.label, {
                    fontFamily: "monospace",
                    fontSize: "13px",
                    fontStyle: "bold",
                    color: "#dcd7cb",
                    letterSpacing: 1
                }).setOrigin(0.5).setDepth(11);

                bg.on("pointerover", () => {
                    if (this.confirmOpen || this.isLeaving) return;
                    if (this.selectedIndex !== idx) {
                        this.selectedIndex = idx;
                        this._refreshButtons();
                        if (TLN.AudioSystem) TLN.AudioSystem.playHover();
                    }
                });
                bg.on("pointerdown", () => {
                    if (this.confirmOpen || this.isLeaving) return;
                    this.selectedIndex = idx;
                    this._refreshButtons();
                    this._activate(def.id);
                });

                this.menuButtons.push({ def, bg, arrow, txt });
            });

            this.statusText = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#c7a454"
            }).setOrigin(0.5).setDepth(10);

            this._createConfirmModal();
            this._refreshButtons();

            this._onKeyDown = (ev) => this._handleKeyDown(ev);
            window.addEventListener("keydown", this._onKeyDown);

            this._onResize = (size) => this._layout(size.width, size.height);
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                this.scale.off("resize", this._onResize);
                window.removeEventListener("keydown", this._onKeyDown);
            });

            this._layout(w, h);
        }

        onReturnFromSettings() {
            this.openedAt = performance.now();
        }

        _createConfirmModal() {
            this.confirmGroup = this.add.container(0, 0).setDepth(30).setVisible(false);

            this.confirmBg = this.add.rectangle(0, 0, 100, 100, 0x020305, 0.78)
                .setOrigin(0, 0)
                .setInteractive();
            this.confirmBg.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
            });

            this.confirmPanel = this.add.rectangle(0, 0, 380, 185, 0x0b0c11, 0.98)
                .setStrokeStyle(2, 0x7d2929);

            this.confirmTitle = this.add.text(0, 0, "RETURN TO MAIN MENU?", {
                fontFamily: "monospace",
                fontSize: "15px",
                fontStyle: "bold",
                color: "#e6dfd3"
            }).setOrigin(0.5);

            this.confirmBody = this.add.text(0, 0, "Unsaved progress may be lost.", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#a8a296",
                align: "center",
                wordWrap: { width: 340 }
            }).setOrigin(0.5);

            this.confirmYesBg = this.add.rectangle(0, 0, 118, 32, 0x2b1315, 1)
                .setStrokeStyle(1, 0x8c2e2e)
                .setInteractive({ useHandCursor: true });
            this.confirmYesTxt = this.add.text(0, 0, "YES", {
                fontFamily: "monospace",
                fontSize: "12px",
                fontStyle: "bold",
                color: "#f0e6e4"
            }).setOrigin(0.5);

            this.confirmNoBg = this.add.rectangle(0, 0, 118, 32, 0x151820, 1)
                .setStrokeStyle(1, 0x4b4a46)
                .setInteractive({ useHandCursor: true });
            this.confirmNoTxt = this.add.text(0, 0, "CANCEL", {
                fontFamily: "monospace",
                fontSize: "12px",
                fontStyle: "bold",
                color: "#d4cfc4"
            }).setOrigin(0.5);

            this.confirmYesBg.on("pointerover", () => {
                this.confirmIndex = 0;
                this._refreshConfirmButtons();
            });
            this.confirmNoBg.on("pointerover", () => {
                this.confirmIndex = 1;
                this._refreshConfirmButtons();
            });
            this.confirmYesBg.on("pointerdown", () => this._exitToMainMenu());
            this.confirmNoBg.on("pointerdown", () => this._closeConfirm());

            this.confirmGroup.add([
                this.confirmBg, this.confirmPanel, this.confirmTitle, this.confirmBody,
                this.confirmYesBg, this.confirmYesTxt, this.confirmNoBg, this.confirmNoTxt
            ]);
        }

        _openConfirm() {
            this.confirmOpen = true;
            this.confirmIndex = 1;
            this.confirmGroup.setVisible(true);
            this._refreshConfirmButtons();
            this._layoutConfirm(this.scale.width, this.scale.height);
        }

        _closeConfirm() {
            if (!this.confirmOpen) return;
            if (TLN.AudioSystem) TLN.AudioSystem.playBack();
            this.confirmOpen = false;
            this.confirmGroup.setVisible(false);
        }

        _refreshConfirmButtons() {
            const yesSel = this.confirmIndex === 0;
            this.confirmYesBg.setFillStyle(yesSel ? 0x42191c : 0x221214, 1);
            this.confirmYesBg.setStrokeStyle(yesSel ? 2 : 1, yesSel ? 0xc44343 : 0x6e2a2a);
            this.confirmNoBg.setFillStyle(!yesSel ? 0x22252e : 0x13151b, 1);
            this.confirmNoBg.setStrokeStyle(!yesSel ? 2 : 1, !yesSel ? 0x9c9689 : 0x40403c);
        }

        _refreshButtons() {
            this.menuButtons.forEach((btn, idx) => {
                const sel = idx === this.selectedIndex;
                btn.arrow.setVisible(sel);
                btn.bg.setFillStyle(sel ? 0x1d1417 : 0x11131a, 1);
                btn.bg.setStrokeStyle(1, sel ? 0x993535 : 0x2e3038);
                btn.txt.setColor(sel ? "#f2eee4" : "#b8b3a8");
            });
        }

        _activate(id) {
            if (this.isLeaving) return;

            if (id === "resume") {
                this._resumeGame();
            } else if (id === "settings") {
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                this.scene.setVisible(false);
                this.scene.pause();
                this.scene.launch("SettingsScene", { returnTo: "PauseScene" });
            } else if (id === "save") {
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                const gs = this.scene.get("GameScene");
                const ok = TLN.SaveSystem && gs ? TLN.SaveSystem.save(gs) : false;
                this.statusText
                    .setText(ok ? "Game saved successfully." : "Failed to save game.")
                    .setColor(ok ? "#7ec483" : "#d96666");
            } else if (id === "main_menu") {
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                this._openConfirm();
            }
        }

        _resumeGame() {
            if (this.isLeaving) return;
            this.isLeaving = true;
            if (TLN.AudioSystem) {
                TLN.AudioSystem.playBack();
                TLN.AudioSystem.setPaused(false);
            }
            const gs = this.scene.get("GameScene");
            if (gs && gs.onResumeFromPause) {
                gs.onResumeFromPause();
            }
            this.scene.resume("UIScene");
            this.scene.resume("GameScene");
            this.scene.stop();
        }

        _exitToMainMenu() {
            if (this.isLeaving) return;
            this.isLeaving = true;
            if (TLN.AudioSystem) {
                TLN.AudioSystem.playClick();
                TLN.AudioSystem.setPaused(false);
            }
            this.cameras.main.fadeOut(280, 5, 6, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                this.scene.stop("UIScene");
                this.scene.stop("GameScene");
                this.scene.stop();
                this.scene.start("MenuScene");
            });
        }

        _handleKeyDown(ev) {
            if (this.isLeaving || this.scene.isPaused()) return;
            if (performance.now() - this.openedAt < 150) return;

            if (this.confirmOpen) {
                if (ev.repeat) return;
                if (ev.code === "Escape") {
                    ev.preventDefault();
                    this._closeConfirm();
                } else if (ev.code === "ArrowLeft" || ev.code === "ArrowRight" || ev.code === "Tab" || ev.code === "KeyA" || ev.code === "KeyD") {
                    ev.preventDefault();
                    this.confirmIndex = this.confirmIndex === 0 ? 1 : 0;
                    this._refreshConfirmButtons();
                    if (TLN.AudioSystem) TLN.AudioSystem.playHover();
                } else if (ev.code === "Enter" || ev.code === "Space") {
                    ev.preventDefault();
                    if (this.confirmIndex === 0) this._exitToMainMenu();
                    else this._closeConfirm();
                }
                return;
            }

            if (ev.code === "Escape") {
                if (ev.repeat) return;
                ev.preventDefault();
                this._resumeGame();
            } else if (ev.code === "ArrowUp" || ev.code === "KeyW") {
                ev.preventDefault();
                this.selectedIndex = (this.selectedIndex - 1 + this.menuButtons.length) % this.menuButtons.length;
                this._refreshButtons();
                if (TLN.AudioSystem) TLN.AudioSystem.playHover();
            } else if (ev.code === "ArrowDown" || ev.code === "KeyS") {
                ev.preventDefault();
                this.selectedIndex = (this.selectedIndex + 1) % this.menuButtons.length;
                this._refreshButtons();
                if (TLN.AudioSystem) TLN.AudioSystem.playHover();
            } else if (ev.code === "Enter" || ev.code === "Space") {
                if (ev.repeat) return;
                ev.preventDefault();
                const current = this.menuButtons[this.selectedIndex];
                if (current) this._activate(current.def.id);
            }
        }

        _layout(w, h) {
            this.backdrop.setSize(w, h);
            const pw = Math.min(340, w - 32);
            const ph = Math.min(320, h - 32);
            const cx = w / 2;
            const cy = h / 2;

            this.panel.setPosition(cx, cy).setSize(pw, ph);
            this.titleText.setPosition(cx, cy - ph / 2 + 34);
            this.ruleLine.setPosition(cx, cy - ph / 2 + 56).setSize(pw - 70, 1);

            const btnW = Math.min(230, pw - 48);
            const startY = cy - 46;
            const gap = ph < 290 ? 38 : 44;

            this.menuButtons.forEach((btn, idx) => {
                const by = startY + idx * gap;
                btn.bg.setPosition(cx, by).setSize(btnW, 32);
                btn.arrow.setPosition(cx - btnW / 2 + 12, by);
                btn.txt.setPosition(cx, by);
            });

            this.statusText.setPosition(cx, cy + ph / 2 - 22);
            this._layoutConfirm(w, h);
        }

        _layoutConfirm(w, h) {
            this.confirmBg.setSize(w, h);
            const cw = Math.min(380, w - 28);
            this.confirmPanel.setPosition(w / 2, h / 2).setSize(cw, 180);
            this.confirmTitle.setPosition(w / 2, h / 2 - 48);
            this.confirmBody.setPosition(w / 2, h / 2 - 14).setWordWrapWidth(cw - 40);
            this.confirmYesBg.setPosition(w / 2 - 68, h / 2 + 40);
            this.confirmYesTxt.setPosition(w / 2 - 68, h / 2 + 40);
            this.confirmNoBg.setPosition(w / 2 + 68, h / 2 + 40);
            this.confirmNoTxt.setPosition(w / 2 + 68, h / 2 + 40);
        }
    }

    TLN.PauseScene = PauseScene;
})(window);
