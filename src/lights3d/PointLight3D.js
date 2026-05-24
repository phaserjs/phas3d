/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Light3D = require('./Light3D');

/**
 * @classdesc
 * A point light emits from a single world-space position in every direction.
 * It is attenuated via a smooth falloff over `range` so distant fragments
 * are not affected. The renderer keeps at most four point lights active per
 * scene; extra instances are silently ignored.
 *
 * The attenuation equation used by the built-in lit shaders is
 * `smoothstep(range, 0, distance)`: full brightness at the light position,
 * zero beyond `range`, smooth transition in between. Cheap and free of the
 * singularities of physically-correct `1 / d^2` falloff.
 *
 * @class PointLight3D
 * @extends Phaser.Lights3D.Light3D
 * @memberof Phaser.Lights3D
 * @constructor
 * @since 4.1.0
 *
 * @param {object} [config] - Base Light3D config plus `position` and `range`.
 * @param {number[]} [config.position] - World-space position `[x, y, z]`.
 * @param {number} [config.range=10] - Maximum influence radius.
 */
var PointLight3D = new Class({

    Extends: Light3D,

    initialize:

    function PointLight3D (config)
    {
        if (config === undefined) { config = {}; }

        Light3D.call(this, config);

        /**
         * World-space position of the light.
         *
         * @name Phaser.Lights3D.PointLight3D#position
         * @type {number[]}
         */
        this.position = [ 0, 0, 0 ];

        /**
         * Radius beyond which the light contributes nothing. Inside the
         * radius the contribution follows a smooth cubic falloff.
         *
         * @name Phaser.Lights3D.PointLight3D#range
         * @type {number}
         */
        this.range = (config.range !== undefined) ? config.range : 10;

        if (config.position)
        {
            this.setPosition(config.position[0], config.position[1], config.position[2]);
        }
    },

    /**
     * Sets the world-space position of the light.
     *
     * @method Phaser.Lights3D.PointLight3D#setPosition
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
        this.position[0] = x;
        this.position[1] = y;
        this.position[2] = z;
        return this;
    },

    /**
     * Sets the influence radius.
     *
     * @method Phaser.Lights3D.PointLight3D#setRange
     * @since 4.1.0
     *
     * @param {number} range - New maximum influence radius.
     *
     * @return {this}
     */
    setRange: function (range)
    {
        this.range = range;
        return this;
    }

});

module.exports = PointLight3D;
