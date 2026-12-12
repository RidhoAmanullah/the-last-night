(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class JumpscareSystem {
        constructor(scene) {
            this.scene = scene;
            this.lastJumpscareAt = -99999;
            this.globalCooldownMs = 18000;
        }

        canTrigger() {
            if (!this.scene || this.scene.isGameEnded) return false;
            if (this.scene.scene.isPaused()) return false;
            if (this.scene.isModalOpen && this.scene.isModalOpen()) return false;
            if (this.scene.time.now - this.lastJumpscareAt < this.globalCooldownMs) return false;
            return true;
        }

        triggerVisualFace(soft = true) {
            if (!this.canTrigger()) return false;
            this.lastJumpscareAt = this.scene.time.now;

            if (TLN.AudioSystem) TLN.AudioSystem.playJumpscare(soft);
            const shakeOn = !TLN.SettingsSystem || TLN.SettingsSystem.get("screenShake") !== false;
            if (shakeOn) {
                this.scene.cameras.main.shake(soft ? 180 : 280, soft ? 0.005 : 0.009);
            }

            // Emit to UIScene so overlay scales cleanly in screen space without locking movement
            this.scene.events.emit("horror-jumpscare-flash", {
                soft,
                durationMs: soft ? 260 : 340
            });
            return true;
        }

        triggerEnvironmental(kind = "door_slam", roomId = "all") {
            if (!this.canTrigger()) return false;
            this.lastJumpscareAt = this.scene.time.now;

            if (kind === "door_slam" && TLN.AudioSystem) {
                TLN.AudioSystem.playDoorSlam();
            } else if (kind === "tv_static" && TLN.AudioSystem) {
                TLN.AudioSystem.playTvStatic();
            } else if (TLN.AudioSystem) {
                TLN.AudioSystem.playJumpscare(true);
            }

            if (this.scene.flickerSystem) {
                this.scene.flickerSystem.triggerFlicker(roomId, "pulse", 1800);
            }

            const shakeOn = !TLN.SettingsSystem || TLN.SettingsSystem.get("screenShake") !== false;
            if (shakeOn) {
                this.scene.cameras.main.shake(150, 0.004);
            }
            return true;
        }

        destroy() {
            this.scene = null;
        }
    }

    TLN.JumpscareSystem = JumpscareSystem;
})(window);
