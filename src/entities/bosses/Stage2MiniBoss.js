(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage2_mini_boss = class Stage2MiniBoss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, {...preset, image: null});

            this.state = "entry";
        }

        updatePhase(dtMs, bulletManager, playerPos) {
            const dtSec = dtMs / 1000;

            if(this.currentPhaseIndex === 0){
                this.phaseOneMove(dtSec, bulletManager, playerPos);
                this.phaseOneFire(dtSec, bulletManager, playerPos);
            }
        }

        phaseOneMove(dtSec, bulletManager, playerPos){
            switch (this.state) {
                case "entry":
                    const pos = this._getOtherSideRandomPos();
                    this.state = "move";
                    this.setMoveData({
                        pattern: "move_target_pos",
                        targetX: pos.x,
                        targetY: pos.y,
                        startX: this.x,
                        startY: this.y,
                        duration: 1
                    });
                    break;
                case "stay":
                    this.stay(dtSec, bulletManager, playerPos);
                    break;
                case "move":
                    this.move(dtSec, bulletManager, playerPos);
                    break;
                default:
                    break;
            }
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

                return;
            }

            this.stayDuration -= dtSec;
        }

        move(dtSec, bulletManager, playerPos) {
            super.move(dtSec);

            if(this.moveData.isEnd){
                this.state = "stay";
                this.stayDuration = 3;
            }
        }

        phaseOneFire(dtSec, bulletManager, playerPos){
            const pattern = {
                ways: 5,
                minSpeed: 130,
                maxSpeed: 230,
                intervalMs: 100,
                bulletShape: 'needle',
                bulletColor: '#face8c',
                bulletRadius: 5
            };
            this._firePattern("phase1_random", "random_burst", pattern, dtSec * 1000, bulletManager, playerPos);
        }
    }
})(window);
