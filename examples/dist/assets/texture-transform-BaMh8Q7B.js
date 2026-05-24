const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeNumberedGridCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Two cubes share the same numbered grid texture. The right one mutates\r
//  \`material.textureTransform\` every frame to slide / scale / rotate the\r
//  pattern (KHR_texture_transform).\r
export default class TextureTransformScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const gridTex = registerCanvasTexture(this, 'tex-transform-grid', makeNumberedGridCanvas(256, 4));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        this.identity = this.add3D.cube({\r
            texture: gridTex, material: 'lit',\r
            x: -1.4, y: 0, z: 0, scale: 1.4\r
        });\r
\r
        this.transformed = this.add3D.cube({\r
            texture: gridTex, material: 'lit',\r
            x: 1.4, y: 0, z: 0, scale: 1.4,\r
            textureTransform: { offset: [ 0, 0 ], scale: [ 1.5, 1.5 ], rotation: 0 }\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        const t = time / 1000;\r
        this.identity.rotation.y += dt * 0.4;\r
        this.transformed.rotation.y += dt * 0.4;\r
\r
        const tt = this.transformed.material.textureTransform;\r
        tt.offset[0] = (t * 0.15) % 1;\r
        tt.offset[1] = (t * 0.07) % 1;\r
        tt.rotation = t * 0.4;\r
        tt.scale[0] = 1.5 + 0.6 * Math.sin(t * 0.5);\r
        tt.scale[1] = tt.scale[0];\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'Left  : identity textureTransform',\r
                \`Right : offset=(\${tt.offset[0].toFixed(2)}, \${tt.offset[1].toFixed(2)}) scale=\${tt.scale[0].toFixed(2)} rotation=\${tt.rotation.toFixed(2)}rad\`,\r
                'Implements KHR_texture_transform; same matrix applies to base / emissive / normal / occlusion.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
