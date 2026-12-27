#!/usr/bin/env node
/**
 * CATÁLOGO DE PATOLOGÍAS — cada bug perceptual arreglado deja un detector detrás.
 * ============================================================================
 * El problema que resuelve: llevamos ~250 revisiones diagnosticando A OÍDO formas de
 * sonar mal (progresión inerte, bajo clavado, "mecánico", "plano", roles mudos, la
 * canción que no se despide). Cada diagnóstico costó una sesión de escucha y el
 * conocimiento se quedó en PROSA — así que la misma patología puede reaparecer en otro
 * género y hay que volver a descubrirla igual de caro.
 *
 * Este script convierte cada modo de fallo documentado en un DETECTOR PERMANENTE que
 * corre headless sobre el snapshot real del AutoDJ. No mide "¿suena bien?" (eso es el
 * oído); mide "¿está pasando alguna de las cosas que YA sabemos que suenan mal?".
 *
 * DISCIPLINA (la parte importante): cuando se diagnostique una patología nueva a oído y
 * se arregle, se AÑADE aquí un detector con su `origen`. El catálogo solo crece, y el
 * coste de escucha de cada bug se paga UNA vez.
 *
 * Relación con lo que ya había:
 *   - `eval:richness` cruza lo ESPERADO por género contra lo que se dispara (cobertura).
 *   - `eval:compare` diffea el máster renderizado contra un baseline (regresión de audio).
 *   - esto mira la COMPOSICIÓN en busca de patologías conocidas, sin baseline ni tabla de
 *     expectativas: son verdades que valen para cualquier género (con sus exenciones).
 *
 * Uso:
 *   node scripts/eval/pathology-detectors.js                    # todos los snapshots conocidos
 *   node scripts/eval/pathology-detectors.js --dir reportes/qa-snapshots
 *   node scripts/eval/pathology-detectors.js --snapshot a.json b.json
 *   node scripts/eval/pathology-detectors.js --detector armonia-inerte
 *   node scripts/eval/pathology-detectors.js --list             # el catálogo y su origen
 *   node scripts/eval/pathology-detectors.js --json reportes/patologias.json
 *   node scripts/eval/pathology-detectors.js --strict            # exit 1 si hay severidad alta
 *
 * Los snapshots los produce `npm run validate:autodj:browser` (puppeteer + motor real).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ_REPO = path.resolve(__dirname, '..', '..');
const GENRE_EXPECTED_FEATURES = require(path.join(RAIZ_REPO, 'src/config/genre-expected-features.js'));

const DIRECTORIOS_SNAPSHOT_POR_DEFECTO = [
  path.join(RAIZ_REPO, 'reportes', 'qa-snapshots'),
  path.join(RAIZ_REPO, 'reportes', 'qa-snapshots-tema'),
];

const PASOS_POR_COMPAS = 16;

// ── PROGRESIONES DECLARADAS (2026-08-04) ──────────────────────────────────────────
// La biblioteca canónica vive en src/music/harmony-engine.js como grados romanos
// (technoMinimal: ["i","i","i","bVII"]). Se parsea LA FUENTE para no duplicar la verdad:
// lo que importa aquí es cuántas RAÍCES DISTINTAS declara cada progresión — esa es la
// promesa contra la que se compara lo que suena.
const RAICES_DECLARADAS_POR_PROGRESION = (() => {
  const tabla = {};
  try {
    const fuente = fs.readFileSync(path.join(RAIZ_REPO, 'src', 'music', 'harmony-engine.js'), 'utf8');
    const re = /(\w+):\s*\[((?:\s*"[b#]?[ivIV]+(?:maj7|m7|7|dim|aug|sus\d?)?"\s*,?)+)\]/g;
    let m;
    while ((m = re.exec(fuente))) {
      const grados = [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1].replace(/(maj7|m7|dim|aug|sus\d?|7)$/,'').toLowerCase());
      if (grados.length >= 2) tabla[m[1]] = new Set(grados).size;
    }
  } catch (_e) { /* sin fuente: el eje declarado no opina */ }
  return tabla;
})();


const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  rojo: '\x1b[31m', amarillo: '\x1b[33m', verde: '\x1b[32m', cian: '\x1b[36m', gris: '\x1b[90m',
};

// ─────────────────────────── clasificación de pistas ───────────────────────────

const RE_PERCUSION = /^(kick|snare|hihat|hat|clap|perc|tom|ride|crash|cymbal|shaker|conga|bongo|timbal|darbuka|bodhran|cajon|tabla|djembe|drum)/i;
const RE_ARMONICA = /^(bass|bass_synth|chords|keys|pad|synth_pad|strings|organ|guitar_rhythm|brass|accordion)/i;
const RE_DRONE = /(drone|tanpura|bourdon|sruti)/i;

function esPistaDePercusion(idPista) { return RE_PERCUSION.test(String(idPista || '')); }
function esPistaArmonica(idPista) { return RE_ARMONICA.test(String(idPista || '')); }
function esPistaDeDrone(idPista) { return RE_DRONE.test(String(idPista || '')); }

// Familias donde la INMOVILIDAD armónica y la repetición son IDIOMÁTICAS, no un fallo:
// atmos vive del drone (ambient/newage/ingravidez) y world se apoya en el bordón modal
// (maqam/raga: la tónica fija ES el género — ver memoria SAYR/arabic).
const FAMILIAS_CON_DRONE = new Set(['atmos', 'world']);
// Electrónica: el loop deliberado es el material. Umbrales de repetición más laxos.
const FAMILIAS_DE_LOOP = new Set(['electronic', 'urban', 'downtempo']);

function familiaDelGenero(genero) {
  const ficha = GENRE_EXPECTED_FEATURES[String(genero || '').toLowerCase()];
  return ficha && ficha.family ? ficha.family : null;
}

// ─────────────────────────── normalización del snapshot ───────────────────────────

function hashDeNotas(notas) {
  // Hash estable del CONTENIDO rítmico-melódico (no de la velocity, que la humanización
  // mueve sola): dos compases con el mismo hash suenan como la misma frase.
  const firma = notas
    .slice()
    .sort((a, b) => (a.startStep - b.startStep) || (a.pitch - b.pitch))
    .map((n) => `${n.pitch}@${n.startStep}:${n.durationSteps}`)
    .join('|');
  let acumulado = 5381;
  for (let i = 0; i < firma.length; i += 1) acumulado = ((acumulado * 33) ^ firma.charCodeAt(i)) >>> 0;
  return acumulado.toString(16).padStart(8, '0');
}

function normalizarSnapshot(rutaSnapshot) {
  const crudo = JSON.parse(fs.readFileSync(path.resolve(rutaSnapshot), 'utf8'));
  const genero = String(crudo.auditGenre || crudo.state?.autoComposerGenre || '').toLowerCase();

  // GOTCHA heredado de richness-audit: algunos snapshots traen `clips: []` vacío y los
  // clips REALES en arrangementState.clips. Quedarse con el array vacío reportaba TODO
  // mudo (falsos positivos en cascada). Prefiere el array NO vacío.
  const clipsDeArreglo = Array.isArray(crudo.arrangementState?.clips) ? crudo.arrangementState.clips : [];
  const clipsCrudos = (Array.isArray(crudo.clips) && crudo.clips.length) ? crudo.clips : clipsDeArreglo;
  const clipsGestionados = clipsCrudos.filter((clip) => clip && clip.__autoDjManaged);
  const clipsMidi = crudo.midiClips || crudo.midi || {};

  const pistas = new Map();
  let compasesDeLaCancion = 0;
  let clipsArrastrados = 0;

  for (const clip of clipsGestionados) {
    const idPista = String(clip.trackId || '').toLowerCase();
    if (!idPista) continue;
    const midi = clipsMidi[clip.midiClipId] || null;
    const notas = Array.isArray(midi?.notes) ? midi.notes.filter((n) => n && Number.isFinite(Number(n.pitch))) : [];
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    const compasesDeDuracion = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    compasesDeLaCancion = Math.max(compasesDeLaCancion, compasInicial + compasesDeDuracion);

    if (!pistas.has(idPista)) {
      pistas.set(idPista, { id: idPista, clips: [], totalNotas: 0, clipsConNotas: 0 });
    }
    const pista = pistas.get(idPista);
    const traza = midi?.__compositionTrace || clip.__compositionTrace || null;
    // ARRASTRE DE OTRO GÉNERO (2026-08-06). Misma regla que compasesDeBateria, aplicada
    // a los CLIPS: en un snapshot de maratón/rotación, la ventana del arreglo aún
    // contiene clips compuestos bajo el género ANTERIOR (el sello traza.genre lo dice).
    // Auditarlos acusa al género equivocado — cazado con reggae: "keys 50% de clases
    // que nadie toca" era material arrastrado; el snapshot de género fijo daba 98% EN
    // MODO. Los clips sin sello se conservan (motor viejo / generadores sin traza).
    if (genero && traza && traza.genre && String(traza.genre).toLowerCase() !== genero) {
      clipsArrastrados += 1;
      continue;
    }
    pista.clips.push({
      compasInicial,
      compasesDeDuracion,
      notas,
      hash: notas.length ? (traza?.noteHash || hashDeNotas(notas)) : null,
      generador: traza?.generator || null,
      // EL ROL, NO SOLO EL NOMBRE (2026-08-03). La regla "si un generador firma el silencio
      // no es un fallo" solo miraba el NOMBRE del generador, y la firma real vive muchas
      // veces en el rol: ska/reggae callan su cuarta capa con generator "SkaCoreTrio" +
      // role "silence-fourth-layer", y flamenco con "FlamencoCanonicalDuo" +
      // "silence-extra-guitar". Ninguno de los dos nombres dice "silencio", así que el
      // detector acusaba de "rol sin notas" a dos decisiones tomadas de oído.
      rol: traza?.role || null,
    });
    pista.totalNotas += notas.length;
    if (notas.length) pista.clipsConNotas += 1;
  }

  for (const pista of pistas.values()) pista.clips.sort((a, b) => a.compasInicial - b.compasInicial);

  const traza = crudo.playbackTrace || {};
  return {
    archivo: path.basename(rutaSnapshot),
    ruta: rutaSnapshot,
    genero,
    familia: familiaDelGenero(genero),
    compasesDeLaCancion,
    clipsArrastrados,
    pistas,
    canales: traza.channelState || {},
    disparosPosibles: traza.triggerableStarts || {},
    pasosConGateAbierto: traza.gateCounts || {},
    pasosConClipActivo: traza.activeCounts || {},
    pasosMedidos: Math.max(1, Math.round(Number(traza.smokeBars) || 0) * PASOS_POR_COMPAS),
    // drumBars es un log GLOBAL de sesión (cazado 2026-08-02 con el maratón): un
    // snapshot tomado tras horas de sesión arrastra los compases de TODOS los géneros
    // anteriores, y una racha idéntica en cualquier punto de la noche hacía saltar
    // bucle-machacado en los 128 snapshots (127 falsos). Solo cuentan los compases
    // del género auditado; las entradas antiguas sin campo genre se conservan.
    compasesDeBateria: (Array.isArray(crudo.drumBars) ? crudo.drumBars : [])
      .filter((b) => b && (!b.genre || !genero || String(b.genre).toLowerCase() === genero)),
    eventosDeCapa: Array.isArray(crudo.layerEvents) ? crudo.layerEvents : [],
    // LA PELÍCULA (snapshots desde 2026-07-25): un registro por compás con volúmenes de
    // canal, fase, sección y raíz. Es lo que permite distinguir "mudo porque descansa" de
    // "mudo porque está roto" — con la foto sola era imposible y costó 3 falsos positivos.
    // Los snapshots viejos no la traen: los detectores que la usan degradan a no opinar.
    lineaDeTiempo: Array.isArray(crudo.lineaDeTiempo) ? crudo.lineaDeTiempo : [],
    // QUÉ MUESTRA SONÓ EN CADA NOTA (snapshots desde 2026-07-28): banco, wav, nota pedida,
    // zona elegida y semitonos estirados. Es lo que `quienSono()` enseña en consola.
    muestras: Array.isArray(traza.muestras) ? traza.muestras : [],
    // Grave delegado a la ruta de patrón (ver rol-sin-notas): snapshots desde 2026-08-01.
    bassDelegado: crudo.bassDelegadoAlSinte === true,
    // La PROGRESIÓN DECLARADA por la receta de la canción (2026-08-04): es la vara que
    // separa el pedal idiomático de la cadena rota en armonia-inerte.
    recetaNombre: String(crudo.state?.autoComposerSongRecipe?.name || ''),
    recetaProgresion: String(crudo.state?.autoComposerSongRecipe?.progression || ''),
    // Los grados que phrase-plan PUBLICÓ de verdad (exportados al snapshot 2026-08-04):
    // cuando existen, son la autoridad armónica más cercana — la receta solo promete si
    // nadie la sobrescribió aguas abajo.
    // Publicación con SELLO de frescura: si el sello dice que los grados se publicaron
    // para OTRO género (resto de la canción anterior en la misma sesión de navegador),
    // no son autoridad de esta — medido: 4 géneros seguidos con los mismos 10 grados.
    // Sin sello (snapshot viejo) se aceptan como antes: mejor autoridad dudosa visible
    // que caer en silencio a la receta.
    gradosPublicados: (Array.isArray(crudo.state?.activeProgressionDegrees)
      && (!crudo.state?.activeProgressionStamp
        || !crudo.state.activeProgressionStamp.genero
        || crudo.state.activeProgressionStamp.genero === String(crudo.state?.autoComposerGenre || '')))
      ? crudo.state.activeProgressionDegrees : null,
    // La autoridad DE BANDA (2026-08-04): en los géneros de banda la progresión que se
    // consume es bandState (vamp por canción/tabla por sección), NO la receta —
    // esGeneroDeBandaProg la puentea. El vamp de la canción entera pesa más que la
    // progresión de la última sección capturada.
    progresionDeBanda: Array.isArray(crudo.state?.bandSongProgression) && crudo.state.bandSongProgression.length
      ? crudo.state.bandSongProgression
      : (Array.isArray(crudo.state?.bandProgression) && crudo.state.bandProgression.length
        ? crudo.state.bandProgression : null),
    // ¿La promesa de banda es DE CANCIÓN o de sección? bandProgression es
    // bandState.currentProgression: se RE-SORTEA al entrar en cada sección
    // (getChordProgression), así que solo promete para la sección que estaba activa al
    // capturar — una ventana de 12 compases cruza secciones y compararla contra esa
    // única progresión es vara equivocada (jazz ALTA por un V-I de sección legítimo).
    progresionDeBandaEsDeCancion: Array.isArray(crudo.state?.bandSongProgression)
      && crudo.state.bandSongProgression.length > 0,
    estado: crudo.state || {},
  };
}

