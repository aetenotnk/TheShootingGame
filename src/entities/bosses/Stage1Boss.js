(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage1_boss = class Stage1Boss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, {...preset, image: "mouse_boss"});

            this.attackList = [
                // Phase1のデータ
                {
                    aimed: {
                        counter: 0,
                        enemyX: 0,
                        enemyY: 0,
                        playerX: 0,
                        playerY: 0
                    }
                },
                // Phase2のデータ
                {
                    curtain: {
                        counter: 0,
                        speed: 200,
                        startX: 200,
                        startY: 150,
                        bulletList: [],
                        dir: 1
                    },
                    spread: {
                        counter: 5,
                        enemyX: 0,
                        enemyY: 0,
                    },
                    common: {
                        counter: 0
                    }
                },
                // Phase3
                {
                    random: {
                        spawnX: 0,
                        deltaX: 50,
                        dir: 1,
                        bulletList: []
                    },
                    common: {
                        counter: 0
                    }
                },
                // Phase4
                {
                    random: {
                        spawnX: 0,
                        deltaX: 50,
                        dir: 1,
                        bulletList: []
                    },
                    spread: {
                        counter: 5,
                        enemyX: 0,
                        enemyY: 0,
                    },
                    common: {
                        counter: 0
                    }
                }
            ];
            const BossTimer = DanmakuEngine.BossTimer;
            if (typeof BossTimer !== 'function') {
                throw new Error('BossTimer must be loaded before Stage1Boss.');
            }
            this.phaseTimers = [
                {
                    aimed: new BossTimer(100),
                    common: new BossTimer(1200)
                },
                {
                    curtain: new BossTimer(100),
                    spread: new BossTimer(125),
                    common: new BossTimer(1200)
                },
                {
                    random: new BossTimer(100),
                    common: new BossTimer(2000)
                },
                {
                    random: new BossTimer(100),
                    spread: new BossTimer(125),
                    common: new BossTimer(2000)
                }
            ];
            this.phaseTimers[0].aimed.start();
            this.phaseTimers[0].common.start({ immediate: true });
            this.state = "stay";
            this.stayDuration = 3;
        }

        onPhaseChanged(prePhaseIndex, nextPhaseIndex) {
            super.onPhaseChanged(prePhaseIndex, nextPhaseIndex);

            const previousTimers = this.phaseTimers[prePhaseIndex];
            if (previousTimers) {
                Object.keys(previousTimers).forEach(key => previousTimers[key].stop());
            }
            const nextTimers = this.phaseTimers[nextPhaseIndex];
            if (nextTimers) {
                Object.keys(nextTimers).forEach(key => {
                    nextTimers[key].start({ immediate: key === 'common' });
                });
            }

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
            const attackData = this.attackList[0],
                timers = this.phaseTimers[0],
                commonTriggered = timers.common.update(dtMs);

            if (commonTriggered) {
                attackData.aimed.counter = 5;
                attackData.aimed.enemyX = this.x;
                attackData.aimed.enemyY = this.y;
                attackData.aimed.playerX = playerPos.x;
                attackData.aimed.playerY = playerPos.y;
                timers.aimed.reset({ immediate: true });
            }
            if (timers.aimed.update(commonTriggered ? 0 : dtMs) && attackData.aimed.counter > 0) {
                bulletManager.firePattern(
                    attackData.aimed.enemyX,
                    attackData.aimed.enemyY + 12,
                    {
                        "type": "aimed",
                        "ways": 3,
                        "spreadDeg": 60,
                        "speed": 220,
                        "bulletShape": "circle",
                        "bulletColor": "#ffd12a",
                        "bulletRadius": 5
                    },
                    { x: attackData.aimed.playerX, y: attackData.aimed.playerY },
                );

                attackData.aimed.counter--;
            }
        }

        _updatePhaseTwo(dtMs, bulletManager, playerPos) {
            const attackData = this.attackList[1],
                common = attackData.common,
                curtain = attackData.curtain,
                spread = attackData.spread,
                width = DanmakuEngine.CONFIG.WIDTH;
            const timers = this.phaseTimers[1],
                commonTriggered = timers.common.update(dtMs);

            curtain.startX += 100 * (dtMs / 1000) * curtain.dir;
            if (curtain.startX < 0 || curtain.startX > width) curtain.dir *= -1;
            curtain.startX = Math.max(0, Math.min(curtain.startX, width));

            let curtainWasReset = false,
                spreadWasReset = false;
            if (commonTriggered) {
                common.counter = ++common.counter % 2;
                curtain.counter = 10;
                timers.curtain.reset({ immediate: true });
                curtainWasReset = true;
                curtain.bulletList = [];
                if (common.counter == 1) {
                    spread.counter = 5;
                    spread.enemyX = this.x;
                    spread.enemyY = this.y;
                    timers.spread.reset({ immediate: true });
                    spreadWasReset = true;
                }
            }
            if (timers.curtain.update(curtainWasReset ? 0 : dtMs) && curtain.counter > 0) {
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

                this.scene.createMuzzleEffect(curtain.startX, curtain.startY);

                curtain.bulletList.push(bullet);
                curtain.counter--;

                if (curtain.counter == 0) {
                    curtain.bulletList.forEach(b => b.vy = curtain.speed);
                }
            }
            if (timers.spread.update(spreadWasReset ? 0 : dtMs) && spread.counter > 0) {
                bulletManager.firePattern(
                    spread.enemyX,
                    spread.enemyY + 12,
                    {
                        "type": "spread",
                        "ways": 12,
                        "spreadDeg": 360,
                        "speed": 220,
                        "bulletRadius": 5,
                        "bulletColor": "#ffd12a",
                    }
                );
                spread.counter--;
            }
        }

        _updatePhaseThree(dtMs, bulletManager, playerPos) {
            const attackData = this.attackList[2];
            const random = attackData.random;
            const common = attackData.common;
            const timers = this.phaseTimers[2],
                commonTriggered = timers.common.update(dtMs);

            if (commonTriggered) {
                common.counter = ++common.counter % 2;
                random.dir = common.counter == 1 ? 1 : -1;
                random.spawnX = random.dir == 1 ? 0 : DanmakuEngine.CONFIG.WIDTH;
                random.counter = DanmakuEngine.CONFIG.WIDTH / random.deltaX;

                random.bulletList = [];
            }
            if (timers.random.update(commonTriggered ? 0 : dtMs) && random.counter > 0){
                this._fireBulletRandom(bulletManager, random, 5);

                random.spawnX += random.deltaX * random.dir;
                random.counter--;

                if(random.counter === 0){
                    random.bulletList.forEach(b => {
                        const speed = 150;
                        const angle = Math.random() * Math.PI * 2;
                        const vx = Math.cos(angle) * speed;
                        const vy = Math.sin(angle) * speed;

                        b.vx = vx;
                        b.vy = vy;
                    });
                }
            }
        }

        _fireBulletRandom(bulletManager, random, count) {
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

            for (let i = 0; i < count; i++) {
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
                            shape: "circle",
                            delay: 30 * i
                        }
                    );

                this.scene.createMuzzleEffect(random.spawnX + xRnd, 150 + yRnd);

                random.bulletList.push(bullet);
            }
        }

        _updatePhaseFour(dtMs, bulletManager, playerPos) {
            const attackData = this.attackList[3];
            const random = attackData.random;
            const spread = attackData.spread;
            const common = attackData.common;
            const timers = this.phaseTimers[3],
                commonTriggered = timers.common.update(dtMs);

            if (commonTriggered) {
                common.counter = ++common.counter % 2;
                random.dir = common.counter == 1 ? 1 : -1;
                random.spawnX = random.dir == 1 ? 0 : DanmakuEngine.CONFIG.WIDTH;
                random.counter = DanmakuEngine.CONFIG.WIDTH / random.deltaX;
                random.bulletList = [];
                spread.counter = 5;
                spread.enemyX = this.x;
                spread.enemyY = this.y;
                timers.spread.reset({ immediate: true });
            }
            if (timers.random.update(commonTriggered ? 0 : dtMs) && random.counter > 0){
                this._fireBulletRandom(bulletManager, random, 5);

                random.spawnX += random.deltaX * random.dir;
                random.counter--;

                if(random.counter === 0){
                    random.bulletList.forEach(b => {
                        const speed = 150;
                        const angle = Math.random() * Math.PI * 2;
                        const vx = Math.cos(angle) * speed;
                        const vy = Math.sin(angle) * speed;

                        b.vx = vx;
                        b.vy = vy;
                    });
                }
            }
            if (timers.spread.update(commonTriggered ? 0 : dtMs) && spread.counter > 0) {
                const bulletList = bulletManager.firePattern(
                        spread.enemyX,
                        spread.enemyY + 12,
                        {
                            "type": "aimed",
                            "ways": 3,
                            "spreadDeg": 30,
                            "speed": 250,
                            "bulletRadius": 5,
                            "bulletColor": "#ffd12a",
                        },
                        { x: playerPos.x, y: playerPos.y }
                    );

                bulletList.forEach(b => {
                    const angle = (-1 + Math.random() * 2) * Math.PI / 180;
                    const vx = b.vx;
                    const vy = b.vy;

                    b.vx = vx * Math.cos(angle) - vy * Math.sin(angle);
                    b.vy = vx * Math.sin(angle) + vy * Math.cos(angle);
                });
                spread.counter--;
            }
        }
    };
})(window);
