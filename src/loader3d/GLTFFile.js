/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var CONST = require('../loader/const');
var File = require('../loader/File');
var FileTypesManager = require('../loader/FileTypesManager');
var GetFastValue = require('../utils/object/GetFastValue');
var GetURL = require('../loader/GetURL');
var GLTFAsset = require('./GLTFAsset');
var GLTFParser = require('./GLTFParser');
var IsPlainObject = require('../utils/object/IsPlainObject');

/**
 * Decodes a `data:` URI that carries a base64 or raw payload and returns an
 * `ArrayBuffer`. Used to resolve `buffers[].uri` and `images[].uri` when
 * they are inlined instead of pointing to an external file.
 *
 * @private
 */
function _decodeDataURI (uri)
{
    //  Format: data:<mime>[;base64],<payload>
    var comma = uri.indexOf(',');
    if (comma === -1) { throw new Error('[GLTFFile] Malformed data URI'); }
    var meta = uri.substring(5, comma);
    var payload = uri.substring(comma + 1);
    var isBase64 = meta.indexOf(';base64') !== -1;

    if (isBase64)
    {
        var bin = atob(payload);
        var buf = new ArrayBuffer(bin.length);
        var view = new Uint8Array(buf);
        for (var i = 0; i < bin.length; i++) { view[i] = bin.charCodeAt(i); }
        return buf;
    }

    //  Rare: URI-encoded text payload.
    var decoded = decodeURIComponent(payload);
    var textBuf = new ArrayBuffer(decoded.length);
    var textView = new Uint8Array(textBuf);
    for (var j = 0; j < decoded.length; j++) { textView[j] = decoded.charCodeAt(j); }
    return textBuf;
}

/**
 * Strips the filename from an absolute or relative URL, keeping the
 * trailing `/`. Used to build sibling-file URLs for external buffers and
 * images declared inside a `.gltf` JSON.
 *
 * @private
 */
function _dirURL (url)
{
    var idx = url.lastIndexOf('/');
    if (idx === -1) { return ''; }
    return url.substring(0, idx + 1);
}

/**
 * Fetches a URL as an `ArrayBuffer`. Wraps `fetch` in a Promise that
 * rejects on non-2xx statuses so callers only have to `.catch` a single
 * branch.
 *
 * @private
 */
function _fetchBuffer (url)
{
    return fetch(url).then(function (r)
    {
        if (!r.ok) { throw new Error('HTTP ' + r.status + ' fetching ' + url); }
        return r.arrayBuffer();
    });
}

/**
 * Fetches a URL as a `Blob` and decodes it into an `HTMLImageElement`. The
 * blob goes through a one-shot object URL that is revoked as soon as the
 * image fires `onload`, so nothing leaks.
 *
 * @private
 */
function _fetchImage (url)
{
    return fetch(url).then(function (r)
    {
        if (!r.ok) { throw new Error('HTTP ' + r.status + ' fetching ' + url); }
        return r.blob();
    }).then(function (blob)
    {
        return _blobToImage(blob);
    });
}

/**
 * Converts a Blob / File into a decoded `HTMLImageElement`.
 * @private
 */
function _blobToImage (blob)
{
    return new Promise(function (resolve, reject)
    {
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function ()
        {
            URL.revokeObjectURL(url);
            resolve(img);
        };
        img.onerror = function ()
        {
            URL.revokeObjectURL(url);
            reject(new Error('[GLTFFile] Failed to decode image'));
        };
        img.src = url;
    });
}

/**
 * @classdesc
 * A single glTF 2.0 file for the Phaser Loader. Handles both the binary
 * `.glb` container and the text `.gltf` + sidecar flavour, resolving any
 * external `.bin` and image files automatically. The result is a parsed
 * {@link GLTFModelAsset} stored in the Cache under the file's key, which
 * the factory ({@link Phaser.GameObjects3D.GameObjectFactory3D#gltf}) then
 * instantiates into live Mesh3D / Object3D nodes.
 *
 * Only meshes, materials and `KHR_lights_punctual` entries are imported.
 * See `Phaser.Loader3D.GLTFParser` for the full scope.
 *
 * @class GLTFFile
 * @extends Phaser.Loader.File
 * @memberof Phaser.Loader3D
 * @constructor
 * @since 4.2.0
 *
 * @param {Phaser.Loader.LoaderPlugin} loader - The Loader that owns this file.
 * @param {(string|object)} key - Loader key, or a `{ key, url, xhrSettings }` config object.
 * @param {string} [url] - Absolute or relative URL for the `.gltf` / `.glb`.
 * @param {Phaser.Types.Loader.XHRSettingsObject} [xhrSettings] - Optional XHR overrides.
 */
