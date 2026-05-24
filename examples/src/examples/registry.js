//  Central catalogue of every Phaser 3D Labs example. Adding a new scene is
//  a matter of writing the file under `src/examples/<id>.js`, exporting its
//  `Scene` class (plus optional `width` / `height` / `webgl3d` overrides),
//  and listing it here under the right group.

import HelloCubeScene from './hello-cube.js';
import PrimitivesScene from './primitives.js';
import StylizationScene from './stylization.js';

import CameraFixedScene from './camera-fixed.js';
import CameraFollowOrbitScene from './camera-follow-orbit.js';
import CameraFirstPersonScene from './camera-firstperson.js';

import MaterialLitVsUnlitScene from './material-lit-vs-unlit.js';
import EmissivePulseScene from './emissive-pulse.js';
import NormalMapsScene from './normal-maps.js';
import OcclusionMapScene from './occlusion-map.js';
import SpecularScene from './specular.js';
import AlphaModesScene from './alpha-modes.js';
import TextureTransformScene from './texture-transform.js';
import TexCoord1Scene from './texcoord1.js';

import LightsPunctualScene from './lights-punctual.js';
import LightPresetsScene from './light-presets.js';
import SpotLightsScene from './spot-lights.js';
import SpotFlashlightScene from './spot-flashlight.js';
import ColorSpaceScene from './color-space.js';

import SceneGraphOrbitsScene from './scene-graph-orbits.js';
import LookAtTrackerScene from './lookat-tracker.js';
import TweensScene from './tweens.js';

import GltfStaticScene from './gltf-static.js';
import GltfVertexColorsScene from './gltf-vertex-colors.js';
import GltfUnlitScene from './gltf-unlit.js';
import GltfAnimatedScene from './gltf-animated.js';
import GltfSkinnedScene from './gltf-skinned.js';

import PickingRaycastScene from './picking-raycast.js';
import BlobShadowsBillboardsScene from './blob-shadows-billboards.js';
import FindMeshScene from './find-mesh.js';

import MiniGameArenaScene from './mini-game-arena.js';
import StressTestScene from './stress-test.js';
import InstancedCubesScene from './instanced-cubes.js';
import HeroScene from './hero.js';

//  Lazy-loaded raw source for each example. Vite turns the `?raw` query
//  into a string export so we can hand the contents to Monaco without
//  shipping every example's source in the initial bundle. The map keys
//  match the import paths below (e.g. './hello-cube.js'); we resolve them
//  on demand from each registry entry's `loadSource()`.
const RAW_SOURCES = import.meta.glob('./*.js', {
    query: '?raw',
    import: 'default'
});

function makeSourceLoader (id)
{
    const path = `./${id}.js`;
    if (path === './registry.js') { return () => Promise.resolve(''); }
    const importer = RAW_SOURCES[path];
    if (!importer) { return () => Promise.resolve('//  source not found for ' + id); }
    return () => importer();
}

export const GROUPS = [
    { id: 'basics',     label: 'Basics',           blurb: 'Render type, primitives and stylized look knobs.' },
    { id: 'camera',     label: 'Cameras',          blurb: 'fixed, follow, orbit, first-person.' },
    { id: 'materials',  label: 'Materials',        blurb: 'lit vs unlit + emissive, normal, occlusion, specular, alpha, UV transform, TEXCOORD_1.' },
    { id: 'lighting',   label: 'Lighting',         blurb: 'ambient + directional + point lights, presets, colour space.' },
    { id: 'scene',      label: 'Scene Graph',      blurb: 'Object3D hierarchies and lookAt.' },
    { id: 'gltf',       label: 'glTF Loader',      blurb: 'Static, animated, skinned, vertex-coloured and unlit assets.' },
    { id: 'helpers',    label: 'Helpers',          blurb: 'Picking, blob shadows, billboards and node finders.' },
    { id: 'demos',      label: 'Demos',            blurb: 'Mini-games that combine several systems.' }
];

