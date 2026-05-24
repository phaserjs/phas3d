import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Khronos VertexColorTest. The mesh ships per-vertex colours that drive a
//  rainbow gradient even though the materials only carry a base texture.
export default class GltfVertexColorsScene extends Phaser.Scene
{
    preload ()
    {
        this.load.gltf('vcolors', 'assets/gltf/VertexColorTest/VertexColorTest.gltf');
    }

    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(45, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 0.4, 5 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');

        this.root = this.add3D.gltf('vcolors', { scale: 1.2 });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        if (this.root) { this.root.rotation.y += dt * 0.4; }

        if (this.hudTick(delta))
        {
            const asset = this.cache.gltf.get('vcolors');
            setHud(this, [
                'VertexColorTest.gltf — per-vertex COLOR_0 attribute',
                `tri=${asset.stats.triangleCount} mats=${asset.materials.length}`,
                'Material#vertexColors is enabled automatically when the primitive carries colors.',
                'The rainbow gradient is the colour attribute multiplied with the base texture.'
            ], 'ok');
        }
    }
}
