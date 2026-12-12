(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class UIScene extends Phaser.Scene {
        constructor() {
            super({ key: "UIScene" });
        }

        create() {
            this.currentRoomId = null;
            this.gameScene = this.scene.get("GameScene");
            this.activeModal = null; // "dialog" | "inventory" | "keypad" | "note" | "escape"
            this.selectedItemId = null;
            this.keypadInput = "";
            this.keypadConfig = null;
            this.toastTimer = null;

            this._createVignetteTexture();
            this.vignette = this.add.image(0, 0, "ui-vignette").setOrigin(0, 0).setDepth(1);

            this._createHud();
            this._createHorrorOverlays();
            this._createToast();
            this._createDialogPanel();
            this._createInventoryModal();
            this._createKeypadModal();
            this._createNoteModal();
            this._createEscapeModal();

            this._bindEvents();
            this._layout(this.scale.width, this.scale.height);

            if (this.gameScene && this.gameScene.onUIReady) {
                this.gameScene.onUIReady();
            }
        }

        _createVignetteTexture() {
            if (this.textures.exists("ui-vignette")) return;
            const tex = this.textures.createCanvas("ui-vignette", 256, 256);
            const ctx = tex.getContext();
            const grad = ctx.createRadialGradient(128, 128, 60, 128, 128, 155);
            grad.addColorStop(0, "rgba(0, 0, 0, 0)");
            grad.addColorStop(0.65, "rgba(4, 5, 8, 0.25)");
            grad.addColorStop(1, "rgba(3, 4, 7, 0.72)");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 256, 256);
            tex.refresh();
        }

        _createHud() {
            this.hudContainer = this.add.container(0, 0).setDepth(20);

            this.titleText = this.add.text(0, 0, "THE LAST NIGHT", {
                fontFamily: "monospace",
                fontSize: "14px",
                fontStyle: "bold",
                color: "#d4cdbd",
                stroke: "#050608",
                strokeThickness: 3
            });

            this.roomText = this.add.text(0, 18, "LIVING ROOM", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#b08e5a",
                stroke: "#050608",
                strokeThickness: 3
            });

            // HP Bar
            this.hpLabel = this.add.text(0, 36, "HP", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#c97a7a",
                stroke: "#050608",
                strokeThickness: 2
            });
            this.hpBg = this.add.rectangle(22, 41, 96, 8, 0x161215, 0.9).setOrigin(0, 0.5).setStrokeStyle(1, 0x4f3535);
            this.hpFill = this.add.rectangle(23, 41, 94, 6, 0x9e3232, 1).setOrigin(0, 0.5);

            // Battery Bar (juga bisa diklik untuk toggle senter)
            this.batLabel = this.add.text(0, 52, "SENTER [F]", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#d9c27e",
                stroke: "#050608",
                strokeThickness: 2
            });
            this.batBg = this.add.rectangle(68, 57, 86, 8, 0x14151a, 0.9).setOrigin(0, 0.5).setStrokeStyle(1, 0x615538);
            this.batFill = this.add.rectangle(69, 57, 84, 6, 0xd4b24c, 1).setOrigin(0, 0.5);
            this.batPctText = this.add.text(160, 52, "100% ON", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#d9c27e",
                stroke: "#050608",
                strokeThickness: 2
            });

            this.batHit = this.add.rectangle(0, 50, 210, 18, 0x000000, 0.001).setOrigin(0, 0).setInteractive({ useHandCursor: true });
            this.batHit.on("pointerdown", (pointer, lx, ly, event) => {
                if (event && event.stopPropagation) event.stopPropagation();
                if (this.activeModal) return;
                if (this.gameScene.hiding && this.gameScene.hiding.isHiding) {
                    this.showToast("Tidak bisa menyalakan senter saat bersembunyi.");
                    return;
                }
                const on = this.gameScene.flashlight.toggle();
                this.gameScene.player.setFlashlightActive(on);
                if (TLN.AudioSystem) TLN.AudioSystem.playFlashlight();
                if (!on && this.gameScene.flashlight.battery <= 0) {
                    this.showToast("Baterai senter habis! Gunakan Baterai AA dari tas [TAB].");
                }
            });

            this.hudContainer.add([
                this.titleText, this.roomText,
                this.hpLabel, this.hpBg, this.hpFill,
                this.batLabel, this.batBg, this.batFill, this.batPctText, this.batHit
            ]);

            // Tombol TAS / Inventory di kanan atas
            this.bagBtnBg = this.add.rectangle(0, 0, 108, 28, 0x101218, 0.9)
                .setStrokeStyle(1, 0x8c7246)
                .setDepth(20)
                .setInteractive({ useHandCursor: true });
            this.bagBtnText = this.add.text(0, 0, "TAS [TAB] (0)", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#e6dec8",
                fontStyle: "bold"
            }).setOrigin(0.5, 0.5).setDepth(21);

            this.bagBtnBg.on("pointerdown", (pointer, lx, ly, event) => {
                if (event && event.stopPropagation) event.stopPropagation();
                if (this.activeModal === "inventory") {
                    this.closeAllModals();
                } else if (!this.activeModal) {
                    this.openInventory();
                }
            });

            // Hint bawah layar
            this.infoText = this.add.text(0, 0, "WASD/TAP: GERAK  |  E: INTERAKSI  |  F: SENTER  |  R: ISI BATERAI  |  TAB: TAS  |  ESC: PAUSE", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#8f8b82",
                stroke: "#050608",
                strokeThickness: 3
            }).setDepth(20);
        }

        _createHorrorOverlays() {
            this.isPlayerHiding = false;
            this.chaseTension = 0;

            // Subtle red damage / chase pulse overlay
            this.damageFlash = this.add.rectangle(0, 0, 100, 100, 0x7a1216, 0)
                .setOrigin(0, 0)
                .setDepth(12);

            // Hiding indicator badge
            this.hideBadgeGroup = this.add.container(0, 0).setDepth(25).setVisible(false);
            this.hideBadgeBg = this.add.rectangle(0, 0, 240, 24, 0x0b1018, 0.92)
                .setStrokeStyle(1, 0x627c9e)
                .setInteractive({ useHandCursor: true });
            this.hideBadgeText = this.add.text(0, 0, "BERSEMBUNYI — [E] KELUAR", {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: "#cde0f5"
            }).setOrigin(0.5);
            this.hideBadgeBg.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (this.gameScene && this.gameScene.hiding) {
                    this.gameScene.hiding.tryToggleHide();
                }
            });
            this.hideBadgeGroup.add([this.hideBadgeBg, this.hideBadgeText]);

            // Jumpscare screen-space flash (non-blocking)
            this.jumpscareGroup = this.add.container(0, 0).setDepth(90).setVisible(false);
            this.jumpscareBackdrop = this.add.rectangle(0, 0, 100, 100, 0x040306, 0.65)
                .setOrigin(0, 0);
            this.jumpscareFace = this.add.image(0, 0, "jumpscare-hollow-face")
                .setOrigin(0.5);
            this.jumpscareGroup.add([this.jumpscareBackdrop, this.jumpscareFace]);
        }

        _createToast() {
            this.toastBg = this.add.rectangle(0, 0, 260, 24, 0x0d0f14, 0.92)
                .setStrokeStyle(1, 0x8c7246)
                .setDepth(45)
                .setVisible(false);
            this.toastText = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#efe6cf"
            }).setOrigin(0.5, 0.5).setDepth(46).setVisible(false);
        }

        _createDialogPanel() {
            this.dialogGroup = this.add.container(0, 0).setDepth(50).setVisible(false);
            this.dialogBg = this.add.rectangle(0, 0, 560, 128, 0x0a0b10, 0.95)
                .setStrokeStyle(2, 0x8c7246)
                .setInteractive({ useHandCursor: true });
            this.dialogTitle = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "13px",
                fontStyle: "bold",
                color: "#d9b86c"
            });
            this.dialogBody = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "12px",
                color: "#e6e1d3",
                wordWrap: { width: 520 }
            });
            this.dialogHint = this.add.text(0, 0, "[E / SPACE / KLIK] LANJUT", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#9a8f7a"
            }).setOrigin(1, 1);

            this.dialogBg.on("pointerdown", (pointer, lx, ly, event) => {
                if (event && event.stopPropagation) event.stopPropagation();
                if (this.activeModal === "dialog") this.closeAllModals();
            });

            this.dialogGroup.add([this.dialogBg, this.dialogTitle, this.dialogBody, this.dialogHint]);
        }

        _createInventoryModal() {
            this.invGroup = this.add.container(0, 0).setDepth(60).setVisible(false);
            this.invBackdrop = this.add.rectangle(0, 0, 100, 100, 0x020305, 0.72)
                .setOrigin(0, 0)
                .setInteractive();
            this.invBackdrop.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
            });
            this.invPanel = this.add.rectangle(0, 0, 520, 320, 0x0c0e14, 0.97)
                .setStrokeStyle(2, 0x8c7246);
            this.invTitle = this.add.text(0, 0, "TAS PENYIMPANAN [TAB / ESC]", {
                fontFamily: "monospace",
                fontSize: "13px",
                fontStyle: "bold",
                color: "#d9b86c"
            });
            this.invCloseBtn = this.add.text(0, 0, "[X]", {
                fontFamily: "monospace",
                fontSize: "13px",
                fontStyle: "bold",
                color: "#c97a7a"
            }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
            this.invCloseBtn.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                this.closeAllModals();
            });

            this.invSlotsGroup = this.add.container(0, 0);

            this.invDetailTitle = this.add.text(0, 0, "Pilih barang untuk melihat detail.", {
                fontFamily: "monospace",
                fontSize: "12px",
                fontStyle: "bold",
                color: "#efe6cf",
                wordWrap: { width: 220 }
            });
            this.invDetailDesc = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#b8b3a6",
                wordWrap: { width: 220 }
            });

            this.invActionBg = this.add.rectangle(0, 0, 150, 28, 0x2b2416, 1)
                .setStrokeStyle(1, 0xc7a454)
                .setInteractive({ useHandCursor: true })
                .setVisible(false);
            this.invActionText = this.add.text(0, 0, "GUNAKAN", {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: "#f2e7c9"
            }).setOrigin(0.5, 0.5).setVisible(false);

            this.invActionBg.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (!this.selectedItemId) return;
                const res = this.gameScene.inventory.useItem(this.selectedItemId);
                if (res.openNote) {
                    this.openNote(res.openNote);
                } else {
                    this.showToast(res.message);
                }
            });

            this.invResetBtn = this.add.text(0, 0, "[MULAI BARU]", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#9a6c6c"
            }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
            this.invResetBtn.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                this.closeAllModals(false);
                this.gameScene.resetNewGame();
            });

            this.invGroup.add([
                this.invBackdrop, this.invPanel, this.invTitle, this.invCloseBtn,
                this.invSlotsGroup, this.invDetailTitle, this.invDetailDesc,
                this.invActionBg, this.invActionText, this.invResetBtn
            ]);
        }

        _createNoteModal() {
            this.noteGroup = this.add.container(0, 0).setDepth(70).setVisible(false);
            this.noteBackdrop = this.add.rectangle(0, 0, 100, 100, 0x020305, 0.78)
                .setOrigin(0, 0)
                .setInteractive();
            this.noteBackdrop.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
            });
            this.notePaper = this.add.rectangle(0, 0, 440, 300, 0xc7be9f, 1)
                .setStrokeStyle(3, 0x453826);
            this.noteTitle = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "13px",
                fontStyle: "bold",
                color: "#2b1c12",
                wordWrap: { width: 390 }
            });
            this.noteBody = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#1c1510",
                wordWrap: { width: 390 },
                lineSpacing: 4
            });
            this.noteClose = this.add.text(0, 0, "[TUTUP]", {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: "#6e1c1c"
            }).setOrigin(1, 1).setInteractive({ useHandCursor: true });
            this.noteClose.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                this.openInventory();
            });

            this.noteGroup.add([this.noteBackdrop, this.notePaper, this.noteTitle, this.noteBody, this.noteClose]);
        }

        _createKeypadModal() {
            this.keyGroup = this.add.container(0, 0).setDepth(65).setVisible(false);
            this.keyBackdrop = this.add.rectangle(0, 0, 100, 100, 0x020305, 0.78)
                .setOrigin(0, 0)
                .setInteractive();
            this.keyBackdrop.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
            });
            this.keyPanel = this.add.rectangle(0, 0, 260, 310, 0x101218, 0.98)
                .setStrokeStyle(2, 0x8c7246);
            this.keyTitle = this.add.text(0, 0, "GEMBOK GUDANG", {
                fontFamily: "monospace",
                fontSize: "12px",
                fontStyle: "bold",
                color: "#d9b86c"
            }).setOrigin(0.5, 0.5);
            this.keyDisplayBg = this.add.rectangle(0, 0, 180, 36, 0x07080c, 1)
                .setStrokeStyle(1, 0x5c513a);
            this.keyDisplayText = this.add.text(0, 0, "_ _ _ _", {
                fontFamily: "monospace",
                fontSize: "20px",
                fontStyle: "bold",
                color: "#efe6cf"
            }).setOrigin(0.5, 0.5);
            this.keyStatusText = this.add.text(0, 0, "Masukkan 4 angka dari petunjuk rumah", {
                fontFamily: "monospace",
                fontSize: "9px",
                color: "#9a958b"
            }).setOrigin(0.5, 0.5);

            this.keyButtonsGroup = this.add.container(0, 0);
            const labels = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "HAPUS", "0", "OK"];
            labels.forEach((lbl, idx) => {
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                const bx = (col - 1) * 62;
                const by = row * 44;

                const isOk = lbl === "OK";
                const isDel = lbl === "HAPUS";
                const bg = this.add.rectangle(bx, by, 54, 36, isOk ? 0x263826 : (isDel ? 0x382020 : 0x1b1e28), 1)
                    .setStrokeStyle(1, isOk ? 0x62a362 : (isDel ? 0xa35252 : 0x4f5568))
                    .setInteractive({ useHandCursor: true });
                const txt = this.add.text(bx, by, lbl, {
                    fontFamily: "monospace",
                    fontSize: lbl.length > 2 ? "10px" : "14px",
                    fontStyle: "bold",
                    color: "#e6e1d3"
                }).setOrigin(0.5, 0.5);

                bg.on("pointerdown", (p, lx, ly, ev) => {
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                    this._handleKeypadPress(lbl);
                });
                this.keyButtonsGroup.add([bg, txt]);
            });

            this.keyCancelBtn = this.add.text(0, 0, "[BATAL / ESC]", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#b07474"
            }).setOrigin(0.5, 0.5).setInteractive({ useHandCursor: true });
            this.keyCancelBtn.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                this.closeAllModals();
            });

            this.keyGroup.add([
                this.keyBackdrop, this.keyPanel, this.keyTitle,
                this.keyDisplayBg, this.keyDisplayText, this.keyStatusText,
                this.keyButtonsGroup, this.keyCancelBtn
            ]);
        }

        _createEscapeModal() {
            this.escGroup = this.add.container(0, 0).setDepth(80).setVisible(false);
            this.escBackdrop = this.add.rectangle(0, 0, 100, 100, 0x020305, 0.85)
                .setOrigin(0, 0)
                .setInteractive();
            this.escBackdrop.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
            });
            this.escPanel = this.add.rectangle(0, 0, 440, 230, 0x0d0f14, 0.98)
                .setStrokeStyle(2, 0xc7a454);
            this.escTitle = this.add.text(0, 0, "BERHASIL KELUAR!", {
                fontFamily: "monospace",
                fontSize: "16px",
                fontStyle: "bold",
                color: "#e6c76e",
                align: "center",
                wordWrap: { width: 390 }
            }).setOrigin(0.5, 0.5);
            this.escBody = this.add.text(0, 0, "", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#ded8c8",
                align: "center",
                wordWrap: { width: 390 }
            }).setOrigin(0.5, 0.5);
            this.escRestartBg = this.add.rectangle(0, 0, 160, 32, 0x2b2416, 1)
                .setStrokeStyle(1, 0xc7a454)
                .setInteractive({ useHandCursor: true });
            this.escRestartTxt = this.add.text(0, 0, "MAIN ULANG", {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: "#f2e7c9"
            }).setOrigin(0.5, 0.5);
            this.escRestartBg.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                this.closeAllModals(false);
                this.gameScene.resetNewGame();
            });

            this.escGroup.add([
                this.escBackdrop, this.escPanel, this.escTitle, this.escBody,
                this.escRestartBg, this.escRestartTxt
            ]);
        }

        _bindEvents() {
            const gs = this.gameScene;

            this._onRoomChanged = (room) => {
                if (!room || room.id === this.currentRoomId) return;
                this.currentRoomId = room.id;
                this.roomText.setText(room.name);
                this.roomText.setAlpha(0.25);
                this.tweens.add({ targets: this.roomText, alpha: 1, duration: 250 });
            };

            this._onHpChanged = (hp, maxHp) => {
                const ratio = Phaser.Math.Clamp(hp / (maxHp || 100), 0, 1);
                const w = Math.max(0, Math.round(94 * ratio));
                this.hpFill.setVisible(w > 0);
                if (w > 0) this.hpFill.setSize(w, 6);
            };

            this._onFlashChanged = (isOn, bat, maxBat) => {
                const pct = Math.ceil(bat);
                const ratio = Phaser.Math.Clamp(bat / (maxBat || 100), 0, 1);
                const w = Math.max(0, Math.round(84 * ratio));
                this.batFill.setVisible(w > 0);
                if (w > 0) this.batFill.setSize(w, 6);
                this.batFill.setFillStyle(pct < 20 ? 0xc94a4a : (isOn ? 0xd4b24c : 0x5c5b57));
                this.batPctText.setText(`${pct}% ${isOn ? "ON" : "OFF"}`);
                this.batPctText.setColor(pct < 20 ? "#e06c6c" : (isOn ? "#d9c27e" : "#807e78"));
            };

            this._onInvChanged = (entries) => {
                const total = entries.reduce((sum, e) => sum + e.qty, 0);
                this.bagBtnText.setText(`TAS [TAB] (${total})`);
                if (this.activeModal === "inventory") {
                    this._refreshInventorySlots();
                }
            };

            this._onShowDialog = (payload) => this.openDialog(payload.title, payload.text);
            this._onShowToast = (msg) => this.showToast(msg);
            this._onOpenKeypad = (cfg) => this.openKeypad(cfg);
            this._onGameEscaped = () => this.closeAllModals(false);
            this._onHidingChanged = (hiding, spot) => this._handleHidingChanged(hiding, spot);
            this._onHorrorTension = (intensity) => this._handleHorrorTension(intensity);
            this._onPlayerDamaged = () => this._handlePlayerDamaged();
            this._onJumpscareFlash = (cfg) => this._handleJumpscareFlash(cfg);

            gs.events.on("room-changed", this._onRoomChanged);
            gs.events.on("hp-changed", this._onHpChanged);
            gs.events.on("flashlight-changed", this._onFlashChanged);
            gs.events.on("inventory-changed", this._onInvChanged);
            gs.events.on("show-dialog", this._onShowDialog);
            gs.events.on("show-toast", this._onShowToast);
            gs.events.on("open-keypad", this._onOpenKeypad);
            gs.events.on("game-escaped", this._onGameEscaped);
            gs.events.on("hiding-changed", this._onHidingChanged);
            gs.events.on("horror-tension", this._onHorrorTension);
            gs.events.on("player-damaged", this._onPlayerDamaged);
            gs.events.on("horror-jumpscare-flash", this._onJumpscareFlash);

            // Global UI keyboard shortcuts
            this._onKeyDown = (event) => {
                if (event.repeat) return;
                if (!this.scene || !this.scene.isActive() || this.scene.isPaused()) return;
                if (this.gameScene && (!this.gameScene.scene.isActive() || this.gameScene.scene.isPaused() || this.gameScene.isGameEnded)) return;

                if (event.code === "Tab" || event.code === "KeyI") {
                    event.preventDefault();
                    if (this.activeModal === "inventory") {
                        this.closeAllModals();
                    } else if (!this.activeModal) {
                        this.openInventory();
                    }
                    return;
                }

                if (event.code === "Escape") {
                    if (this.activeModal === "note") {
                        this.openInventory();
                    } else if (this.activeModal && this.activeModal !== "escape") {
                        this.closeAllModals();
                    } else if (!this.activeModal && this.gameScene && this.gameScene.openPauseMenu) {
                        event.preventDefault();
                        this.gameScene.openPauseMenu();
                    }
                    return;
                }

                if (this.activeModal === "dialog") {
                    if (event.code === "KeyE" || event.code === "Space" || event.code === "Enter") {
                        event.preventDefault();
                        if (performance.now() - (this.dialogOpenedAt || 0) < 120) {
                            return;
                        }
                        this.closeAllModals();
                    }
                    return;
                }

                if (this.activeModal === "keypad") {
                    if (event.key >= "0" && event.key <= "9") {
                        this._handleKeypadPress(event.key);
                    } else if (event.code === "Backspace") {
                        this._handleKeypadPress("HAPUS");
                    } else if (event.code === "Enter") {
                        this._handleKeypadPress("OK");
                    }
                }
            };
            window.addEventListener("keydown", this._onKeyDown);

            this._onResize = (size) => this._layout(size.width, size.height);
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                if (this.toastTimer) this.toastTimer.remove(false);
                if (this.jumpscareTimer) this.jumpscareTimer.remove(false);
                this.scale.off("resize", this._onResize);
                window.removeEventListener("keydown", this._onKeyDown);
                if (gs && gs.events) {
                    gs.events.off("room-changed", this._onRoomChanged);
                    gs.events.off("hp-changed", this._onHpChanged);
                    gs.events.off("flashlight-changed", this._onFlashChanged);
                    gs.events.off("inventory-changed", this._onInvChanged);
                    gs.events.off("show-dialog", this._onShowDialog);
                    gs.events.off("show-toast", this._onShowToast);
                    gs.events.off("open-keypad", this._onOpenKeypad);
                    gs.events.off("game-escaped", this._onGameEscaped);
                    gs.events.off("hiding-changed", this._onHidingChanged);
                    gs.events.off("horror-tension", this._onHorrorTension);
                    gs.events.off("player-damaged", this._onPlayerDamaged);
                    gs.events.off("horror-jumpscare-flash", this._onJumpscareFlash);
                }
            });
        }

        _handleHidingChanged(hiding, spot) {
            this.isPlayerHiding = !!hiding;
            if (this.hideBadgeGroup) {
                this.hideBadgeGroup.setVisible(this.isPlayerHiding);
                if (this.isPlayerHiding && spot && this.hideBadgeText) {
                    this.hideBadgeText.setText(`BERSEMBUNYI (${spot.label}) — [E] KELUAR`);
                    const bw = Math.min(this.scale.width - 32, Math.max(220, this.hideBadgeText.width + 26));
                    this.hideBadgeBg.setSize(bw, 24);
                }
            }
            this._syncVignetteMood();
        }

        _handleHorrorTension(intensity) {
            this.chaseTension = Phaser.Math.Clamp(Number(intensity) || 0, 0, 1);
            this._syncVignetteMood();
        }

        _syncVignetteMood() {
            if (!this.vignette) return;
            const hideBoost = this.isPlayerHiding ? 0.16 : 0;
            const targetAlpha = Phaser.Math.Clamp(0.85 + this.chaseTension * 0.15 + hideBoost, 0.75, 1.0);
            this.vignette.setAlpha(targetAlpha);
            if (this.chaseTension >= 0.35) {
                this.vignette.setTint(0x6e1f24);
            } else {
                this.vignette.clearTint();
            }
        }

        _handlePlayerDamaged() {
            if (!this.damageFlash) return;
            this.tweens.killTweensOf(this.damageFlash);
            this.damageFlash.setAlpha(0.38);
            this.tweens.add({
                targets: this.damageFlash,
                alpha: 0,
                duration: 340,
                ease: "Cubic.easeOut"
            });
        }

        _handleJumpscareFlash(cfg = {}) {
            if (!this.jumpscareGroup || !this.jumpscareFace) return;
            const duration = cfg.durationMs || 280;
            const soft = cfg.soft !== false;

            this.tweens.killTweensOf([this.jumpscareGroup, this.jumpscareFace]);
            this.jumpscareGroup.setVisible(true).setAlpha(soft ? 0.85 : 1);
            this.jumpscareBackdrop.setAlpha(soft ? 0.48 : 0.72);

            const baseScale = Math.min(this.scale.width, this.scale.height) / (soft ? 240 : 195);
            this.jumpscareFace.setScale(baseScale * 0.85).setAngle(Phaser.Math.Between(-5, 5));

            this.tweens.add({
                targets: this.jumpscareFace,
                scale: baseScale * 1.12,
                angle: Phaser.Math.Between(-4, 4),
                duration: Math.round(duration * 0.65),
                ease: "Quad.easeOut"
            });

            if (this.jumpscareTimer) this.jumpscareTimer.remove(false);
            this.jumpscareTimer = this.time.delayedCall(duration, () => {
                if (!this.jumpscareGroup) return;
                this.tweens.add({
                    targets: this.jumpscareGroup,
                    alpha: 0,
                    duration: 140,
                    onComplete: () => {
                        if (this.jumpscareGroup) {
                            this.jumpscareGroup.setVisible(false).setAlpha(1);
                        }
                    }
                });
            });
        }

        showToast(msg) {
            if (!msg) return;
            this.toastText.setText(msg);
            this.toastBg.setSize(Math.min(this.scale.width - 32, Math.max(200, this.toastText.width + 24)), 24);
            this.toastBg.setVisible(true).setAlpha(1);
            this.toastText.setVisible(true).setAlpha(1);

            if (this.toastTimer) this.toastTimer.remove(false);
            this.toastTimer = this.time.delayedCall(2400, () => {
                this.toastBg.setVisible(false);
                this.toastText.setVisible(false);
            });
        }

        openDialog(title, text) {
            this.closeAllModals(false);
            this.activeModal = "dialog";
            this.dialogOpenedAt = performance.now();
            this.gameScene.setModalOpen(true);
            this.dialogTitle.setText(title || "");
            this.dialogBody.setText(text || "");
            this.dialogGroup.setVisible(true);
            this._layoutDialog(this.scale.width, this.scale.height);
        }

        openInventory() {
            this.closeAllModals(false);
            this.activeModal = "inventory";
            this.gameScene.setModalOpen(true);
            this.invGroup.setVisible(true);
            this._refreshInventorySlots();
        }

        _refreshInventorySlots() {
            this.invSlotsGroup.removeAll(true);
            const entries = this.gameScene.inventory.getAllEntries();

            if (!entries.length) {
                this.selectedItemId = null;
                this.invDetailTitle.setText("Tas kosong.");
                this.invDetailDesc.setText("Jelajahi rumah dan periksa objek dengan [E] untuk menemukan kunci, catatan, dan baterai.");
                this.invDetailDesc.setY(this.invDetailTitle.y + Math.max(28, Math.ceil(this.invDetailTitle.height) + 8));
                this.invActionBg.setVisible(false);
                this.invActionText.setVisible(false);
                return;
            }

            if (!this.selectedItemId || !entries.some(e => e.id === this.selectedItemId)) {
                this.selectedItemId = entries[0].id;
            }

            const iw = Math.min(520, this.scale.width - 24);
            const cols = iw < 380 ? 3 : 4;
            const gap = iw < 480 ? 6 : 8;
            const leftHalfW = Math.floor(iw / 2) - 24;
            const slotSize = Math.min(52, Math.max(36, Math.floor((leftHalfW - gap * (cols - 1)) / cols)));
            const iconSize = Math.round(slotSize * 0.54);

            entries.forEach((entry, idx) => {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                const sx = col * (slotSize + gap);
                const sy = row * (slotSize + gap);
                const isSel = entry.id === this.selectedItemId;

                const box = this.add.rectangle(sx, sy, slotSize, slotSize, isSel ? 0x262119 : 0x151821, 1)
                    .setOrigin(0, 0)
                    .setStrokeStyle(isSel ? 2 : 1, isSel ? 0xd4b24c : 0x454a59)
                    .setInteractive({ useHandCursor: true });

                const icon = this.add.image(sx + slotSize / 2, sy + slotSize / 2 - 2, entry.def.icon)
                    .setDisplaySize(iconSize, iconSize);

                this.invSlotsGroup.add([box, icon]);

                if (entry.qty > 1) {
                    const qtyTxt = this.add.text(sx + slotSize - 4, sy + slotSize - 4, `x${entry.qty}`, {
                        fontFamily: "monospace",
                        fontSize: "10px",
                        fontStyle: "bold",
                        color: "#efe6cf",
                        stroke: "#000000",
                        strokeThickness: 2
                    }).setOrigin(1, 1);
                    this.invSlotsGroup.add(qtyTxt);
                }

                box.on("pointerdown", (p, lx, ly, ev) => {
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                    this.selectedItemId = entry.id;
                    this._refreshInventorySlots();
                });
            });

            const sel = entries.find(e => e.id === this.selectedItemId);
            if (sel) {
                this.invDetailTitle.setText(sel.def.name);
                this.invDetailDesc.setText(sel.def.description || sel.def.noteTitle || "");
                this.invDetailDesc.setY(this.invDetailTitle.y + Math.max(28, Math.ceil(this.invDetailTitle.height) + 8));

                if (sel.def.type === "consumable" || sel.def.type === "note") {
                    this.invActionText.setText(sel.def.type === "note" ? "BACA CATATAN" : sel.def.useLabel);
                    this.invActionBg.setVisible(true);
                    this.invActionText.setVisible(true);
                } else {
                    this.invActionBg.setVisible(false);
                    this.invActionText.setVisible(false);
                }
            }
        }

        openNote(noteDef) {
            this.closeAllModals(false);
            this.activeModal = "note";
            this.gameScene.setModalOpen(true);
            this.noteTitle.setText(noteDef.noteTitle || noteDef.name);
            this.noteBody.setText(noteDef.noteBody || "");
            this.noteBody.setY(this.noteTitle.y + Math.max(26, Math.ceil(this.noteTitle.height) + 10));
            this.noteGroup.setVisible(true);
        }

        openKeypad(cfg) {
            this.closeAllModals(false);
            this.activeModal = "keypad";
            this.gameScene.setModalOpen(true);
            this.keypadConfig = cfg;
            this.keypadInput = "";
            this.keyTitle.setText(cfg.title || "GEMBOK 4-DIGIT");
            this.keyStatusText.setText("Masukkan 4 angka dari petunjuk rumah").setColor("#9a958b");
            this._refreshKeypadDisplay();
            this.keyGroup.setVisible(true);
        }

        _refreshKeypadDisplay() {
            const chars = [];
            for (let i = 0; i < 4; i++) {
                chars.push(this.keypadInput[i] !== undefined ? this.keypadInput[i] : "_");
            }
            this.keyDisplayText.setText(chars.join(" "));
        }

        _handleKeypadPress(lbl) {
            if (lbl === "HAPUS") {
                if (TLN.AudioSystem) TLN.AudioSystem.playKeypadBeep();
                this.keypadInput = this.keypadInput.slice(0, -1);
                this._refreshKeypadDisplay();
                return;
            }
            if (lbl === "OK") {
                if (!this.keypadConfig) return;
                if (this.keypadInput === this.keypadConfig.code) {
                    if (TLN.AudioSystem) TLN.AudioSystem.playDoorOpen();
                    const cb = this.keypadConfig.onSuccess;
                    this.closeAllModals();
                    if (cb) cb();
                } else {
                    if (TLN.AudioSystem) TLN.AudioSystem.playKeypadError();
                    this.keypadInput = "";
                    this._refreshKeypadDisplay();
                    this.keyStatusText.setText("Kode salah! Periksa petunjuk di 4 ruangan.").setColor("#d96666");
                }
                return;
            }
            if (this.keypadInput.length < 4 && /^\d$/.test(lbl)) {
                if (TLN.AudioSystem) TLN.AudioSystem.playKeypadBeep();
                this.keypadInput += lbl;
                this._refreshKeypadDisplay();
            }
        }

        openEscapeModal(info) {
            this.closeAllModals(false);
            this.activeModal = "escape";
            this.gameScene.setModalOpen(true);
            const isTrue = !!(info && info.trueEndingReady);
            this.escTitle.setText(isTrue ? "TRUE ENDING TERBUKA — KUTUKAN BERAKHIR" : "NORMAL ENDING — KAMU BERHASIL KABUR");
            this.escBody.setText(
                isTrue
                    ? "Dengan Liontin Keluarga dan Segel Cermin, kau meredam amarah rumah keluarga Wijaya sebelum mencongkel pintu utama. Badai mereda saat fajar tiba."
                    : "Kau berhasil mencongkel papan dan membuka Pintu Utama sebelum terlambat! Namun cermin berkerudung di gudang masih menyimpan misteri yang belum diselesaikan."
            );
            this.escGroup.setVisible(true);
        }

        closeAllModals(unfreeze = true) {
            this.dialogGroup.setVisible(false);
            this.invGroup.setVisible(false);
            this.noteGroup.setVisible(false);
            this.keyGroup.setVisible(false);
            this.escGroup.setVisible(false);
            this.activeModal = null;
            if (unfreeze && this.gameScene) {
                this.gameScene.setModalOpen(false);
            }
        }

        _layoutDialog(width, height) {
            const dw = Math.min(580, width - 28);
            this.dialogBody.setWordWrapWidth(dw - 32);
            const neededH = Math.ceil(this.dialogBody.height) + 60;
            const dh = Math.max(122, Math.min(height - 70, neededH));
            const dx = width / 2;
            const dy = height - dh / 2 - 34;
            this.dialogBg.setPosition(dx, dy).setSize(dw, dh);
            this.dialogTitle.setPosition(dx - dw / 2 + 16, dy - dh / 2 + 12);
            this.dialogBody.setPosition(dx - dw / 2 + 16, dy - dh / 2 + 34);
            this.dialogHint.setPosition(dx + dw / 2 - 14, dy + dh / 2 - 10);
        }

        _layout(width, height) {
            this.vignette.setDisplaySize(width, height);
            if (this.damageFlash) {
                this.damageFlash.setSize(width, height);
            }
            if (this.hideBadgeGroup) {
                this.hideBadgeGroup.setPosition(width / 2, height - 48);
            }
            if (this.jumpscareBackdrop && this.jumpscareFace) {
                this.jumpscareBackdrop.setSize(width, height);
                this.jumpscareFace.setPosition(width / 2, height / 2);
            }

            const compact = width < 560;
            this.hudContainer.setPosition(compact ? 12 : 18, compact ? 10 : 14);
            this.bagBtnBg.setPosition(width - (compact ? 64 : 74), compact ? 24 : 28);
            this.bagBtnText.setPosition(this.bagBtnBg.x, this.bagBtnBg.y);

            this.infoText.setFontSize(compact ? "9px" : "10px");
            this.infoText.setWordWrapWidth(Math.max(200, width - 24));
            this.infoText.setPosition(compact ? 10 : 18, height - (compact ? 26 : 20));

            this.toastBg.setPosition(width / 2, 74);
            this.toastText.setPosition(width / 2, 74);

            // Dialog
            this._layoutDialog(width, height);

            // Inventory Modal
            this.invBackdrop.setSize(width, height);
            const iw = Math.min(520, width - 24);
            const ih = Math.min(320, height - 36);
            this.invPanel.setPosition(width / 2, height / 2).setSize(iw, ih);
            this.invTitle.setPosition(width / 2 - iw / 2 + 16, height / 2 - ih / 2 + 12);
            this.invCloseBtn.setPosition(width / 2 + iw / 2 - 14, height / 2 - ih / 2 + 12);

            this.invSlotsGroup.setPosition(width / 2 - iw / 2 + 16, height / 2 - ih / 2 + 44);
            const detailX = width / 2 + 10;
            const detailY = height / 2 - ih / 2 + 46;
            const detailW = Math.max(110, iw / 2 - 24);
            this.invDetailTitle.setPosition(detailX, detailY).setWordWrapWidth(detailW);
            this.invDetailDesc.setPosition(
                detailX,
                Math.max(detailY + 32, detailY + Math.ceil(this.invDetailTitle.height) + 8)
            ).setWordWrapWidth(detailW);
            const actionW = Math.min(150, detailW);
            this.invActionBg.setPosition(detailX + actionW / 2, height / 2 + ih / 2 - 34).setSize(actionW, 28);
            this.invActionText.setPosition(this.invActionBg.x, this.invActionBg.y);
            this.invResetBtn.setPosition(width / 2 - iw / 2 + 16, height / 2 + ih / 2 - 22);
            if (this.activeModal === "inventory") {
                this._refreshInventorySlots();
            }

            // Note Modal
            this.noteBackdrop.setSize(width, height);
            const nw = Math.min(440, width - 28);
            const nh = Math.min(300, height - 36);
            this.notePaper.setPosition(width / 2, height / 2).setSize(nw, nh);
            this.noteTitle.setPosition(width / 2 - nw / 2 + 20, height / 2 - nh / 2 + 16).setWordWrapWidth(nw - 40);
            this.noteBody.setPosition(
                width / 2 - nw / 2 + 20,
                Math.max(height / 2 - nh / 2 + 44, this.noteTitle.y + Math.ceil(this.noteTitle.height) + 10)
            ).setWordWrapWidth(nw - 40);
            this.noteClose.setPosition(width / 2 + nw / 2 - 16, height / 2 + nh / 2 - 14);

            // Keypad Modal
            this.keyBackdrop.setSize(width, height);
            this.keyPanel.setPosition(width / 2, height / 2);
            this.keyTitle.setPosition(width / 2, height / 2 - 130);
            this.keyDisplayBg.setPosition(width / 2, height / 2 - 96);
            this.keyDisplayText.setPosition(width / 2, height / 2 - 96);
            this.keyStatusText.setPosition(width / 2, height / 2 - 64);
            this.keyButtonsGroup.setPosition(width / 2, height / 2 - 26);
            this.keyCancelBtn.setPosition(width / 2, height / 2 + 136);

            // Escape Modal
            this.escBackdrop.setSize(width, height);
            const ew = Math.min(440, width - 28);
            this.escPanel.setPosition(width / 2, height / 2).setSize(ew, 230);
            this.escTitle.setPosition(width / 2, height / 2 - 72).setWordWrapWidth(ew - 32);
            this.escBody.setPosition(width / 2, height / 2 - 10).setWordWrapWidth(ew - 40);
            this.escRestartBg.setPosition(width / 2, height / 2 + 72);
            this.escRestartTxt.setPosition(width / 2, height / 2 + 72);
        }
    }

    TLN.UIScene = UIScene;
})(window);
