/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Camera3D = require('./Camera3D');
var Class = require('../../utils/Class');
var OrthographicCamera = require('./OrthographicCamera');
var PerspectiveCamera = require('./PerspectiveCamera');
var PluginCache = require('../../plugins/PluginCache');
var ScaleEvents = require('../../scale/events');
var SceneEvents = require('../../scene/events');

/**
 * @classdesc
 * Scene plugin that owns the 3D cameras used by
 * {@link Phaser.Renderer.WebGL3D.WebGL3DRenderer}. Mirrors the ergonomics of
 * the regular {@link Phaser.Cameras.Scene2D.CameraManager}: you access it as
 * `this.cameras3d` from within a Scene, the default camera is
 * `this.cameras3d.main`, and new cameras are created with
 * `this.cameras3d.addPerspective(...)` or `addOrthographic(...)`.
 *
 * At boot time a single perspective camera is created at the origin, looking
 * down -Z, with an aspect ratio matching the game canvas. It auto-resizes on
 * Scale Manager RESIZE events.
 *
 * The renderer looks up `scene.cameras3d.main` first, falling back to
 * `scene.camera3D` for code written before the plugin existed. Either path is
 * supported.
 *
 * @class CameraManager3D
 * @memberof Phaser.Cameras.ThreeD
 * @constructor
 * @since 4.1.0
 *
 * @param {Phaser.Scene} scene - The Scene that owns this Camera Manager.
 */
