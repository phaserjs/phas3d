/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var AnimationMixer3D = require('../animation3d/AnimationMixer3D');
var Billboard3D = require('./Billboard3D');
var BlobShadow3D = require('./BlobShadow3D');
var Class = require('../utils/Class');
var Cube = require('./primitives/Cube');
var InstancedMesh3D = require('./InstancedMesh3D');
var Material = require('../renderer/webgl3d/Material');
var Mesh3D = require('./Mesh3D');
var Object3D = require('./Object3D');
var Plane = require('./primitives/Plane');
var PluginCache = require('../plugins/PluginCache');
var Ray3D = require('../cameras/3d/Ray3D');
var SceneEvents = require('../scene/events');
var SkinnedMesh3D = require('./SkinnedMesh3D');

/**
 * @classdesc
 * Scene plugin that provides the factory methods used to create 3D game
 * objects. Mirrors the ergonomics of the 2D
 * {@link Phaser.GameObjects.GameObjectFactory}: you access it as
 * `this.add3D` inside a Scene and call e.g. `this.add3D.cube(material)`
 * which both instantiates the mesh and appends it to the Scene's
 * `displayList3D` (the array the renderer walks each frame).
 *
 * The factory also owns `scene.displayList3D`. Meshes added via this plugin
 * are automatically part of the render / culling set. Meshes created
 * manually (`new Mesh3D(...)`) can be registered via {@link #existing}.
 *
 * Nested children do NOT need to be added to `displayList3D`; only root
 * nodes are walked. The renderer recurses into each root's `children`
 * subtree.
 *
 * @class GameObjectFactory3D
 * @memberof Phaser.GameObjects3D
 * @constructor
 * @since 4.1.0
 *
 * @param {Phaser.Scene} scene - The Scene this factory belongs to.
 */
