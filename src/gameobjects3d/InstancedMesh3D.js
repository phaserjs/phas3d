/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Mesh3D = require('./Mesh3D');
var Matrix4 = require('../math/Matrix4');

/**
 * @classdesc
 * A `Mesh3D` that draws its geometry many times in a single GL call using
 * GPU instancing (`gl.drawElementsInstanced`). Each instance carries its
 * own world-space `mat4` transform and (optionally) an RGB tint colour.
 *
 * The whole batch shares one geometry, one material, one program — so the
 * driver-side cost grows with the *batch* count, not the *instance*
 * count. A typical RTX-class laptop can sustain 100k+ instances at 60fps
 * where the same number of individual `Mesh3D` would draw 100k draw
 * calls and tank.
 *
 * Live state:
 *
 *  - `count` — how many of the `maxInstances` slots are active. Set this
 *    lower than `maxInstances` to draw a subset; raise it on demand.
 *  - `instanceMatrices` (Float32Array, `maxInstances * 16`, column-major).
 *  - `instanceColors` (Float32Array, `maxInstances * 3`) when constructed
 *    with `useColors: true`. Multiplied by the material's base colour /
 *    texture sample, so plain white leaves the look untouched.
 *
 * After mutating the typed arrays, set `instancesDirty = true` (or call
 * `commitInstances()` to do it explicitly). The renderer re-uploads the
 * VBOs the next time the mesh is drawn.
 *
 * Limitations (intentional, doc-friendly):
 *
 *  - The current renderer ships instanced variants of the four
 *    *non-skinned* lit / unlit shaders. Combining instancing with linear
 *    blend skinning is out of scope today.
 *  - Frustum culling is per-mesh, not per-instance. Spread the batch
 *    over a large bounding sphere (`mesh.boundingSphere.radius`) to
 *    keep distant clusters from popping.
 *  - Picking still uses the mesh's bounding sphere; per-instance
 *    raycasts are not implemented.
 *
 * @class InstancedMesh3D
 * @extends Phaser.GameObjects3D.Mesh3D
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.2.0
 *
 * @param {Phaser.Scene} scene - The Scene this mesh belongs to.
 * @param {object} geometry - Same shape as {@link Phaser.GameObjects3D.Mesh3D}.
 * @param {Phaser.Renderer.WebGL3D.Material} material - Material to render with.
 * @param {object} [config] - Instancing configuration.
 * @param {number} [config.maxInstances=1024] - Hard cap on instances. The matrix / colour buffers are sized once and never grown.
 * @param {number} [config.count] - Initial active count. Defaults to `maxInstances`.
 * @param {boolean} [config.useColors=false] - Allocate the per-instance colour buffer too.
 */
