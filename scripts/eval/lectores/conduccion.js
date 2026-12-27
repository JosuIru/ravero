/**
 * LECTOR "conduccion" — ¿la mano del acompañamiento se queda donde está al cambiar de acorde, o salta? (2026-10-24)
 * ================================================================================================
 * F2 del plan de la partitura vertical. Un pianista de Dm7 a G7 a Cmaj7 no mueve la mano: cambia una o dos notas un
 * semitono o un tono (guide-tone voice leading). Apilar cada acorde desde su raíz hace lo contrario: el bloque entero
 * salta una cuarta, y eso suena a ejercicio de teclado, no a músico. Por pista de acordes y en cada cambio de acorde
 * entre dos compases seguidos se toma el voicing del primer golpe de cada compás y se mide:
 *   · movimiento por voz: semitonos que se mueve cada voz, emparejando ordenadas (la vara de voice-leading.js);
 *   · notas comunes que se quedan quietas (misma altura exacta);
 *   · SALTO DE BLOQUE: todas las voces van en la misma dirección más de 4 semitonos (la mano entera se traslada).
 *
 *   MANO-QUE-SALTA   > 25 % de los cambios son salto de bloque, o movimiento medio > 3,5 semitonos por voz, en una pista con
 *                    ≥ 12 cambios. UMBRAL PROVISIONAL: en los corales de Bach la media va por 1-2 semitonos por voz y el
 *                    salto de bloque es raro; el piano pop con inversiones, 1,5-3.
 *   CONDUCCION       informativo por pista: movimiento medio, % salto de bloque, notas comunes por cambio, y el COLOR
 *                    (2026-11-03, PLAN-DIEZ 4.3): % de compases cuyo voicing lleva la 6.ª/7.ª y la 9.ª del acorde vigente
 *                    (armonia.raizAcorde). Conducir voces mueve notas de octava y quita duplicados: si un arreglo de
 *                    conducción se come la séptima o la novena, se ve aquí, no solo en el oído.
 */
'use strict';

const PISTAS_DE_ACORDE = /^(keys|chords|pad|synth_pad|guitar_rhythm2?|organ|piano|rhodes|comping|synth_stab|strings)$/;
const CAMBIOS_MINIMOS = 12;
const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;

function voicingDelCompas(notas) {
  if (!Array.isArray(notas) || !notas.length) return null;
  // EL PRIMER GOLPE CON ACORDE, no el primer golpe (2026-10-24, soul: la izquierda pone la raíz sola en el 1 y la derecha
  // ataca el acorde en el 4; mirar solo el paso 0 no veía el voicing).
  const pasos = [...new Set(notas.map((nota) => nota[0]))].sort((a, b) => a - b);
  for (const paso of pasos) {
    const golpe = [...new Set(notas.filter((nota) => nota[0] === paso).map((nota) => Math.round(nota[1])))].sort((a, b) => a - b);
    // LA MANO IZQUIERDA NO ES EL VOICING (2026-10-24, bossa «moderna»: el piano pone la raíz grave —el pulgar— con el
    // acorde en el 1, y esa nota sigue a la raíz por definición). La nota más grave separada del resto por una 5ª o más
    // es el bajo: se aparta.
    while (golpe.length >= 4 && golpe[1] - golpe[0] >= 7) golpe.shift();
    if (golpe.length >= 3) return golpe;
  }
  return null;
}

// El color de un voicing respecto a la raíz del acorde vigente: 6.ª o 7.ª (9, 10, 11 semitonos) y 9.ª (1, 2).
function colorDelVoicing(voicing, raizAcorde) {
  if (!Number.isFinite(Number(raizAcorde))) return null;
  const intervalos = new Set(voicing.map((altura) => (clase(altura) - Number(raizAcorde) + 12) % 12));
  return { septima: [9, 10, 11].some((intervalo) => intervalos.has(intervalo)), novena: [1, 2].some((intervalo) => intervalos.has(intervalo)) };
}

