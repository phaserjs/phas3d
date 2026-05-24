import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  WASD strafes, mouse drag rotates. Walls are random crates around a
//  rectangular arena, so the camera helper actually has something to bump
//  into. The example is collision-free; for real gameplay couple this with
//  rapier3d.
export default class CameraFirstPersonScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'fp-floor', makeCheckerCanvas(128, 16, '#26303b', '#43525e'));
        const wallTex  = registerCanvasTexture(this, 'fp-wall',  makeCheckerCanvas(128, 16, '#a05d3c', '#5b3322'));

        const camera = this.cameras3d.main;
        camera.setPerspective(75, this.scale.width / this.scale.height, 0.1, 200);
        this.lights3d.preset('moody');
        this.lights3d.addPoint({
            color: 0xffe0a0, intensity: 1.4, range: 12,
            position: [ 0, 1.8, 0 ]
        });
        camera.setFog(0x06070d, 8, 28);

        this.add3D.plane({
            texture: floorTex,
            scaleX: 24, scaleY: 1, scaleZ: 24
        });

        for (let i = 0; i < 24; i++)
        {
            const a = (i / 24) * Math.PI * 2;
            const r = 8;
            this.add3D.cube({
                texture: wallTex, material: 'lit',
                x: Math.cos(a) * r, y: 0.8, z: Math.sin(a) * r,
                scaleX: 0.7, scaleY: 1.6, scaleZ: 0.7
            });
        }
        for (let i = 0; i < 8; i++)
        {
            const a = (i / 8) * Math.PI * 2 + 0.3;
            this.add3D.cube({
                texture: wallTex, material: 'lit',
                x: Math.cos(a) * 3, y: 0.4, z: Math.sin(a) * 3,
                scale: 0.8
            });
        }

        this.yaw = 0;
        this.pitch = -0.05;
        this.position = { x: 0, y: 1.5, z: 6 };
        camera.firstPerson(this.position, this.yaw, this.pitch);

        this.keys = this.input.keyboard.addKeys('W,S,A,D,SHIFT');

        //  FPS-style mouse capture: click the canvas to grab the pointer
        //  (cursor disappears, mouse motion drives yaw/pitch via the
        //  Pointer Lock API). The browser handles ESC to release it; we
        //  just listen for `POINTER_LOCK_CHANGE` to refresh the HUD hint.
        this.input.on('pointerdown', () =>
        {
            if (!this.input.mouse.locked) { this.input.mouse.requestPointerLock(); }
        });
        this.input.on('pointermove', (p) =>
        {
            if (!this.input.mouse.locked) { return; }
            //  yaw `+=` movementX so dragging the mouse right rotates the
            //  camera right (firstPerson uses `+sin(yaw)` on the X axis).
            //  pitch is non-inverted: dragging down looks down.
            this.yaw   += p.movementX * 0.003;
            this.pitch  = Phaser.Math.Clamp(this.pitch - p.movementY * 0.003, -1.2, 1.2);
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        const speed = (this.keys.SHIFT.isDown ? 6 : 3) * dt;

        //  Camera3D.firstPerson maps yaw to forward = (sin(yaw), 0, -cos(yaw)),
        //  so right = forward × up = (cos(yaw), 0, sin(yaw)). W/S add /
        //  subtract `forward`, A/D add / subtract `right`.
        const cosY = Math.cos(this.yaw);
        const sinY = Math.sin(this.yaw);
        let fx = 0; let fz = 0;
        if (this.keys.W.isDown) { fx += sinY; fz -= cosY; }
        if (this.keys.S.isDown) { fx -= sinY; fz += cosY; }
        if (this.keys.A.isDown) { fx -= cosY; fz -= sinY; }
        if (this.keys.D.isDown) { fx += cosY; fz += sinY; }

        const len = Math.sqrt(fx * fx + fz * fz);
        if (len > 0)
        {
            this.position.x += (fx / len) * speed;
            this.position.z += (fz / len) * speed;
        }

        this.cameras3d.main.firstPerson(this.position, this.yaw, this.pitch);

        if (this.hudTick(delta))
        {
            const lockHint = this.input.mouse.locked
                ? 'mouse captured · press ESC to release'
                : 'click canvas to capture mouse';
            setHud(this, [
                `WASD strafe · ${lockHint} · SHIFT sprint`,
                `position = (${this.position.x.toFixed(1)}, ${this.position.y.toFixed(1)}, ${this.position.z.toFixed(1)})`,
                `yaw=${this.yaw.toFixed(2)}rad  pitch=${this.pitch.toFixed(2)}rad`
            ], 'ok');
        }
    }
}
