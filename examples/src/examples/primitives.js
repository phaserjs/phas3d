import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, makeCrateCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Procedural textures + Cube and Plane primitives. The factory accepts
//  either a Material instance, a preset string ('lit' / 'unlit') or a
//  config object. Textures are passed by Texture object (not by key) to
//  keep this example self-contained.
export default class PrimitivesScene extends Phaser.Scene
{
    create ()
    {
        const floorTex  = registerCanvasTexture(this, 'prim-floor',  makeFloorCanvas());
        const crateTex  = registerCanvasTexture(this, 'prim-crate',  makeCrateCanvas());
        const emblemTex = registerCanvasTexture(this, 'prim-emblem', makeCheckerCanvas(64, 8, '#ff66c4', '#2e1a4f'));

        const camera = this.cameras3d.main;
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 4.5, 7 ], [ 0, 0.4, 0 ]);
        this.lights3d.preset('moody');
        this.lights3d.addPoint({
            color: 0xffe0a0, intensity: 1.6, range: 8,
            position: [ 0, 2.0, 0 ]
        });

        this.add3D.plane({
            texture: floorTex,
            scaleX: 14, scaleY: 1, scaleZ: 14
        });

        this.crates = [
            this.add3D.cube({ texture: crateTex, material: 'lit', x: -2.0, y: 0.5, z: 0.0, scale: 1.0 }),
            this.add3D.cube({ texture: crateTex, material: 'lit', x: -0.4, y: 0.5, z: 1.0, scale: 0.85 }),
            this.add3D.cube({ texture: crateTex, material: 'lit', x:  1.4, y: 0.5, z: -0.4, scale: 1.05 })
        ];

        //  Decorative emblem: a thin unlit textured slab. Unlit means it
        //  ignores the lighting rig entirely and reads the texture as-is.
        this.banner = this.add3D.cube({
            texture: emblemTex,
            material: 'unlit',
            x: 2.6, y: 0.7, z: 1.4,
            scaleX: 0.9, scaleY: 0.9, scaleZ: 0.05
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.crates.forEach((c, i) =>
        {
            c.rotation.y += dt * (0.3 + i * 0.15);
            c.rotation.x += dt * 0.1;
        });
        this.banner.rotation.y += dt * 0.6;

        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            setHud(this, [
                'add3D.plane({ texture, scaleX/Y/Z })  ·  defaults: smooth shading, perspective-correct UVs',
                'add3D.cube({ texture, material: "lit" | "unlit", x, y, z, scale })',
                'See "Stylization Knobs" for the affineUV + vertexSnap variants.',
                `meshesDrawn=${stats.meshesDrawn}  drawCalls=${stats.drawCalls}  culled=${stats.meshesCulled}`
            ], 'ok');
        }
    }
}
