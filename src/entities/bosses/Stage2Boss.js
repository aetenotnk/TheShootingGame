(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage2_boss = class Stage2Boss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, { ...preset, image: null });

            this.phaseOneState = 'launch';
            this.phaseOneLaunchCount = 5;
            this.phaseOneBullets = [];
            this.phaseOneElapsedMs = 0;
            this.phaseOneTravelMs = 1800;
            this.phaseOneStopMs = 1000;
            this.phaseOneAbsorbMs = 2000;
            this.phaseOneCooldownMs = 700;
        }

        updatePhase(dtMs, bulletManager, playerPos) {
            if (this.currentPhaseIndex !== 0) {
                throw new Error(`Stage2Boss has no behavior for phase ${this.currentPhaseIndex}.`);
            }

            this.move(dtMs / 1000);

            if (this.phaseOneState === 'launch') {
                this._launchPhaseOneBullets(dtMs, bulletManager, playerPos);
                return;
            }

            this.phaseOneElapsedMs += dtMs;
            if (this.phaseOneState === 'travel' && this.phaseOneElapsedMs >= this.phaseOneTravelMs) {
                this._stopAndSplitBullets();
            } else if (this.phaseOneState === 'stopped' && this.phaseOneElapsedMs >= this.phaseOneStopMs) {
                this.phaseOneElapsedMs = 0;
                this.phaseOneState = 'absorb';
            } else if (this.phaseOneState === 'absorb') {
                this._updateAbsorbingBullets();
            } else if (this.phaseOneState === 'cooldown' && this.phaseOneElapsedMs >= this.phaseOneCooldownMs) {
                this.phaseOneState = 'launch';
            }
        }

        _launchPhaseOneBullets(dtMs, bulletManager, playerPos) {
            const bullets = bulletManager.firePattern(
                this.x,
                this.y,
                {
                    type: 'burst',
                    ways: 100,
                    intervalMs: 100,
                    speed: 135,
                    minSpeed: 130,
                    maxSpeed: 230,
                    bulletShape: 'circle',
                    bulletColor: '#f5c451',
                    bulletRadius: 5
                }
            );
            const additionalBullets = this._firePattern(
                'stage2boss1phase',
                'random_burst',
                { intervalMs: 500 },
                dtMs,
                bulletManager,
                playerPos
            );

            const bulletRecords = [...bullets, ...additionalBullets]
                .filter(bullet => bullet && bullet.active)
                .map(bullet => ({
                    bullet: bullet,
                    generation: bullet.generation,
                    vx: bullet.vx,
                    vy: bullet.vy
                }));
            this.phaseOneBullets.push(...bulletRecords);
            this.phaseOneElapsedMs = 0;
            this.phaseOneLaunchCount--;
            if(this.phaseOneLaunchCount <= 0){
                this.phaseOneLaunchCount = 5;
                this.phaseOneState = 'travel';
            }
        }

        _stopAndSplitBullets() {
            const activeBullets = this.phaseOneBullets.filter(record =>
                record.bullet.active && record.bullet.generation === record.generation && !record.absorbed
            );
            const shuffled = activeBullets.slice();
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }

            const absorbed = new Set(shuffled.slice(0, Math.floor(shuffled.length * 2 / 3)));
            activeBullets.forEach(record => {
                const bullet = record.bullet;
                bullet.vx = 0;
                bullet.vy = 0;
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
                if (!record.absorbed || !bullet.active || bullet.generation !== record.generation) return;

                bullet.x = record.startX + (this.x - record.startX) * progress;
                bullet.y = record.startY + (this.y - record.startY) * progress;
            });

            if (progress < 1) return;

            this.phaseOneBullets.forEach(record => {
                const bullet = record.bullet;
                if (!bullet.active || bullet.generation !== record.generation) return;

                if (record.absorbed) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = Math.hypot(record.vx, record.vy) * (1.1 + Math.random() * 1.5);
                    bullet.radius *= 1.2 + Math.random() * 3;
                    bullet.speed = speed;
                    bullet.angle = angle;
                    bullet.vx = Math.cos(angle) * speed;
                    bullet.vy = Math.sin(angle) * speed;
                } else {
                    bullet.vx = record.vx;
                    bullet.vy = record.vy;
                }
            });

            this.phaseOneElapsedMs = 0;
            this.phaseOneState = 'cooldown';
        }
    };
})(window);
