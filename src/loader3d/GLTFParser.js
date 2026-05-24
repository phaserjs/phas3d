/**
 * @author       Phaser Studio Inc.
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

/**
 * Standalone glTF 2.0 parser used by the WEBGL3D loader (`this.load.gltf`).
 * Produces a normalised, renderer-agnostic asset ({@link GLTFModelAsset})
 * that the factory consumes to instantiate a hierarchy of
 * {@link Phaser.GameObjects3D.Object3D} and {@link Phaser.GameObjects3D.Mesh3D}.
 *
 * Supported subset (Stack 9 + Stack 10 scope):
 * - `.glb` and `.gltf` + external `.bin` + image files.
 * - Mesh primitives with mode = `TRIANGLES`, attributes `POSITION`, `NORMAL`,
 *   `TEXCOORD_0`, `COLOR_0`, `JOINTS_0`, `WEIGHTS_0` and optional `indices`.
 * - Accessors with or without `byteStride` (interleaved data is de-interleaved
 *   on the CPU into tightly packed typed arrays compatible with `Mesh3D`).
 * - Materials: `pbrMetallicRoughness.baseColorFactor` / `baseColorTexture`,
 *   `alphaMode` (OPAQUE / MASK with `alphaCutoff` / BLEND), `doubleSided`.
 * - Node TRS or 4x4 `matrix` (decomposed into TRS on CPU).
 * - `KHR_lights_punctual` extension: directional and point lights.
 * - `animations[]` with LINEAR / STEP samplers and `translation` / `rotation`
 *   / `scale` channels. CUBICSPLINE is downgraded to LINEAR.
 * - `skins[]` with `inverseBindMatrices` and up to 4 weights per vertex.
 *
 * Explicitly out of scope today:
 * - Morph targets (`path === 'weights'` channels are dropped).
 * - Spot lights (the extension is parsed, but spot lights are dropped).
 * - Draco / meshopt / KTX2 compression extensions.
 * - Cameras (consumers keep using `this.cameras3d`).
 * - Material maps other than baseColor (normal / occlusion / emissive /
 *   metallic-roughness are recorded for the future but ignored by the
 *   current lit shaders).
 *
 * @namespace Phaser.Loader3D.GLTFParser
 * @since 4.2.0
 */

/**
 * glTF 2.0 component type constants. Match the GL enum values used across
 * the spec.
 * @private
 */
var COMPONENT_TYPES = {
    5120: { ctor: Int8Array, bytes: 1 },
    5121: { ctor: Uint8Array, bytes: 1 },
    5122: { ctor: Int16Array, bytes: 2 },
    5123: { ctor: Uint16Array, bytes: 2 },
    5125: { ctor: Uint32Array, bytes: 4 },
    5126: { ctor: Float32Array, bytes: 4 }
};

/**
 * Component counts per accessor type string.
 * @private
 */
var TYPE_COMPONENT_COUNT = {
    SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4,
    MAT2: 4, MAT3: 9, MAT4: 16
};

/**
 * glTF primitive mode values. Only `TRIANGLES` is supported.
 * @private
 */
var MODE_TRIANGLES = 4;

/**
 * Parses a `.glb` container (binary glTF) into its JSON + binary chunks.
 *
 * Layout (spec):
 * - 12-byte header: magic (`glTF`), version (must be 2), total length.
 * - N chunks of `{ u32 length, u32 type, u8[length] data }`.
 *   - First chunk must be JSON (`JSON`).
 *   - Optional second chunk is binary (`BIN\0`).
 *   - Other chunks are reserved for extensions and ignored here.
 *
 * @function Phaser.Loader3D.GLTFParser.parseGLB
 * @since 4.2.0
 *
 * @param {ArrayBuffer} arrayBuffer - The raw `.glb` bytes.
 *
 * @return {{ json: object, binaryChunk: ?ArrayBuffer }} The parsed JSON and the optional binary chunk.
 */
