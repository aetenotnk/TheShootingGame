(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BootScene = class BootScene extends Phaser.Scene {
        constructor() {
            super({ key: 'BootScene' });
        }

        preload() {
            for (let i = 0; i < 9; i++) {
                const frame = String(i).padStart(3, '0');
                this.load.image(
                    `player-frame-${frame}`,
                    `../assets/character/player/frame_${frame}.png`
                );
            }
        }

        create() {
            this.anims.create({
                key: 'player-flight',
                frames: Array.from({ length: 9 }, (_, i) => ({
                    key: `player-frame-${String(i).padStart(3, '0')}`
                })),
                frameRate: 12,
                repeat: -1
            });
            this.scene.start('GameScene');
        }
    };
})(window);
