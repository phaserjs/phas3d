import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, makeDomeNormalCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Two cubes side by side: left has only the base texture, right adds a
//  procedural tangent-space normal map. A point light orbits both so the
//  perturbation reads obviously.
export default class NormalMapsScene extends Phaser.Scene
{
    create ()
    {
        const baseTex   = registerCanvasTexture(this, 'plate-base',   makeCheckerCanvas(128, 16, '#a8a8b8', '#5e6175'));
        const normalTex = registerCanvasTexture(this, 'plate-normal', makeDomeNormalCanvas(64, 16));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);

        this.lights3d.setAmbient({ color: 0x222233, intensity: 0.6, enabled: true });
        this.lights3d.setDirectional({ enabled: false, intensity: 0 });
        this.movingLight = this.lights3d.addPoint({
            color: 0xffeecc,
            intensity: 1.6,
            range: 5,
            position: [ 0, 1.2, 1.5 ]
        });

        this.flat = this.add3D.cube({
            texture: baseTex,
            material: 'lit',
            shading: 'smooth',
            x: -1.4, y: 0, z: 0, scale: 1.4
        });

        this.bumped = this.add3D.cube({
            texture: baseTex,
            material: 'lit',
            shading: 'smooth',
            normalTexture: normalTex,
            normalScale: 0.85,
            x: 1.4, y: 0, z: 0, scale: 1.4
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        const t = time / 1000;
        this.flat.rotation.y += dt * 0.4;
        this.bumped.rotation.y += dt * 0.4;
        this.movingLight.setPosition(Math.cos(t) * 2.5, 1.0 + 0.2 * Math.sin(t * 1.4), Math.sin(t) * 2.5);

        if (this.hudTick(delta))
        {
            const m = this.bumped.material;
            setHud(this, [
                'Left  : Material#texture only',
                `Right : + normalTexture (procedural) + normalScale=${m.normalScale.toFixed(2)}`,
                'Tangent frame derived in fragment shader (no TANGENT attribute needed).'
            ], 'ok');
        }
    }
}
