(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});
    const SAVE_KEY = "the_last_night_save_v1";
    const ENDINGS_KEY = "the_last_night_endings_v1";

    const DEFAULT_ENDINGS = {
        bad: { unlocked: false, unlockedAt: null },
        normal: { unlocked: false, unlockedAt: null },
        true: { unlocked: false, unlockedAt: null }
    };

    const SaveSystem = {
        SAVE_KEY,
        ENDINGS_KEY,

        hasSave() {
            return this.load() !== null;
        },

        getSaveStatus() {
            try {
                const raw = global.localStorage.getItem(SAVE_KEY);
                if (!raw) {
                    return { status: "none", data: null, error: null };
                }
                const data = JSON.parse(raw);
                if (!data || typeof data !== "object" || data.version !== 1) {
                    return { status: "corrupted", data: null, error: "Format data simpanan tidak dikenali atau versi tidak cocok." };
                }
                if (!data.player || !Number.isFinite(data.player.x) || !Number.isFinite(data.player.y)) {
                    return { status: "corrupted", data: null, error: "Data posisi karakter pada file simpanan rusak." };
                }
                const MapData = TLN.HouseMapData;
                if (
                    data.player.x < 0 || data.player.x > MapData.WORLD_WIDTH ||
                    data.player.y < 0 || data.player.y > MapData.WORLD_HEIGHT
                ) {
                    return { status: "corrupted", data: null, error: "Koordinat pemain pada simpanan berada di luar peta." };
                }
                if (!data.inventory || typeof data.inventory !== "object") {
                    return { status: "corrupted", data: null, error: "Data inventory pada file simpanan tidak valid." };
                }
                return { status: "ok", data, error: null };
            } catch (err) {
                return { status: "corrupted", data: null, error: "Data simpanan rusak (JSON tidak valid)." };
            }
        },

        save(gameScene) {
            if (!gameScene || !gameScene.player || !gameScene.inventory || !gameScene.flashlight || !gameScene.interactions) {
                return false;
            }
            try {
                const isHiding = !!(gameScene.hiding && gameScene.hiding.isHiding && gameScene.hiding.activeSpot);
                const saveX = isHiding ? gameScene.hiding.activeSpot.exitWx : gameScene.player.sprite.x;
                const saveY = isHiding ? gameScene.hiding.activeSpot.exitWy : gameScene.player.sprite.y;

                const payload = {
                    version: 1,
                    savedAt: new Date().toISOString(),
                    activeRoomId: gameScene.activeRoomId || "living_room",
                    player: {
                        x: Math.round(saveX),
                        y: Math.round(saveY),
                        direction: gameScene.player.direction || "down"
                    },
                    flashlight: {
                        isOn: !!gameScene.flashlight.isOn,
                        battery: Number(gameScene.flashlight.battery.toFixed(2))
                    },
                    inventory: gameScene.inventory.exportState(),
                    interactions: gameScene.interactions.exportState(),
                    horror: gameScene.horrorEvents ? gameScene.horrorEvents.exportState() : null
                };
                global.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
                return true;
            } catch (err) {
                return false;
            }
        },

        load() {
            const st = this.getSaveStatus();
            return st.status === "ok" ? st.data : null;
        },

        clear() {
            try {
                global.localStorage.removeItem(SAVE_KEY);
                return true;
            } catch (err) {
                return false;
            }
        },

        clearRunSave() {
            return this.clear();
        },

        getEndings() {
            const result = {
                bad: { ...DEFAULT_ENDINGS.bad },
                normal: { ...DEFAULT_ENDINGS.normal },
                true: { ...DEFAULT_ENDINGS.true }
            };
            try {
                const raw = global.localStorage.getItem(ENDINGS_KEY);
                if (!raw) return result;
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== "object") return result;

                ["bad", "normal", "true"].forEach((key) => {
                    if (parsed[key] && typeof parsed[key] === "object") {
                        result[key] = {
                            unlocked: !!parsed[key].unlocked,
                            unlockedAt: typeof parsed[key].unlockedAt === "string" ? parsed[key].unlockedAt : null
                        };
                    }
                });
                return result;
            } catch (err) {
                return result;
            }
        },

        unlockEnding(endingId) {
            if (!["bad", "normal", "true"].includes(endingId)) return false;
            try {
                const current = this.getEndings();
                if (!current[endingId].unlocked) {
                    current[endingId] = {
                        unlocked: true,
                        unlockedAt: new Date().toISOString()
                    };
                    global.localStorage.setItem(ENDINGS_KEY, JSON.stringify(current));
                }
                return true;
            } catch (err) {
                return false;
            }
        },

        isEndingUnlocked(endingId) {
            const all = this.getEndings();
            return !!(all[endingId] && all[endingId].unlocked);
        }
    };

    TLN.SaveSystem = SaveSystem;
})(window);
