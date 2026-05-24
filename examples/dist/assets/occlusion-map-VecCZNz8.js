const n=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, makeDomeNormalCanvas, makeDomeOcclusionCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Same dome bumps as the normal maps example, but the right-hand cube\r
//  also samples a baked AO map. Use [←] and [→] to tune the strength.\r
export default class OcclusionMapScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const baseTex      = registerCanvasTexture(this, 'panel-base',      makeCheckerCanvas(128, 16, '#9099ad', '#414857'));\r
        const normalTex    = registerCanvasTexture(this, 'panel-normal',    makeDomeNormalCanvas(64, 16));\r
        const occlusionTex = registerCanvasTexture(this, 'panel-occlusion', makeDomeOcclusionCanvas(64, 16));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.preset('studio');\r
\r
        const baseConfig = {\r
            texture: baseTex,\r
            material: 'lit',\r
            shading: 'smooth',\r
            normalTexture: normalTex,\r
            normalScale: 0.85,\r
            scale: 1.4\r
        };\r
\r
        this.noAO = this.add3D.cube({ ...baseConfig, x: -1.4, y: 0, z: 0 });\r
        this.withAO = this.add3D.cube({\r
            ...baseConfig,\r
            x: 1.4, y: 0, z: 0,\r
            occlusionTexture: occlusionTex,\r
            occlusionStrength: 1.0\r
        });\r
\r
        this.input.keyboard.on('keydown-LEFT',  () => { this.withAO.material.occlusionStrength = Math.max(0, this.withAO.material.occlusionStrength - 0.1); });\r
        this.input.keyboard.on('keydown-RIGHT', () => { this.withAO.material.occlusionStrength = Math.min(1, this.withAO.material.occlusionStrength + 0.1); });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.noAO.rotation.y += dt * 0.4;\r
        this.withAO.rotation.y += dt * 0.4;\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'Left  : normalTexture only',\r
                \`Right : + occlusionTexture, strength = \${this.withAO.material.occlusionStrength.toFixed(2)}\`,\r
                '[←] [→] tweak the strength · occlusion multiplies diffuse lobe only.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{n as default};
