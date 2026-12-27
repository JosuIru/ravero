/**
 * LECTOR "contratiempo-de-club" — ¿los stabs y acordes de club caen en las «y» y empujan al compás siguiente? (2026-11-03)
 * ================================================================================================
 * PLAN-DIEZ F5.3 («house/techno a contratiempo de verdad: stabs en las "y", anticipos; filtro que viaja 16-32
 * compases»). `fraseo` dice si una pista es RÍGIDA, pero no DÓNDE caen sus golpes: un stab puede salir no rígido
 * y seguir clavado en el tiempo. Esto mira las pistas de acorde de club (synth_stab, chords) compás a compás:
 *   reparto    de los ataques (las notas de un acorde a la vez cuentan una): en el tiempo (pasos 0/4/8/12), en la
 *              «y» (2/6/10/14) y en las semicorcheas (impares);
 *   empuje     ataques en los dos últimos pasos del compás (14, 15): el golpe que tira hacia la barra;
 *   anticipo   de esos, los que ya llevan el ACORDE DEL COMPÁS SIGUIENTE (sus clases de altura son las del primer
 *              ataque del compás que viene y no las del primero del suyo): el empujón del piano de garage.
 * Y el filtro del bus de música: cuántos compases dura el viaje más largo dentro de una sección que no es break
 * (`grabacion.viajesDelFiltro`, que apunta section-filter-sweep.js) — el plan pide 16-32.
 * Marcas: EN_EL_TIEMPO (más de la mitad de los ataques en el tiempo, con ≥ 32 ataques); CLUB_EN_LA_REJILLA, el
 * resumen por pista para leerlo; FILTRO_QUE_VIAJA, el resumen del filtro.
 *   npm run censo -- --lectores=contratiempo-de-club,fraseo --genres=house,deephouse,techhouse,techno,minimal --canciones=3
 */
'use strict';

const PASOS = 16;
const ES_ACORDE_DE_CLUB = /^(synth_stab|chords|stab)$/;
const ATAQUES_MINIMOS = 32;
const EN_EL_TIEMPO_ALARMA = 0.5;

function claseDeAltura(altura) { return ((Math.round(altura) % 12) + 12) % 12; }

function medirPista(porCompas, pista) {
  // compás → paso → clases de altura del ataque
  const ataquesPorCompas = new Map();
  porCompas.forEach((fila, compas) => {
    const notas = (fila.notas || {})[pista];
    if (!notas || !notas.length) return;
    const porPaso = new Map();
    for (const [paso, altura] of notas) {
      const clases = porPaso.get(paso) || porPaso.set(paso, new Set()).get(paso);
      clases.add(claseDeAltura(altura));
    }
    ataquesPorCompas.set(compas, porPaso);
  });
  let total = 0; let enTiempo = 0; let enY = 0; let enSemicorchea = 0; let empujes = 0; let anticipos = 0;
  const firma = (clases) => [...clases].sort((a, b) => a - b).join('.');
  const primerAtaque = (porPaso) => porPaso.get(Math.min(...porPaso.keys()));
  for (const [compas, porPaso] of ataquesPorCompas) {
    for (const [paso, clases] of porPaso) {
      const posicion = ((paso % PASOS) + PASOS) % PASOS;
      total += 1;
      if (posicion % 4 === 0) enTiempo += 1;
      else if (posicion % 4 === 2) enY += 1;
      else enSemicorchea += 1;
      if (posicion >= PASOS - 2) {
        empujes += 1;
        const siguiente = ataquesPorCompas.get(compas + 1);
        if (siguiente && siguiente.size) {
          const delSiguiente = firma(primerAtaque(siguiente));
          if (firma(clases) === delSiguiente && firma(primerAtaque(porPaso)) !== delSiguiente) anticipos += 1;
        }
      }
    }
  }
  return { total, enTiempo: total ? enTiempo / total : 0, enY: total ? enY / total : 0, enSemicorchea: total ? enSemicorchea / total : 0,
    empuje: total ? empujes / total : 0, anticipo: total ? anticipos / total : 0, anticipos };
}

