const r=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Two trackers stalk a moving target. The yellow one uses\r
//  \`Object3D#lookAt(target, true)\` (yaw only, like a turret on a flat\r
//  base); the cyan one uses the full version so it pitches as well.\r
export default class LookAtTrackerScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 4, 6 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        this.add3D.plane({ color: [ 0.1, 0.12, 0.2, 1 ], scaleX: 14, scaleY: 1, scaleZ: 14 });\r
\r
        //  Trackers: tall cubes whose +Z axis aims at the target.\r
        this.yawTracker = this.add3D.cube({\r
            material: 'lit', color: [ 1, 0.85, 0.3, 1 ],\r
            x: -2.5, y: 0.5, z: -1, scaleX: 0.3, scaleY: 0.3, scaleZ: 1.5\r
        });\r
        this.fullTracker = this.add3D.cube({\r
            material: 'lit', color: [ 0.3, 0.8, 1, 1 ],\r
            x:  2.5, y: 0.5, z: -1, scaleX: 0.3, scaleY: 0.3, scaleZ: 1.5\r
        });\r
\r
        //  Target.\r
        this.target = this.add3D.cube({\r
            material: 'lit', color: [ 1, 0.4, 0.5, 1 ],\r
            shading: 'flat',\r
            scale: 0.5\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const t = time / 1000;\r
        this.target.position.set(\r
            Math.cos(t * 0.7) * 2.5,\r
            0.6 + Math.sin(t * 1.3) * 0.8,\r
            Math.sin(t * 0.7) * 2.5\r
        );\r
\r
        this.yawTracker.lookAt(this.target, true);\r
        this.fullTracker.lookAt(this.target, false);\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'this.yellowTracker.lookAt(target, true)  // yaw only — keeps base flat',\r
                'this.cyanTracker.lookAt(target, false)   // full rotation — pitches up/down',\r
                'Target wanders on a Lissajous path; both trackers reorient every frame.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{r as default};
