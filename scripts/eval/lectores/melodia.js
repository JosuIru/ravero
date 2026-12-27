/**
 * LECTOR "melodia" — ¿la voz principal CANTA (va por pasos, culmina, reposa, el estribillo sube) o solo está en escala? (2026-10-09)
 * ================================================================================================
 * El punto ciego de la dirección artística (10-02: "ningún lector juzga si la melodía es buena").
 * `afinacion` dice si la nota está en la escala, `apoyo-del-solista` si la parte cae en el acorde,
 * `tema` si el motivo vuelve, `fraseo` si el ritmo es rígido. Nadie miraba la LÍNEA: por dónde va,
 * cómo salta, dónde culmina y cómo acaba. Son los rasgos que la literatura medida sobre corpus reales
 * (Huron, "Sweet Anticipation"; Narmour; von Hippel) da por casi universales en melodía tonal:
 *
 *   · el PASO manda: la mayoría de intervalos son de segunda; el salto es la excepción
 *   · el salto grande se COMPENSA: tras un salto de 5+ semitonos la línea vuelve hacia atrás
 *   · la frase tiene UNA cumbre (la nota más aguda, alcanzada una vez) y no empieza en ella
 *   · la frase ACABA en reposo: su última nota dura más que las de dentro
 *   · el estribillo SUBE: sus frases llegan más arriba que las del verso (la convención de canción
 *     que el oído espera; en club no aplica y no se mide)
 *
 * Mide la voz principal (la misma que `tema`: la que declara la cara, o el solista) si su generador es de
 * los que cantan (`GENERADOR_QUE_CANTA`; el skank o el comping no se juzgan como melodía), por arriba (la
 * nota más aguda de cada ataque: un solista con dobles cuerdas canta por la de encima) y cortada en
 * FRASES por silencios de al menos una negra (o cada 4 compases si no respira).
 *
 *   MELODIA-PLANA         ámbito mediano de frase < 5 semitonos, o > 45 % de intervalos de nota repetida
 *   SALTARINA             < 50 % de los intervalos QUE SE MUEVEN son de paso (≤ 2 st): la línea salta más de lo que canta.
 *                         (2026-11-18: las notas repetidas ya no cuentan en contra — una repetida no es un salto, y un himno
 *                         que insiste en una nota y va por grados salía saltarín: happy-hardcore, 46 % de paso, 25 % de
 *                         repetidas y 10 % de saltos. La monotonía la vigila MELODIA-PLANA. Antes: < 45 % de TODOS.)
 *                         (2026-10-16, auditoría: clásica 9-41 %, house 6-33 %; lo tonal ronda el 60-70 %)
 *                         PASO = GRADO CONJUNTO DE LA ESCALA DEL COMPÁS (2026-11-18): en pentatónica (house, techhouse,
 *                         edm) no hay segundas entre ciertos grados vecinos —Sib-Do-Re-Fa— y su paso es de 3 st; contado
 *                         en semitonos, la frase del banco escrita al 88 % de grados salía al 27 %. Con la escala de la
 *                         melodía del compás (armonia.melodia), dos notas vecinas en la escala son paso aunque disten 3 st.
 *   SALTOS-SIN-COMPENSAR  < 25 % de los saltos de 5+ semitonos vuelven hacia atrás (con ≥ 16 saltos; 50 % hasta el 11-21,
 *                         que era la mediana del pop real — ver COMPENSACION_MINIMA)
 *   FRASE-SIN-REPOSO      < 35 % de las frases acaban en una nota más larga que la mediana de la frase
 *   CUMBRE-PLANA          las frases del ESTRIBILLO no llegan más arriba que las del VERSO (cumbres
 *                         medianas a ≤ 0 st, con ≥ 4 frases de cada lado; sin estribillo no se juzga)
 *   MELODIA               informativo: las cifras, para comparar A/B con --knobs
 * UMBRALES PROVISIONALES (2026-10-09), calibrados sobre la caché dd34417e7689 (63 géneros): marcan la
 * cola de lo medido, no un ideal. Los riffs (techno, metal) no son melodía cantada: si acusa a un
 * género de riff, mirar el generador antes de creer al lector. Recalibrar con el oído.
 */
