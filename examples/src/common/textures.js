//  Procedural textures built on the fly from <canvas>. Used by every example
//  that wants a deterministic look without shipping image assets.

let canvasKeyCounter = 0;

/**
 * Adds a canvas to the Scene's TextureManager under a guaranteed-unique
 * key, returning the resulting Phaser.Texture. Every example in the
 * gallery shares the same TextureManager prototype path; navigating
 * between routes destroys the previous Game (which clears its textures),
 * but Vite's HMR + React's reconcile order means a fresh Game can boot
 * before its predecessor finishes tearing down. A monotonically growing
 * suffix sidesteps any "key already in use" no-op behaviour.
 *
 * @param {Phaser.Scene} scene - Scene whose TextureManager owns the asset.
 * @param {string} keyHint - Stable prefix used for debug readability only.
 * @param {HTMLCanvasElement} canvas - The source canvas to register.
 *
 * @returns {Phaser.Textures.Texture}
 */
export function registerCanvasTexture (scene, keyHint, canvas) {
    canvasKeyCounter++;
    const key = keyHint + '__' + canvasKeyCounter;
    return scene.textures.addCanvas(key, canvas);
}

export function makeCheckerCanvas (size, cell, colA, colB) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext('2d');
    for (let y = 0; y < size; y += cell)
    {
        for (let x = 0; x < size; x += cell)
        {
            ctx.fillStyle = (((x / cell) + (y / cell)) % 2 === 0) ? colA : colB;
            ctx.fillRect(x, y, cell, cell);
        }
    }
    return canvas;
}

export function makeFloorCanvas () {
    return makeCheckerCanvas(128, 16, '#3b2a1c', '#8a6a48');
}

export function makeCrateCanvas () {
    const canvas = makeCheckerCanvas(128, 16, '#ff5577', '#2e2e6e');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffff66'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#66ffff'; ctx.fillRect(112, 0, 16, 16);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 112, 16, 16);
    ctx.fillStyle = '#66ff66'; ctx.fillRect(112, 112, 16, 16);
    return canvas;
}

//  Tangent-space normal map: 4x4 grid of dome bumps. The derivative-based
//  TBN in the lit_textured shader extracts normals from this without
//  per-vertex tangents.
export function makeDomeNormalCanvas (size = 64, cell = 16) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);

    function dome (x, y) {
        const cx = (x % cell) - cell / 2;
        const cy = (y % cell) - cell / 2;
        const r = Math.sqrt(cx * cx + cy * cy);
        return Math.max(0, 1 - r / (cell / 2 - 1));
    }

    for (let y = 0; y < size; y++)
    {
        for (let x = 0; x < size; x++)
        {
            const h = dome(x, y);
            const dhx = dome(x + 1, y) - h;
            const dhy = dome(x, y + 1) - h;
            let nx = -dhx;
            let ny = -dhy;
            let nz = 1.0;
            const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
            nx /= len; ny /= len; nz /= len;

            const i = (y * size + x) * 4;
            img.data[i]     = (nx * 0.5 + 0.5) * 255;
            img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
            img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
            img.data[i + 3] = 255;
        }
    }

    ctx.putImageData(img, 0, 0);
    return canvas;
}

//  Companion AO map for `makeDomeNormalCanvas`: darker in the valleys
//  between the domes, full bright at the dome peaks.
export function makeDomeOcclusionCanvas (size = 64, cell = 16) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);

    for (let y = 0; y < size; y++)
    {
        for (let x = 0; x < size; x++)
        {
            const cx = (x % cell) - cell / 2;
            const cy = (y % cell) - cell / 2;
            const r = Math.sqrt(cx * cx + cy * cy);
            const t = Math.min(1, r / (cell / 2));
            const occ = 1 - t * 0.65;

            const i = (y * size + x) * 4;
            img.data[i]     = occ * 255;
            img.data[i + 1] = occ * 255;
            img.data[i + 2] = occ * 255;
            img.data[i + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
}

//  Soft red square emissive mask used by the emissive example.
export function makeGlowCanvas (size = 64) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.4, '#ffaa66');
    grd.addColorStop(1, '#000000');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);
    return canvas;
}

//  Numbered grid texture that makes UV transforms visible at a glance. The
//  transform animates over a tiled pattern with obvious orientation cues.
export function makeNumberedGridCanvas (size = 256, cells = 4) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const cell = size / cells;
    for (let y = 0; y < cells; y++)
    {
        for (let x = 0; x < cells; x++)
        {
            const hue = ((x + y * cells) * 360 / (cells * cells)) | 0;
            ctx.fillStyle = `hsl(${hue}, 70%, 35%)`;
            ctx.fillRect(x * cell, y * cell, cell, cell);
            ctx.strokeStyle = '#0a0c18';
            ctx.lineWidth = 4;
            ctx.strokeRect(x * cell, y * cell, cell, cell);

            ctx.fillStyle = '#fff';
            ctx.font = `bold ${cell * 0.45}px ui-monospace, Menlo, Consolas, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${x + 1},${y + 1}`, x * cell + cell / 2, y * cell + cell / 2);
        }
    }
    return canvas;
}

//  Simple coloured panel canvas used by the alpha mode comparison so
//  alpha test (MASK) and alpha blend look distinct from each other.
export function makeMaskedDiscCanvas (size = 128) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    //  Outer ring opaque, inner disc semi-transparent, hole in the middle.
    ctx.fillStyle = '#5cd6c8';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(255, 220, 100, 0.55)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.18, 0, Math.PI * 2);
    ctx.fill();
    return canvas;
}
