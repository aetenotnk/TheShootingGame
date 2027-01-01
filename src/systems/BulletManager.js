(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    function resolveBulletColor(color) {
        const colorMap = DanmakuEngine.BULLET_COLOR_HEX;
        return colorMap && Object.prototype.hasOwnProperty.call(colorMap, color)
            ? colorMap[color]
            : color;
    }

    function resolveOvalBulletColor(color){
        const colorMap = DanmakuEngine.BULLET_COLORS;
        return colorMap && Object.prototype.hasOwnProperty.call(colorMap, color)
            ? colorMap[color]
            : undefined;
    }

    /**
     * オブジェクトプール方式の弾幕マネージャ
     * 自機弾・敵弾の生成、移動、パターン展開、一括図形描画を行う
     */
    DanmakuEngine.BulletManager = class BulletManager {
        constructor(scene) {
            this.scene = scene;
            const cfg = DanmakuEngine.CONFIG;
            this.width = cfg.WIDTH;
            this.height = cfg.HEIGHT;

            this.playerBullets = this._createPool(cfg.BULLET_POOL.PLAYER_MAX);
            this.enemyBullets = this._createPool(cfg.BULLET_POOL.ENEMY_MAX);

            this.playerGraphics = scene.add.graphics().setDepth(15);
            this.enemyGraphics = scene.add.graphics().setDepth(25);

            this.blobLayer = scene.add.container(0, 0).setDepth(20);
            const nodes = scene.renderer.renderNodes;
            if (nodes) {
                if (!nodes.hasNode('FilterMetaball')) {
                    nodes.addNodeConstructor('FilterMetaball', DanmakuEngine.MetaballNode);
                }
                this.blobLayer.enableFilters();
                this.blobLayer.filters.external.add(
                    new DanmakuEngine.MetaballController(this.blobLayer.filterCamera)
                );
            }
        }

        _createPool(size) {
            const pool = new Array(size);
            for (let i = 0; i < size; i++) {
                pool[i] = {
                    active: false,
                    x: 0,
                    y: 0,
                    vx: 0,
                    vy: 0,
                    speed: 0,
                    angularVelocity: 0,
                    gravityAcceleration: 0,
                    radius: 4,
                    width: 8,
                    height: 8,
                    damage: 1,
                    color: 0xffffff,
                    shape: 'circle',
                    image: null,
                    imageSprite: null,
                    coreSprite: null,
                    angle: 0,
                    motion: null,
                    generation: 0,
                    grazed: false
                };
            }
            return pool;
        }

        _acquire(pool) {
            for (let i = 0; i < pool.length; i++) {
                if (!pool[i].active) {
                    return pool[i];
                }
            }
            return null;
        }

        spawnPlayerBullet(x, y, vx, vy, damage, color, radius) {
            const b = this._acquire(this.playerBullets);
            if (!b) return null;
            b.generation++;
            b.active = true;
            b.x = x;
            b.y = y;
            b.vx = vx;
            b.vy = vy;
            b.motion = null;
            b.damage = damage || 1;
            b.color = DanmakuEngine.ShapeRenderer.parseColor(color, 0x4fc3f7);
            b.radius = radius || 4;
            b.shape = 'needle';
            b.angle = Math.atan2(vy, vx);
            return b;
        }

        spawnEnemyBullet(x, y, vx, vy, options) {
            const opts = options || {};
            const angularVelocity = opts.angularVelocity === undefined ? 0 : opts.angularVelocity;
            if (!Number.isFinite(angularVelocity)) {
                throw new RangeError('Enemy bullet angularVelocity must be a finite number.');
            }
            const gravityAcceleration = opts.gravityAcceleration === undefined
                ? 0
                : opts.gravityAcceleration;
            if (!Number.isFinite(gravityAcceleration) || gravityAcceleration < 0) {
                throw new RangeError('Enemy bullet gravityAcceleration must be a finite number greater than or equal to 0.');
            }
            const shape = opts.shape || 'circle';
            const image = opts.image;
            if (shape === 'image') {
                if (typeof image !== 'string' || image.length === 0 || !this.scene.textures.exists(image)) {
                    throw new RangeError(`Enemy bullet image "${image || ''}" is not loaded.`);
                }
            }
            if (shape === 'beam' && !this.scene.textures.exists('bullet_beam')) {
                throw new Error('Enemy bullet beam texture "bullet_beam" is not loaded.');
            }
            const radius = opts.radius === undefined
                ? (shape === 'beam' && opts.height !== undefined ? opts.height / 2 : 5)
                : opts.radius;
            const width = opts.width === undefined ? radius * 2 : opts.width;
            const height = opts.height === undefined ? radius * 2 : opts.height;
            if (
                shape === 'rectangle' &&
                (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0)
            ) {
                throw new RangeError('Rectangle bullet width and height must be finite numbers greater than 0.');
            }
            if (
                shape === 'beam' &&
                (!Number.isFinite(radius) || radius <= 0 ||
                    !Number.isFinite(width) || width <= 0 ||
                    !Number.isFinite(height) || height <= 0)
            ) {
                throw new RangeError('Beam bullet radius, length, and width must be finite numbers greater than 0.');
            }
            if(opts.image && !Object.hasOwn(DanmakuEngine.ENEMY_BULLET_BASE_SIZE, opts.image)){
                throw new Error(`ENEMY_BULLET_SIZE does not contain Image Key ${opts.image}`);
            }
            const motion = opts.motion;
            if (motion !== undefined && (motion === null || typeof motion !== 'object' || Array.isArray(motion))) {
                throw new TypeError('Enemy bullet motion must be an object.');
            }
            if (motion && !['pauseThenResume', 'pauseThenVanish'].includes(motion.type)) {
                throw new Error(`Unknown enemy bullet motion "${motion.type || ''}".`);
            }
            if (motion && (!Number.isFinite(motion.pauseMs) || motion.pauseMs < 0)) {
                throw new RangeError('Enemy bullet motion pauseMs must be a finite number greater than or equal to 0.');
            }

            const b = this._acquire(this.enemyBullets);
            if (!b) return null;
            b.generation++;
            b.active = true;
            b.x = x;
            b.y = y;
            b.vx = vx;
            b.vy = vy;
            b.speed = Math.hypot(vx, vy);
            b.angularVelocity = angularVelocity;
            b.gravityAcceleration = gravityAcceleration;
            b.radius = radius;
            b.width = width;
            b.height = height;
            if(shape === 'oval'){
                const color = resolveOvalBulletColor(opts.color);
                b.color = color === undefined ? DanmakuEngine.BULLET_COLORS.yellow : color;
            }
            else{
                const color = resolveBulletColor(opts.color);
                b.color = DanmakuEngine.ShapeRenderer.parseColor(color, 0xff5252);
            }
            b.shape = shape;
            b.image = image || null;
            b.angle = Math.atan2(vy, vx);
            b.grazed = false;
            b.motion = motion && (motion.pauseMs > 0 || motion.type === 'pauseThenVanish')
                ? {
                    type: motion.type,
                    pauseMs: motion.pauseMs,
                    moveMs: motion.moveMs || 0,
                    elapsedMs: 0,
                    resumeVx: vx,
                    resumeVy: vy
                }
                : null;
            b.delayMs = opts.delay || 0;
            b.deadDelay = opts.deadDelay || (shape === "rectangle" ? 500 : 0);
            b.deadTimer = b.deadDelay;
            return b;
        }

        /**
         * 弾幕パターン定義に基づいて弾を発射する
         * @param {number} x 発射元X
         * @param {number} y 発射元Y
         * @param {object} pattern 弾幕パターンオブジェクト
         * @param {object} target {x, y} 自機位置
         * @param {object} state 発射元固有の状態（spiral角度など）
         * @returns {Array} 生成した弾リスト
         */
        firePattern(x, y, pattern, target, state) {
            if (!pattern) return [];
            const ways = Math.max(1, pattern.ways || 1);
            const speed = pattern.speed || 180;
            const shape = pattern.bulletShape || pattern.shape || 'circle';
            const hasBeamLength = pattern.bulletLength !== undefined;
            const hasBeamWidth = pattern.bulletWidth !== undefined;
            if (shape === 'beam' && hasBeamLength !== hasBeamWidth) {
                throw new RangeError('Beam bulletLength and bulletWidth must be specified together.');
            }
            const beamLength = hasBeamLength ? Number(pattern.bulletLength) : undefined;
            const beamWidth = hasBeamWidth ? Number(pattern.bulletWidth) : undefined;
            if (
                shape === 'beam' &&
                hasBeamLength &&
                (!Number.isFinite(beamLength) || beamLength <= 0 ||
                    !Number.isFinite(beamWidth) || beamWidth <= 0)
            ) {
                throw new RangeError('Beam bulletLength and bulletWidth must be finite numbers greater than 0.');
            }
            const bulletRadius = pattern.bulletRadius === undefined
                ? (shape === 'beam' && beamWidth !== undefined ? beamWidth / 2 : 5)
                : pattern.bulletRadius;
            const bulletOpts = {
                radius: bulletRadius,
                color: resolveBulletColor(pattern.bulletColor) || '#ff5252',
                shape,
                image: pattern.image,
                motion: pattern.motion,
                deadDelay: pattern.deadDelay,
                ...(shape === 'beam'
                    ? {
                        width: beamLength === undefined ? bulletRadius * 4 : beamLength,
                        height: beamWidth === undefined ? bulletRadius * 2 : beamWidth
                    }
                    : {})
            };
            const bulletList = [];

            const type = pattern.type || 'aimed';

            if (type === 'aimed') {
                const baseAngle = target
                    ? Math.atan2(target.y - y, target.x - x)
                    : Math.PI / 2;
                bulletList.push(...this._spawnFan(x, y, baseAngle, ways, pattern.spreadDeg || 0, speed, bulletOpts));
            } else if (type === 'aimed-burst') {
                const burstCount = pattern.burstCount === undefined ? 3 : Number(pattern.burstCount);
                const burstIntervalMs = pattern.burstIntervalMs === undefined
                    ? 120
                    : Number(pattern.burstIntervalMs);
                const intervalMs = pattern.intervalMs === undefined ? 1400 : Number(pattern.intervalMs);
                const lastShotOffsetMs = (burstCount - 1) * burstIntervalMs;
                if (
                    !Number.isInteger(burstCount) ||
                    burstCount < 1 ||
                    !Number.isFinite(burstIntervalMs) ||
                    burstIntervalMs < 0 ||
                    (burstCount > 1 && burstIntervalMs === 0) ||
                    !Number.isFinite(intervalMs) ||
                    intervalMs <= 0 ||
                    intervalMs < lastShotOffsetMs
                ) {
                    throw new RangeError('Invalid aimed-burst timing or burstCount.');
                }

                const baseAngle = target
                    ? Math.atan2(target.y - y, target.x - x)
                    : Math.PI / 2;
                for (let shot = 0; shot < burstCount; shot++) {
                    const delayMs = shot * burstIntervalMs;
                    bulletList.push(...this._spawnFan(
                        x,
                        y,
                        baseAngle,
                        ways,
                        pattern.spreadDeg || 0,
                        speed,
                        bulletOpts,
                        delayMs
                    ));
                }
            }  else if (type === 'radial-burst') {
                const burstCount = pattern.burstCount === undefined ? 3 : Number(pattern.burstCount);
                const burstIntervalMs = pattern.burstIntervalMs === undefined
                    ? 120
                    : Number(pattern.burstIntervalMs);
                const intervalMs = pattern.intervalMs === undefined ? 1400 : Number(pattern.intervalMs);
                const lastShotOffsetMs = (burstCount - 1) * burstIntervalMs;
                if (
                    !Number.isInteger(burstCount) ||
                    burstCount < 1 ||
                    !Number.isFinite(burstIntervalMs) ||
                    burstIntervalMs < 0 ||
                    (burstCount > 1 && burstIntervalMs === 0) ||
                    !Number.isFinite(intervalMs) ||
                    intervalMs <= 0 ||
                    intervalMs < lastShotOffsetMs
                ) {
                    throw new RangeError('Invalid radial-burst timing or burstCount.');
                }

                const baseAngle = Phaser.Math.DegToRad(pattern.baseAngleDeg !== undefined ? pattern.baseAngleDeg : 90);
                const spreadDeg = ways > 1 ? 360 - 360 / ways : 0;
                for (let shot = 0; shot < burstCount; shot++) {
                    const delayMs = shot * burstIntervalMs;
                    bulletList.push(...this._spawnFan(
                        x,
                        y,
                        baseAngle,
                        ways,
                        spreadDeg || 0,
                        speed,
                        bulletOpts,
                        delayMs
                    ));
                }
            } else if (type === 'spread') {
                const baseAngle = Phaser.Math.DegToRad(pattern.baseAngleDeg !== undefined ? pattern.baseAngleDeg : 90);
                bulletList.push(...this._spawnFan(x, y, baseAngle, ways, pattern.spreadDeg || 60, speed, bulletOpts));
            } else if (type === 'radial') {
                const offset = state && state.radialOffset ? state.radialOffset : 0;
                for (let i = 0; i < ways; i++) {
                    const angle = offset + (i * Math.PI * 2) / ways;
                    bulletList.push(this.spawnEnemyBullet(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, bulletOpts));
                }
                if (state) {
                    state.radialOffset = (offset + 0.15) % (Math.PI * 2);
                }
            } else if (type === 'spiral') {
                const curAngle = state && state.spiralAngle !== undefined ? state.spiralAngle : 0;
                for (let i = 0; i < ways; i++) {
                    const angle = curAngle + (i * Math.PI * 2) / ways;
                    bulletList.push(this.spawnEnemyBullet(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, bulletOpts));
                }
                if (state) {
                    const step = Phaser.Math.DegToRad(pattern.angularStepDeg !== undefined ? pattern.angularStepDeg : 18);
                    state.spiralAngle = (curAngle + step) % (Math.PI * 2);
                }
            } else if (type === 'burst') {
                const minS = pattern.minSpeed || speed * 0.75;
                const maxS = pattern.maxSpeed || speed * 1.25;
                for (let i = 0; i < ways; i++) {
                    const angle = Math.random() * Math.PI * 2;
                    const s = minS + Math.random() * (maxS - minS);
                    bulletList.push(this.spawnEnemyBullet(x, y, Math.cos(angle) * s, Math.sin(angle) * s, bulletOpts));
                }
            } else if (type === 'parabola') {
                const parabolaWays = Number(pattern.ways);
                const minSpeed = Number(pattern.minSpeed);
                const maxSpeed = Number(pattern.maxSpeed);
                const gravityAcceleration = pattern.gravityAcceleration === undefined
                    ? 100
                    : Number(pattern.gravityAcceleration);
                const baseAngleDeg = pattern.baseAngleDeg === undefined
                    ? 270
                    : Number(pattern.baseAngleDeg);
                const spreadDeg = pattern.spreadDeg === undefined
                    ? 90
                    : Number(pattern.spreadDeg);
                if (!Number.isInteger(parabolaWays) || parabolaWays < 1) {
                    throw new RangeError('Parabola pattern ways must be a positive integer.');
                }
                if (
                    !Number.isFinite(minSpeed) ||
                    minSpeed < 0 ||
                    !Number.isFinite(maxSpeed) ||
                    maxSpeed <= 0 ||
                    maxSpeed < minSpeed
                ) {
                    throw new RangeError('Parabola pattern speeds must satisfy 0 <= minSpeed <= maxSpeed and maxSpeed > 0.');
                }
                if (!Number.isFinite(gravityAcceleration) || gravityAcceleration < 0) {
                    throw new RangeError('Parabola pattern gravityAcceleration must be a finite number greater than or equal to 0.');
                }
                if (!Number.isFinite(baseAngleDeg) || !Number.isFinite(spreadDeg) || spreadDeg < 0) {
                    throw new RangeError('Parabola pattern angles must be finite and spreadDeg must be greater than or equal to 0.');
                }
                const minAngleDeg = baseAngleDeg - spreadDeg / 2;
                for (let i = 0; i < parabolaWays; i++) {
                    const angleDeg = minAngleDeg + Math.random() * spreadDeg;
                    const angle = Phaser.Math.DegToRad(angleDeg);
                    const bulletSpeed = minSpeed + Math.random() * (maxSpeed - minSpeed);
                    const vx = Math.cos(angle) * bulletSpeed;
                    const vy = Math.sin(angle) * bulletSpeed;
                    bulletList.push(this.spawnEnemyBullet(
                        x,
                        y,
                        vx,
                        vy,
                        {
                            ...bulletOpts,
                            gravityAcceleration: gravityAcceleration
                        }
                    ));
                }
            }

            // 共通発射エフェクト
            if(type !== 'none'){
                this.scene.createMuzzleEffect(x, y);
            }

            // n点バースト
            if(type === 'aimed-burst'){
                // 1回目は共通で表示しているので2回目以降
                for(let i = 1; i < pattern.burstCount; i++){
                    this.scene.createMuzzleEffect(x, y, 1, 0.5, pattern.burstIntervalMs * i);
                }
            }

            return bulletList;
        }

        _spawnFan(x, y, centerAngle, ways, spreadDeg, speed, bulletOpts, delayMs) {
            const options = delayMs > 0
                ? Object.assign({}, bulletOpts, { delay: delayMs })
                : bulletOpts;
            if (ways === 1) {
                return [this.spawnEnemyBullet(x, y, Math.cos(centerAngle) * speed, Math.sin(centerAngle) * speed, options)]
            }
            const spreadRad = Phaser.Math.DegToRad(spreadDeg !== undefined ? spreadDeg : 30);
            const start = centerAngle - spreadRad / 2;
            const step = spreadRad / (ways - 1);
            const bulletList = [];
            for (let i = 0; i < ways; i++) {
                const a = start + step * i;
                bulletList.push(this.spawnEnemyBullet(x, y, Math.cos(a) * speed, Math.sin(a) * speed, options));
            }

            return bulletList;
        }

        update(dtSec) {
            this._updatePool(this.playerBullets, dtSec, 24);
            this._updatePool(this.enemyBullets, dtSec, 32);
            this.render();
        }

        _updatePool(pool, dtSec, margin) {
            const w = this.width;
            const h = this.height;
            const dtMs = dtSec * 1000;
            for (let i = 0; i < pool.length; i++) {
                const b = pool[i];
                if (!b.active){
                    if (Number.isFinite(b.deadTimer) && b.deadTimer > 0) {
                        b.deadTimer -= dtMs;
                    }
                    continue;
                }
                let moveDtSec = dtSec;
                if(b.delayMs > 0){
                    const moveDtMs = dtMs - b.delayMs;
                    b.delayMs = Math.max(0, b.delayMs - dtMs);
                    if (moveDtMs <= 0) continue;
                    moveDtSec = moveDtMs / 1000;
                }
                moveDtSec = this._getMotionDtSec(b, moveDtSec);
                if (moveDtSec <= 0) continue;
                if (b.gravityAcceleration > 0) {
                    const maxDownwardVelocity = Math.sqrt(Math.max(
                        0,
                        b.speed * b.speed - b.vx * b.vx
                    ));
                    const accelerationTime = Math.min(
                        moveDtSec,
                        Math.max(0, (maxDownwardVelocity - b.vy) / b.gravityAcceleration)
                    );
                    b.y += b.vy * accelerationTime +
                        0.5 * b.gravityAcceleration * accelerationTime * accelerationTime;
                    b.vy += b.gravityAcceleration * accelerationTime;

                    const remainingTime = moveDtSec - accelerationTime;
                    if (remainingTime > 0 || b.vy >= maxDownwardVelocity) {
                        b.vy = maxDownwardVelocity;
                        b.gravityAcceleration = 0;
                        b.y += b.vy * remainingTime;
                    }
                    b.x += b.vx * moveDtSec;
                    b.angle = Math.atan2(b.vy, b.vx);
                } else if (b.angularVelocity !== 0) {
                    const newAngle = b.angle + b.angularVelocity * moveDtSec;
                    const targetAngle = b.vx > 0 ? 80 : 100;

                    if (!DanmakuEngine.crossAngle(b.angle, newAngle, targetAngle)) {
                        b.angle = newAngle;
                    }
                    b.vx = Math.cos(b.angle) * b.speed;
                    b.vy = Math.sin(b.angle) * b.speed;
                    b.x += b.vx * moveDtSec;
                    b.y += b.vy * moveDtSec;
                } else {
                    b.x += b.vx * moveDtSec;
                    b.y += b.vy * moveDtSec;
                }
                if (b.x < -margin || b.x > w + margin || b.y < -margin || b.y > h + margin) {
                    b.active = false;
                }
            }
        }

        _getMotionDtSec(bullet, dtSec) {
            const motion = bullet.motion;
            if (!motion) return dtSec;

            const start = motion.elapsedMs;
            const end = start + dtSec * 1000;
            const pauseEnd = motion.moveMs + motion.pauseMs;
            motion.elapsedMs = end;

            // このフレームのうち、停止期間に重なる時間を引く
            const pausedMs = Math.max(0, Math.min(end, pauseEnd) - Math.max(start, motion.moveMs));
            if (end >= pauseEnd) {
                if (motion.type === 'pauseThenVanish') bullet.active = false;
                bullet.motion = null;
            }
            return dtSec - pausedMs / 1000;
        }

        clearEnemyBullets() {
            for (let i = 0; i < this.enemyBullets.length; i++) {
                const b = this.enemyBullets[i];
                if(b.active){
                    this.scene.createEraseBulletEffect(b.x, b.y);
                }
                b.active = false;
            }
        }

        clearAll() {
            for (let i = 0; i < this.playerBullets.length; i++) {
                this.playerBullets[i].active = false;
            }
            this.clearEnemyBullets();
            this.playerGraphics.clear();
            this.enemyGraphics.clear();
        }

        getActiveCounts() {
            let playerCount = 0;
            let enemyCount = 0;
            for (let i = 0; i < this.playerBullets.length; i++) {
                if (this.playerBullets[i].active) playerCount++;
            }
            for (let i = 0; i < this.enemyBullets.length; i++) {
                if (this.enemyBullets[i].active) enemyCount++;
            }
            return { player: playerCount, enemy: enemyCount };
        }

        render() {
            // 自機弾の描画
            const pg = this.playerGraphics;
            pg.clear();
            for (let i = 0; i < this.playerBullets.length; i++) {
                const b = this.playerBullets[i];
                if (!b.active) continue;
                pg.fillStyle(b.color, 0.85);
                pg.fillRect(b.x - 2, b.y - 8, 4, 16);
                pg.fillStyle(0xffffff, 0.95);
                pg.fillRect(b.x - 1, b.y - 6, 2, 12);
            }

            // 敵弾の描画（弾幕シューティングらしく外枠色＋白コアで視認性確保）
            const eg = this.enemyGraphics;
            eg.clear();
            for (let i = 0; i < this.enemyBullets.length; i++) {
                const b = this.enemyBullets[i];
                if (b.imageSprite) b.imageSprite.setVisible(false);
                if (b.coreSprite) b.coreSprite.setVisible(false);
                if (b.blobSprite) b.blobSprite.setVisible(false);
                let alpha = 1.0;
                if (b.delayMs > 0) continue;
                if (!b.active){
                    if(b.deadDelay > 0 && b.deadTimer > 0){
                        const t = b.deadDelay > 0 ? b.deadTimer / b.deadDelay : 1.0;
                        alpha = t * t;
                    }
                    else{
                        continue;
                    }
                }
                const r = b.radius;

                if (b.shape === 'image') {
                    if (!b.imageSprite) {
                        b.imageSprite = this.scene.add.image(b.x, b.y, b.image).setDepth(25);
                    } else if (b.imageSprite.texture.key !== b.image) {
                        b.imageSprite.setTexture(b.image);
                    }
                    const scale = b.radius / DanmakuEngine.ENEMY_BULLET_BASE_SIZE[b.image];
                    b.imageSprite
                        .setPosition(b.x, b.y)
                        .setRotation(b.angle - Math.PI / 2)
                        .setAlpha(alpha)
                        .setVisible(true)
                        .setScale(scale)
                        .clearTint();
                    continue;
                } else if (b.shape === 'diamond') {
                    const cos = Math.cos(b.angle);
                    const sin = Math.sin(b.angle);

                    const points = [
                        { x: -r * 1.3, y: 0 },
                        { x: 0, y: r },
                        { x: r * 1.3, y: 0 },
                        { x: 0, y: -r }
                    ].map((point) => ({
                        x: b.x + point.x * cos - point.y * sin,
                        y: b.y + point.x * sin + point.y * cos
                    }));

                    eg.fillStyle(b.color, 0.95);
                    eg.fillTriangle(
                        points[0].x, points[0].y,
                        points[1].x, points[1].y,
                        points[2].x, points[2].y
                    );
                    eg.fillTriangle(
                        points[0].x, points[0].y,
                        points[2].x, points[2].y,
                        points[3].x, points[3].y
                    );

                    eg.fillStyle(0xffffff, 0.95);
                    eg.fillCircle(b.x, b.y, r * 0.45);
                } else if (b.shape === 'needle') {
                    const cos = Math.cos(b.angle);
                    const sin = Math.sin(b.angle);
                    const nx = -sin;
                    const ny = cos;
                    eg.fillStyle(b.color, 0.95);
                    eg.fillTriangle(
                        b.x + cos * r * 1.8, b.y + sin * r * 1.8,
                        b.x - cos * r * 0.8 + nx * r * 0.7, b.y - sin * r * 0.8 + ny * r * 0.7,
                        b.x - cos * r * 0.8 - nx * r * 0.7, b.y - sin * r * 0.8 - ny * r * 0.7
                    );
                    eg.fillStyle(0xffffff, 0.95);
                    eg.fillCircle(b.x, b.y, r * 0.4);
                } else if (b.shape === 'rectangle') {
                    const halfWidth = b.width / 2;
                    const halfHeight = b.height / 2;
                    const cos = Math.cos(b.angle);
                    const sin = Math.sin(b.angle);
                    const corners = [
                        [-halfWidth, -halfHeight],
                        [halfWidth, -halfHeight],
                        [halfWidth, halfHeight],
                        [-halfWidth, halfHeight]
                    ].map(([x, y]) => ({
                        x: b.x + x * cos - y * sin,
                        y: b.y + x * sin + y * cos
                    }));

                    eg.fillStyle(b.color, 0.95 * alpha);
                    eg.fillTriangle(
                        corners[0].x, corners[0].y,
                        corners[1].x, corners[1].y,
                        corners[2].x, corners[2].y
                    );
                    eg.fillTriangle(
                        corners[0].x, corners[0].y,
                        corners[2].x, corners[2].y,
                        corners[3].x, corners[3].y
                    );
                } else if (b.shape === 'ring') {
                    eg.lineStyle(2.5, b.color, 1);
                    eg.strokeCircle(b.x, b.y, r);
                    eg.fillStyle(0xffffff, 0.95);
                    eg.fillCircle(b.x, b.y, r * 0.48);
                } else if (b.shape === 'beam') {
                    if (!b.imageSprite) {
                        b.imageSprite = this.scene.add.image(b.x, b.y, 'bullet_beam').setDepth(23);
                    } else if (b.imageSprite.texture.key !== 'bullet_beam') {
                        b.imageSprite.setTexture('bullet_beam');
                    }
                    if(!b.coreSprite){
                        b.coreSprite = this.scene.add.image(b.x, b.y, 'bullet_beam_core').setDepth(24);
                    }
                    else if(b.coreSprite.texture.key !== 'bullet_beam_core'){
                        b.coreSprite.setTexture('bullet_beam_core');
                    }
                    b.imageSprite
                        .setDepth(23)
                        .setPosition(b.x, b.y)
                        .setDisplaySize(b.width, b.height * 1.5)
                        .setRotation(b.angle)
                        .setAlpha(alpha)
                        .setVisible(true)
                        .setTint(b.color);
                    b.coreSprite
                        .setDepth(24)
                        .setPosition(b.x, b.y)
                        .setDisplaySize(b.width, b.height * 0.5)
                        .setRotation(b.angle)
                        .setAlpha(alpha * 0.8)
                        .setVisible(true)
                        .setBlendMode(Phaser.BlendModes.ADD);
                } else if (b.shape === 'oval') {
                    if (!b.imageSprite) {
                        b.imageSprite = this.scene.add.image(b.x, b.y, `oval_bullet${b.color}`).setDepth(25);
                    } else if (b.imageSprite.texture.key !== `oval_bullet${b.color}`) {
                        b.imageSprite.setTexture(`oval_bullet${b.color}`);
                    }
                    b.imageSprite
                        .setDepth(25)
                        .setPosition(b.x, b.y)
                        .setDisplaySize(2 * r, 4 * r)
                        .setRotation(b.angle - Math.PI / 2)
                        .setAlpha(alpha)
                        .setVisible(true)
                        .clearTint();
                } else if (b.shape === 'blob') {
                    if (!b.blobSprite) {
                        b.blobSprite = this.scene.add.image(b.x, b.y, 'blob');
                        this.blobLayer.add(b.blobSprite);
                    }
                    b.blobSprite
                        .setPosition(b.x, b.y)
                        .setDisplaySize(r * 4, r * 4)
                        .setTint(b.color)
                        .setAlpha(alpha)
                        .setVisible(true);
                } else {
                    eg.fillStyle(b.color, 0.95 * alpha);
                    eg.fillCircle(b.x, b.y, r);
                    eg.fillStyle(0xffffff, 0.95 * alpha);
                    eg.fillCircle(b.x, b.y, r * 0.5);
                }
            }
        }
    };
})(window);
