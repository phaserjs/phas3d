/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var SceneEvents = require('../scene/events');
var GLTFParser = require('../loader3d/GLTFParser');

/**
 * @classdesc
 * Per-instance animation driver for a glTF model. Evaluates
 * {@link GLTFAnimationClip} clips and writes their sampled values back
 * into the `Object3D` nodes of the instance.
 *
 * You almost never instantiate this class yourself; the
 * {@link Phaser.GameObjects3D.GameObjectFactory3D#gltf} factory creates
 * one per model instance and exposes it as `root.mixer`. The mixer auto-
 * attaches to the Scene's `UPDATE` event so time advances with the normal
 * game loop. Opt out via `{ autoUpdate: false }` in the factory options.
 *
 * The mixer supports multiple simultaneous actions with per-action
 * weights for cross-fading. For translation and scale the combined value
 * is a weighted sum; for rotation the quaternion is accumulated via
 * iterative spherical interpolation.
 *
 * Example:
 * ```js
 * var hero = this.add3D.gltf('hero');
 * hero.mixer.play('Walk', { loop: true, speed: 1 });
 * //  Later:
 * hero.mixer.crossFade('Run', 0.25);
 * ```
 *
 * @class AnimationMixer3D
 * @memberof Phaser.Animation3D
 * @constructor
 * @since 4.2.0
 *
 * @param {Phaser.Scene} scene - The Scene the mixer belongs to. Used for the auto-update hook.
 * @param {GLTFAnimationClip[]} clips - Shared clip templates from an imported glTF asset.
 * @param {Phaser.GameObjects3D.Object3D[]} nodes - Per-instance node list, indexed by glTF node index. `null` entries are allowed for unused nodes.
 * @param {object} [options] - Mixer options.
 * @param {boolean} [options.autoUpdate=true] - When `true` the mixer subscribes to `scene.events.UPDATE` and advances automatically. Disable for manual control.
 */
