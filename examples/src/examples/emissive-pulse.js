import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeGlowCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Three columns: a flat lit cube, a lit cube with constant emissive, and
//  a lit cube whose emissive intensity pulses with sin(time). All three
//  share the same lighting rig so the contribution of `emissive` is easy
//  to read.
export default class EmissivePulseScene extends Phaser.Scene
{
    create ()
    {
        const glowTex = registerCanvasTexture(this, 'emissive-glow', makeGlowCanvas(64));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.5, 5.5 ], [ 0, 0, 0 ]);

        this.lights3d.setAmbient({ color: 0x101020, intensity: 0.8, enabled: true });
        this.lights3d.setDirectional({ color: 0x88aaff, intensity: 0.4, direction: [ -0.3, -1, -0.4 ], enabled: true });

        this.flat = this.add3D.cube({
            material: 'lit',
            color: [ 0.9, 0.4, 0.5, 1 ],
            x: -2.2, y: 0, z: 0, scale: 1.0
        });

        this.steady = this.add3D.cube({
            material: 'lit',
            color: [ 0.9, 0.4, 0.5, 1 ],
            emissive: [ 0.9, 0.2, 0.4 ],
            emissiveIntensity: 0.6,
            x: 0, y: 0, z: 0, scale: 1.0
        });

        this.pulsing = this.add3D.cube({
            material: 'lit',
            color: [ 0.9, 0.4, 0.5, 1 ],
            texture: glowTex,
            emissive: [ 1.0, 0.6, 0.3 ],
            emissiveIntensity: 0.0,
            emissiveTexture: glowTex,
            x: 2.2, y: 0, z: 0, scale: 1.0
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        const t = time / 1000;

        [ this.flat, this.steady, this.pulsing ].forEach((c, i) =>
        {
            c.rotation.x += dt * 0.4;
            c.rotation.y += dt * (0.4 + i * 0.15);
        });

        this.pulsing.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 2.5);

        if (this.hudTick(delta))
        {
            setHud(this, [
                'Left:   no emissive',
                'Center: emissive=[0.9, 0.2, 0.4], intensity=0.6 (steady)',
                `Right:  emissive=[1, 0.6, 0.3] · emissiveTexture · intensity=${this.pulsing.material.emissiveIntensity.toFixed(2)} (sin pulse)`
            ], 'ok');
        }
    }
}
