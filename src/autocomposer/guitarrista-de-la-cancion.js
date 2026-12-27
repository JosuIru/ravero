/**
 * EL GUITARRISTA DE LA CANCIÓN (2026-08-28) — "¿qué necesitamos para que la guitarra
 * suene como la de los guitarristas de referencia… las guitarras suenan muy pobres?"
 *
 * El método de la casa (las caras de fusión): la referencia genera una HIPÓTESIS
 * COMPOSITIVA, no una imitación — de cada guitarrista se toma el rasgo que lo define
 * y se convierte en parámetros que el motor ya sabe leer. Por canción, en los géneros
 * donde la guitarra es protagonista, se sortea UN modelo (determinista por songCounter)
 * y toda la cadena lo consulta:
 *
 *   · driveMul     → la cadena de ampli (trigger-one-shot, driveDeEstaPista)
 *   · killswitch   → el evento único (schedule-note): un compás de gate on/off en
 *                    semicorcheas sobre la guitarra — el interruptor de pastillas.
 *   · wah          → etiqueta para el lector de filtro ('ritmico' de «interruptor»,
 *                    'lento' de «fuzz-wah», null) — publicada; el consumidor fino llega después.
 *   · bendSemis / vibratoMul / velSuave → publicados para el pase de intérprete.
 *
 * Los modelos NO son imitación de canciones: son plumas. El mismo riff escrito por el
 * motor suena a fábrica con «interruptor» (seco, drive alto, interruptor), a lamento con
 * «lamento» (bend lento, sustain) o a salón con «dedos» (limpio, suave).
 *
 * NOMBRES (2026-11-09): los modelos se llamaban como los guitarristas de referencia; ahora
 * llevan el nombre de su rasgo (los artistas son solo referencia, nunca código).
 *
 * Knob: window.GUITARRISTA_CANCION = false (sin modelo → comportamiento previo).
 * Forzar en vivo: window.GUITARRISTA_FORZADO = 'fuzz-wah'.
 */
