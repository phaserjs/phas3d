const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Smallest viable WEBGL3D scene: configure a perspective camera, register\r
//  the studio light preset, drop a single cube and rotate it. Every other\r
//  example in the gallery layers more features on top of this skeleton.\r
export default class HelloCubeScene extends Phaser.Scene\r
{\r
    constructor () { super({ key: 'hello-cube' }); }\r
\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 1.6, 1.4, 3.2 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.preset('studio');\r
\r
        this.cube = this.add3D.cube({\r
            material: 'lit',\r
            color: [ 0.92, 0.55, 0.3, 1 ],\r
            scale: 1.2,\r
            shading: 'flat'\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.cube.rotation.x += dt * 0.6;\r
        this.cube.rotation.y += dt * 0.9;\r
\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            setHud(this, [\r
                'Phaser.WEBGL3D · Hello Cube',\r
                'lights3d.preset("studio") + add3D.cube({ material: "lit", color: [...] })',\r
                \`meshesDrawn = \${stats.meshesDrawn}, drawCalls = \${stats.drawCalls}\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