// Resumen por pista de la línea de tiempo: cuántos compases muda, cuál es la racha muda
// más larga y cuántas veces conmuta on/off. La RACHA y las CONMUTACIONES son las dos
// señales que la foto no puede dar: una racha larga es una capa perdida, y muchas
// conmutaciones son un parpadeo (dos gobernadores peleándose por el mismo fader).
// LA CLAVE ES COMPARAR CADA SECCIÓN CONSIGO MISMA. La racha muda a secas NO sirve: una
// capa de estribillo (el synth_pad de rock) calla 20 compases seguidos POR DISEÑO, y
// medirla así la acusaba en falso. Lo que sí es siempre defecto es la INCOHERENCIA: que
// en unos compases de "chorus" suene y en otros de "chorus" no. Eso no lo puede decidir
// ningún umbral global — solo la película con la sección al lado.
function resumirPresenciaEnElTiempo(lineaDeTiempo, idPista) {
  let compasesConDato = 0;
  let compasesMudos = 0;
  let conmutacionesDentroDeSeccion = 0;
  let estabaMudo = null;
  let seccionAnterior = null;
  const porSeccion = new Map();

  for (const muestra of lineaDeTiempo) {
    const volumen = muestra && muestra.volumenes ? Number(muestra.volumenes[idPista]) : undefined;
    if (!Number.isFinite(volumen)) continue;
    compasesConDato += 1;
    const mudoAhora = volumen <= 0.0001;
    if (mudoAhora) compasesMudos += 1;

    const seccion = String((muestra && muestra.seccion) || '').toLowerCase() || null;
    if (seccion) {
      if (!porSeccion.has(seccion)) porSeccion.set(seccion, { audibles: 0, total: 0 });
      const acumulado = porSeccion.get(seccion);
      acumulado.total += 1;
      if (!mudoAhora) acumulado.audibles += 1;
    }
    // Conmutar AL CAMBIAR de sección es el arreglo respirando; conmutar DENTRO de la misma
    // sección es que dos gobernadores se pelean por el fader.
    if (estabaMudo !== null && estabaMudo !== mudoAhora && seccion && seccion === seccionAnterior) {
      conmutacionesDentroDeSeccion += 1;
    }
    estabaMudo = mudoAhora;
    seccionAnterior = seccion;
  }

  // Secciones donde la pista ni entra ni descansa: suena en parte de sus compases y en el
  // resto no. Con muestra suficiente, eso es indecisión, no dinámica.
  const seccionesIncoherentes = [...porSeccion.entries()]
    .filter(([, acumulado]) => acumulado.total >= 4)
    .map(([nombre, acumulado]) => ({
      nombre,
      audibles: acumulado.audibles,
      compases: acumulado.total,
      fraccion: acumulado.audibles / acumulado.total,
    }))
    .filter((seccion) => seccion.fraccion > 0.15 && seccion.fraccion < 0.85);

  return {
    compasesConDato,
    compasesMudos,
    conmutacionesDentroDeSeccion,
    seccionesIncoherentes,
    seccionesConDato: porSeccion.size,
  };
}

// ───────────────────────────────── el catálogo ─────────────────────────────────
//
// Cada entrada: id, nombre, sintoma (lo que oye el usuario), origen (el bug que la parió),
// detectar(ctx) → [{ severidad, pista?, detalle, medida }].

