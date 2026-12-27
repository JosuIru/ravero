#!/usr/bin/env node
/**
 * AUDITORÍA — ¿la batería que puede sonar en cada cara de banda cabe en su carta? (2026-11-21)
 * ============================================================================
 * El 21-11, con el código del día, 18 caras de banda incumplían la batería o el bajo de su carta, y casi todas por lo
 * mismo: la cara no nombraba batería y el sorteo del género le daba otra (funk:soul los fantasmas del modelo aprendido,
 * metal:power el galope, blues:shuffle el bo-diddley) o la nombraba y su propio patrón contradecía la carta (punk:dirge
 * doblaba la caja en el estribillo). Encontrarlas costó una grabación del arnés por canción (~25 s) y una noche.
 *
 * Esto lo mira SIN NAVEGADOR y en segundos: para cada cara de banda con carta toma la batería que declara (drumVariant)
 * o, si no declara, TODAS las que el sorteo le puede dar (la base del género y sus variantes que no son soloPorCara),
 * escribe con cada una una grabación sintética (16 compases de verso en groove y 16 de estribillo en peak) y la pasa
 * por los MISMOS medidores del lector cartas-de-idioma, solo con las comprobaciones de rejilla, pasos y golpes de
 * piezas de batería. Veredictos:
 *   CONTRADICE   la cara declara una batería y su carta no la admite (arreglo seguro: la cara o su patrón)
 *   SORTEO k/N   la cara no declara y solo k de las N que le pueden tocar cumplen (k < N: suerte de canción)
 *   INEXISTENTE  declara una variante que su género no tiene (suena la sorteada)
 * Es una COTA: no ve el modelo aprendido (funk), los rellenos, la máscara de fase ni los idiomas que escriben su propia
 * batería (reggae, ska, salsa: fuera), y reparte verso y estribillo a medias. Lo que diga aquí hay que confirmarlo en el
 * arnés: `npm run cartas -- --caras=genero:cara,… --canciones=1` (solo esas caras, fijadas).
 * CONTROL (21-11, sobre 86b2cc5da, el código de antes de los arreglos del día): marcó metal:power, funk:soul, rnb:slow-jam
 * y blues:shuffle, que el arnés había dado por malas, y metal:melodic-death, que sigue mal; con el código arreglado salen
 * limpias. NO vio punk:dirge ni metal:doom: su fallo era la proporción de estribillos y los rellenos del baterista.
 *
 * Uso: node scripts/audit/bateria-de-la-carta.js            (las caras con algo que mirar)
 *      node scripts/audit/bateria-de-la-carta.js --todas    (también las que cumplen)
 *      node scripts/audit/bateria-de-la-carta.js --genres=metal,funk
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const lector = require(path.join(RAIZ, 'scripts/eval/lectores/cartas-de-idioma.js'));
const rasgosDeLasCartas = require(path.join(RAIZ, 'scripts/lib/rasgos-de-las-cartas.js'));

const argumento = (nombre) => (process.argv.find((arg) => arg.startsWith(`--${nombre}=`)) || '').split('=')[1] || '';
const TODAS = process.argv.includes('--todas');
const FILTRO = argumento('genres').split(',').filter(Boolean);
// Géneros cuya batería escribe su propio idioma (reggae-idiom, SalsaIdiom): la tabla de banda no es la que suena.
const IDIOMA_PROPIO = new Set(['reggae', 'ska', 'salsa']);
const PIEZAS = /^(kick|snare|hihat|clap|ride|crash|tom)(\|(kick|snare|hihat|clap|ride|crash|tom))*$/;
const COMPASES_POR_SECCION = 16;

// Los datos del motor, cargados como los carga la página (IIFE que cuelga de window).
const contexto = { console };
contexto.window = contexto;
vm.createContext(contexto);
contexto.console = { ...console, log() {} };   // pattern-configs saluda al cargar
for (const archivo of ['src/config/pattern-configs.js', 'src/autodj/band-composer-data.js', 'src/autodj/variantes-de-bateria-de-banda.js', 'src/autocomposer/recetas-y-paletas-data.js']) {
  vm.runInContext(fs.readFileSync(path.join(RAIZ, archivo), 'utf8'), contexto, { filename: archivo });
}
const { DRUM_PATTERNS, BAND_DRUM_VARIANTS } = contexto.BandComposerData;
// La otra tabla de variantes (src/config/pattern-configs.js): el sorteo de la canción saca de las DOS (song-drum-variant,
// getVariantTable) y band-composer toca la de aquí encima del patrón de sección (conLaVarianteDeLaTablaElectronica).
const VARIANTES_ELECTRONICAS = contexto.GENRE_PATTERN_VARIATIONS || {};
const { RECIPE_FAMILIES, GENRE_RECIPE_FAMILY } = contexto.RecetasYPaletas;
const configuracion = fs.readFileSync(path.join(RAIZ, 'src/core/auto-composer-config.js'), 'utf8');
const GENEROS_DE_BANDA = JSON.parse((/AUTO_COMPOSER_REAL_BAND_GENRES = new Set\((\[[^\]]*\])\)/.exec(configuracion) || [])[1].replace(/'/g, '"'));

// Patrón de 16 pasos → la rejilla que graba el arnés.
const dibujo = (pasos) => (Array.isArray(pasos) ? Array.from({ length: 16 }, (unused, paso) => (Number(pasos[paso]) > 0 || pasos[paso] === true ? 'X' : '.')).join('') : null);
function filaDe(patron, fase) {
  const fila = { bpm: 120, swing: 0, fase, seccion: fase === 'peak' ? 'chorus' : 'verse', bateria: {}, rejillaBateria: {}, notas: {}, pistas: {} };
  for (const [pieza, pasos] of Object.entries(patron || {})) {
    if (!/^(kick|snare|hihat|clap|ride|crash|tom)$/.test(pieza)) continue;
    const rejilla = dibujo(pasos);
    if (!rejilla || !rejilla.includes('X')) continue;
    fila.rejillaBateria[pieza] = rejilla;
    fila.bateria[pieza] = rejilla.split('X').length - 1;
  }
  return fila;
}
// Lo que toca la banda en verso y estribillo con la variante `nombre`, como band-composer: la de la tabla de banda trae sus
// secciones; la de la tabla electrónica cambia el esqueleto sobre la sección base (bombo, caja, palma, perc) y, si la
// nombra la cara, también el charles —en el estribillo, el suyo MÁS el de la sección—.
function seccionesDe(genero, nombre, laNombraLaCara) {
  const base = DRUM_PATTERNS[genero] || DRUM_PATTERNS.rock || {};
  const seccionBase = (seccion) => base[seccion] || base.verse;
  if (nombre === 'base') return { verse: seccionBase('verse'), chorus: seccionBase('chorus') };
  const deBanda = (BAND_DRUM_VARIANTS[genero] || {})[nombre];
  if (deBanda) return { verse: deBanda.verse || seccionBase('verse'), chorus: deBanda.chorus || deBanda.verse || seccionBase('chorus') };
  const electronica = (VARIANTES_ELECTRONICAS[genero] || {})[nombre];
  if (!electronica || (electronica.soloPorCara && !laNombraLaCara)) return null;
  const encima = (seccion, seAbre) => {
    const patron = { ...seccionBase(seccion) };
    for (const pieza of laNombraLaCara ? ['kick', 'snare', 'hihat', 'clap', 'perc'] : ['kick', 'snare', 'clap', 'perc']) {
      if (!Array.isArray(electronica[pieza])) continue;
      patron[pieza] = seAbre && pieza === 'hihat' && Array.isArray(patron.hihat) ? electronica.hihat.map((golpe, paso) => (golpe || patron.hihat[paso] ? 1 : 0)) : electronica[pieza];
    }
    return patron;
  };
  return { verse: encima('verse', false), chorus: encima('chorus', true) };
}
// Las comprobaciones de batería de la carta de la cara, ya traducidas.
function comprobacionesDeBateria(genero, cara) {
  const carta = rasgosDeLasCartas.cartaDeLaCara(genero, cara);
  if (!carta) return null;
  return carta.rasgos.filter((rasgo) => rasgo.dimension === 'bateria').flatMap((rasgo) => rasgo.comprobaciones
    .filter((comprobacion) => ['rejilla', 'pasos', 'golpes'].includes(comprobacion.tipo)
      && (comprobacion.pieza ? PIEZAS.test(comprobacion.pieza) : (comprobacion.piezas || []).every((pieza) => PIEZAS.test(pieza))))
    .map((comprobacion) => ({ ...comprobacion, regla: rasgo.regla })));
}
function juzgarBateria(genero, nombre, comprobaciones, laNombraLaCara) {
  const secciones = seccionesDe(genero, nombre, laNombraLaCara);
  if (!secciones) return null;
  const filas = [...Array(COMPASES_POR_SECCION).fill(0).map(() => filaDe(secciones.verse, 'groove')), ...Array(COMPASES_POR_SECCION).fill(0).map(() => filaDe(secciones.chorus, 'peak'))];
  const grabacion = { genero, generoMotor: genero, cara: '(sintética)', porCompas: filas };
  const fallos = [];
  for (const comprobacion of comprobaciones) {
    const medida = lector.medir(comprobacion, grabacion, filas);
    if (medida.estado === 'no-cumple') fallos.push(`${comprobacion.texto || comprobacion.tipo}: ${medida.cifra}`);
  }
  return fallos;
}

const hallazgos = [];
for (const genero of GENEROS_DE_BANDA) {
  if (FILTRO.length && !FILTRO.includes(genero)) continue;
  if (IDIOMA_PROPIO.has(genero)) continue;
  const recetas = RECIPE_FAMILIES[GENRE_RECIPE_FAMILY[genero]] || [];
  const variantesDelGenero = BAND_DRUM_VARIANTS[genero] || {};
  const variantesElectronicas = VARIANTES_ELECTRONICAS[genero] || {};
  const sorteables = ['base', ...new Set([...Object.keys(variantesElectronicas), ...Object.keys(variantesDelGenero)])]
    .filter((nombre) => nombre === 'base' || !({ ...variantesElectronicas, ...variantesDelGenero }[nombre] || {}).soloPorCara);
  for (const receta of recetas) {
    const comprobaciones = comprobacionesDeBateria(genero, receta.name);
    if (!comprobaciones || !comprobaciones.length) continue;
    const declaradas = receta.drumVariant ? [].concat(receta.drumVariant) : null;
    if (declaradas) {
      for (const nombre of declaradas) {
        const fallos = juzgarBateria(genero, nombre, comprobaciones, true);
        if (fallos === null) hallazgos.push({ genero, cara: receta.name, veredicto: 'INEXISTENTE', detalle: `declara «${nombre}» y ${genero} no la tiene` });
        else if (fallos.length) hallazgos.push({ genero, cara: receta.name, veredicto: 'CONTRADICE', detalle: `«${nombre}» → ${fallos.join(' · ')}` });
        else if (TODAS) hallazgos.push({ genero, cara: receta.name, veredicto: 'cumple', detalle: `«${nombre}»` });
      }
      continue;
    }
    const juicios = sorteables.map((nombre) => ({ nombre, fallos: juzgarBateria(genero, nombre, comprobaciones, false) })).filter((juicio) => juicio.fallos !== null);
    const buenas = juicios.filter((juicio) => !juicio.fallos.length).map((juicio) => juicio.nombre);
    if (buenas.length < juicios.length || TODAS) {
      hallazgos.push({ genero, cara: receta.name, veredicto: buenas.length === juicios.length ? 'cumple' : `SORTEO ${buenas.length}/${juicios.length}`,
        detalle: buenas.length ? `cumplen: ${buenas.join(', ')}` : `ninguna cumple; p. ej. «${juicios[0].nombre}» → ${juicios[0].fallos.join(' · ')}` });
    }
  }
}
const orden = (veredicto) => (veredicto === 'CONTRADICE' ? 0 : veredicto === 'INEXISTENTE' ? 1 : veredicto.startsWith('SORTEO 0') ? 2 : veredicto.startsWith('SORTEO') ? 3 : 4);
hallazgos.sort((uno, otro) => orden(uno.veredicto) - orden(otro.veredicto) || uno.genero.localeCompare(otro.genero));
for (const hallazgo of hallazgos) console.log(`${hallazgo.veredicto.padEnd(12)} ${`${hallazgo.genero}:${hallazgo.cara}`.padEnd(32)} ${hallazgo.detalle.slice(0, 220)}`);
const cuenta = (prefijo) => hallazgos.filter((hallazgo) => hallazgo.veredicto.startsWith(prefijo)).length;
console.log(`\n${cuenta('CONTRADICE')} contradicen su carta · ${cuenta('INEXISTENTE')} piden una variante que no existe · ${cuenta('SORTEO')} dependen del sorteo (${hallazgos.filter((hallazgo) => hallazgo.veredicto.startsWith('SORTEO 0')).length} sin ninguna buena)`);
