import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeNumberedGridCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Same texture, two materials. The lit cube reacts to the directional and
//  point lights; the unlit cube ignores the lighting rig and renders the
//  texture as is.
export default class MaterialLitVsUnlitScene extends Phaser.Scene
{
    create ()
    {
        const gridTex = registerCanvasTexture(this, 'mlvu-grid', makeNumberedGridCanvas(256, 4));

        const camera = this.cameras3d.main;
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.6, 5.5 ], [ 0, 0, 0 ]);

        this.lights3d.setAmbient({ color: 0x223344, intensity: 1, enabled: true });
        this.lights3d.setDirectional({
            color: 0xffe6b0,
            intensity: 0.9,
            direction: [ -0.4, -1, -0.4 ],
            enabled: true
        });
        this.movingLight = this.lights3d.addPoint({
            position: [ 0, 1.5, 2.0 ],
            color: 0xff80c0,
            intensity: 1.4,
            range: 5
        });

        this.litCube = this.add3D.cube({
            texture: gridTex,
            material: 'lit',
            x: -1.4, y: 0, z: 0, scale: 1.2
        });
        this.unlitCube = this.add3D.cube({
            texture: gridTex,
            material: 'unlit',
            x: 1.4, y: 0, z: 0, scale: 1.2
        });

        //  Tiny labels: just dim coloured planes underneath the cubes.
        this.add3D.cube({ material: 'unlit', color: [ 0.4, 0.7, 1, 1 ],
            x: -1.4, y: -1.0, z: 0, scaleX: 1.2, scaleY: 0.04, scaleZ: 0.6 });
        this.add3D.cube({ material: 'unlit', color: [ 1.0, 0.6, 0.4, 1 ],
            x: 1.4, y: -1.0, z: 0, scaleX: 1.2, scaleY: 0.04, scaleZ: 0.6 });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.litCube.rotation.y += dt * 0.6;
        this.unlitCube.rotation.y += dt * 0.6;

        const t = time / 1000;
        this.movingLight.setPosition(Math.cos(t) * 2.0, 1.2, Math.sin(t) * 2.0);

        if (this.hudTick(delta))
        {
            setHud(this, [
                'Left:  add3D.cube({ material: "lit",   texture: "grid" })',
                'Right: add3D.cube({ material: "unlit", texture: "grid" })',
                'A pink point light orbits in front; only the left cube reacts to it.'
            ], 'ok');
        }
    }
}
