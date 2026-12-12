(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class Echo {
        constructor(scene) {
            this.scene = scene;
            this.active = false;
            this.elapsed = 0;
            this.duration = 7000;
            this.hintShown = false;
            this.hintText = "";

            Echo.registerAnimations(scene);

            this.sprite = scene.add.sprite(0, 0, "echo-idle-0")
                .setDepth(8150)
                .setAlpha(0)
                .setVisible(false);

            this.aura = scene.add.image(0, 0, "light-glow")
                .setTint(0x9ec2e6)
                .setDisplaySize(76, 76)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(8140)
                .setAlpha(0)
                .setVisible(false);
        }

        static registerAnimations(scene) {
            if (!scene.anims.exists("echo-idle")) {
                scene.anims.create({
                    key: "echo-idle",
                    frames: [{ key: "echo-idle-0" }, { key: "echo-idle-1" }],
                    frameRate: 2.0,
                    repeat: -1
                });
            }
            if (!scene.anims.exists("echo-turn")) {
                scene.anims.create({
                    key: "echo-turn",
                    frames: [{ key: "echo-turn-0" }, { key: "echo-idle-0" }],
                    frameRate: 3.0,
                    repeat: 0
                });
            }
        }

        appear(wx, wy, options = {}) {
            if (this.active) return;
            this.active = true;
            this.elapsed = 0;
            this.duration = options.duration || 6800;
            this.hintText = options.hint || "";
            this.hintShown = false;
            this.turnedToward = false;
            this.vanishing = false;

            this.sprite.setPosition(wx, wy).setAlpha(0).setVisible(true);
            this.sprite.anims.play("echo-idle", true);
            this.aura.setPosition(wx, wy).setAlpha(0).setVisible(true);

            this.scene.tweens.killTweensOf([this.sprite, this.aura]);
            this.scene.tweens.add({
                targets: this.sprite,
                alpha: 0.72,
                duration: 650,
                ease: "Sine.easeOut"
            });
            this.scene.tweens.add({
                targets: this.aura,
                alpha: 0.24,
                duration: 700
            });
        }

        vanish() {
            if (!this.active || this.vanishing) return;
            this.vanishing = true;
            this.scene.tweens.killTweensOf([this.sprite, this.aura]);
            this.scene.tweens.add({
                targets: [this.sprite, this.aura],
                alpha: 0,
                duration: 550,
                ease: "Sine.easeIn",
                onComplete: () => {
                    this.active = false;
                    this.vanishing = false;
                    this.sprite.setVisible(false);
                    this.aura.setVisible(false);
                }
            });
        }

        update(time, delta, player) {
            if (!this.active || !player || !player.sprite) return;
            if ((this.scene.isModalOpen && this.scene.isModalOpen()) || this.scene.scene.isPaused()) return;
            this.elapsed += delta;

            // Gentle float
            this.aura.y = this.sprite.y + Math.sin(time * 0.003) * 2;

            // Face player silently
            this.sprite.setFlipX(player.sprite.x < this.sprite.x);

            const dist = Phaser.Math.Distance.Between(
                this.sprite.x, this.sprite.y,
                player.sprite.x, player.sprite.y
            );

            if (!this.turnedToward && dist < 210) {
                this.turnedToward = true;
                this.sprite.anims.play("echo-turn", true);
                this.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
                    if (this.active && !this.vanishing) {
                        this.sprite.anims.play("echo-idle", true);
                    }
                });
            }

            // Show indirect story clue toast when Elias spots her clearly
            if (!this.hintShown && this.hintText && dist < 175) {
                this.hintShown = true;
                this.scene.events.emit("show-toast", this.hintText);
            }

            // Vanish softly when approached closely or after duration
            if (dist < 68 || this.elapsed >= this.duration) {
                this.vanish();
            }
        }

        destroy() {
            if (this.sprite) this.sprite.destroy();
            if (this.aura) this.aura.destroy();
        }
    }

    TLN.Echo = Echo;
})(window);
