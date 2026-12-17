(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * 雑魚敵クラス
     * 移動パターン（behavior）と弾幕パターン（bulletPattern）をデータ駆動で実行する
     */
    DanmakuEngine.Enemy = class Enemy {
        constructor(scene, config) {
            this.scene = scene;
            this.active = true;
            this.x = config.x || 200;
            this.y = config.y || -24;
            this.startX = this.x;
            this.startY = this.y;

            this.shape = config.shape || 'triangle_down';
            this.color = config.color || '#66bb6a';
            this.radius = config.radius || 16;
            this.hp = config.hp || 3;
            this.maxHp = this.hp;
            this.speed = config.speed || 130;
            this.score = config.score || 100;

            this.behavior = config.behavior || 'straight_down';
            this.behaviorParams = config.behaviorParams || {};
            this.bulletPattern = config.bulletPattern || null;

            this.ageMs = 0;
            this.fireTimerMs = -(config.fireDelayMs !== undefined ? config.fireDelayMs : 450);
            this.bulletState = { spiralAngle: 0, radialOffset: 0 };
            this.hitFlashMs = 0;
        }

        update(dtMs, bulletManager, playerPos) {
            if (!this.active) return;

            this.ageMs += dtMs;
            const t = this.ageMs / 1000;
            const dtSec = dtMs / 1000;

            if (this.hitFlashMs > 0) {
                this.hitFlashMs = Math.max(0, this.hitFlashMs - dtMs);
            }

            // 移動ロジック
            this._updateMovement(t, dtSec);

            // 画面外判定（出現直後の上端余裕を持たせる）
            const cfg = DanmakuEngine.CONFIG;
            if (this.y > cfg.HEIGHT + 50 || this.x < -70 || this.x > cfg.WIDTH + 70 || this.y < -120) {
                this.active = false;
                return;
            }

            // 弾幕発射
            if (this.bulletPattern && this.y > 10 && this.y < cfg.HEIGHT * 0.75) {
                this.fireTimerMs += dtMs;
                const interval = this.bulletPattern.intervalMs || 1400;
                if (this.fireTimerMs >= interval) {
                    this.fireTimerMs -= interval;
                    bulletManager.firePattern(this.x, this.y, this.bulletPattern, playerPos, this.bulletState);
                }
            }
        }

        _updateMovement(t, dtSec) {
            const p = this.behaviorParams;
            switch (this.behavior) {
                case 'zigzag': {
                    const amp = p.amplitude || 75;
                    const freq = p.frequency || 2.8;
                    const phase = p.phase || 0;
                    this.y += this.speed * dtSec;
                    this.x = this.startX + Math.sin(t * freq + phase) * amp;
                    break;
                }
                case 'horizontal_sweep': {
                    const dir = p.dir || 1;
                    this.x += dir * this.speed * 1.15 * dtSec;
                    this.y = this.startY + Math.sin(t * 2.2) * 28 + t * 22;
                    break;
                }
                case 'hover_and_leave': {
                    const stopY = p.stopY || 140;
                    const staySec = p.staySec || 4.2;
                    if (t < staySec) {
                        if (this.y < stopY) {
                            this.y = Math.min(stopY, this.y + this.speed * 1.2 * dtSec);
                        } else {
                            this.x = this.startX + Math.sin((t - 1) * 1.5) * 24;
                        }
                    } else {
                        this.y -= this.speed * 1.3 * dtSec;
                    }
                    break;
                }
                case 'circle_enter': {
                    const dir = p.dir || 1;
                    this.y += this.speed * 0.85 * dtSec;
                    this.x = this.startX + Math.sin(t * 1.8) * 65 * dir;
                    break;
                }
                case 'straight_down':
                default: {
                    this.y += this.speed * dtSec;
                    if (p.vx) {
                        this.x += p.vx * dtSec;
                    }
                    break;
                }
            }
        }

        takeDamage(amount) {
            this.hp -= amount;
            this.hitFlashMs = 70;
            if (this.hp <= 0) {
                this.active = false;
                return true; // 撃破
            }
            return false;
        }

        render(graphics) {
            if (!this.active) return;
            const drawColor = this.hitFlashMs > 0 ? '#ffffff' : this.color;
            DanmakuEngine.ShapeRenderer.drawShape(
                graphics,
                this.shape,
                this.x,
                this.y,
                this.radius,
                drawColor,
                {
                    strokeColor: '#ffffff',
                    strokeWidth: 1.5
                }
            );
        }
    };
})(window);
