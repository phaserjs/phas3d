import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Smallest viable WEBGL3D scene: configure a perspective camera, register
//  the studio light preset, drop a single cube and rotate it. Every other
//  example in the gallery layers more features on top of this skeleton.
export default class HelloCubeScene extends Phaser.Scene
{
    constructor () { super({ key: 'hello-cube' }); }

    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 1.6, 1.4, 3.2 ], [ 0, 0, 0 ]);

        this.lights3d.preset('studio');

        this.cube = this.add3D.cube({
            material: 'lit',
            color: [ 0.92, 0.55, 0.3, 1 ],
            scale: 1.2,
            shading: 'flat'
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.cube.rotation.x += dt * 0.6;
        this.cube.rotation.y += dt * 0.9;

        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            setHud(this, [
                'Phaser.WEBGL3D · Hello Cube',
                'lights3d.preset("studio") + add3D.cube({ material: "lit", color: [...] })',
                `meshesDrawn = ${stats.meshesDrawn}, drawCalls = ${stats.drawCalls}`
            ], 'ok');
        }
    }
}
