const r=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  WASD strafes, mouse drag rotates. Walls are random crates around a\r
//  rectangular arena, so the camera helper actually has something to bump\r
//  into. The example is collision-free; for real gameplay couple this with\r
//  rapier3d.\r
export default class CameraFirstPersonScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'fp-floor', makeCheckerCanvas(128, 16, '#26303b', '#43525e'));\r
        const wallTex  = registerCanvasTexture(this, 'fp-wall',  makeCheckerCanvas(128, 16, '#a05d3c', '#5b3322'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(75, this.scale.width / this.scale.height, 0.1, 200);\r
        this.lights3d.preset('moody');\r
        this.lights3d.addPoint({\r
            color: 0xffe0a0, intensity: 1.4, range: 12,\r
            position: [ 0, 1.8, 0 ]\r
        });\r
        camera.setFog(0x06070d, 8, 28);\r
\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: 24, scaleY: 1, scaleZ: 24\r
        });\r
\r
        for (let i = 0; i < 24; i++)\r
        {\r
            const a = (i / 24) * Math.PI * 2;\r
            const r = 8;\r
            this.add3D.cube({\r
                texture: wallTex, material: 'lit',\r
                x: Math.cos(a) * r, y: 0.8, z: Math.sin(a) * r,\r
                scaleX: 0.7, scaleY: 1.6, scaleZ: 0.7\r
            });\r
        }\r
        for (let i = 0; i < 8; i++)\r
        {\r
            const a = (i / 8) * Math.PI * 2 + 0.3;\r
            this.add3D.cube({\r
                texture: wallTex, material: 'lit',\r
                x: Math.cos(a) * 3, y: 0.4, z: Math.sin(a) * 3,\r
                scale: 0.8\r
            });\r
        }\r
\r
        this.yaw = 0;\r
        this.pitch = -0.05;\r
        this.position = { x: 0, y: 1.5, z: 6 };\r
        camera.firstPerson(this.position, this.yaw, this.pitch);\r
\r
        this.keys = this.input.keyboard.addKeys('W,S,A,D,SHIFT');\r
\r
        //  FPS-style mouse capture: click the canvas to grab the pointer\r
        //  (cursor disappears, mouse motion drives yaw/pitch via the\r
        //  Pointer Lock API). The browser handles ESC to release it; we\r
        //  just listen for \`POINTER_LOCK_CHANGE\` to refresh the HUD hint.\r
        this.input.on('pointerdown', () =>\r
        {\r
            if (!this.input.mouse.locked) { this.input.mouse.requestPointerLock(); }\r
        });\r
        this.input.on('pointermove', (p) =>\r
        {\r
            if (!this.input.mouse.locked) { return; }\r
            //  yaw \`+=\` movementX so dragging the mouse right rotates the\r
            //  camera right (firstPerson uses \`+sin(yaw)\` on the X axis).\r
            //  pitch is non-inverted: dragging down looks down.\r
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
        //  Camera3D.firstPerson maps yaw to forward = (sin(yaw), 0, -cos(yaw)),\r
        //  so right = forward × up = (cos(yaw), 0, sin(yaw)). W/S add /\r
        //  subtract \`forward\`, A/D add / subtract \`right\`.\r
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
        this.cameras3d.main.firstPerson(this.position, this.yaw, this.pitch);\r
\r
        if (this.hudTick(delta))\r
        {\r
            const lockHint = this.input.mouse.locked\r
                ? 'mouse captured · press ESC to release'\r
                : 'click canvas to capture mouse';\r
            setHud(this, [\r
                \`WASD strafe · \${lockHint} · SHIFT sprint\`,\r
                \`position = (\${this.position.x.toFixed(1)}, \${this.position.y.toFixed(1)}, \${this.position.z.toFixed(1)})\`,\r
                \`yaw=\${this.yaw.toFixed(2)}rad  pitch=\${this.pitch.toFixed(2)}rad\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{r as default};
