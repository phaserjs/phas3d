const n=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Khronos Fox. Three skeletal animations: 0 = Survey, 1 = Walk, 2 = Run.\r
//  Press [SPACE] to cycle through them; the AnimationMixer3D handles the\r
//  joint matrix uploads.\r
export default class GltfSkinnedScene extends Phaser.Scene\r
{\r
    preload ()\r
    {\r
        this.load.gltf('fox', 'assets/gltf/Fox/Fox.gltf');\r
    }\r
\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'fox-floor', makeFloorCanvas());\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 1.4, 1.4, 3 ], [ 0, 0.4, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        this.add3D.plane({\r
            texture: floorTex, x: 0, y: 0, z: 0,\r
            scaleX: 12, scaleY: 1, scaleZ: 12\r
        });\r
\r
        this.fox = this.add3D.gltf('fox', {\r
            scale: 0.012,\r
            y: 0,\r
            animation: 1                         //  walk\r
        });\r
\r
        this.clipIndex = 1;\r
        this.input.keyboard.on('keydown-SPACE', () =>\r
        {\r
            const asset = this.cache.gltf.get('fox');\r
            this.clipIndex = (this.clipIndex + 1) % asset.animations.length;\r
            const mixer = this.fox.mixer;\r
            mixer.stopAll();\r
            mixer.play(asset.animations[this.clipIndex].name);\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        if (this.fox) { this.fox.rotation.y += dt * 0.2; }\r
\r
        if (this.hudTick(delta))\r
        {\r
            const asset = this.cache.gltf.get('fox');\r
            const mixer = this.fox && this.fox.mixer;\r
            const action = mixer && mixer.getCurrentAction();\r
            const labels = asset.animations.map((a, i) => (i === this.clipIndex ? \`[\${a.name}]\` : a.name));\r
            setHud(this, [\r
                'Fox.gltf — linear blend skinning + 3 clips.',\r
                '[SPACE] cycles clips: ' + labels.join('  '),\r
                action ? \`current = \${action.clip.name} · t = \${action.time.toFixed(2)}s\` : ''\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{n as default};
