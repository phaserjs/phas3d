const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Two crates side by side: the left one runs with the stylization knobs\r
//  (vertexSnap + affineUV + flat shading), the right one ships with smooth\r
//  shading and perspective-correct UVs. Press [S] to toggle the stylized\r
//  side at runtime.\r
export default class StylizationScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const gridTex = registerCanvasTexture(this, 'stylization-grid', makeCheckerCanvas(128, 16, '#5cd6c8', '#2a3a55'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.8, 4.2 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.preset('studio');\r
\r
        this.stylized = this.add3D.cube({\r
            texture: gridTex,\r
            material: 'lit',\r
            x: -1.4, y: 0, z: 0,\r
            scale: 1.4,\r
            affineUV: true,\r
            vertexSnap: 3,\r
            shading: 'flat'\r
        });\r
\r
        this.modern = this.add3D.cube({\r
            texture: gridTex,\r
            material: 'lit',\r
            x: 1.4, y: 0, z: 0,\r
            scale: 1.4,\r
            affineUV: false,\r
            vertexSnap: 0,\r
            shading: 'smooth'\r
        });\r
\r
        this.input.keyboard.on('keydown-S', () =>\r
        {\r
            const on = !this.stylized.material.affineUV;\r
            this.stylized.material.affineUV = on;\r
            this.stylized.material.vertexSnap = on ? 3 : 0;\r
            this.stylized.material.shading = on ? 'flat' : 'smooth';\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.stylized.rotation.y += dt * 0.45;\r
        this.stylized.rotation.x += dt * 0.25;\r
        this.modern.rotation.y += dt * 0.45;\r
        this.modern.rotation.x += dt * 0.25;\r
\r
        if (this.hudTick(delta))\r
        {\r
            const m = this.stylized.material;\r
            setHud(this, [\r
                '[S] toggle stylization controls on the left crate',\r
                \`Left:  vertexSnap=\${m.vertexSnap.toFixed(0)}  affineUV=\${m.affineUV}  shading=\${m.shading}\`,\r
                'Right: vertexSnap=0  affineUV=false  shading=smooth (modern look)'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
