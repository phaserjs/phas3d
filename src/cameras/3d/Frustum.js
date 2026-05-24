/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../../utils/Class');

/**
 * @classdesc
 * Six-plane view frustum extracted from a view-projection matrix using the
 * Gribb-Hartmann method. Each plane is stored in the form
 * `(nx, ny, nz, d)` where the normal points inside the frustum and a point
 * `p` is inside iff `nx*px + ny*py + nz*pz + d >= 0`.
 *
 * The frustum is rebuilt every frame from
 * `Camera3D.viewProjectionMatrix`. It powers cheap bounding-sphere
 * rejection: the renderer asks
 * `frustum.intersectsSphere(center, radius)` before submitting a mesh,
 * skipping any mesh that sits fully outside the view.
 *
 * Reference: Gribb & Hartmann, "Fast Extraction of Viewing Frustum Planes
 * from the World-View-Projection Matrix".
 *
 * @class Frustum
 * @memberof Phaser.Cameras.ThreeD
 * @constructor
 * @since 4.1.0
 */
var Frustum = new Class({

    initialize:

    function Frustum ()
    {
        /**
         * Six planes: left, right, bottom, top, near, far. Each is a
         * `Float32Array(4)` of `[nx, ny, nz, d]` with the normal pointing
         * *inside* the frustum after normalisation.
         *
         * @name Phaser.Cameras.ThreeD.Frustum#planes
         * @type {Float32Array[]}
         */
        this.planes = [
            new Float32Array(4),
            new Float32Array(4),
            new Float32Array(4),
            new Float32Array(4),
            new Float32Array(4),
            new Float32Array(4)
        ];
    },

    /**
     * Rebuilds the six planes from a view-projection matrix in column-major
     * storage (`Matrix4.val`). Call every frame after updating the camera.
     *
     * @method Phaser.Cameras.ThreeD.Frustum#fromMatrix
     * @since 4.1.0
     *
     * @param {Float32Array} m - Column-major 4x4 matrix as produced by `Matrix4.val`.
     *
     * @return {this}
     */
    fromMatrix: function (m)
    {
        //  m is column-major: m[col*4 + row].
        //  Gribb/Hartmann rows:
        //    left   = row4 + row1
        //    right  = row4 - row1
        //    bottom = row4 + row2
        //    top    = row4 - row2
        //    near   = row4 + row3
        //    far    = row4 - row3
        //
        //  Where row_i is (m[i-1][0], m[i-1][1], m[i-1][2], m[i-1][3]) in the
        //  row-major convention; translated to our column-major layout each
        //  element is m[col*4 + (i-1)].
        var m00 = m[0], m10 = m[4], m20 = m[8],  m30 = m[12];
        var m01 = m[1], m11 = m[5], m21 = m[9],  m31 = m[13];
        var m02 = m[2], m12 = m[6], m22 = m[10], m32 = m[14];
        var m03 = m[3], m13 = m[7], m23 = m[11], m33 = m[15];

        var p = this.planes;

        setPlane(p[0], m03 + m00, m13 + m10, m23 + m20, m33 + m30); // left
        setPlane(p[1], m03 - m00, m13 - m10, m23 - m20, m33 - m30); // right
        setPlane(p[2], m03 + m01, m13 + m11, m23 + m21, m33 + m31); // bottom
        setPlane(p[3], m03 - m01, m13 - m11, m23 - m21, m33 - m31); // top
        setPlane(p[4], m03 + m02, m13 + m12, m23 + m22, m33 + m32); // near
        setPlane(p[5], m03 - m02, m13 - m12, m23 - m22, m33 - m32); // far

        return this;
    },

    /**
     * Tests a world-space sphere against all six planes.
     *
     * Returns `true` if the sphere is at least partially inside the frustum
     * (i.e. should be rendered) or `false` when it sits completely on the
     * outside of any plane.
     *
     * @method Phaser.Cameras.ThreeD.Frustum#intersectsSphere
     * @since 4.1.0
     *
     * @param {number} cx - World-space centre X.
     * @param {number} cy - World-space centre Y.
     * @param {number} cz - World-space centre Z.
     * @param {number} radius - World-space radius (already scaled).
     *
     * @return {boolean} `true` if visible.
     */
    intersectsSphere: function (cx, cy, cz, radius)
    {
        var planes = this.planes;
        for (var i = 0; i < 6; i++)
        {
            var pl = planes[i];
            //  Signed distance from centre to plane; outside iff < -radius.
            if (pl[0] * cx + pl[1] * cy + pl[2] * cz + pl[3] < -radius)
            {
                return false;
            }
        }
        return true;
    }

});

/**
 * Stores a plane definition and normalises it so `intersectsSphere`
 * produces distances in world units.
 *
 * @ignore
 */
function setPlane (out, a, b, c, d)
{
    var inv = 1 / Math.sqrt(a * a + b * b + c * c);
    out[0] = a * inv;
    out[1] = b * inv;
    out[2] = c * inv;
    out[3] = d * inv;
}

module.exports = Frustum;
