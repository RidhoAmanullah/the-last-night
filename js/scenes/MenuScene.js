(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class MenuScene extends Phaser.Scene {
        constructor() {
            super({ key: "MenuScene" });
        }

        create() {
            this.isTransitioning = false;
            this.activeModal = null; // null | "newgame" | "corrupted"
            this.modalIndex = 1; // Default to CANCEL for safety on New Game modal
            this.openedAt = performance.now();

            this.cameras.main.setBackgroundColor("#050608");
            this.cameras.main.fadeIn(360, 5, 6, 8);

            if (TLN.AudioSystem) {
                TLN.AudioSystem.setPaused(false);
                TLN.AudioSystem.playSceneAudio("menu");
            }

            const w = this.scale.width;
            const h = this.scale.height;

            this.backdrop = new TLN.MenuBackdrop(this, {
                shadeAlpha: 0.62,
                parallaxAmount: 10,
                showRain: true
            });

            this.saveStatus = TLN.SaveSystem
                ? TLN.SaveSystem.getSaveStatus()
                : { status: "none", data: null, error: null };

            // Header
            this.titleText = this.add.text(0, 0, "THE LAST NIGHT", {
                fontFamily: "monospace",
                fontSize: "34px",
                fontStyle: "bold",
                color: "#e2ded4",
                stroke: "#040508",
                strokeThickness: 5,
                letterSpacing: 4
            }).setOrigin(0.5).setDepth(20);

            this.taglineText = this.add.text(0, 0, "Some memories should never be remembered.", {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "italic",
                color: "#8f8b81",
                stroke: "#040508",
                strokeThickness: 3
            }).setOrigin(0.5).setDepth(20);

            // Menu panel & items
            this.menuContainer = this.add.container(0, 0).setDepth(25);
            this.menuItems = [];
            this.selectedIndex = this.saveStatus.status === "ok" ? 1 : 0;

            const defs = [
                { id: "new_game", label: "NEW GAME", enabled: true },
                {
                    id: "continue",
                    label: "CONTINUE",
                    enabled: this.saveStatus.status !== "none",
                    corrupted: this.saveStatus.status === "corrupted"
                },
                { id: "endings", label: "ENDINGS", enabled: true },
                { id: "settings", label: "SETTINGS", enabled: true },
                { id: "credits", label: "CREDITS", enabled: true },
                { id: "title", label: "BACK TO TITLE", enabled: true }
            ];

            defs.forEach((def, idx) => {
                const row = this.add.container(0, idx * 42);

                const bg = this.add.rectangle(0, 0, 260, 34, 0x0d0f14, 0.72)
                    .setStrokeStyle(1, 0x2a2926);

                const accentBar = this.add.rectangle(-124, 0, 4, 24, 0x8c2626, 1)
                    .setVisible(false);

                const arrow = this.add.text(-110, 0, ">", {
                    fontFamily: "monospace",
                    fontSize: "15px",
                    fontStyle: "bold",
                    color: "#b83b3b"
                }).setOrigin(0, 0.5).setVisible(false);

                const labelColor = !def.enabled
                    ? "#4a4945"
                    : (def.corrupted ? "#b56969" : "#d8d3c8");

                const label = this.add.text(0, 0, def.label, {
                    fontFamily: "monospace",
                    fontSize: "15px",
                    fontStyle: "bold",
                    color: labelColor,
                    letterSpacing: 2
                }).setOrigin(0.5);

                row.add([bg, accentBar, arrow, label]);
                this.menuContainer.add(row);

                if (def.enabled) {
                    bg.setInteractive({ useHandCursor: true });
                    bg.on("pointerover", () => {
                        if (this.activeModal || this.isTransitioning) return;
                        if (this.selectedIndex !== idx) {
                            this.selectedIndex = idx;
                            this._refreshSelection();
                            if (TLN.AudioSystem) TLN.AudioSystem.playHover();
                        }
                    });
                    bg.on("pointerdown", () => {
                        if (this.activeModal || this.isTransitioning) return;
                        this.selectedIndex = idx;
                        this._refreshSelection();
                        this._activateItem(def);
                    });
                }

                this.menuItems.push({ def, row, bg, accentBar, arrow, label });
            });

            // Save status hint below menu
            this.saveMetaText = this.add.text(0, 0, this._buildSaveMetaLabel(), {
                fontFamily: "monospace",
                fontSize: "10px",
                color: this.saveStatus.status === "corrupted" ? "#b85c5c" : "#7a766e",
                align: "center"
            }).setOrigin(0.5).setDepth(20);

            // Footer
            this.controlsHint = this.add.text(0, 0, "[UP/DOWN] NAVIGATE   [ENTER] SELECT   [ESC] BACK", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#5e5c56"
            }).setOrigin(0.5).setDepth(20);

            this.studioText = this.add.text(0, 0, "yd0oStudio", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#736f66"
            }).setOrigin(0.5).setDepth(20);

            this._createConfirmModals();
            this._refreshSelection();

            this._onKeyDown = (ev) => this._handleKeyDown(ev);
            window.addEventListener("keydown", this._onKeyDown);

            this._onResize = (size) => this._layout(size.width, size.height);
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                this.scale.off("resize", this._onResize);
                window.removeEventListener("keydown", this._onKeyDown);
                if (this.backdrop) this.backdrop.destroy();
            });

            this._layout(w, h);
        }

        _buildSaveMetaLabel() {
            if (this.saveStatus.status === "ok" && this.saveStatus.data) {
                const d = this.saveStatus.data;
                const room = (d.activeRoomId || "living_room").replace(/_/g, " ").toUpperCase();
                let dateStr = "";
                if (d.savedAt) {
                    try {
                        const dt = new Date(d.savedAt);
                        dateStr = ` · ${dt.toLocaleDateString()} ${dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
                    } catch (_) {}
                }
                return `LAST SAVE: ${room}${dateStr}`;
            }
            if (this.saveStatus.status === "corrupted") {
                return "SAVE FILE CORRUPTED — SELECT CONTINUE FOR DETAILS";
            }
            return "NO SAVED PROGRESS";
        }

        _refreshSelection() {
            this.menuItems.forEach((item, idx) => {
                const isSel = idx === this.selectedIndex;
                const enabled = item.def.enabled;

                item.accentBar.setVisible(isSel && enabled);
                item.arrow.setVisible(isSel && enabled);

                if (!enabled) {
                    item.bg.setFillStyle(0x0a0b0f, 0.45);
                    item.bg.setStrokeStyle(1, 0x1e1f24);
                    item.label.setColor("#4a4945");
                    item.row.x = 0;
                    return;
                }

                if (isSel) {
                    item.bg.setFillStyle(0x181316, 0.92);
                    item.bg.setStrokeStyle(1, item.def.corrupted ? 0x993838 : 0x7d2929);
                    item.label.setColor(item.def.corrupted ? "#e08787" : "#f2eee4");
                    this.tweens.killTweensOf(item.row);
                    this.tweens.add({
                        targets: item.row,
                        x: 6,
                        duration: 110,
                        ease: "Sine.easeOut"
                    });
                } else {
                    item.bg.setFillStyle(0x0c0e13, 0.72);
                    item.bg.setStrokeStyle(1, 0x2b2a28);
                    item.label.setColor(item.def.corrupted ? "#b56969" : "#b8b3a8");
                    this.tweens.killTweensOf(item.row);
                    this.tweens.add({
                        targets: item.row,
                        x: 0,
                        duration: 110,
                        ease: "Sine.easeOut"
                    });
                }
            });
        }

        _createConfirmModals() {
            this.modalGroup = this.add.container(0, 0).setDepth(60).setVisible(false);

            this.modalBackdrop = this.add.rectangle(0, 0, 100, 100, 0x020305, 0.82)
                .setOrigin(0, 0)
                .setInteractive();
            this.modalBackdrop.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
            });

            this.modalPanel = this.add.rectangle(0, 0, 420, 210, 0x0b0c10, 0.98)
                .setStrokeStyle(2, 0x6e2727);

            this.modalTitle = this.add.text(0, 0, "START A NEW GAME?", {
                fontFamily: "monospace",
                fontSize: "16px",
                fontStyle: "bold",
                color: "#e6dfd3",
                align: "center"
            }).setOrigin(0.5);

            this.modalBody = this.add.text(0, 0, "Your previous progress may be overwritten.", {
                fontFamily: "monospace",
                fontSize: "12px",
                color: "#a8a296",
                align: "center",
                wordWrap: { width: 370 }
            }).setOrigin(0.5);

            this.modalYesBg = this.add.rectangle(0, 0, 184, 34, 0x291315, 1)
                .setStrokeStyle(1, 0x8c2e2e)
                .setInteractive({ useHandCursor: true });
            this.modalYesText = this.add.text(0, 0, "YES, START NEW GAME", {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: "#f0e6e4"
            }).setOrigin(0.5);

            this.modalNoBg = this.add.rectangle(0, 0, 130, 34, 0x14161c, 1)
                .setStrokeStyle(1, 0x4b4a46)
                .setInteractive({ useHandCursor: true });
            this.modalNoText = this.add.text(0, 0, "CANCEL", {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: "#d4cfc4"
            }).setOrigin(0.5);

            this.modalYesBg.on("pointerover", () => {
                this.modalIndex = 0;
                this._refreshModalButtons();
            });
            this.modalNoBg.on("pointerover", () => {
                this.modalIndex = 1;
                this._refreshModalButtons();
            });
            this.modalYesBg.on("pointerdown", () => this._confirmModalYes());
            this.modalNoBg.on("pointerdown", () => this._closeModal());

            this.modalGroup.add([
                this.modalBackdrop, this.modalPanel, this.modalTitle, this.modalBody,
                this.modalYesBg, this.modalYesText, this.modalNoBg, this.modalNoText
            ]);
        }

        _openModal(type) {
            this.activeModal = type;
            this.modalIndex = 1;
            if (type === "newgame") {
                this.modalTitle.setText("START A NEW GAME?");
                this.modalBody.setText("Your previous progress may be overwritten.");
                this.modalYesText.setText("YES, START NEW GAME");
                this.modalNoText.setText("CANCEL");
            } else if (type === "corrupted") {
                this.modalTitle.setText("SAVE DATA INVALID");
                this.modalBody.setText(
                    (this.saveStatus && this.saveStatus.error) ||
                    "Saved game data could not be loaded because it is corrupted."
                );
                this.modalYesText.setText("DELETE CORRUPTED SAVE");
                this.modalNoText.setText("CLOSE");
            }
            this.modalGroup.setVisible(true);
            this._layoutModal(this.scale.width, this.scale.height);
            this._refreshModalButtons();
        }

        _closeModal() {
            if (!this.activeModal) return;
            if (TLN.AudioSystem) TLN.AudioSystem.playBack();
            this.activeModal = null;
            this.modalGroup.setVisible(false);
        }

        _refreshModalButtons() {
            const yesSel = this.modalIndex === 0;
            this.modalYesBg.setFillStyle(yesSel ? 0x42191c : 0x221214, 1);
            this.modalYesBg.setStrokeStyle(yesSel ? 2 : 1, yesSel ? 0xc44343 : 0x6e2a2a);
            this.modalNoBg.setFillStyle(!yesSel ? 0x22252e : 0x13151b, 1);
            this.modalNoBg.setStrokeStyle(!yesSel ? 2 : 1, !yesSel ? 0x9c9689 : 0x40403c);
        }

        _confirmModalYes() {
            if (this.isTransitioning) return;
            if (this.activeModal === "newgame") {
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                if (TLN.SaveSystem) {
                    TLN.SaveSystem.clearRunSave();
                }
                this.activeModal = null;
                this.modalGroup.setVisible(false);
                this._transitionTo("GameScene", { isNewGame: true }, "gameplay");
            } else if (this.activeModal === "corrupted") {
                if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                if (TLN.SaveSystem) {
                    TLN.SaveSystem.clearRunSave();
                }
                this.saveStatus = TLN.SaveSystem.getSaveStatus();
                const contItem = this.menuItems.find(m => m.def.id === "continue");
                if (contItem) {
                    contItem.def.enabled = false;
                    contItem.def.corrupted = false;
                    contItem.bg.disableInteractive();
                }
                this.saveMetaText.setText(this._buildSaveMetaLabel()).setColor("#7a766e");
                if (this.selectedIndex === 1) this.selectedIndex = 0;
                this._refreshSelection();
                this.activeModal = null;
                this.modalGroup.setVisible(false);
            }
        }

        _activateItem(def) {
            if (this.isTransitioning) return;
            if (!def.enabled) return;

            if (TLN.AudioSystem) TLN.AudioSystem.playClick();

            switch (def.id) {
                case "new_game":
                    this._openModal("newgame");
                    break;
                case "continue":
                    if (def.corrupted) {
                        this._openModal("corrupted");
                    } else {
                        this._transitionTo("GameScene", { isNewGame: false, fromContinue: true }, "gameplay");
                    }
                    break;
                case "endings":
                    this._transitionTo("EndingsScene");
                    break;
                case "settings":
                    this._transitionTo("SettingsScene", { returnTo: "MenuScene" });
                    break;
                case "credits":
                    this._transitionTo("CreditsScene");
                    break;
                case "title":
                    this._transitionTo("TitleScene");
                    break;
            }
        }

        _transitionTo(sceneKey, data = {}, audioMode = null) {
            if (this.isTransitioning) return;
            this.isTransitioning = true;

            this.cameras.main.fadeOut(320, 5, 6, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                if (audioMode && TLN.AudioSystem) {
                    TLN.AudioSystem.playSceneAudio(audioMode);
                }
                this.scene.start(sceneKey, data);
            });
        }

        _moveSelection(dir) {
            const count = this.menuItems.length;
            let next = this.selectedIndex;
            for (let i = 0; i < count; i++) {
                next = (next + dir + count) % count;
                if (this.menuItems[next].def.enabled) break;
            }
            if (next !== this.selectedIndex) {
                this.selectedIndex = next;
                this._refreshSelection();
                if (TLN.AudioSystem) TLN.AudioSystem.playHover();
            }
        }

        _handleKeyDown(ev) {
            if (this.isTransitioning) return;
            if (performance.now() - this.openedAt < 140) return;

            if (this.activeModal) {
                if (ev.repeat) return;
                if (ev.code === "Escape") {
                    ev.preventDefault();
                    this._closeModal();
                    return;
                }
                if (ev.code === "ArrowLeft" || ev.code === "ArrowRight" || ev.code === "ArrowUp" || ev.code === "ArrowDown" || ev.code === "Tab" || ev.code === "KeyA" || ev.code === "KeyD") {
                    ev.preventDefault();
                    this.modalIndex = this.modalIndex === 0 ? 1 : 0;
                    this._refreshModalButtons();
                    if (TLN.AudioSystem) TLN.AudioSystem.playHover();
                    return;
                }
                if (ev.code === "Enter" || ev.code === "Space") {
                    ev.preventDefault();
                    if (this.modalIndex === 0) {
                        this._confirmModalYes();
                    } else {
                        this._closeModal();
                    }
                }
                return;
            }

            if (ev.code === "ArrowUp" || ev.code === "KeyW") {
                ev.preventDefault();
                this._moveSelection(-1);
            } else if (ev.code === "ArrowDown" || ev.code === "KeyS") {
                ev.preventDefault();
                this._moveSelection(1);
            } else if (ev.code === "Enter" || ev.code === "Space") {
                if (ev.repeat) return;
                ev.preventDefault();
                const current = this.menuItems[this.selectedIndex];
                if (current) this._activateItem(current.def);
            } else if (ev.code === "Escape") {
                if (ev.repeat) return;
                ev.preventDefault();
                if (TLN.AudioSystem) TLN.AudioSystem.playBack();
                this._transitionTo("TitleScene");
            }
        }

        _layout(w, h) {
            if (this.backdrop) this.backdrop.resize(w, h);

            const compact = h < 500 || w < 560;
            this.titleText.setFontSize(w < 520 ? "26px" : "36px");
            this.titleText.setPosition(w / 2, compact ? 42 : Math.max(54, h * 0.14));

            this.taglineText.setFontSize(w < 520 ? "10px" : "11px");
            this.taglineText.setPosition(w / 2, this.titleText.y + (w < 520 ? 24 : 30));

            const spacing = compact ? 34 : 40;
            const btnW = Math.min(280, w - 48);
            const btnH = compact ? 28 : 34;

            this.menuItems.forEach((item, idx) => {
                item.row.y = idx * spacing;
                item.bg.setSize(btnW, btnH);
                item.accentBar.setPosition(-btnW / 2 + 6, 0).setSize(4, btnH - 8);
                item.arrow.setPosition(-btnW / 2 + 16, 0);
                item.label.setFontSize(compact ? "13px" : "15px");
            });

            const totalMenuH = (this.menuItems.length - 1) * spacing;
            const startY = Math.max(this.taglineText.y + 38, h * 0.52 - totalMenuH / 2);
            this.menuContainer.setPosition(w / 2, startY);

            this.saveMetaText.setPosition(w / 2, startY + totalMenuH + (compact ? 26 : 34));
            this.saveMetaText.setWordWrapWidth(Math.max(240, w - 40));

            this.controlsHint.setFontSize(w < 520 ? "9px" : "10px");
            this.controlsHint.setPosition(w / 2, h - 38);
            this.studioText.setPosition(w / 2, h - 18);

            this._layoutModal(w, h);
        }

        _layoutModal(w, h) {
            this.modalBackdrop.setSize(w, h);
            const mw = Math.min(430, w - 28);
            const mh = 205;
            this.modalPanel.setPosition(w / 2, h / 2).setSize(mw, mh);
            this.modalTitle.setPosition(w / 2, h / 2 - 58);
            this.modalBody.setPosition(w / 2, h / 2 - 14).setWordWrapWidth(mw - 42);

            const stacked = mw < 350;
            const yesW = stacked ? mw - 44 : 186;
            const noW = stacked ? mw - 44 : 130;

            if (stacked) {
                this.modalYesBg.setPosition(w / 2, h / 2 + 34).setSize(yesW, 30);
                this.modalYesText.setPosition(w / 2, h / 2 + 34);
                this.modalNoBg.setPosition(w / 2, h / 2 + 72).setSize(noW, 30);
                this.modalNoText.setPosition(w / 2, h / 2 + 72);
            } else {
                this.modalYesBg.setPosition(w / 2 - 76, h / 2 + 50).setSize(yesW, 34);
                this.modalYesText.setPosition(w / 2 - 76, h / 2 + 50);
                this.modalNoBg.setPosition(w / 2 + 102, h / 2 + 50).setSize(noW, 34);
                this.modalNoText.setPosition(w / 2 + 102, h / 2 + 50);
            }
        }

        update(time, delta) {
            if (this.backdrop) this.backdrop.update(time, delta);
        }
    }

    TLN.MenuScene = MenuScene;
})(window);
