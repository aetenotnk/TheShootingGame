(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * ゲーム全体の基本設定（スマホ縦持ちを想定した 9:16 近い縦長比率）
     */
    DanmakuEngine.CONFIG = {
        WIDTH: 400,
        HEIGHT: 720,
        BACKGROUND_COLOR: '#080b18',
        PLAYER: {
            START_X: 200,
            START_Y: 610,
            SPEED: 290,
            FOCUS_SPEED: 130,
            HITBOX_RADIUS: 4,
            GRAZE_RADIUS: 22,
            MAX_HP: 5,
            INITIAL_BOMBS: 3,
            INVINCIBLE_MS: 1800,
            SHOT_INTERVAL_MS: 95
        },
        BULLET_POOL: {
            PLAYER_MAX: 250,
            ENEMY_MAX: 1000
        },
        STAGE: {
            BOSS_WARNING_DELAY_MS: 2000,
            WAVE_CLEAR_DELAY_MS: 1000
        },
        BOSS: {
            INVINCIBLE_MS_ON_PHASE_CHANGED: 1000
        },
        BOMB_DAMAGE: {
            ENEMY: 50,
            BOSS: 200
        }
    };
})(window);
