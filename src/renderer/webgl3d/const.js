/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

/**
 * WebGL 3D renderer constants. Kept intentionally small; the goal of this
 * renderer is a minimal 3D pipeline on top of WebGL2.
 *
 * @namespace Phaser.Renderer.WebGL3D.CONST
 * @since 4.1.0
 */
var WEBGL3D_CONST = {

    /**
     * Draws triangles between every 3 consecutive vertices. Default primitive.
     * @type {number}
     */
    TRIANGLES: 0x0004,

    /**
     * Draws a line between every pair of consecutive vertices.
     * @type {number}
     */
    LINES: 0x0001,

    /**
     * Draws a single point per vertex.
     * @type {number}
     */
    POINTS: 0x0000,

    /**
     * Default near clipping plane distance for perspective cameras.
     * @type {number}
     */
    DEFAULT_NEAR: 0.1,

    /**
     * Default far clipping plane distance for perspective cameras.
     * @type {number}
     */
    DEFAULT_FAR: 1000,

    /**
     * Default vertical field of view in degrees for perspective cameras.
     * @type {number}
     */
    DEFAULT_FOV: 60

};

module.exports = WEBGL3D_CONST;