var AnimationMixer3D = new Class({

    initialize:

    function AnimationMixer3D (scene, clips, nodes, options)
    {
        options = options || {};

        /**
         * The Scene this mixer is attached to.
         *
         * @name Phaser.Animation3D.AnimationMixer3D#scene
         * @type {Phaser.Scene}
         */
        this.scene = scene;

        /**
         * The clip templates this mixer can play. Shared with the source
         * glTF asset; mutating them will affect every instance.
         *
         * @name Phaser.Animation3D.AnimationMixer3D#clips
         * @type {GLTFAnimationClip[]}
         */
        this.clips = clips || [];

        /**
         * Per-instance node list, indexed by glTF node index. `null` slots
         * are legal for nodes that aren't part of the instantiated scene.
         *
         * @name Phaser.Animation3D.AnimationMixer3D#nodes
         * @type {Phaser.GameObjects3D.Object3D[]}
         */
        this.nodes = nodes || [];

        /**
         * Active actions. Use {@link #play}, {@link #stop} and
         * {@link #crossFade} rather than mutating this array directly.
         *
         * @name Phaser.Animation3D.AnimationMixer3D#actions
         * @type {object[]}
         */
        this.actions = [];

        /**
         * Elapsed time (seconds) since this mixer was created. Useful for
         * debugging HUDs.
         *
         * @name Phaser.Animation3D.AnimationMixer3D#time
         * @type {number}
         */
        this.time = 0;

        /**
         * When `true` the mixer is subscribed to the Scene `UPDATE` event
         * and advances automatically.
         *
         * @name Phaser.Animation3D.AnimationMixer3D#autoUpdate
         * @type {boolean}
         * @readonly
         */
        this.autoUpdate = options.autoUpdate !== false;

        //  Per-node accumulators: `_accum[nodeIdx]` is lazily created the
        //  first time a channel on that node is evaluated. Keeping them
        //  indexed-by-node on the mixer avoids both allocation per frame
        //  and per-Object3D bloat.
        this._accum = [];

        //  Scratch buffers to avoid per-frame allocation in the evaluator.
        this._tmpVec3a = [ 0, 0, 0 ];
        this._tmpVec3b = [ 0, 0, 0 ];
        this._tmpQuatA = [ 0, 0, 0, 1 ];
        this._tmpQuatB = [ 0, 0, 0, 1 ];
        this._tmpEuler = [ 0, 0, 0 ];

        this._boundUpdate = null;

        if (this.autoUpdate && scene && scene.sys && scene.sys.events)
        {
            this._boundUpdate = this._onSceneUpdate.bind(this);
            scene.sys.events.on(SceneEvents.UPDATE, this._boundUpdate);
            scene.sys.events.once(SceneEvents.SHUTDOWN, this._onSceneShutdown, this);
            scene.sys.events.once(SceneEvents.DESTROY, this._onSceneShutdown, this);
        }
    },

    /**
     * Scene UPDATE handler. Phaser's Scene UPDATE emits `(time, delta)`
     * with `delta` in **milliseconds**; we convert to seconds before
     * feeding the sampler.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#_onSceneUpdate
     * @private
     * @since 4.2.0
     */
    _onSceneUpdate: function (_time, delta)
    {
        this.update(delta * 0.001);
    },

    /**
     * Scene shutdown / destroy handler. Detaches the UPDATE hook so the
     * mixer doesn't keep the Scene alive.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#_onSceneShutdown
     * @private
     * @since 4.2.0
     */
    _onSceneShutdown: function ()
    {
        if (this.scene && this.scene.sys && this.scene.sys.events && this._boundUpdate)
        {
            this.scene.sys.events.off(SceneEvents.UPDATE, this._boundUpdate);
        }
        this._boundUpdate = null;
    },

    /**
     * Looks up a clip by name (as set at glTF export time). Returns the
     * clip template or `null`.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#getClip
     * @since 4.2.0
     *
     * @param {string} name - The clip name.
     *
     * @return {?GLTFAnimationClip}
     */
    getClip: function (name)
    {
        for (var i = 0; i < this.clips.length; i++)
        {
            if (this.clips[i] && this.clips[i].name === name) { return this.clips[i]; }
        }
        return null;
    },

    /**
     * Starts (or restarts) a clip. If the clip is already playing its
     * parameters are updated in place and its time reset to zero.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#play
     * @since 4.2.0
     *
     * @param {string} clipName - Clip name from the source glTF.
     * @param {object} [opts] - Playback options.
     * @param {boolean} [opts.loop=true] - Loop the clip indefinitely. When `false` the action stops at the last keyframe.
     * @param {number} [opts.speed=1] - Playback speed multiplier.
     * @param {number} [opts.weight=1] - Initial blend weight in `[0, 1]`. Typical values > 1 are allowed but rare.
     * @param {number} [opts.fadeIn=0] - When > 0, the action's weight ramps from 0 to `weight` over this many seconds.
     * @param {number} [opts.time=0] - Initial time offset in seconds.
     *
     * @return {?object} The action handle, or `null` when the clip is unknown.
     */
    play: function (clipName, opts)
    {
        opts = opts || {};
        var clip = (typeof clipName === 'string') ? this.getClip(clipName) : clipName;
        if (!clip) { return null; }

        var weight = (opts.weight !== undefined) ? opts.weight : 1;
        var fadeIn = (opts.fadeIn !== undefined) ? Math.max(0, opts.fadeIn) : 0;

        var existing = this._findAction(clip);
        if (existing)
        {
            existing.time = (opts.time !== undefined) ? opts.time : 0;
            existing.speed = (opts.speed !== undefined) ? opts.speed : 1;
            existing.loop = opts.loop !== false;
            existing.targetWeight = weight;
            existing.weight = (fadeIn > 0) ? 0 : weight;
            existing.fadeDuration = fadeIn;
            existing.fadeRemaining = fadeIn;
            existing.enabled = true;
            existing.finished = false;
            return existing;
        }

        var action = {
            clip: clip,
            time: (opts.time !== undefined) ? opts.time : 0,
            speed: (opts.speed !== undefined) ? opts.speed : 1,
            weight: (fadeIn > 0) ? 0 : weight,
            targetWeight: weight,
            fadeDuration: fadeIn,
            fadeRemaining: fadeIn,
            loop: opts.loop !== false,
            enabled: true,
            finished: false
        };
        this.actions.push(action);
        return action;
    },

    /**
     * Stops a clip immediately and removes its action from the mixer.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#stop
     * @since 4.2.0
     *
     * @param {string} clipName - The clip to stop.
     *
     * @return {this}
     */
    stop: function (clipName)
    {
        var clip = this.getClip(clipName);
        if (!clip) { return this; }
        for (var i = this.actions.length - 1; i >= 0; i--)
        {
            if (this.actions[i].clip === clip) { this.actions.splice(i, 1); }
        }
        return this;
    },

    /**
     * Stops every action.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#stopAll
     * @since 4.2.0
     *
     * @return {this}
     */
    stopAll: function ()
    {
        this.actions.length = 0;
        return this;
    },

    /**
     * Starts a clip while simultaneously fading every other active action
     * to zero over `duration` seconds. The target clip fades *in* to full
     * weight across the same interval.
     *
     * This is the usual way to transition from one animation to another
     * without a visible pop.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#crossFade
     * @since 4.2.0
     *
     * @param {string} clipName - The clip to fade in.
     * @param {number} duration - Fade duration in seconds. Values <= 0 are treated as an immediate swap.
     * @param {object} [opts] - Extra options forwarded to {@link #play} (`loop`, `speed`, `weight`).
     *
     * @return {?object} The newly started action, or `null` when the clip is unknown.
     */
    crossFade: function (clipName, duration, opts)
    {
        opts = opts || {};
        var clip = this.getClip(clipName);
        if (!clip) { return null; }

        duration = Math.max(0, duration);

        var targetAction = this._findAction(clip);
        if (targetAction && targetAction.enabled && !targetAction.finished)
        {
            //  Already playing: just re-target its weight.
            targetAction.targetWeight = (opts.weight !== undefined) ? opts.weight : 1;
            targetAction.fadeDuration = duration;
            targetAction.fadeRemaining = duration;
        }
        else
        {
            targetAction = this.play(clipName, {
                loop: opts.loop,
                speed: opts.speed,
                weight: (opts.weight !== undefined) ? opts.weight : 1,
                fadeIn: duration
            });
        }

        //  Fade every other action out.
        for (var i = 0; i < this.actions.length; i++)
        {
            var a = this.actions[i];
            if (a === targetAction) { continue; }
            a.targetWeight = 0;
            a.fadeDuration = duration;
            a.fadeRemaining = duration;
        }

        return targetAction;
    },

    /**
     * Advances every active action by `dt` seconds and writes the sampled
     * transforms back into the bound {@link Phaser.GameObjects3D.Object3D}
     * nodes. Called automatically by the Scene UPDATE hook when
     * `autoUpdate` is true.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#update
     * @since 4.2.0
     *
     * @param {number} dt - Elapsed time in seconds.
     *
     * @return {this}
     */
    update: function (dt)
    {
        if (!this.actions.length) { return this; }

        this.time += dt;

        //  Step 1: advance time + fade weights. Mark finished non-looping
        //  actions as disabled so they're pruned after evaluation.
        for (var i = 0; i < this.actions.length; i++)
        {
            var a = this.actions[i];
            if (!a.enabled) { continue; }

            a.time += dt * a.speed;
            var dur = a.clip.duration || 1e-6;
            if (a.loop)
            {
                a.time = a.time % dur;
                if (a.time < 0) { a.time += dur; }
            }
            else if (a.time >= dur)
            {
                a.time = dur;
                a.finished = true;
            }

            if (a.fadeRemaining > 0)
            {
                var left = Math.max(0, a.fadeRemaining - dt);
                var prog = (a.fadeDuration > 0) ? (1 - left / a.fadeDuration) : 1;
                a.weight = a.targetWeight * prog;
                a.fadeRemaining = left;
                if (left === 0) { a.weight = a.targetWeight; }
            }
            else
            {
                a.weight = a.targetWeight;
            }
        }

        //  Step 2: clear per-node accumulators that were touched last frame.
        for (var j = 0; j < this._accum.length; j++)
        {
            var ac = this._accum[j];
            if (!ac) { continue; }
            ac.wPos = 0; ac.wScale = 0; ac.wRot = 0;
            ac.pos[0] = 0; ac.pos[1] = 0; ac.pos[2] = 0;
            ac.scale[0] = 0; ac.scale[1] = 0; ac.scale[2] = 0;
            ac.rot[0] = 0; ac.rot[1] = 0; ac.rot[2] = 0; ac.rot[3] = 1;
        }

        //  Step 3: sample every active channel and blend into accumulators.
        for (var ai = 0; ai < this.actions.length; ai++)
        {
            var act = this.actions[ai];
            if (!act.enabled || act.weight <= 0) { continue; }
            this._accumulateAction(act);
        }

        //  Step 4: write accumulators back into live Object3D nodes.
        this._flush();

        //  Step 5: prune finished non-looping actions with no residual
        //  weight, so their channels stop contributing next frame.
        for (var p = this.actions.length - 1; p >= 0; p--)
        {
            var ap = this.actions[p];
            if (ap.finished && ap.targetWeight === 0 && ap.weight === 0)
            {
                this.actions.splice(p, 1);
            }
            else if (ap.finished && ap.targetWeight === 0 && ap.fadeRemaining <= 0)
            {
                this.actions.splice(p, 1);
            }
        }

        return this;
    },

    /**
     * Returns the currently-playing action (or `null` when idle). When
     * multiple actions are active the one with the highest weight wins;
     * ties are broken by insertion order.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#getCurrentAction
     * @since 4.2.0
     *
     * @return {?object}
     */
    getCurrentAction: function ()
    {
        var best = null;
        var bestWeight = -1;
        for (var i = 0; i < this.actions.length; i++)
        {
            var a = this.actions[i];
            if (!a.enabled) { continue; }
            if (a.weight > bestWeight) { best = a; bestWeight = a.weight; }
        }
        return best;
    },

    /**
     * Releases every reference held by the mixer and detaches the Scene
     * hook.
     *
     * @method Phaser.Animation3D.AnimationMixer3D#destroy
     * @since 4.2.0
     */
    destroy: function ()
    {
        this._onSceneShutdown();
        this.actions.length = 0;
        this._accum.length = 0;
        this.nodes = null;
        this.clips = null;
        this.scene = null;
    },

    //  ----- Internals -------------------------------------------------

    _findAction: function (clip)
    {
        for (var i = 0; i < this.actions.length; i++)
        {
            if (this.actions[i].clip === clip) { return this.actions[i]; }
        }
        return null;
    },

    _ensureAccum: function (nodeIndex)
    {
        var ac = this._accum[nodeIndex];
        if (ac) { return ac; }

        ac = {
            pos: [ 0, 0, 0 ],
            scale: [ 0, 0, 0 ],
            rot: [ 0, 0, 0, 1 ],
            wPos: 0,
            wScale: 0,
            wRot: 0
        };
        this._accum[nodeIndex] = ac;
        return ac;
    },

    _accumulateAction: function (action)
    {
        var clip = action.clip;
        for (var i = 0; i < clip.channels.length; i++)
        {
            var ch = clip.channels[i];
            if (!this.nodes[ch.nodeIndex]) { continue; }

            var sampler = clip.samplers[ch.samplerIndex];
            if (!sampler) { continue; }

            var ac = this._ensureAccum(ch.nodeIndex);

            if (ch.path === 'translation')
            {
                _sampleVec3(sampler, action.time, this._tmpVec3a);
                ac.pos[0] += this._tmpVec3a[0] * action.weight;
                ac.pos[1] += this._tmpVec3a[1] * action.weight;
                ac.pos[2] += this._tmpVec3a[2] * action.weight;
                ac.wPos += action.weight;
            }
            else if (ch.path === 'scale')
            {
                _sampleVec3(sampler, action.time, this._tmpVec3a);
                ac.scale[0] += this._tmpVec3a[0] * action.weight;
                ac.scale[1] += this._tmpVec3a[1] * action.weight;
                ac.scale[2] += this._tmpVec3a[2] * action.weight;
                ac.wScale += action.weight;
            }
            else if (ch.path === 'rotation')
            {
                _sampleQuat(sampler, action.time, this._tmpQuatA);
                if (ac.wRot <= 0)
                {
                    ac.rot[0] = this._tmpQuatA[0];
                    ac.rot[1] = this._tmpQuatA[1];
                    ac.rot[2] = this._tmpQuatA[2];
                    ac.rot[3] = this._tmpQuatA[3];
                    ac.wRot = action.weight;
                }
                else
                {
                    //  Iterative slerp: partition[new] = action.weight /
                    //  (wRot + action.weight).
                    var t = action.weight / (ac.wRot + action.weight);
                    GLTFParser.slerpQuat(ac.rot, this._tmpQuatA, t, ac.rot);
                    ac.wRot += action.weight;
                }
            }
        }
    },

    _flush: function ()
    {
        for (var nodeIndex = 0; nodeIndex < this._accum.length; nodeIndex++)
        {
            var ac = this._accum[nodeIndex];
            if (!ac) { continue; }
            var node = this.nodes[nodeIndex];
            if (!node) { continue; }

            if (ac.wPos > 0)
            {
                var inv = 1 / ac.wPos;
                node.position.set(ac.pos[0] * inv, ac.pos[1] * inv, ac.pos[2] * inv);
            }
            if (ac.wScale > 0)
            {
                var invS = 1 / ac.wScale;
                node.scale.set(ac.scale[0] * invS, ac.scale[1] * invS, ac.scale[2] * invS);
            }
            if (ac.wRot > 0)
            {
                GLTFParser.quatToEulerYXZ(ac.rot[0], ac.rot[1], ac.rot[2], ac.rot[3], this._tmpEuler);
                node.rotation.set(this._tmpEuler[0], this._tmpEuler[1], this._tmpEuler[2]);
            }
        }
    }

});

