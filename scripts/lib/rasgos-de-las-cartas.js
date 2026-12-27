/**
 * RASGOS DE LAS CARTAS — las cartas de idioma leídas a una forma común (2026-10-29)
 * ================================================================================================
 * docs/caras/cartas/<familia>.json describe 511 caras con `rasgos medibles`, pero en TEXTO LIBRE:
 * «X...X...X...X... en ≥90 % de compases», «chords/synth_stab ∈ {rhodes, pad}», «118-122», «MIDI 26-43».
 * Nada comprobaba que el motor los cumpla. Este módulo traduce cada rasgo a cero o más COMPROBACIONES de
 * un tipo conocido, con sus parámetros, y solo las que puede leer de lo que el arnés de canción YA graba
 * (bpm, swing, rejilla de batería, notas por pista con paso/altura/duración, timbre resuelto, armonía).
 * Lo que no sabe traducir queda NO MEDIBLE con su razón — nunca un veredicto inventado: un parser que se
 * pasa de listo convierte una frase en una cifra falsa y la vara acusa al motor de algo que la carta no dice.
 *
 *   const rasgos = require('./rasgos-de-las-cartas');
 *   rasgos.rasgosDeLaCara('house', 'deep')   // [{ dimension, regla, valor, comprobaciones: [...], noMedible }]
 *   rasgos.leerTodas()                        // las 511 caras, cada rasgo normalizado
 *
 * Tipos de comprobación (los mide scripts/eval/lectores/cartas-de-idioma.js):
 *   tempo {min,max}                BPM mediano en groove/peak
 *   swing {min,max}                % MPC ≈ 50 + 15·state.swing (sin la plantilla de groove: aproximado)
 *   rejilla {pieza,patrones,fraccion}  dibujo exacto (uno de los patrones) de 16 pasos (batería o ataques de una pista melódica)
 *   pasos {pieza,alternativas,minPasos,fraccion}  los pasos pedidos llevan golpe/ataque (contiene, no exacto)
 *         con nunca:true             ninguno de esos pasos lleva golpe/ataque («kick nunca en 4 y 12»)
 *   golpes {piezas,min,max,fraccion}     golpes de batería por compás (suma de piezas)
 *   ataques {pistas,min,max,media}       ataques (pasos distintos con nota) por compás de una pista
 *   timbre {pistas,permitidos,fraccion}  el banco/preset resuelto de la pista está en la lista
 *         con deTodos:true           la fracción es de TODOS los compases («cello activo ≥80 % de compases»), no de los que suena la pista
 *   timbreProhibido {pistas,prohibidos}  ese banco no suena ningún compás
 *   presencia {pistas,min,max,soloElla?,ambito?}  fracción de compases en que suena alguna de las pistas («strings activos ≥70 %»,
 *                                  «bass silencioso» = max; soloElla: suena ella y ninguna otra melódica); ambito 'cancion' = toda la
 *                                  canción, 'secciones' = fracción de secciones en que suena (sin ámbito: groove/peak o su sección)
 *   escala {escalas}               escala del motor (moda en groove/peak)
 *   registro {pistas,min,max,media}      alturas MIDI de las pistas
 *   duracion {pistas,umbral,sentido,fraccion|media} duración de notas en pasos
 *   fueraDeTiempos {pistas,pasos,min,max} fracción de ataques fuera de esos pasos
 *   clasesPorAcorde {minClases,fraccion} clases de altura simultáneas en las pistas de acordes
 *   raices {max,min?,ventana|porSeccion+fraccion}  raíces de acorde distintas (la que sonó) por ventana de compases o por sección
 *   clasesDentro {pistas,clases,fraccion} clases de altura (sobre la tónica) dentro del conjunto; clases 'escala' = la del compás
 *   clasesPresentes {pistas,clases,fraccion} esas clases suenan en la fracción de compases; pistas ['*'] = todas las melódicas
 *   intervalos {pistas,semitonos,ascendentes?,sentido,fraccion}  saltos entre notas seguidas de la melodía (lista o {desde})
 *   alturasPorCompas {pistas,min|max,fraccion}  clases de altura distintas de la melodía por compás
 *   ambito {pistas,min,max,ventana}  ámbito mediano (semitonos) de la melodía por ventana de 4 compases (1 si «por compás»)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const CARPETA_CARTAS = path.join(RAIZ, 'docs', 'caras', 'cartas');

// ---------- vocabulario de pistas, piezas e instrumentos ----------
const PISTAS = ['lead', 'bass', 'chords', 'pad', 'arp', 'keys', 'guitar_rhythm', 'instrument', 'synth_stab', 'strings', 'brass', 'winds', 'flute', 'melody'];
// Palabras de las cartas que nombran una pista melódica (orden: lo más específico primero).
const PALABRAS_DE_PISTA = [
  [/\bguitar_rhythm\b|guitarra r[ií]tmica|\bguitarras?\b/i, 'guitar_rhythm'],
  [/\bsynth_stab\b|\bstabs?\b/i, 'synth_stab'],
  [/\bbassBank\b|\bbass\b|\bbajo\b|\b808\b/i, 'bass'],
  [/\blead\b|\bsolista\b/i, 'lead'],
  [/\bchords\b/i, 'chords'],
  [/\bkeys\b/i, 'keys'],
  [/\bpad\b/i, 'pad'],
  [/\barp\b/i, 'arp'],
  [/\binstrument\b/i, 'instrument'],
  [/\bstrings\b/i, 'strings'],
  [/\bbrass\b/i, 'brass'],
  [/\bwinds\b/i, 'winds'],
];
const PIEZAS = [
  [/\bkick\b|\bbombo\b|\bcaj[oó]n\b/i, 'kick'],
  [/\bsnare(-rim)?\b|\bcaja\b/i, 'snare'],
  [/\bhi-?hat\b|\bcharles\b/i, 'hihat'],
  [/\bclap\b|\bpalmas\b/i, 'clap'],
  [/\bride\b/i, 'ride'],
  [/\bcrash\b/i, 'crash'],
];
const PIEZAS_DE_BATERIA = new Set(['kick', 'snare', 'hihat', 'clap', 'ride', 'crash', 'tom']);

const ESCALAS = [
  [/d[oó]ric[oa]|\bdorian\b/i, ['dorian']],
  [/fr[ií]gi[oa][ -](?:dominante|mayor)|\bhijaz\b/i, ['phrygianDominant', 'arabic', 'phrygian']],
  [/fr[ií]gi[oa]|\bphrygian\b/i, ['phrygian']],
  [/mixolidi[oa]|\bmixolydian\b/i, ['mixolydian']],
  [/\blidi[oa]\b|\blydian\b/i, ['lydian']],
  [/menor arm[oó]nica|harmonic ?minor/i, ['harmonicMinor']],
  // + LAS PENTATÓNICAS (2026-11-24, juez: boom-bap en pentatónica menor suspendía «modo menor o dórico»): la pentatónica
  // menor son cinco notas DE la menor (y de la dórica); la mayor, de la mayor. Quien pide «modo menor» no la excluye.
  [/\bmenor\b|\bminor\b|e[oó]li[oa]|aeolian/i, ['minor', 'aeolian', 'harmonicMinor', 'melodicMinor', 'minorPentatonic', 'pentatonicMinor']],
  [/\bmayor\b|\bmajor\b|j[oó]ni[oa]|ionian/i, ['major', 'ionian', 'majorPentatonic', 'pentatonicMajor']],
];

const normalizarId = (texto) => String(texto || '').toLowerCase().replace(/[\s_-]/g, '');

// VOCABULARIO DE INSTRUMENTOS: bancos reales + sus alias + presets de sinte. Un nombre de la carta que no está
// aquí («flauta de madera», «rave stab») no se convierte en comprobación: el motor no puede llamarlo así.
let vocabularioEnCache = null;
function vocabularioDelMotor() {
  if (vocabularioEnCache) return vocabularioEnCache;
  const ventana = {};
  const caja = { window: ventana, console: { log() {}, warn() {}, error() {} } };
  caja.globalThis = caja;
  try { vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'src/config/instruments-real.js'), 'utf8'), caja, { timeout: 5000 }); } catch (error) { /* se sigue con lo cargado */ }
  const ids = new Map();   // id normalizado → id canónico
  for (const clave of Object.keys(ventana.INSTRUMENT_REAL_SAMPLER_BANKS || {})) ids.set(normalizarId(clave), clave);
  for (const [alias, destino] of Object.entries(ventana.REAL_INSTRUMENT_PRESET_ALIASES || {})) ids.set(normalizarId(alias), destino);
  try {
    const app = fs.readFileSync(path.join(RAIZ, 'app.js'), 'utf8');
    const lista = /VALID_INSTRUMENT_PRESETS\s*=\s*(\[[^\]]*\])/.exec(app);
    if (lista) for (const preset of JSON.parse(lista[1].replace(/'/g, '"'))) ids.set(normalizarId(preset), preset);
  } catch (error) { /* sin presets de sinte el vocabulario es solo de bancos */ }
  for (const generico of ['piano', 'epiano', 'rhodes', 'sub', 'pad', 'supersaw', 'acid', 'reese', 'pluck', 'bell']) if (!ids.has(generico)) ids.set(generico, generico);
  vocabularioEnCache = ids;
  return ids;
}

// Un nombre de instrumento de la carta, canonizado contra el vocabulario; null si no es del motor.
// «keys = cuerdas» es la SECCIÓN de cuerdas (2026-12-05, metal:power: sonaba strings-ensemble y el juez pedía un banco
// que empezara por «cuerdas», los de cuerda pulsada modelada). La palabra de familia en castellano va a su prefijo de banco.
const FAMILIA_EN_CASTELLANO = { cuerdas: 'strings' };
function instrumentoConocido(nombreDeLaCarta, vocabulario) {
  const nombre = FAMILIA_EN_CASTELLANO[normalizarId(nombreDeLaCarta)] || nombreDeLaCarta;
  const limpio = normalizarId(String(nombre).replace(/\*$/, ''));
  if (!limpio || !/^[a-z0-9]+$/.test(limpio)) return null;
  if (vocabulario.has(limpio)) return vocabulario.get(limpio);
  // Prefijo de familia («epiano-*», «epiano» → epiano-cp80/epiano-pianet): vale si algún id lo contiene.
  for (const id of vocabulario.keys()) if (id.startsWith(limpio) && limpio.length >= 4) return String(nombre).replace(/\*$/, '').replace(/-$/, '');
  return null;
}

// ---------- utilidades de lectura de cifras ----------
const numero = (texto) => Number(String(texto).replace(',', '.'));
const fraccionDe = (texto) => {
  const hallado = /[≥>]\s*(\d+(?:[.,]\d+)?)\s*%/.exec(texto);
  return hallado ? numero(hallado[1]) / 100 : null;
};
// «no-pad», «no-pad/bajo» NIEGAN la pista (2026-12-18, ambient nocturno: «notas en pistas melódicas no-pad» se medía EN el pad).
const pistasNombradas = (texto) => {
  const negadas = String(texto || '').match(/\bno-[a-záéíóúñ_]+(?:\/[a-záéíóúñ_]+)*/gi) || [];
  const sinNegadas = negadas.reduce((resto, negada) => resto.replace(negada, ' '), String(texto || ''));
  const quitadas = new Set(negadas.flatMap((negada) => PALABRAS_DE_PISTA.filter(([patron]) => patron.test(negada.replace(/^no-/i, '').replace(/\//g, ' '))).map(([, pista]) => pista)));
  return PALABRAS_DE_PISTA.filter(([patron]) => patron.test(sinNegadas)).map(([, pista]) => pista).filter((pista) => !quitadas.has(pista));
};
const piezasNombradas = (texto) => PIEZAS.filter(([patron]) => patron.test(texto)).map(([, pieza]) => pieza);
const pasosDe = (texto) => texto.split(/\s*(?:,|\by\b)\s*/).map((parte) => parte.replace(/[{}\s]/g, '')).filter((parte) => /^\d{1,2}$/.test(parte)).map(Number);
// Cota «≥N», «≤N», «N-M», «= N» o «N» suelto: devuelve {min,max} o null.
function cota(texto) {
  const rango = /(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)/.exec(texto);
  if (rango) return { min: numero(rango[1]), max: numero(rango[2]) };
  const mayor = /[≥>]\s*(\d+(?:[.,]\d+)?)/.exec(texto);
  if (mayor) return { min: numero(mayor[1]), max: Infinity };
  const menor = /[≤<]\s*(\d+(?:[.,]\d+)?)/.exec(texto);
  if (menor) return { min: -Infinity, max: numero(menor[1]) };
  const exacto = /(?:^|=\s*|\s)(\d+(?:[.,]\d+)?)(?=\s|\/|$)/.exec(texto);
  if (exacto) return { min: numero(exacto[1]), max: numero(exacto[1]) };
  return null;
}

// ---------- extractores: cada uno mira un trozo del valor y devuelve comprobaciones ----------
function extraerTempo(rasgo) {
  const { medida, valor } = rasgo;
  if (/puntillo|corcheas|ciclos|notas\/s|duraci[oó]n|al final|swing/i.test(medida)) return [];
  if (!/BPM|negra\/min|tiempos\/min|negra\b/i.test(medida)) return [];
  // «C32: 185–220 · C16: 92–110»: la carta da el tempo en las dos proyecciones de la clave; vale cualquiera.
  if (/C32|C16/.test(valor)) {
    const rangos = [...valor.matchAll(/(\d{2,3})\s*[-–]\s*(\d{2,3})/g)].map((hallado) => ({ min: numero(hallado[1]), max: numero(hallado[2]) }));
    if (rangos.length) return [{ tipo: 'tempo', min: rangos[0].min, max: rangos[0].max, alternativas: rangos, texto: valor }];
  }
  const rango = /(\d{2,3}(?:[.,]\d+)?)\s*[-–]\s*(\d{2,3}(?:[.,]\d+)?)/.exec(valor);
  if (rango) {
    const min = numero(rango[1]); const max = numero(rango[2]);
    if (min >= 30 && max <= 260 && min <= max) {
      // «85–105 (o 140–150 en medio tiempo)»: la carta acepta las dos lecturas. «real; motor 101-110» NO es alternativa.
      const otra = /\(\s*o\s+(\d{2,3})\s*[-–]\s*(\d{2,3})/.exec(valor);
      const alternativas = otra ? [{ min, max }, { min: numero(otra[1]), max: numero(otra[2]) }] : undefined;
      return [{ tipo: 'tempo', min, max, alternativas, texto: otra ? `${rango[0]} ${otra[0]})` : rango[0] }];
    }
  }
  const suelto = /^[~≈]?\s*(\d{2,3})\b/.exec(valor.trim());
  if (suelto && numero(suelto[1]) >= 30 && numero(suelto[1]) <= 260) {
    const centro = numero(suelto[1]);
    return [{ tipo: 'tempo', min: Math.round(centro * 0.96), max: Math.round(centro * 1.04), texto: `${suelto[0]} (±4 %)` }];
  }
  return [];
}

function extraerSwing(rasgo) {
  const contexto = `${rasgo.regla} ${rasgo.medida}`;
  if (!/swing|desplazamiento medio de los pasos impares/i.test(contexto) && !/swing/i.test(rasgo.valor)) return [];
  const trozo = /swing/i.test(rasgo.valor) ? rasgo.valor.slice(rasgo.valor.search(/swing/i)) : rasgo.valor;
  const RANGO_EN_PORCENTAJE = /(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*%/;
  // «56-62 % (el swing de la MPC…)»: la cifra va DELANTE de la palabra; si tras ella no hay rango, el del valor entero.
  const rango = RANGO_EN_PORCENTAJE.exec(trozo) || (/desplazamiento medio de los pasos impares/i.test(rasgo.medida) ? RANGO_EN_PORCENTAJE.exec(rasgo.valor) : null);
  const aPorcentaje = (valor) => (valor < 1.5 ? valor * 100 : valor);
  if (rango) {
    const min = aPorcentaje(numero(rango[1])); const max = aPorcentaje(numero(rango[2]));
    // «swing 0-10 %»: por debajo de 50 no es % MPC (50 = recto) sino CANTIDAD de swing del motor (0-1) → a MPC con la misma fórmula.
    if (max < 50) return [{ tipo: 'swing', min: 50 + 15 * (min / 100), max: 50 + 15 * (max / 100), texto: `${rango[0]} (cantidad de swing → MPC)` }];
    return [{ tipo: 'swing', min, max, texto: rango[0] }];
  }
  const cotaSwing = /swing\s*([≤≥])\s*(\d+(?:[.,]\d+)?)/i.exec(trozo);
  // «swing ≥0,6 en las lentas» (soul/classic-soul, 11-17): la cota vale solo para las baladas, y el arnés no sabe si ESTA
  // canción lo es; aplicada a todas, un soul de 95 BPM con corcheas rectas «no cumplía». Condicional → no se comprueba.
  if (cotaSwing && /^\s*en (?:las )?(?:lentas|baladas)/i.test(trozo.slice(cotaSwing.index + cotaSwing[0].length))) return [];
  // «60-90; si ternario, swing ≥0,62» (gospel/coro-domingo, 11-30): la cota es solo para la versión en 12/8 y la carta deja
  // libre «4/4 o 12/8»; aplicada siempre, un himno en 4/4 recto «no cumplía» (0 % de carta por una condición que no pide).
  if (cotaSwing && /\bsi\s+(?:es\s+|va\s+en\s+)?ternari[oa][,:]?\s*$/i.test(rasgo.valor.slice(0, rasgo.valor.search(/swing/i)))) return [];
  if (cotaSwing) {
    const limite = aPorcentaje(numero(cotaSwing[2]));
    return [{ tipo: 'swing', min: cotaSwing[1] === '≥' ? limite : 0, max: cotaSwing[1] === '≤' ? limite : 100, texto: cotaSwing[0] }];
  }
  return [];
}

// EL PLATO QUE LLEVA EL TIEMPO ES CHARLES O RIDE (2026-11-21, carta de blues shuffle: «charles/ride en corcheas swing»
// y el valor solo nombraba el hihat). En el solo el batería pasa las corcheas al ride —lo que la regla admite— y el
// lector, que miraba solo el charles, daba 0 % en esos compases. Si la regla nombra los dos platos, la pieza es
// 'hihat|ride': cada compás cuenta el plato que más suena (cartas-de-idioma.js, golpesDe).
const CHARLES_O_RIDE = /(charles|hi-?hat)\s*\/\s*ride|ride\s*\/\s*(charles|hi-?hat)/i;
// …Y SIEMPRE QUE EL CHARLES LLEVE EL TIEMPO (2026-11-21, arnés con la cara fijada: en el estribillo la banda pasa el tiempo
// al ride —classic-rock, ride a corcheas y sin charles; pop:dance, ride a contratiempo y el pie del charles en 2 y 4—, y
// las cartas que piden «hihat X.X.X.X.X.X.X.X.» o «hihat 2,6,10,14» daban 48 % con la batería que piden). Un dibujo o unos
// pasos de charles son el plato que lleva el tiempo: cuenta el que más suena. Fuera, lo que habla del charles en sí: abierto,
// cerrado, el pie (pedal) o «sin ride».
const DEL_CHARLES_EN_SI = /abiert|cerrad|pedal|pie\b|sin ride|chick/i;
function sujetoDelTrozo(trozo, rasgo) {
  const sujeto = sujetoDelTrozoSinPlatos(trozo, rasgo);
  if (sujeto !== 'hihat') return sujeto;
  const texto = `${(rasgo && rasgo.regla) || ''} ${(rasgo && rasgo.valor) || ''}`;
  return CHARLES_O_RIDE.test(texto) || !DEL_CHARLES_EN_SI.test(`${trozo} ${(rasgo && rasgo.regla) || ''}`) ? 'hihat|ride' : sujeto;
}

// Pieza o pista a la que se refiere un trozo: la palabra justo antes, si no la del contexto del rasgo.
function sujetoDelTrozoSinPlatos(trozo, rasgo) {
  // LA PIEZA PEGADA AL DIBUJO MANDA (2026-11-07, carta de indie: «hihat 16/16 o kick X...X...X...X... con snare 4,12»).
  // Cortando en el primer dígito, el dibujo del bombo se le asignaba al charles («hihat X...X...X...X...»: 0 % en
  // una cara que toca el motorik que pide). Si justo delante del dibujo hay una pieza o pista nombrada, es la suya.
  const delante = trozo.replace(/[X.x]{16}\s*$/, '');
  const palabraPegada = (/([^\s·;,:()]+)\s*:?\s*$/.exec(delante) || [])[1] || '';
  const piezaPegada = piezasNombradas(palabraPegada);
  if (piezaPegada.length === 1) return piezaPegada[0];
  const pistaPegada = pistasNombradas(palabraPegada);
  if (pistaPegada.length === 1) return pistaPegada[0];
  const antes = trozo.split(/[X.x]{16}|\d/)[0];
  const piezas = piezasNombradas(antes);
  if (piezas.length === 1) return piezas[0];
  const pistas = pistasNombradas(antes);
  if (pistas.length === 1) return pistas[0];
  if (piezas.length || pistas.length) return null;
  const comillas = /'([a-z_]+)'/.exec(rasgo.medida);
  if (comillas && (PIEZAS_DE_BATERIA.has(comillas[1]) || PISTAS.includes(comillas[1]))) return comillas[1];
  if (rasgo.dimension === 'bajo') return 'bass';
  const deContexto = piezasNombradas(rasgo.medida);
  if (deContexto.length === 1 && rasgo.dimension === 'bateria') return deContexto[0];
  const pistasDeContexto = pistasNombradas(rasgo.medida);
  if (pistasDeContexto.length === 1) return pistasDeContexto[0];
  if (deContexto.length === 1) return deContexto[0];
  return null;
}

// EL PORCENTAJE QUE TIENE SU PROPIA PIEZA (2026-12-26, rock classic-rock: «kick X.......X.X..... · snare … · hihat …; ≥75 % de
// compases con caja en 4 y 12»). El 75 % es de la caja en 2 y 4, y se repartía a los tres dibujos como si pidieran la rejilla
// exacta: medido, la caja está en 4 y 12 en 70 de 76 compases (92 %) y salía «67 %» porque un redoble de fin de frase ya no es el
// dibujo pelado. La cláusula se juzga con su pieza y sus pasos (extraerPasos); los dibujos, con la fracción de siempre.
const PORCENTAJE_CON_PIEZA = /[≥>]\s*(\d+(?:[.,]\d+)?)\s*%\s*de\s+compases\s+con\s+([a-záéíóúñ_]+)\s+en\s+(\d{1,2}(?:\s*(?:,|\by\b)\s*\d{1,2})+)/i;

function extraerRejillas(trozo, rasgo) {
  const salida = [];
  const patron = /[X.x]{16}/g;
  let hallado;
  let finAnterior = 0;
  while ((hallado = patron.exec(trozo)) !== null) {
    const dibujo = hallado[0].toUpperCase();
    // «(≥6 golpes en un compás, p. ej. X.XXX.X.X.XXX.X.)» (2026-11-21, juez: dark:marcha 0 %): el dibujo es un EJEMPLO
    // del recuento, no la rejilla exacta que se pide. Lo juzga extraerGolpes.
    if (/(?:p\.\s*ej\.|por ejemplo|e\.\s*g\.)\s*$/i.test(trozo.slice(Math.max(0, hallado.index - 14), hallado.index))) { finAnterior = hallado.index + 16; continue; }
    // «kick X.........X..... (o X......X..X.....)»: el segundo dibujo es OTRA forma válida del mismo, no otro rasgo.
    if (salida.length && /\(?\s*o\s*$/.test(trozo.slice(finAnterior, hallado.index))) {
      salida[salida.length - 1].patrones.push(dibujo);
      finAnterior = hallado.index + 16;
      continue;
    }
    finAnterior = hallado.index + 16;
    const pieza = sujetoDelTrozo(trozo.slice(0, hallado.index + 16), rasgo);
    if (!pieza) continue;
    // «≥1 sección de 4-8 compases kick … · snare …» con la medida «sección con snare solo en paso 8» (metalcore): se pide
    // una RACHA, no una fracción, y la pieza que se juzga es la que nombra la medida (el dibujo de las otras es el ejemplo).
    const seccionPedida = /≥\s*1\s+secci[oó]n de\s*(\d+)/i.exec(rasgo.valor || '');
    if (seccionPedida) {
      const piezasDeLaMedida = piezasNombradas(rasgo.medida || '');
      if (piezasDeLaMedida.length && !piezasDeLaMedida.includes(pieza)) continue;
      salida.push({ tipo: 'rejilla', pieza, patrones: [dibujo], racha: Number(seccionPedida[1]), fraccion: 0.5, texto: hallado[0] });
      continue;
    }
    // «kick X.........X..... con golpe extra en {3,6,7,11}» / «(±1 golpe extra en 2/7/11)» (2026-12-25, juez: breakbeat
    // nuskool al 0 % con el bombo en 0, 3 y 10, que es lo que la carta describe): el dibujo con UNO de esos golpes de más
    // es también el dibujo pedido. Antes solo valía la rejilla desnuda y la frase de los extras no la leía nadie.
    const extrasPedidos = /^\s*\(?\s*(?:±\s*1\s+|con\s+)golpe extra en\s*\{?\s*(\d+(?:\s*[,/]\s*\d+)*)/i.exec(trozo.slice(hallado.index + 16));
    const conUnGolpeDeMas = extrasPedidos
      ? extrasPedidos[1].split(/[,/]/).map((paso) => Number(paso)).filter((paso) => paso >= 0 && paso < 16 && dibujo[paso] === '.')
        .map((paso) => `${dibujo.slice(0, paso)}X${dibujo.slice(paso + 1)}`)
      : [];
    // «Bombo a negras (four-on-the-floor) SIN HUECOS» (2026-12-26, juez: deephouse deep al 89,5 % con las cuatro negras en 45
    // de 48 compases; ya se había corregido a mano en las cartas de edm): lo que se pide es que no falte ninguna negra. El
    // remate de fin de frase, con un golpe de MÁS, no abre un hueco y la rejilla exacta lo suspendía.
    if (/sin huecos/i.test(rasgo.regla || '') && dibujo === 'X...X...X...X...') {
      salida.push({ tipo: 'pasos', pieza, alternativas: [[0, 4, 8, 12]], fraccion: fraccionDe(trozo) ?? fraccionDe(rasgo.valor) ?? 0.5, texto: hallado[0] });
      continue;
    }
    salida.push({ tipo: 'rejilla', pieza, patrones: [dibujo, ...conUnGolpeDeMas], fraccion: fraccionDe(trozo) ?? fraccionDe(String(rasgo.valor || '').replace(PORCENTAJE_CON_PIEZA, '')) ?? 0.5, texto: hallado[0] });
  }
  return salida;
}

function extraerPasos(trozoCrudo, rasgo) {
  if (/[X.x]{16}|C32|ciclo|tresillo|%\s*fuera|fuera de|impares|periodo/i.test(trozoCrudo)) return [];
  // «kick nunca en 4 y 12»: los pasos son PROHIBIDOS (se cumple si ninguno suena), no pedidos.
  // LOS GOLPES DE LA DARBUKA Y LAS CLASES DE ALTURA NO SON PASOS DEL BOMBO (2026-12-05, asiandub:bazar al 33 %): «kick (dum)
  // en {0,8}; tek en {2,6,12}» se leía como «kick en 2,6,12» —el tek es el golpe agudo de la darbuka, que no está en la
  // rejilla del kit— y «{0,1,4,5,7,8,10}: pc 1 y pc 4 presentes…» como «lead en los pasos 0,1,4,5,7,8,10». El apodo entre
  // paréntesis se quita, el tek no se juzga y la lista de clases la lee extraerClasesPresentes.
  const conSuPieza = PORCENTAJE_CON_PIEZA.exec(trozoCrudo);
  if (conSuPieza) {
    const [piezaDelPorcentaje] = piezasNombradas(conSuPieza[2]);
    return piezaDelPorcentaje ? [{ tipo: 'pasos', pieza: piezaDelPorcentaje, alternativas: [pasosDe(conSuPieza[3])], fraccion: numero(conSuPieza[1]) / 100, texto: conSuPieza[0] }] : [];
  }
  if (/^\s*(tek|tak|ka)\b/i.test(trozoCrudo) || /\bpc\s*\d/i.test(trozoCrudo)) return [];
  const sinApodo = trozoCrudo.replace(/\s*\((?:dum|doum|tek|tak)\)/i, '');
  const nunca = /\bnunca\b/i.test(sinApodo);
  const trozo = nunca ? sinApodo.replace(/\s*\bnunca\b/i, '') : sinApodo;
  // «kick 0,4,8,12», «kick en {0,8}», «clap X en 4 y 12», «kick ⊇ {0,8}», «ataques en 0 y 8, o en 0,4,8,12»
  // «snare 8», «kick 0 (+10)»: un número suelto tras la pieza es un PASO (el recuento lleva signo, rango o «golpes»).
  const LISTA = '\\{?\\d{1,2}(?:\\s*(?:,|\\by\\b)\\s*\\d{1,2})*\\}?';
  const forma = new RegExp(`^\\s*([a-zA-Zá-úñ_+-]+?)?\\s*(?:X\\s*)?(?:en(?: el paso)?|⊇|:)?\\s*(${LISTA})(?![\\d.,]*\\s*(?:[-–]|\\/|golpes|ataques|notas|X\\b|%|pasos\\b|semitonos|MIDI))(.*)$`);
  const encontrado = forma.exec(trozo);
  if (!encontrado) return [];
  if (encontrado[1] && /-pie$/i.test(encontrado[1])) return [];   // el charles de pie no es la rejilla del charles
  // «clases {0,7,10,3}» son clases de ALTURA (raíz, quinta, séptima, tercera), no pasos de la rejilla (2026-11-20, asiandub
  // steppers: el juez pedía «bass en 0,7,10,3» y lo daba por incumplido en el 100 % de los compases).
  if (encontrado[1] && /^clases$/i.test(encontrado[1].trim())) return [];
  const resto = encontrado[3] || '';
  const alternativas = [pasosDe(encontrado[2])];
  // Un número SUELTO solo es un paso si lo precede una pieza o pista y no sigue nada que lo cualifique
  // («snare 8», «kick 0 (+10)»); «0 cambios», «compás 1: …», «1 raíz» son otra cosa.
  if (alternativas[0].length === 1 && !/\{/.test(encontrado[2])) {
    const sujeto = encontrado[1] || '';
    const nombraSujeto = piezasNombradas(sujeto).length || pistasNombradas(sujeto).length || /^(en|pasos?)$/i.test(sujeto.trim());
    if (!nombraSujeto || !/^\s*(?:\(|$|en\s*[≥>]|\(y\s)/.test(resto)) return [];
  }
  // «snare en {3,6,11,14} ≤60 % de compases o snare en 8» (2026-11-21, juez: reggaeton:trapeton): la cota es un TECHO
  // —el dembow, como mucho a ratos— y lo que sigue a la «o» es otra salida (medio tiempo). Sin leerlo, el techo se
  // perdía y quedaba «≥50 % con el dembow entero»: lo contrario de lo que pide la carta (0 % salía ✗).
  const techo = /^\s*[≤<]\s*(\d+(?:[.,]\d+)?)\s*%(?:\s*de\s+compases)?(.*)$/i.exec(resto);
  if (techo && !nunca) {
    const piezaDelTecho = sujetoDelTrozo(trozo, rasgo);
    if (!piezaDelTecho) return [];
    const otraSalida = /^\s*,?\s*o\s+(.+)$/i.exec(techo[2]);
    const otra = otraSalida ? extraerPasos(otraSalida[1], rasgo) : [];
    if (otraSalida && otra.length !== 1) return [];   // la otra salida no se lee → no se juzga a medias
    return [{ tipo: 'pasos', pieza: piezaDelTecho, alternativas, fraccionMax: numero(techo[1]) / 100, oTambien: otra[0], texto: trozo.trim() }];
  }
  if (/^\s*,?\s*o\b/.test(resto)) {
    const otra = new RegExp(`^\\s*,?\\s*o\\s+(?:en\\s+)?(${LISTA})(?![\\d.,]*\\s*[a-zá-ú])`).exec(resto);
    if (!otra) return [];   // «o 16avos rodantes»: la otra lectura no es una lista de pasos → no se juzga a medias
    alternativas.push(pasosDe(otra[1]));
  }
  if (alternativas.some((pasos) => !pasos.length || pasos.some((paso) => paso > 15))) return [];
  const pieza = sujetoDelTrozo(trozo, rasgo);
  if (!pieza) return [];
  // «pasos 2,6,10,14 (≥3 de 4 por compás)»: basta con N de los pedidos.
  const parcial = /≥\s*(\d+)\s*de\s*(\d+)/.exec(resto);
  if (nunca) return [{ tipo: 'pasos', pieza, alternativas, nunca: true, fraccion: fraccionDe(trozo) ?? 0.9, texto: trozoCrudo.trim() }];
  return [{ tipo: 'pasos', pieza, alternativas, minPasos: parcial ? Number(parcial[1]) : undefined, fraccion: fraccionDe(trozo) ?? 0.5, texto: trozo.trim() }];
}

function extraerGolpes(trozo, rasgo) {
  // «kick+snare = 0 golpes/compás en ≥90 %», «hihat ≤2/compás», «snare ≥6 X/compás», «bombo ≤3», «hihat ≥14/16», «hihat 8-12»
  // «snare con ≥1 redoble (≥6 golpes en un compás, p. ej. …) cada 2 compases» (2026-11-21, dark:marcha): un compás de
  // cada N con al menos M golpes de esa pieza.
  const redoble = /^\s*(snare|caja|tom|kick|bombo)\s+con\s+≥?\s*\d+\s+redobles?\s*\(\s*≥\s*(\d{1,2})\s*golpes en un compás[^)]*\)\s*cada\s*(\d+)\s*compases/i.exec(trozo);
  if (redoble) {
    const piezaDelRedoble = piezasNombradas(redoble[1]);
    if (piezaDelRedoble.length === 1) return [{ tipo: 'golpes', piezas: piezaDelRedoble, min: Number(redoble[2]), max: Infinity, fraccion: 1 / Number(redoble[3]), texto: redoble[0].trim() }];
  }
  const forma = /^\s*((?:kick|snare|hihat|clap|bombo|caja|charles|palmas)(?:\s*\+\s*(?:kick|snare|hihat|clap|bombo|caja|charles|palmas))*)\s*(=|≤|≥|<|>)?\s*(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?\s*(?:X|golpes?)?\s*(\/\s*(?:16|compás))?/i;
  const encontrado = forma.exec(trozo);
  if (!encontrado) {
    // valor que es solo una cifra y la medida habla de golpes por compás: todas las piezas
    if (/golpes/i.test(rasgo.medida) && !/tambor\/min|min\b/i.test(rasgo.medida) && /^\s*[≤≥]?\s*\d{1,2}(\s*[-–]\s*\d{1,2})?\s*$/.test(trozo)) {
      const limites = cota(trozo);
      return [{ tipo: 'golpes', piezas: [...PIEZAS_DE_BATERIA], min: limites.min, max: limites.max, fraccion: null, texto: trozo.trim() }];
    }
    return [];
  }
  const siguiente = trozo.slice(encontrado.index + encontrado[0].length);
  const conSigno = Boolean(encontrado[2] && encontrado[2] !== '=') || /=/.test(encontrado[2] || '') && /golpes|X/i.test(encontrado[0] + siguiente);
  const conRecuento = /golpes?|X\s*\//i.test(encontrado[0]) || /^\s*golpes/i.test(siguiente);
  if (!conSigno && !encontrado[4] && !conRecuento) return [];   // «snare 8» es un paso; «hihat 8/16» es «8 o 16»
  if (/^\s*,\s*\d/.test(siguiente)) return [];   // «kick 0,4,8» es una lista de pasos, no un recuento
  const piezas = [...new Set(encontrado[1].split('+').flatMap((nombre) => piezasNombradas(nombre)))];
  const valor = Number(encontrado[3]);
  let min = valor; let max = valor;
  if (encontrado[4]) max = Number(encontrado[4]);
  else if (encontrado[2] === '≤' || encontrado[2] === '<') min = -Infinity;
  else if (encontrado[2] === '≥' || encontrado[2] === '>') max = Infinity;
  return [{ tipo: 'golpes', piezas, min, max, fraccion: fraccionDe(trozo), texto: trozo.trim() }];
}

function extraerAtaques(trozo, rasgo) {
  const forma = /([≤≥<>]?)\s*(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(?:ataques?|corcheas|notas)?\s*(?:\/|por )\s*compás/i;
  const encontrado = forma.exec(trozo);
  if (!encontrado) return [];
  if (!/ataque|corchea|notas|\/compás/i.test(encontrado[0])) return [];
  let pistas = pistasNombradas(trozo.slice(0, encontrado.index));
  // «303 8-16 notas/compás» habla de la 303, no de la primera pista que nombre la regla (2026-12-06, acid:acid-trance:
  // «303 + pad/supersaw con progresión» → se medían los ataques del pad, con la 303 dentro de su cifra). La 303 vive en
  // el solista, el arpegio o el instrumento según la cara: cuenta la que más toque en cada compás.
  if (!pistas.length && rasgo.dimension !== 'bajo' && /\b303\b/.test(trozo.slice(0, encontrado.index))) pistas = ['lead', 'arp', 'instrument'];
  if (!pistas.length) pistas = rasgo.dimension === 'bajo' ? ['bass'] : pistasNombradas(rasgo.medida);
  if (!pistas.length && /pistas mel[oó]dicas/i.test(`${trozo} ${rasgo.medida}`)) {
    // «no-pad» la quita (12-18, ambient nocturno: «pistas melódicas no-pad» contaba los ataques del pad).
    const negadas = /no-pad/i.test(`${trozo} ${rasgo.medida}`) ? ['pad'] : [];
    pistas = ['lead', 'chords', 'pad', 'arp', 'keys', 'instrument', 'synth_stab', 'strings', 'guitar_rhythm'].filter((pista) => !negadas.includes(pista));
  }
  if (!pistas.length) pistas = pistasNombradas(rasgo.regla);
  if (!pistas.length || piezasNombradas(trozo.slice(0, encontrado.index)).length) return [];
  const valor = numero(encontrado[2]);
  let min = valor; let max = valor;
  if (encontrado[3]) max = numero(encontrado[3]);
  else if (/[≤<]/.test(encontrado[1])) min = -Infinity;
  else if (/[≥>]/.test(encontrado[1])) max = Infinity;
  // «≥1 sección con guitarra en corcheas (≥8/compás)» (2026-12-17, ska:ska-punk al 67 %): la carta pide UNA sección, no la
  // canción entera; con la mediana de todo, las estrofas de skank (6) tapaban los estribillos de quintas (8 en cada compás).
  const algunaSeccion = /≥\s*1\s+secci[oó]n/i.test(trozo);
  return [{ tipo: 'ataques', pistas, min, max, media: /de media|en total/i.test(trozo), ...(algunaSeccion && { algunaSeccion }), texto: encontrado[0].trim() }];
}

// EL TIMBRE DICHO SIN «=» NI «∈» (2026-12-18). 139 de los 263 rasgos de timbre de las cartas quedaban sin comprobar, y
// muchos nombran ids del motor con otra forma: «lead vibraphone», «keys rhodes/e-piano en ≥60 % de compases», «lead organ»,
// o el instrumento solo: «orbita-glass en ≥80 % de compases», «fm-brass-80s», «violin-trem». Se leen solo si TODOS los
// nombres son ids del motor (lo demás sigue NO MEDIBLE con su razón). Con pista, la de siempre (≥50 % si la carta no da
// cifra); sin pista, el instrumento en cualquier pista melódica, y sin cifra basta con que esté (≥25 % de los compases
// que suenan): la carta dice qué suena, no cuánto.
function timbreSinSigno(trozo, vocabulario) {
  const forma = /^\s*(?:([a-z_]+(?:\/[a-z_]+)*)\s+)?([a-z0-9][a-z0-9-]*\*?(?:\s*(?:\/|\bo\b)\s*[a-z0-9][a-z0-9-]*\*?)*)\s*(?:presentes?|activ[oa]s?)?\s*(?:en\s+(?:≥|>)\s*\d+(?:[.,]\d+)?\s*%.*)?$/i.exec(trozo);
  if (!forma) return [];
  const pistas = forma[1] ? forma[1].split('/') : null;
  if (pistas && !pistas.every((pista) => PISTAS.includes(pista))) return [];
  const nombres = forma[2].split(/\s*(?:\/|\bo\b)\s*/).filter(Boolean);
  const permitidos = nombres.map((nombre) => instrumentoConocido(nombre, vocabulario));
  if (!permitidos.length || !permitidos.every(Boolean)) return [];
  // «guitarra» a secas es la familia, no la española de flamenco (el alias del motor): reggaetón pop no pide nailon.
  if (nombres.some((nombre) => /^guitarras?$/i.test(nombre))) return [];
  if (!pistas && nombres.length === 1 && PISTAS.includes(nombres[0]) && !forma[0].includes(' en ')) return [];   // «pad»: la pista, no el banco
  return [{ tipo: 'timbre', pistas: pistas || PISTAS.filter((pista) => pista !== 'bass'), permitidos, fraccion: fraccionDe(trozo) ?? (pistas ? 0.5 : 0.25), texto: trozo.trim() }];
}

// ---------- EL TIMBRE EN CASTELLANO Y LA PRESENCIA DE UNA PISTA (2026-12-18) ----------
// De 263 rasgos de timbre quedaban 118 NO MEDIBLES. Dos clases se pueden leer sin inventar:
//  · el instrumento dicho en castellano o por su familia («acordeón», «bajo eléctrico», «guitarra eléctrica», «órgano»,
//    «flauta») → los ids reales del motor. «Guitarra» o «flauta» a secas son la FAMILIA entera (cualquier guitarra,
//    cualquier flauta), nunca un banco concreto: reggaetón pop no pide nailon. Lo dudoso se queda fuera (AMBIGUO).
//  · la presencia de una pista sin timbre («strings activos ≥70 %», «pad ≥60 % compases», «solo el lead en ≥80 %»,
//    «keys activo en ≥60 % del estribillo», «bass silencioso») → tipo `presencia`.
// Registro, duraciones, voces simultáneas o «2 familias distintas» no son esto: siguen NO MEDIBLES.
const LETRA = 'a-zá-úñü';
const palabra = (texto) => new RegExp(`(?<![${LETRA}])(?:${texto})(?![${LETRA}])`, 'gi');
const NOMBRES_EN_CASTELLANO = [   // lo largo antes que lo corto: «guitarra eléctrica» antes que «guitarra»
  [palabra('bajo el[eé]ctrico'), 'bass-electric'],
  [palabra('guitarra el[eé]ctrica'), 'guitar-electric'],
  [palabra('guitarra ac[uú]stica|ac[uú]stica'), '@guitarra-acustica'],
  [palabra('guitarras?'), '@guitarra'],
  [palabra('flautas?'), '@flauta'],
  [palabra('acorde[oó]n'), 'accordion-real'],
  [palabra('[oó]rgano'), 'organ'],
  [palabra('viol[ií]n'), 'violin'],
  [palabra('violonchelo|chelo'), 'cello'],
  [palabra('trompeta'), 'trumpet'],
  [palabra('tromb[oó]n'), 'trombone'],
  [palabra('vibr[aá]fono'), 'vibraphone'],
];
// La familia: los permitidos son prefijos de banco (timbreCoincide en el lector acepta guitar-electric-clean por «guitar»).
const FAMILIAS_DE_INSTRUMENTO = {
  '@guitarra': ['guitar', 'cuerda-nylon'],
  '@guitarra-acustica': ['guitar-acoustic', 'guitar-classical', 'cuerda-nylon'],
  '@flauta': ['flute', 'transverse-flute', 'tin-whistle', 'panflute', 'dizi', 'ney'],
};
// Lo que no tiene equivalencia inequívoca: «flauta de madera» (no hay banco de flauta nativa), «cuerda pulsada» (arpa,
// laúd, guitarra…), «guitarra limpia/distorsionada» (el efecto, no el banco), «lengüeta doble», la voz, el kit, «sinte»,
// «metal» (¿metales o placas?), «stab» (el gesto). «cuerda» además casaría por prefijo con cuerda-clave.
const AMBIGUO = palabra('flauta de madera|cuerdas?|limpi[oa]|distorsionad[oa]s?|leng[uü]eta|voz|voces|vocal(?:-chop)?|MC|kit|sinte\\w*|sint[eé]tic\\w*|metal|stabs?|percusi[oó]n|toasting|ragga|pandero|tri[aá]ngulo|skank|riff');
const PERCUSION_CON_BANCO = new Set(['darbuka', 'conga', 'bongo', 'djembe', 'framedrum', 'pandeireta', 'finger-cymbals', 'metal-perc', 'percusion-asia', 'drums-808', 'drums-acoustic', 'txalaparta', 'tapa-de-madera']);
const ES_DE_BAJO = /^(bass-|upright-bass|double-bass|bajo-|sub$|reese$|fm-bass|wt-bajo|infernalbass)/;
// «pad» es el colchón, lo lleve `pad` o `synth_pad`; «texture» es pista del motor aunque las cartas casi no la nombren.
// «melody» es la voz que canta en el urbano, y la receta la pone a veces en `lead` (reggaetón cumbiatón: el acordeón
// suena en lead y melody lleva el pluck; medido 12-18, la carta «acordeón en melody» daba 0 % con el acordeón sonando).
const PISTAS_EQUIVALENTES = { pad: ['pad', 'synth_pad'], texture: ['texture'], melody: ['melody', 'lead'] };
const pistasReales = (nombres) => [...new Set(nombres.flatMap((nombre) => PISTAS_EQUIVALENTES[nombre] || [nombre]))];
const NOMBRES_DE_PISTA = /^(bajo|bass|solista|lead|melod[ií]a|acordes|colch[oó]n)$/i;
const esPista = (nombre) => PISTAS.includes(nombre) || Boolean(PISTAS_EQUIVALENTES[nombre]);

// Un nombre (ya traducido) → lista de permitidos, o null si no es del motor.
function idsDelNombre(nombre, vocabulario) {
  if (FAMILIAS_DE_INSTRUMENTO[nombre]) return FAMILIAS_DE_INSTRUMENTO[nombre];
  const traducido = NOMBRES_EN_CASTELLANO.reduce((texto, [patron, id]) => texto.replace(patron, id), String(nombre).trim());
  if (FAMILIAS_DE_INSTRUMENTO[traducido]) return FAMILIAS_DE_INSTRUMENTO[traducido];
  const conocido = instrumentoConocido(traducido, vocabulario);
  return conocido ? [conocido] : null;
}

// La pista que nombra la medida: «pista pad», «banco keys», «timbre melody/chords», «lead accordion; …». null si no abre con una.
function pistasDeLaMedida(rasgo) {
  const abre = /^\s*(?:(?:pistas?|banco|timbre)\s+)?([a-z_]+(?:\s*\/\s*[a-z_]+)*)(?![a-z_-])/i.exec(String(rasgo.medida || ''));
  if (!abre) return null;
  const nombres = abre[1].split('/').map((nombre) => nombre.trim().toLowerCase());
  return nombres.every(esPista) ? nombres : null;
}

// «≥70 %», «en ≥50 % de secciones», «≥80 % de compases», «≥60 % del estribillo», «siempre», «en estribillos»: lo que
// sigue al sujeto. Devuelve { fraccion|null, seccion|null, resto } o null si lo que sigue no es eso.
function cuantoSuena(texto) {
  const forma = /^\s*(?:en\s+)?(?:[≥>]\s*(\d+(?:[.,]\d+)?)\s*%\s*(?:(?:de\s+|del\s+)?(compases|secciones|estribillos?)\b)?|(siempre)\b|(?:los\s+)?(estribillos)\b)?/i.exec(texto);
  const resto = texto.slice(forma[0].length);
  // Detrás solo puede ir otra afirmación separada («, MIDI…», «con notas…», «(…)»): nada que cambie la cifra.
  if (!/^\s*(?:$|[,;(]|con\b)/i.test(resto)) return null;
  const seccion = /estribillo/i.test(forma[2] || forma[4] || '') ? 'chorus' : null;
  const fraccion = forma[1] ? numero(forma[1]) / 100 : (forma[3] ? 0.9 : (forma[4] ? 0.5 : null));
  // De qué es la fracción: «de secciones» se cuenta por secciones; «de compases», «siempre» o la cifra sola, sobre la
  // canción ENTERA (12-18: medida solo en groove/peak, el pad que calla en la intro de deep-acid salía al 50 %).
  const ambito = seccion ? null : (/secciones/i.test(forma[2] || '') ? 'secciones' : 'cancion');
  return { fraccion, seccion, ambito, dijoAlgo: Boolean(forma[0].trim()) };
}

function extraerPresencia(trozo, rasgo) {
  const texto = trozo.trim();
  const solo = /^solo (?:el |la )?([a-z_]+) en\s*[≥>]\s*(\d+(?:[.,]\d+)?)\s*%/i.exec(texto);
  if (solo && esPista(solo[1])) return [{ tipo: 'presencia', pistas: pistasReales([solo[1]]), soloElla: true, min: numero(solo[2]) / 100, max: 1, ambito: 'cancion', texto: solo[0] }];
  const forma = /^(?:([a-z_]+(?:\s*(?:\/|,)\s*[a-z_]+)*)\s*(?=\s|$|[≥>]))?\s*(activ[oa]s?|presentes?|silencios[oa]s?)?/i.exec(texto);
  const nombres = forma[1] ? forma[1].split(/\s*[/,]\s*/).map((nombre) => nombre.toLowerCase()) : null;
  if (nombres && !nombres.every(esPista)) return [];
  const pistas = nombres || pistasDeLaMedida(rasgo);
  if (!pistas) return [];
  const cuanto = cuantoSuena(texto.slice(forma[0].length));
  if (!cuanto || (!forma[2] && cuanto.fraccion === null)) return [];   // ni verbo ni cifra: no dice cuánto suena
  const base = { tipo: 'presencia', pistas: pistasReales(pistas), ...(cuanto.seccion && { seccion: cuanto.seccion }), ...(cuanto.ambito && { ambito: cuanto.ambito }), texto: texto };
  // «bass silencioso», «bass, keys, brass, strings silenciosos en ≥90 % de compases»: como mucho el resto.
  if (/^silencios/i.test(forma[2] || '')) return [{ ...base, min: 0, max: Math.round((1 - (cuanto.fraccion ?? 0.9)) * 100) / 100 }];
  return [{ ...base, min: cuanto.fraccion ?? 0.25, max: 1 }];
}

// «violin + cello + piano-acoustic», «trumpet y trombone en ≥70 %», «acordeón o flauta», «pluck lead, fm-bell arp»,
// «vibraphone o piano en keys/lead», «cello activo ≥80 % de compases, MIDI 36-64». «+», «y» y la coma son Y (una
// comprobación por instrumento); «o» y «/» son O (una sola, con todos permitidos, y entonces TODOS tienen que ser del
// motor: un permitido que no se entiende convertiría su sonido en un falso incumplimiento).
function timbreDicho(trozo, rasgo, vocabulario) {
  if (AMBIGUO.test(trozo)) { AMBIGUO.lastIndex = 0; return []; }
  AMBIGUO.lastIndex = 0;
  const texto = NOMBRES_EN_CASTELLANO.reduce((acumulado, [patron, id]) => acumulado.replace(patron, id), trozo)
    .replace(/,?\s*MIDI\s*\d+\s*[-–]\s*\d+/gi, '')
    // «… en keys/lead»: esa barra separa PISTAS, no instrumentos; se aparta antes de partir la lista.
    .replace(/(\ben\s+)([a-z_]+(?:\/[a-z_]+)+)(?![a-z_-])/gi, (todo, en, pistas) => en + pistas.replace(/\//g, '|')).trim();
  const partes = texto.split(/(\s*(?:,|\+|\/|(?<![a-z-])y(?![a-z-])|(?<![a-z-])o(?![a-z-]))\s*)/);
  const miembros = [];
  let unidas = null;
  let cola = '';
  for (let indice = 0; indice < partes.length; indice += 2) {
    const separadorPrevio = indice ? partes[indice - 1].trim() : '';
    const pieza = /^([@a-z0-9][a-z0-9-]*)(?:\s+([a-z_]+)(?=\s*$))?(.*)$/i.exec(partes[indice].trim());
    const nombre = pieza && pieza[1].toLowerCase();
    // «bajo con notas que…», «solista …»: la palabra de la PISTA no es un instrumento (el alias del motor «bajo» lo sería).
    const permitidos = nombre && !esPista(nombre) && !NOMBRES_DE_PISTA.test(nombre) ? idsDelNombre(nombre, vocabulario) : null;
    if (!permitidos) {
      // Lo que no es instrumento corta la lista solo tras una coma (otra afirmación: «acid, notas ≤2 pasos»); tras
      // «o», «y», «+» o «/» es un miembro que no se entiende y la lista entera queda sin medir.
      if (!miembros.length || separadorPrevio !== ',') return [];
      break;
    }
    if (pieza[2] && !esPista(pieza[2].toLowerCase())) return [];
    const tipoDeUnion = /^(?:o|\/)$/i.test(separadorPrevio) ? 'o' : 'y';
    if (indice && unidas && unidas !== tipoDeUnion) return [];   // «a y b o c»: no se adivina la precedencia
    if (indice) unidas = tipoDeUnion;
    miembros.push({ permitidos, pista: pieza[2] ? pieza[2].toLowerCase() : null });
    cola = pieza[3] || '';
    if (cola.trim()) { if (indice + 2 < partes.length && partes[indice + 1].trim() !== ',') return []; break; }
  }
  if (!miembros.length) return [];
  // Tras el último: «activo», «presentes», «en keys/lead», y cuánto.
  const verbo = /^\s*(activ[oa]s?|presentes?)?\s*(?:en\s+([a-z_]+(?:\|[a-z_]+)*)(?![a-z_-])(?!\s*[≥>]))?/i.exec(cola);
  const pistasDeLaCola = verbo[2] ? verbo[2].split('|').map((nombre) => nombre.toLowerCase()) : null;
  if (pistasDeLaCola && !pistasDeLaCola.every(esPista)) return [];
  const cuanto = cuantoSuena(cola.slice(verbo[0].length));
  if (!cuanto) return [];
  const pistasComunes = pistasDeLaCola || pistasDeLaMedida(rasgo);
  // Con cifra, «activo ≥N % de compases» es de TODOS los compases (deTodos); sin cifra, la convención de siempre: con
  // pista, ≥50 % de los compases en que suena; sin pista, que esté (≥25 %).
  const comprobacion = (permitidos, pistaPropia) => {
    // Un bajo sin pista dicha («bajo eléctrico») es la pista del bajo, no «cualquier melódica».
    const nombradas = pistaPropia ? [pistaPropia] : (pistasComunes || (permitidos.every((id) => ES_DE_BAJO.test(id)) ? ['bass'] : null));
    const pistas = nombradas ? pistasReales(nombradas) : PISTAS.filter((pista) => pista !== 'bass');
    return { tipo: 'timbre', pistas, permitidos, fraccion: cuanto.fraccion ?? (nombradas ? 0.5 : 0.25), ...(cuanto.fraccion !== null && { deTodos: true }), ...(cuanto.seccion && { seccion: cuanto.seccion }), texto: trozo.trim() };
  };
  if (unidas === 'o') {
    if (miembros.some((miembro) => miembro.pista)) return [];
    return [comprobacion([...new Set(miembros.flatMap((miembro) => miembro.permitidos))], null)];
  }
  return miembros.filter((miembro) => !miembro.permitidos.every((id) => PERCUSION_CON_BANCO.has(id)))
    .map((miembro) => comprobacion(miembro.permitidos, miembro.pista));
}

function extraerTimbres(trozo, rasgo, vocabulario) {
  const salida = [];
  // «chords/synth_stab ∈ {rhodes, pad}», «lead = harp», «keys = epiano-pianet en ≥70 %», «bassBank = acid», «supersaw = 0 compases»
  const pertenece = /^\s*([a-zA-Z_/ ]+?)\s*(∈|=)\s*\{?([^}]+?)\}?(?:\s+en\s+.*)?$/.exec(trozo);
  if (!pertenece) return timbreSinSigno(trozo, vocabulario);
  const izquierda = pertenece[1].trim();
  const derecha = pertenece[3].trim();
  // «supersaw = 0 compases» / «rhodes/piano = 0»: prohibición
  if (pertenece[2] === '=' && /^0(\s*compases)?$/.test(derecha)) {
    const prohibidos = izquierda.split('/').map((nombre) => instrumentoConocido(nombre.trim(), vocabulario)).filter(Boolean);
    if (prohibidos.length) salida.push({ tipo: 'timbreProhibido', pistas: null, prohibidos, texto: trozo.trim() });
    return salida;
  }
  const pistas = izquierda.split('/').map((nombre) => (nombre.trim() === 'bassBank' || nombre.trim() === 'bajo' ? 'bass' : (nombre.trim() === 'stab' ? 'synth_stab' : nombre.trim())));
  if (!pistas.every((pista) => PISTAS.includes(pista))) return salida;
  // «flute presentes en ≥50 %», «órgano activo»: solo el nombre, sin lo que se dice de él.
  const nombresSinPartir = derecha.split(/\s*,\s*|\s+o\s+/).map((nombre) => nombre.replace(/\(.*\)/, '').replace(/\s+(?:presentes?|activ[oa]s?|en)\b.*$/i, '').trim()).filter(Boolean);
  // «keys = rhodes/clavinet» (2026-12-18): la barra es «o». Solo se parte si TODAS las partes son del motor; si no, el
  // nombre queda entero (y desconocido), como antes: «panflute/quena» no se convierte en «solo panflute».
  const nombres = nombresSinPartir.flatMap((nombre) => {
    const partes = nombre.split(/\s*\/\s*/);
    return partes.length > 1 && partes.every((parte) => idsDelNombre(parte, vocabulario)) ? partes : [nombre];
  });
  // El castellano («órgano») y las familias se traducen; un nombre de familia aporta todos sus prefijos.
  const permitidos = [...new Set(nombres.flatMap((nombre) => idsDelNombre(nombre, vocabulario) || []))];
  const desconocidos = nombres.filter((nombre) => !idsDelNombre(nombre, vocabulario));
  if (!permitidos.length) return salida;
  salida.push({ tipo: 'timbre', pistas, permitidos, fraccion: fraccionDe(trozo) ?? 0.5, texto: trozo.trim(), ignorados: desconocidos.length ? desconocidos : undefined });
  return salida;
}

function extraerEscala(trozo, rasgo) {
  if (rasgo.dimension !== 'armonia') return [];
  // «escala dorian», «escala major/lydian», «escala mixolidia {…} o menor», o el trozo ENTERO es el nombre («menor»,
  // «modo mayor», «phrygian»). «mayor ≥70 %» o «2ª menor» hablan de acordes o intervalos, no de la escala.
  const nombra = /escala\s+([a-zA-Zá-ú /-]+(?:\{[^}]*\})?(?:\s+o\s+[a-zA-Zá-ú]+)?)/i.exec(trozo)
    || /^\s*(?:modo\s+|tonalidad\s+)?((?:[a-zA-Zá-ú-]+)(?:\s*(?:\/|\bo\b)\s*[a-zA-Zá-ú-]+)?)\s*(?:\([^)]*\))?\s*$/i.exec(trozo);
  if (!nombra) return [];
  const escalas = [...new Set(nombra[1].split(/\s*\/\s*|\s+o\s+/).flatMap((nombre) => {
    const encontrada = ESCALAS.find(([patron]) => patron.test(nombre));
    return encontrada ? encontrada[1] : [];
  }))];
  if (!escalas.length) return [];
  return [{ tipo: 'escala', escalas, texto: trozo.trim() }];
}

// De qué pistas habla un trozo: las que nombra justo antes de la cifra; si antes de la cifra hay otra palabra que
// no es una pista ni relleno («chelo MIDI 36-67»), el sujeto es un instrumento que el arnés no separa → nadie.
const RELLENO = /^(registro|notas?|de|del|la|el|las|los|en|altura|media|duraci[oó]n|todas|ataques|con|y|por|compás|grave|agudo)$/i;
// «guitarra» a secas es un INSTRUMENTO, no la pista rítmica (2026-12-06, latin:bachata: «medida: lead: registro y duración ·
// valor: guitarra eléctrica limpia, MIDI 64–88» se leía como el registro de guitar_rhythm, y al requinto —que canta en
// el lead, dentro de su ventana— se le acusaba del registro del acompañamiento). Si la medida abre nombrando su pista
// («lead: …») y el trozo solo dice «guitarra», manda la medida.
const SOLO_DICE_GUITARRA = (prefijo) => /\bguitarras?\b/i.test(prefijo) && !/\bguitar_rhythm\b|guitarra r[ií]tmica/i.test(prefijo);
function pistasDelTrozo(prefijo, rasgo) {
  const nombradas = pistasNombradas(prefijo);
  const pistaQueAbreLaMedida = /^\s*([a-z_]+)\s*:/i.exec(String(rasgo.medida || ''));
  if (nombradas.length === 1 && nombradas[0] === 'guitar_rhythm' && SOLO_DICE_GUITARRA(prefijo) && pistaQueAbreLaMedida) {
    const deLaMedida = pistasNombradas(pistaQueAbreLaMedida[1]);
    if (deLaMedida.length) return deLaMedida;
  }
  if (nombradas.length) return nombradas;
  const palabras = prefijo.split(/[^a-zA-Zá-úñ_]+/).filter(Boolean);
  if (palabras.some((palabra) => !RELLENO.test(palabra))) return [];
  if (rasgo.dimension === 'bajo') return ['bass'];
  return pistasNombradas(rasgo.medida);
}

function extraerRegistro(trozo, rasgo) {
  const media = /altura media (?:de(?:l)? )?([a-z_/]+)?\s*(≥|≤)\s*MIDI\s*(\d+)/i.exec(trozo);
  if (media) {
    const pistas = media[1] ? pistasNombradas(media[1].replace(/\//g, ' ')) : pistasDelTrozo('', rasgo);
    if (!pistas.length) return [];
    return [{ tipo: 'registro', pistas, min: media[2] === '≥' ? Number(media[3]) : -Infinity, max: media[2] === '≤' ? Number(media[3]) : Infinity, media: true, texto: media[0] }];
  }
  const rango = /MIDI\s*(\d+)\s*[-–]\s*(\d+)/i.exec(trozo);
  if (!rango) return [];
  const pistas = pistasDelTrozo(trozo.slice(0, rango.index), rasgo);
  if (!pistas.length) return [];
  // FRACCIÓN PROPIA (2026-12-18, carta de bossanova: «keys MIDI 52-96 en ≥95 % de notas»). Con el 0,8 fijo, el teclado que
  // doblaba la batida con su mano izquierda en 1 y 3 (2 notas graves de 14 por compás, 86 % dentro) pasaba la vara. Solo
  // «de notas»: «en ≥N % de compases» es otra cuenta y aquí se mide por nota. Sin la coletilla, 0,8 como siempre.
  const propia = /^\s*en\s*≥\s*(\d+(?:[.,]\d+)?)\s*%\s*de\s+notas\b/i.exec(trozo.slice(rango.index + rango[0].length));
  const fraccion = propia ? numero(propia[1]) / 100 : 0.8;
  return [{ tipo: 'registro', pistas, min: Number(rango[1]), max: Number(rango[2]), media: false, fraccion, texto: propia ? rango[0] + propia[0] : rango[0] }];
}

function extraerDuracion(trozo, rasgo) {
  const media = /duraci[oó]n media\s*(≥|≤)\s*(\d+)\s*pasos/i.exec(trozo);
  if (media) {
    const pistas = pistasDelTrozo(trozo.slice(0, media.index), rasgo);
    return pistas.length ? [{ tipo: 'duracion', pistas, umbral: Number(media[2]), sentido: media[1], media: true, texto: media[0] }] : [];
  }
  const parte = /(≥|≤)\s*(\d+)\s*%\s*(?:de\s+)?notas(?: de(?:l)? ([a-z_]+))?\s*(≥|≤)\s*(\d+)\s*pasos/i.exec(trozo);
  if (parte) {
    const pistas = parte[3] ? pistasNombradas(parte[3]) : pistasDelTrozo(trozo.slice(0, parte.index), rasgo);
    return pistas.length ? [{ tipo: 'duracion', pistas, umbral: Number(parte[5]), sentido: parte[4], fraccion: Number(parte[2]) / 100, texto: parte[0] }] : [];
  }
  const notas = /(?:notas|duraci[oó]n)(?: de(?:l)? ([a-z_]+))?\s*(≥|≤)\s*(\d+)\s*pasos/i.exec(trozo);
  if (notas) {
    // LA CARTA DICE COMPASES, NO NOTAS (2026-12-26, salsa romántica: «strings/keys con notas ≥8 pasos en ≥30 % de compases»).
    // Se contaban notas: el colchón de cuerda tendido en todos los compases (3 notas) perdía contra el tumbao del piano (11) y
    // daba 23 %. Solo con la coletilla «en ≥N % de compases»; sin ella, por nota como siempre.
    const porCompases = /^\s*en\s*≥\s*(\d+(?:[.,]\d+)?)\s*%\s*de\s+compases\b/i.test(trozo.slice(notas.index + notas[0].length));
    const pistas = notas[1] ? pistasNombradas(notas[1]) : pistasDelTrozo(trozo.slice(0, notas.index), rasgo);
    return pistas.length ? [{ tipo: 'duracion', pistas, umbral: Number(notas[3]), sentido: notas[2], fraccion: fraccionDe(trozo) ?? 0.5, ...(porCompases ? { porCompases: true } : {}), texto: notas[0] }] : [];
  }
  return [];
}

function extraerFueraDeTiempos(trozo, rasgo) {
  const pistas = pistasNombradas(trozo).length ? pistasNombradas(trozo) : pistasDelTrozo('', rasgo);
  if (!pistas.length) return [];
  const fuera = /([≥≤])\s*(\d+)\s*%\s*(?:de\s+)?(?:ataques\s+)?fuera de\s*\{?([\d,\s]+)\}?/i.exec(trozo);
  if (fuera) {
    const limite = Number(fuera[2]) / 100;
    return [{ tipo: 'fueraDeTiempos', pistas, pasos: pasosDe(fuera[3]), min: fuera[1] === '≥' ? limite : 0, max: fuera[1] === '≤' ? limite : 1, texto: fuera[0] }];
  }
  const impares = /(?:ataques en pasos impares\s*([≥≤])\s*(\d+)\s*%|([≥≤])\s*(\d+)\s*%\s*(?:de\s+)?ataques en pasos impares)/i.exec(trozo);
  if (impares) {
    const signo = impares[1] || impares[3]; const limite = Number(impares[2] || impares[4]) / 100;
    return [{ tipo: 'fueraDeTiempos', pistas, pasos: [0, 2, 4, 6, 8, 10, 12, 14], min: signo === '≥' ? limite : 0, max: signo === '≤' ? limite : 1, texto: impares[0] }];
  }
  const ninguno = /\b0 ataques en\s*\{?([\d,\s]+)\}?/i.exec(trozo);
  if (ninguno) return [{ tipo: 'fueraDeTiempos', pistas, pasos: pasosDe(ninguno[1]), min: 1, max: 1, texto: ninguno[0] }];
  return [];
}

function extraerArmonia(trozo, rasgo) {
  if (rasgo.dimension !== 'armonia') return [];
  const salida = [];
  const clases = /([≥])\s*(\d+)\s*%\s*(?:de\s+)?(?:compases|acordes)\s+con\s+(?:≥\s*)?(\d)\+?\s*clases/i.exec(trozo);
  if (clases) salida.push({ tipo: 'clasesPorAcorde', minClases: Number(clases[3]), fraccion: Number(clases[2]) / 100, texto: clases[0] });
  const raices = /ra[ií]ces distintas\s*≤\s*(\d+)\s*por\s*(\d+)\s*compases/i.exec(trozo)
    || /≤\s*(\d+)\s*acordes distintos(?:\s*por\s*(\d+)\s*compases)?/i.exec(trozo)
    || /^\s*≤\s*(\d+)\s*acordes\s*$/i.exec(trozo);
  if (raices) salida.push({ tipo: 'raices', max: Number(raices[1]), ventana: raices[2] ? Number(raices[2]) : null, texto: raices[0] });
  if (!raices) salida.push(...extraerCuentaDeAcordes(trozo));
  salida.push(...extraerTonalidad(trozo), ...extraerNotasDeLaEscala(trozo), ...extraerClasesQueAparecen(trozo));
  // «pc 1 y pc 4 presentes en ≥50 % de los compases con lead»: las notas de color de la escala tienen que SONAR.
  const presentes = /((?:pc\s*\d{1,2}\s*(?:,|y)?\s*)+)presentes en\s*≥\s*(\d+)\s*%\s*de los compases con\s+([a-z_]+)/i.exec(trozo);
  if (presentes && pistasNombradas(presentes[3]).length) salida.push({ tipo: 'clasesPresentes', pistas: pistasNombradas(presentes[3]), clases: (presentes[1].match(/\d{1,2}/g) || []).map(Number), fraccion: Number(presentes[2]) / 100, texto: presentes[0] });
  const dentro = /pc del ([a-z_]+)\s*⊂\s*\{([\d,\s]+)\}/i.exec(`${trozo} ${rasgo.medida}`);
  if (dentro && pistasNombradas(dentro[1]).length) salida.push({ tipo: 'clasesDentro', pistas: pistasNombradas(dentro[1]), clases: pasosDe(dentro[2]), fraccion: 0.9, texto: dentro[0] });
  return salida;
}

// LA ARMONÍA EN CASTELLANO DE LAS CARTAS (2026-12-18, 276 de 397 rasgos de armonía sin medir). Solo las redacciones que
// se pueden leer sin adivinar; grados (I-IV-V, ii-V), cadencias y calidades de acorde (maj7, dim7) siguen sin traducir:
// el arnés graba la raíz del acorde y las clases, no su función.
//
// CUÁNTOS ACORDES: «≤2 acordes por 8 compases», «0-1 acorde por 16 compases», «3-4 raíces por 8 compases», «1 raíz por
// sección», «misma raíz ≥8 compases seguidos», «≤1 cambio de acorde cada 4 compases» (N cambios = N+1 raíces),
// «≤2 acordes en ≥80 % de secciones». Acorde = raíz distinta (relativa a la tónica: medidor `raices`).
function extraerCuentaDeAcordes(trozo) {
  const ventanaFija = /(?:(≤|<=|≥)\s*)?(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:acordes?|ra[ií]z|ra[ií]ces)(?:\s+distint[oa]s)?\s*(?:por|cada|en|durante)\s*(?:≥\s*)?(\d+)\s*compases/i.exec(trozo);
  if (ventanaFija) {
    const [, techo, primero, segundo, compases] = ventanaFija;
    // «≥2 acordes por 4 compases» es un suelo; «≤2», un techo; «3-4», los dos; «4 raíces por 8», exacto.
    if (techo === '≥') return [{ tipo: 'raices', max: Infinity, min: Number(primero), ventana: Number(compases), texto: ventanaFija[0] }];
    const max = Number(segundo || primero);
    const min = !techo && segundo ? Number(primero) : (!techo && !segundo && Number(primero) > 1 ? Number(primero) : null);
    return [{ tipo: 'raices', max, min: min || undefined, ventana: Number(compases), texto: ventanaFija[0] }];
  }
  const misma = /misma ra[ií]z\s*≥\s*(\d+)\s*compases/i.exec(trozo);
  if (misma) return [{ tipo: 'raices', max: 1, ventana: Number(misma[1]), texto: misma[0] }];
  const cambios = /≤\s*(\d+)\s*cambios?(?:\s+de\s+(?:acorde|ra[ií]z))?\s*(?:por|cada|en)\s*(\d+)(?:\s*-\s*\d+)?\s*compases/i.exec(trozo);
  if (cambios) return [{ tipo: 'raices', max: Number(cambios[1]) + 1, ventana: Number(cambios[2]), texto: cambios[0] }];
  const porSeccion = /(?<!≥\s*)(?:≤\s*)?(?<![≥\d])(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:acordes?|ra[ií]z|ra[ií]ces)\s*(?:por\s+secci[oó]n(?:\s+en\s*≥\s*(\d+)\s*%)?|en\s*≥\s*(\d+)\s*%\s*de\s+secciones)/i.exec(trozo);
  if (porSeccion) return [{ tipo: 'raices', max: Number(porSeccion[2] || porSeccion[1]), porSeccion: true, fraccion: Number(porSeccion[3] || porSeccion[4] || 100) / 100, texto: porSeccion[0] }];
  return [];
}

// TONALIDAD: «tónica mayor», «tónica menor», «modo menor en ≥80 % de compases», «≥60 % de compases en menor», «sin menor».
// Mayor = modos con 3.ª mayor; menor = con 3.ª menor (dórico y frigio también lo son).
const ESCALAS_MAYORES = ['major', 'ionian', 'majorPentatonic', 'pentatonicMajor', 'lydian', 'mixolydian'];
const ESCALAS_MENORES = ['minor', 'aeolian', 'harmonicMinor', 'melodicMinor', 'minorPentatonic', 'pentatonicMinor', 'dorian', 'phrygian', 'phrygianDominant'];
function extraerTonalidad(trozo) {
  // «modo mayor» a secas ya lo lee extraerEscala; aquí, «tónica …» y «modo … en ≥N % de compases».
  const tonica = /^\s*t[oó]nica\s+(mayor|menor)(?:\s*≥\s*\d+\s*%)?\s*$/i.exec(trozo)
    || /^\s*modo\s+(mayor|menor)\s+en\s*≥\s*\d+\s*%\s*de\s+compases\s*$/i.exec(trozo)
    || /^\s*≥\s*\d+\s*%\s*de\s+compases\s+en\s+(mayor|menor)\s*$/i.exec(trozo);
  if (tonica) return [{ tipo: 'escala', escalas: /mayor/i.test(tonica[1]) ? ESCALAS_MAYORES : ESCALAS_MENORES, texto: tonica[0].trim() }];
  if (/^\s*sin menor\s*$/i.test(trozo)) return [{ tipo: 'escala', escalas: ESCALAS_MAYORES, texto: trozo.trim() }];
  return [];
}

// NOTAS DENTRO DE UNA ESCALA: «menor natural ≥85 % de notas», «menor ≥85 %», «≥90 % de notas diatónicas» (la escala que
// el motor dice tener en cada compás), «≥70 % notas ∈ pentatónica menor de la tónica». Todas las pistas melódicas.
const CLASES_DE_ESCALA = { menor: [0, 2, 3, 5, 7, 8, 10], mayor: [0, 2, 4, 5, 7, 9, 11], pentatonicaMenor: [0, 3, 5, 7, 10] };
function extraerNotasDeLaEscala(trozo) {
  // «menor ≥70 %» a secas no: puede hablar de los compases en menor (con dórico, el 6.º mayor caería fuera).
  const menor = /^\s*menor(?:\s+natural\s*≥\s*(\d+)\s*%(?:\s*de\s+notas)?|\s*≥\s*(\d+)\s*%\s*de\s+notas)\s*$/i.exec(trozo);
  if (menor) return [{ tipo: 'clasesDentro', pistas: ['*'], clases: CLASES_DE_ESCALA.menor, fraccion: Number(menor[1] || menor[2]) / 100, texto: menor[0].trim() }];
  const diatonicas = /≥\s*(\d+)\s*%\s*de\s+notas\s+diat[oó]nicas/i.exec(trozo);
  if (diatonicas) return [{ tipo: 'clasesDentro', pistas: ['*'], clases: 'escala', fraccion: Number(diatonicas[1]) / 100, texto: diatonicas[0] }];
  const penta = /≥\s*(\d+)\s*%\s*(?:de\s+)?notas\s*∈\s*pentat[oó]nica menor/i.exec(trozo);
  if (penta) return [{ tipo: 'clasesDentro', pistas: ['*'], clases: CLASES_DE_ESCALA.pentatonicaMenor, fraccion: Number(penta[1]) / 100, texto: penta[0] }];
  return [];
}

// CLASES QUE TIENEN QUE SONAR: «b2 (pc 1) presente», «≥1 compás con bII cada 4», «aparece 6 semitonos sobre la tónica»,
// «aparecen 1 y 6 semitonos en ≥1 de cada 2 compases». Sobre la tónica, en todas las pistas melódicas; «cada N
// compases» = en las frases de 4 (lo que mide clasesPresentes), en ≥75 % de ellas: una frase sin la nota no tumba la carta.
function extraerClasesQueAparecen(trozo) {
  const segunda = /\bb2\b(?:\s*\(pc 1\))?\s+presente|compás con bII/i.exec(trozo);
  if (segunda && !/\bpc 4\b|\bpc 11\b/i.test(trozo)) {
    // «b2 presente» pregunta por la NOTA, y en la electrónica frigia la muerde el bajo (2026-12-22): ahí cuenta también él.
    // «compás con bII» pregunta por el ACORDE: una nota de paso del bajo no lo es, y sigue sin contar.
    const esLaNota = /^b2/i.test(segunda[0]);
    return [{ tipo: 'clasesPresentes', pistas: ['*'], clases: [1], fraccion: 0.75, ...(esLaNota ? { conBajo: true } : {}), texto: segunda[0] }];
  }
  const aparecen = /aparecen?\s+((?:\d{1,2}\s*(?:y|,)?\s*)+)semitonos(?:\s+sobre la t[oó]nica)?/i.exec(trozo);
  if (aparecen && !/\bo\b/.test(aparecen[1])) return [{ tipo: 'clasesPresentes', pistas: ['*'], clases: (aparecen[1].match(/\d{1,2}/g) || []).map(Number), fraccion: 0.75, texto: aparecen[0] }];
  return [];
}

// ---------- melodía (2026-12-18): intervalos, alturas por compás, registro de todo y presencia del lead ----------
// La pista de un rasgo de melodía: la que nombre el trozo o la medida; si no nombra ninguna y habla de la melodía
// («intervalos melódicos», «notas», «lead» implícito), el lead —el lector ya cambia a la voz que canta si lead calla—.
function pistasDeLaMelodia(prefijo, rasgo) {
  if (/\bmel[oó]d[ií]a\b/i.test(prefijo)) return ['lead'];   // «melodía con rango ≥7 st» junto a un arp
  if (/no-pad|no-bajo/i.test(rasgo.medida)) return [];          // «pistas melódicas no-pad»: varias, no una
  const nombradas = pistasDelTrozo(prefijo, rasgo);
  if (nombradas.length) return nombradas;
  return /\b(?:pistas?|voces|simult[aá]ne|entre)\b/i.test(rasgo.medida) ? [] : ['lead'];
}
function extraerMelodia(trozo, rasgo) {
  if (rasgo.dimension !== 'melodia') return [];
  const salida = [];
  // INTERVALOS ENTRE NOTAS SEGUIDAS: «≥60 % de grados conjuntos», «≥70 % intervalos ≤2 semitonos», «≥40 % de intervalos
  // de 7 o 12 semitonos», «≥20 % de intervalos ascendentes ≥8 semitonos», «saltos ≥5.ª en ≥20 %», «≥20 % de intervalos de
  // 1 semitono». Solo los de la melodía: «entre voces simultáneas» o «intervalo inicial de frase» no son esto.
  if (!/simult[aá]ne|inicial|entre (?:lead|voces)/i.test(rasgo.medida + ' ' + trozo)) {
    const conjuntos = /(≥|≤)\s*(\d+)\s*%\s*(?:de\s+)?(?:grados\s+)?conjuntos/i.exec(trozo);
    const deSemitonos = /(≥|≤)\s*(\d+)\s*%\s*(?:de\s+)?(?:los\s+)?intervalos(\s+que\s+se\s+mueven)?(\s+ascendentes)?\s+(?:de\s+)?(?:(≤|≥)\s*(\d+)|((?:\d+\s*(?:,|o)\s*)*\d+))?\s*semitonos?\b/i.exec(trozo);
    const saltos = /saltos\s*≥\s*(\d)\.?ª\s+en\s*≥\s*(\d+)\s*%/i.exec(trozo);
    const SEMITONOS_DEL_GRADO = { 3: 3, 4: 5, 5: 7, 6: 8, 7: 10, 8: 12 };
    const base = (texto) => ({ tipo: 'intervalos', pistas: pistasDeLaMelodia('', rasgo), texto });
    // «≥70 % conjuntos» con la medida «% de intervalos ≤2 semitonos» (canto llano): manda la medida de la carta, y ahí entra
    // la nota repetida —la cuerda de recitado del gregoriano—. Leído como 1-2 st, el recitado contaba en contra (2026-12-26).
    const medidaEnSemitonos = /intervalos\s*≤\s*(\d+)\s*semitonos/i.exec(rasgo.medida || '');
    const semitonosConjuntos = medidaEnSemitonos ? Array.from({ length: Number(medidaEnSemitonos[1]) + 1 }, (unused, valor) => valor) : [1, 2];
    // «≥60 % de grados conjuntos» (pastoral) habla de cómo se MUEVE la línea: la nota repetida ni es paso ni es salto. La vara
    // melodia ya lo mide así («de los intervalos que se mueven»); aquí el vaivén de la siciliana (Re Do Re, Re Re) contaba
    // como salto: 60 y 54 % donde la línea camina el 67 y el 62 % (2026-12-26).
    const soloLosQueSeMueven = !semitonosConjuntos.includes(0);
    if (conjuntos) salida.push({ ...base(conjuntos[0]), semitonos: semitonosConjuntos, ...(soloLosQueSeMueven && { sinRepetidas: true }), sentido: conjuntos[1], fraccion: Number(conjuntos[2]) / 100 });
    else if (deSemitonos) {
      const [, sentido, cifra, queSeMueven, ascendentes, comparador, umbral, lista] = deSemitonos;
      // «intervalos de semitono» a secas = 1 semitono.
      const semitonos = lista ? lista.match(/\d+/g).map(Number) : !comparador ? [1]
        : (comparador === '≤' ? Array.from({ length: Number(umbral) + 1 }, (unused, valor) => valor) : { desde: Number(umbral) });
      salida.push({ ...base(deSemitonos[0]), semitonos, ...(queSeMueven && { sinRepetidas: true }), ...(ascendentes && { ascendentes: true }), sentido, fraccion: Number(cifra) / 100 });
    } else if (saltos && SEMITONOS_DEL_GRADO[saltos[1]]) {
      salida.push({ ...base(saltos[0]), semitonos: { desde: SEMITONOS_DEL_GRADO[saltos[1]] }, sentido: '≥', fraccion: Number(saltos[2]) / 100 });
    }
  }
  // ALTURAS DISTINTAS POR COMPÁS: «≤3 clases de altura por compás», «≤4 alturas por compás». «por 8 compases» no.
  const porCompas = /(≤|≥)\s*(\d+)\s*(?:clases de altura|alturas)(?:\s+distintas)?\s+por\s+compás/i.exec(trozo)
    || (/^\s*(≤|≥)\s*(\d+)\s*$/.exec(trozo) && /(?:clases de altura|alturas) distintas del? \w+ por compás/i.test(rasgo.medida) ? /^\s*(≤|≥)\s*(\d+)\s*$/.exec(trozo) : null);
  if (porCompas) salida.push({ tipo: 'alturasPorCompas', pistas: pistasDeLaMelodia('', rasgo), ...(porCompas[1] === '≤' ? { max: Number(porCompas[2]) } : { min: Number(porCompas[2]) }), fraccion: 0.8, texto: porCompas[0].trim() });
  // REGISTRO DE TODO: «MIDI 45-79; ninguna nota > MIDI 84» con medida «altura de todas las notas».
  const todas = /MIDI\s*(\d+)\s*[-–]\s*(\d+)/i.exec(trozo);
  if (todas && /todas las notas/i.test(rasgo.medida) && !pistasNombradas(trozo.slice(0, todas.index)).length) {
    salida.push({ tipo: 'registro', pistas: ['*'], min: Number(todas[1]), max: Number(todas[2]), media: false, fraccion: 0.8, texto: todas[0] });
  }
  const techo = /ninguna nota\s*>\s*MIDI\s*(\d+)/i.exec(trozo);
  if (techo && /todas las notas/i.test(rasgo.medida)) salida.push({ tipo: 'registro', pistas: ['*'], min: -Infinity, max: Number(techo[1]), media: false, fraccion: 1, texto: techo[0] });
  // ÁMBITO (de la frase o del compás): «ámbito de frase ≤ 9 semitonos», «ámbito 12–20 semitonos», «rango ≥1 octava», «rango
  // ≤1,5 octavas», «ámbito ≥ 9ª», «canto-llano: ámbito ≤ 13» y, con la medida «ámbito del lead», «≤ 10 semitonos» a secas.
  // Se mide en ventanas de 4 compases (la frase de casi todo el motor) o de 1 si la medida dice «por compás»: el ámbito de
  // la canción entera mezclaría la subida de octava del último estribillo con la frase.
  if (!/primer cuarto|simult[aá]ne/i.test(rasgo.medida)) {
    const UNIDAD = '(\\d+(?:[.,]\\d+)?)\\s*(octavas?|semitonos|st|ª)?';
    const conPalabra = new RegExp(`(?:[aá]mbito|rango)(?:\\s+de(?:\\s+la)?\\s+frase)?\\s*(?:(≤|≥)\\s*${UNIDAD}|(\\d+)\\s*[-–]\\s*(\\d+)\\s*semitonos)`, 'i').exec(trozo);
    const aSecas = /^(?:[aá]mbito|rango)/i.test(rasgo.medida.trim()) || /[aá]mbito del lead|rango MIDI del lead/i.test(rasgo.medida)
      ? new RegExp(`^\\s*(≤|≥)\\s*${UNIDAD}\\s*$`, 'i').exec(trozo) : null;
    const hallado = conPalabra || aSecas;
    if (hallado) {
      const aSemitonos = (cifra, unidad, sentido) => {
        const valor = numero(cifra);
        if (/octava/i.test(unidad || '')) return valor * 12;
        if (unidad === 'ª') return { 8: 12, 9: sentido === '≥' ? 13 : 14, 10: sentido === '≥' ? 15 : 16 }[valor] ?? null;
        return valor;
      };
      // «rango ≥1 octava por 8 compases» (12-25, edm festival): el gancho de club es un período de ocho; en ventanas de 4 se
      // medía media frase y el himno que recorre la octava entera salía estrecho.
      const ventana = /por compás/i.test(rasgo.medida) ? 1 : (/por 8 compases/i.test(trozo) ? 8 : 4);
      const [min, max] = hallado[4] ? [Number(hallado[4]), Number(hallado[5])]
        : (hallado[1] === '≤' ? [0, aSemitonos(hallado[2], hallado[3], '≤')] : [aSemitonos(hallado[2], hallado[3], '≥'), Infinity]);
      const pistas = pistasDeLaMelodia(trozo.slice(0, hallado.index), rasgo);
      if (Number.isFinite(min) && max !== null && pistas.length) salida.push({ tipo: 'ambito', pistas, min, max, ventana, texto: hallado[0].trim() });
    }
  }
  // ¿CANTA EL LEAD?: «lead activo en ≥60 % de compases», «lead ausente ≥50 % de compases».
  const presente = /^\s*lead\s+(activo|ausente)\s+(?:en\s*)?≥\s*(\d+)\s*%\s*de\s+compases\s*$/i.exec(trozo);
  if (presente) {
    const fraccion = Number(presente[2]) / 100;
    salida.push({ tipo: 'presencia', pistas: ['lead'], ambito: 'cancion', ...(/activo/i.test(presente[1]) ? { min: fraccion, max: 1 } : { min: 0, max: Math.round((1 - fraccion) * 100) / 100 }), texto: presente[0].trim() });
  }
  return salida;
}

// ---------- normalizar un rasgo ----------
const RAZON_POR_DIMENSION = {
  forma: 'la carta compara secciones o motivos entre sí; el arnés graba compás a compás y esa comparación no se ha traducido',
  melodia: 'contorno, ornamentos o intervalos de la melodía sin cifra traducible',
  armonia: 'función armónica o grados sin cifra traducible (el arnés graba raíz y escala, no la función)',
  timbre: 'el instrumento se nombra con palabras que no son ids del motor, o pide algo más que el banco (registro, gesto)',
  bateria: 'patrón sin rejilla de 16 pasos ni recuento traducible (tresillo, ciclo largo, acento, coincidencia entre pistas)',
  bajo: 'relación con la armonía o con otra pista sin cifra traducible',
  tempo: 'tempo en otra unidad (corcheas/s, ciclos, aceleración) que no se ha convertido a BPM',
  densidad: 'recuento sin pista o sin cifra traducible',
};

function normalizarRasgo(rasgoCrudo, { vocabulario = vocabularioDelMotor() } = {}) {
  const rasgo = {
    dimension: String(rasgoCrudo.dimension || ''),
    regla: String(rasgoCrudo.regla || ''),
    medida: String(rasgoCrudo.medida || ''),
    valor: String(rasgoCrudo.valor || ''),
  };
  const comprobaciones = [];
  if (rasgo.dimension === 'tempo') comprobaciones.push(...extraerTempo(rasgo));
  comprobaciones.push(...extraerSwing(rasgo));
  if (rasgo.dimension !== 'tempo') {
    // LA REGLA DE UNA SECCIÓN (2026-11-21, carta de rock:power-balada «verso: kick X.........X..... · snare …; estribillo:
    // snare 4,12»): el medio tiempo es del verso y el lector lo exigía en todos los compases de groove/peak, estribillos
    // incluidos (52 % y 46 % con la batería de la carta). Lo que va tras «verso:» o «estribillo» hasta el siguiente «;» se
    // mide solo en esa sección (comprobacion.seccion; cartas-de-idioma.js lo filtra).
    const trozos = rasgo.valor.split(/\s*;\s*/).flatMap((parte) => {
      const ambito = /^\s*(verso|estribillo)\b\s*:?\s*/i.exec(parte);
      const seccion = ambito ? (/^verso/i.test(ambito[1]) ? 'verse' : 'chorus') : null;
      return (ambito ? parte.slice(ambito[0].length) : parte).split(/\s*·\s*/).map((trozo) => ({ trozo, seccion }));
    // «pad=industrial-drone y chords=industrial-stab» (12-18): la «y» separa dos asignaciones como la coma.
    }).flatMap(({ trozo, seccion }) => (/=|∈/.test(trozo) ? trozo.split(/(?:,|\s+y)\s*(?=[a-z_/]+\s*(?:=|∈))/) : [trozo]).map((pedazo) => ({ trozo: pedazo, seccion })));
    for (const { trozo, seccion } of trozos) {
      const delTrozo = [
        ...extraerRejillas(trozo, rasgo),
        ...extraerPasos(trozo, rasgo),
        ...extraerGolpes(trozo, rasgo),
        ...extraerTimbres(trozo, rasgo, vocabulario),
        ...extraerEscala(trozo, rasgo),
        ...extraerRegistro(trozo, rasgo),
        ...extraerDuracion(trozo, rasgo),
        ...extraerFueraDeTiempos(trozo, rasgo),
        ...extraerArmonia(trozo, rasgo),
        ...extraerMelodia(trozo, rasgo),
      ];
      // Los ataques solo si nada más leyó el trozo («hihat 8-12» ya es un recuento de golpes).
      if (!delTrozo.some((comprobacion) => comprobacion.tipo === 'golpes')) delTrozo.push(...extraerAtaques(trozo, rasgo));
      // El timbre en castellano y la presencia de pista, solo en los rasgos de timbre y si nada más leyó el trozo.
      if (rasgo.dimension === 'timbre' && !delTrozo.length) {
        const presencia = extraerPresencia(trozo, rasgo);
        delTrozo.push(...(presencia.length ? presencia : timbreDicho(trozo, rasgo, vocabulario)));
      }
      comprobaciones.push(...delTrozo.map((comprobacion) => (seccion ? { ...comprobacion, seccion } : comprobacion)));
    }
  }
  const unicas = [];
  const vistas = new Set();
  for (const comprobacion of comprobaciones) {
    const clave = JSON.stringify(comprobacion);
    if (!vistas.has(clave)) { vistas.add(clave); unicas.push(comprobacion); }
  }
  return { ...rasgo, comprobaciones: unicas, noMedible: unicas.length ? null : (RAZON_POR_DIMENSION[rasgo.dimension] || 'sin cifra traducible') };
}

// ---------- leer las cartas ----------
function leerFamilia(archivo, opciones) {
  const datos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  const caras = [];
  for (const [genero, carasDelGenero] of Object.entries(datos.generos || {})) {
    for (const [cara, ficha] of Object.entries(carasDelGenero || {})) {
      caras.push({ familia: datos.familia, genero, cara, rasgos: (ficha.rasgos || []).map((rasgo) => normalizarRasgo(rasgo, opciones)) });
    }
  }
  return caras;
}

let todasEnCache = null;
function leerTodas({ carpeta = CARPETA_CARTAS, vocabulario } = {}) {
  if (todasEnCache && carpeta === CARPETA_CARTAS && !vocabulario) return todasEnCache;
  const opciones = vocabulario ? { vocabulario } : {};
  const caras = fs.readdirSync(carpeta).filter((archivo) => archivo.endsWith('.json')).sort()
    .flatMap((archivo) => leerFamilia(path.join(carpeta, archivo), opciones));
  if (carpeta === CARPETA_CARTAS && !vocabulario) todasEnCache = caras;
  return caras;
}

// La carta de una cara. El nombre de la cara que graba el arnés es el de la receta: se busca exacto y, si no,
// sin prefijo de género ni guiones («orbita-profunda» ↔ «profunda»).
function cartaDeLaCara(genero, cara, opciones) {
  const caras = leerTodas(opciones);
  const delGenero = caras.filter((ficha) => ficha.genero === genero);
  const exacta = delGenero.find((ficha) => ficha.cara === cara);
  if (exacta) return exacta;
  const limpio = (nombre) => normalizarId(String(nombre || '').replace(new RegExp(`^${genero}-`), ''));
  return delGenero.find((ficha) => limpio(ficha.cara) === limpio(cara)) || null;
}
const rasgosDeLaCara = (genero, cara, opciones) => (cartaDeLaCara(genero, cara, opciones) || { rasgos: [] }).rasgos;

// Recuento por familia: cuántos rasgos tienen al menos una comprobación, y de qué tipo.
function clasificar(caras = leerTodas()) {
  const porFamilia = {};
  for (const ficha of caras) {
    const fila = porFamilia[ficha.familia] || (porFamilia[ficha.familia] = { caras: 0, rasgos: 0, comprobables: 0, comprobaciones: 0, porTipo: {}, porDimension: {} });
    fila.caras += 1;
    for (const rasgo of ficha.rasgos) {
      fila.rasgos += 1;
      const dimension = fila.porDimension[rasgo.dimension] || (fila.porDimension[rasgo.dimension] = { rasgos: 0, comprobables: 0 });
      dimension.rasgos += 1;
      if (!rasgo.comprobaciones.length) continue;
      fila.comprobables += 1; dimension.comprobables += 1;
      for (const comprobacion of rasgo.comprobaciones) {
        fila.comprobaciones += 1;
        fila.porTipo[comprobacion.tipo] = (fila.porTipo[comprobacion.tipo] || 0) + 1;
      }
    }
  }
  return porFamilia;
}

module.exports = { normalizarRasgo, leerTodas, cartaDeLaCara, rasgosDeLaCara, clasificar, vocabularioDelMotor, instrumentoConocido, CARPETA_CARTAS, PISTAS };
