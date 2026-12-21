(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    function getImmediateOption(options, methodName) {
        if (options === null || typeof options !== 'object' || Array.isArray(options)) {
            throw new TypeError(`${methodName} options must be an object.`);
        }
        if (options.immediate !== undefined && typeof options.immediate !== 'boolean') {
            throw new TypeError(`${methodName} option "immediate" must be a boolean.`);
        }
        return options.immediate === true;
    }

    DanmakuEngine.BossTimer = class BossTimer {
        constructor(intervalMs) {
            if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
                throw new RangeError('BossTimer intervalMs must be a finite number greater than 0.');
            }

            this.intervalMs = intervalMs;
            this.elapsedMs = 0;
            this.running = false;
        }

        start(options = {}) {
            this.elapsedMs = getImmediateOption(options, 'start') ? this.intervalMs : 0;
            this.running = true;
        }

        stop() {
            this.running = false;
        }

        reset(options = {}) {
            this.elapsedMs = getImmediateOption(options, 'reset') ? this.intervalMs : 0;
        }

        update(dtMs, overflowPolicy = 'discard') {
            if (!Number.isFinite(dtMs) || dtMs < 0) {
                throw new RangeError('BossTimer dtMs must be a finite number greater than or equal to 0.');
            }
            if (overflowPolicy !== 'discard' && overflowPolicy !== 'preserve') {
                throw new TypeError(`Unknown BossTimer overflow policy "${overflowPolicy}".`);
            }
            if (!this.running) return false;

            const elapsedMs = this.elapsedMs + dtMs;
            if (!Number.isFinite(elapsedMs)) {
                throw new RangeError('BossTimer elapsedMs must remain finite.');
            }
            this.elapsedMs = elapsedMs;
            if (this.elapsedMs < this.intervalMs) return false;

            if (overflowPolicy === 'discard') {
                this.elapsedMs = 0;
            } else {
                this.elapsedMs -= this.intervalMs;
            }
            return true;
        }
    };
})(window);
