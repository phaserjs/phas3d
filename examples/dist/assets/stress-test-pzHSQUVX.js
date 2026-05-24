const n=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
const SPAWN_PER_CLICK = 50;\r
const MAX_CUBES = 4000;\r
const GRAVITY = -18;\r
const BOUNCE = 0.55;\r
const FRICTION = 0.985;\r
const FLOOR_Y = 0;\r
const ARENA_HALF = 8;\r
\r
//  Click anywhere on the floor to spawn a cluster of physics-driven cubes\r
//  at the cursor; hold to keep spawning. Press [R] to clear them all. The\r
//  HUD reports live render stats (drawCalls, meshesDrawn, meshesCulled,\r
//  approximate fps), so it doubles as a quick stress-test for how many\r
//  individual draw calls the WEBGL3D pipeline can sustain on the current\r
//  GPU.\r
//\r
//  Each cube is a real \`add3D.cube\` with its own material; no instancing\r
//  yet, which is the honest performance ceiling at the moment.\r
export default class StressTestScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'stress-floor', makeFloorCanvas());\r
        const cubeTexA = registerCanvasTexture(this, 'stress-cube-a', makeCheckerCanvas(64, 8, '#ff6688', '#2e1a4f'));\r
        const cubeTexB = registerCanvasTexture(this, 'stress-cube-b', makeCheckerCanvas(64, 8, '#66ccff', '#1a2a4f'));\r
        const cubeTexC = registerCanvasTexture(this, 'stress-cube-c', makeCheckerCanvas(64, 8, '#ffe066', '#2e2a14'));\r
        this._textures = [ cubeTexA, cubeTexB, cubeTexC ];\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 200);\r
        camera.fixed([ 0, 8, 12 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
        this.lights3d.addPoint({\r
            position: [ 0, 6, 0 ],\r
            color: 0xffe6b0, intensity: 1.2, range: 16\r
        });\r
\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: ARENA_HALF * 2 + 4, scaleY: 1, scaleZ: ARENA_HALF * 2 + 4\r
        });\r
\r
        //  Static walls so the cluster keeps bouncing inside the arena.\r
        const wallColor = [ 0.35, 0.32, 0.45, 1 ];\r
        const w = ARENA_HALF;\r
        this.add3D.cube({ material: 'lit', color: wallColor, x:  w + 0.4, y: 0.6, z: 0,        scaleX: 0.4, scaleY: 1.2, scaleZ: w * 2 });\r
        this.add3D.cube({ material: 'lit', color: wallColor, x: -w - 0.4, y: 0.6, z: 0,        scaleX: 0.4, scaleY: 1.2, scaleZ: w * 2 });\r
        this.add3D.cube({ material: 'lit', color: wallColor, x: 0,        y: 0.6, z:  w + 0.4, scaleX: w * 2 + 0.8, scaleY: 1.2, scaleZ: 0.4 });\r
        this.add3D.cube({ material: 'lit', color: wallColor, x: 0,        y: 0.6, z: -w - 0.4, scaleX: w * 2 + 0.8, scaleY: 1.2, scaleZ: 0.4 });\r
\r
        //  Live state.\r
        this.cubes = [];\r
        this.spawning = false;\r
        this.spawnPoint = { x: 0, z: 0 };\r
        this.totalSpawned = 0;\r
        this.fpsAcc = 0;\r
        this.fpsFrames = 0;\r
        this.fpsValue = 0;\r
\r
        //  Ray-vs-ground plane (y=0) projection for the click.\r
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
        const slots = Math.min(count, MAX_CUBES - this.cubes.length);\r
        if (slots <= 0) { return; }\r
\r
        const baseX = this.spawnPoint.x;\r
        const baseZ = this.spawnPoint.z;\r
