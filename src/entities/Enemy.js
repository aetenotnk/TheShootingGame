(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    /**
     * 雑魚敵クラス
     * 隊列目標位置 (targetX, targetY) と動き定義 (movement) を分離して実行する
     */
    DanmakuEngine.Enemy = class Enemy {
        constructor(scene, config) {
            this.scene = scene;
            this.active = true;

            this.x = config.x !== undefined ? config.x : 200;
            this.y = config.y !== undefined ? config.y : -40;
            this.startX = this.x;
            this.startY = this.y;

            this.targetX = config.targetX !== undefined ? config.targetX : this.x;
            this.targetY = config.targetY !== undefined ? config.targetY : 150;

            this.movement = Object.assign({
                type: 'enter',
                duration: 1000,
                stayDuration: 4500
            }, config.movement || {});

            this.shape = config.shape || 'triangle_down';
            this.color = config.color || '#66bb6a';
            this.radius = config.radius || 16;
            this.hp = config.hp || 3;
            this.maxHp = this.hp;
            this.speed = config.speed || 130;
            this.score = config.score || 100;

            this.bulletPattern = config.bulletPattern || null;
            this.phaseOffset = config.phaseOffset || 0;

            this.ageMs = 0;
            this.fireTimerMs = -(config.fireDelayMs !== undefined ? config.fireDelayMs : 450);
            this.bulletState = { spiralAngle: 0, radialOffset: 0 };
            this.hitFlashMs = 0;
        }

        update(dtMs, bulletManager, playerPos) {
            if (!this.active) return;

            this.ageMs += dtMs;
            const dtSec = dtMs / 1000;

            if (this.hitFlashMs > 0) {
                this.hitFlashMs = Math.max(0, this.hitFlashMs - dtMs);
            }

            this._updateMovement(dtMs, dtSec);

            const cfg = DanmakuEngine.CONFIG;
            if (this.y > cfg.HEIGHT + 70 || this.x < -120 || this.x > cfg.WIDTH + 120 || this.y < -150) {
                this.active = false;
                return;
            }

            // 弾幕発射（画面内にいる間）
            if (this.bulletPattern && this.y > 10 && this.y < cfg.HEIGHT * 0.8) {
                this.fireTimerMs += dtMs;
                const interval = this.bulletPattern.intervalMs || 1400;
                if (this.fireTimerMs >= interval) {
                    this.fireTimerMs -= interval;
                    bulletManager.firePattern(this.x, this.y, this.bulletPattern, playerPos, this.bulletState);
                }
            }
        }

        _updateMovement(dtMs, dtSec) {
            const mType = this.movement.type || 'enter';
            const duration = Math.max(100, Number(this.movement.duration) || 1000);
            const stayDuration = Math.max(0, Number(this.movement.stayDuration) || 4500);
            const tNorm = Math.min(1, this.ageMs / duration);
            const eased = easeOutCubic(tNorm);

            switch (mType) {
                case 'enter': {
                    if (tNorm < 1) {
                        this.x = this.startX + (this.targetX - this.startX) * eased;
                        this.y = this.startY + (this.targetY - this.startY) * eased;
                    } else {
                        // 隊列位置にとどまる（わずかに浮遊）
                        const hoverT = (this.ageMs - duration) / 1000;
                        this.x = this.targetX;
                        this.y = this.targetY + Math.sin(hoverT * 2.2 + this.phaseOffset) * 3;
                    }
                    break;
                }
                case 'enter_and_leave': {
                    if (tNorm < 1) {
                        this.x = this.startX + (this.targetX - this.startX) * eased;
                        this.y = this.startY + (this.targetY - this.startY) * eased;
                    } else if (this.ageMs < duration + stayDuration) {
                        const hoverT = (this.ageMs - duration) / 1000;
                        this.x = this.targetX;
                        this.y = this.targetY + Math.sin(hoverT * 2.2 + this.phaseOffset) * 4;
                    } else {
                        this.y -= this.speed * 1.35 * dtSec;
                    }
                    break;
                }
                case 'pass_through': {
                    if (tNorm < 1) {
                        this.x = this.startX + (this.targetX - this.startX) * eased;
                        this.y = this.startY + (this.targetY - this.startY) * eased;
                    } else {
                        this.y += this.speed * 1.1 * dtSec;
                    }
                    break;
                }
                case 'zigzag_descent': {
                    if (tNorm < 1) {
                        this.x = this.startX + (this.targetX - this.startX) * eased;
                        this.y = this.startY + (this.targetY - this.startY) * eased;
                    } else {
                        const zt = (this.ageMs - duration) / 1000;
                        this.y += this.speed * 0.9 * dtSec;
                        this.x = this.targetX + Math.sin(zt * 2.8 + this.phaseOffset) * 60;
                    }
                    break;
                }
                case 'left_right_sweep': {
                    if (tNorm < 1) {
                        this.x = this.startX + (this.targetX - this.startX) * eased;
                        this.y = this.startY + (this.targetY - this.startY) * eased;
                    } else {
                        const dir = this.startX <= this.targetX ? 1 : -1;
                        const st = (this.ageMs - duration) / 1000;
                        this.x += dir * this.speed * 1.1 * dtSec;
                        this.y = this.targetY + Math.sin(st * 2.5) * 20;
                    }
                    break;
                }
                default: {
                    this.y += this.speed * dtSec;
                    break;
                }
            }
        }

        takeDamage(amount) {
            this.hp -= amount;
            this.hitFlashMs = 70;
            if (this.hp <= 0) {
                this.active = false;
                return true;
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
