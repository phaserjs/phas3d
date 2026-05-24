/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var GLTFParser = require('./GLTFParser');

/**
 * Supported glTF material "transparency" modes that map cleanly to the
 * WEBGL3D material model. `MASK` is downgraded to `BLEND` because the
 * built-in lit/unlit shaders do not alpha-test.
 * @private
 */
var ALPHA_OPAQUE = 'OPAQUE';
var ALPHA_BLEND = 'BLEND';
var ALPHA_MASK = 'MASK';

/**
 * Set of glTF extensions the loader recognises natively. Extensions outside
 * this list are still allowed for `extensionsUsed`, but generate a warning,
 * and trigger a fatal error when listed under `extensionsRequired`.
 *
 * @private
 */
var SUPPORTED_EXTENSIONS = {
    KHR_lights_punctual: true,
    KHR_materials_unlit: true,
    KHR_texture_transform: true
};

/**
 * @private
 */
function _isSupportedExtension (name)
{
    return !!SUPPORTED_EXTENSIONS[name];
}

/**
 * Builds a {@link GLTFModelAsset} from an already-parsed glTF JSON, its
 * resolved binary buffers, and its resolved images. The asset is a passive
 * template: calling {@link Phaser.GameObjects3D.GameObjectFactory3D#gltf}
 * clones its hierarchy into live Mesh3D / Object3D instances.
 *
 * The builder is pure data - it does not touch the renderer, GPU, Phaser
 * Scene or Texture Manager. The only externally resolved resources it
 * consumes are the decoded image sources (provided by the Loader) and the
 * already-created `Material` constructor (injected by the Loader so the
 * builder can stay decoupled from the rendering namespace).
 *
 * @namespace Phaser.Loader3D.GLTFAsset
 * @since 4.2.0
 */

/**
 * @typedef {object} GLTFGeometry
 * @property {Float32Array} positions - Tightly packed XYZ triples.
 * @property {?Float32Array} uvs - Optional TEXCOORD_0 data (Float32).
 * @property {?Float32Array} uvs2 - Optional TEXCOORD_1 data (Float32). Selected per material via `Material#texCoord`.
 * @property {?Float32Array} normals - Optional NORMAL data (Float32).
 * @property {?Float32Array} colors - Optional COLOR_0 data normalised to 0..1.
 * @property {?Uint16Array} jointIndices - Optional `JOINTS_0` data (four joint indices per vertex, promoted to Uint16).
 * @property {?Float32Array} jointWeights - Optional `WEIGHTS_0` data (four normalised weights per vertex).
 * @property {?(Uint16Array|Uint32Array)} indices - Optional index buffer. Uint8 is promoted to Uint16.
 * @property {{ center: number[], radius: number }} boundingSphere - Per-primitive bound used by the culler.
 * @property {number} triangleCount - Number of triangles (for stats).
 */

/**
 * @typedef {object} GLTFPrimitive
 * @property {GLTFGeometry} geometry - Packed attributes ready for {@link Phaser.GameObjects3D.Mesh3D}.
 * @property {number} materialIndex - Index into `asset.materials`, or `-1` for the default material.
 * @property {boolean} skinned - `true` when `JOINTS_0` + `WEIGHTS_0` are present; the factory instantiates a {@link Phaser.GameObjects3D.SkinnedMesh3D} for these.
 */

/**
 * @typedef {object} GLTFAnimationSampler
 * @property {Float32Array} input - Keyframe times in seconds (sorted ascending).
 * @property {Float32Array} output - Keyframe values, tightly packed (3 floats per vec3 key, 4 per quat key).
 * @property {string} interpolation - `'LINEAR'` or `'STEP'` (CUBICSPLINE is downgraded to LINEAR).
 * @property {number} stride - Components per keyframe (3 for `translation` / `scale`, 4 for `rotation`).
 */

/**
 * @typedef {object} GLTFAnimationChannel
 * @property {number} nodeIndex - Index into `asset.nodes`.
 * @property {string} path - `'translation'`, `'rotation'` or `'scale'`.
 * @property {number} samplerIndex - Index into `clip.samplers`.
 */

/**
 * @typedef {object} GLTFAnimationClip
 * @property {string} name - Clip name (`'clip_<i>'` if unnamed in source).
 * @property {number} duration - Clip duration in seconds.
 * @property {GLTFAnimationSampler[]} samplers - Shared keyframe buffers.
 * @property {GLTFAnimationChannel[]} channels - Per-node bindings.
 */

/**
 * @typedef {object} GLTFSkinTemplate
 * @property {number[]} joints - Node indices into `asset.nodes` that act as joints.
 * @property {Float32Array} inverseBindMatrices - Packed 16 floats per joint (column-major, matches glTF).
 * @property {?number} skeleton - Optional node index that acts as the skeleton root.
 */

