/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../../utils/Class');
var Mesh3D = require('../Mesh3D');

var CACHED_GEOMETRY = null;

function buildPlaneGeometry ()
{
    //  Two triangles lying on the XZ plane, facing +Y. Useful as a floor,
    //  shadow decal or sprite-in-3D billboard starting point.
    var positions = new Float32Array([
        -0.5, 0,  0.5,
         0.5, 0,  0.5,
         0.5, 0, -0.5,
        -0.5, 0, -0.5
    ]);

    var uvs = new Float32Array([
        0, 1,
        1, 1,
        1, 0,
        0, 0
    ]);

    var indices = new Uint16Array([
        0, 1, 2,
        0, 2, 3
    ]);

    //  Facing +Y (up). Lit shaders read this via `a_normal` at attribute
    //  location 3; flip the plane with `setRotation` if you want a ceiling.
    var normals = new Float32Array([
        0, 1, 0,
        0, 1, 0,
        0, 1, 0,
        0, 1, 0
    ]);

    //  A 1x1 plane has a corner-to-corner diagonal of sqrt(2); the radius is half of that.
    var boundingSphere = { center: [ 0, 0, 0 ], radius: Math.SQRT2 * 0.5 };

    return { positions: positions, uvs: uvs, normals: normals, indices: indices, boundingSphere: boundingSphere };
}

/**
 * @classdesc
 * Unit plane Mesh3D primitive (1x1) on the XZ plane, facing +Y. Useful as a
 * floor, ceiling or billboard. Scale with `setScale` to stretch it out.
 *
 * @class Plane
 * @extends Phaser.GameObjects3D.Mesh3D
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.1.0
 *
 * @param {Phaser.Scene} scene - The Scene this Plane belongs to.
 * @param {Phaser.Renderer.WebGL3D.Material} material - The material to render the plane with.
 */
var Plane = new Class({

    Extends: Mesh3D,

    initialize:

    function Plane (scene, material)
    {
        if (!CACHED_GEOMETRY) { CACHED_GEOMETRY = buildPlaneGeometry(); }
        Mesh3D.call(this, scene, CACHED_GEOMETRY, material);
    }

});

module.exports = Plane;
