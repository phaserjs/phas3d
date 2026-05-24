/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../../utils/Class');

/**
 * @classdesc
 * A Material ties a shader program (provided by the
 * {@link Phaser.Renderer.WebGL3D.MaterialManager}) to a small bag of user
 * parameters (colour, tint, texture, stylization controls, blend mode).
 *
 * Four flavours ship out of the box:
 * - `'unlit_color'` - flat colour, no lighting, no texture. Great for UI,
 *   vertex-colour baked lighting or "emissive" effects.
 * - `'unlit_textured'` - samples a texture and multiplies by a tint.
 * - `'lit_color'` - Lambertian shading with the Scene's ambient,
 *   directional and up to four point lights. Optional flat shading.
 * - `'lit_textured'` - textured counterpart of `lit_color`.
 *
 * Transparency is auto-detected from `alpha < 1` or an explicit `transparent`
 * flag. Transparent meshes are drawn after opaque ones, back-to-front,
 * without depth writes.
 *
 * Textured materials support alpha test via {@link #alphaTest}: when set to
 * a value in (0, 1], fragments whose sampled alpha is below the cutoff are
 * discarded. This maps to the glTF `alphaMode: "MASK"` / `alphaCutoff`
 * convention and lets foliage / chain-link / cut-out characters render
 * correctly in the opaque pass (depth write, proper sorting) without
 * needing the transparent pass.
 *
 * @class Material
 * @memberof Phaser.Renderer.WebGL3D
 * @constructor
 * @since 4.1.0
 *
 * @param {string} type - One of `'unlit_color'`, `'unlit_textured'`, `'lit_color'` or `'lit_textured'`.
 * @param {object} [config] - Material configuration.
 * @param {number[]} [config.color] - Base colour as `[r, g, b, a]`, 0..1.
 * @param {object} [config.texture] - Texture source (Phaser Texture, TextureSource, or `create*Texture` wrapper).
 * @param {number} [config.vertexSnap=0] - Vertex-snap grid size, 0 disables.
 * @param {boolean} [config.affineUV=false] - Enable affine UV interpolation.
 * @param {string} [config.cullFace='back'] - `'back'`, `'front'` or `'none'`.
 * @param {boolean} [config.depthTest=true] - Enable depth testing.
 * @param {boolean} [config.depthWrite] - Whether the material writes to the depth buffer. Defaults to `!transparent`: opaque materials write, transparent materials do not. Override per-material when you need a transparent decal that should still occlude (depth-write `true`) or an opaque overlay that should not occlude (depth-write `false`).
 * @param {boolean} [config.transparent] - Mark as transparent. Auto-detected if omitted and `color[3] < 1`.
 * @param {number} [config.alphaTest=0] - Alpha-test cutoff in the 0..1 range. Fragments whose sampled alpha (after tint) falls below the cutoff are discarded. Set to 0 to disable. Only read by `*_textured` materials.
 * @param {string} [config.blendMode='normal'] - `'normal'`, `'additive'` or `'multiply'`.
 * @param {boolean} [config.fog=true] - Apply the camera's fog settings. Set to false to opt out per-material.
 * @param {boolean} [config.vertexColors=false] - Multiply each fragment by the interpolated mesh vertex colour.
 * @param {string} [config.shading='smooth'] - `'smooth'` (Gouraud/Phong-style interpolation) or `'flat'` (faceted). Ignored by unlit materials.
 * @param {boolean} [config.skinned=false] - Route this material through the linear-blend-skinning program variant. The mesh must be a {@link Phaser.GameObjects3D.SkinnedMesh3D} (or at least supply `jointIndices` / `jointWeights` vertex attributes); otherwise the draw silently falls back to identity joints.
 * @param {number[]} [config.emissive] - Emissive colour as `[r, g, b]`, 0..1 linear values added to the final fragment after lighting.
 * @param {number} [config.emissiveIntensity=1] - Scalar applied to {@link #emissive} every frame. Lets you pulse / dim emissive sources without rewriting the colour.
 * @param {object} [config.emissiveTexture] - Optional emissive map (same texture sources as `texture`). Sampled with `TEXCOORD_0` and multiplied onto {@link #emissive}; only consumed by `*_textured` materials.
 * @param {object} [config.normalTexture] - Optional tangent-space normal map (same texture sources as `texture`). Sampled with `TEXCOORD_0`. Only consumed by `lit_textured` materials. Tangent frame is derived in the fragment shader from screen-space derivatives, so meshes do not need explicit tangents.
 * @param {number} [config.normalScale=1] - Scalar applied to the perturbed normal's `xy` components. Use small values (`0.5`-`1.0`) for subtle relief and larger values for stylized bumps.
 * @param {number[]} [config.specular] - Specular highlight colour as `[r, g, b]`, 0..1. Defaults to `[0, 0, 0]` (no specular). Only consumed by `lit_*` materials. Implemented as a Blinn-Phong lobe, not PBR.
 * @param {number} [config.shininess=32] - Blinn-Phong specular exponent. Larger values produce tighter highlights (glossy plastic / metal). Smaller values produce broader, softer highlights.
 * @param {object} [config.occlusionTexture] - Optional baked ambient occlusion map (same texture sources as `texture`). Sampled with `TEXCOORD_0` and read from the red channel, matching glTF's `occlusionTexture` convention. Multiplies the diffuse lighting (ambient + directional + point lobes) but does not affect specular or emissive contributions. Only consumed by `lit_textured` materials.
 * @param {number} [config.occlusionStrength=1] - Blend factor for {@link #occlusionTexture}. `0` disables the map, `1` applies it at full strength.
 * @param {object} [config.textureTransform] - Optional UV transform applied before sampling each texture (`baseColor`, `emissive`, `normal`, `occlusion`). Shape: `{ offset: [x, y], scale: [x, y], rotation: number }`. Implements the glTF `KHR_texture_transform` extension; the transform is global to the material (the same matrix is used for every map).
 * @param {number} [config.texCoord=0] - UV channel used by every texture sample (`baseColor`, `emissive`, `normal`, `occlusion`). `0` reads `Mesh3D#uvs`, `1` reads `Mesh3D#uvs2` (TEXCOORD_1 in glTF). The renderer falls back to channel 0 when the mesh does not provide a second UV set.
 */
