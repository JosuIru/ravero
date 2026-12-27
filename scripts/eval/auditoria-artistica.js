#!/usr/bin/env node
/**
 * AUDITORÍA ARTÍSTICA — las CONDICIONES de la belleza, no la belleza.
 * ============================================================================
 * Todo lo demás que mide este repo es PATOLOGÍA: la ausencia de defectos conocidos
 * (bajo desafinado, voces que rozan, roles mudos, bucles). Una canción puede pasar
 * los trece detectores en verde y ser perfectamente anodina, porque "no está roto"
 * y "emociona" son cosas distintas. Y el informe de excelencia mide COBERTURA
 * (cuántas tablas del motor le hablan a cada género), que es cuánto trabajo tiene
 * puesto, no cuánto conmueve.
 *
 * ESTO NO MIDE SI ALGO ES BELLO. No hay métrica para eso, y quien diga lo contrario
 * está vendiendo un número. Mide cuatro cosas que la belleza NECESITA, todas
 * falsables:
 *
 *  1. INTENCIÓN → REALIZACIÓN. Es el eje fuerte, y existe porque este motor DECLARA
 *     lo que se propone: EmotionEngine tira una emoción por canción con un contrato
 *     de números (modos, dynamics, contour, dissonance, tempoBias). Se puede
 *     preguntar si eso LLEGA al sonido. No dice si la tristeza es bella; dice si la
 *     canción que se propuso estar triste bajó el tempo, cayó de contorno y se
 *     apagó de dinámica. Se mide por CORRELACIÓN sobre el corpus (declarado vs
 *     realizado): una canción suelta no prueba nada, doscientas sí.
 *  2. ARCO. ¿La canción va a algún sitio? Densidad y dinámica por bloques: una obra
 *     plana no es fea, es que no pasa nada en ella.
 *  3. SORPRESA. Entropía de los intervalos melódicos y repetición de frases. Poca
 *     sorpresa aburre; demasiada no se sostiene. La franja buena está en medio y es
 *     un rango, no un objetivo (en cuanto se optimiza, el número deja de significar
 *     lo que medía).
 *  4. PALETA EMOCIONAL. El vocabulario de recetas contra sus propios números: si
 *     `balada` y `power-balada` declaran la misma energía, dos palabras que existen
 *     para diferenciarse no diferencian nada.
 *
 * Se alimenta de los snapshots que ya producen validate:autodj:browser y los
 * maratones (reportes/maraton-snapshots, maraton-radio-snapshots).
 *
 * Uso:
 *   npm run eval:artistica
 *   node scripts/eval/auditoria-artistica.js --dir reportes/maraton-snapshots
 *   node scripts/eval/auditoria-artistica.js --json reportes/artistica.json
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const PASOS_POR_COMPAS = 16;

const DIRS_POR_DEFECTO = [
  path.join(RAIZ, 'reportes', 'maraton-snapshots'),
  path.join(RAIZ, 'reportes', 'maraton-radio-snapshots'),
  path.join(RAIZ, 'reportes', 'qa-snapshots'),
];

// El contrato declarado de cada emoción (copiado de src/autocomposer/emotion-engine.js;
// si allí cambian los números, aquí hay que actualizarlos — el guardián lo avisa abajo).
const EMOCIONES = {
  alegria: { modos: ['major', 'lydian', 'mixolydian', 'pentatonic'], tempoBias: 0.18, dynamics: 0.95, dissonance: 0.10, contour: 0.5 },
  tristeza: { modos: ['minor', 'aeolian', 'dorian'], tempoBias: -0.28, dynamics: 0.62, dissonance: 0.22, contour: -0.6 },
  furia: { modos: ['phrygian', 'locrian', 'hungarian', 'harmonicMinor'], tempoBias: 0.30, dynamics: 1.18, dissonance: 0.50, contour: 0.0 },
  agresividad: { modos: ['phrygian', 'harmonicMinor', 'minor'], tempoBias: 0.26, dynamics: 1.22, dissonance: 0.46, contour: 0.1 },
  amor: { modos: ['major', 'lydian', 'dorian'], tempoBias: -0.08, dynamics: 0.72, dissonance: 0.10, contour: 0.25 },
  nostalgia: { modos: ['dorian', 'mixolydian', 'minor'], tempoBias: -0.10, dynamics: 0.74, dissonance: 0.20, contour: -0.25 },
  asombro: { modos: ['lydian', 'wholetone', 'major'], tempoBias: -0.12, dynamics: 0.80, dissonance: 0.28, contour: 0.55 },
  serenidad: { modos: ['major', 'dorian', 'pentatonic'], tempoBias: -0.18, dynamics: 0.66, dissonance: 0.06, contour: 0.0 },
  esperanza: { modos: ['major', 'mixolydian', 'lydian'], tempoBias: 0.06, dynamics: 0.84, dissonance: 0.12, contour: 0.45 },
};

const argOf = (nombre, porDefecto) => {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  if (hit) return hit.slice(nombre.length + 3);
  const idx = process.argv.indexOf(`--${nombre}`);
  if (idx >= 0 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) return process.argv[idx + 1];
  return porDefecto;
};

// Pistas que CANTAN (tienen contorno e intención melódica). Los pads y los colchones
// no tienen contorno que juzgar, y el bajo tiene el suyo propio (sostener, no cantar).
const esPistaQueCanta = (id) => /^(lead|melody|solo|guitar_lead|instrument|winds|flute|ney|brass|arp)/.test(String(id || '').toLowerCase());
const esPercusion = (id) => /kick|snare|hat|clap|perc|tom|cymbal|crash|ride|drum/.test(String(id || '').toLowerCase());

const mediana = (xs) => {
  if (!xs.length) return null;
  const o = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};
// Correlación de Pearson. Con menos de 8 pares no se opina (ruido puro).
const correlacion = (pares) => {
  const n = pares.length;
  if (n < 8) return null;
  const mx = pares.reduce((a, p) => a + p[0], 0) / n;
  const my = pares.reduce((a, p) => a + p[1], 0) / n;
  let sxy = 0; let sxx = 0; let syy = 0;
  for (const [x, y] of pares) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  if (sxx <= 0 || syy <= 0) return null;
  return sxy / Math.sqrt(sxx * syy);
};

function leerCancion(ruta) {
  const crudo = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const estado = crudo.state || {};
  const clipsDeArreglo = Array.isArray(crudo.arrangementState?.clips) ? crudo.arrangementState.clips : [];
  const clipsCrudos = (Array.isArray(crudo.clips) && crudo.clips.length) ? crudo.clips : clipsDeArreglo;
  const midi = crudo.midiClips || {};
  const pistas = new Map();
  let ultimoCompas = 0;

  for (const clip of clipsCrudos.filter((c) => c && c.__autoDjManaged)) {
    const id = String(clip.trackId || '').toLowerCase();
    if (!id || esPercusion(id)) continue;
    const mc = midi[clip.midiClipId];
    const notas = Array.isArray(mc?.notes) ? mc.notes.filter((n) => n && Number.isFinite(Number(n.pitch))) : [];
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    ultimoCompas = Math.max(ultimoCompas, compasInicial + compases);
    if (!pistas.has(id)) pistas.set(id, { id, notas: [], hashes: [], generadores: [], compases: 0 });
    const p = pistas.get(id);
    p.compases += compases;
    const traza = mc?.__compositionTrace || clip.__compositionTrace || null;
    if (notas.length) {
      p.hashes.push(traza?.noteHash || `n${notas.length}:${Math.round(notas[0].pitch)}:${notas[0].startStep}`);
      // Solo la familia del generador (PhraseBank:trance-uplifting → PhraseBank).
      p.generadores.push(String(traza?.generator || '?').split(':')[0]);
      if (mc?.__emotionShaped) p.selladosEmocion = (p.selladosEmocion || 0) + 1;
    }
    for (const n of notas) {
      p.notas.push({
        compas: compasInicial + Math.floor((Number(n.startStep) || 0) / PASOS_POR_COMPAS),
        paso: compasInicial * PASOS_POR_COMPAS + (Number(n.startStep) || 0),
        pitch: Math.round(Number(n.pitch)),
        velocidad: Number(n.velocity) || 0,
      });
    }
  }
  return {
    archivo: path.basename(ruta),
    genero: String(crudo.auditGenre || estado.autoComposerGenre || '').toLowerCase(),
    emocion: estado.autoComposerSongEmotion || null,
    receta: estado.autoComposerSongRecipe || null,
    escala: String(estado.autoComposerScale || ''),
    bpm: Number(estado.bpm) || null,
    pistas, ultimoCompas,
  };
}

// ── descriptores REALIZADOS (lo que de verdad hay en las notas) ────────────────
function describir(cancion) {
  const cantan = [...cancion.pistas.values()].filter((p) => esPistaQueCanta(p.id) && p.notas.length >= 6);
  const todas = [...cancion.pistas.values()].filter((p) => p.notas.length);

  // CONTORNO: media de la dirección de los intervalos consecutivos, en [-1, +1].
  let contorno = null;
  const intervalos = [];
  if (cantan.length) {
    let suma = 0; let cuenta = 0;
    for (const p of cantan) {
      const orden = p.notas.slice().sort((a, b) => a.paso - b.paso);
      for (let i = 1; i < orden.length; i += 1) {
        const salto = orden[i].pitch - orden[i - 1].pitch;
        if (salto === 0) continue;
        intervalos.push(Math.abs(salto));
        suma += Math.sign(salto); cuenta += 1;
      }
    }
    if (cuenta >= 8) contorno = suma / cuenta;
  }

  // ASPEREZA DE LA LÍNEA (2026-08-12, la decisión del proxy): la disonancia declarada
  // de una emoción vive en la ESCRITURA melódica (apoyaturas que pisan, semitonos y
  // tritonos en la línea), no en el choque vertical entre pistas — ese lo minimiza a
  // propósito la coordinación armónica, y correlacionar contra él castigaba lo que el
  // motor hace bien (salía INVERTIDO). Proporción de intervalos melódicos ásperos
  // (±1 st, ±6 st) en las voces que cantan.
  let asperezaLinea = null;
  if (intervalos.length >= 12) {
    const asperos = intervalos.filter((x) => x === 1 || x === 6 || x === 11).length;
    asperezaLinea = asperos / intervalos.length;
  }

  // DINÁMICA: mediana de velocity de las voces que cantan (0-1).
  const velocidades = cantan.flatMap((p) => p.notas.map((n) => n.velocidad)).filter((v) => v > 0);
  const dinamica = velocidades.length >= 8 ? mediana(velocidades) / 127 : null;

  // ASPEREZA: proporción de saltos de semitono/tritono entre voces DISTINTAS que
  // suenan a la vez. Es el proxy de "disonancia" que el motor declara por emoción.
  let aspereza = null;
  {
    const porPaso = new Map();
    for (const p of todas) {
      for (const n of p.notas) {
        if (!porPaso.has(n.paso)) porPaso.set(n.paso, []);
        porPaso.get(n.paso).push({ id: p.id, pitch: n.pitch });
      }
    }
    let pasosPoli = 0; let pasosAsperos = 0;
    for (const sonando of porPaso.values()) {
      if (sonando.length < 2) continue;
      pasosPoli += 1;
      let aspero = false;
      for (let i = 0; i < sonando.length && !aspero; i += 1) {
        for (let j = i + 1; j < sonando.length; j += 1) {
          if (sonando[i].id === sonando[j].id) continue;
          const d = Math.abs(sonando[i].pitch - sonando[j].pitch) % 12;
          if (d === 1 || d === 6 || d === 11) { aspero = true; break; }
        }
      }
      if (aspero) pasosAsperos += 1;
    }
    if (pasosPoli >= 16) aspereza = pasosAsperos / pasosPoli;
  }

  // ARCO: densidad y energía por bloques de 8 compases. El contraste es el rango
  // relativo; una canción plana tiene rango ~0 (no es fea: es que no pasa nada).
  let arco = null;
  if (cancion.ultimoCompas >= 16 && todas.length) {
    const bloques = new Map();
    for (const p of todas) {
      for (const n of p.notas) {
        const b = Math.floor(n.compas / 8);
        if (!bloques.has(b)) bloques.set(b, { notas: 0, vel: 0 });
        const x = bloques.get(b);
        x.notas += 1; x.vel += n.velocidad;
      }
    }
    const serie = [...bloques.entries()].sort((a, b) => a[0] - b[0]).map(([, x]) => x.notas);
    if (serie.length >= 3) {
      const max = Math.max(...serie); const min = Math.min(...serie);
      const media = serie.reduce((a, v) => a + v, 0) / serie.length;
      arco = {
        bloques: serie.length,
        contraste: max > 0 ? +((max - min) / max).toFixed(3) : 0,
        // ¿dónde cae el pico? (0 = al principio, 1 = al final)
        picoEn: +(serie.indexOf(max) / Math.max(1, serie.length - 1)).toFixed(2),
        mediaNotas: Math.round(media),
      };
    }
  }

  // SORPRESA: entropía (bits) de la distribución de intervalos melódicos + repetición
  // de frases (fracción de clips con frase ya vista).
  let entropia = null;
  if (intervalos.length >= 20) {
    const cuentas = new Map();
    for (const iv of intervalos) cuentas.set(iv, (cuentas.get(iv) || 0) + 1);
    let h = 0;
    for (const c of cuentas.values()) { const p = c / intervalos.length; h -= p * Math.log2(p); }
    entropia = +h.toFixed(2);
  }
  let repeticion = null;
  {
    const hashes = cantan.flatMap((p) => p.hashes);
    if (hashes.length >= 4) repeticion = +(1 - (new Set(hashes).size / hashes.length)).toFixed(2);
  }

  return { contorno, dinamica, aspereza, asperezaLinea, arco, entropia, repeticion, vocesQueCantan: cantan.length };
}

function main() {
  const dirArg = argOf('dir', null);
  const dirs = dirArg ? [path.resolve(dirArg)] : DIRS_POR_DEFECTO.filter((d) => fs.existsSync(d));
  const rutas = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) rutas.push(path.join(d, f));
  }
  if (!rutas.length) {
    console.error('Sin snapshots. Genera con: npm run validate:autodj:browser  (o corre un maratón)');
    process.exit(2);
  }

  const canciones = [];
  for (const r of rutas) {
    try {
      const c = leerCancion(r);
      c.desc = describir(c);
      canciones.push(c);
    } catch (_e) { /* un snapshot ilegible no tumba el informe */ }
  }

  console.log(`\n\x1b[1mAUDITORÍA ARTÍSTICA\x1b[0m — ${canciones.length} canciones de ${dirs.length} directorio(s)`);
  console.log('\x1b[2mMide las CONDICIONES de la belleza (intención, arco, sorpresa, paleta), no la belleza.\x1b[0m\n');

  // ── EJE 1: INTENCIÓN → REALIZACIÓN ──────────────────────────────────────────
  console.log('\x1b[1m1. INTENCIÓN → REALIZACIÓN\x1b[0m  \x1b[2m(¿llega al sonido lo que la canción se propuso?)\x1b[0m');
  const conEmocion = canciones.filter((c) => c.emocion && EMOCIONES[c.emocion]);
  if (!conEmocion.length) {
    console.log('  \x1b[2m— sin datos: estos snapshots no llevan la emoción declarada.');
    console.log('    Se añadió a buildSnapshot el 2026-08-03; hace falta regenerarlos para medir este eje.\x1b[0m');
  } else {
    // OJO CON LO QUE ESTA HERRAMIENTA PUEDE VER (2026-08-03). La `dynamics` de la
    // emoción se aplica en trigger-one-shot al DISPARAR la voz, no se escribe en el
    // MIDI del clip → medir velocity aquí daría r≈0 SIEMPRE, y sería un falso negativo
    // de la métrica, no un fallo del motor. Se mide lo que se COMPONE (contorno y
    // aspereza salen de symbolic-composer, que sí escribe notas); la dinámica emocional
    // hay que auditarla en la ruta de voz (probe:traza), no aquí.
    // OJO CON EL DESCRIPTOR (2026-08-03): "contorno" aquí es el balance de signos de
    // los intervalos — el zigzag local. NO es donde aterriza la intención emocional:
    // medido con npm run eval:contorno (A/B controlado), la emoción mueve el REGISTRO
    // (10 de 12 casos, hasta ±5 semitonos) y el zigzag se queda al azar (3 de 12). Una
    // correlación baja aquí NO significa que la emoción no llegue. El registro absoluto
    // no se puede correlacionar entre géneros —un género de tuba vive abajo por razones
    // que no son emocionales—, así que ese eje se valida con el A/B, no con el corpus.
    const ejes = [
      ['contorno  (zigzag, ver nota)', (c) => EMOCIONES[c.emocion].contour, (c) => c.desc.contorno],
      ['aspereza-línea (apoyos/cromatismo)', (c) => EMOCIONES[c.emocion].dissonance, (c) => c.desc.asperezaLinea],
      ['aspereza-vertical (entre pistas)', (c) => EMOCIONES[c.emocion].dissonance, (c) => c.desc.aspereza],
    ];
    for (const [nombre, declarado, realizado] of ejes) {
      const pares = conEmocion.map((c) => [declarado(c), realizado(c)]).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      const r = correlacion(pares);
      const veredicto = r === null ? '\x1b[2msin datos suficientes\x1b[0m'
        : r >= 0.4 ? `\x1b[32mLLEGA (r=${r.toFixed(2)})\x1b[0m`
          : r >= 0.15 ? `\x1b[33mllega a medias (r=${r.toFixed(2)})\x1b[0m`
            : `\x1b[31mNO LLEGA (r=${r.toFixed(2)})\x1b[0m`;
      console.log(`  ${nombre.padEnd(34)} ${veredicto}  \x1b[2m${pares.length} canciones\x1b[0m`);
    }
    // MODO: comprobación directa, no correlación. OJO CON EL ESTÁNDAR (2026-08-03):
    // biasScalePool solo REORDENA el pool del género y, si ninguna escala del pool
    // coincide, devuelve la lista igual — "el género manda su color", y está escrito
    // como decisión, no como olvido. Así que un porcentaje bajo NO es un bug: es que
    // el modo es un canal DÉBIL de la emoción. Sigue siendo información artística —
    // cuando sale techno con "esperanza" en frigio, el oyente escucha lo contrario de
    // la etiqueta, lo haya decidido el diseño o no. Las escalas étnicas (maqam, raga)
    // quedan fuera: el vocabulario de modos de EmotionEngine es occidental y no las
    // cubre, así que compararlas sería medir el hueco de la tabla, no la música.
    const ESCALAS_FUERA_DEL_VOCABULARIO = /^(arabic|hijaz|bayati|rast|saba|kurd|nahawand|raga|maqam|hungarian|wholetone)/i;
    const normalizarEscala = (e) => String(e || '').replace(/^minor(?=Pentatonic)/i, '').toLowerCase();
    const conEscala = conEmocion.filter((c) => c.escala && !ESCALAS_FUERA_DEL_VOCABULARIO.test(c.escala));
    const aciertos = conEscala.filter((c) => EMOCIONES[c.emocion].modos
      .some((m) => normalizarEscala(m) === normalizarEscala(c.escala))).length;
    if (conEscala.length >= 8) {
      const pct = Math.round((100 * aciertos) / conEscala.length);
      console.log(`  ${'modo      (escala de la emoción)'.padEnd(34)} ${pct >= 60 ? '\x1b[32m' : pct >= 35 ? '\x1b[33m' : '\x1b[31m'}${pct}% en su paleta\x1b[0m  \x1b[2m${conEscala.length} canciones · el modo es preferencia, no contrato\x1b[0m`);
      const contradicen = conEscala.filter((c) => /phrygian|locrian/.test(c.escala) && /alegria|esperanza|amor|serenidad/.test(c.emocion));
      if (contradicen.length) {
        console.log(`  \x1b[33m  ⚠ ${contradicen.length} canciones dicen una cosa y tocan la contraria:\x1b[0m ${contradicen.slice(0, 5).map((c) => `${c.genero} "${c.emocion}" en ${c.escala}`).join(' · ')}`);
      }
    }
    // ¿QUIÉN ESCRIBE LAS MELODÍAS, Y ESE ALGUIEN ESCUCHA A LA EMOCIÓN? Esta es la
    // pregunta que explica una correlación nula sin acusar a nadie en falso: si el
    // canal existe pero lo lee un generador que no está en la ruta, la intención no
    // puede llegar por mucho que esté bien escrita. Derivado a mano (2026-08-03) de
    // grep getEmotionContourBias/getEmotionDissonance: el ÚNICO consumidor es
    // symbolic-composer. Si algún generador nuevo empieza a leer la emoción, hay que
    // añadirlo aquí — y si esta lista se queda rancia, el aviso miente.
    const GENERADORES_QUE_ESCUCHAN_LA_EMOCION = /^(SymbolicComposer)/;
    const cuentaGeneradores = new Map();
    let clipsMelodicos = 0;
    for (const c of conEmocion) {
      for (const p of c.pistas.values()) {
        if (!esPistaQueCanta(p.id)) continue;
        for (const h of p.generadores || []) {
          cuentaGeneradores.set(h, (cuentaGeneradores.get(h) || 0) + 1);
          clipsMelodicos += 1;
        }
      }
    }
    // EL PASE POST-GENERADOR CUENTA (2026-08-12): emotion-contour se aplica DESPUÉS del
    // generador en el punto único y sella el clip (__emotionShaped) — mirar solo el nombre
    // del generador acusaba en falso (la lección de silencio-firmado-en-el-rol). Snapshots
    // anteriores al sello no lo llevan: ahí este contador da 0 y NO es evidencia.
    let selladosEmocion = 0;
    for (const c of conEmocion) {
      for (const p of c.pistas.values()) {
        if (!esPistaQueCanta(p.id)) continue;
        selladosEmocion += p.selladosEmocion || 0;
      }
    }
    if (clipsMelodicos >= 20) {
      let escuchan = 0;
      for (const [g, n] of cuentaGeneradores) if (GENERADORES_QUE_ESCUCHAN_LA_EMOCION.test(g)) escuchan += n;
      const pctSellados = (100 * selladosEmocion) / clipsMelodicos;
      const pct = Math.max((100 * escuchan) / clipsMelodicos, pctSellados);
      if (selladosEmocion > 0) {
        console.log(`  ${'pase emocional post-generador'.padEnd(34)} ${pctSellados < 5 ? '\x1b[31m' : pctSellados < 40 ? '\x1b[33m' : '\x1b[32m'}${pctSellados.toFixed(1)}% de clips melódicos sellados por emotion-contour\x1b[0m`);
      }
      const top = [...cuentaGeneradores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
        .map(([g, n]) => `${g} ${Math.round((100 * n) / clipsMelodicos)}%`).join(' · ');
      console.log(`  ${'quién escribe la melodía'.padEnd(34)} ${pct < 5 ? '\x1b[31m' : pct < 40 ? '\x1b[33m' : '\x1b[32m'}${pct.toFixed(1)}% lo escribe un generador que LEE la emoción\x1b[0m`);
      console.log(`  \x1b[2m  ${clipsMelodicos} clips melódicos · los que mandan: ${top}\x1b[0m`);
      if (pct < 5) {
        console.log('  \x1b[2m  (si los snapshots son anteriores al sello __emotionShaped, regenerar antes de creer este aviso)\x1b[0m');
        console.log('  \x1b[31m  ⚠ el contorno y la aspereza emocionales son canales HUÉRFANOS:\x1b[0m');
        console.log('  \x1b[2m    están escritos y su único lector no compone melodías. La emoción llega por');
        console.log('      tempo y por dinámica de voz, pero el DIBUJO de la frase no la oye.\x1b[0m');
      }
    }
  }

  // ── EJE 2: ARCO ─────────────────────────────────────────────────────────────
  const conArco = canciones.filter((c) => c.desc.arco);
  console.log(`\n\x1b[1m2. ARCO\x1b[0m  \x1b[2m(¿va a algún sitio? contraste de densidad por bloques de 8 compases)\x1b[0m`);
  if (conArco.length) {
    const contrastes = conArco.map((c) => c.desc.contraste ?? c.desc.arco.contraste);
    const med = mediana(contrastes);
    const planas = conArco.filter((c) => c.desc.arco.contraste < 0.25);
    console.log(`  contraste mediano ${med.toFixed(2)}  \x1b[2m(0 = meseta total, 1 = del silencio al lleno)\x1b[0m`);
    console.log(`  ${planas.length ? '\x1b[33m' : '\x1b[32m'}${planas.length} de ${conArco.length} canciones PLANAS\x1b[0m \x1b[2m(contraste < 0,25: no es que suenen mal, es que no pasa nada)\x1b[0m`);
    const porGenero = new Map();
    for (const c of conArco) {
      if (!porGenero.has(c.genero)) porGenero.set(c.genero, []);
      porGenero.get(c.genero).push(c.desc.arco.contraste);
    }
    const ranking = [...porGenero.entries()].map(([g, xs]) => [g, mediana(xs)]).sort((a, b) => a[1] - b[1]);
    console.log(`  \x1b[2mmás planos:\x1b[0m ${ranking.slice(0, 6).map(([g, v]) => `${g} ${v.toFixed(2)}`).join(' · ')}`);
    console.log(`  \x1b[2mmás dramáticos:\x1b[0m ${ranking.slice(-4).reverse().map(([g, v]) => `${g} ${v.toFixed(2)}`).join(' · ')}`);
  }

  // ── EJE 3: SORPRESA ─────────────────────────────────────────────────────────
  const conEntropia = canciones.filter((c) => c.desc.entropia !== null);
  console.log(`\n\x1b[1m3. SORPRESA\x1b[0m  \x1b[2m(entropía de intervalos melódicos y repetición de frases)\x1b[0m`);
  if (conEntropia.length) {
    const es = conEntropia.map((c) => c.desc.entropia);
    // FRANJA CALIBRADA CONTRA GRUPO DE CONTROL, no inventada (2026-08-03). La primera
    // versión ponía la franja viva en 1,2-2,8 "a ojo" y marcaba 61 canciones "sin hilo",
    // entre ellas JAZZ — uno de los géneros más trabajados del repo. Medidos los géneros
    // que sirven de vara de medir (arabic 2,81 · celtic 2,55 · flamenco 2,77 · indian
    // 2,88 · jazz 3,08), la franja real de lo que suena bien aquí es 2,4-3,2 bits. Si
    // esos géneros se rehacen, esta franja hay que volver a medirla.
    console.log(`  entropía mediana ${mediana(es).toFixed(2)} bits  \x1b[2m(franja de los géneros de referencia: 2,4-3,2 · <2,2 mecánico · >3,4 disperso)\x1b[0m`);
    const mecanicas = conEntropia.filter((c) => c.desc.entropia < 2.2);
    const caoticas = conEntropia.filter((c) => c.desc.entropia > 3.4);
    if (mecanicas.length) console.log(`  \x1b[33m${mecanicas.length} mecánicas\x1b[0m \x1b[2m(${[...new Set(mecanicas.map((c) => c.genero))].slice(0, 8).join(', ')})\x1b[0m`);
    if (caoticas.length) console.log(`  \x1b[33m${caoticas.length} sin hilo\x1b[0m \x1b[2m(${[...new Set(caoticas.map((c) => c.genero))].slice(0, 8).join(', ')})\x1b[0m`);
    const conRep = canciones.filter((c) => c.desc.repeticion !== null);
    if (conRep.length) {
      const rep = mediana(conRep.map((c) => c.desc.repeticion));
      const clonadas = conRep.filter((c) => c.desc.repeticion >= 0.6);
      console.log(`  repetición mediana de frase ${(rep * 100).toFixed(0)}%  ·  ${clonadas.length ? '\x1b[33m' : '\x1b[32m'}${clonadas.length} canciones con ≥60% de frases clonadas\x1b[0m`);
    }
  }

  // ── EJE 4: PALETA EMOCIONAL DEL VOCABULARIO ─────────────────────────────────
  console.log(`\n\x1b[1m4. PALETA\x1b[0m  \x1b[2m(¿las palabras de las recetas significan cosas distintas?)\x1b[0m`);
  const porNombre = new Map();
  for (const c of canciones) {
    const nombre = c.receta?.name;
    const energia = Number(c.receta?.energy);
    if (!nombre || !Number.isFinite(energia)) continue;
    if (!porNombre.has(nombre)) porNombre.set(nombre, []);
    porNombre.get(nombre).push(energia);
  }
  if (porNombre.size >= 5) {
    const filas = [...porNombre.entries()].map(([n, xs]) => ({ n, energia: mediana(xs), veces: xs.length })).sort((a, b) => a.energia - b.energia);
    const min = filas[0]; const max = filas[filas.length - 1];
    console.log(`  ${filas.length} nombres distintos · rango de energía ${min.energia.toFixed(2)} (${min.n}) → ${max.energia.toFixed(2)} (${max.n})`);
    // ¿Cuánta resolución hay en la mitad CALMA vs la mitad INTENSA?
    const punto = (min.energia + max.energia) / 2;
    const calmas = filas.filter((f) => f.energia <= punto);
    const intensas = filas.filter((f) => f.energia > punto);
    // Lo que importa NO es el rango sino la RESOLUCIÓN: cuántas palabras distintas
    // tiene el motor para decir cosas distintas en cada mitad. Los dos rangos salen
    // casi iguales (~0,37) y aun así la mitad intensa tiene el triple de vocabulario:
    // el motor sabe ser intenso de muchas maneras y suave de pocas.
    const rango = (xs) => (xs.length ? Math.max(...xs.map((f) => f.energia)) - Math.min(...xs.map((f) => f.energia)) : 0);
    const resolucion = (xs) => (rango(xs) > 0 ? xs.length / rango(xs) : 0);
    console.log(`  mitad CALMA:   ${String(calmas.length).padStart(3)} nombres en ${rango(calmas).toFixed(2)} de rango → ${resolucion(calmas).toFixed(0)} palabras por unidad de energía`);
    console.log(`  mitad INTENSA: ${String(intensas.length).padStart(3)} nombres en ${rango(intensas).toFixed(2)} de rango → ${resolucion(intensas).toFixed(0)} palabras por unidad de energía`);
    if (resolucion(calmas) > 0 && resolucion(intensas) / resolucion(calmas) > 1.6) {
      console.log(`  \x1b[33m⚠ la paleta de lo SUAVE está colapsada\x1b[0m \x1b[2m(${(resolucion(intensas) / resolucion(calmas)).toFixed(1)}× menos vocabulario para lo íntimo que para lo intenso)\x1b[0m`);
    }
    // Palabras que deberían diferenciarse y no lo hacen.
    const parejas = [['balada', 'power-balada'], ['meditativa', 'epico'], ['intimo', 'arena'], ['dirge', 'lounge'], ['melancolico', 'alegre']];
    const colapsos = [];
    for (const [a, b] of parejas) {
      const fa = filas.find((f) => f.n === a); const fb = filas.find((f) => f.n === b);
      if (fa && fb && Math.abs(fa.energia - fb.energia) < 0.08) colapsos.push(`${a}=${fb.n === b ? b : ''} (${fa.energia.toFixed(2)})`);
    }
    if (colapsos.length) console.log(`  \x1b[33m⚠ palabras que no diferencian:\x1b[0m ${colapsos.join(' · ')}`);
  }

  const salidaJson = argOf('json', null);
  if (salidaJson) {
    fs.mkdirSync(path.dirname(path.resolve(salidaJson)), { recursive: true });
    fs.writeFileSync(path.resolve(salidaJson), JSON.stringify(canciones.map((c) => ({
      archivo: c.archivo, genero: c.genero, emocion: c.emocion,
      receta: c.receta ? { name: c.receta.name, energy: c.receta.energy } : null,
      escala: c.escala, bpm: c.bpm, ...c.desc,
    })), null, 1));
    console.log(`\n\x1b[2mDatos crudos: ${path.relative(RAIZ, path.resolve(salidaJson))}\x1b[0m`);
  }
  console.log('\n\x1b[2mRecordatorio: esto no dice si algo es bello. Dice si se dan las condiciones.');
  console.log('El oído sigue siendo el juez — y en cuanto se optimiza un número, deja de medir lo que medía.\x1b[0m\n');
}

main();
