(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class GameScene extends Phaser.Scene {
        constructor() {
            super({ key: "GameScene" });
        }

        init(data) {
            this.launchData = data || {};
            this.isGameEnded = false;
        }

        create() {
            if (TLN.TextureGenerator) {
                TLN.TextureGenerator.generateAllTextures(this);
            }

            if (TLN.AudioSystem) {
                TLN.AudioSystem.setPaused(false);
                TLN.AudioSystem.playSceneAudio("gameplay");
            }

            const MapData = TLN.HouseMapData;
            const TILE = MapData.TILE_SIZE;

            this.physics.world.setBounds(0, 0, MapData.WORLD_WIDTH, MapData.WORLD_HEIGHT);
            this.cameras.main.setBackgroundColor("#06070a");
            this.cameras.main.fadeIn(420, 5, 6, 8);

            this.flickerLights = [];
            this.dustMotes = [];
            this.activeRoomId = null;
            this.modalActive = false;
            this.modalCooldownUntil = 0;
            this.uiReadyHandled = false;
            this._lastChaseTension = -1;

            // 1. Sistem Inventory, Senter, & Flicker
            this.inventory = new TLN.InventorySystem(this);
            this.flashlight = new TLN.FlashlightSystem(this);
            this.flickerSystem = new TLN.FlickerSystem(this);

            // 2. Bangun peta lantai & dinding
            const grid = MapData.buildTileGrid();
            this._renderTileGrid(grid, TILE);
            this._buildWallColliders(grid, TILE);

            // 3. Dekorasi lantai, dinding, jendela, & furnitur
            this._renderFloorDecors(MapData.FLOOR_DECORS, TILE);
            this._renderWallDecors(MapData.WALL_DECORS, TILE);
            this._buildFurniture(MapData.FURNITURE, TILE);

            // 4. Sistem Interaksi, Pintu, Pathfinding, & Hiding
            this.interactions = new TLN.InteractionSystem(this, this.inventory);
            this.pathfinding = new TLN.PathfindingSystem(this);
            this.shadowSystem = new TLN.ShadowSystem(this);
            this.jumpscareSystem = new TLN.JumpscareSystem(this);
            this.hiding = new TLN.HidingSystem(this);

            // 5. Karakter utama di Living Room (atau posisi tersimpan jika Continue)
            const savedData = (!this.launchData.isNewGame && TLN.SaveSystem) ? TLN.SaveSystem.load() : null;
            this._hasSavedData = !!savedData;
            const startX = savedData ? savedData.player.x : MapData.SPAWN_POINT.x;
            const startY = savedData ? savedData.player.y : MapData.SPAWN_POINT.y;

            this.player = new TLN.Player(this, startX, startY);
            if (savedData) {
                const validDirs = ["down", "up", "left", "right"];
                this.player.direction = validDirs.includes(savedData.player.direction)
                    ? savedData.player.direction
                    : "down";
                this.inventory.importState(savedData.inventory);
                if (this.launchData.restoreHpIfZero && this.inventory.hp <= 0) {
                    this.inventory.hp = this.inventory.maxHp;
                }
                this.interactions.importState(savedData.interactions);
                if (savedData.flashlight) {
                    const bat = Number(savedData.flashlight.battery);
                    this.flashlight.battery = Phaser.Math.Clamp(
                        Number.isFinite(bat) ? bat : this.flashlight.maxBattery,
                        0,
                        this.flashlight.maxBattery
                    );
                    this.flashlight.setOn(!!savedData.flashlight.isOn);
                }
                this.flashlight.currentAngle = this.flashlight._getTargetAngle(this.player.direction);
            }
            this.player.setFlashlightActive(this.flashlight.isOn);

            // 5b. Entitas Horror: The Hollow (Monster), The Echo (Mara), & Horror Event Director
            this.monster = new TLN.Monster(this, startX, startY);
            this.echo = new TLN.Echo(this);
            this.horrorEvents = new TLN.HorrorEventSystem(this);
            if (savedData && savedData.horror) {
                this.horrorEvents.importState(savedData.horror);
            } else {
                this.horrorEvents.refreshChapter(true);
            }

            // 6. Aktifkan collision antara karakter, monster, dinding, furnitur, dan pintu
            this.physics.add.collider(this.player.sprite, this.wallGroup);
            this.physics.add.collider(this.player.sprite, this.furnitureGroup);
            this.physics.add.collider(this.player.sprite, this.interactions.doorColliders);

            this.physics.add.collider(this.monster.sprite, this.wallGroup);
            this.physics.add.collider(this.monster.sprite, this.furnitureGroup);
            this.physics.add.collider(this.monster.sprite, this.interactions.doorColliders);

            // 7. Atmosfer debu halus
            this._createDustMotes(MapData.WORLD_WIDTH, MapData.WORLD_HEIGHT);

            // 8. Sistem kamera mengikuti pemain + batas peta + responsive zoom
            const cam = this.cameras.main;
            cam.setBounds(0, 0, MapData.WORLD_WIDTH, MapData.WORLD_HEIGHT);
            this._applyResponsiveCamera(this.scale.width, this.scale.height);
            cam.centerOn(startX, startY);
            cam.startFollow(this.player.sprite, true, 0.12, 0.12);

            // 9. Shortcut senter [F], baterai cepat [R], auto-save, & kondisi Game Over / Ending
            this._setupGameplayKeys();
            this._setupAutoSave();
            this._setupOutcomeListeners();

            // 10. Jalankan HUD terpisah (UIScene akan memanggil onUIReady setelah listener siap)
            if (!this.scene.isActive("UIScene")) {
                this.scene.launch("UIScene");
            } else {
                this.onUIReady();
            }

            this._onResize = (size) => {
                this._applyResponsiveCamera(size.width, size.height);
            };
            this.scale.on("resize", this._onResize);

            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
                this.scale.off("resize", this._onResize);
                if (this._onBeforeUnload) {
                    window.removeEventListener("beforeunload", this._onBeforeUnload);
                }
                if (this._onFlashlightChangedPlayer) {
                    this.events.off("flashlight-changed", this._onFlashlightChangedPlayer);
                }
                if (this._saveNow) {
                    this.events.off("progress-changed", this._saveNow);
                    this.events.off("door-toggled", this._saveNow);
                    this.events.off("inventory-changed", this._saveNow);
                }
                if (this._onHpCheck) {
                    this.events.off("hp-changed", this._onHpCheck);
                }
                if (this._onEscapedOutcome) {
                    this.events.off("game-escaped", this._onEscapedOutcome);
                }
                if (this._onBadEndingOutcome) {
                    this.events.off("game-bad-ending", this._onBadEndingOutcome);
                }
                if (this.player) this.player.destroy();
                if (this.flashlight) this.flashlight.destroy();
                if (this.flickerSystem) this.flickerSystem.destroy();
                if (this.jumpscareSystem) this.jumpscareSystem.destroy();
                if (this.interactions) this.interactions.destroy();
                if (this.hiding) this.hiding.destroy();
                if (this.monster) this.monster.destroy();
                if (this.echo) this.echo.destroy();
                if (this.shadowSystem) this.shadowSystem.destroy();
                if (this.horrorEvents) this.horrorEvents.destroy();
            });
        }

        onUIReady() {
            if (this.uiReadyHandled) return;
            this.uiReadyHandled = true;

            this._updateCurrentRoom();
            this.inventory.emitChange();
            this.events.emit("hp-changed", this.inventory.hp, this.inventory.maxHp);
            this.events.emit("flashlight-changed", this.flashlight.isOn, this.flashlight.battery, this.flashlight.maxBattery);

            if (this._hasSavedData) {
                this.events.emit("show-toast", "Progres permainan sebelumnya dilanjutkan.");
            } else {
                this.events.emit("show-dialog", {
                    title: "23:54 — RUMAH KELUARGA WIJAYA",
                    text: "Elias... kepalamu terasa pusing. Hujan badai menggempur jendela, dan pintu utama terkunci rapat dari dalam.\n\nPeriksa ruangan sekitar dengan [E], nyalakan/matikan senter dengan [F], buka tas dengan [TAB] / [I], dan tekan [ESC] untuk jeda."
                });
            }
        }

        _setupGameplayKeys() {
            this.keyF = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F);
            this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);

            this.keyF.on("down", (key, event) => {
                if (event && event.repeat) return;
                if (this.isModalOpen() || this.isGameEnded) return;
                if (this.hiding && this.hiding.isHiding) {
                    this.events.emit("show-toast", "Tidak bisa menyalakan senter saat bersembunyi.");
                    return;
                }
                const on = this.flashlight.toggle();
                this.player.setFlashlightActive(on);
                if (TLN.AudioSystem) TLN.AudioSystem.playFlashlight();
                if (!on && this.flashlight.battery <= 0) {
                    this.events.emit("show-toast", "Baterai senter habis! Gunakan Baterai AA dari tas [TAB].");
                }
            });

            this.keyR.on("down", (key, event) => {
                if (event && event.repeat) return;
                if (this.isModalOpen() || this.isGameEnded) return;
                const res = this.inventory.useItem("battery");
                this.player.setFlashlightActive(this.flashlight.isOn);
                if (res.ok && TLN.AudioSystem) TLN.AudioSystem.playPickup();
                this.events.emit("show-toast", res.message);
            });

            this._onFlashlightChangedPlayer = (isOn) => {
                if (this.player) this.player.setFlashlightActive(isOn);
            };
            this.events.on("flashlight-changed", this._onFlashlightChangedPlayer);
        }

        _setupAutoSave() {
            if (!TLN.SaveSystem) return;
            this._saveNow = () => {
                if (!this.isGameEnded) {
                    TLN.SaveSystem.save(this);
                }
            };

            this.events.on("progress-changed", this._saveNow);
            this.events.on("door-toggled", this._saveNow);
            this.events.on("inventory-changed", this._saveNow);

            this.time.addEvent({
                delay: 5000,
                loop: true,
                callback: this._saveNow
            });

            this._onBeforeUnload = () => this._saveNow();
            window.addEventListener("beforeunload", this._onBeforeUnload);
        }

        _setupOutcomeListeners() {
            this._onHpCheck = (hp) => {
                if (!this.isGameEnded && hp <= 0) {
                    this._triggerGameOver("Kesadaran Elias habis di dalam rumah.");
                }
            };
            this._onEscapedOutcome = (info) => {
                const endingType = info && info.trueEndingReady ? "true" : "normal";
                this._triggerEnding(endingType);
            };
            this._onBadEndingOutcome = () => {
                this._triggerEnding("bad");
            };

            this.events.on("hp-changed", this._onHpCheck);
            this.events.on("game-escaped", this._onEscapedOutcome);
            this.events.on("game-bad-ending", this._onBadEndingOutcome);
        }

        openPauseMenu() {
            if (this.isGameEnded || this.scene.isPaused() || this.scene.isActive("PauseScene")) return;
            if (this.player) this.player.cancelPointerMove();
            if (TLN.AudioSystem) {
                TLN.AudioSystem.playClick();
                TLN.AudioSystem.setPaused(true);
            }
            this.scene.pause("UIScene");
            this.scene.pause("GameScene");
            this.scene.launch("PauseScene");
        }

        onResumeFromPause() {
            this.modalCooldownUntil = this.time.now + 150;
        }

        _triggerGameOver(reason) {
            if (this.isGameEnded) return;
            this.isGameEnded = true;
            this.setModalOpen(true);

            this.cameras.main.fadeOut(500, 4, 3, 5);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                this.scene.stop("UIScene");
                this.scene.start("GameOverScene", { reason });
            });
        }

        _triggerEnding(endingType) {
            if (this.isGameEnded) return;
            this.isGameEnded = true;
            this.setModalOpen(true);

            this.cameras.main.fadeOut(650, 5, 6, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                this.scene.stop("UIScene");
                this.scene.start("EndingScene", { endingType });
            });
        }

        resetNewGame() {
            if (TLN.SaveSystem) TLN.SaveSystem.clearRunSave();
            this.scene.stop("UIScene");
            this.scene.restart({ isNewGame: true });
        }

        setModalOpen(open) {
            const wasOpen = this.modalActive;
            this.modalActive = !!open;
            if (wasOpen && !this.modalActive) {
                this.modalCooldownUntil = this.time.now + 150;
            }
            if (this.player) {
                this.player.setCanMove(!this.modalActive);
            }
        }

        isModalOpen() {
            return this.modalActive;
        }

        isInteractionBlocked() {
            return this.modalActive || this.time.now < this.modalCooldownUntil;
        }

        _renderTileGrid(grid, TILE) {
            const MapData = TLN.HouseMapData;
            const T = MapData.TILES;
            const rows = grid.length;
            const cols = grid[0].length;

            const floorRT = this.add.renderTexture(0, 0, MapData.WORLD_WIDTH, MapData.WORLD_HEIGHT)
                .setOrigin(0, 0)
                .setDepth(0);
            const wallRT = this.add.renderTexture(0, 0, MapData.WORLD_WIDTH, MapData.WORLD_HEIGHT)
                .setOrigin(0, 0)
                .setDepth(2);

            const stamp = this.make.image({ key: "tile-floor-1", add: false }).setOrigin(0, 0);

            floorRT.beginDraw();
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const code = grid[r][c];
                    if (code >= 1 && code <= 6) {
                        stamp.setTexture(`tile-floor-${code}`);
                        floorRT.batchDraw(stamp, c * TILE, r * TILE);
                    }
                }
            }
            floorRT.endDraw();

            wallRT.beginDraw();
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const code = grid[r][c];
                    const wx = c * TILE;
                    const wy = r * TILE;
                    if (code === T.WALL_TOP) {
                        stamp.setTexture("tile-wall-top");
                        wallRT.batchDraw(stamp, wx, wy);
                    } else if (code === T.WALL_FACE) {
                        stamp.setTexture("tile-wall-face");
                        wallRT.batchDraw(stamp, wx, wy);
                    } else if (code === T.WALL_SIDE) {
                        stamp.setTexture("tile-wall-side");
                        wallRT.batchDraw(stamp, wx, wy);
                    }
                }
            }
            wallRT.endDraw();

            stamp.destroy();
            this.floorRT = floorRT;
            this.wallRT = wallRT;
        }

        _buildWallColliders(grid, TILE) {
            this.wallGroup = this.physics.add.staticGroup();
            const rows = grid.length;
            const cols = grid[0].length;
            const isSolidWall = (code) => code === 0 || code >= 10;

            for (let r = 0; r < rows; r++) {
                let runStart = -1;
                for (let c = 0; c <= cols; c++) {
                    const solid = c < cols && isSolidWall(grid[r][c]);
                    if (solid && runStart === -1) {
                        runStart = c;
                    } else if (!solid && runStart !== -1) {
                        const runLen = c - runStart;
                        const w = runLen * TILE;
                        const h = TILE;
                        const cx = runStart * TILE + w / 2;
                        const cy = r * TILE + h / 2;

                        const block = this.add.rectangle(cx, cy, w, h);
                        block.setVisible(false);
                        this.physics.add.existing(block, true);
                        this.wallGroup.add(block);
                        runStart = -1;
                    }
                }
            }
        }

        _renderFloorDecors(decors, TILE) {
            decors.forEach(d => {
                const img = this.add.image(d.x * TILE, d.y * TILE, `decor-${d.type}`).setOrigin(0, 0);
                img.setDisplaySize(Math.round(d.w * TILE), Math.round(d.h * TILE));
                img.setDepth(1);
            });
        }

        _renderWallDecors(decors, TILE) {
            decors.forEach(d => {
                const wx = d.x * TILE;
                const wy = d.y * TILE;
                const key = `wall-${d.type}`;
                if (!this.textures.exists(key)) return;

                this.add.image(wx, wy, key).setOrigin(0, 0).setDepth(3);

                if (d.moonlight) {
                    const glow = this.add.image(wx + 24, wy + 34, "light-glow");
                    glow.setTint(0x5b8bc9);
                    glow.setAlpha(0.24);
                    glow.setDisplaySize(130, 110);
                    glow.setBlendMode(Phaser.BlendModes.ADD);
                    glow.setDepth(8000);
                    this.flashlight.registerAmbientLight(wx + 24, wy + 34, 65, 0.40);
                }

                if (d.type === "wall_lamp") {
                    const glow = this.add.image(wx + 8, wy + 18, "light-glow");
                    glow.setTint(0xffaa55);
                    glow.setAlpha(0.32);
                    glow.setDisplaySize(120, 120);
                    glow.setBlendMode(Phaser.BlendModes.ADD);
                    glow.setDepth(8000);
                    const room = TLN.HouseMapData.getRoomAtWorldPos(wx + 8, wy + 40);
                    const ambientRef = this.flashlight.registerAmbientLight(wx + 8, wy + 18, 62, 0.48);
                    const lightObj = {
                        sprite: glow,
                        baseAlpha: 0.30,
                        seed: Math.random() * 100,
                        roomId: room ? room.id : "hallway",
                        ambientRef
                    };
                    this.flickerLights.push(lightObj);
                    if (this.flickerSystem) this.flickerSystem.registerLight(lightObj);
                }
            });
        }

        _buildFurniture(furnitureList, TILE) {
            this.furnitureGroup = this.physics.add.staticGroup();

            furnitureList.forEach(item => {
                const px = Math.round(item.x * TILE);
                const py = Math.round(item.y * TILE);
                const wPx = Math.round(item.w * TILE);
                const hPx = Math.round(item.h * TILE);

                const spr = this.add.image(px, py, `furn-${item.type}`).setOrigin(0, 0);
                spr.setDisplaySize(wPx, hPx);
                spr.setDepth(py + hPx);

                const padTop = Math.round((item.colPadTop ?? 0.35) * hPx);
                const colH = Math.max(10, hPx - padTop);
                const colW = Math.max(12, wPx - 4);
                const cx = px + wPx / 2;
                const cy = py + padTop + colH / 2;

                const colliderBox = this.add.rectangle(cx, cy, colW, colH);
                colliderBox.setVisible(false);
                this.physics.add.existing(colliderBox, true);
                this.furnitureGroup.add(colliderBox);

                if (item.lightColor) {
                    const lx = px + wPx / 2;
                    const ly = py + hPx * 0.35;
                    const glow = this.add.image(lx, ly, "light-glow");
                    glow.setTint(item.lightColor);
                    const rad = (item.lightRadius || 80) * 2;
                    glow.setDisplaySize(rad, rad);
                    glow.setAlpha(0.28);
                    glow.setBlendMode(Phaser.BlendModes.ADD);
                    glow.setDepth(8000);
                    const ambientRef = this.flashlight.registerAmbientLight(lx, ly, (item.lightRadius || 80) * 0.85, 0.45);
                    const lightObj = {
                        sprite: glow,
                        baseAlpha: 0.27,
                        seed: Math.random() * 100,
                        roomId: item.room || "living_room",
                        ambientRef
                    };
                    this.flickerLights.push(lightObj);
                    if (this.flickerSystem) this.flickerSystem.registerLight(lightObj);
                }
            });
        }

        _createDustMotes(worldW, worldH) {
            for (let i = 0; i < 42; i++) {
                const mote = this.add.rectangle(
                    Phaser.Math.Between(40, worldW - 40),
                    Phaser.Math.Between(40, worldH - 40),
                    2,
                    2,
                    0xbcb8ad,
                    Phaser.Math.FloatBetween(0.08, 0.25)
                );
                mote.setDepth(8200);
                this.dustMotes.push({
                    sprite: mote,
                    vx: Phaser.Math.FloatBetween(-6, 6),
                    vy: Phaser.Math.FloatBetween(-4, 4),
                    phase: Math.random() * Math.PI * 2
                });
            }
        }

        _applyResponsiveCamera(width, height) {
            const MapData = TLN.HouseMapData;
            const cam = this.cameras.main;

            const targetW = 480;
            const targetH = 290;
            let zoom = Math.min(width / targetW, height / targetH);
            const userScale = TLN.SettingsSystem ? TLN.SettingsSystem.get("displayScale") : 1.0;
            zoom *= (Number.isFinite(userScale) ? userScale : 1.0);

            const minZoomForWorld = Math.max(
                width / MapData.WORLD_WIDTH,
                height / MapData.WORLD_HEIGHT
            );

            zoom = Phaser.Math.Clamp(zoom, Math.max(1.05, minZoomForWorld), 3.4);
            cam.setZoom(zoom);
            cam.setRoundPixels(true);

            if (this.flashlight) {
                this.flashlight.resizeForCamera();
            }
        }

        _updateCurrentRoom() {
            if (!this.player || !this.player.sprite.body) return;
            const room = TLN.HouseMapData.getRoomAtWorldPos(
                this.player.sprite.x,
                this.player.sprite.body.bottom - 4
            );
            if (room && room.id !== this.activeRoomId) {
                this.activeRoomId = room.id;
                this.events.emit("room-changed", room);
            }
        }

        update(time, delta) {
            if (this.player) {
                this.player.update(delta);
                this._updateCurrentRoom();
            }

            if (this.interactions && this.player) {
                this.interactions.update(this.player);
            }

            if (this.hiding && this.player) {
                this.hiding.update(this.player);
            }

            if (this.flashlight && this.player) {
                this.flashlight.update(time, delta, this.player, this.isModalOpen());
            }

            if (this.monster && this.player) {
                this.monster.update(time, delta, this.player);
            }

            if (this.echo && this.player) {
                this.echo.update(time, delta, this.player);
            }

            if (this.shadowSystem && this.player) {
                this.shadowSystem.update(delta, this.player);
            }

            if (this.horrorEvents) {
                this.horrorEvents.update(time, delta);
            }

            if (this.flickerSystem) {
                this.flickerSystem.update(time, delta, this.monster);
            }

            const dt = delta * 0.001;
            const W = TLN.HouseMapData.WORLD_WIDTH;
            const H = TLN.HouseMapData.WORLD_HEIGHT;
            for (let i = 0; i < this.dustMotes.length; i++) {
                const m = this.dustMotes[i];
                m.sprite.x += m.vx * dt;
                m.sprite.y += (m.vy + Math.sin(time * 0.001 + m.phase) * 2) * dt;
                if (m.sprite.x < 32) m.sprite.x = W - 32;
                if (m.sprite.x > W - 32) m.sprite.x = 32;
                if (m.sprite.y < 32) m.sprite.y = H - 32;
                if (m.sprite.y > H - 32) m.sprite.y = 32;
            }
        }
    }

    TLN.GameScene = GameScene;
})(window);
