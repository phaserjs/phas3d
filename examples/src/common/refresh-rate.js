//  Detects the monitor refresh rate by measuring `requestAnimationFrame`
//  intervals over a short sample window. Browsers do not expose the panel
//  refresh rate directly (`screen.refreshRate` is non-standard and patchy),
//  so the only reliable cross-browser source is rAF itself.
//
//  We collect ~20 frame intervals, take the median to ignore the first
//  frame (which is bursty), then snap the result to the nearest common
//  refresh rate (60 / 75 / 90 / 120 / 144 / 165 / 240). The snap keeps
//  Phaser's `targetFps` from drifting between, say, 142.7 and 143.4 and
//  causing visible HUD jitter at boot.
//
//  Result is cached on `window` so navigating between routes (each
//  remounts a `Phaser.Game`) does not re-measure.

const COMMON_RATES = [ 60, 75, 90, 120, 144, 165, 240, 360 ];
const CACHE_KEY = '__phaser3DLabsRefreshRate';

function snapToCommon (rate) {
    let best = COMMON_RATES[0];
    let bestDiff = Math.abs(rate - best);
    for (let i = 1; i < COMMON_RATES.length; i++)
    {
        const diff = Math.abs(rate - COMMON_RATES[i]);
        if (diff < bestDiff) { best = COMMON_RATES[i]; bestDiff = diff; }
    }
    //  If we are more than ~10% off any known rate, just round the raw
    //  measurement so an exotic display still gets a sensible target.
    if (bestDiff / best > 0.10) { return Math.round(rate); }
    return best;
}

/**
 * Detects (and caches) the display refresh rate. Resolves on the first
 * call after a short measurement window; subsequent calls return the
 * cached value immediately.
 *
 * @returns {Promise<number>} Snapped refresh rate in Hz (60 / 90 / 120 / 144 …).
 */
export function detectRefreshRate () {
    if (typeof window === 'undefined') { return Promise.resolve(60); }
    if (window[CACHE_KEY]) { return Promise.resolve(window[CACHE_KEY]); }

    return new Promise((resolve) => {
        const samples = [];
        const wanted = 20;        //  ~150ms on a 144Hz monitor, ~330ms on 60Hz
        let lastTime = performance.now();

        function tick (now) {
            samples.push(now - lastTime);
            lastTime = now;
            if (samples.length >= wanted)
            {
                samples.sort((a, b) => a - b);
                //  Discard the slowest 25% to ignore boot-time stalls.
                const trimmed = samples.slice(0, Math.floor(samples.length * 0.75));
                const median = trimmed[Math.floor(trimmed.length / 2)];
                const fps = snapToCommon(1000 / median);
                window[CACHE_KEY] = fps;
                resolve(fps);
                return;
            }
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    });
}

/**
 * Returns the cached refresh rate, or `null` if detection has not run
 * yet. Callers can `await detectRefreshRate()` first if they need a
 * guaranteed value.
 *
 * @returns {?number}
 */
export function getCachedRefreshRate () {
    if (typeof window === 'undefined') { return null; }
    return window[CACHE_KEY] || null;
}
