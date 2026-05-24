const n=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Five cubes with growing shininess. Same diffuse colour, same lights,\r
//  only \`Material#shininess\` changes. A pair of point lights orbits so the\r
//  Blinn-Phong highlights skate around all five.\r
export default class SpecularScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(50, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 1.0, 6.0 ], [ 0, 0, 0 ]);\r
\r
        this.lights3d.setAmbient({ color: 0x111120, intensity: 0.6, enabled: true });\r
        this.lights3d.setDirectional({ enabled: false, intensity: 0 });\r
        this.lampA = this.lights3d.addPoint({ color: 0xfff3c0, intensity: 1.6, range: 6, position: [ 0, 2, 1 ] });\r
        this.lampB = this.lights3d.addPoint({ color: 0xc0d8ff, intensity: 1.4, range: 6, position: [ 0, 2, -1 ] });\r
\r
        this.cubes = [];\r
        const shininesses = [ 4, 16, 64, 256, 1024 ];\r
        for (let i = 0; i < shininesses.length; i++)\r
        {\r
            const cube = this.add3D.cube({\r
                material: 'lit',\r
                color: [ 0.55, 0.62, 0.78, 1 ],\r
                shading: 'smooth',\r
                specular: [ 0.85, 0.85, 0.95 ],\r
                shininess: shininesses[i],\r
                x: -4 + i * 2, y: 0, z: 0, scale: 1.1\r
            });\r
            this.cubes.push({ cube, shininess: shininesses[i] });\r
        }\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        const t = time / 1000;\r
\r
        this.cubes.forEach(({ cube }, i) => { cube.rotation.y += dt * (0.4 + i * 0.05); });\r
\r
        this.lampA.setPosition(Math.cos(t) * 4, 1.4, 1.5);\r
        this.lampB.setPosition(Math.cos(t + Math.PI) * 4, 1.4, -1.5);\r
\r
        if (this.hudTick(delta))\r
        {\r
            setHud(this, [\r
                'Five identical cubes, shininess sweep:',\r
                this.cubes.map(({ shininess }) => shininess.toString().padStart(4)).join('   '),\r
                'Two coloured point lights orbit and produce the highlights.'\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{n as default};
