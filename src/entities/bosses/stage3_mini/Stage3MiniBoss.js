(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};
    const DE = DanmakuEngine;

    const PHASE_LIST = [DE.Stage3MiniBossPhase1, DE.Stage3MiniBossPhase2];

    DanmakuEngine.BOSS_CLASSES.stage3_mini_boss = class Stage3MiniBoss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, {...preset, image: "slime_boss"});
            this.currentBehavior = new PHASE_LIST[0](this);
        }

        onPhaseChanged(previousPhaseIndex, nextPhaseIndex){
            super.onPhaseChanged(previousPhaseIndex, nextPhaseIndex);

            this.currentBehavior.destroy?.();

            this.currentBehavior = new PHASE_LIST[nextPhaseIndex](this);
        }

        updatePhase(dtMs, bulletManager, playerPos){
            this.currentBehavior.update(dtMs, bulletManager, playerPos);
        }

        destroy(){
            super.destroy();

            this.currentBehavior.destroy?.();
        }
    }
})(window);
