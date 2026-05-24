import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Khronos Fox. Three skeletal animations: 0 = Survey, 1 = Walk, 2 = Run.
//  Press [SPACE] to cycle through them; the AnimationMixer3D handles the
//  joint matrix uploads.
export default class GltfSkinnedScene extends Phaser.Scene
{
    preload ()
    {
        this.load.gltf('fox', 'assets/gltf/Fox/Fox.gltf');
    }

    create ()
    {
        const floorTex = registerCanvasTexture(this, 'fox-floor', makeFloorCanvas());

        const camera = this.cameras3d.main;
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 1.4, 1.4, 3 ], [ 0, 0.4, 0 ]);
        this.lights3d.preset('studio');

        this.add3D.plane({
            texture: floorTex, x: 0, y: 0, z: 0,
            scaleX: 12, scaleY: 1, scaleZ: 12
        });

        this.fox = this.add3D.gltf('fox', {
            scale: 0.012,
            y: 0,
            animation: 1                         //  walk
        });

        this.clipIndex = 1;
        this.input.keyboard.on('keydown-SPACE', () =>
        {
            const asset = this.cache.gltf.get('fox');
            this.clipIndex = (this.clipIndex + 1) % asset.animations.length;
            const mixer = this.fox.mixer;
            mixer.stopAll();
            mixer.play(asset.animations[this.clipIndex].name);
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        if (this.fox) { this.fox.rotation.y += dt * 0.2; }

        if (this.hudTick(delta))
        {
            const asset = this.cache.gltf.get('fox');
            const mixer = this.fox && this.fox.mixer;
            const action = mixer && mixer.getCurrentAction();
            const labels = asset.animations.map((a, i) => (i === this.clipIndex ? `[${a.name}]` : a.name));
            setHud(this, [
                'Fox.gltf — linear blend skinning + 3 clips.',
                '[SPACE] cycles clips: ' + labels.join('  '),
                action ? `current = ${action.clip.name} · t = ${action.time.toFixed(2)}s` : ''
            ], 'ok');
        }
    }
}