'use strict';

const { vozPrincipal } = require('./tema');
const { generadorDominantePorPista, GENERADOR_QUE_CANTA } = require('../../lib/generador-de-pista');
const RIFF_DE_PROCESO = /^ProcesoTechno$/;
const REPETIDAS_DE_PEDAL = 0.8;

const PASOS_POR_COMPAS = 16;
const SILENCIO_QUE_CORTA = 4;          // una negra sin sonar = respiración
const COMPASES_MAXIMOS_DE_FRASE = 4;
const NOTAS_MINIMAS_DE_FRASE = 4;
const FRASES_MINIMAS = 8;
const SALTO = 5;
const SALTOS_MINIMOS = 16;
const AMBITO_MINIMO = 5;
const REPETIDAS_MAXIMAS = 0.45;
// LA COMPENSACIÓN, AL P5 DE LO REAL (2026-11-21, control-melodia-real.js). Con 0,5 el listón estaba en la MEDIANA de lo real:
// 874 melodías de pop de POP909 dan compensación p5 25 %, p10 33 %, mediana 59 %, y el 28 % salía SALTOS-SIN-COMPENSAR; el
// baile de thesession/Nottingham da lo mismo (p5 25 %). Lo de Huron es una tendencia, no una ley: se acusa solo la cola.
const COMPENSACION_MINIMA = 0.25;
const REPOSO_MINIMO = 0.35;
const PASO_MINIMO = 0.5;   // sobre los intervalos que se mueven (sin las notas repetidas)
const FRASES_MINIMAS_POR_LADO = 4;
// LA MELODÍA DE BAILE NO SE CANTA (2026-11-21, control negativo con melodías reales: scripts/eval/control-melodia-real.js).
// Los umbrales de arriba son de melodía CANTADA, y ahí aciertan: 874 melodías de pop reales (POP909, con su escala) dan p5
// de paso 51 % y de reposo 41 % (SALTARINA 5 %, SIN-REPOSO 3 %), y el soprano de Bach queda aún más arriba (paso p10 73 %).
// Ravero da paso mediano 52 % donde el pop real da 72 %: SALTARINA en sus leads es defecto de verdad. Pero 3.990 melodías de baile reales (thesession y
// Nottingham: reels, jigs, hornpipes, polkas, marchas, valses) salían SALTARINA en el 14-48 %, SIN-REPOSO en el 26-71 % y
// SIN-COMPENSAR en el 20-30 %: el reel arpegia el acorde y corre a corcheas sin aterrizar cada cuatro compases, y eso es su
// idioma. El juez acusaba de melodía mala a 22 de las ~30 caras de celta. Para el baile instrumental el listón es el p5 de
// lo real (paso 36 %, compensación 25 %): solo se marca lo que queda por debajo del 5 % más extremo de lo real. Con el p10
// los tres criterios juntos seguían acusando al 24 % de las melodías reales. El p5 del reposo es 0 %: en el baile que la
// frase no aterrice no distingue nada, y el reposo no se le juzga.
// Fuera quedan los aires y lo cantado (sean-nós, alalá, caoineadh, harp-air, aire), que se juzgan como canción.
// Solo celta y los bailes de violín del country: es lo que el corpus real cubre. Balkan, gypsyswing o medieval son bailes
// también, pero sin corpus propio no se les cambia el listón a ciegas.
const PERFIL_BAILE_INSTRUMENTAL = { paso: 0.36, reposo: 0, compensacion: COMPENSACION_MINIMA };
const ES_BAILE_INSTRUMENTAL = (genero, cara) => (genero === 'celtic' && !/sean-nos|alala|caoineadh|harp-air|^aire/.test(cara))
  || (genero === 'country' && /bluegrass|cajun/.test(cara));