const CATALOGO_PATOLOGIAS = [

  {
    id: 'voz-en-otro-modo',
    nombre: 'Voz en otro modo — una pista no habla el idioma de las demás',
    sintoma: '"no suena en el mismo idioma que el resto", "desafina con la melodía", "el acompañamiento va por su lado"',
    origen: 'el acordeón de balcánica (r314): con D frigio, el lead salía [0,2,3,5,7,9,10] '
      + '—frigio exacto— y el pad [0,4,5,7,9,10], con un MI natural donde la escala pide MI '
      + 'BEMOL. Venía de construir la tríada con la quinta clavada a 7 en vez de la diatónica. '
      + 'Lo cazó el usuario DE OÍDO; esto lo hace automático para los 64 géneros.',
    detectar(ctx) {
      // POR CONSENSO, NO CONTRA UNA TABLA DE ESCALAS. Comparar contra la escala declarada
      // exigiría replicar aquí los intervalos de los ~20 modos del motor (incluido `arabic`
      // y los maqamat), y cualquier error en esa tabla daría falsos positivos en cadena.
      // Lo que se busca —"no habla el idioma de las demás"— es RELATIVO por definición: si
      // cuatro pistas coinciden en un conjunto de notas y una se sale sistemáticamente, esa
      // es la sospechosa, sin necesidad de saber cómo se llama la escala.
      // El BAJO queda fuera del consenso: su vocabulario son la tónica y la quinta por
      // definición, así que arrastra el "idioma común" hacia dos o tres clases y hace que
      // cualquier melodía completa parezca la rara. (Primera versión: con el bajo dentro,
      // el detector acusaba al LEAD de balcánica, que es justo la voz que sigue la escala
      // exacta. Se comprobó a mano antes de creerse el resultado.)
      const pistasConAltura = [...ctx.pistas.values()]
        .filter((p) => !esPistaDePercusion(p.id) && !esPistaDeDrone(p.id)
          && !/^(bass|sub|808)/.test(String(p.id || '')) && p.totalNotas >= 40);
      if (pistasConAltura.length < 3) return [];   // sin tres voces no hay consenso que romper

      const clasesPorPista = new Map();
      for (const pista of pistasConAltura) {
        const cuenta = new Map();
        let total = 0;
        for (const clip of pista.clips) {
          for (const nota of clip.notas) {
            const altura = Math.round(Number(nota.pitch));
            if (!Number.isFinite(altura)) continue;
            // SOLO NOTAS ESTRUCTURALES (2026-08-13): las apoyaturas y notas de paso
            // (dur ≤1 paso) son tensión deliberada — vecinas diatónicas que por diseño
            // NADIE más toca en ese instante. Al dosificarlas por emoción (furia ×1,65)
            // este detector pasó de 1 media a 3 ALTA acusando justo a la voz ornamentada
            // (dnb/metal/breakbeat, las clases "raras" eran 9ª/b7 de adorno). La
            // pertenencia al modo se juzga por lo que la voz SOSTIENE, no por sus comas.
            if ((Number(nota.dur) || Number(nota.durationSteps) || 1) <= 1) continue;
            const clase = ((altura % 12) + 12) % 12;
            cuenta.set(clase, (cuenta.get(clase) || 0) + 1);
            total += 1;
          }
        }
        // 40 notas mínimo: con menos, la proporción no significa nada. Con el corte en 12
        // el detector acusaba al pad de celta —18 notas, de las que 9 eran de la misma
        // clase— de hablar otro idioma. No hablaba otro idioma: es que tenía nueve notas.
        if (total >= 40) clasesPorPista.set(pista.id, { cuenta, total });
      }
      if (clasesPorPista.size < 3) return [];

      // Cuántas voces tocan cada clase. El criterio NO es "la mayoría la toca" —eso acusa a
      // quien tenga el vocabulario más rico— sino el contrario: una clase delata a su pista
      // cuando NADIE MÁS la toca. Es lo que pasaba con el acordeón de balcánica: aquel MI
      // natural no aparecía en ninguna otra voz.
      const votos = new Map();
      for (const { cuenta } of clasesPorPista.values()) {
        for (const clase of cuenta.keys()) votos.set(clase, (votos.get(clase) || 0) + 1);
      }
      const consenso = new Set([...votos.entries()].filter(([, v]) => v >= 2).map(([c]) => c));
      if (consenso.size < 5) return [];   // vocabulario común pobre (pentatónicas, drones)

      const hallazgos = [];
      for (const [idPista, { cuenta, total }] of clasesPorPista) {
        let ajenas = 0;
        const cuales = [];
        for (const [clase, veces] of cuenta) {
          if (consenso.has(clase)) continue;   // alguien más la toca → es del idioma común
          // Una nota cromática de paso es MÚSICA. Solo cuenta si esa clase ajena pesa: al
          // menos un 8% de lo que toca la pista, o sea que forma parte de su vocabulario.
          if (veces / total >= 0.08) { ajenas += veces; cuales.push(`${clase} (${Math.round(veces / total * 100)}%)`); }
        }
        const proporcion = ajenas / total;
        // 18% del vocabulario propio en notas que NINGUNA otra voz toca. Con el umbral en
        // 12% salían 18 avisos sobre 12 géneros —tantos que no señalan nada— y entre ellos
        // voces que se comprobaron correctas a mano.
        if (proporcion < 0.18 || !cuales.length) continue;
        // Un LEAD cromático puede ser perfectamente intencional (el solista se permite lo
        // que el acompañamiento no), así que no se le sube a 'alta' aunque se pase: lo que
        // de verdad delata un fallo de armonía es que se salga el ACOMPAÑAMIENTO.
        const esVozSolista = /^(lead|solo|melody|guitar_lead)/.test(String(idPista || ''));
        hallazgos.push({
          severidad: (proporcion >= 0.25 && !esVozSolista) ? 'alta' : 'media',
          pista: idPista,
          detalle: `${Math.round(proporcion * 100)}% de sus notas son clases que NINGUNA de las`
            + ` otras ${clasesPorPista.size - 1} voces toca: ${cuales.join(', ')}`
            + ` — el vocabulario común es [${[...consenso].sort((a, b) => a - b).join(',')}]`,
          medida: { pista: idPista, proporcion: Math.round(proporcion * 100) / 100, ajenas: cuales, consenso: [...consenso].sort((a, b) => a - b) },
        });
      }
      return hallazgos;
    },
  },


  {
    id: 'medios-amontonados',
    nombre: 'Medios amontonados — media banda tocando en la misma octava',
    sintoma: '"denso", "turbio", "como altavoces viejos", "sin cristalinidad", "sucio cuando entran todos"',
    origen: 'la queja más repetida del proyecto ("aun suena un poco turbia... la clásica, celta, '
      + 'flamenco, salsa tienen el sonido denso"). Se persiguió como problema de EQ y de reverb; '
      + 'turbio-denso-en-acusticos ya midió que era exceso de MEDIOS, pero nadie miraba la causa '
      + 'de arriba: cuántas voces están tocando a la vez en la misma octava.',
    detectar(ctx) {
      // La turbidez no se arregla con EQ si viene del ARREGLO. Cuando cuatro voces melódicas
      // ocupan la misma octava, sus armónicos se solapan y ninguna se distingue: es
      // exactamente el "todos tocando en el medio" que en una banda real evita el arreglista
      // separando registros. Se mide sobre las notas, no sobre el audio.
      const pistasConAltura = [...ctx.pistas.values()]
        .filter((p) => !esPistaDePercusion(p.id) && !esPistaDeDrone(p.id) && p.totalNotas > 0);
      if (pistasConAltura.length < 3) return [];

      const octavaPorPaso = new Map();   // paso → Map(octava → Set(pistas))
      for (const pista of pistasConAltura) {
        for (const clip of pista.clips) {
          const desplazamiento = clip.compasInicial * PASOS_POR_COMPAS;
          for (const nota of clip.notas) {
            const altura = Math.round(Number(nota.pitch));
            if (!Number.isFinite(altura)) continue;
            const inicio = desplazamiento + (Number(nota.startStep) || 0);
            const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
            const octava = Math.floor(altura / 12);
            for (let paso = inicio; paso < inicio + duracion; paso += 1) {
              if (!octavaPorPaso.has(paso)) octavaPorPaso.set(paso, new Map());
              const porOctava = octavaPorPaso.get(paso);
              if (!porOctava.has(octava)) porOctava.set(octava, []);
              porOctava.get(octava).push({ pista: pista.id, altura });
            }
          }
        }
      }
      if (!octavaPorPaso.size) return [];

      // EL UNÍSONO NO ENTURBIA, Y ESTA ES LA CLAVE DEL DETECTOR. En una sesión irlandesa
      // el fiddle, la flauta y el acordeón tocan LA MISMA nota a la vez: eso es el estilo,
      // no un defecto. Medido: celtic tiene 180 pasos con tres voces en la misma octava y
      // CERO con alturas distintas. Contar voces sin mirar sus alturas lo habría marcado
      // como el género más turbio del catálogo.
      // Lo que enturbia es que tres voces ocupen la misma octava con notas DIFERENTES:
      // ahí los armónicos se solapan y ninguna se distingue.
      let pasosApinados = 0;
      let peor = { alturas: 0, octava: null, quienes: [] };
      const culpables = new Map();
      for (const porOctava of octavaPorPaso.values()) {
        for (const [octava, voces] of porOctava) {
          const pistas = new Set(voces.map((v) => v.pista));
          const alturas = new Set(voces.map((v) => v.altura));
          if (pistas.size < 3 || alturas.size < 3) continue;
          pasosApinados += 1;
          for (const p of pistas) culpables.set(p, (culpables.get(p) || 0) + 1);
          if (alturas.size > peor.alturas) peor = { alturas: alturas.size, octava, quienes: [...pistas] };
        }
      }
      const fraccion = pasosApinados / octavaPorPaso.size;
      // Umbral fijado CON DATOS, no a ojo: medido sobre siete géneros, el más apiñado es
      // flamenco con un 10% y el resto se queda entre el 2% y el 7%. El 15% es por tanto
      // una regresión clara respecto a lo que hoy hace el motor, no un ideal inventado.
      if (fraccion < 0.15) return [];

      const masCulpables = [...culpables.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([p]) => p);
      return [{
        severidad: fraccion >= 0.30 ? 'alta' : 'media',
        pista: masCulpables.join('+'),
        detalle: `${Math.round(fraccion * 100)}% del tiempo hay 3+ voces melódicas en la misma octava`
          + ` CON NOTAS DISTINTAS (hasta ${peor.alturas} alturas: ${peor.quienes.join(', ')}) — los`
          + ` armónicos se solapan y nada se distingue; es turbidez de ARREGLO, no de EQ`,
        medida: { fraccion: Math.round(fraccion * 100) / 100, pasos: pasosApinados, de: octavaPorPaso.size, alturas: peor.alturas, culpables: masCulpables },
      }];
    },
  },

  {
    id: 'registro-fuera-de-banco',
    nombre: 'Registro fuera del banco — se le piden notas que el instrumento no tiene',
    sintoma: '"desafina", "suena a pato/trompetilla", "chirría en lo agudo", "no suena al instrumento"',
    origen: 'trumpet-salsa-register-fold ("las trompetas en salsa no suenan de forma óptima") y '
      + 'los adornos de clásica que chirriaban por salirse del registro. Un banco acústico tiene '
      + 'un ámbito real; fuera de él la muestra se estira y deja de ser ese instrumento.',
    detectar(ctx) {
      // Se apoya en los disparos REALES (qué wav sonó para qué nota), no en la config: lo
      // que importa no es el rango declarado sino lo que acabó pidiéndose.
      const porBanco = new Map();
      for (const hit of ctx.muestras) {
        if (!hit.wav || !hit.banco) continue;        // banco sin resolver: no se juzga (headless)
        if (!Number.isFinite(hit.nota) || !Number.isFinite(hit.semitonos)) continue;
        if (!porBanco.has(hit.banco)) porBanco.set(hit.banco, { notas: [], fuera: [], pistas: new Set() });
        const b = porBanco.get(hit.banco);
        b.notas.push(hit.nota);
        b.pistas.add(hit.track || '?');
        // Estirar 4+ semitonos = ya no es el timbre del instrumento; 6+ es otro instrumento.
        if (Math.abs(hit.semitonos) >= 4) b.fuera.push({ nota: hit.nota, st: hit.semitonos });
      }
      const hallazgos = [];
      for (const [banco, b] of porBanco) {
        if (b.notas.length < 12) continue;
        const fraccion = b.fuera.length / b.notas.length;
        if (fraccion < 0.2) continue;
        const extremos = b.fuera.slice().sort((x, y) => Math.abs(y.st) - Math.abs(x.st))[0];
        hallazgos.push({
          severidad: fraccion >= 0.4 ? 'alta' : 'media',
          pista: [...b.pistas].join('+'),
          detalle: `"${banco}" toca ${Math.round(fraccion * 100)}% de sus notas fuera de su registro`
            + ` (${b.fuera.length} de ${b.notas.length}, la peor a ${extremos.st} semitonos de su muestra)`
            + ` — a esa distancia deja de sonar a ese instrumento`,
          medida: { banco, fuera: b.fuera.length, total: b.notas.length, peor: extremos.st, pistas: [...b.pistas] },
        });
      }
      return hallazgos;
    },
  },


  {
    id: 'muestra-estirada',
    nombre: 'Muestra estirada — el banco toca notas que no tiene',
    sintoma: '"desafina", "suena raro/fantasmal", "se mezclan y no encajan"',
    origen: 'el acordeón de balcánica (r307). OJO: aquel bug concreto —root mal declarado— NO '
      + 'se ve desde aquí (haría falta el pitch real del wav, que no está en el log) y lo caza '
      + '`npm run audit:zonas`. Esto vigila lo OTRO que salió del mismo caso: zonas que estiran '
      + 'tanto que pierden el timbre, y dos capas del mismo banco batiendo entre sí.',
    detectar(ctx) {
      const hallazgos = [];
      if (!ctx.muestras.length) return hallazgos;

      // 1) ZONA DEMASIADO ANCHA: el banco cubre un tramo con muy pocas muestras.
      //
      // CORREGIDO AL DÍA SIGUIENTE DE ESCRIBIRLO. La primera versión buscaba una zona
      // "sesgada" —que todas sus notas estirasen hacia el mismo lado— creyendo que eso
      // delataba un root mal declarado. Es un FALSO POSITIVO ESTRUCTURAL: en estos
      // manifests el campo `midi` es a la vez el root Y el inicio del rango, así que TODA
      // zona sana estira hacia arriba (root 50 cubriendo 50-53 da 0,1,2,3). Con ese
      // criterio saltaba cualquier zona de cuatro semitonos, y marcó como rotas cinco
      // zonas normales de guitar-electric y del acordeón YA ARREGLADO.
      //
      // Y de fondo: el bug del acordeón NO ES DETECTABLE desde aquí. Lo que lo delataba
      // era el pitch REAL del wav (50.25) frente al declarado (49), y ese dato no está en
      // el log — el estiramiento nominal (nota − zona) es idéntico en una zona sana y en
      // una con el root desplazado. Para eso está `npm run audit:zonas`.
      //
      // Lo que SÍ se ve aquí: cuánto se estira de verdad en uso real. Por encima de ~3
      // semitonos de media el timbre ya no es el del instrumento (una muestra de violín
      // subida una tercera suena a otra cosa), y eso significa que a la zona le faltan
      // muestras vecinas.
      // SOLO HITS CON WAV RESUELTO. Un hit sin `wav` significa que el banco NO llegó a
      // cargar (en headless los .wav no se descargan) y el motor cayó a una zona por
      // defecto —típicamente la 60— estirando lo que hiciera falta. Contarlos daba
      // "violin: 201 notas estirando 4.5 semitonos" en classical, que no es un defecto del
      // banco sino el entorno de prueba sin assets. Los sintetizados ((synth) lead…)
      // tampoco tienen zona que juzgar.
      const porZona = new Map();
      for (const hit of ctx.muestras) {
        if (!hit.wav) continue;
        if (!Number.isFinite(hit.semitonos) || !Number.isFinite(hit.zona)) continue;
        const clave = `${hit.banco}:${hit.zona}`;
        if (!porZona.has(clave)) porZona.set(clave, { banco: hit.banco, zona: hit.zona, wav: hit.wav, usos: [] });
        porZona.get(clave).usos.push(Math.abs(hit.semitonos));
      }
      for (const z of porZona.values()) {
        if (z.usos.length < 8) continue;                    // pocos datos: no se opina
        const media = z.usos.reduce((a, b) => a + b, 0) / z.usos.length;
        const maximo = Math.max(...z.usos);
        if (media >= 3 && maximo >= 5) {
          hallazgos.push({
            severidad: media >= 4.5 ? 'alta' : 'media',
            pista: null,
            detalle: `zona ${z.zona} de "${z.banco}" (${z.wav}): ${z.usos.length} notas estirando `
              + `${media.toFixed(1)} semitonos de media (hasta ${maximo}) — a esa distancia el timbre ya `
              + `no es el del instrumento; a la zona le faltan muestras vecinas`,
            medida: { banco: z.banco, zona: z.zona, wav: z.wav, usos: z.usos.length, media: Math.round(media * 100) / 100, maximo },
          });
        }
      }

      // 2) DOS PISTAS CON EL MISMO BANCO A LA VEZ. Por sí solo no es un defecto —el unísono
      // de acordeones es idiomático en una banda balcánica— pero si además una de las dos
      // está tocando estirado, las dos capas BATEN entre sí y eso es el "fantasmal".
      // CORREGIDO 2026-08-23 (falso positivo en rock: guitar_lead + guitar_rhythm, ambas
      // guitar-electric). Dos pistas con el mismo banco solo BATEN si tocan LA MISMA NOTA con
      // estiramientos distintos — el lead a 54-73 y la rítmica a 42-58 son dos guitarras de
      // una banda, no dos copias desafinadas. Y "estirado ≥ 1 st" no es defecto: un banco con
      // zonas cada 2 semitonos estira 1 st en la mitad de sus notas por construcción. Ahora
      // se exige misma altura en el mismo instante y distinta zona o distinto estiramiento.
      const porInstante = new Map();
      for (const hit of ctx.muestras) {
        if (!hit.track || !hit.banco || !hit.wav) continue;   // ver nota de arriba
        const instante = Math.round(Number(hit.t) * 20) / 20;   // 50 ms
        const clave = `${instante}:${hit.banco}`;
        if (!porInstante.has(clave)) porInstante.set(clave, new Map());
        const porPista = porInstante.get(clave);
        if (!porPista.has(hit.track)) porPista.set(hit.track, new Map());
        const altura = Math.round(Number(hit.nota));
        if (!Number.isFinite(altura)) continue;
        porPista.get(hit.track).set(altura, `${hit.zona}:${Math.round(Number(hit.semitonos) || 0)}`);
      }
      const dobles = new Map();
      for (const [clave, porPista] of porInstante) {
        if (porPista.size < 2) continue;
        const banco = clave.split(':').slice(1).join(':');
        const pistas = [...porPista.keys()];
        let unisonoBatiente = false;
        for (let i = 0; i < pistas.length && !unisonoBatiente; i += 1) {
          for (let j = i + 1; j < pistas.length && !unisonoBatiente; j += 1) {
            const a = porPista.get(pistas[i]);
            const b = porPista.get(pistas[j]);
            for (const [altura, firmaA] of a) {
              if (b.has(altura) && b.get(altura) !== firmaA) { unisonoBatiente = true; break; }
            }
          }
        }
        if (!dobles.has(banco)) dobles.set(banco, { veces: 0, conEstiramiento: 0, pistas: new Set() });
        const d = dobles.get(banco);
        d.veces += 1;
        if (unisonoBatiente) d.conEstiramiento += 1;
        for (const p of pistas) d.pistas.add(p);
      }
      for (const [banco, d] of dobles) {
        if (d.veces < 4 || !d.conEstiramiento) continue;
        hallazgos.push({
          severidad: 'media',
          pista: [...d.pistas].join('+'),
          detalle: `"${banco}" suena en ${[...d.pistas].join(' y ')} A LA VEZ en ${d.veces} instantes`
            + `, y en ${d.conEstiramiento} de ellos tocan LA MISMA NOTA con distinta muestra o`
            + ` estiramiento — dos copias del mismo timbre desafinadas entre sí baten (el "fantasmal")`,
          medida: { banco, instantes: d.veces, conEstiramiento: d.conEstiramiento, pistas: [...d.pistas] },
        });
      }
      return hallazgos;
    },
  },


  {
    id: 'trabajo-mudo',
    nombre: 'Trabajo mudo — se compone lo que nadie va a oír',
    sintoma: '"falta el lead", "el pad no está" · y de rebote: CPU quemada en móvil por voces inaudibles',
    origen: 'celta-lead-inaudible-cadena · mezcla-fuentes-fuera-de-gobierno · presence-guard',
    detectar(ctx) {
      const hallazgos = [];
      for (const [pista, canal] of Object.entries(ctx.canales)) {
        const disparos = Number(ctx.disparosPosibles[pista] || 0);
        if (disparos <= 0) continue; // sin notas que disparar no hay trabajo desperdiciado

        const volumen = Number(canal.volume);
        const silenciado = canal.muted === true || (Number.isFinite(volumen) && volumen <= 0.0001);
        if (silenciado) {
          // LA PELÍCULA MANDA SOBRE LA FOTO. Con línea de tiempo se juzga la TRAYECTORIA
          // (racha muda y parpadeo); sin ella el instante no prueba nada y se calla en las
          // secciones escasas, donde callar es lo correcto.
          const presencia = resumirPresenciaEnElTiempo(ctx.lineaDeTiempo, pista);
          if (presencia.compasesConDato >= 8 && presencia.seccionesConDato > 0) {
            // Parpadeo: conmuta DENTRO de una misma sección → dos gobernadores peleándose
            // por el fader (el patrón exacto de keys/synth_pad en rock antes del sello
            // __seccionGobiernaVolumen).
            if (presencia.conmutacionesDentroDeSeccion >= 4) {
              hallazgos.push({
                severidad: 'alta',
                pista,
                detalle: `PARPADEO: ${presencia.conmutacionesDentroDeSeccion} conmutaciones on/off DENTRO de la misma sección — dos gobernadores escribiendo el mismo fader`,
                medida: { ...presencia, disparos },
              });
            } else if (presencia.seccionesIncoherentes.length) {
              const peor = presencia.seccionesIncoherentes
                .slice().sort((a, b) => Math.abs(0.5 - a.fraccion) - Math.abs(0.5 - b.fraccion))[0];
              hallazgos.push({
                severidad: 'media',
                pista,
                detalle: `ni entra ni descansa: en "${peor.nombre}" suena en ${peor.audibles} de ${peor.compases} compases`
                  + ` (muda ${presencia.compasesMudos}/${presencia.compasesConDato} en total, ${disparos} arranques compuestos)`,
                medida: { ...presencia, disparos },
              });
            }
            // Silencio COHERENTE por sección (el pad que solo entra en estribillos) = diseño.
            continue; // con película, el instante ya no aporta
          }
          // Sin línea de tiempo (snapshots viejos): el instante es débil. En secciones
          // escasas el silencio es el arreglo respirando — no se opina.
          const seccionDelInstante = ctx.compasesDeBateria.length
            ? String(ctx.compasesDeBateria[ctx.compasesDeBateria.length - 1].section || '').toLowerCase()
            : '';
          if (/(intro|outro|break|breakdown|final|coda)/.test(seccionDelInstante)) continue;
          hallazgos.push({
            severidad: 'media',
            pista,
            detalle: `canal a volumen ${Number.isFinite(volumen) ? volumen.toFixed(3) : '?'}${canal.muted ? ' (muted)' : ''} pero el clip activo tiene ${disparos} arranques de nota en ${ctx.pasosMedidos} pasos`
              + ` (lectura instantánea${seccionDelInstante ? `, sección "${seccionDelInstante}"` : ''}; el snapshot no trae línea de tiempo — regenéralo para un veredicto firme)`,
            medida: { volumen, disparos, pasos: ctx.pasosMedidos, seccion: seccionDelInstante || null },
          });
          continue;
        }
        // Gate cerrado todo el tramo con notas listas: el arreglo compuso y luego se lo tragó.
        const gate = Number(ctx.pasosConGateAbierto[pista] || 0);
        if (gate === 0) {
          hallazgos.push({
            severidad: 'alta',
            pista,
            detalle: `gate del arreglo CERRADO en los ${ctx.pasosMedidos} pasos medidos, pero el clip tiene ${disparos} arranques de nota`,
            medida: { gate, disparos, pasos: ctx.pasosMedidos },
          });
        }
      }
      return hallazgos;
    },
  },

  {
    id: 'rol-sin-notas',
    nombre: 'Rol sin notas — el arreglo abre hueco para una pista que no toca',
    sintoma: '"suena vacío", "falta un instrumento en esa parte"',
    origen: 'siembra-sin-notas-instrument · bass-placeholder-clavado-c2',
    detectar(ctx) {
      const hallazgos = [];
      for (const pista of ctx.pistas.values()) {
        if (!pista.clips.length) continue;
        if (pista.totalNotas > 0) continue; // toca en algún sitio → no es la patología
        // FALSO POSITIVO cazado en la primera pasada (2026-07-25): kick/snare/hihat/clap salían
        // "sin notas" en los 20 snapshots. No es un bug: la percusión NO vive en clips MIDI, se
        // dispara desde el secuenciador de pasos (state.patterns) y sus clips son contenedores
        // vacíos por diseño. drumBars lo confirma (4-8 kicks por compás). Se audita aparte, abajo.
        if (esPistaDePercusion(pista.id)) continue;
        // REGLA GENERAL: SI UN GENERADOR FIRMA EL SILENCIO, NO ES UN FALLO (2026-07-26).
        // La traza de composición ya dice quién escribió el clip; cuando ese quién declara un
        // descanso deliberado (BassIntentionalRest: el bordón de gaita hace de bajo en el celta
        // con lead de gaita, el drop del dub), acusarlo de "sin notas" es acusar a una decisión
        // artística. Esto sustituye a las exenciones a mano por género: cualquier generador
        // futuro que firme su silencio queda respetado sin tocar este archivo.
        const generadoresDeLaPista = pista.clips.map((c) => String(c.generador || ''));
        if (generadoresDeLaPista.some((g) => /IntentionalRest|SilencioIntencional/i.test(g))) continue;
        // …Y LA FIRMA POR ROL. La regla de arriba pedía que el silencio se declarara en el
        // NOMBRE, y eso deja fuera a quien lo declara en el rol: `SkaCoreTrio` +
        // "silence-fourth-layer" (la cuarta capa de ska/reggae, retirada de oído el 08-03:
        // "suena un organillo todo el rato") y `FlamencoCanonicalDuo` + "silence-extra-guitar".
        // Se exige que TODOS los clips estén firmados así: uno suelto puede ser un tramo, pero
        // una pista entera firmada es la decisión artística completa.
        const rolesDeLaPista = pista.clips.map((c) => String(c.rol || ''));
        // 'reposo' es la firma de TechnoWarehouseSinVoz (misma palabra que admite el auditor).
        // …y 'plan-rest' (descanso de puerta de SectionLayerPlan), que en techno convive con
        // 'reposo' en la misma pista y hacía fallar el `every`.
        if (rolesDeLaPista.length && rolesDeLaPista.every((r) => /^silence-|-silence$|^reposo$|^plan-rest$/i.test(r))) continue;
        // DESCANSOS FIRMADOS POR LAS PUERTAS DE SECCIÓN (maratón 2026-08-02): los gates
        // (SectionLayerPlan plan-rest, SectionGate lead-off, ElectronicSceneGate) vacían
        // clips A PROPÓSITO según la dramaturgia. Si TODOS los clips visibles son
        // descansos de puerta, no se puede acusar "alta" — pero tampoco callar: puede
        // ser la cola de la canción (los clips viejos se podan del snapshot) o una
        // INANICIÓN real del protagonista (afrobeats/melody, cazada con los disparos
        // del maratón, no con clips). BAJA con la pregunta correcta.
        const todoSonDescansosDePuerta = generadoresDeLaPista.length
          && generadoresDeLaPista.every((g) => /SectionLayerPlan|SectionGate|ElectronicSceneGate/i.test(g));
        if (todoSonDescansosDePuerta) {
          hallazgos.push({
            severidad: 'baja',
            pista: pista.id,
            detalle: `${pista.clips.length} clips y todos son descansos firmados por puerta de sección — ¿ventana de evidencia corta (cola podada) o inanición del protagonista? Adjudicar con disparos reales (eval:maraton)`,
            medida: { clips: pista.clips.length, notas: 0 },
          });
          continue;
        }
        // SILENCIOS INTENCIONALES documentados: no toda pista muda es un fallo. La flauta
        // celta está apagada A PROPÓSITO desde 2026-07-09 (banco escaso; doblar al fiddle
        // sonaba artificial — knob CELTA_WIND_2NDVOICE la reactiva), y el motor le sigue
        // creando clips vacíos porque el silencio es la decisión, no la ausencia. Sin esta
        // exención el catálogo grita "alta" en cada corrida de celtic y el ruido se come
        // la señal, que es justo lo que este script existe para evitar.
        if (ctx.genero === 'celtic' && /^(flute|wind|whistle)/.test(pista.id)) continue;
        // GRAVE DELEGADO AL SINTE (falso positivo cazado 2026-08-01, maratón): en los
        // electrónicos con bass_synth y sin bass, el clip de bajo se vacía A PROPÓSITO
        // (r346) y el grave suena por la ruta de patrón (triggerBass), que los clips de
        // este snapshot no ven. Adjudicado con espía: 259 llamadas/45 s en acid. El
        // snapshot lo declara en bassDelegadoAlSinte (buildSnapshot); snapshots viejos
        // sin el campo conservan el comportamiento anterior.
        //
        // …PERO HAY QUE MIRAR AL RECEPTOR (2026-08-03). `bassDelegadoAlSinte` prueba que el
        // vaciado fue INTENCIONAL, no que alguien toque. Exentar por la sola intención
        // convertía en falsos NEGATIVOS los cuatro géneros que estaban mudos de verdad
        // (trance, goa, psytrance, dark): su mapa delegaba a `bass_synth` y su blueprint no
        // creaba esa pista, así que se vaciaba el emisor y no había receptor. Medido con
        // espía sobre triggerBass: 400 pasos con clip de bajo activo y CERO disparos.
        // Un falso negativo es peor que un falso positivo: el ruido se ve, el silencio no.
        if (pista.id === 'bass' && ctx.bassDelegado) {
          const receptor = ctx.pistas.get('bass_synth');
          if (receptor && receptor.totalNotas > 0) continue;   // alguien recoge el grave → exento
          hallazgos.push({
            severidad: 'alta',
            pista: pista.id,
            detalle: receptor
              ? 'el grave se delega a bass_synth y esa pista TAMPOCO tiene notas — nadie toca el bajo'
              : 'el grave se delega a bass_synth y esa pista NO existe en el arreglo — nadie toca el bajo',
            medida: { clips: pista.clips.length, notas: 0, receptor: receptor ? receptor.totalNotas : null },
          });
          continue;
        }
        // Clips creados y VACÍOS en toda la canción: la siembra falló, no es un descanso.
        const canal = ctx.canales[pista.id];
        const abiertoAlgunaVez = !canal || (Number(canal.volume) > 0.0001 && canal.muted !== true);
        hallazgos.push({
          severidad: abiertoAlgunaVez ? 'alta' : 'media',
          pista: pista.id,
          detalle: `${pista.clips.length} clips gestionados y CERO notas en toda la canción${abiertoAlgunaVez ? ' (con el canal audible)' : ''}`,
          medida: { clips: pista.clips.length, notas: 0 },
        });
      }

      // La percusión por su vía propia: si hay muestras de batería y NINGUNA tiene golpes,
      // el género se quedó sin ritmo (equivalente al rol vacío, medido donde sí vive).
      if (ctx.compasesDeBateria.length >= 2) {
        const golpesTotales = ctx.compasesDeBateria.reduce((suma, compas) => suma + (Number(compas.totalHits) || 0), 0);
        if (golpesTotales === 0) {
          hallazgos.push({
            severidad: 'alta',
            pista: 'drums',
            detalle: `${ctx.compasesDeBateria.length} compases de batería muestreados y CERO golpes`,
            medida: { muestras: ctx.compasesDeBateria.length, golpes: 0 },
          });
        }
      }
      return hallazgos;
    },
  },

  {
    id: 'armonia-inerte',
    nombre: 'Armonía inerte — la progresión no se mueve',
    sintoma: '"no va a ningún sitio", "siempre el mismo acorde", "el bajo está clavado"',
    origen: 'progresiones-propias-ignoradas · bass-placeholder-clavado-c2 · coherencia-armonica-por-compas',
    detectar(ctx) {
      const hallazgos = [];
      // Exención honesta: en atmos/world el bordón fijo ES el idioma (maqam/raga/drone).
      const generoConBordon = FAMILIAS_CON_DRONE.has(ctx.familia);

      for (const pista of ctx.pistas.values()) {
        if (!esPistaArmonica(pista.id) || esPistaDeDrone(pista.id)) continue;
        if (pista.clipsConNotas < 3) continue; // muestra insuficiente

        // Raíz por compás ABSOLUTO = la nota del PRIMER tiempo (desempate: la más grave).
        // Ojo: el criterio ingenuo "la nota más grave del compás" se equivoca en cuanto hay
        // salto de octava (el bajo de techno cae a C1 a mitad de compás y falsea la raíz);
        // la armonía la define el ataque del downbeat, no el punto más bajo.
        const notasPorCompas = new Map();
        for (const clip of pista.clips) {
          for (const nota of clip.notas) {
            const compas = clip.compasInicial + Math.floor((Number(nota.startStep) || 0) / PASOS_POR_COMPAS);
            if (!notasPorCompas.has(compas)) notasPorCompas.set(compas, []);
            notasPorCompas.get(compas).push({
              paso: Number(nota.startStep) || 0,
              altura: Number(nota.pitch),
            });
          }
        }
        const raizPorCompas = new Map();
        for (const [compas, notas] of notasPorCompas.entries()) {
          notas.sort((a, b) => (a.paso - b.paso) || (a.altura - b.altura));
          raizPorCompas.set(compas, notas[0].altura);
        }
        const compasesConNota = raizPorCompas.size;
        // Muestra mínima honesta: con menos de 8 compases un pad sosteniendo una tónica no
        // prueba nada (la ventana medida puede caer entera dentro de un acorde).
        if (compasesConNota < 8) continue;

        const clasesDeAltura = new Set([...raizPorCompas.values()].map((p) => ((p % 12) + 12) % 12));
        const alturasAbsolutas = new Set(raizPorCompas.values());
        // LA VARA DEL COLCHÓN ES LA HUELLA, NO LA NOTA GRAVE (2026-08-04): un pad con
        // voice-leading retiene la nota común entre acordes (C-E-G → C-F-A: cambia el
        // acorde, no el grave del downbeat) — medir su raíz acusaba de inercia justo al
        // voice-leading que funciona (13 altas, todas colchones, tras cablear los
        // escritores). Para pad/strings/keys/chords cuenta el CONJUNTO de clases por
        // compás: si la huella cambia, la armonía se mueve aunque el grave se quede.
        // guitar_rhythm también va por huella (2026-08-13): el comping de jazz arranca el
        // compás por la 3ª del acorde (B sobre G, F# sobre D) — juzgar su "raíz grave"
        // acusaba de inercia justo al voicing idiomático (falsa ALTA en el corpus vivo).
        const esColchon = /pad|strings|keys|chords|synth_pad|guitar_rhythm/.test(String(pista.id).toLowerCase());
        let huellasDistintas = 0;
        if (esColchon) {
          const huellas = new Set();
          for (const [, notas] of notasPorCompas.entries()) {
            const clases = [...new Set(notas.map((n) => ((Math.round(n.altura) % 12) + 12) % 12))].sort((a, b) => a - b);
            if (clases.length) huellas.add(clases.join('-'));
          }
          huellasDistintas = huellas.size;
        }
        const movimientoQueSuena = Math.max(clasesDeAltura.size, huellasDistintas);
        // LA VARA ES LA PROMESA (2026-08-04): comparar lo que SUENA contra lo que la
        // receta de la canción DECLARA (state.autoComposerSongRecipe.progression →
        // biblioteca de harmony-engine). Antes las 58 "medias" mezclaban tres cosas que
        // piden trabajos opuestos:
        //   · ROTA (alta): la receta declara N≥3 raíces y suena ≤la mitad — la progresión
        //     existe y NO LLEGA. Es la cadena de consumo, el fallo recurrente del repo.
        //   · PEDAL CUMPLIDO (info→se omite): la receta declara 1-2 raíces (technoMinimal
        //     es "i,i,i,bVII") y eso es lo que suena. El sistema hace EXACTAMENTE lo que
        //     se le pidió: acusarlo empuja a "arreglar" una intención.
        //   · POBRE (media, como antes): sin declaración que adjudique.
        // JERARQUÍA DE AUTORIDADES (2026-08-04): si phrase-plan publicó grados, la promesa
        // efectiva es ESA — el bajo debe casar con la melodía, no con una receta que la
        // cadena legítimamente sobrescribió (hiphop declara "ethereal" de 4 raíces, el
        // plan eligió [3,0] de su pool, y el bajo lo sigue FIELMENTE: eso es coherencia,
        // no armonía rota; acusarlo empujaba a romper la coherencia para cumplir un papel).
        const raicesPublicadas = Array.isArray(ctx.gradosPublicados) && ctx.gradosPublicados.length
          ? new Set(ctx.gradosPublicados).size : null;
        // AUTORIDAD DE BANDA (2026-08-04, tras las 66 falsas altas del maratón): en los
        // géneros de banda la receta NO se consume (esGeneroDeBandaProg puentea hacia
        // bandState) — compararlos contra ella acusaba a ska/soul/reggae de no cumplir
        // una promesa que nadie les hizo. Su promesa real es el vamp de bandState; si el
        // snapshot no lo trae, el veredicto honesto es "no adjudicable por receta", no ALTA.
        // 'banda' aquí = quién usa la MAQUINARIA de banda (getBandChordOffsetForBar), no
        // la familia de la taxonomía: salsa/latin/jazz/blues/bossanova/soul/funk son
        // familia jazz-latin pero SÍ puentean a bandState — la exención no les llegaba y
        // el maratón acusó a salsa/latin de no cumplir la receta que nadie consume
        // (misma lista que AUTO_COMPOSER_REAL_BAND_GENRES en auto-composer-config).
        const GENEROS_MAQUINARIA_BANDA = new Set(["rock", "punk", "reggae", "ska", "metal", "funkrock", "grunge", "blues", "jazz", "pop", "hardrock", "salsa", "latin", "bossanova", "soul", "funk"]);
        const esFamiliaDeBanda = ctx.familia === 'band' || GENEROS_MAQUINARIA_BANDA.has(String(ctx.genero || '').toLowerCase());
        const raicesDeBanda = esFamiliaDeBanda && Array.isArray(ctx.progresionDeBanda) && ctx.progresionDeBanda.length
          ? new Set(ctx.progresionDeBanda.map((o) => ((Number(o) % 12) + 12) % 12)).size : null;
        const raicesDeclaradas = raicesPublicadas !== null
          ? raicesPublicadas
          : (esFamiliaDeBanda
            ? raicesDeBanda // banda sin bandState en el snapshot → null = no adjudicable
            : (RAICES_DECLARADAS_POR_PROGRESION[ctx.recetaProgresion] || null));
        const promesa = raicesPublicadas !== null
          ? ` (phrase-plan publicó ${raicesPublicadas} grados — la autoridad efectiva)`
          : (esFamiliaDeBanda
            ? (raicesDeBanda !== null
              ? ` (vamp de banda con ${raicesDeBanda} raíces — ${(Array.isArray(ctx.progresionDeBanda) && ctx.progresionDeBandaEsDeCancion) ? 'la autoridad de banda' : 'progresión DE SECCIÓN: promesa no comparable con la ventana, severidad capada a media'})`
              : ' (banda: la receta no se consume y el snapshot no trae bandState — no adjudicable por promesa)')
            : (ctx.recetaProgresion
              ? ` (receta "${ctx.recetaNombre}" → ${ctx.recetaProgresion}${raicesDeclaradas ? `, declara ${raicesDeclaradas} raíces` : ''})`
              : ''));
        // La promesa NO manda sobre el bordón (2026-08-04): en familias con drone el bajo
        // toca Sa/Pa (teental) o UNA fundamental sostenida POR IDIOMA — phrase-plan puede
        // publicar 4 grados para la melodía y el bordón seguir en su sitio: eso es raga,
        // no armonía rota. La exención que ya tenía la rama genérica vale aquí también.
        // La promesa de banda POR SECCIÓN no adjudica ALTA (2026-08-13): currentProgression
        // se re-sortea en cada sección; la ventana medida cruza secciones y la progresión
        // capturada solo mandaba en la última. Sin la de canción entera, el veredicto
        // honesto baja a MEDIA (movimiento pobre visible, promesa no comparable).
        const promesaDeSeccion = raicesPublicadas === null && esFamiliaDeBanda
          && raicesDeBanda !== null && !ctx.progresionDeBandaEsDeCancion;
        if (raicesDeclaradas !== null && movimientoQueSuena <= 2 && !generoConBordon) {
          if (raicesDeclaradas >= 3 && movimientoQueSuena * 2 <= raicesDeclaradas) {
            hallazgos.push({
              severidad: promesaDeSeccion ? 'media' : 'alta',
              pista: pista.id,
              detalle: `la progresión DECLARADA no llega: suenan ${movimientoQueSuena} ${esColchon ? 'huellas de acorde' : 'raíces'} de las ${raicesDeclaradas} que promete${promesa} en ${compasesConNota} compases`,
              medida: { raices: clasesDeAltura.size, huellas: huellasDistintas, declaradas: raicesDeclaradas, compases: compasesConNota },
            });
            continue;
          }
          if (movimientoQueSuena >= raicesDeclaradas) continue;   // pedal declarado y CUMPLIDO: no es hallazgo
        }
        // En electrónica el tema de un solo acorde es material legítimo (techno modal);
        // en banda/orquestal/latin significa que la progresión no llegó.
        const severidadInmovil = generoConBordon ? 'baja' : (FAMILIAS_DE_LOOP.has(ctx.familia) ? 'media' : 'alta');

        if (movimientoQueSuena <= 1) {
          const matiz = generoConBordon
            ? ' — familia con bordón, probablemente idiomático'
            : (FAMILIAS_DE_LOOP.has(ctx.familia) ? ' — un solo acorde: legítimo en electrónica, pero es TODO el tema' : '');
          hallazgos.push({
            severidad: severidadInmovil,
            pista: pista.id,
            detalle: `una SOLA raíz (clase ${[...clasesDeAltura].join(',')}) en ${compasesConNota} compases${matiz}${promesa}`,
            medida: { raices: clasesDeAltura.size, compases: compasesConNota, alturas: alturasAbsolutas.size },
          });
        } else if (movimientoQueSuena === 2 && compasesConNota >= 12 && !generoConBordon) {
          hallazgos.push({
            severidad: 'media',
            pista: pista.id,
            detalle: `solo 2 raíces distintas en ${compasesConNota} compases — progresión pobre o ignorada${promesa}`,
            medida: { raices: 2, compases: compasesConNota },
          });
        }
      }
      return hallazgos;
    },
  },

  {
    id: 'interpretacion-mecanica',
    nombre: 'Interpretación mecánica — valores clavados, nadie está tocando',
    sintoma: '"suena a máquina", "sin vidilla", "todas las notas iguales"',
    origen: 'sonidos-mecanicos-generadores-deterministas · velocity-doble-trabajo-timbre-loudness',
    detectar(ctx) {
      const hallazgos = [];
      const generoDeLoop = FAMILIAS_DE_LOOP.has(ctx.familia);

      for (const pista of ctx.pistas.values()) {
        if (esPistaDePercusion(pista.id)) continue; // la batería tiene su propio eje (drumBars)
        // FALSO POSITIVO cazado en la primera pasada: CeltaDrone salía "mecánico". Un BORDÓN
        // es una nota sostenida invariante POR DEFINICIÓN — no hay interpretación que medir.
        // Se excluye por id de pista y por generador (gaita, tanpura, drone celta...).
        const generadoresDeLaPista = pista.clips.map((c) => String(c.generador || ''));
        if (esPistaDeDrone(pista.id) || generadoresDeLaPista.some((g) => /drone|bourdon|tanpura|sruti/i.test(g))) continue;

        const todasLasNotas = pista.clips.flatMap((c) => c.notas);
        if (todasLasNotas.length < 16) continue;

        const velocidades = new Set(todasLasNotas.map((n) => Math.round(Number(n.velocity) || 0)));
        const duraciones = new Set(todasLasNotas.map((n) => Math.round(Number(n.durationSteps) || 0)));
        const generadores = [...new Set(pista.clips.map((c) => c.generador).filter(Boolean))];

        if (velocidades.size <= 2) {
          const rigidez = duraciones.size === 1 ? ' y UNA sola duración' : '';
          // velocity clavada a 127 no es solo "sin matiz": la velocity ELIGE la capa de sample
          // (pp/mf/ff), así que 127 fijo condena al instrumento a su capa más agresiva siempre.
          const aTope = velocidades.size === 1 && [...velocidades][0] >= 120;
          const firmaGenerador = generadores.length ? ` · generador: ${generadores.join('+')}` : '';
          hallazgos.push({
            // En electrónica el patrón invariante puede ser el material; en banda/orquestal
            // significa que nadie está interpretando.
            severidad: (generoDeLoop && !aTope) ? 'media' : 'alta',
            pista: pista.id,
            detalle: `${velocidades.size} velocity distinta(s)${aTope ? ' y CLAVADA a ' + [...velocidades][0] + ' (siempre la capa ff)' : ''}${rigidez} en ${todasLasNotas.length} notas${firmaGenerador}`,
            medida: { velocities: [...velocidades], duraciones: duraciones.size, notas: todasLasNotas.length, generadores },
          });
        }
      }
      return hallazgos;
    },
  },

  {
    id: 'bucle-machacado',
    nombre: 'Bucle machacado — el mismo compás repetido sin descanso',
    sintoma: '"es un loop", "se repite todo el rato", "las canciones se parecen"',
    origen: 'variedad-intra-genero-auditoria · celta-vidilla-plantillas-rotacion',
    detectar(ctx) {
      const hallazgos = [];
      const generoDeLoop = FAMILIAS_DE_LOOP.has(ctx.familia);
      // La RACHA consecutiva es lo que se oye como loop (richness ya mide variedad TOTAL).
      const rachaBateriaLimite = generoDeLoop ? 5 : 3;
      const rachaMelodicaLimite = generoDeLoop ? 6 : 4;

      const rachaMaxima = (secuencia) => {
        let mejor = 0; let actual = 0; let anterior = null; let valorMejor = null;
        for (const valor of secuencia) {
          if (valor !== null && valor === anterior) { actual += 1; } else { actual = 1; }
          if (actual > mejor) { mejor = actual; valorMejor = valor; }
          anterior = valor;
        }
        return { racha: mejor, valor: valorMejor };
      };

      const bateria = ctx.compasesDeBateria.slice().sort((a, b) => (a.bar || 0) - (b.bar || 0));
      if (bateria.length >= rachaBateriaLimite) {
        // RECALIBRADO 2026-08-02 (maratón: saltaba en 127/128 ventanas — señal ahogada):
        // el hash es la REJILLA de pasos, y en este motor la rejilla constante dentro de
        // una canción ES el diseño (song-drum-variant rota el esqueleto POR CANCIÓN); la
        // variación viva va en FILLS y en las ganancias por sección, que el hash no ve.
        // Lo que sí es la patología: una racha idéntica que ATRAVIESA secciones distintas
        // sin UN solo fill — ahí ni la dramaturgia ni el batería puntúan el loop.
        let mejorRacha = { racha: 1, inicio: 0 };
        let rachaActual = 1;
        for (let i = 1; i <= bateria.length; i += 1) {
          const sigueIgual = i < bateria.length && bateria[i].hash && bateria[i].hash === bateria[i - 1].hash;
          if (sigueIgual) { rachaActual += 1; continue; }
          if (rachaActual > mejorRacha.racha) mejorRacha = { racha: rachaActual, inicio: i - rachaActual };
          rachaActual = 1;
        }
        if (mejorRacha.racha >= rachaBateriaLimite) {
          const tramo = bateria.slice(mejorRacha.inicio, mejorRacha.inicio + mejorRacha.racha);
          const seccionesDelTramo = new Set(tramo.map((b) => String(b.section || '')));
          const hayFillEnElTramo = tramo.some((b) => b.fill);
          const compases = tramo.length > 1 ? (tramo[tramo.length - 1].bar - tramo[0].bar + 1) : tramo.length;
          // LA TRAZA MUESTREA, NO GRABA (2026-08-03). drumBars registra un compás de cada
          // N —medido: 6,14,22,30,38,46,54,62, uno cada OCHO— y este detector trataba esas
          // muestras como compases consecutivos: "rejilla IDÉNTICA 25 compases sin un solo
          // fill". Ninguna de las dos mitades de esa frase se sostiene con ese muestreo:
          //   · que las muestras 6 y 14 tengan el mismo hash no dice NADA de los 7 compases
          //     de en medio, que es justo donde vive la variación;
          //   · los fills de SECTION_FILLS caen en el compás ANTERIOR al cambio de fase, así
          //     que con paso 8 la probabilidad de muestrear uno es ~1/8. Acusar de "sin un
          //     solo fill" con esa cobertura es afirmar lo que el instrumento no puede ver.
          // Ahora se declara el paso y se habla de MUESTRAS. Solo se sostiene la acusación
          // cuando el muestreo es lo bastante fino para haber visto un fill si lo hubiera.
          const pasoMuestreo = tramo.length > 1
            ? Math.round((tramo[tramo.length - 1].bar - tramo[0].bar) / (tramo.length - 1))
            : 1;
          const muestreoFino = pasoMuestreo <= 2;
          const loopCrudo = seccionesDelTramo.size >= 2 && !hayFillEnElTramo && muestreoFino;
          const cobertura = pasoMuestreo > 1
            ? ` [${tramo.length} muestras, una cada ${pasoMuestreo} compases: los intermedios NO se han visto]`
            : '';
          hallazgos.push({
            severidad: loopCrudo ? 'media' : 'baja',
            pista: 'drums',
            detalle: loopCrudo
              ? `rejilla IDÉNTICA ${compases} compases atravesando ${seccionesDelTramo.size} secciones sin un solo fill — ni la dramaturgia ni el fill puntúan el loop`
              : (muestreoFino
                ? `rejilla idéntica ${compases} compases (diseño: la variante es por canción; el tramo tiene ${hayFillEnElTramo ? 'fills' : 'una sola sección'} que lo puntúan)`
                : `mismo hash en ${tramo.length} muestras del tramo ${tramo[0].bar}-${tramo[tramo.length - 1].bar}${cobertura} — no adjudicable: regenera el snapshot con muestreo fino si quieres veredicto`),
            medida: { racha: mejorRacha.racha, compases, muestras: tramo.length, pasoMuestreo, secciones: seccionesDelTramo.size, fills: hayFillEnElTramo },
          });
        }
      }

      for (const pista of ctx.pistas.values()) {
        if (esPistaDePercusion(pista.id)) continue;
        const conNotas = pista.clips.filter((c) => c.hash);
        if (conNotas.length < rachaMelodicaLimite) continue;
        // BORDÓN/DRONE EXENTO (2026-08-25): un bordón ES la misma nota tenida compás
        // tras compás — esa es su definición, no un loop machacado. El detector ya
        // reconoce el caso en `armonia-inerte` ("familia con bordón, probablemente
        // idiomático"); aquí faltaba. Se identifica por el generador sellado, no por
        // el nombre de la pista (un pad normal SÍ debe delatarse).
        const generadoresDeEstaPista = conNotas.map((c) => String(c.generador || ''));
        if (generadoresDeEstaPista.some((g) => /MaqamBordon|Drone|Bordon|Tanpura/i.test(g))) continue;
        const { racha } = rachaMaxima(conNotas.map((c) => c.hash));
        if (racha >= rachaMelodicaLimite) {
          hallazgos.push({
            severidad: generoDeLoop ? 'baja' : 'media',
            pista: pista.id,
            detalle: `${racha} clips consecutivos con la MISMA frase (de ${conNotas.length} con notas)`,
            medida: { racha, clips: conNotas.length },
          });
        }
      }
      return hallazgos;
    },
  },

  {
    id: 'bajo-fuera-de-tono',
    nombre: 'Bajo fuera de tono — el fundamento no está en el acorde que toca la banda',
    sintoma: '"no encaja", "suena turbio/embarrado", "hay algo raro en los graves"',
    origen: 'medido 2026-07-25: techno con raíz A → pad y stab en A, bajo y chords en C (3ª menor de desfase). '
      + 'REESCRITO el mismo día: la v1 comparaba contra state.autoComposerPhraseRoot y daba 5 falsas alarmas de 8 — '
      + 'en los géneros NO de banda esa raíz se REASIGNA durante la canción (apply-instrument-layer.js: saltos de '
      + '4ª/5ª por novedad), así que el snapshot guarda un valor instantáneo, no la tonalidad. Además, con progresión '
      + 'real (jazz ii-V-I, vamps de ska) la nota más frecuente del bajo NO tiene por qué ser la tónica.',
    detectar(ctx) {
      const pistaDeBajo = [...ctx.pistas.values()].find((p) => /^bass/.test(p.id));
      if (!pistaDeBajo || pistaDeBajo.totalNotas < 8) return [];

      // Clase de altura en el DOWNBEAT de cada compás, por pista.
      const downbeatsDe = (pista) => {
        const porCompas = new Map();
        for (const clip of pista.clips) {
          for (const nota of clip.notas) {
            const compasAbsoluto = clip.compasInicial + Math.floor((Number(nota.startStep) || 0) / PASOS_POR_COMPAS);
            const posEnCompas = (Number(nota.startStep) || 0) % PASOS_POR_COMPAS;
            const previo = porCompas.get(compasAbsoluto);
            if (!previo || posEnCompas < previo.pos) {
              porCompas.set(compasAbsoluto, { pos: posEnCompas, clase: ((Math.round(Number(nota.pitch)) % 12) + 12) % 12 });
            }
          }
        }
        return porCompas;
      };

      // REFERENCIA EMPÍRICA: lo que toca la ARMONÍA en ese mismo compás. Es la única
      // referencia honesta — no depende de un estado que se mueve ni de suponer que el
      // bajo debería vivir en la tónica.
      // La referencia armónica es lo que ACOMPAÑA, no lo que canta. En orquestal 'strings'
      // es la sección que lleva la MELODÍA (OrchestralMelodyGenerator) y compararla con el
      // bajo daba choques falsos: el bajo iba correcto I-IV-V-I y la melodía, como debe,
      // pasaba por notas ajenas al acorde. El generador de cada clip lo dice sin ambigüedad.
      const RE_GENERADOR_MELODICO = /(melody|lead|solo|hook|riff|phrase|tune|falseta|maqam|pentatonic)/i;
      const pistasArmonicas = [...ctx.pistas.values()]
        .filter((p) => p.id !== pistaDeBajo.id && esPistaArmonica(p.id) && p.totalNotas >= 4)
        .filter((p) => {
          const generadores = p.clips.map((c) => c.generador).filter(Boolean);
          if (!generadores.length) return true;
          // Si TODOS sus clips los compone un generador melódico, esa pista canta.
          return !generadores.every((g) => RE_GENERADOR_MELODICO.test(g));
        });
      if (!pistasArmonicas.length) return [];   // sin banda con quien comparar, no se opina

      const armoniaPorCompas = new Map();
      for (const pista of pistasArmonicas) {
        for (const [compas, dato] of downbeatsDe(pista)) {
          if (!armoniaPorCompas.has(compas)) armoniaPorCompas.set(compas, new Map());
          const votos = armoniaPorCompas.get(compas);
          votos.set(dato.clase, (votos.get(dato.clase) || 0) + 1);
        }
      }

      // El bajo puede tocar la 5ª, la 3ª o una inversión sin estar "fuera": eso es
      // vocabulario. Desacuerdo REAL = 2ª, tritono o 7ª contra la armonía del compás.
      const INTERVALOS_INCOMPATIBLES = new Set([1, 2, 6, 10, 11]);
      const NOMBRE_INTERVALO = { 1: '2ª menor', 2: '2ª mayor', 6: 'tritono', 10: '7ª menor', 11: '7ª mayor' };

      let comparables = 0;
      const choques = [];
      for (const [compas, dato] of downbeatsDe(pistaDeBajo)) {
        const votos = armoniaPorCompas.get(compas);
        if (!votos || !votos.size) continue;
        const ordenados = [...votos.entries()].sort((a, b) => b[1] - a[1]);
        // Solo cuenta si la banda está DE ACUERDO consigo misma en ese compás.
        if (ordenados.length > 1 && ordenados[0][1] === ordenados[1][1]) continue;
        comparables += 1;
        const claseArmonia = ordenados[0][0];
        const intervalo = ((dato.clase - claseArmonia) + 12) % 12;
        // PEDAL DE TÓNICA (2026-08-02): el bajo sosteniendo la TÓNICA mientras la armonía
        // pasa por ii/V es vocabulario, no fallo (lofi/downtempo/jazz: el pedal es la
        // estética — medido: lofi daba 82% "7ª menor" con el bajo correctamente clavado
        // en su tónica bajo un ii). Con el freno de modulación (ROOT_CHANGE_MIN_BARS) la
        // phraseRoot ya es estable dentro de la ventana y sirve de referencia. Solo se
        // eximen 2ª mayor y 7ª menor (los roces propios del pedal); 2ª menor, tritono y
        // 7ª mayor siguen contando esté donde esté la tónica.
        const claseTonica = Number.isFinite(Number(ctx.estado?.autoComposerPhraseRoot))
          ? ((Math.round(Number(ctx.estado.autoComposerPhraseRoot)) % 12) + 12) % 12 : null;
        const esPedalDeTonica = claseTonica !== null && dato.clase === claseTonica
          && (intervalo === 2 || intervalo === 10);
        if (INTERVALOS_INCOMPATIBLES.has(intervalo) && !esPedalDeTonica) {
          choques.push({ compas, bajo: dato.clase, armonia: claseArmonia, intervalo });
        }
      }

      if (comparables < 6) return [];   // muestra insuficiente para acusar a nadie
      const proporcion = choques.length / comparables;
      if (proporcion < 0.35) return [];

      const generadores = [...new Set(pistaDeBajo.clips.map((c) => c.generador).filter(Boolean))];
      const ejemplos = choques.slice(0, 3)
        .map((c) => `compás ${c.compas + 1}: bajo ${NOMBRE_DE_NOTA[c.bajo]} contra ${NOMBRE_DE_NOTA[c.armonia]} (${NOMBRE_INTERVALO[c.intervalo]})`);
      return [{
        severidad: proporcion > 0.6 ? 'alta' : 'media',
        pista: pistaDeBajo.id,
        detalle: `el bajo choca con la armonía de la banda en ${choques.length}/${comparables} compases `
          + `(${Math.round(proporcion * 100)}%) — ${ejemplos.join(' · ')}`
          + (generadores.length ? ` · generador: ${generadores.join('+')}` : ''),
        medida: {
          compasesComparables: comparables,
          compasesEnChoque: choques.length,
          proporcion: Number(proporcion.toFixed(2)),
          generadores,
          ejemplos,
        },
      }];
    },
  },

  {
    id: 'arco-muerto',
    nombre: 'Arco muerto — la canción no crece ni se despide',
    sintoma: '"suena plano", "no pasa nada", "no termina, se corta"',
    origen: 'sonido-plano-falta-motor-secciones · fase-macro-rejilla-gruesa · el cierre que nunca llegaba (r252)',
    detectar(ctx) {
      const hallazgos = [];
      const bateria = ctx.compasesDeBateria.slice().sort((a, b) => (a.bar || 0) - (b.bar || 0));

      // 1) Contraste de densidad: un arco real dobla la densidad entre el respiro y el clímax.
      if (bateria.length >= 3) {
        const golpes = bateria.map((b) => Number(b.totalHits) || 0).filter((n) => n > 0);
        if (golpes.length >= 3) {
          const maximo = Math.max(...golpes);
          const minimo = Math.min(...golpes);
          const contraste = minimo > 0 ? maximo / minimo : Infinity;
          // Un arco no se juzga DENTRO de una sola fase (2026-08-13): la ventana corta
          // de radio muestreaba 8-10 compases de la MISMA fase y la densidad "plana"
          // era la homogeneidad natural del tramo, no un arco muerto.
          const fasesVistasDens = new Set(bateria.map((b) => String(b.section || '')).filter(Boolean));
          // …y además las fases vistas deben incluir una FUERTE y una DÉBIL (2026-08-13,
          // 5ª pasada radio-vs-directo): la ventana de radio veía groove+build (dos fases
          // DENSAS contiguas) y el contraste salía <1,35 — pero con esa misma ventana el
          // VIVO también da 1,34 (jungle medido). Un arco solo se adjudica si la ventana
          // abarca el valle Y el pico que el arco debería separar.
          // Y AUN ASÍ puede engañar (5ª pasada): el 'break' de afrobeats es DENSO por
          // diseño (su valle es la intro) — el nombre de la fase no garantiza el valle.
          // Para ventanas cortas (radio), la adjudicación de ARCO exige canción entera;
          // la comparación directa vivo↔radio del mismo par de fases dio PARIDAD TOTAL
          // (techhouse peak/outro idénticos 16-17/17). Este eje es fiable en el corpus
          // VIVO (ventanas largas); en radio, tratar sus ALTA como sospecha, no veredicto.
          const FASES_FUERTES = /^(peak|drop|groove|chorus|climax|final|lift)$/;
          const FASES_DEBILES = /^(intro|break|breakdown|outro|verse|bridge)$/;
          const vioFuerte = [...fasesVistasDens].some((f) => FASES_FUERTES.test(f));
          const vioDebil = [...fasesVistasDens].some((f) => FASES_DEBILES.test(f));
          if (contraste < 1.35 && fasesVistasDens.size >= 2 && vioFuerte && vioDebil) {
            // PULSO MÍNIMO ≠ ARCO MUERTO (2026-08-12, maratón: ingravidez ALTA con
            // 2→2 golpes). Con ≤4 golpes por sección no hay material para juzgar un
            // arco de densidad: doblar un latido ambiental de 2 golpes cambiaría el
            // género, no lo dramatizaría — su arco vive en textura y nivel, que este
            // eje no ve. La vara es la EVIDENCIA (densidad del material), no el nombre
            // del género (exentar por intención crea falsos negativos): un techno
            // plano con 40 golpes/sección sigue saliendo ALTA.
            const esPulsoMinimo = maximo <= 4;
            hallazgos.push({
              severidad: esPulsoMinimo ? 'baja' : 'alta',
              pista: 'drums',
              detalle: `densidad plana: ${minimo}→${maximo} golpes (×${contraste.toFixed(2)}) en ${golpes.length} secciones muestreadas`
                + (esPulsoMinimo ? ' — pulso mínimo: sin material para juzgar el arco por densidad (el arco de una atmósfera vive en textura/nivel)' : ''),
              medida: { contraste: Number(contraste.toFixed(2)), min: minimo, max: maximo },
            });
          }
        }
      }

      // 2) ¿La canción llega a despedirse? Secciones vistas en batería + curva emocional
      // + LÍNEA DE TIEMPO (2026-08-05): los drumBars muestrean 1 compás de cada ~8 y un
      // outro de 2-3 compases se les escapa — hardcore salía acusado de "sin cierre" con
      // el outro BIEN VISIBLE en la línea de tiempo por compás. La estructura se juzga
      // con el registro más denso disponible.
      const seccionesVistas = new Set();
      for (const compas of bateria) if (compas.section) seccionesVistas.add(String(compas.section).toLowerCase());
      for (const evento of ctx.eventosDeCapa) {
        if (!evento || !evento.section) continue;
        seccionesVistas.add(String(evento.section).split(':')[0].toLowerCase());
      }
      for (const muestra of ctx.lineaDeTiempo) {
        if (muestra && muestra.fase) seccionesVistas.add(String(muestra.fase).toLowerCase());
      }
      const RE_CIERRE = /(outro|final|ending|cierre|coda|fade)/;
      const RE_RESPIRO = /(break|bridge|puente|breakdown|verse|intro)/;
      const tieneCierre = [...seccionesVistas].some((s) => RE_CIERRE.test(s));
      const tieneRespiro = [...seccionesVistas].some((s) => RE_RESPIRO.test(s));

      // NO ACUSAR DE "SIN CIERRE" A UNA CANCIÓN QUE NO HA TERMINADO (2026-08-07). El
      // cierre es lo ÚLTIMO que pasa, así que si la ventana observada se queda corta
      // respecto a la forma larga del género, su ausencia no prueba nada. Medido:
      // drumandbass y dubstep salían acusados con 64-66 compases vistos y una forma
      // declarada de 112-128 — el outro caía fuera de la ventana, no faltaba.
      // Mismo criterio que `bucle-machacado`: cuando no se ha visto, se dice.
      const formaLarga = Number(ctx.estado?.autoComposerLongFormBars)
        || Number(ctx.estado?.autoComposerSongLengthBars) || 0;
      const ventanaCorta = formaLarga > 0 && ctx.compasesDeLaCancion < formaLarga * 0.9;
      if (ctx.compasesDeLaCancion >= 48 && seccionesVistas.size > 0 && !tieneCierre) {
        hallazgos.push({
          severidad: ventanaCorta ? 'baja' : 'media',
          pista: 'estructura',
          detalle: ventanaCorta
            ? `sin sección de cierre en los ${ctx.compasesDeLaCancion} compases vistos, pero la forma`
              + ` declarada es de ${formaLarga} — la canción NO había terminado: no adjudicable`
              + ` (vistas: ${[...seccionesVistas].join(', ')})`
            : `${ctx.compasesDeLaCancion} compases y NINGUNA sección de cierre — vistas: ${[...seccionesVistas].join(', ')}`,
          medida: { compases: ctx.compasesDeLaCancion, secciones: [...seccionesVistas], formaLarga, ventanaCorta },
        });
      }
      if (seccionesVistas.size === 1) {
        // VENTANA CORTA = NO ADJUDICABLE (2026-08-13, radio-vs-directo 3ª pasada): el
        // maratón de radio mide ~1 fase por género y este eje acusaba "no hay motor de
        // arco" por haber VISTO una sola fase (acid='build', edm='peak' — fases
        // DISTINTAS por género: el motor rota, la ventana no lo ve). Mismo criterio que
        // el cierre: si la ventana es corta frente a la forma, la ausencia no prueba.
        hallazgos.push({
          severidad: ventanaCorta ? 'baja' : 'alta',
          pista: 'estructura',
          detalle: `una ÚNICA sección ("${[...seccionesVistas][0]}") en ${ctx.compasesDeLaCancion} compases`
            + (ventanaCorta ? ` — ventana corta frente a la forma de ${formaLarga}: no adjudicable` : ' en toda la canción — no hay motor de arco'),
          medida: { secciones: [...seccionesVistas], ventanaCorta },
        });
      } else if (seccionesVistas.size >= 2 && !tieneRespiro && ctx.compasesDeLaCancion >= 48) {
        hallazgos.push({
          severidad: 'baja',
          pista: 'estructura',
          detalle: `sin sección de respiro (break/puente) en ${ctx.compasesDeLaCancion} compases — el clímax no contrasta con nada`,
          medida: { secciones: [...seccionesVistas] },
        });
      }
      return hallazgos;
    },
  },

  {
    id: 'rejilla-incompatible',
    nombre: 'Rejilla incompatible — una pista toca en otra subdivisión que el resto',
    sintoma: '"están desacompasados", "cada uno va a su ritmo", "no encajan entre ellos"',
    origen: 'hueco medido 2026-07-26: NINGÚN script del repo cruzaba dos pistas en el eje RÍTMICO. '
      + 'eval:rhythm dice cazar "cada uno va a su ritmo" pero mide por pista AISLADA (solape, velocity, '
      + 'densidad), nunca una contra otra. Reportado a oído en ska.',
    detectar(ctx) {
      // OJO CON EL CONTRATIEMPO. El skank del ska y el bubble del reggae caen ENTRE los golpes
      // a propósito: eso es FASE, no rejilla, y marcarlo sería acusar al género de su idioma.
      // Y OJO CON EL SWING, por lo mismo (2026-08-07): el swing SE ESCRIBE como tresillos, así
      // que en un género que lo declara la rejilla ternaria no es un descuadre — es el estilo.
      // Medido en lofi: el arp salía ALTA por ir en 3/16 contra un bajo binario, y resulta que
      // lofi declara `swing` en drums-rhythm, su bajo es walking jazzy y su melodía usa el
      // swing del jazz. Acusarlo era acusar al género de sonar a lo que es. Fuente de la
      // lista: src/config/drums-rhythm.js (los que declaran 'swing').
      const GENEROS_CON_SWING = /^(jazz|lofi|latin|bossanova|blues|gypsyswing|swing)$/;
      if (GENEROS_CON_SWING.test(String(ctx.genero || '').toLowerCase())) return [];
      // Lo que sí es siempre defecto es tocar en una SUBDIVISIÓN incompatible: si el conjunto
      // va en múltiplos de 4 (semicorcheas/corcheas) y una pista va en múltiplos de 3, las dos
      // rejillas solo coinciden en el primer tiempo y el oído lo lee como "desacompasado".
      // Por eso se compara el PASO (mcd de las posiciones de onset), no la posición.
      const maximoComunDivisor = (a, b) => (b === 0 ? a : maximoComunDivisor(b, a % b));

      const pasoDePista = (pista) => {
        const posiciones = new Set();
        for (const clip of pista.clips) {
          for (const nota of clip.notas) {
            posiciones.add(((Number(nota.startStep) || 0) % PASOS_POR_COMPAS + PASOS_POR_COMPAS) % PASOS_POR_COMPAS);
          }
        }
        if (!posiciones.size) return null;
        // Solo en el 1: el paso es el compás entero (compatible con cualquier rejilla).
        let paso = 0;
        for (const posicion of posiciones) paso = maximoComunDivisor(paso, posicion);
        return { paso: paso === 0 ? PASOS_POR_COMPAS : paso, posiciones: posiciones.size, onsets: posiciones };
      };

      // La REFERENCIA es el fundamento: el bajo si lo hay; si no, la rejilla más repetida.
      const medidas = new Map();
      for (const pista of ctx.pistas.values()) {
        if (esPistaDePercusion(pista.id) || esPistaDeDrone(pista.id)) continue;
        const medida = pasoDePista(pista);
        // Con 3 posiciones o menos el mcd es casualidad, no rejilla.
        if (medida && medida.posiciones >= 4) medidas.set(pista.id, medida);
      }
      if (medidas.size < 2) return [];

      const referenciaId = [...medidas.keys()].find((id) => /^bass/.test(id)) || null;
      let pasoReferencia;
      if (referenciaId) {
        pasoReferencia = medidas.get(referenciaId).paso;
      } else {
        const cuenta = new Map();
        for (const { paso } of medidas.values()) cuenta.set(paso, (cuenta.get(paso) || 0) + 1);
        pasoReferencia = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0][0];
      }

      const hallazgos = [];
      for (const [idPista, medida] of medidas.entries()) {
        if (idPista === referenciaId) continue;
        // FALSO POSITIVO cazado al estrenarlo (71 hallazgos, texto delator: "1/16 mientras el
        // bass va en 1/16 — coprimas"): mcd(1,1)=1, pero un paso de 1 significa que la pista
        // usa TODOS los pasos, o sea que no impone rejilla ninguna y encaja con cualquiera.
        // Igual el paso 16 (solo el primer tiempo). Los extremos no restringen: no opinan.
        const RESTRINGE = (paso) => paso > 1 && paso < PASOS_POR_COMPAS;
        if (!RESTRINGE(medida.paso) || !RESTRINGE(pasoReferencia)) continue;
        // Compatibles = comparten algún divisor > 1 (4 con 2, 4 con 8). Incompatible = coprimos
        // con ambos restringiendo: el caso 3 contra 4, que solo casa en el primer tiempo.
        const comun = maximoComunDivisor(Math.max(medida.paso, pasoReferencia), Math.min(medida.paso, pasoReferencia));
        if (comun > 1) continue;
        // ¿VA SOLA O ES UNA CAPA? (2026-08-07). El detector se llama "UNA pista toca en otra
        // subdivisión que el resto", y ahí está la clave: si otras voces melódicas comparten
        // esa misma rejilla, no hay una pista descolgada — hay una capa con otro feel, que es
        // polirritmia y en muchos géneros es el idioma. Medido en lofi: el arp salía acusado
        // por ir en 3/16 contra el bajo, pero keys y pad iban con él (39-40% de sus onsets en
        // múltiplos de 3). Tres voces con el mismo feel contra un bajo binario es un arreglo,
        // no un descuadre. Con acompañantes baja a 'media' y se dice quiénes son.
        const acompanantes = [...medidas.entries()]
          .filter(([otroId, otra]) => otroId !== idPista && otroId !== referenciaId && otra.paso === medida.paso)
          .map(([otroId]) => otroId);
        hallazgos.push({
          severidad: acompanantes.length ? 'media' : 'alta',
          pista: idPista,
          detalle: `toca en rejilla de ${medida.paso}/${PASOS_POR_COMPAS} mientras ${referenciaId || 'el conjunto'} va en ${pasoReferencia}/${PASOS_POR_COMPAS}`
            + ` — subdivisiones coprimas: solo coinciden en el primer tiempo`
            + (acompanantes.length
              ? ` · PERO no va sola: ${acompanantes.join(', ')} comparten esa rejilla, así que es una CAPA con otro feel (polirritmia), no una pista descuadrada`
              : ''),
          medida: { paso: medida.paso, pasoReferencia, referencia: referenciaId || '(moda)', posiciones: medida.posiciones, acompanantes },
        });
      }
      return hallazgos;
    },
  },

  {
    id: 'choque-vertical',
    nombre: 'Choque vertical — dos voces rozando a la vez',
    sintoma: '"desafina", "roza", "suena sucio/turbio cuando entran todos", "hay algo que no encaja"',
    origen: 'hueco detectado 2026-07-25: eval:tuning compara cada nota contra el ACORDE del compás, '
      + 'pero NUNCA contra lo que suena SIMULTÁNEAMENTE en las otras pistas. Un lead y un pad a semitono '
      + 'real pueden estar los dos "en escala" y sonar fatal juntos.',
    detectar(ctx) {
      // Solo voces afinadas: la percusión no tiene altura que roce, y el bordón/drone
      // es una 2ª permanente POR DISEÑO en maqam/raga (contarlo sería ruido puro).
      const pistasConAltura = [...ctx.pistas.values()]
        .filter((p) => !esPistaDePercusion(p.id) && !esPistaDeDrone(p.id) && p.totalNotas > 0);
      if (pistasConAltura.length < 2) return [];

      // Línea de tiempo global: paso absoluto → notas sonando (una entrada por pista/altura).
      const sonandoPorPaso = new Map();
      const anotar = (paso, idPista, altura, fuerza) => {
        if (!sonandoPorPaso.has(paso)) sonandoPorPaso.set(paso, []);
        sonandoPorPaso.get(paso).push({ pista: idPista, altura, fuerza });
      };
      for (const pista of pistasConAltura) {
        for (const clip of pista.clips) {
          const desplazamiento = clip.compasInicial * PASOS_POR_COMPAS;
          for (const nota of clip.notas) {
            const inicio = desplazamiento + (Number(nota.startStep) || 0);
            const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
            const altura = Math.round(Number(nota.pitch));
            if (!Number.isFinite(altura)) continue;
            const fuerza = Number(nota.velocity) || 80;
            for (let paso = inicio; paso < inicio + duracion; paso += 1) anotar(paso, pista.id, altura, fuerza);
          }
        }
      }

      const NOMBRE_ROCE = { 1: '2ª menor', 13: '9ª menor' };
      // +asiandub (2026-08-02): corre sobre el MISMO motor de maqam que arabic/indian
      // (memoria ethnic-genres-on-maqam) y sus "choques" medidos eran C vs C# sobre
      // tónica C — la 2ª bemol contra el bordón, el color del género.
      // +receta con escala árabe FIJADA (2026-08-07, world/saz-semai): desde que el
      // enrutador manda el taqsim cuando la receta pin-ea scale:'arabic', el idioma
      // de bordón puede aparecer en géneros que NO son maqam de nacimiento — la
      // exención sigue a la RECETA del snapshot, no solo al género.
      const recetaSnapshotArabe = String(ctx.estado?.autoComposerSongRecipe?.scale || '').toLowerCase() === 'arabic';
      const generoDeBordon = /^(arabic|indian|asiandub)$/.test(ctx.genero) || recetaSnapshotArabe;
      // El bordón se identifica por FUNCIÓN, no por nombre de pista (2026-08-02): en
      // arabic el que sostiene la tónica es strings (no bass), y el instrument canta la
      // 2ª bemol hicaz encima — idioma, no fallo. En géneros de bordón se exime todo
      // par donde UNA voz esté en la clase de la TÓNICA (con el freno de modulación la
      // phraseRoot del snapshot ya es una referencia estable).
      const claseTonicaBordon = Number.isFinite(Number(ctx.estado?.autoComposerPhraseRoot))
        ? ((Math.round(Number(ctx.estado.autoComposerPhraseRoot)) % 12) + 12) % 12 : null;
      let pasosPolifonicos = 0;
      const rocesPorPareja = new Map();   // "pistaA × pistaB" → { pasos, ejemplos, intervalos }
      const cruces = new Map();           // "bajo por encima de lead" → pasos
      let pasosConBajoYLead = 0;
      // Un roce solo cuenta si SE SOSTIENE: una semicorchea de paso cromático no la
      // oye nadie; dos voces rozando medio compás sí. Se marca por paso y después se
      // filtran las rachas de un solo paso.
      const pasosConSegunda = new Set();
      const pasosConNovena = new Set();

      for (const [paso, sonando] of sonandoPorPaso) {
        if (sonando.length < 2) continue;
        pasosPolifonicos += 1;

        for (let i = 0; i < sonando.length; i += 1) {
          for (let j = i + 1; j < sonando.length; j += 1) {
            const unaVoz = sonando[i];
            const otraVoz = sonando[j];
            if (unaVoz.pista === otraVoz.pista) continue;  // clusters DENTRO de una pista = voicing
            // MAQAM: en árabe/indio/oriental el bajo hace de BORDÓN en la tónica y la 2ª
            // bemol del maqam contra él ES el color del género (hijaz/bayati), no un fallo.
            // Se ignora ese par concreto; el resto de choques del género sí se miden.
            if (generoDeBordon && (/^bass/.test(unaVoz.pista) || /^bass/.test(otraVoz.pista))) continue;
            if (generoDeBordon && claseTonicaBordon !== null) {
              const claseUna = ((unaVoz.altura % 12) + 12) % 12;
              const claseOtra = ((otraVoz.altura % 12) + 12) % 12;
              if (claseUna === claseTonicaBordon || claseOtra === claseTonicaBordon) continue;
            }
            const distancia = Math.abs(unaVoz.altura - otraVoz.altura);
            // Solo duele de cerca: semitono real o novena menor. El mismo choque a
            // dos octavas de distancia no lo oye nadie.
            if (distancia !== 1 && distancia !== 13) continue;
            // Y solo duele si SE OYE (2026-08-13): un roce donde una voz es un SUSURRO
            // (vel ≤45 y a menos del 55% de la otra) no es un choque de arreglo — es la
            // voz fantasma/eco hundida a propósito. Medido en ingravidez: el 58-84% de
            // sus roces llevaban una voz ≤45 (GHOST_RUB, la ghost-melody ×0,4-0,7). La
            // regla es de AUDIBILIDAD, general — no una exención por género ni intención.
            const flojo = Math.min(Number(unaVoz.fuerza) || 80, Number(otraVoz.fuerza) || 80);
            const fuerte = Math.max(Number(unaVoz.fuerza) || 80, Number(otraVoz.fuerza) || 80);
            if (flojo <= 45 && flojo < fuerte * 0.55) continue;
            (distancia === 1 ? pasosConSegunda : pasosConNovena).add(paso);
            const clave = [unaVoz.pista, otraVoz.pista].sort().join(' × ');
            if (!rocesPorPareja.has(clave)) rocesPorPareja.set(clave, { pasos: new Set(), ejemplos: [], intervalos: new Set() });
            const registro = rocesPorPareja.get(clave);
            registro.pasos.add(paso);
            registro.intervalos.add(NOMBRE_ROCE[distancia]);
            if (registro.ejemplos.length < 3) {
              registro.ejemplos.push(`compás ${Math.floor(paso / PASOS_POR_COMPAS) + 1}: `
                + `${NOMBRE_DE_NOTA[((unaVoz.altura % 12) + 12) % 12]}${Math.floor(unaVoz.altura / 12) - 1}`
                + ` vs ${NOMBRE_DE_NOTA[((otraVoz.altura % 12) + 12) % 12]}${Math.floor(otraVoz.altura / 12) - 1}`);
            }
          }
        }

        // Cruce de voces: el bajo por ENCIMA de la voz principal enturbia el fundamento.
        const graveMasAlto = sonando.filter((v) => /^bass/.test(v.pista)).sort((a, b) => b.altura - a.altura)[0];
        const lideres = sonando.filter((v) => /^(lead|melody|guitar_lead|brass|violin|flute|sax)/.test(v.pista));
        if (graveMasAlto && lideres.length) {
          pasosConBajoYLead += 1;
          const liderMasGrave = lideres.sort((a, b) => a.altura - b.altura)[0];
          if (graveMasAlto.altura > liderMasGrave.altura) {
            const clave = `${graveMasAlto.pista} por encima de ${liderMasGrave.pista}`;
            cruces.set(clave, (cruces.get(clave) || 0) + 1);
          }
        }
      }

      if (pasosPolifonicos < 32) return [];   // muy poco material para opinar

      // Filtro de SOSTENIDO: un paso suelto es un cromatismo de paso; solo cuentan las
      // rachas de 2+ pasos consecutivos (≥ una corchea rozando de verdad).
      const soloRachas = (conjuntoDePasos) => {
        const ordenados = [...conjuntoDePasos].sort((a, b) => a - b);
        let sostenidos = 0;
        for (let i = 0; i < ordenados.length; i += 1) {
          const anterior = ordenados[i - 1] === ordenados[i] - 1;
          const siguiente = ordenados[i + 1] === ordenados[i] + 1;
          if (anterior || siguiente) sostenidos += 1;
        }
        return sostenidos;
      };

      const hallazgos = [];
      // Se separan porque NO duelen igual: la 2ª menor es el roce áspero de verdad;
      // la 9ª menor (misma nota a más de una octava) es tensión, y sobre dominantes
      // hasta vocabulario. La severidad la manda la 2ª.
      const segundasSostenidas = soloRachas(pasosConSegunda);
      const novenasSostenidas = soloRachas(pasosConNovena);
      const porcentajeSegunda = (100 * segundasSostenidas) / pasosPolifonicos;
      const porcentajeNovena = (100 * novenasSostenidas) / pasosPolifonicos;
      const porcentajeRoce = porcentajeSegunda + porcentajeNovena;

      // EXENCIONES idiomáticas: en jazz/latin la 9ª menor sobre dominantes es vocabulario,
      // y en la electrónica dura y la atmósfera el cluster es textura buscada. Se mide
      // igual pero el listón sube: solo se avisa cuando de verdad se sale de madre.
      const generoDeCluster = /^(industrial|gabber|hardtechno|hardcore|dark|noise|ambient|newage|ingravidez|sueno|orbita)$/.test(ctx.genero);
      // hiphop/lofi/trap (2026-08-13): su melody sale de JazzMelodyGenerator — el idioma
      // boom-bap es cromatismo jazz sobre el loop (medido: 84% de sus roces son
      // pasajeras de 1-3 pasos sobre tenidas). Mismo trato que el jazz del que samplea.
      const generoDeNovenas = ctx.familia === 'jazz' || /^(jazz|blues|bossanova|soul|funk|salsa|latin|hiphop|lofi|trap)$/.test(ctx.genero);
      const factor = (generoDeCluster || generoDeNovenas) ? 2 : 1;

      if (porcentajeSegunda > 2 * factor || porcentajeNovena > 8 * factor) {
        const peores = [...rocesPorPareja.entries()]
          .map(([pareja, r]) => [pareja, { ...r, sostenidos: soloRachas(r.pasos) }])
          .filter(([, r]) => r.sostenidos > 0)
          .sort((a, b) => b[1].sostenidos - a[1].sostenidos)
          .slice(0, 3);
        const severidad = (porcentajeSegunda > 8 * factor) ? 'alta'
          : (porcentajeSegunda > 4 * factor || porcentajeNovena > 18 * factor) ? 'media' : 'baja';
        hallazgos.push({
          severidad,
          pista: peores.length ? peores[0][0] : null,
          detalle: `roce sostenido entre pistas: ${porcentajeSegunda.toFixed(1)}% de 2ª menor y `
            + `${porcentajeNovena.toFixed(1)}% de 9ª menor sobre los pasos con dos o más voces`
            + `${factor > 1 ? ' (umbral relajado: el género usa clusters/novenas)' : ''}. `
            + peores.map(([pareja, r]) => `${pareja} ${r.sostenidos} pasos [${[...r.intervalos].join(', ')}] (${r.ejemplos[0]})`).join(' · '),
          medida: {
            porcentajeSegunda: Number(porcentajeSegunda.toFixed(2)),
            porcentajeNovena: Number(porcentajeNovena.toFixed(2)),
            pasosPolifonicos,
            parejas: peores.map(([pareja, r]) => ({ pareja, pasos: r.sostenidos, intervalos: [...r.intervalos], ejemplos: r.ejemplos })),
          },
        });
      }

      for (const [clave, pasos] of cruces) {
        const porcentajeCruce = (100 * pasos) / Math.max(1, pasosConBajoYLead);
        if (porcentajeCruce < 15) continue;
        hallazgos.push({
          severidad: porcentajeCruce > 40 ? 'media' : 'baja',
          pista: clave.split(' ')[0],
          detalle: `cruce de voces: ${clave} en el ${porcentajeCruce.toFixed(0)}% de los pasos que comparten `
            + '(el bajo deja de ser el fundamento y embarra el registro medio)',
          medida: { cruce: clave, pasos, pasosCompartidos: pasosConBajoYLead, porcentaje: Number(porcentajeCruce.toFixed(1)) },
        });
      }

      return hallazgos;
    },
  },
];

