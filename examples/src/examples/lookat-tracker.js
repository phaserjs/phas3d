import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Two trackers stalk a moving target. The yellow one uses
//  `Object3D#lookAt(target, true)` (yaw only, like a turret on a flat
//  base); the cyan one uses the full version so it pitches as well.
export default class LookAtTrackerScene extends Phaser.Scene
{
    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 4, 6 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');

        this.add3D.plane({ color: [ 0.1, 0.12, 0.2, 1 ], scaleX: 14, scaleY: 1, scaleZ: 14 });

        //  Trackers: tall cubes whose +Z axis aims at the target.
        this.yawTracker = this.add3D.cube({
            material: 'lit', color: [ 1, 0.85, 0.3, 1 ],
            x: -2.5, y: 0.5, z: -1, scaleX: 0.3, scaleY: 0.3, scaleZ: 1.5
        });
        this.fullTracker = this.add3D.cube({
            material: 'lit', color: [ 0.3, 0.8, 1, 1 ],
            x:  2.5, y: 0.5, z: -1, scaleX: 0.3, scaleY: 0.3, scaleZ: 1.5
        });

        //  Target.
        this.target = this.add3D.cube({
            material: 'lit', color: [ 1, 0.4, 0.5, 1 ],
            shading: 'flat',
            scale: 0.5
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const t = time / 1000;
        this.target.position.set(
            Math.cos(t * 0.7) * 2.5,
            0.6 + Math.sin(t * 1.3) * 0.8,
            Math.sin(t * 0.7) * 2.5
        );

        this.yawTracker.lookAt(this.target, true);
        this.fullTracker.lookAt(this.target, false);

        if (this.hudTick(delta))
        {
            setHud(this, [
                'this.yellowTracker.lookAt(target, true)  // yaw only — keeps base flat',
                'this.cyanTracker.lookAt(target, false)   // full rotation — pitches up/down',
                'Target wanders on a Lissajous path; both trackers reorient every frame.'
            ], 'ok');
        }
    }
}
