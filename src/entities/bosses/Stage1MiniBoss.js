(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage1_mini_boss = class Stage1MiniBoss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, {...preset, image: "mouse_mini_boss"});
            this.state = "stay";
            this.stayDuration = 0; // 止まってる時間(秒)
            this.attackList = {
                aimed: {
                    elapsedMs: 0,
                    counter: 5,
                    interval: 100,
                    enemyX: 0,
                    enemyY: 0,
                    playerX: 0,
                    playerY: 0
                },
                spread: {
                    elapsedMs: 0,
                    counter: 5,
                    interval: 250,
                    enemyX: 0,
                    enemyY: 0,
                }
            };
        }

        onPhaseChanged() {
        }

        updatePhase(dtMs, bulletManager, playerPos) {
            const dtSec = dtMs / 1000;

            switch (this.state) {
                case "stay":
                    this.stay(dtSec, bulletManager, playerPos);
                    break;
                case "move":
                    this.move(dtSec, bulletManager, playerPos);
                    break;
                default:
                    break;
            }

            this.attack(dtSec, bulletManager, playerPos);
        }

        stay(dtSec, bulletManager, playerPos) {
            if (this.stayDuration <= 0) {
                const target = this._getOtherSideRandomPos();
                this.setMoveData({
                    pattern: "move_target_pos",
                    targetX: target.x,
                    targetY: target.y,
                    startX: this.x,
                    startY: this.y,
                    duration: 1
                });
                this.state = "move";
                this.attackList.aimed.counter = 5;
                this.attackList.aimed.elapsedMs = 0;
                this.attackList.aimed.enemyX = this.x;
                this.attackList.aimed.enemyY = this.y;
                this.attackList.aimed.playerX = playerPos.x;
                this.attackList.aimed.playerY = playerPos.y;
                this.attackList.spread.counter = 5;
                this.attackList.spread.elapsedMs = 0;
                this.attackList.spread.enemyX = this.x;
                this.attackList.spread.enemyY = this.y;

                return;
            }

            this.stayDuration -= dtSec;
        }

        move(dtSec, bulletManager, playerPos) {
            super.move(dtSec);

            if(this.moveData.isEnd){
                this.state = "stay";
                this.stayDuration = 5;
            }
        }

        attack(dtSec, bulletManager, playerPos){
            const dtMs = dtSec * 1000;

            this.attackList.aimed.elapsedMs += dtMs;
            this.attackList.spread.elapsedMs += dtMs;

            if(this.attackList.aimed.elapsedMs >= this.attackList.aimed.interval && this.attackList.aimed.counter > 0){
                bulletManager.firePattern(
                    this.attackList.aimed.enemyX,
                    this.attackList.aimed.enemyY + 12,
                    {
                        "type": "aimed",
                        "ways": 3,
                        "spreadDeg": 30,
                        "speed": 220,
                        "bulletShape": "circle",
                        "bulletColor": "#52ebff",
                        "bulletRadius": 5
                    },
                    { x: this.attackList.aimed.playerX, y: this.attackList.aimed.playerY },
                );

                this.attackList.aimed.elapsedMs = 0;
                this.attackList.aimed.counter--;
            }

            if(this.attackList.spread.elapsedMs >= this.attackList.spread.interval && this.attackList.spread.counter > 0){
                bulletManager.firePattern(
                    this.attackList.spread.enemyX,
                    this.attackList.spread.enemyY + 12,
                    {
                        "type": "spread",
                        "ways": 12,
                        "spreadDeg": 360,
                        "speed": 275,
                        "bulletShape": "diamond",
                        "bulletColor": "#29b6f6",
                        "bulletRadius": 5
                    }
                );
                this.attackList.spread.elapsedMs = 0;
                this.attackList.spread.counter--;
            }
        }
    };
})(window);