var GLTFFile = new Class({

    Extends: File,

    initialize:

    function GLTFFile (loader, key, url, xhrSettings)
    {
        var extension = 'glb';

        if (IsPlainObject(key))
        {
            var config = key;
            key = GetFastValue(config, 'key');
            url = GetFastValue(config, 'url');
            extension = GetFastValue(config, 'extension', extension);
            xhrSettings = GetFastValue(config, 'xhrSettings');
        }
        else if (typeof url === 'string')
        {
            var dot = url.lastIndexOf('.');
            if (dot !== -1)
            {
                var ext = url.substring(dot + 1).toLowerCase();
                if (ext === 'gltf' || ext === 'glb') { extension = ext; }
            }
        }

        var fileConfig = {
            type: 'gltf',
            cache: loader.cacheManager.gltf,
            extension: extension,
            responseType: 'arraybuffer',
            key: key,
            url: url,
            xhrSettings: xhrSettings
        };

        File.call(this, loader, fileConfig);

        /**
         * Whether this file's bytes represent a `.glb` (true) or a `.gltf`
         * JSON text (false). Detected from the extension in the constructor
         * and double-checked at process time from the file's magic bytes.
         *
         * @name Phaser.Loader3D.GLTFFile#isBinary
         * @type {boolean}
         * @since 4.2.0
         */
        this.isBinary = (extension === 'glb');
    },

    /**
     * Called by the Loader after the primary file has finished downloading.
     * Parses the container, resolves any external resources, builds the
     * asset template and stores it in `this.data`.
     *
     * @method Phaser.Loader3D.GLTFFile#onProcess
     * @override
     * @since 4.2.0
     */
    onProcess: function ()
    {
        this.state = CONST.FILE_PROCESSING;

        var _this = this;
        var response = this.xhrLoader.response;

        try
        {
            var parsed = this._parsePrimary(response);
            var gltf = parsed.json;
            var binaryChunk = parsed.binaryChunk;
            var baseURL = _dirURL(GetURL(this, this.loader.baseURL));

            this._resolveResources(gltf, binaryChunk, baseURL).then(function (resolved)
            {
                try
                {
                    var asset = GLTFAsset.build(gltf, resolved.buffers, resolved.images);
                    asset.key = _this.key;
                    _this.data = asset;

                    //  Surface non-fatal warnings so downgraded features are
                    //  discoverable without grepping the asset object. Single
                    //  console.info message keeps production logs quiet.
                    if (asset.warnings && asset.warnings.length)
                    {
                        console.info('[GLTFFile:' + _this.key + '] Loaded with ' + asset.warnings.length + ' note(s):\n  - ' + asset.warnings.join('\n  - '));
                    }

                    _this.onProcessComplete();
                }
                catch (err)
                {
                    console.error('[GLTFFile] Build failed for key "' + _this.key + '":', err);
                    _this.onProcessError();
                }
            }).catch(function (err)
            {
                console.error('[GLTFFile] Resource resolution failed for key "' + _this.key + '":', err);
                _this.onProcessError();
            });
        }
        catch (err)
        {
            console.error('[GLTFFile] Parse failed for key "' + _this.key + '":', err);
            _this.onProcessError();
        }
    },

    /**
     * Decodes the primary file's bytes into a JSON + optional binary chunk.
     * Detects the container flavour by inspecting the first 4 bytes (the
     * `.glb` magic `glTF`) instead of trusting the extension.
     *
     * @method Phaser.Loader3D.GLTFFile#_parsePrimary
     * @private
     * @since 4.2.0
     */
    _parsePrimary: function (arrayBuffer)
    {
        if (!arrayBuffer || !arrayBuffer.byteLength)
        {
            throw new Error('Empty response');
        }

        var magic = new DataView(arrayBuffer).getUint32(0, true);
        if (magic === 0x46546C67)
        {
            //  Binary .glb even if the extension said .gltf (valid per spec).
            this.isBinary = true;
            return GLTFParser.parseGLB(arrayBuffer);
        }

        //  Text .gltf: decode UTF-8 and parse JSON.
        this.isBinary = false;
        var decoder = (typeof TextDecoder !== 'undefined') ? new TextDecoder('utf-8') : null;
        var text;
        if (decoder)
        {
            text = decoder.decode(new Uint8Array(arrayBuffer));
        }
        else
        {
            text = String.fromCharCode.apply(null, new Uint8Array(arrayBuffer));
        }
        return { json: JSON.parse(text), binaryChunk: null };
    },

    /**
     * Resolves every `buffers[]` and `images[]` entry in the glTF JSON to a
     * concrete `ArrayBuffer` / `HTMLImageElement`. Handles three cases per
     * entry:
     * - `uri` is a `data:` URI: decode inline.
     * - `uri` is a relative path: fetch from the .gltf's sibling directory.
     * - no `uri`: the entry lives in the .glb's binary chunk (buffer 0 for
     *   `buffers[]`, or in a bufferView for `images[]`).
     *
     * Buffers are awaited before images because images can reference a
     * buffer view and we need the bytes in memory first.
     *
     * @method Phaser.Loader3D.GLTFFile#_resolveResources
     * @private
     * @since 4.2.0
     */
    _resolveResources: function (gltf, binaryChunk, baseURL)
    {
        var bufferPromises = [];
        if (gltf.buffers)
        {
            for (var i = 0; i < gltf.buffers.length; i++)
            {
                var b = gltf.buffers[i];
                if (b.uri)
                {
                    if (b.uri.indexOf('data:') === 0)
                    {
                        bufferPromises.push(Promise.resolve(_decodeDataURI(b.uri)));
                    }
                    else
                    {
                        bufferPromises.push(_fetchBuffer(baseURL + b.uri));
                    }
                }
                else
                {
                    //  Embedded: must be the .glb binary chunk, buffer index 0.
                    if (!binaryChunk)
                    {
                        return Promise.reject(new Error('buffers[' + i + '] has no uri and the file has no binary chunk'));
                    }
                    bufferPromises.push(Promise.resolve(binaryChunk));
                }
            }
        }

        return Promise.all(bufferPromises).then(function (buffers)
        {
            var imagePromises = [];
            if (gltf.images)
            {
                for (var k = 0; k < gltf.images.length; k++)
                {
                    var img = gltf.images[k];
                    imagePromises.push(_resolveImage(img, gltf, buffers, baseURL));
                }
            }
            return Promise.all(imagePromises).then(function (images)
            {
                return { buffers: buffers, images: images };
            });
        });
    }

});

