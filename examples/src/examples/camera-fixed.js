import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Three vantage points cycled with the [1] [2] [3] keys. The camera
//  helper `camera.fixed(position, target)` is the simplest control mode:
//  the position is set once and the camera does not track anything.
const VIEWS = [
    { name: 'isometric',  position: [ 6, 6, 6 ], target: [ 0, 0.5, 0 ] },
    { name: 'low-front',  position: [ 0, 0.6, 7.5 ], target: [ 0, 0.6, 0 ] },
    { name: 'top-down',   position: [ 0, 9, 0.001 ], target: [ 0, 0, 0 ] }
];

export default class CameraFixedScene extends Phaser.Scene
{
    constructor () { super({ key: 'camera-fixed' }); }

    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        this.lights3d.preset('studio');

        this.add3D.plane({
            color: [ 0.18, 0.18, 0.27, 1 ],
            x: 0, y: -0.5, z: 0,
            scaleX: 14, scaleY: 1, scaleZ: 14
        });

        this.cubes = [];
        for (let i = 0; i < 5; i++)
        {
            const t = i / 4;
            const c = this.add3D.cube({
                material: 'lit',
                color: [ 0.85 - 0.2 * t, 0.4 + 0.4 * t, 0.9 - 0.2 * t, 1 ],
                x: -3 + i * 1.5, y: 0.1, z: 0, scale: 0.8 + 0.05 * i
            });
            this.cubes.push(c);
        }

        this.viewIndex = 0;
        this.applyView();

        this.input.keyboard.on('keydown-ONE',  () => { this.viewIndex = 0; this.applyView(); });
        this.input.keyboard.on('keydown-TWO',  () => { this.viewIndex = 1; this.applyView(); });
        this.input.keyboard.on('keydown-THREE', () => { this.viewIndex = 2; this.applyView(); });

        this.hudTick = makeHudThrottle();
    }

    applyView ()
    {
        const v = VIEWS[this.viewIndex];
        this.cameras3d.main.fixed(v.position, v.target);
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.cubes.forEach((c, i) => { c.rotation.y += dt * (0.4 + i * 0.07); });

        if (this.hudTick(delta))
        {
            const v = VIEWS[this.viewIndex];
            setHud(this, [
                'this.cameras3d.main.fixed(position, target)',
                `[1] [2] [3] cycle viewpoints — current: "${v.name}"`,
                `position = [${v.position.join(', ')}]  target = [${v.target.join(', ')}]`
            ], 'ok');
        }
    }
}
