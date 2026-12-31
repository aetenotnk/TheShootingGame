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

    const MOVEMENT_HANDLERS = {
        orbit(context) {
            const { dtSec, duration, tNorm, eased, stayDuration } = context;
            if (tNorm < 1) {
                this.x = this.startX + (this.targetX - this.startX) * eased;
                this.y = this.startY + (this.targetY - this.startY) * eased;
            } else if (this.ageMs < duration + stayDuration) {
                const angularSpeed = Number(this.movement.moveSpeedX) || 5; // 最低でも5度移動させる
                const angle = this.orbitStartAngle +
                    angularSpeed * (this.ageMs - duration) / 1000 * Math.PI / 180;
                this.x = this.orbitCenterX + Math.cos(angle) * this.orbitRadius;
                this.y = this.orbitCenterY + Math.sin(angle) * this.orbitRadius;
                // 時計回り(angularSpeed > 0)なら (-sin, cos)、反時計回りなら符号を反転
                const speed = (angularSpeed * Math.PI / 180) * this.orbitRadius * dtSec; // px/秒
                const sign = angularSpeed >= 0 ? 1 : -1;
                this.stateData.stay.vecX = -Math.sin(angle) * speed * sign;
                this.stateData.stay.vecY = Math.cos(angle) * speed * sign;
            } else {
                this.x = this.x + this.stateData.stay.vecX;
                this.y = this.y + this.stateData.stay.vecY;
            }
        },
        straight_line({ dtSec }) {
            this.x += (Number(this.movement.moveSpeedX) || 0) * dtSec;
            this.y += (Number(this.movement.moveSpeedY) || 0) * dtSec;
        },
        enter({ duration, tNorm, eased }) {
            if (tNorm < 1) {
                this.x = this.startX + (this.targetX - this.startX) * eased;
                this.y = this.startY + (this.targetY - this.startY) * eased;
            } else {
                // 隊列位置にとどまる（わずかに浮遊）
                const hoverT = (this.ageMs - duration) / 1000;
                this.x = this.targetX;
                this.y = this.targetY + Math.sin(hoverT * 2.2 + this.phaseOffset) * 3;
            }
        },
        enter_and_leave({ duration, stayDuration, tNorm, eased, dtSec }) {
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
        },
        enter_and_descend({ duration, stayDuration, tNorm, eased, dtSec }) {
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
        },
        enter_and_leave_side(context) {
            moveToSide(this, context, false);
        },
        enter_and_leave_cross(context) {
            moveToSide(this, context, true);
        },
        pass_through({ tNorm, eased, dtSec }) {
            if (tNorm < 1) {
                this.x = this.startX + (this.targetX - this.startX) * eased;
                this.y = this.startY + (this.targetY - this.startY) * eased;
            } else {
                this.y += this.speed * 1.1 * dtSec;
            }
        },
        zigzag_descent({ duration, tNorm, eased, dtSec }) {
            if (tNorm < 1) {
                this.x = this.startX + (this.targetX - this.startX) * eased;
                this.y = this.startY + (this.targetY - this.startY) * eased;
            } else {
                const zt = (this.ageMs - duration) / 1000;
                this.y += this.speed * 0.9 * dtSec;
                this.x = this.targetX + Math.sin(zt * 2.8 + this.phaseOffset) * 60;
            }
        },
        left_right_sweep({ duration, tNorm, eased, dtSec }) {
            if (tNorm < 1) {
                this.x = this.startX + (this.targetX - this.startX) * eased;
                this.y = this.startY + (this.targetY - this.startY) * eased;
            } else {
                const dir = this.startX <= this.targetX ? 1 : -1;
                const st = (this.ageMs - duration) / 1000;
                this.x += dir * this.speed * 1.1 * dtSec;
                this.y = this.targetY + Math.sin(st * 2.5) * 20;
            }
        },
        default({ dtSec }) {
            this.y += this.speed * dtSec;
        }
    };

    function createBezierArcTable(start, control1, control2, end, segments = 64) {
        const points = new Array(segments + 1);
        const lengths = new Array(segments + 1);
        points[0] = { x: start.x, y: start.y };
        lengths[0] = 0;

        let totalLength = 0;
        for (let i = 1; i <= segments; i++) {
            const pt = cubicBezierPoint(start, control1, control2, end, i / segments);
            const dx = pt.x - points[i - 1].x;
            const dy = pt.y - points[i - 1].y;
            totalLength += Math.hypot(dx, dy);
            points[i] = pt;
            lengths[i] = totalLength;
        }

        const last = points[segments];
        const prev = points[segments - 1];
        const endDx = last.x - prev.x;
        const endDy = last.y - prev.y;
        const endLen = Math.hypot(endDx, endDy);
        const endDir = endLen > 0
            ? { x: endDx / endLen, y: endDy / endLen }
            : { x: end.x >= start.x ? 1 : -1, y: 0 };

        return { points, lengths, totalLength, endDir };
    }

    function sampleBezierByDistance(table, distance) {
        const { points, lengths, totalLength, endDir } = table;
        if (distance <= 0) {
            return { x: points[0].x, y: points[0].y };
        }
        if (distance >= totalLength) {
            const over = distance - totalLength;
            const last = points[points.length - 1];
            return {
                x: last.x + endDir.x * over,
                y: last.y + endDir.y * over
            };
        }

        let low = 0;
        let high = lengths.length - 1;
        while (low + 1 < high) {
            const mid = (low + high) >> 1;
            if (lengths[mid] <= distance) {
                low = mid;
            } else {
                high = mid;
            }
        }

        const segStart = lengths[low];
        const segLen = lengths[high] - segStart;
        const ratio = segLen > 0 ? (distance - segStart) / segLen : 0;
        const p0 = points[low];
        const p1 = points[high];
        return {
            x: p0.x + (p1.x - p0.x) * ratio,
            y: p0.y + (p1.y - p0.y) * ratio
        };
    }

    function moveToSide(enemy, context, cross) {
        const { duration, stayDuration, tNorm, eased, dtSec } = context;
        if (tNorm < 1) {
            enemy.x = enemy.startX + (enemy.targetX - enemy.startX) * eased;
            enemy.y = enemy.startY + (enemy.targetY - enemy.startY) * eased;
        } else if (enemy.ageMs < duration + stayDuration) {
            const hoverT = (enemy.ageMs - duration) / 1000;
            enemy.x = enemy.targetX;
            enemy.y = enemy.targetY + Math.sin(hoverT * 2.2 + enemy.phaseOffset) * 4;
        } else {
            const exit = enemy.stateData.exit;
            if (!exit.initialized) {
                const config = DanmakuEngine.CONFIG;
                const nearestSide = enemy.targetX <= config.WIDTH / 2 ? -1 : 1;
                const direction = cross ? -nearestSide : nearestSide;
                const start = { x: enemy.x, y: enemy.y };
                const end = {
                    x: direction < 0 ? -130 : config.WIDTH + 130,
                    y: enemy.y + 150
                };
                const control1 = { x: start.x + direction * 100, y: start.y + 300 };
                const control2 = { x: end.x - direction * 80, y: end.y - 30 };

                exit.table = createBezierArcTable(start, control1, control2, end, 64);
                exit.distance = 0;
                exit.initialized = true;
            }

            exit.distance += enemy.speed * dtSec;
            const pos = sampleBezierByDistance(exit.table, exit.distance);
            enemy.x = pos.x;
            enemy.y = pos.y;
        }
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
            this.image = config.image || (this.bulletPattern && this.bulletPattern.image) || null;
            if (this.image && !scene.textures.exists(this.image)) {
                throw new Error(`Unknown enemy image key: ${this.image}`);
            }
            this.sprite = this.image
                ? scene.add.image(this.x, this.y, this.image)
                    .setDisplaySize(this.radius * 2 * 1.2, this.radius * 2 * 1.2)
                    .setDepth(20)
                : null;
            this.faceDir = "left";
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
            if (this.bulletPattern && this.y > 10 && this.y) {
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
            const stayDuration = Math.max(0, DanmakuEngine.toNumberOrDefault(this.movement.stayDuration, 4500));
            const tNorm = Math.min(1, this.ageMs / duration);
            const eased = easeOutCubic(tNorm);
            const context = { dtMs, dtSec, duration, stayDuration, tNorm, eased };
            const handler = MOVEMENT_HANDLERS[mType] || MOVEMENT_HANDLERS.default;
            const x = this.x;
            handler.call(this, context);
            this.faceDir = (this.x - x) <= 0 ? "left" : "right";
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

        onDead(scene, bulletManager){
        }

        render(graphics) {
            if (!this.active) return;
            if (this.sprite) {
                this.sprite.setPosition(this.x, this.y);
                if (this.hitFlashMs > 0) {
                    this.sprite.setTint(0xf0e0e0);
                    this.sprite.setTintMode(Phaser.TintModes.FILL);
                } else {
                    this.sprite.clearTint();
                }
                this.sprite.setFlipX(this.faceDir !== "left");
                return;
            }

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

        destroy() {
            if (this.sprite) {
                this.sprite.destroy();
                this.sprite = null;
            }
        }
    };
})(window);
