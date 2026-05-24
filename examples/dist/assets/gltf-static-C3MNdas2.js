const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Khronos DamagedHelmet sample. The asset ships full PBR (metallic /\r
//  roughness / occlusion / normal / emissive). The minimal pipeline keeps\r
//  the bits it can model and surfaces the rest as \`material.downgrade[]\`,\r
//  visible in the HUD.\r
export default class GltfStaticScene extends Phaser.Scene\r
{\r
    preload ()\r
    {\r
        this.load.gltf('helmet', 'assets/gltf/DamagedHelmet/DamagedHelmet.gltf');\r
    }\r
\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(45, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 0.4, 4 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.setAmbient({ color: 0x303040, intensity: 0.7, enabled: true });\r
        this.lights3d.setDirectional({\r
            color: 0xfff0d0, intensity: 1.1,\r
            direction: [ -0.4, -0.6, -0.8 ], enabled: true\r
        });\r
        this.fillLight = this.lights3d.addPoint({\r
            color: 0x80a0ff, intensity: 1.0, range: 6,\r
            position: [ -2, 1, 2 ]\r
        });\r
\r
        this.helmet = this.add3D.gltf('helmet', {\r
            x: 0, y: 0, z: 0, scale: 1.4\r
        });\r
\r
        const asset = this.cache.gltf.get('helmet');\r
        const downgrades = [];\r
        for (const m of asset.materials)\r
        {\r
            if (m.downgrade && m.downgrade.length)\r
            {\r
                downgrades.push('  · ' + m.name + ': ' + m.downgrade.slice(0, 2).join(' / '));\r
            }\r
        }\r
        this.downgradeText = downgrades.length\r
            ? downgrades.slice(0, 4).join('\\n')\r
            : '  (no downgrades for this asset)';\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        if (this.helmet) { this.helmet.rotation.y += dt * 0.5; }\r
\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            const asset = this.cache.gltf.get('helmet');\r
            setHud(this, [\r
                'this.load.gltf("helmet", "assets/gltf/DamagedHelmet/DamagedHelmet.gltf")',\r
                'this.add3D.gltf("helmet", { scale: 1.4 })',\r
                \`tri=\${asset.stats.triangleCount} mats=\${asset.materials.length} drawCalls=\${stats.drawCalls}\`,\r
                'PBR downgrade notes:',\r
                this.downgradeText\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
