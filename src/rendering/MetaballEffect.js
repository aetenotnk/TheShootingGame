(window.DanmakuEngine ??= {}).MetaballController =
  class extends Phaser.Filters.Controller {
    constructor(camera) {
      super(camera, 'FilterMetaball');
    }
  };

DanmakuEngine.MetaballNode =
  class extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
    constructor(manager) {
      super('FilterMetaball', manager, null, `
        precision mediump float;
        uniform sampler2D uMainSampler;
        uniform float uPulse;
        varying vec2 outTexCoord;
        void main() {
        vec4 c = texture2D(uMainSampler, outTexCoord);
            float a = smoothstep(0.46, 0.54, c.a);          // 全体の形
            vec3 color = c.rgb / max(c.a, 0.001);

            float inner = smoothstep(0.54, 0.68, c.a);   // 0.75 → 0.68
            float core  = smoothstep(0.75, 0.98, c.a);   // 1.0 → c.a

            color = mix(color * 0.85, color, inner);        // ふちは少し濃く
            color = mix(color, vec3(1.0), core * 0.35);

            float opacity = mix(0.9, 0.55, inner);          // ふちは濃く、中は透ける
            float alpha = a * opacity;
            float overlap = smoothstep(0.74, 0.9, c.a);
            float glowAmount = overlap * mix(0.2, 0.9, uPulse);     // 弱⇔強
            color = mix(color, vec3(0.9, 1.0, 0.6), glowAmount);
            alpha = mix(alpha, a * 0.95, overlap);

            float bright = 1.0;  // 明るさ
            float glow   = 0.6;   // 発光感（0なら今と同じ混ざり方）
            gl_FragColor = vec4(color * alpha * bright, alpha * (1.0 - glow));
        }`);
    }
    a = 1;
    setupUniforms(controller, drawingContext) {
        const speed = 1; // 1秒あたりの点滅回数
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 1000 * Math.PI * 2 * speed);
        this.programManager.setUniform('uPulse', pulse);
    }
  };
