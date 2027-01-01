(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    const HOME = { x: 200, y: 150 };
    const AREA = { left: 40, top: 50, width: 310, height: 500, cols: 3, rows: 4, padding: 15 };

    const TIME = {
        warning: 1200,
        radialInterval: 400,
        slimeDelay: 250,
        slimeFlight: 400,
        slimeSquash: 150,
        afterAimed: 500,
        afterDrip: 600,
        target: 800,
        dashFireInterval: 150,
        dashDuration: 1000
    };

    const RADIAL_PATTERN = {
        type: 'radial', ways: 24, speed: 200,
        bulletShape: 'diamond', bulletColor: 'canaria', bulletRadius: 8
    };
    const DASH_RADIAL_PATTERN = {
        type: 'radial', ways: 12, speed: 150,
        bulletShape: 'diamond', bulletColor: 'canaria', bulletRadius: 8
    };
    const AIMED_PATTERN = {
        type: 'aimed-burst', ways: 5, spreadDeg: 60, speed: 275,
        burstCount: 3, burstIntervalMs: 150,
        bulletShape: 'ring', bulletColor: 'sky', bulletRadius: 8
    };
    const SPLASH_PATTERN = {
        type: 'burst', ways: 7, minSpeed: 60, maxSpeed: 140,
        bulletShape: 'blob', bulletColor: 'leaf_green', bulletRadius: 12
    };
    const DRIP = {
        spreadMs: 300,
        pauseMin: 800, pauseMax: 1600,
        speedMin: 120, speedMax: 300,
        gravity: 200
    };

    const between = (min, max) => min + Math.random() * (max - min);

    DanmakuEngine.Stage3MiniBossPhase2 = class Stage3MiniBossPhase2 extends DanmakuEngine.BossBehavior {
        constructor(boss) {
            super(boss);
            this.graphics = boss.scene.add.graphics().setDepth(22);
            this.slimes = [];
            this.drips = [];
            this.target = null;
            this.dashElapsedMs = 0;
            this.dashSpiralCount = 0;
            this._changeState('warning');
        }

        update(dtMs, bulletManager, playerPos) {
            this.elapsedMs += dtMs;
            this._updateMove(dtMs);
            this._updateDrips();
            this[`_update_${this.state}`](dtMs, bulletManager, playerPos);
            this._draw();
        }

        destroy() {
            if (this.graphics) this.graphics.destroy();
            this.graphics = null;
        }

        /* ---------- ステート管理 ---------- */

        _changeState(state) {
            this.state = state;
            this.elapsedMs = 0;
            const enter = this[`_enter_${state}`];
            if (enter) enter.call(this);
        }

        // 予兆を出しながら上部中央へ移動し、radialを3回
        _enter_warning() {
            this.slimes = this._createSlimes();
            this.radialCount = 0;
            this.radialState = {};
            this._moveTo(HOME.x, HOME.y, 1);
        }

        _update_warning(dtMs, bulletManager, playerPos) {
            if (this.radialCount < 5 && this.elapsedMs >= this.radialCount * TIME.radialInterval) {
                bulletManager.firePattern(this.boss.x, this.boss.y, RADIAL_PATTERN, playerPos, { radialOffset: this.radialCount * Math.PI / 24 });
                this.radialCount++;
            }
            if (this.elapsedMs >= TIME.warning) this._changeState('jump');
        }

        // 0.25秒ずつずらしてスライムが飛び込み、着地でばらまく
        _update_jump(dtMs, bulletManager, playerPos) {
            this.slimes.forEach((slime, i) => {
                if (slime.landed || this.elapsedMs < this._slimeStartMs(i) + TIME.slimeFlight) return;
                slime.landed = true;
                this._splash(slime, bulletManager, playerPos);
            });

            const end = this._slimeStartMs(this.slimes.length - 1) + TIME.slimeFlight + TIME.slimeSquash;
            if (this.elapsedMs >= end) this._changeState('aimed');
        }

        // ランダム位置へ移動して、自機狙い5way×3
        _enter_aimed() {
            this.slimes = [];
            this.aimedFired = false;
            this._moveTo(between(70, 330), between(100, 200), 0.8);
        }

        _update_aimed(dtMs, bulletManager, playerPos) {
            if (!this.aimedFired) {
                if (!this._isMoveEnd()) return;
                bulletManager.firePattern(this.boss.x, this.boss.y, AIMED_PATTERN, playerPos);
                this.aimedFired = true;
                this.elapsedMs = 0;
            }
            if (this.elapsedMs >= TIME.afterAimed) this._changeState('waitDrip');
        }

        // 全部垂れ始めてから少し待つ
        _update_waitDrip() {
            if (this.drips.length > 0) {
                this.elapsedMs = 0;
                return;
            }
            if (this.elapsedMs >= TIME.afterDrip) this._changeState('target');
        }

        // 自機の上に予兆を出す（位置はここで固定）
        _update_target(dtMs, bulletManager, playerPos) {
            if (!this.target) this.target = { x: playerPos.x, y: playerPos.y };
            if (this.elapsedMs >= TIME.target) this._changeState('dash');
        }

        _enter_dash() {
            // 進行方向は突進開始時に決める
            this.dashAngle = Math.atan2(this.target.y - this.boss.y, this.target.x - this.boss.x);
            this.dashElapsedMs = 0;
            this.dashSpiralCount = 0;
            this._moveTo(this.target.x, this.target.y, TIME.dashDuration / 1000);
        }

        _update_dash(dtMs, bulletManager, playerPos) {
            this.dashElapsedMs += dtMs;

            if(this.dashElapsedMs >= TIME.dashFireInterval){
                const offset = Math.PI / 180 * between(-10, 10),
                    speed = DASH_RADIAL_PATTERN.speed * (1.0 - 0.25 * this.dashSpiralCount);
                bulletManager.firePattern(this.boss.x, this.boss.y, {...DASH_RADIAL_PATTERN, spped: speed}, playerPos, {radialOffset: offset});

                this.dashElapsedMs = 0;
            }

            if (this._isMoveEnd()) this._changeState('return');
        }

        _enter_return() {
            this.target = null;
            this._moveTo(HOME.x, HOME.y, 1);
        }

        _update_return() {
            if (this._isMoveEnd()) this._changeState('warning');
        }

        /* ---------- 移動 ---------- */

        _moveTo(x, y, duration) {
            this.boss.setMoveData({
                pattern: 'move_target_pos',
                startX: this.boss.x,
                startY: this.boss.y,
                targetX: x,
                targetY: y,
                duration
            });
            this.moving = true;
        }

        _updateMove(dtMs) {
            if (!this.moving) return;
            this.boss.move(dtMs / 1000);
            if (this.boss.moveData.isEnd) this.moving = false;
        }

        _isMoveEnd() {
            return !this.moving;
        }

        /* ---------- スライムと弾 ---------- */

        _createSlimes() {
            const cellW = AREA.width / AREA.cols;
            const cellH = AREA.height / AREA.rows;
            const screenW = DanmakuEngine.CONFIG.WIDTH;
            const slimes = [];
            for (let row = 0; row < AREA.rows; row++) {
                for (let col = 0; col < AREA.cols; col++) {
                    slimes.push({
                        x: AREA.left + col * cellW + between(AREA.padding, cellW - AREA.padding),
                        y: AREA.top + row * cellH + between(AREA.padding, cellH - AREA.padding),
                        startX: col === 0 ? -30 : screenW + 30,
                        landed: false
                    });
                }
            }
            // 着地順をシャッフル
            for (let i = slimes.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [slimes[i], slimes[j]] = [slimes[j], slimes[i]];
            }
            return slimes;
        }

        _slimeStartMs(index) {
            return Math.floor(index / 1) * TIME.slimeDelay;  // 1匹ずつ
        }

        _splash(slime, bulletManager, playerPos) {
            const bullets = bulletManager.firePattern(slime.x, slime.y, SPLASH_PATTERN, playerPos);
            bullets.forEach(bullet => {
                if (!bullet) return;
                bullet.motion = {
                    type: 'pauseThenResume',
                    moveMs: DRIP.spreadMs,
                    pauseMs: between(DRIP.pauseMin, DRIP.pauseMax),
                    elapsedMs: 0
                };
                this.drips.push({ bullet, generation: bullet.generation });
            });
        }

        // 停止が終わった弾を、真下への落下に切り替える
        _updateDrips() {
            this.drips = this.drips.filter(({ bullet, generation }) => {
                if (!bullet.active || bullet.generation !== generation) return false;
                if (bullet.motion) return true;
                bullet.vx = 0;
                bullet.vy = 0;
                bullet.speed = between(DRIP.speedMin, DRIP.speedMax);
                bullet.gravityAcceleration = DRIP.gravity;
                bullet.angle = Math.PI / 2;
                return false;
            });
        }

        /* ---------- 描画（見た目だけ。当たり判定なし） ---------- */

        _draw() {
            const g = this.graphics;
            g.clear();
            const blink = Math.floor(performance.now() / 120) % 2 === 0 ? 0.9 : 0.35;

            this.slimes.forEach((slime, i) => {
                const jumpMs = this.state === 'jump' ? this.elapsedMs - this._slimeStartMs(i) : -1;
                if (!slime.landed) this._drawWarning(slime.x, slime.y, 24, blink);
                if (jumpMs < 0 || jumpMs > TIME.slimeFlight + TIME.slimeSquash) return;

                const t = Math.min(1, jumpMs / TIME.slimeFlight);
                const x = slime.startX + (slime.x - slime.startX) * t;
                const y = slime.y - Math.sin(Math.PI * t) * 120;
                this._drawSlime(x, y, slime.landed);
            });

            if (this.target) this._drawReticle(this.target.x, this.target.y);
        }

        // カラスの予兆処理がある場合は、ここを差し替える
        _drawWarning(x, y, radius, alpha) {
            const g = this.graphics;
            g.fillStyle(0xff3040, alpha * 0.25);
            g.fillCircle(x, y, radius);
            g.lineStyle(2, 0xff3040, alpha);
            g.strokeCircle(x, y, radius);
        }

        _drawReticle(x, y) {
            const isDash = this.state === 'dash';
            const alpha = isDash || Math.floor(this.elapsedMs / 180) % 2 === 1 ? 1 : 0;
            const size = 6;
            let width = 20;

            if (isDash) {
                const duration = TIME.dashDuration;  // _enter_dash の 0.5秒に合わせる
                const t = Math.max(0, Math.min(1, (duration - this.elapsedMs) / duration));
                const curved = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
                width = curved * 60;
            }
            if (width < 5) return;

            const g = this.graphics;
            g.lineStyle(size, 0xff5252, alpha);
            g.beginPath();
            for (const sx of [-1, 1]) {
                for (const sy of [-1, 1]) {
                    const cx = x + sx * width;
                    const cy = y + sy * width;
                    g.moveTo(cx, cy - sy * size);
                    g.lineTo(cx, cy + sy * size / 2);
                    g.moveTo(cx, cy);
                    g.lineTo(cx - sx * size, cy);
                }
            }
            g.strokePath();
        }

        _drawSlime(x, y, squashed) {
            const g = this.graphics;
            const w = squashed ? 52 : 34;
            const h = squashed ? 16 : 28;
            g.fillStyle(0x83e272, 0.9);
            g.fillEllipse(x, y, w, h);
            g.fillStyle(0x14331c, 1);
            g.fillCircle(x - 6, y - 2, 2.5);
            g.fillCircle(x + 6, y - 2, 2.5);
        }
    };
})(window);