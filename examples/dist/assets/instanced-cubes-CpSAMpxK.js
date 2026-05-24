const n=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
const SPAWN_PER_CLICK = 1000;\r
const MAX_CUBES = 100000;\r
const GRAVITY = -18;\r
const BOUNCE = 0.55;\r
const FRICTION = 0.985;\r
const FLOOR_Y = 0;\r
const ARENA_HALF = 12;\r
\r
//  Same physics sandbox as \`stress-test\`, but every cube lives inside a\r
//  single \`InstancedMesh3D\`. The whole batch draws in **one** GL call\r
//  regardless of \`count\`, so the CPU ceiling jumps from ~3k to 50k+ on\r
//  the same hardware. This is the example to compare side by side with\r
//  \`#/stress-test\` to see what GPU instancing buys you.\r
//\r
//  Click + drag spawns 1000 cubes per click; [R] resets. The HUD shows\r
//  \`drawCalls = 2\` (floor + walls + the instanced batch), no matter how\r
//  many cubes are on screen.\r
export default class InstancedCubesScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'inst-floor', makeFloorCanvas());\r
        const cubeTex  = registerCanvasTexture(this, 'inst-cube',  makeCheckerCanvas(64, 8, '#ffffff', '#1f1f33'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 200);\r
        camera.fixed([ 0, 12, 18 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
        this.lights3d.addPoint({\r
            position: [ 0, 8, 0 ],\r
            color: 0xffe6b0, intensity: 1.4, range: 24\r
        });\r
\r
        //  Static scenery: floor + four walls (5 draw calls). The\r
        //  instanced batch adds *one* more draw call no matter how many\r
        //  cubes live in it.\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: ARENA_HALF * 2 + 4, scaleY: 1, scaleZ: ARENA_HALF * 2 + 4\r
        });\r
        const wallColor = [ 0.32, 0.30, 0.42, 1 ];\r
        const w = ARENA_HALF;\r
        this.add3D.cube({ material: 'lit', color: wallColor, x:  w + 0.4, y: 1.0, z: 0,        scaleX: 0.4, scaleY: 2.0, scaleZ: w * 2 });\r
        this.add3D.cube({ material: 'lit', color: wallColor, x: -w - 0.4, y: 1.0, z: 0,        scaleX: 0.4, scaleY: 2.0, scaleZ: w * 2 });\r
        this.add3D.cube({ material: 'lit', color: wallColor, x: 0,        y: 1.0, z:  w + 0.4, scaleX: w * 2 + 0.8, scaleY: 2.0, scaleZ: 0.4 });\r
        this.add3D.cube({ material: 'lit', color: wallColor, x: 0,        y: 1.0, z: -w - 0.4, scaleX: w * 2 + 0.8, scaleY: 2.0, scaleZ: 0.4 });\r
\r
        //  The whole cube swarm: one mesh, one material, one VAO.\r
        //  \`useColors: true\` allocates a per-instance RGB buffer so each\r
        //  cube can carry its own tint.\r
        this.batch = this.add3D.instancedCube({\r
            texture: cubeTex,\r
            material: 'lit',\r
            shading: 'flat',\r
            maxInstances: MAX_CUBES,\r
            useColors: true,\r
            count: 0\r
        });\r
        //  Larger bound so the whole batch passes the per-mesh frustum\r
        //  test even when cubes are far from the spawn point. Per-instance\r
        //  culling is not implemented (the whole batch is one drawable).\r
        this.batch.boundingSphere = { center: [ 0, 0, 0 ], radius: ARENA_HALF * 1.8 };\r
\r
        //  Per-instance simulation state. The \`data\` array runs in lock-step\r
        //  with \`batch.instanceMatrices\` so a single index keeps both in sync.\r
        this.data = new Array(MAX_CUBES);\r
\r
        this.spawning = false;\r
        this.spawnPoint = { x: 0, z: 0 };\r
        this.fpsAcc = 0;\r
        this.fpsFrames = 0;\r
        this.fpsValue = 0;\r
\r
        const projectPointer = (p) =>\r
        {\r
            const ray = camera.getRay(p.x, p.y, this.scale.width, this.scale.height);\r
            if (Math.abs(ray.direction.y) < 1e-4) { return null; }\r
            const t = -ray.origin.y / ray.direction.y;\r
            if (t < 0) { return null; }\r
            return {\r
                x: ray.origin.x + ray.direction.x * t,\r
                z: ray.origin.z + ray.direction.z * t\r
            };\r
        };\r
\r
        this.input.on('pointerdown', (p) =>\r
        {\r
            const hit = projectPointer(p);\r
            if (!hit) { return; }\r
            this.spawnPoint = hit;\r
            this.spawning = true;\r
            this._spawnCluster(SPAWN_PER_CLICK);\r
        });\r
        this.input.on('pointermove', (p) =>\r
        {\r
            if (!this.spawning) { return; }\r
            const hit = projectPointer(p);\r
            if (hit) { this.spawnPoint = hit; }\r
        });\r
        this.input.on('pointerup',     () => { this.spawning = false; });\r
        this.input.on('pointerupoutside', () => { this.spawning = false; });\r
\r
        this.input.keyboard.on('keydown-R', () => { this._reset(); });\r
\r
        this.hudTick = makeHudThrottle(120);\r
    }\r
