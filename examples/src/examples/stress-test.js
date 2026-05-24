import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

const SPAWN_PER_CLICK = 50;
const MAX_CUBES = 4000;
const GRAVITY = -18;
const BOUNCE = 0.55;
const FRICTION = 0.985;
const FLOOR_Y = 0;
const ARENA_HALF = 8;

//  Click anywhere on the floor to spawn a cluster of physics-driven cubes
//  at the cursor; hold to keep spawning. Press [R] to clear them all. The
//  HUD reports live render stats (drawCalls, meshesDrawn, meshesCulled,
//  approximate fps), so it doubles as a quick stress-test for how many
//  individual draw calls the WEBGL3D pipeline can sustain on the current
//  GPU.
//
//  Each cube is a real `add3D.cube` with its own material; no instancing
//  yet, which is the honest performance ceiling at the moment.
export default class StressTestScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'stress-floor', makeFloorCanvas());
        const cubeTexA = registerCanvasTexture(this, 'stress-cube-a', makeCheckerCanvas(64, 8, '#ff6688', '#2e1a4f'));
        const cubeTexB = registerCanvasTexture(this, 'stress-cube-b', makeCheckerCanvas(64, 8, '#66ccff', '#1a2a4f'));
        const cubeTexC = registerCanvasTexture(this, 'stress-cube-c', makeCheckerCanvas(64, 8, '#ffe066', '#2e2a14'));
        this._textures = [ cubeTexA, cubeTexB, cubeTexC ];

        const camera = this.cameras3d.main;
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 200);
        camera.fixed([ 0, 8, 12 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');
        this.lights3d.addPoint({
            position: [ 0, 6, 0 ],
            color: 0xffe6b0, intensity: 1.2, range: 16
        });

        this.add3D.plane({
            texture: floorTex,
            scaleX: ARENA_HALF * 2 + 4, scaleY: 1, scaleZ: ARENA_HALF * 2 + 4
        });

        //  Static walls so the cluster keeps bouncing inside the arena.
        const wallColor = [ 0.35, 0.32, 0.45, 1 ];
        const w = ARENA_HALF;
        this.add3D.cube({ material: 'lit', color: wallColor, x:  w + 0.4, y: 0.6, z: 0,        scaleX: 0.4, scaleY: 1.2, scaleZ: w * 2 });
        this.add3D.cube({ material: 'lit', color: wallColor, x: -w - 0.4, y: 0.6, z: 0,        scaleX: 0.4, scaleY: 1.2, scaleZ: w * 2 });
        this.add3D.cube({ material: 'lit', color: wallColor, x: 0,        y: 0.6, z:  w + 0.4, scaleX: w * 2 + 0.8, scaleY: 1.2, scaleZ: 0.4 });
        this.add3D.cube({ material: 'lit', color: wallColor, x: 0,        y: 0.6, z: -w - 0.4, scaleX: w * 2 + 0.8, scaleY: 1.2, scaleZ: 0.4 });

        //  Live state.
        this.cubes = [];
        this.spawning = false;
        this.spawnPoint = { x: 0, z: 0 };
        this.totalSpawned = 0;
        this.fpsAcc = 0;
        this.fpsFrames = 0;
        this.fpsValue = 0;

        //  Ray-vs-ground plane (y=0) projection for the click.
        const projectPointer = (p) =>
        {
            const ray = camera.getRay(p.x, p.y, this.scale.width, this.scale.height);
            if (Math.abs(ray.direction.y) < 1e-4) { return null; }
            const t = -ray.origin.y / ray.direction.y;
            if (t < 0) { return null; }
            return {
                x: ray.origin.x + ray.direction.x * t,
                z: ray.origin.z + ray.direction.z * t
            };
        };

        this.input.on('pointerdown', (p) =>
        {
            const hit = projectPointer(p);
            if (!hit) { return; }
            this.spawnPoint = hit;
            this.spawning = true;
            this._spawnCluster(SPAWN_PER_CLICK);
        });
        this.input.on('pointermove', (p) =>
        {
            if (!this.spawning) { return; }
            const hit = projectPointer(p);
            if (hit) { this.spawnPoint = hit; }
        });
        this.input.on('pointerup',     () => { this.spawning = false; });
        this.input.on('pointerupoutside', () => { this.spawning = false; });

        this.input.keyboard.on('keydown-R', () => { this._reset(); });

        this.hudTick = makeHudThrottle(120);
    }

    _spawnCluster (count)
    {
        const slots = Math.min(count, MAX_CUBES - this.cubes.length);
        if (slots <= 0) { return; }

        const baseX = this.spawnPoint.x;
        const baseZ = this.spawnPoint.z;

        for (let i = 0; i < slots; i++)
        {
            const tex = this._textures[(this.totalSpawned + i) % this._textures.length];
            const cube = this.add3D.cube({
                texture: tex,
                material: 'lit',
                shading: 'flat',
                x: baseX + (Math.random() - 0.5) * 1.5,
                y: 6 + Math.random() * 2,
                z: baseZ + (Math.random() - 0.5) * 1.5,
                scale: 0.25 + Math.random() * 0.25
            });
            cube.rotation.x = Math.random() * Math.PI;
            cube.rotation.z = Math.random() * Math.PI;
            this.cubes.push({
                node: cube,
                vx: (Math.random() - 0.5) * 4,
                vy: -1 - Math.random() * 2,
                vz: (Math.random() - 0.5) * 4,
                spinX: (Math.random() - 0.5) * 6,
                spinY: (Math.random() - 0.5) * 6,
                spinZ: (Math.random() - 0.5) * 6
            });
        }
        this.totalSpawned += slots;
    }

    _reset ()
    {
        //  Mesh3D#destroy releases the GL buffers but does not unregister
        //  the node from `displayList3D`, so we drop it from the factory
        //  first to keep `_collect` from walking dead nodes.
        for (let i = 0; i < this.cubes.length; i++)
        {
            const node = this.cubes[i].node;
            this.add3D.remove(node);
            node.destroy();
        }
        this.cubes.length = 0;
        this.totalSpawned = 0;
    }

    update (time, delta)
    {
        const dt = Math.min(delta / 1000, 0.05);

        //  Continuous spawn while pointer is held (one cluster per ~80ms).
        if (this.spawning)
        {
            this._spawnHoldAcc = (this._spawnHoldAcc || 0) + delta;
            while (this._spawnHoldAcc >= 80)
            {
                this._spawnHoldAcc -= 80;
                this._spawnCluster(20);
            }
        }
        else
        {
            this._spawnHoldAcc = 0;
        }

        //  Cheap explicit-Euler physics: gravity, walls, floor bounce.
        const limit = ARENA_HALF;
        for (let i = 0; i < this.cubes.length; i++)
        {
            const c = this.cubes[i];
            const node = c.node;

            c.vy += GRAVITY * dt;
            node.position.x += c.vx * dt;
            node.position.y += c.vy * dt;
            node.position.z += c.vz * dt;

            if (node.position.y < FLOOR_Y + 0.2)
            {
                node.position.y = FLOOR_Y + 0.2;
                if (c.vy < 0) { c.vy = -c.vy * BOUNCE; }
                c.vx *= FRICTION;
                c.vz *= FRICTION;
            }
            if (node.position.x >  limit) { node.position.x =  limit; c.vx = -Math.abs(c.vx) * BOUNCE; }
            if (node.position.x < -limit) { node.position.x = -limit; c.vx =  Math.abs(c.vx) * BOUNCE; }
            if (node.position.z >  limit) { node.position.z =  limit; c.vz = -Math.abs(c.vz) * BOUNCE; }
            if (node.position.z < -limit) { node.position.z = -limit; c.vz =  Math.abs(c.vz) * BOUNCE; }

            node.rotation.x += c.spinX * dt;
            node.rotation.y += c.spinY * dt;
            node.rotation.z += c.spinZ * dt;
        }

        //  Smoothed fps for the HUD: average across the throttle window.
        this.fpsAcc += delta;
        this.fpsFrames++;
        if (this.fpsAcc >= 250)
        {
            this.fpsValue = (this.fpsFrames * 1000) / this.fpsAcc;
            this.fpsAcc = 0;
            this.fpsFrames = 0;
        }

        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            const fpsLabel = this.fpsValue ? this.fpsValue.toFixed(0) : '—';
            const cap = this.cubes.length >= MAX_CUBES ? '  (cap reached!)' : '';
            setHud(this, [
                'Click + drag on the floor to spawn cubes · [R] resets · cap = ' + MAX_CUBES,
                `live cubes      = ${this.cubes.length}${cap}`,
                `meshesDrawn     = ${stats.meshesDrawn}    drawCalls = ${stats.drawCalls}    culled = ${stats.meshesCulled}`,
                `~fps            = ${fpsLabel}`,
                'Tip: each cube is its own draw call — when fps tanks, that is the honest ceiling.'
            ], 'ok');
        }
    }
}
