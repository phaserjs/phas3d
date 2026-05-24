import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Khronos DamagedHelmet sample. The asset ships full PBR (metallic /
//  roughness / occlusion / normal / emissive). The minimal pipeline keeps
//  the bits it can model and surfaces the rest as `material.downgrade[]`,
//  visible in the HUD.
export default class GltfStaticScene extends Phaser.Scene
{
    preload ()
    {
        this.load.gltf('helmet', 'assets/gltf/DamagedHelmet/DamagedHelmet.gltf');
    }

    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(45, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 0.4, 4 ], [ 0, 0, 0 ]);

        this.lights3d.setAmbient({ color: 0x303040, intensity: 0.7, enabled: true });
        this.lights3d.setDirectional({
            color: 0xfff0d0, intensity: 1.1,
            direction: [ -0.4, -0.6, -0.8 ], enabled: true
        });
        this.fillLight = this.lights3d.addPoint({
            color: 0x80a0ff, intensity: 1.0, range: 6,
            position: [ -2, 1, 2 ]
        });

        this.helmet = this.add3D.gltf('helmet', {
            x: 0, y: 0, z: 0, scale: 1.4
        });

        const asset = this.cache.gltf.get('helmet');
        const downgrades = [];
        for (const m of asset.materials)
        {
            if (m.downgrade && m.downgrade.length)
            {
                downgrades.push('  · ' + m.name + ': ' + m.downgrade.slice(0, 2).join(' / '));
            }
        }
        this.downgradeText = downgrades.length
            ? downgrades.slice(0, 4).join('\n')
            : '  (no downgrades for this asset)';

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        if (this.helmet) { this.helmet.rotation.y += dt * 0.5; }

        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            const asset = this.cache.gltf.get('helmet');
            setHud(this, [
                'this.load.gltf("helmet", "assets/gltf/DamagedHelmet/DamagedHelmet.gltf")',
                'this.add3D.gltf("helmet", { scale: 1.4 })',
                `tri=${asset.stats.triangleCount} mats=${asset.materials.length} drawCalls=${stats.drawCalls}`,
                'PBR downgrade notes:',
                this.downgradeText
            ], 'ok');
        }
    }
}