// El viaje más largo del filtro dentro de una sección que no es break, en compases. Un viaje es una rampa que cierra
// seguida de la que vuelve a abrir desde donde acabó la primera (el arco entero), o una rampa suelta.
function medirFiltro(grabacion) {
  const viajes = Array.isArray(grabacion.viajesDelFiltro) ? grabacion.viajesDelFiltro : null;
  if (!viajes) return null;
  const dentro = viajes.filter((viaje) => !/^(break|breakdown|bridge)$/.test(String(viaje.fase || '')))
    .slice().sort((uno, otro) => uno.bar - otro.bar);
  let masLargo = 0;
  for (let indice = 0; indice < dentro.length; indice += 1) {
    const rampa = dentro[indice];
    const siguiente = dentro[indice + 1];
    let largo = Number(rampa.compases) || 0;
    const encadena = siguiente && siguiente.hz > rampa.hz && Math.abs(siguiente.bar - (rampa.bar + Math.max(1, Math.round(largo)))) <= 1;
    if (encadena) largo += Number(siguiente.compases) || 0;
    masLargo = Math.max(masLargo, largo);
  }
  return { viajes: viajes.length, dentroDeSeccion: dentro.length, masLargo: Math.round(masLargo) };
}

function medir(grabacion) {
  const filas = grabacion.porCompas || [];
  const pistas = new Set();
  for (const fila of filas) for (const pista of Object.keys(fila.notas || {})) if (ES_ACORDE_DE_CLUB.test(pista)) pistas.add(pista);
  const porPista = {};
  for (const pista of pistas) porPista[pista] = medirPista(filas, pista);
  return { porPista, filtro: medirFiltro(grabacion) };
}

const porciento = (valor) => `${Math.round(valor * 100)} %`;

module.exports = {
  nombre: 'contratiempo-de-club',
  pregunta: '¿los stabs y acordes de club caen en las «y» y empujan al compás siguiente, y el filtro viaja 16-32 compases?',
  medir,
  leer(grabacion) {
    const { porPista, filtro } = medir(grabacion);
    const hallazgos = [];
    for (const [pista, medida] of Object.entries(porPista)) {
      if (medida.total < ATAQUES_MINIMOS) continue;
      const detalle = `${medida.total} ataques: tiempo ${porciento(medida.enTiempo)} · «y» ${porciento(medida.enY)} · semicorchea ${porciento(medida.enSemicorchea)}`
        + ` · empuje (14-15) ${porciento(medida.empuje)} · anticipo armónico ${porciento(medida.anticipo)} (${medida.anticipos})`;
      hallazgos.push({ clase: 'CLUB_EN_LA_REJILLA', pista, detalle });
      if (medida.enTiempo > EN_EL_TIEMPO_ALARMA) hallazgos.push({ clase: 'EN_EL_TIEMPO', pista, detalle });
    }
    if (filtro) hallazgos.push({ clase: 'FILTRO_QUE_VIAJA', pista: 'bus', detalle: `${filtro.viajes} rampas, ${filtro.dentroDeSeccion} fuera del break; la más larga fuera del break: ${filtro.masLargo} compases` });
    return hallazgos;
  },
  autoprueba() {
    const grabacionCon = (notasDelCompas) => ({ porCompas: Array.from({ length: 16 }, (sinUso, compas) => ({ notas: { synth_stab: notasDelCompas(compas) } })) });
    const acorde = (raiz, paso) => [[paso, raiz, 1, 90], [paso, raiz + 4, 1, 90], [paso, raiz + 7, 1, 90]];
    const clavado = grabacionCon((compas) => [0, 4, 8, 12].flatMap((paso) => acorde(60 + (compas % 2) * 5, paso)));
    const aContratiempo = grabacionCon((compas) => [2, 6, 10].flatMap((paso) => acorde(60 + (compas % 2) * 5, paso))
      .concat(acorde(60 + ((compas + 1) % 2) * 5, 14)));
    const clasesClavado = module.exports.leer(clavado).map((hallazgo) => hallazgo.clase);
    const medidaContratiempo = medir(aContratiempo).porPista.synth_stab;
    const ok = clasesClavado.includes('EN_EL_TIEMPO') && !module.exports.leer(aContratiempo).some((hallazgo) => hallazgo.clase === 'EN_EL_TIEMPO')
      && medidaContratiempo.anticipo > 0.2 && medir(clavado).porPista.synth_stab.anticipo === 0;
    return { ok, detalle: `negras clavadas → ${clasesClavado.join('+')} · «y» con el acorde siguiente en el 14 → anticipo ${porciento(medidaContratiempo.anticipo)}` };
  },
};