var GameObjectFactory3D = new Class({

    initialize:

    function GameObjectFactory3D (scene)
    {
        /**
         * The Scene that owns this factory.
         *
         * @name Phaser.GameObjects3D.GameObjectFactory3D#scene
         * @type {Phaser.Scene}
         */
        this.scene = scene;

        /**
         * Reference to the Scene.Systems owner.
         *
         * @name Phaser.GameObjects3D.GameObjectFactory3D#systems
         * @type {Phaser.Scenes.Systems}
         */
        this.systems = scene.sys;

        /**
         * Scene event emitter. Shortcut for `systems.events`.
         *
         * @name Phaser.GameObjects3D.GameObjectFactory3D#events
         * @type {Phaser.Events.EventEmitter}
         */
        this.events = scene.sys.events;

        /**
         * The Scene's 3D display list. Each entry is a root node (Mesh3D or
         * Object3D) that the renderer traverses every frame. Owned by the
         * factory so it's always available at `scene.displayList3D`.
         *
         * @name Phaser.GameObjects3D.GameObjectFactory3D#displayList
         * @type {Array<Phaser.GameObjects3D.Object3D>}
         */
        this.displayList = [];

        this.events.once(SceneEvents.BOOT, this.boot, this);
        this.events.on(SceneEvents.START, this.start, this);
    },

    /**
     * Scene BOOT handler. Exposes `scene.displayList3D` as an alias for
     * `this.displayList` so the renderer's legacy lookup still works.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#boot
     * @private
     * @since 4.1.0
     */
    boot: function ()
    {
        this.scene.displayList3D = this.displayList;

        this.events.once(SceneEvents.DESTROY, this.destroy, this);
    },

    /**
     * Scene START handler.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#start
     * @private
     * @since 4.1.0
     */
    start: function ()
    {
        this.events.once(SceneEvents.SHUTDOWN, this.shutdown, this);
    },

    /**
     * Adds a pre-existing root node to the Scene's 3D display list.
     *
     * If the same instance is passed twice the second call is a no-op. Child
     * nodes must not be passed here - they are already walked as part of
     * their parent's subtree.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#existing
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Object3D} node - The root node to register.
     *
     * @return {Phaser.GameObjects3D.Object3D} The same node.
     */
    existing: function (node)
    {
        if (this.displayList.indexOf(node) === -1)
        {
            this.displayList.push(node);
        }
        return node;
    },

    /**
     * Removes a node from the Scene's 3D display list. Does not destroy it.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#remove
     * @since 4.1.0
     *
     * @param {Phaser.GameObjects3D.Object3D} node - The node to unregister.
     *
     * @return {this}
     */
    remove: function (node)
    {
        var idx = this.displayList.indexOf(node);
        if (idx !== -1) { this.displayList.splice(idx, 1); }
        return this;
    },

    /**
     * Creates an empty {@link Phaser.GameObjects3D.Object3D} node. Useful as
     * a pivot: parent several meshes under one to translate / rotate them as
     * a group.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#object3D
     * @since 4.1.0
     *
     * @return {Phaser.GameObjects3D.Object3D} The new node, already added to the display list.
     */
    object3D: function ()
    {
        return this.existing(new Object3D());
    },

    /**
     * Creates a WEBGL3D material. This is the friendly path for examples and
     * simple games; advanced users can still instantiate
     * `Phaser.Renderer.WebGL3D.Material` directly.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#material
     * @since 4.2.0
     *
     * @param {(string|object)} type - `'lit'`, `'unlit'`, an internal material type, or a config object with `type`.
     * @param {object} [config] - Material configuration.
     *
     * @return {Phaser.Renderer.WebGL3D.Material}
     */
    material: function (type, config)
    {
        if (typeof type === 'object')
        {
            config = type;
            type = config.type || 'lit';
        }

        config = config || {};

        var materialType = type || 'lit';
        if (materialType === 'lit')
        {
            materialType = config.texture ? 'lit_textured' : 'lit_color';
        }
        else if (materialType === 'unlit')
        {
            materialType = config.texture ? 'unlit_textured' : 'unlit_color';
        }

        return new Material(materialType, config);
    },

    /**
     * Creates a {@link Phaser.GameObjects3D.Cube}. Accepts the old low-level
     * `cube(material)` form and the friendlier `cube({ texture, color, ... })`
     * shorthand.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#cube
     * @since 4.1.0
     *
     * @param {(Phaser.Renderer.WebGL3D.Material|object)} [config] - Material instance or cube configuration.
     *
     * @return {Phaser.GameObjects3D.Cube}
     */
    cube: function (config)
    {
        var material = _resolveMaterial(this, config, 'lit');
        var cube = this.existing(new Cube(this.scene, material));

        if (!_isMaterial(config)) { _applyTransformOptions(cube, config); }

        return cube;
    },

    /**
     * Creates a {@link Phaser.GameObjects3D.Plane}. Accepts the old low-level
     * `plane(material)` form and the friendlier `plane({ texture, color, ... })`
     * shorthand.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#plane
     * @since 4.1.0
     *
     * @param {(Phaser.Renderer.WebGL3D.Material|object)} [config] - Material instance or plane configuration.
     *
     * @return {Phaser.GameObjects3D.Plane}
     */
    plane: function (config)
    {
        var material = _resolveMaterial(this, config, 'lit');
        var plane = this.existing(new Plane(this.scene, material));

        if (!_isMaterial(config)) { _applyTransformOptions(plane, config); }

        return plane;
    },

    /**
     * Creates a vertical plane that faces the active 3D camera.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#billboard
     * @since 4.2.0
     *
     * @param {object} [config] - Billboard configuration.
     *
     * @return {Phaser.GameObjects3D.Billboard3D}
     */
    billboard: function (config)
    {
        config = config || {};

        var material = _resolveMaterial(this, config, config.material || 'unlit');
        var billboard = this.existing(new Billboard3D(this.scene, material, config));

        _applyTransformOptions(billboard, config);

        return billboard;
    },

    /**
     * Creates a cheap circular shadow plane that follows a target.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#blobShadow
     * @since 4.2.0
     *
     * @param {Phaser.GameObjects3D.Object3D} target - Target to follow.
     * @param {object} [config] - Shadow configuration.
     *
     * @return {Phaser.GameObjects3D.BlobShadow3D}
     */
    blobShadow: function (target, config)
    {
        config = config || {};

        var texture = config.texture || _createBlobShadowTexture(this.scene, config);
        var material = config.material || this.material('unlit', {
            texture: texture,
            color: config.color || [ 0, 0, 0, config.alpha !== undefined ? config.alpha : 0.35 ],
            transparent: true,
            blendMode: 'normal',
            cullFace: 'none',
            fog: config.fog !== undefined ? config.fog : false
        });

        var shadow = this.existing(new BlobShadow3D(this.scene, target, material, config));

        return shadow;
    },

    /**
     * Creates a generic {@link Phaser.GameObjects3D.Mesh3D} from an explicit
     * geometry. Prefer the primitive helpers (`cube`, `plane`) when possible.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#mesh
     * @since 4.1.0
     *
     * @param {object} geometry - Raw geometry. See {@link Phaser.GameObjects3D.Mesh3D}.
     * @param {Phaser.Renderer.WebGL3D.Material} material - The material to render with.
     *
     * @return {Phaser.GameObjects3D.Mesh3D}
     */
    mesh: function (geometry, material)
    {
        return this.existing(new Mesh3D(this.scene, geometry, material));
    },

    /**
     * Creates a {@link Phaser.GameObjects3D.InstancedMesh3D} from an
     * arbitrary geometry. The returned mesh ships with `maxInstances`
     * identity transforms; write the per-instance transforms / colours
     * with `setMatrixAt` / `setPositionAt` / `setColorAt` and call
     * `commitInstances()` (or just set `instancesDirty = true`).
     *
     * The whole batch draws in **one** GL call regardless of `count`, so
     * use it for swarms, foliage, voxels, particles-as-cubes, etc.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#instancedMesh
     * @since 4.2.0
     *
     * @param {object} geometry - Same shape as {@link Phaser.GameObjects3D.Mesh3D}.
     * @param {Phaser.Renderer.WebGL3D.Material} material - Material to render with.
     * @param {(number|object)} [maxOrConfig] - Either the max instance count (shorthand) or an object `{ maxInstances, count, useColors }`.
     *
     * @return {Phaser.GameObjects3D.InstancedMesh3D}
     */
    instancedMesh: function (geometry, material, maxOrConfig)
    {
        var cfg = (typeof maxOrConfig === 'number')
            ? { maxInstances: maxOrConfig }
            : (maxOrConfig || {});
        return this.existing(new InstancedMesh3D(this.scene, geometry, material, cfg));
    },

    /**
     * Convenience helper: an `InstancedMesh3D` backed by a unit cube
     * geometry. Accepts the same friendly config as
     * {@link #cube} for the material side (`material`, `texture`,
     * `color`, `shading`, …) plus `maxInstances` / `useColors`.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#instancedCube
     * @since 4.2.0
     *
     * @param {object} [config] - Configuration. `maxInstances` (default 1024), `useColors` (default false), plus any material option.
     *
     * @return {Phaser.GameObjects3D.InstancedMesh3D}
     */
    instancedCube: function (config)
    {
        config = config || {};
        var material = _resolveMaterial(this, config, 'lit');
        var template = new Cube(this.scene, material);
        var instCfg = {
            maxInstances: config.maxInstances,
            count: config.count,
            useColors: !!config.useColors
        };
        var mesh = this.existing(new InstancedMesh3D(this.scene, {
            positions: template.positions,
            uvs: template.uvs,
            normals: template.normals,
            indices: template.indices,
            boundingSphere: template.boundingSphere
        }, material, instCfg));
        //  The temporary `template` was added to the display list by `new Cube(...)`.
        //  Drop it so the renderer does not waste a draw call on it.
        this.remove(template);
        return mesh;
    },

    /**
     * Convenience helper: an `InstancedMesh3D` backed by a unit XZ plane.
     * Useful for grass, foliage, blob shadows, decals, etc.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#instancedPlane
     * @since 4.2.0
     *
     * @param {object} [config] - Same shape as {@link #instancedCube}.
     *
     * @return {Phaser.GameObjects3D.InstancedMesh3D}
     */
    instancedPlane: function (config)
    {
        config = config || {};
        var material = _resolveMaterial(this, config, 'lit');
        var template = new Plane(this.scene, material);
        var instCfg = {
            maxInstances: config.maxInstances,
            count: config.count,
            useColors: !!config.useColors
        };
        var mesh = this.existing(new InstancedMesh3D(this.scene, {
            positions: template.positions,
            uvs: template.uvs,
            normals: template.normals,
            indices: template.indices,
            boundingSphere: template.boundingSphere
        }, material, instCfg));
        this.remove(template);
        return mesh;
    },

    /**
     * Instantiates a glTF asset previously loaded via `this.load.gltf(...)`
     * into live {@link Phaser.GameObjects3D.Object3D} /
     * {@link Phaser.GameObjects3D.Mesh3D} / {@link Phaser.GameObjects3D.SkinnedMesh3D}
     * nodes, including animations.
     *
     * Returns a single root node that mirrors `asset.scenes[sceneIndex]` and
     * is already registered with the Scene's 3D display list, so it renders
     * the next frame. Move / rotate / scale it like any other Object3D.
     *
     * Resources shared across invocations:
     * - Texture wrappers (one per glTF texture, preserving sampler state).
     * - Static material instances (one per unique glTF material).
     * - Skinned material instances (a second copy per glTF material that is
     *   used by at least one skinned primitive - the `skinned: true` flag
     *   cannot share state with a static variant).
     *
     * Resources allocated per call:
     * - A fresh `Object3D` per glTF node.
     * - A fresh `Mesh3D` / `SkinnedMesh3D` per glTF primitive. Geometry
     *   typed arrays are shared with the asset template; do not mutate them.
     * - When `asset.animations.length > 0`, one
     *   {@link Phaser.Animation3D.AnimationMixer3D} bound to the instance's
     *   node list. The mixer is exposed as `root.mixer`, the clip list as
     *   `root.animations`, and it auto-subscribes to the Scene `UPDATE`
     *   event (opt out with `autoUpdate: false`).
     *
     * If `asset.lights.length > 0` and `options.includeLights !== false`,
     * the first directional light and the first (up to
     * `MAX_POINT_LIGHTS`) point lights are forwarded to
     * `this.scene.lights3d`. This is a one-shot application: re-calling
     * `gltf()` for the same asset does not re-apply them.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#gltf
     * @since 4.2.0
     *
     * @param {string} key - Cache key used in `this.load.gltf(key, url)`.
     * @param {object} [options] - Instantiation options.
     * @param {number} [options.sceneIndex] - Override `asset.defaultSceneIndex`.
     * @param {boolean} [options.includeLights=true] - Forward `KHR_lights_punctual` data to `this.lights3d`.
     * @param {number} [options.vertexSnap=0] - Apply a vertex-snap value to every generated material.
     * @param {boolean} [options.affineUV=false] - Apply affine UV to every generated material.
     * @param {(string|boolean)} [options.autoPlay] - Backwards-compatible animation shortcut. When a string, plays the clip with that name immediately (looped). When `true`, plays the first clip. Defaults to `false` (no auto-play).
     * @param {(string|number|boolean)} [options.animation] - Friendly animation shortcut. `true` or `0` plays the first clip, a number plays by index, a string plays by clip name, and `false` disables auto-play.
     * @param {boolean} [options.autoUpdate=true] - Forwarded to the mixer. Set to `false` if you want to advance animations manually via `root.mixer.update(dt)`.
     * @param {number} [options.x=0] - Optional root X position.
     * @param {number} [options.y=0] - Optional root Y position.
     * @param {number} [options.z=0] - Optional root Z position.
     * @param {number} [options.scale] - Optional uniform root scale.
     * @param {number} [options.rotationX] - Optional root X rotation in radians.
     * @param {number} [options.rotationY] - Optional root Y rotation in radians.
     * @param {number} [options.rotationZ] - Optional root Z rotation in radians.
     * @param {(string|function|Phaser.Renderer.WebGL3D.Material)} [options.material] - Optional material preset: `'lit'`, `'unlit'`, a callback, or a replacement Material.
     *
     * @return {Phaser.GameObjects3D.Object3D} A root node that owns the whole instantiated hierarchy. Carries `root.mixer` and `root.animations` when the asset ships clips, both `null` otherwise.
     */
    gltf: function (key, options)
    {
        var cache = this.scene.sys.cache && this.scene.sys.cache.gltf;
        if (!cache)
        {
            throw new Error('[GameObjectFactory3D.gltf] glTF cache not available (WEBGL3D_RENDERER build required)');
        }

        var asset = cache.get(key);
        if (!asset)
        {
            throw new Error('[GameObjectFactory3D.gltf] No asset for key "' + key + '". Did you call this.load.gltf("' + key + '", url) and wait for the loader to finish?');
        }

        options = options || {};
        var sceneIndex = (options.sceneIndex !== undefined) ? options.sceneIndex : asset.defaultSceneIndex;
        var includeLights = options.includeLights !== false;

        var renderer = this.scene.sys.game.renderer;
        var state = _ensureInstanceState(asset, renderer, options);

        //  Pass 1: allocate an Object3D per glTF node. Done up front so
        //  skins can resolve joint node references across the whole scene
        //  graph before meshes are attached.
        var instanceNodes = _allocateNodes(asset);

        //  Pass 2: wire children according to each node template. A node
        //  that never appears as a child of another, and isn't in the
        //  target scene's roots list, becomes an orphan and is discarded.
        _wireHierarchy(instanceNodes, asset);

        //  Pass 3: attach Mesh3D / SkinnedMesh3D primitives. Skinned
        //  meshes look up their joint Object3Ds from `instanceNodes`.
        _attachMeshes(instanceNodes, asset, state, this.scene);

        //  Build the external root: gather scene roots under a single
        //  parent Object3D so the caller has one handle.
        var rootIndices = asset.scenes[sceneIndex] || [];
        var root = new Object3D();
        root.type = 'GLTFModel';
        root.name = (options.instanceName) || ('gltf:' + key);

        for (var i = 0; i < rootIndices.length; i++)
        {
            var rootNode = instanceNodes[rootIndices[i]];
            if (rootNode) { root.add(rootNode); }
        }

        _applyTransformOptions(root, options);
        _applyMaterialPreset(root, options.material);

        if (includeLights && asset.lights && asset.lights.length)
        {
            _applyLights(asset, this.scene);
        }

        //  Animations: hook up a per-instance mixer bound to this instance's
        //  Object3D nodes. Clips themselves are shared with the asset.
        root.mixer = null;
        root.animations = null;
        root.nodes = instanceNodes;
        root.findNode = findNode;
        root.findNodes = findNodes;
        root.findMesh = findMesh;
        root.findMeshes = findMeshes;
        if (asset.animations && asset.animations.length)
        {
            var mixer = new AnimationMixer3D(this.scene, asset.animations, instanceNodes, {
                autoUpdate: options.autoUpdate !== false
            });
            root.mixer = mixer;
            root.animations = asset.animations;

            var clip = _resolveAnimationClip(asset, options);
            if (clip)
            {
                mixer.play(clip, { loop: true });
            }
        }

        return this.existing(root);
    },

    /**
     * Intersects a world-space ray against the bounding spheres of 3D meshes
     * in the given roots (or the whole 3D display list when omitted).
     *
     * This is a fast gameplay/editor picking helper, not a triangle-accurate
     * mesh raycast. Skinned meshes currently only participate when they expose
     * a manual `boundingSphere`.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#raycast
     * @since 4.2.0
     *
     * @param {Phaser.Cameras.ThreeD.Ray3D} ray - World-space ray.
     * @param {(Phaser.GameObjects3D.Object3D|Phaser.GameObjects3D.Object3D[])} [roots] - Optional root or root list.
     *
     * @return {object[]} Sorted hit records: `{ object, root, distance, point, sphere }`.
     */
    raycast: function (ray, roots)
    {
        if (!ray) { return []; }

        if (!roots)
        {
            roots = this.displayList;
        }
        else if (!Array.isArray(roots))
        {
            roots = [ roots ];
        }

        var hits = [];

        for (var i = 0; i < roots.length; i++)
        {
            _raycastNode(ray, roots[i], roots[i], hits);
        }

        hits.sort(sortRaycastHits);

        return hits;
    },

    /**
     * Builds a picking ray from a pointer/canvas coordinate and intersects it
     * against the 3D display list (or a supplied root list).
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#raycastFromPointer
     * @since 4.2.0
     *
     * @param {(Phaser.Input.Pointer|object|number)} pointerOrX - Pointer-like object with `x`/`y`, or canvas X.
     * @param {(object|number)} [optionsOrY] - Options object, or canvas Y when the first arg is numeric.
     * @param {object} [options] - Optional `{ camera, roots, ray }` when using numeric coordinates.
     *
     * @return {object[]} Sorted hit records.
     */
    raycastFromPointer: function (pointerOrX, optionsOrY, options)
    {
        var x;
        var y;

        if (typeof pointerOrX === 'number')
        {
            x = pointerOrX;
            y = optionsOrY;
            options = options || {};
        }
        else
        {
            x = pointerOrX.x;
            y = pointerOrX.y;
            options = optionsOrY || {};
        }

        var camera = options.camera ||
            (this.scene.cameras3d && this.scene.cameras3d.main) ||
            this.scene.camera3D ||
            (this.scene.sys && this.scene.sys.camera3D);

        if (!camera || !camera.getRay) { return []; }

        var renderer = this.scene.sys.game.renderer;
        var ray = camera.getRay(x, y, renderer.width, renderer.height, options.ray || new Ray3D());

        return this.raycast(ray, options.roots);
    },

    /**
     * Scene SHUTDOWN handler. Clears the display list but does NOT destroy
     * meshes (mirrors the 2D DisplayList behaviour: a Scene restart should
     * not nuke user-owned objects).
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#shutdown
     * @private
     * @since 4.1.0
     */
    shutdown: function ()
    {
        this.displayList.length = 0;
        this.events.off(SceneEvents.SHUTDOWN, this.shutdown, this);
    },

    /**
     * Scene DESTROY handler. Drops references but leaves mesh cleanup to the
     * caller.
     *
     * @method Phaser.GameObjects3D.GameObjectFactory3D#destroy
     * @since 4.1.0
     */
    destroy: function ()
    {
        this.shutdown();

        this.events.off(SceneEvents.START, this.start, this);
        this.events.off(SceneEvents.DESTROY, this.destroy, this);

        if (this.scene) { this.scene.displayList3D = null; }

        this.scene = null;
        this.systems = null;
        this.events = null;
        this.displayList = null;
    }

});

function _isMaterial (value)
{
    return !!(value && value.type && value.color && value.depthTest !== undefined);
}

function _resolveMaterial (factory, config, defaultType)
{
    if (_isMaterial(config)) { return config; }

    config = config || {};

    if (_isMaterial(config.material)) { return config.material; }

    return factory.material(config.material || config.type || defaultType || 'lit', config);
}

function _applyTransformOptions (node, options)
{
    if (!node || !options) { return node; }

    if (options.x !== undefined || options.y !== undefined || options.z !== undefined)
    {
        node.setPosition(
            options.x !== undefined ? options.x : node.position.x,
            options.y !== undefined ? options.y : node.position.y,
            options.z !== undefined ? options.z : node.position.z
        );
    }

    if (options.scale !== undefined || options.scaleX !== undefined || options.scaleY !== undefined || options.scaleZ !== undefined)
    {
        var sx = options.scaleX !== undefined ? options.scaleX : (options.scale !== undefined ? options.scale : node.scale.x);
        var sy = options.scaleY !== undefined ? options.scaleY : (options.scale !== undefined ? options.scale : node.scale.y);
        var sz = options.scaleZ !== undefined ? options.scaleZ : (options.scale !== undefined ? options.scale : node.scale.z);
        node.setScale(sx, sy, sz);
    }

    if (options.rotationX !== undefined || options.rotationY !== undefined || options.rotationZ !== undefined)
    {
        node.setRotation(
            options.rotationX !== undefined ? options.rotationX : node.rotation.x,
            options.rotationY !== undefined ? options.rotationY : node.rotation.y,
            options.rotationZ !== undefined ? options.rotationZ : node.rotation.z
        );
    }

    return node;
}