/**
 * @typedef {object} GLTFMaterialTemplate
 * @property {string} type - `'lit_color'`, `'lit_textured'`, `'unlit_color'` or `'unlit_textured'`.
 * @property {string} family - `'lit'` or `'unlit'`. `'unlit'` is set when the source declared `KHR_materials_unlit`.
 * @property {boolean} unlit - Convenience flag; `true` when the glTF material declared `KHR_materials_unlit`.
 * @property {number[]} color - RGBA `[0..1]`.
 * @property {?number} textureIndex - Index into `asset.images` (baseColor only), or `null`.
 * @property {number[]} emissive - Emissive RGB `[0..1]` from `emissiveFactor`. Defaults to `[0, 0, 0]`.
 * @property {?number} emissiveTextureIndex - Index into `asset.textures` for the emissive map, or `null`.
 * @property {?number} normalTextureIndex - Index into `asset.textures` for the tangent-space normal map, or `null`.
 * @property {number} normalScale - Multiplier applied to the perturbed normal `xy`. Defaults to `1`.
 * @property {?number} occlusionTextureIndex - Index into `asset.textures` for the AO map, or `null`.
 * @property {number} occlusionStrength - AO blend factor, matching `glTF.occlusionTexture.strength`. Defaults to `1`.
 * @property {?{ offset: number[], scale: number[], rotation: number }} textureTransform - UV transform from `KHR_texture_transform` on the baseColor texture, or `null`. Applied globally to every map (emissive / normal / occlusion); divergent transforms on the other textures are surfaced via `downgrade`.
 * @property {0|1} texCoord - TEXCOORD set used by every map. `0` reads the primitive's TEXCOORD_0, `1` reads TEXCOORD_1. Resolved from `pbrMetallicRoughness.baseColorTexture.texCoord`; divergent `texCoord` values on emissive / normal / occlusion are reported via `downgrade`.
 * @property {boolean} doubleSided - Maps to `cullFace: 'none'` at instantiation.
 * @property {boolean} transparent - Derived from glTF `alphaMode`. MASK maps to opaque + alphaTest (not transparent).
 * @property {number} alphaTest - Alpha-test cutoff (0 disables). Non-zero only for `alphaMode: "MASK"`.
 * @property {string[]} downgrade - Human-readable list of PBR features that were dropped when converting.
 */

/**
 * @typedef {object} GLTFNodeTemplate
 * @property {string} name - glTF node name (`''` if missing).
 * @property {number[]} position - `[x, y, z]`.
 * @property {number[]} rotation - YXZ Euler radians `[x, y, z]`.
 * @property {number[]} rotationQuat - Source quaternion `[x, y, z, w]`. Kept verbatim so the animation mixer can re-apply rotation keyframes without accumulating YXZ conversion drift.
 * @property {number[]} scale - `[x, y, z]`.
 * @property {number} meshIndex - Index into `asset.meshes`, or `-1`.
 * @property {number} skinIndex - Index into `asset.skins`, or `-1` when the mesh is not skinned.
 * @property {number} lightIndex - Index into `asset.lights`, or `-1`.
 * @property {number[]} childrenIndices - Indices into `asset.nodes`.
 */

/**
 * @typedef {object} GLTFLightTemplate
 * @property {string} type - `'directional'`, `'point'` or `'spot'`.
 * @property {number[]} color - RGB `[0..1]`.
 * @property {number} intensity - In glTF punctual "lumens" units; passed through.
 * @property {number} [range] - Point / spot light range (glTF "meters").
 * @property {number} [innerCone] - Spot inner-cone half-angle (radians). Only set when `type === 'spot'`.
 * @property {number} [outerCone] - Spot outer-cone half-angle (radians). Only set when `type === 'spot'`.
 */

/**
 * @typedef {object} GLTFModelAsset
 * @property {GLTFPrimitive[][]} meshes - Outer array indexed by glTF mesh, inner by primitive.
 * @property {GLTFMaterialTemplate[]} materials - Flat material templates.
 * @property {(Image|HTMLCanvasElement|null)[]} images - Resolved image sources, indexed by glTF image.
 * @property {object[]} textures - glTF texture entries, indexed by glTF texture.
 * @property {object[]} samplers - glTF sampler entries, indexed by glTF sampler.
 * @property {GLTFNodeTemplate[]} nodes - Flat node list.
 * @property {GLTFSkinTemplate[]} skins - Flat skin list.
 * @property {GLTFAnimationClip[]} animations - Flat clip list; empty when the glTF ships no animations.
 * @property {GLTFLightTemplate[]} lights - Flat light list (directional / point only).
 * @property {number[][]} scenes - Each entry is an array of root-node indices.
 * @property {number} defaultSceneIndex - `gltf.scene`, or `0`.
 * @property {object} stats - Cumulative counts: `meshCount`, `primitiveCount`, `triangleCount`, `animationCount`, `skinCount`.
 * @property {string[]} warnings - Non-fatal messages collected while building.
 */

/**
 * Attribute name → geometry key mapping. Only `TEXCOORD_0` and `COLOR_0`
 * are consumed at the moment.
 * @private
 */
var ATTRIB_POSITION = 'POSITION';
var ATTRIB_NORMAL = 'NORMAL';
var ATTRIB_TEXCOORD = 'TEXCOORD_0';
var ATTRIB_TEXCOORD1 = 'TEXCOORD_1';
var ATTRIB_COLOR = 'COLOR_0';
var ATTRIB_JOINTS = 'JOINTS_0';
var ATTRIB_WEIGHTS = 'WEIGHTS_0';

/**
 * Converts a COLOR_0 accessor's data to a Float32Array in 0..1, regardless
 * of its source component type (U8/U16 normalised or F32). glTF says
 * integer color attributes are normalised by default.
 * @private
 */
function _colorsToFloat (data, accessor)
{
    if (!data) { return null; }
    if (data instanceof Float32Array)
    {
        //  glTF allows VEC4 colors. Mesh3D consumes VEC3 only. Drop alpha.
        if (accessor.type === 'VEC4')
        {
            var out4 = new Float32Array(accessor.count * 3);
            for (var i = 0; i < accessor.count; i++)
            {
                out4[i * 3]     = data[i * 4];
                out4[i * 3 + 1] = data[i * 4 + 1];
                out4[i * 3 + 2] = data[i * 4 + 2];
            }
            return out4;
        }
        return data;
    }

    var scale;
    if (data instanceof Uint8Array) { scale = 1 / 255; }
    else if (data instanceof Uint16Array) { scale = 1 / 65535; }
    else { return null; }

    var comp = (accessor.type === 'VEC4') ? 4 : 3;
    var out = new Float32Array(accessor.count * 3);
    for (var j = 0; j < accessor.count; j++)
    {
        out[j * 3]     = data[j * comp]     * scale;
        out[j * 3 + 1] = data[j * comp + 1] * scale;
        out[j * 3 + 2] = data[j * comp + 2] * scale;
    }
    return out;
}

