(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BaseScene = class BaseScene extends Phaser.Scene {
        /* エフェクト関連 */
        ensureDotTexture() {
            if (this.textures.exists('dot')) return;
            const g = this.add.graphics();
            g.fillStyle(0xffffff, 1);
            g.fillCircle(8, 8, 8);
            g.generateTexture('dot', 16, 16);
            g.destroy();
        }

        createParticle(x, y, color = 0xfff0a8, count = 10, lifespan = 300 ) {
            this.ensureDotTexture();
            const emitter = this.add.particles(x, y, 'dot', {
                speed: { min: 40, max: 140 },
                scale: { start: 0.7, end: 0 },
                lifespan,
                tint: color,
                blendMode: 'ADD',
                emitting: false,
            });
            emitter.explode(count);
            this.time.delayedCall(lifespan + 50, () => emitter.destroy());
            return emitter;
        }
    };
})(window);
