import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  A small puck moves around a track. Press [F] to follow it from a fixed
//  offset, [O] to orbit it. The follow / orbit helpers cache the target so
//  you can swap them at runtime without recreating the camera.
export default class CameraFollowOrbitScene extends Phaser.Scene
{
    constructor () { super({ key: 'camera-follow-orbit' }); }

    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        this.lights3d.preset('studio');

        this.add3D.plane({
            color: [ 0.10, 0.12, 0.20, 1 ],
            x: 0, y: -0.05, z: 0,
            scaleX: 12, scaleY: 1, scaleZ: 12
        });

        this.puck = this.add3D.cube({
            material: 'lit',
            color: [ 1.0, 0.5, 0.2, 1 ],
            shading: 'flat',
            x: 0, y: 0.4, z: 0,
            scale: 0.6
        });

        for (let i = 0; i < 8; i++)
        {
            const a = i / 8 * Math.PI * 2;
            this.add3D.cube({
                material: 'lit',
                color: [ 0.4, 0.5, 0.7, 1 ],
                x: Math.cos(a) * 4.5,
                y: 0.3,
                z: Math.sin(a) * 4.5,
                scale: 0.5
            });
        }

        this.mode = 'orbit';
        camera.orbit(this.puck, { distance: 7, yaw: 0.7, pitch: 0.5 });

        this.input.keyboard.on('keydown-F', () =>
        {
            this.mode = 'follow';
            camera.follow(this.puck, { offset: [ 0, 2.4, 6 ], lookAtOffset: [ 0, 0.5, 0 ] });
        });
        this.input.keyboard.on('keydown-O', () =>
        {
            this.mode = 'orbit';
            camera.orbit(this.puck, { distance: 7, yaw: 0.7, pitch: 0.5 });
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const t = time / 1000;
        this.puck.position.set(
            Math.cos(t * 0.7) * 3,
            0.4 + 0.15 * Math.sin(t * 1.3),
            Math.sin(t * 0.7) * 3
        );
        this.puck.rotation.y += delta / 1000 * 1.4;

        if (this.mode === 'orbit')
        {
            //  Keep the orbit yaw moving so the helper visibly drives the
            //  camera around the puck rather than only tracking it.
            this.cameras3d.main._orbitYaw = t * 0.3;
            this.cameras3d.main._dirty = true;
        }

        if (this.hudTick(delta))
        {
            setHud(this, [
                'this.cameras3d.main.follow(target, { offset })  /  .orbit(target, { distance, yaw, pitch })',
                `Mode: ${this.mode}    [F] follow    [O] orbit`,
                'Puck position is animated; camera helper handles the look-at.'
            ], 'ok');
        }
    }
}
