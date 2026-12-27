#!/usr/bin/env node
/**
 * GUARDIÁN DEL GOBERNADOR DE DENSIDAD (auditoría 2026-07-29).
 *
 * El gobernador calla voces EN EL TRIGGER (densidadPermiteVoz), así que ni los clips ni
 * los volúmenes de los snapshots reflejan sus decisiones — un detector de eval:patologias
 * NO puede vigilarlo. Este guardián lo ejercita directamente: carga el gobernador REAL,
 * el traductor de secciones REAL y el plan de capas REAL en un sandbox, y comprueba los
 * modos de fallo que la auditoría encontró el mismo día de su estreno:
 *
 *   1. La dramaturgia por sección estaba MUERTA (getAutoComposerSectionKey() sin
 *      argumento → siempre "loop" → presupuesto plano 3).
 *   2. PRIORIDAD sin `melody` → el hook urbano callaba en el drop.
 *   3. El spotlight del plan de capas rotaba fuera (contradiciendo al plan).
 *   4. bass_synth no casaba con ^bass$ y el bajo electrónico entraba en los turnos.
 *   5. Las voces a volumen 0 / muteadas gastaban plaza.
 *
 * Sale != 0 si algo regresa. Corre en milisegundos: está en `npm run check`.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

function montarEntorno({ fase, genero, pistas, canales, notasVacias }) {
  const sandbox = { console: { log: () => {}, warn: () => {}, error: () => {} } };
  sandbox.window = sandbox;
  sandbox.STEPS = 16;
  sandbox.DEBUG_LOGGING = false;
  sandbox.state = {
    autoComposerEnabled: true,
    autoComposerGenre: genero,
    autoComposerMacroPhase: fase,
    channels: canales || {},
    muted: new Set(),
  };
  sandbox.arrangementState = { tracks: pistas.map((id) => ({ id })) };
  sandbox.midiClips = {};
  pistas.forEach((id) => {
    sandbox.midiClips['clip-' + id] = {
      notes: (notasVacias && notasVacias.includes(id)) ? [] : [{ startStep: 0 }],
    };
  });
  sandbox.getActiveArrangementClipForTrack = (trackId) => ({ midiClipId: 'clip-' + trackId, muted: false });
  vm.createContext(sandbox);
  // Los archivos REALES: si alguien cambia el vocabulario del traductor, la tabla del
  // gobernador o el spotlight del plan, este guardián lo ve — un mock lo taparía.
  for (const relativo of [
    'src/autocomposer/autocomposer-song-plan-helpers.js',
    'src/autodj/section-layer-plans-data.js',
    'src/autodj/section-layer-plans-data-2.js',
    'src/autodj/section-layer-plan.js',
    'src/autocomposer/gobernador-de-densidad.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, relativo), 'utf8'), sandbox, { filename: relativo });
  }
  return sandbox;
}

function vocesPermitidas(entorno, pistas, pasoAbsoluto) {
  return pistas.filter((id) => entorno.densidadPermiteVoz(id, pasoAbsoluto));
}

function sonoEnTodosLosCompases(entorno, trackId, compases) {
  for (let compas = 0; compas < compases; compas += 1) {
    if (!entorno.densidadPermiteVoz(trackId, compas * 16)) return false;
  }
  return true;
}

let fallos = 0;
function esperar(nombre, condicion, detalle) {
  if (condicion) {
    console.log('  ✓ ' + nombre);
  } else {
    console.error('  ✗ ' + nombre + (detalle ? ' — ' + detalle : ''));
    fallos += 1;
  }
}

// 1) Presupuesto por sección VIVO: el clímax ABRE (4) y el resto se queda en el suelo
//    validado de oído (3). El valle valió 2 durante unas horas y fue una REGRESIÓN: siete
//    géneros perdieron una voz en intro/break y el usuario lo oyó en dark ("ayer muy bien,
//    hoy peor"). Si alguien vuelve a bajar el valle, esto lo caza — y hace falta una sesión
//    de escucha, no un razonamiento: el oído aprobó el techo plano de 3.
{
  //    EL CUPO CUENTA VOCES QUE SE TURNAN (2026-08-30). Desde que el colchón no entra en el
  //    reparto —un pad troceado por turnos ni sostiene ni deja sitio— pad y synth_pad pasan
  //    siempre, así que la cuenta se hace sobre las demás. El techo plano de 3 (y el 4 del
  //    clímax) sigue siendo el mismo número aprobado de oído para las voces con figura.
  const colchones = ['pad', 'synth_pad'];
  const pistas = ['melody', 'chords', 'arp', ...colchones];
  for (const [fase, esperado] of [['peak', 4], ['intro', 3], ['groove', 3], ['final', 4]]) {
    const entorno = montarEntorno({ fase, genero: 'techno', pistas });
    const voces = vocesPermitidas(entorno, pistas, 0);
    const conFigura = voces.filter((v) => !colchones.includes(v));
    esperar(
      `presupuesto en ${fase} = ${esperado} voces con figura`,
      conFigura.length === Math.min(esperado, pistas.length - colchones.length),
      `salieron ${conFigura.length} (${conFigura.join(',')}) — ¿la fase llega traducida y la tabla habla verse/build/drop/break/loop?`
    );
    esperar(
      `el colchón no se turna en ${fase} (sostiene o no está, pero no a trozos)`,
      colchones.every((c) => voces.includes(c)),
      `permitidas: ${voces.join(',')}`
    );
  }
}

// 2) El spotlight de la sección suena SIEMPRE (trap/peak → melody, según el plan REAL).
{
  const pistas = ['melody', 'chords', 'arp', 'pad', 'synth_pad', 'keys'];
  const entorno = montarEntorno({ fase: 'peak', genero: 'trap', pistas });
  const protagonista = entorno.sectionLayerPlanSpotlight('trap', 'peak');
  esperar("el plan de capas declara spotlight 'melody' en el peak de trap", protagonista === 'melody',
    `devolvió ${JSON.stringify(protagonista)}`);
  esperar('el spotlight (hook) suena en los 24 compases del clímax',
    sonoEnTodosLosCompases(entorno, 'melody', 24),
    'melody rotó fuera del presupuesto — el gobernador contradice al plan de capas');
}

// 3) `melody` es prioritaria también SIN spotlight (géneros urbanos fuera del plan).
{
  const pistas = ['melody', 'arp', 'pad', 'synth_pad'];
  const entorno = montarEntorno({ fase: 'groove', genero: 'raggamuffin', pistas });
  esperar('melody nunca calla por turnos frente a arp/pad',
    sonoEnTodosLosCompases(entorno, 'melody', 24),
    'melody sigue la última en PRIORIDAD');
}

// 4) El bajo electrónico (bass_synth) no se gobierna jamás.
{
  const pistas = ['bass_synth', 'melody', 'chords', 'arp', 'pad', 'keys'];
  const entorno = montarEntorno({ fase: 'intro', genero: 'techno', pistas });
  esperar('bass_synth fuera del gobernador (el suelo no calla)',
    sonoEnTodosLosCompases(entorno, 'bass_synth', 12),
    'el ancla de NUNCA_GOBERNADAS no cubre bass_synth');
}

// 5) Una voz a volumen 0 (orquestación de sección) no gasta plaza.
{
  const pistas = ['lead', 'chords', 'keys', 'pad', 'arp'];
  const entorno = montarEntorno({ fase: 'groove', genero: 'rock', pistas, canales: { keys: { volume: 0 } } });
  const audibles = vocesPermitidas(entorno, pistas, 0).filter((v) => v !== 'keys');
  // 3 con figura + el colchón, que ya no gasta plaza (ver el bloque 1).
  esperar('con keys a volumen 0 siguen sonando 3 voces audibles con figura',
    audibles.filter((v) => v !== 'pad' && v !== 'synth_pad').length === 3,
    `permitidas audibles: ${audibles.join(',') || '(ninguna)'}`);
}

// 6) LA ELECCIÓN SIGUE EL ARCO (2026-07-30). Medido con eval:dramaturgia, el reparto por
//    reloj ciego rompía la correlación densidad↔fase justo en los géneros donde el material
//    YA respiraba (blues +0,34→−0,22 al pasar por el gobernador, y otros cuatro de banda).
//    Ahora en las fases extremas manda la densidad: en el valle se queda la voz ESCASA y en
//    el clímax la DENSA, sin rotar — un valle tiene que sonar a valle durante todo el valle.
{
  // `arp` en el sitio del pad (2026-08-30): desde que el colchón no se turna, un escenario
  // con pad tiene 3 candidatas gobernadas y cupo 3 — caben todas y no habría nada que
  // repartir, así que el caso dejaba de medir la rotación en vez de vigilarla. Con cuatro
  // voces que SÍ se turnan el contrato de siempre se comprueba igual de fuerte.
  const pistas = ['lead', 'chords', 'strings', 'arp'];
  const notasPorPista = { lead: 2, chords: 4, strings: 9, arp: 12 };
  const montarConDensidades = (fase) => {
    const entorno = montarEntorno({ fase, genero: 'blues', pistas });
    for (const [id, cuantas] of Object.entries(notasPorPista)) {
      entorno.midiClips['clip-' + id] = { notes: Array.from({ length: cuantas }, (_, i) => ({ startStep: i })) };
    }
    entorno.getActiveArrangementClipForTrack = (trackId) => ({ midiClipId: 'clip-' + trackId, muted: false, startBar: 0 });
    return entorno;
  };
  const densidadDe = (entorno, compas) => pistas
    .filter((p) => entorno.densidadPermiteVoz(p, compas * 16))
    .reduce((suma, p) => suma + notasPorPista[p], 0);

  const enValle = montarConDensidades('intro');
  const valleFrases = [0, 4, 8].map((c) => densidadDe(enValle, c));
  esperar('en el VALLE se queda la voz escasa, y se queda TODO el valle (sin oscilar)',
    valleFrases.every((d) => d === valleFrases[0]) && valleFrases[0] === 15,
    `densidades por frase: ${valleFrases.join('/')} (se esperaba 15/15/15: lead+chords+strings)`);

  const enNeutro = montarConDensidades('groove');
  const neutroFrases = [0, 4, 8].map((c) => densidadDe(enNeutro, c));
  esperar('en la sección NEUTRA la rotación sigue viva (el reparto aprobado de oído)',
    new Set(neutroFrases).size > 1,
    `densidades por frase: ${neutroFrases.join('/')} — si no varían, se perdió la rotación`);

  // Con más candidatas que presupuesto en el clímax, entran las densas.
  const pistasClimax = ['lead', 'chords', 'strings', 'pad', 'keys', 'winds'];
  const notasClimax = { lead: 2, chords: 3, strings: 10, pad: 11, keys: 1, winds: 12 };
  const entornoClimax = montarEntorno({ fase: 'peak', genero: 'blues', pistas: pistasClimax });
  for (const [id, cuantas] of Object.entries(notasClimax)) {
    entornoClimax.midiClips['clip-' + id] = { notes: Array.from({ length: cuantas }, (_, i) => ({ startStep: i })) };
  }
  entornoClimax.getActiveArrangementClipForTrack = (trackId) => ({ midiClipId: 'clip-' + trackId, muted: false, startBar: 0 });
  const enClimax = pistasClimax.filter((p) => entornoClimax.densidadPermiteVoz(p, 0));
  const densasQueEntran = enClimax.filter((p) => notasClimax[p] >= 10).length;
  esperar('en el CLÍMAX entran las voces densas (no las que toque el reloj)',
    densasQueEntran >= 2, `entraron ${enClimax.join('+')} — densas dentro: ${densasQueEntran}`);
}

// 7) Orquesta: una voz más que la banda (drop = 5), que es su lenguaje — no barra libre.
{
  const pistas = ['lead', 'strings', 'brass', 'winds', 'keys', 'flute'];
  const entorno = montarEntorno({ fase: 'peak', genero: 'classical', pistas });
  const voces = vocesPermitidas(entorno, pistas, 0);
  esperar('orquesta en el clímax = 5 voces', voces.length === 5, `salieron ${voces.length}`);
}

if (fallos) {
  console.error(`\n✗ Gobernador de densidad: ${fallos} regresión(es).`);
  process.exit(1);
}
console.log('✓ Gobernador de densidad sano (presupuesto por sección, spotlight, prioridades y exenciones).');
