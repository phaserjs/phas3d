const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Three coloured spot lights sweep across a textured floor and a row of\r
//  cubes. Showcases the new \`lights3d.addSpot\` API: position + direction\r
//  + inner/outer cone, plus the smooth \`smoothstep(cosOuter, cosInner)\`\r
//  edge that makes the light feel like a real beam.\r
export default class SpotLightsScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'spot-floor', makeFloorCanvas());\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(55, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 5, 9 ], [ 0, 0, 0 ]);\r
\r
        //  Dim ambient so the cones read against the rest of the scene.\r
        this.lights3d.setAmbient({ color: 0x101220, intensity: 0.6, enabled: true });\r
        this.lights3d.setDirectional({ enabled: false, intensity: 0 });\r
\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: 16, scaleY: 1, scaleZ: 16\r
        });\r
\r
        //  A row of crates so each spot lights several surfaces as it sweeps.\r
        for (let i = 0; i < 7; i++)\r
        {\r
            this.add3D.cube({\r
                material: 'lit',\r
                color: [ 0.85, 0.85, 0.95, 1 ],\r
                shading: 'smooth',\r
                x: -6 + i * 2, y: 0.6, z: 0,\r
                scale: 1.0\r
            });\r
        }\r
\r
        //  Three coloured spots aimed at the floor at slightly different\r
        //  pitches. Inner / outer cone in radians; the spec defaults to\r
        //  outer = PI/4, inner = 0. We use a tighter inner so the centre\r
        //  reads bright and the skirt fades smoothly to nothing.\r
        const colours = [ 0xff5566, 0x66ccff, 0xffe066 ];\r
        this.spots = colours.map((color, i) => this.lights3d.addSpot({\r
            color,\r
            intensity: 4,\r
            range: 14,\r
            position: [ -5 + i * 5, 4.5, 0 ],\r
            direction: [ 0, -1, 0 ],\r
            innerCone: Math.PI / 14,    // ~12.8°\r
            outerCone: Math.PI / 7      // ~25.7°\r
        }));\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const t = time / 1000;\r
        this.spots.forEach((spot, i) =>\r
        {\r
            //  Spread the three spots around the row and have each one\r
            //  rake along the X axis at its own pace.\r
            const sweep = Math.sin(t * (0.6 + i * 0.25) + i) * 5;\r
            spot.setPosition(sweep, 4.0 + 0.4 * Math.cos(t + i), -2 + i * 2);\r
            //  Aim slightly forward so the cones drag a highlight across\r
            //  the cubes' faces, not just their tops.\r
            spot.setDirection(\r
                Math.sin(t * 0.8 + i) * 0.4,\r
                -1,\r
                -0.25\r
            );\r
        });\r
\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            setHud(this, [\r
                'lights3d.addSpot({ position, direction, color, intensity, range, innerCone, outerCone })',\r
                \`Active spots: \${this.lights3d.spots.length} / 4 (\${this.spots.map((s, i) => '#' + i).join(' ')})\`,\r
                \`inner=\${(Math.PI / 14).toFixed(3)}rad  outer=\${(Math.PI / 7).toFixed(3)}rad\`,\r
                \`meshesDrawn=\${stats.meshesDrawn}  drawCalls=\${stats.drawCalls}\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
