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

            [
                'slime_boss'
            ].forEach((key) => {
                this.load.image(key, `../assets/character/enemy/stage3/${key}.png`);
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

            this.createBeamBulletTexture(this);
            this.createBeamCoreTexture(this);
            this.createBlobTexture();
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

        createBeamBulletTexture(scene, key = "bullet_beam", width = 128, height = 24) {
            if (scene.textures.exists(key)) return key;

            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");

            const cx = width / 2;
            const cy = height / 2;

            // 1. 外周グロー（紡錘形のシルエットを二次ベジェで作成）
            const drawSpindle = (halfLen, halfThick) => {
                ctx.beginPath();
                ctx.moveTo(cx - halfLen, cy);
                ctx.quadraticCurveTo(cx, cy - halfThick, cx + halfLen, cy);
                ctx.quadraticCurveTo(cx, cy + halfThick, cx - halfLen, cy);
                ctx.closePath();
            };

            ctx.save();
            ctx.filter = "blur(3px)";
            drawSpindle(width * 0.46, height * 0.44);
            const outerGrad = ctx.createLinearGradient(0, cy, width, cy);
            outerGrad.addColorStop(0.0, "rgba(255, 255, 255, 0)");
            outerGrad.addColorStop(0.25, "rgba(255, 255, 255, 0.55)");
            outerGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.85)");
            outerGrad.addColorStop(0.75, "rgba(255, 255, 255, 0.55)");
            outerGrad.addColorStop(1.0, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = outerGrad;
            ctx.fill();
            ctx.restore();

            // 2. 中心の芯（白く鋭く残す）
            drawSpindle(width * 0.42, height * 0.16);
            const coreGrad = ctx.createLinearGradient(0, cy, width, cy);
            coreGrad.addColorStop(0.0, "rgba(255, 255, 255, 0)");
            coreGrad.addColorStop(0.2, "rgba(255, 255, 255, 0.95)");
            coreGrad.addColorStop(0.5, "rgba(255, 255, 255, 1)");
            coreGrad.addColorStop(0.8, "rgba(255, 255, 255, 0.95)");
            coreGrad.addColorStop(1.0, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = coreGrad;
            ctx.fill();

            scene.textures.addCanvas(key, canvas);
            return key;
        }
        createBeamCoreTexture(scene, key = "bullet_beam_core", width = 80, height = 12) {
            if (scene.textures.exists(key)) return key;

            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");

            const cx = width / 2;
            const cy = height / 2;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(width * 0.45, height * 0.42);

            ctx.beginPath();
            ctx.arc(0, 0, 1, 0, Math.PI * 2);

            const grad = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
            grad.addColorStop(0.0, "rgba(255, 255, 255, 1)");
            grad.addColorStop(0.55, "rgba(255, 255, 255, 0.85)");
            grad.addColorStop(1.0, "rgba(255, 255, 255, 0)");

            ctx.fillStyle = grad;
            ctx.fill();
            ctx.restore();

            scene.textures.addCanvas(key, canvas);
            return key;
        }
        createBlobTexture(){
            if (!this.textures.exists('blob')) {
                const tex = this.textures.createCanvas('blob', 128, 128);
                const g = tex.context.createRadialGradient(64, 64, 0, 64, 64, 64);
                g.addColorStop(0,   'rgba(255,255,255,0.7)');
                g.addColorStop(0.5, 'rgba(255,255,255,0.5)');
                g.addColorStop(1,   'rgba(255,255,255,0)');
                tex.context.fillStyle = g;
                tex.context.fillRect(0, 0, 128, 128);
                tex.refresh();
            }
        }
    };
})(window);