function listonDe(grabacion) {
  return ES_BAILE_INSTRUMENTAL(String(grabacion.genero || ''), String(grabacion.cara || ''))
    ? { perfil: 'baile instrumental', ...PERFIL_BAILE_INSTRUMENTAL }
    : { perfil: 'cantada', paso: PASO_MINIMO, reposo: REPOSO_MINIMO, compensacion: COMPENSACION_MINIMA };
}
// "El estribillo sube" es convención de CANCIÓN: en club el drop repite el riff a la misma altura y es
// correcto. Se compara ESTRIBILLO contra VERSO y nada más: el puente de rock y el de country culminan más
// arriba que el estribillo a propósito, y contarlos como "el resto" acusaba al estribillo de country.
const ES_ESTRIBILLO = /chorus|hook|estribillo/i;
const ES_VERSO = /verse|verso/i;

const mediana = (valores) => {
  if (!valores.length) return 0;
  const ordenados = valores.slice().sort((a, b) => a - b);
  const medio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 ? ordenados[medio] : (ordenados[medio - 1] + ordenados[medio]) / 2;
};

// La línea que se oye: un ataque por paso, el más agudo, en pasos absolutos de la canción.
function lineaDeLaVoz(grabacion, voz) {
  const linea = [];
  for (const [indiceCompas, fila] of (grabacion.porCompas || []).entries()) {
    const porPaso = new Map();
    for (const [paso, altura, duracion] of (fila.notas || {})[voz] || []) {
      if (!Number.isFinite(altura)) continue;
      const previa = porPaso.get(paso);
      if (!previa || altura > previa.altura) porPaso.set(paso, { altura, duracion: Math.max(1, duracion || 1) });
    }
    const seccion = String(fila.seccion || '');
    const papel = ES_ESTRIBILLO.test(seccion) ? 'estribillo' : (ES_VERSO.test(seccion) ? 'verso' : 'otra');
    const clasesDeLaEscala = fila.armonia && Array.isArray(fila.armonia.melodia) && fila.armonia.melodia.length >= 5
      ? new Set(fila.armonia.melodia.map((clase) => ((Number(clase) % 12) + 12) % 12)) : null;
    for (const [paso, nota] of [...porPaso.entries()].sort((a, b) => a[0] - b[0])) {
      linea.push({ inicio: indiceCompas * PASOS_POR_COMPAS + paso, altura: nota.altura, duracion: nota.duracion, papel, escala: clasesDeLaEscala,
        tonica: fila.armonia && Array.isArray(fila.armonia.clases) ? Number(fila.armonia.clases[0]) : NaN });
    }
  }
  return linea;
}

// EL RIFF DE HARDROCK VA POR GRADOS DE SU PENTATÓNICA (2026-12-03). La guitarra solista de hardrock toca celdas de riff
// (1 ♭3 4 5 ♭7), pero el compás graba la escala menor de siete notas: la tercera menor entre dos grados VECINOS de la
// pentatónica (1-♭3, 5-♭7) contaba como salto porque la menor tiene una nota en medio. Medido en 8 canciones: las dos
// acusadas de SALTARINA (41-49 %) tenían un 26-35 % de terceras menores y, ya con el riff subiendo entero en el
// estribillo (estribillo-sube.js), solo un 6-13 % de terceras mayores o más. Para esa voz la tercera menor entre dos notas
// de la escala es grado; el listón del 50 % sigue: cuartas y quintas siguen siendo saltos. Sin corpus real de riffs que lo
// calibre: es la definición de la pentatónica, y solo para hardrock, que es donde se midió.
const ES_RIFF_PENTATONICO = (genero, voz) => genero === 'hardrock' && voz === 'guitar_lead';

// LA CAJA DEL BLUES TAMBIÉN (2026-12-26). La frase escrita para la guitarra de blues es 1-♭3-4-♭3-1-♭7 (blues-slow-bend): en la
// caja de blues el 1 y el ♭3 son notas VECINAS, pero el compás graba el dórico de siete y ese paso contaba como salto. Medido
// en delta y jump-blues, canción 2 (SALTARINA 47 y 44 %): de 73 y 102 terceras menores, 42 y 65 son 1-♭3. Más estricto que en
// hardrock: solo cuenta la tercera entre dos grados de la caja (1-♭3 y 5-♭7); la del 2 al 4 o del 6 al 1 sigue siendo salto.
const CAJA_DE_BLUES = [[0, 3], [7, 10]];
const ES_LA_CAJA_DEL_BLUES = (genero, voz) => genero === 'blues' && voz === 'guitar_lead';
function esPasoDeLaCajaDeBlues(desde, hasta, tonica) {
  if (!Number.isFinite(tonica) || Math.abs(hasta - desde) !== 3) return false;
  const grado = (altura) => (((altura - tonica) % 12) + 12) % 12;
  const grave = grado(Math.min(desde, hasta));
  return CAJA_DE_BLUES.some(([de, a]) => grave === de && grado(Math.max(desde, hasta)) === a);
}

