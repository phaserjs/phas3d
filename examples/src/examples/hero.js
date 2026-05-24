import { setHud, makeHudThrottle } from '../common/hud.js';
import { registerCanvasTexture } from '../common/textures.js';

const Phaser = window.Phaser;

//  ─── Hero scene ────────────────────────────────────────────────────
//
//  A synthwave / "tron" skyline that doubles as the gallery's hero
//  shot. The 3D part is everything you would expect from the renderer:
//
//    - A glowing grid floor (procedural canvas texture).
//    - Two rows of stylised buildings made of one tall lit cube each,
//      plus a handful of smaller cubes on top to break the silhouette
//      into the "deconstructed pixel" look you see in the reference.
//    - A directional + a low point light, both tinted cyan-green, plus
//      camera fog so the buildings fade into the back.
//    - One additive glow plane just above the floor to fake the height
//      bloom we cannot get from a postprocess pass.
//
//  In front of all that, `hero_fg.webp` is layered as a plain HTML
//  `<img>` on top of the canvas. Phaser does not need to know about
//  it — the foreground is a DOM overlay sitting in the same parent as
//  the canvas, with `pointer-events: none` so input still hits the 3D
//  scene. This mirrors the standard "landing-page hero" pattern: the
//  3D backdrop lives in the canvas, the curated art piece lives in the
//  page.

