(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class SplashScene extends Phaser.Scene {
        constructor() {
            super({ key: "SplashScene" });
        }

        create() {
            this.isLeaving = false;
            this.cameras.main.setBackgroundColor("#050608");
            this.cameras.main.fadeIn(500, 5, 6, 8);

            if (TLN.AudioSystem) {
                TLN.AudioSystem.playSceneAudio("splash");
            }

            const w = this.scale.width;
            const h = this.scale.height;

            this.bg = this.add.rectangle(0, 0, w, h, 0x050608).setOrigin(0, 0);
            this.grain = this.add.tileSprite(0, 0, w, h, "ui-grain").setOrigin(0, 0).setAlpha(0.14);
            this.vignette = this.add.image(0, 0, "ui-vignette").setOrigin(0, 0);

            this.centerGroup = this.add.container(w / 2, h / 2).setAlpha(0);

            this.titleText = this.add.text(0, -34, "THE LAST NIGHT", {
                fontFamily: "monospace",
                fontSize: "28px",
                fontStyle: "bold",
                color: "#dcd8ce",
                letterSpacing: 4
            }).setOrigin(0.5);

            this.byText = this.add.text(0, 4, "by", {
                fontFamily: "monospace",
                fontSize: "11px",
                color: "#6e6b64"
            }).setOrigin(0.5);

            this.studioText = this.add.text(0, 32, "yd0oStudio", {
                fontFamily: "monospace",
                fontSize: "18px",
                fontStyle: "bold",
                color: "#b8b3a6",
                letterSpacing: 2
            }).setOrigin(0.5);

            this.centerGroup.add([this.titleText, this.byText, this.studioText]);

            this.skipHint = this.add.text(w / 2, h - 24, "SPACE / CLICK TO SKIP", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#4a4843"
            }).setOrigin(0.5).setAlpha(0);

            // Fade in center brand
            this.tweens.add({
                targets: this.centerGroup,
                alpha: 1,
                duration: 900,
                ease: "Sine.easeOut"
            });

            this.tweens.add({
                targets: this.skipHint,
                alpha: 0.7,
                delay: 450,
                duration: 600
            });

            // Auto-proceed after ~3.5s
            this.autoTimer = this.time.delayedCall(3400, () => {
                this._goNext(false);
            });

            // Skip input (Space, Enter, or Click)
            this._onPointerDown = () => this._goNext(true);
            this._onKeyDown = (ev) => {
                if (ev.repeat) return;
                if (ev.code === "Space" || ev.code === "Enter") {
                    ev.preventDefault();
                    this._goNext(true);
                }
            };
            this.input.on("pointerdown", this._onPointerDown);
            window.addEventListener("keydown", this._onKeyDown);

            this._onResize = (size) => this._layout(size.width, size.height);
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                if (this.autoTimer) this.autoTimer.remove(false);
                this.scale.off("resize", this._onResize);
                this.input.off("pointerdown", this._onPointerDown);
                window.removeEventListener("keydown", this._onKeyDown);
            });

            this._layout(w, h);
        }

        _layout(w, h) {
            this.bg.setSize(w, h);
            this.grain.setSize(w, h);
            this.vignette.setDisplaySize(w, h);
            this.centerGroup.setPosition(w / 2, h / 2);

            const compact = w < 520;
            this.titleText.setFontSize(compact ? "22px" : "30px");
            this.studioText.setFontSize(compact ? "15px" : "18px");
            this.skipHint.setPosition(w / 2, h - 22);
        }

        _goNext(skipped) {
            if (this.isLeaving) return;
            this.isLeaving = true;
            if (this.autoTimer) this.autoTimer.remove(false);

            if (skipped && TLN.AudioSystem) {
                TLN.AudioSystem.playClick();
            }

            this.tweens.killTweensOf(this.centerGroup);
            this.tweens.add({
                targets: [this.centerGroup, this.skipHint],
                alpha: 0,
                duration: skipped ? 280 : 520,
                ease: "Sine.easeIn"
            });

            this.cameras.main.fadeOut(skipped ? 320 : 560, 5, 6, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                this.scene.start("TitleScene");
            });
        }

        update(time) {
            this.grain.tilePositionX = Math.floor((time * 0.05) % 128);
            this.grain.tilePositionY = Math.floor((time * 0.08) % 128);

            // Subtle flicker on title
            if (!this.isLeaving && this.centerGroup.alpha > 0.6) {
                const f = Math.sin(time * 0.011) * 0.03 + (Math.sin(time * 0.043) > 0.96 ? -0.14 : 0);
                this.titleText.setAlpha(Phaser.Math.Clamp(0.95 + f, 0.72, 1));
            }
        }
    }

    TLN.SplashScene = SplashScene;
})(window);
