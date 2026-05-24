import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Khronos UnlitTest. Declares `KHR_materials_unlit`, so the loader routes
//  it through the `unlit_*` shader family — lights have zero effect.
export default class GltfUnlitScene extends Phaser.Scene
{
    preload ()
    {
        this.load.gltf('unlit', 'assets/gltf/UnlitTest/UnlitTest.gltf');
    }

    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 0.6, 4 ], [ 0, 0, 0 ]);

        //  Even with a moody preset, the unlit asset keeps its prelit look.
        this.lights3d.preset('moody');

        this.root = this.add3D.gltf('unlit', { scale: 1.2 });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        if (this.root) { this.root.rotation.y += dt * 0.3; }

        if (this.hudTick(delta))
        {
            const asset = this.cache.gltf.get('unlit');
            const unlitMats = asset.materials.filter((m) => m.unlit).length;
            setHud(this, [
                'UnlitTest.gltf — KHR_materials_unlit',
                `${unlitMats} / ${asset.materials.length} materials routed through unlit_*`,
                'Try toggling the lights3d preset: nothing changes (the lighting rig is bypassed).'
            ], 'ok');
        }
    }
}
