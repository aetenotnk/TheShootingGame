(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * 本番用・試作用共通のメインシューティングシーン
     */
    DanmakuEngine.GameScene = class GameScene extends DanmakuEngine.BaseScene {
        constructor() {
            super({ key: 'GameScene' });
        }

        create() {
            const cfg = DanmakuEngine.CONFIG;
            this.width = cfg.WIDTH;
            this.height = cfg.HEIGHT;

            // 状態管理
            this.gameState = 'playing'; // 'playing' | 'boss_warning' | 'boss' | 'clear' | 'gameover'
            this.score = 0;
            this.grazeCount = 0;
            this.warningTimerMs = 0;
            this.enemies = [];
            this.waveBosses = [];
            this.particles = [];
            this.boss = null;

            // 背景スターフィールド
            this._initStars();

            // 描画レイヤー
            this.bgGraphics = this.add.graphics().setDepth(0);
            this.enemyGraphics = this.add.graphics().setDepth(20);
            this.particleGraphics = this.add.graphics().setDepth(35);

            // コアシステム初期化
            this.bulletManager = new DanmakuEngine.BulletManager(this);
            this.player = new DanmakuEngine.Player(this, this.bulletManager);
            this.waveManager = new DanmakuEngine.WaveManager(this);
            this.waveManager.loadWaves(DanmakuEngine.DEFAULT_STAGE_WAVES);

            // HUD作成
            this._createHUD();

            // Playground（または外部UI）への通知コールバック
            if (typeof this.game.onSceneReady === 'function') {
                this.game.onSceneReady(this);
            }
        }

        _initStars() {
            this.stars = [];
            for (let i = 0; i < 65; i++) {
                this.stars.push({
                    x: Math.random() * this.width,
                    y: Math.random() * this.height,
                    speed: 35 + Math.random() * 110,
                    size: 1 + Math.random() * 1.8,
                    alpha: 0.25 + Math.random() * 0.65
                });
            }
        }

        _createHUD() {
            const style = {
                fontFamily: 'monospace',
                fontSize: '13px',
                color: '#e0f7fa',
                stroke: '#000000',
                strokeThickness: 3
            };

            this.hudText = this.add.text(10, 8, '', style).setDepth(100);
            this.waveText = this.add.text(this.width - 10, 8, '', style).setOrigin(1, 0).setDepth(100);

            // ボスHPバー
            this.bossBarBg = this.add.graphics().setDepth(95).setVisible(false);
            this.bossBarFill = this.add.graphics().setDepth(96).setVisible(false);
            this.bossNameText = this.add.text(this.width / 2, 30, '', {
                fontFamily: 'monospace',
                fontSize: '12px',
                color: '#ff8a80',
                stroke: '#000000',
                strokeThickness: 3
            }).setOrigin(0.5, 0).setDepth(100).setVisible(false);

            // 中央オーバーレイメッセージ
            this.centerText = this.add.text(this.width / 2, this.height / 2 - 20, '', {
                fontFamily: 'monospace',
                fontSize: '26px',
                fontStyle: 'bold',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 5,
                align: 'center'
            }).setOrigin(0.5).setDepth(110).setVisible(false);

            this.subCenterText = this.add.text(this.width / 2, this.height / 2 + 28, '', {
                fontFamily: 'monospace',
                fontSize: '14px',
                color: '#b2ebf2',
                stroke: '#000000',
                strokeThickness: 3,
                align: 'center'
            }).setOrigin(0.5).setDepth(110).setVisible(false);

            // リトライ用クリック/タップ
            this.input.on('pointerdown', () => {
                if (this.gameState === 'clear' || this.gameState === 'gameover') {
                    this.restartStage();
                }
            });
        }

        update(time, delta) {
            const dtMs = Math.min(delta, 50); // タブ切り替え時の飛び防止
            const dtSec = dtMs / 1000;

            this._updateStars(dtSec);
            this._updateParticles(dtMs);

            if (this.gameState === 'clear' || this.gameState === 'gameover') {
                this.bulletManager.update(dtSec);
                this._updateHUD();
                return;
            }

            // 自機更新
            this.player.update(dtMs);
            if (!this.player.alive) {
                this._triggerGameOver();
                return;
            }

            // ステージ進行管理
            if (this.gameState === 'playing') {
                this.waveManager.update(dtMs);
                if (
                    !this.waveManager.sandboxMode &&
                    this.waveManager.allWavesTriggered &&
                    this.enemies.length === 0 &&
                    this.waveBosses.length === 0
                ) {
                    this._startBossWarning();
                }
            } else if (this.gameState === 'boss_warning') {
                this.warningTimerMs -= dtMs;
                const blink = Math.floor(this.warningTimerMs / 140) % 2 === 0;
                this.centerText.setVisible(blink);
                if (this.warningTimerMs <= 0) {
                    this.centerText.setVisible(false);
                    this._spawnBoss();
                }
            } else if (this.gameState === 'boss' && this.boss) {
                this.boss.update(dtMs, this.bulletManager, this.player);
            }

            for (let i = this.waveBosses.length - 1; i >= 0; i--) {
                const boss = this.waveBosses[i];
                boss.update(dtMs, this.bulletManager, this.player);
                if (!boss.active) {
                    this.waveBosses.splice(i, 1);
                }
            }

            // 雑魚敵更新
            this.enemyGraphics.clear();
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const enemy = this.enemies[i];
                enemy.update(dtMs, this.bulletManager, this.player);
                if (!enemy.active) {
                    enemy.destroy();
                    this.enemies.splice(i, 1);
                } else {
                    enemy.render(this.enemyGraphics);
                }
            }

            if (this.boss && this.boss.active) {
                this.boss.render(this.enemyGraphics);
            }
            for (let i = 0; i < this.waveBosses.length; i++) {
                this.waveBosses[i].render(this.enemyGraphics);
            }

            // 弾幕更新＆描画
            this.bulletManager.update(dtSec);

            // 当たり判定
            this._checkCollisions();

            // HUD更新
            this._updateHUD();
        }

        _updateStars(dtSec) {
            const g = this.bgGraphics;
            g.clear();
            for (let i = 0; i < this.stars.length; i++) {
                const s = this.stars[i];
                s.y += s.speed * dtSec;
                if (s.y > this.height) {
                    s.y = -4;
                    s.x = Math.random() * this.width;
                }
                g.fillStyle(0x90caf9, s.alpha);
                g.fillCircle(s.x, s.y, s.size);
            }
        }

        _spawnParticles(x, y, colorHex, count) {
            const color = DanmakuEngine.ShapeRenderer.parseColor(colorHex, 0xffffff);
            const n = count || 10;
            for (let i = 0; i < n; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 50 + Math.random() * 170;
                this.particles.push({
                    x: x,
                    y: y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    lifeMs: 280 + Math.random() * 220,
                    maxLifeMs: 500,
                    size: 2 + Math.random() * 3,
                    color: color
                });
            }
        }

        _updateParticles(dtMs) {
            const g = this.particleGraphics;
            g.clear();
            const dtSec = dtMs / 1000;
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.lifeMs -= dtMs;
                if (p.lifeMs <= 0) {
                    this.particles.splice(i, 1);
                    continue;
                }
                p.x += p.vx * dtSec;
                p.y += p.vy * dtSec;
                const alpha = Phaser.Math.Clamp(p.lifeMs / p.maxLifeMs, 0, 1);
                g.fillStyle(p.color, alpha);
                g.fillCircle(p.x, p.y, p.size * alpha);
            }
        }

        _checkCollisions() {
            const pBullets = this.bulletManager.playerBullets;
            const eBullets = this.bulletManager.enemyBullets;
            const px = this.player.x;
            const py = this.player.y;
            const pHitR = this.player.hitboxRadius;
            const pGrazeR = this.player.grazeRadius;

            // 1. 自機弾 vs 雑魚敵 & ボス
            for (let i = 0; i < pBullets.length; i++) {
                const b = pBullets[i];
                if (!b.active) continue;

                let hit = false;
                for (let j = this.enemies.length - 1; j >= 0; j--) {
                    const e = this.enemies[j];
                    if (!e.active) continue;
                    const dx = b.x - e.x;
                    const dy = b.y - e.y;
                    const r = e.radius + b.radius;
                    if (dx * dx + dy * dy <= r * r) {
                        b.active = false;
                        hit = true;
                        const killed = e.takeDamage(b.damage);
                        this.createHitEffect(b.x, b.y, b.angle, 1.0, b.color);
                        if (killed) {
                            this.score += e.score;
                            this.createPopExplosion(e.x, e.y, 0.8);
                            this._spawnEnemySplits(e);
                            e.onDead(this, this.bulletManager);
                            e.destroy();
                            this.enemies.splice(j, 1);
                        }
                        break;
                    }
                }

                if (!hit) {
                    for (let j = this.waveBosses.length - 1; j >= 0; j--) {
                        const boss = this.waveBosses[j];
                        if (!boss.active) continue;
                        const dx = b.x - boss.x;
                        const dy = b.y - boss.y;
                        const r = boss.radius + b.radius;
                        if (dx * dx + dy * dy <= r * r) {
                            b.active = false;
                            hit = true;
                            const defeated = boss.takeDamage(b.damage);
                            this.score += 10;
                            this.createHitEffect(b.x, b.y, b.angle, 1.0, b.color);
                            if (defeated) {
                                this.createPopExplosion(boss.x, boss.y, 1.4, true);
                                boss.destroy();
                                this._onWaveBossDefeated(j);
                            }
                            break;
                        }
                    }
                }

                if (!hit && this.boss && this.boss.active) {
                    const dx = b.x - this.boss.x;
                    const dy = b.y - this.boss.y;
                    const r = this.boss.radius + b.radius;
                    if (dx * dx + dy * dy <= r * r) {
                        b.active = false;
                        const defeated = this.boss.takeDamage(b.damage);
                        this.score += 10;
                        this.createHitEffect(b.x, b.y, b.angle, 1.0, b.color);
                        if (defeated) {
                            this._onBossDefeated();
                        }
                    }
                }
            }

            // 2. 敵弾 vs 自機
            for (let i = 0; i < eBullets.length; i++) {
                const b = eBullets[i];
                if (!b.active || b.delayMs > 0) continue;
                const dx = b.x - px;
                const dy = b.y - py;
                const distSq = dx * dx + dy * dy;
                const hitR = pHitR + b.radius * 0.65;
                const hit = b.shape === 'rectangle'
                    ? this._circleIntersectsRectangle(b, px, py, pHitR)
                    : distSq <= hitR * hitR;

                if (hit) {
                    b.active = false;
                    if (this.player.takeDamage()) {
                        this._spawnParticles(px, py, '#ff5252', 16);
                        this.bulletManager.clearEnemyBullets();
                    }
                    break;
                } else if (
                    !b.grazed &&
                    (b.shape === 'rectangle'
                        ? this._circleIntersectsRectangle(b, px, py, pGrazeR)
                        : distSq <= (pGrazeR + b.radius) * (pGrazeR + b.radius))
                ) {
                    b.grazed = true;
                    this.grazeCount++;
                    this.score += 20;
                    this.createParticle(px, py, 0xFFFFFF);
                }
            }

            // 3. 敵本体 vs 自機
            let hitByBody = false;
            for (let j = 0; j < this.enemies.length; j++) {
                const e = this.enemies[j];
                if (!e.active) continue;
                const dx = e.x - px;
                const dy = e.y - py;
                const r = pHitR + e.radius * 0.75;
                if (dx * dx + dy * dy <= r * r) {
                    hitByBody = true;
                    if (this.player.takeDamage()) {
                        this._spawnParticles(px, py, '#ff5252', 16);
                        this.bulletManager.clearEnemyBullets();
                    }
                    break;
                }
            }
            if (!hitByBody) {
                for (let j = 0; j < this.waveBosses.length; j++) {
                    const boss = this.waveBosses[j];
                    if (!boss.active) continue;
                    const dx = boss.x - px;
                    const dy = boss.y - py;
                    const r = pHitR + boss.radius * 0.75;
                    if (dx * dx + dy * dy <= r * r) {
                        if (this.player.takeDamage()) {
                            this._spawnParticles(px, py, '#ff5252', 16);
                            this.bulletManager.clearEnemyBullets();
                        }
                        break;
                    }
                }
            }
        }

        _circleIntersectsRectangle(rectangle, x, y, radius) {
            const dx = x - rectangle.x;
            const dy = y - rectangle.y;
            const cos = Math.cos(rectangle.angle);
            const sin = Math.sin(rectangle.angle);
            const localX = dx * cos + dy * sin;
            const localY = -dx * sin + dy * cos;
            const closestX = Math.max(-rectangle.width / 2, Math.min(localX, rectangle.width / 2));
            const closestY = Math.max(-rectangle.height / 2, Math.min(localY, rectangle.height / 2));
            const distanceX = localX - closestX;
            const distanceY = localY - closestY;

            return distanceX * distanceX + distanceY * distanceY <= radius * radius;
        }

        useBomb() {
            if (this.gameState === 'clear' || this.gameState === 'gameover') return;
            if (this.player.bombs <= 0) return;

            this.player.bombs -= 1;
            this.player.invincibleTimer = Math.max(this.player.invincibleTimer, 1500);
            this.bulletManager.clearEnemyBullets();
            this._spawnParticles(this.player.x, this.player.y, '#4fc3f7', 24);

            // 画面内の敵にもダメージ
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const e = this.enemies[i];
                if (e.takeDamage(DanmakuEngine.CONFIG.BOMB_DAMAGE.ENEMY)) {
                    this.score += e.score;
                    this._spawnParticles(e.x, e.y, e.color, 10);
                    this._spawnEnemySplits(e);
                    e.onDead(this, this.bulletManager);
                    e.destroy();
                    this.enemies.splice(i, 1);
                }
            }
            for (let i = this.waveBosses.length - 1; i >= 0; i--) {
                const boss = this.waveBosses[i];
                if (boss.takeDamage(DanmakuEngine.CONFIG.BOMB_DAMAGE.BOSS)) {
                    this._onWaveBossDefeated(i);
                }
            }
            if (this.boss && this.boss.active) {
                if (this.boss.takeDamage(DanmakuEngine.CONFIG.BOMB_DAMAGE.BOSS)) {
                    this._onBossDefeated();
                }
            }
        }

        _startBossWarning() {
            this.gameState = 'boss_warning';
            this.warningTimerMs = DanmakuEngine.CONFIG.STAGE.BOSS_WARNING_DELAY_MS;
            this.centerText.setText('WARNING!!\nBOSS APPROACHING').setColor('#ff5252').setVisible(true);
            this.subCenterText.setVisible(false);
        }

        _spawnBoss() {
            this.gameState = 'boss';
            const bossId = 'stage3_mini_boss';
            this.boss = this._createBossInstance(bossId);
            this.bossBarBg.setVisible(true);
            this.bossBarFill.setVisible(true);
            this.bossNameText.setText(this.boss.name).setVisible(true);
        }

        _createBossInstance(bossId) {
            const preset = DanmakuEngine.BOSS_PRESETS[bossId];
            if (!preset) {
                throw new Error(`Unknown boss preset "${bossId}".`);
            }
            const BossClass = DanmakuEngine.BOSS_CLASSES[preset.id];
            if (!BossClass) {
                throw new Error(`No boss class registered for "${preset.id}".`);
            }
            return new BossClass(this, preset);
        }

        spawnBossFromWave(bossId) {
            const boss = this._createBossInstance(bossId);
            this.waveBosses.push(boss);
            return boss;
        }

        _onWaveBossDefeated(index) {
            const boss = this.waveBosses[index];
            this.waveBosses.splice(index, 1);
            this.score += boss.score;
            this.bulletManager.clearEnemyBullets();
            this._spawnParticles(boss.x, boss.y, '#ff9100', 45);
            this._spawnParticles(boss.x, boss.y, '#ffffff', 25);
        }

        _onBossDefeated() {
            const bx = this.boss.x;
            const by = this.boss.y;
            this.score += this.boss.score;
            this.bossBarBg.setVisible(false);
            this.bossBarFill.setVisible(false);
            this.bossNameText.setVisible(false);
            this.bulletManager.clearEnemyBullets();
            this._spawnParticles(bx, by, '#ff9100', 45);
            this._spawnParticles(bx, by, '#ffffff', 25);

            this.gameState = 'clear';
            this.centerText.setText('STAGE CLEAR!').setColor('#69f0ae').setVisible(true);
            this.subCenterText.setText(`SCORE: ${this.score}\nClick / Tap to Retry`).setVisible(true);
        }

        _triggerGameOver() {
            this.gameState = 'gameover';
            this.centerText.setText('GAME OVER').setColor('#ff5252').setVisible(true);
            this.subCenterText.setText(`SCORE: ${this.score}\nClick / Tap to Retry`).setVisible(true);
        }

        _updateHUD() {
            const hearts = '♥'.repeat(this.player.hp) + '♡'.repeat(Math.max(0, this.player.maxHp - this.player.hp));
            const bombs = '★'.repeat(this.player.bombs);
            this.hudText.setText(`SCORE ${this.score}\nHP ${hearts}  BOMB ${bombs}`);

            if (this.waveManager.sandboxMode) {
                this.waveText.setText('SANDBOX MODE');
            } else {
                const total = this.waveManager.waves.length;
                const cur = Math.min(this.waveManager.nextWaveIndex, total);
                this.waveText.setText(`TIME ${this.waveManager.elapsedSec.toFixed(1)}s\nWAVE ${cur}/${total}`);
            }

            const displayedBoss = this.boss || this.waveBosses[0];
            if (displayedBoss && displayedBoss.active) {
                this.bossBarBg.setVisible(true);
                this.bossBarFill.setVisible(true);
                const barW = this.width - 40;
                const barH = 8;
                const ratio = Phaser.Math.Clamp(displayedBoss.hp / displayedBoss.maxHp, 0, 1);

                this.bossBarBg.clear();
                this.bossBarBg.fillStyle(0x263238, 0.85);
                this.bossBarBg.fillRect(20, 48, barW, barH);

                this.bossBarFill.clear();
                this.bossBarFill.fillStyle(0xff1744, 1);
                this.bossBarFill.fillRect(20, 48, barW * ratio, barH);
                this.bossNameText.setText(displayedBoss.name).setVisible(true);
            } else {
                this.bossBarBg.setVisible(false);
                this.bossBarFill.setVisible(false);
                this.bossNameText.setVisible(false);
            }
        }

        _spawnEnemySplits(enemy) {
            if (typeof enemy.createSplitConfigs !== 'function') return;

            const splitConfigs = enemy.createSplitConfigs();
            for (let i = 0; i < splitConfigs.length; i++) {
                this.spawnEnemyFromConfig(splitConfigs[i]);
            }
        }

        // ====== 外部 / Playground 連携API ======

        spawnEnemyFromConfig(config) {
            const isCrow = config.movement && config.movement.type === 'crow';
            const EnemyClass = config.enemyType === 'slime'
                ? DanmakuEngine.EnemySlime
                : (isCrow ? DanmakuEngine.EnemyCrow : DanmakuEngine.Enemy);
            if (!EnemyClass) {
                const enemyName = config.enemyType === 'slime'
                    ? 'EnemySlime'
                    : (isCrow ? 'EnemyCrow' : 'Enemy');
                throw new Error(`${enemyName} class is not loaded.`);
            }
            const enemy = new EnemyClass(this, config);
            this.enemies.push(enemy);
            return enemy;
        }

        loadStageWaves(wavesArray, startImmediately, startTime) {
            this.waveManager.sandboxMode = false;
            this.waveManager.loadWaves(wavesArray);
            if (startImmediately) {
                this.restartStage(false);
                if (startTime !== undefined) {
                    this.waveManager.seekTo(startTime);
                }
            }
        }

        restartStage(keepSandbox) {
            this._clearEnemies();
            this.particles = [];
            this.score = 0;
            this.grazeCount = 0;
            this.bulletManager.clearAll();
            this.player.reset();
            this.waveManager.reset();
            if (!keepSandbox) {
                this.waveManager.sandboxMode = false;
            }

            this.gameState = 'playing';
            this.bossBarBg.setVisible(false);
            this.bossBarFill.setVisible(false);
            this.bossNameText.setVisible(false);
            this.centerText.setVisible(false);
            this.subCenterText.setVisible(false);
        }

        setSandboxMode(enabled) {
            this.waveManager.sandboxMode = !!enabled;
            if (enabled) {
                this.gameState = 'playing';
                this.centerText.setVisible(false);
                this.subCenterText.setVisible(false);
            }
        }

        spawnTestWave(waveConfig, customEnemyOverride) {
            this.waveManager.queueWave(waveConfig, customEnemyOverride);
        }

        skipToBoss() {
            this._clearEnemies();
            this.waveManager.pendingSpawns = [];
            this.bulletManager.clearEnemyBullets();
            this._startBossWarning();
        }

        _clearEnemies() {
            for (let i = 0; i < this.enemies.length; i++) {
                this.enemies[i].destroy();
            }
            this.waveBosses.forEach(b => b.destroy());
            if(this.boss){
                this.boss.destroy();
            }

            this.enemies = [];
            this.waveBosses = [];
            this.boss = null;
        }

        setDebugOptions(opts) {
            if (opts.godMode !== undefined) this.player.godMode = !!opts.godMode;
            if (opts.showHitbox !== undefined) this.player.showHitboxAlways = !!opts.showHitbox;
            if (opts.autoFire !== undefined) this.player.autoFire = !!opts.autoFire;
        }

        getDebugStats() {
            const counts = this.bulletManager.getActiveCounts();
            return {
                state: this.gameState,
                elapsedSec: this.waveManager.elapsedSec,
                enemies: this.enemies.length + this.waveBosses.length + (this.boss ? 1 : 0),
                playerBullets: counts.player,
                enemyBullets: counts.enemy,
                fps: Math.round(this.game.loop.actualFps || 0),
                sandboxMode: this.waveManager.sandboxMode
            };
        }
    };
})(window);
