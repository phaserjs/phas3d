/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Matrix4 = require('../math/Matrix4');
var Mesh3D = require('./Mesh3D');

/**
 * Maximum number of joints a single SkinnedMesh3D can reference. Matches
 * the hard upper bound declared in the `*_skinned` shader variants
 * (`u_jointMatrix[MAX_JOINTS]`). Chosen to stay comfortably within the
 * WebGL2 minimum `gl_MaxVertexUniformVectors` (256 vec4) while leaving
 * headroom for other uniforms.
 *
 * @constant
 * @memberof Phaser.GameObjects3D.SkinnedMesh3D
 * @since 4.2.0
 */
var MAX_JOINTS = 64;

/**
 * @classdesc
 * A {@link Phaser.GameObjects3D.Mesh3D} that deforms its vertices against
 * a skeleton of joint {@link Phaser.GameObjects3D.Object3D} nodes every
 * frame. Used for characters, flexible props and anything that needs
 * per-bone transforms driven by a glTF animation clip.
 *
 * Each vertex owns up to four `(jointIndex, weight)` pairs, stored in
 * `geometry.joints` (Uint16Array) and `geometry.weights` (Float32Array).
 * The CPU-side update pass produces a flat `jointMatrices` buffer that
 * the `*_skinned` shaders consume as `u_jointMatrix[]`.
 *
 * The mesh material must be created with `skinned: true` (the glTF
 * factory does this automatically). A non-skinned material paired with
 * a SkinnedMesh3D will still render - but via the static shader, which
 * ignores the joints and produces the bind pose.
 *
 * @class SkinnedMesh3D
 * @extends Phaser.GameObjects3D.Mesh3D
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.2.0
 *
 * @param {Phaser.Scene} scene - The Scene this mesh belongs to.
 * @param {object} geometry - Geometry spec; see {@link Phaser.GameObjects3D.Mesh3D}. Must include `joints` and `weights`.
 * @param {Phaser.Renderer.WebGL3D.Material} material - Material to render with (should have `skinned: true`).
 * @param {object} skin - Skin spec. `{ joints: Object3D[], inverseBindMatrices: Float32Array }`. Joints are referenced, not owned.
 */
var SkinnedMesh3D = new Class({

    Extends: Mesh3D,

    initialize:

    function SkinnedMesh3D (scene, geometry, material, skin)
    {
        Mesh3D.call(this, scene, geometry, material);

        this.type = 'SkinnedMesh3D';

        //  Keep the bind-pose sphere available for coarse picking even
        //  though culling disables it below. Animated limbs may move outside
        //  this sphere, but it is good enough for click selection.
        this.pickSphere = geometry.boundingSphere || null;

        //  Disable frustum culling by default: the geometry bounding sphere
        //  is defined on the bind pose and becomes stale as joints move
        //  around. Users who know their animation stays inside a tight
        //  bound can re-assign `mesh.boundingSphere` afterwards.
        this.boundingSphere = null;

        /**
         * Joint nodes driving this skin, in the same order as
         * `inverseBindMatrices`. Joints are **not** owned by the mesh; they
         * typically belong to the sibling Object3D hierarchy instantiated
         * alongside this mesh.
         *
         * @name Phaser.GameObjects3D.SkinnedMesh3D#joints
         * @type {Phaser.GameObjects3D.Object3D[]}
         */
        this.joints = (skin && skin.joints) || [];

        if (this.joints.length > MAX_JOINTS)
        {
            console.warn('[SkinnedMesh3D] Skin with ' + this.joints.length + ' joints exceeds MAX_JOINTS (' + MAX_JOINTS + '). Extra joints will not contribute.');
        }

        /**
         * Inverse bind matrices, one per joint (16 floats per matrix,
         * column-major). Shared with the source glTF asset - do not
         * mutate.
         *
         * @name Phaser.GameObjects3D.SkinnedMesh3D#inverseBindMatrices
         * @type {Float32Array}
         */
        this.inverseBindMatrices = (skin && skin.inverseBindMatrices) || new Float32Array(0);

        /**
         * Per-frame joint matrices ready for the shader. Layout matches
         * `u_jointMatrix[MAX_JOINTS]`: 16 floats per joint, column-major,
         * zeroed past the last active joint. Allocated once and reused.
         *
         * @name Phaser.GameObjects3D.SkinnedMesh3D#jointMatrices
         * @type {Float32Array}
         */
        this.jointMatrices = new Float32Array(MAX_JOINTS * 16);
        _setIdentityRange(this.jointMatrices, 0, MAX_JOINTS);

        /**
         * The number of active joints (clamped to `MAX_JOINTS`).
         *
         * @name Phaser.GameObjects3D.SkinnedMesh3D#jointCount
         * @type {number}
         * @readonly
         */
        this.jointCount = Math.min(this.joints.length, MAX_JOINTS);

        //  Scratch matrices used when combining worldMatrix * inverseBind.
        //  Allocated once to avoid per-draw GC pressure.
        this._scratchA = new Matrix4().identity();
        this._scratchB = new Matrix4().identity();
        this._scratchModelInv = new Matrix4().identity();
    },

    /**
     * Rebuilds `jointMatrices` from the current joint world transforms.
     * Called by the renderer every frame *before* the draw call that
     * consumes the skinned mesh; you rarely need to call it yourself.
     *
     * For a glTF skinned mesh on node N, the spec says the node's own
     * transform is ignored during skinning, so the shader runs with
     * `u_model = identity` and the joint matrices already encode the
     * world-space transform:
     *
     *     jointMatrix[j] = joint[j].worldMatrix * inverseBindMatrix[j]
     *
     * @method Phaser.GameObjects3D.SkinnedMesh3D#updateJointMatrices
     * @since 4.2.0
     *
     * @return {this}
     */
    updateJointMatrices: function ()
    {
        var joints = this.joints;
        var n = this.jointCount;
        var ibm = this.inverseBindMatrices;
        var out = this.jointMatrices;
        var a = this._scratchA;

        for (var j = 0; j < n; j++)
        {
            var joint = joints[j];
            if (!joint) { _writeIdentity(out, j * 16); continue; }

            //  worldMatrix is lazily computed via Object3D.getWorldMatrix(),
            //  walking up the parent chain as needed. For deep skeletons we
            //  accept the O(depth) traversal cost here; a dirty-flag cache
            //  is a worthwhile optimisation for a later stack.
            var world = joint.getWorldMatrix();
            _multiplyMat4(a.val, world.val, ibm, j * 16);
            _copyRange(out, j * 16, a.val, 0, 16);
        }

        //  Zero unused tail so the shader's u_jointMatrix[] never reads
        //  stale data past `jointCount`.
        _setIdentityRange(out, n, MAX_JOINTS);

        return this;
    },

    /**
     * Frees GPU resources. Joints and inverse-bind matrices are owned
     * elsewhere and are NOT released here.
     *
     * @method Phaser.GameObjects3D.SkinnedMesh3D#destroy
     * @override
     * @since 4.2.0
     */
    destroy: function ()
    {
        Mesh3D.prototype.destroy.call(this);
        this.joints = null;
        this.inverseBindMatrices = null;
        this.jointMatrices = null;
        this._scratchA = null;
        this._scratchB = null;
        this._scratchModelInv = null;
    }

});