function medirPista(grabacion, pista) {
  let cambios = 0; let movimientoTotal = 0; let saltosDeBloque = 0; let comunes = 0;
  let compasesConRaiz = 0; let conSeptima = 0; let conNovena = 0;
  let anterior = null;
  for (const fila of grabacion.porCompas || []) {
    const actual = voicingDelCompas((fila.notas || {})[pista]);
    if (!actual) { anterior = null; continue; }
    // La raíz que sonó (arnés v43); raizAcorde es tónica + desplazamiento de banda y fuera de banda no se mueve.
    const armonia = fila.armonia || {};
    const color = colorDelVoicing(actual, Number.isFinite(armonia.raizQueSuena) ? armonia.raizQueSuena : armonia.raizAcorde);
    if (color) { compasesConRaiz += 1; if (color.septima) conSeptima += 1; if (color.novena) conNovena += 1; }
    if (anterior) {
      const mismoAcorde = actual.map(clase).sort().join() === anterior.map(clase).sort().join();
      if (!mismoAcorde) {
        cambios += 1;
        const voces = Math.min(actual.length, anterior.length);
        let suma = 0; let suben = 0; let bajan = 0;
        for (let voz = 0; voz < voces; voz += 1) {
          const salto = actual[voz] - anterior[voz];
          suma += Math.abs(salto);
          if (salto > 4) suben += 1; else if (salto < -4) bajan += 1;
        }
        movimientoTotal += suma / voces;
        if (suben === voces || bajan === voces) saltosDeBloque += 1;
        comunes += actual.filter((altura) => anterior.includes(altura)).length;
      }
    }
    anterior = actual;
  }
  return {
    cambios, movimiento: cambios ? movimientoTotal / cambios : 0, bloque: cambios ? saltosDeBloque / cambios : 0, comunes: cambios ? comunes / cambios : 0,
    septima: compasesConRaiz ? conSeptima / compasesConRaiz : null, novena: compasesConRaiz ? conNovena / compasesConRaiz : null,
  };
}

function medir(grabacion) {
  const pistas = new Set();
  for (const fila of grabacion.porCompas || []) for (const pista of Object.keys(fila.notas || {})) if (PISTAS_DE_ACORDE.test(pista)) pistas.add(pista);
  const porPista = {};
  for (const pista of pistas) { const medida = medirPista(grabacion, pista); if (medida.cambios) porPista[pista] = medida; }
  return porPista;
}

module.exports = {
  nombre: 'conduccion',
  pregunta: '¿el acompañamiento conduce las voces al cambiar de acorde, o traslada el bloque entero?',
  medir,
  leer(grabacion) {
    const hallazgos = [];
    for (const [pista, medida] of Object.entries(medir(grabacion))) {
      if (medida.cambios < CAMBIOS_MINIMOS) continue;
      const color = medida.septima === null ? '' : ` · 7.ª en ${Math.round(100 * medida.septima)} % · 9.ª en ${Math.round(100 * medida.novena)} %`;
      const detalle = `${medida.movimiento.toFixed(1)} st por voz · salto de bloque ${Math.round(100 * medida.bloque)} % · ${medida.comunes.toFixed(1)} notas comunes · ${medida.cambios} cambios${color}`;
      if (medida.bloque > 0.25 || medida.movimiento > 3.5) hallazgos.push({ clase: 'MANO-QUE-SALTA', pista, detalle });
      hallazgos.push({ clase: 'CONDUCCION', pista, informativo: true, detalle });
    }
    return hallazgos;
  },
  // Control: I-vi-IV-V apilado desde la raíz (el bloque salta) frente a la misma progresión conducida (inversiones).
  autoprueba() {
    const progresion = (voicings) => ({ porCompas: Array.from({ length: 24 }, (_, compas) => ({ notas: { keys: voicings[compas % 4].map((altura) => [0, altura, 8, 80]) } })) });
    const clases = (voicings) => module.exports.leer(progresion(voicings)).filter((h) => !h.informativo).map((h) => h.clase).join('+') || 'limpia';
    const apilado = clases([[60, 64, 67], [69, 72, 76], [65, 69, 72], [67, 71, 74]]);
    const conducido = clases([[60, 64, 67], [60, 64, 69], [60, 65, 69], [59, 62, 67]]);
    // El color: Dm7 con su séptima frente al mismo acorde sin ella, sobre la raíz Re publicada en armonia.raizAcorde.
    const conRaiz = (voicing) => ({ porCompas: [{ armonia: { raizAcorde: 2 }, notas: { keys: voicing.map((altura) => [0, altura, 8, 80]) } }] });
    const conSeptima = medirPista(conRaiz([62, 65, 69, 72]), 'keys');
    const sinSeptima = medirPista(conRaiz([62, 65, 69, 74]), 'keys');
    const colorOk = conSeptima && conSeptima.septima === 1 && sinSeptima && sinSeptima.septima === 0;
    const ok = apilado === 'MANO-QUE-SALTA' && conducido === 'limpia' && Boolean(colorOk);
    return { ok, detalle: `apilado desde la raíz → ${apilado} · conducido → ${conducido} · Dm7 con 7.ª → ${conSeptima && conSeptima.septima}, sin ella → ${sinSeptima && sinSeptima.septima}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} conduccion: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }
