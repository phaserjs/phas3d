/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

//  WebGL2 / GLSL ES 3.00 lit solid-colour shader.
//
//  Features on top of UnlitColor:
//  - Lambertian shading from one directional light, one ambient light and
//    up to four point lights (with smoothstep range attenuation).
//  - Smooth / flat shading toggle via `u_shading`. Uses both the default
//    (smooth) and `flat` varying qualifiers so a single program serves both
//    looks without duplicating vertices.
//  - Per-vertex colours, fog and vertex snapping are carried over unchanged.
//
//  Normals are transformed by `u_normalMatrix` (the inverse-transpose of the
//  model matrix) so non-uniform scaling (e.g. a 40x1x40 floor) still lights
//  correctly.

module.exports = {

    name: 'LitColor',

    vertex: [
        '#version 300 es',
        'layout(location = 0) in vec3 a_position;',
        'layout(location = 2) in vec3 a_color;',
        'layout(location = 3) in vec3 a_normal;',
        'uniform mat4 u_model;',
        'uniform mat4 u_viewProjection;',
        'uniform mat3 u_normalMatrix;',
        'uniform vec2 u_viewport;',
        'uniform float u_snap;',
        'out vec3 v_color;',
        'out vec3 v_worldPos;',
        'smooth out vec3 v_normalSmooth;',
        'flat out vec3 v_normalFlat;',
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
        '    v_worldPos = world.xyz;',
        '    vec3 n = u_normalMatrix * a_normal;',
        '    v_normalSmooth = n;',
        '    v_normalFlat = n;',
        '    v_viewZ = clip.w;',
        '}'
    ].join('\n'),

    fragment: [
        '#version 300 es',
        'precision highp float;',
        'in vec3 v_color;',
        'in vec3 v_worldPos;',
        'smooth in vec3 v_normalSmooth;',
        'flat in vec3 v_normalFlat;',
        'in float v_viewZ;',
        'uniform vec4 u_color;',
        'uniform float u_useVColor;',
        'uniform float u_shading;',
        'uniform vec3 u_ambientColor;',
        'uniform vec3 u_dirColor;',
        'uniform vec3 u_dirDir;',
        'uniform float u_dirIntensity;',
        'uniform int u_pointCount;',
        'uniform vec3 u_pointPos[4];',
        'uniform vec3 u_pointColor[4];',
        'uniform float u_pointIntensity[4];',
        'uniform float u_pointRange[4];',
        'uniform int u_spotCount;',
        'uniform vec3 u_spotPos[4];',
        'uniform vec3 u_spotDir[4];',
        'uniform vec3 u_spotColor[4];',
        'uniform float u_spotIntensity[4];',
        'uniform float u_spotRange[4];',
        'uniform float u_spotInnerCos[4];',
        'uniform float u_spotOuterCos[4];',
        'uniform vec3 u_emissive;',
        'uniform float u_useSpecular;',
        'uniform vec3 u_specularColor;',
        'uniform float u_shininess;',
        'uniform vec3 u_viewPos;',
        'uniform float u_fogEnabled;',
        'uniform vec3 u_fogColor;',
        'uniform float u_fogNear;',
        'uniform float u_fogFar;',
        'uniform float u_useSRGB;',
        'out vec4 outColor;',
        'vec3 toLinear (vec3 c) { return (u_useSRGB > 0.5) ? pow(c, vec3(2.2)) : c; }',
        'vec3 toSRGB (vec3 c) { return (u_useSRGB > 0.5) ? pow(c, vec3(1.0 / 2.2)) : c; }',
        'void main () {',
        '    vec3 N = normalize((u_shading > 0.5) ? v_normalFlat : v_normalSmooth);',
        '    vec3 V = normalize(u_viewPos - v_worldPos);',
        '    vec3 lighting = toLinear(u_ambientColor);',
        '    vec3 specularSum = vec3(0.0);',
        '    float dirLambert = max(dot(N, -u_dirDir), 0.0);',
        '    lighting += toLinear(u_dirColor) * (u_dirIntensity * dirLambert);',
        '    if (u_useSpecular > 0.5 && dirLambert > 0.0) {',
        '        vec3 H = normalize(-u_dirDir + V);',
        '        float spec = pow(max(dot(N, H), 0.0), max(u_shininess, 1.0));',
        '        specularSum += toLinear(u_dirColor) * (u_dirIntensity * spec);',
        '    }',
        '    for (int i = 0; i < 4; i++) {',
        '        if (i >= u_pointCount) { break; }',
        '        vec3 toLight = u_pointPos[i] - v_worldPos;',
        '        float dist = length(toLight);',
        '        vec3 L = toLight / max(dist, 1e-4);',
        '        float atten = 1.0 - smoothstep(0.0, u_pointRange[i], dist);',
        '        float lambert = max(dot(N, L), 0.0);',
        '        lighting += toLinear(u_pointColor[i]) * (u_pointIntensity[i] * lambert * atten);',
        '        if (u_useSpecular > 0.5 && lambert > 0.0) {',
        '            vec3 H = normalize(L + V);',
        '            float spec = pow(max(dot(N, H), 0.0), max(u_shininess, 1.0));',
        '            specularSum += toLinear(u_pointColor[i]) * (u_pointIntensity[i] * spec * atten);',
        '        }',
        '    }',
        //  Spot lights: same point-light falloff plus a soft cone gate.
        //  `coneCos = dot(spotDir, fragToLightInverse)`, smoothstep'd between
        //  outerCos (full off) and innerCos (full on). Inner < outer in
        //  cosine space because cos shrinks as the angle grows.
        '    for (int j = 0; j < 4; j++) {',
        '        if (j >= u_spotCount) { break; }',
        '        vec3 sToLight = u_spotPos[j] - v_worldPos;',
        '        float sDist = length(sToLight);',
        '        vec3 sL = sToLight / max(sDist, 1e-4);',
        '        float sAtten = 1.0 - smoothstep(0.0, u_spotRange[j], sDist);',
        '        float coneCos = dot(-sL, u_spotDir[j]);',
        '        float coneAtten = smoothstep(u_spotOuterCos[j], u_spotInnerCos[j], coneCos);',
        '        float sLambert = max(dot(N, sL), 0.0);',
        '        float sFactor = sAtten * coneAtten;',
        '        lighting += toLinear(u_spotColor[j]) * (u_spotIntensity[j] * sLambert * sFactor);',
        '        if (u_useSpecular > 0.5 && sLambert > 0.0 && sFactor > 0.0) {',
        '            vec3 H = normalize(sL + V);',
        '            float spec = pow(max(dot(N, H), 0.0), max(u_shininess, 1.0));',
        '            specularSum += toLinear(u_spotColor[j]) * (u_spotIntensity[j] * spec * sFactor);',
        '        }',
        '    }',
        '    vec3 base = toLinear(u_color.rgb);',
        '    if (u_useVColor > 0.5) { base *= toLinear(v_color); }',
        '    base *= lighting;',
        '    base += toLinear(u_specularColor) * specularSum;',
        '    base += toLinear(u_emissive);',
        '    if (u_fogEnabled > 0.5) {',
        '        float f = clamp((v_viewZ - u_fogNear) / max(u_fogFar - u_fogNear, 1e-4), 0.0, 1.0);',
        '        base = mix(base, toLinear(u_fogColor), f);',
        '    }',
        '    outColor = vec4(toSRGB(base), u_color.a);',
        '}'
    ].join('\n')

};
