const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, makeMaskedDiscCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Three thin slabs with the same texture but different alpha handling:\r
//  - opaque  : ignore alpha entirely (texture renders as fully opaque)\r
//  - mask    : alpha test cutoff; pure binary edges, sound depth writes\r
//  - blend   : transparent pass with src-over blending\r
//  A striped backdrop sits behind them so the differences pop.\r
export default class AlphaModesScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const punchTex   = registerCanvasTexture(this, 'alpha-punch',   makeMaskedDiscCanvas(128));\r
        const stripesTex = registerCanvasTexture(this, 'alpha-stripes', makeCheckerCanvas(128, 8, '#ffffff', '#0a0c18'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        //  Backdrop: thin cube stretched into a panel.\r
        this.add3D.cube({\r
            texture: stripesTex,\r
            material: 'unlit',\r
            x: 0, y: 0.4, z: -1.6,\r
            scaleX: 6, scaleY: 3, scaleZ: 0.05\r
        });\r
\r
        const yard = (cfg, x) => this.add3D.cube({\r
            texture: punchTex,\r
            material: 'unlit',\r
            x, y: 0.4, z: 0,\r
            scaleX: 1.2, scaleY: 1.2, scaleZ: 0.05,\r
            ...cfg\r
        });\r
\r
        this.opaque  = yard({ transparent: false, alphaTest: 0 },                 -2.0);\r
        this.masked  = yard({ transparent: false, alphaTest: 0.5 },                0.0);\r
        this.blended = yard({ transparent: true,  blendMode: 'normal',\r
                              depthWrite: false, alphaTest: 0 },                   2.0);\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            setHud(this, [\r
                'Three quads, identical texture, different alpha handling:',\r
                'Left   : transparent=false · alphaTest=0    (alpha ignored)',\r
                'Center : transparent=false · alphaTest=0.5  (binary mask, depth-safe)',\r
                'Right  : transparent=true  · depthWrite=false (blend, src-over)',\r
                \`meshesDrawn=\${stats.meshesDrawn}  drawCalls=\${stats.drawCalls}\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
