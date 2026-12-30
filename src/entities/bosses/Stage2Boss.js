(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage2_boss = class Stage2Boss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, { ...preset, image: "crow_boss" });

            this.phaseOneState = 'launch';
            this.phaseOneBullets = [];
            this.phaseOneElapsedMs = 0;
            this.phaseOneTravelMs = 1800;
            this.phaseOneFireIntervalMs = 100;
            this.phaseOneStopMs = 1000;
            this.phaseOneAbsorbMs = 500;
            this.phaseOneCooldownMs = 700;

            this.phaseTwoData = {
                movement: {
                    targetX: 200,
                    targetY: 250,
                    durationMs: 1500
                },
                spiral: {
                    sideOffsetX: 100,
                    intervalMs: 180,
                    ways: 5,
                    speed: 145,
                    angularStepDeg: 12,
                    bulletShape: 'circle',
                    bulletRoadius: 5,
                    bulletColor: "#ffc918",
                    rightColor: '#ffc918',
                    leftColor: "#18ff24",
                    bulletRadius: 8
                },
                fiveWay: {
                    intervalMs: 1500,
                    ways: 5,
                    spreadDeg: 60,
                    baseAngleDeg: 90,
                    speed: 200,
                    bulletShape: 'image',
                    image: 'stage2_bullet4',
                    bulletRadius: 12,
                    burstCount: 5
                }
            };

            this.phaseThreeData = {
                sweepCount: 3,
                sweepDurationMs: 500,
                ascentMinPx: 105,
                ascentMaxPx: 145,
                warningDurationMs: 1500,
                trailIntervalMs: 30,
                overlIntervalMs: 60,
                crossDurationMs: 600,
                pauseMs: 2500,
                leafBulletSpeed: 160,
                imageBulletSpeed: 500,
                crowBulletCounter: 0
            };
            this.phaseThreeState = 'sweep';
            this.phaseThreePassIndex = 0;
            this.phaseThreeDirection = 1;
            this.phaseThreeElapsedMs = 0;
            this.phaseThreeTrailElapsedMs = 0;

            this.phaseFourData = {
                movement: {
                    targetX: 200,
                    targetY: 250,
                    durationMs: 1500
                },
                centerX: DanmakuEngine.CONFIG.WIDTH / 2,
                centerY: 235,
                horizontalRadius: 145,
                verticalRadius: 75,
                angularSpeed: 0.9,
                droneOne: {
                    intervalMs: 500,
                    type: 'spread',
                    ways: 12,
                    baseAngleDeg: 90,
                    spreadDeg: 328,
                    speed: 200,
                    bulletShape: 'circle',
                    bulletColor: '#ffc918',
                    bulletRadius: 8
                },
                droneTwo: {
                    intervalMs: 1200,
                    type: 'aimed-burst',
                    burstCount: 5,
                    burstIntervalMs: 100,
                    ways: 5,
                    spreadDeg: 52,
                    speed: 240,
                    bulletShape: 'circle',
                    bulletColor: '#18ffb2',
                    bulletRadius: 8
                }
            };
            this.phaseFourDrones = null;
        }

        updatePhase(dtMs, bulletManager, playerPos) {
            if (this.currentPhaseIndex === 1) {
                this._updatePhaseTwo(dtMs, bulletManager, playerPos);
                return;
            }
            if (this.currentPhaseIndex === 2) {
                this._updatePhaseThree(dtMs, bulletManager);
                return;
            }
            if (this.currentPhaseIndex === 3) {
                this._updatePhaseFour(dtMs, bulletManager, playerPos);
                return;
            }
            if (this.currentPhaseIndex !== 0) {
                throw new Error(`Stage2Boss has no behavior for phase ${this.currentPhaseIndex}.`);
            }

            this.move(dtMs / 1000);

            if (this.phaseOneState === 'launch') {
                this._launchPhaseOneBullets(dtMs, bulletManager, playerPos);
                this.phaseOneElapsedMs += dtMs;
                if (this.phaseOneElapsedMs >= this.phaseOneTravelMs) {
                    this._stopAndSplitBullets();
                }
                return;
            }

            this.phaseOneElapsedMs += dtMs;
            if (this.phaseOneState === 'stopped' && this.phaseOneElapsedMs >= this.phaseOneStopMs) {
                this.phaseOneElapsedMs = 0;
                this.phaseOneState = 'absorb';

                this.scene.createImplosionEffect(this.x, this.y, 120, 320, 1.0, [0xFFFFFF]);
            } else if (this.phaseOneState === 'absorb') {
                this._updateAbsorbingBullets();
            } else if (this.phaseOneState === 'cooldown' && this.phaseOneElapsedMs >= this.phaseOneCooldownMs) {
                this.phaseOneElapsedMs = 0;
                this.phaseOneState = 'launch';
            }
        }

        onPhaseChanged(previousPhaseIndex, nextPhaseIndex) {
            super.onPhaseChanged(previousPhaseIndex, nextPhaseIndex);
            if (nextPhaseIndex === 1) {
                const movement = this.phaseTwoData.movement;
                this.setMoveData({
                    pattern: 'move_target_pos',
                    startX: this.x,
                    startY: this.y,
                    targetX: movement.targetX,
                    targetY: movement.targetY,
                    duration: movement.durationMs / 1000,
                    elapsed: 0
                });
            } else if (nextPhaseIndex === 2) {
                const direction = Math.random() < 0.5 ? -1 : 1;
                this.x = -999; // 画面外に
                this._beginPhaseThreeCycle(direction, true);
            } else if (nextPhaseIndex === 3) {
                this._setMoveDataRandomOtherSidePos(1);
                this._beginPhaseFour();
            }
        }

        _beginPhaseFour() {
            const startOnLeft = Math.random() < 0.5;
            const direction = Math.random() < 0.5 ? -1 : 1;
            const startAngle = startOnLeft ? -Math.PI / 2 : Math.PI / 2;
            const data = this.phaseFourData;

            this.phaseFourDrones = [
                this.scene.add.image(0, 0, 'drone').setDepth(22),
                this.scene.add.image(0, 0, 'drone').setDepth(22)
            ];
            this.phaseFourDrones[0].phaseAngle = startAngle;
            this.phaseFourDrones[1].phaseAngle = startAngle + Math.PI;
            this.phaseFourDirection = direction;
            this.phaseFourDrones.forEach(drone => {
                drone.setPosition(
                    data.centerX + data.horizontalRadius * Math.sin(drone.phaseAngle),
                    data.centerY + data.verticalRadius * Math.sin(2 * drone.phaseAngle)
                );
            });
        }

        _updatePhaseFour(dtMs, bulletManager, playerPos) {
            if (!this.phaseFourDrones) {
                throw new Error('Stage2Boss phase four drones were not initialized.');
            }

            const dtSec = dtMs / 1000;
            const data = this.phaseFourData;

            this._moveRandomPos(dtSec, 1);

            const pattern = {
                ways: 5,
                intervalMs: 1000,
                gravityAcceleration: 300,
                minSpeed: 200,
                maxSpeed: 250,
                bulletShape: "image",
                bulletRadius: 8,
                image: "stage2_bullet" + (Math.floor(1 + Math.random() * 9)).toString(),
            };
            this._firePattern("boss2_karasu_phase4", "random-parabola", pattern, dtMs, bulletManager, playerPos);

            this.phaseFourDrones.forEach((drone, index) => {
                drone.phaseAngle += this.phaseFourDirection * data.angularSpeed * dtSec;
                const x = data.centerX + data.horizontalRadius * Math.sin(drone.phaseAngle);
                const y = data.centerY + data.verticalRadius * Math.sin(2 * drone.phaseAngle);
                drone.setPosition(x, y);
                drone.setFlipX(x <= DanmakuEngine.CONFIG.WIDTH / 2);

                this._firePhaseFourDrone(
                    index === 0 ? 'stage2boss-phase-four-drone-one' : 'stage2boss-phase-four-drone-two',
                    drone,
                    index === 0 ? data.droneOne : data.droneTwo,
                    dtMs,
                    bulletManager,
                    playerPos
                );
            });
        }

        _firePhaseFourDrone(key, drone, pattern, dtMs, bulletManager, playerPos) {
            let timer = this.attackTimers[key];
            if (!timer) {
                timer = new DanmakuEngine.BossTimer(pattern.intervalMs);
                timer.start();
                this.attackTimers[key] = timer;
            } else if (timer.intervalMs !== pattern.intervalMs) {
                throw new Error(`Boss attack timer "${key}" cannot change its interval.`);
            }

            if (!timer.update(dtMs, 'preserve')) return;
            bulletManager.firePattern(
                drone.x,
                drone.y,
                pattern,
                playerPos,
                this.bulletStates[key]
            );
        }

        destroy() {
            if (this.phaseFourDrones) {
                this.phaseFourDrones.forEach(drone => drone.destroy());
                this.phaseFourDrones = null;
            }
            super.destroy();
        }

        _updatePhaseTwo(dtMs, bulletManager, playerPos) {
            this.move(dtMs / 1000);
            if (!this.moveData.isEnd) return;

            this._firePhaseTwoSpirals(dtMs, bulletManager, playerPos);
            this._firePattern(
                'stage2boss-phase-two-five-way',
                'aimed_3way_burst',
                this.phaseTwoData.fiveWay,
                dtMs,
                bulletManager,
                playerPos
            );
        }

        _updatePhaseThree(dtMs, bulletManager) {
            const width = DanmakuEngine.CONFIG.WIDTH;
            const height = DanmakuEngine.CONFIG.HEIGHT;

            if (this.phaseThreeState === 'warning') {
                this.phaseThreeWarningElapsedMs += dtMs;
                if (this.phaseThreeWarningElapsedMs >= this.phaseThreeData.warningDurationMs) {
                    this._startPhaseThreeSweep();
                }
                return;
            }

            if (this.phaseThreeState === 'sweep') {
                this.phaseThreeElapsedMs += dtMs;
                const progress = Math.min(
                    this.phaseThreeElapsedMs / this.phaseThreeData.sweepDurationMs,
                    1
                );
                this.x = Phaser.Math.Linear(this.phaseThreeStartX, this.phaseThreeEndX, progress);
                this.y = Phaser.Math.Linear(this.phaseThreeStartY, this.phaseThreeEndY, progress);
                this.moveData.faceDir = this.phaseThreeDirection > 0 ? 'right' : 'left';

                this.phaseThreeTrailElapsedMs += dtMs;
                if (this.phaseThreeTrailElapsedMs >= this.phaseThreeData.trailIntervalMs) {
                    this.phaseThreeTrailElapsedMs %= this.phaseThreeData.trailIntervalMs;
                    this._firePhaseThreeTrailBullet(bulletManager);
                }

                if (progress < 1) return;
                this.phaseThreePassIndex++;
                if (this.phaseThreePassIndex < this.phaseThreeData.sweepCount) {
                    this.phaseThreeData.trailIntervalMs = this.phaseThreeData.overlIntervalMs / (this.phaseThreePassIndex + 1);
                    this.phaseThreeDirection *= -1;
                    this._beginPhaseThreeSweep(this.y);
                    return;
                }

                this.phaseThreeData.trailIntervalMs = 120;
                this.phaseThreeState = 'cross';
                this.phaseThreeElapsedMs = 0;
                this.phaseThreeTrailElapsedMs = 0;
                const padding = 100;
                this.phaseThreeStartX = this.phaseThreeDirection > 0
                    ? width + this.radius
                    : -this.radius;
                this.phaseThreeStartY = 150;
                this.phaseThreeEndX = this.phaseThreeDirection > 0
                    ? padding
                    : width - padding;
                this.phaseThreeEndY = this.phaseThreeStartY;
                this.x = this.phaseThreeStartX;
                this.y = this.phaseThreeStartY;
                return;
            }

            this.phaseThreeElapsedMs += dtMs;
            if (this.phaseThreeState === 'cross') {
                const progress = Math.min(
                    this.phaseThreeElapsedMs / this.phaseThreeData.crossDurationMs,
                    1
                );
                this.x = Phaser.Math.Linear(this.phaseThreeStartX, this.phaseThreeEndX, progress);
                this.y = Phaser.Math.Linear(this.phaseThreeStartY, this.phaseThreeEndY, progress);
                this.moveData.faceDir = this.phaseThreeEndX < this.phaseThreeStartX ? 'left' : 'right';
                this.phaseThreeTrailElapsedMs += dtMs;
                if (this.phaseThreeTrailElapsedMs >= this.phaseThreeData.trailIntervalMs) {
                    this.phaseThreeTrailElapsedMs %= this.phaseThreeData.trailIntervalMs;
                    const phaseElapsedBeforeFrameMs = this.phaseThreeElapsedMs - dtMs;
                    this._firePhaseThreeImageBullet(
                        bulletManager,
                        Math.max(0, this.phaseThreeData.crossDurationMs - phaseElapsedBeforeFrameMs)
                    );
                }
                if (progress < 1) return;

                this.phaseThreeState = 'pause';
                this.phaseThreeElapsedMs = 0;
            } else if (this.phaseThreeState === 'pause' && this.phaseThreeElapsedMs >= this.phaseThreeData.pauseMs) {
                const direction = this.x < width / 2 ? -1 : 1;
                this._beginPhaseThreeCycle(direction);
            }
        }

        _beginPhaseThreeCycle(direction, showWarning = false) {
            this.phaseThreePassIndex = 0;
            this.phaseThreeDirection = direction;
            this.phaseThreeData.trailIntervalMs = this.phaseThreeData.overlIntervalMs;
            const startY = DanmakuEngine.CONFIG.HEIGHT - 200;
            if (showWarning) {
                this._preparePhaseThreeSweep(startY);
                this.phaseThreeState = 'warning';
                this.phaseThreeWarningElapsedMs = 0;
                this.phaseThreeElapsedMs = 0;
                return;
            }
            this._beginPhaseThreeSweep(startY);
        }

        _beginPhaseThreeSweep(startY) {
            this._preparePhaseThreeSweep(startY);
            this._startPhaseThreeSweep();
        }

        _preparePhaseThreeSweep(startY) {
            const width = DanmakuEngine.CONFIG.WIDTH;
            const ascent = this.phaseThreeData.ascentMinPx +
                Math.random() * (this.phaseThreeData.ascentMaxPx - this.phaseThreeData.ascentMinPx);

            this.phaseThreeStartX = this.phaseThreeDirection > 0 ? -this.radius : width + this.radius;
            this.phaseThreeEndX = this.phaseThreeDirection > 0 ? width + this.radius : -this.radius;
            this.phaseThreeStartY = startY;
            this.phaseThreeEndY = Math.max(70, startY - ascent);
        }

        _startPhaseThreeSweep() {
            this.phaseThreeElapsedMs = 0;
            this.phaseThreeTrailElapsedMs = 0;
            this.phaseThreeState = 'sweep';
            this.x = this.phaseThreeStartX;
            this.y = this.phaseThreeStartY;
        }

        _firePhaseThreeTrailBullet(bulletManager) {
            const movementAngle = Math.atan2(
                this.phaseThreeEndY - this.phaseThreeStartY,
                this.phaseThreeEndX - this.phaseThreeStartX
            );
            [Math.PI / 4, 3 * Math.PI / 4, -Math.PI / 4, -3 * Math.PI / 4].forEach(offset => {
                const angle = movementAngle + offset + (-10 + Math.random() * 20);
                bulletManager.spawnEnemyBullet(
                    this.x,
                    this.y,
                    Math.cos(angle) * this.phaseThreeData.leafBulletSpeed,
                    Math.sin(angle) * this.phaseThreeData.leafBulletSpeed,
                    {
                        shape: 'oval',
                        color: DanmakuEngine.BULLET_COLORS.yellow,
                        radius: 5,
                        motion: {
                            "type": "pauseThenResume",
                            "pauseMs": 3000
                        }
                    }
                );
                this.scene.createMuzzleEffect(this.x, this.y);
            });
        }

        _firePhaseThreeImageBullet(bulletManager, pauseMs) {
            for (let i = 0; i < 5; i++) {
                bulletManager.spawnEnemyBullet(
                    this.x,
                    this.y,
                    0,
                    this.phaseThreeData.imageBulletSpeed,
                    {
                        shape: 'image',
                        image: 'stage2_bullet4',
                        radius: 12,
                        motion: {
                            type: "pauseThenResume",
                            pauseMs: pauseMs + 100 * i
                        }
                    }
                );
            }
            this.scene.createMuzzleEffect(this.x, this.y);
        }

        render(graphics) {
            if (!this.active) return;

            if (this.currentPhaseIndex === 2 && this.phaseThreeState === 'warning') {
                const fade = 0.5 + 0.3 * Math.sin(this.phaseThreeWarningElapsedMs / 64);
                graphics.lineStyle(32, 0xff3048, fade);
                graphics.beginPath();
                graphics.moveTo(this.phaseThreeStartX, this.phaseThreeStartY);
                graphics.lineTo(this.phaseThreeEndX, this.phaseThreeEndY);
                graphics.strokePath();
            }

            super.render(graphics);
        }

        _firePhaseTwoSpirals(dtMs, bulletManager, playerPos) {
            const spiral = this.phaseTwoData.spiral;
            const timerKey = 'stage2boss-phase-two-spiral';
            let timer = this.attackTimers[timerKey];
            if (!timer) {
                timer = new DanmakuEngine.BossTimer(spiral.intervalMs);
                timer.start();
                this.attackTimers[timerKey] = timer;
            } else if (timer.intervalMs !== spiral.intervalMs) {
                throw new Error(`Boss attack timer "${timerKey}" cannot change its interval.`);
            }

            if (!timer.update(dtMs, 'preserve')) return;

            const pattern = {
                type: 'spiral',
                ways: spiral.ways,
                speed: spiral.speed,
                angularStepDeg: spiral.angularStepDeg,
                bulletShape: spiral.bulletShape,
                bulletRadius: spiral.bulletRadius,
                bulletColor: spiral.bulletColor
            };
            const leftStateKey = `${timerKey}-left`;
            const rightStateKey = `${timerKey}-right`;
            const leftAngularStep = spiral.angularStepDeg - 5 + Math.random() * 10;
            const rightAngularStep = -spiral.angularStepDeg - 5 + Math.random() * 10;
            if (!this.bulletStates[leftStateKey]) {
                this.bulletStates[leftStateKey] = { spiralAngle: 0 };
                this.bulletStates[rightStateKey] = { spiralAngle: Math.PI };
            }

            bulletManager.firePattern(
                this.x - spiral.sideOffsetX,
                this.y + 12,
                { ...pattern, angularStepDeg: leftAngularStep },
                playerPos,
                this.bulletStates[leftStateKey]
            );
            bulletManager.firePattern(
                this.x + spiral.sideOffsetX,
                this.y + 12,
                { ...pattern, angularStepDeg: rightAngularStep },
                playerPos,
                this.bulletStates[rightStateKey]
            );
        }

        _launchPhaseOneBullets(dtMs, bulletManager, playerPos) {
            const image = "stage2_bullet" + (Math.floor(1 + Math.random() * 9)).toString();
            const additionalBullets = this._firePattern(
                'stage2boss1phase',
                'random_burst',
                { intervalMs: this.phaseOneFireIntervalMs, bulletShape: "image", image: image, radius: 8, ways: 16 },
                dtMs,
                bulletManager,
                playerPos
            );

            const bulletRecords = additionalBullets
                .filter(bullet => bullet && bullet.active)
                .map(bullet => ({
                    bullet: bullet,
                    generation: bullet.generation,
                    vx: bullet.vx,
                    vy: bullet.vy
                }));
            bulletRecords.forEach(record => record.bullet.state = "on_fire");
            this.phaseOneBullets.push(...bulletRecords);
        }

        _stopAndSplitBullets() {
            const activeBullets = this.phaseOneBullets.filter(record =>
                record.bullet.active && record.bullet.generation === record.generation && !record.absorbed &&
                record.bullet.state === "on_fire"
            );
            const shuffled = activeBullets.slice();
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }

            const absorbed = new Set(shuffled.slice(0, Math.floor(shuffled.length * 1 / 2)));
            activeBullets.forEach(record => {
                const bullet = record.bullet;
                bullet.vx = 0;
                bullet.vy = 0;
                bullet.state = "stop";
                if (absorbed.has(record) && bullet.y < 550) {
                    record.absorbed = true;
                    record.startX = bullet.x;
                    record.startY = bullet.y;
                }
            });

            this.phaseOneBullets = activeBullets;
            this.phaseOneElapsedMs = 0;
            this.phaseOneState = 'stopped';
        }

        _updateAbsorbingBullets() {
            const progress = Math.min(this.phaseOneElapsedMs / this.phaseOneAbsorbMs, 1);
            this.phaseOneBullets.forEach(record => {
                const bullet = record.bullet;
                bullet.state = "release";
                if (!record.absorbed || !bullet.active || bullet.generation !== record.generation) return;

                bullet.x = record.startX + (this.x - record.startX) * progress;
                bullet.y = record.startY + (this.y - record.startY) * progress;
                bullet.state = "absorbed";
            });

            if (progress < 1) return;

            this.phaseOneBullets.forEach(record => {
                const bullet = record.bullet;
                if (!bullet.active || bullet.generation !== record.generation) return;

                if (record.absorbed) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = Math.hypot(record.vx, record.vy) * (1.1 + Math.random() * 1.5);
                    bullet.radius *= 1.5 + Math.random() * 2;
                    bullet.speed = speed;
                    bullet.angle = angle;
                    bullet.vx = Math.cos(angle) * speed;
                    bullet.vy = Math.sin(angle) * speed;
                } else {
                    bullet.vx = record.vx * 1.2;
                    bullet.vy = record.vy * 1.2;
                }
            });

            this.phaseOneElapsedMs = 0;
            this.phaseOneState = 'cooldown';
        }
    };
})(window);
