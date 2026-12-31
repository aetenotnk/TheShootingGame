(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BossBehavior = class BossBehavior {
        constructor(boss){
            this.boss = boss;
        }

        update(dtSec, bulletManager, playerPos){
            throw new Error(`Boss ${this.boss.name} does not have behavior(update).`);
        }
    }
})(window);
