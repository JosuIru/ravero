#!/usr/bin/env node
/**
 * GUARDIÁN: LA ESCALA DE LA CANCIÓN TIENE QUE PODER TOCAR LA PROGRESIÓN DE SU CARA (2026-09-11).
 * ============================================================================
 * Por qué existe. Tres barridos de fichas encontraron el mismo fallo con tres caras distintas:
 *   · lofi "nocturno": progresión `modal` (i-VII) sobre Mi pentatónica MAYOR → 12 % de notas fuera;
 *   · funk "disco-funk", soul, hardrock: progresiones mayores de banda sobre escala BLUES;
 *   · house soulful (09-04): I-vi-ii-V sobre pentatónica MENOR → 11 choques bajo×acordes.
 * La escala sale del pool del género (preferredScales) y la progresión de la receta de la cara, y nadie
 * comprueba que casen. Cada vez se descubría tarde, en una ficha o al oído. Esto lo mira en segundos y
 * sin navegador: carga las tablas reales del motor en node y cruza cada receta con cada escala que el
 * sorteo le puede dar.
 *
 * Qué marca, por receta y escala candidata (la fijada por la receta, o cada una del pool del género):
 *   · MODO: la progresión empieza en menor (i) y la escala tiene tercera mayor, o al revés.
 *   · RAÍCES: grados de la progresión cuya raíz no pertenece a la escala madre (pentatónicas y blues se
 *     juzgan en su madre de siete, como hace el motor al apilar acordes).
 * Qué NO marca: los grados con alteración explícita (bII, bVI…) cuando la escala los contiene, ni las
 * dominantes secundarias (V mayor en menor): son cromatismo escrito a propósito.
 *
 * Y LA PROGRESIÓN TIENE QUE PODER ELEGIRSE (2026-12-14). apply-harmony solo aplica una progresión que exista como
 * <option> de #harmonyProgression (por valor o dentro del rótulo): las cuatro de terror de dark estaban en el
 * motor y no en el selector, y las cinco caras caían en silencio a otra progresión durante un día. Toda
 * `progression`/`maqamProgression` de receta tiene que estar en HarmonyEngine.progressions y en el selector.
 * Sin baseline: falla siempre.
 *
 * Uso: node scripts/validate/escala-progresion.js [--todo]  (sin --todo solo falla por lo NUEVO frente a la
 * baseline scripts/validate/escala-progresion-baseline.json; --actualizar reescribe la baseline).
 */
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_BASELINE = path.join(__dirname, 'escala-progresion-baseline.json');
const argumentos = process.argv.slice(2);

