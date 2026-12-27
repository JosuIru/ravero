/**
 * LECTOR "tempo-de-la-cara" — ¿la canción va al tempo que pide su cara, y quién lo mueve después? (2026-10-22)
 * ================================================================================================
 * `npm run variedad` dio reggae a 75-77 BPM en cuatro caras que piden franjas distintas de su rango (76-96).
 * Esto saca el BPM compás a compás: el del primero (lo que puso aplicarTempoDeLaReceta), mínimo, máximo y
 * el del último, con la fase donde cambia. Si el primero ya está mal, es el reparto; si cae después, es otro.
 *   npm run censo -- --lectores=tempo-de-la-cara --genres=reggae --canciones=4
 */
'use strict';
module.exports = {
  nombre: 'tempo-de-la-cara',
  pregunta: '¿la canción va al tempo de su cara y quién lo mueve?',
  leer(grabacion) {
    const tempos = grabacion.porCompas.map((fila) => Number(fila.bpm) || 0);
    if (!tempos.some(Boolean)) return [];
    // DÓNDE ACABA LA CANCIÓN (2026-11-07, disko-partizani «subía a 160»): el arnés graba más compases que la
    // canción y la intro de la siguiente entraba en el máximo. La frontera es la primera intro tras outro/final.
    const fases = grabacion.porCompas.map((fila) => String(fila.fase || ''));
    let finDeLaCancion = tempos.length;
    for (let compas = 1; compas < fases.length; compas += 1) {
      if (fases[compas] === 'intro' && /^(outro|final)$/.test(fases[compas - 1])) { finDeLaCancion = compas; break; }
    }
    const dentroDeLaCancion = tempos.slice(0, finDeLaCancion);
    const cambios = [];
    tempos.forEach((bpm, compas) => {
      if (compas === finDeLaCancion) cambios.push(`‖ c${compas} canción siguiente`);
      if (compas && bpm !== tempos[compas - 1]) cambios.push(`c${compas} ${tempos[compas - 1]}→${bpm} (${grabacion.porCompas[compas].fase})`);
    });
    // Con muchos cambios, el principio y el final: el ritardando y la frontera están al final.
    const resumen = cambios.length > 12 ? `${cambios.slice(0, 8).join(', ')} … (${cambios.length - 12} más) … ${cambios.slice(-4).join(', ')}` : (cambios.join(', ') || 'ninguno');
    return [{ clase: 'TEMPO', pista: '(canción)', detalle: `primero ${tempos[0]} · mín ${Math.min(...dentroDeLaCancion)} · máx ${Math.max(...dentroDeLaCancion)} · último ${dentroDeLaCancion[dentroDeLaCancion.length - 1]} · cambios: ${resumen}` }];
  },
};
module.exports.autoprueba = function autoprueba() {
  const { grabacionSintetica } = require('./resumen-por-pista');
  const g = grabacionSintetica({ compases: 8, pistasDelCompas: () => ({ bass: {} }) });
  g.porCompas.forEach((fila, compas) => { fila.bpm = compas < 4 ? 84 : 76; });
  const lectura = module.exports.leer(g)[0].detalle;
  return { ok: /primero 84/.test(lectura) && /c4 84→76/.test(lectura), detalle: lectura };
};
