(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * ボス共通の登場、HP、フェーズ移行、描画を管理する基底クラス
     */
    DanmakuEngine.Boss = class Boss {
        constructor(scene, preset) {
            this.scene = scene;
            this.preset = preset;

            this.name = preset.name || 'STAGE BOSS';
            this.shape = preset.shape || 'boss_core';
            this.color = preset.color || '#ff1744';
            this.accentColor = preset.accentColor || '#ff9100';
            this.radius = preset.radius || 40;
            this.score = preset.score || 5000;
            this.phaseHp = preset.phaseHp;
            if (
                !Array.isArray(this.phaseHp) ||
                this.phaseHp.length === 0 ||
                this.phaseHp.some((hp) => !Number.isFinite(hp) || hp <= 0)
            ) {
                throw new Error(`Boss "${preset.id}" must define positive phaseHp values.`);
            }

            this.maxHp = this.phaseHp[0];
            this.hp = this.maxHp;

            const cfg = DanmakuEngine.CONFIG;
            this.x = cfg.WIDTH / 2;
            this.y = -60;
            this.targetY = 135;
            this.entering = true;
            this.active = true;

            this.ageMs = 0;
            this.hitFlashMs = 0;
            this.currentPhaseIndex = 0;

            this.moveData = {
                pattern: "move_horizontal",
                speed: 90,
                dir: 1,
                faceDir: "left"
            };
            this.attackTimers = {};
            this.bulletStates = {};
            this.invincibleCounter = 0;

            const image = preset.image ? preset.image : null;
            if (image) {
                this.sprite = scene.add.image(this.x, this.y, image)
                    .setDepth(21);
            }
            else {
                this.sprite = null;
            }
        }

        update(dtMs, bulletManager, playerPos) {
            if (!this.active) return;

            this.ageMs += dtMs;
            if (this.invincibleCounter > 0) {
                this.invincibleCounter -= dtMs;
            }
            const dtSec = dtMs / 1000;

            if (this.hitFlashMs > 0) {
                this.hitFlashMs = Math.max(0, this.hitFlashMs - dtMs);
            }

            // 登場アニメーション
            if (this.entering) {
                this.y += 110 * dtSec;
                if (this.y >= this.targetY) {
                    this.y = this.targetY;
                    this.entering = false;
                }
                return;
            }

            const nextPhaseIndex = this._getPhaseIndex();
            if (nextPhaseIndex !== this.currentPhaseIndex) {
                const previousPhaseIndex = this.currentPhaseIndex;
                this.currentPhaseIndex = nextPhaseIndex;
                this.maxHp = this.phaseHp[nextPhaseIndex];
                this.hp = this.maxHp;
                this.onPhaseChanged(previousPhaseIndex, nextPhaseIndex);
                this.invincibleCounter = DanmakuEngine.CONFIG.BOSS.INVINCIBLE_MS_ON_PHASE_CHANGED;
                this.scene.shakeCamera();
                bulletManager.clearEnemyBullets();
            }

            this.updatePhase(dtMs, bulletManager, playerPos);
        }

        _getPhaseIndex() {
            return this.hp <= 0
                ? this.currentPhaseIndex + 1
                : this.currentPhaseIndex;
        }

        onPhaseChanged(previousPhaseIndex, nextPhaseIndex) {
            this.attackTimers = {};
            this.bulletStates = {};
        }

        updatePhase() {
            throw new Error(`Boss "${this.preset.id}" must implement updatePhase().`);
        }

        _firePattern(key, patternKey, _pattern, dtMs, bulletManager, playerPos) {
            const def = DanmakuEngine.BULLET_PATTERNS[patternKey];
            if (!def) {
                throw new Error(`Unknown boss bullet pattern "${patternKey}".`);
            }
            const pattern = { ...def, ..._pattern };

            const BossTimer = DanmakuEngine.BossTimer;
            if (typeof BossTimer !== 'function') {
                throw new Error('BossTimer must be loaded before using boss attack timers.');
            }
            let timer = this.attackTimers[key];
            if (!timer) {
                timer = new BossTimer(pattern.intervalMs);
                timer.start();
                this.attackTimers[key] = timer;
            } else if (timer.intervalMs !== pattern.intervalMs) {
                throw new Error(`Boss attack timer "${key}" cannot change its interval.`);
            }

            if (timer.update(dtMs, 'preserve')) {
                if (!this.bulletStates[key]) {
                    this.bulletStates[key] = { spiralAngle: 0, radialOffset: 0 };
                }
                return bulletManager.firePattern(
                    this.x,
                    this.y + 12,
                    pattern,
                    playerPos,
                    this.bulletStates[key]
                );
            }
            return [];
        }

        move(dtSec) {
            const x = this.x;

            switch (this.moveData.pattern) {
                case "move_horizontal":
                    this._moveHorizontally(dtSec);
                    break;
                case "move_target_pos":
                    this._moveTargetPos(dtSec);
                    break;
                default:
                    throw new Error(`Move pattern ${this.moveData.pattern} is not defined.`);
            }

            this.moveData.faceDir = (this.x - x) <= 0 ? "left" : "right";
        }

        setMoveData(moveData) {
            this.moveData = { ...moveData };
        }

        changeSpeed(speed) {
            this.moveData.speed = speed;
        }

        _moveHorizontally(dtSec) {
            const margin = 75;
            const maxX = DanmakuEngine.CONFIG.WIDTH - margin;
            this.x += this.moveData.dir * this.moveData.speed * dtSec;
            if (this.x >= maxX) {
                this.x = maxX;
                this.moveData.dir = -1;
            } else if (this.x <= margin) {
                this.x = margin;
                this.moveData.dir = 1;
            }
            this.y = this.targetY + Math.sin(this.ageMs / 550) * 14;
        }

        _getOtherSideRandomPos() {
            const stageWidth = DanmakuEngine.CONFIG.WIDTH,
                margin = 60,
                halfWidth = stageWidth / 2,
                x = this.x < halfWidth
                    ? DanmakuEngine.CONFIG.WIDTH / 2 + Math.random() * (halfWidth - margin)
                    : margin + Math.random() * (halfWidth - margin),
                y = 100 + Math.random() * 150; // [100 ~ 250)

            return { x: x, y: y };
        }

        _moveTargetPos(dtSec) {
            if (!this.moveData.targetX || !this.moveData.targetY) {
                throw new Error("Target positon is nothing.");
            }
            if (!this.moveData.duration) {
                throw new Error("Move duration is nothing.");
            }

            if (!this.moveData.elapsed) {
                this.moveData.elapsed = 0;
            }
            const t = Math.min(this.moveData.elapsed / this.moveData.duration, 1);
            const e = Phaser.Math.Easing.Sine.InOut(t);

            this.x = Phaser.Math.Linear(this.moveData.startX, this.moveData.targetX, e);
            this.y = Phaser.Math.Linear(this.moveData.startY, this.moveData.targetY, e);
            this.moveData.elapsed += dtSec;
            this.moveData.isEnd = t >= 1;
        }

        _moveRandomPos(dtSec, duration){
            const x = this.x;

            this._moveTargetPos(dtSec);

            if(this.moveData.isEnd){
                this._setMoveDataRandomOtherSidePos(duration);
            }

            this.moveData.faceDir = (this.x - x) <= 0 ? "left" : "right";
        }

        _setMoveDataRandomOtherSidePos(duration){
            const target = this._getOtherSideRandomPos();
            this.setMoveData({
                pattern: "move_target_pos",
                targetX: target.x,
                targetY: target.y,
                startX: this.x,
                startY: this.y,
                duration: duration || 1
            });
        }

        takeDamage(amount) {
            if (this.invincibleCounter > 0) return false;
            if (this.entering) return false; // 登場中無敵
            if (this.hp <= 0) return false;
            this.hp -= amount;
            this.hitFlashMs = 55;
            if (this.hp <= 0) {
                this.hp = 0;
                if (this.currentPhaseIndex === this.phaseHp.length - 1) {
                    this.active = false;
                    return true;
                }
            }
            return false;
        }

        destroy() {
            if (this.sprite) {
                this.sprite.destroy();
                this.sprite = null;
            }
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

                this.sprite.setFlipX(this.moveData.faceDir !== "left");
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
                    accentColor: this.accentColor,
                    strokeColor: '#ffffff',
                    strokeWidth: 2
                }
            );
        }
    };
})(window);
