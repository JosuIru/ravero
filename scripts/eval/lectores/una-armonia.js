/**
 * LECTOR "una-armonia" — ¿cuántas verdades armónicas suenan a la vez en un compás? (2026-10-24)
 * ================================================================================================
 * F0 del plan de la partitura vertical (docs/PLAN-PARTITURA-VERTICAL-2026-10-23.md). El acorde de un compás lo deciden
 * hoy al menos siete sitios (phrase-plan, PartituraUnica, band-composer, la cadencia forzada del enrutador, la foto
 * congelada, el centro fijo de goa, tocar encima) y cada generador recibe la suya en `__chordRootPerBar`. Antes de
 * poner UNA fuente hay que medir cuánto discrepan hoy, y en qué pareja. Tres desacuerdos por compás:
 *
 *   DECLARADO   las pistas armónicas que suenan en el compás escribieron su clip creyendo raíces DISTINTAS
 *               (`raices` del arnés = el __chordRootPerBar de cada clip).
 *   BAJO        la nota del bajo en el tiempo 1 no está en el acorde que suena en el acompañamiento (≥3 clases de
 *               altura en keys/pad/chords…, más la raíz declarada y su 5ª: el voicing sin raíz es idioma).
 *   RAIZ        el acompañamiento no toca ni la raíz que declara ni su 3ª ni su 5ª: suena OTRO acorde que el que cree.
 *
 *   VARIAS-ARMONIAS  algún desacuerdo en > 10 % de los compases juzgables (con ≥ 16). UMBRAL PROVISIONAL: la meta de la
 *                    F1 es < 1 %; por encima de 10 % la banda no va a una de forma audible.
 *   UNA-ARMONIA      informativo: los tres porcentajes y la pareja de pistas que más discrepa.
 * No juzga la melodía (eso es `expresion` y `apoyo-del-solista`): solo si el suelo armónico es uno.
 * Uso: npm run censo -- --lectores=una-armonia --genres=pop,rock --canciones=1
 */
'use strict';

const COMPASES_MINIMOS = 16;
const PROPORCION_AVISO = 0.10;
const PISTAS_DE_ACORDE = /^(keys|chords|pad|synth_pad|guitar_rhythm2?|organ|piano|rhodes|comping|strings|synth_stab)$/;
const PISTAS_DE_BAJO = /^(bass|bass_synth|reese|upright|contrabass|tuba)$/;
const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;

function compasJuzgado(fila) {
  const notas = fila.notas || {};
  const raices = fila.raices || {};
  const clasesDelAcompanamiento = new Set();
  const raicesDeclaradas = new Map();   // clase → [pistas]
  for (const [pista, lista] of Object.entries(notas)) {
    if (!PISTAS_DE_ACORDE.test(pista) && !PISTAS_DE_BAJO.test(pista)) continue;
    if (!(lista || []).length) continue;
    if (Number.isFinite(raices[pista])) {
      const raiz = clase(raices[pista]);
      if (!raicesDeclaradas.has(raiz)) raicesDeclaradas.set(raiz, []);
      raicesDeclaradas.get(raiz).push(pista);
    }
    if (PISTAS_DE_ACORDE.test(pista)) for (const [, altura] of lista) if (Number.isFinite(altura)) clasesDelAcompanamiento.add(clase(altura));
  }
  const pistaDeBajo = Object.keys(notas).find((pista) => PISTAS_DE_BAJO.test(pista) && (notas[pista] || []).length);
  // Solo la nota del TIEMPO 1: la del contratiempo (house) o la de aproximación (walking) no dicen el acorde.
  const primeraDelBajo = pistaDeBajo
    ? (notas[pistaDeBajo] || []).filter(([paso]) => paso === 0).sort((a, b) => a[1] - b[1])[0] : null;
  const acompanamientoSuena = clasesDelAcompanamiento.size >= 3;
  const pistaDeAcorde = Object.keys(notas).find((pista) => PISTAS_DE_ACORDE.test(pista) && (notas[pista] || []).length && Number.isFinite(raices[pista]));
  // EL VOICING SIN RAÍZ ES IDIOMA (jazz, soul: 3-7-9): la raíz que declara el acompañamiento y su 5ª son del acorde
  // aunque no suenen en él — el primer pase daba al jazz un 79 % de «bajo fuera» que era el bajo tocando la raíz.
  const acordeDelCompas = new Set(clasesDelAcompanamiento);
  if (pistaDeAcorde) { const raiz = clase(raices[pistaDeAcorde]); acordeDelCompas.add(raiz); if (!acordeDelCompas.has((raiz + 6) % 12)) acordeDelCompas.add((raiz + 7) % 12); }
  return {
    juzgable: raicesDeclaradas.size > 0 && (acompanamientoSuena || raicesDeclaradas.size > 1 || !!primeraDelBajo),
    declarado: raicesDeclaradas.size > 1 ? [...raicesDeclaradas.values()].map((pistas) => pistas.join('+')).sort().join(' / ') : null,
    bajo: acompanamientoSuena && primeraDelBajo ? !acordeDelCompas.has(clase(primeraDelBajo[1])) : null,
    // La raíz ausente con el resto del acorde presente es voicing sin raíz: solo cuenta si TAMPOCO están 3ª ni 5ª.
    raiz: acompanamientoSuena && pistaDeAcorde ? ![0, 3, 4, 7].some((salto) => clasesDelAcompanamiento.has((clase(raices[pistaDeAcorde]) + salto) % 12)) : null,
  };
}

