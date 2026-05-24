---
name: webgl3d-api
description: Work on Phaser's WEBGL3D renderer, 3D scene API, glTF loading, materials, cameras, picking, billboards, blob shadows, and Vite 3D examples. Use when editing or reviewing WEBGL3D code, docs, changelog entries, or examples under src/*3d*, docs/WEBGL3D*, examples/vite-3d, or related renderer APIs.
---

# WEBGL3D API

## Purpose

Use this skill when working on Phaser's `WEBGL3D` feature set. Treat the 3D
renderer as a **minimal 3D pipeline**, not as a renderer defined by a retro
identity. Features like `vertexSnap` and `affineUV` are optional stylization
controls, not the positioning of the renderer.

## Key Files

- `src/renderer/webgl3d/` — renderer, material manager, materials, shaders.
- `src/gameobjects3d/` — `Object3D`, `Mesh3D`, primitives, `SkinnedMesh3D`,
  `Billboard3D`, `BlobShadow3D`, `GameObjectFactory3D`.
- `src/cameras/3d/` — `Camera3D`, perspective/orthographic cameras, frustum,
  `Ray3D`, camera manager.
- `src/lights3d/` — ambient, directional, point lights, presets.
- `src/loader3d/` — glTF parsing/building/loading.
- `examples/vite-3d/` — runnable WEBGL3D demo.
- `docs/WEBGL3D.md` — API reference.
- `docs/WEBGL3D_GAME_OPPORTUNITIES.md` — product/game scope guide.
- `changelog/v4/4.0/CHANGELOG-v4.NEXT.md` — current changelog.

## Current API Shape

Prefer the high-level API in examples and docs:

```js
this.load.gltf('hero', 'models/hero.glb');

this.lights3d.preset('studio'); // or 'moody', 'none'

const model = this.add3D.gltf('hero', {
    x: 0,
    y: 0,
    z: 0,
    scale: 0.01,
    animation: 0,
    material: 'unlit'
});

this.cameras3d.main.orbit(model, {
    distance: 6,
    pitch: 0.3,
    lookAtOffset: [ 0, 1, 0 ]
});
```

Material helpers:

```js
this.add3D.material('lit', { texture, color, shading: 'smooth' });
this.add3D.material('unlit', { texture, color });
```

Primitive helpers:

```js
this.add3D.cube({ material: 'lit', x, y, z, scale });
this.add3D.plane({ texture, y: -1, scaleX: 10, scaleZ: 10 });
this.add3D.billboard({ texture, x, y, z, width, height, transparent: true });
this.add3D.blobShadow(target, { y: -1, radius: 0.5, alpha: 0.3 });
```

Picking:

```js
const hits = this.add3D.raycastFromPointer(pointer, { roots: [ model ] });
const hit = hits[0];
```

glTF instance helpers:

```js
model.findNode('RightHand');
model.findNodes((node) => node.name.indexOf('Socket') !== -1);
model.findMesh((node) => node.type === 'SkinnedMesh3D');
model.findMeshes(() => true);
```

Camera helpers:

```js
camera.fixed([ 0, 2, 6 ], [ 0, 1, 0 ]);
camera.follow(target, { offset: [ 0, 2, 6 ], lookAtOffset: [ 0, 1, 0 ] });
camera.orbit(target, { distance: 6, yaw: 0, pitch: 0.3 });
camera.firstPerson([ 0, 1.6, 0 ], yaw, pitch);
camera.clearControl();
```

## Design Rules

- Keep the renderer minimal and explicit. Avoid large engine systems unless
  they unlock a clear gameplay workflow.
- Do not position WEBGL3D as "retro". Say minimal, lightweight, compact, or
  stylized when appropriate.
- Keep low-level APIs available, but examples should prefer friendly helpers.
- Avoid adding custom collision systems now. Future collision/physics work is
  expected to integrate Rapier3D.
- Prefer glTF-standard behavior. For textures, keep `flipY = false`, straight
  alpha, and respect glTF samplers.
- Preserve existing Phaser style: chainable setters, Scene plugins, and
  `this.load.*` / `this.add*` ergonomics.

## Documentation Rules

When changing WEBGL3D behavior or public API, update:

- `docs/WEBGL3D.md`
- `examples/vite-3d/README.md` when the demo changes
- `docs/WEBGL3D_GAME_OPPORTUNITIES.md` when product/game scope changes
- `changelog/v4/4.0/CHANGELOG-v4.NEXT.md`

Do not put detailed WEBGL3D API documentation in the root `README.md`; keep the
root README high-level and link to the dedicated docs.

## Verification

After substantive changes:

```bash
npm run build
cd examples/vite-3d
npm run build
```

Also use IDE diagnostics on touched files. If `npm run lint` fails because of
the existing ESLint JSON import-attribute issue, report that separately rather
than treating it as a WEBGL3D failure.
