/**
 * LECTOR "afinación" — ¿lo que se escribe cae en la tonalidad que rige ese compás? (2026-09-22)
 * ================================================================================================
 * Sucesor de scripts/eval/melodic-tuning-audit.js, con sus mismos umbrales y su misma métrica
 * de veredicto: el CHOQUE — nota a semitono (b9) de la raíz del acorde del compás Y fuera de la
 * escala. Solo eso es "objetivamente mal": la 7ª mayor del maj7 de jazz (rel 11) y la b2 del frigio
 * (rel 1 pero en escala) son idioma, no error. El % fuera de escala se da como contexto, no acusa:
 * confunde la mezcla modal legítima con desafinar.
 *
 * Lo que mejora sobre la sonda vieja: la referencia se graba COMPÁS A COMPÁS en el arnés (raíz,
 * grados de juicio y raíz del acorde), no con una línea de tiempo de 250 ms que había que casar con
 * el `modifiedAt` de cada clip. Y la vara de grados es la del panel del directo
 * (gradosParaJuzgarAfinacion): arnés y panel miden igual.
 *
 * CAVEAT heredado: arabic/indian usan maqam con microtonos que el MIDI entero no ve.
 * LÍMITE (2026-09-22, CORREGIDO con el arnés v13, que graba la raíz de cada clip): la raíz era la del
 * compositor de BANDA (getBandChordOffsetForBar). Los géneros con progresión propia no la siguen: en flamenco (alegrías) las cuerdas sostenían el
 * Fa de la cadencia andaluza y salían DESAFINADO, pero con la guitarra y el bajo rozaban 0 compases
 * (lector `roce`): las tres voces iban juntas y la referencia era la equivocada. Ante un DESAFINADO,
 * mirar `roce` antes de tocar nada: si no roza con nadie, sospechar de la referencia.
 */
'use strict';

const CHOQUE_DESAFINADO = 0.08;
const CHOQUE_ROZA = 0.035;
const NOTAS_MINIMAS = 32;   // con menos, dos notas de paso deciden el veredicto

function medir(grabacion) {
  const porPista = {};
  const filas = grabacion.porCompas || [];
  for (const [indiceFila, fila] of filas.entries()) {
    const armonia = fila.armonia;
    if (!armonia || !Array.isArray(armonia.clases)) continue;
    const escala = new Set(armonia.clases);
    // Con duraciones (arnés v10+) se distingue la nota DE PASO: un paso de largo y resuelta por
    // semitono a una nota de la escala es una bordadura, la disonancia "bonita y cuidada" (la b2 de
    // una semicorchea en el bajo de hardcore, primera pasada por el catálogo del 09-22). Sin
    // duraciones se cuenta todo, como la sonda vieja.
    const notasPorPista = fila.notas || Object.fromEntries(Object.entries(fila.celdas || {})
      .map(([pista, celda]) => [pista, String(celda).split(',').map((nota) => [Number(nota.split(':')[0]), Number(nota.split(':')[1]), null])]));
    for (const [pista, notas] of Object.entries(notasPorPista)) {
      const ficha = porPista[pista] || (porPista[pista] = { notas: 0, fueraEscala: 0, choques: 0, dePaso: 0 });
      const ordenadas = notas.slice().sort((a, b) => a[0] - b[0]);
      ordenadas.forEach(([, altura, duracion], indice) => {
        if (!Number.isFinite(altura)) return;
        const clase = ((altura % 12) + 12) % 12;
        ficha.notas += 1;
        if (escala.has(clase)) return;
        ficha.fueraEscala += 1;
        // La raíz que el CLIP cree tener (arnés v13) manda sobre la del compositor de banda, que
        // fuera de las bandas es fija: en newage marcaba Fa en los 96 compases de una progresión
        // Fa–Lam–Rem–Si♭ y la vara no veía al lead que ignoraba el acorde.
        const raiz = Number.isFinite((fila.raices || {})[pista]) ? fila.raices[pista] : armonia.raizAcorde;
        if ((((clase - raiz) % 12) + 12) % 12 !== 1) return;
        const siguiente = ordenadas[indice + 1];
        const resuelve = siguiente && Math.abs(siguiente[1] - altura) === 1 && escala.has(((siguiente[1] % 12) + 12) % 12);
        if (duracion !== null && duracion <= 1 && resuelve) { ficha.dePaso += 1; return; }
        // LA APROXIMACIÓN AL TIEMPO FUERTE (2026-11-21, censo: dark industrial, bajo «desafinado» 9,6 %). La b2 de dos pasos
        // al final del compás que cae en la tónica del 1 siguiente —la «puñalada» del pedal oscuro de dark, el bajista que
        // entra por arriba— resuelve en el compás SIGUIENTE, y aquí solo se miraba dentro del mismo: nunca contaba como de
        // paso. Si es la última del compás, dura ≤2 pasos, acaba con él y la primera nota del siguiente en el 0 está a
        // semitono y en la escala de ESE compás, es de paso.
        const pasosDelCompas = Number(grabacion.pasosPorCompas) || 16;
        const filaSiguiente = filas[indiceFila + 1];
        if (!siguiente && duracion !== null && duracion <= 2 && filaSiguiente && filaSiguiente.armonia && Array.isArray(filaSiguiente.armonia.clases)) {
          const inicio = ordenadas[indice][0];
          const primeraDelSiguiente = ((filaSiguiente.notas || {})[pista] || []).slice().sort((a, b) => a[0] - b[0])[0];
          const acabaConElCompas = Number.isFinite(inicio) && inicio + duracion >= pasosDelCompas - 0.01;
          if (acabaConElCompas && primeraDelSiguiente && Math.round(primeraDelSiguiente[0]) === 0
              && Math.abs(primeraDelSiguiente[1] - altura) === 1
              && filaSiguiente.armonia.clases.includes(((primeraDelSiguiente[1] % 12) + 12) % 12)) { ficha.dePaso += 1; return; }
        }
        ficha.choques += 1;
      });
    }
  }
  return porPista;
}

