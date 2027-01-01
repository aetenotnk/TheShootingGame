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
        varying vec2 outTexCoord;
        void main() {
        vec4 c = texture2D(uMainSampler, outTexCoord);
            float a = smoothstep(0.46, 0.54, c.a);          // 全体の形
            vec3 color = c.rgb / max(c.a, 0.001);

            float inner = smoothstep(0.54, 0.75, c.a);      // 内側ほど1
            float core  = smoothstep(0.75, 0.98, 1.0);      // 中心

            color = mix(color * 0.85, color, inner);        // ふちは少し濃く
            color = mix(color, vec3(1.0), core * 0.35);     // 白は35%まで

            float opacity = mix(0.9, 0.55, inner);          // ふちは濃く、中は透ける
            float alpha = a * opacity;

            float bright = 1.5;  // 明るさ
            float glow   = 0.6;   // 発光感（0なら今と同じ混ざり方）
            gl_FragColor = vec4(color * alpha * bright, alpha * (1.0 - glow));
        }`);
    }
  };
