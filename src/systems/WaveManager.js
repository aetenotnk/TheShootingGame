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
                case 'train': {
                    for (let i = 0; i < count; i++) {
                        positions.push({ x: cx, y: cy });
                    }
                    break;
                }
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
            if (w.formation.overrides && typeof w.formation.overrides === 'object' && !Array.isArray(w.formation.overrides)) {
                formation.overrides = w.formation.overrides;
            }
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
            speed: w.speed,
            splitCount: w.splitCount,
            jumpIntervalMs: w.jumpIntervalMs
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
            this.timelineEntries = [];
            this.elapsedSec = 0;
            this.nextWaveIndex = 0;
            this.nextEntryIndex = 0;
            this.pendingSpawns = [];
            this.waitRemainingMs = 0;
            this.allWavesTriggered = false;
            this.sandboxMode = false;
            this.hasTriggeredWave = false;
        }

        loadWaves(wavesJson) {
            const list = Array.isArray(wavesJson) ? wavesJson : [];
            this.timelineEntries = list.map((item) => {
                const event = item && item.event && typeof item.event === 'object'
                    ? item.event
                    : (item && item.type === 'wait' ? item : null);
                if (event) {
                    if (event.type !== 'wait') {
                        throw new Error(`Unknown wave event type "${event.type}".`);
                    }
                    return {
                        type: 'wait',
                        time: Number(event.time) || 0,
                        durationMs: Math.max(0, Number(event.duration) || 0),
                        comment: item.comment !== undefined ? item.comment : event.comment
                    };
                }

                const hasWave = item && item.wave && typeof item.wave === 'object';
                const rawWave = hasWave
                    ? Object.assign({}, item.wave, {
                        comment: item.comment !== undefined ? item.comment : item.wave.comment
                    })
                    : item;
                const wave = DanmakuEngine.normalizeWave(rawWave);
                return {
                    type: 'wave',
                    time: wave.time,
                    wave: wave,
                    enemyOverride: item && item.enemyOverride || null
                };
            });
            this.waves = this.timelineEntries
                .filter((entry) => entry.type === 'wave')
                .map((entry) => entry.wave);
            this.enemyOverrides = this.timelineEntries
                .filter((entry) => entry.type === 'wave')
                .map((entry) => entry.enemyOverride);
            this.reset();
        }

        reset() {
            this.elapsedSec = 0;
            this.nextWaveIndex = 0;
            this.nextEntryIndex = 0;
            this.pendingSpawns = [];
            this.waitRemainingMs = 0;
            this.allWavesTriggered = this.timelineEntries.length === 0;
            this.hasTriggeredWave = false;
        }

        seekTo(timeSec) {
            this.elapsedSec = Math.max(0, Number(timeSec) || 0);
            this.nextEntryIndex = 0;
            this.nextWaveIndex = 0;
            while (
                this.nextEntryIndex < this.timelineEntries.length &&
                this.timelineEntries[this.nextEntryIndex].time < this.elapsedSec
            ) {
                if (this.timelineEntries[this.nextEntryIndex].type === 'wave') {
                    this.nextWaveIndex++;
                }
                this.nextEntryIndex++;
            }
            this.pendingSpawns = [];
            this.waitRemainingMs = 0;
            this.allWavesTriggered = this.nextEntryIndex >= this.timelineEntries.length;
            this.hasTriggeredWave = false;
        }

        update(dtMs) {
            const waitElapsedMs = this.sandboxMode ? 0 : Math.min(dtMs, this.waitRemainingMs);
            this.waitRemainingMs -= waitElapsedMs;
            const activeDeltaMs = dtMs - waitElapsedMs;
            if (!this.sandboxMode) this.elapsedSec += activeDeltaMs / 1000;

            if (
                !this.sandboxMode &&
                this.waitRemainingMs === 0 &&
                this.hasTriggeredWave &&
                this.nextEntryIndex < this.timelineEntries.length &&
                this.scene.enemies.length === 0 &&
                this.scene.waveBosses.length === 0 &&
                this.pendingSpawns.length === 0
            ) {
                const nextEntry = this.timelineEntries[this.nextEntryIndex];
                const delaySec = Math.max(
                    0,
                    Number(DanmakuEngine.CONFIG.STAGE.WAVE_CLEAR_DELAY_MS) || 0
                ) / 1000;
                const advanceTo = nextEntry.time - delaySec;
                if (this.elapsedSec < advanceTo) {
                    this.elapsedSec = advanceTo;
                }
            }

            if (!this.sandboxMode && this.waitRemainingMs === 0) {
                while (
                    this.nextEntryIndex < this.timelineEntries.length &&
                    this.elapsedSec >= this.timelineEntries[this.nextEntryIndex].time
                ) {
                    const entry = this.timelineEntries[this.nextEntryIndex];
                    if (entry.type === 'wait') {
                        const overrunMs = Math.max(0, (this.elapsedSec - entry.time) * 1000);
                        this.elapsedSec = entry.time;
                        this.nextEntryIndex++;
                        this.waitRemainingMs = Math.max(0, entry.durationMs - overrunMs);
                        if (this.waitRemainingMs > 0) break;
                        this.elapsedSec += Math.max(0, overrunMs - entry.durationMs) / 1000;
                        continue;
                    }

                    const batchTime = entry.wave.time;
                    this.queueWave(entry.wave, entry.enemyOverride);
                    this.nextWaveIndex++;
                    this.nextEntryIndex++;
                    this.hasTriggeredWave = true;
                    while (
                        this.nextEntryIndex < this.timelineEntries.length &&
                        this.timelineEntries[this.nextEntryIndex].type === 'wave' &&
                        this.timelineEntries[this.nextEntryIndex].wave.time === batchTime
                    ) {
                        const nextEntry = this.timelineEntries[this.nextEntryIndex];
                        this.queueWave(nextEntry.wave, nextEntry.enemyOverride);
                        this.nextWaveIndex++;
                        this.nextEntryIndex++;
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
                this.nextEntryIndex >= this.timelineEntries.length &&
                this.waitRemainingMs === 0 &&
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
                fireDelayMs: wave.fireDelayMs !== undefined
                    ? Number(wave.fireDelayMs)
                    : (customEnemyOverride && customEnemyOverride.fireDelayMs !== undefined
                        ? Number(customEnemyOverride.fireDelayMs)
                        : basePreset.fireDelayMs),
                splitCount: wave.splitCount !== undefined
                    ? Number(wave.splitCount)
                    : (customEnemyOverride && customEnemyOverride.splitCount !== undefined
                        ? Number(customEnemyOverride.splitCount)
                        : basePreset.splitCount),
                jumpIntervalMs: wave.jumpIntervalMs !== undefined
                    ? Number(wave.jumpIntervalMs)
                    : (customEnemyOverride && customEnemyOverride.jumpIntervalMs !== undefined
                        ? Number(customEnemyOverride.jumpIntervalMs)
                        : basePreset.jumpIntervalMs),
                bulletPattern: bulletPattern
            });

            const interval = Math.max(0, Number(wave.movement.interval) || 0);
            const overrideKeys = Object.keys(wave.formation.overrides || {});

            for (let i = 0; i < positions.length; i++) {
                const target = positions[i];
                // 個別オーバーライド
                let individualOverride = wave.formation.overrides && wave.formation.overrides[i];
                if(!individualOverride){
                    // 大小オーバーライド
                    overrideKeys.forEach(k => {
                        if(DanmakuEngine.matchIndexRule(k, i)){
                            individualOverride = wave.formation.overrides && wave.formation.overrides[k];
                        }
                    });
                }
                if(!individualOverride){
                    // 0, 2, 4... 番目のオーバーライド
                    if(i % 2 == 0){
                        individualOverride = wave.formation.overrides && wave.formation.overrides["even"];
                    }
                    else{
                        individualOverride = wave.formation.overrides && wave.formation.overrides["odd"];
                    }
                }
                const cfg = Object.assign({}, mergedBase, individualOverride || {}, {
                    x: wave.movement.from.x,
                    y: wave.movement.from.y,
                    targetX: target.x,
                    targetY: target.y,
                    enemyType: wave.enemyType,
                    orbitCenterX: wave.formation.center.x,
                    orbitCenterY: wave.formation.center.y,
                    movement: Object.assign({}, wave.movement),
                    phaseOffset: i * 0.65
                });

                if (individualOverride && individualOverride.hp !== undefined) {
                    cfg.hp = Number(individualOverride.hp);
                }
                if (individualOverride && individualOverride.speed !== undefined) {
                    cfg.speed = Number(individualOverride.speed);
                }
                if (individualOverride && individualOverride.bulletPattern !== undefined) {
                    cfg.bulletPattern = typeof individualOverride.bulletPattern === 'string'
                        ? DanmakuEngine.BULLET_PATTERNS[individualOverride.bulletPattern]
                        : individualOverride.bulletPattern;
                }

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