module.exports = {
  nombre: 'afinacion',
  pregunta: '¿lo escrito cae en la tonalidad del compás?',
  medir,
  leer(grabacion) {
    const hallazgos = [];
    for (const [pista, ficha] of Object.entries(medir(grabacion))) {
      if (ficha.notas < NOTAS_MINIMAS) continue;
      const proporcionChoques = ficha.choques / ficha.notas;
      if (proporcionChoques <= CHOQUE_ROZA) continue;
      hallazgos.push({
        clase: proporcionChoques > CHOQUE_DESAFINADO ? 'DESAFINADO' : 'ROZA', pista,
        detalle: `${(proporcionChoques * 100).toFixed(1)} % de choques de semitono contra el acorde`
          + ` (${ficha.choques}/${ficha.notas}); fuera de escala ${(100 * ficha.fueraEscala / ficha.notas).toFixed(1)} %`
          + (ficha.dePaso ? `; ${ficha.dePaso} de paso no cuentan` : ''),
      });
    }
    return hallazgos;
  },
  // Control de la propia vara: una pista afinada y la misma subida un semitono sobre La menor
  // (raíz 9). La afinada no puede acusarse y la subida tiene que salir DESAFINADO.
  autoprueba() {
    const laMenor = { clases: [9, 11, 0, 2, 4, 5, 7], raizAcorde: 9 };
    const celdaAfinada = '0:57,4:60,8:64,12:57';
    const celdaSubida = '0:58,4:61,8:65,12:58';
    // Bordadura: La–Si♭(1 paso)–La repetida; el Si♭ es b9 de la raíz, pero de paso.
    const bordadura = [[0, 57, 2, 90], [2, 58, 1, 80], [3, 57, 3, 90], [8, 60, 4, 90]];
    const grabacion = { porCompas: Array.from({ length: 16 }, () => ({
      armonia: laMenor, celdas: { lead: celdaAfinada, synth: celdaSubida },
      notas: { lead: celdaAfinada.split(',').map((nota) => [Number(nota.split(':')[0]), Number(nota.split(':')[1]), 4, 90]),
        synth: celdaSubida.split(',').map((nota) => [Number(nota.split(':')[0]), Number(nota.split(':')[1]), 4, 90]), bass: bordadura },
    })) };
    const clases = Object.fromEntries(module.exports.leer(grabacion).map((hallazgo) => [hallazgo.pista, hallazgo.clase]));
    const ok = !clases.lead && !clases.bass && clases.synth === 'DESAFINADO';
    return { ok, detalle: `afinada → ${clases.lead || 'limpia'} · subida un semitono → ${clases.synth || 'limpia'} · bordadura de paso → ${clases.bass || 'limpia'}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} afinacion: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}