function _cloneMaterial (material, type)
{
    return new Material(type || material.type, {
        color: material.color ? material.color.slice() : [ 1, 1, 1, 1 ],
        texture: material.texture || null,
        vertexSnap: material.vertexSnap,
        affineUV: material.affineUV,
        cullFace: material.cullFace,
        depthTest: material.depthTest,
        transparent: material.transparent,
        alphaTest: material.alphaTest,
        blendMode: material.blendMode,
        fog: material.fog,
        vertexColors: material.vertexColors,
        shading: material.shading,
        skinned: material.skinned
    });
}

function _setMaterialPreset (node, preset)
{
    if (node.material)
    {
        if (_isMaterial(preset))
        {
            node.material = preset;
        }
        else if (typeof preset === 'function')
        {
            var local = _cloneMaterial(node.material);
            var replacement = preset(local, node);
            node.material = replacement || local;
        }
        else if (preset === 'unlit')
        {
            var unlitType = (node.material.type === 'lit_textured') ? 'unlit_textured' :
                (node.material.type === 'lit_color' ? 'unlit_color' : node.material.type);
            node.material = _cloneMaterial(node.material, unlitType);
        }
        else if (preset === 'lit')
        {
            var litType = (node.material.type === 'unlit_textured') ? 'lit_textured' :
                (node.material.type === 'unlit_color' ? 'lit_color' : node.material.type);
            node.material = _cloneMaterial(node.material, litType);
        }
    }

    var kids = node.children;
    if (kids && kids.length)
    {
        for (var i = 0; i < kids.length; i++)
        {
            _setMaterialPreset(kids[i], preset);
        }
    }
}

