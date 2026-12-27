/**
 * LECTOR "paralelas" — ¿la sección cae en quintas u octavas paralelas al cambiar de acorde? (2026-11-03)
 * ================================================================================================
 * PLAN-DIEZ F6.4 (colchón orquestal con generador propio). La regla que separa una sección de cuerda de un
 * teclado apilando acordes: dos voces que ya suenan a 5ª u 8ª JUSTA no pueden ir a otra 5ª/8ª justa por
 * movimiento directo (las dos en la misma dirección). Es el error de conducción más oído de todos.
 *
 * Por pista de acorde/colchón y en cada cambio de acorde entre dos compases seguidos se toma el voicing del
 * primer golpe de cada compás (igual que `conduccion`), se emparejan las voces por orden grave→agudo y se
 * cuentan los pares CONTIGUOS que van de 5ª/8ª justa a 5ª/8ª justa por movimiento directo.
 *
 *   QUINTAS-PARALELAS   > 8 % de los pares-cambio son 5ª/8ª paralela, en una pista con ≥ 10 cambios.
 *   PARALELAS           informativo por pista: % de pares paralelos, nº de cambios.
 * No mira nota común ni movimiento (eso es `conduccion`): solo el paralelismo prohibido.
 * Uso: npm run censo -- --lectores=paralelas --genres=classical,orchestral,cinematic --canciones=1
 */
'use strict';

const PISTAS_DE_ACORDE = /^(keys|chords|pad|synth_pad|guitar_rhythm2?|organ|piano|rhodes|comping|synth_stab|strings)$/;
const CAMBIOS_MINIMOS = 10;
const PROPORCION_AVISO = 0.08;
const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;

// Voces que SUENAN en el primer golpe con acorde del compás, grave→agudo (sin reducir ni quitar el bajo:
// en una sección el chelo es una voz más y su paralela con la de arriba también cuenta).
function vocesDelCompas(notas) {
  if (!Array.isArray(notas) || !notas.length) return null;
  const pasos = [...new Set(notas.map((nota) => nota[0]))].sort((a, b) => a - b);
  for (const paso of pasos) {
    const golpe = [...new Set(notas.filter((nota) => nota[0] === paso).map((nota) => Math.round(nota[1])))].sort((a, b) => a - b);
    if (golpe.length >= 2) return golpe;
  }
  return null;
}

// ¿El par de voces (grave, aguda) va de una 5ª/8ª JUSTA a otra 5ª/8ª justa por movimiento directo?
function paralelaDirecta(prevGrave, prevAguda, nuevaGrave, nuevaAguda) {
  const intervaloPrev = prevAguda - prevGrave;
  const intervaloNuevo = nuevaAguda - nuevaGrave;
  const cPrev = ((intervaloPrev % 12) + 12) % 12;
  const cNuevo = ((intervaloNuevo % 12) + 12) % 12;
  const esJusta = (c, intervalo) => (c === 7 || (c === 0 && intervalo !== 0)); // 5ª justa, u 8ª/unísono real
  if (!esJusta(cPrev, intervaloPrev) || !esJusta(cNuevo, intervaloNuevo)) return false;
  if (cPrev !== cNuevo) return false;                              // 5ª→8ª no es paralela
  const mueveGrave = nuevaGrave - prevGrave;
  const mueveAguda = nuevaAguda - prevAguda;
  if (mueveGrave === 0 && mueveAguda === 0) return false;          // nota común: no es paralela
  return Math.sign(mueveGrave) === Math.sign(mueveAguda);          // movimiento directo
}

function medirPista(grabacion, pista) {
  let cambios = 0; let pares = 0; let paralelas = 0;
  let anterior = null;
  for (const fila of grabacion.porCompas || []) {
    const actual = vocesDelCompas((fila.notas || {})[pista]);
    if (!actual) { anterior = null; continue; }
    if (anterior) {
      const mismoAcorde = actual.map(clase).sort().join() === anterior.map(clase).sort().join();
      if (!mismoAcorde) {
        cambios += 1;
        const voces = Math.min(actual.length, anterior.length);
        for (let v = 1; v < voces; v += 1) {
          pares += 1;
          if (paralelaDirecta(anterior[v - 1], anterior[v], actual[v - 1], actual[v])) paralelas += 1;
        }
      }
    }
    anterior = actual;
  }
  return { cambios, pares, paralelas, proporcion: pares ? paralelas / pares : 0 };
}

function medir(grabacion) {
  const pistas = new Set();
  for (const fila of grabacion.porCompas || []) for (const pista of Object.keys(fila.notas || {})) if (PISTAS_DE_ACORDE.test(pista)) pistas.add(pista);
  const porPista = {};
  for (const pista of pistas) { const medida = medirPista(grabacion, pista); if (medida.cambios) porPista[pista] = medida; }
  return porPista;
}

module.exports = {
  nombre: 'paralelas',
  pregunta: '¿la sección cae en quintas u octavas paralelas al cambiar de acorde?',
  medir,
  leer(grabacion) {
    const hallazgos = [];
    for (const [pista, medida] of Object.entries(medir(grabacion))) {
      if (medida.cambios < CAMBIOS_MINIMOS) continue;
      const detalle = `${medida.paralelas}/${medida.pares} pares (${Math.round(100 * medida.proporcion)} %) · ${medida.cambios} cambios`;
      if (medida.proporcion > PROPORCION_AVISO) hallazgos.push({ clase: 'QUINTAS-PARALELAS', pista, detalle });
      hallazgos.push({ clase: 'PARALELAS', pista, informativo: true, detalle });
    }
    return hallazgos;
  },
  // Control: un bloque apilado desde la raíz que sube por grados (5ªs paralelas de libro) frente a uno conducido.
  autoprueba() {
    const prog = (voicings) => ({ porCompas: Array.from({ length: 20 }, (_, compas) => ({ notas: { strings: voicings[compas % voicings.length].map((altura) => [0, altura, 8, 80]) } })) });
    const clases = (voicings) => module.exports.leer(prog(voicings)).filter((h) => !h.informativo).map((h) => h.clase).join('+') || 'limpia';
    // Do-Re-Mi-Fa en bloque raíz+5ª+8ª = 5ªs y 8ªs paralelas en cadena.
    const paralelo = clases([[48, 55, 60], [50, 57, 62], [52, 59, 64], [53, 60, 65]]);
    // La misma armonía conducida con notas comunes y movimiento por grado = sin 5ª/8ª paralela.
    const conducido = clases([[48, 52, 55], [48, 53, 57], [47, 50, 55], [48, 52, 55]]);
    const ok = paralelo === 'QUINTAS-PARALELAS' && conducido === 'limpia';
    return { ok, detalle: `bloque paralelo → ${paralelo} · conducido → ${conducido}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} paralelas: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }
