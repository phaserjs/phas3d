const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
const PRESETS = [ 'studio', 'moody', 'none' ];\r
\r
//  Press [P] to cycle through the named presets. Same scene rendered three\r
//  ways so you can read the difference at a glance.\r
export default class LightPresetsScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'preset-floor', makeFloorCanvas());\r
        const crateTex = registerCanvasTexture(this, 'preset-crate', makeCheckerCanvas(128, 16, '#dadada', '#444'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 3, 6 ], [ 0, 0, 0 ]);\r
\r
        this.add3D.plane({ texture: floorTex, scaleX: 12, scaleY: 1, scaleZ: 12 });\r
        this.cubes = [];\r
        for (let i = 0; i < 5; i++)\r
        {\r
            this.cubes.push(this.add3D.cube({\r
                texture: crateTex, material: 'lit',\r
                shading: 'smooth',\r
                x: -3 + i * 1.5, y: 0.5, z: 0, scale: 0.9\r
            }));\r
        }\r
\r
        this.presetIndex = 0;\r
        this.lights3d.preset(PRESETS[0]);\r
\r
        this.input.keyboard.on('keydown-P', () =>\r
        {\r
            this.presetIndex = (this.presetIndex + 1) % PRESETS.length;\r
            this.lights3d.preset(PRESETS[this.presetIndex]);\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.cubes.forEach((c, i) => { c.rotation.y += dt * (0.3 + i * 0.05); });\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                '[P] cycles \`lights3d.preset(name)\`',\r
                \`Active preset: "\${PRESETS[this.presetIndex]}"\`,\r
                '"studio" warm + bright · "moody" cold ambient + warm key · "none" flat ambient'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
