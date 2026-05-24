import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Two crates side by side: the left one runs with the stylization knobs
//  (vertexSnap + affineUV + flat shading), the right one ships with smooth
//  shading and perspective-correct UVs. Press [S] to toggle the stylized
//  side at runtime.
export default class StylizationScene extends Phaser.Scene
{
    create ()
    {
        const gridTex = registerCanvasTexture(this, 'stylization-grid', makeCheckerCanvas(128, 16, '#5cd6c8', '#2a3a55'));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.8, 4.2 ], [ 0, 0, 0 ]);

        this.lights3d.preset('studio');

        this.stylized = this.add3D.cube({
            texture: gridTex,
            material: 'lit',
            x: -1.4, y: 0, z: 0,
            scale: 1.4,
            affineUV: true,
            vertexSnap: 3,
            shading: 'flat'
        });

        this.modern = this.add3D.cube({
            texture: gridTex,
            material: 'lit',
            x: 1.4, y: 0, z: 0,
            scale: 1.4,
            affineUV: false,
            vertexSnap: 0,
            shading: 'smooth'
        });

        this.input.keyboard.on('keydown-S', () =>
        {
            const on = !this.stylized.material.affineUV;
            this.stylized.material.affineUV = on;
            this.stylized.material.vertexSnap = on ? 3 : 0;
            this.stylized.material.shading = on ? 'flat' : 'smooth';
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.stylized.rotation.y += dt * 0.45;
        this.stylized.rotation.x += dt * 0.25;
        this.modern.rotation.y += dt * 0.45;
        this.modern.rotation.x += dt * 0.25;

        if (this.hudTick(delta))
        {
            const m = this.stylized.material;
            setHud(this, [
                '[S] toggle stylization controls on the left crate',
                `Left:  vertexSnap=${m.vertexSnap.toFixed(0)}  affineUV=${m.affineUV}  shading=${m.shading}`,
                'Right: vertexSnap=0  affineUV=false  shading=smooth (modern look)'
            ], 'ok');
        }
    }
}
