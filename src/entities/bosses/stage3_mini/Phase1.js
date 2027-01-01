(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    const PARABOLA_PATTERN = {
        type: 'parabola',
        minSpeed: 200,
        maxSpeed: 230,
        intervalMs: 500,
        gravityAcceleration: 220,
        baseAngleDeg: 270,
        spreadDeg: 100,
        bulletShape: 'diamond',
        bulletColor: 'sky',
        bulletRadius: 5,
        ways: 20
    };
    const SPLAT_PATTERN = {
        type: 'aimed',
        ways: 1,
        speed: 300,
        bulletShape: 'circle',
        bulletColor: 'leaf_green',
        bulletRadius: 20
    };
    const SCATTER_PATTERN = {
        type: 'burst',
        ways: 15,
        minSpeed: 100,
        maxSpeed: 250,
        bulletShape: 'circle',
        bulletColor: 'leaf_green',
        bulletRadius: 15,
        motion: {
            type: 'pauseThenVanish',
            moveMs: 200,
            pauseMs: 5000
        },
        deadDelay: 500
    };
    const RADIAL_BURST_PATTERN = {
        type: 'radial-burst',
        ways: 12,
        speed: 165,
        intervalMs: 1500,
        bulletShape: 'ring',
        bulletColor: 'ffca28',
        bulletRadius: 6,
        burstCount: 5,
        burstIntervalMs: 100
    };
    const PARABOLA_DURATION_MS = 1200;
    const SPLAT_INTERVAL_MS = 800;
    const SPLAT_EXPLOSION_RADIUS = 36;

    DanmakuEngine.Stage3MiniBossPhase1 = class Stage3MiniBossPhase1 extends DanmakuEngine.BossBehavior {
        constructor(boss) {
            super(boss);
            this.state = 'parabola';
            this.stateElapsedMs = 0;
            this.parabolaFired = false;
            this.splatShotsFired = 0;
            this.splatBullets = [];
            this.scatterBullets = [];
        }

        update(dtMs, bulletManager, playerPos) {
            this._updateSplatBullets(bulletManager, playerPos);
            this._fireParabola(dtMs, bulletManager, playerPos);

            if (this.state === 'parabola') {
                this.stateElapsedMs += dtMs;
                if (this.stateElapsedMs >= PARABOLA_DURATION_MS) {
                    this.state = 'splat';
                    this.stateElapsedMs = 0;
                    this.parabolaFired = false;
                    this.splatShotsFired = 0;
                }
                return;
            }

            if (this.state === 'splat') {
                this.stateElapsedMs += dtMs;
                while (
                    this.splatShotsFired < 3 &&
                    (this.splatShotsFired === 0 ||
                        this.stateElapsedMs >= this.splatShotsFired * SPLAT_INTERVAL_MS)
                ) {
                    this._fireSplat(bulletManager, playerPos);
                    this.splatShotsFired++;
                }

                if (this.splatShotsFired === 3) {
                    this._moveToOtherSide();
                }
                return;
            }

            if (this.state === 'move') {
                this.boss.move(dtMs / 1000);
                if (this.boss.moveData.isEnd) {
                    this.state = 'parabola';
                    this.stateElapsedMs = 0;
                    this.parabolaFired = false;
                }
            }
        }

        _fireSplat(bulletManager, playerPos) {
            const bullets = bulletManager.firePattern(
                this.boss.x,
                this.boss.y + 12,
                SPLAT_PATTERN,
                playerPos
            );
            const bullet = bullets[0];
            if (!bullet) return;

            this.splatBullets.push({
                bullet,
                generation: bullet.generation,
                target: { x: playerPos.x, y: playerPos.y }
            });
        }

        _updateSplatBullets(bulletManager, playerPos) {
            for (let i = this.splatBullets.length - 1; i >= 0; i--) {
                const splat = this.splatBullets[i];
                const bullet = splat.bullet;
                if (!bullet.active || bullet.generation !== splat.generation) {
                    this.splatBullets.splice(i, 1);
                    continue;
                }

                const dx = bullet.x - splat.target.x;
                const dy = bullet.y - splat.target.y;
                if (dx * dx + dy * dy > SPLAT_EXPLOSION_RADIUS * SPLAT_EXPLOSION_RADIUS) {
                    continue;
                }

                bullet.active = false;
                this.splatBullets.splice(i, 1);
                const scatter = bulletManager.firePattern(
                    bullet.x,
                    bullet.y,
                    SCATTER_PATTERN,
                    playerPos
                );
                scatter.forEach(scatterBullet => {
                    if (scatterBullet) {
                        this.scatterBullets.push({
                            bullet: scatterBullet,
                            generation: scatterBullet.generation,
                            elapsedMs: 0
                        });
                    }
                });
            }
        }

        _fireParabola(dtMs, bulletManager, playerPos){
            this.boss._firePattern("boss3_phase1_parabola", "random-parabola", PARABOLA_PATTERN, dtMs, bulletManager, playerPos);
        }

        _fireRadialBurst(dtMs, bulletManager, playerPos){
            this.boss._firePattern("boss3_phase1_radial", "radial_burst", RADIAL_BURST_PATTERN, dtMs, bulletManager, playerPos);
        }

        _moveToOtherSide() {
            const target = this.boss._getOtherSideRandomPos();
            this.boss.setMoveData({
                pattern: 'move_target_pos',
                targetX: target.x,
                targetY: target.y,
                startX: this.boss.x,
                startY: this.boss.y,
                duration: 1
            });
            this.state = 'move';
        }
    };
})(window);
