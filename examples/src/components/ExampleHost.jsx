import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { detectRefreshRate } from '../common/refresh-rate.js';

const Phaser = window.Phaser;

//  Monaco pulls a sizeable WebWorker bundle the first time a user clicks
//  "Code". Lazy-load it so the Game tab stays cheap.
const CodePanel = lazy(() => import('./CodePanel.jsx'));

/**
 * Mounts a single example scene into a fresh `Phaser.Game`. The host owns
 * the canvas + game lifecycle so navigating away calls `game.destroy(true)`
 * and the next example starts clean (no leftover GL contexts, lights or
 * scene plugins).
 *
 * Each example exposes:
 *   - `Scene`: a `Phaser.Scene` subclass.
 *   - `width` / `height` (optional, defaults 960×540).
 *   - `backgroundColor` (optional, defaults `#06070d`).
 *   - `webgl3d` (optional, forwarded to `Game.config.webgl3d`).
 *   - `loadSource` (optional, returns a Promise<string> with the file
 *     contents — wired up by `examples/registry.js`).
 *
 * The bar at the top exposes a Game/Code toggle; switching to Code lazy-
 * mounts a Monaco read-only editor and stops the canvas mount cycle.
 */
export default function ExampleHost ({ example }) {
    const containerRef = useRef(null);
    const hudRef = useRef(null);
    const [hudClass, setHudClass] = useState('hud');
    const [view, setView] = useState('game');
    const [source, setSource] = useState(null);
    const [sourceError, setSourceError] = useState(null);

    //  Reset the active tab when the user navigates between routes so the
    //  next example boots into the canvas view rather than landing in a
    //  Code panel that doesn't match the previous one.
    useEffect(() => {
        setView('game');
        setSource(null);
        setSourceError(null);
    }, [example]);

    //  Boot Phaser only when the Game tab is active. Switching to Code
    //  fully destroys the running Game so the GL context isn't held
    //  while the user is reading the source.
    //
    //  We seed `fps.target` with the actual monitor refresh rate. Phaser
    //  initialises `actualFps = targetFps`, so without this the HUD
    //  flashes "60" (or "240" if we hard-code a high target) for the
    //  first second before the EMA settles. Detection runs once per
    //  page load and is cached.
    useEffect(() => {
        if (view !== 'game') { return undefined; }
        const container = containerRef.current;
        if (!container) { return undefined; }

        let game = null;
        let cancelled = false;

        detectRefreshRate().then((refreshHz) =>
        {
            if (cancelled) { return; }

            container.innerHTML = '';

            const width = example.width || 960;
            const height = example.height || 540;

            game = new Phaser.Game({
                type: Phaser.WEBGL3D,
                parent: container,
                width,
                height,
                backgroundColor: example.backgroundColor || '#06070d',
                webgl3d: example.webgl3d || {},
                scene: [ example.Scene ],
                //  `target` only seeds `actualFps` and the smoothStep
                //  filter — the real loop runs at whatever rate
                //  `requestAnimationFrame` delivers. Matching it to the
                //  detected refresh rate keeps the HUD honest from frame
                //  zero (no fake "240" while the EMA settles).
                fps: {
                    target: refreshHz,
                    forceSetTimeOut: false,
                    smoothStep: true
                },
                scale: {
                    mode: Phaser.Scale.FIT,
                    autoCenter: Phaser.Scale.CENTER_BOTH
                }
            });

            game.registry.set('setHud', (lines, cls) => {
                const hud = hudRef.current;
                if (!hud) { return; }
                hud.textContent = Array.isArray(lines) ? lines.join('\n') : String(lines);
                setHudClass('hud ' + (cls || ''));
            });
        });

        return () => {
            cancelled = true;
            if (game) { game.destroy(true); }
            container.innerHTML = '';
        };
    }, [example, view]);

    //  Lazy-load the source the first time the user opens the Code tab.
    useEffect(() => {
        if (view !== 'code' || source !== null) { return; }
        let alive = true;
        const loader = example.loadSource;
        if (!loader)
        {
            setSourceError('No source attached to this example.');
            return;
        }
        loader().then((s) => { if (alive) { setSource(s); } })
                .catch((err) => { if (alive) { setSourceError(String(err && err.message ? err.message : err)); } });
        return () => { alive = false; };
    }, [view, source, example]);

    return (
        <>
            <div className="example-bar">
                <div>
                    <span className="title">{example.title}</span>
                    {example.desc && <span className="desc"> — {example.desc}</span>}
                </div>
                <div className="example-bar-controls">
                    <button
                        type="button"
                        className={'tab' + (view === 'game' ? ' active' : '')}
                        onClick={() => setView('game')}
                    >
                        Game
                    </button>
                    <button
                        type="button"
                        className={'tab' + (view === 'code' ? ' active' : '')}
                        onClick={() => setView('code')}
                    >
                        Code
                    </button>
                    <span className="desc"><code>#/{example.id}</code></span>
                </div>
            </div>

            <div className="example-stage">
                {view === 'game' && (
                    <div ref={containerRef} className="example-canvas" />
                )}
                {view === 'code' && (
                    <Suspense fallback={<div className="code-loading">Loading editor…</div>}>
                        {sourceError
                            ? <div className="code-loading err">{sourceError}</div>
                            : <CodePanel
                                source={source ?? '// loading source…'}
                                filename={`src/examples/${example.id}.js`}
                            />}
                    </Suspense>
                )}
            </div>

            {view === 'game' && (
                <div ref={hudRef} className={hudClass}>booting…</div>
            )}
        </>
    );
}