function _applyMaterialPreset (root, preset)
{
    if (!root || !preset) { return; }
    _setMaterialPreset(root, preset);
}

function _resolveAnimationClip (asset, options)
{
    if (!asset.animations || !asset.animations.length) { return null; }

    var requested = (options.animation !== undefined) ? options.animation : options.autoPlay;

    if (requested === undefined || requested === null || requested === false) { return null; }
    if (requested === true) { return asset.animations[0]; }
    if (typeof requested === 'number') { return asset.animations[requested] || null; }
    if (typeof requested === 'string')
    {
        for (var i = 0; i < asset.animations.length; i++)
        {
            if (asset.animations[i] && asset.animations[i].name === requested) { return asset.animations[i]; }
        }
    }

    return null;
}

function _createBlobShadowTexture (scene, config)
{
    var size = config.textureSize || 64;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    var ctx = canvas.getContext('2d');
    var half = size / 2;
    var gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.65, 'rgba(255,255,255,0.75)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    var renderer = scene.sys.game.renderer;

    return renderer.createCanvasTexture(canvas, true, false);
}

function _matchesNode (node, matcher)
{
    if (!node) { return false; }
    if (typeof matcher === 'function') { return matcher(node); }
    return node.name === matcher;
}

function _walkModel (node, matcher, out, meshesOnly, firstOnly)
{
    if (!node) { return null; }

    var isMesh = node.type === 'Mesh3D' || node.type === 'SkinnedMesh3D';
    if ((!meshesOnly || isMesh) && _matchesNode(node, matcher))
    {
        if (firstOnly) { return node; }
        out.push(node);
    }

    var kids = node.children;
    if (kids && kids.length)
    {
        for (var i = 0; i < kids.length; i++)
        {
            var found = _walkModel(kids[i], matcher, out, meshesOnly, firstOnly);
            if (found) { return found; }
        }
    }

    return null;
}

function findNode (matcher)
{
    return _walkModel(this, matcher, null, false, true);
}

function findNodes (matcher)
{
    var out = [];
    _walkModel(this, matcher, out, false, false);
    return out;
}