/**
 * Promotes a Uint8 index buffer to Uint16 so all drivers accept it.
 * Leaves Uint16 / Uint32 arrays untouched.
 * @private
 */
function _normaliseIndices (indices)
{
    if (!indices) { return null; }
    if (indices instanceof Uint8Array)
    {
        var out = new Uint16Array(indices.length);
        out.set(indices);
        return out;
    }
    return indices;
}

/**
 * Normalises a JOINTS_0 accessor into a Uint16Array (4 joints per vertex).
 * glTF allows U8 or U16; Uint32 joint indices are never legal but we
 * defensively truncate if we see one.
 * @private
 */
function _jointsToUint16 (data)
{
    if (!data) { return null; }
    if (data instanceof Uint16Array) { return data; }
    if (data instanceof Uint8Array)
    {
        var out = new Uint16Array(data.length);
        out.set(data);
        return out;
    }
    //  Defensive fallback for unexpected component types.
    var fallback = new Uint16Array(data.length);
    for (var i = 0; i < data.length; i++) { fallback[i] = data[i] | 0; }
    return fallback;
}

/**
 * Normalises a WEIGHTS_0 accessor to a Float32Array. glTF lets weights be
 * FLOAT VEC4 (common) or normalised UNSIGNED_BYTE / UNSIGNED_SHORT. We
 * de-normalise integer sources back to 0..1 floats so the shader can
 * treat every skinned mesh the same way.
 * @private
 */
function _weightsToFloat (data)
{
    if (!data) { return null; }
    if (data instanceof Float32Array) { return data; }
    var scale;
    if (data instanceof Uint8Array) { scale = 1 / 255; }
    else if (data instanceof Uint16Array) { scale = 1 / 65535; }
    else { return new Float32Array(data); }

    var out = new Float32Array(data.length);
    for (var i = 0; i < data.length; i++) { out[i] = data[i] * scale; }
    return out;
}

/**
 * Converts a glTF mesh primitive to the geometry layout expected by
 * {@link Phaser.GameObjects3D.Mesh3D}. Non-triangle primitives are
 * skipped.
 *
 * @private
 */
function _buildPrimitive (gltf, buffers, primitive, warnings)
{
    var mode = (primitive.mode === undefined) ? GLTFParser.MODE_TRIANGLES : primitive.mode;
    if (mode !== GLTFParser.MODE_TRIANGLES)
    {
        warnings.push('Skipping non-triangle primitive (mode=' + mode + ')');
        return null;
    }

    var attribs = primitive.attributes || {};
    var posIdx = attribs[ATTRIB_POSITION];
    if (posIdx === undefined)
    {
        warnings.push('Skipping primitive with no POSITION attribute');
        return null;
    }

    var positions = GLTFParser.readAccessor(gltf, buffers, posIdx);
    //  Positions must be F32 for the renderer's vertex buffer. glTF allows
    //  VEC3 with componentType 5126 only, but defensive up-cast is cheap.
    if (!(positions instanceof Float32Array))
    {
        positions = new Float32Array(positions);
    }

    var normalsIdx = attribs[ATTRIB_NORMAL];
    var normals = null;
    if (normalsIdx !== undefined)
    {
        normals = GLTFParser.readAccessor(gltf, buffers, normalsIdx);
        if (normals && !(normals instanceof Float32Array))
        {
            normals = new Float32Array(normals);
        }
    }

    var uvsIdx = attribs[ATTRIB_TEXCOORD];
    var uvs = null;
    if (uvsIdx !== undefined)
    {
        uvs = GLTFParser.readAccessor(gltf, buffers, uvsIdx);
        if (uvs && !(uvs instanceof Float32Array))
        {
            uvs = new Float32Array(uvs);
        }
    }

    //  Optional second UV channel (TEXCOORD_1). The renderer binds it to
    //  attribute location 6 of the four `*_textured` programs and switches
    //  the active set per draw via `Material#texCoord`. Higher TEXCOORD_n
    //  channels are not loaded; the loader records that as a warning and
    //  the material falls back to TEXCOORD_0 / TEXCOORD_1.
    var uvs2Idx = attribs[ATTRIB_TEXCOORD1];
    var uvs2 = null;
    if (uvs2Idx !== undefined)
    {
        uvs2 = GLTFParser.readAccessor(gltf, buffers, uvs2Idx);
        if (uvs2 && !(uvs2 instanceof Float32Array))
        {
            uvs2 = new Float32Array(uvs2);
        }
    }
    for (var attribName in attribs)
    {
        if (attribName.indexOf('TEXCOORD_') === 0
            && attribName !== ATTRIB_TEXCOORD
            && attribName !== ATTRIB_TEXCOORD1)
        {
            warnings.push(attribName + ' attribute dropped (only TEXCOORD_0 and TEXCOORD_1 are loaded)');
        }
    }

    var colorIdx = attribs[ATTRIB_COLOR];
    var colors = null;
    if (colorIdx !== undefined)
    {
        var rawColors = GLTFParser.readAccessor(gltf, buffers, colorIdx);
        colors = _colorsToFloat(rawColors, gltf.accessors[colorIdx]);
    }

    //  Skinning attributes. Meshes without JOINTS_0 / WEIGHTS_0 get `null`
    //  here and are treated as static Mesh3D at instantiation time. Having
    //  both attributes is required for a primitive to count as "skinned".
    var jointsIdx = attribs[ATTRIB_JOINTS];
    var weightsIdx = attribs[ATTRIB_WEIGHTS];
    var jointIndices = null;
    var jointWeights = null;
    var skinned = false;
    if (jointsIdx !== undefined && weightsIdx !== undefined)
    {
        jointIndices = _jointsToUint16(GLTFParser.readAccessor(gltf, buffers, jointsIdx));
        jointWeights = _weightsToFloat(GLTFParser.readAccessor(gltf, buffers, weightsIdx));
        skinned = !!(jointIndices && jointWeights);
    }
    else if (jointsIdx !== undefined || weightsIdx !== undefined)
    {
        warnings.push('Primitive has only one of JOINTS_0 / WEIGHTS_0; skinning attributes dropped');
    }

    var indices = null;
    if (primitive.indices !== undefined)
    {
        indices = _normaliseIndices(GLTFParser.readAccessor(gltf, buffers, primitive.indices));
    }

    var boundingSphere = GLTFParser.computeBoundingSphere(gltf.accessors[posIdx], positions);
    var triangleCount = indices ? (indices.length / 3 | 0) : (positions.length / 9 | 0);

    return {
        geometry: {
            positions: positions,
            uvs: uvs,
            uvs2: uvs2,
            normals: normals,
            colors: colors,
            jointIndices: jointIndices,
            jointWeights: jointWeights,
            indices: indices,
            boundingSphere: boundingSphere,
            triangleCount: triangleCount
        },
        materialIndex: (primitive.material === undefined) ? -1 : primitive.material,
        skinned: skinned
    };
}

