/**
 * GENRE TAXONOMY — fuente ÚNICA de familias de género.
 *
 * Antes la clasificación estaba duplicada e INCONSISTENTE:
 *  - isElectronicGenre (genre-track-instrument-map) = solo electrónica clásica.
 *  - electronicGenres (symbolic-composer) = + trap/hiphop/reggaeton/afrobeats/salsa/latin/world.
 * Resultado: unos módulos trataban trap/latin como electrónicos y otros no → arreglos partidos.
 *
 * Aquí se centraliza en DOS EJES (son cosas distintas, por eso diferían):
 *  - ELECTRONIC_FX_GENRES: reciben FX de sintetizador (sidechain/wobble/sub/plegado de lead).
 *    = la electrónica "de baile" pura (lo que isElectronicGenre devolvía históricamente).
 *  - ELECTRONIC_MELODY_GENRES: usan ElectronicMelodyGenerator (motivo synth) como melodía.
 *    = electronic + urban + latin/world (STOPGAP: hasta que tengan su generador idiomático).
 *
 * Y una FAMILIA cultural por género (electronic/urban/band/world) para que cada módulo
 * pregunte por el eje correcto en vez de inventarse su propia lista.
 *
 * Carga ANTES de genre-track-instrument-map.js y symbolic-composer.js (que la consumen).
 */