function findMesh (matcher)
{
    return _walkModel(this, matcher, null, true, true);
}

function findMeshes (matcher)
{
    var out = [];
    _walkModel(this, matcher, out, true, false);
    return out;
}

function sortRaycastHits (a, b)
{
    return a.distance - b.distance;
}

function _raycastNode (ray, node, root, hits)
{
    if (!node || !node.visible) { return; }

    var pickSphere = node.boundingSphere || node.pickSphere;

    if (node.material && pickSphere && (node.type === 'Mesh3D' || node.type === 'SkinnedMesh3D'))
    {
        var world = node.getWorldMatrix().val;
        var sphere = pickSphere;
        var lx = sphere.center[0];
        var ly = sphere.center[1];
        var lz = sphere.center[2];
        var cx = world[0] * lx + world[4] * ly + world[8]  * lz + world[12];
        var cy = world[1] * lx + world[5] * ly + world[9]  * lz + world[13];
        var cz = world[2] * lx + world[6] * ly + world[10] * lz + world[14];

        var sx = Math.sqrt(world[0] * world[0] + world[1] * world[1] + world[2]  * world[2]);
        var sy = Math.sqrt(world[4] * world[4] + world[5] * world[5] + world[6]  * world[6]);
        var sz = Math.sqrt(world[8] * world[8] + world[9] * world[9] + world[10] * world[10]);
        var radius = sphere.radius * Math.max(sx, Math.max(sy, sz));
        var distance = ray.intersectSphere(cx, cy, cz, radius);

        if (distance !== null)
        {
            hits.push({
                object: node,
                root: root,
                distance: distance,
                point: ray.at(distance),
                sphere: {
                    center: [ cx, cy, cz ],
                    radius: radius
                }
            });
        }
    }

    var kids = node.children;
    if (kids && kids.length)
    {
        for (var i = 0; i < kids.length; i++)
        {
            _raycastNode(ray, kids[i], root, hits);
        }
    }
}

/**
 * Lazily builds (and caches on the asset itself) the renderer-dependent
 * state required to instantiate a glTF asset: texture wrappers, static
 * Material instances and (on demand) parallel skinned Material
 * instances for primitives that need linear blend skinning. Also
 * remembers which renderer the state was built for, so a stale state
 * is rebuilt when a Game is destroyed and recreated on the same page.
 *
 * @private
 */
function _ensureInstanceState (asset, renderer, options)
{
    var state = asset._instanceState;
    if (state && state.renderer === renderer)
    {
        return state;
    }

    state = {
        renderer: renderer,
        textures: [],
        materials: [],
        //  Lazily populated parallel to `materials`: slot i is a skinned
        //  clone of materials[i] when at least one skinned primitive
        //  references it. Left `undefined` otherwise to save memory.
        skinnedMaterials: [],
        options: options
    };

    if (asset.textures && asset.textures.length)
    {
        for (var t = 0; t < asset.textures.length; t++)
        {
            var gt = asset.textures[t] || {};
            var img = (gt.source !== undefined && asset.images) ? asset.images[gt.source] : null;
            if (!img || !renderer || !renderer.createTextureFromSource)
            {
                state.textures.push(null);
                continue;
            }

            //  glTF texture coordinates are authored for unflipped image
            //  upload. This matches standard viewers (three.js explicitly
            //  sets texture.flipY = false for glTF). Premultiplied alpha is
            //  also disabled: glTF baseColor textures store straight alpha.
            state.textures.push(renderer.createTextureFromSource(
                img,
                img.width,
                img.height,
                undefined,
                undefined,
                false,
                _getSamplerOptions(renderer.gl, asset, gt)
            ));
        }
    }
    else if (asset.images)
    {
        for (var i = 0; i < asset.images.length; i++)
        {
            var fallback = asset.images[i];
            if (!fallback || !renderer || !renderer.createTextureFromSource)
            {
                state.textures.push(null);
                continue;
            }
            state.textures.push(renderer.createTextureFromSource(
                fallback,
                fallback.width,
                fallback.height,
                undefined,
                undefined,
                false,
                _getSamplerOptions(renderer.gl, asset, null)
            ));
        }
    }

    if (asset.materials)
    {
        for (var m = 0; m < asset.materials.length; m++)
        {
            state.materials.push(_buildMaterial(asset, state, m, options, false));
        }
    }

    //  A fallback material used when a primitive references `material: -1`
    //  (default glTF material). Grey, double-sided, lit. The skinned
    //  variant is built on first need.
    state.defaultMaterial = new Material('lit_color', {
        color: [ 0.8, 0.8, 0.8, 1 ],
        cullFace: 'none'
    });
    state.defaultSkinnedMaterial = null;

    asset._instanceState = state;
    return state;
}

function _isMipmapFilter (gl, filter)
{
    return filter === gl.NEAREST_MIPMAP_NEAREST ||
        filter === gl.LINEAR_MIPMAP_NEAREST ||
        filter === gl.NEAREST_MIPMAP_LINEAR ||
        filter === gl.LINEAR_MIPMAP_LINEAR;
}

function _getSamplerOptions (gl, asset, texture)
{
    var sampler = null;

    if (texture && texture.sampler !== undefined && asset.samplers)
    {
        sampler = asset.samplers[texture.sampler] || null;
    }

    //  glTF's sampler enum values are WebGL enum values. When no sampler is
    //  present, use WebGL/glTF viewer defaults: linear filtering, repeat
    //  wrapping, and mipmaps for the default minification filter.
    var minFilter = sampler && sampler.minFilter ? sampler.minFilter : gl.LINEAR_MIPMAP_LINEAR;
    var magFilter = sampler && sampler.magFilter ? sampler.magFilter : gl.LINEAR;

    return {
        premultiplyAlpha: false,
        minFilter: minFilter,
        magFilter: magFilter,
        wrapS: sampler && sampler.wrapS ? sampler.wrapS : gl.REPEAT,
        wrapT: sampler && sampler.wrapT ? sampler.wrapT : gl.REPEAT,
        generateMipmap: _isMipmapFilter(gl, minFilter)
    };
}