function makeGridFloorCanvas (size, step) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    //  Dark teal base so the unlit lines pop.
    ctx.fillStyle = '#031410';
    ctx.fillRect(0, 0, size, size);

    //  Two passes: a bright core line and a wider soft glow. We fake
    //  the glow by stamping a translucent thicker line first; the
    //  composited result reads almost like a bloom on screen.
    function lines (width, alpha) {
        ctx.strokeStyle = `rgba(60, 240, 180, ${alpha})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'square';
        for (let i = 0; i <= size; i += step)
        {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
        }
    }
    lines(6, 0.18);  // soft outer halo
    lines(1.5, 0.95); // crisp core

    return canvas;
}

function makeGlowCanvas (size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size * 0.55, 0, size / 2, size * 0.55, size * 0.6);
    grad.addColorStop(0,   'rgba(110, 255, 200, 0.55)');
    grad.addColorStop(0.45, 'rgba(40, 220, 140, 0.22)');
    grad.addColorStop(1,   'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return canvas;
}

//  Hand-tuned building layout. Picked so the silhouettes punch through
//  the foreground PNG instead of crowding behind it. Heights are
//  multiples of ~1 unit so the deconstructed tops still tile nicely.
const BUILDINGS = [
    { x: -7.0, z: -4.5, w: 1.4, h: 5.6 },
    { x: -5.2, z: -2.5, w: 1.2, h: 4.0 },
    { x: -3.6, z: -5.5, w: 1.3, h: 5.0 },
    { x:  3.6, z: -5.5, w: 1.3, h: 4.8 },
    { x:  5.2, z: -2.5, w: 1.2, h: 4.2 },
    { x:  7.0, z: -4.5, w: 1.4, h: 5.4 }
];

const BUILDING_BASE_COLOR = [ 0.20, 0.85, 0.70, 1 ];
const BUILDING_EMISSIVE   = [ 0.07, 0.45, 0.35 ];

//  Floating cube swarm in front of the skyline. We sample positions along
//  a horizontal Bernoulli lemniscate (the ∞ curve) so the cluster reads as
//  a single ribbon of debris flowing across the camera. Each cube gets
//  its own rotation speed + a low-amplitude vertical bob so the whole
//  ribbon feels alive without resorting to per-frame physics.
const FLOAT_COUNT = 44;
const FLOAT_BAND_WIDTH = 9.5;     //  half-extent of the lemniscate on X
const FLOAT_BAND_HEIGHT = 1.6;    //  half-extent on Y at the loops
const FLOAT_BAND_DEPTH = 1.2;     //  Z jitter (front / back)
const FLOAT_BASE_Y = 3.2;         //  vertical centre of the ribbon

//  Parallax: how far the camera slides in response to the pointer. The
//  target stays anchored at the world centre, so sliding the camera
//  along +X visually drags the scene to -X (and vice-versa). The numbers
//  are tiny on purpose — landing-page parallax, not freelook.
const PARALLAX_X = 0.9;
const PARALLAX_Y = 0.45;
const PARALLAX_LERP = 0.08;       //  per-frame ease towards the target

//  The foreground PNG is dragged alongside the camera so the layer
//  reads as a parallax companion instead of a static decal. It moves
//  more than the world (it is the *closest* element) and in the same
//  visual direction as the scenery: pointer up → scenery rises → FG
//  rises. The image is anchored to the BOTTOM of the canvas (not its
//  centre) so tall artwork never gets clipped at the top when the
//  parallax lifts it.
const FG_PARALLAX_X_PX = 36;
const FG_PARALLAX_Y_PX = 26;
//  Rest offset: positive value lets the bottom of the artwork hang
//  below the canvas, so only the upper portion of the character reads
//  (like a real hero shot framing the chest-up). Tweak from -10% (peek
//  bottom showing more) to +40% (only the head visible) per art.
const FG_REST_Y_PERCENT = 28;

export default class HeroScene extends Phaser.Scene
{
    create ()
    {
        const floorTex = registerCanvasTexture(this, 'hero-floor', makeGridFloorCanvas(512, 32));
        const glowTex  = registerCanvasTexture(this, 'hero-glow',  makeGlowCanvas(256));

        const camera = this.cameras3d.main;
        camera.setPerspective(58, this.scale.width / this.scale.height, 0.1, 200);
        //  Base camera transform. The parallax pass mutates these every
        //  frame, so we keep the values around as plain numbers — a real
        //  fresh `fixed(...)` per frame would still work but it would
        //  also reset the dolly we want to apply.
        this.cameraBasePos = { x: 0, y: 1.4, z: 9 };
        this.cameraBaseTarget = { x: 0, y: 1.6, z: 0 };
        camera.fixed([ this.cameraBasePos.x, this.cameraBasePos.y, this.cameraBasePos.z ],
                     [ this.cameraBaseTarget.x, this.cameraBaseTarget.y, this.cameraBaseTarget.z ]);
        //  Cyan fog so distant buildings melt into the back instead of
        //  cutting on the near plane.
        camera.setFog(0x001a14, 7, 28);

        //  Mouse-driven parallax. `mouseTarget` is updated by the pointer
        //  listener; `mouseSmooth` is the eased value applied each frame
        //  so the camera glide stays buttery instead of snapping.
        this.mouseTarget = { x: 0, y: 0 };
        this.mouseSmooth = { x: 0, y: 0 };
        this.input.on('pointermove', (pointer) =>
        {
            //  Normalise pointer coords into the [-1, 1] range relative
            //  to the canvas size. The Y axis is flipped from screen
            //  coords on purpose: pointer-up should swing the camera up.
            const w = this.scale.width  || 1;
            const h = this.scale.height || 1;
            this.mouseTarget.x = (pointer.x / w) * 2 - 1;
            this.mouseTarget.y = ((pointer.y / h) * 2 - 1) * -1;
        });

        //  Lighting: cold ambient, warm-cyan directional, and a low
        //  point light pinned at floor level for the bloom feel. The
        //  emissive on the buildings does the rest of the heavy lifting.
        this.lights3d.setAmbient({ color: 0x031a14, intensity: 1.0 });
        this.lights3d.setDirectional({
            color: 0x66ffd6,
            intensity: 0.4,
            direction: [ 0, -0.7, -0.6 ],
            enabled: true
        });
        this.lights3d.addPoint({
            color: 0x60ffb8,
            intensity: 2.4,
            range: 9,
            position: [ 0, 0.4, -2 ]
        });
        //  Magic-purple companion light. We keep the cyan ground glow
        //  but layer a slow-orbiting violet point on top so the scene
        //  reads as "lit by something not entirely natural". Its
        //  position is rewritten each frame in `update()` so the colour
        //  rakes across the buildings and the cube ribbon.
        this.magicLight = this.lights3d.addPoint({
            color: 0x9a4dff,
            intensity: 1.8,
            range: 11,
            position: [ 0, 2.4, -1 ]
        });

        //  Grid floor.
        this.add3D.plane({
            texture: floorTex,
            scaleX: 64, scaleY: 1, scaleZ: 64,
            x: 0, y: 0, z: 0
        });

        //  Additive glow plane sitting just above the floor. Substitutes
        //  for the postprocess bloom we do not have. Sized along Z so it
        //  feels like the horizon is breathing light upward.
        const glow = this.add3D.plane({
            texture: glowTex,
            material: 'unlit',
            transparent: true,
            blendMode: 'additive',
            depthWrite: false,
            fog: false,
            x: 0, y: 0.04, z: -3,
            scaleX: 28, scaleY: 1, scaleZ: 7
        });
        //  Keep the glow plane facing up; default Plane is XZ which is
        //  already correct, but the value is set explicitly so the line
        //  reads in isolation.
        glow.rotation.x = 0;

        //  Buildings + deconstructed tops.
        this.buildings = [];
        for (let i = 0; i < BUILDINGS.length; i++)
        {
            const b = BUILDINGS[i];
            const main = this.add3D.cube({
                material: 'lit',
                color: BUILDING_BASE_COLOR,
                emissive: BUILDING_EMISSIVE,
                emissiveIntensity: 0.45,
                x: b.x, y: b.h / 2, z: b.z,
                scaleX: b.w, scaleY: b.h, scaleZ: b.w,
                shading: 'flat'
            });
            this.buildings.push(main);

            //  Pixel debris around the top edge.
            const topCount = 5 + Math.floor(_random(i) * 4);
            for (let j = 0; j < topCount; j++)
            {
                const r = _random(i * 31 + j);
                const r2 = _random(i * 71 + j * 13);
                this.add3D.cube({
                    material: 'lit',
                    color: BUILDING_BASE_COLOR,
                    emissive: BUILDING_EMISSIVE,
                    emissiveIntensity: 0.55,
                    x: b.x + (r - 0.5) * (b.w * 1.3),
                    y: b.h + 0.2 + r2 * 1.0,
                    z: b.z + (_random(i * 17 + j * 5) - 0.5) * (b.w * 1.3),
                    scale: 0.22 + r2 * 0.22,
                    shading: 'flat'
                });
            }
        }

        //  Floating cube swarm in front of the buildings. Positions are
        //  sampled on a horizontal Bernoulli lemniscate (`a * cos(θ) /
        //  (1 + sin²(θ))` in X, the same in Y but with `sin·cos`) so the
        //  cluster reads as the ∞ ribbon you see in the reference art.
        //  Each cube remembers its own rotation rate and a bob phase so
        //  the whole batch swirls at slightly different speeds.
        this.floaters = [];
        for (let i = 0; i < FLOAT_COUNT; i++)
        {
            //  Two passes around the curve so cubes overlap visually
            //  rather than forming a single thin ring.
            const t = (i / FLOAT_COUNT) * Math.PI * 4 + _random(i * 3) * 0.3;
            const denom = 1 + Math.sin(t) * Math.sin(t);
            const lx =  Math.cos(t) / denom;
            const ly =  Math.sin(t) * Math.cos(t) / denom;
            const scale = 0.14 + _random(i * 11) * 0.36;
            const node = this.add3D.cube({
                material: 'lit',
                color: BUILDING_BASE_COLOR,
                emissive: BUILDING_EMISSIVE,
                emissiveIntensity: 0.5,
                shading: 'smooth',
                x: lx * FLOAT_BAND_WIDTH,
                y: FLOAT_BASE_Y + ly * FLOAT_BAND_HEIGHT,
                z: (_random(i * 17) - 0.5) * 2 * FLOAT_BAND_DEPTH,
                scale: scale
            });
            this.floaters.push({
                node,
                baseY: FLOAT_BASE_Y + ly * FLOAT_BAND_HEIGHT,
                bobPhase: _random(i * 29) * Math.PI * 2,
                bobAmp: 0.08 + _random(i * 37) * 0.18,
                spinX: (_random(i * 41) - 0.5) * 1.2,
                spinY: (_random(i * 43) - 0.5) * 1.4,
                spinZ: (_random(i * 47) - 0.5) * 1.0
            });
        }

        //  Foreground HTML overlay. We attach it to the canvas' parent
        //  (the React `example-canvas` wrapper) and clean it up on
        //  shutdown. Pointer-events stay off the overlay so picking the
        //  3D layer still works.
        this._mountForeground();

        //  Slow yaw on the buildings so the scene feels alive without
        //  competing with the foreground.
        this.t = 0;
        this.hudTick = makeHudThrottle();
    }

    _mountForeground ()
    {
        const game = this.game;
        if (!game || !game.canvas) { return; }

        const parent = game.canvas.parentNode;
        if (!parent) { return; }

        //  Position-relative parent so the overlay stretches the canvas
        //  box (and not the whole window). Phaser scale strategy `FIT`
        //  centers the canvas; we mirror that on the overlay.
        if (getComputedStyle(parent).position === 'static')
        {
            parent.style.position = 'relative';
        }

        const overlay = document.createElement('img');
        overlay.src = 'assets/hero_fg.webp';
        overlay.alt = 'hero foreground';
        overlay.draggable = false;
        overlay.style.cssText = [
            'position: absolute',
            'left: 50%',
            //  Anchor to the bottom of the canvas, then push the image
            //  further down with a positive translateY in % so the
            //  bottom of the artwork hangs *below* the canvas. The %
            //  refers to the image's own height, so the framing stays
            //  consistent across canvas sizes.
            'bottom: 150px',
            'transform: translate(-50%, ' + FG_REST_Y_PERCENT + '%)',
            'max-width: 100%',
            'max-height: 100%',
            'object-fit: contain',
            'pointer-events: none',
            'user-select: none',
            'z-index: 10',
            //  willChange tells the browser to put the layer on its own
            //  compositing surface so the per-frame transform writes do
            //  not trigger a full repaint.
            'will-change: transform'
        ].join(';');
        parent.appendChild(overlay);
        this._heroOverlay = overlay;

        //  Clean the overlay when the scene shuts down (which happens
        //  when the route changes — ExampleHost destroys the Game).
        //  Using string literals instead of the Scenes.Events constants
        //  so we do not need to reach into the renamed namespace.
        this.events.once('shutdown', this._removeForeground, this);
        this.events.once('destroy',  this._removeForeground, this);
    }

    _removeForeground ()
    {
        if (this._heroOverlay && this._heroOverlay.parentNode)
        {
            this._heroOverlay.parentNode.removeChild(this._heroOverlay);
        }
        this._heroOverlay = null;
    }

    update (time, delta)
    {
        const dt = delta / 1000;
        this.t += dt;

        //  Eased camera parallax. Slide the camera position towards the
        //  pointer; keep the look-at target anchored at the world centre
        //  so the visual effect is the scene drifting the opposite way.
        //  Lerp factor is frame-rate-aware: `1 - (1 - k)^(60*dt)`
        //  converges to `k` at 60 fps but stays consistent at 144.
        const k = 1 - Math.pow(1 - PARALLAX_LERP, 60 * dt);
        this.mouseSmooth.x += (this.mouseTarget.x - this.mouseSmooth.x) * k;
        this.mouseSmooth.y += (this.mouseTarget.y - this.mouseSmooth.y) * k;

        const camera = this.cameras3d.main;
        camera.fixed(
            [
                this.cameraBasePos.x + this.mouseSmooth.x * PARALLAX_X,
                this.cameraBasePos.y + this.mouseSmooth.y * PARALLAX_Y,
                this.cameraBasePos.z
            ],
            [ this.cameraBaseTarget.x, this.cameraBaseTarget.y, this.cameraBaseTarget.z ]
        );

        //  Foreground parallax. The image is bottom-anchored, with a
        //  resting +Y% offset that lets the lower part of the artwork
        //  hang below the canvas (see `FG_REST_Y_PERCENT`). We add the
        //  pointer-driven X/Y delta on top of that idle offset. Sign is
        //  inverted so the FG drifts with the world (pointer right →
        //  world drags left → FG drags left).
        if (this._heroOverlay)
        {
            //  X axis stays inverted (FG drags opposite to the pointer,
            //  same direction as the scenery). Y axis is intentionally
            //  the *same* sign as the pointer so the foreground moves
            //  the opposite way to the world on the vertical axis —
            //  pointer-up lifts the camera *and* the FG drops, giving
            //  the layered look a counter-bounce rather than a rigid
            //  follow.
            const fgX = -this.mouseSmooth.x * FG_PARALLAX_X_PX;
            const fgY =  this.mouseSmooth.y * FG_PARALLAX_Y_PX;
            this._heroOverlay.style.transform =
                'translate(calc(-50% + ' + fgX.toFixed(1) + 'px), '
                    + 'calc(' + FG_REST_Y_PERCENT + '% + ' + fgY.toFixed(1) + 'px))';
        }

        //  Very gentle sway: yaw the building cluster a hair so the
        //  parallax against the foreground reads. We rotate each cube
        //  around the world Y, scaled by its X distance from the
        //  centre so the sway is bigger on the outer columns.
        for (let i = 0; i < this.buildings.length; i++)
        {
            const b = this.buildings[i];
            const swing = Math.sin(this.t * 0.6 + i * 0.6) * 0.015;
            b.rotation.y = swing;
        }

        //  Magic light: lazy orbit around the world origin so the violet
        //  rakes across both the buildings (back layer) and the cube
        //  ribbon (mid layer). Y wobbles a touch so the highlight is
        //  not stuck at the same height every loop.
        if (this.magicLight)
        {
            const r = 4.5;
            const orbit = this.t * 0.35;
            this.magicLight.setPosition(
                Math.cos(orbit) * r,
                2.2 + Math.sin(this.t * 0.6) * 0.6,
                -2 + Math.sin(orbit) * 1.4
            );
        }

        //  Floaters: each cube spins on its own three axes and bobs
        //  vertically around its baseline. The amplitudes are small so
        //  the ribbon shape stays readable.
        for (let i = 0; i < this.floaters.length; i++)
        {
            const f = this.floaters[i];
            f.node.position.y = f.baseY + Math.sin(this.t * 1.2 + f.bobPhase) * f.bobAmp;
            f.node.rotation.x += f.spinX * dt;
            f.node.rotation.y += f.spinY * dt;
            f.node.rotation.z += f.spinZ * dt;
        }

        if (this.hudTick(delta))
        {
            const stats = this.game.renderer.stats;
            setHud(this, [
                'Hero — synthwave skyline + ∞ ribbon of spinning cubes, with the hero foreground on top.',
                'Floor grid + lit buildings + additive glow + ' + FLOAT_COUNT + ' free-spinning cubes on a lemniscate.',
                'Foreground is a plain DOM <img> overlay; the 3D layer keeps input.',
                `meshesDrawn = ${stats.meshesDrawn}  drawCalls = ${stats.drawCalls}  culled = ${stats.meshesCulled}`
            ], 'ok');
        }
    }
}

//  Deterministic pseudo-random so the building debris looks the same
//  across reloads. A real game would want `Math.random` or a seedable
//  PRNG, but for a hero shot we want stable framing.
function _random (n) {
    var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
}
