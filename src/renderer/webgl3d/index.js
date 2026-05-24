/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Extend = require('../../utils/object/Extend');
var WEBGL3D_CONST = require('./const');

/**
 * @namespace Phaser.Renderer.WebGL3D
 */

var WebGL3D = {

    Material: require('./Material'),
    MaterialManager: require('./MaterialManager'),
    Shaders: require('./shaders'),
    WebGL3DRenderer: require('./WebGL3DRenderer')

};

WebGL3D = Extend(false, WebGL3D, WEBGL3D_CONST);

module.exports = WebGL3D;
