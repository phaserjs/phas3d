const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Solar-system style scene graph. Each child inherits its parent's\r
//  transform, so adjusting the moon offset doesn't affect the planet's\r
//  orbit; rotating the parent rotates everyone underneath.\r
export default class SceneGraphOrbitsScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 6, 10 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.setAmbient({ color: 0x222233, intensity: 0.7, enabled: true });\r
        this.lights3d.addPoint({\r
            position: [ 0, 0, 0 ],\r
            color: 0xffe066, intensity: 3.0, range: 14\r
        });\r
\r
        //  Sun: emissive, no lighting reaction.\r
        this.sun = this.add3D.cube({\r
            material: 'unlit',\r
            color: [ 1, 0.85, 0.3, 1 ],\r
            scale: 0.8\r
        });\r
\r
        //  Planet pivot (rotation only) → planet body + moon pivot → moon.\r
        //  The pivots are pure Object3Ds; only the planet root is in the\r
        //  display list, the moon comes along through the scene graph.\r
        this.planetPivot = this.add3D.existing(new Phaser.GameObjects3D.Object3D());\r
\r
        //  add3D.cube returns a node already attached to \`displayList3D\`.\r
        //  Reparenting it doesn't remove it from that list, so we drop it\r
        //  manually so the renderer doesn't walk it twice (once as a root,\r
        //  once via its new parent).\r
        this.planet = this.add3D.cube({\r
            material: 'lit',\r
            color: [ 0.4, 0.6, 1, 1 ],\r
            shading: 'smooth',\r
            scale: 0.5\r
        });\r
        this.add3D.remove(this.planet);\r
        this.planet.position.set(3.2, 0, 0);\r
        this.planetPivot.add(this.planet);\r
\r
        this.moonPivot = new Phaser.GameObjects3D.Object3D();\r
        this.planet.add(this.moonPivot);\r
\r
        this.moon = this.add3D.cube({\r
            material: 'lit',\r
            color: [ 0.85, 0.85, 0.85, 1 ],\r
            shading: 'flat',\r
            scale: 0.18\r
        });\r
        this.add3D.remove(this.moon);\r
        this.moon.position.set(1.0, 0, 0);\r
        this.moonPivot.add(this.moon);\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.sun.rotation.y += dt * 0.3;\r
        this.planetPivot.rotation.y += dt * 0.4;\r
        this.planet.rotation.y += dt * 1.2;\r
        this.moonPivot.rotation.y += dt * 2.8;\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'planetPivot ─ planet ─ moonPivot ─ moon',\r
                'Setting child.parent = parent threads the world matrix automatically.',\r
                'Sun is unlit + emissive-feel; planet & moon react to the central point light.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
