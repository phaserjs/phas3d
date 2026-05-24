/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../../utils/Class');
var CONST = require('../../const');
var EventEmitter = require('eventemitter3');
var Events = require('../events');
var MaterialManager = require('./MaterialManager');
var ScaleEvents = require('../../scale/events');
var TextureEvents = require('../../textures/events');

/**
 * @classdesc
 * The WebGL3DRenderer is an experimental, minimal 3D rendering backend
 * for Phaser. It targets WebGL2 and deliberately keeps its feature set small:
 * a single depth-tested 3D pass with a minimal material/shader library
 * (unlit colour, unlit textured, flat-shaded), optional vertex snapping and
 * affine texture mapping.
 *
 * It runs side-by-side with the regular {@link Phaser.Renderer.WebGL.WebGLRenderer}:
 * games opt in by setting `type: Phaser.WEBGL3D` in their game config. 2D-only
 * projects are unaffected and continue to use the standard WebGL / Canvas
 * renderers.
 *
 * NOTE: This is the skeleton / boot-up stage of the renderer. At this point it
 * only sets up a WebGL2 context, handles resize and clears the canvas to the
 * configured background colour every frame. Draw submission, cameras, meshes
 * and shaders are layered on top in subsequent phases.
 *
 * @class WebGL3DRenderer
 * @extends Phaser.Events.EventEmitter
 * @memberof Phaser.Renderer.WebGL3D
 * @constructor
 * @since 4.1.0
 *
 * @param {Phaser.Game} game - The Game instance which owns this renderer.
 */
