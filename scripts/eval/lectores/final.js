/**
 * LECTOR "final" — ¿la canción ACABA con el gesto que eligió, o solo deja de sonar? (2026-11-03)
 * ================================================================================================
 * PLAN-DIEZ 4.8: «intros y codas compuestas (no solo fundidos)». Cada canción elige un gesto de final
 * (`GestoDeFinal`, src/autocomposer/gesto-de-final.js) y el arnés lo graba por compás. Este lector mira
 * el ÚLTIMO compás de la canción (el de antes de volver a `intro`, como `cadencia`) y comprueba que lo que
 * suena es lo que el gesto pide:
 *   · el ACORDE: I en los gestos que cierran; V o IV en el final en pregunta (`pregunta:V`, `pregunta:IV`);
 *   · la ÚLTIMA NOTA del solista audible en los dos últimos compases: la tónica si cierra; si pregunta,
 *     una nota del acorde abierto que no sea la tónica;
 *   · el TEMPO: el ritardando frena (≤ 90 % del tempo de cuatro compases antes; el rit de todas las canciones
 *     deja 92-94 %); el golpe seco no frena.
 * Marcas: FINAL-ACORDE-AJENO, FINAL-NOTA-AJENA, GANCHO-MUDO (el gancho final sin solista), RITARDANDO-NO-FRENA,
 * GOLPE-FRENA. El hallazgo FINAL es informativo y lleva el gesto: el reparto entre canciones sale de ahí.
 * Sin gesto (géneros que no lo eligen) solo informa: acorde, nota y tempo del final tal cual.
 *   npm run censo -- --lectores=final --genres=rock,jazz --canciones=3 --bars=150
 * Síntomas: «las canciones no acaban», «acaban todas igual», «final colgado», «se apaga sin más», coda, final.
 */
'use strict';

const CANTORAS = /^(lead|guitar_lead|melody|vocal|voice|solo)$/;
const clase = (valor) => ((Math.round(valor) % 12) + 12) % 12;
const raizDe = (fila) => {
  const segunda = fila.raicesSegundaMitad || {};
  if (Number.isFinite(segunda.bass)) return segunda.bass;   // el acorde que de verdad queda sonando
  if (Number.isFinite((fila.raices || {}).bass)) return fila.raices.bass;
  // Sin bajo en el último compás (el dron de ambient calla): la raíz que comparten las pistas armónicas.
  // `armonia.raizAcorde` es el desplazamiento de la banda y no sabe del acorde final de chord-moment.
  const votos = {};
  for (const raiz of Object.values(fila.raices || {})) if (Number.isFinite(raiz)) votos[clase(raiz)] = (votos[clase(raiz)] || 0) + 1;
  const masVotada = Object.entries(votos).sort((uno, otro) => otro[1] - uno[1])[0];
  if (masVotada) return Number(masVotada[0]);
  if (fila.armonia && Number.isFinite(fila.armonia.raizQueSuena)) return fila.armonia.raizQueSuena;   // arnés v43
  return fila.armonia && Number.isFinite(fila.armonia.raizAcorde) ? fila.armonia.raizAcorde : null;
};
const tonicaDe = (fila) => (fila.armonia && Array.isArray(fila.armonia.clases) ? fila.armonia.clases[0] : null);

function medir(grabacion) {
  const filas = grabacion.porCompas || [];
  let indiceFinal = -1;
  let salioDeLaIntro = false;
  for (let indice = 0; indice < filas.length; indice += 1) {
    const fase = String(filas[indice].fase || '');
    if (fase !== 'intro') salioDeLaIntro = true;
    else if (salioDeLaIntro) { indiceFinal = indice - 1; break; }
  }
  if (indiceFinal < 4) return null;   // la canción no acaba dentro de la grabación: no hay final que juzgar
  const ultima = filas[indiceFinal];
  const tonica = tonicaDe(ultima);
  const raiz = raizDe(ultima);
  let notaFinal = null;
  for (const indice of [indiceFinal - 1, indiceFinal]) {
    for (const [pista, notas] of Object.entries(filas[indice].notas || {})) {
      const datos = (filas[indice].pistas || {})[pista] || {};
      if (!CANTORAS.test(pista) || !(datos.volumen > 0.01) || datos.muted) continue;
      for (const [paso, altura] of notas) {
        const momento = indice * 16 + paso;
        if (!notaFinal || momento >= notaFinal.momento) notaFinal = { momento, altura, pista };
      }
    }
  }
  const gesto = String(ultima.gestoDeFinal || '');
  return {
    gesto: gesto || null,
    gradoAcorde: raiz === null || tonica === null ? null : clase(raiz - tonica),
    gradoNota: notaFinal && tonica !== null ? clase(notaFinal.altura - tonica) : null,
    pistaNota: notaFinal ? notaFinal.pista : null,
    frenado: (Number(ultima.bpm) || 0) / Math.max(1, Number(filas[indiceFinal - 4].bpm) || 1),
  };
}

