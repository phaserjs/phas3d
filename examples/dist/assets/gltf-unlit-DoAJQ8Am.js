const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Khronos UnlitTest. Declares \`KHR_materials_unlit\`, so the loader routes\r
//  it through the \`unlit_*\` shader family — lights have zero effect.\r
export default class GltfUnlitScene extends Phaser.Scene\r
{\r
    preload ()\r
    {\r
        this.load.gltf('unlit', 'assets/gltf/UnlitTest/UnlitTest.gltf');\r
    }\r
\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 0.6, 4 ], [ 0, 0, 0 ]);\r
\r
        //  Even with a moody preset, the unlit asset keeps its prelit look.\r
        this.lights3d.preset('moody');\r
\r
        this.root = this.add3D.gltf('unlit', { scale: 1.2 });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        if (this.root) { this.root.rotation.y += dt * 0.3; }\r
\r
        if (this.hudTick(delta))\r
        {\r
            const asset = this.cache.gltf.get('unlit');\r
            const unlitMats = asset.materials.filter((m) => m.unlit).length;\r
            setHud(this, [\r
                'UnlitTest.gltf — KHR_materials_unlit',\r
                \`\${unlitMats} / \${asset.materials.length} materials routed through unlit_*\`,\r
                'Try toggling the lights3d preset: nothing changes (the lighting rig is bypassed).'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
