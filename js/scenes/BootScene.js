(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    class BootScene extends Phaser.Scene {
        constructor() {
            super({ key: "BootScene" });
        }

        create() {
            if (TLN.SettingsSystem) {
                TLN.SettingsSystem.load();
                TLN.SettingsSystem.applyAudio();
            }
            if (TLN.AudioSystem) {
                TLN.AudioSystem.init();
            }

            this.cameras.main.setBackgroundColor("#050608");
            this.scene.start("PreloadScene");
        }
    }

    TLN.BootScene = BootScene;
})(window);
