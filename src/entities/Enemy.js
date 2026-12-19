(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    function easeInOutCubic(t) {
        return t < 0.5
            ? 4 * t * t * t
            : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function cubicBezierPoint(start, control1, control2, end, t) {
        const inverseT = 1 - t;
        const inverseSquared = inverseT * inverseT;
        const tSquared = t * t;
        return {
            x: inverseSquared * inverseT * start.x +
                3 * inverseSquared * t * control1.x +
                3 * inverseT * tSquared * control2.x +
                tSquared * t * end.x,
            y: inverseSquared * inverseT * start.y +
                3 * inverseSquared * t * control1.y +
                3 * inverseT * tSquared * control2.y +
                tSquared * t * end.y
        };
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
            this.orbitCenterX = config.orbitCenterX !== undefined ? config.orbitCenterX : this.targetX;
            this.orbitCenterY = config.orbitCenterY !== undefined ? config.orbitCenterY : this.targetY;
            this.orbitRadius = Math.hypot(
                this.targetX - this.orbitCenterX,
                this.targetY - this.orbitCenterY
            );
            this.orbitStartAngle = Math.atan2(
                this.targetY - this.orbitCenterY,
                this.targetX - this.orbitCenterX
            );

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

            this.stateData = {
                enter: {},
                stay: {},
                exit: {}
            };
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
                case 'orbit': {
                    if (tNorm < 1) {
                        this.x = this.startX + (this.targetX - this.startX) * eased;
                        this.y = this.startY + (this.targetY - this.startY) * eased;
                    } else if (this.ageMs < duration + stayDuration) {
                        console.log(this.movement.stayDuration);
                        const angularSpeed = Number(this.movement.moveSpeedX) || 5; // 最低でも5度移動させる
                        const angle = this.orbitStartAngle +
                            angularSpeed * (this.ageMs - duration) / 1000 * Math.PI / 180;
                        this.x = this.orbitCenterX + Math.cos(angle) * this.orbitRadius;
                        this.y = this.orbitCenterY + Math.sin(angle) * this.orbitRadius;
                        // 時計回り(angularSpeed > 0)なら (-sin, cos)、反時計回りなら符号を反転
                        const speed = (angularSpeed * Math.PI / 180) * this.orbitRadius * dtSec; // px/秒
                        const sign = angularSpeed >= 0 ? 1 : -1;
                        this.stateData.stay.vecX = -Math.sin(angle) * speed * sign;
                        this.stateData.stay.vecY =  Math.cos(angle) * speed * sign;
                    } else {
                        this.x = this.x + this.stateData.stay.vecX;
                        this.y = this.y + this.stateData.stay.vecY;
                    }
                    break;
                }
                case 'straight_line': {
                    this.x += (Number(this.movement.moveSpeedX) || 0) * dtSec;
                    this.y += (Number(this.movement.moveSpeedY) || 0) * dtSec;
                    break;
                }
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
                case 'enter_and_descend': {
                    if (tNorm < 1) {
                        this.x = this.startX + (this.targetX - this.startX) * eased;
                        this.y = this.startY + (this.targetY - this.startY) * eased;
                    } else if (this.ageMs < duration + stayDuration) {
                        const hoverT = (this.ageMs - duration) / 1000;
                        this.x = this.targetX;
                        this.y = this.targetY + Math.sin(hoverT * 2.2 + this.phaseOffset) * 4;
                    } else {
                        this.y += this.speed * 1.35 * dtSec;
                    }
                    break;
                }
                case 'enter_and_leave_side':
                case 'enter_and_leave_cross': {
                    if (tNorm < 1) {
                        this.x = this.startX + (this.targetX - this.startX) * eased;
                        this.y = this.startY + (this.targetY - this.startY) * eased;
                    } else if (this.ageMs < duration + stayDuration) {
                        const hoverT = (this.ageMs - duration) / 1000;
                        this.x = this.targetX;
                        this.y = this.targetY + Math.sin(hoverT * 2.2 + this.phaseOffset) * 4;
                    } else {
                        const config = DanmakuEngine.CONFIG;
                        const nearestSide = this.targetX <= config.WIDTH / 2 ? -1 : 1;
                        const direction = mType === 'enter_and_leave_side'
                            ? nearestSide
                            : -nearestSide;
                        const exitProgress = Math.min(
                            1,
                            (this.ageMs - duration - stayDuration) / duration
                        );
                        const end = {
                            x: direction < 0 ? -140 : config.WIDTH + 140,
                            y: this.targetY + 80
                        };
                        const point = cubicBezierPoint(
                            { x: this.targetX, y: this.targetY },
                            { x: this.targetX + direction * 100, y: this.targetY + 10 },
                            { x: end.x - direction * 80, y: end.y - 30 },
                            end,
                            easeInOutCubic(exitProgress)
                        );
                        const vec = new Phaser.Math.Vector2(point.x - this.x, point.y - this.y).normalize();
                        this.x = this.x + vec.x;
                        this.y = this.y + vec.y;;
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
