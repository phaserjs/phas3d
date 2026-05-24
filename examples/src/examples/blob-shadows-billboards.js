import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeFloorCanvas, makeGlowCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Three crates bob over a plane: each one gets a `blobShadow` that
//  follows its X/Z translation. A floating pickup uses `billboard` so its
//  glow always faces the camera regardless of camera mode.
export default class BlobShadowsBillboardsScene extends Phaser.Scene
{
    create ()
    {
        const floorTex  = registerCanvasTexture(this, 'floor-bs',  makeFloorCanvas());
        const pickupTex = registerCanvasTexture(this, 'pickup-bs', makeGlowCanvas(128));

        const camera = this.cameras3d.main;
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);
        camera.fixed([ 0, 3, 6 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');

        this.add3D.plane({
            texture: floorTex, x: 0, y: 0, z: 0,
            scaleX: 14, scaleY: 1, scaleZ: 14
        });

        this.crates = [];
        for (let i = 0; i < 3; i++)
        {
            const cube = this.add3D.cube({
                material: 'lit', color: [ 0.7, 0.55, 0.4, 1 ],
                x: -3 + i * 3, y: 0.6, z: 0, scale: 0.7
            });
            this.crates.push(cube);
            this.add3D.blobShadow(cube, { y: 0.02, radius: 0.7, alpha: 0.55 });
        }

        this.pickup = this.add3D.billboard({
            texture: pickupTex,
            material: 'unlit',
            transparent: true,
            blendMode: 'additive',
            depthWrite: false,
            color: [ 1, 1, 1, 1 ],
            x: 0, y: 1.6, z: 0,
            scaleX: 1.4, scaleY: 1.4, scaleZ: 1.0,
            emissive: [ 1, 0.85, 0.3 ],
            emissiveIntensity: 1
        });

        this.hudTick = makeHudThrottle();
    }

    update (time, delta)
    {
        const t = time / 1000;
        this.crates.forEach((c, i) =>
        {
            c.position.x = -3 + i * 3 + Math.sin(t + i) * 0.6;
            c.position.y = 0.6 + Math.abs(Math.sin(t * 1.5 + i)) * 0.5;
            c.position.z = Math.cos(t * 0.7 + i) * 0.6;
            c.rotation.y += delta / 1000 * 0.8;
        });

        this.pickup.position.y = 1.6 + 0.15 * Math.sin(t * 2);

        if (this.hudTick(delta))
        {
            setHud(this, [
                'add3D.blobShadow(target, { y, size, alpha }) — circular shadow that tracks target.x/z',
                'add3D.billboard({ texture, transparent, blendMode: "additive" })',
                'The pickup emissive glows on top of the additive blend; the crate shadows keep grounding it.'
            ], 'ok');
        }
    }
}
