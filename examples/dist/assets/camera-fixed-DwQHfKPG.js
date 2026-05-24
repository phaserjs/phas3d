const n=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Three vantage points cycled with the [1] [2] [3] keys. The camera\r
//  helper \`camera.fixed(position, target)\` is the simplest control mode:\r
//  the position is set once and the camera does not track anything.\r
const VIEWS = [\r
    { name: 'isometric',  position: [ 6, 6, 6 ], target: [ 0, 0.5, 0 ] },\r
    { name: 'low-front',  position: [ 0, 0.6, 7.5 ], target: [ 0, 0.6, 0 ] },\r
    { name: 'top-down',   position: [ 0, 9, 0.001 ], target: [ 0, 0, 0 ] }\r
];\r
\r
export default class CameraFixedScene extends Phaser.Scene\r
{\r
    constructor () { super({ key: 'camera-fixed' }); }\r
\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        this.lights3d.preset('studio');\r
\r
        this.add3D.plane({\r
            color: [ 0.18, 0.18, 0.27, 1 ],\r
            x: 0, y: -0.5, z: 0,\r
            scaleX: 14, scaleY: 1, scaleZ: 14\r
        });\r
\r
        this.cubes = [];\r
        for (let i = 0; i < 5; i++)\r
        {\r
            const t = i / 4;\r
            const c = this.add3D.cube({\r
                material: 'lit',\r
                color: [ 0.85 - 0.2 * t, 0.4 + 0.4 * t, 0.9 - 0.2 * t, 1 ],\r
                x: -3 + i * 1.5, y: 0.1, z: 0, scale: 0.8 + 0.05 * i\r
            });\r
            this.cubes.push(c);\r
        }\r
\r
        this.viewIndex = 0;\r
        this.applyView();\r
\r
        this.input.keyboard.on('keydown-ONE',  () => { this.viewIndex = 0; this.applyView(); });\r
        this.input.keyboard.on('keydown-TWO',  () => { this.viewIndex = 1; this.applyView(); });\r
        this.input.keyboard.on('keydown-THREE', () => { this.viewIndex = 2; this.applyView(); });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    applyView ()\r
    {\r
        const v = VIEWS[this.viewIndex];\r
        this.cameras3d.main.fixed(v.position, v.target);\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.cubes.forEach((c, i) => { c.rotation.y += dt * (0.4 + i * 0.07); });\r
\r
        if (this.hudTick(delta))\r
        {\r
            const v = VIEWS[this.viewIndex];\r
            setHud(this, [\r
                'this.cameras3d.main.fixed(position, target)',\r
                \`[1] [2] [3] cycle viewpoints — current: "\${v.name}"\`,\r
                \`position = [\${v.position.join(', ')}]  target = [\${v.target.join(', ')}]\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{n as default};
