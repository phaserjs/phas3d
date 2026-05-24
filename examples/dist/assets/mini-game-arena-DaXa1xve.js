const r=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeFloorCanvas, makeCheckerCanvas, makeGlowCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Tiny tap-to-target arena. Click anywhere on the floor and the player\r
//  cube moves there at constant speed. Pickups (additive billboards) get\r
//  collected when the player overlaps them. Combines: camera helpers,\r
//  picking, blob shadows, billboards, lit + unlit + emissive, fog.\r
export default class MiniGameArenaScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex  = registerCanvasTexture(this, 'arena-floor',  makeFloorCanvas());\r
        const crateTex  = registerCanvasTexture(this, 'arena-crate',  makeCheckerCanvas(128, 16, '#ad7339', '#5b3a1a'));\r
        const pickupTex = registerCanvasTexture(this, 'arena-pickup', makeGlowCanvas(128));\r
        this._pickupTex = pickupTex;\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.setFog(0x080a18, 8, 22);\r
        this.lights3d.preset('moody');\r
        this.lights3d.addPoint({\r
            color: 0xff8855, intensity: 1.6, range: 7,\r
            position: [ 0, 1.5, 0 ]\r
        });\r
\r
        //  Floor + arena walls.\r
        this.floor = this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: 18, scaleY: 1, scaleZ: 18\r
        });\r
        for (let i = 0; i < 4; i++)\r
        {\r
            const a = i * Math.PI / 2;\r
            this.add3D.cube({\r
                texture: crateTex, material: 'lit',\r
                x: Math.cos(a) * 8, y: 0.5, z: Math.sin(a) * 8,\r
                scaleX: i % 2 ? 1.6 : 14, scaleY: 1, scaleZ: i % 2 ? 14 : 1.6\r
            });\r
        }\r
\r
        //  Player.\r
        this.player = this.add3D.cube({\r
            material: 'lit', color: [ 0.4, 0.85, 0.95, 1 ],\r
            x: 0, y: 0.5, z: 0, scale: 0.7,\r
            shading: 'flat', emissive: [ 0.05, 0.2, 0.3 ]\r
        });\r
        this.add3D.blobShadow(this.player, { y: 0.02, radius: 0.8, alpha: 0.55 });\r
\r
        //  Pickups.\r
        this.pickups = [];\r
        this.spawnPickups(6);\r
\r
        camera.follow(this.player, { offset: [ 0, 6, 8 ], lookAtOffset: [ 0, 0.5, 0 ] });\r
\r
        this.target = { x: 0, z: 0 };\r
        this.input.on('pointerdown', (p) =>\r
        {\r
            const ray = this.cameras3d.main.getRay(p.x, p.y, this.scale.width, this.scale.height);\r
            //  Ray vs ground plane (y=0). t = -origin.y / direction.y.\r
            if (Math.abs(ray.direction.y) < 1e-4) { return; }\r
            const t = -ray.origin.y / ray.direction.y;\r
            if (t < 0) { return; }\r
            this.target.x = ray.origin.x + ray.direction.x * t;\r
            this.target.z = ray.origin.z + ray.direction.z * t;\r
        });\r
\r
        this.score = 0;\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    spawnPickups (count)\r
    {\r
        for (let i = 0; i < count; i++)\r
        {\r
            const a = Math.random() * Math.PI * 2;\r
            const r = 1.5 + Math.random() * 5;\r
            const billboard = this.add3D.billboard({\r
                texture: this._pickupTex,\r
                material: 'unlit',\r
                transparent: true,\r
                blendMode: 'additive',\r
                depthWrite: false,\r
                emissive: [ 1, 0.85, 0.3 ], emissiveIntensity: 1.2,\r
                color: [ 1, 1, 1, 1 ],\r
                x: Math.cos(a) * r, y: 0.6, z: Math.sin(a) * r,\r
                scaleX: 0.9, scaleY: 0.9, scaleZ: 0.9\r
            });\r
            this.pickups.push(billboard);\r
        }\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
\r
        //  Move player towards target.\r
        const dx = this.target.x - this.player.position.x;\r
        const dz = this.target.z - this.player.position.z;\r
        const dist = Math.sqrt(dx * dx + dz * dz);\r
        if (dist > 0.05)\r
        {\r
            const speed = 4;\r
            const step = Math.min(dist, speed * dt);\r
            this.player.position.x += (dx / dist) * step;\r
            this.player.position.z += (dz / dist) * step;\r
            this.player.rotation.y = Math.atan2(dx, dz);\r
        }\r
\r
        //  Bob and spin pickups, harvest overlapping ones.\r
        const t = time / 1000;\r
        this.pickups = this.pickups.filter((pk) =>\r
        {\r
            pk.position.y = 0.6 + 0.15 * Math.sin(t * 3 + pk.position.x);\r
\r
            const ddx = this.player.position.x - pk.position.x;\r
            const ddz = this.player.position.z - pk.position.z;\r
            if (ddx * ddx + ddz * ddz < 0.6)\r
            {\r
                pk.destroy();\r
                this.score++;\r
                if (this.pickups.length <= 1) { this.spawnPickups(6); }\r
                return false;\r
            }\r
            return true;\r
        });\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'Click anywhere on the floor to move · pickups grant points.',\r
                \`score = \${this.score}    pickups left = \${this.pickups.length}\`,\r
                'camera.follow(player) · raycast on ground plane · billboard pickups · blob shadow.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{r as default};
