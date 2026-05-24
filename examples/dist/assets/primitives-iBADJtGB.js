const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { makeCheckerCanvas, makeCrateCanvas, makeFloorCanvas, registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  Procedural textures + Cube and Plane primitives. The factory accepts\r
//  either a Material instance, a preset string ('lit' / 'unlit') or a\r
//  config object. Textures are passed by Texture object (not by key) to\r
//  keep this example self-contained.\r
export default class PrimitivesScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex  = registerCanvasTexture(this, 'prim-floor',  makeFloorCanvas());\r
        const crateTex  = registerCanvasTexture(this, 'prim-crate',  makeCrateCanvas());\r
        const emblemTex = registerCanvasTexture(this, 'prim-emblem', makeCheckerCanvas(64, 8, '#ff66c4', '#2e1a4f'));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(60, this.scale.width / this.scale.height, 0.1, 100);\r
        camera.fixed([ 0, 4.5, 7 ], [ 0, 0.4, 0 ]);\r
        this.lights3d.preset('moody');\r
        this.lights3d.addPoint({\r
            color: 0xffe0a0, intensity: 1.6, range: 8,\r
            position: [ 0, 2.0, 0 ]\r
        });\r
\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: 14, scaleY: 1, scaleZ: 14\r
        });\r
\r
        this.crates = [\r
            this.add3D.cube({ texture: crateTex, material: 'lit', x: -2.0, y: 0.5, z: 0.0, scale: 1.0 }),\r
            this.add3D.cube({ texture: crateTex, material: 'lit', x: -0.4, y: 0.5, z: 1.0, scale: 0.85 }),\r
            this.add3D.cube({ texture: crateTex, material: 'lit', x:  1.4, y: 0.5, z: -0.4, scale: 1.05 })\r
        ];\r
\r
        //  Decorative emblem: a thin unlit textured slab. Unlit means it\r
        //  ignores the lighting rig entirely and reads the texture as-is.\r
        this.banner = this.add3D.cube({\r
            texture: emblemTex,\r
            material: 'unlit',\r
            x: 2.6, y: 0.7, z: 1.4,\r
            scaleX: 0.9, scaleY: 0.9, scaleZ: 0.05\r
        });\r
\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.crates.forEach((c, i) =>\r
        {\r
            c.rotation.y += dt * (0.3 + i * 0.15);\r
            c.rotation.x += dt * 0.1;\r
        });\r
        this.banner.rotation.y += dt * 0.6;\r
\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            setHud(this, [\r
                'add3D.plane({ texture, scaleX/Y/Z })  ·  defaults: smooth shading, perspective-correct UVs',\r
                'add3D.cube({ texture, material: "lit" | "unlit", x, y, z, scale })',\r
                'See "Stylization Knobs" for the affineUV + vertexSnap variants.',\r
                \`meshesDrawn=\${stats.meshesDrawn}  drawCalls=\${stats.drawCalls}  culled=\${stats.meshesCulled}\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
`;export{e as default};