/**
 * Reads the active TEXCOORD index from a glTF textureInfo. Only `0` and
 * `1` are honoured (the renderer binds TEXCOORD_0 and TEXCOORD_1 to
 * attribute slots 1 and 6 respectively). Higher channels fall back to
 * TEXCOORD_0 with a downgrade note so a partially-supported asset still
 * renders.
 *
 * `KHR_texture_transform.texCoord` (per-textureInfo override) is reported
 * separately by `_readTextureTransform`.
 *
 * @ignore
 *
 * @param {object} textureInfo - glTF `*.textureInfo` block.
 * @param {string} label - Human-readable label for downgrade messages.
 * @param {string[]} downgrade - Mutated with any "feature dropped" notes.
 *
 * @return {0|1}
 */
function _resolveTexCoord (textureInfo, label, downgrade)
{
    var tc = (textureInfo && textureInfo.texCoord) | 0;
    if (tc === 0 || tc === 1) { return tc; }
    downgrade.push(label + '.texCoord = ' + tc + ' -> falling back to TEXCOORD_0 (only TEXCOORD_0 / TEXCOORD_1 are sampled)');
    return 0;
}

/**
 * Verifies that a non-baseColor textureInfo uses the same TEXCOORD set as
 * the baseColor texture. Divergent values fall back to the baseColor
 * channel and are recorded in `downgrade[]` (the renderer applies one
 * channel per material).
 *
 * @ignore
 */
function _ensureSameTexCoord (textureInfo, label, baseTexCoord, downgrade)
{
    var tc = _resolveTexCoord(textureInfo, label, downgrade);
    if (tc !== baseTexCoord)
    {
        downgrade.push(label + '.texCoord (' + tc + ') differs from baseColorTexture.texCoord (' + baseTexCoord + ') -> using baseColor TEXCOORD set for every map');
    }
}

/**
 * Reads a `KHR_texture_transform` extension block off a glTF textureInfo and
 * returns a normalised `{ offset, scale, rotation }` triple, or `null` when
 * the extension isn't present.
 *
 * Surfaces a downgrade note when the override `texCoord` is present (the
 * renderer only samples TEXCOORD_0).
 *
 * @ignore
 */
function _readTextureTransform (textureInfo, label, downgrade)
{
    if (!textureInfo || !textureInfo.extensions) { return null; }
    var ext = textureInfo.extensions.KHR_texture_transform;
    if (!ext) { return null; }

    var offset = (ext.offset && ext.offset.length === 2) ? [ +ext.offset[0] || 0, +ext.offset[1] || 0 ] : [ 0, 0 ];
    var scale = (ext.scale && ext.scale.length === 2)
        ? [ (ext.scale[0] !== undefined) ? +ext.scale[0] : 1, (ext.scale[1] !== undefined) ? +ext.scale[1] : 1 ]
        : [ 1, 1 ];
    var rotation = (ext.rotation !== undefined) ? +ext.rotation : 0;

    if (ext.texCoord !== undefined && ext.texCoord !== 0)
    {
        downgrade.push(label + '.KHR_texture_transform.texCoord != 0 (only TEXCOORD_0 is sampled)');
    }

    return { offset: offset, scale: scale, rotation: rotation };
}

/**
 * Adopts a `KHR_texture_transform` from a non-baseColor textureInfo. When a
 * baseColor transform was already captured, the two are compared and any
 * divergence is recorded as a downgrade note (the renderer applies one
 * transform to every map for simplicity).
 *
 * @ignore
 */
function _mergeTextureTransform (current, textureInfo, label, downgrade)
{
    var t = _readTextureTransform(textureInfo, label, downgrade);
    if (!t) { return current; }

    if (!current) { return t; }

    if (!_textureTransformsEqual(current, t))
    {
        downgrade.push(label + '.KHR_texture_transform differs from baseColorTexture transform -> using baseColor transform');
    }
    return current;
}

/**
 * Compares two normalised UV transforms with a small epsilon to gate the
 * "divergent transform" downgrade note.
 *
 * @ignore
 */
function _textureTransformsEqual (a, b)
{
    var EPS = 1e-6;
    return Math.abs(a.offset[0] - b.offset[0]) < EPS
        && Math.abs(a.offset[1] - b.offset[1]) < EPS
        && Math.abs(a.scale[0] - b.scale[0]) < EPS
        && Math.abs(a.scale[1] - b.scale[1]) < EPS
        && Math.abs(a.rotation - b.rotation) < EPS;
}

