/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

/**
 * @namespace Phaser.Cameras
 */

/**
 * @namespace Phaser.Types.Cameras
 */

module.exports = {

    Controls: require('./controls'),
    Scene2D: require('./2d')

};

if (typeof WEBGL3D_RENDERER)
{
    module.exports.ThreeD = require('./3d');
}