// Grado conjunto: hasta 2 st siempre; 3 st solo si las dos notas están en la escala del compás y no hay otra entre ellas
// (pentatónica, blues, la segunda aumentada de la menor armónica). Sin escala grabada, la regla de siempre.
const PASO_MAXIMO_DE_ESCALA = 3;
function esGradoConjunto(desde, hasta, escala, riffPentatonico = false) {
  const distancia = Math.abs(hasta - desde);
  if (distancia === 0) return false;
  if (distancia <= 2) return true;
  if (!escala || distancia > PASO_MAXIMO_DE_ESCALA) return false;
  const clase = (altura) => ((altura % 12) + 12) % 12;
  if (!escala.has(clase(desde)) || !escala.has(clase(hasta))) return false;
  if (riffPentatonico) return true;
  for (let altura = Math.min(desde, hasta) + 1; altura < Math.max(desde, hasta); altura += 1) if (escala.has(clase(altura))) return false;
  return true;
}

function cortarEnFrases(linea) {
  const frases = [];
  let actual = [];
  for (const nota of linea) {
    const anterior = actual[actual.length - 1];
    const respira = anterior && nota.inicio - (anterior.inicio + anterior.duracion) >= SILENCIO_QUE_CORTA;
    const demasiadoLarga = actual.length && nota.inicio - actual[0].inicio >= COMPASES_MAXIMOS_DE_FRASE * PASOS_POR_COMPAS;
    if (respira || demasiadoLarga) { frases.push(actual); actual = []; }
    actual.push(nota);
  }
  if (actual.length) frases.push(actual);
  return frases.filter((frase) => frase.length >= NOTAS_MINIMAS_DE_FRASE);
}

