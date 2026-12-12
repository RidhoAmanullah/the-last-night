(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class Player {
        constructor(scene, x, y) {
            this.scene = scene;
            this.speed = 155;
            this.walkSpeed = 155;
            this.sprintSpeed = 205;
            this.isSprinting = false;
            this.isHidden = false;
            this.stepTimer = 0;
            this.direction = "down";
            this.movingToPointer = false;
            this.pointerTarget = new Phaser.Math.Vector2(x, y);
            this.lastPointerDist = Infinity;
            this.stuckElapsed = 0;
            this.canMove = true;
            this.isFlashlightOn = true;
            this.interactUntil = 0;

            Player.registerAnimations(scene);

            this.sprite = scene.physics.add.sprite(x, y, "player-down-idle-0");
            this.sprite.setOrigin(0.5, 0.5);
            this.sprite.setCollideWorldBounds(true);

            // Hitbox fokus di bagian kaki (12x10 px) agar navigasi celah pintu & furnitur mulus
            this.sprite.body.setSize(12, 10);
            this.sprite.body.setOffset(6, 25);

            this.sprite.anims.play("player-idle-down");

            // Penanda visual tujuan klik/tap
            this.targetMarker = scene.add.image(x, y, "pointer-target");
            this.targetMarker.setDepth(2);
            this.targetMarker.setVisible(false);
            this.targetMarker.setAlpha(0.85);

            this._setupInput();
        }

        static registerAnimations(scene) {
            const dirs = ["down", "up", "left", "right"];

            dirs.forEach(dir => {
                const idleKey = `player-idle-${dir}`;
                if (!scene.anims.exists(idleKey)) {
                    scene.anims.create({
                        key: idleKey,
                        frames: [
                            { key: `player-${dir}-idle-0` },
                            { key: `player-${dir}-idle-1` }
                        ],
                        frameRate: 2.5,
                        repeat: -1
                    });
                }

                const walkKey = `player-walk-${dir}`;
                if (!scene.anims.exists(walkKey)) {
                    scene.anims.create({
                        key: walkKey,
                        frames: [
                            { key: `player-${dir}-walk-0` },
                            { key: `player-${dir}-walk-1` },
                            { key: `player-${dir}-walk-2` },
                            { key: `player-${dir}-walk-3` }
                        ],
                        frameRate: 8,
                        repeat: -1
                    });
                }

                const flashKey = `player-flash-${dir}`;
                if (!scene.anims.exists(flashKey)) {
                    scene.anims.create({
                        key: flashKey,
                        frames: [
                            { key: `player-${dir}-flash-0` },
                            { key: `player-${dir}-idle-1` }
                        ],
                        frameRate: 2.5,
                        repeat: -1
                    });
                }

                const interactKey = `player-interact-${dir}`;
                if (!scene.anims.exists(interactKey)) {
                    scene.anims.create({
                        key: interactKey,
                        frames: [
                            { key: `player-${dir}-interact-0` }
                        ],
                        frameRate: 6,
                        repeat: 0
                    });
                }
            });
        }

        _setupInput() {
            const kb = this.scene.input.keyboard;
            this.cursors = kb.createCursorKeys();
            this.wasd = kb.addKeys({
                up: Phaser.Input.Keyboard.KeyCodes.W,
                down: Phaser.Input.Keyboard.KeyCodes.S,
                left: Phaser.Input.Keyboard.KeyCodes.A,
                right: Phaser.Input.Keyboard.KeyCodes.D
            });
            this.shiftKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);

            this._onPointerDown = (pointer) => {
                if (!this.canMove || this.isHidden) return;
                if (this.scene.isInteractionBlocked && this.scene.isInteractionBlocked()) return;
                if (this.scene.isModalOpen && this.scene.isModalOpen()) return;
                const worldPoint = pointer.positionToCamera(this.scene.cameras.main);
                this.setMoveTarget(worldPoint.x, worldPoint.y);
            };

            this.scene.input.on("pointerdown", this._onPointerDown);
        }

        setFlashlightActive(active) {
            this.isFlashlightOn = !!active;
        }

        setHidden(hidden) {
            this.isHidden = !!hidden;
            this.sprite.setVisible(!this.isHidden);
            if (this.sprite.body) {
                this.sprite.body.enable = !this.isHidden;
            }
            this.setCanMove(!this.isHidden);
        }

        playInteractAnim() {
            this.interactUntil = this.scene.time.now + 220;
            this.cancelPointerMove();
            this.sprite.anims.play(`player-interact-${this.direction}`, true);
        }

        setCanMove(enabled) {
            this.canMove = !!enabled;
            if (!this.canMove) {
                this.cancelPointerMove();
                this.sprite.setVelocity(0, 0);
            }
        }

        setMoveTarget(wx, wy) {
            this.pointerTarget.set(wx, wy);
            this.movingToPointer = true;
            this.lastPointerDist = Phaser.Math.Distance.Between(
                this.sprite.x,
                this.sprite.y + 10,
                wx,
                wy
            );
            this.stuckElapsed = 0;

            this.targetMarker.setPosition(wx, wy);
            this.targetMarker.setScale(1.1);
            this.targetMarker.setVisible(true);
        }

        cancelPointerMove() {
            this.movingToPointer = false;
            this.targetMarker.setVisible(false);
            this.stuckElapsed = 0;
        }

        _resolveDirection(vx, vy) {
            const absX = Math.abs(vx);
            const absY = Math.abs(vy);

            // Jika kedua sumbu seimbang (gerak diagonal keyboard), pertahankan sumbu aktif sebelumnya agar tidak berkedip
            if (Math.abs(absX - absY) < 0.05) {
                if ((this.direction === "left" && vx < 0) || (this.direction === "right" && vx > 0)) {
                    return this.direction;
                }
                if ((this.direction === "up" && vy < 0) || (this.direction === "down" && vy > 0)) {
                    return this.direction;
                }
            }

            if (absX >= absY) {
                return vx < 0 ? "left" : "right";
            }
            return vy < 0 ? "up" : "down";
        }

        update(delta) {
            if (!this.canMove) {
                this.sprite.setVelocity(0, 0);
                const restAnim = this.isFlashlightOn
                    ? `player-flash-${this.direction}`
                    : `player-idle-${this.direction}`;
                if (this.sprite.anims.currentAnim?.key !== restAnim) {
                    this.sprite.anims.play(restAnim, true);
                }
                this.sprite.setDepth(this.sprite.body.bottom);
                return;
            }

            // Sedang animasi interaksi singkat
            if (this.scene.time.now < this.interactUntil) {
                this.sprite.setVelocity(0, 0);
                this.sprite.setDepth(this.sprite.body.bottom);
                return;
            }

            let vx = 0;
            let vy = 0;

            if (this.cursors.left.isDown || this.wasd.left.isDown) vx -= 1;
            if (this.cursors.right.isDown || this.wasd.right.isDown) vx += 1;
            if (this.cursors.up.isDown || this.wasd.up.isDown) vy -= 1;
            if (this.cursors.down.isDown || this.wasd.down.isDown) vy += 1;

            const hasKeyboardInput = vx !== 0 || vy !== 0;

            if (hasKeyboardInput) {
                if (this.movingToPointer) {
                    this.cancelPointerMove();
                }
            } else if (this.movingToPointer) {
                const footX = this.sprite.x;
                const footY = this.sprite.y + 10;
                const distance = Phaser.Math.Distance.Between(
                    footX,
                    footY,
                    this.pointerTarget.x,
                    this.pointerTarget.y
                );

                if (distance <= 6) {
                    this.cancelPointerMove();
                } else {
                    if (distance >= this.lastPointerDist - 0.15) {
                        this.stuckElapsed += delta;
                        if (this.stuckElapsed > 260) {
                            this.cancelPointerMove();
                        }
                    } else {
                        this.stuckElapsed = 0;
                    }
                    this.lastPointerDist = distance;

                    if (this.movingToPointer) {
                        const angle = Phaser.Math.Angle.Between(
                            footX,
                            footY,
                            this.pointerTarget.x,
                            this.pointerTarget.y
                        );
                        vx = Math.cos(angle);
                        vy = Math.sin(angle);
                    }
                }
            }

            const moveVec = new Phaser.Math.Vector2(vx, vy);
            const isMoving = moveVec.lengthSq() > 0.001;

            if (isMoving) {
                moveVec.normalize();
                this.isSprinting = !!(this.shiftKey && this.shiftKey.isDown);
                const activeSpeed = this.isSprinting ? this.sprintSpeed : this.walkSpeed;
                this.sprite.setVelocity(moveVec.x * activeSpeed, moveVec.y * activeSpeed);

                this.direction = this._resolveDirection(moveVec.x, moveVec.y);
                const walkAnim = `player-walk-${this.direction}`;
                if (this.sprite.anims.currentAnim?.key !== walkAnim) {
                    this.sprite.anims.play(walkAnim, true);
                }

                this.stepTimer += delta;
                const stepInterval = this.isSprinting ? 245 : 365;
                if (this.stepTimer >= stepInterval) {
                    this.stepTimer = 0;
                    const room = TLN.HouseMapData.getRoomAtWorldPos(this.sprite.x, this.sprite.body.bottom - 4);
                    const surface = room && (room.id === "kitchen" || room.id === "bathroom") ? "tile" : "wood";
                    if (TLN.AudioSystem) {
                        TLN.AudioSystem.playFootstep(surface, this.isSprinting, 0.85);
                    }
                    if (this.scene.horrorEvents) {
                        this.scene.horrorEvents.emitSound(
                            this.sprite.x,
                            this.sprite.y,
                            this.isSprinting ? 235 : 85,
                            this.isSprinting ? "sprint" : "walk",
                            this.isSprinting ? 1.0 : 0.4
                        );
                    }
                }
            } else {
                this.isSprinting = false;
                this.stepTimer = 220;
                this.sprite.setVelocity(0, 0);
                const idleAnim = this.isFlashlightOn
                    ? `player-flash-${this.direction}`
                    : `player-idle-${this.direction}`;
                if (this.sprite.anims.currentAnim?.key !== idleAnim) {
                    this.sprite.anims.play(idleAnim, true);
                }
            }

            if (this.targetMarker.visible) {
                const pulse = 0.85 + Math.sin(this.scene.time.now * 0.01) * 0.15;
                this.targetMarker.setScale(pulse);
            }

            this.sprite.setDepth(this.sprite.body.bottom);
        }

        destroy() {
            if (this._onPointerDown && this.scene && this.scene.input) {
                this.scene.input.off("pointerdown", this._onPointerDown);
            }
        }
    }

    TLN.Player = Player;
})(window);