/**
 * Converts a glTF material (PBR metallic-roughness) to a material template
 * compatible with the WEBGL3D `lit_*` / `unlit_*` shaders. The mapping is
 * intentionally lossy: metallic / roughness are dropped and recorded in
 * `downgrade[]` so the caller can surface them as warnings.
 *
 * `KHR_materials_unlit` is honoured natively: when the source declares it,
 * the template is routed through the `unlit_*` shader family so the asset
 * matches its authoring intent. `KHR_texture_transform` is read from the
 * baseColor texture and applied globally to every map (emissive, normal,
 * occlusion); divergent transforms on the other maps are reported via
 * `downgrade`.
 *
 * @private
 */
function _buildMaterial (gltfMat)
{
    var downgrade = [];
    var pbr = gltfMat.pbrMetallicRoughness || {};

    var color = (pbr.baseColorFactor && pbr.baseColorFactor.length === 4)
        ? [ pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2], pbr.baseColorFactor[3] ]
        : [ 1, 1, 1, 1 ];

    //  Resolve the active TEXCOORD set from the baseColor texture. The
    //  shader currently uses one channel per material so a divergent
    //  `texCoord` on emissive / normal / occlusion is recorded as a
    //  downgrade and falls back to the baseColor channel.
    var textureIndex = null;
    var textureTransform = null;
    var texCoord = 0;
    if (pbr.baseColorTexture && pbr.baseColorTexture.index !== undefined)
    {
        textureIndex = pbr.baseColorTexture.index;
        texCoord = _resolveTexCoord(pbr.baseColorTexture, 'baseColorTexture', downgrade);
        textureTransform = _readTextureTransform(pbr.baseColorTexture, 'baseColorTexture', downgrade);
    }

    //  Downgrade flags. Wording is intentionally action-oriented so the
    //  console message tells the integrator what to do (rebake, drop the
    //  feature, switch to a different shader path).
    if (pbr.metallicFactor !== undefined && pbr.metallicFactor !== 0)
    {
        downgrade.push('metallicFactor (' + pbr.metallicFactor + ') -> ignored (no metallic lobe; bake the look into baseColor or set Material#specular for a Blinn-Phong highlight)');
    }
    if (pbr.roughnessFactor !== undefined && pbr.roughnessFactor !== 1)
    {
        downgrade.push('roughnessFactor (' + pbr.roughnessFactor + ') -> ignored (Lambertian shading; tweak Material#shininess for a softer / sharper Blinn-Phong lobe)');
    }
    if (pbr.metallicRoughnessTexture)
    {
        downgrade.push('metallicRoughnessTexture -> ignored (no metallic-roughness lobe; use Material#specular / Material#shininess for highlights, or bake the look into baseColor)');
    }

    //  Occlusion map (red channel by glTF spec). Only consumed by
    //  lit_textured materials; lit_color / unlit families ignore it.
    var occlusionTextureIndex = null;
    var occlusionStrength = 1;
    if (gltfMat.occlusionTexture && gltfMat.occlusionTexture.index !== undefined)
    {
        occlusionTextureIndex = gltfMat.occlusionTexture.index;
        if (gltfMat.occlusionTexture.strength !== undefined)
        {
            occlusionStrength = +gltfMat.occlusionTexture.strength;
        }
        _ensureSameTexCoord(gltfMat.occlusionTexture, 'occlusionTexture', texCoord, downgrade);
        textureTransform = _mergeTextureTransform(textureTransform, gltfMat.occlusionTexture, 'occlusionTexture', downgrade);
    }

    //  Normal map: tangent frame is derived in the fragment shader from
    //  screen-space derivatives, so we don't need to read TANGENT here.
    var normalTextureIndex = null;
    var normalScale = 1;
    if (gltfMat.normalTexture && gltfMat.normalTexture.index !== undefined)
    {
        normalTextureIndex = gltfMat.normalTexture.index;
        if (gltfMat.normalTexture.scale !== undefined)
        {
            normalScale = +gltfMat.normalTexture.scale;
        }
        _ensureSameTexCoord(gltfMat.normalTexture, 'normalTexture', texCoord, downgrade);
        textureTransform = _mergeTextureTransform(textureTransform, gltfMat.normalTexture, 'normalTexture', downgrade);
    }

    //  Emissive (factor + optional texture). Fed to the `u_emissive` /
    //  `u_emissiveTexture` shader uniforms; only consumed by `*_textured`
    //  materials when a map is present.
    var emissive = (gltfMat.emissiveFactor && gltfMat.emissiveFactor.length === 3)
        ? [ gltfMat.emissiveFactor[0] || 0, gltfMat.emissiveFactor[1] || 0, gltfMat.emissiveFactor[2] || 0 ]
        : [ 0, 0, 0 ];

    var emissiveTextureIndex = null;
    if (gltfMat.emissiveTexture && gltfMat.emissiveTexture.index !== undefined)
    {
        emissiveTextureIndex = gltfMat.emissiveTexture.index;
        _ensureSameTexCoord(gltfMat.emissiveTexture, 'emissiveTexture', texCoord, downgrade);
        textureTransform = _mergeTextureTransform(textureTransform, gltfMat.emissiveTexture, 'emissiveTexture', downgrade);
    }

    //  KHR_materials_unlit: routes the material through the `unlit_*` shader
    //  family so the diffuse / ambient lighting rig is bypassed. Emulates the
    //  three.js MeshBasicMaterial fast path used by viewer-style assets.
    var unlit = !!(gltfMat.extensions && gltfMat.extensions.KHR_materials_unlit);

    if (gltfMat.extensions)
    {
        var extKeys = Object.keys(gltfMat.extensions).filter(function (k) { return !SUPPORTED_EXTENSIONS[k]; });
        if (extKeys.length)
        {
            downgrade.push('material.extensions ' + extKeys.join(', ') + ' -> ignored (not in Phaser WEBGL3D extension allowlist)');
        }
    }

    var alphaMode = gltfMat.alphaMode || ALPHA_OPAQUE;
    var transparent;
    var alphaTest = 0;
    if (alphaMode === ALPHA_BLEND)
    {
        transparent = true;
    }
    else if (alphaMode === ALPHA_MASK)
    {
        //  glTF MASK = opaque pass + `discard` based on a cutoff. The
        //  textured shaders implement the test via `u_alphaTest`, so we
        //  route MASK materials through the opaque pipeline (depth write
        //  on, no blending) and carry the cutoff forward. The default
        //  cutoff per the glTF 2.0 spec is 0.5 when not specified.
        transparent = false;
        var cutoff = (gltfMat.alphaCutoff !== undefined) ? +gltfMat.alphaCutoff : 0.5;
        if (!(cutoff > 0)) { cutoff = 0.5; }
        alphaTest = cutoff;
        if (textureIndex === null)
        {
            downgrade.push('alphaMode=MASK on a non-textured material -> alpha test ignored (no texture to sample)');
            alphaTest = 0;
        }
    }
    else
    {
        transparent = (color[3] < 1);
    }

    var family = unlit ? 'unlit' : 'lit';
    var type = (textureIndex !== null)
        ? family + '_textured'
        : family + '_color';

    return {
        type: type,
        family: family,
        unlit: unlit,
        color: color,
        textureIndex: textureIndex,
        emissive: emissive,
        emissiveTextureIndex: emissiveTextureIndex,
        normalTextureIndex: normalTextureIndex,
        normalScale: normalScale,
        occlusionTextureIndex: occlusionTextureIndex,
        occlusionStrength: occlusionStrength,
        textureTransform: textureTransform,
        texCoord: texCoord,
        doubleSided: !!gltfMat.doubleSided,
        transparent: transparent,
        alphaTest: alphaTest,
        downgrade: downgrade,
        name: gltfMat.name || ''
    };
}

