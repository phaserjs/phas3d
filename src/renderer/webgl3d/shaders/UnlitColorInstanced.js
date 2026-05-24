/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

//  WebGL2 / GLSL ES 3.00 unlit solid-colour shader, instanced variant.
//
//  Same uniform surface as `UnlitColor`. The vertex stage adds two
//  per-instance attributes:
//    - location 7  : mat4 a_instanceMatrix  (occupies 7..10)
//    - location 11 : vec3 a_instanceColor   (multiplied onto u_color)
//
//  World position becomes `u_model * a_instanceMatrix * a_position` so a
//  single `InstancedMesh3D` can still be moved as a whole via the
//  Object3D transform; the per-instance matrix layers on top of that.

module.exports = {

    name: 'UnlitColorInstanced',

    vertex: [
        '#version 300 es',
        'layout(location = 0) in vec3 a_position;',
        'layout(location = 2) in vec3 a_color;',
        'layout(location = 7) in mat4 a_instanceMatrix;',
        'layout(location = 11) in vec3 a_instanceColor;',
        'uniform mat4 u_model;',
        'uniform mat4 u_viewProjection;',
        'uniform vec2 u_viewport;',
        'uniform float u_snap;',
        'out vec3 v_color;',
        'out vec3 v_instanceColor;',
        'out float v_viewZ;',
        'void main () {',
        '    vec4 world = u_model * a_instanceMatrix * vec4(a_position, 1.0);',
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
        '    v_instanceColor = a_instanceColor;',
        '    v_viewZ = clip.w;',
        '}'
    ].join('\n'),

    fragment: [
        '#version 300 es',
        'precision highp float;',
        'in vec3 v_color;',
        'in vec3 v_instanceColor;',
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
        '    vec3 base = toLinear(u_color.rgb) * toLinear(v_instanceColor);',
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
