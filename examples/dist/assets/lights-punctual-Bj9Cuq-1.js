const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  All four point-light slots in use plus ambient + directional. Lights\r
//  orbit the central column so the coloured contributions skate over the\r
//  cubes. Textures are passed by Texture object (the value returned by\r
//  \`textures.addCanvas\`) so the example stays self-contained.\r
export default class LightsPunctualScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'lp-floor', makeFloorCanvas());\r
        const crateTex = registerCanvasTexture(this, 'lp-crate', makeCheckerCanvas(128, 16, '#cfcfdb', '#5a5a78'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 3.5, 6.5 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.setAmbient({ color: 0xffffff, intensity: 0.45, enabled: true });\r
        this.lights3d.setDirectional({\r
            color: 0xcfd9ff, intensity: 0.55,\r
            direction: [ -0.4, -1, -0.4 ], enabled: true\r
        });\r
\r
        const colours = [ 0xff5566, 0x66ccff, 0xffe066, 0x88ff99 ];\r
        this.points = colours.map((color) => this.lights3d.addPoint({\r
            color, intensity: 1.4, range: 6, position: [ 0, 1, 0 ]\r
        }));\r
\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: 12, scaleY: 1, scaleZ: 12\r
        });\r
\r
        for (let i = 0; i < 12; i++)\r
        {\r
            const a = (i / 12) * Math.PI * 2;\r
            const r = 2.6 + (i % 3) * 0.5;\r
            this.add3D.cube({\r
                texture: crateTex, material: 'lit', shading: 'smooth',\r
                x: Math.cos(a) * r, y: 0.5 + (i % 4) * 0.2, z: Math.sin(a) * r,\r
                scale: 0.6 + 0.1 * (i % 3)\r
            });\r
        }\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const t = time / 1000;\r
        this.points.forEach((light, i) =>\r
        {\r
            const offset = (i / this.points.length) * Math.PI * 2;\r
            const phase = t * (0.6 + i * 0.15);\r
            light.setPosition(\r
                Math.cos(phase + offset) * (3 + i * 0.4),\r
                1.2 + 0.2 * Math.sin(phase * 1.3),\r
                Math.sin(phase + offset) * (3 + i * 0.4)\r
            );\r
        });\r
\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            setHud(this, [\r
                'Ambient + 1 directional + 4 point lights (max).',\r
                'lights3d.addPoint(...) returns the light so you can move it later.',\r
                \`meshesDrawn=\${stats.meshesDrawn}  drawCalls=\${stats.drawCalls}\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