/**
 * Converts a glTF node to a flat template. Handles both TRS and `matrix`
 * forms - the latter is decomposed into TRS on CPU and the rotation is
 * then converted to YXZ Euler.
 *
 * @private
 */
function _buildNode (gltfNode, warnings)
{
    var name = gltfNode.name || '';

    var t = [ 0, 0, 0 ];
    var q = [ 0, 0, 0, 1 ];
    var s = [ 1, 1, 1 ];

    if (gltfNode.matrix && gltfNode.matrix.length === 16)
    {
        GLTFParser._decomposeMatrix(gltfNode.matrix, t, q, s);
    }
    else
    {
        if (gltfNode.translation) { t[0] = gltfNode.translation[0]; t[1] = gltfNode.translation[1]; t[2] = gltfNode.translation[2]; }
        if (gltfNode.rotation)    { q[0] = gltfNode.rotation[0]; q[1] = gltfNode.rotation[1]; q[2] = gltfNode.rotation[2]; q[3] = gltfNode.rotation[3]; }
        if (gltfNode.scale)       { s[0] = gltfNode.scale[0]; s[1] = gltfNode.scale[1]; s[2] = gltfNode.scale[2]; }
    }

    var euler = GLTFParser.quatToEulerYXZ(q[0], q[1], q[2], q[3]);

    var lightIndex = -1;
    if (gltfNode.extensions && gltfNode.extensions.KHR_lights_punctual)
    {
        var ext = gltfNode.extensions.KHR_lights_punctual;
        if (typeof ext.light === 'number')
        {
            lightIndex = ext.light;
        }
    }

    if (gltfNode.weights !== undefined) { warnings.push('Node "' + name + '" has morph target weights; morph targets are not supported yet'); }
    if (gltfNode.camera !== undefined) { warnings.push('Node "' + name + '" has a camera; scene cameras are not imported (use this.cameras3d)'); }

    return {
        name: name,
        position: t,
        rotation: euler,
        //  Preserve the source quaternion. The YXZ Euler above is used to seed
        //  the Object3D transform; the quaternion is what the animation mixer
        //  slerps between rotation keyframes before converting back to Euler.
        rotationQuat: [ q[0], q[1], q[2], q[3] ],
        scale: s,
        meshIndex: (gltfNode.mesh === undefined) ? -1 : gltfNode.mesh,
        skinIndex: (gltfNode.skin === undefined) ? -1 : gltfNode.skin,
        lightIndex: lightIndex,
        childrenIndices: (gltfNode.children ? gltfNode.children.slice() : [])
    };
}

/**
 * Parses `gltf.skins[]` into flat skin templates. Each skin carries the
 * node indices acting as joints and a packed Float32Array of
 * inverse-bind matrices (16 floats per joint, column-major). When a
 * skin declares no `inverseBindMatrices` accessor the spec says to use
 * identity — we materialise an array of identities so the runtime path
 * doesn't have to branch.
 *
 * @private
 */
function _buildSkins (gltf, buffers, warnings)
{
    var out = [];
    if (!gltf.skins || !gltf.skins.length) { return out; }

    for (var s = 0; s < gltf.skins.length; s++)
    {
        var gs = gltf.skins[s];
        if (!gs || !gs.joints || !gs.joints.length)
        {
            warnings.push('Skin[' + s + '] has no joints; skipped');
            out.push(null);
            continue;
        }

        var joints = gs.joints.slice();
        var ibm = null;
        if (gs.inverseBindMatrices !== undefined)
        {
            var raw = GLTFParser.readAccessor(gltf, buffers, gs.inverseBindMatrices);
            if (raw)
            {
                ibm = (raw instanceof Float32Array) ? raw : new Float32Array(raw);
            }
        }

        if (!ibm)
        {
            //  Identity for every joint.
            ibm = new Float32Array(joints.length * 16);
            for (var j = 0; j < joints.length; j++)
            {
                var o = j * 16;
                ibm[o]      = 1; ibm[o + 5]  = 1; ibm[o + 10] = 1; ibm[o + 15] = 1;
            }
        }

        out.push({
            joints: joints,
            inverseBindMatrices: ibm,
            skeleton: (gs.skeleton !== undefined) ? gs.skeleton : null,
            name: gs.name || ''
        });
    }

    return out;
}

