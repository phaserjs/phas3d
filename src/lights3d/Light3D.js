/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');

/**
 * @classdesc
 * Base class for 3D lights used by the WEBGL3D renderer. Owns a colour, an
 * intensity and an `enabled` toggle. Subclasses add positional / directional
 * state as required.
 *
 * Colours are stored as 3-float RGB in the 0..1 range. Accept packed
 * `0xRRGGBB` integers via {@link #setColor} as a convenience.
 *
 * @class Light3D
 * @memberof Phaser.Lights3D
 * @constructor
 * @since 4.1.0
 *
 * @param {object} [config] - Optional initial configuration.
 * @param {(number|number[])} [config.color] - RGB colour as `[r, g, b]` or `0xRRGGBB`.
 * @param {number} [config.intensity=1] - Brightness multiplier.
 * @param {boolean} [config.enabled=true] - Whether the light contributes to the lighting sum.
 */
var Light3D = new Class({

    initialize:

    function Light3D (config)
    {
        if (config === undefined) { config = {}; }

        /**
         * Light colour, RGB floats in the 0..1 range.
         *
         * @name Phaser.Lights3D.Light3D#color
         * @type {number[]}
         */
        this.color = [ 1, 1, 1 ];

        /**
         * Brightness multiplier. Values above 1 are allowed but will blow
         * the output out without tonemapping.
         *
         * @name Phaser.Lights3D.Light3D#intensity
         * @type {number}
         */
        this.intensity = (config.intensity !== undefined) ? config.intensity : 1;

        /**
         * When `false` the renderer treats this light as if its intensity
         * were zero. Useful for flashing effects or for turning off a
         * specific light without removing it from the manager.
         *
         * @name Phaser.Lights3D.Light3D#enabled
         * @type {boolean}
         */
        this.enabled = (config.enabled !== undefined) ? !!config.enabled : true;

        if (config.color !== undefined) { this.setColor(config.color); }
    },

    /**
     * Sets the light colour. Accepts either a packed `0xRRGGBB` integer or a
     * three-element array of floats in the 0..1 range.
     *
     * @method Phaser.Lights3D.Light3D#setColor
     * @since 4.1.0
     *
     * @param {(number|number[])} color - The new colour.
     *
     * @return {this}
     */
    setColor: function (color)
    {
        if (typeof color === 'number')
        {
            this.color[0] = ((color >> 16) & 0xff) / 255;
            this.color[1] = ((color >> 8) & 0xff) / 255;
            this.color[2] = (color & 0xff) / 255;
        }
        else if (color)
        {
            this.color[0] = color[0];
            this.color[1] = color[1];
            this.color[2] = color[2];
        }
        return this;
    },

    /**
     * Sets the intensity multiplier.
     *
     * @method Phaser.Lights3D.Light3D#setIntensity
     * @since 4.1.0
     *
     * @param {number} intensity - The new intensity.
     *
     * @return {this}
     */
    setIntensity: function (intensity)
    {
        this.intensity = intensity;
        return this;
    },

    /**
     * Enables or disables the light.
     *
     * @method Phaser.Lights3D.Light3D#setEnabled
     * @since 4.1.0
     *
     * @param {boolean} enabled - Whether the light contributes.
     *
     * @return {this}
     */
    setEnabled: function (enabled)
    {
        this.enabled = !!enabled;
        return this;
    }

});

module.exports = Light3D;
