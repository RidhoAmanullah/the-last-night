(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class FlashlightSystem {
        constructor(scene) {
            this.scene = scene;
            this.isOn = true;
            this.battery = 100;
            this.maxBattery = 100;
            this.drainRate = 1.35; // % per detik saat menyala
            this.currentAngle = Math.PI / 2; // Menghadap bawah
            this.ambientLights = [];
            this.flickerTimer = 0;
            this.flickerMult = 1;
            this._lastPlayer = null;

            this._createRenderOverlay();

            this._onPreRender = () => {
                if (this._lastPlayer) {
                    this._renderOverlay(this._lastPlayer);
                }
            };
            this.scene.events.on(Phaser.Scenes.Events.PRE_RENDER, this._onPreRender);
        }

        _createRenderOverlay() {
            this.rtPad = 48;
            this.rtWidth = 640;
            this.rtHeight = 420;
            this.darknessRT = this.scene.add.renderTexture(0, 0, this.rtWidth, this.rtHeight);
            this.darknessRT.setOrigin(0, 0);
            this.darknessRT.setDepth(8500);

            // Brush reusable (tidak masuk display list utama)
            this.circleBrush = this.scene.make.image({ key: "flash-circle", add: false });
            this.circleBrush.setOrigin(0.5, 0.5);

            this.coneBrush = this.scene.make.image({ key: "flash-cone", add: false });
            this.coneBrush.setOrigin(0.04, 0.5);
        }

        registerAmbientLight(wx, wy, radius, alpha = 0.45) {
            const entry = { x: wx, y: wy, radius, alpha, baseAlpha: alpha };
            this.ambientLights.push(entry);
            return entry;
        }

        resizeForCamera() {
            const cam = this.scene.cameras.main;
            if (!cam || !this.darknessRT) return;
            const zoom = cam.zoom || 1;
            const viewW = Math.ceil(cam.width / zoom);
            const viewH = Math.ceil(cam.height / zoom);
            const newW = Math.min(TLN.HouseMapData.WORLD_WIDTH, viewW + this.rtPad * 2);
            const newH = Math.min(TLN.HouseMapData.WORLD_HEIGHT, viewH + this.rtPad * 2);
            if (newW !== this.rtWidth || newH !== this.rtHeight) {
                this.rtWidth = newW;
                this.rtHeight = newH;
                // Buat ulang RenderTexture agar ukuran framebuffer WebGL selalu presisi
                this.darknessRT.destroy();
                this.darknessRT = this.scene.add.renderTexture(0, 0, this.rtWidth, this.rtHeight);
                this.darknessRT.setOrigin(0, 0);
                this.darknessRT.setDepth(8500);
            }
        }

        toggle() {
            if (!this.isOn && this.battery <= 0) {
                this.scene.events.emit("flashlight-empty");
                return false;
            }
            this.isOn = !this.isOn;
            this.scene.events.emit("flashlight-changed", this.isOn, this.battery, this.maxBattery);
            return this.isOn;
        }

        setOn(val) {
            this.isOn = !!val && this.battery > 0;
            this.scene.events.emit("flashlight-changed", this.isOn, this.battery, this.maxBattery);
        }

        addBattery(amount) {
            this.battery = Phaser.Math.Clamp(this.battery + amount, 0, this.maxBattery);
            if (this.battery > 0 && !this.isOn) {
                this.isOn = true;
            }
            this.scene.events.emit("flashlight-changed", this.isOn, this.battery, this.maxBattery);
        }

        _getTargetAngle(direction) {
            switch (direction) {
                case "right": return 0;
                case "down": return Math.PI / 2;
                case "left": return Math.PI;
                case "up": return -Math.PI / 2;
                default: return Math.PI / 2;
            }
        }

        update(time, delta, player, freezeDrain = false) {
            const dt = delta * 0.001;
            this._lastPlayer = player;

            // Konsumsi baterai saat senter menyala & gameplay aktif
            if (this.isOn && !freezeDrain && this.battery > 0) {
                const prevInt = Math.ceil(this.battery);
                this.battery = Math.max(0, this.battery - this.drainRate * dt);
                if (this.battery <= 0) {
                    this.isOn = false;
                    this.scene.events.emit("flashlight-changed", this.isOn, this.battery, this.maxBattery);
                } else if (Math.ceil(this.battery) !== prevInt) {
                    this.scene.events.emit("flashlight-changed", this.isOn, this.battery, this.maxBattery);
                }
            }

            // Efek kedip realistis saat baterai < 20%
            if (this.isOn && this.battery > 0 && this.battery < 20) {
                this.flickerTimer -= delta;
                if (this.flickerTimer <= 0) {
                    this.flickerTimer = Phaser.Math.Between(60, 240);
                    this.flickerMult = Math.random() < 0.25 ? Phaser.Math.FloatBetween(0.25, 0.55) : Phaser.Math.FloatBetween(0.75, 1.0);
                }
            } else {
                this.flickerMult = 1;
            }

            // Smooth sweep sudut cahaya mengikuti arah karakter
            const targetAngle = this._getTargetAngle(player.direction);
            this.currentAngle = Phaser.Math.Angle.RotateTo(this.currentAngle, targetAngle, 12 * dt);
        }

        _renderOverlay(player) {
            if (!player || !player.sprite || !this.darknessRT) return;

            // Selaraskan RenderTexture kegelapan dengan worldView kamera yang sudah final di PRE_RENDER
            const cam = this.scene.cameras.main;
            const MapData = TLN.HouseMapData;
            const zoom = cam.zoom || 1;
            const camLeft = cam.worldView && cam.worldView.width > 0
                ? cam.worldView.x
                : cam.scrollX + cam.width * 0.5 * (1 - 1 / zoom);
            const camTop = cam.worldView && cam.worldView.height > 0
                ? cam.worldView.y
                : cam.scrollY + cam.height * 0.5 * (1 - 1 / zoom);

            const ox = Phaser.Math.Clamp(
                Math.floor(camLeft) - this.rtPad,
                0,
                Math.max(0, MapData.WORLD_WIDTH - this.rtWidth)
            );
            const oy = Phaser.Math.Clamp(
                Math.floor(camTop) - this.rtPad,
                0,
                Math.max(0, MapData.WORLD_HEIGHT - this.rtHeight)
            );
            this.darknessRT.setPosition(ox, oy);

            // Isi kegelapan di area viewport kamera
            this.darknessRT.clear();
            this.darknessRT.fill(0x030408, 0.92);

            const lx = player.sprite.x - ox;
            const ly = player.sprite.y - oy;

            // Cahaya redup alami tepat di sekitar karakter
            if (this.isOn && this.battery > 0) {
                this.circleBrush.setScale(0.85);
                this.circleBrush.setAlpha(0.88 * this.flickerMult);
                this.darknessRT.erase(this.circleBrush, lx, ly);

                // Kerucut cahaya senter
                this.coneBrush.setRotation(this.currentAngle);
                this.coneBrush.setScale(1.05, 0.95);
                this.coneBrush.setAlpha(0.96 * this.flickerMult);
                this.darknessRT.erase(this.coneBrush, lx, ly - 2);
            } else {
                // Jarak pandang darurat sangat sempit saat senter mati
                this.circleBrush.setScale(0.45);
                this.circleBrush.setAlpha(0.68);
                this.darknessRT.erase(this.circleBrush, lx, ly);
            }

            // Lubangi kegelapan tipis di sekitar lampu ruangan & jendela moonlight yang terlihat kamera
            for (let i = 0; i < this.ambientLights.length; i++) {
                const al = this.ambientLights[i];
                const rx = al.x - ox;
                const ry = al.y - oy;
                const pad = al.radius + 16;
                if (rx + pad < 0 || rx - pad > this.rtWidth || ry + pad < 0 || ry - pad > this.rtHeight) {
                    continue;
                }
                const scale = (al.radius * 2) / 192;
                this.circleBrush.setScale(scale);
                this.circleBrush.setAlpha(al.alpha);
                this.darknessRT.erase(this.circleBrush, rx, ry);
            }
        }

        destroy() {
            if (this._onPreRender && this.scene && this.scene.events) {
                this.scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this._onPreRender);
            }
            if (this.darknessRT) this.darknessRT.destroy();
            if (this.circleBrush) this.circleBrush.destroy();
            if (this.coneBrush) this.coneBrush.destroy();
        }
    }

    TLN.FlashlightSystem = FlashlightSystem;
})(window);
