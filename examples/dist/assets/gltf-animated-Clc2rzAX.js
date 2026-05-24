const t=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Khronos BoxAnimated. The asset carries a single TRS animation that the\r
//  AnimationMixer3D plays automatically when \`animation: true\` is passed.\r
export default class GltfAnimatedScene extends Phaser.Scene\r
{\r
    preload ()\r
    {\r
        this.load.gltf('animbox', 'assets/gltf/BoxAnimated/BoxAnimated.gltf');\r
    }\r
\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(45, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.5, 4 ], [ 0, 0.4, 0 ]);\r
        this.lights3d.preset('studio');\r
\r
        this.root = this.add3D.gltf('animbox', {\r
            scale: 0.6,\r
            y: -0.2,\r
            animation: true                  //  auto-play the first clip\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        if (this.hudTick(delta))\r
        {\r
            const asset = this.cache.gltf.get('animbox');\r
            const mixer = this.root && this.root.mixer;\r
            const action = mixer && mixer.getCurrentAction();\r
            setHud(this, [\r
                'add3D.gltf("animbox", { animation: true }) — auto-plays clip[0]',\r
                \`clips: \${asset.stats.animationCount}  current: \${action ? action.clip.name : '(none)'}\`,\r
                action ? \`time = \${action.time.toFixed(2)} / \${action.clip.duration.toFixed(2)} s\` : ''\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{t as default};
