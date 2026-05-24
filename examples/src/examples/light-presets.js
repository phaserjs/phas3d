import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

const PRESETS = [ 'studio', 'moody', 'none' ];

//  Press [P] to cycle through the named presets. Same scene rendered three
//  ways so you can read the difference at a glance.
export default class LightPresetsScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'preset-floor', makeFloorCanvas());
        const crateTex = registerCanvasTexture(this, 'preset-crate', makeCheckerCanvas(128, 16, '#dadada', '#444'));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 3, 6 ], [ 0, 0, 0 ]);

        this.add3D.plane({ texture: floorTex, scaleX: 12, scaleY: 1, scaleZ: 12 });
        this.cubes = [];
        for (let i = 0; i < 5; i++)
        {
            this.cubes.push(this.add3D.cube({
                texture: crateTex, material: 'lit',
                shading: 'smooth',
                x: -3 + i * 1.5, y: 0.5, z: 0, scale: 0.9
            }));
        }

        this.presetIndex = 0;
        this.lights3d.preset(PRESETS[0]);

        this.input.keyboard.on('keydown-P', () =>
        {
            this.presetIndex = (this.presetIndex + 1) % PRESETS.length;
            this.lights3d.preset(PRESETS[this.presetIndex]);
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.cubes.forEach((c, i) => { c.rotation.y += dt * (0.3 + i * 0.05); });

        if (this.hudTick(delta))
        {
            setHud(this, [
                '[P] cycles `lights3d.preset(name)`',
                `Active preset: "${PRESETS[this.presetIndex]}"`,
                '"studio" warm + bright · "moody" cold ambient + warm key · "none" flat ambient'
            ], 'ok');
        }
    }
}
