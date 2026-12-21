(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage1_boss = class Stage1Boss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, preset);

            this.attackList = [
                // Phase1のデータ
                {
                    aimed: {
                        elapsedMs: 0,
                        counter: 0,
                        interval: 100,
                        enemyX: 0,
                        enemyY: 0,
                        playerX: 0,
                        playerY: 0
                    },
                    common: {
                        elapsedMs: 0,
                        interval: 1200,
                        isFirst: true
                    }
                },
                // Phase2のデータ
                {
                    curtain: {
                        elapsedMs: 0,
                        counter: 0,
                        interval: 100,
                        speed: 200,
                        startX: 200,
                        startY: 150,
                        bulletList: [],
                        dir: 1
                    },
                    spread: {
                        elapsedMs: 0,
                        counter: 5,
                        interval: 125,
                        enemyX: 0,
                        enemyY: 0,
                    },
                    common: {
                        elapsedMs: 0,
                        interval: 1200,
                        isFirst: true,
                        counter: 0
                    }
                },
                // Phase3
                {
                    random: {
                        spawnX: 0,
                        deltaX: 50,
                        dir: 1,
                        elapsedMs: 0,
                        interval: 100,
                        isFirst: true,
                        bulletList: []
                    },
                    common: {
                        counter: 0,
                        elapsedMs: 0,
                        interval: 1200,
                        isFirst: true,
                    }
                }
            ];
            this.state = "stay";
            this.stayDuration = 3;
        }

        onPhaseChanged(prePhaseIndex, nextPhaseIndex) {

            // Phase2
            if (nextPhaseIndex == 1) {
                this._setNextRandomPos();
            }
            else if (nextPhaseIndex == 2) {
                this.state = "move";
                this.setMoveData({
                    pattern: "move_target_pos",
                    targetX: DanmakuEngine.CONFIG.WIDTH / 2,
                    targetY: 150,
                    startX: this.x,
                    startY: this.y,
                    duration: 1
                });
            }
        }

        move(dtSec, bulletManager, playerPos) {
            super.move(dtSec);

            // フェーズ2
            if (this.currentPhaseIndex == 1) {
                if (this.state == "stay") {
                    this.stayDuration -= dtSec;

                    if (this.stayDuration <= 0) {
                        this._setNextRandomPos();
                    }
                }
                else if (this.state == "move") {
                    if (this.moveData.isEnd) {
                        this.state = "stay";
                        this.stayDuration = 1;
                    }
                }
            }
            else if (this.currentPhaseIndex == 2) {
                if (this.moveData.isEnd) {
                    this.setMoveData({
                        pattern: "move_horizontal",
                        speed: 120,
                        dir: 1
                    });
                }
            }
        }

        _setNextRandomPos() {
            const target = this._getOtherSideRandomPos();
            this.setMoveData({
                pattern: "move_target_pos",
                targetX: target.x,
                targetY: target.y,
                startX: this.x,
                startY: this.y,
                duration: 1
            });
            this.state = "move";
        }

        updatePhase(dtMs, bulletManager, playerPos) {
            const dtSec = dtMs / 1000;
            const phaseUpdates = [
                this._updatePhaseOne,
                this._updatePhaseTwo,
                this._updatePhaseThree,
                this._updatePhaseFour
            ];
            const update = phaseUpdates[this.currentPhaseIndex];
            if (!update) {
                throw new Error(`Stage1Boss has no behavior for phase ${this.currentPhaseIndex}.`);
            }

            const moveSpeeds = [95, 130, 155, 180];
            this.changeSpeed(moveSpeeds[this.currentPhaseIndex]);
            this.move(dtSec);
            update.call(this, dtMs, bulletManager, playerPos);
        }

        _updatePhaseOne(dtMs, bulletManager, playerPos) {
            const attackData = this.attackList[0];

            attackData.common.elapsedMs += dtMs;
            attackData.aimed.elapsedMs += dtMs;

            if (attackData.common.isFirst || attackData.common.elapsedMs >= attackData.common.interval) {
                attackData.common.elapsedMs = 0;
                attackData.common.isFirst = false;
                attackData.aimed.counter = 5;
                attackData.aimed.elapsedMs = attackData.aimed.interval;
                attackData.aimed.enemyX = this.x;
                attackData.aimed.enemyY = this.y;
                attackData.aimed.playerX = playerPos.x;
                attackData.aimed.playerY = playerPos.y;
            }
            if (attackData.aimed.elapsedMs >= attackData.aimed.interval && attackData.aimed.counter > 0) {
                bulletManager.firePattern(
                    attackData.aimed.enemyX,
                    attackData.aimed.enemyY + 12,
                    {
                        "type": "aimed",
                        "ways": 3,
                        "spreadDeg": 60,
                        "speed": 220,
                        "bulletShape": "circle",
                        "bulletColor": "#ff5252",
                        "bulletRadius": 5
                    },
                    { x: attackData.aimed.playerX, y: attackData.aimed.playerY },
                );

                attackData.aimed.elapsedMs = 0;
                attackData.aimed.counter--;
            }
        }

        _updatePhaseTwo(dtMs, bulletManager, playerPos) {
            const attackData = this.attackList[1],
                common = attackData.common,
                curtain = attackData.curtain,
                spread = attackData.spread,
                width = DanmakuEngine.CONFIG.WIDTH;

            common.elapsedMs += dtMs;
            curtain.elapsedMs += dtMs;
            curtain.startX += 100 * (dtMs / 1000) * curtain.dir;
            if (curtain.startX < 0 || curtain.startX > width) curtain.dir *= -1;
            curtain.startX = Math.max(0, Math.min(curtain.startX, width));
            spread.elapsedMs += dtMs;

            if (common.isFirst || common.elapsedMs >= common.interval) {
                common.elapsedMs = 0;
                common.isFirst = false;
                common.counter = ++common.counter % 2;
                curtain.counter = 10;
                curtain.elapsedMs = curtain.interval;
                curtain.bulletList = [];
                if (common.counter == 1) {
                    spread.counter = 5;
                    spread.enemyX = this.x;
                    spread.enemyY = this.y;
                    spread.elapsedMs = spread.interval;
                }
            }
            if (curtain.elapsedMs >= curtain.interval && curtain.counter > 0) {
                const bullet = bulletManager.spawnEnemyBullet(
                    curtain.startX,
                    curtain.startY,
                    0,
                    0,
                    {
                        shape: "diamond",
                        color: "#29b6f6",
                        radius: 5
                    }
                );

                curtain.bulletList.push(bullet);
                curtain.elapsedMs = 0;
                curtain.counter--;

                if (curtain.counter == 0) {
                    curtain.bulletList.forEach(b => b.vy = curtain.speed);
                }
            }
            if (spread.elapsedMs >= spread.interval && spread.counter > 0) {
                bulletManager.firePattern(
                    spread.enemyX,
                    spread.enemyY + 12,
                    {
                        "type": "spread",
                        "ways": 12,
                        "spreadDeg": 360,
                        "speed": 220,
                        "bulletRadius": 5
                    }
                );
                spread.elapsedMs = 0;
                spread.counter--;
            }
        }

        _updatePhaseThree(dtMs, bulletManager, playerPos) {
            const attackData = this.attackList[2];
            const random = attackData.random;
            const common = attackData.common;

            random.elapsedMs += dtMs;
            common.elapsedMs += dtMs;

            if (common.isFirst || common.elapsedMs >= common.interval) {
                common.elapsedMs = 0;
                common.counter = ++common.counter % 2;
                common.isFirst = false;
                random.dir = common.counter == 1 ? 1 : -1;
                random.spawnX = random.dir == 1 ? 0 : DanmakuEngine.CONFIG.WIDTH;
                random.counter = 9999;
                random.elapsedMs = random.interval;

                random.bulletList.forEach(b => {
                    const speed = 100;
                    const angle = Math.random() * Math.PI * 2;
                    const vx = Math.cos(angle) * speed;
                    const vy = Math.sin(angle) * speed;

                    b.vx = vx;
                    b.vy = vy;
                });

                random.bulletList = [];
            }
            if (random.elapsedMs >= random.interval && random.counter > 0 &&
                (random.dir == 1 && random.spawnX < DanmakuEngine.CONFIG.WIDTH ||
                    random.dir == -1 && random.spawnX > 0)
            ) {
                this._fireBulletPhaseThree(bulletManager);

                random.spawnX += random.deltaX * random.dir;
                random.elapsedMs = 0;
                random.counter--;
            }
        }

        _fireBulletPhaseThree(bulletManager) {
            const colors = [
                "#FF5252", // レッド
                "#FF9800", // オレンジ
                "#FFEB3B", // イエロー
                "#4CAF50", // グリーン
                "#00BCD4", // シアン
                "#2196F3", // ブルー
                "#9C27B0", // パープル
                "#E91E63"  // ピンク
            ];
            const random = this.attackList[2].random;

            for (let i = 0; i < 5; i++) {
                const xRnd = -30 + Math.random() * 60;
                const yRnd = -30 + Math.random() * 60;
                const color = colors[Math.floor(Math.random() * colors.length)];
                const bullet = bulletManager.spawnEnemyBullet(
                        random.spawnX + xRnd,
                        150 + yRnd,
                        0,
                        0,
                        {
                            color: color,
                            radius: 8,
                            shape: "circle"
                        }
                    );

                random.bulletList.push(bullet);
            }
        }

        _updatePhaseFour(dtMs, bulletManager, playerPos) {
            this._firePattern('spiral', 'spiral_stream', 100, dtMs, bulletManager, playerPos);
            this._firePattern('aimed', 'aimed_3way', 700, dtMs, bulletManager, playerPos);
            this._firePattern('burst', 'random_burst', 900, dtMs, bulletManager, playerPos);
        }
    };
})(window);