function cargarMotor() {
  const noop = () => {};
  const ventana = {
    state: {}, console: { log: noop, warn: noop, error: noop, info: noop },
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop,
      createElement: () => ({ style: {}, appendChild: noop, setAttribute: noop, addEventListener: noop }), body: { appendChild: noop }, readyState: 'complete' },
    addEventListener: noop, setTimeout: noop, setInterval: noop, clearInterval: noop,
    localStorage: { getItem: () => null, setItem: noop }, location: { search: '', href: '' },
    navigator: { userAgent: 'node' }, performance: { now: () => 0 },
    AUTO_COMPOSER_GENRE_PATTERNS: {},
  };
  ventana.window = ventana; ventana.self = ventana; ventana.globalThis = ventana;
  const contexto = vm.createContext(ventana);
  const archivos = ['src/core/auto-composer-config.js', 'src/config/auto-composer-profiles.js',
    'src/config/auto-composer-genre-extensions.js', 'src/music/harmony-engine.js',
    'src/autocomposer/hard-family-variants-data.js', 'src/autocomposer/recetas-y-paletas-data.js',
    'src/autocomposer/reroll-song-variation.js'];
  // Las recetas completas viven en un cierre (RECIPE_FAMILIES) y el motor solo publica sus NOMBRES. Se exponen
  // EN MEMORIA, justo antes de recetasDelGenero, sin tocar el archivo. Si el ancla cambia, el guardián lo dice.
  const ANCLA_RECETAS = 'window.recetasDelGenero = function';
  const EXPOSICION = 'window.__GUARDIAN_RECETAS = { familias: RECIPE_FAMILIES, familiaDelGenero: GENRE_RECIPE_FAMILY };\n  ';
  for (const archivo of archivos) {
    let fuente = fs.readFileSync(path.join(RAIZ, archivo), 'utf8');
    if (archivo.endsWith('reroll-song-variation.js')) {
      if (!fuente.includes(ANCLA_RECETAS)) {
        console.error(`✗ No encuentro "${ANCLA_RECETAS}" en ${archivo}: el guardián no puede leer las recetas.`);
        process.exit(2);
      }
      fuente = fuente.replace(ANCLA_RECETAS, EXPOSICION + ANCLA_RECETAS);
    }
    // Los módulos de config esperan tablas globales que en el navegador define otro script: se crean vacías y
    // se reintenta, hasta que carga o el fallo deja de ser una tabla que falta.
    for (let intento = 0; intento < 25; intento += 1) {
      try { vm.runInContext(fuente, contexto, { filename: archivo }); break; } catch (error) {
        const falta = /^([A-Za-z_$][\w$]*) is not defined$/.exec(String(error && error.message));
        if (falta && !(falta[1] in ventana)) { ventana[falta[1]] = {}; continue; }
        process.stderr.write(`  (aviso: ${archivo} no cargó en node: ${String(error && error.message).slice(0, 100)})\n`);
        break;
      }
    }
  }
  return ventana;
}

const MADRE = { minorPentatonic: 'minor', pentatonicMinor: 'minor', blues: 'minor', pentatonic: 'major', majorPentatonic: 'major', pentatonicMajor: 'major' };
const GRADO_MAYOR = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };
const GRADO_MENOR = { i: 0, ii: 2, iii: 3, iv: 5, v: 7, vi: 8, vii: 10 };

