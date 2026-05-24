/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var Plane = require('./primitives/Plane');

/**
 * @classdesc
 * A vertical plane that faces the active 3D camera around the Y axis.
 *
 * Use it for pickups, name plates, simple markers, 3D UI elements and other
 * sprite-like objects in a 3D scene. It is intentionally cylindrical (yaw-only)
 * so the billboard stays upright.
 *
 * @class Billboard3D
 * @extends Phaser.GameObjects3D.Plane
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.2.0
 *
 * @param {Phaser.Scene} scene - The Scene this billboard belongs to.
 * @param {Phaser.Renderer.WebGL3D.Material} material - Billboard material.
 * @param {object} [config] - Billboard configuration.
 */
var Billboard3D = new Class({

    Extends: Plane,

    initialize:

    function Billboard3D (scene, material, config)
    {
        if (config === undefined) { config = {}; }

        Plane.call(this, scene, material);

        this.type = 'Billboard3D';
        this.camera = config.camera || null;
        this.baseRotationX = (config.rotationX !== undefined) ? config.rotationX : Math.PI / 2;
        this.baseRotationZ = (config.rotationZ !== undefined) ? config.rotationZ : 0;
        this.faceCamera = config.faceCamera !== false;

        if (config.width !== undefined || config.height !== undefined)
        {
            this.setScale(config.width || 1, 1, config.height || 1);
        }
    },

    /**
     * Updates the billboard yaw so it faces the active camera.
     *
     * @method Phaser.GameObjects3D.Billboard3D#faceActiveCamera
     * @since 4.2.0
     *
     * @return {this}
     */
    faceActiveCamera: function ()
    {
        if (!this.faceCamera) { return this; }

        var camera = this.camera ||
            (this.scene && this.scene.cameras3d && this.scene.cameras3d.main) ||
            (this.scene && this.scene.camera3D);

        if (!camera) { return this; }

        var x = this.position.x;
        var z = this.position.z;

        if (this.parent)
        {
            var pm = this.parent.getWorldMatrix().val;
            x = pm[0] * this.position.x + pm[4] * this.position.y + pm[8]  * this.position.z + pm[12];
            z = pm[2] * this.position.x + pm[6] * this.position.y + pm[10] * this.position.z + pm[14];
        }

        var dx = camera.position.x - x;
        var dz = camera.position.z - z;

        this.rotation.x = this.baseRotationX;
        this.rotation.y = Math.atan2(dx, dz);
        this.rotation.z = this.baseRotationZ;

        return this;
    },

    getLocalMatrix: function ()
    {
        this.faceActiveCamera();

        return Plane.prototype.getLocalMatrix.call(this);
    }

});

module.exports = Billboard3D;