(function () {
  'use strict';

  const GENRE_FAMILY = {
    // electronic (synth dance)
    techno: 'electronic', house: 'electronic', deephouse: 'electronic', techhouse: 'electronic',
    trance: 'electronic', psytrance: 'electronic', goa: 'electronic', acid: 'electronic',
    minimal: 'electronic', hardtechno: 'electronic', industrial: 'electronic', gabber: 'electronic',
    hardcore: 'electronic', dark: 'electronic', edm: 'electronic', synthwave: 'electronic',
    drumandbass: 'electronic', dubstep: 'electronic', breakbeat: 'electronic',
    // urban (808/beats)
    trap: 'urban', hiphop: 'urban', drill: 'urban', reggaeton: 'urban', afrobeats: 'urban',
    // band (instrumentos reales tocados)
    rock: 'band', punk: 'band', metal: 'band', hardrock: 'band', funkrock: 'band', grunge: 'band',
    blues: 'band', jazz: 'band', pop: 'band', reggae: 'band', ska: 'band', funk: 'band', soul: 'band', gospel: 'band', country: 'band', rnb: 'band',
    salsa: 'band', latin: 'band', bossanova: 'band',
    // world / acústico / orquestal / étnico
    arabic: 'world', indian: 'world', nativeamerican: 'world', classical: 'world', orchestral: 'world',
    cinematic: 'world', newage: 'world', celtic: 'world', medieval: 'world', balkan: 'world', balkanbeats: 'world', asiandub: 'electronic', fusion: 'electronic', jungle: 'electronic', raggamuffin: 'band', gypsyswing: 'world', flamenco: 'world', acustico: 'band', world: 'world', ambient: 'world', lofi: 'world', chillout: 'world', ingravidez: 'world', sueno: 'world', orbita: 'electronic',
    // palimpsesto: contemplativo con sintes, pero SIN los FX de baile (sidechain/wobble
    // matarían el aire que su ley necesita para oírse a sí misma) → familia world.
    palimpsesto: 'world',
    // ASIA 🏯 (2026-11-09): virtual sobre world (en marcha el motor ve 'world'). Sin esta fila caía al defecto
    // 'electronic' y el selector del panel simplificado lo agrupaba en «🎛 Electrónica».
    asia: 'world',
    // DUB 🎚 (2026-12-14): virtual sobre reggae, banda como él.
    dub: 'band',
    mixed: 'electronic',
  };

  // EJE 1 — FX de sintetizador (sidechain/wobble/sub/plegado de registro del lead).
  // (membresía idéntica al isElectronicGenre histórico → comportamiento preservado.)
  const ELECTRONIC_FX_GENRES = new Set([
    'techno', 'house', 'trance', 'goa', 'psytrance', 'minimal', 'techhouse',
    'deephouse', 'acid', 'edm', 'drumandbass', 'breakbeat', 'dubstep',
    'hardtechno', 'industrial', 'gabber', 'hardcore', 'dark', 'synthwave',
    // JUNGLE (2026-10-11, revisión de electrónicos): su familia ya era 'electronic' (arriba) pero faltaba aquí, así
    // que caía al máster de banda, sin sidechain ni motivo electrónico — el hermano de drumandbass tratado como banda.
    // No había comentario que lo justificara: la lista copió el isElectronicGenre histórico, anterior a jungle.
    // Siempre electrónico desde el 2026-10-17 (knob inlineado: aceptado por silencio).
    'jungle',
    // Orbita hereda la maquinaria atmosferica de ingravidez, pero su identidad
    // viva es club espacial: kick/sub/sidechain y pulso de nave.
    'orbita',
    // FUSIÓN NO VA AQUÍ (regresión 08-26 "solo sintéticos, los violines ni se
    // escuchan"): este set también gobierna el synth-only del móvil honesto, el
    // bloqueo de carga de bancos reales y el reparto synth de capas — fusión es
    // HÍBRIDA y necesita sus bancos. Su dramaturgia de club (riser/buildup/sweep/
    // máster) se concede caso a caso en esos 4 consumidores (busca esClubFusion).
  ]);

  // EJE 2 — usan ElectronicMelodyGenerator (motivo synth) como melodía.
  // OJO, el comentario que había aquí decía "membresía idéntica a la lista de
  // symbolic-composer" y NO lo es: esta añade drill, trap, hiphop, reggaeton, afrobeats,
  // salsa, latin y world, y la de allí lleva escrito justo lo contrario para varios de ellos
  // ("salsa/latin→jazz; world→pentatónico; hiphop→jazz (boom-bap)…"). Como ESTA es la lista
  // viva (window.*) y aquella solo el fallback, la de allí no se aplica nunca.
  // Los urbanos y latinos están aquí como STOPGAP declarado, hasta que tengan generador
  // idiomático propio; `world` es inocuo porque la rama pentatónica gana antes en el routing.
  // No es cosmética: los dos auditores que leen esta tabla clasifican por ella, así que
  // creerse "idéntica" les hacía medir el generador equivocado. Si algún día se quita a
  // alguien de aquí, hay que comprobar a qué rama cae en symbolic-composer, no suponerlo.
  const ELECTRONIC_MELODY_GENRES = new Set([
    ...ELECTRONIC_FX_GENRES,
    'drill', 'trap', 'hiphop', 'reggaeton', 'afrobeats', 'salsa', 'latin', 'world',
    // fusion (2026-08-25): sus caras synth (big-beat/rave/darkpop) piden el motivo
    // electrónico, y sobre las de banco real (trumpet/violin/clavinet) el motivo corto
    // con hueco es idiomático — los metales de big beat tocan STABS, no líneas de jazz.
    'fusion',
    // palimpsesto (2026-08-06): sus voces SEGUNDAS hablan la lengua del motivo
    // (el lead lo reclama el corpus antes). ESTA es la lista viva — la de
    // symbolic-composer es solo el fallback si este módulo no cargó.
    'palimpsesto',
  ]);

  function familyOf(g) { return GENRE_FAMILY[String(g || '').toLowerCase()] || 'electronic'; }
  function isElectronicGenre(g) { return ELECTRONIC_FX_GENRES.has(String(g || '').toLowerCase()); }
  function usesElectronicMelody(g) { return ELECTRONIC_MELODY_GENRES.has(String(g || '').toLowerCase()); }
  function isBandGenreTax(g) { return familyOf(g) === 'band'; }
  function isUrbanGenre(g) { return familyOf(g) === 'urban'; }
  function isWorldGenre(g) { return familyOf(g) === 'world'; }

  const TAXONOMY = {
    GENRE_FAMILY, ELECTRONIC_FX_GENRES, ELECTRONIC_MELODY_GENRES,
    familyOf, isElectronicGenre, usesElectronicMelody, isBandGenreTax, isUrbanGenre, isWorldGenre,
  };
  window.GENRE_TAXONOMY = TAXONOMY;

  // Hooks que CONSUMEN otros módulos (single source):
  //  - symbolic-composer lee window.ELECTRONIC_MELODY_GENRES (array) → se unifica solo.
  //  - genre-track-instrument-map lee window.ELECTRONIC_FX_GENRES (Set) si existe.
  window.ELECTRONIC_MELODY_GENRES = [...ELECTRONIC_MELODY_GENRES];
  window.ELECTRONIC_FX_GENRES = ELECTRONIC_FX_GENRES;
  window.getGenreFamily = familyOf;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[GenreTaxonomy] cargado (familias + ejes electronic FX/melody)');
})();
