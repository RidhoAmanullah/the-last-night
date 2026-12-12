(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class TitleScene extends Phaser.Scene {
        constructor() {
            super({ key: "TitleScene" });
        }

        create() {
            this.isLeaving = false;
            this.openedAt = performance.now();
            this.cameras.main.setBackgroundColor("#050608");
            this.cameras.main.fadeIn(650, 5, 6, 8);

            if (TLN.AudioSystem) {
                TLN.AudioSystem.setPaused(false);
                TLN.AudioSystem.playSceneAudio("menu");
            }

            const w = this.scale.width;
            const h = this.scale.height;

            this.backdrop = new TLN.MenuBackdrop(this, {
                shadeAlpha: 0.42,
                parallaxAmount: 12,
                showRain: true
            });

            // Title block
            this.titleText = this.add.text(w / 2, h * 0.30, "THE LAST NIGHT", {
                fontFamily: "monospace",
                fontSize: "42px",
                fontStyle: "bold",
                color: "#e2ded4",
                stroke: "#040508",
                strokeThickness: 6,
                letterSpacing: 6
            }).setOrigin(0.5).setDepth(20);

            this.ruleLine = this.add.rectangle(w / 2, h * 0.38, 220, 1, 0x7a2b2b, 0.75)
                .setDepth(20);

            this.taglineText = this.add.text(w / 2, h * 0.43, "Some memories should never be remembered.", {
                fontFamily: "monospace",
                fontSize: "13px",
                fontStyle: "italic",
                color: "#a8a398",
                stroke: "#040508",
                strokeThickness: 4,
                align: "center"
            }).setOrigin(0.5).setDepth(20);

            // Continue prompt
            this.promptText = this.add.text(w / 2, h * 0.78, "PRESS ENTER OR CLICK TO CONTINUE", {
                fontFamily: "monospace",
                fontSize: "13px",
                fontStyle: "bold",
                color: "#d4cfc4",
                stroke: "#040508",
                strokeThickness: 4
            }).setOrigin(0.5).setDepth(20);

            this.studioMark = this.add.text(w / 2, h - 22, "yd0oStudio", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#6b6860"
            }).setOrigin(0.5).setDepth(20);

            this.tweens.add({
                targets: this.promptText,
                alpha: 0.32,
                duration: 1100,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });

            this._onPointerDown = () => this._enterMenu();
            this._onKeyDown = (ev) => {
                if (ev.repeat) return;
                if (ev.code === "Enter" || ev.code === "Space") {
                    ev.preventDefault();
                    this._enterMenu();
                }
            };
            this.input.on("pointerdown", this._onPointerDown);
            window.addEventListener("keydown", this._onKeyDown);

            this._onResize = (size) => this._layout(size.width, size.height);
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                this.scale.off("resize", this._onResize);
                this.input.off("pointerdown", this._onPointerDown);
                window.removeEventListener("keydown", this._onKeyDown);
                if (this.backdrop) this.backdrop.destroy();
            });

            this._layout(w, h);
        }

        _layout(w, h) {
            if (this.backdrop) this.backdrop.resize(w, h);

            const compact = w < 560;
            this.titleText.setFontSize(compact ? "28px" : "44px");
            this.titleText.setPosition(w / 2, h * 0.29);

            this.ruleLine.setPosition(w / 2, this.titleText.y + (compact ? 28 : 38));
            this.ruleLine.setSize(compact ? 160 : 240, 1);

            this.taglineText.setFontSize(compact ? "11px" : "13px");
            this.taglineText.setWordWrapWidth(Math.max(240, w - 48));
            this.taglineText.setPosition(w / 2, this.ruleLine.y + 24);

            this.promptText.setFontSize(compact ? "11px" : "13px");
            this.promptText.setPosition(w / 2, Math.min(h - 56, h * 0.78));
            this.studioMark.setPosition(w / 2, h - 22);
        }

        _enterMenu() {
            if (this.isLeaving) return;
            if (performance.now() - this.openedAt < 180) return;
            this.isLeaving = true;

            if (TLN.AudioSystem) TLN.AudioSystem.playClick();
            this.cameras.main.fadeOut(340, 5, 6, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                this.scene.start("MenuScene");
            });
        }

        update(time, delta) {
            if (this.backdrop) this.backdrop.update(time, delta);
        }
    }

    TLN.TitleScene = TitleScene;
})(window);
