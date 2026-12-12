(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class ShadowSystem {
        constructor(scene) {
            this.scene = scene;
            this.activeShadows = [];
            this.TILE = TLN.HouseMapData.TILE_SIZE;
        }

        spawnCrossing(tx1, ty1, tx2, ty2, durationMs = 1500) {
            if (this.activeShadows.length >= 2) return;
            const x1 = tx1 * this.TILE;
            const y1 = ty1 * this.TILE;
            const x2 = tx2 * this.TILE;
            const y2 = ty2 * this.TILE;

            const spr = this.scene.add.image(x1, y1, "shadow-figure-0")
                .setDepth(8100)
                .setAlpha(0)
                .setFlipX(x2 < x1);

            const entry = { sprite: spr, remaining: durationMs, vanishing: false };
            this.activeShadows.push(entry);

            this.scene.tweens.add({
                targets: spr,
                x: x2,
                y: y2,
                alpha: { from: 0, to: 0.72 },
                duration: durationMs * 0.65,
                ease: "Sine.easeInOut",
                onComplete: () => this._fadeOut(entry, 350)
            });
        }

        spawnStatic(tx, ty, durationMs = 2400, alpha = 0.68) {
            if (this.activeShadows.length >= 2) return;
            const wx = tx * this.TILE;
            const wy = ty * this.TILE;
            const spr = this.scene.add.image(wx, wy, "shadow-figure-1")
                .setDepth(8100)
                .setAlpha(0);

            const entry = { sprite: spr, remaining: durationMs, vanishing: false };
            this.activeShadows.push(entry);

            this.scene.tweens.add({
                targets: spr,
                alpha,
                duration: 280
            });
        }

        _fadeOut(entry, duration = 260) {
            if (!entry || entry.vanishing) return;
            entry.vanishing = true;
            this.scene.tweens.killTweensOf(entry.sprite);
            this.scene.tweens.add({
                targets: entry.sprite,
                alpha: 0,
                duration,
                onComplete: () => {
                    if (entry.sprite) entry.sprite.destroy();
                    const idx = this.activeShadows.indexOf(entry);
                    if (idx !== -1) this.activeShadows.splice(idx, 1);
                }
            });
        }

        update(delta, player) {
            if (this.scene && ((this.scene.isModalOpen && this.scene.isModalOpen()) || this.scene.scene.isPaused())) {
                return;
            }
            for (let i = this.activeShadows.length - 1; i >= 0; i--) {
                const entry = this.activeShadows[i];
                entry.remaining -= delta;

                if (player && player.sprite && !entry.vanishing) {
                    const dist = Phaser.Math.Distance.Between(
                        entry.sprite.x, entry.sprite.y,
                        player.sprite.x, player.sprite.y
                    );
                    if (dist < 82) {
                        this._fadeOut(entry, 220);
                        continue;
                    }
                }

                if (entry.remaining <= 0 && !entry.vanishing) {
                    this._fadeOut(entry, 320);
                }
            }
        }

        destroy() {
            this.activeShadows.forEach(e => {
                if (e.sprite) e.sprite.destroy();
            });
            this.activeShadows = [];
        }
    }

    TLN.ShadowSystem = ShadowSystem;
})(window);
