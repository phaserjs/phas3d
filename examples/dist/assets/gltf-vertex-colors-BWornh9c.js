const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Khronos VertexColorTest. The mesh ships per-vertex colours that drive a\r
//  rainbow gradient even though the materials only carry a base texture.\r
export default class GltfVertexColorsScene extends Phaser.Scene\r
{\r
    preload ()\r
    {\r
        this.load.gltf('vcolors', 'assets/gltf/VertexColorTest/VertexColorTest.gltf');\r
    }\r
\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(45, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 0.4, 5 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        this.root = this.add3D.gltf('vcolors', { scale: 1.2 });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        if (this.root) { this.root.rotation.y += dt * 0.4; }\r
\r
        if (this.hudTick(delta))\r
        {\r
            const asset = this.cache.gltf.get('vcolors');\r
            setHud(this, [\r
                'VertexColorTest.gltf — per-vertex COLOR_0 attribute',\r
                \`tri=\${asset.stats.triangleCount} mats=\${asset.materials.length}\`,\r
                'Material#vertexColors is enabled automatically when the primitive carries colors.',\r
                'The rainbow gradient is the colour attribute multiplied with the base texture.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
