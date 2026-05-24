const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, makeDomeNormalCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Two cubes side by side: left has only the base texture, right adds a\r
//  procedural tangent-space normal map. A point light orbits both so the\r
//  perturbation reads obviously.\r
export default class NormalMapsScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const baseTex   = registerCanvasTexture(this, 'plate-base',   makeCheckerCanvas(128, 16, '#a8a8b8', '#5e6175'));\r
        const normalTex = registerCanvasTexture(this, 'plate-normal', makeDomeNormalCanvas(64, 16));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.setAmbient({ color: 0x222233, intensity: 0.6, enabled: true });\r
        this.lights3d.setDirectional({ enabled: false, intensity: 0 });\r
        this.movingLight = this.lights3d.addPoint({\r
            color: 0xffeecc,\r
            intensity: 1.6,\r
            range: 5,\r
            position: [ 0, 1.2, 1.5 ]\r
        });\r
\r
        this.flat = this.add3D.cube({\r
            texture: baseTex,\r
            material: 'lit',\r
            shading: 'smooth',\r
            x: -1.4, y: 0, z: 0, scale: 1.4\r
        });\r
\r
        this.bumped = this.add3D.cube({\r
            texture: baseTex,\r
            material: 'lit',\r
            shading: 'smooth',\r
            normalTexture: normalTex,\r
            normalScale: 0.85,\r
            x: 1.4, y: 0, z: 0, scale: 1.4\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        const t = time / 1000;\r
        this.flat.rotation.y += dt * 0.4;\r
        this.bumped.rotation.y += dt * 0.4;\r
        this.movingLight.setPosition(Math.cos(t) * 2.5, 1.0 + 0.2 * Math.sin(t * 1.4), Math.sin(t) * 2.5);\r
\r
        if (this.hudTick(delta))\r
        {\r
            const m = this.bumped.material;\r
            setHud(this, [\r
                'Left  : Material#texture only',\r
                \`Right : + normalTexture (procedural) + normalScale=\${m.normalScale.toFixed(2)}\`,\r
                'Tangent frame derived in fragment shader (no TANGENT attribute needed).'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
