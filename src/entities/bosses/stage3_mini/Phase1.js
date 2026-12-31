(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    const PARABOLA_PATTERN = {
        type: 'parabola',
        minSpeed: 160,
        maxSpeed: 220,
        gravityAcceleration: 110,
        baseAngleDeg: 270,
        spreadDeg: 80,
        bulletShape: 'needle',
        bulletColor: 'rose',
        bulletRadius: 5
    };
    const SPLAT_PATTERN = {
        type: 'aimed',
        ways: 1,
        speed: 260,
        bulletShape: 'circle',
        bulletColor: 'leaf_green',
        bulletRadius: 9
    };
    const SCATTER_PATTERN = {
        type: 'burst',
        ways: 10,
        minSpeed: 110,
        maxSpeed: 190,
        bulletShape: 'circle',
        bulletColor: 'leaf_green',
        bulletRadius: 5
    };
    const PARABOLA_DURATION_MS = 1200;
    const SPLAT_INTERVAL_MS = 400;
    const SPLAT_EXPLOSION_RADIUS = 36;
    const SCATTER_LIFETIME_MS = 1800;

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
            this._updateScatterBullets(dtMs);

            if (this.state === 'parabola') {
                if (!this.parabolaFired) {
                    bulletManager.firePattern(
                        this.boss.x,
                        this.boss.y + 12,
                        { ...PARABOLA_PATTERN, ways: 5 + Math.floor(Math.random() * 4) },
                        playerPos
                    );
                    this.parabolaFired = true;
                }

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

        _updateScatterBullets(dtMs) {
            for (let i = this.scatterBullets.length - 1; i >= 0; i--) {
                const scatter = this.scatterBullets[i];
                const bullet = scatter.bullet;
                if (!bullet.active || bullet.generation !== scatter.generation) {
                    this.scatterBullets.splice(i, 1);
                    continue;
                }

                scatter.elapsedMs += dtMs;
                if (scatter.elapsedMs >= SCATTER_LIFETIME_MS) {
                    bullet.active = false;
                    this.scatterBullets.splice(i, 1);
                }
            }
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
