import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeFloorCanvas, makeCheckerCanvas, makeGlowCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  Tiny tap-to-target arena. Click anywhere on the floor and the player
//  cube moves there at constant speed. Pickups (additive billboards) get
//  collected when the player overlaps them. Combines: camera helpers,
//  picking, blob shadows, billboards, lit + unlit + emissive, fog.
export default class MiniGameArenaScene extends Phaser.Scene
{
    create ()
    {
        const floorTex  = registerCanvasTexture(this, 'arena-floor',  makeFloorCanvas());
        const crateTex  = registerCanvasTexture(this, 'arena-crate',  makeCheckerCanvas(128, 16, '#ad7339', '#5b3a1a'));
        const pickupTex = registerCanvasTexture(this, 'arena-pickup', makeGlowCanvas(128));
        this._pickupTex = pickupTex;

        const camera = this.cameras3d.main;
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 100);
        camera.setFog(0x080a18, 8, 22);
        this.lights3d.preset('moody');
        this.lights3d.addPoint({
            color: 0xff8855, intensity: 1.6, range: 7,
            position: [ 0, 1.5, 0 ]
        });

        //  Floor + arena walls.
        this.floor = this.add3D.plane({
            texture: floorTex,
            scaleX: 18, scaleY: 1, scaleZ: 18
        });
        for (let i = 0; i < 4; i++)
        {
            const a = i * Math.PI / 2;
            this.add3D.cube({
                texture: crateTex, material: 'lit',
                x: Math.cos(a) * 8, y: 0.5, z: Math.sin(a) * 8,
                scaleX: i % 2 ? 1.6 : 14, scaleY: 1, scaleZ: i % 2 ? 14 : 1.6
            });
        }

        //  Player.
        this.player = this.add3D.cube({
            material: 'lit', color: [ 0.4, 0.85, 0.95, 1 ],
            x: 0, y: 0.5, z: 0, scale: 0.7,
            shading: 'flat', emissive: [ 0.05, 0.2, 0.3 ]
        });
        this.add3D.blobShadow(this.player, { y: 0.02, radius: 0.8, alpha: 0.55 });

        //  Pickups.
        this.pickups = [];
        this.spawnPickups(6);

        camera.follow(this.player, { offset: [ 0, 6, 8 ], lookAtOffset: [ 0, 0.5, 0 ] });

        this.target = { x: 0, z: 0 };
        this.input.on('pointerdown', (p) =>
        {
            const ray = this.cameras3d.main.getRay(p.x, p.y, this.scale.width, this.scale.height);
            //  Ray vs ground plane (y=0). t = -origin.y / direction.y.
            if (Math.abs(ray.direction.y) < 1e-4) { return; }
            const t = -ray.origin.y / ray.direction.y;
            if (t < 0) { return; }
            this.target.x = ray.origin.x + ray.direction.x * t;
            this.target.z = ray.origin.z + ray.direction.z * t;
        });

        this.score = 0;
        this.hudTick = makeHudThrottle();
    }

    spawnPickups (count)
    {
        for (let i = 0; i < count; i++)
        {
            const a = Math.random() * Math.PI * 2;
            const r = 1.5 + Math.random() * 5;
            const billboard = this.add3D.billboard({
                texture: this._pickupTex,
                material: 'unlit',
                transparent: true,
                blendMode: 'additive',
                depthWrite: false,
                emissive: [ 1, 0.85, 0.3 ], emissiveIntensity: 1.2,
                color: [ 1, 1, 1, 1 ],
                x: Math.cos(a) * r, y: 0.6, z: Math.sin(a) * r,
                scaleX: 0.9, scaleY: 0.9, scaleZ: 0.9
            });
            this.pickups.push(billboard);
        }
    }

    update (time, delta)
    {
        const dt = delta / 1000;

        //  Move player towards target.
        const dx = this.target.x - this.player.position.x;
        const dz = this.target.z - this.player.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist > 0.05)
        {
            const speed = 4;
            const step = Math.min(dist, speed * dt);
            this.player.position.x += (dx / dist) * step;
            this.player.position.z += (dz / dist) * step;
            this.player.rotation.y = Math.atan2(dx, dz);
        }

        //  Bob and spin pickups, harvest overlapping ones.
        const t = time / 1000;
        this.pickups = this.pickups.filter((pk) =>
        {
            pk.position.y = 0.6 + 0.15 * Math.sin(t * 3 + pk.position.x);

            const ddx = this.player.position.x - pk.position.x;
            const ddz = this.player.position.z - pk.position.z;
            if (ddx * ddx + ddz * ddz < 0.6)
            {
                pk.destroy();
                this.score++;
                if (this.pickups.length <= 1) { this.spawnPickups(6); }
                return false;
            }
            return true;
        });

        if (this.hudTick(delta))
        {
            setHud(this, [
                'Click anywhere on the floor to move · pickups grant points.',
                `score = ${this.score}    pickups left = ${this.pickups.length}`,
                'camera.follow(player) · raycast on ground plane · billboard pickups · blob shadow.'
            ], 'ok');
        }
    }
}
