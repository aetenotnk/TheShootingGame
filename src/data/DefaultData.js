(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * 弾幕パターン定義
     * type: 'none' | 'aimed' | 'aimed-burst' | 'spread' | 'radial' | 'spiral' | 'burst' | 'parabola'
     */
    DanmakuEngine.BULLET_PATTERNS = {
        none: {
            label: "なし",
            type: 'none',
            ways: 0,
            speed: 220,
            intervalMs: 1400,
            bulletShape: 'circle',
            bulletColor: 'coral_red',
            bulletRadius: 5
        },
        aimed_single: {
            label: '自機狙い 1発',
            type: 'aimed',
            ways: 1,
            spreadDeg: 0,
            speed: 220,
            intervalMs: 1400,
            bulletShape: 'circle',
            bulletColor: 'coral_red',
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
            bulletColor: 'orange',
            bulletRadius: 6
        },
        aimed_3way_burst: {
            label: '自機狙い 3-way × 3点バースト',
            type: 'aimed-burst',
            ways: 3,
            spreadDeg: 28,
            burstCount: 3,
            burstIntervalMs: 120,
            speed: 210,
            intervalMs: 1800,
            bulletShape: 'diamond',
            bulletColor: 'orange',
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
            bulletColor: 'amber',
            bulletRadius: 5
        },
        radial_12: {
            label: '全方位 12発リング',
            type: 'radial',
            ways: 12,
            speed: 165,
            intervalMs: 1800,
            bulletShape: 'ring',
            bulletColor: 'orchid',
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
            bulletColor: 'sky',
            bulletRadius: 5
        },
        beam_aimed: {
            label: '自機狙いビーム弾',
            type: 'aimed',
            ways: 1,
            spreadDeg: 0,
            speed: 220,
            intervalMs: 1200,
            bulletShape: 'beam',
            bulletColor: 'coral_red',
            bulletLength: 28,
            bulletWidth: 8,
            bulletRadius: 4
        },
        beam_radial: {
            label: '全方位ビーム弾',
            type: 'radial',
            ways: 8,
            speed: 165,
            intervalMs: 1800,
            bulletShape: 'beam',
            bulletColor: 'orchid',
            bulletLength: 24,
            bulletWidth: 7,
            bulletRadius: 3.5
        },
        beam_spiral: {
            label: '渦巻きビーム弾',
            type: 'spiral',
            ways: 1,
            angularStepDeg: 18,
            speed: 175,
            intervalMs: 220,
            bulletShape: 'beam',
            bulletColor: 'sky',
            bulletLength: 28,
            bulletWidth: 8,
            bulletRadius: 4
        },
        random_burst: {
            label: 'ランダムばら撒き',
            type: 'burst',
            ways: 8,
            minSpeed: 130,
            maxSpeed: 230,
            intervalMs: 1300,
            bulletShape: 'circle',
            bulletColor: 'rose',
            bulletRadius: 5
        },
        radial_burst: {
            label: '全方位バースト',
            type: 'radial-burst',
            ways: 12,
            speed: 165,
            intervalMs: 1500,
            bulletShape: 'ring',
            bulletColor: 'ffca28',
            bulletRadius: 6,
            burstCount: 5,
            burstIntervalMs: 100
        },
        'random-parabola': {
            label: 'ランダム打ち上げ',
            type: 'parabola',
            ways: 8,
            minSpeed: 160,
            maxSpeed: 200,
            intervalMs: 1300,
            bulletShape: 'needle',
            bulletColor: 'rose',
            bulletRadius: 5,
            gravityAcceleration: 100,
            baseAngleDeg: 270,
            spreadDeg: 90
        }
    };

    /**
     * 敵タイプ定義（図形情報・HP・サイズ・使用弾幕）
     * 将来 spriteKey を追加すれば画像描画へ切り替え可能
     */
    DanmakuEngine.ENEMY_PRESETS = {
        none: {
            label: '攻撃しない（白三角）',
            shape: 'triangle_down',
            color: '#ffffff',
            radius: 15,
            hp: 3,
            speed: 145,
            score: 100,
            bulletPattern: 'none',
            fireDelayMs: 500
        },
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
        },
        slime: {
            label: 'スライム（分裂）',
            shape: 'circle',
            color: '#82e46f',
            radius: 16,
            hp: 3,
            speed: 130,
            score: 150,
            bulletPattern: 'aimed_single',
            fireDelayMs: 700,
            splitCount: 1,
            jumpIntervalMs: 1000
        }
    };

    /**
     * ボスの表示情報とフェーズごとのHP。行動は個別のボスクラスで定義する
     */
    DanmakuEngine.BOSS_PRESETS = {
        stage1_boss: {
            id: 'stage1_boss',
            name: 'CRIMSON CORE MK-I',
            shape: 'boss_core',
            color: '#ff1744',
            accentColor: '#ff9100',
            radius: 40,
            score: 5000,
            phaseHp: [100, 150, 200, 300]
        },
        stage1_mini_boss: {
            id: 'stage1_mini_boss',
            name: 'ステージ1中ボス',
            shape: 'boss_core',
            color: '#1741ff',
            accentColor: '#a200ff',
            radius: 40,
            score: 10000,
            phaseHp: [300]
        },
        stage2_boss: {
            id: 'stage2_boss',
            name: 'ステージ2中ボス',
            shape: 'boss_core',
            color: '#ffc918',
            accentColor: '#fcee9e',
            radius: 40,
            score: 10000,
            phaseHp: [200, 200, 200, 300]
        },
        stage2_mini_boss: {
            id: 'stage2_mini_boss',
            name: 'ステージ2中ボス',
            shape: 'boss_core',
            color: '#ffc918',
            accentColor: '#fcee9e',
            radius: 40,
            score: 10000,
            phaseHp: [200, 200]
        },
        stage3_mini_boss: {
            id: 'stage3_mini_boss',
            name: 'ステージ3中ボス',
            shape: 'boss_core',
            color: '#ffc918',
            accentColor: '#fcee9e',
            radius: 40,
            score: 10000,
            phaseHp: [200, 200]
        }
    };

    /**
     * 隊列タイプ定義
     */
    DanmakuEngine.FORMATION_TYPES = [
        { key: 'line', label: '横一列 (line)' },
        { key: 'v_shape', label: 'V字隊列 (v_shape)' },
        { key: 'vertical', label: '縦一列 (vertical)' },
        { key: 'circle', label: '円形 (circle)' },
        { key: 'grid', label: '格子 (grid)' },
        { key: 'train', label: '連続出現 (train)' }
    ];

    /**
     * 敵の動きタイプ定義
     */
    DanmakuEngine.MOVEMENT_TYPES = [
        { key: 'enter', label: '入場して留まる (enter)' },
        { key: 'orbit', label: '陣形中心の円運動 (orbit)' },
        { key: 'straight_line', label: '直線移動 (straight_line)' },
        { key: 'enter_and_leave', label: '入場・滞在後に退場 (enter_and_leave)' },
        { key: 'enter_and_descend', label: '入場・滞在後に降下 (enter_and_descend)' },
        { key: 'enter_and_leave_side', label: '入場・滞在後にサイドへ退場 (enter_and_leave_side)' },
        { key: 'enter_and_leave_cross', label: '入場・滞在後にクロス退場 (enter_and_leave_cross)' },
        { key: 'pass_through', label: '隊列位置を通過して降下 (pass_through)' },
        { key: 'zigzag_descent', label: '隊列からジグザグ降下 (zigzag_descent)' },
        { key: 'left_right_sweep', label: '左右から進入・横断 (left_right_sweep)' },
        { key: 'crow', label: '照準後に移動・クロス退場 (crow)' }
    ];

    DanmakuEngine.BULLET_COLORS = {
        yellow: 0,
    };

    DanmakuEngine.BULLET_COLOR_HEX = {
        coral_red: "#ff5252",
        canaria:     "#FFFB19",
        amber:     "#ffca28",
        orchid:    "#ab47bc",
        rose:      "#ec407a",
        sky:       "#29b6f6",
        mint:      "#52ffd4",
        orange:     "#ff9800",
        leaf_green: "#82e46f",
        olive:      "#789443",
    };

    /**
     * ステージ1のデフォルトウェーブ定義（隊列と動きを分離したJSONフォーマット）
     */
    DanmakuEngine.DEFAULT_STAGE_WAVES = [
    ];
})(window);
