import { setHud, makeHudThrottle } from '../common/hud.js';
import { makeCheckerCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

const SPAWN_PER_CLICK = 1000;
const MAX_CUBES = 100000;
const GRAVITY = -18;
const BOUNCE = 0.55;
const FRICTION = 0.985;
const FLOOR_Y = 0;
const ARENA_HALF = 12;

//  Same physics sandbox as `stress-test`, but every cube lives inside a
//  single `InstancedMesh3D`. The whole batch draws in **one** GL call
//  regardless of `count`, so the CPU ceiling jumps from ~3k to 50k+ on
//  the same hardware. This is the example to compare side by side with
//  `#/stress-test` to see what GPU instancing buys you.
//
//  Click + drag spawns 1000 cubes per click; [R] resets. The HUD shows
//  `drawCalls = 2` (floor + walls + the instanced batch), no matter how
//  many cubes are on screen.
export default class InstancedCubesScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'inst-floor', makeFloorCanvas());
        const cubeTex  = registerCanvasTexture(this, 'inst-cube',  makeCheckerCanvas(64, 8, '#ffffff', '#1f1f33'));

        const camera = this.cameras3d.main;
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 200);
        camera.fixed([ 0, 12, 18 ], [ 0, 0, 0 ]);
        this.lights3d.preset('studio');
        this.lights3d.addPoint({
            position: [ 0, 8, 0 ],
            color: 0xffe6b0, intensity: 1.4, range: 24
        });

        //  Static scenery: floor + four walls (5 draw calls). The
        //  instanced batch adds *one* more draw call no matter how many
        //  cubes live in it.
        this.add3D.plane({
            texture: floorTex,
            scaleX: ARENA_HALF * 2 + 4, scaleY: 1, scaleZ: ARENA_HALF * 2 + 4
        });
        const wallColor = [ 0.32, 0.30, 0.42, 1 ];
        const w = ARENA_HALF;
        this.add3D.cube({ material: 'lit', color: wallColor, x:  w + 0.4, y: 1.0, z: 0,        scaleX: 0.4, scaleY: 2.0, scaleZ: w * 2 });
        this.add3D.cube({ material: 'lit', color: wallColor, x: -w - 0.4, y: 1.0, z: 0,        scaleX: 0.4, scaleY: 2.0, scaleZ: w * 2 });
        this.add3D.cube({ material: 'lit', color: wallColor, x: 0,        y: 1.0, z:  w + 0.4, scaleX: w * 2 + 0.8, scaleY: 2.0, scaleZ: 0.4 });
        this.add3D.cube({ material: 'lit', color: wallColor, x: 0,        y: 1.0, z: -w - 0.4, scaleX: w * 2 + 0.8, scaleY: 2.0, scaleZ: 0.4 });

        //  The whole cube swarm: one mesh, one material, one VAO.
        //  `useColors: true` allocates a per-instance RGB buffer so each
        //  cube can carry its own tint.
        this.batch = this.add3D.instancedCube({
            texture: cubeTex,
            material: 'lit',
            shading: 'flat',
            maxInstances: MAX_CUBES,
            useColors: true,
            count: 0
        });
        //  Larger bound so the whole batch passes the per-mesh frustum
        //  test even when cubes are far from the spawn point. Per-instance
        //  culling is not implemented (the whole batch is one drawable).
        this.batch.boundingSphere = { center: [ 0, 0, 0 ], radius: ARENA_HALF * 1.8 };

        //  Per-instance simulation state. The `data` array runs in lock-step
        //  with `batch.instanceMatrices` so a single index keeps both in sync.
        this.data = new Array(MAX_CUBES);

        this.spawning = false;
        this.spawnPoint = { x: 0, z: 0 };
        this.fpsAcc = 0;
        this.fpsFrames = 0;
        this.fpsValue = 0;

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
        const free = MAX_CUBES - this.batch.count;
        const slots = Math.min(count, free);
        if (slots <= 0) { return; }

        const baseX = this.spawnPoint.x;
        const baseZ = this.spawnPoint.z;
        const palette = [ [ 1, 0.4, 0.55 ], [ 0.4, 0.8, 1 ], [ 1, 0.85, 0.4 ], [ 0.55, 1, 0.6 ] ];

        for (let i = 0; i < slots; i++)
        {
            const idx = this.batch.count;
            const scale = 0.18 + Math.random() * 0.22;
            const x = baseX + (Math.random() - 0.5) * 2;
            const y = 8 + Math.random() * 2;
            const z = baseZ + (Math.random() - 0.5) * 2;
            this.batch.setPositionScaleAt(idx, x, y, z, scale);

            const c = palette[(idx >> 4) % palette.length];
            this.batch.setColorAt(idx, c[0], c[1], c[2]);

            this.data[idx] = {
                vx: (Math.random() - 0.5) * 4,
                vy: -1 - Math.random() * 2,
                vz: (Math.random() - 0.5) * 4,
                scale: scale
            };
            this.batch.count++;
        }
    }

    _reset ()
    {
        //  Just rewind `count` — the matrix buffer keeps its data, but
        //  the renderer only draws the first `count` slots.
        this.batch.count = 0;
        this.batch.instancesDirty = true;
    }

    update (time, delta)
    {
        const dt = Math.min(delta / 1000, 0.05);

        if (this.spawning)
        {
            this._spawnHoldAcc = (this._spawnHoldAcc || 0) + delta;
            while (this._spawnHoldAcc >= 80)
            {
                this._spawnHoldAcc -= 80;
                this._spawnCluster(500);
            }
        }
        else
        {
            this._spawnHoldAcc = 0;
        }

        //  Step physics directly against the matrix buffer to avoid an
        //  extra typed-array per cube. Each instance matrix is column-
        //  major; element [12..14] is the translation.
        const mats = this.batch.instanceMatrices;
        const limit = ARENA_HALF;
        const count = this.batch.count;
        for (let i = 0; i < count; i++)
        {
            const o = i * 16;
            const d = this.data[i];
            d.vy += GRAVITY * dt;

            mats[o + 12] += d.vx * dt;
            mats[o + 13] += d.vy * dt;
            mats[o + 14] += d.vz * dt;

            const halfH = d.scale;
            if (mats[o + 13] < FLOOR_Y + halfH)
            {
                mats[o + 13] = FLOOR_Y + halfH;
                if (d.vy < 0) { d.vy = -d.vy * BOUNCE; }
                d.vx *= FRICTION;
                d.vz *= FRICTION;
            }
            if (mats[o + 12] >  limit) { mats[o + 12] =  limit; d.vx = -Math.abs(d.vx) * BOUNCE; }
            if (mats[o + 12] < -limit) { mats[o + 12] = -limit; d.vx =  Math.abs(d.vx) * BOUNCE; }
            if (mats[o + 14] >  limit) { mats[o + 14] =  limit; d.vz = -Math.abs(d.vz) * BOUNCE; }
            if (mats[o + 14] < -limit) { mats[o + 14] =  Math.abs(d.vz) * BOUNCE; }
        }
        if (count > 0) { this.batch.instancesDirty = true; }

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
            const cap = this.batch.count >= MAX_CUBES ? '  (cap reached!)' : '';
            setHud(this, [
                'Click + drag to spawn — [R] resets — single InstancedMesh3D, max ' + MAX_CUBES,
                `instances      = ${this.batch.count}${cap}`,
                `meshesDrawn    = ${stats.meshesDrawn}    drawCalls = ${stats.drawCalls}    culled = ${stats.meshesCulled}`,
                `~fps           = ${fpsLabel}`,
                'Compare against #/stress-test — same physics, but one draw call here vs. one per cube there.'
            ], 'ok');
        }
    }
}
