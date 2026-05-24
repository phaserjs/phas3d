import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Click anywhere to fire a ray from the cursor; the helper hits whatever
//  bounding sphere is in front. Hovered cube tints; clicked cube saves
//  itself as the active selection (drawn in yellow).
export default class PickingRaycastScene extends Phaser.Scene
{
    create ()
    {
        const crateTex = registerCanvasTexture(this, 'crate-pick', makeCheckerCanvas(128, 16, '#cccccc', '#3a3a4a'));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 4, 6 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');

        this.add3D.plane({ color: [ 0.1, 0.12, 0.2, 1 ], scaleX: 14, scaleY: 1, scaleZ: 14 });

        this.cubes = [];
        for (let i = 0; i < 9; i++)
        {
            const x = (i % 3 - 1) * 1.6;
            const z = (Math.floor(i / 3) - 1) * 1.6;
            const cube = this.add3D.cube({
                texture: crateTex, material: 'lit',
                x, y: 0.4, z, scale: 0.9
            });
            cube.name = `crate-${i}`;
            this.cubes.push(cube);
        }

        this.selected = null;
        this.input.on('pointermove', (p) => { this.lastPointer = p; });
        this.input.on('pointerdown', (p) =>
        {
            const hits = this.add3D.raycastFromPointer(p);
            const top = hits[0];
            if (top && top.object && top.object.material)
            {
                if (this.selected && this.selected !== top.object)
                {
                    this.selected.material.setColor(1, 1, 1, 1);
                }
                this.selected = top.object;
                top.object.material.setColor(1, 0.85, 0.3, 1);
            }
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        if (this.hudTick(delta))
        {
            const sel = this.selected ? this.selected.name : '(none)';
            const lp = this.lastPointer;
            const hint = lp
                ? `pointer = (${lp.x.toFixed(0)}, ${lp.y.toFixed(0)})`
                : 'move the pointer over the canvas';
            setHud(this, [
                'this.add3D.raycastFromPointer(pointer) returns sorted hits',
                hint,
                `selected: ${sel}`
            ], 'ok');
        }
    }
}
