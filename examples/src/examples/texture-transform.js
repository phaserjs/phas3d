import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeNumberedGridCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Two cubes share the same numbered grid texture. The right one mutates
//  `material.textureTransform` every frame to slide / scale / rotate the
//  pattern (KHR_texture_transform).
export default class TextureTransformScene extends Phaser.Scene
{
    create ()
    {
        const gridTex = registerCanvasTexture(this, 'tex-transform-grid', makeNumberedGridCanvas(256, 4));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');

        this.identity = this.add3D.cube({
            texture: gridTex, material: 'lit',
            x: -1.4, y: 0, z: 0, scale: 1.4
        });

        this.transformed = this.add3D.cube({
            texture: gridTex, material: 'lit',
            x: 1.4, y: 0, z: 0, scale: 1.4,
            textureTransform: { offset: [ 0, 0 ], scale: [ 1.5, 1.5 ], rotation: 0 }
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        const t = time / 1000;
        this.identity.rotation.y += dt * 0.4;
        this.transformed.rotation.y += dt * 0.4;

        const tt = this.transformed.material.textureTransform;
        tt.offset[0] = (t * 0.15) % 1;
        tt.offset[1] = (t * 0.07) % 1;
        tt.rotation = t * 0.4;
        tt.scale[0] = 1.5 + 0.6 * Math.sin(t * 0.5);
        tt.scale[1] = tt.scale[0];

        if (this.hudTick(delta))
        {
            setHud(this, [
                'Left  : identity textureTransform',
                `Right : offset=(${tt.offset[0].toFixed(2)}, ${tt.offset[1].toFixed(2)}) scale=${tt.scale[0].toFixed(2)} rotation=${tt.rotation.toFixed(2)}rad`,
                'Implements KHR_texture_transform; same matrix applies to base / emissive / normal / occlusion.'
            ], 'ok');
        }
    }
}