var parseGLB = function (arrayBuffer)
{
    if (!arrayBuffer || arrayBuffer.byteLength < 12)
    {
        throw new Error('[GLTFParser] Buffer too small to be a .glb');
    }

    var view = new DataView(arrayBuffer);
    var magic = view.getUint32(0, true);

    if (magic !== 0x46546C67)
    {
        throw new Error('[GLTFParser] Not a .glb file (bad magic)');
    }

    var version = view.getUint32(4, true);
    if (version !== 2)
    {
        throw new Error('[GLTFParser] Unsupported .glb version: ' + version);
    }

    var totalLength = view.getUint32(8, true);
    var offset = 12;
    var json = null;
    var binaryChunk = null;
    var decoder = (typeof TextDecoder !== 'undefined') ? new TextDecoder('utf-8') : null;

    while (offset < totalLength)
    {
        var chunkLength = view.getUint32(offset, true);
        var chunkType = view.getUint32(offset + 4, true);
        offset += 8;

        if (chunkType === 0x4E4F534A) // 'JSON'
        {
            var slice = new Uint8Array(arrayBuffer, offset, chunkLength);
            var text = decoder ? decoder.decode(slice) : _fallbackDecode(slice);
            json = JSON.parse(text);
        }
        else if (chunkType === 0x004E4942) // 'BIN\0'
        {
            //  Slice to detach the chunk from the wrapping .glb buffer.
            binaryChunk = arrayBuffer.slice(offset, offset + chunkLength);
        }
        //  else: unknown chunk type — safe to skip per spec.

        offset += chunkLength;
    }

    if (!json)
    {
        throw new Error('[GLTFParser] Missing JSON chunk in .glb');
    }

    return { json: json, binaryChunk: binaryChunk };
};

/**
 * Minimal UTF-8 decoder used when `TextDecoder` is not available.
 * @private
 */
function _fallbackDecode (bytes)
{
    var out = '';
    var i = 0;
    var len = bytes.length;
    while (i < len)
    {
        var c = bytes[i++];
        if (c < 0x80) { out += String.fromCharCode(c); }
        else if (c < 0xC0) { /* continuation */ }
        else if (c < 0xE0) { out += String.fromCharCode(((c & 0x1F) << 6) | (bytes[i++] & 0x3F)); }
        else if (c < 0xF0) { out += String.fromCharCode(((c & 0x0F) << 12) | ((bytes[i++] & 0x3F) << 6) | (bytes[i++] & 0x3F)); }
        else { i += 3; }
    }
    return out;
}

/**
 * Reads an accessor and returns a tightly packed, non-interleaved typed
 * array with its values. Offset + stride handling and de-interleaving are
 * done in pure JavaScript so the renderer never has to know about glTF
 * storage rules.
 *
 * @function Phaser.Loader3D.GLTFParser.readAccessor
 * @since 4.2.0
 *
 * @param {object} gltf - The parsed glTF JSON.
 * @param {ArrayBuffer[]} buffers - The resolved buffers, one per `buffers[]` entry.
 * @param {number} accessorIndex - Index into `gltf.accessors`.
 *
 * @return {?TypedArray} A new typed array of the correct kind (Float32Array / Uint16Array / etc.), or `null` if the accessor is missing.
 */
var readAccessor = function (gltf, buffers, accessorIndex)
{
    if (accessorIndex === undefined || accessorIndex === null) { return null; }

    var accessor = gltf.accessors[accessorIndex];
    if (!accessor) { return null; }

    var bufferView = gltf.bufferViews[accessor.bufferView];
    if (!bufferView) { return null; }

    var buffer = buffers[bufferView.buffer];
    if (!buffer) { return null; }

    var ct = COMPONENT_TYPES[accessor.componentType];
    if (!ct)
    {
        throw new Error('[GLTFParser] Unknown componentType: ' + accessor.componentType);
    }

    var componentCount = TYPE_COMPONENT_COUNT[accessor.type];
    var count = accessor.count;
    var totalComponents = count * componentCount;
    var compSize = componentCount * ct.bytes;
    var stride = bufferView.byteStride || 0;
    var byteOffset = (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);

    var dst = new ct.ctor(totalComponents);

    if (stride === 0 || stride === compSize)
    {
        //  Tightly packed: direct view + copy.
        var src = new ct.ctor(buffer, byteOffset, totalComponents);
        dst.set(src);
    }
    else
    {
        //  Interleaved: copy vertex-by-vertex from the stride'd layout into a
        //  tightly packed destination. We could use a single DataView loop but
        //  subarray copies per element are much faster in practice.
        for (var i = 0; i < count; i++)
        {
            var srcOff = byteOffset + i * stride;
            var srcView = new ct.ctor(buffer, srcOff, componentCount);
            dst.set(srcView, i * componentCount);
        }
    }

    //  Sparse accessors are part of the spec but rarely used by Blender
    //  exports. Warn loudly if we see one so we can address it later.
    if (accessor.sparse)
    {
        console.warn('[GLTFParser] Sparse accessor (#' + accessorIndex + ') is not supported yet; using base values only');
    }

    return dst;
};

