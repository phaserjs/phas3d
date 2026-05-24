const r=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeFloorCanvas, makeGlowCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Three crates bob over a plane: each one gets a \`blobShadow\` that\r
//  follows its X/Z translation. A floating pickup uses \`billboard\` so its\r
//  glow always faces the camera regardless of camera mode.\r
export default class BlobShadowsBillboardsScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex  = registerCanvasTexture(this, 'floor-bs',  makeFloorCanvas());\r
        const pickupTex = registerCanvasTexture(this, 'pickup-bs', makeGlowCanvas(128));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 3, 6 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        this.add3D.plane({\r
            texture: floorTex, x: 0, y: 0, z: 0,\r
            scaleX: 14, scaleY: 1, scaleZ: 14\r
        });\r
\r
        this.crates = [];\r
        for (let i = 0; i < 3; i++)\r
        {\r
            const cube = this.add3D.cube({\r
                material: 'lit', color: [ 0.7, 0.55, 0.4, 1 ],\r
                x: -3 + i * 3, y: 0.6, z: 0, scale: 0.7\r
            });\r
            this.crates.push(cube);\r
            this.add3D.blobShadow(cube, { y: 0.02, radius: 0.7, alpha: 0.55 });\r
        }\r
\r
        this.pickup = this.add3D.billboard({\r
            texture: pickupTex,\r
            material: 'unlit',\r
            transparent: true,\r
            blendMode: 'additive',\r
            depthWrite: false,\r
            color: [ 1, 1, 1, 1 ],\r
            x: 0, y: 1.6, z: 0,\r
            scaleX: 1.4, scaleY: 1.4, scaleZ: 1.0,\r
            emissive: [ 1, 0.85, 0.3 ],\r
            emissiveIntensity: 1\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const t = time / 1000;\r
        this.crates.forEach((c, i) =>\r
        {\r
            c.position.x = -3 + i * 3 + Math.sin(t + i) * 0.6;\r
            c.position.y = 0.6 + Math.abs(Math.sin(t * 1.5 + i)) * 0.5;\r
            c.position.z = Math.cos(t * 0.7 + i) * 0.6;\r
            c.rotation.y += delta / 1000 * 0.8;\r
        });\r
\r
        this.pickup.position.y = 1.6 + 0.15 * Math.sin(t * 2);\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'add3D.blobShadow(target, { y, size, alpha }) — circular shadow that tracks target.x/z',\r
                'add3D.billboard({ texture, transparent, blendMode: "additive" })',\r
                'The pickup emissive glows on top of the additive blend; the crate shadows keep grounding it.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{r as default};
