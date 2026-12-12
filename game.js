(function (global) {
    "use strict";

    const TLN = (global.TLN = global.TLN || {});

    const config = {
        type: Phaser.AUTO,
        parent: "game-container",
        backgroundColor: "#050608",
        pixelArt: true,
        antialias: false,
        roundPixels: true,

        scale: {
            mode: Phaser.Scale.RESIZE,
            autoCenter: Phaser.Scale.CENTER_BOTH,
            width: 960,
            height: 540
        },

        physics: {
            default: "arcade",
            arcade: {
                debug: false
            }
        },

        scene: [
            TLN.BootScene,
            TLN.PreloadScene,
            TLN.SplashScene,
            TLN.TitleScene,
            TLN.MenuScene,
            TLN.SettingsScene,
            TLN.CreditsScene,
            TLN.EndingsScene,
            TLN.GameScene,
            TLN.UIScene,
            TLN.PauseScene,
            TLN.GameOverScene,
            TLN.EndingScene
        ]
    };

    TLN.game = new Phaser.Game(config);
})(window);
