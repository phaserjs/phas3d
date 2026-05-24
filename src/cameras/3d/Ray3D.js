/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../../utils/Class');
var Vector3 = require('../../math/Vector3');

/**
 * @classdesc
 * A simple 3D ray, expressed as an origin point and a normalised direction.
 *
 * The WEBGL3D helpers use this for camera picking and cheap gameplay queries.
 * The first implementation targets bounding-sphere tests; triangle-accurate
 * mesh raycasts can build on the same shape later.
 *
 * @class Ray3D
 * @memberof Phaser.Cameras.ThreeD
 * @constructor
 * @since 4.2.0
 *
 * @param {Phaser.Math.Vector3} [origin] - Ray origin.
 * @param {Phaser.Math.Vector3} [direction] - Ray direction. Normalised on set.
 */
var Ray3D = new Class({

    initialize:

    function Ray3D (origin, direction)
    {
        this.origin = new Vector3();
        this.direction = new Vector3(0, 0, -1);

        if (origin || direction)
        {
            this.set(origin, direction);
        }
    },

    /**
     * Sets the ray origin and direction.
     *
     * @method Phaser.Cameras.ThreeD.Ray3D#set
     * @since 4.2.0
     *
     * @param {Phaser.Math.Vector3} [origin] - Ray origin.
     * @param {Phaser.Math.Vector3} [direction] - Ray direction. Normalised on set.
     *
     * @return {this}
     */
    set: function (origin, direction)
    {
        if (origin) { this.origin.copy(origin); }
        if (direction) { this.direction.copy(direction).normalize(); }

        return this;
    },

    /**
     * Writes the point at `origin + direction * distance` into `out`.
     *
     * @method Phaser.Cameras.ThreeD.Ray3D#at
     * @since 4.2.0
     *
     * @param {number} distance - Distance along the ray.
     * @param {Phaser.Math.Vector3} [out] - Optional output vector.
     *
     * @return {Phaser.Math.Vector3} The output vector.
     */
    at: function (distance, out)
    {
        if (out === undefined) { out = new Vector3(); }

        out.copy(this.direction).scale(distance).add(this.origin);

        return out;
    },

    /**
     * Returns the nearest non-negative intersection distance against a sphere,
     * or `null` if the ray misses.
     *
     * @method Phaser.Cameras.ThreeD.Ray3D#intersectSphere
     * @since 4.2.0
     *
     * @param {number} x - Sphere centre X.
     * @param {number} y - Sphere centre Y.
     * @param {number} z - Sphere centre Z.
     * @param {number} radius - Sphere radius.
     *
     * @return {?number} Distance along the ray, or `null` when there is no hit.
     */
    intersectSphere: function (x, y, z, radius)
    {
        var ox = this.origin.x;
        var oy = this.origin.y;
        var oz = this.origin.z;
        var dx = this.direction.x;
        var dy = this.direction.y;
        var dz = this.direction.z;

        var lx = x - ox;
        var ly = y - oy;
        var lz = z - oz;
        var tca = lx * dx + ly * dy + lz * dz;
        var d2 = (lx * lx + ly * ly + lz * lz) - (tca * tca);
        var r2 = radius * radius;

        if (d2 > r2) { return null; }

        var thc = Math.sqrt(r2 - d2);
        var t0 = tca - thc;
        var t1 = tca + thc;

        if (t0 >= 0) { return t0; }
        if (t1 >= 0) { return t1; }

        return null;
    }

});

module.exports = Ray3D;
