#!/usr/bin/env node
/**
 * GUARDIÁN DE CANALES SIN RUTA — "declarado, leído… y aun así no llega".
 * ============================================================================
 * La clase de fallo más cara de este motor, y la que no tenía guardián. No es que
 * un canal esté mal escrito (está bien), ni que nadie lo lea (sí lo leen): es que
 * su ÚNICO lector no está en el camino por donde de verdad se escribe la música.
 *
 * El caso que lo motiva (2026-08-03): EmotionEngine declara un `contour` por
 * canción — la tristeza cae, el asombro se eleva — y lo leen `getEmotionContourBias`
 * y `getEmotionDissonance` desde symbolic-composer.js. Todo correcto sobre el papel.
 * Medido: symbolic-composer escribió **0 de 602** clips melódicos. Las melodías las
 * firman PentatonicMelodyGenerator, OrchestralMelody, ClipNotes, ElectronicMelody,
 * Jazz, PhraseBank, Maqam… y ninguno pregunta qué siente la canción. El canal
 * estaba vivo y aislado.
 *
 * CÓMO SE MIDE, sin opinar. Cada clip de un snapshot lleva el nombre del generador
 * que lo escribió (__compositionTrace.generator). Cada `generator:` literal vive en
 * un fichero de src/. Y cada canal es consumido por unos ficheros concretos. Con eso
 * sale un número honesto por canal:
 *
 *     ALCANCE = clips escritos por generadores de ficheros que consumen el canal
 *               ───────────────────────────────────────────────────────────────
 *                             clips escritos en total
 *
 * Alcance 0 % = canal aislado. Nadie tiene que creerse nada: son clips contados.
 *
 * LÍMITES, dichos aquí para que nadie los descubra a la mala:
 *  - Necesita SNAPSHOTS (los directorios reportes/…snapshots). Sin ellos avisa y no
 *    opina: un guardián que aprueba por falta de datos es peor que no tenerlo.
 *  - Solo juzga canales que deben llegar a la COMPOSICIÓN. Los que actúan al
 *    disparar la voz (la dinámica emocional se aplica en trigger-one-shot, no se
 *    escribe en el MIDI) van marcados `ambito: 'voz'` y se listan sin nota — medir
 *    su alcance con clips daría 0 % siempre y sería una acusación falsa. Esa
 *    lección costó una tarde: ver auditoria-artistica-canales-huerfanos.
 *
 * Uso:  node scripts/validate/canales-sin-ruta.js      (va en npm run check)
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIRS_SNAPSHOT = ['reportes/maraton-snapshots', 'reportes/artistica-snapshots',
  'reportes/maraton-radio-snapshots', 'reportes/qa-snapshots'];

// Canales de INTENCIÓN: alguien declara algo y alguien debe leerlo donde importa.
// Añadir aquí cualquier canal nuevo — es el índice de "lo que el motor se propone".
const CANALES = [
  { fn: 'getEmotionContourBias', declara: 'emotion-engine.js', que: 'contorno de la emoción (sube/cae)', ambito: 'composicion', minimo: 0.05 },
  { fn: 'getEmotionDissonance', declara: 'emotion-engine.js', que: 'aspereza de la emoción', ambito: 'composicion', minimo: 0.05 },
  { fn: 'biasScalePool', declara: 'emotion-engine.js', que: 'paleta de modos de la emoción', ambito: 'eleccion' },
  { fn: 'getEmotionDynamics', declara: 'emotion-engine.js', que: 'dinámica de la emoción', ambito: 'voz' },
  { fn: 'getEmotionArticulation', declara: 'emotion-engine.js', que: 'articulación de la emoción', ambito: 'voz' },
  { fn: 'applyEmotionTempo', declara: 'emotion-engine.js', que: 'tempo de la emoción', ambito: 'eleccion' },
  { fn: 'sectionLayerPlanSaysRest', declara: 'section-layer-plan.js', que: 'qué capa calla en cada sección', ambito: 'composicion', minimo: 0.05 },
  { fn: 'sectionLayerPlanSpotlight', declara: 'section-layer-plan.js', que: 'protagonista de la sección', ambito: 'eleccion' },
  { fn: 'getBandChordOffsetForBar', declara: 'band-composer.js', que: 'acorde por compás de la banda', ambito: 'composicion', minimo: 0.05 },
  { fn: 'applyEmotionContourToClipNotes', declara: 'emotion-contour.js', que: 'contorno emocional aplicado a la frase', ambito: 'composicion', minimo: 0.05 },
];

function recorrer(dir, acc) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entrada.name);
    if (entrada.isDirectory()) recorrer(p, acc);
    else if (entrada.name.endsWith('.js')) acc.push(p);
  }
  return acc;
}

function main() {
  const ficheros = recorrer(path.join(RAIZ, 'src'), []);
  const contenido = new Map();
  for (const f of ficheros) contenido.set(f, fs.readFileSync(f, 'utf8'));

  // generador → fichero que lo declara
  const ficheroDelGenerador = new Map();
  for (const [f, c] of contenido) {
    for (const m of c.matchAll(/generator:\s*['"`]([A-Za-z][\w+-]*)/g)) {
      if (!ficheroDelGenerador.has(m[1])) ficheroDelGenerador.set(m[1], f);
    }
  }

  // clips observados, por generador
  // FRESCURA (2026-08-17): antes entraban TODOS los snapshots del disco con el mismo peso,
  // así que el código de hoy se juzgaba con material de hace dos semanas — y un canal
  // recién roto seguía "llegando" porque los clips viejos lo demostraban. Se ignoran los
  // snapshots más antiguos que DIAS_FRESCOS (por mtime, que es cuando se midieron).
  // Knob: CANALES_DIAS_FRESCOS=N para ampliarlo en una revisión histórica.
  const DIAS_FRESCOS = Math.max(1, Number(process.env.CANALES_DIAS_FRESCOS) || 7);
  const limiteFrescura = Date.now() - DIAS_FRESCOS * 24 * 3600 * 1000;
  const clipsPorGenerador = new Map();
  let totalClips = 0;
  let descartadosPorViejos = 0;
  for (const rel of DIRS_SNAPSHOT) {
    const dir = path.join(RAIZ, rel);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      const rutaSnap = path.join(dir, f);
      try {
        if (fs.statSync(rutaSnap).mtimeMs < limiteFrescura) { descartadosPorViejos += 1; continue; }
      } catch (_e) { continue; }
      let snap;
      try { snap = JSON.parse(fs.readFileSync(rutaSnap, 'utf8')); } catch (_e) { continue; }
      for (const midi of Object.values(snap.midiClips || {})) {
        const g = midi && midi.__compositionTrace && midi.__compositionTrace.generator;
        if (!g) continue;
        const base = String(g).split(':')[0].replace(/\+\d+$/, '');
        clipsPorGenerador.set(base, (clipsPorGenerador.get(base) || 0) + 1);
        totalClips += 1;
      }
    }
  }

  if (descartadosPorViejos) {
    console.log(`  (${descartadosPorViejos} snapshot(s) descartados por tener más de ${DIAS_FRESCOS} días)`);
  }
  if (totalClips < 100) {
    console.log(`⚠ canales sin ruta: solo ${totalClips} clips FRESCOS (< ${DIAS_FRESCOS} días) — no opino.`);
    console.log('  Esto NO es un aprobado: el guardián no ha podido mirar nada.');
    console.log('  Genera material con: npm run validate:autodj:browser  (o un maratón).');
    process.exit(0);
  }

  // ALCANCE TRANSITIVO. Un fichero llega a la música de dos maneras: declarando un
  // generador que se observa en los clips, o exportando algo que USA un fichero que ya
  // llega. Sin esto, las CAPAS TRANSVERSALES —emotion-contour, wind-phrasing, las
  // apoyaturas— salen con alcance 0 % por no declarar `generator:` propio, y el guardián
  // acusaría en falso justo a las piezas que sí funcionan. Lo descubrí en su primera
  // corrida, acusando a la capa que había conectado esa misma tarde.
  // El uso se busca sobre CÓDIGO, no sobre el fichero entero: una mención en un comentario
  // ("ver emotion-contour.js") no es una llamada, y con ficheros de 4-6k líneas llenos de
  // comentarios narrativos eso inflaba el alcance muchísimo (auditoría 08-03).
  const cacheSinComentarios = new Map();
  function sinComentarios(texto) {
    if (cacheSinComentarios.has(texto)) return cacheSinComentarios.get(texto);
    const limpio = String(texto)
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
    cacheSinComentarios.set(texto, limpio);
    return limpio;
  }
  const esLlamadoEn = (nombre, textoDelFichero) =>
    new RegExp(`\\b${nombre}\\s*\\(`).test(sinComentarios(textoDelFichero || ''));

  const semilla = new Set();
  for (const [gen] of clipsPorGenerador) {
    const f = ficheroDelGenerador.get(gen);
    if (f) semilla.add(f);
  }

  const llega = new Set(semilla);
  for (let vuelta = 0; vuelta < 6; vuelta += 1) {
    let creció = false;
    for (const [f, c] of contenido) {
      if (llega.has(f)) continue;
      const exporta = [...c.matchAll(/window\.([A-Za-z_][\w]*)\s*=/g)].map((m) => m[1]);
      if (!exporta.length) continue;
      for (const nombre of exporta) {
        const usadoPorAlguienQueLlega = [...llega].some((g) => esLlamadoEn(nombre, contenido.get(g)));
        if (usadoPorAlguienQueLlega) { llega.add(f); creció = true; break; }
      }
    }
    if (!creció) break;
  }

  // CAPA TRANSVERSAL = A UN SALTO DE UN GENERADOR OBSERVADO, no "en el cierre transitivo".
  //
  // El comodín `porCapa` aprueba un canal SIN medir su alcance, así que tiene que ser
  // estrecho o deja de vigilar. Usando `llega` (6 vueltas) calificaban 1.010 de los 1.075
  // ficheros de src/ — el 94 % — y bastaba que un canal fuera leído por CUALQUIERA de ellos
  // para pasar en verde. Comprobado con un canario: un canal cuyo único lector era
  // `genre-playlist-ui.js` (el desplegable de géneros, que no escribe una sola nota) salía
  // aprobado como "capa transversal". El bug que motivó este guardián —un canal leído solo
  // por symbolic-composer.js, que escribió 0 de 602 clips— hoy habría salido en verde.
  //
  // Una capa transversal de verdad es la que APLICA quien escribe: emotion-contour la llama
  // refresh-managed-clip-midi directamente. Exigir ese único salto deja el comodín en 122
  // ficheros (11 %) y los cuatro canales legítimos siguen aprobando por su vía correcta.
  const capasDirectas = new Set();
  for (const [f, c] of contenido) {
    if (semilla.has(f)) continue;
    const exporta = [...c.matchAll(/window\.([A-Za-z_][\w]*)\s*=/g)].map((m) => m[1]);
    for (const nombre of exporta) {
      if ([...semilla].some((g) => esLlamadoEn(nombre, contenido.get(g)))) { capasDirectas.add(f); break; }
    }
  }

  const ficherosConGenerador = new Set([...ficheroDelGenerador.values()]);
  const ficheroDeclaraGenerador = (f) => ficherosConGenerador.has(f);
  const umbralDeCapa = 1;   // una capa que llega, llega a todo lo que escribe su aplicador

  let fallos = 0;
  const lineas = [];
  for (const canal of CANALES) {
    const consumidores = [...contenido.entries()]
      .filter(([f, c]) => !f.endsWith(canal.declara) && new RegExp(`\\b${canal.fn}\\b`).test(c))
      .map(([f]) => f);
    if (!consumidores.length) {
      fallos += 1;
      lineas.push(`  ✗ ${canal.fn}: NADIE lo lee (${canal.que})`);
      continue;
    }
    if (canal.ambito !== 'composicion') {
      lineas.push(`  · ${canal.fn}: ${consumidores.length} consumidor(es) · ámbito ${canal.ambito}, no se mide con clips`);
      continue;
    }
    let alcanzados = 0;
    for (const [gen, n] of clipsPorGenerador) {
      const f = ficheroDelGenerador.get(gen);
      if (f && consumidores.includes(f)) alcanzados += n;
    }
    // Si algún lector es una CAPA TRANSVERSAL que llega por propagación, el canal llega:
    // su efecto viaja dentro de los clips que escribe quien la aplica.
    const porCapa = consumidores.some((f) => capasDirectas.has(f) && !ficheroDeclaraGenerador(f));
    const alcanceDirecto = alcanzados / totalClips;
    const umbral = Number(canal.minimo) || 0.05;
    if (porCapa) {
      // Llega por una CAPA TRANSVERSAL. No se imprime un porcentaje: no lo he medido,
      // lo he deducido de que su aplicador sí escribe. Un número inventado con pinta de
      // medición es peor que decir por dónde llega.
      const capas = consumidores.filter((f) => capasDirectas.has(f) && !ficheroDeclaraGenerador(f));
      lineas.push(`  ✓ ${canal.fn}: llega vía capa transversal (${capas.map((f) => path.basename(f)).join(', ')})`);
    } else if (alcanceDirecto < umbral) {
      fallos += 1;
      lineas.push(`  ✗ ${canal.fn}: alcance ${(alcanceDirecto * 100).toFixed(1)}% — sus lectores escriben casi nada`
        + `\n      (${canal.que}; lectores: ${consumidores.map((f) => path.basename(f)).join(', ')})`);
    } else {
      lineas.push(`  ✓ ${canal.fn}: alcance ${(alcanceDirecto * 100).toFixed(1)}% de los clips escritos`);
    }
  }

  console.log(`canales de intención — ${totalClips} clips observados en snapshots`);
  for (const l of lineas) console.log(l);
  if (fallos) {
    console.error(`\n✗ ${fallos} canal(es) declarado(s) que no llegan a la música.`);
    console.error('  O se conecta a un generador que SÍ escriba, o se documenta por qué no debe llegar.');
  }
  process.exit(fallos ? 1 : 0);
}

main();
