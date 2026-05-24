import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  First-person camera + a single spot light pinned to the camera's
//  forward axis. The result is the classic horror flashlight: the cone
//  reveals just the part of the scene the player is aiming at.
//
//  Controls: WASD strafes, mouse drag aims, [SPACE] tightens the cone.
export default class SpotFlashlightScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'flash-floor', makeCheckerCanvas(128, 16, '#1a1d28', '#262a38'));
        const wallTex  = registerCanvasTexture(this, 'flash-wall',  makeCheckerCanvas(128, 16, '#3b2718', '#5e4126'));

        const camera = this.cameras3d.main;
        camera.setPerspective(75, this.scale.width / this.scale.height, 0.1, 200);

        //  Pitch black ambient + no directional. The flashlight is the
        //  only thing illuminating the scene; everything else fades into
        //  the camera fog at distance.
        this.lights3d.setAmbient({ color: 0x05060c, intensity: 1, enabled: true });
        this.lights3d.setDirectional({ enabled: false, intensity: 0 });
        camera.setFog(0x05060c, 4, 16);

        //  Floor + a forest of pillars so the cone has plenty of edges to
        //  rake across.
        this.add3D.plane({
            texture: floorTex,
            scaleX: 36, scaleY: 1, scaleZ: 36
        });

        for (let i = 0; i < 36; i++)
        {
            const a = Math.random() * Math.PI * 2;
            const r = 2 + Math.random() * 12;
            this.add3D.cube({
                texture: wallTex, material: 'lit',
                shading: 'smooth',
                x: Math.cos(a) * r, y: 0.9, z: Math.sin(a) * r,
                scaleX: 0.7, scaleY: 1.8, scaleZ: 0.7
            });
        }

        //  Two crates near the spawn so the player has something to aim at
        //  immediately.
        this.add3D.cube({
            texture: wallTex, material: 'lit', shading: 'smooth',
            x: 0, y: 0.5, z: -3, scale: 1.0
        });
        this.add3D.cube({
            texture: wallTex, material: 'lit', shading: 'smooth',
            x: 1.6, y: 0.5, z: -2.4, scale: 0.8
        });

        //  The flashlight. Tighter cone than the docs default so the beam
        //  feels focused rather than a soft area light.
        this.flashlight = this.lights3d.addSpot({
            color: 0xfff1c4,
            intensity: 5,
            range: 18,
            innerCone: Math.PI / 16,    // ~11°
            outerCone: Math.PI / 9      // ~20°
        });

        this.yaw = 0;
        this.pitch = 0;
        this.position = { x: 0, y: 1.5, z: 6 };
        camera.firstPerson(this.position, this.yaw, this.pitch);

        this.keys = this.input.keyboard.addKeys('W,S,A,D,SHIFT,SPACE');

        //  FPS-style mouse capture: click to lock, ESC (browser default)
        //  to release. Movement deltas come straight from the Pointer
        //  Lock API while locked.
        this.input.on('pointerdown', () =>
        {
            if (!this.input.mouse.locked) { this.input.mouse.requestPointerLock(); }
        });
        this.input.on('pointermove', (p) =>
        {
            if (!this.input.mouse.locked) { return; }
            //  yaw `+=` movementX so dragging the mouse right rotates the
            //  camera right (matches the standard FPS convention).
            this.yaw   += p.movementX * 0.003;
            this.pitch  = Phaser.Math.Clamp(this.pitch - p.movementY * 0.003, -1.2, 1.2);
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        const speed = (this.keys.SHIFT.isDown ? 6 : 3) * dt;

        //  Forward / right basis for the current yaw. firstPerson camera
        //  uses forward = (sin(yaw), 0, -cos(yaw)), so right = (cos(yaw),
        //  0, sin(yaw)). W/S add or subtract forward; A/D, right.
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

        const camera = this.cameras3d.main;
        camera.firstPerson(this.position, this.yaw, this.pitch);

        //  Pin the flashlight to the camera. Position at the head; direction
        //  is the camera's forward vector. firstPerson maps yaw / pitch to
        //  forward = (sin(yaw)*cos(pitch), sin(pitch), -cos(yaw)*cos(pitch))
        //  — same maths used by the WASD basis above.
        const cp = Math.cos(this.pitch);
        const fwdX =  Math.sin(this.yaw) * cp;
        const fwdY =  Math.sin(this.pitch);
        const fwdZ = -Math.cos(this.yaw) * cp;
        this.flashlight.setPosition(this.position.x, this.position.y, this.position.z);
        this.flashlight.setDirection(fwdX, fwdY, fwdZ);

        //  Hold SPACE to focus the beam (tighter cone, brighter centre).
        if (this.keys.SPACE.isDown)
        {
            this.flashlight.setCone(Math.PI / 32, Math.PI / 16);
            this.flashlight.intensity = 8;
        }
        else
        {
            this.flashlight.setCone(Math.PI / 16, Math.PI / 9);
            this.flashlight.intensity = 5;
        }

        if (this.hudTick(delta))
        {
            const lockHint = this.input.mouse.locked
                ? 'mouse captured · ESC to release'
                : 'click canvas to capture mouse';
            setHud(this, [
                `WASD walk · ${lockHint} · SHIFT sprint · SPACE focus beam`,
                `flashlight pos = (${this.position.x.toFixed(1)}, ${this.position.y.toFixed(1)}, ${this.position.z.toFixed(1)})`,
                `inner=${this.flashlight.innerCone.toFixed(3)}rad  outer=${this.flashlight.outerCone.toFixed(3)}rad  intensity=${this.flashlight.intensity.toFixed(1)}`,
                'Single SpotLight3D pinned to the camera transform.'
            ], 'ok');
        }
    }
}
