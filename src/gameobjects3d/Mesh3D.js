/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Object3D = require('./Object3D');

/**
 * @classdesc
 * Drawable 3D Game Object rendered by the
 * {@link Phaser.Renderer.WebGL3D.WebGL3DRenderer}. Extends
 * {@link Phaser.GameObjects3D.Object3D} with raw geometry, a material and
 * an optional bounding sphere for culling.
 *
 * A Mesh3D owns:
 * - Scene-graph transform inherited from `Object3D`.
 * - Raw CPU-side geometry (`positions`, optional `uvs`, `normals`,
 *   `colors`, `indices`).
 * - A reference to a {@link Phaser.Renderer.WebGL3D.Material}.
 * - A local-space {@link Phaser.GameObjects3D.BoundingSphere} used by the
 *   renderer's frustum culler.
 *
 * The renderer uploads the geometry to the GPU on first draw and reuses the
 * same buffers on subsequent frames. Mutating `position`, `rotation` or
 * `scale` is cheap - only the CPU-side matrix chain is recomputed.
 *
 * This class is intentionally minimal. More elaborate features (dynamic
 * geometry, skinning, morph targets, sub-meshes) are not part of the minimal
 * pipeline's v1 scope.
 *
 * @class Mesh3D
 * @extends Phaser.GameObjects3D.Object3D
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.1.0
 *
 * @param {Phaser.Scene} scene - The Scene this mesh belongs to.
 * @param {object} geometry - `{ positions: Float32Array, uvs?: Float32Array, normals?: Float32Array, colors?: Float32Array, indices?: Uint16Array, boundingSphere?: object }`.
 * @param {Phaser.Renderer.WebGL3D.Material} material - The material to render this mesh with.
 */
var Mesh3D = new Class({

    Extends: Object3D,

    initialize:

    function Mesh3D (scene, geometry, material)
    {
        Object3D.call(this);

        this.type = 'Mesh3D';

        /**
         * The Scene this Mesh3D is attached to.
         *
         * @name Phaser.GameObjects3D.Mesh3D#scene
         * @type {Phaser.Scene}
         */
        this.scene = scene;

        /**
         * Vertex positions (tightly packed `xyz` floats).
         *
         * @name Phaser.GameObjects3D.Mesh3D#positions
         * @type {Float32Array}
         */
        this.positions = geometry.positions;

        /**
         * Optional UV coordinates. `null` if the material does not sample a
         * texture.
         *
         * @name Phaser.GameObjects3D.Mesh3D#uvs
         * @type {?Float32Array}
         */
        this.uvs = geometry.uvs || null;

        /**
         * Optional second UV channel (TEXCOORD_1 in glTF). Bound to attribute
         * location 6 by the renderer. When present, materials can sample any
         * of their maps from this channel by setting `Material#texCoord = 1`.
         * Static / skinned meshes share the same slot.
         *
         * @name Phaser.GameObjects3D.Mesh3D#uvs2
         * @type {?Float32Array}
         */
        this.uvs2 = geometry.uvs2 || null;

        /**
         * Optional vertex normals. Not required by unlit materials.
         *
         * @name Phaser.GameObjects3D.Mesh3D#normals
         * @type {?Float32Array}
         */
        this.normals = geometry.normals || null;

        /**
         * Optional per-vertex colour (tightly packed `rgb` floats in the 0..1
         * range). When present and the material has `vertexColors: true`,
         * each fragment is multiplied by the interpolated vertex colour.
         *
         * @name Phaser.GameObjects3D.Mesh3D#colors
         * @type {?Float32Array}
         */
        this.colors = geometry.colors || null;

        /**
         * Optional per-vertex joint indices (four Uint16 per vertex). Used
         * by {@link Phaser.GameObjects3D.SkinnedMesh3D}; regular meshes
         * leave this `null`.
         *
         * @name Phaser.GameObjects3D.Mesh3D#jointIndices
         * @type {?Uint16Array}
         */
        this.jointIndices = geometry.jointIndices || null;

        /**
         * Optional per-vertex joint weights (four floats per vertex,
         * usually summing to 1). Pairs with {@link #jointIndices}.
         *
         * @name Phaser.GameObjects3D.Mesh3D#jointWeights
         * @type {?Float32Array}
         */
        this.jointWeights = geometry.jointWeights || null;

        /**
         * Optional index buffer. When `null`, the mesh is drawn with
         * `gl.drawArrays` (one vertex per 3 floats in `positions`).
         *
         * @name Phaser.GameObjects3D.Mesh3D#indices
         * @type {?Uint16Array}
         */
        this.indices = geometry.indices || null;

        /**
         * The material this mesh is rendered with.
         *
         * @name Phaser.GameObjects3D.Mesh3D#material
         * @type {Phaser.Renderer.WebGL3D.Material}
         */
        this.material = material;

        /**
         * Local-space bounding sphere used by the frustum culler. Primitive
         * subclasses (Cube, Plane) provide a tight bound; a raw mesh gets a
         * loose bound computed from `positions`. Set to `null` to disable
         * culling for this mesh.
         *
         * @name Phaser.GameObjects3D.Mesh3D#boundingSphere
         * @type {?object}
         */
        this.boundingSphere = geometry.boundingSphere || null;

        /**
         * Opaque field used by the renderer to attach per-mesh GPU resources
         * (VBOs, VAO) the first time the mesh is drawn.
         *
         * @name Phaser.GameObjects3D.Mesh3D#_gpu
         * @type {?object}
         * @private
         */
        this._gpu = null;
    },

    /**
     * Alias of {@link Phaser.GameObjects3D.Object3D#getWorldMatrix} kept for
     * backwards compatibility with code written against the pre-hierarchy
     * Mesh3D. Prefer `getWorldMatrix()` in new code.
     *
     * @method Phaser.GameObjects3D.Mesh3D#getModelMatrix
     * @since 4.1.0
     *
     * @return {Phaser.Math.Matrix4} The world-space matrix for this mesh.
     */
    getModelMatrix: function ()
    {
        return this.getWorldMatrix();
    },

    /**
     * Releases GPU resources associated with this mesh. Does not destroy
     * shared materials. Also detaches from the parent and empties the child
     * list (children are not destroyed).
     *
     * @method Phaser.GameObjects3D.Mesh3D#destroy
     * @override
     * @since 4.1.0
     */
    destroy: function ()
    {
        var renderer = this.scene && this.scene.sys && this.scene.sys.game && this.scene.sys.game.renderer;
        if (renderer && renderer.releaseMeshGPU) { renderer.releaseMeshGPU(this); }

        Object3D.prototype.destroy.call(this);

        this.scene = null;
        this.material = null;
        this.positions = null;
        this.uvs = null;
        this.uvs2 = null;
        this.normals = null;
        this.colors = null;
        this.jointIndices = null;
        this.jointWeights = null;
        this.indices = null;
        this.boundingSphere = null;
        this._gpu = null;
    }

});

module.exports = Mesh3D;
