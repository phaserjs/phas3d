/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

//  WebGL2 / GLSL ES 3.00 unlit solid-colour shader, skinned variant.
//
//  Adds joint + weight attributes and a u_jointMatrix[64] uniform array.
//  The vertex is deformed before projection via the classic linear blend
//  skinning sum: pos' = sum_i weight_i * jointMatrix[joint_i] * pos.
//
//  The mesh model matrix is NOT applied here: for a skinned glTF mesh the
//  spec says the skin produces world-space positions directly. The renderer
//  binds u_jointMatrix such that:
//     jointMatrix[j] = joint[j].worldMatrix * inverseBindMatrix[j]
//  which already encodes the skeleton's world transform.
//
//  Retro knobs (vertex snap, fog, vertex colours) are preserved from
//  UnlitColor.js.

module.exports = {

    name: 'UnlitColorSkinned',

    vertex: [
        '#version 300 es',
        '#define MAX_JOINTS 64',
        'layout(location = 0) in vec3 a_position;',
        'layout(location = 2) in vec3 a_color;',
        'layout(location = 4) in uvec4 a_joints;',
        'layout(location = 5) in vec4 a_weights;',
        'uniform mat4 u_viewProjection;',
        'uniform mat4 u_jointMatrix[MAX_JOINTS];',
        'uniform vec2 u_viewport;',
        'uniform float u_snap;',
        'out vec3 v_color;',
        'out float v_viewZ;',
        'void main () {',
        '    mat4 skin =',
        '        a_weights.x * u_jointMatrix[a_joints.x] +',
        '        a_weights.y * u_jointMatrix[a_joints.y] +',
        '        a_weights.z * u_jointMatrix[a_joints.z] +',
        '        a_weights.w * u_jointMatrix[a_joints.w];',
        '    vec4 world = skin * vec4(a_position, 1.0);',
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