/**
 * Parses `gltf.animations[]` into flat clip templates consumable by
 * {@link Phaser.Animation3D.AnimationMixer3D}.
 *
 * Each clip bundles:
 *  - `samplers[]`: `{ input: Float32 keyframe times, output: Float32
 *    values, interpolation, stride }`. CUBICSPLINE is downgraded to
 *    LINEAR with a warning (tangent data is silently discarded); STEP
 *    and LINEAR are carried through unchanged.
 *  - `channels[]`: `{ nodeIndex, path, samplerIndex }`. `path` ==
 *    `'weights'` (morph targets) is dropped with a warning.
 *
 * @private
 */
function _buildAnimations (gltf, buffers, warnings)
{
    var out = [];
    if (!gltf.animations || !gltf.animations.length) { return out; }

    for (var a = 0; a < gltf.animations.length; a++)
    {
        var ga = gltf.animations[a];
        if (!ga || !ga.samplers || !ga.channels) { continue; }

        //  Decode samplers first so channels can index into them. Samplers
        //  that fail to decode become `null` placeholders so channel indices
        //  stay aligned.
        var samplers = [];
        for (var si = 0; si < ga.samplers.length; si++)
        {
            var gs = ga.samplers[si];
            var interp = gs.interpolation || 'LINEAR';
            if (interp === 'CUBICSPLINE')
            {
                warnings.push('Animation[' + a + '].sampler[' + si + '] CUBICSPLINE downgraded to LINEAR (tangents dropped)');
                interp = 'LINEAR';
            }
            else if (interp !== 'LINEAR' && interp !== 'STEP')
            {
                warnings.push('Animation[' + a + '].sampler[' + si + '] unknown interpolation "' + interp + '" -> LINEAR');
                interp = 'LINEAR';
            }

            var inAcc = gltf.accessors[gs.input];
            var outAcc = gltf.accessors[gs.output];
            if (!inAcc || !outAcc) { samplers.push(null); continue; }

            var input = GLTFParser.readAccessor(gltf, buffers, gs.input);
            var output = GLTFParser.readAccessor(gltf, buffers, gs.output);
            if (!input || !output) { samplers.push(null); continue; }

            var inputF = (input instanceof Float32Array) ? input : new Float32Array(input);
            var outputF = (output instanceof Float32Array) ? output : new Float32Array(output);

            //  Number of components per keyframe. For CUBICSPLINE the source
            //  packs 3 values per key (in-tangent, value, out-tangent); since
            //  we've downgraded to LINEAR we keep only the middle value, but
            //  we need to know the stride to slice it out.
            var stride;
            if (outAcc.type === 'VEC3') { stride = 3; }
            else if (outAcc.type === 'VEC4') { stride = 4; }
            else if (outAcc.type === 'SCALAR') { stride = 1; }
            else { stride = 1; }

            if ((gs.interpolation === 'CUBICSPLINE') && outputF.length === inputF.length * stride * 3)
            {
                //  Drop tangents: for each key i, keep values at indices
                //  [i*stride*3 + stride .. i*stride*3 + 2*stride).
                var middle = new Float32Array(inputF.length * stride);
                for (var ki = 0; ki < inputF.length; ki++)
                {
                    var srcO = ki * stride * 3 + stride;
                    var dstO = ki * stride;
                    for (var ci = 0; ci < stride; ci++) { middle[dstO + ci] = outputF[srcO + ci]; }
                }
                outputF = middle;
            }

            samplers.push({
                input: inputF,
                output: outputF,
                interpolation: interp,
                stride: stride
            });
        }

        var channels = [];
        for (var ci2 = 0; ci2 < ga.channels.length; ci2++)
        {
            var gc = ga.channels[ci2];
            if (!gc || !gc.target || gc.sampler === undefined) { continue; }
            var path = gc.target.path;
            if (path === 'weights')
            {
                warnings.push('Animation[' + a + '].channels[' + ci2 + '] path=weights (morph targets) dropped');
                continue;
            }
            if (path !== 'translation' && path !== 'rotation' && path !== 'scale')
            {
                warnings.push('Animation[' + a + '].channels[' + ci2 + '] unknown path "' + path + '" dropped');
                continue;
            }
            if (gc.target.node === undefined) { continue; }
            if (!samplers[gc.sampler]) { continue; }

            channels.push({
                nodeIndex: gc.target.node,
                path: path,
                samplerIndex: gc.sampler
            });
        }

        //  Duration is the max end time across all samplers. Skip the clip
        //  entirely if it ended up with no usable channels.
        if (!channels.length) { continue; }

        var duration = 0;
        for (var sj = 0; sj < samplers.length; sj++)
        {
            var sm = samplers[sj];
            if (!sm || !sm.input.length) { continue; }
            var last = sm.input[sm.input.length - 1];
            if (last > duration) { duration = last; }
        }

        out.push({
            name: ga.name || ('clip_' + a),
            duration: duration,
            samplers: samplers,
            channels: channels
        });
    }

    return out;
}

/**
 * Parses the `KHR_lights_punctual` extension declaration, which lives at
 * `gltf.extensions.KHR_lights_punctual.lights`. Directional, point and
 * spot lights are forwarded; any other type is recorded in `warnings[]`
 * and dropped (returning a `null` slot at the same index so node lookups
 * stay aligned).
 *
 * Spot defaults match the glTF spec: `innerConeAngle = 0`,
 * `outerConeAngle = PI / 4`. The factory turns these templates into
 * `Phaser.Lights3D.SpotLight3D` instances and wires their position +
 * direction from the owning node's world transform.
 *
 * @private
 */