/**
 * `dst[dstOff .. dstOff+16) = A * B`, with A a 4x4 column-major matrix
 * (Float32Array-shaped like `Matrix4#val`) and B the 16-float slice of
 * `src` starting at `srcOff`.
 * @private
 */
function _multiplyMat4 (dst, A, src, srcOff)
{
    //  Defensive copy: A and dst can alias if the caller passed the same
    //  Matrix4#val for both. We write through a scratch buffer.
    var a00 = A[0],  a01 = A[1],  a02 = A[2],  a03 = A[3];
    var a10 = A[4],  a11 = A[5],  a12 = A[6],  a13 = A[7];
    var a20 = A[8],  a21 = A[9],  a22 = A[10], a23 = A[11];
    var a30 = A[12], a31 = A[13], a32 = A[14], a33 = A[15];

    var b00 = src[srcOff    ], b01 = src[srcOff + 1 ], b02 = src[srcOff + 2 ], b03 = src[srcOff + 3 ];
    var b10 = src[srcOff + 4], b11 = src[srcOff + 5 ], b12 = src[srcOff + 6 ], b13 = src[srcOff + 7 ];
    var b20 = src[srcOff + 8], b21 = src[srcOff + 9 ], b22 = src[srcOff + 10], b23 = src[srcOff + 11];
    var b30 = src[srcOff + 12], b31 = src[srcOff + 13], b32 = src[srcOff + 14], b33 = src[srcOff + 15];

    dst[0]  = a00 * b00 + a10 * b01 + a20 * b02 + a30 * b03;
    dst[1]  = a01 * b00 + a11 * b01 + a21 * b02 + a31 * b03;
    dst[2]  = a02 * b00 + a12 * b01 + a22 * b02 + a32 * b03;
    dst[3]  = a03 * b00 + a13 * b01 + a23 * b02 + a33 * b03;

    dst[4]  = a00 * b10 + a10 * b11 + a20 * b12 + a30 * b13;
    dst[5]  = a01 * b10 + a11 * b11 + a21 * b12 + a31 * b13;
    dst[6]  = a02 * b10 + a12 * b11 + a22 * b12 + a32 * b13;
    dst[7]  = a03 * b10 + a13 * b11 + a23 * b12 + a33 * b13;

    dst[8]  = a00 * b20 + a10 * b21 + a20 * b22 + a30 * b23;
    dst[9]  = a01 * b20 + a11 * b21 + a21 * b22 + a31 * b23;
    dst[10] = a02 * b20 + a12 * b21 + a22 * b22 + a32 * b23;
    dst[11] = a03 * b20 + a13 * b21 + a23 * b22 + a33 * b23;

    dst[12] = a00 * b30 + a10 * b31 + a20 * b32 + a30 * b33;
    dst[13] = a01 * b30 + a11 * b31 + a21 * b32 + a31 * b33;
    dst[14] = a02 * b30 + a12 * b31 + a22 * b32 + a32 * b33;
    dst[15] = a03 * b30 + a13 * b31 + a23 * b32 + a33 * b33;
}

function _copyRange (dst, dstOff, src, srcOff, count)
{
    for (var i = 0; i < count; i++) { dst[dstOff + i] = src[srcOff + i]; }
}

function _writeIdentity (arr, off)
{
    arr[off     ] = 1; arr[off + 1 ] = 0; arr[off + 2 ] = 0; arr[off + 3 ] = 0;
    arr[off + 4 ] = 0; arr[off + 5 ] = 1; arr[off + 6 ] = 0; arr[off + 7 ] = 0;
    arr[off + 8 ] = 0; arr[off + 9 ] = 0; arr[off + 10] = 1; arr[off + 11] = 0;
    arr[off + 12] = 0; arr[off + 13] = 0; arr[off + 14] = 0; arr[off + 15] = 1;
}

function _setIdentityRange (arr, fromIndex, toIndex)
{
    for (var j = fromIndex; j < toIndex; j++) { _writeIdentity(arr, j * 16); }
}

SkinnedMesh3D.MAX_JOINTS = MAX_JOINTS;

module.exports = SkinnedMesh3D;