/**
 * Sample a LINEAR / STEP sampler at `time`, producing a vec3 in `out`.
 * @private
 */
function _sampleVec3 (sampler, time, out)
{
    var input = sampler.input;
    var output = sampler.output;
    var n = input.length;

    if (n === 0) { out[0] = 0; out[1] = 0; out[2] = 0; return out; }
    if (time <= input[0])
    {
        out[0] = output[0]; out[1] = output[1]; out[2] = output[2];
        return out;
    }
    if (time >= input[n - 1])
    {
        var o = (n - 1) * 3;
        out[0] = output[o]; out[1] = output[o + 1]; out[2] = output[o + 2];
        return out;
    }

    //  Linear search is fine for typical <100 keys; a binary search can
    //  drop in later without changing the public API.
    var i = 0;
    for (; i < n - 1; i++)
    {
        if (input[i + 1] > time) { break; }
    }
    var i0 = i * 3;
    var i1 = (i + 1) * 3;

    if (sampler.interpolation === 'STEP')
    {
        out[0] = output[i0]; out[1] = output[i0 + 1]; out[2] = output[i0 + 2];
        return out;
    }

    var span = input[i + 1] - input[i];
    var t = (span > 0) ? (time - input[i]) / span : 0;
    out[0] = output[i0]     + (output[i1]     - output[i0])     * t;
    out[1] = output[i0 + 1] + (output[i1 + 1] - output[i0 + 1]) * t;
    out[2] = output[i0 + 2] + (output[i1 + 2] - output[i0 + 2]) * t;
    return out;
}

