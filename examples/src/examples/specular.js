import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Five cubes with growing shininess. Same diffuse colour, same lights,
//  only `Material#shininess` changes. A pair of point lights orbits so the
//  Blinn-Phong highlights skate around all five.
export default class SpecularScene extends Phaser.Scene
{
    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.0, 6.0 ], [ 0, 0, 0 ]);

        this.lights3d.setAmbient({ color: 0x111120, intensity: 0.6, enabled: true });
        this.lights3d.setDirectional({ enabled: false, intensity: 0 });
        this.lampA = this.lights3d.addPoint({ color: 0xfff3c0, intensity: 1.6, range: 6, position: [ 0, 2, 1 ] });
        this.lampB = this.lights3d.addPoint({ color: 0xc0d8ff, intensity: 1.4, range: 6, position: [ 0, 2, -1 ] });

        this.cubes = [];
        const shininesses = [ 4, 16, 64, 256, 1024 ];
        for (let i = 0; i < shininesses.length; i++)
        {
            const cube = this.add3D.cube({
                material: 'lit',
                color: [ 0.55, 0.62, 0.78, 1 ],
                shading: 'smooth',
                specular: [ 0.85, 0.85, 0.95 ],
                shininess: shininesses[i],
                x: -4 + i * 2, y: 0, z: 0, scale: 1.1
            });
            this.cubes.push({ cube, shininess: shininesses[i] });
        }

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        const t = time / 1000;

        this.cubes.forEach(({ cube }, i) => { cube.rotation.y += dt * (0.4 + i * 0.05); });

        this.lampA.setPosition(Math.cos(t) * 4, 1.4, 1.5);
        this.lampB.setPosition(Math.cos(t + Math.PI) * 4, 1.4, -1.5);

        if (this.hudTick(delta))
        {
            setHud(this, [
                'Five identical cubes, shininess sweep:',
                this.cubes.map(({ shininess }) => shininess.toString().padStart(4)).join('   '),
                'Two coloured point lights orbit and produce the highlights.'
            ], 'ok');
        }
    }
}
