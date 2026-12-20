(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage1_mini_boss = class Stage1MiniBoss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, preset);
            this.state = "stay";
            this.stayDuration = 0; // 止まってる時間(秒)
        }

        onPhaseChanged() {
        }

        updatePhase(dtMs, bulletManager, playerPos) {
            const dtSec = dtMs / 1000;

            switch (this.state) {
                case "stay":
                    this.stay(dtSec, bulletManager);
                    break;
                case "move":
                    this.move(dtSec);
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
                bulletManager.firePattern(
                    this.x,
                    this.y + 12,
                    {
                        "type": "aimed"
                    },
                    playerPos,
                );
                return;
            }

            this.stayDuration -= dtSec;
        }

        move(dtSec) {
            super.move(dtSec);

            if(this.moveData.isEnd){
                this.state = "stay";
                this.stayDuration = 5;
            }
        }
    };
})(window);