/**
 * Computes a bounding sphere from an accessor's declared `min` and `max`
 * arrays. Used for mesh culling. Falls back to iterating `positions` when
 * the accessor omits `min`/`max` (the spec requires them for position
 * accessors but we defensively handle missing data).
 *
 * @function Phaser.Loader3D.GLTFParser.computeBoundingSphere
 * @since 4.2.0
 *
 * @param {object} accessor - A position accessor.
 * @param {?Float32Array} positions - Optional fallback data if `accessor.min`/`max` are missing.
 *
 * @return {{ center: number[], radius: number }} The computed bounding sphere.
 */
var computeBoundingSphere = function (accessor, positions)
{
    var min = accessor && accessor.min;
    var max = accessor && accessor.max;

    if (min && max && min.length === 3 && max.length === 3)
    {
        var cx = (min[0] + max[0]) * 0.5;
        var cy = (min[1] + max[1]) * 0.5;
        var cz = (min[2] + max[2]) * 0.5;
        var hx = (max[0] - min[0]) * 0.5;
        var hy = (max[1] - min[1]) * 0.5;
        var hz = (max[2] - min[2]) * 0.5;
        return {
            center: [ cx, cy, cz ],
            radius: Math.sqrt(hx * hx + hy * hy + hz * hz)
        };
    }

    //  Fallback: compute from positions. O(N) but rarely taken.
    if (!positions || !positions.length) { return { center: [ 0, 0, 0 ], radius: 0 }; }

    var minX = positions[0], minY = positions[1], minZ = positions[2];
    var maxX = minX, maxY = minY, maxZ = minZ;
    for (var i = 3; i < positions.length; i += 3)
    {
        var x = positions[i], y = positions[i + 1], z = positions[i + 2];
        if (x < minX) { minX = x; } else if (x > maxX) { maxX = x; }
        if (y < minY) { minY = y; } else if (y > maxY) { maxY = y; }
        if (z < minZ) { minZ = z; } else if (z > maxZ) { maxZ = z; }
    }
    var ccx = (minX + maxX) * 0.5;
    var ccy = (minY + maxY) * 0.5;
    var ccz = (minZ + maxZ) * 0.5;
    var dx = (maxX - minX) * 0.5;
    var dy = (maxY - minY) * 0.5;
    var dz = (maxZ - minZ) * 0.5;
    return {
        center: [ ccx, ccy, ccz ],
        radius: Math.sqrt(dx * dx + dy * dy + dz * dz)
    };
};

/**
 * Converts a glTF unit quaternion `(x, y, z, w)` into the YXZ Euler angles
 * used by {@link Phaser.GameObjects3D.Object3D}. Uses the standard matrix
 * decomposition (quaternion -> rotation matrix -> Euler). Handles the
 * gimbal-lock edge case by zeroing roll when pitch is within ~1e-7 of +/-PI/2.
 *
 * @function Phaser.Loader3D.GLTFParser.quatToEulerYXZ
 * @since 4.2.0
 *
 * @param {number} x - Quaternion X.
 * @param {number} y - Quaternion Y.
 * @param {number} z - Quaternion Z.
 * @param {number} w - Quaternion W.
 * @param {number[]} [out] - Optional `[ex, ey, ez]` to write into.
 *
 * @return {number[]} The YXZ Euler rotation in radians.
 */
var quatToEulerYXZ = function (x, y, z, w, out)
{
    out = out || [ 0, 0, 0 ];

    //  Rotation matrix from quaternion (row-major naming m_{row,col}).
    var xx = x * x, yy = y * y, zz = z * z;
    var xy = x * y, xz = x * z, yz = y * z;
    var wx = w * x, wy = w * y, wz = w * z;

    var m11 = 1 - 2 * (yy + zz);
    var m13 = 2 * (xz + wy);
    var m21 = 2 * (xy + wz);
    var m22 = 1 - 2 * (xx + zz);
    var m23 = 2 * (yz - wx);
    var m31 = 2 * (xz - wy);
    var m33 = 1 - 2 * (xx + yy);

    //  YXZ extraction (Three.js convention):
    var clampedM23 = m23 < -1 ? -1 : (m23 > 1 ? 1 : m23);
    var ex = Math.asin(-clampedM23);
    var ey, ez;
    if (Math.abs(m23) < 0.9999999)
    {
        ey = Math.atan2(m13, m33);
        ez = Math.atan2(m21, m22);
    }
    else
    {
        ey = Math.atan2(-m31, m11);
        ez = 0;
    }

    out[0] = ex;
    out[1] = ey;
    out[2] = ez;
    return out;
};

