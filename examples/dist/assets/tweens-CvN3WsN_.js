const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  ─── Tween recipes for 3D objects ─────────────────────────────────\r
//\r
//  Phaser's TweenManager is renderer-agnostic: it walks property names\r
//  on whatever target you hand it. Object3D / Mesh3D / Material expose\r
//  their state on regular properties (Vector3 for transforms, plain\r
//  numbers / arrays for materials), so every existing Tween pattern\r
//  applies — you just need to know *which* shape to point the tween\r
//  at. This scene lays out four cubes side-by-side, one per recipe,\r
//  and runs the four tweens in parallel forever so you can compare\r
//  the patterns visually.\r
export default class TweensScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'tween-floor', makeCheckerCanvas(128, 16, '#1c1d2a', '#2a2b3a'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 3.4, 9 ], [ 0, 0.4, 0 ]);\r
        this.lights3d.preset('studio');\r
        //  A second point light to give the emissive tween a moving\r
        //  reference highlight to fight against. Without it, recipe #3\r
        //  reads like a flat colour change instead of a glow pulse.\r
        this.lights3d.addPoint({ color: 0xffe6b0, intensity: 0.8, range: 12, position: [ 0, 4, 4 ] });\r
\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: 16, scaleY: 1, scaleZ: 8\r
        });\r
\r
        //  Four cubes in a row, all on the same Y so the eye reads\r
        //  them as siblings. Each owns its own colour so it stays\r
        //  identifiable through the animations.\r
        const baseY = 0.7;\r
        const spacing = 2.4;\r
        const startX = -((spacing * 3) / 2);\r
\r
        this.cube1 = this.add3D.cube({\r
            material: 'lit', color: [ 0.85, 0.4, 0.5, 1 ], shading: 'flat',\r
            x: startX, y: baseY, z: 0, scale: 1.0\r
        });\r
        this.cube2 = this.add3D.cube({\r
            material: 'lit', color: [ 0.4, 0.85, 1.0, 1 ], shading: 'flat',\r
            x: startX + spacing, y: baseY, z: 0, scale: 1.0\r
        });\r
        this.cube3 = this.add3D.cube({\r
            material: 'lit', color: [ 1.0, 0.85, 0.4, 1 ], shading: 'flat',\r
            //  Emissive starts off; the tween will pulse it.\r
            emissive: [ 1.0, 0.5, 0.1 ],\r
            emissiveIntensity: 0.0,\r
            x: startX + spacing * 2, y: baseY, z: 0, scale: 1.0\r
        });\r
        this.cube4 = this.add3D.cube({\r
            material: 'lit', color: [ 0.55, 1.0, 0.7, 1 ], shading: 'flat',\r
            x: startX + spacing * 3, y: baseY, z: 0, scale: 1.0\r
        });\r
\r
        //  ─── Recipe 1 — Tween a sub-object directly ───────────────\r
        //\r
        //  \`cube.position\` is a Vector3. Pointing the tween at it lets\r
        //  you animate \`x\` / \`y\` / \`z\` like any flat object. The\r
        //  cleanest path when you only need to touch one nested struct.\r
        this.tweens.add({\r
            targets: this.cube1.position,\r
            y: baseY + 1.2,\r
            duration: 900,\r
            ease: 'Sine.easeInOut',\r
            yoyo: true,\r
            repeat: -1\r
        });\r
\r
        //  ─── Recipe 2 — Dot notation on a parent target ───────────\r
        //\r
        //  Phaser's tween parser understands \`'rotation.y'\` and walks\r
        //  the sub-property at runtime. Useful when you want one tween\r
        //  to drive several nested fields in one declaration.\r
        this.tweens.add({\r
            targets: this.cube2,\r
            'rotation.y': Math.PI * 2,\r
            'position.y': baseY + 0.4,\r
            duration: 1600,\r
            ease: 'Cubic.easeInOut',\r
            yoyo: true,\r
            repeat: -1\r
        });\r
\r
        //  ─── Recipe 3 — Tween material state ──────────────────────\r
        //\r
        //  Material#emissiveIntensity is a plain number. Pointing the\r
        //  tween at \`cube.material\` makes the glow pulse without\r
        //  touching the transform. Combine with another tween on\r
        //  \`position\` if you also want the cube to bob.\r
        this.tweens.add({\r
            targets: this.cube3.material,\r
            emissiveIntensity: { from: 0.1, to: 1.4 },\r
            duration: 700,\r
            ease: 'Sine.easeInOut',\r
            yoyo: true,\r
            repeat: -1\r
        });\r
\r
        //  ─── Recipe 4 — \`onUpdate\` escape hatch ───────────────────\r
        //\r
        //  When the desired motion mixes several properties in a non-\r
        //  linear way (here: a Lissajous path that combines position +\r
        //  rotation), the cleanest path is to tween an abstract param\r
        //  \`t\` from 0 → 1 and rewrite the real properties inside\r
        //  \`onUpdate\`. The Tween still gives you easing, yoyo, repeat\r
        //  and chain support for free.\r
        const start = this.cube4.position.x;\r
        this.tweens.add({\r
            targets: { t: 0 },\r
            t: Math.PI * 2,\r
            duration: 2400,\r
            ease: 'Linear',\r
            repeat: -1,\r
            onUpdate: (_tween, target) =>\r
            {\r
                const t = target.t;\r
                this.cube4.position.set(\r
                    start + Math.cos(t) * 0.55,\r
                    baseY + Math.sin(t * 2) * 0.35,\r
                    Math.sin(t) * 0.4\r
                );\r
                this.cube4.rotation.x = t * 0.7;\r
                this.cube4.rotation.z = Math.sin(t) * 0.4;\r
            }\r
        });\r
\r
        this.hudTick = makeHudThrottle(150);\r
    }\r
\r
    update (time, delta)\r
    {\r
        //  Tweens drive everything; the scene just reports state.\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            setHud(this, [\r
                'Four Tween recipes running in parallel:',\r
                '  1. targets: cube.position        — direct sub-object   (pink)',\r
                '  2. targets: cube, "rotation.y"   — dot notation        (cyan)',\r
                '  3. targets: cube.material        — emissiveIntensity   (yellow)',\r
                '  4. targets: { t }, onUpdate(...) — Lissajous custom    (green)',\r
                \`meshesDrawn=\${stats.meshesDrawn}  drawCalls=\${stats.drawCalls}\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
