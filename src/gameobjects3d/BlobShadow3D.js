/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Plane = require('./primitives/Plane');

/**
 * @classdesc
 * A lightweight circular shadow projected onto a horizontal plane.
 *
 * This is not a shadow map. It is a cheap visual contact cue: a transparent
 * plane that follows a target on X/Z while staying at a fixed Y height.
 *
 * @class BlobShadow3D
 * @extends Phaser.GameObjects3D.Plane
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.2.0
 *
 * @param {Phaser.Scene} scene - The Scene this shadow belongs to.
 * @param {Phaser.GameObjects3D.Object3D} target - Target to follow.
 * @param {Phaser.Renderer.WebGL3D.Material} material - Shadow material.
 * @param {object} [config] - Shadow configuration.
 */
var BlobShadow3D = new Class({

    Extends: Plane,

    initialize:

    function BlobShadow3D (scene, target, material, config)
    {
        if (config === undefined) { config = {}; }

        Plane.call(this, scene, material);

        this.type = 'BlobShadow3D';
        this.target = target || null;
        this.height = (config.y !== undefined) ? config.y : 0;
        this.followY = !!config.followY;

        var radius = (config.radius !== undefined) ? config.radius : 0.5;
        this.setScale(radius * 2, 1, radius * 2);

        this.updateFromTarget();
    },

    /**
     * Updates the shadow position from its current target.
     *
     * @method Phaser.GameObjects3D.BlobShadow3D#updateFromTarget
     * @since 4.2.0
     *
     * @return {this}
     */
    updateFromTarget: function ()
    {
        if (!this.target) { return this; }

        var x;
        var y;
        var z;

        if (this.target.getWorldMatrix)
        {
            var m = this.target.getWorldMatrix().val;
            x = m[12];
            y = m[13];
            z = m[14];
        }
        else
        {
            x = this.target.x || 0;
            y = this.target.y || 0;
            z = this.target.z || 0;
        }

        this.setPosition(x, this.followY ? y : this.height, z);

        return this;
    },

    getLocalMatrix: function ()
    {
        this.updateFromTarget();

        return Plane.prototype.getLocalMatrix.call(this);
    }

});

module.exports = BlobShadow3D;