/**
 * Decomposes a column-major `mat4` (glTF's `node.matrix`) into translation,
 * rotation (as quaternion) and scale. Used for nodes that supply a raw
 * matrix instead of TRS. Does not handle shear (glTF forbids it anyway).
 *
 * @private
 */
function _decomposeMatrix (m, outT, outQ, outS)
{
    outT[0] = m[12]; outT[1] = m[13]; outT[2] = m[14];

    //  Scales = lengths of the basis vectors.
    var sx = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]);
    var sy = Math.sqrt(m[4] * m[4] + m[5] * m[5] + m[6] * m[6]);
    var sz = Math.sqrt(m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);

    //  Detect negative scale via determinant of the top-left 3x3.
    var det =
        m[0] * (m[5] * m[10] - m[9] * m[6]) -
        m[1] * (m[4] * m[10] - m[8] * m[6]) +
        m[2] * (m[4] * m[9]  - m[8] * m[5]);
    if (det < 0) { sx = -sx; }

    outS[0] = sx; outS[1] = sy; outS[2] = sz;

    var isx = 1 / sx, isy = 1 / sy, isz = 1 / sz;
    //  Normalised rotation matrix (row-major-ish, but source is column-major).
    var r00 = m[0] * isx, r10 = m[1] * isx, r20 = m[2] * isx;
    var r01 = m[4] * isy, r11 = m[5] * isy, r21 = m[6] * isy;
    var r02 = m[8] * isz, r12 = m[9] * isz, r22 = m[10] * isz;

    //  Shepperd-style: pick the largest diagonal element to keep numerical
    //  stability when converting a rotation matrix to a quaternion.
    var t = r00 + r11 + r22;
    var qx, qy, qz, qw;
    if (t > 0)
    {
        var s = 0.5 / Math.sqrt(t + 1);
        qw = 0.25 / s;
        qx = (r21 - r12) * s;
        qy = (r02 - r20) * s;
        qz = (r10 - r01) * s;
    }
    else if (r00 > r11 && r00 > r22)
    {
        var s1 = 2 * Math.sqrt(1 + r00 - r11 - r22);
        qw = (r21 - r12) / s1;
        qx = 0.25 * s1;
        qy = (r01 + r10) / s1;
        qz = (r02 + r20) / s1;
    }
    else if (r11 > r22)
    {
        var s2 = 2 * Math.sqrt(1 + r11 - r00 - r22);
        qw = (r02 - r20) / s2;
        qx = (r01 + r10) / s2;
        qy = 0.25 * s2;
        qz = (r12 + r21) / s2;
    }
    else
    {
        var s3 = 2 * Math.sqrt(1 + r22 - r00 - r11);
        qw = (r10 - r01) / s3;
        qx = (r02 + r20) / s3;
        qy = (r12 + r21) / s3;
        qz = 0.25 * s3;
    }

    outQ[0] = qx; outQ[1] = qy; outQ[2] = qz; outQ[3] = qw;
}

/**
 * Spherically interpolates between two unit quaternions. Used by the
 * animation mixer to blend rotation keyframes. Handles the sign-flip
 * shortest-path and the degenerate `dot ≈ 1` case by falling back to a
 * plain lerp + renormalise.
 *
 * @function Phaser.Loader3D.GLTFParser.slerpQuat
 * @since 4.2.0
 *
 * @param {number[]} a - Source quaternion `[x, y, z, w]`.
 * @param {number[]} b - Target quaternion `[x, y, z, w]`.
 * @param {number} t - Interpolation factor in `[0, 1]`.
 * @param {number[]} [out] - Optional destination.
 *
 * @return {number[]} The interpolated quaternion.
 */
var slerpQuat = function (a, b, t, out)
{
    out = out || [ 0, 0, 0, 1 ];

    var ax = a[0], ay = a[1], az = a[2], aw = a[3];
    var bx = b[0], by = b[1], bz = b[2], bw = b[3];
    var dot = ax * bx + ay * by + az * bz + aw * bw;

    if (dot < 0)
    {
        bx = -bx; by = -by; bz = -bz; bw = -bw; dot = -dot;
    }

    var s0, s1;
    if (dot > 0.9995)
    {
        //  Near-parallel: lerp + renormalise. Avoids divide-by-near-zero.
        s0 = 1 - t;
        s1 = t;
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
};

module.exports = {
    parseGLB: parseGLB,
    readAccessor: readAccessor,
    computeBoundingSphere: computeBoundingSphere,
    quatToEulerYXZ: quatToEulerYXZ,
    slerpQuat: slerpQuat,
    MODE_TRIANGLES: MODE_TRIANGLES,
    _decomposeMatrix: _decomposeMatrix
};
