(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};
    const FIXED_HP = 3;
    const JUMP_DURATION_MS = 400;
    const JUMP_INTERVAL_MS = 1000;
    const JUMP_HEIGHT_FACTOR = 1.2;
    const SPLIT_RADIUS_FACTOR = 0.7;
    const SPLIT_STAY_DURATION_MS = 1000;

    DanmakuEngine.EnemySlime = class EnemySlime extends DanmakuEngine.Enemy {
        constructor(scene, config) {
            const slimeConfig = Object.assign({}, config, {
                x: config.x !== undefined ? config.x : config.startX,
                y: config.y !== undefined ? config.y : config.startY,
                targetX: config.targetX !== undefined ? config.targetX : config.centerX,
                targetY: config.targetY !== undefined ? config.targetY : config.centerY,
                hp: Number.isFinite(config.hp) ? Number(config.hp) : FIXED_HP,
                bulletPattern: config.bulletPattern !== undefined ?
                    config.bulletPattern :
                    DanmakuEngine.BULLET_PATTERNS.aimed_single
            });

            if (config.stayDuration !== undefined &&
                (!config.movement || config.movement.stayDuration === undefined)) {
                slimeConfig.movement = Object.assign({}, config.movement, {
                    stayDuration: config.stayDuration
                });
            }

            super(scene, slimeConfig);

            this.startX = this.x;
            this.startY = this.y;
            this.maxHp = this.hp;
            this.centerX = config.centerX !== undefined ? config.centerX : this.targetX;
            this.centerY = config.centerY !== undefined ? config.centerY : this.targetY;
            this.splitCount = config.splitCount !== undefined ? Number(config.splitCount) : 1;
            this.escapeDirection = config.escapeDirection === -1 || config.escapeDirection === 1
                ? config.escapeDirection
                : null;
            this.jumpIntervalMs = config.jumpIntervalMs !== undefined
                ? Math.max(0, Number(config.jumpIntervalMs) || 0)
                : JUMP_INTERVAL_MS;
            this.stayDuration = Math.max(
                0,
                Number(this.movement.stayDuration !== undefined
                    ? this.movement.stayDuration
                    : SPLIT_STAY_DURATION_MS) || 0
            );

            this.slimeState = 'approach';
            this.movementTarget = { x: this.centerX, y: this.centerY };
            this.jumpMode = 'approach';
            this.jumpElapsedMs = 0;
            this.jumpStartX = this.x;
            this.jumpStartY = this.y;
            this.jumpEndX = this.x;
            this.jumpEndY = this.y;
            this.jumpDurationMs = 0;
            this.intervalElapsedMs = 0;
            this.stayElapsedMs = 0;
            this._beginJump();
        }

        _updateMovement(dtMs) {
            const previousX = this.x;

            if (this.slimeState === 'approach' || this.slimeState === 'escape') {
                this._updateJump(dtMs);
            } else if (this.slimeState === 'jumpInterval') {
                this._updateJumpInterval(dtMs);
            } else if (this.slimeState === 'stay') {
                this._updateStay(dtMs);
            }

            this.faceDir = this.x <= previousX ? 'left' : 'right';
        }

        _updateJump(dtMs) {
            this.jumpElapsedMs = Math.min(
                this.jumpElapsedMs + dtMs,
                this.jumpDurationMs
            );
            const progress = this.jumpDurationMs > 0
                ? this.jumpElapsedMs / this.jumpDurationMs
                : 1;
            const jumpArc = Math.sin(Math.PI * progress) * this.radius * JUMP_HEIGHT_FACTOR;

            this.x = this.jumpStartX + (this.jumpEndX - this.jumpStartX) * progress;
            this.y = this.jumpStartY + (this.jumpEndY - this.jumpStartY) * progress - jumpArc;

            if (progress >= 1) {
                this.x = this.jumpEndX;
                this.y = this.jumpEndY;
                this._land();
            }
        }

        _land() {
            const reachedTarget = Math.hypot(
                this.movementTarget.x - this.x,
                this.movementTarget.y - this.y
            ) < 0.001;

            this.nextSlimeState = reachedTarget
                ? (this.jumpMode === 'approach' ? 'stay' : 'finished')
                : this.jumpMode;
            this.slimeState = 'jumpInterval';
            this.intervalElapsedMs = 0;

            if (this.jumpIntervalMs === 0) {
                this._finishJumpInterval();
            }
        }

        _updateJumpInterval(dtMs) {
            this.intervalElapsedMs += dtMs;
            if (this.intervalElapsedMs >= this.jumpIntervalMs) {
                this._finishJumpInterval();
            }
        }

        _finishJumpInterval() {
            this.slimeState = this.nextSlimeState;
            if (this.slimeState === 'stay') {
                this.stayElapsedMs = 0;
            } else if (this.slimeState === 'approach' || this.slimeState === 'escape') {
                this._beginJump();
            }
        }

        _updateStay(dtMs) {
            this.stayElapsedMs += dtMs;
            if (this.stayElapsedMs >= this.stayDuration) {
                this._beginEscape();
            }
        }

        _beginEscape() {
            const width = DanmakuEngine.CONFIG.WIDTH;
            const goLeft = this.escapeDirection !== null
                ? this.escapeDirection < 0
                : this.x <= width / 2;
            this.movementTarget = {
                x: goLeft ? -130 : width + 130,
                y: this.centerY
            };
            this.jumpMode = 'escape';
            this.slimeState = 'escape';
            this._beginJump();
        }

        _beginJump() {
            const dx = this.movementTarget.x - this.x;
            const dy = this.movementTarget.y - this.y;
            const distance = Math.hypot(dx, dy);
            const maxDistance = this.speed * JUMP_DURATION_MS / 1000;
            const travelDistance = Math.min(distance, maxDistance);
            const ratio = distance > 0 ? travelDistance / distance : 1;

            this.jumpStartX = this.x;
            this.jumpStartY = this.y;
            this.jumpEndX = this.x + dx * ratio;
            this.jumpEndY = this.y + dy * ratio;
            this.jumpDurationMs = this.speed > 0
                ? travelDistance / this.speed * 1000
                : JUMP_DURATION_MS;
            this.jumpElapsedMs = 0;
        }

        onDead(scene, bulletManager){
            const speed = 200;
            const color = "leaf_green";

            for(let i = 0; i < 8; i++){
                const baseAngle = 45 * i;
                const angle = (baseAngle - 5 + Math.random() * 10) * Math.PI / 180;
                const vx = Math.cos(angle) * speed;
                const vy = Math.sin(angle) * speed;

                bulletManager.spawnEnemyBullet(this.x, this.y, vx, vy, {color: color});
            }
        }

        createSplitConfigs() {
            if (this.splitCount <= 0) return [];

            const offset = this.radius * 1.5;
            const diagonalOffsets = [
                { x: -offset, y: -offset },
                { x: offset, y: -offset },
                { x: -offset, y: offset },
                { x: offset, y: offset }
            ];

            return diagonalOffsets.map((diagonal) => ({
                enemyType: 'slime',
                x: this.x,
                y: this.y,
                hp: this.maxHp / 2,
                centerX: this.x + diagonal.x,
                centerY: this.y + diagonal.y,
                radius: this.radius * SPLIT_RADIUS_FACTOR,
                speed: this.speed,
                score: this.score,
                color: this.color,
                shape: this.shape,
                splitCount: this.splitCount - 1,
                jumpIntervalMs: this.jumpIntervalMs,
                escapeDirection: diagonal.x < 0 ? -1 : 1,
                movement: { stayDuration: SPLIT_STAY_DURATION_MS }
            }));
        }
    };
})(window);