export const EXAMPLES = [
    //  Basics
    { id: 'hello-cube',                group: 'basics',    title: 'Hello Cube',                desc: 'Smallest viable WEBGL3D scene: one rotating cube.', Scene: HelloCubeScene },
    { id: 'primitives',                group: 'basics',    title: 'Primitives Garden',         desc: 'Cube + Plane combos, procedural textures, default lights.',  Scene: PrimitivesScene },
    { id: 'stylization',               group: 'basics',    title: 'Stylization Knobs',         desc: 'vertexSnap + affineUV side by side. Press [S] to toggle.', Scene: StylizationScene },

    //  Cameras
    { id: 'camera-fixed',              group: 'camera',    title: 'Fixed Camera',              desc: 'PerspectiveCamera anchored at a vantage point.', Scene: CameraFixedScene },
    { id: 'camera-follow-orbit',       group: 'camera',    title: 'Follow vs Orbit',           desc: 'Toggle camera.follow / camera.orbit at runtime.', Scene: CameraFollowOrbitScene },
    { id: 'camera-firstperson',        group: 'camera',    title: 'First-Person Walk',         desc: 'WASD + mouse drag through a procedural maze.',  Scene: CameraFirstPersonScene },

    //  Materials
    { id: 'material-lit-vs-unlit',     group: 'materials', title: 'Lit vs Unlit',              desc: 'Same texture rendered with both shader families.', Scene: MaterialLitVsUnlitScene },
    { id: 'emissive-pulse',            group: 'materials', title: 'Emissive Glow',             desc: 'Pulsing emissive intensity on a column of cubes.', Scene: EmissivePulseScene },
    { id: 'normal-maps',               group: 'materials', title: 'Normal Maps',               desc: 'Derivative-based TBN with a procedural dome map.', Scene: NormalMapsScene },
    { id: 'occlusion-map',             group: 'materials', title: 'Ambient Occlusion',         desc: 'Procedural AO multiplies the diffuse lobe.', Scene: OcclusionMapScene },
    { id: 'specular',                  group: 'materials', title: 'Specular Highlights',       desc: 'Blinn-Phong lobe with shininess sweep.', Scene: SpecularScene },
    { id: 'alpha-modes',               group: 'materials', title: 'Alpha Modes',               desc: 'Opaque / mask / blend rendered side by side.', Scene: AlphaModesScene },
    { id: 'texture-transform',         group: 'materials', title: 'Texture Transform',         desc: 'Animated offset + rotation (KHR_texture_transform).', Scene: TextureTransformScene },
    { id: 'texcoord1',                 group: 'materials', title: 'TEXCOORD_1',                desc: 'Cube with two UV channels; toggle Material#texCoord.', Scene: TexCoord1Scene },

    //  Lighting
    { id: 'lights-punctual',           group: 'lighting',  title: 'Punctual Lights',           desc: 'Ambient + directional + 4 orbiting point lights.', Scene: LightsPunctualScene },
    { id: 'spot-lights',               group: 'lighting',  title: 'Spot Lights',               desc: 'Three coloured cones sweep over crates (inner / outer angle).', Scene: SpotLightsScene },
    { id: 'spot-flashlight',           group: 'lighting',  title: 'First-Person Flashlight',   desc: 'Single SpotLight3D pinned to the camera transform.', Scene: SpotFlashlightScene },
    { id: 'light-presets',             group: 'lighting',  title: 'Light Presets',             desc: 'Cycle through lights3d.preset() configurations.', Scene: LightPresetsScene },
    { id: 'color-space',               group: 'lighting',  title: 'Colour Space',              desc: 'Linear vs sRGB pipeline (`webgl3d.colorSpace`).', Scene: ColorSpaceScene },

    //  Scene Graph
    { id: 'scene-graph-orbits',        group: 'scene',     title: 'Scene Graph Orbits',        desc: 'Parent/child hierarchy, world matrices.', Scene: SceneGraphOrbitsScene },
    { id: 'lookat-tracker',            group: 'scene',     title: 'lookAt Tracker',            desc: 'Object3D#lookAt with yaw-only and full-rotation modes.', Scene: LookAtTrackerScene },
    { id: 'tweens',                    group: 'scene',     title: 'Tweens on Object3D',        desc: 'Four recipes: sub-object, dot notation, material props, onUpdate.', Scene: TweensScene },

    //  glTF
    { id: 'gltf-static',               group: 'gltf',      title: 'glTF: Static (Helmet)',     desc: 'DamagedHelmet, downgrade list, frustum culling.', Scene: GltfStaticScene, badge: 'gltf' },
    { id: 'gltf-vertex-colors',        group: 'gltf',      title: 'glTF: Vertex Colours',      desc: 'COLOR_0 attribute drives Lambert shading.', Scene: GltfVertexColorsScene, badge: 'gltf' },
    { id: 'gltf-unlit',                group: 'gltf',      title: 'glTF: Unlit',               desc: 'KHR_materials_unlit routed through unlit_*.', Scene: GltfUnlitScene, badge: 'gltf' },
    { id: 'gltf-animated',             group: 'gltf',      title: 'glTF: Animated',            desc: 'BoxAnimated TRS animation via AnimationMixer3D.', Scene: GltfAnimatedScene, badge: 'gltf' },
    { id: 'gltf-skinned',              group: 'gltf',      title: 'glTF: Skinned (Fox)',       desc: 'Linear blend skinning + clip switcher.', Scene: GltfSkinnedScene, badge: 'gltf' },

    //  Helpers
    { id: 'picking-raycast',           group: 'helpers',   title: 'Picking & Raycast',         desc: 'add3D.raycastFromPointer with bounding-sphere hits.', Scene: PickingRaycastScene },
    { id: 'blob-shadows-billboards',   group: 'helpers',   title: 'Blob Shadows + Billboards', desc: 'add3D.blobShadow tracks targets, add3D.billboard always faces camera.', Scene: BlobShadowsBillboardsScene },
    { id: 'find-mesh',                 group: 'helpers',   title: 'Find Nodes & Meshes',       desc: 'findMesh / findNode helpers on a glTF root.', Scene: FindMeshScene, badge: 'gltf' },

    //  Demos
    { id: 'hero',                      group: 'demos',     title: 'Hero (Synthwave)',          desc: 'Synthwave skyline with a curated foreground PNG layered on top of the 3D canvas.', Scene: HeroScene, badge: 'demo' },
    { id: 'mini-game-arena',           group: 'demos',     title: 'Mini-Game: Arena',          desc: 'Tiny survival demo combining cameras, lighting and picking.', Scene: MiniGameArenaScene, badge: 'demo' },
    { id: 'stress-test',               group: 'demos',     title: 'Stress Test',               desc: 'Click to spawn cubes, [R] resets. One draw call per cube — see the CPU ceiling honestly.', Scene: StressTestScene, badge: 'perf' },
    { id: 'instanced-cubes',           group: 'demos',     title: 'GPU Instancing',            desc: 'Same physics sandbox, but every cube lives in a single InstancedMesh3D — drawCalls stays flat.', Scene: InstancedCubesScene, badge: 'perf' }
];

//  Attach a lazy `loadSource()` to every entry so `ExampleHost` can fetch
//  the raw file contents on demand without a hand-maintained map.
EXAMPLES.forEach((ex) => { ex.loadSource = makeSourceLoader(ex.id); });

export const EXAMPLES_BY_GROUP = EXAMPLES.reduce((acc, ex) => {
    (acc[ex.group] || (acc[ex.group] = [])).push(ex);
    return acc;
}, {});
