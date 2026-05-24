/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Light3D = require('./Light3D');

/**
 * @classdesc
 * A spot light emits from a world-space position along a direction, bounded
 * by an inner / outer cone. Fragments inside the inner cone receive the
 * full light contribution; fragments between the inner and outer cone are
 * smoothly attenuated; fragments outside the outer cone receive nothing.
 * The contribution also fades with distance using the same smooth
 * `smoothstep(0, range, dist)` falloff as {@link Phaser.Lights3D.PointLight3D}.
 *
 * The cone shape uses the glTF `KHR_lights_punctual` convention: angles are
 * the half-angle from the spot's principal axis to the cone surface, in
 * radians, and the renderer caches their cosines on upload to avoid the
 * trigonometry on the shader hot path.
 *
 * The renderer keeps at most four spot lights active per scene; extra
 * instances are silently rejected so the shader can rely on a fixed upper
 * bound (matching the four-point-light cap).
 *
 * @class SpotLight3D
 * @extends Phaser.Lights3D.Light3D
 * @memberof Phaser.Lights3D
 * @constructor
 * @since 4.2.0
 *
 * @param {object} [config] - Configuration. All Light3D fields plus the
 * spot-specific options below.
 * @param {number[]} [config.position=[0,0,0]] - World-space position `[x, y, z]`.
 * @param {number[]} [config.direction=[0,-1,0]] - Direction the light points along, `[x, y, z]`. Normalised on upload.
 * @param {number} [config.range=10] - Maximum influence radius. Beyond this the contribution is zero.
 * @param {number} [config.innerCone=0] - Inner cone half-angle (radians). Inside this cone the contribution is at full strength.
 * @param {number} [config.outerCone=Math.PI/4] - Outer cone half-angle (radians). Beyond this cone the contribution is zero. Must be `> innerCone`.
 */
var SpotLight3D = new Class({

    Extends: Light3D,

    initialize:

    function SpotLight3D (config)
    {
        if (config === undefined) { config = {}; }

        Light3D.call(this, config);

        /**
         * World-space position of the light.
         *
         * @name Phaser.Lights3D.SpotLight3D#position
         * @type {number[]}
         */
        this.position = [ 0, 0, 0 ];

        /**
         * Direction the spot points along, in world space. Normalised by
         * the manager every frame; you can write to it directly without
         * pre-normalising.
         *
         * @name Phaser.Lights3D.SpotLight3D#direction
         * @type {number[]}
         */
        this.direction = [ 0, -1, 0 ];

        /**
         * Maximum influence radius. Inside the radius the contribution
         * follows a smooth cubic distance falloff.
         *
         * @name Phaser.Lights3D.SpotLight3D#range
         * @type {number}
         */
        this.range = (config.range !== undefined) ? config.range : 10;

        /**
         * Inner cone half-angle in radians. The light is at full strength
         * inside this cone. `0` produces a hard "circle of full light" at
         * the centre with a soft skirt out to {@link #outerCone}.
         *
         * @name Phaser.Lights3D.SpotLight3D#innerCone
         * @type {number}
         */
        this.innerCone = (config.innerCone !== undefined) ? +config.innerCone : 0;

        /**
         * Outer cone half-angle in radians. Beyond this the light produces
         * no contribution. Defaults to `PI/4` (45°), matching the glTF
         * `KHR_lights_punctual` default.
         *
         * @name Phaser.Lights3D.SpotLight3D#outerCone
         * @type {number}
         */
        this.outerCone = (config.outerCone !== undefined) ? +config.outerCone : (Math.PI / 4);

        if (config.position)
        {
            this.setPosition(config.position[0], config.position[1], config.position[2]);
        }
        if (config.direction)
        {
            this.setDirection(config.direction[0], config.direction[1], config.direction[2]);
        }
    },

    /**
     * Sets the world-space position of the light.
     *
     * @method Phaser.Lights3D.SpotLight3D#setPosition
     * @since 4.2.0
     *
     * @param {number} x - X coordinate.
     * @param {number} y - Y coordinate.
     * @param {number} z - Z coordinate.
     *
     * @return {this}
     */
    setPosition: function (x, y, z)
    {
        this.position[0] = x;
        this.position[1] = y;
        this.position[2] = z;
        return this;
    },

    /**
     * Sets the direction the spot is pointing along (it will be normalised
     * on upload, so you can pass any non-zero vector).
     *
     * @method Phaser.Lights3D.SpotLight3D#setDirection
     * @since 4.2.0
     *
     * @param {number} x - Direction X.
     * @param {number} y - Direction Y.
     * @param {number} z - Direction Z.
     *
     * @return {this}
     */
    setDirection: function (x, y, z)
    {
        this.direction[0] = x;
        this.direction[1] = y;
        this.direction[2] = z;
        return this;
    },

    /**
     * Sets the influence radius.
     *
     * @method Phaser.Lights3D.SpotLight3D#setRange
     * @since 4.2.0
     *
     * @param {number} range - New maximum influence radius.
     *
     * @return {this}
     */
    setRange: function (range)
    {
        this.range = range;
        return this;
    },

    /**
     * Sets both cone half-angles (in radians) in one call. Pass a single
     * number to use the same value for inner and outer (the cone becomes
     * a hard edge rather than a smooth falloff).
     *
     * @method Phaser.Lights3D.SpotLight3D#setCone
     * @since 4.2.0
     *
     * @param {number} innerCone - Inner cone half-angle (radians).
     * @param {number} [outerCone] - Outer cone half-angle (radians). Defaults to `innerCone` for a hard cone.
     *
     * @return {this}
     */
    setCone: function (innerCone, outerCone)
    {
        this.innerCone = +innerCone || 0;
        this.outerCone = (outerCone !== undefined) ? +outerCone : this.innerCone;
        return this;
    }

});

module.exports = SpotLight3D;
