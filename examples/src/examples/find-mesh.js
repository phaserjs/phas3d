import { setHud, makeHudThrottle } from '../common/hud.js';

const Phaser = window.Phaser;

//  Walks the Fox glTF, lists every mesh by name, and tints the matching
//  one yellow when the user picks it from the [N]ext / [P]rev cycle.
export default class FindMeshScene extends Phaser.Scene
{
    preload ()
    {
        this.load.gltf('fox-find', 'assets/gltf/Fox/Fox.gltf');
    }

    create ()
    {
        const camera = this.cameras3d.main;
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 1.4, 1.6, 3 ], [ 0, 0.4, 0 ]);
        this.lights3d.preset('studio');

        this.fox = this.add3D.gltf('fox-find', { scale: 0.012, animation: 1 });

        this.meshes = this.fox.findMeshes(() => true);
        this.cycleIndex = 0;
        this.applySelection();

        this.input.keyboard.on('keydown-N', () => { this.cycleIndex = (this.cycleIndex + 1) % this.meshes.length; this.applySelection(); });
        this.input.keyboard.on('keydown-P', () => { this.cycleIndex = (this.cycleIndex - 1 + this.meshes.length) % this.meshes.length; this.applySelection(); });

        this.hudTick = makeHudThrottle();
    }

    applySelection ()
    {
        if (!this.meshes || !this.meshes.length) { return; }
        this.meshes.forEach((m, i) =>
        {
            if (i === this.cycleIndex) { m.material.setColor(1.0, 0.85, 0.2, 1); }
            else { m.material.setColor(1, 1, 1, 1); }
        });
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        if (this.fox) { this.fox.rotation.y += dt * 0.2; }

        if (this.hudTick(delta))
        {
            const target = this.meshes[this.cycleIndex];
            const names = this.meshes.map((m, i) => (i === this.cycleIndex ? `[${m.name || 'unnamed'}]` : (m.name || 'unnamed')));
            setHud(this, [
                'this.fox.findMeshes(predicate) walks the glTF root and returns Mesh3D leaves',
                '[N] / [P] cycle through ' + this.meshes.length + ' meshes',
                'meshes: ' + names.join('  '),
                target ? `tinted: ${target.name || 'unnamed'}` : ''
            ], 'ok');
        }
    }
}
