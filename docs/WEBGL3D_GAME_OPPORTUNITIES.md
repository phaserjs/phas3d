# WEBGL3D: juegos que ya podemos desarrollar

Este documento resume qué tipos de juegos son realistas con el estado actual
del renderer `WEBGL3D`, la API 3D y el cargador glTF. No es una lista de deseos:
parte de lo que ya existe en el código hoy.

## Base disponible hoy

Tenemos una base suficiente para juegos 3D pequeños o medianos con estética
estilizada y scope controlado:

- Renderer `Phaser.WEBGL3D` sobre WebGL2.
- Cámara 3D con perspectiva, `lookAt`, fog, frustum culling y helpers
  `fixed`, `follow`, `orbit`, `firstPerson`.
- Scene graph con `Object3D`, hijos, pivotes, transforms y `lookAt` para
  orientar entidades hacia objetivos.
- Primitivas `cube` y `plane`.
- Materiales `lit` / `unlit`, texturas, vertex colors, transparencia y alpha
  test.
- Controles visuales opcionales: `vertexSnap` y `affineUV`.
- Iluminación ambiente, direccional, hasta cuatro point lights y presets
  `studio`, `moody`, `none`.
- Loader glTF 2.0 para `.glb` y `.gltf`, con jerarquía de nodos, texturas,
  samplers, animaciones TRS y skinning.
- `AnimationMixer3D` con `play`, `stop`, `crossFade` y auto-update.
- Picking por raycast coarse contra bounding spheres.
- API de alto nivel:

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

## Juegos con encaje fuerte

### Horror de exploración

Es un encaje natural porque el género puede apoyarse en cámaras controladas,
escenas compactas, niebla, interacción con objetos y personajes glTF animados.

Por qué encaja:

- Personajes glTF con skinning y animaciones.
- Texturas unlit o lit suave.
- Fog por cámara para ocultar distancia y crear atmósfera.
- Cámaras fijas, follow u orbit según escena.
- Escenarios con geometría simple, habitaciones, pasillos y objetos estáticos.
- Picking para puertas, llaves, notas e inspección de props.

Ejemplos posibles:

- Horror de exploración con cámara fija o semi-fija.
- Pasillos laberínticos con enemigos animados.
- Juego narrativo con personajes estilizados y fondos oscuros.
- Demo tipo “museo embrujado” con puertas, llaves y enemigos sencillos.

Riesgos:

- No hay sombras dinámicas todavía.
- No hay luces spot, útil para linternas reales.
- La colisión / navegación 3D todavía debe vivir en gameplay code o en una
  capa posterior.

### Dungeon crawler en primera persona

Muy viable si usamos cámara en primera persona o movimiento por celdas.

Por qué encaja:

- Mundo construido con cubos, planos o glTF modulares.
- Cámara `firstPerson` o cámara fija por celda.
- Texturas estilizadas y materiales lit/unlit.
- Fog y point lights para antorchas o señales visuales.
- Animaciones de enemigos o props vía glTF.

Ejemplos posibles:

- Dungeon crawler grid-based.
- RPG de mazmorras con combate por turnos.
- Laberinto con trampas, llaves y enemigos billboard o mesh simple.
- Aventura de exploración con mapas compactos.

Riesgos:

- No hay sistema de colisión 3D integrado.
- No hay blending complejo de animación más allá de `AnimationMixer3D`.

### Arcade 3D estilizado

Encaja bien con escenas pequeñas, objetos simples y cámara controlada.

Por qué encaja:

- Cubos y planos son baratos.
- glTF permite importar naves, coches, enemigos y props.
- Los point lights y fog bastan para una dirección visual clara.
- `renderer.stats` ayuda a controlar draw calls.
- Raycast permite seleccionar, disparar o interactuar de forma simple.

Ejemplos posibles:

- Shooter on-rails.
- Arena shooter compacto.
- Juego de tanques.
- Mini carreras tipo kart.
- Space shooter 3D con cámara fija.

Riesgos:

- Sin partículas 3D dedicadas aún.
- Sin instancing real todavía para muchísimos enemigos iguales.
- Sin postprocesado 3D propio.

### Plataformas 2.5D / 3D simple

Viable si el scope es contenido y el juego no necesita físicas 3D avanzadas.

Por qué encaja:

- Cámara lateral, follow u isométrica controlada.
- Personajes rigged en glTF.
- Escenarios estilizados con iluminación simple.
- Planos y cubos para prototipos rápidos.

Ejemplos posibles:

- Plataformas 2.5D con carril fijo.
- Runner 3D.
- Juego de puzzles con bloques.
- Aventura isométrica.

Riesgos:

- El mayor trabajo pendiente sería física / colisiones / grounding.
- Sin sombras, los saltos pueden necesitar ayudas visuales: blob shadow,
  decals falsos o planos transparentes.

### Visual novels y aventuras con personajes 3D

Muy buen encaje si el 3D se usa para personajes, props y escenarios compactos.

Por qué encaja:

- Modelos glTF animados.
- Material unlit para mantener look de autor.
- Cámara y luz simples.
- Escenas pequeñas con pocas entidades.
- Picking para conversaciones, objetos inspeccionables y rutas.