\r
    _spawnCluster (count)\r
    {\r
        const free = MAX_CUBES - this.batch.count;\r
        const slots = Math.min(count, free);\r
        if (slots <= 0) { return; }\r
\r
        const baseX = this.spawnPoint.x;\r
        const baseZ = this.spawnPoint.z;\r
        const palette = [ [ 1, 0.4, 0.55 ], [ 0.4, 0.8, 1 ], [ 1, 0.85, 0.4 ], [ 0.55, 1, 0.6 ] ];\r
\r
        for (let i = 0; i < slots; i++)\r
        {\r
            const idx = this.batch.count;\r
            const scale = 0.18 + Math.random() * 0.22;\r
            const x = baseX + (Math.random() - 0.5) * 2;\r
            const y = 8 + Math.random() * 2;\r
            const z = baseZ + (Math.random() - 0.5) * 2;\r
            this.batch.setPositionScaleAt(idx, x, y, z, scale);\r
\r
            const c = palette[(idx >> 4) % palette.length];\r
            this.batch.setColorAt(idx, c[0], c[1], c[2]);\r
\r
            this.data[idx] = {\r
                vx: (Math.random() - 0.5) * 4,\r
                vy: -1 - Math.random() * 2,\r
                vz: (Math.random() - 0.5) * 4,\r
                scale: scale\r
            };\r
            this.batch.count++;\r
        }\r
    }\r
\r
    _reset ()\r
    {\r
        //  Just rewind \`count\` — the matrix buffer keeps its data, but\r
        //  the renderer only draws the first \`count\` slots.\r
        this.batch.count = 0;\r
        this.batch.instancesDirty = true;\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = Math.min(delta / 1000, 0.05);\r
\r
        if (this.spawning)\r
        {\r
            this._spawnHoldAcc = (this._spawnHoldAcc || 0) + delta;\r
            while (this._spawnHoldAcc >= 80)\r
            {\r
                this._spawnHoldAcc -= 80;\r
                this._spawnCluster(500);\r
            }\r
        }\r
        else\r
        {\r
            this._spawnHoldAcc = 0;\r
        }\r
\r
        //  Step physics directly against the matrix buffer to avoid an\r
        //  extra typed-array per cube. Each instance matrix is column-\r
        //  major; element [12..14] is the translation.\r
        const mats = this.batch.instanceMatrices;\r
        const limit = ARENA_HALF;\r
        const count = this.batch.count;\r
        for (let i = 0; i < count; i++)\r
        {\r
            const o = i * 16;\r
            const d = this.data[i];\r
            d.vy += GRAVITY * dt;\r
\r
            mats[o + 12] += d.vx * dt;\r
            mats[o + 13] += d.vy * dt;\r
            mats[o + 14] += d.vz * dt;\r
\r
            const halfH = d.scale;\r
            if (mats[o + 13] < FLOOR_Y + halfH)\r
            {\r
                mats[o + 13] = FLOOR_Y + halfH;\r
                if (d.vy < 0) { d.vy = -d.vy * BOUNCE; }\r
                d.vx *= FRICTION;\r
                d.vz *= FRICTION;\r
            }\r
            if (mats[o + 12] >  limit) { mats[o + 12] =  limit; d.vx = -Math.abs(d.vx) * BOUNCE; }\r
            if (mats[o + 12] < -limit) { mats[o + 12] = -limit; d.vx =  Math.abs(d.vx) * BOUNCE; }\r
            if (mats[o + 14] >  limit) { mats[o + 14] =  limit; d.vz = -Math.abs(d.vz) * BOUNCE; }\r
            if (mats[o + 14] < -limit) { mats[o + 14] =  Math.abs(d.vz) * BOUNCE; }\r
        }\r
        if (count > 0) { this.batch.instancesDirty = true; }\r
\r
        this.fpsAcc += delta;\r
        this.fpsFrames++;\r
        if (this.fpsAcc >= 250)\r
        {\r
            this.fpsValue = (this.fpsFrames * 1000) / this.fpsAcc;\r
            this.fpsAcc = 0;\r
            this.fpsFrames = 0;\r
        }\r
\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            const fpsLabel = this.fpsValue ? this.fpsValue.toFixed(0) : '—';\r
            const cap = this.batch.count >= MAX_CUBES ? '  (cap reached!)' : '';\r
            setHud(this, [\r
                'Click + drag to spawn — [R] resets — single InstancedMesh3D, max ' + MAX_CUBES,\r
                \`instances      = \${this.batch.count}\${cap}\`,\r
                \`meshesDrawn    = \${stats.meshesDrawn}    drawCalls = \${stats.drawCalls}    culled = \${stats.meshesCulled}\`,\r
                \`~fps           = \${fpsLabel}\`,\r
                'Compare against #/stress-test — same physics, but one draw call here vs. one per cube there.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{n as default};
