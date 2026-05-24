/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../../utils/Class');
var Mesh3D = require('../Mesh3D');

//  Cube geometry is shared across instances. We lazily build it the first
//  time a Cube is constructed and reuse the buffers thereafter. This keeps
//  the `add.cube(...)` path cheap and avoids re-uploading identical geometry.
var CACHED_GEOMETRY = null;

function buildCubeGeometry ()
{
    //  6 faces * 4 vertices = 24 vertices with per-face UVs so the texture
    //  does not wrap across edges. Indices connect the two triangles per face.
    //
    //  Face order: +X, -X, +Y, -Y, +Z, -Z
    var positions = new Float32Array([
        //  +X
        0.5, -0.5, -0.5,
        0.5,  0.5, -0.5,
        0.5,  0.5,  0.5,
        0.5, -0.5,  0.5,
        //  -X
        -0.5, -0.5,  0.5,
        -0.5,  0.5,  0.5,
        -0.5,  0.5, -0.5,
        -0.5, -0.5, -0.5,
        //  +Y
        -0.5,  0.5, -0.5,
        -0.5,  0.5,  0.5,
         0.5,  0.5,  0.5,
         0.5,  0.5, -0.5,
        //  -Y
        -0.5, -0.5,  0.5,
        -0.5, -0.5, -0.5,
         0.5, -0.5, -0.5,
         0.5, -0.5,  0.5,
        //  +Z
        -0.5, -0.5,  0.5,
         0.5, -0.5,  0.5,
         0.5,  0.5,  0.5,
        -0.5,  0.5,  0.5,
        //  -Z
         0.5, -0.5, -0.5,
        -0.5, -0.5, -0.5,
        -0.5,  0.5, -0.5,
         0.5,  0.5, -0.5
    ]);

    var uvs = new Float32Array([
        0, 1,  0, 0,  1, 0,  1, 1,
        0, 1,  0, 0,  1, 0,  1, 1,
        0, 1,  0, 0,  1, 0,  1, 1,
        0, 1,  0, 0,  1, 0,  1, 1,
        0, 1,  0, 0,  1, 0,  1, 1,
        0, 1,  0, 0,  1, 0,  1, 1
    ]);

    //  One normal per vertex, constant across each face. Same vertex layout
    //  as `positions` (24 verts, 6 faces of 4). Lit shaders read these via
    //  `a_normal` at attribute location 3.
    var normals = new Float32Array([
        //  +X
         1, 0, 0,   1, 0, 0,   1, 0, 0,   1, 0, 0,
        //  -X
        -1, 0, 0,  -1, 0, 0,  -1, 0, 0,  -1, 0, 0,
        //  +Y
         0, 1, 0,   0, 1, 0,   0, 1, 0,   0, 1, 0,
        //  -Y
         0,-1, 0,   0,-1, 0,   0,-1, 0,   0,-1, 0,
        //  +Z
         0, 0, 1,   0, 0, 1,   0, 0, 1,   0, 0, 1,
        //  -Z
         0, 0,-1,   0, 0,-1,   0, 0,-1,   0, 0,-1
    ]);

    var indices = new Uint16Array(36);
    for (var face = 0; face < 6; face++)
    {
        var i = face * 6;
        var v = face * 4;
        indices[i + 0] = v + 0;
        indices[i + 1] = v + 1;
        indices[i + 2] = v + 2;
        indices[i + 3] = v + 0;
        indices[i + 4] = v + 2;
        indices[i + 5] = v + 3;
    }

    //  A unit cube centred at the origin has half-diagonal sqrt(3)/2 ~= 0.866.
    //  The frustum culler scales this by the mesh's max world-space scale.
    var boundingSphere = { center: [ 0, 0, 0 ], radius: Math.sqrt(3) * 0.5 };

    return { positions: positions, uvs: uvs, normals: normals, indices: indices, boundingSphere: boundingSphere };
}

/**
 * @classdesc
 * Unit cube Mesh3D primitive, centred at the origin with side length 1.
 *
 * Use `setScale(sx, sy, sz)` (inherited from `Mesh3D`) to grow it into an
 * axis-aligned box. UVs are per-face so that a single texture is tiled
 * identically on every face, which is usually what you want for crates,
 * buildings and test blocks.
 *
 * @class Cube
 * @extends Phaser.GameObjects3D.Mesh3D
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.1.0
 *
 * @param {Phaser.Scene} scene - The Scene this Cube belongs to.
 * @param {Phaser.Renderer.WebGL3D.Material} material - The material to render the cube with.
 */
var Cube = new Class({

    Extends: Mesh3D,

    initialize:

    function Cube (scene, material)
    {
        if (!CACHED_GEOMETRY) { CACHED_GEOMETRY = buildCubeGeometry(); }
        Mesh3D.call(this, scene, CACHED_GEOMETRY, material);
    }

});

module.exports = Cube;
