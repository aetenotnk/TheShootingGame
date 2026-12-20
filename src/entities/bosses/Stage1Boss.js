(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage1_boss = class Stage1Boss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, preset);

            this.attackList = [
                // Phase1のデータ
                {
                    aimed: {
                        elapsedMs: 0,
                        counter: 0,
                        interval: 100,
                        enemyX: 0,
                        enemyY: 0,
                        playerX: 0,
                        playerY: 0
                    },
                    common: {
                        elapsedMs: 0,
                        interval: 1200,
                        isFirst: true
                    }
                }
            ];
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
            this.changeSpeed(moveSpeeds[this.currentPhaseIndex]);
            this.move(dtSec);
            update.call(this, dtMs, bulletManager, playerPos);
        }

        _updatePhaseOne(dtMs, bulletManager, playerPos) {
            const attackData = this.attackList[0];

            attackData.common.elapsedMs += dtMs;
            attackData.aimed.elapsedMs += dtMs;

            if(attackData.common.isFirst || attackData.common.elapsedMs >= attackData.common.interval){
                attackData.common.elapsedMs = 0;
                attackData.common.isFirst = false;
                attackData.aimed.counter = 5;
                attackData.aimed.elapsedMs = attackData.aimed.interval;
                attackData.aimed.enemyX = this.x;
                attackData.aimed.enemyY = this.y;
                attackData.aimed.playerX = playerPos.x;
                attackData.aimed.playerY = playerPos.y;
            }
            if(attackData.aimed.elapsedMs >= attackData.aimed.interval && attackData.aimed.counter > 0){
                bulletManager.firePattern(
                    attackData.aimed.enemyX,
                    attackData.aimed.enemyY + 12,
                    {
                        "type": "aimed",
                        "ways": 3,
                        "spreadDeg": 60,
                        "speed": 220,
                        "bulletShape": "circle",
                        "bulletColor": "#ff5252",
                        "bulletRadius": 5
                    },
                    { x: attackData.aimed.playerX, y: attackData.aimed.playerY },
                );

                attackData.aimed.elapsedMs = 0;
                attackData.aimed.counter--;
            }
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
