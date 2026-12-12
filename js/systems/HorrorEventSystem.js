(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class HorrorEventSystem {
        constructor(scene) {
            this.scene = scene;
            this.TILE = TLN.HouseMapData.TILE_SIZE;

            this.chapter = 1;
            this.triggeredEvents = new Set();
            this.ambientCooldowns = {};
            this.nextAmbientAt = 9000;
            this.pendingTimers = [];

            this._bindSceneEvents();
        }

        _bindSceneEvents() {
            this._onRoomChanged = (room) => this._handleRoomEntered(room);
            this._onProgressChanged = () => this.refreshChapter();
            this._onDoorToggled = (door, meta) => {
                if (door && !(meta && meta.byMonster)) {
                    this.emitSound(door.cx, door.cy, 175, "door", 0.75);
                }
            };

            this.scene.events.on("room-changed", this._onRoomChanged);
            this.scene.events.on("progress-changed", this._onProgressChanged);
            this.scene.events.on("door-toggled", this._onDoorToggled);
        }

        emitSound(wx, wy, radius, type = "step", intensity = 1.0) {
            if (this.scene.monster && this.scene.monster.isActive) {
                this.scene.monster.receiveSound(wx, wy, radius, intensity);
            }
        }

        refreshChapter(initialLoad = false) {
            const computed = TLN.MonsterConfig.computeChapter(this.scene.inventory);
            const nextChapter = Math.max(this.chapter || 1, computed);
            const changed = nextChapter !== this.chapter;
            this.chapter = nextChapter;

            const chCfg = TLN.MonsterConfig.CHAPTERS[this.chapter];
            const monster = this.scene.monster;
            if (!monster || !chCfg) return;

            monster.setPatrolZones(chCfg.patrolZones);

            if (chCfg.hollowActive && !monster.isActive) {
                const spawn = this._pickSafeSpawnPoint();
                monster.setActive(true, spawn.x, spawn.y);
                if (!initialLoad && changed) {
                    this.scene.events.emit("show-toast", "Hawa dingin menyelimuti rumah... sesuatu mulai berkeliaran.");
                }
            }
        }

        _pickSafeSpawnPoint() {
            const player = this.scene.player;
            const px = player && player.sprite ? player.sprite.x : 0;
            const py = player && player.sprite ? player.sprite.y : 0;

            const candidates = TLN.MonsterConfig.PATROL_WAYPOINTS.hallway
                .concat(TLN.MonsterConfig.PATROL_WAYPOINTS.kitchen)
                .concat(TLN.MonsterConfig.PATROL_WAYPOINTS.living_room)
                .map(pt => ({ x: pt.x * this.TILE, y: pt.y * this.TILE }));

            let best = candidates[0];
            let bestDist = -1;
            candidates.forEach((c) => {
                const d = Phaser.Math.Distance.Between(px, py, c.x, c.y);
                if (d > bestDist) {
                    bestDist = d;
                    best = c;
                }
            });
            return best;
        }

        _handleRoomEntered(room) {
            if (!room || this.scene.isGameEnded) return;
            this.refreshChapter();

            const events = TLN.HorrorEventsData.ROOM_EVENTS;
            for (let i = 0; i < events.length; i++) {
                const ev = events[i];
                if (ev.room !== room.id) continue;
                if (this.chapter < ev.minChapter) continue;
                if (ev.oneTime && this.triggeredEvents.has(ev.id)) continue;

                // Prioritize scripted room event and mark triggered
                if (ev.oneTime) {
                    this.triggeredEvents.add(ev.id);
                }

                const timer = this.scene.time.delayedCall(ev.delayMs || 500, () => {
                    if (!this.scene || this.scene.isGameEnded || this.scene.scene.isPaused()) return;
                    if (this.scene.isModalOpen && this.scene.isModalOpen()) return;
                    this._executeEvent(ev);
                });
                this.pendingTimers.push(timer);
                break; // One scripted event per room entry
            }
        }

        _executeEvent(ev) {
            if (ev.flickerRoom && this.scene.flickerSystem) {
                this.scene.flickerSystem.triggerFlicker(ev.flickerRoom, "pulse", 2200);
            }

            if (ev.audio && TLN.AudioSystem) {
                if (ev.audio === "phoneRing") TLN.AudioSystem.playPhoneRing();
                else if (ev.audio === "distantFootsteps") TLN.AudioSystem.playPhantomFootsteps();
                else if (ev.audio === "objectDrop") TLN.AudioSystem.playObjectDrop();
                else if (ev.audio === "whisper") TLN.AudioSystem.playWhisper();
                else if (ev.audio === "femaleWhisper") TLN.AudioSystem.playFemaleWhisper();
                else if (ev.audio === "tvStatic") TLN.AudioSystem.playTvStatic();
                else if (ev.audio === "doorSlam") TLN.AudioSystem.playDoorSlam();
                else if (ev.audio === "monsterDetect") TLN.AudioSystem.playMonsterDetect();
                else if (ev.audio === "jumpscareSoft" && this.scene.jumpscareSystem) {
                    this.scene.jumpscareSystem.triggerVisualFace(true);
                }
            }

            if (ev.type === "shadow_crossing" && this.scene.shadowSystem) {
                this.scene.shadowSystem.spawnCrossing(ev.x, ev.y, ev.targetX, ev.targetY, 1500);
            } else if (ev.type === "shadow_at_door" && this.scene.shadowSystem) {
                this.scene.shadowSystem.spawnStatic(ev.x, ev.y, 2200);
            } else if (ev.type === "echo_appear" && this.scene.echo) {
                this.scene.echo.appear(ev.x * this.TILE, ev.y * this.TILE, {
                    hint: ev.echoHint || "",
                    duration: 7200
                });
            } else if (ev.type === "hollow_reveal") {
                this.refreshChapter();
            } else if (ev.type === "jumpscare_environmental" && this.scene.jumpscareSystem) {
                this.scene.jumpscareSystem.triggerEnvironmental("door_slam", ev.flickerRoom || "all");
            }

            if (ev.toast) {
                this.scene.events.emit("show-toast", ev.toast);
            }
        }

        _runAmbientTick(time) {
            if (this.scene.isModalOpen && this.scene.isModalOpen()) return;
            const monster = this.scene.monster;
            if (monster && monster.isActive && monster.state === "CHASE") return; // Don't clutter active chase

            const pool = TLN.HorrorEventsData.AMBIENT_POOL.filter((item) => {
                if (this.chapter < item.minChapter) return false;
                const readyAt = this.ambientCooldowns[item.id] || 0;
                return time >= readyAt;
            });
            if (!pool.length) return;

            const pick = pool[Math.floor(Math.random() * pool.length)];
            this.ambientCooldowns[pick.id] = time + pick.cooldownMs;

            switch (pick.kind) {
                case "phantom_footsteps":
                    if (TLN.AudioSystem) TLN.AudioSystem.playPhantomFootsteps();
                    break;
                case "house_creak":
                    if (TLN.AudioSystem) TLN.AudioSystem.playHouseCreak();
                    break;
                case "room_flicker":
                    if (this.scene.flickerSystem) {
                        this.scene.flickerSystem.triggerFlicker(this.scene.activeRoomId || "hallway", "dim", 1600);
                    }
                    break;
                case "whisper":
                    if (TLN.AudioSystem) TLN.AudioSystem.playWhisper();
                    break;
                case "door_knock":
                    if (TLN.AudioSystem) TLN.AudioSystem.playDoorKnock();
                    break;
                case "shadow_window":
                    if (this.scene.shadowSystem && this.scene.activeRoomId === "living_room") {
                        this.scene.shadowSystem.spawnStatic(1.6, 20.8, 1700, 0.55);
                    }
                    break;
                case "shadow_wall":
                    if (this.scene.shadowSystem) {
                        this.scene.shadowSystem.spawnCrossing(12, 14, 17, 14, 1250);
                    }
                    break;
                case "shadow_door":
                    if (this.scene.shadowSystem && this.scene.activeRoomId === "hallway") {
                        this.scene.shadowSystem.spawnStatic(8.5, 16.2, 1800, 0.62);
                    }
                    break;
                case "water_drip":
                    if (TLN.AudioSystem && (this.scene.activeRoomId === "bathroom" || this.scene.activeRoomId === "kitchen")) {
                        TLN.AudioSystem.playWaterDrip();
                    }
                    break;
                case "tv_static":
                    if (this.scene.activeRoomId === "living_room") {
                        if (TLN.AudioSystem) TLN.AudioSystem.playTvStatic();
                        if (this.scene.flickerSystem) {
                            this.scene.flickerSystem.triggerFlicker("living_room", "pulse", 1100);
                        }
                    }
                    break;
                case "echo_glimpse":
                    if (this.scene.echo && !this.scene.echo.active) {
                        const spots = TLN.HorrorEventsData.ECHO_SPOTS.filter(s =>
                            this.chapter >= s.minChapter && s.room !== this.scene.activeRoomId
                        );
                        if (spots.length) {
                            const s = spots[Math.floor(Math.random() * spots.length)];
                            this.scene.echo.appear(s.x * this.TILE, s.y * this.TILE, { duration: 5500 });
                        }
                    }
                    break;
            }
        }

        update(time, delta = 16) {
            if (!this.scene || this.scene.isGameEnded || this.scene.scene.isPaused()) return;
            if (this.scene.isModalOpen && this.scene.isModalOpen()) return;

            const chCfg = TLN.MonsterConfig.CHAPTERS[this.chapter] || TLN.MonsterConfig.CHAPTERS[1];
            this.nextAmbientAt -= delta;
            if (this.nextAmbientAt <= 0) {
                this.nextAmbientAt = chCfg.ambientIntervalMs + Phaser.Math.Between(0, 3500);
                this._runAmbientTick(time);
            }
        }

        exportState() {
            return {
                chapter: this.chapter,
                triggeredEvents: Array.from(this.triggeredEvents)
            };
        }

        importState(state) {
            if (!state) return;
            this.chapter = Math.max(1, Number(state.chapter) || 1);
            this.triggeredEvents = new Set(Array.isArray(state.triggeredEvents) ? state.triggeredEvents : []);
            this.refreshChapter(true);
        }

        destroy() {
            this.pendingTimers.forEach((t) => {
                if (t && t.remove) t.remove(false);
            });
            this.pendingTimers = [];
            if (this.scene && this.scene.events) {
                this.scene.events.off("room-changed", this._onRoomChanged);
                this.scene.events.off("progress-changed", this._onProgressChanged);
                this.scene.events.off("door-toggled", this._onDoorToggled);
            }
        }
    }

    TLN.HorrorEventSystem = HorrorEventSystem;
})(window);
