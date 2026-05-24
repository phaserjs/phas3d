const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Click anywhere to fire a ray from the cursor; the helper hits whatever\r
//  bounding sphere is in front. Hovered cube tints; clicked cube saves\r
//  itself as the active selection (drawn in yellow).\r
export default class PickingRaycastScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const crateTex = registerCanvasTexture(this, 'crate-pick', makeCheckerCanvas(128, 16, '#cccccc', '#3a3a4a'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 4, 6 ], [ 0, 0, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        this.add3D.plane({ color: [ 0.1, 0.12, 0.2, 1 ], scaleX: 14, scaleY: 1, scaleZ: 14 });\r
\r
        this.cubes = [];\r
        for (let i = 0; i < 9; i++)\r
        {\r
            const x = (i % 3 - 1) * 1.6;\r
            const z = (Math.floor(i / 3) - 1) * 1.6;\r
            const cube = this.add3D.cube({\r
                texture: crateTex, material: 'lit',\r
                x, y: 0.4, z, scale: 0.9\r
            });\r
            cube.name = \`crate-\${i}\`;\r
            this.cubes.push(cube);\r
        }\r
\r
        this.selected = null;\r
        this.input.on('pointermove', (p) => { this.lastPointer = p; });\r
        this.input.on('pointerdown', (p) =>\r
        {\r
            const hits = this.add3D.raycastFromPointer(p);\r
            const top = hits[0];\r
            if (top && top.object && top.object.material)\r
            {\r
                if (this.selected && this.selected !== top.object)\r
                {\r
                    this.selected.material.setColor(1, 1, 1, 1);\r
                }\r
                this.selected = top.object;\r
                top.object.material.setColor(1, 0.85, 0.3, 1);\r
            }\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        if (this.hudTick(delta))\r
        {\r
            const sel = this.selected ? this.selected.name : '(none)';\r
            const lp = this.lastPointer;\r
            const hint = lp\r
                ? \`pointer = (\${lp.x.toFixed(0)}, \${lp.y.toFixed(0)})\`\r
                : 'move the pointer over the canvas';\r
            setHud(this, [\r
                'this.add3D.raycastFromPointer(pointer) returns sorted hits',\r
                hint,\r
                \`selected: \${sel}\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