var CameraManager3D = new Class({

    initialize:

    function CameraManager3D (scene)
    {
        /**
         * The Scene that owns this Camera Manager.
         *
         * @name Phaser.Cameras.ThreeD.CameraManager3D#scene
         * @type {Phaser.Scene}
         */
        this.scene = scene;

        /**
         * Reference to the Scene.Systems owner.
         *
         * @name Phaser.Cameras.ThreeD.CameraManager3D#systems
         * @type {Phaser.Scenes.Systems}
         */
        this.systems = scene.sys;

        /**
         * All 3D cameras managed by this Scene.
         *
         * @name Phaser.Cameras.ThreeD.CameraManager3D#cameras
         * @type {Phaser.Cameras.ThreeD.Camera3D[]}
         */
        this.cameras = [];

        /**
         * The current main 3D camera. Set automatically to the first camera
         * created, but can be reassigned via {@link #setMain}.
         *
         * @name Phaser.Cameras.ThreeD.CameraManager3D#main
         * @type {?Phaser.Cameras.ThreeD.Camera3D}
         */
        this.main = null;

        scene.sys.events.once(SceneEvents.BOOT, this.boot, this);
        scene.sys.events.on(SceneEvents.START, this.start, this);
    },

    /**
     * Fires once when the Scene is first booted. Creates the default main
     * perspective camera sized to the current game canvas.
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#boot
     * @private
     * @since 4.1.0
     */
    boot: function ()
    {
        var sys = this.systems;
        var width = sys.scale.width;
        var height = sys.scale.height;

        if (this.cameras.length === 0)
        {
            this.addPerspective({
                fov: 60,
                aspect: (height > 0) ? (width / height) : 1,
                near: 0.1,
                far: 1000,
                position: [ 0, 0, 4 ],
                target: [ 0, 0, 0 ]
            });
        }

        sys.game.scale.on(ScaleEvents.RESIZE, this.onResize, this);
        sys.events.once(SceneEvents.DESTROY, this.destroy, this);
    },

    /**
     * Fires whenever the Scene starts (including after stop/start cycles).
     * Re-wires the SHUTDOWN listener.
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#start
     * @private
     * @since 4.1.0
     */
    start: function ()
    {
        this.systems.events.once(SceneEvents.SHUTDOWN, this.shutdown, this);
    },

    /**
     * Scale Manager RESIZE handler. Keeps the main camera's aspect ratio in
     * sync with the canvas. Perspective cameras get their FOV preserved;
     * orthographic cameras get their frustum width matched to the current
     * height so the world doesn't appear to squash on resize.
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#onResize
     * @private
     * @since 4.1.0
     *
     * @param {Phaser.Structs.Size} gameSize - The game size.
     * @param {Phaser.Structs.Size} baseSize - The scaled base size.
     */
    onResize: function (gameSize, baseSize)
    {
        var w = baseSize.width;
        var h = baseSize.height;
        if (h <= 0) { return; }

        var aspect = w / h;

        for (var i = 0; i < this.cameras.length; i++)
        {
            var cam = this.cameras[i];
            if (cam && cam.setAspect)
            {
                cam.setAspect(aspect);
            }
        }
    },

    /**
     * Creates and registers a {@link Phaser.Cameras.ThreeD.PerspectiveCamera}.
     * Passing no config gives a sensible default (60 degree FOV, canvas
     * aspect, sitting at z=4 looking at the origin).
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#addPerspective
     * @since 4.1.0
     *
     * @param {object} [config] - See {@link Phaser.Cameras.ThreeD.PerspectiveCamera}.
     *
     * @return {Phaser.Cameras.ThreeD.PerspectiveCamera}
     */
    addPerspective: function (config)
    {
        if (config === undefined) { config = {}; }

        if (config.aspect === undefined)
        {
            var sys = this.systems;
            var w = sys.scale.width;
            var h = sys.scale.height;
            config.aspect = (h > 0) ? (w / h) : 1;
        }

        var cam = new PerspectiveCamera(config);
        this.addExisting(cam);
        return cam;
    },

    /**
     * Creates and registers an {@link Phaser.Cameras.ThreeD.OrthographicCamera}.
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#addOrthographic
     * @since 4.1.0
     *
     * @param {object} [config] - See {@link Phaser.Cameras.ThreeD.OrthographicCamera}.
     *
     * @return {Phaser.Cameras.ThreeD.OrthographicCamera}
     */
    addOrthographic: function (config)
    {
        var cam = new OrthographicCamera(config || {});
        this.addExisting(cam);
        return cam;
    },

    /**
     * Registers a pre-built {@link Phaser.Cameras.ThreeD.Camera3D} instance.
     * The first camera added becomes {@link #main}.
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#addExisting
     * @since 4.1.0
     *
     * @param {Phaser.Cameras.ThreeD.Camera3D} camera - The camera to register.
     *
     * @return {Phaser.Cameras.ThreeD.Camera3D} The same camera, for chaining.
     */
    addExisting: function (camera)
    {
        if (this.cameras.indexOf(camera) === -1)
        {
            this.cameras.push(camera);
            if (!this.main) { this.main = camera; }
        }
        return camera;
    },

    /**
     * Promotes an already-registered camera to be the main camera.
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#setMain
     * @since 4.1.0
     *
     * @param {Phaser.Cameras.ThreeD.Camera3D} camera - The camera to mark as main.
     *
     * @return {this}
     */
    setMain: function (camera)
    {
        if (this.cameras.indexOf(camera) === -1)
        {
            this.addExisting(camera);
        }
        this.main = camera;
        return this;
    },

    /**
     * Removes a camera from the manager. If it was the main camera, `main` is
     * reassigned to the first remaining camera (or `null` if none are left).
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#remove
     * @since 4.1.0
     *
     * @param {Phaser.Cameras.ThreeD.Camera3D} camera - The camera to remove.
     *
     * @return {this}
     */
    remove: function (camera)
    {
        var idx = this.cameras.indexOf(camera);
        if (idx !== -1)
        {
            this.cameras.splice(idx, 1);
            if (this.main === camera)
            {
                this.main = this.cameras[0] || null;
            }
        }
        return this;
    },

    /**
     * Scene SHUTDOWN handler. Clears listeners but keeps cameras so that a
     * START after STOP does not lose configuration.
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#shutdown
     * @private
     * @since 4.1.0
     */
    shutdown: function ()
    {
        var ev = this.systems.events;
        ev.off(SceneEvents.SHUTDOWN, this.shutdown, this);
    },

    /**
     * Scene DESTROY handler. Releases everything.
     *
     * @method Phaser.Cameras.ThreeD.CameraManager3D#destroy
     * @since 4.1.0
     */
    destroy: function ()
    {
        this.shutdown();

        if (this.systems.game && this.systems.game.scale)
        {
            this.systems.game.scale.off(ScaleEvents.RESIZE, this.onResize, this);
        }

        this.systems.events.off(SceneEvents.START, this.start, this);
        this.systems.events.off(SceneEvents.DESTROY, this.destroy, this);

        this.cameras.length = 0;
        this.main = null;
        this.scene = null;
        this.systems = null;
    }

});

//  Surface the base class + factories as static references so code that
//  imports just the plugin can still reach the individual camera types.
CameraManager3D.Camera3D = Camera3D;
CameraManager3D.PerspectiveCamera = PerspectiveCamera;
CameraManager3D.OrthographicCamera = OrthographicCamera;

PluginCache.register('CameraManager3D', CameraManager3D, 'cameras3d');

module.exports = CameraManager3D;