// ─────────────────── patologías de SESIÓN (cruzan varios snapshots) ───────────────────
//
// Hay formas de sonar mal que NO se ven en una canción: solo aparecen al comparar varias.
// Reciben todos los contextos a la vez.

const NOMBRE_DE_NOTA = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Tónica estimada = clase de altura más frecuente en los DOWNBEATS del bajo (proxy sencillo
// y robusto: el bajo marca la fundamental en el primer tiempo casi en cualquier idioma).
function tonicaEstimada(ctx) {
  const pistaDeBajo = [...ctx.pistas.values()].find((p) => /^bass/.test(p.id));
  if (!pistaDeBajo || !pistaDeBajo.totalNotas) return null;
  const frecuencias = new Map();
  for (const clip of pistaDeBajo.clips) {
    const notasPorCompas = new Map();
    for (const nota of clip.notas) {
      const compas = Math.floor((Number(nota.startStep) || 0) / PASOS_POR_COMPAS);
      const paso = Number(nota.startStep) || 0;
      if (!notasPorCompas.has(compas) || paso < notasPorCompas.get(compas).paso) {
        notasPorCompas.set(compas, { paso, altura: Number(nota.pitch) });
      }
    }
    for (const { altura } of notasPorCompas.values()) {
      const clase = ((altura % 12) + 12) % 12;
      frecuencias.set(clase, (frecuencias.get(clase) || 0) + 1);
    }
  }
  if (!frecuencias.size) return null;
  const [claseMasFrecuente] = [...frecuencias.entries()].sort((a, b) => b[1] - a[1])[0];
  return claseMasFrecuente;
}

const CATALOGO_PATOLOGIAS_DE_SESION = [
  {
    id: 'tonalidad-congelada',
    nombre: 'Tonalidad congelada — el set no cambia de tono',
    sintoma: '"todas las canciones suenan igual", "el set no respira" — aunque cambien género, BPM y timbre',
    origen: 'hallazgo del propio catálogo (2026-07-25): 16 de 20 canciones en C; las 4 que transponen son de banda',
    detectar(contextos) {
      const conTonica = contextos
        .map((ctx) => ({ ctx, tonica: tonicaEstimada(ctx) }))
        .filter((entrada) => entrada.tonica !== null);
      if (conTonica.length < 6) return []; // con pocas canciones la coincidencia no significa nada

      const cancionesPorTonica = new Map();
      for (const entrada of conTonica) {
        if (!cancionesPorTonica.has(entrada.tonica)) cancionesPorTonica.set(entrada.tonica, []);
        cancionesPorTonica.get(entrada.tonica).push(entrada.ctx);
      }
      const [tonicaDominante, cancionesClavadas] = [...cancionesPorTonica.entries()]
        .sort((a, b) => b[1].length - a[1].length)[0];
      const proporcion = cancionesClavadas.length / conTonica.length;
      if (proporcion < 0.6) return [];

      // Los MODOS sí varían (minor/frigio/locrio...): la monotonía es de ALTURA, no de color —
      // por eso "cambiar de escala" no lo arregla y el set sigue sonando a lo mismo.
      const modos = new Set(cancionesClavadas.map((ctx) => String(ctx.estado?.autoComposerScale || '?')));
      const generosClavados = [...new Set(cancionesClavadas.map((ctx) => ctx.genero))];
      const generosQueTransponen = [...new Set(conTonica
        .filter((e) => e.tonica !== tonicaDominante)
        .map((e) => `${e.ctx.genero}:${NOMBRE_DE_NOTA[e.tonica]}`))];

      return [{
        severidad: 'media',
        pista: 'sesión',
        detalle: `${cancionesClavadas.length}/${conTonica.length} canciones en ${NOMBRE_DE_NOTA[tonicaDominante]} `
          + `con ${modos.size} modos distintos → varía el COLOR, nunca la ALTURA. `
          + `Clavados: ${generosClavados.join(', ')}. `
          + (generosQueTransponen.length ? `Sí transponen: ${generosQueTransponen.join(', ')}.` : 'Ninguno transpone.'),
        medida: {
          canciones: conTonica.length,
          clavadas: cancionesClavadas.length,
          tonica: NOMBRE_DE_NOTA[tonicaDominante],
          modos: [...modos],
          generosClavados,
          generosQueTransponen,
        },
      }];
    },
  },
];

// ───────────────────────────────── ejecución ─────────────────────────────────

const PESO_SEVERIDAD = { alta: 3, media: 2, baja: 1 };
const COLOR_SEVERIDAD = { alta: C.rojo, media: C.amarillo, baja: C.gris };

function recolectarSnapshots(argumentos) {
  const explicitos = [];
  const indiceSnapshot = argumentos.indexOf('--snapshot');
  if (indiceSnapshot !== -1) {
    for (let i = indiceSnapshot + 1; i < argumentos.length && !argumentos[i].startsWith('--'); i += 1) {
      explicitos.push(path.resolve(argumentos[i]));
    }
  }
  const directorios = [];
  for (let i = 0; i < argumentos.length; i += 1) {
    if (argumentos[i] === '--dir' && argumentos[i + 1]) directorios.push(path.resolve(argumentos[i + 1]));
  }
  if (explicitos.length) return explicitos;

  const fuentes = directorios.length ? directorios : DIRECTORIOS_SNAPSHOT_POR_DEFECTO;
  const encontrados = [];
  for (const directorio of fuentes) {
    if (!fs.existsSync(directorio)) continue;
    for (const archivo of fs.readdirSync(directorio)) {
      if (archivo.endsWith('.json')) encontrados.push(path.join(directorio, archivo));
    }
  }

  // FILTRO DE FRESCURA (auditoría 07-29): en el directorio conviven snapshots de hace
  // un mes — anteriores a los arreglos que motivaron sus propios hallazgos — con los de
  // hoy, y el resumen por patología los mezclaba: bugs YA CURADOS contaminaban el
  // veredicto como si siguieran vivos. Por defecto se auditan los 3 más recientes de
  // cada género (el nombre sella el momento: autodj-<genero>-<epoch_ms>.json); --todos
  // desactiva el filtro (p. ej. para arqueología de una regresión). Lo descartado se
  // dice en voz alta — regla de la casa: sin recortes silenciosos.
  if (argumentos.includes('--todos')) return encontrados;
  const MAX_SNAPSHOTS_POR_GENERO = 3;
  const porGenero = new Map();
  const sinSello = []; // nombres fuera del patrón: se auditan siempre (fallback conservador)
  for (const ruta of encontrados) {
    const sello = path.basename(ruta).match(/^autodj-(.+)-(\d{12,})\.json$/);
    if (!sello) { sinSello.push(ruta); continue; }
    const genero = sello[1];
    if (!porGenero.has(genero)) porGenero.set(genero, []);
    porGenero.get(genero).push({ ruta, momento: Number(sello[2]) });
  }
  const frescos = [...sinSello];
  let descartados = 0;
  for (const lista of porGenero.values()) {
    lista.sort((a, b) => b.momento - a.momento);
    frescos.push(...lista.slice(0, MAX_SNAPSHOTS_POR_GENERO).map((entrada) => entrada.ruta));
    descartados += Math.max(0, lista.length - MAX_SNAPSHOTS_POR_GENERO);
  }
  if (descartados > 0) {
    console.log(`${C.dim}[frescura] ${descartados} snapshot(s) antiguos fuera del veredicto — se auditan los ${MAX_SNAPSHOTS_POR_GENERO} más recientes por género (--todos para incluirlos).${C.reset}`);
  }
  return frescos;
}

function imprimirCatalogo() {
  const total = CATALOGO_PATOLOGIAS.length + CATALOGO_PATOLOGIAS_DE_SESION.length;
  console.log(`${C.bold}CATÁLOGO DE PATOLOGÍAS (${total})${C.reset}`);
  console.log(`${C.dim}Cada detector nació de un diagnóstico a oído. Añade el tuyo cuando arregles uno nuevo.${C.reset}\n`);
  const imprimir = (patologia) => {
    console.log(`  ${C.cian}${patologia.id}${C.reset} — ${patologia.nombre}`);
    console.log(`    ${C.dim}síntoma:${C.reset} ${patologia.sintoma}`);
    console.log(`    ${C.dim}origen: ${patologia.origen}${C.reset}\n`);
  };
  console.log(`${C.bold}Por canción:${C.reset}`);
  CATALOGO_PATOLOGIAS.forEach(imprimir);
  console.log(`${C.bold}De sesión (cruzan varias canciones):${C.reset}`);
  CATALOGO_PATOLOGIAS_DE_SESION.forEach(imprimir);
}

function main() {
  const argumentos = process.argv.slice(2);
  if (argumentos.includes('--list')) { imprimirCatalogo(); return; }

  const estricto = argumentos.includes('--strict');
  const indiceDetector = argumentos.indexOf('--detector');
  const soloDetector = indiceDetector !== -1 ? argumentos[indiceDetector + 1] : null;
  const indiceJson = argumentos.indexOf('--json');
  const rutaJson = indiceJson !== -1 ? path.resolve(argumentos[indiceJson + 1] || 'reportes/patologias.json') : null;

  const detectores = soloDetector
    ? CATALOGO_PATOLOGIAS.filter((p) => p.id === soloDetector)
    : CATALOGO_PATOLOGIAS;
  if (!detectores.length) {
    console.error(`No existe el detector "${soloDetector}". Usa --list para ver el catálogo.`);
    process.exit(2);
  }

  const snapshots = recolectarSnapshots(argumentos);
  if (!snapshots.length) {
    console.error('Sin snapshots. Genera con `npm run validate:autodj:browser` o pasa --dir/--snapshot.');
    process.exit(2);
  }

  console.log(`${C.bold}[patologías] ${snapshots.length} snapshots · ${detectores.length} detectores${C.reset}\n`);

  const informe = { generadoEn: new Date().toISOString(), snapshots: [], resumenPorPatologia: {}, sesion: [] };
  let hallazgosAltos = 0;
  const contextosNormalizados = [];

  for (const rutaSnapshot of snapshots) {
    let contexto;
    try {
      contexto = normalizarSnapshot(rutaSnapshot);
    } catch (error) {
      console.log(`  ${C.rojo}✗${C.reset} ${path.basename(rutaSnapshot)} — ilegible: ${error.message}`);
      continue;
    }
    contextosNormalizados.push(contexto);

    const hallazgosDelSnapshot = [];
    for (const patologia of detectores) {
      let hallazgos = [];
      try {
        hallazgos = patologia.detectar(contexto) || [];
      } catch (error) {
        console.log(`  ${C.rojo}✗${C.reset} detector ${patologia.id} falló en ${contexto.archivo}: ${error.message}`);
        continue;
      }
      for (const hallazgo of hallazgos) {
        hallazgosDelSnapshot.push({ patologia: patologia.id, ...hallazgo });
        if (hallazgo.severidad === 'alta') hallazgosAltos += 1;
        informe.resumenPorPatologia[patologia.id] = informe.resumenPorPatologia[patologia.id] || { alta: 0, media: 0, baja: 0, generos: [] };
        informe.resumenPorPatologia[patologia.id][hallazgo.severidad] += 1;
        if (!informe.resumenPorPatologia[patologia.id].generos.includes(contexto.genero)) {
          informe.resumenPorPatologia[patologia.id].generos.push(contexto.genero);
        }
      }
    }

    hallazgosDelSnapshot.sort((a, b) => PESO_SEVERIDAD[b.severidad] - PESO_SEVERIDAD[a.severidad]);

    const etiqueta = `${contexto.genero || '?'}${contexto.familia ? C.dim + '/' + contexto.familia + C.reset : ''}`;
    if (!hallazgosDelSnapshot.length) {
      console.log(`  ${C.verde}✓${C.reset} ${etiqueta} ${C.dim}(${contexto.archivo})${C.reset}`);
    } else {
      console.log(`  ${C.bold}${etiqueta}${C.reset} ${C.dim}(${contexto.archivo}, ${contexto.compasesDeLaCancion} compases)${C.reset}`);
      for (const hallazgo of hallazgosDelSnapshot) {
        const color = COLOR_SEVERIDAD[hallazgo.severidad];
        console.log(`    ${color}${hallazgo.severidad.toUpperCase().padEnd(5)}${C.reset} ${C.cian}${hallazgo.patologia}${C.reset} · ${hallazgo.pista || '—'}: ${hallazgo.detalle}`);
      }
    }

    informe.snapshots.push({
      archivo: contexto.archivo,
      genero: contexto.genero,
      familia: contexto.familia,
      compases: contexto.compasesDeLaCancion,
      hallazgos: hallazgosDelSnapshot,
    });
  }

  // Patologías que solo se ven cruzando canciones (se saltan si se filtró un detector suelto).
  if (!soloDetector && contextosNormalizados.length >= 2) {
    const hallazgosDeSesion = [];
    for (const patologia of CATALOGO_PATOLOGIAS_DE_SESION) {
      let hallazgos = [];
      try {
        hallazgos = patologia.detectar(contextosNormalizados) || [];
      } catch (error) {
        console.log(`  ${C.rojo}✗${C.reset} detector de sesión ${patologia.id} falló: ${error.message}`);
        continue;
      }
      for (const hallazgo of hallazgos) {
        hallazgosDeSesion.push({ patologia: patologia.id, ...hallazgo });
        if (hallazgo.severidad === 'alta') hallazgosAltos += 1;
      }
    }
    if (hallazgosDeSesion.length) {
      console.log(`\n${C.bold}PATOLOGÍAS DE SESIÓN${C.reset} ${C.dim}(cruzando las ${contextosNormalizados.length} canciones)${C.reset}`);
      for (const hallazgo of hallazgosDeSesion) {
        const color = COLOR_SEVERIDAD[hallazgo.severidad];
        console.log(`    ${color}${hallazgo.severidad.toUpperCase().padEnd(5)}${C.reset} ${C.cian}${hallazgo.patologia}${C.reset} · ${hallazgo.detalle}`);
      }
      informe.sesion = hallazgosDeSesion;
    }
  }

  // EVIDENCIA CADUCADA (2026-08-28): el repo acumulaba 296 snapshots del 15-18 de
  // agosto y NINGUNO reciente, así que este informe llevaba días describiendo música
  // de hace diez — con 42 armonia-inerte en alta que ninguna sesión conseguía mover,
  // porque no medían lo que se estaba arreglando. Con snapshots frescos de los mismos
  // géneros, esas patologías salen a cero. Un número viejo presentado como diagnóstico
  // es peor que no tener número: si la mayoría de la muestra está caducada, se avisa
  // ANTES del resumen y se explica cómo regenerarla.
  try {
    const edades = snapshots.map((f) => {
      try { return (Date.now() - fs.statSync(f).mtimeMs) / 86400000; } catch (e) { return Infinity; }
    });
    const frescos = edades.filter((d) => d <= 2).length;
    const viejos = edades.length - frescos;
    // No basta con que HAYA alguno fresco: si la mayoría son viejos, el resumen sigue
    // describiendo el pasado (296 viejos + 3 nuevos daban los mismos números de siempre).
    if (viejos > frescos) {
      const masViejo = Math.max(...edades.filter(Number.isFinite));
      console.log(`\n  \x1b[33m⚠ EVIDENCIA CADUCADA:\x1b[0m ${viejos} de ${edades.length} snapshots tienen `
        + `más de 2 días (el más viejo, ${masViejo.toFixed(0)}) y solo ${frescos} son recientes. `
        + `El resumen de abajo describe sobre todo el PASADO.`);
      console.log(`    Para medir el presente: npm run qa:genres -- --fresh --genres=<lista>`);
      console.log(`    y luego: node scripts/eval/pathology-detectors.js --dir <carpeta solo con los frescos>`);
    }
  } catch (e) { /* el aviso nunca debe romper el informe */ }
  console.log(`\n${C.bold}RESUMEN POR PATOLOGÍA${C.reset}`);
  for (const patologia of detectores) {
    const resumen = informe.resumenPorPatologia[patologia.id];
    if (!resumen) {
      console.log(`  ${C.verde}·${C.reset} ${patologia.id.padEnd(24)} ${C.dim}sin hallazgos${C.reset}`);
      continue;
    }
    const partes = ['alta', 'media', 'baja']
      .filter((s) => resumen[s] > 0)
      .map((s) => `${COLOR_SEVERIDAD[s]}${resumen[s]} ${s}${C.reset}`);
    console.log(`  ${C.amarillo}!${C.reset} ${patologia.id.padEnd(24)} ${partes.join('  ')}  ${C.dim}→ ${resumen.generos.join(', ')}${C.reset}`);
  }

  if (rutaJson) {
    fs.mkdirSync(path.dirname(rutaJson), { recursive: true });
    fs.writeFileSync(rutaJson, JSON.stringify(informe, null, 2));
    console.log(`\n${C.dim}informe → ${path.relative(RAIZ_REPO, rutaJson)}${C.reset}`);
  }

  if (estricto && hallazgosAltos > 0) {
    console.log(`\n${C.rojo}${hallazgosAltos} hallazgo(s) de severidad ALTA con --strict → exit 1${C.reset}`);
    process.exit(1);
  }
}

if (require.main === module) main();

module.exports = { CATALOGO_PATOLOGIAS, normalizarSnapshot };
