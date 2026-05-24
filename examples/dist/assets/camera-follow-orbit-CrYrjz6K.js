const r=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  A small puck moves around a track. Press [F] to follow it from a fixed\r
//  offset, [O] to orbit it. The follow / orbit helpers cache the target so\r
//  you can swap them at runtime without recreating the camera.\r
export default class CameraFollowOrbitScene extends Phaser.Scene\r
{\r
    constructor () { super({ key: 'camera-follow-orbit' }); }\r
\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        this.lights3d.preset('studio');\r
\r
        this.add3D.plane({\r
            color: [ 0.10, 0.12, 0.20, 1 ],\r
            x: 0, y: -0.05, z: 0,\r
            scaleX: 12, scaleY: 1, scaleZ: 12\r
        });\r
\r
        this.puck = this.add3D.cube({\r
            material: 'lit',\r
            color: [ 1.0, 0.5, 0.2, 1 ],\r
            shading: 'flat',\r
            x: 0, y: 0.4, z: 0,\r
            scale: 0.6\r
        });\r
\r
        for (let i = 0; i < 8; i++)\r
        {\r
            const a = i / 8 * Math.PI * 2;\r
            this.add3D.cube({\r
                material: 'lit',\r
                color: [ 0.4, 0.5, 0.7, 1 ],\r
                x: Math.cos(a) * 4.5,\r
                y: 0.3,\r
                z: Math.sin(a) * 4.5,\r
                scale: 0.5\r
            });\r
        }\r
\r
        this.mode = 'orbit';\r
        camera.orbit(this.puck, { distance: 7, yaw: 0.7, pitch: 0.5 });\r
\r
        this.input.keyboard.on('keydown-F', () =>\r
        {\r
            this.mode = 'follow';\r
            camera.follow(this.puck, { offset: [ 0, 2.4, 6 ], lookAtOffset: [ 0, 0.5, 0 ] });\r
        });\r
        this.input.keyboard.on('keydown-O', () =>\r
        {\r
            this.mode = 'orbit';\r
            camera.orbit(this.puck, { distance: 7, yaw: 0.7, pitch: 0.5 });\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const t = time / 1000;\r
        this.puck.position.set(\r
            Math.cos(t * 0.7) * 3,\r
            0.4 + 0.15 * Math.sin(t * 1.3),\r
            Math.sin(t * 0.7) * 3\r
        );\r
        this.puck.rotation.y += delta / 1000 * 1.4;\r
\r
        if (this.mode === 'orbit')\r
        {\r
            //  Keep the orbit yaw moving so the helper visibly drives the\r
            //  camera around the puck rather than only tracking it.\r
            this.cameras3d.main._orbitYaw = t * 0.3;\r
            this.cameras3d.main._dirty = true;\r
        }\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'this.cameras3d.main.follow(target, { offset })  /  .orbit(target, { distance, yaw, pitch })',\r
                \`Mode: \${this.mode}    [F] follow    [O] orbit\`,\r
                'Puck position is animated; camera helper handles the look-at.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{r as default};
