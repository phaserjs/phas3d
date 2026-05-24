/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Camera3D = require('./Camera3D');
var Class = require('../../utils/Class');
var DegToRad = require('../../math/DegToRad');

/**
 * @classdesc
 * Perspective 3D camera. Configurable via vertical field-of-view (in degrees),
 * aspect ratio and near/far clipping planes.
 *
 * Use this for most 3D cameras (third-person, first-person, fixed
 * angle). For UI-style flat projections use an orthographic variant (to be
 * added in a later phase).
 *
 * @class PerspectiveCamera
 * @extends Phaser.Cameras.ThreeD.Camera3D
 * @memberof Phaser.Cameras.ThreeD
 * @constructor
 * @since 4.1.0
 *
 * @param {object} [config] - Optional configuration.
 * @param {number} [config.fov=60] - Vertical field of view in degrees.
 * @param {number} [config.aspect=1] - Aspect ratio (width / height).
 * @param {number} [config.near=0.1] - Near clipping plane.
 * @param {number} [config.far=1000] - Far clipping plane.
 * @param {number[]} [config.position] - Optional `[x, y, z]` camera position.
 * @param {number[]} [config.target] - Optional `[x, y, z]` target point.
 */
var PerspectiveCamera = new Class({

    Extends: Camera3D,

    initialize:

    function PerspectiveCamera (config)
    {
        Camera3D.call(this, config);

        if (config === undefined) { config = {}; }

        /**
         * Vertical field of view, in degrees.
         *
         * @name Phaser.Cameras.ThreeD.PerspectiveCamera#fov
         * @type {number}
         */
        this.fov = (config.fov !== undefined) ? config.fov : 60;

        /**
         * Aspect ratio (width / height).
         *
         * @name Phaser.Cameras.ThreeD.PerspectiveCamera#aspect
         * @type {number}
         */
        this.aspect = (config.aspect !== undefined) ? config.aspect : 1;

        /**
         * Near clipping plane distance.
         *
         * @name Phaser.Cameras.ThreeD.PerspectiveCamera#near
         * @type {number}
         */
        this.near = (config.near !== undefined) ? config.near : 0.1;

        /**
         * Far clipping plane distance.
         *
         * @name Phaser.Cameras.ThreeD.PerspectiveCamera#far
         * @type {number}
         */
        this.far = (config.far !== undefined) ? config.far : 1000;

        this._refreshProjection();
    },

    /**
     * Rebuilds the projection matrix from the current `fov`, `aspect`, `near`
     * and `far` values. Called automatically when these properties are set via
     * the explicit setters.
     *
     * @method Phaser.Cameras.ThreeD.PerspectiveCamera#_refreshProjection
     * @private
     * @since 4.1.0
     */
    _refreshProjection: function ()
    {
        this.projectionMatrix.perspective(DegToRad(this.fov), this.aspect, this.near, this.far);
        this.invalidate();
    },

    /**
     * Sets the perspective parameters in one call.
     *
     * @method Phaser.Cameras.ThreeD.PerspectiveCamera#setPerspective
     * @since 4.1.0
     *
     * @param {number} fov - Vertical field of view in degrees.
     * @param {number} aspect - Aspect ratio.
     * @param {number} [near=0.1] - Near clipping plane.
     * @param {number} [far=1000] - Far clipping plane.
     *
     * @return {this}
     */
    setPerspective: function (fov, aspect, near, far)
    {
        this.fov = fov;
        this.aspect = aspect;
        if (near !== undefined) { this.near = near; }
        if (far !== undefined) { this.far = far; }
        this._refreshProjection();
        return this;
    },

    /**
     * Updates the aspect ratio and recomputes the projection matrix. Convenient
     * to call from a Scale Manager RESIZE handler.
     *
     * @method Phaser.Cameras.ThreeD.PerspectiveCamera#setAspect
     * @since 4.1.0
     *
     * @param {number} aspect - New aspect ratio (typically `width / height`).
     *
     * @return {this}
     */
    setAspect: function (aspect)
    {
        this.aspect = aspect;
        this._refreshProjection();
        return this;
    },

    /**
     * Updates the vertical field of view and recomputes the projection matrix.
     *
     * @method Phaser.Cameras.ThreeD.PerspectiveCamera#setFOV
     * @since 4.1.0
     *
     * @param {number} fov - Vertical field of view, in degrees.
     *
     * @return {this}
     */
    setFOV: function (fov)
    {
        this.fov = fov;
        this._refreshProjection();
        return this;
    }

});

module.exports = PerspectiveCamera;