function medir(grabacion) {
  const voz = vozPrincipal(grabacion);
  if (!voz) return null;
  // EL ÓRGANO DEL BUBBLE NO CANTA (2026-10-09): en reggae y ska la cara declara el órgano como lead y la
  // voz elegida era el skank (BubbleOrgan) — 0 % de reposo en 6 de 8 canciones, defecto de la vara, no de
  // la música. Solo se juzga una voz cuyo generador dominante es de los que cantan; sin traza, se juzga.
  const generador = generadorDominantePorPista(grabacion)[voz];
  if (generador && !GENERADOR_QUE_CANTA.test(generador)) return { voz, generador, noCanta: true };
  // EL PROCESO DE TECHNO TAMPOCO (2026-10-17, boletín): ProcesoTechno entró en GENERADOR_QUE_CANTA el 10-01 para que el
  // lector `riff` no le exigiera periodicidad, pero lo que escribe es la secuencia de tónica, quinta y octava (Do-Sol-Do
  // a semicorcheas): un riff, que esta misma cabecera dice que no se juzga como melodía. Paso 0 % en warehouse.
  if (RIFF_DE_PROCESO.test(String(generador || ''))) return { voz, generador, noCanta: true };
  const frases = cortarEnFrases(lineaDeLaVoz(grabacion, voz));
  const riffPentatonico = ES_RIFF_PENTATONICO(String(grabacion.genero || ''), voz);
  const cajaDeBlues = ES_LA_CAJA_DEL_BLUES(String(grabacion.genero || ''), voz);
  if (frases.length < FRASES_MINIMAS) return { voz, frases: frases.length, insuficiente: true };
  let intervalos = 0; let repetidas = 0; let pasos = 0; let saltos = 0; let compensados = 0;
  let cumbreUnica = 0; let cumbreNoInicial = 0; let conReposo = 0;
  const ambitos = []; const cumbresDeEstribillo = []; const cumbresDeVerso = [];
  for (const frase of frases) {
    const alturas = frase.map((nota) => nota.altura);
    const escalas = frase.map((nota) => nota.escala);
    const cumbre = Math.max(...alturas);
    ambitos.push(cumbre - Math.min(...alturas));
    if (alturas.filter((altura) => altura === cumbre).length === 1) cumbreUnica += 1;
    if (alturas[0] !== cumbre) cumbreNoInicial += 1;
    // Reposo: la última nota dura más que la mediana de las de dentro (la frase aterriza, no se corta).
    if (frase[frase.length - 1].duracion > mediana(frase.slice(0, -1).map((nota) => nota.duracion))) conReposo += 1;
    // La frase es de estribillo (o de verso) si la mayoría de sus notas caen en él.
    const mayoria = (papel) => frase.filter((nota) => nota.papel === papel).length * 2 > frase.length;
    if (mayoria('estribillo')) cumbresDeEstribillo.push(cumbre);
    else if (mayoria('verso')) cumbresDeVerso.push(cumbre);
    for (let indice = 1; indice < alturas.length; indice += 1) {
      const intervalo = alturas[indice] - alturas[indice - 1];
      intervalos += 1;
      if (intervalo === 0) repetidas += 1;
      else if (esGradoConjunto(alturas[indice - 1], alturas[indice], escalas[indice], riffPentatonico)
        || (cajaDeBlues && esPasoDeLaCajaDeBlues(alturas[indice - 1], alturas[indice], frase[indice].tonica))) pasos += 1;
      if (Math.abs(intervalo) >= SALTO && indice + 1 < alturas.length) {
        saltos += 1;
        const siguiente = alturas[indice + 1] - alturas[indice];
        if (siguiente !== 0 && Math.sign(siguiente) !== Math.sign(intervalo)) compensados += 1;
      }
    }
  }
  // UN PEDAL NO ES UNA MELODÍA (2026-10-17, boletín): en ambient la voz de la cara son las teclas, y lo que tocan es una
  // díada repetida (Sol+Si♭ a corcheas: ámbito de frase 0, 84-96 % de notas repetidas) — el colchón rítmico, no una línea.
  // Que se midiera o no dependía de un empate de generadores (ClipNotes 28 compases, PatternFallback 27), y su 0 % de paso
  // bajaba la media del boletín como si fuera una melodía mala. Sin ámbito y casi toda repetida, no se juzga.
  if (mediana(ambitos) === 0 && intervalos && repetidas / intervalos >= REPETIDAS_DE_PEDAL) return { voz, generador, noCanta: true, pedal: true };
  const comparaCumbres = cumbresDeEstribillo.length >= FRASES_MINIMAS_POR_LADO && cumbresDeVerso.length >= FRASES_MINIMAS_POR_LADO;
  return {
    voz, generador, frases: frases.length,
    ambitoMediano: mediana(ambitos),
    repetidas: intervalos ? repetidas / intervalos : 0,
    pasos: intervalos ? pasos / intervalos : 0,
    pasosAlMoverse: intervalos - repetidas > 0 ? pasos / (intervalos - repetidas) : 1,
    saltos, compensacion: saltos ? compensados / saltos : null,
    cumbreUnica: cumbreUnica / frases.length,
    cumbreNoInicial: cumbreNoInicial / frases.length,
    reposo: conReposo / frases.length,
    subidaDeCumbre: comparaCumbres ? mediana(cumbresDeEstribillo) - mediana(cumbresDeVerso) : null,
  };
}

const porcentaje = (proporcion) => `${Math.round(100 * proporcion)} %`;

