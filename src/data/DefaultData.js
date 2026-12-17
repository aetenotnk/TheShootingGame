(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * 弾幕パターン定義
     * type: 'aimed' | 'spread' | 'radial' | 'spiral' | 'burst'
     */
    DanmakuEngine.BULLET_PATTERNS = {
        aimed_single: {
            label: '自機狙い 1発',
            type: 'aimed',
            ways: 1,
            spreadDeg: 0,
            speed: 220,
            intervalMs: 1400,
            bulletShape: 'circle',
            bulletColor: '#ff5252',
            bulletRadius: 5
        },
        aimed_3way: {
            label: '自機狙い 3-way',
            type: 'aimed',
            ways: 3,
            spreadDeg: 28,
            speed: 210,
            intervalMs: 1600,
            bulletShape: 'diamond',
            bulletColor: '#ff7043',
            bulletRadius: 6
        },
        spread_5way: {
            label: '下方向 5-way扇弾',
            type: 'spread',
            ways: 5,
            baseAngleDeg: 90,
            spreadDeg: 65,
            speed: 190,
            intervalMs: 1500,
            bulletShape: 'circle',
            bulletColor: '#ffca28',
            bulletRadius: 5
        },
        radial_12: {
            label: '全方位 12発リング',
            type: 'radial',
            ways: 12,
            speed: 165,
            intervalMs: 1800,
            bulletShape: 'ring',
            bulletColor: '#ab47bc',
            bulletRadius: 6
        },
        spiral_stream: {
            label: '渦巻き弾幕',
            type: 'spiral',
            ways: 3,
            angularStepDeg: 18,
            speed: 175,
            intervalMs: 220,
            bulletShape: 'needle',
            bulletColor: '#29b6f6',
            bulletRadius: 5
        },
        random_burst: {
            label: 'ランダムばら撒き',
            type: 'burst',
            ways: 8,
            minSpeed: 130,
            maxSpeed: 230,
            intervalMs: 1300,
            bulletShape: 'circle',
            bulletColor: '#ec407a',
            bulletRadius: 5
        }
    };

    /**
     * 敵タイプ定義（図形情報・HP・サイズ・使用弾幕）
     * 将来 spriteKey を追加すれば画像描画へ切り替え可能
     */
    DanmakuEngine.ENEMY_PRESETS = {
        scout: {
            label: '偵察機（緑三角）',
            shape: 'triangle_down',
            color: '#66bb6a',
            radius: 15,
            hp: 3,
            speed: 145,
            score: 100,
            bulletPattern: 'aimed_single',
            fireDelayMs: 500
        },
        zigzag_fighter: {
            label: 'ジグザグ戦闘機（黄菱形）',
            shape: 'diamond',
            color: '#ffee58',
            radius: 17,
            hp: 5,
            speed: 130,
            score: 200,
            bulletPattern: 'spread_5way',
            fireDelayMs: 650
        },
        side_gunner: {
            label: '側面砲台（紫六角）',
            shape: 'hexagon',
            color: '#ab47bc',
            radius: 18,
            hp: 7,
            speed: 120,
            score: 250,
            bulletPattern: 'radial_12',
            fireDelayMs: 700
        },
        sniper: {
            label: '狙撃機（赤逆三角）',
            shape: 'triangle_down',
            color: '#ef5350',
            radius: 19,
            hp: 10,
            speed: 110,
            score: 350,
            bulletPattern: 'aimed_3way',
            fireDelayMs: 600
        },
        elite_core: {
            label: 'エリート機（青星形）',
            shape: 'star',
            color: '#29b6f6',
            radius: 22,
            hp: 18,
            speed: 85,
            score: 600,
            bulletPattern: 'spiral_stream',
            fireDelayMs: 400
        }
    };

    /**
     * ボス定義（複数フェーズ）
     */
    DanmakuEngine.BOSS_PRESETS = {
        stage1_boss: {
            name: 'CRIMSON CORE MK-I',
            shape: 'boss_core',
            color: '#ff1744',
            accentColor: '#ff9100',
            radius: 40,
            maxHp: 220,
            score: 5000,
            phases: [
                {
                    hpThresholdRatio: 1.0,
                    moveSpeed: 95,
                    patterns: [
                        { patternKey: 'spread_5way', intervalMs: 1100 },
                        { patternKey: 'aimed_3way', intervalMs: 1700 }
                    ]
                },
                {
                    hpThresholdRatio: 0.65,
                    moveSpeed: 130,
                    patterns: [
                        { patternKey: 'radial_12', intervalMs: 1200 },
                        { patternKey: 'spiral_stream', intervalMs: 180 }
                    ]
                },
                {
                    hpThresholdRatio: 0.3,
                    moveSpeed: 155,
                    patterns: [
                        { patternKey: 'spiral_stream', intervalMs: 140 },
                        { patternKey: 'aimed_3way', intervalMs: 950 },
                        { patternKey: 'random_burst', intervalMs: 1400 }
                    ]
                }
            ]
        }
    };

    /**
     * ステージ1のデフォルトウェーブ定義（JSON互換フォーマット）
     */
    DanmakuEngine.DEFAULT_STAGE_WAVES = [
        {
            time: 0,
            pattern: 'formation_v',
            count: 5,
            enemyType: 'scout'
        },
        {
            time: 7,
            pattern: 'zigzag',
            count: 3,
            enemyType: 'zigzag_fighter'
        },
        {
            time: 14,
            pattern: 'left_right',
            count: 4,
            enemyType: 'side_gunner'
        },
        {
            time: 21,
            pattern: 'aimed_shooter',
            count: 2,
            enemyType: 'sniper'
        }
    ];
})(window);