(function () {
  'use strict';

  // driveMul multiplica el drive de la tabla del género (1 = tal cual); el resto son
  // intenciones publicadas que los pases expresivos leen cuando les toque.
  const MODELOS = {
    interruptor: { driveMul: 1.25, killswitch: true,  wah: 'ritmico', bendSemis: 0, vibratoMul: 0.5, velSuave: null, sustainMul: 0.9, ringSec: 0.18 },  // la fábrica: riff seco + interruptor + wah rítmico
    'fuzz-wah': { driveMul: 1.35, killswitch: false, wah: 'lento',   bendSemis: 2, vibratoMul: 1.6, velSuave: null, sustainMul: 1.5, ringSec: 0.30 },  // fuzz caliente + wah que habla + bend ancho
    // banco: el solista (guitar_lead/lead) cambia de INSTRUMENTO, no solo de ampli. «dedos»
    // toca con los dedos: la acústica de acero de Shinyguitar (micro, 4 capas) tiene el tacto
    // que la Karoryfer eléctrica (púa) no tiene; el rasgueo sigue en la eléctrica limpia.
    dedos: { driveMul: 0.35, killswitch: false, wah: null,      bendSemis: 1, vibratoMul: 1.1, velSuave: 0.72, sustainMul: 1.3, ringSec: 0.30, banco: 'guitar-acoustic-steel' }, // limpio de dedos: poco drive, tacto suave
    lamento: { driveMul: 0.9,  killswitch: false, wah: null,      bendSemis: 2, vibratoMul: 1.3, velSuave: null, sustainMul: 2.0, ringSec: 0.45 },  // el lamento: bend lento y sustain
    peso: { driveMul: 1.4,  killswitch: false, wah: null,      bendSemis: 1, vibratoMul: 0.8, velSuave: null, sustainMul: 0.85, ringSec: 0.12 },  // el peso (palm-mute: NO ring): riff oscuro, vibrato justo
    boogie: { driveMul: 1.15, killswitch: false, wah: null,      bendSemis: 1, vibratoMul: 1.2, velSuave: null, sustainMul: 1.1, ringSec: 0.22 },  // el boogie: crunch con nervio
    mariposa: { driveMul: 0.6,  killswitch: false, wah: null,      bendSemis: 1, vibratoMul: 1.8, velSuave: 0.8, sustainMul: 1.6, ringSec: 0.35 },  // una nota que canta: el vibrato mariposa
  };

  // Pool por género: quién puede "tocar" cada estilo (el sorteo elige dentro).
  const POOL_POR_GENERO = [
    [/^(metal|hardrock|grunge)$/,  ['peso', 'interruptor', 'fuzz-wah']],
    [/^punk$/,                     ['boogie', 'interruptor']],
    [/^(rock)$/,                   ['boogie', 'lamento', 'fuzz-wah', 'dedos']],
    [/^funkrock$/,                 ['interruptor', 'fuzz-wah']],
    [/^blues$/,                    ['mariposa', 'fuzz-wah', 'dedos']],
    [/^country$/,                  ['dedos', 'boogie']],
  ];

  let cacheCancion = -1;
  let cacheModelo = null;

  function modelo() {
    if (window.GUITARRISTA_CANCION === false) return null;
    const forzado = String(window.GUITARRISTA_FORZADO || '');
    if (forzado && MODELOS[forzado]) return Object.assign({ nombre: forzado }, MODELOS[forzado]);
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    let pool = null;
    for (const [re, nombres] of POOL_POR_GENERO) { if (re.test(genero)) { pool = nombres; break; } }
    if (!pool) return null;
    const cancion = Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    if (cancion === cacheCancion && cacheModelo) return cacheModelo;
    const semilla = ((cancion + 13) * 2654435761) >>> 0;
    const nombre = pool[semilla % pool.length];
    cacheCancion = cancion;
    cacheModelo = Object.assign({ nombre }, MODELOS[nombre]);
    return cacheModelo;
  }

  // Bancos que algún guitarrista del pool del género puede pedir: para PRECARGARLOS con
  // el género (sync-genre-instruments). Sin caché el disparo cae al banco de siempre.
  function bancosDelPool(genero) {
    const g = String(genero || '').toLowerCase();
    const pool = (POOL_POR_GENERO.find(([re]) => re.test(g)) || [])[1] || [];
    return [...new Set(pool.map((n) => MODELOS[n] && MODELOS[n].banco).filter(Boolean))];
  }

  // LA ACÚSTICA DE «DEDOS» NO TIENE AMPLI QUE LA LEVANTE (2026-12-12, el usuario: «cuando cambias géneros… que entren
  // bien»; buscando por qué rock entraba a −20 LUFS en vez de −12). La eléctrica solista sale del ampli a −8/−10 dB;
  // la acústica de acero va directa a su canal y, medida en la misma canción de rock, quedaba a −26: por debajo de la
  // rítmica (−22) y del bajo (−23), o sea una solista que no se oye y una canción entera 8 dB más floja. Solo pasa
  // cuando el banco de la acústica ya está en la caché (tras unos minutos de sesión), por eso parecía cosa del cambio
  // de género. Aquí va lo que le falta, por género y medido: en rock ×3 (+9,5 dB) la deja algo por encima de la
  // rítmica, como una solista. Country y blues no se tocan: ahí no se ha medido, y en country la acústica es la casa.
  const NIVEL_DEL_BANCO_DEL_MODELO = { rock: 3 };
  function nivelDelBancoPara(pista, banco) {
    if (!/^(guitar_lead|lead)$/.test(String(pista || ''))) return 1;
    const modeloDeAhora = modelo();
    if (!modeloDeAhora || !modeloDeAhora.banco || String(banco || '') !== modeloDeAhora.banco) return 1;
    const nivel = Number(NIVEL_DEL_BANCO_DEL_MODELO[String(window.state?.autoComposerGenre || '').toLowerCase()]);
    return Number.isFinite(nivel) && nivel > 0 ? nivel : 1;
  }

  window.GuitarristaDeLaCancion = { modelo, MODELOS, bancosDelPool, nivelDelBancoPara };
  if (typeof window.DEBUG_LOGGING !== 'undefined' && window.DEBUG_LOGGING) console.log('[Guitarrista] cargado');
})();
