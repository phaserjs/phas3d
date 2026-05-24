/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../../utils/Class');
var Frustum = require('./Frustum');
var Matrix4 = require('../../math/Matrix4');
var Ray3D = require('./Ray3D');
var Vector3 = require('../../math/Vector3');

/**
 * @classdesc
 * Base class for 3D cameras used by the {@link Phaser.Renderer.WebGL3D.WebGL3DRenderer}.
 *
 * A Camera3D owns a `position`, a `target` it is looking at and an `up` vector,
 * from which a view matrix is derived via `Matrix4.lookAt`. Subclasses
 * ({@link Phaser.Cameras.ThreeD.PerspectiveCamera}, and later an orthographic
 * variant) are responsible for producing the projection matrix.
 *
 * The combined `viewProjectionMatrix` is refreshed on demand via {@link #update}.
 * Callers (typically the 3D renderer) must call `update()` once per frame
 * before reading `viewProjectionMatrix`.
 *
 * @class Camera3D
 * @memberof Phaser.Cameras.ThreeD
 * @constructor
 * @since 4.1.0
 *
 * @param {object} [config] - Optional initial configuration.
 */
var Camera3D = new Class({

    initialize:

    function Camera3D (config)
    {
        if (config === undefined) { config = {}; }

        /**
         * World-space position of the camera.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#position
         * @type {Phaser.Math.Vector3}
         */
        this.position = new Vector3(0, 0, 0);

        /**
         * World-space point the camera is aimed at.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#target
         * @type {Phaser.Math.Vector3}
         */
        this.target = new Vector3(0, 0, -1);

        /**
         * World-space up vector.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#up
         * @type {Phaser.Math.Vector3}
         */
        this.up = new Vector3(0, 1, 0);

        /**
         * The computed view matrix. Regenerated in {@link #update} whenever
         * position / target / up change.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#viewMatrix
         * @type {Phaser.Math.Matrix4}
         */
        this.viewMatrix = new Matrix4().identity();

        /**
         * The projection matrix, maintained by subclasses.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#projectionMatrix
         * @type {Phaser.Math.Matrix4}
         */
        this.projectionMatrix = new Matrix4().identity();

        /**
         * Cached view * projection matrix, refreshed on {@link #update}.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#viewProjectionMatrix
         * @type {Phaser.Math.Matrix4}
         */
        this.viewProjectionMatrix = new Matrix4().identity();

        /**
         * View frustum derived from `viewProjectionMatrix`. Refreshed on
         * {@link #update} and used by the renderer for cheap bounding-sphere
         * culling.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#frustum
         * @type {Phaser.Cameras.ThreeD.Frustum}
         */
        this.frustum = new Frustum();

        /**
         * Scratch inverse view-projection matrix used by {@link #getRay}.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#_pickMatrix
         * @type {Phaser.Math.Matrix4}
         * @private
         */
        this._pickMatrix = new Matrix4();

        /**
         * Scratch vectors used by {@link #getRay}.
         *
         * @private
         */
        this._pickNear = new Vector3();
        this._pickFar = new Vector3();

        /**
         * Optional high-level camera control mode. Used by helpers such as
         * `follow`, `orbit` and `firstPerson`.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#controlMode
         * @type {?string}
         * @since 4.2.0
         */
        this.controlMode = null;

        this._controlTarget = null;
        this._controlOffset = new Vector3();
        this._controlLookOffset = new Vector3();
        this._controlScratch = new Vector3();
        this._orbitDistance = 6;
        this._orbitYaw = 0;
        this._orbitPitch = 0.3;
        this._fpYaw = 0;
        this._fpPitch = 0;

        /**
         * When `false` the renderer skips the per-mesh frustum test. Useful
         * for tiny scenes where every mesh is on-screen anyway, or for
         * debugging the culler.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#frustumCulling
         * @type {boolean}
         */
        this.frustumCulling = true;

        /**
         * Optional per-camera fog state. When `enabled` is true the renderer
         * mixes the fragment colour with `color` based on the view-space
         * depth interpolated between `near` and `far`.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#fog
         * @type {{ enabled: boolean, color: number[], near: number, far: number }}
         */
        this.fog = {
            enabled: false,
            color: [ 0, 0, 0 ],
            near: 1,
            far: 100
        };

        /**
         * Marks the view / view-projection matrices as needing recalculation.
         *
         * @name Phaser.Cameras.ThreeD.Camera3D#_dirty
         * @type {boolean}
         * @private
         */
        this._dirty = true;

        if (config.position) { this.setPosition(config.position[0], config.position[1], config.position[2]); }
        if (config.target) { this.lookAt(config.target[0], config.target[1], config.target[2]); }
        if (config.up) { this.setUp(config.up[0], config.up[1], config.up[2]); }
    },

    /**
     * Sets the world-space position of the camera.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#setPosition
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
        this._dirty = true;
        return this;
    },

    /**
     * Aims the camera at a world-space point.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#lookAt
     * @since 4.1.0
     *
     * @param {number} x - X coordinate of the target.
     * @param {number} y - Y coordinate of the target.
     * @param {number} z - Z coordinate of the target.
     *
     * @return {this}
     */
    lookAt: function (x, y, z)
    {
        this.target.set(x, y, z);
        this._dirty = true;
        return this;
    },

    /**
     * Overrides the up vector. Defaults to (0, 1, 0).
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#setUp
     * @since 4.1.0
     *
     * @param {number} x - X component.
     * @param {number} y - Y component.
     * @param {number} z - Z component.
     *
     * @return {this}
     */
    setUp: function (x, y, z)
    {
        this.up.set(x, y, z);
        this._dirty = true;
        return this;
    },

    /**
     * Marks the camera's cached matrices as dirty. Subclasses call this when
     * the projection matrix changes.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#invalidate
     * @since 4.1.0
     *
     * @return {this}
     */
    invalidate: function ()
    {
        this._dirty = true;
        return this;
    },

    /**
     * Refreshes the view and view-projection matrices if anything has changed
     * since the last call.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#update
     * @since 4.1.0
     *
     * @return {this}
     */
    update: function ()
    {
        this._updateControl();

        if (this._dirty)
        {
            this.viewMatrix.lookAt(this.position, this.target, this.up);
            this.viewProjectionMatrix.copy(this.projectionMatrix).multiply(this.viewMatrix);
            this.frustum.fromMatrix(this.viewProjectionMatrix.val);
            this._dirty = false;
        }
        return this;
    },

    /**
     * Clears any active high-level camera control (`follow`, `orbit`,
     * `firstPerson`) and leaves the camera at its current transform.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#clearControl
     * @since 4.2.0
     *
     * @return {this}
     */
    clearControl: function ()
    {
        this.controlMode = null;
        this._controlTarget = null;
        return this;
    },

    /**
     * Places the camera at a fixed position looking at a fixed point.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#fixed
     * @since 4.2.0
     *
     * @param {(number[]|Phaser.Math.Vector3|object)} position - Camera position.
     * @param {(number[]|Phaser.Math.Vector3|object)} target - Look-at target.
     *
     * @return {this}
     */
    fixed: function (position, target)
    {
        this.clearControl();
        _readVec3(position, this.position);
        _readVec3(target, this.target);
        this._dirty = true;
        return this;
    },

    /**
     * Follows a target node/position using a fixed camera offset.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#follow
     * @since 4.2.0
     *
     * @param {(Phaser.GameObjects3D.Object3D|Phaser.Math.Vector3|object|number[])} target - Target to follow.
     * @param {object} [config] - Follow configuration.
     * @param {(number[]|Phaser.Math.Vector3|object)} [config.offset=[0,2,6]] - Camera offset from target.
     * @param {(number[]|Phaser.Math.Vector3|object)} [config.lookAtOffset=[0,1,0]] - Offset added to the look target.
     *
     * @return {this}
     */
    follow: function (target, config)
    {
        config = config || {};
        this.controlMode = 'follow';
        this._controlTarget = target;
        _readVec3(config.offset || [ 0, 2, 6 ], this._controlOffset);
        _readVec3(config.lookAtOffset || [ 0, 1, 0 ], this._controlLookOffset);
        this._dirty = true;
        return this;
    },

    /**
     * Orbits around a target node/position.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#orbit
     * @since 4.2.0
     *
     * @param {(Phaser.GameObjects3D.Object3D|Phaser.Math.Vector3|object|number[])} target - Orbit target.
     * @param {object} [config] - Orbit configuration.
     * @param {number} [config.distance=6] - Distance from target.
     * @param {number} [config.yaw=0] - Horizontal angle in radians. `0` sits on +Z.
     * @param {number} [config.pitch=0.3] - Vertical angle in radians.
     * @param {(number[]|Phaser.Math.Vector3|object)} [config.lookAtOffset=[0,1,0]] - Offset added to the look target.
     *
     * @return {this}
     */
    orbit: function (target, config)
    {
        config = config || {};
        this.controlMode = 'orbit';
        this._controlTarget = target;
        this._orbitDistance = (config.distance !== undefined) ? config.distance : 6;
        this._orbitYaw = config.yaw || 0;
        this._orbitPitch = (config.pitch !== undefined) ? config.pitch : 0.3;
        _readVec3(config.lookAtOffset || [ 0, 1, 0 ], this._controlLookOffset);
        this._dirty = true;
        return this;
    },

    /**
     * Sets a first-person style camera transform from position + yaw/pitch.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#firstPerson
     * @since 4.2.0
     *
     * @param {(number[]|Phaser.Math.Vector3|object)} position - Camera position.
     * @param {number} [yaw=0] - Horizontal angle in radians. `0` looks down -Z.
     * @param {number} [pitch=0] - Vertical angle in radians.
     *
     * @return {this}
     */
    firstPerson: function (position, yaw, pitch)
    {
        this.controlMode = 'firstPerson';
        this._controlTarget = null;
        _readVec3(position || this.position, this.position);
        this._fpYaw = yaw || 0;
        this._fpPitch = pitch || 0;
        this._dirty = true;
        return this;
    },

    _updateControl: function ()
    {
        var base = this._controlScratch;

        if (this.controlMode === 'follow')
        {
            _readTarget(this._controlTarget, base);
            this.position.copy(base).add(this._controlOffset);
            this.target.copy(base).add(this._controlLookOffset);
            this._dirty = true;
        }
        else if (this.controlMode === 'orbit')
        {
            _readTarget(this._controlTarget, base);

            var cp = Math.cos(this._orbitPitch);
            this.position.set(
                base.x + Math.sin(this._orbitYaw) * cp * this._orbitDistance,
                base.y + Math.sin(this._orbitPitch) * this._orbitDistance,
                base.z + Math.cos(this._orbitYaw) * cp * this._orbitDistance
            );
            this.target.copy(base).add(this._controlLookOffset);
            this._dirty = true;
        }
        else if (this.controlMode === 'firstPerson')
        {
            var cp2 = Math.cos(this._fpPitch);
            this.target.set(
                this.position.x + Math.sin(this._fpYaw) * cp2,
                this.position.y + Math.sin(this._fpPitch),
                this.position.z - Math.cos(this._fpYaw) * cp2
            );
            this._dirty = true;
        }
    },

    /**
     * Enables fog on this camera. Shared uniforms are forwarded to every
     * shader that supports fog; materials can still opt out with
     * `material.fog = false`.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#setFog
     * @since 4.1.0
     *
     * @param {number|number[]} color - RGB colour as `[r, g, b]` (0..1 floats) or a packed 0xRRGGBB integer.
     * @param {number} near - Distance at which fog starts (fully transparent).
     * @param {number} far - Distance at which fog becomes fully opaque.
     *
     * @return {this}
     */
    setFog: function (color, near, far)
    {
        this.fog.enabled = true;

        if (typeof color === 'number')
        {
            this.fog.color[0] = ((color >> 16) & 0xff) / 255;
            this.fog.color[1] = ((color >> 8) & 0xff) / 255;
            this.fog.color[2] = (color & 0xff) / 255;
        }
        else if (color)
        {
            this.fog.color[0] = color[0];
            this.fog.color[1] = color[1];
            this.fog.color[2] = color[2];
        }

        if (near !== undefined) { this.fog.near = near; }
        if (far !== undefined) { this.fog.far = far; }

        return this;
    },

    /**
     * Disables fog on this camera.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#clearFog
     * @since 4.1.0
     *
     * @return {this}
     */
    clearFog: function ()
    {
        this.fog.enabled = false;
        return this;
    },

    /**
     * Builds a world-space picking ray from canvas coordinates.
     *
     * `x` and `y` are in renderer/canvas pixels, with `(0, 0)` at the top-left.
     * `width` and `height` should match the current WEBGL3D viewport size.
     *
     * @method Phaser.Cameras.ThreeD.Camera3D#getRay
     * @since 4.2.0
     *
     * @param {number} x - Canvas X coordinate.
     * @param {number} y - Canvas Y coordinate.
     * @param {number} width - Viewport width in pixels.
     * @param {number} height - Viewport height in pixels.
     * @param {Phaser.Cameras.ThreeD.Ray3D} [out] - Optional ray to write into.
     *
     * @return {Phaser.Cameras.ThreeD.Ray3D} The generated ray.
     */
    getRay: function (x, y, width, height, out)
    {
        if (out === undefined) { out = new Ray3D(); }

        this.update();

        var viewport = { x: 0, y: 0, z: width, w: height };
        var inv = this._pickMatrix.getInverse(this.viewProjectionMatrix);
        var near = this._pickNear.set(x, y, 0).unproject(viewport, inv);
        var far = this._pickFar.set(x, y, 1).unproject(viewport, inv);

        far.subtract(near).normalize();

        return out.set(near, far);
    }

});

function _readVec3 (value, out)
{
    if (!value) { return out; }

    if (Array.isArray(value))
    {
        out.set(value[0] || 0, value[1] || 0, value[2] || 0);
    }
    else
    {
        out.set(value.x || 0, value.y || 0, value.z || 0);
    }

    return out;
}

function _readTarget (target, out)
{
    if (target && target.getWorldMatrix)
    {
        var m = target.getWorldMatrix().val;
        out.set(m[12], m[13], m[14]);
    }
    else
    {
        _readVec3(target, out);
    }

    return out;
}

module.exports = Camera3D;
