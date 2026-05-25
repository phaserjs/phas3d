# WEBGL3D: games we can already build

This document summarises what kinds of games are realistic given the current
state of the `WEBGL3D` renderer, the 3D API and the glTF loader. It is not a
wishlist: it is grounded in what already exists in the code today.

## What is available today

We have a solid base for small or medium-sized 3D games with a stylized look
and a controlled scope:

- `Phaser.WEBGL3D` renderer on top of WebGL2.
- Perspective 3D camera with `lookAt`, fog, frustum culling and `fixed`,
  `follow`, `orbit` and `firstPerson` helpers.
- Scene graph with `Object3D`, children, pivots, transforms and `lookAt` to
  orient entities towards targets.
- `cube` and `plane` primitives.
- `lit` / `unlit` materials, textures, vertex colors, transparency and alpha
  test.
- Optional stylization controls: `vertexSnap` and `affineUV`.
- Ambient, directional and up to four point lights, plus `studio`, `moody`
  and `none` presets.
- glTF 2.0 loader for `.glb` and `.gltf`, with node hierarchy, textures,
  samplers, TRS animations and skinning.
- `AnimationMixer3D` with `play`, `stop`, `crossFade` and auto-update.
- Coarse raycast picking against bounding spheres.
- High-level API:

```js
this.load.gltf('hero', 'models/hero.glb');

this.lights3d.preset('moody');

this.hero = this.add3D.gltf('hero', {
    x: 0,
    y: 0,
    z: 0,
    scale: 0.01,
    animation: 0,
    material: 'unlit'
});

this.cameras3d.main.follow(this.hero, {
    offset: [ 0, 2, 6 ],
    lookAtOffset: [ 0, 1, 0 ]
});
```

## Games with a strong fit

### Exploration horror

A natural fit because the genre can lean on controlled cameras, compact
scenes, fog, object interaction and animated glTF characters.

Why it fits:

- glTF characters with skinning and animations.
- Unlit or softly lit textures.
- Per-camera fog to hide distance and build atmosphere.
- Fixed, follow or orbit cameras depending on the scene.
- Levels built from simple geometry, rooms, corridors and static props.
- Picking for doors, keys, notes and prop inspection.

Possible examples:

- Exploration horror with a fixed or semi-fixed camera.
- Maze-like corridors with animated enemies.
- Narrative game with stylized characters and dark backgrounds.
- "Haunted museum" style demo with doors, keys and simple enemies.

Risks:

- No dynamic shadows yet.
- No spot lights, which are useful for real flashlights.
- 3D collision / navigation still has to live in gameplay code or in a later
  layer.

### First-person dungeon crawler

Very viable if we use a first-person camera or grid-based movement.

Why it fits:

- World built from cubes, planes or modular glTF assets.
- `firstPerson` camera or fixed per-cell camera.
- Stylized textures and lit/unlit materials.
- Fog and point lights for torches or visual cues.
- Enemy or prop animations via glTF.

Possible examples:

- Grid-based dungeon crawler.
- Dungeon RPG with turn-based combat.
- Maze with traps, keys and billboard or simple-mesh enemies.
- Exploration adventure with compact maps.

Risks:

- No integrated 3D collision system.
- No complex animation blending beyond `AnimationMixer3D`.

### Stylized 3D arcade

A great fit for small scenes, simple objects and a controlled camera.

Why it fits:

- Cubes and planes are cheap.
- glTF lets you import ships, cars, enemies and props.
- Point lights and fog are enough for a clear visual direction.
- `renderer.stats` helps keep an eye on draw calls.
- Raycast lets you select, shoot or interact in simple ways.

Possible examples:

- On-rails shooter.
- Compact arena shooter.
- Tank game.
- Mini kart-style racing.
- 3D space shooter with a fixed camera.

Risks:

- No dedicated 3D particles yet.
- No real instancing yet for huge numbers of identical enemies.
- No dedicated 3D post-processing.

### 2.5D platformers / simple 3D

Viable if the scope is contained and the game does not need advanced 3D
physics.

Why it fits:

- Side-on, follow or controlled isometric cameras.
- Rigged characters in glTF.
- Stylized levels with simple lighting.
- Planes and cubes for fast prototyping.

Possible examples:

- 2.5D platformer on a fixed rail.
- 3D runner.
- Puzzle game with blocks.
- Isometric adventure.

Risks:

- The main pending work would be physics / collisions / grounding.
- Without shadows, jumps may need visual aids: blob shadow, fake decals or
  transparent planes.

