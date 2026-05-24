/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../../utils/Class');
var Shaders = require('./shaders');

//  Minimal helpers -------------------------------------------------------

function compileShader (gl, type, source, name)
{
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    {
        var log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error('[WebGL3D] Failed to compile ' + name + ' shader: ' + log);
    }

    return shader;
}

function linkProgram (gl, vs, fs, name)
{
    var program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    {
        var log = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error('[WebGL3D] Failed to link ' + name + ' program: ' + log);
    }

    return program;
}

function collectUniforms (gl, program, names)
{
    var out = {};
    for (var i = 0; i < names.length; i++)
    {
        var name = names[i];
        out[name] = gl.getUniformLocation(program, name);
    }
    return out;
}

/**
 * @classdesc
 * The MaterialManager owns the small catalogue of shader programs used by
 * the WebGL3D renderer, compiles them lazily on first use and caches uniform
 * locations so the inner render loop can just call `gl.uniform*` directly.
 *
 * Eight programs are compiled up front, one per material type × skinning
 * flavour combination:
 *  - `'unlit_color'` / `'unlit_color:skinned'`.
 *  - `'unlit_textured'` / `'unlit_textured:skinned'`.
 *  - `'lit_color'` / `'lit_color:skinned'`: Lambertian-lit solid colour.
 *    Reads normals and the Scene's {@link Phaser.Lights3D.LightManager3D}
 *    state.
 *  - `'lit_textured'` / `'lit_textured:skinned'`: textured counterpart.
 *
 * Skinned variants use the same uniform names as their static counterparts
 * except:
 *  - `u_model` is absent (the joint matrices encode the world transform).
 *  - `u_normalMatrix` is absent (the skin matrix's upper-3x3 is used).
 *  - `u_jointMatrix` (`mat4[MAX_JOINTS]`) replaces the model matrix.
 *
 * The compiled program bundles exposed on `.programs` have the shape:
 *  ```js
 *  {
 *    program: WebGLProgram,
 *    uniforms: { u_viewProjection, u_color, u_jointMatrix, ... }
 *  }
 *  ```
 *
 * @class MaterialManager
 * @memberof Phaser.Renderer.WebGL3D
 * @constructor
 * @since 4.1.0
 *
 * @param {Phaser.Renderer.WebGL3D.WebGL3DRenderer} renderer - Owning renderer.
 */
