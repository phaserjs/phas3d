const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  First-person camera + a single spot light pinned to the camera's\r
//  forward axis. The result is the classic horror flashlight: the cone\r
//  reveals just the part of the scene the player is aiming at.\r
//\r
//  Controls: WASD strafes, mouse drag aims, [SPACE] tightens the cone.\r
export default class SpotFlashlightScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'flash-floor', makeCheckerCanvas(128, 16, '#1a1d28', '#262a38'));\r
        const wallTex  = registerCanvasTexture(this, 'flash-wall',  makeCheckerCanvas(128, 16, '#3b2718', '#5e4126'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(75, this.scale.width / this.scale.height, 0.1, 200);\r
\r
        //  Pitch black ambient + no directional. The flashlight is the\r
        //  only thing illuminating the scene; everything else fades into\r
        //  the camera fog at distance.\r
        this.lights3d.setAmbient({ color: 0x05060c, intensity: 1, enabled: true });\r
        this.lights3d.setDirectional({ enabled: false, intensity: 0 });\r
        camera.setFog(0x05060c, 4, 16);\r
\r
        //  Floor + a forest of pillars so the cone has plenty of edges to\r
        //  rake across.\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: 36, scaleY: 1, scaleZ: 36\r
        });\r
\r
        for (let i = 0; i < 36; i++)\r
        {\r
            const a = Math.random() * Math.PI * 2;\r
            const r = 2 + Math.random() * 12;\r
            this.add3D.cube({\r
                texture: wallTex, material: 'lit',\r
                shading: 'smooth',\r
                x: Math.cos(a) * r, y: 0.9, z: Math.sin(a) * r,\r
                scaleX: 0.7, scaleY: 1.8, scaleZ: 0.7\r
            });\r
        }\r
\r
        //  Two crates near the spawn so the player has something to aim at\r
        //  immediately.\r
        this.add3D.cube({\r
            texture: wallTex, material: 'lit', shading: 'smooth',\r
            x: 0, y: 0.5, z: -3, scale: 1.0\r
        });\r
        this.add3D.cube({\r
            texture: wallTex, material: 'lit', shading: 'smooth',\r
            x: 1.6, y: 0.5, z: -2.4, scale: 0.8\r
        });\r
\r
        //  The flashlight. Tighter cone than the docs default so the beam\r
        //  feels focused rather than a soft area light.\r
        this.flashlight = this.lights3d.addSpot({\r
            color: 0xfff1c4,\r
            intensity: 5,\r
            range: 18,\r
            innerCone: Math.PI / 16,    // ~11°\r
            outerCone: Math.PI / 9      // ~20°\r
        });\r
\r
        this.yaw = 0;\r
        this.pitch = 0;\r
        this.position = { x: 0, y: 1.5, z: 6 };\r
        camera.firstPerson(this.position, this.yaw, this.pitch);\r
\r
        this.keys = this.input.keyboard.addKeys('W,S,A,D,SHIFT,SPACE');\r
\r
        //  FPS-style mouse capture: click to lock, ESC (browser default)\r
        //  to release. Movement deltas come straight from the Pointer\r
        //  Lock API while locked.\r
        this.input.on('pointerdown', () =>\r
        {\r
            if (!this.input.mouse.locked) { this.input.mouse.requestPointerLock(); }\r
        });\r
        this.input.on('pointermove', (p) =>\r
        {\r
            if (!this.input.mouse.locked) { return; }\r
            //  yaw \`+=\` movementX so dragging the mouse right rotates the\r
            //  camera right (matches the standard FPS convention).\r
            this.yaw   += p.movementX * 0.003;\r
            this.pitch  = Phaser.Math.Clamp(this.pitch - p.movementY * 0.003, -1.2, 1.2);\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        const speed = (this.keys.SHIFT.isDown ? 6 : 3) * dt;\r
\r
        //  Forward / right basis for the current yaw. firstPerson camera\r
        //  uses forward = (sin(yaw), 0, -cos(yaw)), so right = (cos(yaw),\r
        //  0, sin(yaw)). W/S add or subtract forward; A/D, right.\r
        const cosY = Math.cos(this.yaw);\r
        const sinY = Math.sin(this.yaw);\r
        let fx = 0; let fz = 0;\r
        if (this.keys.W.isDown) { fx += sinY; fz -= cosY; }\r
        if (this.keys.S.isDown) { fx -= sinY; fz += cosY; }\r
        if (this.keys.A.isDown) { fx -= cosY; fz -= sinY; }\r
        if (this.keys.D.isDown) { fx += cosY; fz += sinY; }\r
\r
        const len = Math.sqrt(fx * fx + fz * fz);\r
        if (len > 0)\r
        {\r
            this.position.x += (fx / len) * speed;\r
            this.position.z += (fz / len) * speed;\r
        }\r
\r
        const camera = this.cameras3d.main;\r
        camera.firstPerson(this.position, this.yaw, this.pitch);\r
\r
        //  Pin the flashlight to the camera. Position at the head; direction\r
        //  is the camera's forward vector. firstPerson maps yaw / pitch to\r
        //  forward = (sin(yaw)*cos(pitch), sin(pitch), -cos(yaw)*cos(pitch))\r
        //  — same maths used by the WASD basis above.\r
        const cp = Math.cos(this.pitch);\r
        const fwdX =  Math.sin(this.yaw) * cp;\r
        const fwdY =  Math.sin(this.pitch);\r
        const fwdZ = -Math.cos(this.yaw) * cp;\r
        this.flashlight.setPosition(this.position.x, this.position.y, this.position.z);\r
        this.flashlight.setDirection(fwdX, fwdY, fwdZ);\r
\r
        //  Hold SPACE to focus the beam (tighter cone, brighter centre).\r
        if (this.keys.SPACE.isDown)\r
        {\r
            this.flashlight.setCone(Math.PI / 32, Math.PI / 16);\r
            this.flashlight.intensity = 8;\r
        }\r
        else\r
        {\r
            this.flashlight.setCone(Math.PI / 16, Math.PI / 9);\r
            this.flashlight.intensity = 5;\r
        }\r
\r
        if (this.hudTick(delta))\r
        {\r
            const lockHint = this.input.mouse.locked\r
                ? 'mouse captured · ESC to release'\r
                : 'click canvas to capture mouse';\r
            setHud(this, [\r
                \`WASD walk · \${lockHint} · SHIFT sprint · SPACE focus beam\`,\r
                \`flashlight pos = (\${this.position.x.toFixed(1)}, \${this.position.y.toFixed(1)}, \${this.position.z.toFixed(1)})\`,\r
                \`inner=\${this.flashlight.innerCone.toFixed(3)}rad  outer=\${this.flashlight.outerCone.toFixed(3)}rad  intensity=\${this.flashlight.intensity.toFixed(1)}\`,\r
                'Single SpotLight3D pinned to the camera transform.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
