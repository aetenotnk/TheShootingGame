(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};
    const DEFAULT_OPTIONS = Object.freeze({
        enabled: true,
        color: '#FFFFFF',
        thickness: 1.5,
        alphaThreshold: 0.1
    });
    const filtersByGameObject = new WeakMap();

    function normalizeOptions(options) {
        if (options !== undefined && (options === null || typeof options !== 'object' || Array.isArray(options))) {
            throw new TypeError('OutlineEffect options must be an object.');
        }

        const settings = Object.assign({}, DEFAULT_OPTIONS, options || {});
        if (typeof settings.enabled !== 'boolean') {
            throw new TypeError('OutlineEffect option "enabled" must be a boolean.');
        }
        if (typeof settings.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(settings.color)) {
            throw new TypeError('OutlineEffect option "color" must be a #RRGGBB string.');
        }
        if (!Number.isFinite(settings.thickness) || settings.thickness <= 0) {
            throw new RangeError('OutlineEffect option "thickness" must be a finite number greater than 0.');
        }
        if (!Number.isFinite(settings.alphaThreshold) || settings.alphaThreshold < 0 || settings.alphaThreshold > 1) {
            throw new RangeError('OutlineEffect option "alphaThreshold" must be between 0 and 1.');
        }

        const hex = settings.color.slice(1);
        settings.outlineColor = [
            parseInt(hex.slice(0, 2), 16) / 255,
            parseInt(hex.slice(2, 4), 16) / 255,
            parseInt(hex.slice(4, 6), 16) / 255,
            1
        ];
        return settings;
    }

    class OutlineFilterController extends Phaser.Filters.Controller {
        constructor(camera, settings) {
            super(camera, 'FilterOutline');
            this.paddingOverride = null;
            this.update(settings);
        }

        update(settings) {
            this.color = settings.color;
            this.outlineColor = settings.outlineColor;
            this.thickness = settings.thickness;
            this.alphaThreshold = settings.alphaThreshold;
        }

        getPadding() {
            if (this.paddingOverride) {
                const override = this.paddingOverride;
                return this.currentPadding.setTo(override.x, override.y, override.width, override.height);
            }

            const padding = Math.ceil(this.thickness) + 1;
            this.currentPadding.left = -padding;
            this.currentPadding.top = -padding;
            this.currentPadding.right = padding;
            this.currentPadding.bottom = padding;
            return this.currentPadding;
        }
    }

    DanmakuEngine.OutlineEffect = {
        defaults: DEFAULT_OPTIONS,

        apply(gameObject, options) {
            if (!gameObject || !gameObject.scene) {
                throw new TypeError('OutlineEffect requires a Scene GameObject.');
            }

            const settings = normalizeOptions(options);
            if (!settings.enabled) {
                this.remove(gameObject);
                return null;
            }

            const renderer = gameObject.scene.renderer;
            if (!renderer || !renderer.gl) return null;
            if (!renderer.renderNodes || !renderer.renderNodes.hasNode('FilterOutline')) {
                throw new Error('FilterOutline RenderNode must be registered before applying the effect.');
            }

            let filter = filtersByGameObject.get(gameObject);
            if (!filter) {
                gameObject.enableFilters();
                gameObject.setRenderFilters(true);
                filter = new OutlineFilterController(gameObject.filterCamera, settings);
                gameObject.filters.external.add(filter);
                filtersByGameObject.set(gameObject, filter);
            } else {
                filter.update(settings);
            }

            return filter;
        },

        remove(gameObject) {
            const filter = filtersByGameObject.get(gameObject);
            if (!filter) return false;

            const filters = gameObject.filters;
            filters.external.remove(filter);
            filter.destroy();
            filtersByGameObject.delete(gameObject);

            if (filters.internal.getActive().length === 0 && filters.external.getActive().length === 0) {
                gameObject.setRenderFilters(false);
            }
            return true;
        }
    };
})(window);
