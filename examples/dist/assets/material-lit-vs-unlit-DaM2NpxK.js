const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeNumberedGridCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Same texture, two materials. The lit cube reacts to the directional and\r
//  point lights; the unlit cube ignores the lighting rig and renders the\r
//  texture as is.\r
export default class MaterialLitVsUnlitScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const gridTex = registerCanvasTexture(this, 'mlvu-grid', makeNumberedGridCanvas(256, 4));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.6, 5.5 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.setAmbient({ color: 0x223344, intensity: 1, enabled: true });\r
        this.lights3d.setDirectional({\r
            color: 0xffe6b0,\r
            intensity: 0.9,\r
            direction: [ -0.4, -1, -0.4 ],\r
            enabled: true\r
        });\r
        this.movingLight = this.lights3d.addPoint({\r
            position: [ 0, 1.5, 2.0 ],\r
            color: 0xff80c0,\r
            intensity: 1.4,\r
            range: 5\r
        });\r
\r
        this.litCube = this.add3D.cube({\r
            texture: gridTex,\r
            material: 'lit',\r
            x: -1.4, y: 0, z: 0, scale: 1.2\r
        });\r
        this.unlitCube = this.add3D.cube({\r
            texture: gridTex,\r
            material: 'unlit',\r
            x: 1.4, y: 0, z: 0, scale: 1.2\r
        });\r
\r
        //  Tiny labels: just dim coloured planes underneath the cubes.\r
        this.add3D.cube({ material: 'unlit', color: [ 0.4, 0.7, 1, 1 ],\r
            x: -1.4, y: -1.0, z: 0, scaleX: 1.2, scaleY: 0.04, scaleZ: 0.6 });\r
        this.add3D.cube({ material: 'unlit', color: [ 1.0, 0.6, 0.4, 1 ],\r
            x: 1.4, y: -1.0, z: 0, scaleX: 1.2, scaleY: 0.04, scaleZ: 0.6 });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.litCube.rotation.y += dt * 0.6;\r
        this.unlitCube.rotation.y += dt * 0.6;\r
\r
        const t = time / 1000;\r
        this.movingLight.setPosition(Math.cos(t) * 2.0, 1.2, Math.sin(t) * 2.0);\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'Left:  add3D.cube({ material: "lit",   texture: "grid" })',\r
                'Right: add3D.cube({ material: "unlit", texture: "grid" })',\r
                'A pink point light orbits in front; only the left cube reacts to it.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
