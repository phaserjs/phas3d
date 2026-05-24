const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeNumberedGridCanvas, makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Builds a Mesh3D primitive with two UV channels and toggles between\r
//  them at runtime via \`Material#texCoord\`. The shader chooses the\r
//  active set per draw, so swapping channels is a single uniform write.\r
export default class TexCoord1Scene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const uv0Tex = registerCanvasTexture(this, 'uv0-tex', makeNumberedGridCanvas(256, 4));\r
        const uv1Tex = registerCanvasTexture(this, 'uv1-tex', makeCheckerCanvas(128, 16, '#ffe066', '#3b2a14'));\r
        this._uv0Tex = uv0Tex;\r
        this._uv1Tex = uv1Tex;\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        const Mesh3D = Phaser.GameObjects3D.Mesh3D;\r
        const Material = Phaser.Renderer.WebGL3D.Material;\r
\r
        //  Two-quad geometry. UV0 covers the full texture; UV1 tiles it 4x\r
        //  so we can see the channel switch as a different pattern.\r
        const positions = new Float32Array([\r
            -1, -1, 0,  1, -1, 0,  1, 1, 0,  -1, 1, 0\r
        ]);\r
        const uvs  = new Float32Array([ 0, 1,   1, 1,   1, 0,   0, 0 ]);\r
        const uvs2 = new Float32Array([ 0, 4,   4, 4,   4, 0,   0, 0 ]);\r
        const normals = new Float32Array([ 0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1 ]);\r
        const indices = new Uint16Array([ 0, 1, 2, 0, 2, 3 ]);\r
\r
        const mat = new Material('lit_textured', {\r
            texture: uv0Tex,\r
            color: [ 1, 1, 1, 1 ],\r
            cullFace: 'none'\r
        });\r
\r
        this.quad = this.add3D.existing(new Mesh3D(this, {\r
            positions, uvs, uvs2, normals, indices,\r
            boundingSphere: { center: [ 0, 0, 0 ], radius: 1.5 },\r
            triangleCount: 2\r
        }, mat));\r
        this.quad.position.set(0, 0.4, 0);\r
        this.quad.scale.set(1.4, 1.4, 1.4);\r
\r
        this.activeChannel = 0;\r
        this.input.keyboard.on('keydown-SPACE', () =>\r
        {\r
            this.activeChannel = this.activeChannel ? 0 : 1;\r
            this.quad.material.setTexCoord(this.activeChannel);\r
            this.quad.material.setTexture(this.activeChannel ? this._uv1Tex : this._uv0Tex);\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.quad.rotation.y += dt * 0.45;\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                '[SPACE] toggles Material#texCoord between 0 and 1',\r
                \`Active TEXCOORD = \${this.activeChannel}  (mesh carries both uvs and uvs2 attributes)\`,\r
                'Channel 0 reads uvs (full texture); channel 1 reads uvs2 (4× tiled).'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
