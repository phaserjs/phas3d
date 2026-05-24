/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Light3D = require('./Light3D');

/**
 * @classdesc
 * A directional light (think sun or moon): an infinitely distant source
 * whose rays all travel in the same direction. Only the direction, colour
 * and intensity matter; position is irrelevant.
 *
 * The light direction points **from** the light towards the scene, so a
 * classic "sun from above-front" is `(-0.3, -1, -0.3)` normalized. The
 * manager normalises the direction every frame, so you can feed raw
 * unnormalised values.
 *
 * Default is a warm white tilted down-and-forward so a scene placed at the
 * origin gets usable lighting out of the box.
 *
 * @class DirectionalLight3D
 * @extends Phaser.Lights3D.Light3D
 * @memberof Phaser.Lights3D
 * @constructor
 * @since 4.1.0
 *
 * @param {object} [config] - Base Light3D config plus `direction`.
 * @param {number[]} [config.direction] - Direction vector `[x, y, z]` (not required to be normalised).
 */
var DirectionalLight3D = new Class({

    Extends: Light3D,

    initialize:

    function DirectionalLight3D (config)
    {
        if (config === undefined) { config = {}; }

        if (config.color === undefined) { config.color = [ 1, 0.97, 0.9 ]; }

        Light3D.call(this, config);

        /**
         * Direction the light travels in, in world space. Does not need to
         * be normalised; the manager and shader code handle normalisation.
         * Default: `(-0.3, -1, -0.3)` (above-front sun).
         *
         * @name Phaser.Lights3D.DirectionalLight3D#direction
         * @type {number[]}
         */
        this.direction = [ -0.3, -1, -0.3 ];

        if (config.direction)
        {
            this.setDirection(config.direction[0], config.direction[1], config.direction[2]);
        }
    },

    /**
     * Sets the light's world-space direction. The renderer normalises the
     * vector before uploading, so raw values work fine.
     *
     * @method Phaser.Lights3D.DirectionalLight3D#setDirection
     * @since 4.1.0
     *
     * @param {number} x - X component.
     * @param {number} y - Y component.
     * @param {number} z - Z component.
     *
     * @return {this}
     */
    setDirection: function (x, y, z)
    {
        this.direction[0] = x;
        this.direction[1] = y;
        this.direction[2] = z;
        return this;
    }

});

module.exports = DirectionalLight3D;
