(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    /**
     * 図形描画ユーティリティ
     * 将来的に画像スプライトへ差し替える際は、このレイヤーをSprite管理に置き換えるだけで済む設計
     */
    DanmakuEngine.ShapeRenderer = {
        parseColor: function (colorValue, fallback) {
            if (typeof colorValue === 'number') {
                return colorValue;
            }
            if (typeof colorValue === 'string') {
                const cleaned = colorValue.trim().replace('#', '');
                const parsed = parseInt(cleaned, 16);
                if (!Number.isNaN(parsed)) {
                    return parsed;
                }
            }
            return fallback !== undefined ? fallback : 0xffffff;
        },

        /**
         * 指定の図形を Graphics コンテキストの (x, y) 中心に描画する
         */
        drawShape: function (graphics, shape, x, y, radius, color, options) {
            const opts = options || {};
            const fillColor = this.parseColor(color, 0xffffff);
            const alpha = opts.alpha !== undefined ? opts.alpha : 1;
            const strokeColor = opts.strokeColor !== undefined ? this.parseColor(opts.strokeColor) : 0xffffff;
            const strokeWidth = opts.strokeWidth !== undefined ? opts.strokeWidth : 1.5;

            graphics.fillStyle(fillColor, alpha);
            if (strokeWidth > 0) {
                graphics.lineStyle(strokeWidth, strokeColor, alpha * 0.9);
            }

            switch (shape) {
                case 'triangle_up': {
                    const x1 = x;
                    const y1 = y - radius;
                    const x2 = x + radius * 0.85;
                    const y2 = y + radius * 0.8;
                    const x3 = x - radius * 0.85;
                    const y3 = y + radius * 0.8;
                    graphics.fillTriangle(x1, y1, x2, y2, x3, y3);
                    if (strokeWidth > 0) graphics.strokeTriangle(x1, y1, x2, y2, x3, y3);
                    break;
                }
                case 'triangle_down': {
                    const x1 = x;
                    const y1 = y + radius;
                    const x2 = x - radius * 0.85;
                    const y2 = y - radius * 0.8;
                    const x3 = x + radius * 0.85;
                    const y3 = y - radius * 0.8;
                    graphics.fillTriangle(x1, y1, x2, y2, x3, y3);
                    if (strokeWidth > 0) graphics.strokeTriangle(x1, y1, x2, y2, x3, y3);
                    break;
                }
                case 'diamond': {
                    const pts = [
                        { x: x, y: y - radius },
                        { x: x + radius * 0.8, y: y },
                        { x: x, y: y + radius },
                        { x: x - radius * 0.8, y: y }
                    ];
                    this._fillAndStrokePoly(graphics, pts, strokeWidth > 0);
                    break;
                }
                case 'hexagon': {
                    const pts = this._regularPolygonPoints(x, y, radius, 6, Math.PI / 6);
                    this._fillAndStrokePoly(graphics, pts, strokeWidth > 0);
                    break;
                }
                case 'star': {
                    const pts = [];
                    for (let i = 0; i < 10; i++) {
                        const r = i % 2 === 0 ? radius : radius * 0.48;
                        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
                        pts.push({
                            x: x + Math.cos(angle) * r,
                            y: y + Math.sin(angle) * r
                        });
                    }
                    this._fillAndStrokePoly(graphics, pts, strokeWidth > 0);
                    break;
                }
                case 'square': {
                    const half = radius * 0.85;
                    graphics.fillRect(x - half, y - half, half * 2, half * 2);
                    if (strokeWidth > 0) graphics.strokeRect(x - half, y - half, half * 2, half * 2);
                    break;
                }
                case 'boss_core': {
                    // 外殻（八角形）
                    const outerPts = this._regularPolygonPoints(x, y, radius, 8, Math.PI / 8);
                    this._fillAndStrokePoly(graphics, outerPts, strokeWidth > 0);
                    // 左右のウィング
                    const accent = this.parseColor(opts.accentColor, 0xff9100);
                    graphics.fillStyle(accent, alpha);
                    graphics.fillTriangle(x - radius * 0.7, y - 10, x - radius * 1.45, y + 6, x - radius * 0.55, y + 18);
                    graphics.fillTriangle(x + radius * 0.7, y - 10, x + radius * 1.45, y + 6, x + radius * 0.55, y + 18);
                    // 中央コア
                    graphics.fillStyle(0xffffff, alpha);
                    graphics.fillCircle(x, y, radius * 0.32);
                    break;
                }
                case 'circle':
                default: {
                    graphics.fillCircle(x, y, radius);
                    if (strokeWidth > 0) graphics.strokeCircle(x, y, radius);
                    break;
                }
            }
        },

        _regularPolygonPoints: function (cx, cy, radius, sides, offsetAngle) {
            const pts = [];
            for (let i = 0; i < sides; i++) {
                const a = (offsetAngle || 0) + (i * Math.PI * 2) / sides;
                pts.push({
                    x: cx + Math.cos(a) * radius,
                    y: cy + Math.sin(a) * radius
                });
            }
            return pts;
        },

        _fillAndStrokePoly: function (graphics, pts, doStroke) {
            graphics.beginPath();
            graphics.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
                graphics.lineTo(pts[i].x, pts[i].y);
            }
            graphics.closePath();
            graphics.fillPath();
            if (doStroke) {
                graphics.strokePath();
            }
        }
    };
})(window);
