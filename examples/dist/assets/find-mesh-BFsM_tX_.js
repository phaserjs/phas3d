const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Walks the Fox glTF, lists every mesh by name, and tints the matching\r
//  one yellow when the user picks it from the [N]ext / [P]rev cycle.\r
export default class FindMeshScene extends Phaser.Scene\r
{\r
    preload ()\r
    {\r
        this.load.gltf('fox-find', 'assets/gltf/Fox/Fox.gltf');\r
    }\r
\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 1.4, 1.6, 3 ], [ 0, 0.4, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        this.fox = this.add3D.gltf('fox-find', { scale: 0.012, animation: 1 });\r
\r
        this.meshes = this.fox.findMeshes(() => true);\r
        this.cycleIndex = 0;\r
        this.applySelection();\r
\r
        this.input.keyboard.on('keydown-N', () => { this.cycleIndex = (this.cycleIndex + 1) % this.meshes.length; this.applySelection(); });\r
        this.input.keyboard.on('keydown-P', () => { this.cycleIndex = (this.cycleIndex - 1 + this.meshes.length) % this.meshes.length; this.applySelection(); });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    applySelection ()\r
    {\r
        if (!this.meshes || !this.meshes.length) { return; }\r
        this.meshes.forEach((m, i) =>\r
        {\r
            if (i === this.cycleIndex) { m.material.setColor(1.0, 0.85, 0.2, 1); }\r
            else { m.material.setColor(1, 1, 1, 1); }\r
        });\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        if (this.fox) { this.fox.rotation.y += dt * 0.2; }\r
\r
        if (this.hudTick(delta))\r
        {\r
            const target = this.meshes[this.cycleIndex];\r
            const names = this.meshes.map((m, i) => (i === this.cycleIndex ? \`[\${m.name || 'unnamed'}]\` : (m.name || 'unnamed')));\r
            setHud(this, [\r
                'this.fox.findMeshes(predicate) walks the glTF root and returns Mesh3D leaves',\r
                '[N] / [P] cycle through ' + this.meshes.length + ' meshes',\r
                'meshes: ' + names.join('  '),\r
                target ? \`tinted: \${target.name || 'unnamed'}\` : ''\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
