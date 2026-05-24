import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeNumberedGridCanvas, makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Builds a Mesh3D primitive with two UV channels and toggles between
//  them at runtime via `Material#texCoord`. The shader chooses the
//  active set per draw, so swapping channels is a single uniform write.
export default class TexCoord1Scene extends Phaser.Scene
{
    create ()
    {
        const uv0Tex = registerCanvasTexture(this, 'uv0-tex', makeNumberedGridCanvas(256, 4));
        const uv1Tex = registerCanvasTexture(this, 'uv1-tex', makeCheckerCanvas(128, 16, '#ffe066', '#3b2a14'));
        this._uv0Tex = uv0Tex;
        this._uv1Tex = uv1Tex;

        const camera = this.cameras3d.main;
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 1.4, 5.0 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');

        const Mesh3D = Phaser.GameObjects3D.Mesh3D;
        const Material = Phaser.Renderer.WebGL3D.Material;

        //  Two-quad geometry. UV0 covers the full texture; UV1 tiles it 4x
        //  so we can see the channel switch as a different pattern.
        const positions = new Float32Array([
            -1, -1, 0,  1, -1, 0,  1, 1, 0,  -1, 1, 0
        ]);
        const uvs  = new Float32Array([ 0, 1,   1, 1,   1, 0,   0, 0 ]);
        const uvs2 = new Float32Array([ 0, 4,   4, 4,   4, 0,   0, 0 ]);
        const normals = new Float32Array([ 0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1 ]);
        const indices = new Uint16Array([ 0, 1, 2, 0, 2, 3 ]);

        const mat = new Material('lit_textured', {
            texture: uv0Tex,
            color: [ 1, 1, 1, 1 ],
            cullFace: 'none'
        });

        this.quad = this.add3D.existing(new Mesh3D(this, {
            positions, uvs, uvs2, normals, indices,
            boundingSphere: { center: [ 0, 0, 0 ], radius: 1.5 },
            triangleCount: 2
        }, mat));
        this.quad.position.set(0, 0.4, 0);
        this.quad.scale.set(1.4, 1.4, 1.4);

        this.activeChannel = 0;
        this.input.keyboard.on('keydown-SPACE', () =>
        {
            this.activeChannel = this.activeChannel ? 0 : 1;
            this.quad.material.setTexCoord(this.activeChannel);
            this.quad.material.setTexture(this.activeChannel ? this._uv1Tex : this._uv0Tex);
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.quad.rotation.y += dt * 0.45;

        if (this.hudTick(delta))
        {
            setHud(this, [
                '[SPACE] toggles Material#texCoord between 0 and 1',
                `Active TEXCOORD = ${this.activeChannel}  (mesh carries both uvs and uvs2 attributes)`,
                'Channel 0 reads uvs (full texture); channel 1 reads uvs2 (4× tiled).'
            ], 'ok');
        }
    }
}
