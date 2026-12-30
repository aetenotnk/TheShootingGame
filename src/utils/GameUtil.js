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

        // 範囲指定: x < i <= y / x <= i < y / x < i < y / x <= i <= y
        m = s.match(/^(-?\d+(?:\.\d+)?)\s*(<=|<)\s*i\s*(<=|<)\s*(-?\d+(?:\.\d+)?)$/);
        if (m) {
            const left = Number(m[1]);
            const leftOp = m[2];
            const rightOp = m[3];
            const right = Number(m[4]);

            const leftOk = leftOp === "<=" ? left <= i : left < i;
            const rightOk = rightOp === "<=" ? i <= right : i < right;
            return leftOk && rightOk;
        }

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

    const TWO_PI = Math.PI * 2;

    const norm2Pi = (rad) => ((rad % TWO_PI) + TWO_PI) % TWO_PI;

    // target に対する最短角差（-π 〜 +π）
    function angleDiffRad(currentRad, targetRad) {
        return ((currentRad - targetRad + Math.PI * 3) % TWO_PI) - Math.PI;
    }

    DanmakuEngine.crossAngle = function crossAngle(currentRad, nextRad, targetDeg){
        const targetRad = targetDeg * Math.PI / 180;
        const prevDiff = angleDiffRad(currentRad, targetRad);
        const nextDiff = angleDiffRad(nextRad, targetRad);

        return prevDiff * nextDiff <= 0 && Math.abs(prevDiff - nextDiff) < Math.PI;
    }
})(window);