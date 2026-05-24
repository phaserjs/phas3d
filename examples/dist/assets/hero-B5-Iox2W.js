const e=`import { setHud, makeHudThrottle } from '../common/hud.js';\r
import { registerCanvasTexture } from '../common/textures.js';\r
\r
const Phaser = window.Phaser;\r
\r
//  ─── Hero scene ────────────────────────────────────────────────────\r
//\r
//  A synthwave / "tron" skyline that doubles as the gallery's hero\r
//  shot. The 3D part is everything you would expect from the renderer:\r
//\r
//    - A glowing grid floor (procedural canvas texture).\r
//    - Two rows of stylised buildings made of one tall lit cube each,\r
//      plus a handful of smaller cubes on top to break the silhouette\r
//      into the "deconstructed pixel" look you see in the reference.\r
//    - A directional + a low point light, both tinted cyan-green, plus\r
//      camera fog so the buildings fade into the back.\r
//    - One additive glow plane just above the floor to fake the height\r
//      bloom we cannot get from a postprocess pass.\r
//\r
//  In front of all that, \`hero_fg.webp\` is layered as a plain HTML\r
//  \`<img>\` on top of the canvas. Phaser does not need to know about\r
//  it — the foreground is a DOM overlay sitting in the same parent as\r
//  the canvas, with \`pointer-events: none\` so input still hits the 3D\r
//  scene. This mirrors the standard "landing-page hero" pattern: the\r
//  3D backdrop lives in the canvas, the curated art piece lives in the\r
//  page.\r
\r
function makeGridFloorCanvas (size, step) {\r
    const canvas = document.createElement('canvas');\r
    canvas.width = size;\r
    canvas.height = size;\r
    const ctx = canvas.getContext('2d');\r
\r
    //  Dark teal base so the unlit lines pop.\r
    ctx.fillStyle = '#031410';\r
    ctx.fillRect(0, 0, size, size);\r
\r
    //  Two passes: a bright core line and a wider soft glow. We fake\r
    //  the glow by stamping a translucent thicker line first; the\r
    //  composited result reads almost like a bloom on screen.\r
    function lines (width, alpha) {\r
        ctx.strokeStyle = \`rgba(60, 240, 180, \${alpha})\`;\r
        ctx.lineWidth = width;\r
        ctx.lineCap = 'square';\r
        for (let i = 0; i <= size; i += step)\r
        {\r
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();\r
            ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();\r
        }\r
    }\r
    lines(6, 0.18);  // soft outer halo\r
    lines(1.5, 0.95); // crisp core\r
\r
    return canvas;\r
}\r
\r
function makeGlowCanvas (size) {\r
    const canvas = document.createElement('canvas');\r
    canvas.width = size;\r
    canvas.height = size;\r
    const ctx = canvas.getContext('2d');\r
    const grad = ctx.createRadialGradient(size / 2, size * 0.55, 0, size / 2, size * 0.55, size * 0.6);\r
    grad.addColorStop(0,   'rgba(110, 255, 200, 0.55)');\r
    grad.addColorStop(0.45, 'rgba(40, 220, 140, 0.22)');\r
    grad.addColorStop(1,   'rgba(0, 0, 0, 0)');\r
    ctx.fillStyle = grad;\r
    ctx.fillRect(0, 0, size, size);\r
    return canvas;\r
}\r
\r
//  Hand-tuned building layout. Picked so the silhouettes punch through\r
//  the foreground PNG instead of crowding behind it. Heights are\r
//  multiples of ~1 unit so the deconstructed tops still tile nicely.\r
const BUILDINGS = [\r
    { x: -7.0, z: -4.5, w: 1.4, h: 5.6 },\r
    { x: -5.2, z: -2.5, w: 1.2, h: 4.0 },\r
    { x: -3.6, z: -5.5, w: 1.3, h: 5.0 },\r
    { x:  3.6, z: -5.5, w: 1.3, h: 4.8 },\r
    { x:  5.2, z: -2.5, w: 1.2, h: 4.2 },\r
    { x:  7.0, z: -4.5, w: 1.4, h: 5.4 }\r
];\r
\r
const BUILDING_BASE_COLOR = [ 0.20, 0.85, 0.70, 1 ];\r
const BUILDING_EMISSIVE   = [ 0.07, 0.45, 0.35 ];\r
\r
//  Floating cube swarm in front of the skyline. We sample positions along\r
//  a horizontal Bernoulli lemniscate (the ∞ curve) so the cluster reads as\r
//  a single ribbon of debris flowing across the camera. Each cube gets\r
//  its own rotation speed + a low-amplitude vertical bob so the whole\r
//  ribbon feels alive without resorting to per-frame physics.\r
const FLOAT_COUNT = 44;\r
const FLOAT_BAND_WIDTH = 9.5;     //  half-extent of the lemniscate on X\r
const FLOAT_BAND_HEIGHT = 1.6;    //  half-extent on Y at the loops\r
const FLOAT_BAND_DEPTH = 1.2;     //  Z jitter (front / back)\r
const FLOAT_BASE_Y = 3.2;         //  vertical centre of the ribbon\r
\r
//  Parallax: how far the camera slides in response to the pointer. The\r
//  target stays anchored at the world centre, so sliding the camera\r
//  along +X visually drags the scene to -X (and vice-versa). The numbers\r
//  are tiny on purpose — landing-page parallax, not freelook.\r
const PARALLAX_X = 0.9;\r
const PARALLAX_Y = 0.45;\r
const PARALLAX_LERP = 0.08;       //  per-frame ease towards the target\r
\r
//  The foreground PNG is dragged alongside the camera so the layer\r
//  reads as a parallax companion instead of a static decal. It moves\r
//  more than the world (it is the *closest* element) and in the same\r
//  visual direction as the scenery: pointer up → scenery rises → FG\r
//  rises. The image is anchored to the BOTTOM of the canvas (not its\r
//  centre) so tall artwork never gets clipped at the top when the\r
//  parallax lifts it.\r
const FG_PARALLAX_X_PX = 36;\r
const FG_PARALLAX_Y_PX = 26;\r
//  Rest offset: positive value lets the bottom of the artwork hang\r
//  below the canvas, so only the upper portion of the character reads\r
//  (like a real hero shot framing the chest-up). Tweak from -10% (peek\r
//  bottom showing more) to +40% (only the head visible) per art.\r
const FG_REST_Y_PERCENT = 28;\r
\r
export default class HeroScene extends Phaser.Scene\r
{\r
    create ()\r
    {\r
        const floorTex = registerCanvasTexture(this, 'hero-floor', makeGridFloorCanvas(512, 32));\r
        const glowTex  = registerCanvasTexture(this, 'hero-glow',  makeGlowCanvas(256));\r
\r
        const camera = this.cameras3d.main;\r
        camera.setPerspective(58, this.scale.width / this.scale.height, 0.1, 200);\r
        //  Base camera transform. The parallax pass mutates these every\r
        //  frame, so we keep the values around as plain numbers — a real\r
        //  fresh \`fixed(...)\` per frame would still work but it would\r
        //  also reset the dolly we want to apply.\r
        this.cameraBasePos = { x: 0, y: 1.4, z: 9 };\r
        this.cameraBaseTarget = { x: 0, y: 1.6, z: 0 };\r
        camera.fixed([ this.cameraBasePos.x, this.cameraBasePos.y, this.cameraBasePos.z ],\r
                     [ this.cameraBaseTarget.x, this.cameraBaseTarget.y, this.cameraBaseTarget.z ]);\r
        //  Cyan fog so distant buildings melt into the back instead of\r
        //  cutting on the near plane.\r
        camera.setFog(0x001a14, 7, 28);\r
\r
        //  Mouse-driven parallax. \`mouseTarget\` is updated by the pointer\r
        //  listener; \`mouseSmooth\` is the eased value applied each frame\r
        //  so the camera glide stays buttery instead of snapping.\r
        this.mouseTarget = { x: 0, y: 0 };\r
        this.mouseSmooth = { x: 0, y: 0 };\r
        this.input.on('pointermove', (pointer) =>\r
        {\r
            //  Normalise pointer coords into the [-1, 1] range relative\r
            //  to the canvas size. The Y axis is flipped from screen\r
            //  coords on purpose: pointer-up should swing the camera up.\r
            const w = this.scale.width  || 1;\r
            const h = this.scale.height || 1;\r
            this.mouseTarget.x = (pointer.x / w) * 2 - 1;\r
            this.mouseTarget.y = ((pointer.y / h) * 2 - 1) * -1;\r
        });\r
\r
        //  Lighting: cold ambient, warm-cyan directional, and a low\r
        //  point light pinned at floor level for the bloom feel. The\r
        //  emissive on the buildings does the rest of the heavy lifting.\r
        this.lights3d.setAmbient({ color: 0x031a14, intensity: 1.0 });\r
        this.lights3d.setDirectional({\r
            color: 0x66ffd6,\r
            intensity: 0.4,\r
            direction: [ 0, -0.7, -0.6 ],\r
            enabled: true\r
        });\r
        this.lights3d.addPoint({\r
            color: 0x60ffb8,\r
            intensity: 2.4,\r
            range: 9,\r
            position: [ 0, 0.4, -2 ]\r
        });\r
        //  Magic-purple companion light. We keep the cyan ground glow\r
        //  but layer a slow-orbiting violet point on top so the scene\r
        //  reads as "lit by something not entirely natural". Its\r
        //  position is rewritten each frame in \`update()\` so the colour\r
        //  rakes across the buildings and the cube ribbon.\r
        this.magicLight = this.lights3d.addPoint({\r
            color: 0x9a4dff,\r
            intensity: 1.8,\r
            range: 11,\r
            position: [ 0, 2.4, -1 ]\r
        });\r
\r
        //  Grid floor.\r
        this.add3D.plane({\r
            texture: floorTex,\r
            scaleX: 64, scaleY: 1, scaleZ: 64,\r
            x: 0, y: 0, z: 0\r
        });\r
\r
        //  Additive glow plane sitting just above the floor. Substitutes\r
        //  for the postprocess bloom we do not have. Sized along Z so it\r
        //  feels like the horizon is breathing light upward.\r
        const glow = this.add3D.plane({\r
            texture: glowTex,\r
            material: 'unlit',\r
            transparent: true,\r
            blendMode: 'additive',\r
            depthWrite: false,\r
            fog: false,\r
            x: 0, y: 0.04, z: -3,\r
            scaleX: 28, scaleY: 1, scaleZ: 7\r
        });\r
        //  Keep the glow plane facing up; default Plane is XZ which is\r
        //  already correct, but the value is set explicitly so the line\r
        //  reads in isolation.\r
        glow.rotation.x = 0;\r
\r
        //  Buildings + deconstructed tops.\r
        this.buildings = [];\r
        for (let i = 0; i < BUILDINGS.length; i++)\r
        {\r
            const b = BUILDINGS[i];\r
            const main = this.add3D.cube({\r
                material: 'lit',\r
                color: BUILDING_BASE_COLOR,\r
                emissive: BUILDING_EMISSIVE,\r
                emissiveIntensity: 0.45,\r
                x: b.x, y: b.h / 2, z: b.z,\r
                scaleX: b.w, scaleY: b.h, scaleZ: b.w,\r
                shading: 'flat'\r
            });\r
            this.buildings.push(main);\r
\r
            //  Pixel debris around the top edge.\r
            const topCount = 5 + Math.floor(_random(i) * 4);\r
            for (let j = 0; j < topCount; j++)\r
            {\r
                const r = _random(i * 31 + j);\r
                const r2 = _random(i * 71 + j * 13);\r
                this.add3D.cube({\r
                    material: 'lit',\r
                    color: BUILDING_BASE_COLOR,\r
                    emissive: BUILDING_EMISSIVE,\r
                    emissiveIntensity: 0.55,\r
                    x: b.x + (r - 0.5) * (b.w * 1.3),\r
                    y: b.h + 0.2 + r2 * 1.0,\r
                    z: b.z + (_random(i * 17 + j * 5) - 0.5) * (b.w * 1.3),\r
                    scale: 0.22 + r2 * 0.22,\r
                    shading: 'flat'\r
                });\r
            }\r
        }\r
\r
        //  Floating cube swarm in front of the buildings. Positions are\r
        //  sampled on a horizontal Bernoulli lemniscate (\`a * cos(θ) /\r
        //  (1 + sin²(θ))\` in X, the same in Y but with \`sin·cos\`) so the\r
        //  cluster reads as the ∞ ribbon you see in the reference art.\r
        //  Each cube remembers its own rotation rate and a bob phase so\r
        //  the whole batch swirls at slightly different speeds.\r
        this.floaters = [];\r
        for (let i = 0; i < FLOAT_COUNT; i++)\r
        {\r
            //  Two passes around the curve so cubes overlap visually\r
            //  rather than forming a single thin ring.\r
            const t = (i / FLOAT_COUNT) * Math.PI * 4 + _random(i * 3) * 0.3;\r
            const denom = 1 + Math.sin(t) * Math.sin(t);\r
            const lx =  Math.cos(t) / denom;\r
            const ly =  Math.sin(t) * Math.cos(t) / denom;\r
            const scale = 0.14 + _random(i * 11) * 0.36;\r
            const node = this.add3D.cube({\r
                material: 'lit',\r
                color: BUILDING_BASE_COLOR,\r
                emissive: BUILDING_EMISSIVE,\r
                emissiveIntensity: 0.5,\r
                shading: 'smooth',\r
                x: lx * FLOAT_BAND_WIDTH,\r
                y: FLOAT_BASE_Y + ly * FLOAT_BAND_HEIGHT,\r
                z: (_random(i * 17) - 0.5) * 2 * FLOAT_BAND_DEPTH,\r
                scale: scale\r
            });\r
            this.floaters.push({\r
                node,\r
                baseY: FLOAT_BASE_Y + ly * FLOAT_BAND_HEIGHT,\r
                bobPhase: _random(i * 29) * Math.PI * 2,\r
                bobAmp: 0.08 + _random(i * 37) * 0.18,\r
                spinX: (_random(i * 41) - 0.5) * 1.2,\r
                spinY: (_random(i * 43) - 0.5) * 1.4,\r
                spinZ: (_random(i * 47) - 0.5) * 1.0\r
            });\r
        }\r
\r
        //  Foreground HTML overlay. We attach it to the canvas' parent\r
        //  (the React \`example-canvas\` wrapper) and clean it up on\r
        //  shutdown. Pointer-events stay off the overlay so picking the\r
        //  3D layer still works.\r
        this._mountForeground();\r
\r
        //  Slow yaw on the buildings so the scene feels alive without\r
        //  competing with the foreground.\r
        this.t = 0;\r
        this.hudTick = makeHudThrottle();\r
    }\r
\r
    _mountForeground ()\r
    {\r
        const game = this.game;\r
        if (!game || !game.canvas) { return; }\r
\r
        const parent = game.canvas.parentNode;\r
        if (!parent) { return; }\r
\r
        //  Position-relative parent so the overlay stretches the canvas\r
        //  box (and not the whole window). Phaser scale strategy \`FIT\`\r
        //  centers the canvas; we mirror that on the overlay.\r
        if (getComputedStyle(parent).position === 'static')\r
        {\r
            parent.style.position = 'relative';\r
        }\r
\r
        const overlay = document.createElement('img');\r
        overlay.src = 'assets/hero_fg.webp';\r
        overlay.alt = 'hero foreground';\r
        overlay.draggable = false;\r
        overlay.style.cssText = [\r
            'position: absolute',\r
            'left: 50%',\r
            //  Anchor to the bottom of the canvas, then push the image\r
            //  further down with a positive translateY in % so the\r
            //  bottom of the artwork hangs *below* the canvas. The %\r
            //  refers to the image's own height, so the framing stays\r
            //  consistent across canvas sizes.\r
            'bottom: 150px',\r
            'transform: translate(-50%, ' + FG_REST_Y_PERCENT + '%)',\r
            'max-width: 100%',\r
            'max-height: 100%',\r
            'object-fit: contain',\r
            'pointer-events: none',\r
            'user-select: none',\r
            'z-index: 10',\r
            //  willChange tells the browser to put the layer on its own\r
            //  compositing surface so the per-frame transform writes do\r
            //  not trigger a full repaint.\r
            'will-change: transform'\r
        ].join(';');\r
        parent.appendChild(overlay);\r
        this._heroOverlay = overlay;\r
\r
        //  Clean the overlay when the scene shuts down (which happens\r
        //  when the route changes — ExampleHost destroys the Game).\r
        //  Using string literals instead of the Scenes.Events constants\r
        //  so we do not need to reach into the renamed namespace.\r
        this.events.once('shutdown', this._removeForeground, this);\r
        this.events.once('destroy',  this._removeForeground, this);\r
    }\r
\r
    _removeForeground ()\r
    {\r
        if (this._heroOverlay && this._heroOverlay.parentNode)\r
        {\r
            this._heroOverlay.parentNode.removeChild(this._heroOverlay);\r
        }\r
        this._heroOverlay = null;\r
    }\r
\r
    update (time, delta)\r
    {\r
        const dt = delta / 1000;\r
        this.t += dt;\r
\r
        //  Eased camera parallax. Slide the camera position towards the\r
        //  pointer; keep the look-at target anchored at the world centre\r
        //  so the visual effect is the scene drifting the opposite way.\r
        //  Lerp factor is frame-rate-aware: \`1 - (1 - k)^(60*dt)\`\r
        //  converges to \`k\` at 60 fps but stays consistent at 144.\r
        const k = 1 - Math.pow(1 - PARALLAX_LERP, 60 * dt);\r
        this.mouseSmooth.x += (this.mouseTarget.x - this.mouseSmooth.x) * k;\r
        this.mouseSmooth.y += (this.mouseTarget.y - this.mouseSmooth.y) * k;\r
\r
        const camera = this.cameras3d.main;\r
        camera.fixed(\r
            [\r
                this.cameraBasePos.x + this.mouseSmooth.x * PARALLAX_X,\r
                this.cameraBasePos.y + this.mouseSmooth.y * PARALLAX_Y,\r
                this.cameraBasePos.z\r
            ],\r
            [ this.cameraBaseTarget.x, this.cameraBaseTarget.y, this.cameraBaseTarget.z ]\r
        );\r
\r
        //  Foreground parallax. The image is bottom-anchored, with a\r
        //  resting +Y% offset that lets the lower part of the artwork\r
        //  hang below the canvas (see \`FG_REST_Y_PERCENT\`). We add the\r
        //  pointer-driven X/Y delta on top of that idle offset. Sign is\r
        //  inverted so the FG drifts with the world (pointer right →\r
        //  world drags left → FG drags left).\r
        if (this._heroOverlay)\r
        {\r
            //  X axis stays inverted (FG drags opposite to the pointer,\r
            //  same direction as the scenery). Y axis is intentionally\r
            //  the *same* sign as the pointer so the foreground moves\r
            //  the opposite way to the world on the vertical axis —\r
            //  pointer-up lifts the camera *and* the FG drops, giving\r
            //  the layered look a counter-bounce rather than a rigid\r
            //  follow.\r
            const fgX = -this.mouseSmooth.x * FG_PARALLAX_X_PX;\r
            const fgY =  this.mouseSmooth.y * FG_PARALLAX_Y_PX;\r
            this._heroOverlay.style.transform =\r
                'translate(calc(-50% + ' + fgX.toFixed(1) + 'px), '\r
                    + 'calc(' + FG_REST_Y_PERCENT + '% + ' + fgY.toFixed(1) + 'px))';\r
        }\r
\r
        //  Very gentle sway: yaw the building cluster a hair so the\r
        //  parallax against the foreground reads. We rotate each cube\r
        //  around the world Y, scaled by its X distance from the\r
        //  centre so the sway is bigger on the outer columns.\r
        for (let i = 0; i < this.buildings.length; i++)\r
        {\r
            const b = this.buildings[i];\r
            const swing = Math.sin(this.t * 0.6 + i * 0.6) * 0.015;\r
            b.rotation.y = swing;\r
        }\r
\r
        //  Magic light: lazy orbit around the world origin so the violet\r
        //  rakes across both the buildings (back layer) and the cube\r
        //  ribbon (mid layer). Y wobbles a touch so the highlight is\r
        //  not stuck at the same height every loop.\r
        if (this.magicLight)\r
        {\r
            const r = 4.5;\r
            const orbit = this.t * 0.35;\r
            this.magicLight.setPosition(\r
                Math.cos(orbit) * r,\r
                2.2 + Math.sin(this.t * 0.6) * 0.6,\r
                -2 + Math.sin(orbit) * 1.4\r
            );\r
        }\r
\r
        //  Floaters: each cube spins on its own three axes and bobs\r
        //  vertically around its baseline. The amplitudes are small so\r
        //  the ribbon shape stays readable.\r
        for (let i = 0; i < this.floaters.length; i++)\r
        {\r
            const f = this.floaters[i];\r
            f.node.position.y = f.baseY + Math.sin(this.t * 1.2 + f.bobPhase) * f.bobAmp;\r
            f.node.rotation.x += f.spinX * dt;\r
            f.node.rotation.y += f.spinY * dt;\r
            f.node.rotation.z += f.spinZ * dt;\r
        }\r
\r
        if (this.hudTick(delta))\r
        {\r
            const stats = this.game.renderer.stats;\r
            setHud(this, [\r
                'Hero — synthwave skyline + ∞ ribbon of spinning cubes, with the hero foreground on top.',\r
                'Floor grid + lit buildings + additive glow + ' + FLOAT_COUNT + ' free-spinning cubes on a lemniscate.',\r
                'Foreground is a plain DOM <img> overlay; the 3D layer keeps input.',\r
                \`meshesDrawn = \${stats.meshesDrawn}  drawCalls = \${stats.drawCalls}  culled = \${stats.meshesCulled}\`\r
            ], 'ok');\r
        }\r
    }\r
}\r
\r
//  Deterministic pseudo-random so the building debris looks the same\r
//  across reloads. A real game would want \`Math.random\` or a seedable\r
//  PRNG, but for a hero shot we want stable framing.\r
function _random (n) {\r
    var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;\r
    return x - Math.floor(x);\r
}\r
`;export{e as default};
