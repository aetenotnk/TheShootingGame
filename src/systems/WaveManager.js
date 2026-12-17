(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * パターンごとのデフォルト敵タイプマッピング
     * JSONに enemyType を省略した場合でも自然に動くようにする
     */
    const PATTERN_DEFAULT_ENEMY = {
        formation_v: 'scout',
        zigzag: 'zigzag_fighter',
        left_right: 'side_gunner',
        aimed_shooter: 'sniper',
        line_vertical: 'scout',
        circle_enter: 'elite_core'
    };

    DanmakuEngine.SPAWN_PATTERNS = [
        { key: 'formation_v', label: 'V字編隊 (formation_v)' },
        { key: 'zigzag', label: 'ジグザグ降下 (zigzag)' },
        { key: 'left_right', label: '左右挟み撃ち (left_right)' },
        { key: 'aimed_shooter', label: '出現停止＆狙撃 (aimed_shooter)' },
        { key: 'line_vertical', label: '縦一列 (line_vertical)' },
        { key: 'circle_enter', label: '円弧進入 (circle_enter)' }
    ];

    /**
     * JSONウェーブ定義を管理し、時間経過に応じて敵を生成するマネージャ
     */
    DanmakuEngine.WaveManager = class WaveManager {
        constructor(scene) {
            this.scene = scene;
            this.waves = [];
            this.elapsedSec = 0;
            this.nextWaveIndex = 0;
            this.pendingSpawns = [];
            this.allWavesTriggered = false;
            this.sandboxMode = false;
        }

        loadWaves(wavesJson) {
            const list = Array.isArray(wavesJson) ? wavesJson : [];
            // time昇順にソートしてディープコピー
            this.waves = list
                .map((w) => Object.assign({}, w))
                .sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));
            this.reset();
        }

        reset() {
            this.elapsedSec = 0;
            this.nextWaveIndex = 0;
            this.pendingSpawns = [];
            this.allWavesTriggered = this.waves.length === 0;
        }

        update(dtMs) {
            if (this.sandboxMode) return;

            this.elapsedSec += dtMs / 1000;

            // 時刻に達したウェーブをスポーンキューへ展開
            while (
                this.nextWaveIndex < this.waves.length &&
                this.elapsedSec >= (Number(this.waves[this.nextWaveIndex].time) || 0)
            ) {
                const wave = this.waves[this.nextWaveIndex];
                this.queueWave(wave);
                this.nextWaveIndex++;
            }

            if (this.nextWaveIndex >= this.waves.length && this.pendingSpawns.length === 0) {
                this.allWavesTriggered = true;
            }

            // 遅延スポーン（編隊の時間差出現など）を処理
            for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
                const item = this.pendingSpawns[i];
                item.delayMs -= dtMs;
                if (item.delayMs <= 0) {
                    this.scene.spawnEnemyFromConfig(item.config);
                    this.pendingSpawns.splice(i, 1);
                }
            }
        }

        /**
         * 1つのウェーブ定義を個別の敵スポーン指示に展開する（Playgroundからの単発テストにも使用）
         */
        queueWave(wave, customEnemyOverride) {
            const pattern = wave.pattern || 'formation_v';
            const count = Math.max(1, Number(wave.count) || 1);
            const enemyType = wave.enemyType || PATTERN_DEFAULT_ENEMY[pattern] || 'scout';
            const basePreset = DanmakuEngine.ENEMY_PRESETS[enemyType] || DanmakuEngine.ENEMY_PRESETS.scout;

            // 弾幕パターンの解決
            const bulletPatternKey = (customEnemyOverride && customEnemyOverride.bulletPattern) ||
                wave.bulletPattern ||
                basePreset.bulletPattern;
            const bulletPattern = typeof bulletPatternKey === 'string'
                ? DanmakuEngine.BULLET_PATTERNS[bulletPatternKey]
                : bulletPatternKey;

            const mergedBase = Object.assign({}, basePreset, customEnemyOverride || {}, {
                hp: wave.hp !== undefined ? Number(wave.hp) : (customEnemyOverride && customEnemyOverride.hp !== undefined ? Number(customEnemyOverride.hp) : basePreset.hp),
                speed: wave.speed !== undefined ? Number(wave.speed) : (customEnemyOverride && customEnemyOverride.speed !== undefined ? Number(customEnemyOverride.speed) : basePreset.speed),
                bulletPattern: bulletPattern
            });

            const W = DanmakuEngine.CONFIG.WIDTH;

            for (let i = 0; i < count; i++) {
                const cfg = Object.assign({}, mergedBase);
                let delayMs = 0;

                switch (pattern) {
                    case 'formation_v': {
                        const center = (count - 1) / 2;
                        const offset = i - center;
                        const spacingX = Math.min(54, (W - 80) / Math.max(1, count));
                        cfg.x = W / 2 + offset * spacingX;
                        cfg.y = -24 - Math.abs(offset) * 28;
                        cfg.behavior = 'straight_down';
                        delayMs = Math.abs(offset) * 110;
                        break;
                    }
                    case 'zigzag': {
                        cfg.x = W * 0.25 + ((i % 2 === 0 ? 1 : -1) * 40) + (i * 25) % (W * 0.5);
                        cfg.x = Phaser.Math.Clamp(cfg.x, 70, W - 70);
                        cfg.y = -26;
                        cfg.behavior = 'zigzag';
                        cfg.behaviorParams = {
                            amplitude: 65,
                            frequency: 2.8,
                            phase: i * 1.1
                        };
                        delayMs = i * 420;
                        break;
                    }
                    case 'left_right': {
                        const fromLeft = i % 2 === 0;
                        cfg.x = fromLeft ? -24 : W + 24;
                        cfg.y = 85 + Math.floor(i / 2) * 65;
                        cfg.behavior = 'horizontal_sweep';
                        cfg.behaviorParams = {
                            dir: fromLeft ? 1 : -1
                        };
                        delayMs = Math.floor(i / 2) * 520;
                        break;
                    }
                    case 'aimed_shooter': {
                        const ratio = count === 1 ? 0.5 : (i + 1) / (count + 1);
                        cfg.x = W * ratio;
                        cfg.y = -26;
                        cfg.behavior = 'hover_and_leave';
                        cfg.behaviorParams = {
                            stopY: 120 + (i % 2) * 45,
                            staySec: 4.5
                        };
                        delayMs = i * 240;
                        break;
                    }
                    case 'line_vertical': {
                        cfg.x = W * (0.25 + ((i * 0.17) % 0.55));
                        cfg.y = -24;
                        cfg.behavior = 'straight_down';
                        delayMs = i * 260;
                        break;
                    }
                    case 'circle_enter': {
                        const fromLeft = i % 2 === 0;
                        cfg.x = fromLeft ? W * 0.3 : W * 0.7;
                        cfg.y = -24;
                        cfg.behavior = 'circle_enter';
                        cfg.behaviorParams = {
                            dir: fromLeft ? 1 : -1
                        };
                        delayMs = i * 320;
                        break;
                    }
                    default: {
                        cfg.x = (W / (count + 1)) * (i + 1);
                        cfg.y = -24;
                        cfg.behavior = 'straight_down';
                        delayMs = i * 200;
                        break;
                    }
                }

                if (delayMs === 0) {
                    this.scene.spawnEnemyFromConfig(cfg);
                } else {
                    this.pendingSpawns.push({ delayMs: delayMs, config: cfg });
                }
            }
        }
    };
})(window);
