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

    DanmakuEngine.matchIndexRule = function(expr, i){
        const s = expr.trim();
        let m;
        if ((m = s.match(/^<=\s*(\d+)$/))) return i <= Number(m[1]); // i <= n 以下
        if ((m = s.match(/^<\s*(\d+)$/)))  return i < Number(m[1]); // i < n より小さい
        if ((m = s.match(/^>=\s*(\d+)$/))) return i >= Number(m[1]); // i >= n 以上
        if ((m = s.match(/^>\s*(\d+)$/)))  return i > Number(m[1]); // i > n より大きい
        return false;
    }

    DanmakuEngine.isRuleString = function(str){
        if(typeof str !== 'string' && str instanceof String) return false;

        return /^(<=\s*\d+)|(<\s*\d+)|(>=\s*\d+)|(>\s*\d+)$/.test(str.trim());
    }
})(window);