var MaterialManager = new Class({

    initialize:

    function MaterialManager (renderer)
    {
        /**
         * The owning WebGL3D renderer.
         *
         * @name Phaser.Renderer.WebGL3D.MaterialManager#renderer
         * @type {Phaser.Renderer.WebGL3D.WebGL3DRenderer}
         */
        this.renderer = renderer;

        /**
         * The WebGL2 rendering context.
         *
         * @name Phaser.Renderer.WebGL3D.MaterialManager#gl
         * @type {WebGL2RenderingContext}
         */
        this.gl = renderer.gl;

        /**
         * Compiled program bundles keyed by material type.
         *
         * @name Phaser.Renderer.WebGL3D.MaterialManager#programs
         * @type {Object<string,{program:WebGLProgram,uniforms:Object}>}
         */
        this.programs = {};

        //  Static (non-skinned) variants.
        this._compile('unlit_color', Shaders.UnlitColor, [
            'u_model', 'u_viewProjection', 'u_color', 'u_viewport', 'u_snap',
            'u_useVColor', 'u_emissive',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        this._compile('unlit_textured', Shaders.UnlitTextured, [
            'u_model', 'u_viewProjection', 'u_tint', 'u_texture',
            'u_viewport', 'u_snap', 'u_affine', 'u_alphaTest',
            'u_useVColor', 'u_useUV1', 'u_uvTransform',
            'u_emissive', 'u_emissiveTexture', 'u_useEmissiveTexture',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        //  Lit materials. Light array uniforms resolve to the array's base
        //  slot when queried by name; `gl.uniform3fv`/`uniform1fv` then
        //  uploads all four elements in one call. Keeping the full name
        //  list flat here matches the 'unlit_*' pattern above.
        this._compile('lit_color', Shaders.LitColor, [
            'u_model', 'u_viewProjection', 'u_normalMatrix',
            'u_color', 'u_viewport', 'u_snap',
            'u_useVColor', 'u_shading',
            'u_ambientColor',
            'u_dirColor', 'u_dirDir', 'u_dirIntensity',
            'u_pointCount', 'u_pointPos', 'u_pointColor',
            'u_pointIntensity', 'u_pointRange',
            'u_spotCount', 'u_spotPos', 'u_spotDir', 'u_spotColor',
            'u_spotIntensity', 'u_spotRange',
            'u_spotInnerCos', 'u_spotOuterCos',
            'u_emissive',
            'u_useSpecular', 'u_specularColor', 'u_shininess', 'u_viewPos',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        this._compile('lit_textured', Shaders.LitTextured, [
            'u_model', 'u_viewProjection', 'u_normalMatrix',
            'u_tint', 'u_texture',
            'u_viewport', 'u_snap', 'u_affine', 'u_alphaTest',
            'u_useVColor', 'u_useUV1', 'u_uvTransform', 'u_shading',
            'u_ambientColor',
            'u_dirColor', 'u_dirDir', 'u_dirIntensity',
            'u_pointCount', 'u_pointPos', 'u_pointColor',
            'u_pointIntensity', 'u_pointRange',
            'u_spotCount', 'u_spotPos', 'u_spotDir', 'u_spotColor',
            'u_spotIntensity', 'u_spotRange',
            'u_spotInnerCos', 'u_spotOuterCos',
            'u_emissive', 'u_emissiveTexture', 'u_useEmissiveTexture',
            'u_normalTexture', 'u_useNormalTexture', 'u_normalScale',
            'u_occlusionTexture', 'u_useOcclusionTexture', 'u_occlusionStrength',
            'u_useSpecular', 'u_specularColor', 'u_shininess', 'u_viewPos',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        //  Skinned variants. Share the same uniform surface as the static
        //  programs minus u_model / u_normalMatrix (the skin matrix replaces
        //  both) and plus u_jointMatrix[] for the CPU-supplied bone
        //  transforms. Querying `u_jointMatrix` by name returns the location
        //  of slot 0; `gl.uniformMatrix4fv(loc, false, flatBuffer)` uploads
        //  the whole array in one call.
        this._compile('unlit_color:skinned', Shaders.UnlitColorSkinned, [
            'u_viewProjection', 'u_jointMatrix', 'u_color',
            'u_viewport', 'u_snap', 'u_useVColor',
            'u_emissive',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        this._compile('unlit_textured:skinned', Shaders.UnlitTexturedSkinned, [
            'u_viewProjection', 'u_jointMatrix', 'u_tint', 'u_texture',
            'u_viewport', 'u_snap', 'u_affine', 'u_alphaTest', 'u_useVColor',
            'u_useUV1', 'u_uvTransform',
            'u_emissive', 'u_emissiveTexture', 'u_useEmissiveTexture',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        this._compile('lit_color:skinned', Shaders.LitColorSkinned, [
            'u_viewProjection', 'u_jointMatrix',
            'u_color', 'u_viewport', 'u_snap',
            'u_useVColor', 'u_shading',
            'u_ambientColor',
            'u_dirColor', 'u_dirDir', 'u_dirIntensity',
            'u_pointCount', 'u_pointPos', 'u_pointColor',
            'u_pointIntensity', 'u_pointRange',
            'u_spotCount', 'u_spotPos', 'u_spotDir', 'u_spotColor',
            'u_spotIntensity', 'u_spotRange',
            'u_spotInnerCos', 'u_spotOuterCos',
            'u_emissive',
            'u_useSpecular', 'u_specularColor', 'u_shininess', 'u_viewPos',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        this._compile('lit_textured:skinned', Shaders.LitTexturedSkinned, [
            'u_viewProjection', 'u_jointMatrix',
            'u_tint', 'u_texture',
            'u_viewport', 'u_snap', 'u_affine', 'u_alphaTest',
            'u_useVColor', 'u_useUV1', 'u_uvTransform', 'u_shading',
            'u_ambientColor',
            'u_dirColor', 'u_dirDir', 'u_dirIntensity',
            'u_pointCount', 'u_pointPos', 'u_pointColor',
            'u_pointIntensity', 'u_pointRange',
            'u_spotCount', 'u_spotPos', 'u_spotDir', 'u_spotColor',
            'u_spotIntensity', 'u_spotRange',
            'u_spotInnerCos', 'u_spotOuterCos',
            'u_emissive', 'u_emissiveTexture', 'u_useEmissiveTexture',
            'u_normalTexture', 'u_useNormalTexture', 'u_normalScale',
            'u_occlusionTexture', 'u_useOcclusionTexture', 'u_occlusionStrength',
            'u_useSpecular', 'u_specularColor', 'u_shininess', 'u_viewPos',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        //  Instanced variants. Same uniform surface as the static
        //  counterparts; only the vertex stage gains per-instance
        //  attributes (mat4 a_instanceMatrix at loc 7..10, vec3
        //  a_instanceColor at loc 11). Used by `InstancedMesh3D` via
        //  `gl.drawElementsInstanced`.
        this._compile('unlit_color:instanced', Shaders.UnlitColorInstanced, [
            'u_model', 'u_viewProjection', 'u_color', 'u_viewport', 'u_snap',
            'u_useVColor', 'u_emissive',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        this._compile('unlit_textured:instanced', Shaders.UnlitTexturedInstanced, [
            'u_model', 'u_viewProjection', 'u_tint', 'u_texture',
            'u_viewport', 'u_snap', 'u_affine', 'u_alphaTest',
            'u_useVColor', 'u_useUV1', 'u_uvTransform',
            'u_emissive', 'u_emissiveTexture', 'u_useEmissiveTexture',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        this._compile('lit_color:instanced', Shaders.LitColorInstanced, [
            'u_model', 'u_viewProjection', 'u_normalMatrix',
            'u_color', 'u_viewport', 'u_snap',
            'u_useVColor', 'u_shading',
            'u_ambientColor',
            'u_dirColor', 'u_dirDir', 'u_dirIntensity',
            'u_pointCount', 'u_pointPos', 'u_pointColor',
            'u_pointIntensity', 'u_pointRange',
            'u_spotCount', 'u_spotPos', 'u_spotDir', 'u_spotColor',
            'u_spotIntensity', 'u_spotRange',
            'u_spotInnerCos', 'u_spotOuterCos',
            'u_emissive',
            'u_useSpecular', 'u_specularColor', 'u_shininess', 'u_viewPos',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);

        this._compile('lit_textured:instanced', Shaders.LitTexturedInstanced, [
            'u_model', 'u_viewProjection', 'u_normalMatrix',
            'u_tint', 'u_texture',
            'u_viewport', 'u_snap', 'u_affine', 'u_alphaTest',
            'u_useVColor', 'u_useUV1', 'u_uvTransform', 'u_shading',
            'u_ambientColor',
            'u_dirColor', 'u_dirDir', 'u_dirIntensity',
            'u_pointCount', 'u_pointPos', 'u_pointColor',
            'u_pointIntensity', 'u_pointRange',
            'u_spotCount', 'u_spotPos', 'u_spotDir', 'u_spotColor',
            'u_spotIntensity', 'u_spotRange',
            'u_spotInnerCos', 'u_spotOuterCos',
            'u_emissive', 'u_emissiveTexture', 'u_useEmissiveTexture',
            'u_normalTexture', 'u_useNormalTexture', 'u_normalScale',
            'u_occlusionTexture', 'u_useOcclusionTexture', 'u_occlusionStrength',
            'u_useSpecular', 'u_specularColor', 'u_shininess', 'u_viewPos',
            'u_fogEnabled', 'u_fogColor', 'u_fogNear', 'u_fogFar',
            'u_useSRGB'
        ]);
    },

    _compile: function (type, shader, uniformNames)
    {
        var gl = this.gl;

        var vs = compileShader(gl, gl.VERTEX_SHADER, shader.vertex, shader.name + ':vertex');
        var fs = compileShader(gl, gl.FRAGMENT_SHADER, shader.fragment, shader.name + ':fragment');
        var program = linkProgram(gl, vs, fs, shader.name);

        //  Shaders can be detached after linking; the program keeps a refcount.
        gl.deleteShader(vs);
        gl.deleteShader(fs);

        this.programs[type] = {
            program: program,
            uniforms: collectUniforms(gl, program, uniformNames)
        };
    },

    /**
     * Returns the program bundle for the given material type. Variant
     * suffix flags select the right shader family:
     *
     *  - `skinned: true`   → `<type>:skinned` (linear-blend skinning).
     *  - `instanced: true` → `<type>:instanced` (GPU instancing).
     *
     * Skinning and instancing are mutually exclusive in the current
     * shader catalogue. Passing both returns the skinned variant; if you
     * actually need both at once, sit tight — that combination is on the
     * roadmap.
     *
     * @method Phaser.Renderer.WebGL3D.MaterialManager#getProgram
     * @since 4.1.0
     *
     * @param {string} type - Material type, e.g. `'unlit_color'`.
     * @param {(boolean|object)} [variant=false] - `true` for the skinned
     *   variant (legacy), or an object `{ skinned, instanced }` for the
     *   newer flag-style call.
     *
     * @return {{program:WebGLProgram,uniforms:Object}}
     */
    getProgram: function (type, variant)
    {
        var skinned = false;
        var instanced = false;

        if (typeof variant === 'boolean')
        {
            skinned = variant;
        }
        else if (variant)
        {
            skinned = !!variant.skinned;
            instanced = !!variant.instanced;
        }

        var key = type;
        if (skinned) { key += ':skinned'; }
        else if (instanced) { key += ':instanced'; }

        var bundle = this.programs[key];
        if (!bundle) { throw new Error('[WebGL3D] Unknown material type: ' + key); }
        return bundle;
    },

    /**
     * Destroys all cached GL programs.
     *
     * @method Phaser.Renderer.WebGL3D.MaterialManager#destroy
     * @since 4.1.0
     */
    destroy: function ()
    {
        var gl = this.gl;
        if (gl)
        {
            for (var key in this.programs)
            {
                gl.deleteProgram(this.programs[key].program);
            }
        }
        this.programs = {};
        this.renderer = null;
        this.gl = null;
    }

});

module.exports = MaterialManager;
