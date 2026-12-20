(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage1_boss = class Stage1Boss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, preset);
            this.moveDir = 1;
            this.attackTimers = {};
            this.bulletStates = {};
        }

        onPhaseChanged() {
            this.attackTimers = {};
            this.bulletStates = {};
        }

        updatePhase(dtMs, bulletManager, playerPos) {
            const dtSec = dtMs / 1000;
            const phaseUpdates = [
                this._updatePhaseOne,
                this._updatePhaseTwo,
                this._updatePhaseThree,
                this._updatePhaseFour
            ];
            const update = phaseUpdates[this.currentPhaseIndex];
            if (!update) {
                throw new Error(`Stage1Boss has no behavior for phase ${this.currentPhaseIndex}.`);
            }

            const moveSpeeds = [95, 130, 155, 180];
            this._moveHorizontally(moveSpeeds[this.currentPhaseIndex], dtSec);
            update.call(this, dtMs, bulletManager, playerPos);
        }

        _moveHorizontally(moveSpeed, dtSec) {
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
        }

        _firePattern(key, patternKey, intervalMs, dtMs, bulletManager, playerPos) {
            const pattern = DanmakuEngine.BULLET_PATTERNS[patternKey];
            if (!pattern) {
                throw new Error(`Unknown boss bullet pattern "${patternKey}".`);
            }

            const timer = (this.attackTimers[key] || 0) + dtMs;
            if (timer >= intervalMs) {
                this.attackTimers[key] = timer - intervalMs;
                if (!this.bulletStates[key]) {
                    this.bulletStates[key] = { spiralAngle: 0, radialOffset: 0 };
                }
                bulletManager.firePattern(
                    this.x,
                    this.y + 12,
                    pattern,
                    playerPos,
                    this.bulletStates[key]
                );
            } else {
                this.attackTimers[key] = timer;
            }
        }

        _updatePhaseOne(dtMs, bulletManager, playerPos) {
            this._firePattern('spread', 'spread_5way', 1100, dtMs, bulletManager, playerPos);
            this._firePattern('aimed', 'aimed_3way', 1700, dtMs, bulletManager, playerPos);
        }

        _updatePhaseTwo(dtMs, bulletManager, playerPos) {
            this._firePattern('radial', 'radial_12', 1200, dtMs, bulletManager, playerPos);
            this._firePattern('spiral', 'spiral_stream', 180, dtMs, bulletManager, playerPos);
        }

        _updatePhaseThree(dtMs, bulletManager, playerPos) {
            this._firePattern('spiral', 'spiral_stream', 140, dtMs, bulletManager, playerPos);
            this._firePattern('aimed', 'aimed_3way', 950, dtMs, bulletManager, playerPos);
            this._firePattern('burst', 'random_burst', 1400, dtMs, bulletManager, playerPos);
        }

        _updatePhaseFour(dtMs, bulletManager, playerPos) {
            this._firePattern('spiral', 'spiral_stream', 100, dtMs, bulletManager, playerPos);
            this._firePattern('aimed', 'aimed_3way', 700, dtMs, bulletManager, playerPos);
            this._firePattern('burst', 'random_burst', 900, dtMs, bulletManager, playerPos);
        }
    };
})(window);
