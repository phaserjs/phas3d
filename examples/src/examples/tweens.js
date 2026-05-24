import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  ─── Tween recipes for 3D objects ─────────────────────────────────
//
//  Phaser's TweenManager is renderer-agnostic: it walks property names
//  on whatever target you hand it. Object3D / Mesh3D / Material expose
//  their state on regular properties (Vector3 for transforms, plain
//  numbers / arrays for materials), so every existing Tween pattern
//  applies — you just need to know *which* shape to point the tween
//  at. This scene lays out four cubes side-by-side, one per recipe,
//  and runs the four tweens in parallel forever so you can compare
//  the patterns visually.
export default class TweensScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'tween-floor', makeCheckerCanvas(128, 16, '#1c1d2a', '#2a2b3a'));

        const camera = this.cameras3d.main;
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 3.4, 9 ], [ 0, 0.4, 0 ]);
        this.lights3d.preset('studio');
        //  A second point light to give the emissive tween a moving
        //  reference highlight to fight against. Without it, recipe #3
        //  reads like a flat colour change instead of a glow pulse.
        this.lights3d.addPoint({ color: 0xffe6b0, intensity: 0.8, range: 12, position: [ 0, 4, 4 ] });

        this.add3D.plane({
            texture: floorTex,
            scaleX: 16, scaleY: 1, scaleZ: 8
        });

        //  Four cubes in a row, all on the same Y so the eye reads
        //  them as siblings. Each owns its own colour so it stays
        //  identifiable through the animations.
        const baseY = 0.7;
        const spacing = 2.4;
        const startX = -((spacing * 3) / 2);

        this.cube1 = this.add3D.cube({
            material: 'lit', color: [ 0.85, 0.4, 0.5, 1 ], shading: 'flat',
            x: startX, y: baseY, z: 0, scale: 1.0
        });
        this.cube2 = this.add3D.cube({
            material: 'lit', color: [ 0.4, 0.85, 1.0, 1 ], shading: 'flat',
            x: startX + spacing, y: baseY, z: 0, scale: 1.0
        });
        this.cube3 = this.add3D.cube({
            material: 'lit', color: [ 1.0, 0.85, 0.4, 1 ], shading: 'flat',
            //  Emissive starts off; the tween will pulse it.
            emissive: [ 1.0, 0.5, 0.1 ],
            emissiveIntensity: 0.0,
            x: startX + spacing * 2, y: baseY, z: 0, scale: 1.0
        });
        this.cube4 = this.add3D.cube({
            material: 'lit', color: [ 0.55, 1.0, 0.7, 1 ], shading: 'flat',
            x: startX + spacing * 3, y: baseY, z: 0, scale: 1.0
        });

        //  ─── Recipe 1 — Tween a sub-object directly ───────────────
        //
        //  `cube.position` is a Vector3. Pointing the tween at it lets
        //  you animate `x` / `y` / `z` like any flat object. The
        //  cleanest path when you only need to touch one nested struct.
        this.tweens.add({
            targets: this.cube1.position,
            y: baseY + 1.2,
            duration: 900,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1
        });

        //  ─── Recipe 2 — Dot notation on a parent target ───────────
        //
        //  Phaser's tween parser understands `'rotation.y'` and walks
        //  the sub-property at runtime. Useful when you want one tween
        //  to drive several nested fields in one declaration.
        this.tweens.add({
            targets: this.cube2,
            'rotation.y': Math.PI * 2,
            'position.y': baseY + 0.4,
            duration: 1600,
            ease: 'Cubic.easeInOut',
            yoyo: true,
            repeat: -1
        });

        //  ─── Recipe 3 — Tween material state ──────────────────────
        //
        //  Material#emissiveIntensity is a plain number. Pointing the
        //  tween at `cube.material` makes the glow pulse without
        //  touching the transform. Combine with another tween on
        //  `position` if you also want the cube to bob.
        this.tweens.add({
            targets: this.cube3.material,
            emissiveIntensity: { from: 0.1, to: 1.4 },
            duration: 700,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1
        });

        //  ─── Recipe 4 — `onUpdate` escape hatch ───────────────────
        //
        //  When the desired motion mixes several properties in a non-
        //  linear way (here: a Lissajous path that combines position +
        //  rotation), the cleanest path is to tween an abstract param
        //  `t` from 0 → 1 and rewrite the real properties inside
        //  `onUpdate`. The Tween still gives you easing, yoyo, repeat
        //  and chain support for free.
        const start = this.cube4.position.x;
        this.tweens.add({
            targets: { t: 0 },
            t: Math.PI * 2,
            duration: 2400,
            ease: 'Linear',
            repeat: -1,
            onUpdate: (_tween, target) =>
            {
                const t = target.t;
                this.cube4.position.set(
                    start + Math.cos(t) * 0.55,
                    baseY + Math.sin(t * 2) * 0.35,
                    Math.sin(t) * 0.4
                );
                this.cube4.rotation.x = t * 0.7;
                this.cube4.rotation.z = Math.sin(t) * 0.4;
            }
        });

        this.hudTick = makeHudThrottle(150);
    }

    update (time, delta)
    {
        //  Tweens drive everything; the scene just reports state.
        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            setHud(this, [
                'Four Tween recipes running in parallel:',
                '  1. targets: cube.position        — direct sub-object   (pink)',
                '  2. targets: cube, "rotation.y"   — dot notation        (cyan)',
                '  3. targets: cube.material        — emissiveIntensity   (yellow)',
                '  4. targets: { t }, onUpdate(...) — Lissajous custom    (green)',
                `meshesDrawn=${stats.meshesDrawn}  drawCalls=${stats.drawCalls}`
            ], 'ok');
        }
    }
}