var WebGL3DRenderer = new Class({

    Extends: EventEmitter,

    initialize:

    function WebGL3DRenderer (game)
    {
        EventEmitter.call(this);

        var gameConfig = game.config;

        var contextCreationConfig = {
            alpha: gameConfig.transparent,
            desynchronized: gameConfig.desynchronized,
            depth: true,
            antialias: gameConfig.antialiasGL,
            premultipliedAlpha: gameConfig.premultipliedAlpha,
            stencil: true,
            failIfMajorPerformanceCaveat: gameConfig.failIfMajorPerformanceCaveat,
            powerPreference: gameConfig.powerPreference,
            preserveDrawingBuffer: gameConfig.preserveDrawingBuffer
        };

        /**
         * Local configuration for this renderer. Kept as a sibling of the 2D
         * WebGL renderer for API parity.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#config
         * @type {object}
         * @since 4.1.0
         */
        var webgl3dConfig = gameConfig.webgl3d || {};
        var colorSpace = (webgl3dConfig.colorSpace === 'srgb') ? 'srgb' : 'linear';

        this.config = {
            clearBeforeRender: gameConfig.clearBeforeRender,
            antialias: gameConfig.antialias,
            backgroundColor: gameConfig.backgroundColor,
            contextCreation: contextCreationConfig,
            roundPixels: gameConfig.roundPixels,
            colorSpace: colorSpace
        };

        /**
         * Resolved colour space mode (`'srgb'` or `'linear'`). When `'srgb'`,
         * the built-in shaders treat user-supplied colours and `baseColor` /
         * `emissive` textures as sRGB, perform lighting in linear space, and
         * encode the final fragment back to sRGB. When `'linear'` (default)
         * the renderer keeps the historical no-op pipeline.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#colorSpace
         * @type {string}
         * @since 4.2.0
         */
        this.colorSpace = colorSpace;

        this._useSRGB = (colorSpace === 'srgb') ? 1 : 0;

        /**
         * The Game instance which owns this renderer.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#game
         * @type {Phaser.Game}
         * @since 4.1.0
         */
        this.game = game;

        /**
         * Renderer type identifier. Equal to `Phaser.WEBGL3D`.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#type
         * @type {number}
         * @since 4.1.0
         */
        this.type = CONST.WEBGL3D;

        /**
         * The canvas this renderer draws to.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#canvas
         * @type {HTMLCanvasElement}
         * @since 4.1.0
         */
        this.canvas = game.canvas;

        /**
         * The WebGL2 rendering context. Populated by {@link #init}.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#gl
         * @type {?WebGL2RenderingContext}
         * @since 4.1.0
         */
        this.gl = null;

        /**
         * Current drawing buffer width.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#width
         * @type {number}
         * @since 4.1.0
         */
        this.width = 0;

        /**
         * Current drawing buffer height.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#height
         * @type {number}
         * @since 4.1.0
         */
        this.height = 0;

        /**
         * Set to `true` once {@link #boot} has completed.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#isBooted
         * @type {boolean}
         * @since 4.1.0
         */
        this.isBooted = false;

        /**
         * Set to `true` if the WebGL2 context was lost.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#contextLost
         * @type {boolean}
         * @since 4.1.0
         */
        this.contextLost = false;

        /**
         * Empty blend modes array for API compatibility with code paths that
         * expect `renderer.blendModes` to exist. The 3D renderer manages
         * blending per-material rather than globally.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#blendModes
         * @type {Array}
         * @since 4.1.0
         */
        this.blendModes = [];

        /**
         * Snapshot request state. Snapshot functionality is not yet implemented
         * in the 3D renderer; the property exists so generic code (e.g. Scale
         * Manager) can safely read it.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#snapshotState
         * @type {object}
         * @since 4.1.0
         */
        this.snapshotState = {
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            getPixel: false,
            callback: null,
            type: 'image/png',
            encoder: 0.92
        };

        /**
         * Owns the small catalogue of compiled shader programs. Instantiated
         * lazily in {@link #boot}.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#materialManager
         * @type {?Phaser.Renderer.WebGL3D.MaterialManager}
         * @since 4.1.0
         */
        this.materialManager = null;

        /**
         * Monotonically increasing frame counter. Incremented in {@link #preRender}
         * and used to ensure each Scene's 3D display list is drawn at most
         * once per frame even if the Scene hosts multiple 2D cameras.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_frameId
         * @type {number}
         * @private
         * @since 4.1.0
         */
        this._frameId = 0;

        /**
         * Currently bound GL program reference, used to skip redundant
         * `gl.useProgram` calls within a single frame.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_activeProgram
         * @type {?WebGLProgram}
         * @private
         * @since 4.1.0
         */
        this._activeProgram = null;

        /**
         * Per-frame draw statistics. Reset in {@link #preRender}. Useful for
         * HUDs and debugging the culler.
         *
         * - `drawCalls`: number of `gl.drawElements` / `gl.drawArrays`.
         * - `meshesDrawn`: number of meshes submitted (opaque + transparent).
         * - `meshesCulled`: number of meshes rejected by frustum culling.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#stats
         * @type {object}
         * @since 4.1.0
         */
        this.stats = {
            drawCalls: 0,
            meshesDrawn: 0,
            meshesCulled: 0
        };

        /**
         * Scratch list of opaque mesh entries collected during scene-graph
         * traversal. Re-used every frame to avoid allocations.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_opaqueList
         * @type {Array<object>}
         * @private
         */
        this._opaqueList = [];

        /**
         * Scratch list of transparent mesh entries. Sorted back-to-front
         * each frame.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_transparentList
         * @type {Array<object>}
         * @private
         */
        this._transparentList = [];

        /**
         * Pool of recycled traversal entry objects. Avoids re-allocating
         * `{ mesh, worldMatrix, distance }` wrappers every frame.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_entryPool
         * @type {Array<object>}
         * @private
         */
        this._entryPool = [];

        /**
         * Number of entries currently borrowed from the pool.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_entryPoolHead
         * @type {number}
         * @private
         */
        this._entryPoolHead = 0;

        /**
         * Scratch column-major 3x3 matrix used to compute the per-mesh
         * normal matrix before uploading it. Allocated once to avoid per
         * frame GC pressure.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_normalMatrix
         * @type {Float32Array}
         * @private
         */
        this._normalMatrix = new Float32Array(9);

        /**
         * Scratch mat3 used to upload `u_uvTransform` to the textured
         * material programs. Built per-draw from `material.textureTransform`.
         * Stored column-major to match the layout WebGL expects when
         * `transpose=false`.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_uvTransform
         * @type {Float32Array}
         * @private
         */
        this._uvTransform = new Float32Array([ 1, 0, 0, 0, 1, 0, 0, 0, 1 ]);

        /**
         * Packed point-light state uploaded to lit shaders each draw call.
         * Four `vec3` positions, four `vec3` colours, four `float` intensities,
         * four `float` ranges. Zeroed when there are fewer than four point
         * lights.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_pointPosBuf
         * @type {Float32Array}
         * @private
         */
        this._pointPosBuf = new Float32Array(12);

        /**
         * Scratch buffers for the (up to four) spot lights uploaded each
         * draw call. Mirrors the point-light layout: positions, directions
         * and colours are packed `[x,y,z, x,y,z, ...]`; intensity, range
         * and the precomputed cone cosines are flat arrays of four. Slots
         * past `u_spotCount` are zeroed so stale data never leaks past
         * the count.
         *
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_spotPosBuf
         * @type {Float32Array}
         * @private
         */
        this._spotPosBuf = new Float32Array(12);
        this._spotDirBuf = new Float32Array(12);
        this._spotColorBuf = new Float32Array(12);
        this._spotIntensityBuf = new Float32Array(4);
        this._spotRangeBuf = new Float32Array(4);
        this._spotInnerCosBuf = new Float32Array(4);
        this._spotOuterCosBuf = new Float32Array(4);

        /**
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_pointColorBuf
         * @type {Float32Array}
         * @private
         */
        this._pointColorBuf = new Float32Array(12);

        /**
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_pointIntensityBuf
         * @type {Float32Array}
         * @private
         */
        this._pointIntensityBuf = new Float32Array(4);

        /**
         * @name Phaser.Renderer.WebGL3D.WebGL3DRenderer#_pointRangeBuf
         * @type {Float32Array}
         * @private
         */
        this._pointRangeBuf = new Float32Array(4);

        this.init();
    },

    /**
     * Acquires the WebGL2 context and wires up lifecycle listeners.
     * Called automatically by the constructor.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#init
     * @since 4.1.0
     *
     * @return {this}
     */
    init: function ()
    {
        var game = this.game;
        var config = this.config;
        var canvas = this.canvas;
        var clearColor = config.backgroundColor;

        var gl;

        if (game.config.context)
        {
            gl = game.config.context;
        }
        else
        {
            gl = canvas.getContext('webgl2', config.contextCreation);
        }

        if (!gl || gl.isContextLost())
        {
            this.contextLost = true;

            throw new Error('WebGL2 unsupported (required by WEBGL3D renderer)');
        }

        this.gl = gl;

        //  Expose on the Game for parity with the 2D WebGL renderer
        game.context = gl;

        //  Baseline 3D state
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        gl.frontFace(gl.CCW);
        gl.clearColor(clearColor.redGL, clearColor.greenGL, clearColor.blueGL, clearColor.alphaGL);
        gl.clearDepth(1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        //  Boot once the Texture Manager is ready, mirroring the 2D WebGL renderer
        game.textures.once(TextureEvents.READY, this.boot, this);

        return this;
    },

    /**
     * Internal boot handler. Fires after the Texture Manager becomes ready.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#boot
     * @private
     * @since 4.1.0
     */
    boot: function ()
    {
        var game = this.game;
        var baseSize = game.scale.baseSize;

        this.width = baseSize.width;
        this.height = baseSize.height;

        this.materialManager = new MaterialManager(this);

        this.isBooted = true;

        game.scale.on(ScaleEvents.RESIZE, this.onResize, this);

        this.resize(this.width, this.height);
    },

    /**
     * Scale Manager resize handler.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#onResize
     * @since 4.1.0
     *
     * @param {Phaser.Structs.Size} gameSize - The game size.
     * @param {Phaser.Structs.Size} baseSize - The scaled base size.
     */
    onResize: function (gameSize, baseSize)
    {
        if (baseSize.width !== this.width || baseSize.height !== this.height)
        {
            this.resize(baseSize.width, baseSize.height);
        }
    },

    /**
     * Resizes the drawing buffer and viewport.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#resize
     * @fires Phaser.Renderer.Events#RESIZE
     * @since 4.1.0
     *
     * @param {number} width - The new width in CSS pixels.
     * @param {number} height - The new height in CSS pixels.
     *
     * @return {this}
     */
    resize: function (width, height)
    {
        this.width = width;
        this.height = height;

        if (this.gl)
        {
            this.gl.viewport(0, 0, width, height);
        }

        this.emit(Events.RESIZE, width, height);

        return this;
    },

    /**
     * Called once per frame by {@link Phaser.Game#step}, before Scenes are
     * rendered. Clears the back buffer.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#preRender
     * @fires Phaser.Renderer.Events#PRE_RENDER
     * @since 4.1.0
     */
    preRender: function ()
    {
        if (this.contextLost) { return; }

        var gl = this.gl;

        if (!gl) { return; }

        this._frameId++;
        this._activeProgram = null;

        this.stats.drawCalls = 0;
        this.stats.meshesDrawn = 0;
        this.stats.meshesCulled = 0;

        if (this.config.clearBeforeRender)
        {
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        }

        this.emit(Events.PRE_RENDER);
    },

    /**
     * Called once per visible camera per Scene per frame.
     *
     * For the 3D renderer, all cameras on a Scene share the same underlying
     * 3D view. We therefore render the Scene's 3D display list at most once
     * per frame (keyed by `_frameId`), regardless of how many 2D cameras the
     * Scene declares. The 2D `camera` argument is ignored by the 3D pass.
     *
     * A Scene contributes to the 3D pass by exposing two properties:
     * - `camera3D`: an instance of {@link Phaser.Cameras.ThreeD.Camera3D}.
     * - `displayList3D`: an array of {@link Phaser.GameObjects3D.Mesh3D}.
     *
     * Both can live directly on the Scene instance (e.g. `this.camera3D`
     * in `create()`); the renderer also falls back to `scene.sys.camera3D` /
     * `scene.sys.displayList3D` so future plugins can own them.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#render
     * @since 4.1.0
     *
     * @param {Phaser.Scene} scene - The Scene being rendered.
     * @param {Array} children - The list of 2D Game Objects (ignored by the 3D pass).
     * @param {Phaser.Cameras.Scene2D.Camera} camera - The active 2D camera (ignored).
     */
    render: function (scene, children, camera)
    {
        if (this.contextLost || !this.gl) { return; }

        if (scene._webgl3dFrame === this._frameId) { return; }
        scene._webgl3dFrame = this._frameId;

        //  Camera: prefer the Scene plugin (`this.cameras3d.main`), fall back
        //  to anything the user assigned directly on the Scene.
        var camera3D =
            (scene.cameras3d && scene.cameras3d.main) ||
            scene.camera3D ||
            (scene.sys && scene.sys.camera3D);

        //  Display list: same contract. The `add3D` plugin points
        //  `scene.displayList3D` at its internal array, so either lookup
        //  resolves to the same thing when the plugin is active.
        var list = scene.displayList3D || (scene.sys && scene.sys.displayList3D);

        //  Lights: refresh cached per-frame state (normalised directional
        //  direction) so _drawMesh can feed uniforms without doing the
        //  math per draw. Absent plugin => lit materials fall back to a
        //  deterministic "dark" rig (ambient black, dir intensity 0).
        var lights = scene.lights3d || (scene.sys && scene.sys.lights3d) || null;
        if (lights && lights.update) { lights.update(); }

        if (camera3D && list && list.length)
        {
            this._renderScene3D(list, camera3D, lights);
        }

        this.emit(Events.RENDER, scene, camera);
    },

    /**
     * Walks a list of root nodes (meshes or empty Object3Ds), collects every
     * visible Mesh3D in the subtree into opaque / transparent lists with
     * optional frustum culling, sorts them and draws them through the given
     * camera.
     *
     * Traversal order is depth-first so each node's `getWorldMatrix()` can
     * safely rely on its ancestor chain being up to date.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_renderScene3D
     * @private
     * @since 4.1.0
     *
     * @param {Array<Phaser.GameObjects3D.Object3D>} roots - Root nodes of the scene graph.
     * @param {Phaser.Cameras.ThreeD.Camera3D} camera3D - The active 3D camera.
     * @param {?Phaser.Lights3D.LightManager3D} lights - Active lights manager, if the plugin is installed.
     */
    _renderScene3D: function (roots, camera3D, lights)
    {
        var gl = this.gl;

        camera3D.update();

        this._opaqueList.length = 0;
        this._transparentList.length = 0;
        this._entryPoolHead = 0;

        for (var i = 0; i < roots.length; i++)
        {
            this._collect(roots[i], camera3D);
        }

        //  Painter's algorithm on transparents: farthest first.
        this._transparentList.sort(sortByDistanceDesc);

        //  Opaque: front-to-back reduces overdraw on modern GPUs.
        this._opaqueList.sort(sortByDistanceAsc);

        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.disable(gl.BLEND);

        //  Depth-mask is now driven per-draw by `material.depthWrite`.
        //  `_drawMesh` owns the call so a transparent material with
        //  `depthWrite: true` (e.g. an alpha-tested foliage card) and an
        //  opaque overlay with `depthWrite: false` both behave correctly.
        this._drawList(this._opaqueList, camera3D, lights, false);

        gl.enable(gl.BLEND);

        this._drawList(this._transparentList, camera3D, lights, true);

        //  Restore defaults for anything that might read state after us
        //  (e.g. a future 2D overlay path).
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
    },

    /**
     * Collects visible drawable nodes from a subtree. Each Mesh3D gets
     * frustum-tested via its bounding sphere (when one is available and the
     * camera has `frustumCulling === true`). Entries are stashed in either
     * the opaque or the transparent scratch list, depending on the mesh's
     * material.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_collect
     * @private
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Object3D} node - Current node in the traversal.
     * @param {Phaser.Cameras.ThreeD.Camera3D} camera3D - The active 3D camera.
     */
    _collect: function (node, camera3D)
    {
        if (!node || !node.visible) { return; }

        //  Force a fresh world matrix so children inherit a valid parent
        //  transform when they ask for theirs.
        var world = node.getWorldMatrix();

        //  Drawable = anything that carries geometry + material. The
        //  whitelist covers `Mesh3D` and its known subclasses
        //  (`SkinnedMesh3D` for animated rigs, `Billboard3D` for the
        //  camera-facing plane helper, `BlobShadow3D` for the contact
        //  shadow plane, `InstancedMesh3D` for GPU-instanced batches).
        //  Custom Mesh3D subclasses can opt in with `_drawable: true`
        //  rather than registering themselves here.
        if (node.material && (
            node._drawable ||
            node.type === 'Mesh3D' ||
            node.type === 'SkinnedMesh3D' ||
            node.type === 'Billboard3D' ||
            node.type === 'BlobShadow3D' ||
            node.type === 'InstancedMesh3D'
        ))
        {
            this._pushMesh(node, world, camera3D);
        }

        var kids = node.children;
        if (kids && kids.length)
        {
            for (var i = 0; i < kids.length; i++)
            {
                this._collect(kids[i], camera3D);
            }
        }
    },

    /**
     * Evaluates a single mesh for this frame: computes world-space bounding
     * sphere + distance to camera, runs the frustum test and pushes an
     * entry onto the correct pass list.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_pushMesh
     * @private
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Mesh3D} mesh - The mesh.
     * @param {Phaser.Math.Matrix4} worldMatrix - Precomputed world matrix.
     * @param {Phaser.Cameras.ThreeD.Camera3D} camera3D - The active 3D camera.
     */
    _pushMesh: function (mesh, worldMatrix, camera3D)
    {
        var m = worldMatrix.val;

        //  World-space centre: worldMatrix * localCenter. Default to the
        //  matrix translation (origin of local space) when no bounding sphere
        //  is attached, which is fine as a sort key if culling is disabled.
        var sphere = mesh.boundingSphere;
        var cx, cy, cz, worldRadius;

        if (sphere)
        {
            var lx = sphere.center[0];
            var ly = sphere.center[1];
            var lz = sphere.center[2];
            cx = m[0] * lx + m[4] * ly + m[8]  * lz + m[12];
            cy = m[1] * lx + m[5] * ly + m[9]  * lz + m[13];
            cz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];

            //  Approximate world-space scale from the column magnitudes. Fine
            //  for non-shear transforms which are all we produce.
            var sx = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2]  * m[2]);
            var sy = Math.sqrt(m[4] * m[4] + m[5] * m[5] + m[6]  * m[6]);
            var sz = Math.sqrt(m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);
            var maxScale = Math.max(sx, Math.max(sy, sz));
            worldRadius = sphere.radius * maxScale;
        }
        else
        {
            cx = m[12];
            cy = m[13];
            cz = m[14];
            worldRadius = 0;
        }

        //  Frustum culling. Only meaningful when the mesh carries a bounding
        //  sphere; otherwise we can't reason about its extent.
        if (sphere && camera3D.frustumCulling && camera3D.frustum &&
            !camera3D.frustum.intersectsSphere(cx, cy, cz, worldRadius))
        {
            this.stats.meshesCulled++;
            return;
        }

        //  Sort key: squared distance to camera (avoids a sqrt on the hot path).
        var dx = cx - camera3D.position.x;
        var dy = cy - camera3D.position.y;
        var dz = cz - camera3D.position.z;
        var dist2 = dx * dx + dy * dy + dz * dz;

        var entry = this._borrowEntry();
        entry.mesh = mesh;
        entry.worldMatrix = worldMatrix;
        entry.distance = dist2;

        if (mesh.material.transparent)
        {
            this._transparentList.push(entry);
        }
        else
        {
            this._opaqueList.push(entry);
        }
    },

    /**
     * Obtains a draw-list entry from the pool, growing it lazily. The pool
     * is cleared at the start of each `_renderScene3D` so entries never need
     * to be explicitly returned.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_borrowEntry
     * @private
     * @since 4.1.0
     *
     * @return {object} A reusable `{ mesh, worldMatrix, distance }` slot.
     */
    _borrowEntry: function ()
    {
        var pool = this._entryPool;
        var head = this._entryPoolHead++;
        var entry = pool[head];
        if (!entry)
        {
            entry = { mesh: null, worldMatrix: null, distance: 0 };
            pool[head] = entry;
        }
        return entry;
    },

    /**
     * Draws every entry in a sorted list, applying per-material GL state.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_drawList
     * @private
     * @since 4.1.0
     *
     * @param {Array<object>} list - Entries produced by `_collect`.
     * @param {Phaser.Cameras.ThreeD.Camera3D} camera3D - The active camera.
     * @param {?Phaser.Lights3D.LightManager3D} lights - Active lights manager, if any.
     * @param {boolean} transparentPass - Whether blending is required.
     */
    _drawList: function (list, camera3D, lights, transparentPass)
    {
        var gl = this.gl;

        for (var i = 0; i < list.length; i++)
        {
            var entry = list[i];
            var mesh = entry.mesh;
            var material = mesh.material;

            if (transparentPass)
            {
                applyBlendMode(gl, material.blendMode);
            }

            this._drawMesh(mesh, entry.worldMatrix, camera3D, lights);
            this.stats.meshesDrawn++;
            this.stats.drawCalls++;
        }
    },

    /**
     * Uploads mesh geometry to the GPU the first time it is drawn, returning
     * the cached handle on subsequent calls.
     *
     * Each mesh owns a VAO that binds its position / UV buffers and optional
     * element buffer. The VAO is created lazily and reused across frames.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_ensureMeshGPU
     * @private
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Mesh3D} mesh - The mesh to prepare.
     *
     * @return {object} The mesh's GPU handle.
     */
    _ensureMeshGPU: function (mesh)
    {
        if (mesh._gpu) { return mesh._gpu; }

        var gl = this.gl;

        var vao = gl.createVertexArray();
        gl.bindVertexArray(vao);

        //  Position buffer: location 0, vec3
        var posBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

        //  UV buffer (optional): location 1, vec2
        var uvBuffer = null;
        if (mesh.uvs)
        {
            uvBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(1);
            gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
        }

        //  Second UV channel (optional): location 6, vec2. Only meaningful
        //  for the four `*_textured` programs; static / skinned and lit /
        //  unlit all share the same attribute slot. When absent the
        //  attribute is left disabled and the shader's `u_useUV1` branch
        //  stays at 0 so the sampler keeps reading TEXCOORD_0.
        var uv2Buffer = null;
        if (mesh.uvs2)
        {
            uv2Buffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, uv2Buffer);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs2, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(6);
            gl.vertexAttribPointer(6, 2, gl.FLOAT, false, 0, 0);
        }
        else
        {
            gl.disableVertexAttribArray(6);
        }

        //  Colour buffer (optional): location 2, vec3. When absent, the
        //  attribute is left disabled; the renderer falls back to a constant
        //  white via `gl.vertexAttrib3f` at draw time.
        var colorBuffer = null;
        if (mesh.colors)
        {
            colorBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.colors, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(2);
            gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
        }
        else
        {
            gl.disableVertexAttribArray(2);
        }

        //  Normal buffer (optional): location 3, vec3. Required by lit_*
        //  shaders; ignored by unlit_* shaders. When absent the renderer
        //  supplies a constant up-vector via `gl.vertexAttrib3f` at draw
        //  time so a lit material without normals at least produces a
        //  deterministic (though flat) result.
        var normalBuffer = null;
        if (mesh.normals)
        {
            normalBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(3);
            gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);
        }
        else
        {
            gl.disableVertexAttribArray(3);
        }

        //  Skinning attributes (optional): location 4 (uvec4 joint indices,
        //  Uint16) and location 5 (vec4 weights). Only consumed by the
        //  *_skinned shader variants; disabling both when absent keeps
        //  static materials bound to the same VAO behaving normally.
        var jointBuffer = null;
        if (mesh.jointIndices)
        {
            jointBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, jointBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.jointIndices, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(4);
            //  Integer attribute: vertexAttribIPointer (not `Pointer`) keeps
            //  the values as `uint` rather than casting to float.
            gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_SHORT, 0, 0);
        }
        else
        {
            gl.disableVertexAttribArray(4);
        }

        var weightBuffer = null;
        if (mesh.jointWeights)
        {
            weightBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, weightBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.jointWeights, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(5);
            gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 0, 0);
        }
        else
        {
            gl.disableVertexAttribArray(5);
        }

        //  Instance attributes (optional): location 7..10 (mat4
        //  a_instanceMatrix, four consecutive vec4 columns) and location
        //  11 (vec3 a_instanceColor). Only allocated when the mesh
        //  declares `_isInstanced`; the divisor of 1 advances the
        //  attribute once per instance instead of once per vertex.
        //  Buffers are sized to `maxInstances` and uploaded `DYNAMIC_DRAW`
        //  so per-frame matrix updates do not re-allocate.
        var instanceMatrixBuffer = null;
        var instanceColorBuffer = null;
        if (mesh._isInstanced)
        {
            instanceMatrixBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, instanceMatrixBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, mesh.instanceMatrices, gl.DYNAMIC_DRAW);

            //  mat4 occupies four attribute slots (one per column).
            for (var col = 0; col < 4; col++)
            {
                var loc = 7 + col;
                gl.enableVertexAttribArray(loc);
                gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 64, col * 16);
                gl.vertexAttribDivisor(loc, 1);
            }

            if (mesh.instanceColors)
            {
                instanceColorBuffer = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, instanceColorBuffer);
                gl.bufferData(gl.ARRAY_BUFFER, mesh.instanceColors, gl.DYNAMIC_DRAW);
                gl.enableVertexAttribArray(11);
                gl.vertexAttribPointer(11, 3, gl.FLOAT, false, 0, 0);
                gl.vertexAttribDivisor(11, 1);
            }
            else
            {
                //  No per-instance colour buffer: instances render at the
                //  material tint with no extra modulation. Push a constant
                //  white into location 11 so the shader's
                //  `toLinear(v_instanceColor)` term collapses to 1.
                gl.disableVertexAttribArray(11);
                gl.vertexAttrib3f(11, 1, 1, 1);
            }
        }
        else
        {
            //  Static / skinned meshes never bind locations 7..11. The
            //  divisor stays at the default of 0, so accidentally
            //  enabling them would advance per-vertex. Leave them
            //  disabled and fall back to constant attributes (identity
            //  for the matrix columns, white for colour) so a future
            //  bind of an instanced VAO does not leak state.
            for (var sloc = 7; sloc <= 10; sloc++)
            {
                gl.disableVertexAttribArray(sloc);
            }
            gl.disableVertexAttribArray(11);
        }

        //  Index buffer (optional). Supports Uint16Array (default) and
        //  Uint32Array for large meshes (> 65535 vertices, typical of glTF
        //  imports). WebGL2 exposes UNSIGNED_INT natively as part of the core
        //  spec, so no extension string is needed.
        var idxBuffer = null;
        var indexCount = 0;
        var indexType = gl.UNSIGNED_SHORT;
        if (mesh.indices)
        {
            idxBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuffer);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
            indexCount = mesh.indices.length;
            if (mesh.indices instanceof Uint32Array)
            {
                indexType = gl.UNSIGNED_INT;
            }
            else if (mesh.indices instanceof Uint8Array)
            {
                indexType = gl.UNSIGNED_BYTE;
            }
        }

        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        if (idxBuffer) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); }

        mesh._gpu = {
            vao: vao,
            posBuffer: posBuffer,
            uvBuffer: uvBuffer,
            uv2Buffer: uv2Buffer,
            colorBuffer: colorBuffer,
            normalBuffer: normalBuffer,
            jointBuffer: jointBuffer,
            weightBuffer: weightBuffer,
            instanceMatrixBuffer: instanceMatrixBuffer,
            instanceColorBuffer: instanceColorBuffer,
            idxBuffer: idxBuffer,
            indexCount: indexCount,
            indexType: indexType,
            vertexCount: (mesh.positions.length / 3) | 0
        };

        return mesh._gpu;
    },

    /**
     * Releases GPU buffers associated with a mesh. Called by
     * {@link Phaser.GameObjects3D.Mesh3D#destroy} via the renderer.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#releaseMeshGPU
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Mesh3D} mesh - The mesh whose GPU resources should be freed.
     */
    releaseMeshGPU: function (mesh)
    {
        var gl = this.gl;
        var gpu = mesh && mesh._gpu;
        if (!gl || !gpu) { return; }

        if (gpu.posBuffer) { gl.deleteBuffer(gpu.posBuffer); }
        if (gpu.uvBuffer) { gl.deleteBuffer(gpu.uvBuffer); }
        if (gpu.uv2Buffer) { gl.deleteBuffer(gpu.uv2Buffer); }
        if (gpu.colorBuffer) { gl.deleteBuffer(gpu.colorBuffer); }
        if (gpu.normalBuffer) { gl.deleteBuffer(gpu.normalBuffer); }
        if (gpu.jointBuffer) { gl.deleteBuffer(gpu.jointBuffer); }
        if (gpu.weightBuffer) { gl.deleteBuffer(gpu.weightBuffer); }
        if (gpu.instanceMatrixBuffer) { gl.deleteBuffer(gpu.instanceMatrixBuffer); }
        if (gpu.instanceColorBuffer) { gl.deleteBuffer(gpu.instanceColorBuffer); }
        if (gpu.idxBuffer) { gl.deleteBuffer(gpu.idxBuffer); }
        if (gpu.vao) { gl.deleteVertexArray(gpu.vao); }

        mesh._gpu = null;
    },

    /**
     * Resolves a user-supplied texture reference (Phaser Texture, Frame,
     * TextureSource or a raw wrapper returned by one of the `create*Texture`
     * helpers) to a `WebGLTexture`.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_resolveGLTexture
     * @private
     * @since 4.1.0
     *
     * @param {*} texture - Any of the accepted shapes (see above).
     *
     * @return {?WebGLTexture} A GL texture handle, or `null` if none resolvable.
     */
    _resolveGLTexture: function (texture)
    {
        if (!texture) { return null; }

        //  Raw wrapper returned by create*Texture
        if (texture.webGLTexture) { return texture.webGLTexture; }

        //  Phaser Texture: source[0] is a TextureSource
        if (texture.source && texture.source[0])
        {
            var src = texture.source[0];
            if (src.glTexture && src.glTexture.webGLTexture) { return src.glTexture.webGLTexture; }
            if (src.glTexture) { return src.glTexture; }
        }

        //  TextureSource directly
        if (texture.glTexture)
        {
            return texture.glTexture.webGLTexture || texture.glTexture;
        }

        //  Frame: has a .glTexture
        if (texture.texture && texture.texture.source && texture.texture.source[0])
        {
            return this._resolveGLTexture(texture.texture);
        }

        return null;
    },

    /**
     * Draws a single mesh with its material, updating all shared uniforms.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_drawMesh
     * @private
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Mesh3D} mesh - The mesh to draw.
     * @param {Phaser.Math.Matrix4} worldMatrix - Precomputed world matrix for this mesh.
     * @param {Phaser.Cameras.ThreeD.Camera3D} camera3D - The active 3D camera.
     * @param {?Phaser.Lights3D.LightManager3D} lights - Active lights manager, if any.
     */
    _drawMesh: function (mesh, worldMatrix, camera3D, lights)
    {
        var gl = this.gl;
        var material = mesh.material;

        if (!material) { return; }

        //  Pick the right program flavour: static, skinned or instanced.
        //  A material flagged `skinned: true` on a mesh without skinning
        //  attributes would crash the shader on access to
        //  u_jointMatrix[a_joints.*], so the renderer only promotes when
        //  the mesh actually carries the attributes. Instancing is
        //  signalled by the mesh itself (`_isInstanced`) and is mutually
        //  exclusive with skinning in the current shader catalogue.
        var useSkinning = !!(material.skinned && mesh.jointIndices && mesh.jointWeights);
        var useInstancing = !useSkinning && !!mesh._isInstanced;
        var bundle = this.materialManager.getProgram(material.type, {
            skinned: useSkinning,
            instanced: useInstancing
        });
        var program = bundle.program;
        var uniforms = bundle.uniforms;

        if (this._activeProgram !== program)
        {
            gl.useProgram(program);
            this._activeProgram = program;
        }

        //  Per-material state
        if (material.depthTest) { gl.enable(gl.DEPTH_TEST); }
        else { gl.disable(gl.DEPTH_TEST); }

        //  Depth-write is also per-material so the two passes don't have to
        //  hard-code "opaque writes / transparent does not". `material.depthWrite`
        //  defaults to `!transparent`, which preserves the previous behaviour.
        gl.depthMask(!!material.depthWrite);

        if (material.cullFace === 'none')
        {
            gl.disable(gl.CULL_FACE);
        }
        else
        {
            gl.enable(gl.CULL_FACE);
            gl.cullFace(material.cullFace === 'front' ? gl.FRONT : gl.BACK);
        }

        //  Shared uniforms
        //  Skinned shaders do not have u_model (the skin matrix replaces
        //  it). Static shaders expect u_model to be the mesh world matrix.
        if (uniforms.u_model)
        {
            gl.uniformMatrix4fv(uniforms.u_model, false, worldMatrix.val);
        }
        gl.uniformMatrix4fv(uniforms.u_viewProjection, false, camera3D.viewProjectionMatrix.val);
        gl.uniform2f(uniforms.u_viewport, this.width, this.height);
        gl.uniform1f(uniforms.u_snap, material.vertexSnap || 0);
        gl.uniform1f(uniforms.u_useSRGB, this._useSRGB);

        //  Skinning: refresh joint matrices (walks the skeleton each frame)
        //  and upload them as a single mat4[] write. Falls back to identity
        //  when the mesh lacks an updateJointMatrices() method so the draw
        //  call doesn't explode on partially-configured meshes.
        if (useSkinning)
        {
            if (mesh.updateJointMatrices) { mesh.updateJointMatrices(); }
            if (uniforms.u_jointMatrix && mesh.jointMatrices)
            {
                gl.uniformMatrix4fv(uniforms.u_jointMatrix, false, mesh.jointMatrices);
            }
        }

        //  Fog (shared across shaders that support it).
        var fog = camera3D.fog;
        if (fog && fog.enabled && material.fog && uniforms.u_fogEnabled)
        {
            gl.uniform1f(uniforms.u_fogEnabled, 1);
            gl.uniform3f(uniforms.u_fogColor, fog.color[0], fog.color[1], fog.color[2]);
            gl.uniform1f(uniforms.u_fogNear, fog.near);
            gl.uniform1f(uniforms.u_fogFar, fog.far);
        }
        else if (uniforms.u_fogEnabled)
        {
            gl.uniform1f(uniforms.u_fogEnabled, 0);
        }

        //  Vertex colour toggle. The attribute itself is bound by the VAO; if
        //  the mesh has none, the VAO leaves location 2 disabled and we push
        //  a constant white so the shader branch stays deterministic.
        if (uniforms.u_useVColor)
        {
            var useVColor = material.vertexColors && mesh.colors;
            gl.uniform1f(uniforms.u_useVColor, useVColor ? 1 : 0);
        }

        //  Lighting + normal matrix (lit materials only). Lit shaders share
        //  these uniform names so the branching is driven by the material
        //  type prefix. Skinned lit shaders derive the normal matrix from
        //  the skin matrix on the GPU, so we skip the CPU-side upload for
        //  them.
        var isLit = (material.type === 'lit_color' || material.type === 'lit_textured');
        if (isLit)
        {
            if (!useSkinning)
            {
                writeNormalMatrix(this._normalMatrix, worldMatrix.val);
                gl.uniformMatrix3fv(uniforms.u_normalMatrix, false, this._normalMatrix);
            }
            gl.uniform1f(uniforms.u_shading, material.shading === 'flat' ? 1 : 0);
            this._uploadLights(uniforms, lights);

            //  Specular (Blinn-Phong). Premultiplied off by default; the
            //  uniform branch in the shader keeps the lobe free when no
            //  specular contribution is asked for.
            var specular = material.specular || ZERO_EMISSIVE;
            var hasSpecular = (specular[0] > 0 || specular[1] > 0 || specular[2] > 0);
            gl.uniform1f(uniforms.u_useSpecular, hasSpecular ? 1 : 0);
            gl.uniform3f(uniforms.u_specularColor, specular[0], specular[1], specular[2]);
            gl.uniform1f(uniforms.u_shininess, (material.shininess !== undefined) ? material.shininess : 32);
            gl.uniform3f(
                uniforms.u_viewPos,
                camera3D.position.x,
                camera3D.position.y,
                camera3D.position.z
            );
        }

        //  Emissive (shared across every material flavour). Premultiplied
        //  on CPU so the shader only reads a single vec3.
        var emissive = material.emissive || ZERO_EMISSIVE;
        var emissiveIntensity = (material.emissiveIntensity !== undefined) ? material.emissiveIntensity : 1;
        gl.uniform3f(
            uniforms.u_emissive,
            emissive[0] * emissiveIntensity,
            emissive[1] * emissiveIntensity,
            emissive[2] * emissiveIntensity
        );

        //  Material-specific uniforms
        if (material.type === 'unlit_color' || material.type === 'lit_color')
        {
            var c = material.color;
            gl.uniform4f(uniforms.u_color, c[0], c[1], c[2], c[3]);
        }
        else if (material.type === 'unlit_textured' || material.type === 'lit_textured')
        {
            var t = material.color;
            gl.uniform4f(uniforms.u_tint, t[0], t[1], t[2], t[3]);
            gl.uniform1f(uniforms.u_affine, material.affineUV ? 1 : 0);
            //  Alpha-test cutoff (u_alphaTest > 0 triggers `discard`).
            //  The uniform is always set so the shader branch is
            //  deterministic even when the location was optimised out.
            if (uniforms.u_alphaTest)
            {
                gl.uniform1f(uniforms.u_alphaTest, material.alphaTest || 0);
            }

            //  UV transform (KHR_texture_transform). Single mat3 shared
            //  across base / emissive / normal / occlusion samples.
            if (uniforms.u_uvTransform)
            {
                writeUVTransform(this._uvTransform, material.textureTransform);
                gl.uniformMatrix3fv(uniforms.u_uvTransform, false, this._uvTransform);
            }

            //  TEXCOORD set selection (glTF `texCoord`). Falls back to 0 when
            //  the mesh does not provide a second UV channel so a partially
            //  imported asset stays renderable rather than sampling garbage
            //  off an undefined attribute.
            if (uniforms.u_useUV1)
            {
                var useUV1 = (material.texCoord === 1) && !!mesh.uvs2;
                gl.uniform1f(uniforms.u_useUV1, useUV1 ? 1 : 0);
            }

            var glTexture = this._resolveGLTexture(material.texture);
            if (glTexture)
            {
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, glTexture);
                gl.uniform1i(uniforms.u_texture, 0);
            }

            //  Emissive map: bound to texture unit 1 when present. The
            //  shader gates on `u_useEmissiveTexture` so the sampler is
            //  safe to leave bound to the base texture when there's no
            //  emissive map (avoids "sampler is incomplete" warnings on
            //  some drivers).
            var emissiveGL = material.emissiveTexture ? this._resolveGLTexture(material.emissiveTexture) : null;
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, emissiveGL || glTexture);
            gl.uniform1i(uniforms.u_emissiveTexture, 1);
            gl.uniform1f(uniforms.u_useEmissiveTexture, emissiveGL ? 1 : 0);

            //  Normal map: only the lit_textured shaders consume it (the
            //  uniform locations don't exist on unlit programs, so the
            //  uploads below are no-ops there).
            if (uniforms.u_normalTexture)
            {
                var normalGL = material.normalTexture ? this._resolveGLTexture(material.normalTexture) : null;
                gl.activeTexture(gl.TEXTURE2);
                gl.bindTexture(gl.TEXTURE_2D, normalGL || glTexture);
                gl.uniform1i(uniforms.u_normalTexture, 2);
                gl.uniform1f(uniforms.u_useNormalTexture, normalGL ? 1 : 0);
                gl.uniform1f(uniforms.u_normalScale, (material.normalScale !== undefined) ? material.normalScale : 1);
            }

            //  Occlusion map: also lit_textured only. Bound to texture unit 3
            //  with a fallback to the base texture so the sampler stays
            //  complete on drivers that complain otherwise.
            if (uniforms.u_occlusionTexture)
            {
                var occlusionGL = material.occlusionTexture ? this._resolveGLTexture(material.occlusionTexture) : null;
                gl.activeTexture(gl.TEXTURE3);
                gl.bindTexture(gl.TEXTURE_2D, occlusionGL || glTexture);
                gl.uniform1i(uniforms.u_occlusionTexture, 3);
                gl.uniform1f(uniforms.u_useOcclusionTexture, occlusionGL ? 1 : 0);
                gl.uniform1f(uniforms.u_occlusionStrength, (material.occlusionStrength !== undefined) ? material.occlusionStrength : 1);
            }
        }

        //  Geometry
        var gpu = this._ensureMeshGPU(mesh);
        gl.bindVertexArray(gpu.vao);

        //  Constant white for meshes without per-vertex colours. Matters both
        //  for `vertexColors: true` materials with a no-color mesh (they see
        //  1.0 and behave as if the flag were off) and for regular draws
        //  (the shader always reads `a_color`, so the attribute needs a
        //  defined value).
        if (!gpu.colorBuffer)
        {
            gl.vertexAttrib3f(2, 1, 1, 1);
        }

        //  Constant up-vector for meshes without explicit normals. Only
        //  meaningful for lit materials; unlit shaders do not read location 3.
        if (!gpu.normalBuffer)
        {
            gl.vertexAttrib3f(3, 0, 1, 0);
        }

        //  Instanced draw path. When the mesh's `instancesDirty` flag is
        //  set we re-upload the matrix / colour buffers (the geometry
        //  buffers stay static). Then `drawElementsInstanced` issues one
        //  GL call regardless of `mesh.count`. Bail out early on a zero
        //  count so we do not log "INVALID_VALUE: instanceCount = 0"
        //  warnings.
        if (useInstancing)
        {
            var instanceCount = mesh.count | 0;
            if (instanceCount <= 0) { return; }

            if (mesh.instancesDirty)
            {
                if (gpu.instanceMatrixBuffer)
                {
                    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.instanceMatrixBuffer);
                    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.instanceMatrices);
                }
                if (gpu.instanceColorBuffer && mesh.instanceColors)
                {
                    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.instanceColorBuffer);
                    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.instanceColors);
                }
                mesh.instancesDirty = false;
            }

            if (gpu.idxBuffer)
            {
                gl.drawElementsInstanced(gl.TRIANGLES, gpu.indexCount, gpu.indexType, 0, instanceCount);
            }
            else
            {
                gl.drawArraysInstanced(gl.TRIANGLES, 0, gpu.vertexCount, instanceCount);
            }
            return;
        }

        if (gpu.idxBuffer)
        {
            gl.drawElements(gl.TRIANGLES, gpu.indexCount, gpu.indexType, 0);
        }
        else
        {
            gl.drawArrays(gl.TRIANGLES, 0, gpu.vertexCount);
        }
    },

    /**
     * Uploads the ambient / directional / point-light uniforms for the
     * currently bound lit program. Falls back to a deterministic "dark"
     * configuration (ambient black, directional intensity 0, no point
     * lights) when no LightManager3D is installed, so lit materials used
     * in isolation never produce uninitialised behaviour.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_uploadLights
     * @private
     * @since 4.1.0
     *
     * @param {object} uniforms - The uniform location bundle of the current program.
     * @param {?Phaser.Lights3D.LightManager3D} lights - The Scene's light manager, if any.
     */
    _uploadLights: function (uniforms, lights)
    {
        var gl = this.gl;

        if (!lights)
        {
            //  Cheap fallback: black ambient, dim directional, no points or
            //  spots. Keeps lit materials rendering something coherent
            //  even if the plugin wasn't loaded.
            gl.uniform3f(uniforms.u_ambientColor, 0, 0, 0);
            gl.uniform3f(uniforms.u_dirColor, 1, 1, 1);
            gl.uniform3f(uniforms.u_dirDir, 0, -1, 0);
            gl.uniform1f(uniforms.u_dirIntensity, 0);
            gl.uniform1i(uniforms.u_pointCount, 0);
            if (uniforms.u_spotCount) { gl.uniform1i(uniforms.u_spotCount, 0); }
            return;
        }

        //  Ambient
        var amb = lights.ambient;
        if (amb && amb.enabled)
        {
            gl.uniform3f(uniforms.u_ambientColor,
                amb.color[0] * amb.intensity,
                amb.color[1] * amb.intensity,
                amb.color[2] * amb.intensity);
        }
        else
        {
            gl.uniform3f(uniforms.u_ambientColor, 0, 0, 0);
        }

        //  Directional
        var dir = lights.directional;
        var dn = lights._dirNormalized;
        if (dir && dir.enabled)
        {
            gl.uniform3f(uniforms.u_dirColor, dir.color[0], dir.color[1], dir.color[2]);
            gl.uniform3f(uniforms.u_dirDir, dn[0], dn[1], dn[2]);
            gl.uniform1f(uniforms.u_dirIntensity, dir.intensity);
        }
        else
        {
            gl.uniform3f(uniforms.u_dirColor, 0, 0, 0);
            gl.uniform3f(uniforms.u_dirDir, 0, -1, 0);
            gl.uniform1f(uniforms.u_dirIntensity, 0);
        }

        //  Point lights: pack enabled ones into the first N slots so the
        //  shader's u_pointCount-bounded loop draws the correct number.
        var posBuf = this._pointPosBuf;
        var colBuf = this._pointColorBuf;
        var intBuf = this._pointIntensityBuf;
        var rngBuf = this._pointRangeBuf;

        var points = lights.points;
        var count = 0;
        if (points)
        {
            var max = (points.length < 4) ? points.length : 4;
            for (var i = 0; i < max; i++)
            {
                var p = points[i];
                if (!p || !p.enabled) { continue; }
                var o3 = count * 3;
                posBuf[o3]     = p.position[0];
                posBuf[o3 + 1] = p.position[1];
                posBuf[o3 + 2] = p.position[2];
                colBuf[o3]     = p.color[0];
                colBuf[o3 + 1] = p.color[1];
                colBuf[o3 + 2] = p.color[2];
                intBuf[count]  = p.intensity;
                rngBuf[count]  = p.range;
                count++;
            }
        }

        //  Zero out unused tail slots so stale data never leaks past
        //  u_pointCount via a driver bug.
        for (var j = count; j < 4; j++)
        {
            var z3 = j * 3;
            posBuf[z3] = 0; posBuf[z3 + 1] = 0; posBuf[z3 + 2] = 0;
            colBuf[z3] = 0; colBuf[z3 + 1] = 0; colBuf[z3 + 2] = 0;
            intBuf[j] = 0;
            rngBuf[j] = 0;
        }

        gl.uniform1i(uniforms.u_pointCount, count);
        gl.uniform3fv(uniforms.u_pointPos, posBuf);
        gl.uniform3fv(uniforms.u_pointColor, colBuf);
        gl.uniform1fv(uniforms.u_pointIntensity, intBuf);
        gl.uniform1fv(uniforms.u_pointRange, rngBuf);

        //  Spot lights: pack enabled ones into the first N slots, mirroring
        //  the point-light layout. The cone cosines are precomputed on
        //  upload so the shader does not have to call `cos()` per fragment.
        //  Direction comes from the LightManager's per-frame normalised
        //  cache (`_spotDirsNormalized`), aligned to the manager's spot
        //  array.
        var spots = lights.spots;
        var spotCount = 0;
        if (spots && uniforms.u_spotCount)
        {
            var spotPos = this._spotPosBuf;
            var spotDir = this._spotDirBuf;
            var spotCol = this._spotColorBuf;
            var spotInt = this._spotIntensityBuf;
            var spotRng = this._spotRangeBuf;
            var spotIn  = this._spotInnerCosBuf;
            var spotOut = this._spotOuterCosBuf;
            var spotDirsCache = lights._spotDirsNormalized || [];

            var smax = (spots.length < 4) ? spots.length : 4;
            for (var s = 0; s < smax; s++)
            {
                var sp = spots[s];
                if (!sp || !sp.enabled) { continue; }

                var so3 = spotCount * 3;
                spotPos[so3]     = sp.position[0];
                spotPos[so3 + 1] = sp.position[1];
                spotPos[so3 + 2] = sp.position[2];

                //  Use the cached normalised direction whenever available;
                //  fall back to the raw direction if the manager update
                //  has not run yet for this spot index.
                var srcDir = spotDirsCache;
                var dIdx = s * 3;
                if (dIdx + 2 < srcDir.length)
                {
                    spotDir[so3]     = srcDir[dIdx];
                    spotDir[so3 + 1] = srcDir[dIdx + 1];
                    spotDir[so3 + 2] = srcDir[dIdx + 2];
                }
                else
                {
                    spotDir[so3]     = sp.direction[0];
                    spotDir[so3 + 1] = sp.direction[1];
                    spotDir[so3 + 2] = sp.direction[2];
                }

                spotCol[so3]     = sp.color[0];
                spotCol[so3 + 1] = sp.color[1];
                spotCol[so3 + 2] = sp.color[2];

                spotInt[spotCount] = sp.intensity;
                spotRng[spotCount] = sp.range;

                //  Outer must be >= inner (in angles). Cosines invert the
                //  relation: outerCos <= innerCos. We clamp to keep the
                //  smoothstep monotonic when the user sets both equal.
                var inner = sp.innerCone;
                var outer = sp.outerCone;
                if (outer < inner) { outer = inner; }
                spotIn[spotCount]  = Math.cos(inner);
                spotOut[spotCount] = Math.cos(outer);

                spotCount++;
            }

            //  Zero the trailing slots past `u_spotCount`.
            for (var k = spotCount; k < 4; k++)
            {
                var k3 = k * 3;
                spotPos[k3] = 0; spotPos[k3 + 1] = 0; spotPos[k3 + 2] = 0;
                spotDir[k3] = 0; spotDir[k3 + 1] = -1; spotDir[k3 + 2] = 0;
                spotCol[k3] = 0; spotCol[k3 + 1] = 0; spotCol[k3 + 2] = 0;
                spotInt[k] = 0;
                spotRng[k] = 0;
                spotIn[k]  = 1;
                spotOut[k] = 1;
            }

            gl.uniform1i(uniforms.u_spotCount, spotCount);
            gl.uniform3fv(uniforms.u_spotPos, spotPos);
            gl.uniform3fv(uniforms.u_spotDir, spotDir);
            gl.uniform3fv(uniforms.u_spotColor, spotCol);
            gl.uniform1fv(uniforms.u_spotIntensity, spotInt);
            gl.uniform1fv(uniforms.u_spotRange, spotRng);
            gl.uniform1fv(uniforms.u_spotInnerCos, spotIn);
            gl.uniform1fv(uniforms.u_spotOuterCos, spotOut);
        }
        else if (uniforms.u_spotCount)
        {
            gl.uniform1i(uniforms.u_spotCount, 0);
        }
    },

    /**
     * Called once per frame after all Scenes have rendered.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#postRender
     * @fires Phaser.Renderer.Events#POST_RENDER
     * @since 4.1.0
     */
    postRender: function ()
    {
        this.emit(Events.POST_RENDER);
    },

    /**
     * Creates a minimal texture wrapper from an arbitrary image / canvas / video
     * DOM source. Returns an object shaped like what the 2D Texture Manager
     * expects (exposes `webGLTexture`, `width`, `height`, etc.), but without
     * any of the 2D renderer's tracking wrappers.
     *
     * This is intentionally simple for the 3D renderer bring-up. Filtering,
     * mipmaps and more elaborate material-level options land with the
     * MaterialManager in a later phase.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#_createTextureFromDOM
     * @private
     * @since 4.1.0
     *
     * @param {(HTMLImageElement|HTMLCanvasElement|HTMLVideoElement)} source - The DOM source.
     * @param {number} [width] - Optional width override.
     * @param {number} [height] - Optional height override.
     * @param {boolean} [flipY=true] - Whether to flip the image on upload.
     * @param {object} [options] - Optional GL upload / sampler overrides.
     * @param {boolean} [options.premultiplyAlpha=true] - Whether to premultiply alpha on upload.
     * @param {number} [options.minFilter=gl.NEAREST] - TEXTURE_MIN_FILTER value.
     * @param {number} [options.magFilter=gl.NEAREST] - TEXTURE_MAG_FILTER value.
     * @param {number} [options.wrapS=gl.CLAMP_TO_EDGE] - TEXTURE_WRAP_S value.
     * @param {number} [options.wrapT=gl.CLAMP_TO_EDGE] - TEXTURE_WRAP_T value.
     * @param {boolean} [options.generateMipmap=false] - Whether to generate mipmaps after upload.
     *
     * @return {object} A plain wrapper: `{ webGLTexture, width, height, flipY, spectorMetadata: null }`.
     */
    _createTextureFromDOM: function (source, width, height, flipY, options)
    {
        var gl = this.gl;

        options = options || {};
        if (flipY === undefined) { flipY = true; }
        if (!width) { width = source.width || source.videoWidth || 1; }
        if (!height) { height = source.height || source.videoHeight || 1; }

        var tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!flipY);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, options.premultiplyAlpha !== false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

        //  Retro by default: nearest filter, clamp, no mipmaps. glTF
        //  imports pass their sampler values through `options`.
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, options.minFilter || gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, options.magFilter || gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, options.wrapS || gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, options.wrapT || gl.CLAMP_TO_EDGE);

        if (options.generateMipmap)
        {
            gl.generateMipmap(gl.TEXTURE_2D);
        }

        gl.bindTexture(gl.TEXTURE_2D, null);

        return {
            webGLTexture: tex,
            width: width,
            height: height,
            flipY: flipY,
            spectorMetadata: null
        };
    },

    /**
     * Texture Manager hook. Creates a GL texture from a DOM source (image,
     * canvas or video). This is the path used when loading sprite sheets and
     * image assets.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#createTextureFromSource
     * @since 4.1.0
     *
     * @param {*} source - The DOM source (may be `null` for RenderTextures; not yet supported in 3D).
     * @param {number} width - Texture width.
     * @param {number} height - Texture height.
     * @param {number} [scaleMode] - Scale mode (ignored at this stage; always NEAREST).
     * @param {boolean} [forceClamp] - Forces CLAMP_TO_EDGE (ignored; always clamped).
     * @param {boolean} [flipY] - Whether to flip Y on upload.
     * @param {object} [options] - Optional GL upload / sampler overrides.
     *
     * @return {object} Minimal texture wrapper.
     */
    createTextureFromSource: function (source, width, height, scaleMode, forceClamp, flipY, options)
    {
        return this._createTextureFromDOM(source, width, height, flipY, options);
    },

    /**
     * Texture Manager hook. Uploads an HTMLCanvasElement as a texture.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#createCanvasTexture
     * @since 4.1.0
     *
     * @param {HTMLCanvasElement} srcCanvas - The canvas source.
     * @param {boolean} [noRepeat] - Ignored (always clamped) in this phase.
     * @param {boolean} [flipY] - Whether to flip Y on upload.
     * @param {object} [options] - Optional GL upload / sampler overrides.
     *
     * @return {object} Minimal texture wrapper.
     */
    createCanvasTexture: function (srcCanvas, noRepeat, flipY, options)
    {
        return this._createTextureFromDOM(srcCanvas, srcCanvas.width, srcCanvas.height, flipY, options);
    },

    /**
     * Texture Manager hook. Uploads an HTMLVideoElement as a texture.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#createVideoTexture
     * @since 4.1.0
     *
     * @param {HTMLVideoElement} srcVideo - The video source.
     * @param {boolean} [noRepeat] - Ignored (always clamped) in this phase.
     * @param {boolean} [flipY] - Whether to flip Y on upload.
     * @param {object} [options] - Optional GL upload / sampler overrides.
     *
     * @return {object} Minimal texture wrapper.
     */
    createVideoTexture: function (srcVideo, noRepeat, flipY, options)
    {
        return this._createTextureFromDOM(srcVideo, srcVideo.videoWidth, srcVideo.videoHeight, flipY, options);
    },

    /**
     * Texture Manager hook. Creates a GL texture from a Uint8Array. Used to
     * provide the built-in `__NORMAL` texture during Texture Manager boot.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#createUint8ArrayTexture
     * @since 4.1.0
     *
     * @param {Uint8Array} data - Raw RGBA pixel data.
     * @param {number} width - Texture width.
     * @param {number} height - Texture height.
     * @param {boolean} [pma] - Whether to premultiply alpha (accepted for API parity).
     * @param {boolean} [flipY] - Whether to flip Y on upload.
     *
     * @return {object} Minimal texture wrapper.
     */
    createUint8ArrayTexture: function (data, width, height, pma, flipY)
    {
        var gl = this.gl;

        if (flipY === undefined) { flipY = true; }

        var tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!flipY);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pma !== false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        gl.bindTexture(gl.TEXTURE_2D, null);

        return {
            webGLTexture: tex,
            width: width,
            height: height,
            flipY: flipY,
            spectorMetadata: null
        };
    },

    /**
     * Releases a `WebGLTexture`. Called by Phaser's TextureSource lifecycle
     * (and a handful of GameObjects) when an underlying GL texture goes
     * away. The 2D `WebGLRenderer` exposes the same hook; the 3D backend
     * provides this minimal version so destroying a `Phaser.Game` running
     * on `WEBGL3D` does not throw at teardown.
     *
     * Accepts either a raw `WebGLTexture` or a small wrapper exposing a
     * `webGLTexture` property (the shape returned by
     * {@link #_createTextureFromDOM}).
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#deleteTexture
     * @since 4.2.0
     *
     * @param {(WebGLTexture|{ webGLTexture: WebGLTexture })} texture - Texture to delete.
     */
    deleteTexture: function (texture)
    {
        if (!this.gl || !texture) { return; }
        var raw = texture.webGLTexture || texture;
        if (raw instanceof WebGLTexture)
        {
            this.gl.deleteTexture(raw);
        }
    },

    /**
     * Releases a `WebGLFramebuffer`. The 3D backend does not allocate any
     * framebuffers itself, so this stub exists for symmetry with the 2D
     * renderer's API surface (some 2D code defensively pokes
     * `renderer.deleteFramebuffer`).
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#deleteFramebuffer
     * @since 4.2.0
     *
     * @param {WebGLFramebuffer} framebuffer - Framebuffer to delete.
     */
    deleteFramebuffer: function (framebuffer)
    {
        if (this.gl && framebuffer) { this.gl.deleteFramebuffer(framebuffer); }
    },

    /**
     * Releases references and listeners. Called by {@link Phaser.Game#destroy}.
     *
     * @method Phaser.Renderer.WebGL3D.WebGL3DRenderer#destroy
     * @since 4.1.0
     */
    destroy: function ()
    {
        if (this.game && this.game.scale)
        {
            this.game.scale.off(ScaleEvents.RESIZE, this.onResize, this);
        }

        if (this.materialManager)
        {
            this.materialManager.destroy();
            this.materialManager = null;
        }

        this.removeAllListeners();

        this.gl = null;
        this.canvas = null;
        this.game = null;
    }

});

