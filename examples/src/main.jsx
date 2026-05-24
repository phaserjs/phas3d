import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';

import App from './App.jsx';
import Home from './pages/Home.jsx';
import ExamplePage from './pages/ExamplePage.jsx';
import { EXAMPLES } from './examples/registry.js';

if (!window.Phaser)
{
    document.getElementById('root').innerHTML
        = '<div style="padding: 24px; font-family: ui-monospace, Menlo, Consolas, monospace; color: #ff6b6b">'
        + 'Global <code>Phaser</code> not found. Build the engine first:<br/>'
        + '&nbsp;&nbsp;<code>npm run build</code> (from the repo root)<br/>'
        + 'and reload this page.'
        + '</div>';
    throw new Error('Phaser build not loaded');
}

//  StrictMode is intentionally disabled: it double-mounts every component
//  in dev, which would create + destroy two Phaser.Games per route. The
//  Phaser teardown is heavy (texture cleanup, GL context loss) and the
//  thrashing produces hard-to-diagnose visual artefacts. Each route still
//  owns a fresh Game thanks to ExampleHost's effect.
ReactDOM.createRoot(document.getElementById('root')).render(
    <HashRouter>
        <Routes>
            <Route path="/" element={<App />}>
                <Route index element={<Home />} />
                {EXAMPLES.map((ex) => (
                    <Route
                        key={ex.id}
                        path={ex.id}
                        element={<ExamplePage example={ex} />}
                    />
                ))}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
        </Routes>
    </HashRouter>
);