var InstancedMesh3D = new Class({

    Extends: Mesh3D,

    initialize:

    function InstancedMesh3D (scene, geometry, material, config)
    {
        Mesh3D.call(this, scene, geometry, material);

        if (config === undefined) { config = {}; }

        this.type = 'InstancedMesh3D';

        /**
         * Marker the renderer keys off to switch to the `*_instanced`
         * shader variants.
         *
         * @name Phaser.GameObjects3D.InstancedMesh3D#_isInstanced
         * @type {boolean}
         * @private
         */
        this._isInstanced = true;

        /**
         * Hard upper bound for the instance count. The per-instance
         * buffers are allocated once at this size; `count` decides how
         * many of those slots are actually drawn each frame.
         *
         * @name Phaser.GameObjects3D.InstancedMesh3D#maxInstances
         * @type {number}
         */
        this.maxInstances = (config.maxInstances !== undefined) ? config.maxInstances | 0 : 1024;
        if (this.maxInstances < 1) { this.maxInstances = 1; }

        /**
         * Active instance count for the next draw. Must satisfy
         * `0 <= count <= maxInstances`.
         *
         * @name Phaser.GameObjects3D.InstancedMesh3D#count
         * @type {number}
         */
        this.count = (config.count !== undefined) ? config.count | 0 : this.maxInstances;
        if (this.count < 0) { this.count = 0; }
        if (this.count > this.maxInstances) { this.count = this.maxInstances; }

        /**
         * Per-instance world matrices, packed column-major
         * (`[m0..m15, m0..m15, ...]`). Initialised to the identity for
         * every slot so a freshly built mesh draws every instance at
         * the origin until you start writing real transforms.
         *
         * @name Phaser.GameObjects3D.InstancedMesh3D#instanceMatrices
         * @type {Float32Array}
         */
        this.instanceMatrices = new Float32Array(this.maxInstances * 16);
        for (var i = 0; i < this.maxInstances; i++)
        {
            var o = i * 16;
            this.instanceMatrices[o]      = 1;
            this.instanceMatrices[o + 5]  = 1;
            this.instanceMatrices[o + 10] = 1;
            this.instanceMatrices[o + 15] = 1;
        }

        /**
         * Optional per-instance RGB tint, packed `[r,g,b, r,g,b, ...]`.
         * Multiplied by the material's base colour / texture sample in
         * the fragment shader. `null` when the mesh was constructed
         * without `useColors: true`.
         *
         * @name Phaser.GameObjects3D.InstancedMesh3D#instanceColors
         * @type {?Float32Array}
         */
        this.instanceColors = null;
        if (config.useColors)
        {
            this.instanceColors = new Float32Array(this.maxInstances * 3);
            for (var c = 0; c < this.instanceColors.length; c++) { this.instanceColors[c] = 1; }
        }

        /**
         * Mark the matrix / colour buffers dirty so the renderer
         * re-uploads them on the next frame. Use {@link #commitInstances}
         * to flag this from user code.
         *
         * @name Phaser.GameObjects3D.InstancedMesh3D#instancesDirty
         * @type {boolean}
         */
        this.instancesDirty = true;
    },

    /**
     * Writes one column-major mat4 (16 floats) into instance slot `i`.
     * Mark the mesh dirty when done.
     *
     * @method Phaser.GameObjects3D.InstancedMesh3D#setMatrixAt
     * @since 4.2.0
     *
     * @param {number} i - Instance slot (0 .. count-1).
     * @param {(number[]|Float32Array|Phaser.Math.Matrix4)} matrix - Source matrix in column-major order. Accepts a `Matrix4` (uses `.val`), or a flat 16-element array.
     *
     * @return {this}
     */
    setMatrixAt: function (i, matrix)
    {
        if (i < 0 || i >= this.maxInstances) { return this; }

        var src = matrix;
        if (src && src.val) { src = src.val; }
        if (!src || src.length < 16) { return this; }

        var o = i * 16;
        for (var k = 0; k < 16; k++) { this.instanceMatrices[o + k] = src[k]; }
        this.instancesDirty = true;
        return this;
    },

    /**
     * Writes a translation-only matrix into instance slot `i`. Quickest
     * way to scatter a batch of identical-looking instances by position.
     *
     * @method Phaser.GameObjects3D.InstancedMesh3D#setPositionAt
     * @since 4.2.0
     *
     * @param {number} i - Instance slot.
     * @param {number} x - World X.
     * @param {number} y - World Y.
     * @param {number} z - World Z.
     *
     * @return {this}
     */
    setPositionAt: function (i, x, y, z)
    {
        if (i < 0 || i >= this.maxInstances) { return this; }

        var o = i * 16;
        this.instanceMatrices[o]      = 1;
        this.instanceMatrices[o + 1]  = 0;
        this.instanceMatrices[o + 2]  = 0;
        this.instanceMatrices[o + 3]  = 0;
        this.instanceMatrices[o + 4]  = 0;
        this.instanceMatrices[o + 5]  = 1;
        this.instanceMatrices[o + 6]  = 0;
        this.instanceMatrices[o + 7]  = 0;
        this.instanceMatrices[o + 8]  = 0;
        this.instanceMatrices[o + 9]  = 0;
        this.instanceMatrices[o + 10] = 1;
        this.instanceMatrices[o + 11] = 0;
        this.instanceMatrices[o + 12] = x;
        this.instanceMatrices[o + 13] = y;
        this.instanceMatrices[o + 14] = z;
        this.instanceMatrices[o + 15] = 1;
        this.instancesDirty = true;
        return this;
    },

    /**
     * Writes a translation + uniform scale matrix into instance slot `i`.
     * For non-uniform scales / rotations build the matrix yourself with
     * `Phaser.Math.Matrix4` and pass it to {@link #setMatrixAt}.
     *
     * @method Phaser.GameObjects3D.InstancedMesh3D#setPositionScaleAt
     * @since 4.2.0
     *
     * @param {number} i - Instance slot.
     * @param {number} x - World X.
     * @param {number} y - World Y.
     * @param {number} z - World Z.
     * @param {number} scale - Uniform scale factor.
     *
     * @return {this}
     */
    setPositionScaleAt: function (i, x, y, z, scale)
    {
        if (i < 0 || i >= this.maxInstances) { return this; }
        var s = (scale !== undefined) ? scale : 1;

        var o = i * 16;
        this.instanceMatrices[o]      = s;
        this.instanceMatrices[o + 1]  = 0;
        this.instanceMatrices[o + 2]  = 0;
        this.instanceMatrices[o + 3]  = 0;
        this.instanceMatrices[o + 4]  = 0;
        this.instanceMatrices[o + 5]  = s;
        this.instanceMatrices[o + 6]  = 0;
        this.instanceMatrices[o + 7]  = 0;
        this.instanceMatrices[o + 8]  = 0;
        this.instanceMatrices[o + 9]  = 0;
        this.instanceMatrices[o + 10] = s;
        this.instanceMatrices[o + 11] = 0;
        this.instanceMatrices[o + 12] = x;
        this.instanceMatrices[o + 13] = y;
        this.instanceMatrices[o + 14] = z;
        this.instanceMatrices[o + 15] = 1;
        this.instancesDirty = true;
        return this;
    },

    /**
     * Reads slot `i` back into a Matrix4. Convenience wrapper for code
     * that wants to keep using the existing math helpers.
     *
     * @method Phaser.GameObjects3D.InstancedMesh3D#getMatrixAt
     * @since 4.2.0
     *
     * @param {number} i - Instance slot.
     * @param {Phaser.Math.Matrix4} [out] - Optional matrix to write into.
     *
     * @return {Phaser.Math.Matrix4}
     */
    getMatrixAt: function (i, out)
    {
        if (out === undefined) { out = new Matrix4(); }
        if (i < 0 || i >= this.maxInstances) { return out; }

        var o = i * 16;
        var dst = out.val;
        for (var k = 0; k < 16; k++) { dst[k] = this.instanceMatrices[o + k]; }
        return out;
    },

    /**
     * Sets the per-instance tint at slot `i`. Requires `useColors: true`
     * at construction (otherwise the colour buffer was never allocated
     * and the call is a no-op).
     *
     * @method Phaser.GameObjects3D.InstancedMesh3D#setColorAt
     * @since 4.2.0
     *
     * @param {number} i - Instance slot.
     * @param {number} r - Red `[0..1]`.
     * @param {number} g - Green `[0..1]`.
     * @param {number} b - Blue `[0..1]`.
     *
     * @return {this}
     */
    setColorAt: function (i, r, g, b)
    {
        if (!this.instanceColors || i < 0 || i >= this.maxInstances) { return this; }

        var o = i * 3;
        this.instanceColors[o]     = r;
        this.instanceColors[o + 1] = g;
        this.instanceColors[o + 2] = b;
        this.instancesDirty = true;
        return this;
    },

    /**
     * Flags the mesh so the renderer re-uploads the matrix / colour
     * VBOs on the next frame. Direct edits to the typed arrays do not
     * call this for you, so flag explicitly when you mutate them in
     * bulk.
     *
     * @method Phaser.GameObjects3D.InstancedMesh3D#commitInstances
     * @since 4.2.0
     *
     * @return {this}
     */
    commitInstances: function ()
    {
        this.instancesDirty = true;
        return this;
    }

});

module.exports = InstancedMesh3D;
