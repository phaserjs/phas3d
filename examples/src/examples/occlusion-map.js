import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, makeDomeNormalCanvas, makeDomeOcclusionCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Same dome bumps as the normal maps example, but the right-hand cube
//  also samples a baked AO map. Use [←] and [→] to tune the strength.
export default class OcclusionMapScene extends Phaser.Scene
{
    create ()
    {
        const baseTex      = registerCanvasTexture(this, 'panel-base',      makeCheckerCanvas(128, 16, '#9099ad', '#414857'));
        const normalTex    = registerCanvasTexture(this, 'panel-normal',    makeDomeNormalCanvas(64, 16));
        const occlusionTex = registerCanvasTexture(this, 'panel-occlusion', makeDomeOcclusionCanvas(64, 16));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);

        this.lights3d.preset('studio');

        const baseConfig = {
            texture: baseTex,
            material: 'lit',
            shading: 'smooth',
            normalTexture: normalTex,
            normalScale: 0.85,
            scale: 1.4
        };

        this.noAO = this.add3D.cube({ ...baseConfig, x: -1.4, y: 0, z: 0 });
        this.withAO = this.add3D.cube({
            ...baseConfig,
            x: 1.4, y: 0, z: 0,
            occlusionTexture: occlusionTex,
            occlusionStrength: 1.0
        });

        this.input.keyboard.on('keydown-LEFT',  () => { this.withAO.material.occlusionStrength = Math.max(0, this.withAO.material.occlusionStrength - 0.1); });
        this.input.keyboard.on('keydown-RIGHT', () => { this.withAO.material.occlusionStrength = Math.min(1, this.withAO.material.occlusionStrength + 0.1); });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.noAO.rotation.y += dt * 0.4;
        this.withAO.rotation.y += dt * 0.4;

        if (this.hudTick(delta))
        {
            setHud(this, [
                'Left  : normalTexture only',
                `Right : + occlusionTexture, strength = ${this.withAO.material.occlusionStrength.toFixed(2)}`,
                '[←] [→] tweak the strength · occlusion multiplies diffuse lobe only.'
            ], 'ok');
        }
    }
}