/**
 * Resolves a single `images[]` entry to an `HTMLImageElement`, or `null`
 * when the entry is malformed. Never rejects - a failed image resolution
 * produces a warning but does not abort the whole load.
 *
 * @private
 */
function _resolveImage (img, gltf, buffers, baseURL)
{
    if (img.uri)
    {
        if (img.uri.indexOf('data:') === 0)
        {
            //  data: URIs can be handed straight to an <img>.
            return new Promise(function (resolve)
            {
                var el = new Image();
                el.onload = function () { resolve(el); };
                el.onerror = function ()
                {
                    console.warn('[GLTFFile] Failed to decode embedded data-URI image');
                    resolve(null);
                };
                el.src = img.uri;
            });
        }

        return _fetchImage(baseURL + img.uri).catch(function (err)
        {
            console.warn('[GLTFFile] Image "' + img.uri + '" failed:', err);
            return null;
        });
    }

    if (img.bufferView !== undefined)
    {
        var bv = gltf.bufferViews[img.bufferView];
        if (!bv) { return Promise.resolve(null); }
        var buf = buffers[bv.buffer];
        if (!buf) { return Promise.resolve(null); }
        var byteOffset = bv.byteOffset || 0;
        var byteLength = bv.byteLength;
        var mime = img.mimeType || 'image/png';
        var blob = new Blob([ new Uint8Array(buf, byteOffset, byteLength) ], { type: mime });
        return _blobToImage(blob).catch(function (err)
        {
            console.warn('[GLTFFile] Failed to decode embedded image (bufferView=' + img.bufferView + '):', err);
            return null;
        });
    }

    return Promise.resolve(null);
}

/**
 * Adds a glTF file, or array of glTF files, to the current load queue.
 *
 * You can call this method from within your Scene's `preload` method:
 *
 * ```javascript
 * function preload ()
 * {
 *     this.load.gltf('hero', 'models/hero.glb');
 * }
 * ```
 *
 * Both `.glb` (binary) and `.gltf` (text + sidecar) containers are
 * accepted. External `.bin` and image files referenced by a `.gltf` are
 * resolved automatically relative to the `.gltf`'s URL.
 *
 * Once the file has finished loading you retrieve the parsed asset from
 * the glTF cache, or - more commonly - instantiate it into the Scene:
 *
 * ```javascript
 * function create ()
 * {
 *     this.add3D.gltf('hero').setPosition(0, 0, 0);
 * }
 * ```
 *
 * This method is only registered when the build includes the WEBGL3D
 * renderer.
 *
 * @method Phaser.Loader.LoaderPlugin#gltf
 * @fires Phaser.Loader.Events#ADD
 * @since 4.2.0
 *
 * @param {(string|object|object[])} key - Key, or config object, or array of config objects.
 * @param {string} [url] - Absolute or relative URL to the .gltf / .glb file.
 * @param {Phaser.Types.Loader.XHRSettingsObject} [xhrSettings] - Optional XHR overrides.
 *
 * @return {this} The Loader instance.
 */
FileTypesManager.register('gltf', function (key, url, xhrSettings)
{
    if (Array.isArray(key))
    {
        for (var i = 0; i < key.length; i++)
        {
            this.addFile(new GLTFFile(this, key[i]));
        }
    }
    else
    {
        this.addFile(new GLTFFile(this, key, url, xhrSettings));
    }

    return this;
});

module.exports = GLTFFile;
