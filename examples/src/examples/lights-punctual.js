import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  All four point-light slots in use plus ambient + directional. Lights
//  orbit the central column so the coloured contributions skate over the
//  cubes. Textures are passed by Texture object (the value returned by
//  `textures.addCanvas`) so the example stays self-contained.
export default class LightsPunctualScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'lp-floor', makeFloorCanvas());
        const crateTex = registerCanvasTexture(this, 'lp-crate', makeCheckerCanvas(128, 16, '#cfcfdb', '#5a5a78'));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 3.5, 6.5 ], [ 0, 0, 0 ]);

        this.lights3d.setAmbient({ color: 0xffffff, intensity: 0.45, enabled: true });
        this.lights3d.setDirectional({
            color: 0xcfd9ff, intensity: 0.55,
            direction: [ -0.4, -1, -0.4 ], enabled: true
        });

        const colours = [ 0xff5566, 0x66ccff, 0xffe066, 0x88ff99 ];
        this.points = colours.map((color) => this.lights3d.addPoint({
            color, intensity: 1.4, range: 6, position: [ 0, 1, 0 ]
        }));

        this.add3D.plane({
            texture: floorTex,
            scaleX: 12, scaleY: 1, scaleZ: 12
        });

        for (let i = 0; i < 12; i++)
        {
            const a = (i / 12) * Math.PI * 2;
            const r = 2.6 + (i % 3) * 0.5;
            this.add3D.cube({
                texture: crateTex, material: 'lit', shading: 'smooth',
                x: Math.cos(a) * r, y: 0.5 + (i % 4) * 0.2, z: Math.sin(a) * r,
                scale: 0.6 + 0.1 * (i % 3)
            });
        }

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const t = time / 1000;
        this.points.forEach((light, i) =>
        {
            const offset = (i / this.points.length) * Math.PI * 2;
            const phase = t * (0.6 + i * 0.15);
            light.setPosition(
                Math.cos(phase + offset) * (3 + i * 0.4),
                1.2 + 0.2 * Math.sin(phase * 1.3),
                Math.sin(phase + offset) * (3 + i * 0.4)
            );
        });

        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            setHud(this, [
                'Ambient + 1 directional + 4 point lights (max).',
                'lights3d.addPoint(...) returns the light so you can move it later.',
                `meshesDrawn=${stats.meshesDrawn}  drawCalls=${stats.drawCalls}`
            ], 'ok');
        }
    }
}
