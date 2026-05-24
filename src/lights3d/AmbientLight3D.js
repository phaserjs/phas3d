/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Light3D = require('./Light3D');

/**
 * @classdesc
 * Scene-wide ambient fill. Adds a constant `color * intensity` term to every
 * lit fragment regardless of geometry orientation, keeping shadowed faces
 * from going solid black.
 *
 * Default colour is `(0.1, 0.1, 0.12)` at intensity 1, which roughly matches
 * a "moonlit night" look and pairs well with the typical single directional
 * light of the minimal pipeline.
 *
 * @class AmbientLight3D
 * @extends Phaser.Lights3D.Light3D
 * @memberof Phaser.Lights3D
 * @constructor
 * @since 4.1.0
 *
 * @param {object} [config] - Base Light3D config.
 */
var AmbientLight3D = new Class({

    Extends: Light3D,

    initialize:

    function AmbientLight3D (config)
    {
        if (config === undefined) { config = {}; }

        //  Defaults: a subtle neutral fill. Override via setColor.
        if (config.color === undefined) { config.color = [ 0.1, 0.1, 0.12 ]; }

        Light3D.call(this, config);
    }

});

module.exports = AmbientLight3D;
