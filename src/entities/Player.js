(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.Player = class Player {
        constructor(scene, bulletManager) {
            this.scene = scene;
            this.bulletManager = bulletManager;
            const cfg = DanmakuEngine.CONFIG;
            const pCfg = cfg.PLAYER;

            this.x = pCfg.START_X;
            this.y = pCfg.START_Y;
            this.hp = pCfg.MAX_HP;
            this.maxHp = pCfg.MAX_HP;
            this.bombs = pCfg.INITIAL_BOMBS;
            this.hitboxRadius = pCfg.HITBOX_RADIUS;
            this.grazeRadius = pCfg.GRAZE_RADIUS;

            this.invincibleTimer = 0;
            this.shotTimer = 0;
            this.alive = true;
            this.autoFire = true;
            this.godMode = false;
            this.showHitboxAlways = false;
            this.isFocused = false;

            this.graphics = scene.add.graphics().setDepth(30);

            this._setupInput();
        }

        _setupInput() {
            const input = this.scene.input;
            this.cursors = input.keyboard.createCursorKeys();
            this.keys = input.keyboard.addKeys({
                W: Phaser.Input.Keyboard.KeyCodes.W,
                A: Phaser.Input.Keyboard.KeyCodes.A,
                S: Phaser.Input.Keyboard.KeyCodes.S,
                D: Phaser.Input.Keyboard.KeyCodes.D,
                SHIFT: Phaser.Input.Keyboard.KeyCodes.SHIFT,
                B: Phaser.Input.Keyboard.KeyCodes.B,
                X: Phaser.Input.Keyboard.KeyCodes.X
            });

            // スマホ・マウス向け相対ドラッグ操作（指で自機が隠れない）
            this.dragging = false;
            this.lastPointerX = 0;
            this.lastPointerY = 0;

            input.on('pointerdown', (pointer) => {
                this.dragging = true;
                this.lastPointerX = pointer.x;
                this.lastPointerY = pointer.y;
            });

            input.on('pointermove', (pointer) => {
                if (!this.dragging || !this.alive) return;
                const dx = pointer.x - this.lastPointerX;
                const dy = pointer.y - this.lastPointerY;
                this.lastPointerX = pointer.x;
                this.lastPointerY = pointer.y;
                this.x += dx;
                this.y += dy;
                this._clampPosition();
            });

            input.on('pointerup', () => {
                this.dragging = false;
            });
        }

        reset() {
            const pCfg = DanmakuEngine.CONFIG.PLAYER;
            this.x = pCfg.START_X;
            this.y = pCfg.START_Y;
            this.hp = this.maxHp;
            this.bombs = pCfg.INITIAL_BOMBS;
            this.invincibleTimer = 0;
            this.shotTimer = 0;
            this.alive = true;
            this.dragging = false;
        }

        update(dtMs) {
            if (!this.alive) {
                this.graphics.clear();
                return;
            }

            const dtSec = dtMs / 1000;
            const pCfg = DanmakuEngine.CONFIG.PLAYER;

            this.isFocused = !!(this.keys.SHIFT && this.keys.SHIFT.isDown);
            const speed = this.isFocused ? pCfg.FOCUS_SPEED : pCfg.SPEED;

            let vx = 0;
            let vy = 0;
            if (this.cursors.left.isDown || this.keys.A.isDown) vx -= 1;
            if (this.cursors.right.isDown || this.keys.D.isDown) vx += 1;
            if (this.cursors.up.isDown || this.keys.W.isDown) vy -= 1;
            if (this.cursors.down.isDown || this.keys.S.isDown) vy += 1;

            if (vx !== 0 || vy !== 0) {
                const len = Math.hypot(vx, vy);
                this.x += (vx / len) * speed * dtSec;
                this.y += (vy / len) * speed * dtSec;
                this._clampPosition();
            }

            if (Phaser.Input.Keyboard.JustDown(this.keys.B) || Phaser.Input.Keyboard.JustDown(this.keys.X)) {
                this.scene.useBomb();
            }

            if (this.invincibleTimer > 0) {
                this.invincibleTimer = Math.max(0, this.invincibleTimer - dtMs);
            }

            if (this.autoFire) {
                this.shotTimer += dtMs;
                if (this.shotTimer >= pCfg.SHOT_INTERVAL_MS) {
                    this.shotTimer -= pCfg.SHOT_INTERVAL_MS;
                    this._fireShot();
                }
            }

            this.render();
        }

        _fireShot() {
            // メインショット（正面2列）
            this.bulletManager.spawnPlayerBullet(this.x - 9, this.y - 14, 0, -680, 1, '#4fc3f7', 4);
            this.bulletManager.spawnPlayerBullet(this.x + 9, this.y - 14, 0, -680, 1, '#4fc3f7', 4);

            // 低速時は集中、通常時はやや広めにサブショット
            const sideVx = this.isFocused ? 45 : 130;
            this.bulletManager.spawnPlayerBullet(this.x - 14, this.y - 6, -sideVx, -640, 0.7, '#81d4fa', 3);
            this.bulletManager.spawnPlayerBullet(this.x + 14, this.y - 6, sideVx, -640, 0.7, '#81d4fa', 3);
        }

        _clampPosition() {
            const cfg = DanmakuEngine.CONFIG;
            const margin = 16;
            this.x = Phaser.Math.Clamp(this.x, margin, cfg.WIDTH - margin);
            this.y = Phaser.Math.Clamp(this.y, margin, cfg.HEIGHT - margin);
        }

        takeDamage() {
            if (!this.alive || this.invincibleTimer > 0 || this.godMode) {
                return false;
            }
            this.hp -= 1;
            this.invincibleTimer = DanmakuEngine.CONFIG.PLAYER.INVINCIBLE_MS;
            if (this.hp <= 0) {
                this.hp = 0;
                this.alive = false;
            }
            return true;
        }

        render() {
            const g = this.graphics;
            g.clear();

            // 無敵時間中の点滅
            if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer / 70) % 2 === 0) {
                return;
            }

            // 機体本体（図形：将来画像に差し替え予定）
            DanmakuEngine.ShapeRenderer.drawShape(g, 'triangle_up', this.x, this.y, 16, '#29b6f6', {
                strokeColor: '#e1f5fe',
                strokeWidth: 2
            });

            // 左右ウィング装飾
            g.fillStyle(0x0288d1, 0.9);
            g.fillTriangle(this.x - 16, this.y + 12, this.x - 6, this.y, this.x - 6, this.y + 14);
            g.fillTriangle(this.x + 16, this.y + 12, this.x + 6, this.y, this.x + 6, this.y + 14);

            // 当たり判定コア（低速時またはデバッグ設定時に強調表示）
            if (this.isFocused || this.showHitboxAlways) {
                g.lineStyle(1.5, 0xffffff, 0.9);
                g.strokeCircle(this.x, this.y + 1, this.hitboxRadius + 2);
                g.fillStyle(0xff1744, 1);
                g.fillCircle(this.x, this.y + 1, this.hitboxRadius);
            } else {
                g.fillStyle(0xffffff, 0.85);
                g.fillCircle(this.x, this.y + 1, this.hitboxRadius * 0.75);
            }
        }

        destroy() {
            this.graphics.destroy();
        }
    };
})(window);
