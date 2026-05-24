import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeNumberedGridCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Five cubes with hue gradients. `webgl3d.colorSpace` is a Game-config
//  flag; toggling it requires a fresh Game. The HUD tells you which mode
//  is active and how to switch it from registry.js.
export default class ColorSpaceScene extends Phaser.Scene
{
    create ()
    {
        const gridTex = registerCanvasTexture(this, 'cs-grid', makeNumberedGridCanvas(256, 4));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.5, 5.5 ], [ 0, 0, 0 ]);

        this.lights3d.setAmbient({ color: 0xffffff, intensity: 0.4, enabled: true });
        this.lights3d.setDirectional({
            color: 0xfff0c0, intensity: 0.9,
            direction: [ -0.4, -1, -0.4 ], enabled: true
        });

        this.cubes = [];
        for (let i = 0; i < 5; i++)
        {
            const t = i / 4;
            const c = this.add3D.cube({
                texture: gridTex, material: 'lit',
                shading: 'smooth',
                x: -3 + i * 1.5,
                y: 0,
                z: 0,
                scale: 1.1
            });
            c.material.setColor(t, 1 - t, 0.5, 1);
            this.cubes.push(c);
        }

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.cubes.forEach((c, i) => { c.rotation.y += dt * (0.3 + i * 0.05); });

        if (this.hudTick(delta))
        {
            const renderer = this.game.renderer;
            const colorSpace = renderer.colorSpace || 'linear';
            const isSRGB = (colorSpace === 'srgb');
            setHud(this, [
                `webgl3d.colorSpace = "${colorSpace}"`,
                isSRGB
                    ? 'sRGB pipeline: textures + lights decoded to linear, fragment encoded back.'
                    : 'Linear pipeline: input passed through 1:1 (default; matches the legacy demos).',
                'To toggle, set `webgl3d: { colorSpace: "srgb" }` on the example entry in registry.js.'
            ], 'ok');
        }
    }
}
