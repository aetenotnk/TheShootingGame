(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * ステージボス
     * 登場演出後、HPに応じたフェーズ切り替えで複合弾幕を展開する
     */
    DanmakuEngine.Boss = class Boss {
        constructor(scene, preset) {
            this.scene = scene;
            this.preset = preset;
            const cfg = DanmakuEngine.CONFIG;

            this.name = preset.name || 'STAGE BOSS';
            this.shape = preset.shape || 'boss_core';
            this.color = preset.color || '#ff1744';
            this.accentColor = preset.accentColor || '#ff9100';
            this.radius = preset.radius || 40;
            this.maxHp = preset.maxHp || 200;
            this.hp = this.maxHp;
            this.score = preset.score || 5000;
            this.phases = preset.phases || [];

            this.x = cfg.WIDTH / 2;
            this.y = -60;
            this.targetY = 135;
            this.entering = true;
            this.active = true;

            this.ageMs = 0;
            this.moveDir = 1;
            this.hitFlashMs = 0;
            this.currentPhaseIndex = 0;
            this.patternTimers = [];
            this.bulletStates = [];
            this._initPhase(0);
        }

        _initPhase(index) {
            this.currentPhaseIndex = index;
            const phase = this.phases[index];
            this.patternTimers = [];
            this.bulletStates = [];
            if (phase && phase.patterns) {
                for (let i = 0; i < phase.patterns.length; i++) {
                    this.patternTimers.push(0);
                    this.bulletStates.push({ spiralAngle: 0, radialOffset: 0 });
                }
            }
        }

        update(dtMs, bulletManager, playerPos) {
            if (!this.active) return;

            this.ageMs += dtMs;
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

            // フェーズチェック
            const hpRatio = this.hp / this.maxHp;
            let nextPhase = 0;
            for (let i = 0; i < this.phases.length; i++) {
                if (hpRatio <= this.phases[i].hpThresholdRatio) {
                    nextPhase = i;
                }
            }
            if (nextPhase !== this.currentPhaseIndex) {
                this._initPhase(nextPhase);
                bulletManager.clearEnemyBullets();
            }

            const phase = this.phases[this.currentPhaseIndex];
            const moveSpeed = phase ? (phase.moveSpeed || 95) : 95;

            // 左右浮遊移動
            const margin = 75;
            const maxX = DanmakuEngine.CONFIG.WIDTH - margin;
            this.x += this.moveDir * moveSpeed * dtSec;
            if (this.x >= maxX) {
                this.x = maxX;
                this.moveDir = -1;
            } else if (this.x <= margin) {
                this.x = margin;
                this.moveDir = 1;
            }
            this.y = this.targetY + Math.sin(this.ageMs / 550) * 14;

            // フェーズ弾幕の発射
            if (phase && phase.patterns) {
                for (let i = 0; i < phase.patterns.length; i++) {
                    const entry = phase.patterns[i];
                    const pat = DanmakuEngine.BULLET_PATTERNS[entry.patternKey];
                    if (!pat) continue;
                    const interval = entry.intervalMs || pat.intervalMs || 1000;
                    this.patternTimers[i] += dtMs;
                    if (this.patternTimers[i] >= interval) {
                        this.patternTimers[i] -= interval;
                        bulletManager.firePattern(this.x, this.y + 12, pat, playerPos, this.bulletStates[i]);
                    }
                }
            }
        }

        takeDamage(amount) {
            if (this.entering) return false; // 登場中無敵
            this.hp -= amount;
            this.hitFlashMs = 55;
            if (this.hp <= 0) {
                this.hp = 0;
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
                    accentColor: this.accentColor,
                    strokeColor: '#ffffff',
                    strokeWidth: 2
                }
            );
        }
    };
})(window);
