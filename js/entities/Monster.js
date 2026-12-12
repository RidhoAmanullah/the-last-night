(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class Monster {
        constructor(scene, x, y) {
            this.scene = scene;
            this.cfg = TLN.MonsterConfig.HOLLOW;
            this.TILE = TLN.HouseMapData.TILE_SIZE;

            this.isActive = false;
            this.state = "IDLE"; // IDLE | PATROL | INVESTIGATE | DETECT | CHASE | ATTACK | SEARCH | RETURN | STUNNED | DISAPPEAR
            this.facingAngle = Math.PI / 2;
            this.patrolZones = ["hallway", "living_room", "kitchen"];

            this.awareness = 0;
            this.stateTimer = 0;
            this.lastAttackAt = 0;
            this.path = [];
            this.lastPathAt = 0;
            this.targetPos = null;
            this.lastKnownPos = null;
            this.investigatePos = null;

            this.lightExposure = 0;
            this.stunImmuneUntil = 0;
            this.lastBeamReactAt = 0;
            this.stunRecoilAngle = 0;
            this.stepTimer = 0;
            this.breathTimer = 0;
            this.stuckTimer = 0;
            this.lostSightTimer = 0;
            this.witnessedHideSpot = null;
            this.hideInspectUntil = 0;
            this.checkedHideSpot = false;
            this._lastEmittedTension = -1;
            this.lastPos = { x, y };

            Monster.registerAnimations(scene);

            this.sprite = scene.physics.add.sprite(x, y, "hollow-idle-0");
            this.sprite.setOrigin(0.5, 0.5);
            this.sprite.setCollideWorldBounds(true);
            this.sprite.body.setSize(14, 12);
            this.sprite.body.setOffset(7, 29);

            // Subtle pale eyes visible in darkness when in line of sight
            this.eyesSprite = scene.add.image(x, y - 13, "hollow-eyes")
                .setDepth(8540)
                .setAlpha(0)
                .setVisible(false);

            this.setActive(false);
        }

        _getFootPos() {
            if (this.sprite && this.sprite.body) {
                return { x: this.sprite.body.center.x, y: this.sprite.body.center.y };
            }
            return { x: this.sprite.x, y: this.sprite.y + 13 };
        }

        static registerAnimations(scene) {
            const defs = [
                { key: "hollow-idle", frames: ["hollow-idle-0", "hollow-idle-1"], rate: 2.2, repeat: -1 },
                { key: "hollow-walk", frames: ["hollow-walk-0", "hollow-walk-1", "hollow-walk-2", "hollow-walk-3"], rate: 6.5, repeat: -1 },
                { key: "hollow-detect", frames: ["hollow-detect-0"], rate: 4, repeat: 0 },
                { key: "hollow-look", frames: ["hollow-look-0", "hollow-look-1"], rate: 2.0, repeat: -1 },
                { key: "hollow-chase", frames: ["hollow-chase-0", "hollow-chase-1", "hollow-chase-2", "hollow-chase-3"], rate: 10.5, repeat: -1 },
                { key: "hollow-attack", frames: ["hollow-attack-0", "hollow-attack-1"], rate: 7, repeat: 0 },
                { key: "hollow-search", frames: ["hollow-search-0", "hollow-search-1"], rate: 3.0, repeat: -1 },
                { key: "hollow-stunned", frames: ["hollow-stunned-0", "hollow-stunned-1"], rate: 6.0, repeat: -1 },
                { key: "hollow-disappear", frames: ["hollow-disappear-0", "hollow-disappear-1"], rate: 5, repeat: 0 }
            ];

            defs.forEach((d) => {
                if (!scene.anims.exists(d.key)) {
                    scene.anims.create({
                        key: d.key,
                        frames: d.frames.map(k => ({ key: k })),
                        frameRate: d.rate,
                        repeat: d.repeat
                    });
                }
            });
        }

        setActive(active, spawnX, spawnY) {
            this.isActive = !!active;
            this.sprite.setVisible(this.isActive);
            this.sprite.body.enable = this.isActive;
            this.eyesSprite.setVisible(this.isActive);

            if (this.isActive) {
                if (Number.isFinite(spawnX) && Number.isFinite(spawnY)) {
                    this.sprite.setPosition(spawnX, spawnY - 13);
                    const foot = this._getFootPos();
                    this.lastPos = { x: foot.x, y: foot.y };
                }
                this.awareness = 0;
                this.lightExposure = 0;
                this.lostSightTimer = 0;
                this.witnessedHideSpot = null;
                this.sprite.clearTint();
                this.sprite.setAlpha(1);
                this._enterState("PATROL");
            } else {
                this.sprite.setVelocity(0, 0);
                this.sprite.clearTint();
                this.eyesSprite.setAlpha(0);
                if (TLN.AudioSystem) TLN.AudioSystem.setChaseIntensity(0);
                this._emitTension(0);
            }
        }

        setPatrolZones(zones) {
            if (Array.isArray(zones) && zones.length > 0) {
                this.patrolZones = zones.slice();
            }
        }

        receiveSound(sx, sy, radius, intensity = 1.0) {
            if (!this.isActive) return;
            if (this.state === "CHASE" || this.state === "ATTACK" || this.state === "STUNNED" || this.state === "DISAPPEAR") {
                return;
            }
            const foot = this._getFootPos();
            const dist = Phaser.Math.Distance.Between(foot.x, foot.y, sx, sy);

            const pf = this.scene.pathfinding;
            const walls = pf ? pf.countWallSeparations(foot.x, foot.y, sx, sy) : 0;
            const effectiveRadius = radius * Math.pow(0.72, walls) * this.cfg.hearingMultiplier;

            if (dist <= effectiveRadius && intensity >= 0.35) {
                this.investigatePos = { x: sx, y: sy };
                this.path = [];
                this._enterState("INVESTIGATE");
            }
        }

        triggerDisappear() {
            if (!this.isActive || this.state === "DISAPPEAR") return;
            this._enterState("DISAPPEAR");
        }

        _spawnDissolveParticles() {
            if (!this.scene || !this.scene.add) return;
            for (let i = 0; i < 12; i++) {
                const px = this.sprite.x + Phaser.Math.Between(-9, 9);
                const py = this.sprite.y + Phaser.Math.Between(-16, 16);
                const dot = this.scene.add.rectangle(px, py, 3, 3, i % 2 === 0 ? 0x09080d : 0x1d1929, 0.9)
                    .setDepth(8530);
                this.scene.tweens.add({
                    targets: dot,
                    x: px + Phaser.Math.Between(-22, 22),
                    y: py + Phaser.Math.Between(-24, 10),
                    alpha: 0,
                    duration: Phaser.Math.Between(360, 620),
                    ease: "Cubic.easeOut",
                    onComplete: () => dot.destroy()
                });
            }
        }

        _enterState(nextState) {
            this.state = nextState;
            this.stateTimer = 0;
            this.stuckTimer = 0;
            this.lostSightTimer = 0;
            this.hideInspectUntil = 0;
            this.checkedHideSpot = false;

            if (nextState !== "STUNNED") {
                this.sprite.clearTint();
            }

            if (nextState === "IDLE") {
                this.sprite.setVelocity(0, 0);
                this.idleDuration = Phaser.Math.Between(this.cfg.idlePauseMinMs, this.cfg.idlePauseMaxMs);
                this.sprite.anims.play("hollow-idle", true);
            } else if (nextState === "PATROL") {
                this.witnessedHideSpot = null;
                this._pickNextPatrolTarget();
                this.sprite.anims.play("hollow-walk", true);
            } else if (nextState === "INVESTIGATE") {
                this.targetPos = this.investigatePos;
                this.path = [];
                this.sprite.anims.play("hollow-walk", true);
            } else if (nextState === "DETECT") {
                this.sprite.setVelocity(0, 0);
                this.sprite.anims.play("hollow-detect", true);
                if (TLN.AudioSystem) TLN.AudioSystem.playMonsterDetect();
            } else if (nextState === "CHASE") {
                this.path = [];
                this.lastPathAt = 0;
                this.sprite.anims.play("hollow-chase", true);
            } else if (nextState === "ATTACK") {
                this.sprite.setVelocity(0, 0);
                this.sprite.anims.play("hollow-attack", true);
                this._performAttack();
            } else if (nextState === "SEARCH") {
                if (this.witnessedHideSpot) {
                    this.targetPos = { x: this.witnessedHideSpot.exitWx, y: this.witnessedHideSpot.exitWy };
                } else {
                    this.targetPos = this.lastKnownPos || this._getFootPos();
                }
                this.path = [];
                this.sprite.anims.play("hollow-search", true);
            } else if (nextState === "RETURN") {
                this.witnessedHideSpot = null;
                this._pickNextPatrolTarget();
                this.sprite.anims.play("hollow-walk", true);
            } else if (nextState === "STUNNED") {
                this.sprite.setVelocity(0, 0);
                this.sprite.setTint(0x9cb8d9);
                this.sprite.anims.play("hollow-stunned", true);
                if (TLN.AudioSystem) TLN.AudioSystem.playMonsterStunned();
            } else if (nextState === "DISAPPEAR") {
                this.sprite.setVelocity(0, 0);
                this.sprite.anims.play("hollow-disappear", true);
                this._spawnDissolveParticles();
                if (TLN.AudioSystem) TLN.AudioSystem.playMonsterDisappear();
                this.scene.tweens.add({
                    targets: [this.sprite, this.eyesSprite],
                    alpha: 0,
                    duration: 550,
                    onComplete: () => {
                        this.setActive(false);
                    }
                });
            }
        }

        _pickNextPatrolTarget() {
            const wpMap = TLN.MonsterConfig.PATROL_WAYPOINTS;
            const pf = this.scene.pathfinding;
            const foot = this._getFootPos();
            const pool = [];
            this.patrolZones.forEach((z) => {
                if (wpMap[z]) {
                    wpMap[z].forEach(pt => pool.push({ x: pt.x * this.TILE, y: pt.y * this.TILE }));
                }
            });
            if (!pool.length) return;

            // Shuffle pool to sample diverse waypoints without getting stuck on locked rooms
            const shuffled = pool.slice();
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = shuffled[i];
                shuffled[i] = shuffled[j];
                shuffled[j] = tmp;
            }

            let chosen = null;
            for (let i = 0; i < shuffled.length; i++) {
                const candidate = shuffled[i];
                if (Phaser.Math.Distance.Between(foot.x, foot.y, candidate.x, candidate.y) <= 96) {
                    continue;
                }
                if (!pf || pf.findPath(foot.x, foot.y, candidate.x, candidate.y, true).length > 0) {
                    chosen = candidate;
                    break;
                }
            }

            if (!chosen) {
                chosen = shuffled[0];
            }
            this.targetPos = chosen;
            this.path = [];
        }

        _performAttack() {
            const now = this.scene.time.now;
            if (now - this.lastAttackAt < this.cfg.attackCooldownMs) return;
            this.lastAttackAt = now;

            if (TLN.AudioSystem) TLN.AudioSystem.playMonsterAttack();

            const player = this.scene.player;
            if (!player || !player.sprite) return;

            const foot = this._getFootPos();
            const pFootX = player.sprite.x;
            const pFootY = player.sprite.body ? player.sprite.body.center.y : player.sprite.y + 12;
            const dist = Phaser.Math.Distance.Between(foot.x, foot.y, pFootX, pFootY);
            if (dist <= this.cfg.attackRange + 16) {
                if (this.scene.hiding && this.scene.hiding.isHiding) {
                    this.scene.hiding.exitHide(true);
                }
                this.witnessedHideSpot = null;
                if (this.scene.inventory) {
                    this.scene.inventory.damage(this.cfg.attackDamage);
                }
                if (TLN.AudioSystem) TLN.AudioSystem.playDamageHit();
                const shakeOn = !TLN.SettingsSystem || TLN.SettingsSystem.get("screenShake") !== false;
                if (shakeOn) this.scene.cameras.main.shake(220, 0.008);
                this.scene.events.emit("player-damaged", this.cfg.attackDamage);
            }
        }

        _checkVision(time, delta, player) {
            if (!player || !player.sprite) return false;
            const isHiding = this.scene.hiding && this.scene.hiding.isHiding;
            if (isHiding) {
                return false;
            }

            const mx = this.sprite.x;
            const my = this.sprite.y;
            const px = player.sprite.x;
            const py = player.sprite.y;
            const dist = Phaser.Math.Distance.Between(mx, my, px, py);

            const flashOn = this.scene.flashlight && this.scene.flashlight.isOn && this.scene.flashlight.battery > 0;
            const maxRange = this.cfg.visionRange + (flashOn ? this.cfg.flashlightBonusRange : 0);

            if (dist > maxRange) return false;

            // Check FOV angle (omnidirectional close awareness within 48px)
            if (dist > 48) {
                const toPlayer = Phaser.Math.Angle.Between(mx, my, px, py);
                const angleDiff = Math.abs(Phaser.Math.Angle.Wrap(toPlayer - this.facingAngle));
                const halfFov = Phaser.Math.DegToRad(this.cfg.visionFovDeg * 0.5);
                if (angleDiff > halfFov) return false;
            }

            const pf = this.scene.pathfinding;
            if (pf && !pf.hasLineOfSight(mx, my, px, py)) {
                return false;
            }

            return true;
        }

        _checkFlashlightExposure(time, delta, player) {
            if (time < this.stunImmuneUntil || this.state === "STUNNED" || this.state === "DISAPPEAR") {
                this.lightExposure = Math.max(0, this.lightExposure - delta * 0.001);
                return;
            }

            const fl = this.scene.flashlight;
            if (!fl || !fl.isOn || fl.battery <= 0 || (this.scene.hiding && this.scene.hiding.isHiding)) {
                this.lightExposure = Math.max(0, this.lightExposure - delta * 0.0015);
                if (this.lightExposure <= 0.05) this.sprite.clearTint();
                return;
            }

            const px = player.sprite.x;
            const py = player.sprite.y;
            const mx = this.sprite.x;
            const my = this.sprite.y;
            const dist = Phaser.Math.Distance.Between(px, py, mx, my);

            if (dist > this.cfg.flashlightStunRange) {
                this.lightExposure = Math.max(0, this.lightExposure - delta * 0.001);
                if (this.lightExposure <= 0.05) this.sprite.clearTint();
                return;
            }

            const toMonster = Phaser.Math.Angle.Between(px, py, mx, my);
            const diff = Math.abs(Phaser.Math.Angle.Wrap(toMonster - fl.currentAngle));
            const halfCone = Phaser.Math.DegToRad(this.cfg.flashlightStunHalfAngleDeg);

            const pf = this.scene.pathfinding;
            const clearLoS = !pf || pf.hasLineOfSight(px, py, mx, my);

            if (diff <= halfCone && clearLoS) {
                this.lightExposure += delta * 0.001;
                if (this.lightExposure > 0.1) {
                    this.sprite.setTint(0xaec4e0);
                    if (time - this.lastBeamReactAt > 1800) {
                        this.lastBeamReactAt = time;
                        if (TLN.AudioSystem) TLN.AudioSystem.playMonsterBreath(0.85);
                    }
                }
                if (this.lightExposure >= this.cfg.flashlightExposureToStun) {
                    this.lightExposure = 0;
                    this.stunRecoilAngle = Phaser.Math.Angle.Between(px, py, mx, my);
                    this.stunImmuneUntil = time + this.cfg.stunDurationMs + this.cfg.stunImmuneDurationMs;
                    this._enterState("STUNNED");
                }
            } else {
                this.lightExposure = Math.max(0, this.lightExposure - delta * 0.001);
                if (this.lightExposure <= 0.05) this.sprite.clearTint();
            }
        }

        _followPath(speed, time, delta) {
            if (!this.targetPos) {
                this.sprite.setVelocity(0, 0);
                return true;
            }

            const foot = this._getFootPos();
            const mx = foot.x;
            const my = foot.y;

            // Recalculate A* path at intervals (not every frame!)
            if (this.path.length === 0 || time - this.lastPathAt > 360) {
                this.lastPathAt = time;
                const pf = this.scene.pathfinding;
                if (pf) {
                    this.path = pf.findPath(mx, my, this.targetPos.x, this.targetPos.y, true);
                } else {
                    this.path = [{ x: this.targetPos.x, y: this.targetPos.y }];
                }
            }

            if (this.path.length === 0) {
                this.sprite.setVelocity(0, 0);
                return true;
            }

            const wp = this.path[0];
            const distToWp = Phaser.Math.Distance.Between(mx, my, wp.x, wp.y);
            if (distToWp <= 12) {
                this.path.shift();
                if (this.path.length === 0) {
                    this.sprite.setVelocity(0, 0);
                    return true;
                }
            }

            const nextWp = this.path[0];
            const angle = Phaser.Math.Angle.Between(mx, my, nextWp.x, nextWp.y);
            this.facingAngle = angle;

            // Push open unlocked closed doors along path
            this._pushOpenNearbyUnlockedDoor(mx, my);

            // Slight slowdown when partially hit by flashlight beam
            const beamSlow = this.lightExposure > 0.1 ? 0.72 : 1.0;
            const vx = Math.cos(angle) * speed * beamSlow;
            const vy = Math.sin(angle) * speed * beamSlow;
            this.sprite.setVelocity(vx, vy);
            this.sprite.setFlipX(vx < -4);

            // Anti-stuck safeguard
            const moved = Phaser.Math.Distance.Between(mx, my, this.lastPos.x, this.lastPos.y);
            this.lastPos.x = mx;
            this.lastPos.y = my;
            if (moved < 0.25) {
                this.stuckTimer += delta;
                if (this.stuckTimer > 900) {
                    this.path = [];
                    this.stuckTimer = 0;
                    return true;
                }
            } else {
                this.stuckTimer = 0;
            }

            return false;
        }

        _pushOpenNearbyUnlockedDoor(mx, my) {
            if (!this.scene.interactions) return;
            const doors = this.scene.interactions.doors;
            for (let i = 0; i < doors.length; i++) {
                const d = doors[i];
                if (!d.isOpen && !d.locked) {
                    if (Math.abs(mx - d.cx) < 44 && Math.abs(my - d.cy) < 42) {
                        this.scene.interactions._setDoorOpen(d, true, false, true);
                    }
                }
            }
        }

        _findNearbyHidingSpot(wx, wy, maxRadius = 96) {
            if (!this.scene.hiding || !this.scene.hiding.spots) return null;
            let best = null;
            let bestDist = maxRadius;
            const spots = this.scene.hiding.spots;
            for (let i = 0; i < spots.length; i++) {
                const s = spots[i];
                const d = Phaser.Math.Distance.Between(wx, wy, s.exitWx, s.exitWy);
                if (d < bestDist) {
                    bestDist = d;
                    best = s;
                }
            }
            return best;
        }

        _emitTension(intensity) {
            const rounded = Math.round(intensity * 20) / 20;
            if (rounded !== this._lastEmittedTension && this.scene && this.scene.events) {
                this._lastEmittedTension = rounded;
                this.scene.events.emit("horror-tension", rounded);
            }
        }

        update(time, delta, player) {
            if (!this.isActive || !player || !player.sprite) return;
            if ((this.scene.isModalOpen && this.scene.isModalOpen()) || this.scene.scene.isPaused()) {
                this.sprite.setVelocity(0, 0);
                if (TLN.AudioSystem) TLN.AudioSystem.setChaseIntensity(0);
                return;
            }

            this.stateTimer += delta;
            const dt = delta * 0.001;

            const foot = this._getFootPos();
            const px = player.sprite.x;
            const py = player.sprite.y;
            const pFootY = player.sprite.body ? player.sprite.body.center.y : py + 12;
            const distToPlayer = Phaser.Math.Distance.Between(foot.x, foot.y, px, pFootY);

            // Flashlight reaction
            this._checkFlashlightExposure(time, delta, player);

            // Vision check
            const seesPlayer = this._checkVision(time, delta, player);
            if (seesPlayer) {
                this.lastKnownPos = { x: px, y: pFootY };
                this.awareness = Math.min(1, this.awareness + this.cfg.detectBuildRate * dt);
                this.lostSightTimer = 0;
            } else {
                this.awareness = Math.max(0, this.awareness - this.cfg.detectDecayRate * dt);
                this.lostSightTimer += delta;
            }

            // State machine update
            switch (this.state) {
                case "IDLE": {
                    if (seesPlayer) {
                        this._enterState("DETECT");
                        break;
                    }
                    if (this.stateTimer > 600 && this.sprite.anims.currentAnim?.key !== "hollow-look") {
                        this.sprite.anims.play("hollow-look", true);
                    }
                    if (this.stateTimer >= (this.idleDuration || 2000)) {
                        this._enterState("PATROL");
                    }
                    break;
                }

                case "PATROL": {
                    if (seesPlayer) {
                        this._enterState("DETECT");
                        break;
                    }
                    const arrived = this._followPath(this.cfg.patrolSpeed, time, delta);
                    if (arrived) {
                        this._enterState("IDLE");
                    }
                    break;
                }

                case "INVESTIGATE": {
                    if (seesPlayer) {
                        this._enterState("DETECT");
                        break;
                    }
                    const arrived = this._followPath(this.cfg.investigateSpeed, time, delta);
                    if (arrived) {
                        this.lastKnownPos = this.investigatePos;
                        this._enterState("SEARCH");
                    }
                    break;
                }

                case "DETECT": {
                    this.facingAngle = Phaser.Math.Angle.Between(foot.x, foot.y, px, pFootY);
                    this.sprite.setFlipX(Math.cos(this.facingAngle) < 0);
                    if (this.awareness >= 0.72 || distToPlayer < 85) {
                        this._enterState("CHASE");
                    } else if (!seesPlayer && this.awareness <= 0.05) {
                        this._enterState("SEARCH");
                    }
                    break;
                }

                case "CHASE": {
                    const isHiding = this.scene.hiding && this.scene.hiding.isHiding;
                    if (isHiding) {
                        this._enterState("SEARCH");
                        break;
                    }
                    const canAttack = (time - this.lastAttackAt) >= this.cfg.attackCooldownMs;
                    if (distToPlayer <= this.cfg.attackRange && canAttack) {
                        this._enterState("ATTACK");
                        break;
                    }
                    if (seesPlayer) {
                        this.targetPos = { x: px, y: pFootY };
                        this.lastKnownPos = { x: px, y: pFootY };
                    }
                    const arrived = this._followPath(this.cfg.chaseSpeed, time, delta);
                    if (!seesPlayer && (arrived || this.lostSightTimer > 4500)) {
                        this._enterState("SEARCH");
                    }
                    break;
                }

                case "ATTACK": {
                    if (this.stateTimer >= 420) {
                        if (seesPlayer || distToPlayer < 120) {
                            this._enterState("CHASE");
                        } else {
                            this._enterState("SEARCH");
                        }
                    }
                    break;
                }

                case "SEARCH": {
                    if (seesPlayer) {
                        this._enterState("CHASE");
                        break;
                    }
                    // If Monster witnessed Elias ducking into a hiding spot, pull him out
                    if (this.witnessedHideSpot && this.scene.hiding && this.scene.hiding.isHiding &&
                        this.scene.hiding.activeSpot && this.scene.hiding.activeSpot.id === this.witnessedHideSpot.id) {
                        const spot = this.witnessedHideSpot;
                        this.targetPos = { x: spot.exitWx, y: spot.exitWy };
                        const arrived = this._followPath(this.cfg.chaseSpeed * 0.85, time, delta);
                        const spotDist = Phaser.Math.Distance.Between(foot.x, foot.y, spot.wx, spot.wy);
                        if (arrived || spotDist <= this.cfg.attackRange + 18) {
                            this.scene.hiding.exitHide(true);
                            this._enterState("ATTACK");
                            break;
                        }
                    } else if (this.targetPos) {
                        const arrived = this._followPath(this.cfg.searchSpeed, time, delta);
                        if (arrived) {
                            this.targetPos = null;
                            if (!this.checkedHideSpot) {
                                this.checkedHideSpot = true;
                                const nearHide = this._findNearbyHidingSpot(foot.x, foot.y, 96);
                                if (nearHide) {
                                    this.hideInspectUntil = time + 1400;
                                    this.sprite.anims.play("hollow-look", true);
                                    if (TLN.AudioSystem) TLN.AudioSystem.playMonsterBreath(0.75);
                                }
                            }
                        }
                    } else {
                        this.sprite.setVelocity(0, 0);
                        if (time < this.hideInspectUntil) {
                            if (this.sprite.anims.currentAnim?.key !== "hollow-look") {
                                this.sprite.anims.play("hollow-look", true);
                            }
                        } else if (this.sprite.anims.currentAnim?.key !== "hollow-search") {
                            this.sprite.anims.play("hollow-search", true);
                        }
                    }
                    if (this.stateTimer >= this.cfg.searchDurationMs) {
                        this._enterState("RETURN");
                    }
                    break;
                }

                case "RETURN": {
                    if (seesPlayer) {
                        this._enterState("DETECT");
                        break;
                    }
                    const arrived = this._followPath(this.cfg.returnSpeed, time, delta);
                    if (arrived) {
                        this._enterState("PATROL");
                    }
                    break;
                }

                case "STUNNED": {
                    if (this.stateTimer < 240) {
                        const recoilSpeed = 78;
                        this.sprite.setVelocity(
                            Math.cos(this.stunRecoilAngle) * recoilSpeed,
                            Math.sin(this.stunRecoilAngle) * recoilSpeed
                        );
                    } else {
                        this.sprite.setVelocity(0, 0);
                    }
                    if (this.stateTimer >= this.cfg.stunDurationMs) {
                        this.sprite.clearTint();
                        this._enterState(seesPlayer ? "CHASE" : "SEARCH");
                    }
                    break;
                }

                case "DISAPPEAR": {
                    this.sprite.setVelocity(0, 0);
                    break;
                }
            }

            // Depth sorting & eyes overlay
            this.sprite.setDepth(this.sprite.body.bottom);
            this.eyesSprite.setPosition(this.sprite.x + (this.sprite.flipX ? -1 : 1), this.sprite.y - 12);

            const pf = this.scene.pathfinding;
            const eyeLoS = distToPlayer < 310 && (!pf || pf.hasLineOfSight(this.sprite.x, this.sprite.y, px, py));
            const hideEyes = !eyeLoS || this.state === "STUNNED" || this.state === "DISAPPEAR";
            this.eyesSprite.setVisible(!hideEyes);
            if (!hideEyes) {
                const eyeAlpha = this.state === "CHASE" || this.state === "DETECT" ? 0.85 : 0.45;
                this.eyesSprite.setAlpha(eyeAlpha);
                this.eyesSprite.setTint(this.state === "CHASE" ? 0xe05e5e : 0xcad6e8);
            }

            // Monster footsteps, breathing & chase audio intensity
            this._updateAudio(delta, distToPlayer);
        }

        _updateAudio(delta, distToPlayer) {
            const speedSq = this.sprite.body.velocity.lengthSq();
            const volMult = Phaser.Math.Clamp(1 - distToPlayer / 440, 0.05, 0.95);

            if (TLN.AudioSystem && speedSq > 100 && distToPlayer < 420) {
                this.stepTimer += delta;
                const stepInterval = this.state === "CHASE" ? 280 : 480;
                if (this.stepTimer >= stepInterval) {
                    this.stepTimer = 0;
                    TLN.AudioSystem.playMonsterStep(volMult);
                }
            }

            if (TLN.AudioSystem && distToPlayer < 320 && this.state !== "DISAPPEAR") {
                this.breathTimer += delta;
                if (this.breathTimer >= 3600) {
                    this.breathTimer = 0;
                    TLN.AudioSystem.playMonsterBreath(volMult);
                }
            }

            let chaseIntensity = 0;
            if (this.state === "CHASE" || this.state === "ATTACK") {
                chaseIntensity = Phaser.Math.Clamp(1.1 - distToPlayer / 460, 0.35, 1.0);
            } else if (this.state === "DETECT" || this.state === "SEARCH") {
                chaseIntensity = Phaser.Math.Clamp(0.55 - distToPlayer / 520, 0.1, 0.45);
            }
            if (TLN.AudioSystem) TLN.AudioSystem.setChaseIntensity(chaseIntensity);
            this._emitTension(chaseIntensity);
        }

        destroy() {
            if (TLN.AudioSystem) TLN.AudioSystem.setChaseIntensity(0);
            if (this.eyesSprite) this.eyesSprite.destroy();
            if (this.sprite) this.sprite.destroy();
        }
    }

    TLN.Monster = Monster;
})(window);
