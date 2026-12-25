(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.BOSS_CLASSES = DanmakuEngine.BOSS_CLASSES || {};
    DanmakuEngine.BOSS_CLASSES.stage2_mini_boss = class Stage2MiniBoss extends DanmakuEngine.Boss {
        constructor(scene, preset) {
            super(scene, {...preset, image: null});

            this.state = "entry";
            this.ricePlants = [];
            this.recentRiceSpawnXs = [];
            this.riceSpawnIntervalMs = 5000;
            this.riceSpawnElapsedMs = this.riceSpawnIntervalMs;
            this.riceGrainIntervalMs = 100;
        }

        updatePhase(dtMs, bulletManager, playerPos) {
            const dtSec = dtMs / 1000;

            if(this.currentPhaseIndex === 0){
                this.phaseOneMove(dtSec, bulletManager, playerPos);
                this._updateRiceBarrage(dtMs, bulletManager, playerPos);
            }
        }

        phaseOneMove(dtSec, bulletManager, playerPos){
            switch (this.state) {
                case "entry":
                    const pos = this._getOtherSideRandomPos();
                    this.state = "move";
                    this.setMoveData({
                        pattern: "move_target_pos",
                        targetX: pos.x,
                        targetY: pos.y,
                        startX: this.x,
                        startY: this.y,
                        duration: 1
                    });
                    break;
                case "stay":
                    this.stay(dtSec, bulletManager, playerPos);
                    break;
                case "move":
                    this.move(dtSec, bulletManager, playerPos);
                    break;
                default:
                    break;
            }
        }

        stay(dtSec, bulletManager, playerPos) {
            if (this.stayDuration <= 0) {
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

                return;
            }

            this.stayDuration -= dtSec;
        }

        move(dtSec, bulletManager, playerPos) {
            super.move(dtSec);

            if(this.moveData.isEnd){
                this.state = "stay";
                this.stayDuration = 3;
            }
        }

        _updateRiceBarrage(dtMs, bulletManager, playerPos) {
            for (let i = this.ricePlants.length - 1; i >= 0; i--) {
                const plant = this.ricePlants[i];
                plant.elapsedMs += dtMs;
                let firingElapsedMs = dtMs;

                if (plant.stage === "warning" && plant.elapsedMs >= plant.warningMs) {
                    plant.stage = "growing";
                    plant.elapsedMs -= plant.warningMs;
                    firingElapsedMs = plant.elapsedMs;
                    this._fireRiceGrains(plant, bulletManager);
                }
                if (plant.stage === "growing" || plant.stage === "shedding") {
                    plant.grainFireElapsedMs += firingElapsedMs;
                    while (plant.grainFireElapsedMs >= this.riceGrainIntervalMs) {
                        plant.grainFireElapsedMs -= this.riceGrainIntervalMs;
                        this._fireRiceGrains(plant, bulletManager);
                    }
                }
                if (plant.stage === "growing" && plant.elapsedMs >= plant.growthMs) {
                    plant.stage = "shedding";
                    plant.elapsedMs -= plant.growthMs;
                }
                if (plant.stage === "shedding" && plant.elapsedMs >= plant.shedMs) {
                    this.ricePlants.splice(i, 1);
                }
            }

            this.riceSpawnElapsedMs += dtMs;
            if (this.riceSpawnElapsedMs >= this.riceSpawnIntervalMs) {
                this.riceSpawnElapsedMs -= this.riceSpawnIntervalMs;
                this._spawnRicePlant(playerPos);
            }
        }

        _spawnRicePlant(playerPos) {
            const width = DanmakuEngine.CONFIG.WIDTH;
            const margin = 40;
            const playerClearance = 75;
            const spawnClearance = 85;
            let x;

            for (let attempt = 0; attempt < 12; attempt++) {
                const candidate = margin + Math.random() * (width - margin * 2);
                const clearOfPlayer = Math.abs(candidate - playerPos.x) >= playerClearance;
                const clearOfRecentSpawns = this.recentRiceSpawnXs.every(
                    previousX => Math.abs(candidate - previousX) >= spawnClearance
                );
                if (clearOfPlayer && clearOfRecentSpawns) {
                    x = candidate;
                    break;
                }
            }

            if (x === undefined) {
                const fallbackCenter = playerPos.x < width / 2 ? width * 0.75 : width * 0.25;
                x = Phaser.Math.Clamp(
                    fallbackCenter + (Math.random() - 0.5) * 60,
                    margin,
                    width - margin
                );
            }

            this.recentRiceSpawnXs.push(x);
            if (this.recentRiceSpawnXs.length > 2) {
                this.recentRiceSpawnXs.shift();
            }

            this.ricePlants.push({
                x,
                direction: x < width / 2 ? 1 : -1,
                height: DanmakuEngine.CONFIG.HEIGHT,
                stage: "warning",
                elapsedMs: 0,
                grainFireElapsedMs: 0,
                grainShotCount: 0,
                warningMs: 1000,
                growthMs: 2000,
                shedMs: 1500
            });
        }

        _fireRiceGrains(plant, bulletManager) {
            const height = DanmakuEngine.CONFIG.HEIGHT;
            const earRatios = [0.52, 0.68, 0.84];
            const launchAngles = [0.75, 0.55, 0.35];
            const earIndex = plant.grainShotCount % earRatios.length;
            const growth = plant.stage === "growing"
                ? Math.max(0.05, Math.min(plant.elapsedMs / plant.growthMs, 1))
                : 1;
            const heightRatio = Math.min(earRatios[earIndex], growth);
            const x = plant.x + plant.direction * plant.height * heightRatio * 0.08;
            const y = height - plant.height * heightRatio;
            const speed = 50 + Math.random() * 30;

            [-1, 1].forEach(direction => {
                const angle = direction > 0
                    ? -launchAngles[earIndex] + (-5 + Math.random() * 10) * Math.PI / 180
                    : -Math.PI + launchAngles[earIndex]+ (-5 + Math.random() * 10) * Math.PI / 180;
                bulletManager.spawnEnemyBullet(
                    x,
                    y,
                    Math.cos(angle) * speed,
                    Math.sin(angle) * speed,
                    {
                        shape: "needle",
                        color: "#f5c451",
                        radius: 4,
                        angularVelocity: y < 100 ? 0 : direction * 0.8,
                        speed: speed
                    }
                );
            });
            plant.grainShotCount++;
        }

        render(graphics) {
            if (!this.active) return;

            const height = DanmakuEngine.CONFIG.HEIGHT;
            this.ricePlants.forEach(plant => {
                if (plant.stage === "warning") {
                    const pulse = 0.5 + 0.5 * Math.sin(plant.elapsedMs / 42);
                    const fade = 1 - plant.elapsedMs / plant.warningMs;
                    graphics.fillStyle(0xff3048, (0.08 + pulse * 0.14) * fade);
                    graphics.fillRect(plant.x - 18, 0, 36, height);
                    graphics.fillStyle(0xff3048, (0.18 + pulse * 0.24) * fade);
                    graphics.fillCircle(plant.x, height - 24, 10 + pulse * 7);
                    return;
                }

                const growth = plant.stage === "growing"
                    ? Math.min(plant.elapsedMs / plant.growthMs, 1)
                    : 1;
                const stemHeight = plant.height * growth;
                const topX = plant.x + plant.direction * stemHeight * 0.08;
                const topY = height - stemHeight;

                graphics.lineStyle(6, 0x789443, 0.95);
                graphics.beginPath();
                graphics.moveTo(plant.x, height);
                graphics.lineTo(topX, topY);
                graphics.strokePath();

                [0.52, 0.68, 0.84].forEach(heightRatio => {
                    if (growth < heightRatio) return;

                    const branchX = plant.x + (topX - plant.x) * heightRatio;
                    const branchY = height - stemHeight * heightRatio;
                    const earX = branchX + plant.direction * 20;
                    const earY = branchY - 13;
                    graphics.lineStyle(2, 0x9cab48, 0.95);
                    graphics.beginPath();
                    graphics.moveTo(branchX, branchY);
                    graphics.lineTo(earX, earY);
                    graphics.strokePath();

                    graphics.fillStyle(0xf5c451, 0.95);
                    for (let grainIndex = 0; grainIndex < 4; grainIndex++) {
                        graphics.fillCircle(
                            earX + plant.direction * grainIndex * 4,
                            earY - grainIndex * 3,
                            3
                        );
                    }
                });
            });

            super.render(graphics);
        }
    }
})(window);