/**
 * Sample a LINEAR / STEP sampler at `time`, producing a unit quaternion in
 * `out` via slerp.
 * @private
 */
function _sampleQuat (sampler, time, out)
{
    var input = sampler.input;
    var output = sampler.output;
    var n = input.length;

    if (n === 0) { out[0] = 0; out[1] = 0; out[2] = 0; out[3] = 1; return out; }
    if (time <= input[0])
    {
        out[0] = output[0]; out[1] = output[1]; out[2] = output[2]; out[3] = output[3];
        return out;
    }
    if (time >= input[n - 1])
    {
        var o = (n - 1) * 4;
        out[0] = output[o]; out[1] = output[o + 1]; out[2] = output[o + 2]; out[3] = output[o + 3];
        return out;
    }

    var i = 0;
    for (; i < n - 1; i++)
    {
        if (input[i + 1] > time) { break; }
    }
    var i0 = i * 4;

    if (sampler.interpolation === 'STEP')
    {
        out[0] = output[i0]; out[1] = output[i0 + 1]; out[2] = output[i0 + 2]; out[3] = output[i0 + 3];
        return out;
    }

    var span = input[i + 1] - input[i];
    var t = (span > 0) ? (time - input[i]) / span : 0;

    //  Inline quaternion storage -> slerp.
    var ax = output[i0],     ay = output[i0 + 1], az = output[i0 + 2], aw = output[i0 + 3];
    var i1 = (i + 1) * 4;
    var bx = output[i1],     by = output[i1 + 1], bz = output[i1 + 2], bw = output[i1 + 3];
    var dot = ax * bx + ay * by + az * bz + aw * bw;
    if (dot < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; dot = -dot; }

    var s0, s1;
    if (dot > 0.9995)
    {
        s0 = 1 - t; s1 = t;
    }
    else
    {
        var theta = Math.acos(dot);
        var sinTheta = Math.sin(theta);
        s0 = Math.sin((1 - t) * theta) / sinTheta;
        s1 = Math.sin(t * theta) / sinTheta;
    }

    var rx = ax * s0 + bx * s1;
    var ry = ay * s0 + by * s1;
    var rz = az * s0 + bz * s1;
    var rw = aw * s0 + bw * s1;
    var len = Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw);
    if (len > 0)
    {
        var inv = 1 / len;
        out[0] = rx * inv; out[1] = ry * inv; out[2] = rz * inv; out[3] = rw * inv;
    }
    else
    {
        out[0] = 0; out[1] = 0; out[2] = 0; out[3] = 1;
    }
    return out;
}

module.exports = AnimationMixer3D;
