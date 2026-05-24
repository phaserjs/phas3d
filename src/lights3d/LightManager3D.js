/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var AmbientLight3D = require('./AmbientLight3D');
var Class = require('../utils/Class');
var DirectionalLight3D = require('./DirectionalLight3D');
var Light3D = require('./Light3D');
var PluginCache = require('../plugins/PluginCache');
var PointLight3D = require('./PointLight3D');
var SpotLight3D = require('./SpotLight3D');
var SceneEvents = require('../scene/events');

/**
 * Maximum number of point lights the built-in `lit_*` shaders sample. Larger
 * values would require recompiling the shader programs; extra instances
 * registered via {@link Phaser.Lights3D.LightManager3D#addPoint} are silently
 * rejected so the shader side can rely on a fixed upper bound.
 */
var MAX_POINT_LIGHTS = 4;

/**
 * Maximum number of spot lights the built-in `lit_*` shaders sample.
 * Mirrors the point-light cap; extra instances registered via
 * {@link Phaser.Lights3D.LightManager3D#addSpot} are silently rejected.
 */
var MAX_SPOT_LIGHTS = 4;

/**
 * @classdesc
 * Scene plugin that owns the 3D lighting rig consumed by the WEBGL3D
 * renderer's `lit_*` materials. Accessed from within a Scene as
 * `this.lights3d`, mirroring the 2D `this.lights` plugin.
 *
 * Exposes four slots:
 * - `ambient`: a single {@link Phaser.Lights3D.AmbientLight3D}, auto-created.
 * - `directional`: a single {@link Phaser.Lights3D.DirectionalLight3D}, auto-created.
 * - `points`: up to four {@link Phaser.Lights3D.PointLight3D} instances.
 * - `spots`: up to four {@link Phaser.Lights3D.SpotLight3D} instances.
 *
 * The plugin also caches a unit-length copy of the directional light's
 * direction every frame ({@link #_dirNormalized}) so the renderer does not
 * have to normalise per-draw.
 *
 * When no lights are registered the defaults (ambient `(0.1, 0.1, 0.12)`,
 * directional `(1, 0.97, 0.9)` from above-front) give lit materials a
 * reasonable look without any user configuration.
 *
 * @class LightManager3D
 * @memberof Phaser.Lights3D
 * @constructor
 * @since 4.1.0
 *
 * @param {Phaser.Scene} scene - The Scene that owns this manager.
 */
var LightManager3D = new Class({

    initialize:

    function LightManager3D (scene)
    {
        /**
         * The Scene that owns this manager.
         *
         * @name Phaser.Lights3D.LightManager3D#scene
         * @type {Phaser.Scene}
         */
        this.scene = scene;

        /**
         * Reference to the Scene.Systems owner.
         *
         * @name Phaser.Lights3D.LightManager3D#systems
         * @type {Phaser.Scenes.Systems}
         */
        this.systems = scene.sys;

        /**
         * Ambient light. Always present; disable by clearing
         * `.enabled` or zeroing the colour.
         *
         * @name Phaser.Lights3D.LightManager3D#ambient
         * @type {Phaser.Lights3D.AmbientLight3D}
         */
        this.ambient = new AmbientLight3D();

        /**
         * Scene directional light. Always present; disable by clearing
         * `.enabled`.
         *
         * @name Phaser.Lights3D.LightManager3D#directional
         * @type {Phaser.Lights3D.DirectionalLight3D}
         */
        this.directional = new DirectionalLight3D();

        /**
         * Active point lights. Capped at {@link Phaser.Lights3D.LightManager3D.MAX_POINT_LIGHTS}.
         *
         * @name Phaser.Lights3D.LightManager3D#points
         * @type {Phaser.Lights3D.PointLight3D[]}
         */
        this.points = [];

        /**
         * Active spot lights. Capped at {@link Phaser.Lights3D.LightManager3D.MAX_SPOT_LIGHTS}.
         *
         * @name Phaser.Lights3D.LightManager3D#spots
         * @type {Phaser.Lights3D.SpotLight3D[]}
         */
        this.spots = [];

        /**
         * Cached unit-length copy of `directional.direction`. Refreshed by
         * {@link #update} every frame the renderer walks the lights.
         *
         * @name Phaser.Lights3D.LightManager3D#_dirNormalized
         * @type {number[]}
         * @private
         */
        this._dirNormalized = [ 0, -1, 0 ];

        /**
         * Cached unit-length copies of the active spot lights' directions,
         * packed `[x0, y0, z0, x1, y1, z1, ...]`. Refreshed by
         * {@link #update} so the renderer does not have to normalise on
         * the per-draw hot path.
         *
         * @name Phaser.Lights3D.LightManager3D#_spotDirsNormalized
         * @type {number[]}
         * @private
         */
        this._spotDirsNormalized = [];

        scene.sys.events.once(SceneEvents.BOOT, this.boot, this);
        scene.sys.events.on(SceneEvents.START, this.start, this);
    },

    /**
     * Scene BOOT handler. Sets up the DESTROY hook.
     *
     * @method Phaser.Lights3D.LightManager3D#boot
     * @private
     * @since 4.1.0
     */
    boot: function ()
    {
        this.systems.events.once(SceneEvents.DESTROY, this.destroy, this);
    },

    /**
     * Scene START handler.
     *
     * @method Phaser.Lights3D.LightManager3D#start
     * @private
     * @since 4.1.0
     */
    start: function ()
    {
        this.systems.events.once(SceneEvents.SHUTDOWN, this.shutdown, this);
    },

    /**
     * Adds a new point light. Returns the created instance, or `null` if
     * the maximum has already been reached.
     *
     * @method Phaser.Lights3D.LightManager3D#addPoint
     * @since 4.1.0
     *
     * @param {object} [config] - Configuration forwarded to {@link Phaser.Lights3D.PointLight3D}.
     *
     * @return {?Phaser.Lights3D.PointLight3D} The new point light, or `null` when the slot limit is reached.
     */
    addPoint: function (config)
    {
        if (this.points.length >= MAX_POINT_LIGHTS) { return null; }
        var light = new PointLight3D(config || {});
        this.points.push(light);
        return light;
    },

    /**
     * Registers a pre-built {@link Phaser.Lights3D.PointLight3D}. Useful when
     * you built the light yourself (e.g. to subclass it). No-ops when the
     * instance is already tracked or the slot limit is reached.
     *
     * @method Phaser.Lights3D.LightManager3D#addExistingPoint
     * @since 4.1.0
     *
     * @param {Phaser.Lights3D.PointLight3D} light - The light to register.
     *
     * @return {?Phaser.Lights3D.PointLight3D} The same instance, or `null` if it could not be registered.
     */
    addExistingPoint: function (light)
    {
        if (!light) { return null; }
        if (this.points.indexOf(light) !== -1) { return light; }
        if (this.points.length >= MAX_POINT_LIGHTS) { return null; }
        this.points.push(light);
        return light;
    },

    /**
     * Removes a previously registered point or spot light from the
     * manager. Silently no-ops when the instance isn't tracked.
     *
     * @method Phaser.Lights3D.LightManager3D#remove
     * @since 4.1.0
     *
     * @param {(Phaser.Lights3D.PointLight3D|Phaser.Lights3D.SpotLight3D)} light - The light to remove.
     *
     * @return {this}
     */
    remove: function (light)
    {
        var idx = this.points.indexOf(light);
        if (idx !== -1) { this.points.splice(idx, 1); return this; }
        idx = this.spots.indexOf(light);
        if (idx !== -1) { this.spots.splice(idx, 1); }
        return this;
    },

    /**
     * Adds a new spot light. Returns the created instance, or `null` if
     * the maximum has already been reached.
     *
     * @method Phaser.Lights3D.LightManager3D#addSpot
     * @since 4.2.0
     *
     * @param {object} [config] - Configuration forwarded to {@link Phaser.Lights3D.SpotLight3D}.
     *
     * @return {?Phaser.Lights3D.SpotLight3D} The new spot light, or `null` when the slot limit is reached.
     */
    addSpot: function (config)
    {
        if (this.spots.length >= MAX_SPOT_LIGHTS) { return null; }
        var light = new SpotLight3D(config || {});
        this.spots.push(light);
        return light;
    },

    /**
     * Registers a pre-built {@link Phaser.Lights3D.SpotLight3D}. Mirrors
     * {@link #addExistingPoint} for spot lights.
     *
     * @method Phaser.Lights3D.LightManager3D#addExistingSpot
     * @since 4.2.0
     *
     * @param {Phaser.Lights3D.SpotLight3D} light - The light to register.
     *
     * @return {?Phaser.Lights3D.SpotLight3D} The same instance, or `null` if it could not be registered.
     */
    addExistingSpot: function (light)
    {
        if (!light) { return null; }
        if (this.spots.indexOf(light) !== -1) { return light; }
        if (this.spots.length >= MAX_SPOT_LIGHTS) { return null; }
        this.spots.push(light);
        return light;
    },

    /**
     * Removes every spot light. Does not touch the ambient / directional
     * / point slots.
     *
     * @method Phaser.Lights3D.LightManager3D#clearSpots
     * @since 4.2.0
     *
     * @return {this}
     */
    clearSpots: function ()
    {
        this.spots.length = 0;
        return this;
    },

    /**
     * Replaces the configuration of the scene's single directional light.
     *
     * @method Phaser.Lights3D.LightManager3D#setDirectional
     * @since 4.1.0
     *
     * @param {object} config - Configuration to apply.
     * @param {(number|number[])} [config.color] - Colour, either `0xRRGGBB` or `[r, g, b]`.
     * @param {number} [config.intensity] - Brightness multiplier.
     * @param {number[]} [config.direction] - Direction `[x, y, z]`.
     * @param {boolean} [config.enabled] - Whether the light contributes.
     *
     * @return {Phaser.Lights3D.DirectionalLight3D}
     */
    setDirectional: function (config)
    {
        var d = this.directional;
        if (!config) { return d; }
        if (config.color !== undefined) { d.setColor(config.color); }
        if (config.intensity !== undefined) { d.setIntensity(config.intensity); }
        if (config.direction)
        {
            d.setDirection(config.direction[0], config.direction[1], config.direction[2]);
        }
        if (config.enabled !== undefined) { d.setEnabled(config.enabled); }
        return d;
    },

    /**
     * Replaces the configuration of the scene's ambient light.
     *
     * @method Phaser.Lights3D.LightManager3D#setAmbient
     * @since 4.1.0
     *
     * @param {object} config - Configuration to apply.
     * @param {(number|number[])} [config.color] - Colour.
     * @param {number} [config.intensity] - Brightness multiplier.
     * @param {boolean} [config.enabled] - Whether the light contributes.
     *
     * @return {Phaser.Lights3D.AmbientLight3D}
     */
    setAmbient: function (config)
    {
        var a = this.ambient;
        if (!config) { return a; }
        if (config.color !== undefined) { a.setColor(config.color); }
        if (config.intensity !== undefined) { a.setIntensity(config.intensity); }
        if (config.enabled !== undefined) { a.setEnabled(config.enabled); }
        return a;
    },

    /**
     * Applies a small named lighting preset. These are intentionally simple
     * starting points for examples and prototypes; direct `setAmbient`,
     * `setDirectional` and `addPoint` calls remain available for custom rigs.
     *
     * @method Phaser.Lights3D.LightManager3D#preset
     * @since 4.2.0
     *
     * @param {string} name - `'studio'`, `'moody'` or `'none'`.
     *
     * @return {this}
     */
    preset: function (name)
    {
        this.clearPoints();
        this.clearSpots();

        switch (name)
        {
            case 'none':
                this.setAmbient({ color: 0xffffff, intensity: 1, enabled: true });
                this.setDirectional({ intensity: 0, enabled: false });
                break;

            case 'studio':
                this.setAmbient({ color: 0xffffff, intensity: 0.85, enabled: true });
                this.setDirectional({
                    color: 0xffffff,
                    intensity: 0.35,
                    direction: [ -0.25, -1.0, -0.35 ],
                    enabled: true
                });
                break;

            case 'moody':
            default:
                this.setAmbient({ color: 0x1a1a2a, intensity: 1, enabled: true });
                this.setDirectional({
                    color: 0xfff1d0,
                    intensity: 0.85,
                    direction: [ -0.35, -1.0, -0.25 ],
                    enabled: true
                });
                break;
        }

        return this;
    },

    /**
     * Removes every point light. Does not touch the ambient / directional
     * slots.
     *
     * @method Phaser.Lights3D.LightManager3D#clearPoints
     * @since 4.1.0
     *
     * @return {this}
     */
    clearPoints: function ()
    {
        this.points.length = 0;
        return this;
    },

    /**
     * Refreshes derived data. Called by the renderer once per frame, before
     * iterating draw calls, to cache a unit-length copy of the directional
     * direction. Safe to call manually.
     *
     * @method Phaser.Lights3D.LightManager3D#update
     * @since 4.1.0
     *
     * @return {this}
     */
    update: function ()
    {
        var d = this.directional.direction;
        var len = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
        if (len > 1e-6)
        {
            var inv = 1 / len;
            this._dirNormalized[0] = d[0] * inv;
            this._dirNormalized[1] = d[1] * inv;
            this._dirNormalized[2] = d[2] * inv;
        }
        else
        {
            //  Avoid NaNs if the user zeroes the direction; point straight down.
            this._dirNormalized[0] = 0;
            this._dirNormalized[1] = -1;
            this._dirNormalized[2] = 0;
        }

        //  Spot lights: cache normalised directions packed `[x0, y0, z0,
        //  x1, y1, z1, ...]` so the renderer can `uniform3fv` them in one
        //  call. We grow the array as needed; trailing slots are zero-
        //  filled by the renderer when `count < MAX_SPOT_LIGHTS`.
        var spots = this.spots;
        var sn = this._spotDirsNormalized;
        var needed = spots.length * 3;
        while (sn.length < needed) { sn.push(0); }
        for (var s = 0; s < spots.length; s++)
        {
            var sd = spots[s].direction;
            var slen = Math.sqrt(sd[0] * sd[0] + sd[1] * sd[1] + sd[2] * sd[2]);
            if (slen > 1e-6)
            {
                var sinv = 1 / slen;
                sn[s * 3]     = sd[0] * sinv;
                sn[s * 3 + 1] = sd[1] * sinv;
                sn[s * 3 + 2] = sd[2] * sinv;
            }
            else
            {
                sn[s * 3]     = 0;
                sn[s * 3 + 1] = -1;
                sn[s * 3 + 2] = 0;
            }
        }

        return this;
    },

    /**
     * Scene SHUTDOWN handler. Clears per-frame state but keeps the
     * light slots intact so a stop/start cycle does not reset the
     * user's configuration.
     *
     * @method Phaser.Lights3D.LightManager3D#shutdown
     * @private
     * @since 4.1.0
     */
    shutdown: function ()
    {
        this.systems.events.off(SceneEvents.SHUTDOWN, this.shutdown, this);
    },

    /**
     * Scene DESTROY handler.
     *
     * @method Phaser.Lights3D.LightManager3D#destroy
     * @since 4.1.0
     */
    destroy: function ()
    {
        this.shutdown();

        this.systems.events.off(SceneEvents.START, this.start, this);
        this.systems.events.off(SceneEvents.DESTROY, this.destroy, this);

        this.points.length = 0;
        this.spots.length = 0;
        this.ambient = null;
        this.directional = null;
        this.scene = null;
        this.systems = null;
    }

});

//  Surface the base + subclasses so consumers that import just the plugin
//  can still reach the individual classes.
LightManager3D.Light3D = Light3D;
LightManager3D.AmbientLight3D = AmbientLight3D;
LightManager3D.DirectionalLight3D = DirectionalLight3D;
LightManager3D.PointLight3D = PointLight3D;
LightManager3D.SpotLight3D = SpotLight3D;
LightManager3D.MAX_POINT_LIGHTS = MAX_POINT_LIGHTS;
LightManager3D.MAX_SPOT_LIGHTS = MAX_SPOT_LIGHTS;

PluginCache.register('LightManager3D', LightManager3D, 'lights3d');

module.exports = LightManager3D;