function _buildLights (gltf, warnings)
{
    var out = [];
    var ext = gltf.extensions && gltf.extensions.KHR_lights_punctual;
    if (!ext || !ext.lights) { return out; }

    for (var i = 0; i < ext.lights.length; i++)
    {
        var lt = ext.lights[i];
        if (lt.type !== 'directional' && lt.type !== 'point' && lt.type !== 'spot')
        {
            warnings.push('Light[' + i + '] unknown type "' + lt.type + '" ignored');
            out.push(null);
            continue;
        }

        var color = (lt.color && lt.color.length === 3) ? [ lt.color[0], lt.color[1], lt.color[2] ] : [ 1, 1, 1 ];
        var intensity = (lt.intensity !== undefined) ? lt.intensity : 1;

        var entry = { type: lt.type, color: color, intensity: intensity, name: lt.name || '' };
        if ((lt.type === 'point' || lt.type === 'spot') && lt.range !== undefined) { entry.range = lt.range; }

        if (lt.type === 'spot')
        {
            //  glTF spec: spot.innerConeAngle defaults to 0 (hard cone),
            //  outerConeAngle defaults to PI / 4 (45° half-angle). Both
            //  are radians.
            var spec = lt.spot || {};
            entry.innerCone = (spec.innerConeAngle !== undefined) ? +spec.innerConeAngle : 0;
            entry.outerCone = (spec.outerConeAngle !== undefined) ? +spec.outerConeAngle : (Math.PI / 4);
        }

        out.push(entry);
    }

    return out;
}

/**
 * Builds a model asset template from parsed JSON + binary data. All heavy
 * lifting (accessor decoding, matrix decomposition, material downgrade)
 * happens here so the Loader's file path only has to deal with I/O.
 *
 * @function Phaser.Loader3D.GLTFAsset.build
 * @since 4.2.0
 *
 * @param {object} gltf - The parsed glTF JSON.
 * @param {ArrayBuffer[]} buffers - Resolved `buffers[]` entries (the binary chunk for a .glb, or XHR responses for a .gltf).
 * @param {(Image|HTMLCanvasElement|null)[]} images - Resolved `images[]` entries in the same order as `gltf.images`.
 *
 * @return {GLTFModelAsset} The asset template.
 */
var build = function (gltf, buffers, images)
{
    var warnings = [];

    //  Refuse unsupported required extensions up front.
    if (gltf.extensionsRequired)
    {
        for (var r = 0; r < gltf.extensionsRequired.length; r++)
        {
            var req = gltf.extensionsRequired[r];
            if (!_isSupportedExtension(req))
            {
                throw new Error('[GLTFAsset] Required extension "' + req + '" is not supported');
            }
        }
    }
    if (gltf.extensionsUsed)
    {
        for (var u = 0; u < gltf.extensionsUsed.length; u++)
        {
            var used = gltf.extensionsUsed[u];
            if (!_isSupportedExtension(used))
            {
                warnings.push('Optional extension "' + used + '" will be ignored');
            }
        }
    }

    //  Meshes.
    var meshes = [];
    var meshCount = 0;
    var primCount = 0;
    var triCount = 0;
    if (gltf.meshes)
    {
        for (var m = 0; m < gltf.meshes.length; m++)
        {
            var gm = gltf.meshes[m];
            var prims = [];
            if (gm.primitives)
            {
                for (var p = 0; p < gm.primitives.length; p++)
                {
                    var prim = _buildPrimitive(gltf, buffers, gm.primitives[p], warnings);
                    if (prim)
                    {
                        prims.push(prim);
                        primCount++;
                        triCount += prim.geometry.triangleCount;
                    }
                }
            }
            if (prims.length) { meshCount++; }
            meshes.push(prims);
        }
    }

    //  Materials.
    var materials = [];
    if (gltf.materials)
    {
        for (var ma = 0; ma < gltf.materials.length; ma++)
        {
            materials.push(_buildMaterial(gltf.materials[ma]));
        }
    }

    //  Nodes.
    var nodes = [];
    if (gltf.nodes)
    {
        for (var n = 0; n < gltf.nodes.length; n++)
        {
            nodes.push(_buildNode(gltf.nodes[n], warnings));
        }
    }

    //  Scenes.
    var scenes = [];
    if (gltf.scenes)
    {
        for (var sc = 0; sc < gltf.scenes.length; sc++)
        {
            scenes.push(gltf.scenes[sc].nodes ? gltf.scenes[sc].nodes.slice() : []);
        }
    }

    var lights = _buildLights(gltf, warnings);
    var skins = _buildSkins(gltf, buffers, warnings);
    var animations = _buildAnimations(gltf, buffers, warnings);

    return {
        meshes: meshes,
        materials: materials,
        images: images || [],
        textures: (gltf.textures ? gltf.textures.slice() : []),
        samplers: (gltf.samplers ? gltf.samplers.slice() : []),
        nodes: nodes,
        scenes: scenes,
        skins: skins,
        animations: animations,
        defaultSceneIndex: (gltf.scene !== undefined) ? gltf.scene : 0,
        lights: lights,
        stats: {
            meshCount: meshCount,
            primitiveCount: primCount,
            triangleCount: triCount,
            animationCount: animations.length,
            skinCount: skins.length
        },
        warnings: warnings
    };
};

module.exports = {
    build: build,
    ALPHA_OPAQUE: ALPHA_OPAQUE,
    ALPHA_BLEND: ALPHA_BLEND,
    ALPHA_MASK: ALPHA_MASK
};