function medir(grabacion) {
  let juzgables = 0; let declarado = 0; let bajo = 0; let conBajo = 0; let raiz = 0; let conRaiz = 0; let alguno = 0;
  const parejas = new Map();
  for (const fila of grabacion.porCompas || []) {
    const compas = compasJuzgado(fila);
    if (!compas.juzgable) continue;
    juzgables += 1;
    if (compas.declarado) { declarado += 1; parejas.set(compas.declarado, (parejas.get(compas.declarado) || 0) + 1); }
    if (compas.bajo !== null) { conBajo += 1; if (compas.bajo) bajo += 1; }
    if (compas.raiz !== null) { conRaiz += 1; if (compas.raiz) raiz += 1; }
    if (compas.declarado || compas.bajo || compas.raiz) alguno += 1;
  }
  const peorPareja = [...parejas.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  return {
    juzgables,
    declarado: juzgables ? declarado / juzgables : 0,
    bajo: conBajo ? bajo / conBajo : 0,
    raiz: conRaiz ? raiz / conRaiz : 0,
    alguno: juzgables ? alguno / juzgables : 0,
    peorPareja: peorPareja ? `${peorPareja[0]} (${peorPareja[1]} compases)` : '—',
  };
}
const porcentaje = (p) => `${Math.round(100 * p)} %`;

module.exports = {
  nombre: 'una-armonia',
  pregunta: '¿bajo, acompañamiento y raíz declarada van en el mismo acorde, o suenan varias armonías a la vez?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (medida.juzgables < COMPASES_MINIMOS) return [];
    const hallazgos = [];
    const resumen = `algún desacuerdo ${porcentaje(medida.alguno)} · raíces declaradas ${porcentaje(medida.declarado)} · bajo fuera del acorde ${porcentaje(medida.bajo)} · raíz ausente ${porcentaje(medida.raiz)} · peor: ${medida.peorPareja}`;
    if (medida.alguno > PROPORCION_AVISO) hallazgos.push({ clase: 'VARIAS-ARMONIAS', pista: 'armonia', detalle: `${resumen} (de ${medida.juzgables} compases)` });
    hallazgos.push({ clase: 'UNA-ARMONIA', pista: 'armonia', informativo: true, detalle: resumen });
    return hallazgos;
  },
  // Control: banda en Do (bajo Do, piano Do-Mi-Sol, los dos declaran Do) frente a una con el piano declarando Re
  // y tocando Re-Fa#-La mientras el bajo sigue en Do y declara Do (dos verdades: DECLARADO + BAJO).
  autoprueba() {
    const compas = (raizPiano, piano) => ({ raices: { bass: 0, keys: raizPiano }, notas: { bass: [[0, 36, 4, 90], [8, 43, 4, 90]], keys: piano } });
    const grabacion = (filas) => ({ porCompas: filas });
    const clases = (filas) => module.exports.leer(grabacion(filas)).filter((h) => !h.informativo).map((h) => h.clase).join('+') || 'limpia';
    const una = clases(Array.from({ length: 20 }, () => compas(0, [[0, 60, 8, 80], [0, 64, 8, 80], [0, 67, 8, 80]])));
    const dos = clases(Array.from({ length: 20 }, (_, indice) => (indice % 2
      ? compas(2, [[0, 62, 8, 80], [0, 66, 8, 80], [0, 69, 8, 80]])
      : compas(0, [[0, 60, 8, 80], [0, 64, 8, 80], [0, 67, 8, 80]]))));
    const medidaDos = medir(grabacion(Array.from({ length: 20 }, (_, indice) => (indice % 2
      ? compas(2, [[0, 62, 8, 80], [0, 66, 8, 80], [0, 69, 8, 80]])
      : compas(0, [[0, 60, 8, 80], [0, 64, 8, 80], [0, 67, 8, 80]])))));
    const ok = una === 'limpia' && dos === 'VARIAS-ARMONIAS' && Math.abs(medidaDos.declarado - 0.5) < 0.01 && Math.abs(medidaDos.bajo - 0.5) < 0.01;
    return { ok, detalle: `una armonía → ${una} · dos verdades → ${dos} (declarado ${porcentaje(medidaDos.declarado)}, bajo ${porcentaje(medidaDos.bajo)})` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} una-armonia: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }
