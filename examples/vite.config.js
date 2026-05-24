import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';

const repoRoot = path.resolve(__dirname, '..');
const phaserBuild = path.join(repoRoot, 'build', 'phaser.js');

//  Vite plugin that pipes the freshly built Phaser UMD bundle under a
//  stable URL (`/phaser-build.js`).
//
//  - In `dev`, a middleware streams the latest `build/phaser.js` straight
//    off disk so iterating on the engine itself is just `npm run build`
//    at the repo root + page refresh — no Vite restart needed.
//  - In `build`, a `generateBundle` hook copies the same file into the
//    Vite output as `phaser-build.js`, so the resulting `dist/` is fully
//    self-contained and can be served from any static host (Live Server,
//    nginx, GitHub Pages, …) without the dev plugin.
//
//  Either way the user only has to maintain one Phaser bundle (the one
//  the repo root produces). If `build/phaser.js` is missing the dev
//  middleware returns a clear 500 and the production build aborts with
//  a Rollup error pointing the operator at `npm run build` first.
function servePhaserBuildPlugin () {
    return {
        name: 'serve-phaser-build',

        configureServer (server) {
            server.middlewares.use('/phaser-build.js', (req, res) => {
                if (!fs.existsSync(phaserBuild))
                {
                    res.statusCode = 500;
                    res.end('Phaser build not found at ' + phaserBuild + '. Run `npm run build` at the repo root first.');
                    return;
                }
                res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
                fs.createReadStream(phaserBuild).pipe(res);
            });
        },

        generateBundle () {
            if (!fs.existsSync(phaserBuild))
            {
                this.error('Phaser build not found at ' + phaserBuild + ' — run `npm run build` at the repo root first so the gallery has a Phaser UMD bundle to ship.');
                return;
            }

            this.emitFile({
                type: 'asset',
                fileName: 'phaser-build.js',
                source: fs.readFileSync(phaserBuild)
            });
        }
    };
}

//  `base` controls the public URL prefix used for every asset path the
//  build emits. Locally we want `/` so `npm run dev` / `npm run preview`
//  serve from the host root, but on GitHub Pages the gallery lives under
//  `https://phaserjs.github.io/phas3d/`, so all `<script src>` / asset
//  URLs need that prefix. The Pages workflow sets `VITE_BASE=/phas3d/`
//  before running `vite build` to flip this on without affecting local
//  iteration.
const base = process.env.VITE_BASE ?? '/';

export default defineConfig({
    base,
    plugins: [
        react(),
        servePhaserBuildPlugin()
    ],
    server: {
        port: 5173,
        open: false,
        fs: {
            allow: [repoRoot]
        }
    }
});