function leer(grabacion) {
  const medida = medir(grabacion);
  if (!medida) return [];
  const { gesto, gradoAcorde, gradoNota, frenado } = medida;
  const pregunta = /^pregunta:(V|IV)$/.exec(gesto || '');
  const acordePedido = pregunta ? (pregunta[1] === 'V' ? 7 : 5) : 0;
  // La nota que pide el acorde abierto: cualquiera de sus notas menos la tónica (la pregunta no se contesta).
  const notasPedidas = pregunta ? (pregunta[1] === 'V' ? [7, 11, 2] : [5, 8, 9]) : [0];
  const hallazgos = [{ clase: 'FINAL', pista: '(canción)', informativo: true, gesto,
    detalle: `gesto ${gesto || '(ninguno)'} · acorde ${gradoAcorde ?? '?'} · última nota ${gradoNota ?? '(sin solista)'}${medida.pistaNota ? ` en ${medida.pistaNota}` : ''} · tempo ×${frenado.toFixed(2)}` }];
  if (!gesto) return hallazgos;
  if (gradoAcorde !== null && gradoAcorde !== acordePedido) hallazgos.push({ clase: 'FINAL-ACORDE-AJENO', pista: 'bass', detalle: `${gesto} pide el grado ${acordePedido} y acaba en el ${gradoAcorde}` });
  if (gradoNota !== null && !notasPedidas.includes(gradoNota)) hallazgos.push({ clase: 'FINAL-NOTA-AJENA', pista: medida.pistaNota, detalle: `${gesto} pide ${notasPedidas.join('/')} y el solista acaba en ${gradoNota}` });
  if (gesto === 'gancho' && gradoNota === null) hallazgos.push({ clase: 'GANCHO-MUDO', pista: 'lead', detalle: 'el gancho final no lo toca ningún solista audible' });
  if (gesto === 'ritardando' && frenado > 0.9) hallazgos.push({ clase: 'RITARDANDO-NO-FRENA', pista: '(tempo)', detalle: `tempo ×${frenado.toFixed(2)}` });
  if (gesto === 'golpe' && frenado < 0.97) hallazgos.push({ clase: 'GOLPE-FRENA', pista: '(tempo)', detalle: `tempo ×${frenado.toFixed(2)}` });
  return hallazgos;
}

module.exports = {
  nombre: 'final',
  pregunta: '¿la canción acaba con el gesto que eligió (acorde, última nota, tempo)?',
  medir,
  leer,
  autoprueba() {
    // Do mayor, 16 compases y vuelta a la intro. Defecto sembrado: un «pregunta:V» que acaba en I con el
    // solista en la tónica, y un «ritardando» que no frena. Limpio: cadencia que cierra en I/tónica y frena.
    const grabacion = (gesto, raiz, alturaFinal, bpmFinal) => ({
      porCompas: Array.from({ length: 17 }, (unused, compas) => ({
        fase: compas === 16 ? 'intro' : 'groove', bpm: compas === 15 ? bpmFinal : 120, gestoDeFinal: gesto,
        armonia: { clases: [0, 2, 4, 5, 7, 9, 11], raizAcorde: raiz }, raices: { bass: raiz },
        pistas: { lead: { notas: 1, volumen: 0.8 } }, notas: { lead: [[0, compas === 15 ? alturaFinal : 64, 4, 90]] },
      })),
    });
    const limpia = leer(grabacion('ritardando', 0, 72, 104)).filter((h) => !h.informativo);
    const rota = leer(grabacion('pregunta:V', 0, 72, 120)).filter((h) => !h.informativo).map((h) => h.clase);
    const noFrena = leer(grabacion('ritardando', 0, 72, 120)).filter((h) => !h.informativo).map((h) => h.clase);
    const ok = !limpia.length && rota.includes('FINAL-ACORDE-AJENO') && rota.includes('FINAL-NOTA-AJENA') && noFrena.includes('RITARDANDO-NO-FRENA');
    return { ok, detalle: `ritardando sano → ${limpia.length ? 'acusa' : 'limpia'} · pregunta:V en I → ${rota.join(',') || 'limpia'} · rit que no frena → ${noFrena.join(',') || 'limpia'}` };
  },
};
