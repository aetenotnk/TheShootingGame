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

            ['mouse_white', 'mouse_brown', 'mouse_grey', 'mouse_red', 'mouse_green', 'mouse_rainbow',
                'mouse_boss', "mouse_mini_boss"
            ].forEach((key) => {
                this.load.image(key, `../assets/character/enemy/stage1/${key}.png`);
            });

            [
                'crow_boss', "kakashi_boss", "drone", "fighter_black", "fighter_blue", "fighter_green", "fighter_grey",
                "fighter_pink", "fighter_purple", "fighter_red", "fighter_yellow",
            ].forEach((key) => {
                this.load.image(key, `../assets/character/enemy/stage2/${key}.png`);
            });

            // 0=> yellow
            ['oval_bullet0']
                .forEach((key) => {
                this.load.image(key, `../assets/bullet/common/${key}.png`);
            });
            ['stage2_bullet1', 'stage2_bullet2', 'stage2_bullet3', 'stage2_bullet4',
                'stage2_bullet5', 'stage2_bullet6', 'stage2_bullet7', 'stage2_bullet8', 'stage2_bullet9']
                .forEach((key) => {
                this.load.image(key, `../assets/bullet/stage2/${key}.png`);
            });
        }

        create() {
            const renderer = this.sys.renderer;
            if (renderer.gl) {
                const renderNodes = renderer.renderNodes;
                if (!renderNodes) {
                    throw new Error('WebGL renderer is missing its RenderNode manager.');
                }
                if (!renderNodes.hasNode('FilterOutline')) {
                    renderNodes.addNodeConstructor('FilterOutline', DanmakuEngine.OutlineRenderNode);
                }
            }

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
