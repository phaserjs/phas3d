//  Game ideas you can ship today with the Phaser WEBGL3D renderer.
//
//  This is the English-facing version of `docs/WEBGL3D_GAME_OPPORTUNITIES.md`,
//  shaped as data so the Home page can render it as a gallery without
//  duplicating prose. Each entry maps a genre to the engine features that
//  carry it, the kind of games that fit, and the limits a maker should
//  know up front.
//
//  Tiers:
//   - `strong`   : natural fit; the engine already has every primitive needed.
//   - `careful`  : viable with deliberate scope and art direction.
//   - `notYet`   : out of scope today (called out so we do not over-promise).

export const GAME_TIERS = [
    { id: 'strong',  label: 'Strong fit',          blurb: 'Genres the engine handles natively. Ship today, no engine work needed.' },
    { id: 'careful', label: 'Possible with care',  blurb: 'Doable if you commit to a tight scope and a stylized direction.' },
    { id: 'notYet',  label: 'Not yet',             blurb: 'Things to avoid promising right now — the renderer is intentionally minimal.' }
];

export const GAME_IDEAS = [
    //  ───────── Strong fit ─────────
    {
        id: 'exploration-horror',
        tier: 'strong',
        title: 'Exploration horror',
        pitch: 'Fixed or follow cameras, foggy interiors, glTF characters and prop pickups.',
        leans_on: [
            'glTF skinned characters with idle / scare animations',
            'Per-camera linear fog hides distance and sets mood',
            'Material#emissive on screens, eyes, signs',
            'Pointer raycast for doors, keys, notes, inspectables'
        ],
        examples: [
            'Survival horror with cinematic fixed cameras',
            'Maze-like corridors with patrolling enemies',
            'Narrative ghost-house where every prop is interactive',
            '“Haunted museum” demo with locked doors and keys'
        ],
        watch_out: [
            'No real-time shadows yet — fake them with blob shadows or baked textures',
            'No spotlight type, so a literal flashlight cone needs creative compositing',
            'Movement collisions live in gameplay code (or via rapier3d later)'
        ]
    },
    {
        id: 'dungeon-crawler',
        tier: 'strong',
        title: 'First-person dungeon crawler',
        pitch: 'Grid-based or step-based exploration with cube/plane geometry and stylized textures.',
        leans_on: [
            'firstPerson camera helper + WASD / cell-step controls',
            'Cubes + planes for the level, glTF for enemies and props',
            'Point lights as torches, fog for the unseen distance',
            'Animation clips for enemy idles, attacks and hits'
        ],
        examples: [
            'Wizardry-style turn-based dungeon RPG',
            'Real-time blob-style crawler with line-of-sight reveal',
            'Trap-laden labyrinth with keys and billboard enemies',
            'Compact roguelite dungeon with floor variants'
        ],
        watch_out: [
            'No built-in 3D collisions; gameplay must drive cell logic',
            'Animation blending is single-clip; long combos need pre-baked sequences'
        ]
    },
    {
        id: 'stylized-arcade',
        tier: 'strong',
        title: 'Stylized 3D arcade',
        pitch: 'Small scenes, simple objects, controlled camera. Hits the engine\'s sweet spot.',
        leans_on: [
            'Cubes and planes are cheap, easy to instance by hand',
            'glTF for ships, cars, enemies and pickups',
            'Point lights + fog for clear visual direction',
            'Pointer raycast for clicks, lock-on, hitscan',
            'renderer.stats keeps draw calls observable'
        ],
        examples: [
            'On-rails shooter (Star Fox style)',
            'Compact arena shooter with waves',
            'Top-down tank battler',
            'Mini kart racer on a closed loop',
            'Asteroid-style space arcade with fixed camera'
        ],
        watch_out: [
            'No dedicated 3D particle system yet — improvise with billboards',
            'No GPU instancing; treat enemy counts as 2D budgets',
            'No 3D post-processing pipeline'
        ]
    },
    {
        id: 'platformer-25d',
        tier: 'strong',
        title: '2.5D / simple 3D platformer',
        pitch: 'Side-scrolling or isometric platformer with rigged characters and stylized scenery.',
        leans_on: [
            'Side / follow / isometric camera options',
            'glTF skinned characters for hero and enemies',
            'Plane + cube primitives for fast greybox levels',
            'add3D.blobShadow gives jumps a readable ground anchor'
        ],
        examples: [
            '2.5D platformer on a fixed lane',
            '3D endless runner with auto-spawn lanes',
            'Block-puzzle adventure',
            'Isometric hack-and-slash room crawler'
        ],
        watch_out: [
            'Collision and grounding must be implemented per-game',
            'No real shadows; lean on blob shadows + baked detail'
        ]
    },
    {
        id: 'visual-novel',
        tier: 'strong',
        title: 'Visual novels with 3D characters',
        pitch: 'Author-style narrative with 3D characters, props and small rooms.',
        leans_on: [
            'glTF rigged characters with idle and reactive clips',
            'Material “unlit” keeps painted look consistent across scenes',
            'Pointer raycast for dialogue choices and inspectables',
            'AnimationMixer3D crossfades between idle / pose loops'
        ],
        examples: [
            'Visual novel with 3D character models',
            'Point-and-click adventure with 3D rooms',
            '“Character viewer” showcase with picked outfits',
            'Episodic narrative game with stylised 3D acting'
        ],
        watch_out: [
            'No facial blendshapes / morph targets yet',
            'Bake the look into baseColor when materials need extra detail'
        ]
    },

    //  ───────── Possible with care ─────────
    {
        id: 'rpg-compact',
        tier: 'careful',
        title: 'Compact 3D RPG',
        pitch: 'Small towns and dungeons, simple combat, stylized art direction.',
        leans_on: [
            'glTF assets for hero, NPCs and enemies',
            'Light presets give every map a distinct mood',
            'Camera follow / orbit lets you switch between exploration and combat'
        ],
        examples: [
            'Turn-based RPG with handcrafted maps',
            'Action RPG with a small handful of biomes',
            'Linear story-driven JRPG-style adventure'
        ],
        watch_out: [
            'No streaming or LODs — treat the world as a series of small scenes',
            'Navigation and AI live entirely in gameplay code',
            'Inventory / quest UI sits in the 2D layer Phaser already ships'
        ]
    },
    {
        id: 'tactics',
        tier: 'careful',
        title: 'Isometric tactics',
        pitch: 'Grid-based strategy with stylised units on a small board.',
        leans_on: [
            'Isometric / fixed perspective camera',
            'Cube + plane greybox boards, glTF units for show',
            'Pointer raycast for tile selection, line-of-sight checks',
            'Short looping animations per unit (idle / attack / hit)'
        ],
        examples: [
            'XCOM-style turn-based skirmish',
            'Chess-like tactical puzzler',
            'Tower-defence with 3D units on a 2D grid'
        ],
        watch_out: [
            'Many simultaneously animated units may need pooling tricks',
            'Ray vs triangle is not built-in; use bounding spheres + tile coords'
        ]
    },
    {
        id: 'sandbox-toys',
        tier: 'careful',
        title: 'Sandbox toys / dioramas',
        pitch: 'Toy-like experiences and prototypes leaning on stylized art.',
        leans_on: [
            'Self-contained scenes, no streaming required',
            'Texture transforms + emissive can drive readable interactions',
            'Friendly camera helpers (orbit, fixed) keep authoring quick'
        ],
        examples: [
            'Interactive diorama or “snow-globe”',
            'Stylised room editor / decorator',
            'Tiny shop or showroom simulation',
            'Vehicle showroom with paint swatches'
        ],
        watch_out: [
            'No PBR, real reflections or full shadow stack',
            'Lean into a stylised look; avoid promising photorealism'
        ]
    },

    //  ───────── Not yet ─────────
    {
        id: 'open-world',
        tier: 'notYet',
        title: 'Open-world 3D',
        pitch: 'Streaming, LODs, terrain, instancing and AI navigation are not in the box.'
    },
    {
        id: 'modern-fps',
        tier: 'notYet',
        title: 'Modern FPS',
        pitch: 'Compact / on-rails shooters work. A modern FPS would need shadows, decals, particles, advanced rigs and post-processing.'
    },
    {
        id: 'realistic-3d',
        tier: 'notYet',
        title: 'Photorealistic 3D',
        pitch: 'The renderer is diffuse-only by design — no full PBR, IBL, real-time shadows or post-processing.'
    },
    {
        id: 'massive-sim',
        tier: 'notYet',
        title: 'Massive simulation',
        pitch: 'Hundreds of skinned characters or dynamic props need instancing, batching and LODs that do not exist yet.'
    }
];

export const GAME_IDEAS_BY_TIER = GAME_IDEAS.reduce((acc, idea) => {
    (acc[idea.tier] || (acc[idea.tier] = [])).push(idea);
    return acc;
}, {});
