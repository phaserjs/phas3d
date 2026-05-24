const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeNumberedGridCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Five cubes with hue gradients. \`webgl3d.colorSpace\` is a Game-config\r
//  flag; toggling it requires a fresh Game. The HUD tells you which mode\r
//  is active and how to switch it from registry.js.\r
export default class ColorSpaceScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const gridTex = registerCanvasTexture(this, 'cs-grid', makeNumberedGridCanvas(256, 4));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.5, 5.5 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.setAmbient({ color: 0xffffff, intensity: 0.4, enabled: true });\r
        this.lights3d.setDirectional({\r
            color: 0xfff0c0, intensity: 0.9,\r
            direction: [ -0.4, -1, -0.4 ], enabled: true\r
        });\r
\r
        this.cubes = [];\r
        for (let i = 0; i < 5; i++)\r
        {\r
            const t = i / 4;\r
            const c = this.add3D.cube({\r
                texture: gridTex, material: 'lit',\r
                shading: 'smooth',\r
                x: -3 + i * 1.5,\r
                y: 0,\r
                z: 0,\r
                scale: 1.1\r
            });\r
            c.material.setColor(t, 1 - t, 0.5, 1);\r
            this.cubes.push(c);\r
        }\r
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
            const renderer = this.game.renderer;\r
            const colorSpace = renderer.colorSpace || 'linear';\r
            const isSRGB = (colorSpace === 'srgb');\r
            setHud(this, [\r
                \`webgl3d.colorSpace = "\${colorSpace}"\`,\r
                isSRGB\r
                    ? 'sRGB pipeline: textures + lights decoded to linear, fragment encoded back.'\r
                    : 'Linear pipeline: input passed through 1:1 (default; matches the legacy demos).',\r
                'To toggle, set \`webgl3d: { colorSpace: "srgb" }\` on the example entry in registry.js.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
