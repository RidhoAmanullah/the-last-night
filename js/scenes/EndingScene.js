(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    const ENDING_CONTENT = {
        bad: {
            badge: "BAD ENDING",
            title: "NEVER LEAVE",
            thumb: "thumb-ending-bad",
            titleColor: "#c44545",
            clockLine: "11:47 PM — TIME FROZEN",
            narrative:
                "Jarum jam lorong berdetak mundur lalu berhenti tepat di pukul 11:47.\n" +
                "Pintu-pintu kembali terkunci di balik kabut gelap.\n" +
                "Elias gagal menghadapi kebenaran dan menghilang di dalam rumah.",
            credits: "yd0oStudio — THE LAST NIGHT"
        },
        normal: {
            badge: "NORMAL ENDING",
            title: "ESCAPE",
            thumb: "thumb-ending-normal",
            titleColor: "#b8c7d9",
            clockLine: "05:12 AM — RAINY DAWN",
            narrative:
                "Elias berhasil mencongkel papan dan keluar dari rumah di tengah hujan menjelang fajar.\n" +
                "Ia selamat meninggalkan bangunan tua itu,\n" +
                "tetapi belum memahami seluruh kebenaran tentang Mara.",
            credits: "yd0oStudio — THE LAST NIGHT"
        },
        true: {
            badge: "TRUE ENDING",
            title: "THE LAST NIGHT",
            thumb: "thumb-ending-true",
            titleColor: "#e6c778",
            clockLine: "05:45 AM — STORM CLEARED",
            narrative:
                "Elias menemukan seluruh petunjuk penting, memahami kejadian malam kebakaran,\n" +
                "dan menghadapi kebenaran tentang Mara dengan tenang.\n" +
                "Kutukan cermin terhenti — fajar pertama menyinari rumah yang kini sunyi.",
            credits: "TRUE ENDING CREDITS\nDeveloped & Written by yd0oStudio\nThank you for playing THE LAST NIGHT."
        }
    };

    class EndingScene extends Phaser.Scene {
        constructor() {
            super({ key: "EndingScene" });
        }

        init(data) {
            const raw = data && data.endingType;
            this.endingType = ["bad", "normal", "true"].includes(raw) ? raw : "normal";
        }

        create() {
            this.isLeaving = false;
            this.openedAt = performance.now();
            this.selectedIndex = 0;

            if (TLN.SaveSystem) {
                TLN.SaveSystem.unlockEnding(this.endingType);
            }

            this.cameras.main.setBackgroundColor("#050608");
            this.cameras.main.fadeIn(750, 5, 6, 8);

            if (TLN.AudioSystem) {
                TLN.AudioSystem.setPaused(false);
                TLN.AudioSystem.playSceneAudio("ending");
                TLN.AudioSystem.playEnding(this.endingType);
            }

            const info = ENDING_CONTENT[this.endingType];
            const w = this.scale.width;
            const h = this.scale.height;

            this.bg = this.add.rectangle(0, 0, w, h, 0x050608).setOrigin(0, 0);
            this.grain = this.add.tileSprite(0, 0, w, h, "ui-grain").setOrigin(0, 0).setAlpha(0.14);
            this.vignette = this.add.image(0, 0, "ui-vignette").setOrigin(0, 0);

            this.badgeText = this.add.text(0, 0, info.badge, {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: "#8f8b81",
                letterSpacing: 3
            }).setOrigin(0.5);

            this.titleText = this.add.text(0, 0, info.title, {
                fontFamily: "monospace",
                fontSize: "30px",
                fontStyle: "bold",
                color: info.titleColor,
                letterSpacing: 4
            }).setOrigin(0.5);

            this.thumbFrame = this.add.rectangle(0, 0, 246, 148, 0x0a0b10, 1)
                .setStrokeStyle(1, this.endingType === "true" ? 0x997c45 : 0x453538);
            this.thumbImg = this.add.image(0, 0, info.thumb).setDisplaySize(240, 144);

            this.clockText = this.add.text(0, 0, info.clockLine, {
                fontFamily: "monospace",
                fontSize: "11px",
                fontStyle: "bold",
                color: this.endingType === "bad" ? "#c45a5a" : "#9aa3ad"
            }).setOrigin(0.5);

            this.narrativeText = this.add.text(0, 0, info.narrative, {
                fontFamily: "monospace",
                fontSize: "12px",
                color: "#ded8ca",
                align: "center",
                lineSpacing: 5,
                wordWrap: { width: Math.min(540, w - 48) }
            }).setOrigin(0.5, 0);

            this.creditText = this.add.text(0, 0, info.credits, {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#7a766e",
                align: "center",
                lineSpacing: 4
            }).setOrigin(0.5, 0);

            // Action buttons
            this.buttons = [];
            const btnDefs = [
                { id: "menu", label: "BACK TO MAIN MENU" },
                { id: "endings", label: "VIEW ENDINGS" }
            ];
            btnDefs.forEach((def, idx) => {
                const bg = this.add.rectangle(0, 0, 190, 32, 0x11131a, 0.95)
                    .setStrokeStyle(1, 0x45464f)
                    .setInteractive({ useHandCursor: true });
                const txt = this.add.text(0, 0, def.label, {
                    fontFamily: "monospace",
                    fontSize: "11px",
                    fontStyle: "bold",
                    color: "#e2ded4"
                }).setOrigin(0.5);

                bg.on("pointerover", () => {
                    if (this.isLeaving) return;
                    this.selectedIndex = idx;
                    this._refreshButtons();
                    if (TLN.AudioSystem) TLN.AudioSystem.playHover();
                });
                bg.on("pointerdown", () => {
                    if (this.isLeaving) return;
                    this._activate(def.id);
                });

                this.buttons.push({ def, bg, txt });
            });

            this._refreshButtons();

            this._onKeyDown = (ev) => {
                if (this.isLeaving) return;
                if (performance.now() - this.openedAt < 250) return;

                if (ev.code === "ArrowLeft" || ev.code === "ArrowRight" || ev.code === "Tab") {
                    ev.preventDefault();
                    this.selectedIndex = this.selectedIndex === 0 ? 1 : 0;
                    this._refreshButtons();
                    if (TLN.AudioSystem) TLN.AudioSystem.playHover();
                } else if (ev.code === "Enter" || ev.code === "Space") {
                    if (ev.repeat) return;
                    ev.preventDefault();
                    this._activate(this.buttons[this.selectedIndex].def.id);
                } else if (ev.code === "Escape") {
                    if (ev.repeat) return;
                    ev.preventDefault();
                    this._activate("menu");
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

        _refreshButtons() {
            this.buttons.forEach((b, idx) => {
                const sel = idx === this.selectedIndex;
                b.bg.setFillStyle(sel ? 0x241417 : 0x11131a, 0.96);
                b.bg.setStrokeStyle(1, sel ? 0x993535 : 0x3b3d45);
                b.txt.setColor(sel ? "#f2eee4" : "#b8b3a8");
            });
        }

        _activate(id) {
            if (this.isLeaving) return;
            this.isLeaving = true;
            if (TLN.AudioSystem) TLN.AudioSystem.playClick();

            this.cameras.main.fadeOut(380, 5, 6, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                if (TLN.AudioSystem) TLN.AudioSystem.playSceneAudio("menu");
                if (id === "endings") {
                    this.scene.start("EndingsScene");
                } else {
                    this.scene.start("MenuScene");
                }
            });
        }

        _layout(w, h) {
            this.bg.setSize(w, h);
            this.grain.setSize(w, h);
            this.vignette.setDisplaySize(w, h);

            const compact = h < 520;
            this.badgeText.setPosition(w / 2, compact ? 24 : 36);
            this.titleText.setFontSize(w < 520 ? "22px" : "30px").setPosition(w / 2, this.badgeText.y + 26);

            const thumbW = compact ? 180 : 240;
            const thumbH = Math.round(thumbW * 0.6);
            const thumbY = this.titleText.y + 24 + thumbH / 2;
            this.thumbFrame.setPosition(w / 2, thumbY).setSize(thumbW + 6, thumbH + 6);
            this.thumbImg.setPosition(w / 2, thumbY).setDisplaySize(thumbW, thumbH);

            this.clockText.setPosition(w / 2, thumbY + thumbH / 2 + 16);
            this.narrativeText.setPosition(w / 2, this.clockText.y + 18)
                .setFontSize(compact ? "11px" : "12px")
                .setWordWrapWidth(Math.min(540, w - 40));

            const afterNarr = this.narrativeText.y + Math.ceil(this.narrativeText.height) + 14;
            this.creditText.setPosition(w / 2, afterNarr);

            const btnY = h - 32;
            const stacked = w < 440;
            if (stacked) {
                this.buttons[0].bg.setPosition(w / 2, btnY - 38).setSize(200, 28);
                this.buttons[0].txt.setPosition(w / 2, btnY - 38);
                this.buttons[1].bg.setPosition(w / 2, btnY).setSize(200, 28);
                this.buttons[1].txt.setPosition(w / 2, btnY);
            } else {
                this.buttons[0].bg.setPosition(w / 2 - 106, btnY).setSize(190, 32);
                this.buttons[0].txt.setPosition(w / 2 - 106, btnY);
                this.buttons[1].bg.setPosition(w / 2 + 106, btnY).setSize(190, 32);
                this.buttons[1].txt.setPosition(w / 2 + 106, btnY);
            }
        }

        update(time) {
            this.grain.tilePositionX = Math.floor((time * 0.05) % 128);
            this.grain.tilePositionY = Math.floor((time * 0.08) % 128);
        }
    }

    TLN.EndingScene = EndingScene;
})(window);
