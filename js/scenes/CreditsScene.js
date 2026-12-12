(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class CreditsScene extends Phaser.Scene {
        constructor() {
            super({ key: "CreditsScene" });
        }

        create() {
            this.isLeaving = false;
            this.openedAt = performance.now();
            this.cameras.main.setBackgroundColor("#050608");
            this.cameras.main.fadeIn(350, 5, 6, 8);

            if (TLN.AudioSystem) {
                TLN.AudioSystem.playSceneAudio("menu");
            }

            this.backdrop = new TLN.MenuBackdrop(this, {
                shadeAlpha: 0.80,
                parallaxAmount: 6,
                showRain: true
            });

            const w = this.scale.width;
            const h = this.scale.height;

            this.scrollContainer = this.add.container(w / 2, h * 0.68).setDepth(20);

            const blocks = [
                { text: "THE LAST NIGHT", size: "26px", color: "#e6e1d5", bold: true, gap: 46 },
                { text: "Developed by", size: "11px", color: "#7d7970", bold: false, gap: 18 },
                { text: "yd0oStudio", size: "17px", color: "#dcd7cb", bold: true, gap: 40 },
                { text: "Game Design", size: "11px", color: "#7d7970", bold: false, gap: 18 },
                { text: "yd0oStudio", size: "15px", color: "#cfc9bc", bold: true, gap: 36 },
                { text: "Programming", size: "11px", color: "#7d7970", bold: false, gap: 18 },
                { text: "yd0oStudio", size: "15px", color: "#cfc9bc", bold: true, gap: 36 },
                { text: "Story & Concept", size: "11px", color: "#7d7970", bold: false, gap: 18 },
                { text: "yd0oStudio", size: "15px", color: "#cfc9bc", bold: true, gap: 42 },
                { text: "Special Thanks", size: "11px", color: "#7d7970", bold: false, gap: 20 },
                { text: "To everyone who supports this project.", size: "13px", color: "#b8b3a6", bold: false, gap: 48 }
            ];

            let curY = 0;
            this.creditTexts = [];
            blocks.forEach((b) => {
                const txt = this.add.text(0, curY, b.text, {
                    fontFamily: "monospace",
                    fontSize: b.size,
                    fontStyle: b.bold ? "bold" : "normal",
                    color: b.color,
                    align: "center",
                    wordWrap: { width: Math.min(480, w - 48) }
                }).setOrigin(0.5, 0);
                this.scrollContainer.add(txt);
                this.creditTexts.push(txt);
                curY += b.gap;
            });
            this.totalCreditsHeight = curY;

            // Top/bottom dark fade bands so scrolling text stays clean behind header/footer
            this.topFade = this.add.rectangle(0, 0, w, 46, 0x050608, 0.88).setOrigin(0, 0).setDepth(24);
            this.bottomFade = this.add.rectangle(0, h - 66, w, 66, 0x050608, 0.94).setOrigin(0, 0).setDepth(24);

            this.headerText = this.add.text(w / 2, 24, "CREDITS", {
                fontFamily: "monospace",
                fontSize: "14px",
                fontStyle: "bold",
                color: "#8f8b81",
                letterSpacing: 3
            }).setOrigin(0.5).setDepth(25);

            this.backBg = this.add.rectangle(w / 2, h - 32, 190, 34, 0x101218, 0.96)
                .setStrokeStyle(1, 0x6b2c2c)
                .setDepth(26)
                .setInteractive({ useHandCursor: true });
            this.backText = this.add.text(w / 2, h - 32, "BACK TO MENU", {
                fontFamily: "monospace",
                fontSize: "12px",
                fontStyle: "bold",
                color: "#e2ded4",
                letterSpacing: 1
            }).setOrigin(0.5).setDepth(27);

            this.backBg.on("pointerover", () => {
                this.backBg.setFillStyle(0x211518, 1);
                this.backBg.setStrokeStyle(1, 0xa83b3b);
                if (TLN.AudioSystem) TLN.AudioSystem.playHover();
            });
            this.backBg.on("pointerout", () => {
                this.backBg.setFillStyle(0x101218, 0.96);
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
            this.topFade.setSize(w, 46);
            this.bottomFade.setPosition(0, h - 66).setSize(w, 66);
            this.headerText.setPosition(w / 2, 24);
            this.backBg.setPosition(w / 2, h - 32);
            this.backText.setPosition(w / 2, h - 32);
            this.scrollContainer.x = w / 2;
            this.creditTexts.forEach(t => t.setWordWrapWidth(Math.min(480, w - 48)));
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

            // Gentle credits scroll upward, looping smoothly once off-screen
            const dt = Math.min(0.05, (delta || 16) * 0.001);
            this.scrollContainer.y -= 24 * dt;
            if (this.scrollContainer.y + this.totalCreditsHeight < 36) {
                this.scrollContainer.y = this.scale.height - 68;
            }
        }
    }

    TLN.CreditsScene = CreditsScene;
})(window);
