(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage2_boss = class Stage2Boss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, { ...preset, image: null });

            this.phaseOneState = 'launch';
            this.phaseOneBullets = [];
            this.phaseOneElapsedMs = 0;
            this.phaseOneTravelMs = 1800;
            this.phaseOneFireIntervalMs = 100;
            this.phaseOneStopMs = 1000;
            this.phaseOneAbsorbMs = 500;
            this.phaseOneCooldownMs = 700;
        }

        updatePhase(dtMs, bulletManager, playerPos) {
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
            } else if (this.phaseOneState === 'absorb') {
                this._updateAbsorbingBullets();
            } else if (this.phaseOneState === 'cooldown' && this.phaseOneElapsedMs >= this.phaseOneCooldownMs) {
                this.phaseOneElapsedMs = 0;
                this.phaseOneState = 'launch';
            }
        }

        _launchPhaseOneBullets(dtMs, bulletManager, playerPos) {
            const image = "stage2_bullet" + (Math.floor(1 + Math.random() * 9)).toString();
            const additionalBullets = this._firePattern(
                'stage2boss1phase',
                'random_burst',
                { intervalMs: this.phaseOneFireIntervalMs, bulletShape: "image", image: image, radius: 5, ways: 16},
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
                    bullet.radius *= 1.2 + Math.random() * 3;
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
