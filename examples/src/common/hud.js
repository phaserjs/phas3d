//  Helper to write to the HUD panel registered by `ExampleHost`. Keeps each
//  example free of DOM lookups: scenes just call `setHud(scene, ['line 1',
//  'line 2'])` from update().

export function setHud (scene, lines, cls) {
    const setter = scene.game.registry.get('setHud');
    if (setter) { setter(lines, cls); }
}

//  Cheap rolling debounce helper used by examples that update the HUD every
//  frame: keeps the panel text from re-rendering 60 times a second.
export function makeHudThrottle (intervalMs = 150) {
    let acc = 0;
    return function tick (delta) {
        acc += delta;
        if (acc >= intervalMs)
        {
            acc = 0;
            return true;
        }
        return false;
    };
}