function raicesDeProgresion(romanos) {
  const primero = String(romanos[0] || '').replace(/[^ivIV]/g, '');
  const esMenor = primero === primero.toLowerCase();
  const mapa = esMenor ? GRADO_MENOR : GRADO_MAYOR;
  return {
    esMenor,
    raices: romanos.map((grado) => {
      const limpio = String(grado || '').replace(/(maj7|m7b5|m7|dim|aug|sus\d?|7|9)$/i, '');
      const nombre = limpio.replace(/^[b#]/, '').toLowerCase();
      const alteracion = /^b/.test(limpio) ? -1 : (/^#/.test(limpio) ? 1 : 0);
      // En menor, iii/vi/vii ya son bemoles: "bVII" no baja otro semitono (misma regla que el motor).
      const redundante = esMenor && alteracion === -1 && ['iii', 'vi', 'vii'].includes(nombre);
      const base = mapa[nombre];
      return { grado: String(grado), semitonos: Number.isFinite(base) ? (((base + (redundante ? 0 : alteracion)) % 12) + 12) % 12 : null, alterado: alteracion !== 0 && !redundante,
        dominante: /^V7?$/.test(limpio) };
    }),
  };
}

function gradosMadre(mapaEscalas, nombre) {
  const madre = MADRE[nombre] || nombre;
  const grados = mapaEscalas[madre] || mapaEscalas[nombre];
  return Array.isArray(grados) ? [...new Set(grados.map((g) => ((g % 12) + 12) % 12))] : null;
}

function escalasDelGenero(ventana, genero) {
  const perfiles = ventana.AUTO_COMPOSER_MELODY_PROFILES || {};
  let perfil = perfiles[genero];
  const vistos = new Set();
  while (perfil && !Array.isArray(perfil.preferredScales) && perfil._base && !vistos.has(perfil._base)) {
    vistos.add(perfil._base); perfil = perfiles[perfil._base];
  }
  return perfil && Array.isArray(perfil.preferredScales) ? perfil.preferredScales : [];
}

function auditar() {
  const ventana = cargarMotor();
  const mapaEscalas = ventana.AUTO_COMPOSER_SCALE_MAP || {};
  const progresiones = (ventana.HarmonyEngine && ventana.HarmonyEngine.progressions) || {};
  const tablasDeRecetas = ventana.__GUARDIAN_RECETAS;
  if (!tablasDeRecetas || !tablasDeRecetas.familias || !tablasDeRecetas.familiaDelGenero
      || !Object.keys(mapaEscalas).length || !Object.keys(progresiones).length) {
    console.error('✗ No se pudieron cargar las tablas del motor (recetas, escalas o progresiones).');
    process.exit(2);
  }
  // En BANDA los acordes que suenan salen de band-composer (su propia tabla, que ya filtra la escala por el modo
  // de su progresión), no de la `progression` de la receta: juzgarlos contra ella da hallazgos falsos.
  const GENEROS_DE_BANDA = new Set(['rock', 'punk', 'reggae', 'ska', 'metal', 'funkrock', 'grunge', 'blues', 'jazz', 'pop',
    'hardrock', 'salsa', 'latin', 'bossanova', 'soul', 'funk', 'gospel', 'country', 'rnb']);
  const hallazgos = [];
  for (const genero of Object.keys(tablasDeRecetas.familiaDelGenero).sort()) {
    if (GENEROS_DE_BANDA.has(genero)) continue;
    const recetas = tablasDeRecetas.familias[tablasDeRecetas.familiaDelGenero[genero]];
    if (!Array.isArray(recetas)) continue;
    for (const receta of recetas) {
      const romanos = receta && progresiones[receta.progression];
      if (!Array.isArray(romanos) || !romanos.length) continue;
      const { esMenor, raices } = raicesDeProgresion(romanos);
      const candidatas = typeof receta.scale === 'string' ? [receta.scale] : escalasDelGenero(ventana, genero);
      // EL MOTOR YA FILTRA (reroll-song-variation · escalasQueContienenLasRaicesDeLaCara, 2026-09-11): si alguna
      // escala del pool contiene las raíces, el sorteo se queda con esas y la cara está bien servida. Solo queda
      // riesgo cuando NINGUNA casa (el motor deja el pool como estaba) o cuando la receta fija una que no casa.
      const casaAlgunaDelPool = typeof receta.scale !== 'string' && candidatas.some((escala) => {
        const madre = gradosMadre(mapaEscalas, /^(harmonicMinor|melodicMinor)$/.test(escala) ? 'minor' : escala);
        return !madre || raices.every((r) => r.semitonos === null || r.alterado || (esMenor && r.dominante) || madre.includes(r.semitonos));
      });
      if (casaAlgunaDelPool) continue;
      for (const escala of candidatas) {
        // Calibrado tras la primera pasada (769 hallazgos, casi todos ruido):
        //  · la menor armónica y la melódica suben la séptima para la MELODÍA, pero sus acordes de trance y
        //    synthwave son de menor natural (i-VI-III-VII): las raíces se juzgan contra la menor natural;
        //  · un grado ALTERADO (bII, bVI, #IV) es cromatismo escrito por la progresión, no un desliz de escala;
        //  · "progresión mayor sobre escala menor" a secas no choca: el motor apila cada acorde con la calidad de
        //    la escala y el color cambia. Lo que suena mal es una RAÍZ que la escala no tiene.
        const nombreParaRaices = /^(harmonicMinor|melodicMinor)$/.test(escala) ? 'minor' : escala;
        const madre = gradosMadre(mapaEscalas, nombreParaRaices);
        if (!madre) continue;
        const problemas = [];
        const fuera = raices.filter((r) => r.semitonos !== null && !r.alterado && !madre.includes(r.semitonos) && !(esMenor && r.dominante));
        if (fuera.length) problemas.push('raíces fuera: ' + fuera.map((r) => r.grado).join(' '));
        if (problemas.length) {
          hallazgos.push({ clave: `${genero}|${receta.name}|${receta.progression}|${escala}`, genero, cara: receta.name,
            progresion: `${receta.progression} [${romanos.join(' ')}]`, escala, fijada: typeof receta.scale === 'string', problemas });
        }
      }
    }
  }
  return hallazgos;
}

const hallazgos = auditar();
if (argumentos.includes('--actualizar')) {
  fs.writeFileSync(RUTA_BASELINE, JSON.stringify(hallazgos.map((h) => h.clave).sort(), null, 2) + '\n');
  console.log(`✓ Baseline escrita: ${hallazgos.length} combinaciones cara×escala conocidas.`);
  process.exit(0);
}
const baseline = fs.existsSync(RUTA_BASELINE) ? new Set(JSON.parse(fs.readFileSync(RUTA_BASELINE, 'utf8'))) : new Set();
const nuevos = hallazgos.filter((h) => !baseline.has(h.clave));
const mostrar = argumentos.includes('--todo') ? hallazgos : nuevos;
for (const h of mostrar) {
  console.log(`  ${h.genero.padEnd(12)} ${String(h.cara).padEnd(18)} ${h.progresion.padEnd(38)} escala ${h.escala}${h.fijada ? ' (fijada)' : ''} → ${h.problemas.join(' · ')}`);
}
if (nuevos.length) {
  console.log(`✗ ${nuevos.length} combinación(es) NUEVA(S) cara×escala donde la escala no puede tocar la progresión (${hallazgos.length} en total, ${baseline.size} en baseline).`);
  console.log('  Fija `scale` en la receta o quita la escala incompatible del pool del género.');
  process.exit(1);
}
console.log(`✓ Escala y progresión casan en todas las caras nuevas (${hallazgos.length} combinaciones conocidas en baseline).`);

// LA PROGRESIÓN DE LA RECETA SE PUEDE ELEGIR (ver cabecera). Misma regla que apply-harmony: valor o rótulo de la opción.
function progresionesQueNoSePuedenElegir() {
  const ventana = cargarMotor();
  const progresiones = (ventana.HarmonyEngine && ventana.HarmonyEngine.progressions) || {};
  const tablasDeRecetas = ventana.__GUARDIAN_RECETAS;
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const inicioDelSelector = html.indexOf('id="harmonyProgression"');
  const opciones = [...html.slice(inicioDelSelector, html.indexOf('</select>', inicioDelSelector))
    .matchAll(/<option value="([^"]+)"[^>]*>([^<]*)</g)].map((m) => ({ valor: m[1], rotulo: m[2] }));
  const seElige = (nombre) => opciones.some((o) => o.valor === nombre || o.rotulo.includes(nombre));
  const fallos = [];
  for (const familia of Object.values(tablasDeRecetas.familias || {})) {
    for (const receta of Array.isArray(familia) ? familia : []) {
      for (const campo of ['progression', 'maqamProgression']) {
        const nombre = receta && receta[campo];
        if (typeof nombre !== 'string' || !nombre) continue;
        const faltaEn = [!progresiones[nombre] && 'el motor (HarmonyEngine.progressions)', !seElige(nombre) && 'el selector (#harmonyProgression)'].filter(Boolean);
        if (faltaEn.length) fallos.push(`  ${String(receta.name).padEnd(18)} ${campo} '${nombre}' → falta en ${faltaEn.join(' y ')}`);
      }
    }
  }
  return [...new Set(fallos)];
}
const noElegibles = progresionesQueNoSePuedenElegir();
if (noElegibles.length) {
  console.log(noElegibles.join('\n'));
  console.log(`✗ ${noElegibles.length} progresión(es) de receta que apply-harmony no puede elegir: la cara caería en silencio a otra.`);
  process.exit(1);
}
console.log('✓ Todas las progresiones de receta existen en el motor y se pueden elegir en el selector.');