/**
 * Builds a Material instance for the given glTF material template. The
 * `skinned` flag selects the linear-blend-skinning variant (shader key
 * `<type>:skinned`). Materials with `textureIndex !== null` but no
 * resolvable texture are silently demoted to the non-textured flavour so
 * the mesh still renders.
 *
 * @private
 */
function _buildMaterial (asset, state, materialIndex, options, skinned)
{
    var mt = asset.materials[materialIndex];
    var cfg = {
        color: mt.color,
        transparent: mt.transparent,
        alphaTest: mt.alphaTest || 0,
        cullFace: mt.doubleSided ? 'none' : 'back',
        skinned: !!skinned
    };
    if (options && options.vertexSnap !== undefined) { cfg.vertexSnap = options.vertexSnap; }
    if (options && options.affineUV !== undefined) { cfg.affineUV = options.affineUV; }

    if (mt.emissive)
    {
        cfg.emissive = [ mt.emissive[0], mt.emissive[1], mt.emissive[2] ];
    }

    //  Emissive map is sampled with TEXCOORD_0 (same as baseColor) and only
    //  has an effect on `*_textured` materials.
    var emissiveTex = (mt.emissiveTextureIndex !== null && mt.emissiveTextureIndex !== undefined)
        ? state.textures[mt.emissiveTextureIndex]
        : null;
    if (emissiveTex) { cfg.emissiveTexture = emissiveTex; }

    //  Normal map: only consumed by lit_textured. Tangent frame is derived
    //  in the fragment shader from screen-space derivatives.
    var normalTex = (mt.normalTextureIndex !== null && mt.normalTextureIndex !== undefined)
        ? state.textures[mt.normalTextureIndex]
        : null;
    if (normalTex)
    {
        cfg.normalTexture = normalTex;
        cfg.normalScale = (mt.normalScale !== undefined) ? mt.normalScale : 1;
    }

    //  Occlusion map: also lit_textured only. Read from the red channel
    //  in the shader.
    var occlusionTex = (mt.occlusionTextureIndex !== null && mt.occlusionTextureIndex !== undefined)
        ? state.textures[mt.occlusionTextureIndex]
        : null;
    if (occlusionTex)
    {
        cfg.occlusionTexture = occlusionTex;
        cfg.occlusionStrength = (mt.occlusionStrength !== undefined) ? mt.occlusionStrength : 1;
    }

    //  Texture transform (KHR_texture_transform). Applied globally to every
    //  map by the textured shaders. Pass a copy so future runtime tweaks on
    //  one Material don't bleed into clones / siblings.
    if (mt.textureTransform)
    {
        var tt = mt.textureTransform;
        cfg.textureTransform = {
            offset: [ tt.offset[0], tt.offset[1] ],
            scale: [ tt.scale[0], tt.scale[1] ],
            rotation: tt.rotation
        };
    }

    //  TEXCOORD set selection. Forwarded as-is; the renderer falls back to
    //  TEXCOORD_0 at draw time when the primitive does not actually carry a
    //  second UV channel (so a partial import never samples uninitialised
    //  data).
    if (mt.texCoord) { cfg.texCoord = mt.texCoord; }

    var family = mt.family || (mt.type && mt.type.indexOf('unlit_') === 0 ? 'unlit' : 'lit');
    var wantsTextured = (mt.type === 'lit_textured' || mt.type === 'unlit_textured');

    if (wantsTextured)
    {
        var tex = (mt.textureIndex !== null)
            ? state.textures[mt.textureIndex]
            : null;
        if (!tex)
        {
            //  No resolvable texture: fall back to colour-only inside the
            //  same shader family. Alpha test requires a texture to sample
            //  so drop the flag.
            cfg.alphaTest = 0;
            //  Colour-only materials don't read emissive / normal /
            //  occlusion maps, so drop the texture references. The emissive
            //  vec3 still applies.
            cfg.emissiveTexture = null;
            cfg.normalTexture = null;
            cfg.occlusionTexture = null;
            return new Material(family + '_color', cfg);
        }
        cfg.texture = tex;
        return new Material(family + '_textured', cfg);
    }

    return new Material(family + '_color', cfg);
}

/**
 * Returns the (lazy) skinned sibling of a static material. For a
 * `material: -1` request the default grey skinned material is
 * created on first call and cached on the state.
 *
 * @private
 */
function _getSkinnedMaterial (asset, state, materialIndex)
{
    if (materialIndex === -1)
    {
        if (!state.defaultSkinnedMaterial)
        {
            state.defaultSkinnedMaterial = new Material('lit_color', {
                color: [ 0.8, 0.8, 0.8, 1 ],
                cullFace: 'none',
                skinned: true
            });
        }
        return state.defaultSkinnedMaterial;
    }

    var existing = state.skinnedMaterials[materialIndex];
    if (existing) { return existing; }

    var mat = _buildMaterial(asset, state, materialIndex, state.options, true);
    state.skinnedMaterials[materialIndex] = mat;
    return mat;
}

/**
 * Allocates one Object3D per glTF node with its TRS pre-applied. Nodes
 * retain their original index in the returned array so skins, channels
 * and scene roots can still address them by glTF index.
 *
 * @private
 */
