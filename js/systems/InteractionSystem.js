(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class InteractionSystem {
        constructor(scene, inventory) {
            this.scene = scene;
            this.inventory = inventory;
            this.TILE = TLN.HouseMapData.TILE_SIZE;

            this.doors = [];
            this.doorColliders = scene.physics.add.staticGroup();
            this.interactables = [];
            this.consumedIds = new Set();
            this.currentTarget = null;

            this._buildDoors();
            this._buildInteractables();
            this._createPromptUI();
            this._setupInput();
        }

        _buildDoors() {
            TLN.StoryData.DOORS.forEach(def => {
                const wx = def.x * this.TILE;
                const wy = def.y * this.TILE;
                const tex = def.locked ? "door-locked" : (def.isOpen ? "door-open" : "door-closed");

                const sprite = this.scene.add.image(wx, wy, tex).setOrigin(0, 0);
                sprite.setDepth(wy + this.TILE + 6);

                // Collider di tengah celah pintu (64x24)
                const col = this.scene.add.rectangle(wx + this.TILE, wy + this.TILE, 60, 22);
                col.setVisible(false);
                this.scene.physics.add.existing(col, true);
                this.doorColliders.add(col);
                col.body.enable = !def.isOpen;

                this.doors.push({
                    ...def,
                    wx,
                    wy,
                    cx: wx + this.TILE,
                    cy: wy + this.TILE,
                    radius: 54,
                    sprite,
                    collider: col,
                    kind: "door"
                });
            });
        }

        _buildInteractables() {
            TLN.StoryData.INTERACTABLES.forEach(def => {
                this.interactables.push({
                    ...def,
                    cx: def.x * this.TILE,
                    cy: def.y * this.TILE,
                    kind: "object"
                });
            });
        }

        _createPromptUI() {
            this.promptContainer = this.scene.add.container(0, 0);
            this.promptContainer.setDepth(9200);
            this.promptContainer.setVisible(false);

            this.promptBg = this.scene.add.rectangle(0, 0, 120, 20, 0x0b0c10, 0.92);
            this.promptBg.setStrokeStyle(1, 0xc7a454, 0.9);
            this.promptBg.setInteractive({ useHandCursor: true });

            this.promptText = this.scene.add.text(0, 0, "[E] Periksa", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#efe6cf",
                fontStyle: "bold"
            }).setOrigin(0.5, 0.5);

            this.promptContainer.add([this.promptBg, this.promptText]);

            this.promptBg.on("pointerdown", (pointer, lx, ly, event) => {
                if (event && event.stopPropagation) event.stopPropagation();
                if (this.scene.isInteractionBlocked && this.scene.isInteractionBlocked()) return;
                this.triggerCurrent();
            });
        }

        _setupInput() {
            this.keyE = this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
            this._onKeyE = (key, event) => {
                if (event && event.repeat) return;
                if (this.scene.isInteractionBlocked && this.scene.isInteractionBlocked()) return;
                this.triggerCurrent();
            };
            this.keyE.on("down", this._onKeyE);
        }

        findNearestTarget(player) {
            const px = player.sprite.x;
            const py = player.sprite.body.bottom - 4;
            let best = null;
            let bestDist = Infinity;

            // Cek pintu
            for (let i = 0; i < this.doors.length; i++) {
                const d = this.doors[i];
                const dist = Phaser.Math.Distance.Between(px, py, d.cx, d.cy);
                if (dist <= d.radius && dist < bestDist) {
                    bestDist = dist;
                    best = d;
                }
            }

            // Cek objek ruangan
            for (let i = 0; i < this.interactables.length; i++) {
                const obj = this.interactables[i];
                if (obj.oneTime && this.consumedIds.has(obj.id)) continue;
                if (obj.type === "locked_container" && obj.flag && this.inventory.getFlag(obj.flag)) continue;
                const dist = Phaser.Math.Distance.Between(px, py, obj.cx, obj.cy);
                if (dist <= obj.radius && dist < bestDist) {
                    bestDist = dist;
                    best = obj;
                }
            }

            return best;
        }

        _getPromptLabel(target) {
            if (!target) return "";
            if (target.kind === "door") {
                if (target.locked) return `[E] Buka Kunci ${target.label}`;
                return target.isOpen ? `[E] Tutup ${target.label}` : `[E] Buka ${target.label}`;
            }
            return `[E] ${target.label}`;
        }

        update(player) {
            if ((this.scene.isModalOpen && this.scene.isModalOpen()) || (this.scene.hiding && this.scene.hiding.isHiding)) {
                this.currentTarget = null;
                this.promptContainer.setVisible(false);
                return;
            }

            const nearest = this.findNearestTarget(player);
            this.currentTarget = nearest;

            if (!nearest) {
                this.promptContainer.setVisible(false);
                return;
            }

            const label = this._getPromptLabel(nearest);
            this.promptText.setText(label);
            const padW = Math.max(86, this.promptText.width + 14);
            this.promptBg.setSize(padW, 18);

            const bob = Math.sin(this.scene.time.now * 0.006) * 2;
            const clampedX = Phaser.Math.Clamp(nearest.cx, padW / 2 + 6, TLN.HouseMapData.WORLD_WIDTH - padW / 2 - 6);
            this.promptContainer.setPosition(clampedX, nearest.cy - 26 + bob);
            this.promptContainer.setVisible(true);
        }

        triggerCurrent() {
            if (this.scene.hiding && this.scene.hiding.isHiding) return;
            if (!this.currentTarget) return;
            if (this.scene.player) {
                this.scene.player.playInteractAnim();
            }

            const target = this.currentTarget;
            if (target.kind === "door") {
                this._interactDoor(target);
            } else {
                this._interactObject(target);
            }
        }

        _interactDoor(door) {
            if (door.locked) {
                if (door.lockType === "key") {
                    if (this.inventory.hasItem(door.requiredItem)) {
                        this.inventory.removeItem(door.requiredItem, 1);
                        this.inventory.setFlag(`${door.id}_unlocked`, true);
                        door.locked = false;
                        this._setDoorOpen(door, true);
                        this.scene.events.emit("show-dialog", {
                            title: door.label,
                            text: door.unlockMsg
                        });
                    } else {
                        if (TLN.AudioSystem) TLN.AudioSystem.playDoorLocked();
                        this.scene.events.emit("show-dialog", {
                            title: door.label,
                            text: door.lockedMsg
                        });
                    }
                } else if (door.lockType === "keypad") {
                    if (TLN.AudioSystem) TLN.AudioSystem.playClick();
                    this.scene.events.emit("open-keypad", {
                        doorId: door.id,
                        title: "GEMBOK GUDANG (4-DIGIT)",
                        code: door.code,
                        onSuccess: () => {
                            door.locked = false;
                            this._setDoorOpen(door, true);
                            this.scene.events.emit("show-dialog", {
                                title: door.label,
                                text: door.unlockMsg
                            });
                        }
                    });
                }
                return;
            }

            // Jika hendak menutup pintu, pastikan pemain tidak berada tepat di tengah daun pintu
            if (door.isOpen && this.scene.player) {
                const pBody = this.scene.player.sprite.body;
                const dBounds = door.collider.getBounds();
                if (Phaser.Geom.Intersects.RectangleToRectangle(pBody, dBounds)) {
                    this.scene.events.emit("show-toast", "Menjauh sedikit dari ambang pintu untuk menutupnya.");
                    return;
                }
            }

            this._setDoorOpen(door, !door.isOpen);
        }

        _setDoorOpen(door, open, silent = false, byMonster = false) {
            door.isOpen = open;
            door.collider.body.enable = !open;
            const tex = door.locked ? "door-locked" : (open ? "door-open" : "door-closed");
            door.sprite.setTexture(tex);
            door.sprite.setDepth(open ? door.wy + 4 : door.wy + this.TILE + 6);
            if (!silent && TLN.AudioSystem) TLN.AudioSystem.playDoorOpen();
            this.scene.events.emit("door-toggled", door, { byMonster });
        }

        _interactObject(obj) {
            if (obj.type === "locked_container") {
                if (this.inventory.getFlag(obj.flag)) return;
                if (!this.inventory.hasItem(obj.requiredItem)) {
                    if (TLN.AudioSystem) TLN.AudioSystem.playDoorLocked();
                    this.scene.events.emit("show-dialog", {
                        title: obj.label,
                        text: obj.lockedMessage
                    });
                    return;
                }
                this.inventory.removeItem(obj.requiredItem, 1);
                this.inventory.setFlag(obj.flag, true);
                (obj.rewardItems || []).forEach(id => this.inventory.addItem(id, 1));
                this.consumedIds.add(obj.id);
                if (TLN.AudioSystem) TLN.AudioSystem.playPickup();
                this.scene.events.emit("progress-changed");
                this.scene.events.emit("show-dialog", {
                    title: obj.label,
                    text: obj.message
                });
                return;
            }

            if (obj.type === "ritual_mirror") {
                if (this.inventory.getFlag("mirror_purified")) {
                    this.scene.events.emit("show-dialog", {
                        title: obj.label,
                        text: "Cermin tua itu kini hening. Cahaya lembut menyelimuti bingkainya — kutukan rumah ini telah dipatahkan. Kamu siap keluar lewat Pintu Utama."
                    });
                    return;
                }

                const hasLocket = this.inventory.hasItem("family_locket");
                const hasTalisman = this.inventory.hasItem("ritual_talisman");
                if (hasLocket && hasTalisman) {
                    this.inventory.removeItem("ritual_talisman", 1);
                    this.inventory.setFlag("mirror_purified", true);
                    if (TLN.AudioSystem) TLN.AudioSystem.playRitual();
                    this._playRitualEffect(obj.cx, obj.cy, true);
                    this.scene.events.emit("progress-changed");
                    this.scene.events.emit("show-dialog", {
                        title: obj.label,
                        text: "Kamu meletakkan Segel Cermin dan Liontin Keluarga di depan cermin berkerudung. Kaca retak itu bergetar lalu menjadi tenang — hawa dingin di rumah ini mereda! (Jalur True Ending terbuka)"
                    });
                } else {
                    this.scene.events.emit("show-dialog", {
                        title: obj.label,
                        text: "Sebuah cermin tinggi tertutup kain lusuh. Terasa getaran ganjil dari baliknya. Sepertinya membutuhkan Liontin Keluarga dan Segel Cermin untuk menyegelnya."
                    });
                }
                return;
            }

            if (obj.type === "front_exit") {
                const hasCrowbar = this.inventory.hasItem("crowbar");
                const hasMainKey = this.inventory.hasItem("main_door_key");

                if (!hasCrowbar && !hasMainKey) {
                    if (TLN.AudioSystem) TLN.AudioSystem.playDoorLocked();
                    this.scene.events.emit("show-dialog", {
                        title: obj.label,
                        text: "Pintu utama dipalang papan kayu tebal dan dikunci gembok besar. Kamu harus mencari Linggis Besi dan Kunci Pintu Utama untuk kabur."
                    });
                    return;
                }
                if (!hasCrowbar) {
                    if (TLN.AudioSystem) TLN.AudioSystem.playDoorLocked();
                    this.scene.events.emit("show-dialog", {
                        title: obj.label,
                        text: "Kunci Pintu Utama ada padamu, tetapi papan kayu yang dipaku terlalu kuat untuk dibuka dengan tangan kosong. Cari Linggis Besi terlebih dahulu."
                    });
                    return;
                }
                if (!hasMainKey) {
                    if (TLN.AudioSystem) TLN.AudioSystem.playDoorLocked();
                    this.scene.events.emit("show-dialog", {
                        title: obj.label,
                        text: "Kamu memiliki Linggis Besi untuk mencongkel papan, namun gembok utama tetap terkunci. Temukan Kunci Pintu Utama."
                    });
                    return;
                }

                if (TLN.AudioSystem) TLN.AudioSystem.playDoorOpen();
                const trueEndingReady = this.inventory.getFlag("mirror_purified");
                this.inventory.setFlag("escaped", true);
                this.scene.events.emit("progress-changed");
                this.scene.events.emit("game-escaped", { trueEndingReady });
                return;
            }

            // Objek standar (catatan / item / petunjuk)
            if (obj.flag) {
                this.inventory.setFlag(obj.flag, true);
            }
            if (obj.giveItem) {
                this.inventory.addItem(obj.giveItem, 1);
            }
            if (obj.giveItems) {
                obj.giveItems.forEach(id => this.inventory.addItem(id, 1));
            }
            if (obj.oneTime) {
                this.consumedIds.add(obj.id);
            }

            if (TLN.AudioSystem) {
                if (obj.giveItem || obj.giveItems) TLN.AudioSystem.playPickup();
                else TLN.AudioSystem.playClick();
            }

            this.scene.events.emit("progress-changed");
            this.scene.events.emit("show-dialog", {
                title: obj.label,
                text: obj.message
            });
        }

        _playRitualEffect(cx, cy, animate) {
            if (this.purifiedAura) return;
            const aura = this.scene.add.image(cx, cy - 10, "light-glow");
            aura.setTint(0x88d4e8);
            aura.setDisplaySize(130, 130);
            aura.setAlpha(0.42);
            aura.setBlendMode(Phaser.BlendModes.ADD);
            aura.setDepth(8050);
            this.purifiedAura = aura;

            if (this.scene.flashlight) {
                this.scene.flashlight.registerAmbientLight(cx, cy - 10, 72, 0.55);
            }

            if (animate) {
                const shakeEnabled = !TLN.SettingsSystem || TLN.SettingsSystem.get("screenShake") !== false;
                if (shakeEnabled) {
                    this.scene.cameras.main.shake(180, 0.004);
                }
                const burst = this.scene.add.image(cx, cy - 10, "light-glow");
                burst.setTint(0xd4f6ff);
                burst.setDisplaySize(40, 40);
                burst.setAlpha(0.95);
                burst.setBlendMode(Phaser.BlendModes.ADD);
                burst.setDepth(8600);
                this.scene.tweens.add({
                    targets: burst,
                    displayWidth: 240,
                    displayHeight: 240,
                    alpha: 0,
                    duration: 650,
                    ease: "Cubic.easeOut",
                    onComplete: () => burst.destroy()
                });
            }
        }

        exportState() {
            return {
                consumedIds: Array.from(this.consumedIds),
                doors: this.doors.map(d => ({
                    id: d.id,
                    locked: !!d.locked,
                    isOpen: !!d.isOpen
                }))
            };
        }

        importState(state) {
            if (!state) return;
            this.consumedIds = new Set(state.consumedIds || []);
            if (Array.isArray(state.doors)) {
                state.doors.forEach(saved => {
                    const door = this.doors.find(d => d.id === saved.id);
                    if (door) {
                        door.locked = !!saved.locked;
                        this._setDoorOpen(door, !!saved.isOpen, true);
                    }
                });
            }
            if (this.inventory.getFlag("mirror_purified")) {
                const mirror = this.interactables.find(o => o.id === "int_st_mirror");
                if (mirror) this._playRitualEffect(mirror.cx, mirror.cy, false);
            }
        }

        destroy() {
            if (this.keyE && this._onKeyE) {
                this.keyE.off("down", this._onKeyE);
            }
        }
    }

    TLN.InteractionSystem = InteractionSystem;
})(window);
