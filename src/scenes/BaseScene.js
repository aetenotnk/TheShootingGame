(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};
    const EFFET_LAYER_DEPTH = 10000;

    DanmakuEngine.BaseScene = class BaseScene extends Phaser.Scene {
        /* エフェクト関連 */
        ensureFxLayer() {
            if (this.fxLayer && this.fxLayer.scene) {
                this.fxLayer.setDepth(EFFET_LAYER_DEPTH);
                return this.fxLayer;
            }
            this.fxLayer = this.add.layer().setDepth(EFFET_LAYER_DEPTH);
            return this.fxLayer;
        }

        ensureDotTexture() {
            if (this.textures.exists('dot')) return;
            const g = this.add.graphics();
            g.fillStyle(0xffffff, 1);
            g.fillCircle(8, 8, 8);
            g.generateTexture('dot', 16, 16);
            g.destroy();
        }

        createParticle(x, y, color = 0xfff0a8, count = 10, lifespan = 300, scale = 1) {
            const layer = this.ensureFxLayer();
            this.ensureDotTexture();
            const emitter = this.add.particles(x, y, 'dot', {
                speed: { min: 40, max: 140 },
                scale: { start: 0.7 * scale, end: 0 },
                lifespan,
                tint: color,
                blendMode: 'ADD',
                emitting: false,
            });
            layer.add(emitter);
            emitter.explode(count);
            this.time.delayedCall(lifespan + 50, () => emitter.destroy());
            return emitter;
        }

        createExplosion(x, y, scale = 1, shake = true) {
            const layer = this.ensureFxLayer();
            this.ensureDotTexture();

            // 1. 中心の閃光
            const flash = this.add.circle(x, y, 16 * scale, 0xfff8d6, 1)
                .setBlendMode('ADD');
            this.tweens.add({
                targets: flash,
                scale: 2.6,
                alpha: 0,
                duration: 160,
                ease: 'Cubic.easeOut',
                onComplete: () => flash.destroy(),
            });
            layer.add(flash);

            // 2. 衝撃波リング（外に広がる輪）
            const ring = this.add.circle(x, y, 10 * scale, 0xffd166, 0)
                .setStrokeStyle(4 * scale, 0xffd166, 0.9)
                .setBlendMode('ADD');
            this.tweens.add({
                targets: ring,
                scale: 4.2,
                alpha: 0,
                duration: 280,
                ease: 'Quad.easeOut',
                onComplete: () => ring.destroy(),
            });
            layer.add(ring);

            // 3. 火花パーティクル（減速させて弾け感を出す）
            const sparks = this.add.particles(x, y, 'dot', {
                speed: { min: 100 * scale, max: 340 * scale },
                angle: { min: 0, max: 360 },
                scale: { start: 1.0 * scale, end: 0 },
                alpha: { start: 1, end: 0 },
                lifespan: { min: 220, max: 480 },
                drag: 650,
                tint: [0xffffff, 0xffd166, 0xf77f00, 0xd62828],
                blendMode: 'ADD',
                emitting: false,
            });
            layer.add(sparks);
            sparks.explode(Math.round(24 * scale));
            this.time.delayedCall(520, () => sparks.destroy());

            // 4. 煙（ADDにしない＋少し遅く大きく消える）
            const smoke = this.add.particles(x, y, 'dot', {
                speed: { min: 20 * scale, max: 90 * scale },
                angle: { min: 0, max: 360 },
                scale: { start: 1.2 * scale, end: 2.6 * scale },
                alpha: { start: 0.45, end: 0 },
                lifespan: { min: 450, max: 800 },
                drag: 200,
                tint: 0x3b3b3b,
                emitting: false,
            });
            layer.add(smoke);
            smoke.explode(Math.round(10 * scale));
            this.time.delayedCall(850, () => smoke.destroy());

            // 5. 軽いカメラシェイク
            if (shake) {
                this.cameras.main.shake(120, 0.006 * scale);
            }
        }

        ensurePopTextures() {
            if (!this.textures.exists('dot')) {
                const g = this.add.graphics();
                g.fillStyle(0xffffff, 1);
                g.fillCircle(8, 8, 8);
                g.generateTexture('dot', 16, 16);
                g.destroy();
            }

            if (!this.textures.exists('confetti')) {
                const g = this.add.graphics();
                g.fillStyle(0xffffff, 1);
                g.fillRoundedRect(0, 2, 16, 12, 4);
                g.generateTexture('confetti', 16, 16);
                g.destroy();
            }
        }

        createPopExplosion(x, y, scale = 1, shake = false) {
            const layer = this.ensureFxLayer();
            this.ensurePopTextures();

            const palette = [0xff6b9d, 0xffe66d, 0x4ecdc4, 0xa66cff, 0xffffff];

            // 1. 輪郭つきのポップなリング（ADDなしでパキッと出す）
            const ring = this.add.circle(x, y, 12 * scale, 0xffffff, 0)
                .setStrokeStyle(5 * scale, 0xff6b9d, 0.95);
            this.tweens.add({
                targets: ring,
                scale: 3.4,
                alpha: 0,
                duration: 240,
                ease: 'Back.easeOut',
                onComplete: () => ring.destroy(),
            });
            layer.add(ring);

            // 2. 丸粒（キャンディ弾け）
            const dots = this.add.particles(x, y, 'dot', {
                speed: { min: 120 * scale, max: 300 * scale },
                angle: { min: 0, max: 360 },
                drag: 220,
                scale: { start: 1.05 * scale, end: 0 },
                lifespan: { min: 320, max: 560 },
                tint: palette,
                emitting: false,
            });
            layer.add(dots);
            dots.explode(Math.round(16 * scale));
            this.time.delayedCall(620, () => dots.destroy());

            // 3. 紙吹雪・おはじき感（回転つき）
            const bits = this.add.particles(x, y, 'confetti', {
                speed: { min: 120 * scale, max: 260 * scale },
                angle: { min: -160, max: 20 },
                rotate: { min: -360, max: 360 },
                scale: { start: 0.95 * scale, end: 0.1 },
                lifespan: { min: 420, max: 720 },
                tint: palette,
                emitting: false,
            });
            layer.add(bits);
            bits.explode(Math.round(10 * scale));
            this.time.delayedCall(780, () => bits.destroy());

            // 軽いカメラシェイク
            if (shake) {
                this.cameras.main.shake(120, 0.006 * scale);
            }
        }

        createHitEffect(x, y, angle = null, scale = 1, color = 0xffe66d) {
            const layer = this.ensureFxLayer();
            this.ensurePopTextures();

            // 1. 一瞬の白い芯（ヒット感が一番出る）
            const flash = this.add.circle(x, y, 8 * scale, 0xffffff, 0.95);
            this.tweens.add({
                targets: flash,
                scale: 1.9,
                alpha: 0,
                duration: 90,
                ease: 'Cubic.easeOut',
                onComplete: () => flash.destroy(),
            });
            layer.add(flash);

            // 2. 小さな弾けリング
            const ring = this.add.circle(x, y, 6 * scale, 0xffffff, 0)
                .setStrokeStyle(3 * scale, color, 0.9);
            this.tweens.add({
                targets: ring,
                scale: 2.2,
                alpha: 0,
                duration: 140,
                ease: 'Quad.easeOut',
                onComplete: () => ring.destroy(),
            });
            layer.add(ring);

            // 3. ヒット粒（弾の進行方向があれば、少し反対側／扇状に散らす）
            const deg = angle !== null ? Phaser.Math.RadToDeg(angle) : null;
            const angleConfig = deg !== null ? { min: deg - 45, max: deg + 45 } : { min: 0, max: 360 };

            const sparks = this.add.particles(x, y, 'dot', {
                speed: { min: 120 * scale, max: 260 * scale },
                angle: angleConfig,
                drag: 700,
                scale: { start: 0.75 * scale, end: 0 },
                alpha: { start: 1, end: 0 },
                lifespan: { min: 120, max: 220 },
                tint: [0xffffff, color, 0xff6b9d],
                emitting: false,
            });
            layer.add(sparks);
            sparks.explode(Math.round(7 * scale));
            this.time.delayedCall(260, () => sparks.destroy());
        }

        createMuzzleEffect(x, y, scale = 1, alpha = 1, delay = 0) {
            const layer = this.ensureFxLayer();
            const flash = this.add.circle(x, y, 16 * scale, 0xffffff, 0.80 * alpha);

            this.tweens.add({
                targets: flash,
                scale: 1.75,
                alpha: 0,
                duration: 150,
                ease: 'Quad.easeOut',
                delay: delay,
                onComplete: () => flash.destroy(),
            });
            layer.add(flash);
        }

        createImplosionEffect(
            x,
            y,
            radius = 120,
            duration = 320,
            scale = 1,
            palette = [0xff6b9d, 0xffe66d, 0x4ecdc4, 0xa66cff, 0xffffff],
            lines = 10,
            dots = 14,
        ) {
            const layer = this.ensureFxLayer();
            this.ensurePopTextures();

            // 1. 外から縮むリング（吸い込まれる空気感の軸）
            const ring = this.add.circle(x, y, radius * scale, 0xffffff, 0)
                .setStrokeStyle(3.5 * scale, palette[0], 0.85);
            layer.add(ring);

            this.tweens.add({
                targets: ring,
                scale: 0.12,
                alpha: 0.1,
                duration,
                ease: 'Cubic.easeIn',
                onComplete: () => ring.destroy(),
            });

            // 2. 放射状の集中線（外周 → 中心へ伸びながら収束）
            for (let i = 0; i < lines; i++) {
                const baseAngle = (Math.PI * 2 * i) / lines + Phaser.Math.FloatBetween(-0.12, 0.12);
                const startDist = radius * scale * Phaser.Math.FloatBetween(0.85, 1.15);
                const sx = x + Math.cos(baseAngle) * startDist;
                const sy = y + Math.sin(baseAngle) * startDist;

                const color = palette[i % palette.length];
                const line = this.add.rectangle(sx, sy, 26 * scale, 3.5 * scale, color, 0.9)
                    .setRotation(baseAngle + Math.PI); // 中心を向く
                layer.add(line);

                this.tweens.add({
                    targets: line,
                    x,
                    y,
                    scaleX: 0.35,
                    scaleY: 0.6,
                    alpha: 0,
                    duration: duration * Phaser.Math.FloatBetween(0.75, 1.05),
                    delay: Phaser.Math.Between(0, 60),
                    ease: 'Quart.easeIn',
                    onComplete: () => line.destroy(),
                });
            }

            // 3. 吸い込まれるポップ粒（少し遅れて中心へ）
            for (let i = 0; i < dots; i++) {
                const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
                const dist = radius * scale * Phaser.Math.FloatBetween(0.65, 1.25);
                const sx = x + Math.cos(angle) * dist;
                const sy = y + Math.sin(angle) * dist;

                const dot = this.add.image(sx, sy, 'dot')
                    .setTint(palette[i % palette.length])
                    .setScale(Phaser.Math.FloatBetween(0.45, 0.85) * scale)
                    .setAlpha(0.95);
                layer.add(dot);

                this.tweens.add({
                    targets: dot,
                    x,
                    y,
                    scale: 0.05,
                    alpha: 0,
                    duration: duration * Phaser.Math.FloatBetween(0.8, 1.15),
                    delay: Phaser.Math.Between(0, 90),
                    ease: 'Cubic.easeIn',
                    onComplete: () => dot.destroy(),
                });
            }

            // 4. 収束した瞬間の「パチン！」という芯（終わりの合図）
            this.time.delayedCall(duration * 0.88, () => {
                const core = this.add.circle(x, y, 10 * scale, 0xffffff, 0.95);
                layer.add(core);
                this.tweens.add({
                    targets: core,
                    scale: 2.2,
                    alpha: 0,
                    duration: 110,
                    ease: 'Quad.easeOut',
                    onComplete: () => core.destroy(),
                });
            });
        }

        createEraseBulletEffect(x, y, color = 0xFFFFFF){
            this.createParticle(x, y, color, 6, 300, 0.5);
        }

        shakeCamera(scale = 1){
            this.cameras.main.shake(120, 0.006 * scale);
        }
    };
})(window);
