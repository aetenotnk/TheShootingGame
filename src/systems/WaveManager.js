(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * 隊列（Formation）から各機体の目標配置座標を計算する
     */
    DanmakuEngine.FormationCalculator = {
        computePositions: function (formation) {
            const f = formation || {};
            const type = f.type || (typeof f.formation === 'string' ? f.formation : 'line');
            const count = Math.max(1, Number(f.count) || 1);
            const spacing = Number(f.spacing) || 60;
            const center = f.center || {};
            const cx = center.x !== undefined ? Number(center.x) : DanmakuEngine.CONFIG.WIDTH / 2;
            const cy = center.y !== undefined ? Number(center.y) : 150;

            const positions = [];

            switch (type) {
                case 'v_shape': {
                    const mid = (count - 1) / 2;
                    for (let i = 0; i < count; i++) {
                        const offset = i - mid;
                        positions.push({
                            x: cx + offset * spacing,
                            y: cy - Math.abs(offset) * (spacing * 0.55)
                        });
                    }
                    break;
                }
                case 'vertical': {
                    const mid = (count - 1) / 2;
                    for (let i = 0; i < count; i++) {
                        positions.push({
                            x: cx,
                            y: cy + (i - mid) * spacing
                        });
                    }
                    break;
                }
                case 'circle': {
                    const radius = spacing;
                    for (let i = 0; i < count; i++) {
                        const angle = -Math.PI / 2 + (i * Math.PI * 2) / count;
                        positions.push({
                            x: cx + Math.cos(angle) * radius,
                            y: cy + Math.sin(angle) * radius
                        });
                    }
                    break;
                }
                case 'grid': {
                    const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
                    const rows = Math.ceil(count / cols);
                    for (let i = 0; i < count; i++) {
                        const col = i % cols;
                        const row = Math.floor(i / cols);
                        positions.push({
                            x: cx + (col - (cols - 1) / 2) * spacing,
                            y: cy + (row - (rows - 1) / 2) * spacing
                        });
                    }
                    break;
                }
                case 'line':
                default: {
                    const mid = (count - 1) / 2;
                    for (let i = 0; i < count; i++) {
                        positions.push({
                            x: cx + (i - mid) * spacing,
                            y: cy
                        });
                    }
                    break;
                }
            }

            return positions;
        }
    };

    /**
     * ウェーブJSONの正規化（新形式・短縮形式・旧pattern形式に対応）
     */
    DanmakuEngine.normalizeWave = function (raw) {
        const w = raw || {};
        const defaultCx = DanmakuEngine.CONFIG.WIDTH / 2;

        // 隊列の正規化
        let formation;
        if (w.formation && typeof w.formation === 'object') {
            formation = {
                type: w.formation.type || 'line',
                center: {
                    x: w.formation.center && w.formation.center.x !== undefined ? Number(w.formation.center.x) : defaultCx,
                    y: w.formation.center && w.formation.center.y !== undefined ? Number(w.formation.center.y) : 150
                },
                count: Math.max(1, Number(w.formation.count) || 1),
                spacing: Number(w.formation.spacing) || 60
            };
        } else if (typeof w.formation === 'string') {
            formation = {
                type: w.formation,
                center: {
                    x: w.center && w.center.x !== undefined ? Number(w.center.x) : defaultCx,
                    y: w.center && w.center.y !== undefined ? Number(w.center.y) : 150
                },
                count: Math.max(1, Number(w.count) || 1),
                spacing: Number(w.spacing) || 60
            };
        } else {
            // 旧 pattern 形式のフォールバック
            const legacyMap = {
                formation_v: { fType: 'v_shape', mType: 'pass_through' },
                zigzag: { fType: 'line', mType: 'zigzag_descent' },
                left_right: { fType: 'line', mType: 'left_right_sweep' },
                aimed_shooter: { fType: 'line', mType: 'enter_and_leave' }
            };
            const mapped = legacyMap[w.pattern] || { fType: 'line', mType: 'enter' };
            formation = {
                type: mapped.fType,
                center: { x: defaultCx, y: 150 },
                count: Math.max(1, Number(w.count) || 1),
                spacing: 60
            };
            if (!w.movement) {
                w._fallbackMovementType = mapped.mType;
            }
        }

        // 動きの正規化
        const rawMove = w.movement || {};
        const movement = {
            type: rawMove.type || w._fallbackMovementType || 'enter',
            from: {
                x: rawMove.from && rawMove.from.x !== undefined ? Number(rawMove.from.x) : defaultCx,
                y: rawMove.from && rawMove.from.y !== undefined ? Number(rawMove.from.y) : -50
            },
            duration: rawMove.duration !== undefined ? Number(rawMove.duration) : 1000,
            interval: rawMove.interval !== undefined ? Number(rawMove.interval) : 150
        };
        if (rawMove.stayDuration !== undefined) {
            movement.stayDuration = Number(rawMove.stayDuration);
        }
        if (rawMove.moveSpeedX !== undefined) {
            movement.moveSpeedX = Number(rawMove.moveSpeedX);
        }
        if (rawMove.moveSpeedY !== undefined) {
            movement.moveSpeedY = Number(rawMove.moveSpeedY);
        }

        return {
            time: Number(w.time) || 0,
            enemyType: w.enemyType || 'scout',
            bossId: w.bossId,
            comment: w.comment,
            formation: formation,
            movement: movement,
            bulletPattern: w.bulletPattern,
            hp: w.hp,
            speed: w.speed
        };
    };

    /**
     * JSONウェーブ定義を管理し、時間経過に応じて敵を生成するマネージャ
     */
    DanmakuEngine.WaveManager = class WaveManager {
        constructor(scene) {
            this.scene = scene;
            this.waves = [];
            this.enemyOverrides = [];
            this.elapsedSec = 0;
            this.nextWaveIndex = 0;
            this.pendingSpawns = [];
            this.allWavesTriggered = false;
            this.sandboxMode = false;
            this.hasTriggeredWave = false;
        }

        loadWaves(wavesJson) {
            const list = Array.isArray(wavesJson) ? wavesJson : [];
            const entries = list.map((item) => {
                const hasWave = item && item.wave && typeof item.wave === 'object';
                const rawWave = hasWave
                    ? Object.assign({}, item.wave, {
                        comment: item.comment !== undefined ? item.comment : item.wave.comment
                    })
                    : item;
                return {
                    wave: DanmakuEngine.normalizeWave(rawWave),
                    enemyOverride: hasWave ? item.enemyOverride || null : null
                };
            });
            this.waves = entries.map((entry) => entry.wave);
            this.enemyOverrides = entries.map((entry) => entry.enemyOverride);
            this.reset();
        }

        reset() {
            this.elapsedSec = 0;
            this.nextWaveIndex = 0;
            this.pendingSpawns = [];
            this.allWavesTriggered = this.waves.length === 0;
            this.hasTriggeredWave = false;
        }

        seekTo(timeSec) {
            this.elapsedSec = Math.max(0, Number(timeSec) || 0);
            this.nextWaveIndex = 0;
            while (
                this.nextWaveIndex < this.waves.length &&
                this.waves[this.nextWaveIndex].time < this.elapsedSec
            ) {
                this.nextWaveIndex++;
            }
            this.pendingSpawns = [];
            this.allWavesTriggered = this.nextWaveIndex >= this.waves.length;
            this.hasTriggeredWave = false;
        }

        update(dtMs) {
            if (!this.sandboxMode) this.elapsedSec += dtMs / 1000;

            if (
                !this.sandboxMode &&
                this.hasTriggeredWave &&
                this.nextWaveIndex < this.waves.length &&
                this.scene.enemies.length === 0 &&
                this.scene.waveBosses.length === 0 &&
                this.pendingSpawns.length === 0
            ) {
                const nextWave = this.waves[this.nextWaveIndex];
                const delaySec = Math.max(
                    0,
                    Number(DanmakuEngine.CONFIG.STAGE.WAVE_CLEAR_DELAY_MS) || 0
                ) / 1000;
                const advanceTo = nextWave.time - delaySec;
                if (this.elapsedSec < advanceTo) {
                    this.elapsedSec = advanceTo;
                }
            }

            if (!this.sandboxMode) {
                while (
                    this.nextWaveIndex < this.waves.length &&
                    this.elapsedSec >= this.waves[this.nextWaveIndex].time
                ) {
                    const waveIndex = this.nextWaveIndex;
                    const batchTime = this.waves[waveIndex].time;
                    this.queueWave(this.waves[waveIndex], this.enemyOverrides[waveIndex]);
                    this.nextWaveIndex++;
                    this.hasTriggeredWave = true;

                    while (
                        this.nextWaveIndex < this.waves.length &&
                        this.waves[this.nextWaveIndex].time === batchTime
                    ) {
                        const nextIndex = this.nextWaveIndex;
                        this.queueWave(this.waves[nextIndex], this.enemyOverrides[nextIndex]);
                        this.nextWaveIndex++;
                    }
                }
            }

            for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
                const item = this.pendingSpawns[i];
                item.delayMs -= dtMs;
                if (item.delayMs <= 0) {
                    this.scene.spawnEnemyFromConfig(item.config);
                    this.pendingSpawns.splice(i, 1);
                }
            }

            if (
                !this.sandboxMode &&
                this.nextWaveIndex >= this.waves.length &&
                this.pendingSpawns.length === 0
            ) {
                this.allWavesTriggered = true;
            }
        }

        /**
         * 1つのウェーブ定義を「隊列座標」＋「動き」に分解してスポーンキューに積む
         */
        queueWave(rawWave, customEnemyOverride) {
            const wave = DanmakuEngine.normalizeWave(rawWave);
            if (wave.enemyType === 'boss') {
                if (!wave.bossId) {
                    throw new Error('Boss wave must define bossId.');
                }
                this.scene.spawnBossFromWave(wave.bossId);
                return;
            }

            const positions = DanmakuEngine.FormationCalculator.computePositions(wave.formation);

            const basePreset = DanmakuEngine.ENEMY_PRESETS[wave.enemyType] || DanmakuEngine.ENEMY_PRESETS.scout;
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

            const interval = Math.max(0, Number(wave.movement.interval) || 0);

            for (let i = 0; i < positions.length; i++) {
                const target = positions[i];
                const cfg = Object.assign({}, mergedBase, {
                    x: wave.movement.from.x,
                    y: wave.movement.from.y,
                    targetX: target.x,
                    targetY: target.y,
                    orbitCenterX: wave.formation.center.x,
                    orbitCenterY: wave.formation.center.y,
                    movement: Object.assign({}, wave.movement),
                    phaseOffset: i * 0.65
                });

                const delayMs = i * interval;
                if (delayMs === 0) {
                    this.scene.spawnEnemyFromConfig(cfg);
                } else {
                    this.pendingSpawns.push({ delayMs: delayMs, config: cfg });
                }
            }
        }
    };
})(window);
