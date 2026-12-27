(function (global) {
    'use strict';

    const DanmakuEngine = global.DanmakuEngine = global.DanmakuEngine || {};

    const FRAGMENT_SHADER = `
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 resolution;
uniform vec4 outlineColor;
uniform float thickness;
uniform float alphaThreshold;
varying vec2 outTexCoord;
#pragma phaserTemplate(fragmentHeader)

void main ()
{
    vec4 source = texture2D(uMainSampler, outTexCoord);
    vec2 offset = vec2(thickness / resolution.x, thickness / resolution.y);
    float neighborAlpha = 0.0;

    neighborAlpha = max(neighborAlpha, texture2D(uMainSampler, outTexCoord + vec2(offset.x, 0.0)).a);
    neighborAlpha = max(neighborAlpha, texture2D(uMainSampler, outTexCoord - vec2(offset.x, 0.0)).a);
    neighborAlpha = max(neighborAlpha, texture2D(uMainSampler, outTexCoord + vec2(0.0, offset.y)).a);
    neighborAlpha = max(neighborAlpha, texture2D(uMainSampler, outTexCoord - vec2(0.0, offset.y)).a);
    neighborAlpha = max(neighborAlpha, texture2D(uMainSampler, outTexCoord + offset).a);
    neighborAlpha = max(neighborAlpha, texture2D(uMainSampler, outTexCoord - offset).a);
    neighborAlpha = max(neighborAlpha, texture2D(uMainSampler, outTexCoord + vec2(offset.x, -offset.y)).a);
    neighborAlpha = max(neighborAlpha, texture2D(uMainSampler, outTexCoord + vec2(-offset.x, offset.y)).a);

    float outlineMask = step(alphaThreshold, neighborAlpha) *
        (1.0 - step(alphaThreshold, source.a));
    float outlineAlpha = outlineMask * outlineColor.a * (1.0 - source.a);
    gl_FragColor = vec4(
        source.rgb + outlineColor.rgb * outlineAlpha,
        source.a + outlineAlpha
    );
}
`;

    DanmakuEngine.OutlineRenderNode = class OutlineRenderNode extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
        constructor(manager) {
            super('FilterOutline', manager, null, FRAGMENT_SHADER);
        }

        setupUniforms(filter, renderTarget) {
            this.programManager.setUniform('resolution', [renderTarget.width, renderTarget.height]);
            this.programManager.setUniform('outlineColor', filter.outlineColor);
            this.programManager.setUniform('thickness', filter.thickness);
            this.programManager.setUniform('alphaThreshold', filter.alphaThreshold);
        }
    };
})(window);
