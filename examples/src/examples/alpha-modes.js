import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, makeMaskedDiscCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Three thin slabs with the same texture but different alpha handling:
//  - opaque  : ignore alpha entirely (texture renders as fully opaque)
//  - mask    : alpha test cutoff; pure binary edges, sound depth writes
//  - blend   : transparent pass with src-over blending
//  A striped backdrop sits behind them so the differences pop.
export default class AlphaModesScene extends Phaser.Scene
{
    create ()
    {
        const punchTex   = registerCanvasTexture(this, 'alpha-punch',   makeMaskedDiscCanvas(128));
        const stripesTex = registerCanvasTexture(this, 'alpha-stripes', makeCheckerCanvas(128, 8, '#ffffff', '#0a0c18'));

        const camera = this.cameras3d.main;
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');

        //  Backdrop: thin cube stretched into a panel.
        this.add3D.cube({
            texture: stripesTex,
            material: 'unlit',
            x: 0, y: 0.4, z: -1.6,
            scaleX: 6, scaleY: 3, scaleZ: 0.05
        });

        const yard = (cfg, x) => this.add3D.cube({
            texture: punchTex,
            material: 'unlit',
            x, y: 0.4, z: 0,
            scaleX: 1.2, scaleY: 1.2, scaleZ: 0.05,
            ...cfg
        });

        this.opaque  = yard({ transparent: false, alphaTest: 0 },                 -2.0);
        this.masked  = yard({ transparent: false, alphaTest: 0.5 },                0.0);
        this.blended = yard({ transparent: true,  blendMode: 'normal',
                              depthWrite: false, alphaTest: 0 },                   2.0);

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            setHud(this, [
                'Three quads, identical texture, different alpha handling:',
                'Left   : transparent=false · alphaTest=0    (alpha ignored)',
                'Center : transparent=false · alphaTest=0.5  (binary mask, depth-safe)',
                'Right  : transparent=true  · depthWrite=false (blend, src-over)',
                `meshesDrawn=${stats.meshesDrawn}  drawCalls=${stats.drawCalls}`
            ], 'ok');
        }
    }
}