Ejemplos posibles:

- Visual novel con personajes 3D.
- Aventura point-and-click con habitaciones 3D.
- Diálogos con acting básico, idle loops y cambios de pose.
- “Character viewer” o juego narrativo episódico.

Riesgos:

- No hay blend trees ni sistema facial.
- Los materiales son simples: conviene bakear el look en textura.

## Juegos posibles con cuidado

### RPG 3D compacto

Viable para mapas pequeños, combates simples y estética estilizada.

Buen scope:

- Ciudades o mazmorras pequeñas.
- Personajes con pocas animaciones.
- Combate por turnos o action RPG muy simple.
- UI separada fuera del renderer 3D si hace falta.

Lo que faltaría para un RPG grande:

- Streaming / gestión de mapas grandes.
- Sistemas de navegación.
- Colisiones y triggers 3D oficiales.
- Más tooling para entidades.

### Tactics / estrategia isométrica

Viable si el tablero es pequeño y la lógica es grid-based.

Buen scope:

- Tableros tipo ajedrez o tactical RPG.
- Unidades estilizadas con animaciones cortas.
- Cámara isométrica o perspectiva fija.
- Efectos simples con geometría o sprites planos.
- Picking para seleccionar unidades y casillas.

Limitaciones:

- Muchas unidades animadas pueden exigir optimización.
- Falta raycast por triángulo o casilla para tableros complejos.

### Simuladores pequeños

Viable para experiencias toy-like o prototipos visuales.

Ejemplos:

- Dioramas interactivos.
- Editor de habitaciones estilizadas.
- Simulador de tienda pequeño.
- Garaje / showroom de vehículos.

Limitaciones:

- Sin PBR real, reflejos, sombras ni materiales complejos.
- Conviene apostar por una dirección artística estilizada, no realista.

## Juegos que todavía no deberíamos prometer

### Mundo abierto 3D

No es buen objetivo ahora. Faltan streaming, LODs, gestión de terreno,
instancing, navegación y herramientas de escena más avanzadas.

### FPS moderno

Podemos hacer un shooter compacto u on-rails, pero no conviene prometer un FPS
moderno. Faltan sombras, colisión 3D integrada, decals, partículas 3D,
animación avanzada, armas con rigs complejos y postprocesado.

### Juego 3D realista

El renderer es intencionalmente mínimo y diffuse-only. No hay PBR completo,
normal maps, specular, image-based lighting, shadows ni postprocesado moderno.

### Simulación masiva

Muchos personajes skinned, cientos de props dinámicos o escenas enormes
requieren instancing, batching, LODs y sistemas de streaming que todavía no
existen.

## Guía de posicionamiento

La promesa correcta no es “Phaser ahora compite con Unity o Unreal”. La promesa
correcta es:

> Phaser puede crear juegos 3D estilizados, web-first y fáciles de distribuir,
> usando la ergonomía de Phaser y assets glTF estándar.

Esto abre un espacio muy concreto:

- Juegos 3D compactos.
- Personajes estilizados animados.
- Escenas controladas.
- Cámaras fijas, follow, orbit o first-person simple.
- Texturas bakeadas cuando el material necesite más detalle visual.
- Gameplay arcade, narrativo, táctico o de exploración.

## Recomendaciones de producción

Para producir juegos con lo que tenemos hoy:

- Usar glTF para personajes, props y escenas modulares.
- Bakear iluminación, sombras suaves y detalle visual en `baseColorTexture`
  cuando el look lo requiera.
- Preferir `material: 'unlit'` para personajes con iluminación pintada.
- Usar `lights3d.preset('moody')` o `studio` como punto de partida.
- Mantener escenas compactas y con draw calls bajos.
- Diseñar cámaras controladas: fija, follow simple, on-rails, isométrica o
  primera persona de mapa pequeño.
- Simular sombras con planos transparentes o texturas, no con shadow maps.
- Implementar colisiones de gameplay con shapes simples del lado del juego.

## Próximos desbloqueos de alto impacto

Si queremos ampliar el tipo de juegos posibles, estas features darían mucho
valor:

- Colisión básica 3D: AABB, sphere, ray vs mesh simple.
- Billboards / sprites 3D para enemigos, partículas y UI diegética.
- Instancing o batching para muchos props iguales.
- Sombras falsas integradas: blob shadow / projected decal simple.
- Import de escenas glTF con helpers para encontrar nodos por nombre.
- Materiales adicionales: emissive simple, alpha blend más documentado,
  normal map si se decide ampliar el modelo de materiales.

## Conclusión

Con el estado actual ya podemos construir juegos 3D reales si abrazan una
dirección estilizada y un scope controlado. Los mejores candidatos son horror
de exploración, dungeon crawlers, arcade 3D compacto, visual novels con
personajes 3D y plataformas 2.5D. El renderer todavía no está listo para juegos
3D modernos, mundos abiertos o simulación masiva, pero sí tiene una identidad
clara y comercializable: 3D mínimo para la web con ergonomía Phaser.