module.exports = {
  nombre: 'melodia',
  pregunta: '¿la voz principal canta como una melodía: paso, saltos compensados, una cumbre, reposo al final y más arriba en el estribillo?',
  medir,
  listonDe,
  lineaDeLaVoz,
  cortarEnFrases,
  leer(grabacion) {
    // DARK NO CANTA (2026-12-13): su solista es un ostinato que no cuadra con el compás (src/autodj/frase-tetrica.js), a
    // propósito: no hay frases que respiren ni notas largas de reposo. El juez marcó FRASE-SIN-REPOSO en dark:tenso.
    if (/^dark$/.test(String(grabacion.generoMotor || grabacion.genero || '').toLowerCase())) return [];
    const medida = medir(grabacion);
    if (!medida || medida.insuficiente || medida.noCanta) return [];
    const hallazgos = [];
    const liston = listonDe(grabacion);
    // LA APUESTA DECLARADA NO ES UN DEFECTO (2026-12-16, «correcta pero no disruptiva»). El gancho «pedal» de club es una
    // sola nota dicha con el ritmo de la canción, a propósito (gancho-de-la-cancion.js, CARACTERES_DEL_GANCHO), y esto lo
    // acusaría de plana cada noche hasta que alguien lo «arreglara». Solo con el carácter anotado por la grabación.
    const pedalDeclarado = grabacion.caracterDelGancho === 'pedal';
    if (!pedalDeclarado && (medida.ambitoMediano < AMBITO_MINIMO || medida.repetidas > REPETIDAS_MAXIMAS)) {
      hallazgos.push({ clase: 'MELODIA-PLANA', pista: medida.voz,
        detalle: `ámbito mediano de frase ${medida.ambitoMediano} st · ${porcentaje(medida.repetidas)} de notas repetidas` });
    }
    if (medida.pasosAlMoverse < liston.paso) {
      hallazgos.push({ clase: 'SALTARINA', pista: medida.voz,
        detalle: `${porcentaje(medida.pasosAlMoverse)} de los intervalos que se mueven son de paso (≤ 2 st; ${porcentaje(medida.pasos)} de todos, ${porcentaje(medida.repetidas)} de repetidas); ${liston.perfil === 'cantada' ? 'lo cantable ronda el 70-80 %' : `el baile real no baja del ${porcentaje(liston.paso)}`}` });
    }
    // …y el salto de octava declarado (partitura-de-cancion.js, la apuesta del estribillo de banda) sube y sigue subiendo: es su dibujo.
    if (grabacion.caracterDelGancho !== 'octava' && medida.saltos >= SALTOS_MINIMOS && medida.compensacion < liston.compensacion) {
      hallazgos.push({ clase: 'SALTOS-SIN-COMPENSAR', pista: medida.voz,
        detalle: `${porcentaje(medida.compensacion)} de ${medida.saltos} saltos de ${SALTO}+ st vuelven hacia atrás` });
    }
    if (medida.reposo < liston.reposo) {
      hallazgos.push({ clase: 'FRASE-SIN-REPOSO', pista: medida.voz,
        detalle: `${porcentaje(medida.reposo)} de ${medida.frases} frases acaban en nota larga` });
    }
    if (medida.subidaDeCumbre !== null && medida.subidaDeCumbre <= 0) {
      hallazgos.push({ clase: 'CUMBRE-PLANA', pista: medida.voz,
        detalle: `la cumbre de las frases del estribillo queda a ${medida.subidaDeCumbre} st de la del verso` });
    }
    hallazgos.push({ clase: 'MELODIA', pista: medida.voz, informativo: true,
      detalle: `listón ${liston.perfil} · ${medida.frases} frases · ámbito ${medida.ambitoMediano} st · paso ${porcentaje(medida.pasos)} · repetidas ${porcentaje(medida.repetidas)}`
        + ` · saltos compensados ${medida.compensacion === null ? '—' : porcentaje(medida.compensacion)} · cumbre única ${porcentaje(medida.cumbreUnica)}`
        + ` · reposo ${porcentaje(medida.reposo)} · estribillo sobre verso ${medida.subidaDeCumbre === null ? '—' : `${medida.subidaDeCumbre} st`}` });
    return hallazgos;
  },
  // Control: una melodía cantable (arco por pasos, salto compensado, nota larga al final, estribillo
  // una tercera más arriba) frente a una línea al azar en escala, sin respiración ni cumbre.
  autoprueba() {
    const doMayor = [0, 2, 4, 5, 7, 9, 11];
    const grabacion = (notasDelCompas) => ({
      leadDeLaCara: null,
      porCompas: Array.from({ length: 32 }, (unused, compas) => ({
        seccion: Math.floor(compas / 8) % 2 ? 'chorus' : 'verse',
        notas: { lead: notasDelCompas(compas) },
      })),
    });
    const cantable = grabacion((compas) => {
      const arriba = Math.floor(compas / 8) % 2 ? 4 : 0;
      const arco = compas % 2 ? [67, 65, 64, 60] : [60, 62, 64, 69];
      return arco.map((altura, indice) => [indice * 3, altura + arriba, indice === 3 ? 6 : 2, 90]);
    });
    let semilla = 777;
    const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
    const sinForma = grabacion(() => Array.from({ length: 16 }, (unused, paso) => {
      const grado = Math.floor(azar() * 14);
      return [paso, 48 + 12 * Math.floor(grado / 7) + doMayor[grado % 7] + (azar() < 0.4 ? 12 : 0), 1, 90];
    }));
    const clases = (grab) => module.exports.leer(grab).filter((hallazgo) => !hallazgo.informativo).map((hallazgo) => hallazgo.clase);
    const delCantable = clases(cantable);
    const delAzar = clases(sinForma);
    // Pentatónica de La menor (9 0 2 4 7) por grados vecinos (Do-La y Sol-Mi son 3 st) y la misma escala a saltos de 4ª/5ª.
    const pentatonica = [9, 0, 2, 4, 7];
    const conEscala = (notasDelCompas) => { const grab = grabacion(notasDelCompas); for (const fila of grab.porCompas) fila.armonia = { melodia: pentatonica }; return grab; };
    const pentaPorGrados = conEscala((compas) => (compas % 2 ? [72, 69, 67, 64] : [64, 67, 69, 72]).map((altura, indice) => [indice * 3, altura + (Math.floor(compas / 8) % 2 ? 2 : 0), indice === 3 ? 6 : 2, 90]));
    const pentaASaltos = conEscala((compas) => (compas % 2 ? [76, 69, 74, 67] : [57, 64, 69, 76]).map((altura, indice) => [indice * 3, altura, indice === 3 ? 6 : 2, 90]));
    const saltarina = (grab) => clases(grab).includes('SALTARINA');
    // El listón de baile es más bajo, no ciego: la misma línea al azar en una cara de celta sigue siendo SALTARINA.
    const azarEnCelta = { ...sinForma, genero: 'celtic', cara: 'reel' };
    // La caja del blues: 1-♭3-4-♭3 es paso en la guitarra de blues y salto en cualquier otra voz; los saltos siguen acusados.
    const enBlues = (alturasDelCompas, genero) => {
      const grab = grabacion(() => alturasDelCompas.map((altura, indice) => [indice * 3, altura, indice === 3 ? 6 : 2, 90]));
      for (const fila of grab.porCompas) { fila.notas = { guitar_lead: fila.notas.lead }; fila.armonia = { melodia: [0, 2, 3, 5, 7, 9, 10], clases: [0, 2, 3, 5, 7, 9, 10] }; }
      return { ...grab, genero, leadDeLaCara: null };
    };
    const cajaBien = !saltarina(enBlues([60, 63, 60, 63], 'blues')) && saltarina(enBlues([60, 63, 60, 63], 'soul')) && saltarina(enBlues([60, 65, 60, 67], 'blues'));
    const ok = !delCantable.length && delAzar.length >= 2 && !saltarina(pentaPorGrados) && saltarina(pentaASaltos) && saltarina(azarEnCelta) && cajaBien;
    return { ok, detalle: `cantable → ${delCantable.join('+') || 'limpia'} · al azar → ${delAzar.join('+') || 'limpia'} · pentatónica por grados → ${saltarina(pentaPorGrados) ? 'SALTARINA' : 'no saltarina'} · pentatónica a saltos → ${saltarina(pentaASaltos) ? 'SALTARINA' : 'no saltarina'} · al azar en celta → ${saltarina(azarEnCelta) ? 'SALTARINA' : 'no saltarina'}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} melodia: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}
