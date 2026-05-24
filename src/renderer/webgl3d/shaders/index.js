/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

/**
 * @namespace Phaser.Renderer.WebGL3D.Shaders
 */

module.exports = {

    UnlitColor: require('./UnlitColor'),
    UnlitTextured: require('./UnlitTextured'),
    LitColor: require('./LitColor'),
    LitTextured: require('./LitTextured'),

    //  Skinned variants (Stack 10). Identical outer interface (same
    //  uniform names) plus JOINTS_0 / WEIGHTS_0 attributes and a shared
    //  `u_jointMatrix[64]` uniform array.
    UnlitColorSkinned: require('./UnlitColorSkinned'),
    UnlitTexturedSkinned: require('./UnlitTexturedSkinned'),
    LitColorSkinned: require('./LitColorSkinned'),
    LitTexturedSkinned: require('./LitTexturedSkinned'),

    //  Instanced variants. Same uniform surface as the static counterpart
    //  + per-instance `mat4 a_instanceMatrix` (loc 7..10) and per-instance
    //  `vec3 a_instanceColor` (loc 11). Used by `InstancedMesh3D` via
    //  `gl.drawElementsInstanced`.
    UnlitColorInstanced: require('./UnlitColorInstanced'),
    UnlitTexturedInstanced: require('./UnlitTexturedInstanced'),
    LitColorInstanced: require('./LitColorInstanced'),
    LitTexturedInstanced: require('./LitTexturedInstanced')

};