\r
        for (let i = 0; i < slots; i++)\r
        {\r
            const tex = this._textures[(this.totalSpawned + i) % this._textures.length];\r
            const cube = this.add3D.cube({\r
                texture: tex,\r
                material: 'lit',\r
                shading: 'flat',\r
                x: baseX + (Math.random() - 0.5) * 1.5,\r
                y: 6 + Math.random() * 2,\r
                z: baseZ + (Math.random() - 0.5) * 1.5,\r
                scale: 0.25 + Math.random() * 0.25\r
            });\r
            cube.rotation.x = Math.random() * Math.PI;\r
            cube.rotation.z = Math.random() * Math.PI;\r
            this.cubes.push({\r
                node: cube,\r
                vx: (Math.random() - 0.5) * 4,\r
                vy: -1 - Math.random() * 2,\r
                vz: (Math.random() - 0.5) * 4,\r
                spinX: (Math.random() - 0.5) * 6,\r
                spinY: (Math.random() - 0.5) * 6,\r
                spinZ: (Math.random() - 0.5) * 6\r
            });\r
        }\r
        this.totalSpawned += slots;\r
    }\r
\r
    _reset ()\r
    {\r
        //  Mesh3D#destroy releases the GL buffers but does not unregister\r
        //  the node from \`displayList3D\`, so we drop it from the factory\r
        //  first to keep \`_collect\` from walking dead nodes.\r
        for (let i = 0; i < this.cubes.length; i++)\r
        {\r
            const node = this.cubes[i].node;\r
            this.add3D.remove(node);\r
            node.destroy();\r
        }\r
        this.cubes.length = 0;\r
        this.totalSpawned = 0;\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = Math.min(delta / 1000, 0.05);\r
\r
        //  Continuous spawn while pointer is held (one cluster per ~80ms).\r
        if (this.spawning)\r
        {\r
            this._spawnHoldAcc = (this._spawnHoldAcc || 0) + delta;\r
            while (this._spawnHoldAcc >= 80)\r
            {\r
                this._spawnHoldAcc -= 80;\r
                this._spawnCluster(20);\r
            }\r
        }\r
        else\r
        {\r
            this._spawnHoldAcc = 0;\r
        }\r
\r
        //  Cheap explicit-Euler physics: gravity, walls, floor bounce.\r
        const limit = ARENA_HALF;\r
        for (let i = 0; i < this.cubes.length; i++)\r
        {\r
            const c = this.cubes[i];\r
            const node = c.node;\r
\r
            c.vy += GRAVITY * dt;\r
            node.position.x += c.vx * dt;\r
            node.position.y += c.vy * dt;\r
            node.position.z += c.vz * dt;\r
\r
            if (node.position.y < FLOOR_Y + 0.2)\r
            {\r
                node.position.y = FLOOR_Y + 0.2;\r
                if (c.vy < 0) { c.vy = -c.vy * BOUNCE; }\r
                c.vx *= FRICTION;\r
                c.vz *= FRICTION;\r
            }\r
            if (node.position.x >  limit) { node.position.x =  limit; c.vx = -Math.abs(c.vx) * BOUNCE; }\r
            if (node.position.x < -limit) { node.position.x = -limit; c.vx =  Math.abs(c.vx) * BOUNCE; }\r
            if (node.position.z >  limit) { node.position.z =  limit; c.vz = -Math.abs(c.vz) * BOUNCE; }\r
            if (node.position.z < -limit) { node.position.z = -limit; c.vz =  Math.abs(c.vz) * BOUNCE; }\r
\r
            node.rotation.x += c.spinX * dt;\r
            node.rotation.y += c.spinY * dt;\r
            node.rotation.z += c.spinZ * dt;\r
        }\r
\r
        //  Smoothed fps for the HUD: average across the throttle window.\r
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
            const cap = this.cubes.length >= MAX_CUBES ? '  (cap reached!)' : '';\r
            setHud(this, [\r
                'Click + drag on the floor to spawn cubes · [R] resets · cap = ' + MAX_CUBES,\r
                \`live cubes      = \${this.cubes.length}\${cap}\`,\r
                \`meshesDrawn     = \${stats.meshesDrawn}    drawCalls = \${stats.drawCalls}    culled = \${stats.meshesCulled}\`,\r
                \`~fps            = \${fpsLabel}\`,\r
                'Tip: each cube is its own draw call — when fps tanks, that is the honest ceiling.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{n as default};
