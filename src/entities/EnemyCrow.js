(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};
    const AIM_DURATION_MS = 3000;

    function easeInOutCubic(t) {
        return t < 0.5
            ? 4 * t * t * t
            : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    DanmakuEngine.EnemyCrow = class EnemyCrow extends DanmakuEngine.Enemy {
        constructor(scene, config) {
            super(scene, config);
            this.crowPhase = 'aim';
            this.crowPhaseElapsedMs = 0;
            this.crowAimPosition = { x: this.x, y: this.y };
            this.crowLockedPosition = null;
            this.crowPhaseStart = { x: this.x, y: this.y };
        }

        update(dtMs, bulletManager, playerPos) {
            if (this.crowPhase === 'exit') {
                super.update(dtMs, bulletManager, playerPos);
                return;
            }
            if (!this.active) return;

            this.ageMs += dtMs;
            if (this.hitFlashMs > 0) {
                this.hitFlashMs = Math.max(0, this.hitFlashMs - dtMs);
            }

            const previousX = this.x;
            this._updateCrowMovement(dtMs, playerPos);
            this.faceDir = this.x <= previousX ? 'left' : 'right';

            const firePhase = ["stay", "exit"].includes(this.crowPhase);

            if (firePhase && this.bulletPattern && this.y > 10) {
                this.fireTimerMs += dtMs;
                const interval = this.bulletPattern.intervalMs;
                if (this.fireTimerMs >= interval) {
                    this.fireTimerMs -= interval;
                    bulletManager.firePattern(this.x, this.y, this.bulletPattern, playerPos, this.bulletState);
                }
            }
        }

        _updateCrowMovement(dtMs, playerPos) {
            if (this.crowPhase === 'aim') {
                if (playerPos && Number.isFinite(Number(playerPos.x)) && Number.isFinite(Number(playerPos.y))) {
                    this.crowAimPosition = { x: Number(playerPos.x), y: Number(playerPos.y) };
                }
                this.crowPhaseElapsedMs += dtMs;
                if (this.crowPhaseElapsedMs >= AIM_DURATION_MS) {
                    this.crowLockedPosition = { ...this.crowAimPosition };
                    this._beginPhase('approach');
                }
                return;
            }

            if (this.crowPhase === 'approach' || this.crowPhase === 'center') {
                this.crowPhaseElapsedMs += dtMs;
                const duration = Math.max(100, Number(this.movement.duration) || 1000);
                const progress = Math.min(1, this.crowPhaseElapsedMs / duration);
                const eased = easeInOutCubic(progress);
                const target = this.crowPhase === 'approach'
                    ? this.crowLockedPosition
                    : { x: this.orbitCenterX, y: this.orbitCenterY };
                this.x = this.crowPhaseStart.x + (target.x - this.crowPhaseStart.x) * eased;
                this.y = this.crowPhaseStart.y + (target.y - this.crowPhaseStart.y) * eased;

                if (progress === 1) {
                    this.x = target.x;
                    this.y = target.y;
                    this._beginPhase(this.crowPhase === 'approach' ? 'center' : 'stay');
                }
                return;
            }

            if (this.crowPhase === 'stay') {
                this.crowPhaseElapsedMs += dtMs;
                this.x = this.orbitCenterX;
                this.y = this.orbitCenterY + Math.sin(this.crowPhaseElapsedMs / 1000 * 2.2) * 4;
                const stayDuration = Math.max(0, Number(this.movement.stayDuration) || 0);
                if (this.crowPhaseElapsedMs >= stayDuration) {
                    this.x = this.orbitCenterX;
                    this.y = this.orbitCenterY;
                    this._beginExit();
                }
            }
        }

        _beginPhase(phase) {
            this.crowPhase = phase;
            this.crowPhaseElapsedMs = 0;
            this.crowPhaseStart = { x: this.x, y: this.y };
        }

        _beginExit() {
            this.crowPhase = 'exit';
            this.movement.type = 'enter_and_leave_cross';
            this.movement.duration = 100;
            this.movement.stayDuration = 0;
            this.targetX = this.orbitCenterX;
            this.targetY = this.orbitCenterY;
            this.startX = this.x;
            this.startY = this.y;
            this.ageMs = 100;
            this.stateData.exit = {};
        }

        render(graphics) {
            super.render(graphics);
            if (
                !(this.crowPhase === 'aim' ||
                this.crowPhase === 'approach')
            ) {
                return;
            }
            const isApproach = this.crowPhase === "approach";
            const alpha = isApproach ? 1 :
                Math.floor(this.crowPhaseElapsedMs / 180) % 2 === 0 ? 0 : 1.0;
            const aimSize = 6;

            const d = this.movement.duration;
            // 1.0 -> 0.0（最後は必ず 0）
            const t = Math.max(0, Math.min(1, (d - this.crowPhaseElapsedMs) / d));
            const curvedT = easeInOutCubic(t);
            const approachFactor = isApproach ? 3 : 1;
            const width = isApproach ? curvedT * 20 * approachFactor : 20;

            if(width < 5){
                return;
            }

            const x = this.crowAimPosition.x;
            const y = this.crowAimPosition.y;

            graphics.lineStyle(aimSize, 0xff5252, alpha);
            
            graphics.save();
            graphics.beginPath();
            // 左上
            graphics.moveTo(x - width, y - width + aimSize);
            graphics.lineTo(x - width, y - width - aimSize / 2);
            graphics.moveTo(x - width, y - width);
            graphics.lineTo(x - width + aimSize, y - width);

            // 右上
            graphics.moveTo(x + width, y - width + aimSize);
            graphics.lineTo(x + width, y - width - aimSize / 2);
            graphics.moveTo(x + width, y - width);
            graphics.lineTo(x + width - aimSize, y - width);

            // 左下
            graphics.moveTo(x - width, y + width - aimSize);
            graphics.lineTo(x - width, y + width + aimSize / 2);
            graphics.moveTo(x - width, y + width);
            graphics.lineTo(x - width + aimSize, y + width);

            // 右下
            graphics.moveTo(x + width, y + width - aimSize);
            graphics.lineTo(x + width, y + width + aimSize / 2);
            graphics.moveTo(x + width, y + width);
            graphics.lineTo(x + width - aimSize, y + width);

            graphics.stroke();
            graphics.restore();
        }
    };
})(window);