var Material = new Class({

    initialize:

    function Material (type, config)
    {
        if (config === undefined) { config = {}; }

        /**
         * Material type identifier. Maps to a program compiled by the
         * material manager.
         *
         * @name Phaser.Renderer.WebGL3D.Material#type
         * @type {string}
         */
        this.type = type;

        /**
         * Base colour / tint, as a 4-tuple of floats in the 0..1 range.
         *
         * @name Phaser.Renderer.WebGL3D.Material#color
         * @type {number[]}
         */
        this.color = config.color || [ 1, 1, 1, 1 ];

        /**
         * Optional texture source. Either a Phaser `Texture` or a raw
         * `TextureSource`-like object. Only used by `unlit_textured`.
         *
         * @name Phaser.Renderer.WebGL3D.Material#texture
         * @type {?object}
         */
        this.texture = config.texture || null;

        /**
         * Per-frame pixel-grid size for vertex snapping. Zero disables
         * the effect.
         *
         * @name Phaser.Renderer.WebGL3D.Material#vertexSnap
         * @type {number}
         */
        this.vertexSnap = (config.vertexSnap !== undefined) ? config.vertexSnap : 0;

        /**
         * Enables affine (non-perspective-correct) texture mapping when set
         * to `true`, producing screen-linear UV interpolation across triangles.
         *
         * @name Phaser.Renderer.WebGL3D.Material#affineUV
         * @type {boolean}
         */
        this.affineUV = !!config.affineUV;

        /**
         * Face culling mode: `'back'` (default), `'front'` or `'none'`.
         *
         * @name Phaser.Renderer.WebGL3D.Material#cullFace
         * @type {string}
         */
        this.cullFace = config.cullFace || 'back';

        /**
         * Whether the material writes to / tests against the depth buffer.
         * Defaults to true (opaque geometry).
         *
         * @name Phaser.Renderer.WebGL3D.Material#depthTest
         * @type {boolean}
         */
        this.depthTest = (config.depthTest !== undefined) ? config.depthTest : true;

        /**
         * Whether this material is drawn in the transparent pass. When `true`
         * the renderer:
         * - sorts the mesh back-to-front relative to the camera,
         * - enables GL_BLEND with the configured {@link #blendMode},
         * - disables depth writes (depth test still applies).
         *
         * Defaults to `color[3] < 1` (alpha-based auto-detection).
         *
         * @name Phaser.Renderer.WebGL3D.Material#transparent
         * @type {boolean}
         */
        this.transparent = (config.transparent !== undefined)
            ? !!config.transparent
            : (this.color[3] < 1);

        /**
         * Whether the material writes to the depth buffer. Independent of
         * {@link #transparent}: an opaque material can opt out of depth write
         * (e.g. an overlay decal on top of geometry), and a transparent
         * material can opt in (e.g. a frosted glass shader that should still
         * occlude what's behind it for the rest of the frame).
         *
         * Defaults to `!transparent`, matching the classic "opaque pass writes
         * depth, transparent pass does not" split.
         *
         * @name Phaser.Renderer.WebGL3D.Material#depthWrite
         * @type {boolean}
         */
        this.depthWrite = (config.depthWrite !== undefined)
            ? !!config.depthWrite
            : !this.transparent;

        /**
         * Alpha-test cutoff in the 0..1 range. When greater than zero the
         * textured fragment shader `discard`s fragments whose sampled alpha
         * (multiplied by the tint alpha) falls below this value - equivalent
         * to glTF `alphaMode: "MASK"` with `alphaCutoff`.
         *
         * Alpha-tested materials should normally be rendered in the OPAQUE
         * pass ({@link #transparent} set to false) so they write depth and
         * sort correctly. Set to 0 to disable the test.
         *
         * Only consumed by `unlit_textured`, `lit_textured` and their
         * `:skinned` variants; colour-only materials ignore the flag.
         *
         * @name Phaser.Renderer.WebGL3D.Material#alphaTest
         * @type {number}
         * @default 0
         */
        this.alphaTest = (config.alphaTest !== undefined) ? +config.alphaTest : 0;

        /**
         * Blend mode for the transparent pass. Ignored when `transparent` is
         * false. One of `'normal'`, `'additive'` or `'multiply'`.
         *
         * @name Phaser.Renderer.WebGL3D.Material#blendMode
         * @type {string}
         */
        this.blendMode = config.blendMode || 'normal';

        /**
         * Apply the active camera's fog when rendering this material. Set to
         * false to keep a material rendered at full intensity regardless of
         * scene fog (handy for UI overlays or skyboxes).
         *
         * @name Phaser.Renderer.WebGL3D.Material#fog
         * @type {boolean}
         */
        this.fog = (config.fog !== undefined) ? !!config.fog : true;

        /**
         * Multiplies each fragment by the interpolated mesh vertex colour
         * (requires `geometry.colors`). When false the vertex attribute is
         * still supplied as all-white so the shader branch is cost-free.
         *
         * @name Phaser.Renderer.WebGL3D.Material#vertexColors
         * @type {boolean}
         */
        this.vertexColors = !!config.vertexColors;

        /**
         * Shading model for lit materials. `'smooth'` uses the default
         * perspective-correct normal interpolation across triangles;
         * `'flat'` uses GLSL ES 3.00's `flat` qualifier so every fragment
         * of a triangle receives the normal of the provoking vertex,
         * producing a faceted look that combines well with {@link #vertexSnap}.
         *
         * Ignored by `unlit_*` materials (they do not read normals).
         *
         * @name Phaser.Renderer.WebGL3D.Material#shading
         * @type {string}
         */
        this.shading = config.shading || 'smooth';

        /**
         * When `true`, draw calls using this material are routed through
         * the linear-blend-skinning program variant. The shader then
         * expects `JOINTS_0` / `WEIGHTS_0` vertex attributes and a
         * `u_jointMatrix[]` uniform array (both are supplied by the
         * renderer for {@link Phaser.GameObjects3D.SkinnedMesh3D}).
         *
         * A single Material cannot be simultaneously static and skinned;
         * clone it (with `skinned: true`) if you need both.
         *
         * @name Phaser.Renderer.WebGL3D.Material#skinned
         * @type {boolean}
         */
        this.skinned = !!config.skinned;

        /**
         * Emissive colour as `[r, g, b]`, added to the final fragment after
         * lighting and before fog. Defaults to black, so emissive is opt-in.
         *
         * @name Phaser.Renderer.WebGL3D.Material#emissive
         * @type {number[]}
         */
        this.emissive = config.emissive ? [
            config.emissive[0] || 0,
            config.emissive[1] || 0,
            config.emissive[2] || 0
        ] : [ 0, 0, 0 ];

        /**
         * Scalar multiplier applied to {@link #emissive} every frame. Use it
         * to pulse emissive intensity without rebuilding the colour.
         *
         * @name Phaser.Renderer.WebGL3D.Material#emissiveIntensity
         * @type {number}
         */
        this.emissiveIntensity = (config.emissiveIntensity !== undefined) ? +config.emissiveIntensity : 1;

        /**
         * Optional emissive map. Multiplied onto {@link #emissive} per-pixel
         * using `TEXCOORD_0`. Only consumed by `*_textured` materials.
         *
         * @name Phaser.Renderer.WebGL3D.Material#emissiveTexture
         * @type {?object}
         */
        this.emissiveTexture = config.emissiveTexture || null;

        /**
         * Optional tangent-space normal map. Sampled with `TEXCOORD_0` and
         * combined with a TBN frame derived in the fragment shader from
         * `dFdx` / `dFdy` of world position and UV. Only consumed by
         * `lit_textured` materials.
         *
         * @name Phaser.Renderer.WebGL3D.Material#normalTexture
         * @type {?object}
         */
        this.normalTexture = config.normalTexture || null;

        /**
         * Scalar applied to the perturbed normal's `xy` components. Defaults
         * to `1`. Smaller values produce subtle relief; larger values produce
         * exaggerated bumps.
         *
         * @name Phaser.Renderer.WebGL3D.Material#normalScale
         * @type {number}
         */
        this.normalScale = (config.normalScale !== undefined) ? +config.normalScale : 1;

        /**
         * Blinn-Phong specular highlight colour. Added on top of the diffuse
         * lobe for `lit_*` materials. Defaults to black so specular is
         * opt-in and free when unused.
         *
         * @name Phaser.Renderer.WebGL3D.Material#specular
         * @type {number[]}
         */
        this.specular = config.specular ? [
            config.specular[0] || 0,
            config.specular[1] || 0,
            config.specular[2] || 0
        ] : [ 0, 0, 0 ];

        /**
         * Blinn-Phong specular exponent. Sharper highlights at higher values.
         *
         * @name Phaser.Renderer.WebGL3D.Material#shininess
         * @type {number}
         */
        this.shininess = (config.shininess !== undefined) ? +config.shininess : 32;

        /**
         * Optional ambient-occlusion map. Sampled with `TEXCOORD_0`, read from
         * the red channel. Multiplies diffuse lighting (ambient + directional
         * + point lobes) before specular and emissive are added. Only
         * consumed by `lit_textured` materials.
         *
         * @name Phaser.Renderer.WebGL3D.Material#occlusionTexture
         * @type {?object}
         */
        this.occlusionTexture = config.occlusionTexture || null;

        /**
         * Blend factor for {@link #occlusionTexture}. `0` disables the map,
         * `1` applies it at full strength. Matches glTF's
         * `occlusionTexture.strength` convention.
         *
         * @name Phaser.Renderer.WebGL3D.Material#occlusionStrength
         * @type {number}
         */
        this.occlusionStrength = (config.occlusionStrength !== undefined) ? +config.occlusionStrength : 1;

        /**
         * Optional UV transform applied to every texture sample (baseColor,
         * emissive, normal, occlusion) by the `*_textured` shader programs.
         * Implements the glTF `KHR_texture_transform` extension and is shared
         * across every map for simplicity (the spec allows one transform per
         * texture; the loader currently picks the baseColor transform and
         * applies it everywhere, surfacing the rest as `downgrade` notes).
         *
         * @name Phaser.Renderer.WebGL3D.Material#textureTransform
         * @type {?{ offset: number[], scale: number[], rotation: number }}
         */
        this.textureTransform = config.textureTransform
            ? _normaliseTextureTransform(config.textureTransform)
            : null;

        /**
         * UV channel sampled by every textured map (`baseColor`, `emissive`,
         * `normal`, `occlusion`). `0` reads `Mesh3D#uvs`, `1` reads
         * `Mesh3D#uvs2`. The renderer silently falls back to channel `0`
         * when the mesh does not carry a second UV set.
         *
         * Implements the glTF `texCoord` field on `*.textureInfo` blocks.
         * The current pipeline applies a single channel to every map for
         * simplicity (one extra `vec2` attribute per draw); divergent
         * `texCoord` values across maps are surfaced as `downgrade` notes
         * by the loader.
         *
         * @name Phaser.Renderer.WebGL3D.Material#texCoord
         * @type {number}
         * @default 0
         */
        this.texCoord = (config.texCoord === 1) ? 1 : 0;
    },

    /**
     * Replaces the texture. Accepts a Phaser `Texture`, a `TextureSource` or
     * anything exposing a `glTexture` / `webGLTexture` field.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setTexture
     * @since 4.1.0
     *
     * @param {object} texture - The new texture reference.
     *
     * @return {this}
     */
    setTexture: function (texture)
    {
        this.texture = texture;
        return this;
    },

    /**
     * Updates the material colour / tint in place. When `a` drops below 1 the
     * material is automatically promoted to transparent; set {@link #transparent}
     * explicitly afterwards if you need a different behaviour.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setColor
     * @since 4.1.0
     *
     * @param {number} r - Red, 0..1.
     * @param {number} g - Green, 0..1.
     * @param {number} b - Blue, 0..1.
     * @param {number} [a=1] - Alpha, 0..1.
     *
     * @return {this}
     */
    setColor: function (r, g, b, a)
    {
        this.color[0] = r;
        this.color[1] = g;
        this.color[2] = b;
        this.color[3] = (a !== undefined) ? a : 1;
        if (this.color[3] < 1) { this.transparent = true; }
        return this;
    },

    /**
     * Toggles the transparent flag and (optionally) the blend mode in one
     * call.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setTransparent
     * @since 4.1.0
     *
     * @param {boolean} transparent - Whether this material is transparent.
     * @param {string} [blendMode] - New blend mode. Ignored when `transparent` is false.
     *
     * @return {this}
     */
    setTransparent: function (transparent, blendMode)
    {
        this.transparent = !!transparent;
        if (blendMode) { this.blendMode = blendMode; }
        return this;
    },

    /**
     * Sets the depth-write flag explicitly. Useful when the default
     * (`!transparent`) does not match the desired sorting behaviour.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setDepthWrite
     * @since 4.2.0
     *
     * @param {boolean} write - Whether the material writes to the depth buffer.
     *
     * @return {this}
     */
    setDepthWrite: function (write)
    {
        this.depthWrite = !!write;
        return this;
    },

    /**
     * Updates the emissive colour and (optionally) intensity in place.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setEmissive
     * @since 4.2.0
     *
     * @param {number} r - Red, 0..1.
     * @param {number} g - Green, 0..1.
     * @param {number} b - Blue, 0..1.
     * @param {number} [intensity] - Optional intensity multiplier.
     *
     * @return {this}
     */
    setEmissive: function (r, g, b, intensity)
    {
        this.emissive[0] = r;
        this.emissive[1] = g;
        this.emissive[2] = b;
        if (intensity !== undefined) { this.emissiveIntensity = intensity; }
        return this;
    },

    /**
     * Sets the normal map and its scale in one call. Pass `null` for the
     * texture to remove an existing normal map.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setNormalMap
     * @since 4.2.0
     *
     * @param {?object} texture - Normal map texture, or `null` to clear.
     * @param {number} [scale] - Optional scalar applied to the perturbed normal `xy`.
     *
     * @return {this}
     */
    setNormalMap: function (texture, scale)
    {
        this.normalTexture = texture || null;
        if (scale !== undefined) { this.normalScale = +scale; }
        return this;
    },

    /**
     * Sets the Blinn-Phong specular colour and (optionally) the shininess
     * exponent in one call.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setSpecular
     * @since 4.2.0
     *
     * @param {number} r - Red, 0..1.
     * @param {number} g - Green, 0..1.
     * @param {number} b - Blue, 0..1.
     * @param {number} [shininess] - Optional shininess exponent.
     *
     * @return {this}
     */
    setSpecular: function (r, g, b, shininess)
    {
        this.specular[0] = r;
        this.specular[1] = g;
        this.specular[2] = b;
        if (shininess !== undefined) { this.shininess = +shininess; }
        return this;
    },

    /**
     * Sets the ambient-occlusion map and (optionally) its strength.
     * Pass `null` to clear an existing map.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setOcclusionMap
     * @since 4.2.0
     *
     * @param {?object} texture - Occlusion map texture, or `null` to clear.
     * @param {number} [strength] - Optional blend factor in the 0..1 range.
     *
     * @return {this}
     */
    setOcclusionMap: function (texture, strength)
    {
        this.occlusionTexture = texture || null;
        if (strength !== undefined) { this.occlusionStrength = +strength; }
        return this;
    },

    /**
     * Sets the per-material UV transform (`offset`, `scale`, `rotation`).
     * Pass `null` to clear an existing transform.
     *
     * @method Phaser.Renderer.WebGL3D.Material#setTextureTransform
     * @since 4.2.0
     *
     * @param {?{ offset: number[], scale: number[], rotation: number }} transform - Transform spec, or `null` to clear.
     *
     * @return {this}
     */
    setTextureTransform: function (transform)
    {
        this.textureTransform = transform ? _normaliseTextureTransform(transform) : null;
        return this;
    },

    /**
     * Selects the UV channel sampled by the textured shaders. Pass `0` for
     * `Mesh3D#uvs` (TEXCOORD_0) or `1` for `Mesh3D#uvs2` (TEXCOORD_1).
     *
     * @method Phaser.Renderer.WebGL3D.Material#setTexCoord
     * @since 4.2.0
     *
     * @param {number} channel - `0` or `1`.
     *
     * @return {this}
     */
    setTexCoord: function (channel)
    {
        this.texCoord = (channel === 1) ? 1 : 0;
        return this;
    }

});

/**
 * Fills in defaults for a partial UV transform spec so the renderer always
 * sees a complete `{ offset, scale, rotation }` triple.
 *
 * @ignore
 */
function _normaliseTextureTransform (t)
{
    var offset = (t.offset && t.offset.length === 2) ? [ +t.offset[0] || 0, +t.offset[1] || 0 ] : [ 0, 0 ];
    var scale = (t.scale && t.scale.length === 2) ? [
        (t.scale[0] !== undefined) ? +t.scale[0] : 1,
        (t.scale[1] !== undefined) ? +t.scale[1] : 1
    ] : [ 1, 1 ];
    var rotation = (t.rotation !== undefined) ? +t.rotation : 0;
    return { offset: offset, scale: scale, rotation: rotation };
}

module.exports = Material;
