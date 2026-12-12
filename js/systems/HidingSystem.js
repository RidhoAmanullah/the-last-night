(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class HidingSystem {
        constructor(scene) {
            this.scene = scene;
            this.TILE = TLN.HouseMapData.TILE_SIZE;
            this.spots = (TLN.MonsterConfig ? TLN.MonsterConfig.HIDING_SPOTS : []).map(s => ({
                ...s,
                wx: s.x * this.TILE,
                wy: s.y * this.TILE,
                exitWx: s.exitX * this.TILE,
                exitWy: s.exitY * this.TILE
            }));

            this.isHiding = false;
            this.activeSpot = null;
            this.nearSpot = null;
            this.preHideFlashlight = false;
            this.cooldownUntil = 0;

            this._createPromptUI();
            this._setupInput();
        }

        _createPromptUI() {
            this.promptContainer = this.scene.add.container(0, 0).setDepth(9190).setVisible(false);
            this.promptBg = this.scene.add.rectangle(0, 0, 140, 20, 0x0b0c10, 0.92)
                .setStrokeStyle(1, 0x627c9e, 0.9)
                .setInteractive({ useHandCursor: true });
            this.promptText = this.scene.add.text(0, 0, "[E] Sembunyi", {
                fontFamily: "monospace",
                fontSize: "10px",
                color: "#d4e0ee",
                fontStyle: "bold"
            }).setOrigin(0.5);

            this.promptContainer.add([this.promptBg, this.promptText]);
            this.promptBg.on("pointerdown", (p, lx, ly, ev) => {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                this.tryToggleHide();
            });
        }

        _setupInput() {
            this.keyE = this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
            this._onKeyE = (key, event) => {
                if (event && event.repeat) return;
                this.tryToggleHide();
            };
            this.keyE.on("down", this._onKeyE);
        }

        _isSpotEligible(spot) {
            if (!spot) return false;
            if (spot.requireFlag && this.scene.inventory && !this.scene.inventory.getFlag(spot.requireFlag)) {
                return false;
            }
            return true;
        }

        findNearestSpot(player) {
            if (!player || !player.sprite) return null;
            const px = player.sprite.x;
            const py = player.sprite.body ? player.sprite.body.bottom - 4 : player.sprite.y;
            let best = null;
            let bestDist = Infinity;

            for (let i = 0; i < this.spots.length; i++) {
                const s = this.spots[i];
                if (!this._isSpotEligible(s)) continue;
                const d = Phaser.Math.Distance.Between(px, py, s.wx, s.wy);
                if (d <= s.radius && d < bestDist) {
                    bestDist = d;
                    best = s;
                }
            }
            return best;
        }

        tryToggleHide() {
            if (!this.scene || this.scene.isGameEnded) return false;
            if (this.scene.time.now < this.cooldownUntil) return false;
            if (this.scene.isInteractionBlocked && this.scene.isInteractionBlocked()) return false;

            if (this.isHiding) {
                this.exitHide();
                return true;
            }

            // Defer to story/door interactions if player has an active InteractionSystem target
            if (this.scene.interactions && this.scene.interactions.currentTarget) {
                return false;
            }

            const spot = this.findNearestSpot(this.scene.player);
            if (!spot) return false;

            // Block hiding if monster is mid-attack swing right next to player
            const monster = this.scene.monster;
            if (monster && monster.isActive && monster.state === "ATTACK") {
                const dist = Phaser.Math.Distance.Between(
                    this.scene.player.sprite.x,
                    this.scene.player.sprite.y,
                    monster.sprite.x,
                    monster.sprite.y
                );
                if (dist < 64) {
                    this.scene.events.emit("show-toast", "Terlalu dekat untuk bersembunyi!");
                    return false;
                }
            }

            this.enterHide(spot);
            return true;
        }

        enterHide(spot) {
            const player = this.scene.player;
            if (!player || !spot) return;

            // Check if The Hollow directly witnesses Elias entering this hiding spot
            const monster = this.scene.monster;
            if (monster && monster.isActive && (monster.state === "CHASE" || monster.state === "DETECT")) {
                const dist = Phaser.Math.Distance.Between(
                    player.sprite.x, player.sprite.y,
                    monster.sprite.x, monster.sprite.y
                );
                const pf = this.scene.pathfinding;
                const clearLoS = !pf || pf.hasLineOfSight(monster.sprite.x, monster.sprite.y, player.sprite.x, player.sprite.y);
                if (dist <= 155 && clearLoS) {
                    monster.witnessedHideSpot = spot;
                } else {
                    monster.witnessedHideSpot = null;
                }
            } else if (monster) {
                monster.witnessedHideSpot = null;
            }

            this.isHiding = true;
            this.activeSpot = spot;
            this.cooldownUntil = this.scene.time.now + 240;

            player.setHidden(true);
            player.sprite.setPosition(spot.wx, spot.wy);

            // Turn off flashlight automatically while hidden so beam doesn't betray Elias
            if (this.scene.flashlight) {
                this.preHideFlashlight = this.scene.flashlight.isOn;
                if (this.scene.flashlight.isOn) {
                    this.scene.flashlight.setOn(false);
                    player.setFlashlightActive(false);
                }
            }

            if (TLN.AudioSystem) TLN.AudioSystem.playHideToggle(true);
            this.scene.events.emit("hiding-changed", true, spot);
        }

        exitHide(forced = false) {
            if (!this.isHiding) return;
            const player = this.scene.player;
            const spot = this.activeSpot;

            this.isHiding = false;
            this.activeSpot = null;
            this.cooldownUntil = this.scene.time.now + 240;

            if (player) {
                if (spot) {
                    player.sprite.setPosition(spot.exitWx, spot.exitWy);
                }
                player.setHidden(false);
                if (this.scene.flashlight && this.preHideFlashlight && !forced && this.scene.flashlight.battery > 0) {
                    this.scene.flashlight.setOn(true);
                    player.setFlashlightActive(true);
                }
            }

            if (TLN.AudioSystem) TLN.AudioSystem.playHideToggle(false);
            this.scene.events.emit("hiding-changed", false, null);
        }

        update(player) {
            if (this.scene.isModalOpen && this.scene.isModalOpen()) {
                this.promptContainer.setVisible(false);
                return;
            }

            if (this.isHiding && this.activeSpot) {
                this.promptText.setText("[E] Keluar");
                const padW = Math.max(88, this.promptText.width + 14);
                this.promptBg.setSize(padW, 18);
                this.promptContainer.setPosition(this.activeSpot.wx, this.activeSpot.wy - 26);
                this.promptContainer.setVisible(true);
                return;
            }

            // Show hide prompt only when no higher-priority item/door prompt is shown
            if (this.scene.interactions && this.scene.interactions.currentTarget) {
                this.nearSpot = null;
                this.promptContainer.setVisible(false);
                return;
            }

            const spot = this.findNearestSpot(player);
            this.nearSpot = spot;
            if (!spot) {
                this.promptContainer.setVisible(false);
                return;
            }

            this.promptText.setText(`[E] Sembunyi (${spot.label})`);
            const padW = Math.max(110, this.promptText.width + 14);
            this.promptBg.setSize(padW, 18);
            const bob = Math.sin(this.scene.time.now * 0.006) * 2;
            const cx = Phaser.Math.Clamp(spot.wx, padW / 2 + 8, TLN.HouseMapData.WORLD_WIDTH - padW / 2 - 8);
            this.promptContainer.setPosition(cx, spot.wy - 26 + bob);
            this.promptContainer.setVisible(true);
        }

        destroy() {
            if (this.keyE && this._onKeyE) {
                this.keyE.off("down", this._onKeyE);
            }
        }
    }

    TLN.HidingSystem = HidingSystem;
})(window);
