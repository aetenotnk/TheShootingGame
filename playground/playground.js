(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine;
    let gameScene = null;
    let currentWaves = JSON.parse(JSON.stringify(DanmakuEngine.DEFAULT_STAGE_WAVES));

    // DOM要素
    const els = {};

    function init() {
        cacheElements();
        initPhaserGame();
        initTabs();
        initToolbar();
        initWaveEditor();
        initSandboxControls();
        startStatsLoop();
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
        els.jsonEditor = document.getElementById('json-editor');
        els.btnApplyJson = document.getElementById('btn-apply-json');
        els.btnCopyJson = document.getElementById('btn-copy-json');
        els.btnDownloadJson = document.getElementById('btn-download-json');
        els.inputLoadJson = document.getElementById('input-load-json');
        els.btnResetJson = document.getElementById('btn-reset-json');
        els.jsonStatus = document.getElementById('json-status');

        els.chkSandbox = document.getElementById('chk-sandbox');
        els.sbEnemyType = document.getElementById('sb-enemy-type');
        els.sbSpawnPattern = document.getElementById('sb-spawn-pattern');
        els.sbCount = document.getElementById('sb-count');
        els.sbShape = document.getElementById('sb-shape');
        els.sbColor = document.getElementById('sb-color');
        els.sbHp = document.getElementById('sb-hp');
        els.sbSpeed = document.getElementById('sb-speed');
        els.sbRadius = document.getElementById('sb-radius');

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
    }

    function initPhaserGame() {
        const cfg = DanmakuEngine.CONFIG;
        const game = new Phaser.Game({
            type: Phaser.AUTO,
            width: cfg.WIDTH,
            height: cfg.HEIGHT,
            parent: 'game-container',
            backgroundColor: cfg.BACKGROUND_COLOR,
            scene: [DanmakuEngine.GameScene]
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
            els.chkSandbox.checked = false;
            gameScene.loadStageWaves(currentWaves, true);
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

    // ====== タブ1：ウェーブビルダー & JSON ======

    function initWaveEditor() {
        renderWaveList();
        syncJsonFromWaves();

        els.btnAddWave.addEventListener('click', () => {
            const lastTime = currentWaves.length > 0
                ? Number(currentWaves[currentWaves.length - 1].time) || 0
                : -7;
            currentWaves.push({
                time: lastTime + 7,
                pattern: 'formation_v',
                count: 4,
                enemyType: 'scout'
            });
            renderWaveList();
            syncJsonFromWaves();
        });

        els.btnApplyJson.addEventListener('click', () => {
            try {
                const parsed = JSON.parse(els.jsonEditor.value);
                if (!Array.isArray(parsed)) {
                    throw new Error('ルート要素は配列 [...] である必要があります');
                }
                currentWaves = parsed;
                renderWaveList();
                els.chkSandbox.checked = false;
                if (gameScene) {
                    gameScene.loadStageWaves(currentWaves, true);
                }
                setStatus(els.jsonStatus, `✓ ${currentWaves.length} ウェーブを適用して再生しました`, 'ok');
            } catch (err) {
                setStatus(els.jsonStatus, `✕ JSONエラー: ${err.message}`, 'err');
            }
        });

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
            currentWaves = JSON.parse(JSON.stringify(DanmakuEngine.DEFAULT_STAGE_WAVES));
            renderWaveList();
            syncJsonFromWaves();
            if (gameScene) {
                els.chkSandbox.checked = false;
                gameScene.loadStageWaves(currentWaves, true);
            }
            setStatus(els.jsonStatus, '✓ 初期ウェーブに戻しました', 'ok');
        });
    }

    function renderWaveList() {
        els.waveList.innerHTML = '';
        const patterns = DanmakuEngine.SPAWN_PATTERNS;
        const enemies = DanmakuEngine.ENEMY_PRESETS;

        currentWaves.forEach((wave, index) => {
            const row = document.createElement('div');
            row.className = 'wave-row';

            // time
            const timeLabel = document.createElement('label');
            timeLabel.textContent = '時間(秒)';
            const timeInput = document.createElement('input');
            timeInput.type = 'number';
            timeInput.min = '0';
            timeInput.step = '0.5';
            timeInput.value = wave.time !== undefined ? wave.time : 0;
            timeInput.addEventListener('change', () => {
                wave.time = Number(timeInput.value) || 0;
                syncJsonFromWaves();
            });
            timeLabel.appendChild(timeInput);

            // pattern
            const patLabel = document.createElement('label');
            patLabel.textContent = '出現パターン';
            const patSelect = document.createElement('select');
            patterns.forEach((p) => {
                const opt = document.createElement('option');
                opt.value = p.key;
                opt.textContent = p.label;
                if (wave.pattern === p.key) opt.selected = true;
                patSelect.appendChild(opt);
            });
            patSelect.addEventListener('change', () => {
                wave.pattern = patSelect.value;
                syncJsonFromWaves();
            });
            patLabel.appendChild(patSelect);

            // count
            const cntLabel = document.createElement('label');
            cntLabel.textContent = '機数';
            const cntInput = document.createElement('input');
            cntInput.type = 'number';
            cntInput.min = '1';
            cntInput.max = '30';
            cntInput.value = wave.count !== undefined ? wave.count : 1;
            cntInput.addEventListener('change', () => {
                wave.count = Math.max(1, Number(cntInput.value) || 1);
                syncJsonFromWaves();
            });
            cntLabel.appendChild(cntInput);

            // enemyType
            const enemyLabel = document.createElement('label');
            enemyLabel.textContent = '敵タイプ';
            const enemySelect = document.createElement('select');
            const autoOpt = document.createElement('option');
            autoOpt.value = '';
            autoOpt.textContent = '(自動)';
            enemySelect.appendChild(autoOpt);
            Object.keys(enemies).forEach((key) => {
                const opt = document.createElement('option');
                opt.value = key;
                opt.textContent = enemies[key].label;
                if (wave.enemyType === key) opt.selected = true;
                enemySelect.appendChild(opt);
            });
            enemySelect.addEventListener('change', () => {
                if (enemySelect.value) {
                    wave.enemyType = enemySelect.value;
                } else {
                    delete wave.enemyType;
                }
                syncJsonFromWaves();
            });
            enemyLabel.appendChild(enemySelect);

            // remove button
            const delBtn = document.createElement('button');
            delBtn.className = 'btn-remove-wave';
            delBtn.textContent = '×';
            delBtn.title = 'このウェーブを削除';
            delBtn.addEventListener('click', () => {
                currentWaves.splice(index, 1);
                renderWaveList();
                syncJsonFromWaves();
            });

            row.appendChild(timeLabel);
            row.appendChild(patLabel);
            row.appendChild(cntLabel);
            row.appendChild(enemyLabel);
            row.appendChild(delBtn);
            els.waveList.appendChild(row);
        });
    }

    function syncJsonFromWaves() {
        els.jsonEditor.value = JSON.stringify(currentWaves, null, 2);
    }

    // ====== タブ2：敵・弾幕サンドボックス ======

    function initSandboxControls() {
        const enemies = DanmakuEngine.ENEMY_PRESETS;
        Object.keys(enemies).forEach((key) => {
            const opt = document.createElement('option');
            opt.value = key;
            opt.textContent = enemies[key].label;
            els.sbEnemyType.appendChild(opt);
        });

        DanmakuEngine.SPAWN_PATTERNS.forEach((p) => {
            const opt = document.createElement('option');
            opt.value = p.key;
            opt.textContent = p.label;
            els.sbSpawnPattern.appendChild(opt);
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
            setStatus(els.sandboxStatus, '✓ テスト敵を召喚しました', 'ok');
        });

        els.btnClearEnemies.addEventListener('click', () => {
            if (!gameScene) return;
            gameScene.enemies = [];
            gameScene.waveManager.pendingSpawns = [];
            gameScene.bulletManager.clearEnemyBullets();
            setStatus(els.sandboxStatus, '✓ 画面の敵と敵弾を消去しました', 'ok');
        });

        els.btnExportCustom.addEventListener('click', () => {
            const { customOverride } = buildSandboxConfigs();
            const jsonStr = JSON.stringify(customOverride, null, 2);
            navigator.clipboard.writeText(jsonStr).then(() => {
                setStatus(els.sandboxStatus, '✓ カスタム敵＆弾幕JSONをコピーしました', 'ok');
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
        els.sbBulletColor.value = pat.bulletColor || '#ff5252';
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
            pattern: els.sbSpawnPattern.value,
            count: Number(els.sbCount.value) || 1,
            enemyType: els.sbEnemyType.value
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

    window.addEventListener('DOMContentLoaded', init);
})(window);
