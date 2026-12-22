(function(global){
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    DanmakuEngine.toNumberOrDefault = function(value, def){
        const n = Number(value);

        if(n != null && Number.isFinite(n)) return n

        const dn = Number(def);

        if(Number.isFinite(dn)) return dn;

        throw new Error("toNumberOrDefault: Default value is not a number.");
    }
})(window);