### Visual novels and adventures with 3D characters

A great fit when 3D is used for characters, props and compact scenes.

Why it fits:

- Animated glTF models.
- Unlit material to keep an authored look.
- Simple cameras and lighting.
- Small scenes with few entities.
- Picking for conversations, inspectable objects and branching paths.

Possible examples:

- Visual novel with 3D characters.
- Point-and-click adventure with 3D rooms.
- Dialogues with basic acting, idle loops and pose changes.
- "Character viewer" or episodic narrative game.

Risks:

- No blend trees or facial system.
- Materials are simple: it is best to bake the look into the texture.

## Games possible with care

### Compact 3D RPG

Viable for small maps, simple combat and a stylized look.

Good scope:

- Small towns or dungeons.
- Characters with few animations.
- Turn-based combat or a very simple action RPG.
- UI kept separate from the 3D renderer if needed.

What would be missing for a large RPG:

- Streaming / large-map management.
- Navigation systems.
- Official 3D collisions and triggers.
- More tooling for entities.

### Tactics / isometric strategy

Viable if the board is small and the logic is grid-based.

Good scope:

- Chess-like or tactical RPG boards.
- Stylized units with short animations.
- Isometric or fixed perspective camera.
- Simple effects using geometry or flat sprites.
- Picking for selecting units and tiles.

Limitations:

- Many animated units can require optimisation.
- No per-triangle or per-tile raycast yet for complex boards.

### Small simulators

Viable for toy-like experiences or visual prototypes.

Examples:

- Interactive dioramas.
- Stylized room editor.
- Small shop simulator.
- Vehicle garage / showroom.

Limitations:

- No real PBR, reflections, shadows or complex materials.
- It is best to commit to a stylized art direction rather than a realistic
  one.

## Games we should not promise yet

### Open-world 3D

Not a good target right now. We are missing streaming, LODs, terrain
management, instancing, navigation and more advanced scene tooling.

### Modern FPS

We can ship a compact or on-rails shooter, but we should not promise a modern
FPS. We are missing shadows, integrated 3D collision, decals, 3D particles,
advanced animation, weapons with complex rigs and post-processing.

### Realistic 3D game

The renderer is intentionally minimal and diffuse-only. There is no full PBR,
normal maps, specular, image-based lighting, shadows or modern
post-processing.

### Massive simulation

Many skinned characters, hundreds of dynamic props or huge scenes require
instancing, batching, LODs and streaming systems that do not exist yet.

## Positioning guide

The correct promise is not "Phaser now competes with Unity or Unreal". The
correct promise is:

> Phaser can ship stylized, web-first 3D games that are easy to distribute,
> using Phaser ergonomics and standard glTF assets.

This opens a very concrete space:

- Compact 3D games.
- Stylized animated characters.
- Controlled scenes.
- Fixed, follow, orbit or simple first-person cameras.
- Baked textures when the material needs more visual detail.
- Arcade, narrative, tactical or exploration gameplay.

## Production recommendations

To produce games with what we have today:

- Use glTF for characters, props and modular scenes.
- Bake lighting, soft shadows and visual detail into `baseColorTexture` when
  the look calls for it.
- Prefer `material: 'unlit'` for characters with painted lighting.
- Use `lights3d.preset('moody')` or `studio` as a starting point.
- Keep scenes compact and draw calls low.
- Design controlled cameras: fixed, simple follow, on-rails, isometric or
  small-map first person.
- Fake shadows with transparent planes or textures rather than shadow maps.
- Implement gameplay collisions with simple shapes on the game side.

## High-impact next unlocks

If we want to widen the kinds of games that are possible, these features
would add a lot of value:

- Basic 3D collision: AABB, sphere, ray vs simple mesh.
- 3D billboards / sprites for enemies, particles and diegetic UI.
- Instancing or batching for many identical props.
- Built-in fake shadows: blob shadow / simple projected decal.
- glTF scene import with helpers to find nodes by name.
- Additional materials: simple emissive, better-documented alpha blend,
  normal maps if we decide to expand the material model.

## Conclusion

With the current state we can already build real 3D games as long as they
embrace a stylized direction and a controlled scope. The best candidates are
exploration horror, dungeon crawlers, compact 3D arcade, visual novels with
3D characters and 2.5D platformers. The renderer is not yet ready for modern
3D games, open worlds or massive simulation, but it does have a clear and
marketable identity: minimal 3D for the web with Phaser ergonomics.