function _allocateNodes (asset)
{
    var out = new Array(asset.nodes.length);
    for (var i = 0; i < asset.nodes.length; i++)
    {
        var tpl = asset.nodes[i];
        var node = new Object3D();
        node.name = tpl.name || '';
        node.setPosition(tpl.position[0], tpl.position[1], tpl.position[2]);
        node.setRotation(tpl.rotation[0], tpl.rotation[1], tpl.rotation[2]);
        node.setScale(tpl.scale[0], tpl.scale[1], tpl.scale[2]);
        out[i] = node;
    }
    return out;
}

/**
 * Wires each node's children according to its template. Called after
 * `_allocateNodes` so every reference resolves in O(1).
 *
 * @private
 */
function _wireHierarchy (instanceNodes, asset)
{
    for (var i = 0; i < asset.nodes.length; i++)
    {
        var tpl = asset.nodes[i];
        var node = instanceNodes[i];
        if (!node || !tpl.childrenIndices) { continue; }
        for (var c = 0; c < tpl.childrenIndices.length; c++)
        {
            var child = instanceNodes[tpl.childrenIndices[c]];
            if (child) { node.add(child); }
        }
    }
}

/**
 * Attaches Mesh3D / SkinnedMesh3D primitives as children of their
 * carrier Object3D node. Skinned primitives use materials with the
 * `skinned: true` flag; static primitives use the shared material
 * cache.
 *
 * For skinned meshes, the factory also looks up the joint Object3Ds
 * from `instanceNodes` via `skin.joints[]` and hands them to the
 * `SkinnedMesh3D` together with the inverse bind matrices.
 *
 * @private
 */
function _attachMeshes (instanceNodes, asset, state, scene)
{
    for (var i = 0; i < asset.nodes.length; i++)
    {
        var tpl = asset.nodes[i];
        var node = instanceNodes[i];
        if (!node) { continue; }
        if (tpl.meshIndex === -1 || !asset.meshes[tpl.meshIndex]) { continue; }

        var prims = asset.meshes[tpl.meshIndex];
        var skinTpl = (tpl.skinIndex !== -1 && asset.skins && asset.skins[tpl.skinIndex])
            ? asset.skins[tpl.skinIndex]
            : null;

        //  Pre-resolve joint Object3Ds once per node so every skinned
        //  primitive under this node shares the same joint list + IBM.
        var jointObjects = null;
        if (skinTpl)
        {
            jointObjects = new Array(skinTpl.joints.length);
            for (var j = 0; j < skinTpl.joints.length; j++)
            {
                jointObjects[j] = instanceNodes[skinTpl.joints[j]] || null;
            }
        }

        for (var p = 0; p < prims.length; p++)
        {
            var prim = prims[p];
            var primSkinned = !!(prim.skinned && skinTpl && jointObjects);

            var mat = primSkinned
                ? _getSkinnedMaterial(asset, state, prim.materialIndex)
                : (prim.materialIndex === -1
                    ? state.defaultMaterial
                    : state.materials[prim.materialIndex]);

            var mesh;
            if (primSkinned)
            {
                mesh = new SkinnedMesh3D(scene, prim.geometry, mat, {
                    joints: jointObjects,
                    inverseBindMatrices: skinTpl.inverseBindMatrices
                });
            }
            else
            {
                mesh = new Mesh3D(scene, prim.geometry, mat);
            }
            mesh.name = (tpl.name || '') + (prims.length > 1 ? ('#' + p) : '');
            node.add(mesh);
        }
    }
}

/**
 * Forwards the asset's `KHR_lights_punctual` entries to `scene.lights3d`.
 * Only the first directional light and the first `MAX_POINT_LIGHTS` point
 * lights are applied; further lights are dropped with a console warning.
 *
 * @private
 */
function _applyLights (asset, scene)
{
    var lm = scene.lights3d;
    if (!lm) { return; }

    var appliedDir = false;
    for (var i = 0; i < asset.lights.length; i++)
    {
        var L = asset.lights[i];
        if (!L) { continue; }

        if (L.type === 'directional')
        {
            if (appliedDir) { continue; }
            lm.setDirectional({
                color: L.color,
                intensity: L.intensity,
                direction: [ 0, -1, 0 ]
            });
            appliedDir = true;
        }
        else if (L.type === 'point')
        {
            var added = lm.addPoint({
                color: L.color,
                intensity: L.intensity,
                range: L.range !== undefined ? L.range : 10,
                position: [ 0, 0, 0 ]
            });
            if (!added)
            {
                console.warn('[GameObjectFactory3D.gltf] Extra point light dropped (MAX_POINT_LIGHTS reached)');
            }
        }
        else if (L.type === 'spot')
        {
            //  glTF spot lights point along -Z in their local node space.
            //  We forward the inner / outer cone angles verbatim; the
            //  factory does not yet bind the position / direction to a
            //  scene-graph node (matches the directional / point handling
            //  above), so callers that need a moving spot should spawn
            //  one manually via `lights3d.addSpot(...)`.
            var addedSpot = lm.addSpot({
                color: L.color,
                intensity: L.intensity,
                range: L.range !== undefined ? L.range : 10,
                position: [ 0, 0, 0 ],
                direction: [ 0, 0, -1 ],
                innerCone: L.innerCone || 0,
                outerCone: (L.outerCone !== undefined) ? L.outerCone : (Math.PI / 4)
            });
            if (!addedSpot)
            {
                console.warn('[GameObjectFactory3D.gltf] Extra spot light dropped (MAX_SPOT_LIGHTS reached)');
            }
        }
    }
}

PluginCache.register('GameObjectFactory3D', GameObjectFactory3D, 'add3D');

module.exports = GameObjectFactory3D;
