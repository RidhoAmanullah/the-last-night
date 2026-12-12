(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class FlickerSystem {
        constructor(scene) {
            this.scene = scene;
            this.lights = [];
            this.activeEffects = []; // { roomId, mode, remainingMs }
        }

        registerLight(lightObj) {
            // lightObj: { sprite, baseAlpha, seed, roomId }
            this.lights.push(lightObj);
        }

        triggerFlicker(roomId, mode = "pulse", durationMs = 2400) {
            this.activeEffects.push({
                roomId: roomId || "all",
                mode,
                remainingMs: durationMs
            });
        }

        update(time, delta, monster) {
            if (this.scene && ((this.scene.isModalOpen && this.scene.isModalOpen()) || this.scene.scene.isPaused())) {
                return;
            }

            // Tick active scripted flicker effects
            for (let i = this.activeEffects.length - 1; i >= 0; i--) {
                this.activeEffects[i].remainingMs -= delta;
                if (this.activeEffects[i].remainingMs <= 0) {
                    this.activeEffects.splice(i, 1);
                }
            }

            const monsterChasing = monster && monster.isActive &&
                (monster.state === "CHASE" || monster.state === "ATTACK");
            const mx = monster && monster.sprite ? monster.sprite.x : 0;
            const my = monster && monster.sprite ? monster.sprite.y : 0;

            for (let i = 0; i < this.lights.length; i++) {
                const fl = this.lights[i];
                if (!fl.sprite || !fl.sprite.active) continue;

                const wave = Math.sin(time * 0.004 + fl.seed) * 0.03 +
                    Math.sin(time * 0.019 + fl.seed * 2) * 0.02;
                let targetAlpha = fl.baseAlpha + wave;

                // Apply room/global flicker overrides
                for (let j = 0; j < this.activeEffects.length; j++) {
                    const fx = this.activeEffects[j];
                    if (fx.roomId !== "all" && fx.roomId !== fl.roomId) continue;
                    if (fx.mode === "blackout") {
                        targetAlpha = 0.02;
                    } else if (fx.mode === "dim") {
                        targetAlpha *= 0.35;
                    } else {
                        const pulse = Math.sin(time * 0.055 + fl.seed);
                        targetAlpha = pulse > 0.15 ? fl.baseAlpha * 1.15 : 0.04;
                    }
                }

                // Proximity flicker when The Hollow is chasing nearby
                if (monsterChasing) {
                    const dist = Phaser.Math.Distance.Between(mx, my, fl.sprite.x, fl.sprite.y);
                    if (dist < 220) {
                        const glitch = Math.sin(time * 0.065 + fl.seed) > 0.2 ? 1.1 : 0.08;
                        targetAlpha *= glitch;
                    }
                }

                const finalAlpha = Phaser.Math.Clamp(targetAlpha, 0.02, 0.55);
                fl.sprite.setAlpha(finalAlpha);
                if (fl.ambientRef) {
                    const ratio = fl.baseAlpha > 0 ? finalAlpha / fl.baseAlpha : 1;
                    fl.ambientRef.alpha = Phaser.Math.Clamp(fl.ambientRef.baseAlpha * ratio, 0.02, 0.65);
                }
            }
        }

        destroy() {
            this.lights = [];
            this.activeEffects = [];
        }
    }

    TLN.FlickerSystem = FlickerSystem;
})(window);
