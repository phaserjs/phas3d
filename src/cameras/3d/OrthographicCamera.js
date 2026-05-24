/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Camera3D = require('./Camera3D');
var Class = require('../../utils/Class');

/**
 * @classdesc
 * Orthographic 3D camera. Unlike {@link Phaser.Cameras.ThreeD.PerspectiveCamera},
 * this camera produces a parallel projection: objects the same size on disk
 * keep the same pixel size on screen regardless of distance. Useful for:
 *
 * - Isometric / top-down views (Fez, Bastion, Monument Valley-style look).
 * - 3D HUD / UI overlays on top of a perspective pass.
 * - Editor grids, gizmos and minimap-style projections.
 *
 * The frustum is configured either symmetrically via `viewWidth` /
 * `viewHeight` (the easy case: world-units wide the camera "sees"), or
 * explicitly with `left`, `right`, `bottom`, `top` for asymmetric frustums.
 *
 * @class OrthographicCamera
 * @extends Phaser.Cameras.ThreeD.Camera3D
 * @memberof Phaser.Cameras.ThreeD
 * @constructor
 * @since 4.1.0
 *
 * @param {object} [config] - Optional configuration.
 * @param {number} [config.viewWidth=10] - Symmetric frustum width in world units. Ignored if explicit `left`/`right` are set.
 * @param {number} [config.viewHeight=10] - Symmetric frustum height in world units. Ignored if explicit `bottom`/`top` are set.
 * @param {number} [config.left] - Explicit left bound.
 * @param {number} [config.right] - Explicit right bound.
 * @param {number} [config.bottom] - Explicit bottom bound.
 * @param {number} [config.top] - Explicit top bound.
 * @param {number} [config.near=0.1] - Near clipping plane.
 * @param {number} [config.far=1000] - Far clipping plane.
 * @param {number[]} [config.position] - Initial `[x, y, z]` position.
 * @param {number[]} [config.target] - Initial `[x, y, z]` target point.
 */
var OrthographicCamera = new Class({

    Extends: Camera3D,

    initialize:

    function OrthographicCamera (config)
    {
        Camera3D.call(this, config);

        if (config === undefined) { config = {}; }

        /**
         * Left frustum bound in world units.
         *
         * @name Phaser.Cameras.ThreeD.OrthographicCamera#left
         * @type {number}
         */
        this.left = 0;

        /**
         * Right frustum bound in world units.
         *
         * @name Phaser.Cameras.ThreeD.OrthographicCamera#right
         * @type {number}
         */
        this.right = 0;

        /**
         * Bottom frustum bound in world units.
         *
         * @name Phaser.Cameras.ThreeD.OrthographicCamera#bottom
         * @type {number}
         */
        this.bottom = 0;

        /**
         * Top frustum bound in world units.
         *
         * @name Phaser.Cameras.ThreeD.OrthographicCamera#top
         * @type {number}
         */
        this.top = 0;

        /**
         * Near clipping plane.
         *
         * @name Phaser.Cameras.ThreeD.OrthographicCamera#near
         * @type {number}
         */
        this.near = (config.near !== undefined) ? config.near : 0.1;

        /**
         * Far clipping plane.
         *
         * @name Phaser.Cameras.ThreeD.OrthographicCamera#far
         * @type {number}
         */
        this.far = (config.far !== undefined) ? config.far : 1000;

        var w = (config.viewWidth !== undefined) ? config.viewWidth : 10;
        var h = (config.viewHeight !== undefined) ? config.viewHeight : 10;

        if (config.left !== undefined || config.right !== undefined || config.bottom !== undefined || config.top !== undefined)
        {
            this.left   = (config.left   !== undefined) ? config.left   : -w / 2;
            this.right  = (config.right  !== undefined) ? config.right  :  w / 2;
            this.bottom = (config.bottom !== undefined) ? config.bottom : -h / 2;
            this.top    = (config.top    !== undefined) ? config.top    :  h / 2;
        }
        else
        {
            this.left = -w / 2;
            this.right = w / 2;
            this.bottom = -h / 2;
            this.top = h / 2;
        }

        this._refreshProjection();
    },

    /**
     * Rebuilds the orthographic projection matrix from the current bounds.
     *
     * @method Phaser.Cameras.ThreeD.OrthographicCamera#_refreshProjection
     * @private
     * @since 4.1.0
     */
    _refreshProjection: function ()
    {
        this.projectionMatrix.ortho(this.left, this.right, this.bottom, this.top, this.near, this.far);
        this.invalidate();
    },

    /**
     * Sets a symmetric frustum in one call. Handy for a camera that just needs
     * to "see N world units wide".
     *
     * @method Phaser.Cameras.ThreeD.OrthographicCamera#setSize
     * @since 4.1.0
     *
     * @param {number} viewWidth - Total horizontal view size in world units.
     * @param {number} viewHeight - Total vertical view size in world units.
     *
     * @return {this}
     */
    setSize: function (viewWidth, viewHeight)
    {
        this.left = -viewWidth / 2;
        this.right = viewWidth / 2;
        this.bottom = -viewHeight / 2;
        this.top = viewHeight / 2;
        this._refreshProjection();
        return this;
    },

    /**
     * Sets an arbitrary (possibly asymmetric) frustum. Useful for editor
     * viewports or off-centre projections.
     *
     * @method Phaser.Cameras.ThreeD.OrthographicCamera#setFrustum
     * @since 4.1.0
     *
     * @param {number} left - Left bound.
     * @param {number} right - Right bound.
     * @param {number} bottom - Bottom bound.
     * @param {number} top - Top bound.
     *
     * @return {this}
     */
    setFrustum: function (left, right, bottom, top)
    {
        this.left = left;
        this.right = right;
        this.bottom = bottom;
        this.top = top;
        this._refreshProjection();
        return this;
    },

    /**
     * Updates the near / far clipping planes.
     *
     * @method Phaser.Cameras.ThreeD.OrthographicCamera#setClip
     * @since 4.1.0
     *
     * @param {number} near - Near clipping plane.
     * @param {number} far - Far clipping plane.
     *
     * @return {this}
     */
    setClip: function (near, far)
    {
        this.near = near;
        this.far = far;
        this._refreshProjection();
        return this;
    },

    /**
     * Matches the frustum to the current aspect ratio while keeping the given
     * `viewHeight`, similar to how `PerspectiveCamera.setAspect` behaves.
     * Useful from a Scale Manager RESIZE handler.
     *
     * @method Phaser.Cameras.ThreeD.OrthographicCamera#setAspect
     * @since 4.1.0
     *
     * @param {number} aspect - New aspect ratio (typically `width / height`).
     * @param {number} [viewHeight] - Desired vertical view size in world units. Defaults to the current `top - bottom`.
     *
     * @return {this}
     */
    setAspect: function (aspect, viewHeight)
    {
        if (viewHeight === undefined) { viewHeight = this.top - this.bottom; }
        var viewWidth = viewHeight * aspect;
        return this.setSize(viewWidth, viewHeight);
    }

});

module.exports = OrthographicCamera;
