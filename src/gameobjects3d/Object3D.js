/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Matrix4 = require('../math/Matrix4');
var Vector3 = require('../math/Vector3');

//  Shared axis vectors. Module-scope so we never reallocate on the hot path.
var UP = new Vector3(0, 1, 0);
var RIGHT = new Vector3(1, 0, 0);
var FORWARD = new Vector3(0, 0, 1);

/**
 * @classdesc
 * Base class for anything that has a position in the 3D scene graph. Owns a
 * transform (position, rotation, scale), an optional parent, a list of
 * children and a `visible` flag. Has no geometry on its own - use a
 * {@link Phaser.GameObjects3D.Mesh3D} subclass for anything that actually
 * draws.
 *
 * Primary uses:
 * - Grouping meshes under a single pivot that can be rotated / translated.
 *   (A player mesh + a held item mesh parented under one "Pawn" node, for
 *   example.)
 * - Temporary transforms that don't need a draw call.
 * - Scene hierarchies built from a glTF / OBJ file.
 *
 * Transform rotation order is YXZ (yaw, pitch, roll), matching `Mesh3D` and
 * `Camera3D`.
 *
 * @class Object3D
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.1.0
 */
var Object3D = new Class({

    initialize:

    function Object3D ()
    {
        /**
         * Type tag, used by the renderer to distinguish bare nodes from
         * drawable meshes. Subclasses override this.
         *
         * @name Phaser.GameObjects3D.Object3D#type
         * @type {string}
         */
        this.type = 'Object3D';

        /**
         * Local-space position.
         *
         * @name Phaser.GameObjects3D.Object3D#position
         * @type {Phaser.Math.Vector3}
         */
        this.position = new Vector3(0, 0, 0);

        /**
         * Local-space Euler rotation in radians (YXZ order).
         *
         * @name Phaser.GameObjects3D.Object3D#rotation
         * @type {Phaser.Math.Vector3}
         */
        this.rotation = new Vector3(0, 0, 0);

        /**
         * Local-space per-axis scale.
         *
         * @name Phaser.GameObjects3D.Object3D#scale
         * @type {Phaser.Math.Vector3}
         */
        this.scale = new Vector3(1, 1, 1);

        /**
         * When `false`, this node and its entire subtree are skipped by the
         * renderer.
         *
         * @name Phaser.GameObjects3D.Object3D#visible
         * @type {boolean}
         */
        this.visible = true;

        /**
         * Parent node in the scene graph, or `null` if this is a root.
         *
         * @name Phaser.GameObjects3D.Object3D#parent
         * @type {?Phaser.GameObjects3D.Object3D}
         */
        this.parent = null;

        /**
         * Child nodes. Do not push / splice manually - use {@link #add} and
         * {@link #remove} so parent links stay consistent.
         *
         * @name Phaser.GameObjects3D.Object3D#children
         * @type {Phaser.GameObjects3D.Object3D[]}
         */
        this.children = [];

        /**
         * Cached local matrix. Rebuilt on demand via {@link #getLocalMatrix}.
         *
         * @name Phaser.GameObjects3D.Object3D#localMatrix
         * @type {Phaser.Math.Matrix4}
         */
        this.localMatrix = new Matrix4().identity();

        /**
         * Cached world matrix (local * parent.world). Rebuilt on demand via
         * {@link #getWorldMatrix}.
         *
         * @name Phaser.GameObjects3D.Object3D#worldMatrix
         * @type {Phaser.Math.Matrix4}
         */
        this.worldMatrix = new Matrix4().identity();
    },

    /**
     * Adds a child to this node. If the child already has a parent it is
     * detached first, so parent links always stay consistent.
     *
     * @method Phaser.GameObjects3D.Object3D#add
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Object3D} child - The child to attach.
     *
     * @return {this}
     */
    add: function (child)
    {
        if (child.parent && child.parent !== this)
        {
            child.parent.remove(child);
        }

        if (child.parent !== this)
        {
            child.parent = this;
            this.children.push(child);
        }

        return this;
    },

    /**
     * Removes a child from this node. Silently does nothing if the child is
     * not actually attached.
     *
     * @method Phaser.GameObjects3D.Object3D#remove
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Object3D} child - The child to detach.
     *
     * @return {this}
     */
    remove: function (child)
    {
        var i = this.children.indexOf(child);
        if (i !== -1)
        {
            this.children.splice(i, 1);
            child.parent = null;
        }
        return this;
    },

    /**
     * Rebuilds and returns the local matrix from this node's position,
     * rotation and scale. Rotation is applied YXZ.
     *
     * @method Phaser.GameObjects3D.Object3D#getLocalMatrix
     * @since 4.1.0
     *
     * @return {Phaser.Math.Matrix4} The local matrix.
     */
    getLocalMatrix: function ()
    {
        var m = this.localMatrix;

        m.identity();
        m.translate(this.position);
        m.rotate(this.rotation.y, UP);
        m.rotate(this.rotation.x, RIGHT);
        m.rotate(this.rotation.z, FORWARD);
        m.scale(this.scale);

        return m;
    },

    /**
     * Returns the world matrix for this node, recomputed from the current
     * transforms up the parent chain. Cheap enough to call every frame at
     * typical scene depths; upgrade to dirty-flag caching if profiling calls
     * for it.
     *
     * @method Phaser.GameObjects3D.Object3D#getWorldMatrix
     * @since 4.1.0
     *
     * @return {Phaser.Math.Matrix4} The world matrix.
     */
    getWorldMatrix: function ()
    {
        this.getLocalMatrix();

        if (this.parent)
        {
            this.worldMatrix.copy(this.parent.getWorldMatrix()).multiply(this.localMatrix);
        }
        else
        {
            this.worldMatrix.copy(this.localMatrix);
        }

        return this.worldMatrix;
    },

    /**
     * Sets the local-space position.
     *
     * @method Phaser.GameObjects3D.Object3D#setPosition
     * @since 4.1.0
     *
     * @param {number} x - X coordinate.
     * @param {number} y - Y coordinate.
     * @param {number} z - Z coordinate.
     *
     * @return {this}
     */
    setPosition: function (x, y, z)
    {
        this.position.set(x, y, z);
        return this;
    },

    /**
     * Sets the local-space Euler rotation in radians (YXZ order).
     *
     * @method Phaser.GameObjects3D.Object3D#setRotation
     * @since 4.1.0
     *
     * @param {number} x - Pitch.
     * @param {number} y - Yaw.
     * @param {number} z - Roll.
     *
     * @return {this}
     */
    setRotation: function (x, y, z)
    {
        this.rotation.set(x, y, z);
        return this;
    },

    /**
     * Rotates this node so its local +Z axis points at a local-space target.
     *
     * This helper is intended for gameplay code that needs a prop, enemy or
     * projectile to face another point without hand-writing yaw / pitch math.
     * Pass `true` for `yawOnly` to keep the node upright and rotate around Y
     * only.
     *
     * @method Phaser.GameObjects3D.Object3D#lookAt
     * @since 4.2.0
     *
     * @param {(Phaser.GameObjects3D.Object3D|number[]|Phaser.Math.Vector3|object|number)} x - Target X coordinate, node, or vector-like target.
     * @param {number} [y] - Target Y coordinate, or `yawOnly` when the first argument is vector-like.
     * @param {number} [z] - Target Z coordinate.
     * @param {boolean} [yawOnly=false] - Rotate around Y only, resetting pitch and roll to keep an upright orientation.
     *
     * @return {this}
     */
    lookAt: function (x, y, z, yawOnly)
    {
        var tx;
        var ty;
        var tz;

        if (typeof x === 'object')
        {
            var target = x.position || x;
            tx = (target.x !== undefined) ? target.x : target[0];
            ty = (target.y !== undefined) ? target.y : target[1];
            tz = (target.z !== undefined) ? target.z : target[2];
            yawOnly = y === true;
        }
        else
        {
            tx = x;
            ty = y;
            tz = z;
        }

        var dx = tx - this.position.x;
        var dy = ty - this.position.y;
        var dz = tz - this.position.z;
        var len = Math.sqrt(dx * dx + dy * dy + dz * dz);

        if (len === 0)
        {
            return this;
        }

        this.rotation.y = Math.atan2(dx, dz);

        if (yawOnly)
        {
            this.rotation.x = 0;
        }
        else
        {
            this.rotation.x = -Math.asin(dy / len);
        }

        this.rotation.z = 0;

        return this;
    },

    /**
     * Sets the local-space scale.
     *
     * @method Phaser.GameObjects3D.Object3D#setScale
     * @since 4.1.0
     *
     * @param {number} x - X scale (or uniform scale when `y`/`z` are omitted).
     * @param {number} [y] - Y scale (defaults to `x`).
     * @param {number} [z] - Z scale (defaults to `x`).
     *
     * @return {this}
     */
    setScale: function (x, y, z)
    {
        if (y === undefined) { y = x; }
        if (z === undefined) { z = x; }
        this.scale.set(x, y, z);
        return this;
    },

    /**
     * Releases references held by this node. Subclasses should override to
     * free their own resources (GPU buffers, textures, etc.) and then chain
     * up via `Object3D.prototype.destroy.call(this)`.
     *
     * Children are *not* destroyed automatically - detach and dispose of them
     * explicitly if you want them cleaned up.
     *
     * @method Phaser.GameObjects3D.Object3D#destroy
     * @since 4.1.0
     */
    destroy: function ()
    {
        if (this.parent) { this.parent.remove(this); }
        this.children.length = 0;
        this.parent = null;
    }

});

module.exports = Object3D;