//  Shared zero vector used when a material has no emissive contribution.
var ZERO_EMISSIVE = [ 0, 0, 0 ];

//  Comparators for the two scene-graph sort passes. Module-scope so
//  `Array.sort` doesn't allocate a new closure per frame.
function sortByDistanceAsc (a, b)
{
    return a.distance - b.distance;
}

function sortByDistanceDesc (a, b)
{
    return b.distance - a.distance;
}

/**
 * Writes the inverse-transpose of the upper-left 3x3 of a column-major
 * mat4 into a column-major mat3, in-place. Used to build `u_normalMatrix`
 * so normals survive non-uniform scaling correctly.
 *
 * Falls back to identity if the source is singular (zero determinant).
 *
 * @ignore
 *
 * @param {Float32Array} out - Target mat3 (9 floats, column-major).
 * @param {Float32Array} m - Source mat4 (16 floats, column-major).
 */
function writeNormalMatrix (out, m)
{
    //  Upper-left 3x3 of m, named as Aij = row i, col j.
    var a00 = m[0],  a10 = m[1],  a20 = m[2];
    var a01 = m[4],  a11 = m[5],  a21 = m[6];
    var a02 = m[8],  a12 = m[9],  a22 = m[10];

    //  Cofactor matrix (inverse-transpose equals cofactor / det).
    var c00 = a11 * a22 - a12 * a21;
    var c01 = a12 * a20 - a10 * a22;
    var c02 = a10 * a21 - a11 * a20;
    var c10 = a02 * a21 - a01 * a22;
    var c11 = a00 * a22 - a02 * a20;
    var c12 = a01 * a20 - a00 * a21;
    var c20 = a01 * a12 - a02 * a11;
    var c21 = a02 * a10 - a00 * a12;
    var c22 = a00 * a11 - a01 * a10;

    var det = a00 * c00 + a01 * c01 + a02 * c02;
    if (det === 0)
    {
        out[0] = 1; out[1] = 0; out[2] = 0;
        out[3] = 0; out[4] = 1; out[5] = 0;
        out[6] = 0; out[7] = 0; out[8] = 1;
        return;
    }

    var inv = 1 / det;

    //  Store column-major: col0 = (row 0 of inverse) = (c00, c10, c20)/det.
    out[0] = c00 * inv;
    out[1] = c10 * inv;
    out[2] = c20 * inv;
    out[3] = c01 * inv;
    out[4] = c11 * inv;
    out[5] = c21 * inv;
    out[6] = c02 * inv;
    out[7] = c12 * inv;
    out[8] = c22 * inv;
}

