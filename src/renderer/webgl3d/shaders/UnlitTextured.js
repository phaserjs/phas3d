/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

//  WebGL2 / GLSL ES 3.00 unlit textured shader.
//
//  Stylization controls:
//   - `u_snap` > 0: quantise clip-space XY to the given pixel grid
//     for controlled vertex snapping.
//   - `u_affine` > 0.5: disable perspective-correct interpolation on UVs so
//     they interpolate linearly across each triangle. WebGL2 does not expose
//     the `noperspective` qualifier, so we instead pass `uv * w` and `w` as
//     regular (perspective-interpolated) varyings and divide them in the
//     fragment shader. The perspective-correction factors cancel out cleanly,
//     yielding screen-linear (affine) UVs.
//   - `u_tint`: multiplied onto the sampled colour, lets you recolour sprites
//     without creating per-tint textures.
//   - `u_useVColor` > 0.5: multiplies by the optional per-vertex colour
//     attribute (`a_color`) for cheap baked lighting / ambient occlusion.
//   - `u_alphaTest` > 0: fragments with `tex.a * u_tint.a < u_alphaTest`
//     are discarded (maps to glTF `alphaMode: "MASK"` / `alphaCutoff`).
//     Leave at 0 to skip the test entirely.
//   - Fog: linear between `u_fogNear` and `u_fogFar`, gated by
//     `u_fogEnabled` and mixed with `u_fogColor`.

module.exports = {

    name: 'UnlitTextured',

    vertex: [
        '#version 300 es',
        'layout(location = 0) in vec3 a_position;',
        'layout(location = 1) in vec2 a_uv;',
        'layout(location = 2) in vec3 a_color;',
        'layout(location = 6) in vec2 a_uv2;',
        'uniform mat4 u_model;',
        'uniform mat4 u_viewProjection;',
        'uniform vec2 u_viewport;',
        'uniform float u_snap;',
        'out vec2 v_uv;',
        'out vec2 v_uv2;',
        'out vec2 v_uvW;',
        'out vec2 v_uv2W;',
        'out float v_w;',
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
        '    v_uv = a_uv;',
        '    v_uv2 = a_uv2;',
        '    v_uvW = a_uv * clip.w;',
        '    v_uv2W = a_uv2 * clip.w;',
        '    v_w = clip.w;',
        '    v_color = a_color;',
        '    v_viewZ = clip.w;',
        '}'
    ].join('\n'),

    fragment: [
        '#version 300 es',
        'precision highp float;',
        'in vec2 v_uv;',
        'in vec2 v_uv2;',
        'in vec2 v_uvW;',
        'in vec2 v_uv2W;',
        'in float v_w;',
        'in vec3 v_color;',
        'in float v_viewZ;',
        'uniform sampler2D u_texture;',
        'uniform vec4 u_tint;',
        'uniform float u_affine;',
        'uniform float u_alphaTest;',
        'uniform float u_useVColor;',
        'uniform float u_useUV1;',
        'uniform mat3 u_uvTransform;',
        'uniform vec3 u_emissive;',
        'uniform sampler2D u_emissiveTexture;',
        'uniform float u_useEmissiveTexture;',
        'uniform float u_fogEnabled;',
        'uniform vec3 u_fogColor;',
        'uniform float u_fogNear;',
        'uniform float u_fogFar;',
        'uniform float u_useSRGB;',
        'out vec4 outColor;',
        'vec3 toLinear (vec3 c) { return (u_useSRGB > 0.5) ? pow(c, vec3(2.2)) : c; }',
        'vec3 toSRGB (vec3 c) { return (u_useSRGB > 0.5) ? pow(c, vec3(1.0 / 2.2)) : c; }',
        'void main () {',
        '    vec2 rawUv0 = (u_affine > 0.5) ? (v_uvW / v_w) : v_uv;',
        '    vec2 rawUv1 = (u_affine > 0.5) ? (v_uv2W / v_w) : v_uv2;',
        '    vec2 rawUv = (u_useUV1 > 0.5) ? rawUv1 : rawUv0;',
        '    vec2 uv = (u_uvTransform * vec3(rawUv, 1.0)).xy;',
        '    vec4 tex = texture(u_texture, uv);',
        '    if (u_alphaTest > 0.0 && (tex.a * u_tint.a) < u_alphaTest) { discard; }',
        '    vec3 base = toLinear(tex.rgb) * toLinear(u_tint.rgb);',
        '    float alpha = tex.a * u_tint.a;',
        '    if (u_useVColor > 0.5) { base *= toLinear(v_color); }',
        '    vec3 emissive = toLinear(u_emissive);',
        '    if (u_useEmissiveTexture > 0.5) { emissive *= toLinear(texture(u_emissiveTexture, uv).rgb); }',
        '    base += emissive;',
        '    if (u_fogEnabled > 0.5) {',
        '        float f = clamp((v_viewZ - u_fogNear) / max(u_fogFar - u_fogNear, 1e-4), 0.0, 1.0);',
        '        base = mix(base, toLinear(u_fogColor), f);',
        '    }',
        '    outColor = vec4(toSRGB(base), alpha);',
        '}'
    ].join('\n')

};
