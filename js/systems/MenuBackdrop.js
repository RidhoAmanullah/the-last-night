(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class MenuBackdrop {
        constructor(scene, options = {}) {
            this.scene = scene;
            this.shadeAlpha = typeof options.shadeAlpha === "number" ? options.shadeAlpha : 0.55;
            this.parallaxAmount = typeof options.parallaxAmount === "number" ? options.parallaxAmount : 10;
            this.showRain = options.showRain !== false;

            this.targetOffsetX = 0;
            this.targetOffsetY = 0;
            this.currentOffsetX = 0;
            this.currentOffsetY = 0;

            const w = scene.scale.width;
            const h = scene.scale.height;

            // Base background
            this.bgFill = scene.add.rectangle(0, 0, w, h, 0x050608).setOrigin(0, 0).setDepth(0);

            // Pixel-art house scene
            this.houseImg = scene.add.image(w / 2, h / 2, "bg-house-pixel").setOrigin(0.5, 0.5).setDepth(1);

            // Flickering window glows (relative to 320x180 artwork)
            this.glowUp = scene.add.image(w / 2, h / 2, "bg-window-glow")
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(2)
                .setAlpha(0.35);
            this.glowDown = scene.add.image(w / 2, h / 2, "bg-window-glow")
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(2)
                .setAlpha(0.3);

            // Drifting fog strips
            this.fogBack = scene.add.tileSprite(0, 0, w, 128, "bg-fog-strip")
                .setOrigin(0, 1)
                .setDepth(3)
                .setAlpha(0.42);
            this.fogFront = scene.add.tileSprite(0, 0, w, 96, "bg-fog-strip")
                .setOrigin(0, 1)
                .setDepth(4)
                .setAlpha(0.32);

            // Rain graphics
            this.rainGfx = scene.add.graphics().setDepth(5);
            this.drops = [];
            if (this.showRain) {
                for (let i = 0; i < 72; i++) {
                    this.drops.push({
                        x: Math.random() * w,
                        y: Math.random() * h,
                        len: 8 + Math.random() * 10,
                        speed: 360 + Math.random() * 200,
                        alpha: 0.12 + Math.random() * 0.22
                    });
                }
            }

            // Readability shade overlay
            this.shade = scene.add.rectangle(0, 0, w, h, 0x040508, this.shadeAlpha)
                .setOrigin(0, 0)
                .setDepth(6);

            // Subtle film grain & vignette
            this.grain = scene.add.tileSprite(0, 0, w, h, "ui-grain")
                .setOrigin(0, 0)
                .setDepth(7)
                .setAlpha(0.18);
            this.vignette = scene.add.image(0, 0, "ui-vignette")
                .setOrigin(0, 0)
                .setDepth(8);

            this._onPointerMove = (pointer) => {
                const sw = this.scene.scale.width || 1;
                const sh = this.scene.scale.height || 1;
                const nx = (pointer.x / sw - 0.5) * 2;
                const ny = (pointer.y / sh - 0.5) * 2;
                this.targetOffsetX = -nx * this.parallaxAmount;
                this.targetOffsetY = -ny * (this.parallaxAmount * 0.6);
            };
            scene.input.on("pointermove", this._onPointerMove);

            this.resize(w, h);
        }

        resize(width, height) {
            this.bgFill.setSize(width, height);
            this.shade.setSize(width, height);
            this.vignette.setDisplaySize(width, height);
            this.grain.setSize(width, height);

            // Cover scaling with slight margin for parallax
            const pad = this.parallaxAmount * 2 + 8;
            const scale = Math.max((width + pad) / 320, (height + pad) / 180);
            this.houseScale = scale;
            this.houseImg.setDisplaySize(Math.ceil(320 * scale), Math.ceil(180 * scale));

            this.fogBack.setPosition(0, height);
            this.fogBack.setSize(width, Math.max(90, height * 0.28));
            this.fogFront.setPosition(0, height);
            this.fogFront.setSize(width, Math.max(70, height * 0.18));

            const glowSize = Math.round(36 * scale);
            this.glowUp.setDisplaySize(glowSize, glowSize);
            this.glowDown.setDisplaySize(glowSize, glowSize);

            this._updateParallaxPositions();
        }

        _updateParallaxPositions() {
            const w = this.scene.scale.width;
            const h = this.scene.scale.height;
            const cx = w / 2 + this.currentOffsetX;
            const cy = h / 2 + this.currentOffsetY;

            this.houseImg.setPosition(cx, cy);

            const s = this.houseScale || 1;
            // Window positions relative to 320x180 center (160, 90)
            this.glowUp.setPosition(cx + (162 - 160) * s, cy + (82 - 90) * s);
            this.glowDown.setPosition(cx + (132 - 160) * s, cy + (116 - 90) * s);
        }

        update(time, delta) {
            const dt = Math.min(0.05, (delta || 16) * 0.001);
            const w = this.scene.scale.width;
            const h = this.scene.scale.height;

            // Smooth parallax interpolation
            this.currentOffsetX += (this.targetOffsetX - this.currentOffsetX) * Math.min(1, dt * 4);
            this.currentOffsetY += (this.targetOffsetY - this.currentOffsetY) * Math.min(1, dt * 4);
            this._updateParallaxPositions();

            // Slow eerie window flicker
            const flick1 = 0.28 + Math.sin(time * 0.0018) * 0.08 + (Math.sin(time * 0.017) > 0.92 ? -0.14 : 0);
            const flick2 = 0.22 + Math.cos(time * 0.0013 + 1.4) * 0.07 + (Math.sin(time * 0.023 + 2.1) > 0.95 ? -0.12 : 0);
            this.glowUp.setAlpha(Phaser.Math.Clamp(flick1, 0.06, 0.48));
            this.glowDown.setAlpha(Phaser.Math.Clamp(flick2, 0.05, 0.42));

            // Drifting fog
            this.fogBack.tilePositionX += dt * 10;
            this.fogFront.tilePositionX -= dt * 16;

            // Subtle film grain jitter
            this.grain.tilePositionX = Math.floor((time * 0.07) % 128);
            this.grain.tilePositionY = Math.floor((time * 0.11) % 128);

            // Pixel rain
            if (this.showRain) {
                this.rainGfx.clear();
                for (let i = 0; i < this.drops.length; i++) {
                    const d = this.drops[i];
                    d.x -= d.speed * 0.16 * dt;
                    d.y += d.speed * dt;
                    if (d.y > h + 20 || d.x < -20) {
                        d.x = Math.random() * (w + 60);
                        d.y = -15 - Math.random() * 40;
                    }
                    this.rainGfx.lineStyle(1, 0x9aaec7, d.alpha);
                    this.rainGfx.beginPath();
                    this.rainGfx.moveTo(d.x, d.y);
                    this.rainGfx.lineTo(d.x - d.len * 0.18, d.y + d.len);
                    this.rainGfx.strokePath();
                }
            }
        }

        destroy() {
            if (this._onPointerMove && this.scene && this.scene.input) {
                this.scene.input.off("pointermove", this._onPointerMove);
            }
        }
    }

    TLN.MenuBackdrop = MenuBackdrop;
})(window);