/**
 * Writes a `KHR_texture_transform` style UV transform into a column-major
 * mat3 so the shader can apply it as `(M * vec3(uv, 1.0)).xy`.
 *
 * Spec composition (matches the reference glTF math):
 *   `M = T(offset) * R(rotation) * S(scale)`
 *
 * Passing `null` yields the identity transform.
 *
 * @ignore
 *
 * @param {Float32Array} out - Target mat3 (9 floats, column-major).
 * @param {?{ offset: number[], scale: number[], rotation: number }} t - Transform spec.
 */
function writeUVTransform (out, t)
{
    if (!t)
    {
        out[0] = 1; out[1] = 0; out[2] = 0;
        out[3] = 0; out[4] = 1; out[5] = 0;
        out[6] = 0; out[7] = 0; out[8] = 1;
        return;
    }

    var ox = t.offset ? +t.offset[0] || 0 : 0;
    var oy = t.offset ? +t.offset[1] || 0 : 0;
    var sx = t.scale ? ((t.scale[0] !== undefined) ? +t.scale[0] : 1) : 1;
    var sy = t.scale ? ((t.scale[1] !== undefined) ? +t.scale[1] : 1) : 1;
    var r = +t.rotation || 0;
    var c = Math.cos(r);
    var s = Math.sin(r);

    //  Column-major M = T * R * S.
    //  col0 = (c*sx,  s*sx, 0)
    //  col1 = (-s*sy, c*sy, 0)
    //  col2 = (ox,    oy,   1)
    out[0] = c * sx;  out[1] = s * sx;  out[2] = 0;
    out[3] = -s * sy; out[4] = c * sy;  out[5] = 0;
    out[6] = ox;      out[7] = oy;      out[8] = 1;
}

/**
 * Configures GL blend state for a given {@link Phaser.Renderer.WebGL3D.Material}
 * blend mode. Uses premultiplied-alpha friendly equations so that
 * `backgroundColor` and texture alpha compose cleanly.
 *
 * @ignore
 */
function applyBlendMode (gl, mode)
{
    switch (mode)
    {
        case 'additive':
            gl.blendEquation(gl.FUNC_ADD);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            break;

        case 'multiply':
            gl.blendEquation(gl.FUNC_ADD);
            gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA);
            break;

        case 'normal':
        default:
            gl.blendEquation(gl.FUNC_ADD);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            break;
    }
}

module.exports = WebGL3DRenderer;
