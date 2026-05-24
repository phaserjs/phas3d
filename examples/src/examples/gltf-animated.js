import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Khronos BoxAnimated. The asset carries a single TRS animation that the
//  AnimationMixer3D plays automatically when `animation: true` is passed.
export default class GltfAnimatedScene extends Phaser.Scene
{
    preload ()
    {
        this.load.gltf('animbox', 'assets/gltf/BoxAnimated/BoxAnimated.gltf');
    }

    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(45, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.5, 4 ], [ 0, 0.4, 0 ]);
        this.lights3d.preset('studio');

        this.root = this.add3D.gltf('animbox', {
            scale: 0.6,
            y: -0.2,
            animation: true                  //  auto-play the first clip
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        if (this.hudTick(delta))
        {
            const asset = this.cache.gltf.get('animbox');
            const mixer = this.root && this.root.mixer;
            const action = mixer && mixer.getCurrentAction();
            setHud(this, [
                'add3D.gltf("animbox", { animation: true }) — auto-plays clip[0]',
                `clips: ${asset.stats.animationCount}  current: ${action ? action.clip.name : '(none)'}`,
                action ? `time = ${action.time.toFixed(2)} / ${action.clip.duration.toFixed(2)} s` : ''
            ], 'ok');
        }
    }
}
