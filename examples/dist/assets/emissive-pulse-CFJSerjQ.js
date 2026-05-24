const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeGlowCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Three columns: a flat lit cube, a lit cube with constant emissive, and\r
//  a lit cube whose emissive intensity pulses with sin(time). All three\r
//  share the same lighting rig so the contribution of \`emissive\` is easy\r
//  to read.\r
export default class EmissivePulseScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const glowTex = registerCanvasTexture(this, 'emissive-glow', makeGlowCanvas(64));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.5, 5.5 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.setAmbient({ color: 0x101020, intensity: 0.8, enabled: true });\r
        this.lights3d.setDirectional({ color: 0x88aaff, intensity: 0.4, direction: [ -0.3, -1, -0.4 ], enabled: true });\r
\r
        this.flat = this.add3D.cube({\r
            material: 'lit',\r
            color: [ 0.9, 0.4, 0.5, 1 ],\r
            x: -2.2, y: 0, z: 0, scale: 1.0\r
        });\r
\r
        this.steady = this.add3D.cube({\r
            material: 'lit',\r
            color: [ 0.9, 0.4, 0.5, 1 ],\r
            emissive: [ 0.9, 0.2, 0.4 ],\r
            emissiveIntensity: 0.6,\r
            x: 0, y: 0, z: 0, scale: 1.0\r
        });\r
\r
        this.pulsing = this.add3D.cube({\r
            material: 'lit',\r
            color: [ 0.9, 0.4, 0.5, 1 ],\r
            texture: glowTex,\r
            emissive: [ 1.0, 0.6, 0.3 ],\r
            emissiveIntensity: 0.0,\r
            emissiveTexture: glowTex,\r
            x: 2.2, y: 0, z: 0, scale: 1.0\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        const t = time / 1000;\r
\r
        [ this.flat, this.steady, this.pulsing ].forEach((c, i) =>\r
        {\r
            c.rotation.x += dt * 0.4;\r
            c.rotation.y += dt * (0.4 + i * 0.15);\r
        });\r
\r
        this.pulsing.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 2.5);\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'Left:   no emissive',\r
                'Center: emissive=[0.9, 0.2, 0.4], intensity=0.6 (steady)',\r
                \`Right:  emissive=[1, 0.6, 0.3] · emissiveTexture · intensity=\${this.pulsing.material.emissiveIntensity.toFixed(2)} (sin pulse)\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
