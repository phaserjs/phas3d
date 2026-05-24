/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

//  WebGL2 / GLSL ES 3.00 unlit solid-colour shader.
//
//  Features:
//  - Vertex snapping: when `u_snap` > 0 projected positions are quantised to
//    `u_snap` pixels.
//  - Optional vertex colours: when `u_useVColor` is > 0.5 the base colour is
//    multiplied by `a_color`. Defaults to all-white via `gl.vertexAttrib3f`
//    when the mesh does not supply a colour stream.
//  - Distance fog: linear between `u_fogNear` and `u_fogFar`, gated by
//    `u_fogEnabled`. View-space depth is forwarded from the vertex shader.

module.exports = {

    name: 'UnlitColor',

    vertex: [
        '#version 300 es',
        'layout(location = 0) in vec3 a_position;',
        'layout(location = 2) in vec3 a_color;',
        'uniform mat4 u_model;',
        'uniform mat4 u_viewProjection;',
        'uniform vec2 u_viewport;',
        'uniform float u_snap;',
        'out vec3 v_color;',
        'out float v_viewZ;',
        'void main () {',
        '    vec4 world = u_model * vec4(a_position, 1.0);',
        '    vec4 clip = u_viewProjection * world;',
        '    if (u_snap > 0.0) {',
        '        vec2 ndc = clip.xy / clip.w;',
        '        vec2 screen = (ndc * 0.5 + 0.5) * u_viewport;',
        '        screen = floor(screen / u_snap + 0.5) * u_snap;',
        '        ndc = (screen / u_viewport) * 2.0 - 1.0;',
        '        clip.xy = ndc * clip.w;',
        '    }',
        '    gl_Position = clip;',
        '    v_color = a_color;',
        '    v_viewZ = clip.w;',
        '}'
    ].join('\n'),

    fragment: [
        '#version 300 es',
        'precision highp float;',
        'in vec3 v_color;',
        'in float v_viewZ;',
        'uniform vec4 u_color;',
        'uniform float u_useVColor;',
        'uniform vec3 u_emissive;',
        'uniform float u_fogEnabled;',
        'uniform vec3 u_fogColor;',
        'uniform float u_fogNear;',
        'uniform float u_fogFar;',
        'uniform float u_useSRGB;',
        'out vec4 outColor;',
        'vec3 toLinear (vec3 c) { return (u_useSRGB > 0.5) ? pow(c, vec3(2.2)) : c; }',
        'vec3 toSRGB (vec3 c) { return (u_useSRGB > 0.5) ? pow(c, vec3(1.0 / 2.2)) : c; }',
        'void main () {',
        '    vec3 base = toLinear(u_color.rgb);',
        '    if (u_useVColor > 0.5) { base *= toLinear(v_color); }',
        '    base += toLinear(u_emissive);',
        '    if (u_fogEnabled > 0.5) {',
        '        float f = clamp((v_viewZ - u_fogNear) / max(u_fogFar - u_fogNear, 1e-4), 0.0, 1.0);',
        '        base = mix(base, toLinear(u_fogColor), f);',
        '    }',
        '    outColor = vec4(toSRGB(base), u_color.a);',
        '}'
    ].join('\n')

};
