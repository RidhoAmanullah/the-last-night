(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    const ENDING_DEFS = [
        {
            id: "bad",
            title: "BAD ENDING — NEVER LEAVE",
            thumb: "thumb-ending-bad",
            desc: "Elias gagal menghadapi kebenaran dan menghilang di dalam rumah."
        },
        {
            id: "normal",
            title: "NORMAL ENDING — ESCAPE",
            thumb: "thumb-ending-normal",
            desc: "Elias berhasil melarikan diri, tetapi belum memahami seluruh kebenaran tentang Mara."
        },
        {
            id: "true",
            title: "TRUE ENDING — THE LAST NIGHT",
            thumb: "thumb-ending-true",
            desc: "Elias menemukan seluruh petunjuk penting, memahami kejadian malam kebakaran, dan menghadapi kebenaran tentang Mara."
        }
    ];

    class EndingsScene extends Phaser.Scene {
        constructor() {
            super({ key: "EndingsScene" });
        }

        create() {
            this.isLeaving = false;
            this.openedAt = performance.now();
            this.cameras.main.setBackgroundColor("#050608");
            this.cameras.main.fadeIn(320, 5, 6, 8);

            if (TLN.AudioSystem) {
                TLN.AudioSystem.playSceneAudio("menu");
            }

            this.backdrop = new TLN.MenuBackdrop(this, {
                shadeAlpha: 0.78,
                parallaxAmount: 6,
                showRain: true
            });

            const w = this.scale.width;
            const h = this.scale.height;

            this.headerTitle = this.add.text(0, 0, "ENDING GALLERY", {
                fontFamily: "monospace",
                fontSize: "24px",
                fontStyle: "bold",
                color: "#e2ded4",
                letterSpacing: 3
            }).setOrigin(0.5).setDepth(20);

            const endingsState = TLN.SaveSystem ? TLN.SaveSystem.getEndings() : {};
            const unlockedCount = ENDING_DEFS.filter(d => endingsState[d.id] && endingsState[d.id].unlocked).length;

            this.summaryText = this.add.text(0, 0, `ARCHIVES UNLOCKED: ${unlockedCount} / ${ENDING_DEFS.length}`, {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#8f8b81"
            }).setOrigin(0.5).setDepth(20);

            this.cards = [];
            ENDING_DEFS.forEach((def) => {
                const st = endingsState[def.id] || { unlocked: false, unlockedAt: null };
                const unlocked = !!st.unlocked;

                const container = this.add.container(0, 0).setDepth(22);
                const bg = this.add.rectangle(0, 0, 250, 290, 0x0b0c11, 0.92)
                    .setStrokeStyle(1, unlocked ? (def.id === "true" ? 0xa38547 : 0x6b2c2c) : 0x262830);

                const thumbBg = this.add.rectangle(0, 0, 166, 102, 0x050608, 1)
                    .setStrokeStyle(1, 0x2a2c34);
                const thumb = this.add.image(0, 0, unlocked ? def.thumb : "thumb-ending-locked")
                    .setDisplaySize(160, 96);

                const statusText = this.add.text(0, 0, unlocked ? "UNLOCKED" : "LOCKED", {
                    fontFamily: "monospace",
                    fontSize: "10px",
                    fontStyle: "bold",
                    color: unlocked ? (def.id === "true" ? "#e3c376" : "#c76c6c") : "#5c5a56"
                }).setOrigin(0.5);

                const titleText = this.add.text(0, 0, unlocked ? def.title : `${def.title.split("—")[0].trim()} — ???`, {
                    fontFamily: "monospace",
                    fontSize: "12px",
                    fontStyle: "bold",
                    color: unlocked ? "#e6e1d5" : "#78756e",
                    align: "center",
                    wordWrap: { width: 224 }
                }).setOrigin(0.5, 0);

                const descText = this.add.text(
                    0,
                    0,
                    unlocked
                        ? def.desc
                        : "Ending ini masih terkunci. Jelajahi rumah dan temukan jalan keluar untuk membuka arsip.",
                    {
                        fontFamily: "monospace",
                        fontSize: "10px",
                        color: unlocked ? "#b5b0a4" : "#5e5c56",
                        align: "center",
                        wordWrap: { width: 220 },
                        lineSpacing: 3
                    }
                ).setOrigin(0.5, 0);

                let dateLabel = "";
                if (unlocked && st.unlockedAt) {
                    try {
                        const dt = new Date(st.unlockedAt);
                        dateLabel = `UNLOCKED: ${dt.toLocaleDateString()} ${dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
                    } catch (_) {
                        dateLabel = "UNLOCKED";
                    }
                }
                const dateText = this.add.text(0, 0, dateLabel, {
                    fontFamily: "monospace",
                    fontSize: "9px",
                    color: "#7c776c"
                }).setOrigin(0.5, 1);

                container.add([bg, thumbBg, thumb, statusText, titleText, descText, dateText]);
                this.cards.push({ container, bg, thumbBg, thumb, statusText, titleText, descText, dateText, unlocked });
            });

            // Back button
            this.backBg = this.add.rectangle(0, 0, 170, 34, 0x101218, 0.95)
                .setStrokeStyle(1, 0x6b2c2c)
                .setDepth(25)
                .setInteractive({ useHandCursor: true });
            this.backText = this.add.text(0, 0, "BACK", {
                fontFamily: "monospace",
                fontSize: "13px",
                fontStyle: "bold",
                color: "#e2ded4",
                letterSpacing: 2
            }).setOrigin(0.5).setDepth(26);

            this.backBg.on("pointerover", () => {
                this.backBg.setFillStyle(0x211518, 1);
                this.backBg.setStrokeStyle(1, 0xa83b3b);
                if (TLN.AudioSystem) TLN.AudioSystem.playHover();
            });
            this.backBg.on("pointerout", () => {
                this.backBg.setFillStyle(0x101218, 0.95);
                this.backBg.setStrokeStyle(1, 0x6b2c2c);
            });
            this.backBg.on("pointerdown", () => this._goBack());

            this._onKeyDown = (ev) => {
                if (ev.repeat) return;
                if (performance.now() - this.openedAt < 140) return;
                if (ev.code === "Escape" || ev.code === "Enter" || ev.code === "Space") {
                    ev.preventDefault();
                    this._goBack();
                }
            };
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

        _layout(w, h) {
            if (this.backdrop) this.backdrop.resize(w, h);

            const compact = w < 760;
            this.headerTitle.setFontSize(w < 520 ? "20px" : "24px");
            this.headerTitle.setPosition(w / 2, compact ? 28 : 38);
            this.summaryText.setPosition(w / 2, this.headerTitle.y + 24);

            this.backBg.setPosition(w / 2, h - 28);
            this.backText.setPosition(w / 2, h - 28);

            const topY = this.summaryText.y + 20;
            const bottomY = h - 56;
            const availH = Math.max(220, bottomY - topY);

            if (!compact) {
                const gap = 16;
                const cardW = Math.min(265, Math.floor((w - 56 - gap * 2) / 3));
                const cardH = Math.min(310, availH);
                const totalW = cardW * 3 + gap * 2;
                const startX = w / 2 - totalW / 2 + cardW / 2;
                const cy = topY + availH / 2;

                const thumbW = Math.min(168, cardW - 24);
                const thumbH = Math.round(thumbW * 0.6);

                this.cards.forEach((c, i) => {
                    c.container.setPosition(startX + i * (cardW + gap), cy);
                    c.bg.setSize(cardW, cardH);

                    const topEdge = -cardH / 2;
                    c.thumbBg.setPosition(0, topEdge + 14 + thumbH / 2).setSize(thumbW + 4, thumbH + 4);
                    c.thumb.setPosition(0, topEdge + 14 + thumbH / 2).setDisplaySize(thumbW, thumbH);
                    c.statusText.setPosition(0, topEdge + 24 + thumbH);
                    c.titleText.setPosition(0, topEdge + 36 + thumbH).setWordWrapWidth(cardW - 22);
                    const descY = topEdge + 38 + thumbH + Math.max(28, Math.ceil(c.titleText.height) + 6);
                    c.descText.setPosition(0, descY).setWordWrapWidth(cardW - 24);
                    c.descText.setFontSize(cardH < 260 ? "9px" : "10px");
                    c.dateText.setPosition(0, cardH / 2 - 10);
                });
            } else {
                // Stacked horizontal cards for narrower viewports
                const cardW = Math.min(520, w - 24);
                const gap = 10;
                const cardH = Math.min(114, Math.floor((availH - gap * 2) / 3));
                const totalH = cardH * 3 + gap * 2;
                const startY = topY + (availH - totalH) / 2 + cardH / 2;

                const thumbH = Math.min(76, cardH - 18);
                const thumbW = Math.round(thumbH * (160 / 96));

                this.cards.forEach((c, i) => {
                    c.container.setPosition(w / 2, startY + i * (cardH + gap));
                    c.bg.setSize(cardW, cardH);

                    const leftX = -cardW / 2 + 12 + thumbW / 2;
                    c.thumbBg.setPosition(leftX, 0).setSize(thumbW + 4, thumbH + 4);
                    c.thumb.setPosition(leftX, 0).setDisplaySize(thumbW, thumbH);

                    const textX = -cardW / 2 + 24 + thumbW;
                    const textW = Math.max(120, cardW - thumbW - 36);
                    c.statusText.setOrigin(0, 0.5).setPosition(textX, -cardH / 2 + 14);
                    c.titleText.setOrigin(0, 0).setAlign("left").setPosition(textX, -cardH / 2 + 24).setWordWrapWidth(textW);
                    c.descText.setOrigin(0, 0).setAlign("left").setFontSize("9px").setPosition(textX, -cardH / 2 + 44).setWordWrapWidth(textW);
                    c.dateText.setOrigin(1, 0.5).setPosition(cardW / 2 - 10, -cardH / 2 + 14);
                });
            }
        }

        _goBack() {
            if (this.isLeaving) return;
            this.isLeaving = true;
            if (TLN.AudioSystem) TLN.AudioSystem.playBack();
            this.cameras.main.fadeOut(280, 5, 6, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                this.scene.start("MenuScene");
            });
        }

        update(time, delta) {
            if (this.backdrop) this.backdrop.update(time, delta);
        }
    }

    TLN.EndingsScene = EndingsScene;
})(window);
