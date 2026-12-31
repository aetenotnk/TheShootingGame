(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine;
    let gameScene = null;
    let currentWaves = JSON.parse(JSON.stringify(DanmakuEngine.DEFAULT_STAGE_WAVES));
    let currentEnemyOverrides = [];

    const els = {};

    function init() {
        cacheElements();
        initPhaserGame();
        initTabs();
        initToolbar();
        initWaveEditor();
        initTimelineEditor();
        initSandboxControls();
        startStatsLoop();
        setupTextarea();
    }

    function cacheElements() {
        els.btnRestart = document.getElementById('btn-restart');
        els.btnSkipBoss = document.getElementById('btn-skip-boss');
        els.btnBomb = document.getElementById('btn-bomb');
        els.chkGodmode = document.getElementById('chk-godmode');
        els.chkHitbox = document.getElementById('chk-hitbox');
        els.chkAutofire = document.getElementById('chk-autofire');
        els.statsDisplay = document.getElementById('stats-display');

        els.waveList = document.getElementById('wave-list');
        els.btnAddWave = document.getElementById('btn-add-wave');
        els.btnAddWait = document.getElementById('btn-add-wait');
        els.jsonEditor = document.getElementById('json-editor');
        els.btnApplyJson = document.getElementById('btn-apply-json');
        els.btnCopyJson = document.getElementById('btn-copy-json');
        els.btnDownloadJson = document.getElementById('btn-download-json');
        els.inputLoadJson = document.getElementById('input-load-json');
        els.btnResetJson = document.getElementById('btn-reset-json');
        els.jsonStatus = document.getElementById('json-status');

        els.chkSandbox = document.getElementById('chk-sandbox');
        els.sbEnemyType = document.getElementById('sb-enemy-type');
        els.sbShape = document.getElementById('sb-shape');
        els.sbColor = document.getElementById('sb-color');
        els.sbHp = document.getElementById('sb-hp');
        els.sbSpeed = document.getElementById('sb-speed');
        els.sbRadius = document.getElementById('sb-radius');

        // 隊列
        els.sbFormationType = document.getElementById('sb-formation-type');
        els.sbCount = document.getElementById('sb-count');
        els.sbSpacing = document.getElementById('sb-spacing');
        els.sbCenterX = document.getElementById('sb-center-x');
        els.sbCenterY = document.getElementById('sb-center-y');

        // 動き
        els.sbMovementType = document.getElementById('sb-movement-type');
        els.sbFromX = document.getElementById('sb-from-x');
        els.sbFromY = document.getElementById('sb-from-y');
        els.sbDuration = document.getElementById('sb-duration');
        els.sbInterval = document.getElementById('sb-interval');
        els.sbStayDuration = document.getElementById('sb-stay-duration');
        els.sbMoveSpeedX = document.getElementById('sb-move-speed-x');
        els.sbMoveSpeedY = document.getElementById('sb-move-speed-y');

        // 弾幕
        els.sbBulletPreset = document.getElementById('sb-bullet-preset');
        els.sbBulletType = document.getElementById('sb-bullet-type');
        els.sbBulletWays = document.getElementById('sb-bullet-ways');
        els.sbBulletSpread = document.getElementById('sb-bullet-spread');
        els.sbBulletSpeed = document.getElementById('sb-bullet-speed');
        els.sbBulletInterval = document.getElementById('sb-bullet-interval');
        els.sbBulletShape = document.getElementById('sb-bullet-shape');
        els.sbBulletColor = document.getElementById('sb-bullet-color');

        els.btnSpawnTest = document.getElementById('btn-spawn-test');
        els.btnClearEnemies = document.getElementById('btn-clear-enemies');
        els.btnExportCustom = document.getElementById('btn-export-custom');
        els.sandboxStatus = document.getElementById('sandbox-status');

        // タイムライン
        els.timelineList = document.getElementById('timeline-list');
        els.timelineStatus = document.getElementById('timeline-status');
        els.timelineStartTime = document.getElementById('tl-start-time');
        els.btnTlPlay = document.getElementById('btn-tl-play');
        els.btnTlAdd = document.getElementById('btn-tl-add');
        els.btnTlAddWait = document.getElementById('btn-tl-add-wait');
        els.btnTlReload = document.getElementById('btn-tl-reload');
    }

    function initPhaserGame() {
        const cfg = DanmakuEngine.CONFIG;
        const game = new Phaser.Game({
            type: Phaser.AUTO,
            width: cfg.WIDTH,
            height: cfg.HEIGHT,
            parent: 'game-container',
            backgroundColor: cfg.BACKGROUND_COLOR,
            scene: [DanmakuEngine.BootScene, DanmakuEngine.GameScene],
            scale: {
                mode: Phaser.Scale.FIT,
                autoCenter: Phaser.Scale.CENTER_BOTH
            }
        });

        game.onSceneReady = function (scene) {
            gameScene = scene;
            syncDebugOptions();
        };
    }

    function initTabs() {
        const buttons = document.querySelectorAll('.tab-btn');
        const contents = document.querySelectorAll('.tab-content');
        buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                buttons.forEach((b) => b.classList.remove('active'));
                contents.forEach((c) => c.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById(btn.dataset.tab).classList.add('active');

                if (btn.dataset.tab === 'tab-timeline') {
                    loadTimelineFromTextarea();
                }
            });
        });
    }

    function syncDebugOptions() {
        if (!gameScene) return;
        gameScene.setDebugOptions({
            godMode: els.chkGodmode.checked,
            showHitbox: els.chkHitbox.checked,
            autoFire: els.chkAutofire.checked
        });
    }

    function initToolbar() {
        els.btnRestart.addEventListener('click', () => {
            if (!gameScene) return;
            playCurrentConfig();
        });

        els.btnSkipBoss.addEventListener('click', () => {
            if (!gameScene) return;
            els.chkSandbox.checked = false;
            gameScene.setSandboxMode(false);
            gameScene.skipToBoss();
        });

        els.btnBomb.addEventListener('click', () => {
            if (gameScene) gameScene.useBomb();
        });

        [els.chkGodmode, els.chkHitbox, els.chkAutofire].forEach((chk) => {
            chk.addEventListener('change', syncDebugOptions);
        });
    }

    // ====== ヘルパー：フォーム部品作成 ======

    function createNumberField(labelText, value, attrs, onChange) {
        const label = document.createElement('label');
        label.textContent = labelText;
        const input = document.createElement('input');
        input.type = 'number';
        if (attrs) {
            Object.keys(attrs).forEach((k) => { input[k] = attrs[k]; });
        }
        input.value = value;
        input.addEventListener('change', () => onChange(Number(input.value) || 0));
        label.appendChild(input);
        return label;
    }

    function createSelectField(labelText, options, selectedValue, onChange) {
        const label = document.createElement('label');
        label.textContent = labelText;
        const select = document.createElement('select');
        options.forEach((optItem) => {
            const opt = document.createElement('option');
            opt.value = optItem.value;
            opt.textContent = optItem.label;
            if (optItem.value === selectedValue) opt.selected = true;
            select.appendChild(opt);
        });
        select.addEventListener('change', () => onChange(select.value));
        label.appendChild(select);
        return label;
    }

    // ====== タブ1：ウェーブビルダー & JSON ======

    function initWaveEditor() {
        currentWaves = currentWaves.map(normalizeTimelineEntry);
        currentEnemyOverrides = currentWaves.map(() => null);
        renderWaveList();
        syncJsonFromWaves();

        els.btnAddWave.addEventListener('click', () => {
            const lastTime = currentWaves.length > 0
                ? Number(currentWaves[currentWaves.length - 1].time) || 0
                : -7;
            currentWaves.push({
                time: lastTime + 7,
                enemyType: 'scout',
                formation: {
                    type: 'line',
                    center: { x: 200, y: 150 },
                    count: 5,
                    spacing: 60
                },
                movement: {
                    type: 'enter',
                    from: { x: 200, y: -50 },
                    duration: 1000,
                    interval: 150
                }
            });
            currentEnemyOverrides.push({});
            renderWaveList();
            syncJsonFromWaves();
        });

        els.btnAddWait.addEventListener('click', () => {
            const lastTime = currentWaves.length > 0
                ? Number(currentWaves[currentWaves.length - 1].time) || 0
                : -7;
            currentWaves.push({
                timelineType: 'event',
                type: 'wait',
                time: lastTime + 7,
                duration: 10000
            });
            currentEnemyOverrides.push(null);
            renderWaveList();
            syncJsonFromWaves();
        });

        els.btnApplyJson.addEventListener('click', () => applyJsonConfiguration());

        els.btnCopyJson.addEventListener('click', () => {
            navigator.clipboard.writeText(els.jsonEditor.value).then(() => {
                setStatus(els.jsonStatus, '✓ クリップボードにJSONをコピーしました', 'ok');
            }).catch(() => {
                els.jsonEditor.select();
                document.execCommand('copy');
                setStatus(els.jsonStatus, '✓ JSONをコピーしました', 'ok');
            });
        });

        els.btnDownloadJson.addEventListener('click', () => {
            const blob = new Blob([els.jsonEditor.value], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'stage1.json';
            a.click();
            URL.revokeObjectURL(url);
            setStatus(els.jsonStatus, '✓ stage1.json をダウンロードしました', 'ok');
        });

        els.inputLoadJson.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                els.jsonEditor.value = ev.target.result;
                els.btnApplyJson.click();
            };
            reader.readAsText(file);
            e.target.value = '';
        });

        els.btnResetJson.addEventListener('click', () => {
            currentWaves = DanmakuEngine.DEFAULT_STAGE_WAVES.map(normalizeTimelineEntry);
            currentEnemyOverrides = currentWaves.map(() => null);
            renderWaveList();
            syncJsonFromWaves();
            if (gameScene) playCurrentConfig();
            setStatus(els.jsonStatus, '✓ 初期ウェーブに戻しました', 'ok');
        });
    }

    function applyJsonConfiguration(startTime) {
        try {
            const parsed = JSON.parse(els.jsonEditor.value);
            if (Array.isArray(parsed)) {
                const imported = normalizeWaveList(parsed);
                currentWaves = imported.waves;
                currentEnemyOverrides = imported.enemyOverrides;
            } else if (isWaveEntry(parsed) || isDirectWaveEntry(parsed) || isEventEntry(parsed)) {
                currentWaves = [normalizeTimelineEntry(parsed)];
                currentEnemyOverrides = [
                    !isEventEntry(parsed) ? parsed.enemyOverride || null : null
                ];
            } else {
                throw new Error('ルート要素はウェーブ配列 [...]、ウェーブ設定 { wave, enemyOverride? }、旧形式ウェーブ、またはイベント { event } である必要があります');
            }
            renderWaveList();
            syncJsonFromWaves();
            if (gameScene) playCurrentConfig(startTime);
            setStatus(els.jsonStatus, `✓ ${currentWaves.length} 件のタイムライン項目を適用して再生しました`, 'ok');
            return true;
        } catch (err) {
            setStatus(els.jsonStatus, `✕ JSONエラー: ${err.message}`, 'err');
            return false;
        }
    }

    function isWaveEntry(value) {
        return value &&
            typeof value === 'object' &&
            value.wave &&
            typeof value.wave === 'object';
    }

    function isDirectWaveEntry(value) {
        return value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            !isWaveEntry(value) &&
            !isEventEntry(value) &&
            ['time', 'enemyType', 'formation', 'movement', 'pattern']
                .some((key) => Object.prototype.hasOwnProperty.call(value, key));
    }

    function isEventEntry(value) {
        return value &&
            typeof value === 'object' &&
            ((value.event && typeof value.event === 'object') || value.type === 'wait');
    }

    function unwrapWaveEntry(item) {
        if (!isWaveEntry(item)) return item;
        return Object.assign({}, item.wave, {
            comment: item.comment !== undefined ? item.comment : item.wave.comment
        });
    }

    function normalizeTimelineEntry(item) {
        if (!isEventEntry(item)) {
            return DanmakuEngine.normalizeWave(unwrapWaveEntry(item));
        }

        const event = item.event || item;
        if (event.type !== 'wait') {
            throw new Error(`未対応のイベントタイプ: ${event.type}`);
        }
        return {
            timelineType: 'event',
            type: 'wait',
            time: Number(event.time) || 0,
            duration: Math.max(0, Number(event.duration) || 0),
            comment: item.comment !== undefined ? item.comment : event.comment
        };
    }

    function normalizeWaveList(input) {
        const items = [];
        const append = (item) => {
            if (Array.isArray(item)) {
                item.forEach(append);
                return;
            }
            if (!item || typeof item !== 'object') {
                throw new Error('ウェーブ配列の要素はウェーブオブジェクトである必要があります');
            }
            items.push(item);
        };
        append(input);

        return {
            waves: items.map(normalizeTimelineEntry),
            enemyOverrides: items.map((item) => (
                item && !isEventEntry(item) ? item.enemyOverride || null : null
            ))
        };
    }

    function playCurrentConfig(startTime) {
        if (!gameScene) return;
        els.chkSandbox.checked = false;
        const wavesWithOverrides = currentWaves.map((wave, index) => {
            if (wave.timelineType === 'event') {
                const entry = {
                    event: {
                        type: wave.type,
                        time: wave.time,
                        duration: wave.duration
                    }
                };
                if (wave.comment !== undefined) entry.comment = wave.comment;
                return entry;
            }
            if (!currentEnemyOverrides[index] && wave.comment === undefined) return wave;
            const entry = { wave: wave };
            if (wave.comment !== undefined) entry.comment = wave.comment;
            if (currentEnemyOverrides[index]) {
                entry.enemyOverride = currentEnemyOverrides[index];
            }
            return entry;
        });
        gameScene.loadStageWaves(wavesWithOverrides, true, startTime);
    }

    function renderWaveList() {
        els.waveList.innerHTML = '';

        const enemyOptions = Object.keys(DanmakuEngine.ENEMY_PRESETS).map((k) => ({
            value: k,
            label: DanmakuEngine.ENEMY_PRESETS[k].label
        }));
        enemyOptions.push({ value: 'boss', label: 'ボス' });
        const bossOptions = Object.keys(DanmakuEngine.BOSS_PRESETS).map((id) => ({
            value: id,
            label: DanmakuEngine.BOSS_PRESETS[id].name
        }));
        const defaultBossId = DanmakuEngine.BOSS_PRESETS.stage1_mini_boss
            ? 'stage1_mini_boss'
            : bossOptions[0].value;
        const formationOptions = DanmakuEngine.FORMATION_TYPES.map((f) => ({
            value: f.key,
            label: f.label
        }));
        const movementOptions = DanmakuEngine.MOVEMENT_TYPES.map((m) => ({
            value: m.key,
            label: m.label
        }));

        currentWaves.forEach((wave, index) => {
            const card = document.createElement('div');
            card.className = 'wave-row';

            if (wave.timelineType === 'event') {
                const eventTag = document.createElement('div');
                eventTag.className = 'wave-group-tag';
                eventTag.textContent = `イベント (${wave.type})`;
                const eventRow = document.createElement('div');
                eventRow.className = 'wave-subrow header-row';
                eventRow.appendChild(createNumberField('時間(秒)', wave.time, { min: 0, step: 0.5 }, (v) => {
                    wave.time = v;
                    syncJsonFromWaves();
                }));
                eventRow.appendChild(createNumberField('待機時間ms (duration)', wave.duration, { min: 0, step: 100 }, (v) => {
                    wave.duration = Math.max(0, v);
                    syncJsonFromWaves();
                }));
                const delEventBtn = document.createElement('button');
                delEventBtn.className = 'btn-remove-wave';
                delEventBtn.textContent = '×';
                delEventBtn.title = 'このイベントを削除';
                delEventBtn.addEventListener('click', () => {
                    currentWaves.splice(index, 1);
                    currentEnemyOverrides.splice(index, 1);
                    renderWaveList();
                    syncJsonFromWaves();
                });
                eventRow.appendChild(delEventBtn);
                card.appendChild(eventTag);
                card.appendChild(eventRow);
                els.waveList.appendChild(card);
                return;
            }

            // 1行目：基本（時間・敵タイプ・削除）
            const headerRow = document.createElement('div');
            headerRow.className = 'wave-subrow header-row';

            headerRow.appendChild(createNumberField('時間(秒)', wave.time, { min: 0, step: 0.5 }, (v) => {
                wave.time = v;
                syncJsonFromWaves();
            }));

            headerRow.appendChild(createSelectField('敵タイプ (enemyType)', enemyOptions, wave.enemyType, (v) => {
                wave.enemyType = v;
                if (v === 'boss' && !wave.bossId) {
                    wave.bossId = defaultBossId;
                }
                renderWaveList();
                syncJsonFromWaves();
            }));
            if (wave.enemyType === 'boss') {
                wave.bossId = wave.bossId || defaultBossId;
                headerRow.appendChild(createSelectField('ボスID (bossId)', bossOptions, wave.bossId, (v) => {
                    wave.bossId = v;
                    syncJsonFromWaves();
                }));
            }

            const delBtn = document.createElement('button');
            delBtn.className = 'btn-remove-wave';
            delBtn.textContent = '×';
            delBtn.title = 'このウェーブを削除';
            delBtn.addEventListener('click', () => {
                currentWaves.splice(index, 1);
                currentEnemyOverrides.splice(index, 1);
                renderWaveList();
                syncJsonFromWaves();
            });
            headerRow.appendChild(delBtn);

            // 2行目：隊列 (formation)
            const fTag = document.createElement('div');
            fTag.className = 'wave-group-tag';
            fTag.textContent = '隊列 (formation)';

            const fRow = document.createElement('div');
            fRow.className = 'wave-subrow formation-row';
            fRow.appendChild(createSelectField('隊列', formationOptions, wave.formation.type, (v) => {
                wave.formation.type = v;
                renderWaveList();
                syncJsonFromWaves();
            }));
            fRow.appendChild(createNumberField('機数', wave.formation.count, { min: 1, max: 30 }, (v) => {
                wave.formation.count = Math.max(1, v);
                syncJsonFromWaves();
            }));
            const spacingField = createNumberField(
                wave.formation.type === 'train' ? '間隔 (trainでは未使用)' : '間隔',
                wave.formation.spacing,
                { min: 10, max: 250 },
                (v) => {
                    wave.formation.spacing = v;
                    syncJsonFromWaves();
                }
            );
            spacingField.querySelector('input').disabled = wave.formation.type === 'train';
            fRow.appendChild(spacingField);
            fRow.appendChild(createNumberField('中心X', wave.formation.center.x, { min: 0, max: 400 }, (v) => {
                wave.formation.center.x = v;
                syncJsonFromWaves();
            }));
            fRow.appendChild(createNumberField('中心Y', wave.formation.center.y, { min: 20, max: 500 }, (v) => {
                wave.formation.center.y = v;
                syncJsonFromWaves();
            }));

            const overridesTag = document.createElement('div');
            overridesTag.className = 'wave-group-tag';
            overridesTag.textContent = '隊列内の個別設定 (formation.overrides)';

            const overridesLabel = document.createElement('label');
            overridesLabel.textContent = 'インデックスごとの設定JSON';
            const overridesInput = document.createElement('textarea');
            overridesInput.rows = 3;
            overridesInput.value = wave.formation.overrides
                ? JSON.stringify(wave.formation.overrides, null, 2)
                : '';
            overridesInput.placeholder = '{\n  "2": { "hp": 30, "bulletPattern": "aimed_3way" }\n}';
            overridesInput.style.width = '100%';
            overridesInput.style.boxSizing = 'border-box';
            overridesInput.style.background = '#0d1117';
            overridesInput.style.border = '1px solid #30363d';
            overridesInput.style.borderRadius = '4px';
            overridesInput.style.color = '#e6edf3';
            overridesInput.style.padding = '6px';
            overridesInput.addEventListener('change', () => {
                try {
                    const value = overridesInput.value.trim();
                    const overrides = value ? JSON.parse(value) : null;
                    if (overrides !== null && (typeof overrides !== 'object' || Array.isArray(overrides))) {
                        throw new Error('個別設定はインデックスをキーにしたJSONオブジェクトで指定してください');
                    }
                    if (overrides) {
                        Object.keys(overrides).forEach((key) => {
                            if (!/^(0|[1-9]\d*)$/.test(key) && !Number.isSafeInteger(Number(key)) && !["odd", "even"].includes(key) &&
                                !DanmakuEngine.isRuleString(key)) {
                                throw new Error(`個別設定のキー "${key}" は0始まりのインデックス、またはodd, evenで指定してください`);
                            }
                            const config = overrides[key];
                            if (!config || typeof config !== 'object' || Array.isArray(config)) {
                                throw new Error(`個別設定 "${key}" は敵設定のJSONオブジェクトで指定してください`);
                            }
                        });
                        wave.formation.overrides = overrides;
                    } else {
                        delete wave.formation.overrides;
                    }
                    syncJsonFromWaves();
                    setStatus(els.jsonStatus, '✓ 隊列内の個別設定を更新しました', 'ok');
                } catch (err) {
                    setStatus(els.jsonStatus, `✕ 個別設定JSONエラー: ${err.message}`, 'err');
                }
            });
            overridesLabel.appendChild(overridesInput);

            // 3行目：敵の動き (movement)
            const mTag = document.createElement('div');
            mTag.className = 'wave-group-tag';
            mTag.textContent = '敵の動き (movement)';

            const mRow = document.createElement('div');
            mRow.className = 'wave-subrow movement-row';
            mRow.appendChild(createSelectField('動き', movementOptions, wave.movement.type, (v) => {
                wave.movement.type = v;
                syncJsonFromWaves();
            }));
            mRow.appendChild(createNumberField('開始X', wave.movement.from.x, { min: -100, max: 500 }, (v) => {
                wave.movement.from.x = v;
                syncJsonFromWaves();
            }));
            mRow.appendChild(createNumberField('開始Y', wave.movement.from.y, { min: -120, max: 400 }, (v) => {
                wave.movement.from.y = v;
                syncJsonFromWaves();
            }));
            mRow.appendChild(createNumberField('入場ms', wave.movement.duration, { min: 100, max: 5000, step: 50 }, (v) => {
                wave.movement.duration = Math.max(100, v);
                syncJsonFromWaves();
            }));
            mRow.appendChild(createNumberField('間隔ms', wave.movement.interval, { min: 0, max: 2000, step: 10 }, (v) => {
                wave.movement.interval = Math.max(0, v);
                syncJsonFromWaves();
            }));
            mRow.appendChild(createNumberField(
                '滞在時間ms',
                wave.movement.stayDuration !== undefined ? wave.movement.stayDuration : 4500,
                { min: 0, max: 15000, step: 100 },
                (v) => {
                    wave.movement.stayDuration = Math.max(0, v);
                    syncJsonFromWaves();
                }
            ));
            mRow.appendChild(createNumberField('X速度 px/s・角速度 deg/s', wave.movement.moveSpeedX || 0, { min: -500, max: 500 }, (v) => {
                wave.movement.moveSpeedX = v;
                syncJsonFromWaves();
            }));
            mRow.appendChild(createNumberField('Y速度 px/s', wave.movement.moveSpeedY || 0, { min: -500, max: 500 }, (v) => {
                wave.movement.moveSpeedY = v;
                syncJsonFromWaves();
            }));

            let slimeTag = null;
            let slimeRow = null;
            if (wave.enemyType === 'slime') {
                const slimePreset = DanmakuEngine.ENEMY_PRESETS.slime;
                slimeTag = document.createElement('div');
                slimeTag.className = 'wave-group-tag';
                slimeTag.textContent = 'スライム設定';

                slimeRow = document.createElement('div');
                slimeRow.className = 'wave-subrow movement-row';
                slimeRow.appendChild(createNumberField(
                    '分裂回数 (splitCount)',
                    wave.splitCount !== undefined ? wave.splitCount : slimePreset.splitCount,
                    { min: 0, step: 1 },
                    (v) => {
                        wave.splitCount = Math.max(0, Math.floor(v));
                        syncJsonFromWaves();
                    }
                ));
                slimeRow.appendChild(createNumberField(
                    '着地後ジャンプ間隔 ms (jumpIntervalMs)',
                    wave.jumpIntervalMs !== undefined ? wave.jumpIntervalMs : slimePreset.jumpIntervalMs,
                    { min: 0, step: 50 },
                    (v) => {
                        wave.jumpIntervalMs = Math.max(0, v);
                        syncJsonFromWaves();
                    }
                ));
            }

            card.appendChild(headerRow);
            if (wave.enemyType !== 'boss') {
                card.appendChild(fTag);
                card.appendChild(fRow);
                card.appendChild(overridesTag);
                card.appendChild(overridesLabel);
                card.appendChild(mTag);
                card.appendChild(mRow);
                if (slimeTag && slimeRow) {
                    card.appendChild(slimeTag);
                    card.appendChild(slimeRow);
                }
            }
            els.waveList.appendChild(card);
        });
    }

    function syncJsonFromWaves() {
        const cleanWaves = currentWaves.map((w, index) => {
            if (w.timelineType === 'event') {
                const entry = {
                    event: {
                        type: w.type,
                        time: w.time,
                        duration: w.duration
                    }
                };
                if (w.comment !== undefined) entry.comment = w.comment;
                return entry;
            }

            const out = {
                time: w.time,
                enemyType: w.enemyType,
                formation: w.formation,
                movement: w.movement
            };
            if (w.enemyType === 'boss' && w.bossId) out.bossId = w.bossId;
            if (w.bulletPattern) out.bulletPattern = w.bulletPattern;
            if (w.hp !== undefined) out.hp = w.hp;
            if (w.speed !== undefined) out.speed = w.speed;
            if (w.enemyType === 'slime') {
                if (w.splitCount !== undefined) out.splitCount = w.splitCount;
                if (w.jumpIntervalMs !== undefined) out.jumpIntervalMs = w.jumpIntervalMs;
            }
            if (currentEnemyOverrides[index] || w.comment !== undefined) {
                const entry = { wave: out };
                if (w.comment !== undefined) entry.comment = w.comment;
                if (currentEnemyOverrides[index]) {
                    entry.enemyOverride = currentEnemyOverrides[index];
                }
                const overrideKeys = Object.keys(currentEnemyOverrides);
                if(!entry.enemyOverride){
                    overrideKeys.forEach(k => {
                        if(DanmakuEngine.matchIndexRule(k, index)){
                            entry.enemyOverride = currentEnemyOverrides[k];
                        }
                    });
                }
                if(!entry.enemyOverride){
                    if(index % 2 == 0){
                        entry.enemyOverride = currentEnemyOverrides["even"];
                    }
                    else{
                        entry.enemyOverride = currentEnemyOverrides["odd"];
                    }
                }
                return entry;
            }
            return out;
        });
        els.jsonEditor.value = JSON.stringify(cleanWaves, null, 2);
    }

    // ====== タブ2：タイムラインGUIエディタ ======

    let dragSrcIndex = null;

    function initTimelineEditor() {
        els.timelineList.addEventListener('dragover', (e) => {
            if (dragSrcIndex === null) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            clearDragOverClasses();
            const target = getTimelineDropTarget(e.clientX, e.clientY);
            if (target.card) {
                target.card.classList.add(`drag-over-${target.side}`);
            } else {
                els.timelineList.classList.add('drag-over-end');
            }
        });

        els.timelineList.addEventListener('drop', (e) => {
            if (dragSrcIndex === null) return;
            e.preventDefault();
            const target = getTimelineDropTarget(e.clientX, e.clientY);
            clearDragOverClasses();
            if (moveWaveToTimelinePosition(target.index, target.preserveTime, e.clientY)) {
                setStatus(els.timelineStatus, '✓ ドロップ位置に合わせて順序と時間を調整しました', 'ok');
            }
        });

        els.btnTlPlay.addEventListener('click', () => {
            const startTime = Math.max(0, Number(els.timelineStartTime.value) || 0);
            if (applyJsonConfiguration(startTime)) {
                setStatus(els.timelineStatus, `✓ ${startTime}秒からタイムラインを再生します`, 'ok');
            } else {
                setStatus(els.timelineStatus, '✕ JSONを適用できませんでした', 'err');
            }
        });

        els.btnTlReload.addEventListener('click', () => {
            loadTimelineFromTextarea();
        });

        els.btnTlAdd.addEventListener('click', () => {
            const lastTime = currentWaves.length > 0
                ? Number(currentWaves[currentWaves.length - 1].time) || 0
                : -7;
            currentWaves.push(DanmakuEngine.normalizeWave({
                time: lastTime + 7,
                enemyType: 'scout',
                formation: { type: 'line', center: { x: 200, y: 150 }, count: 5, spacing: 60 },
                movement: { type: 'enter', from: { x: 200, y: -50 }, duration: 1000, interval: 150 }
            }));
            currentEnemyOverrides.push(null);
            sortAndSyncAll();
            renderTimeline();
            setStatus(els.timelineStatus, '✓ ウェーブを追加しました', 'ok');
        });

        els.btnTlAddWait.addEventListener('click', () => {
            const lastTime = currentWaves.length > 0
                ? Number(currentWaves[currentWaves.length - 1].time) || 0
                : -7;
            currentWaves.push({
                timelineType: 'event',
                type: 'wait',
                time: lastTime + 7,
                duration: 10000
            });
            currentEnemyOverrides.push(null);
            sortAndSyncAll();
            renderTimeline();
            setStatus(els.timelineStatus, '✓ waitイベントを追加しました', 'ok');
        });
    }

    function sortAndSyncAll() {
        const paired = currentWaves.map((w, i) => ({
            wave: w,
            override: currentEnemyOverrides[i] || null
        }));
        paired.sort((a, b) => (Number(a.wave.time) || 0) - (Number(b.wave.time) || 0));
        currentWaves = paired.map((p) => p.wave);
        currentEnemyOverrides = paired.map((p) => p.override);
        renderWaveList();
        syncJsonFromWaves();
    }

    function loadTimelineFromTextarea() {
        try {
            const parsed = JSON.parse(els.jsonEditor.value);
            if (!Array.isArray(parsed)) {
                throw new Error('ルート要素は配列 [...] である必要があります');
            }
            const paired = parsed.map((item) => {
                return {
                    wave: normalizeTimelineEntry(item),
                    override: item && !isEventEntry(item)
                        ? item.enemyOverride || null
                        : null
                };
            });
            paired.sort((a, b) => (Number(a.wave.time) || 0) - (Number(b.wave.time) || 0));
            currentWaves = paired.map((p) => p.wave);
            currentEnemyOverrides = paired.map((p) => p.override);
            renderWaveList();
            syncJsonFromWaves();
            renderTimeline();
            setStatus(els.timelineStatus, `✓ JSONから ${currentWaves.length} 件の項目をtime順に読み込みました`, 'ok');
        } catch (err) {
            els.timelineList.innerHTML = '';
            setStatus(els.timelineStatus, `✕ JSONエラー: ${err.message}`, 'err');
        }
    }

    function renderTimeline() {
        els.timelineList.innerHTML = '';
        if (currentWaves.length === 0) {
            els.timelineList.innerHTML = '<div class="timeline-hint">項目がありません。「+ 追加」またはJSONから追加してください。</div>';
            return;
        }

        const presets = DanmakuEngine.ENEMY_PRESETS;
        let currentRow = null;
        let currentRowCards = null;
        let previousTime = null;
        let cardsInRow = 0;

        currentWaves.forEach((wave, index) => {
            const waveTime = Number(wave.time) || 0;
            if (!currentRow || waveTime !== previousTime || cardsInRow === 5) {
                currentRow = document.createElement('div');
                currentRow.className = 'timeline-row';
                els.timelineList.appendChild(currentRow);
                const rowTimeControl = document.createElement('label');
                rowTimeControl.className = 'tl-row-time';
                rowTimeControl.textContent = '行時間';
                const rowTimeInput = document.createElement('input');
                rowTimeInput.type = 'number';
                rowTimeInput.min = '0';
                rowTimeInput.step = 'any';
                rowTimeInput.value = waveTime;
                const rowElement = currentRow;
                rowTimeInput.addEventListener('keydown', (e) => e.stopPropagation());
                rowTimeInput.addEventListener('mousedown', (e) => e.stopPropagation());
                rowTimeInput.addEventListener('change', () => {
                    const newTime = Math.max(0, Number(rowTimeInput.value) || 0);
                    rowElement.querySelectorAll('.timeline-card').forEach((rowCard) => {
                        const rowIndex = Number(rowCard.dataset.index);
                        currentWaves[rowIndex].time = newTime;
                    });
                    sortAndSyncAll();
                    renderTimeline();
                });
                const rowTimeUnit = document.createElement('span');
                rowTimeUnit.textContent = 's';
                rowTimeControl.appendChild(rowTimeInput);
                rowTimeControl.appendChild(rowTimeUnit);
                currentRow.appendChild(rowTimeControl);

                currentRowCards = document.createElement('div');
                currentRowCards.className = 'timeline-row-cards';
                currentRow.appendChild(currentRowCards);
                previousTime = waveTime;
                cardsInRow = 0;
            }

            const card = document.createElement('div');
            card.className = 'timeline-card';
            card.draggable = true;
            card.dataset.index = String(index);

            card.addEventListener('dragstart', (e) => {
                dragSrcIndex = index;
                card.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(index));
            });

            card.addEventListener('dragend', () => {
                dragSrcIndex = null;
                card.classList.remove('dragging');
                clearDragOverClasses();
            });

            // ハンドル
            const handle = document.createElement('div');
            handle.className = 'tl-handle';
            handle.textContent = '⋮⋮';
            handle.title = 'ドラッグして移動';

            // 時刻入力
            const timeBox = document.createElement('div');
            timeBox.className = 'tl-time-box';
            const timeInput = document.createElement('input');
            timeInput.type = 'number';
            timeInput.className = 'tl-time-input';
            timeInput.min = '0';
            timeInput.step = 'any';
            timeInput.value = wave.time;
            timeInput.addEventListener('keydown', (e) => e.stopPropagation());
            timeInput.addEventListener('mousedown', (e) => e.stopPropagation());
            timeInput.addEventListener('change', () => {
                wave.time = Math.max(0, Number(timeInput.value) || 0);
                sortAndSyncAll();
                renderTimeline();
            });
            const unit = document.createElement('span');
            unit.className = 'tl-time-unit';
            unit.textContent = 's';
            timeBox.appendChild(timeInput);
            timeBox.appendChild(unit);

            // 情報表示
            const info = document.createElement('div');
            info.className = 'tl-info';

            const isWaitEvent = wave.timelineType === 'event';
            const preset = presets[wave.enemyType] || {};
            const bossPreset = wave.enemyType === 'boss'
                ? DanmakuEngine.BOSS_PRESETS[wave.bossId]
                : null;
            const override = currentEnemyOverrides[index];
            const dotColor = isWaitEvent
                ? '#ffb300'
                : (override && override.color) ||
                    preset.color ||
                    (bossPreset && bossPreset.color) ||
                    '#66bb6a';
            const enemyLabel = isWaitEvent
                ? '待機イベント (wait)'
                : preset.label || (bossPreset && bossPreset.name) || wave.enemyType;

            const titleRow = document.createElement('div');
            titleRow.className = 'tl-title-row';
            const dot = document.createElement('span');
            dot.className = 'tl-color-dot';
            dot.style.backgroundColor = dotColor;
            const titleText = document.createElement('span');
            titleText.textContent = `${enemyLabel}${override ? ' [Custom]' : ''}`;
            titleRow.appendChild(dot);
            titleRow.appendChild(titleText);

            const badges = document.createElement('div');
            badges.className = 'tl-badges';
            if (isWaitEvent) {
                const waitBadge = document.createElement('span');
                waitBadge.className = 'tl-badge';
                waitBadge.textContent = `待機: ${wave.duration}ms`;
                badges.appendChild(waitBadge);
            } else {
                const bFormation = document.createElement('span');
                bFormation.className = 'tl-badge';
                bFormation.textContent = `隊列: ${wave.formation.type} ×${wave.formation.count}`;
                const bMovement = document.createElement('span');
                bMovement.className = 'tl-badge';
                bMovement.textContent = `動き: ${wave.movement.type}`;
                badges.appendChild(bFormation);
                badges.appendChild(bMovement);
            }

            info.appendChild(titleRow);
            info.appendChild(badges);

            // 削除ボタン
            const delBtn = document.createElement('button');
            delBtn.className = 'btn-remove-wave';
            delBtn.textContent = '×';
            delBtn.title = isWaitEvent ? 'このイベントを削除' : 'このウェーブを削除';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                currentWaves.splice(index, 1);
                currentEnemyOverrides.splice(index, 1);
                renderWaveList();
                syncJsonFromWaves();
                renderTimeline();
            });

            card.appendChild(handle);
            card.appendChild(timeBox);
            card.appendChild(info);
            card.appendChild(delBtn);
            currentRowCards.appendChild(card);
            cardsInRow++;
        });
    }

    function getTimelineDropTarget(clientX, clientY) {
        const cards = Array.from(els.timelineList.querySelectorAll('.timeline-card'))
            .filter((card) => Number(card.dataset.index) !== dragSrcIndex);
        if (cards.length === 0) {
            return { index: 0, card: null, side: 'top', preserveTime: null };
        }

        const firstCard = cards[0];
        const lastCard = cards[cards.length - 1];
        const firstRect = firstCard.getBoundingClientRect();
        const lastRect = lastCard.getBoundingClientRect();
        if (clientY < firstRect.top) {
            return getTimelineEdgeTarget(firstCard, 'top');
        }
        if (clientY > lastRect.bottom) {
            return getTimelineEdgeTarget(lastCard, 'bottom');
        }

        let nearestCard = cards[0];
        let nearestDistance = Infinity;
        cards.forEach((card) => {
            const rect = card.getBoundingClientRect();
            const dx = (clientX - (rect.left + rect.width / 2)) / rect.width;
            const dy = (clientY - (rect.top + rect.height / 2)) / rect.height;
            const distance = dx * dx + dy * dy;
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestCard = card;
            }
        });

        const targetIndex = Number(nearestCard.dataset.index);
        const targetWave = currentWaves[targetIndex];
        const rect = nearestCard.getBoundingClientRect();
        const rowRect = nearestCard.parentElement.getBoundingClientRect();
        const isWithinRow = clientY >= rowRect.top && clientY <= rowRect.bottom;
        const isBefore = isWithinRow
            ? clientX < rect.left + rect.width / 2
            : clientY < rect.top + rect.height / 2;
        return {
            index: targetIndex + (isBefore ? 0 : 1),
            card: nearestCard,
            side: isWithinRow
                ? (isBefore ? 'left' : 'right')
                : (isBefore ? 'top' : 'bottom'),
            preserveTime: isWithinRow ? Number(targetWave.time) : null
        };
    }

    function getTimelineEdgeTarget(card, side) {
        const targetIndex = Number(card.dataset.index);
        return {
            index: targetIndex + (side === 'bottom' ? 1 : 0),
            card: card,
            side: side,
            preserveTime: null
        };
    }

    function moveWaveToTimelinePosition(insertionIndex, preserveTime, dropY) {
        const paired = currentWaves.map((wave, index) => ({
            wave: wave,
            override: currentEnemyOverrides[index] || null,
            originalIndex: index
        }));
        const [moved] = paired.splice(dragSrcIndex, 1);
        if (dragSrcIndex < insertionIndex) insertionIndex--;
        insertionIndex = Math.max(0, Math.min(insertionIndex, paired.length));

        const newTime = getTimeForTimelineInsertion(
            paired,
            insertionIndex,
            moved.wave.time,
            dropY,
            preserveTime
        );
        if (insertionIndex === dragSrcIndex && newTime === moved.wave.time) return false;
        moved.wave.time = newTime;
        paired.splice(insertionIndex, 0, moved);

        currentWaves = paired.map((item) => item.wave);
        currentEnemyOverrides = paired.map((item) => item.override);
        renderWaveList();
        syncJsonFromWaves();
        renderTimeline();
        return true;
    }

    function getTimeForTimelineInsertion(waves, index, fallbackTime, dropY, preserveTime) {
        const previous = index > 0 ? waves[index - 1] : null;
        const next = index < waves.length ? waves[index] : null;
        const previousTime = previous ? Number(previous.wave.time) : null;
        const nextTime = next ? Number(next.wave.time) : null;
        if (previousTime !== null && nextTime !== null) {
            if (previousTime === nextTime) return previousTime;

            const previousCard = els.timelineList.querySelector(
                `.timeline-card[data-index="${previous.originalIndex}"]`
            );
            const nextCard = els.timelineList.querySelector(
                `.timeline-card[data-index="${next.originalIndex}"]`
            );
            if (previousCard && nextCard) {
                const previousRect = previousCard.getBoundingClientRect();
                const nextRect = nextCard.getBoundingClientRect();
                const previousY = previousRect.top + previousRect.height / 2;
                const nextY = nextRect.top + nextRect.height / 2;
                const ratio = Math.max(0, Math.min(1, (dropY - previousY) / (nextY - previousY)));
                return previousTime + (nextTime - previousTime) * ratio;
            }
            return (previousTime + nextTime) / 2;
        }
        if (previousTime !== null) {
            return preserveTime === previousTime ? previousTime : previousTime + 1;
        }
        if (nextTime !== null) {
            return preserveTime === nextTime ? nextTime : Math.max(0, nextTime - 1);
        }
        return Number(fallbackTime) || 0;
    }

    function clearDragOverClasses() {
        els.timelineList.querySelectorAll('.timeline-card').forEach((c) => {
            c.classList.remove('drag-over-top', 'drag-over-bottom', 'drag-over-left', 'drag-over-right');
        });
        els.timelineList.classList.remove('drag-over-end');
    }

    // ====== タブ3：敵・弾幕サンドボックス ======

    function initSandboxControls() {
        const enemies = DanmakuEngine.ENEMY_PRESETS;
        Object.keys(enemies).forEach((key) => {
            const opt = document.createElement('option');
            opt.value = key;
            opt.textContent = enemies[key].label;
            els.sbEnemyType.appendChild(opt);
        });

        DanmakuEngine.FORMATION_TYPES.forEach((f) => {
            const opt = document.createElement('option');
            opt.value = f.key;
            opt.textContent = f.label;
            els.sbFormationType.appendChild(opt);
        });
        const updateSandboxSpacing = () => {
            els.sbSpacing.disabled = els.sbFormationType.value === 'train';
        };
        els.sbFormationType.addEventListener('change', updateSandboxSpacing);
        updateSandboxSpacing();

        DanmakuEngine.MOVEMENT_TYPES.forEach((m) => {
            const opt = document.createElement('option');
            opt.value = m.key;
            opt.textContent = m.label;
            els.sbMovementType.appendChild(opt);
        });

        const bullets = DanmakuEngine.BULLET_PATTERNS;
        Object.keys(bullets).forEach((key) => {
            const opt = document.createElement('option');
            opt.value = key;
            opt.textContent = bullets[key].label;
            els.sbBulletPreset.appendChild(opt);
        });

        els.sbEnemyType.addEventListener('change', applyEnemyPresetToForm);
        els.sbBulletPreset.addEventListener('change', applyBulletPresetToForm);

        applyEnemyPresetToForm();

        els.chkSandbox.addEventListener('change', () => {
            if (gameScene) {
                gameScene.setSandboxMode(els.chkSandbox.checked);
            }
        });

        els.btnSpawnTest.addEventListener('click', () => {
            if (!gameScene) return;
            if (!els.chkSandbox.checked) {
                els.chkSandbox.checked = true;
                gameScene.setSandboxMode(true);
            }

            const { waveCfg, customOverride } = buildSandboxConfigs();
            gameScene.spawnTestWave(waveCfg, customOverride);
            setStatus(els.sandboxStatus, '✓ 隊列・動き・弾幕テストを召喚しました', 'ok');
        });

        els.btnClearEnemies.addEventListener('click', () => {
            if (!gameScene) return;
            gameScene.enemies = [];
            gameScene.waveManager.pendingSpawns = [];
            gameScene.bulletManager.clearEnemyBullets();
            setStatus(els.sandboxStatus, '✓ 画面の敵と敵弾を消去しました', 'ok');
        });

        els.btnExportCustom.addEventListener('click', () => {
            const { waveCfg, customOverride } = buildSandboxConfigs();
            const exportObj = {
                wave: waveCfg,
                enemyOverride: customOverride
            };
            const jsonStr = JSON.stringify(exportObj, null, 2);
            navigator.clipboard.writeText(jsonStr).then(() => {
                setStatus(els.sandboxStatus, '✓ 隊列・動き・敵設定JSONをコピーしました', 'ok');
            });
        });
    }

    function applyEnemyPresetToForm() {
        const preset = DanmakuEngine.ENEMY_PRESETS[els.sbEnemyType.value];
        if (!preset) return;
        els.sbShape.value = preset.shape;
        els.sbColor.value = preset.color;
        els.sbHp.value = preset.hp;
        els.sbSpeed.value = preset.speed;
        els.sbRadius.value = preset.radius;
        if (preset.bulletPattern && DanmakuEngine.BULLET_PATTERNS[preset.bulletPattern]) {
            els.sbBulletPreset.value = preset.bulletPattern;
            applyBulletPresetToForm();
        }
    }

    function applyBulletPresetToForm() {
        const pat = DanmakuEngine.BULLET_PATTERNS[els.sbBulletPreset.value];
        if (!pat) return;
        els.sbBulletType.value = pat.type || 'aimed';
        els.sbBulletWays.value = pat.ways || 1;
        els.sbBulletSpread.value = pat.spreadDeg || 30;
        els.sbBulletSpeed.value = pat.speed || 180;
        els.sbBulletInterval.value = pat.intervalMs || 1200;
        els.sbBulletShape.value = pat.bulletShape || 'circle';
        els.sbBulletColor.value = (DanmakuEngine.BULLET_COLOR_HEX
            && DanmakuEngine.BULLET_COLOR_HEX[pat.bulletColor])
            || pat.bulletColor
            || '#ff5252';
    }

    function buildSandboxConfigs() {
        const customBulletPattern = {
            type: els.sbBulletType.value,
            ways: Number(els.sbBulletWays.value) || 1,
            spreadDeg: Number(els.sbBulletSpread.value) || 0,
            speed: Number(els.sbBulletSpeed.value) || 180,
            intervalMs: Number(els.sbBulletInterval.value) || 1200,
            bulletShape: els.sbBulletShape.value,
            bulletColor: els.sbBulletColor.value,
            bulletRadius: 5,
            angularStepDeg: 18
        };

        const waveCfg = {
            time: 0,
            enemyType: els.sbEnemyType.value,
            formation: {
                type: els.sbFormationType.value,
                center: {
                    x: Number(els.sbCenterX.value) || 200,
                    y: Number(els.sbCenterY.value) || 150
                },
                count: Math.max(1, Number(els.sbCount.value) || 1),
                spacing: Number(els.sbSpacing.value) || 60
            },
            movement: {
                type: els.sbMovementType.value,
                from: {
                    x: Number(els.sbFromX.value) || 200,
                    y: Number(els.sbFromY.value) || -50
                },
                duration: Math.max(100, Number(els.sbDuration.value) || 1000),
                interval: Math.max(0, Number(els.sbInterval.value) || 150),
                stayDuration: Math.max(0, DanmakuEngine.toNumberOrDefault(els.sbStayDuration.value, 4500)),
                moveSpeedX: Number(els.sbMoveSpeedX.value) || 0,
                moveSpeedY: Number(els.sbMoveSpeedY.value) || 0
            }
        };

        const customOverride = {
            shape: els.sbShape.value,
            color: els.sbColor.value,
            hp: Number(els.sbHp.value) || 3,
            speed: Number(els.sbSpeed.value) || 130,
            radius: Number(els.sbRadius.value) || 16,
            bulletPattern: customBulletPattern
        };

        return { waveCfg, customOverride };
    }

    function setStatus(el, msg, type) {
        el.textContent = msg;
        el.className = 'status-msg ' + (type || '');
    }

    function startStatsLoop() {
        setInterval(() => {
            if (!gameScene) return;
            const s = gameScene.getDebugStats();
            els.statsDisplay.textContent = `FPS: ${s.fps} | 敵: ${s.enemies} | 弾: ${s.enemyBullets}`;
        }, 250);
    }

    function setupTextarea() {
        document.addEventListener('keydown', (e) => {
            if (e.target.matches('textarea')) {
                e.stopPropagation();
            }
        });
    }

    window.addEventListener('DOMContentLoaded', init);
})(window);
