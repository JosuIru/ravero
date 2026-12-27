/**
 * MANDO MÓVIL — LA FORMA DE LA CANCIÓN (2026-10-23, el «mapa de la canción»)
 * ==========================================================================
 * Ravero sabe de antemano la forma entera (PlanDeCancion: intro, groove, build, pico, break, final,
 * outro, con sus compases y su energía); al móvil solo le llegaba el nombre de la sección que suena.
 * Esto le cuenta la forma (`{tipo:"forma", secciones:[{clave, compases, energia}], actual,
 * compasEnLaActual, compasDeRavero}`) cuando cambia —otra canción, un salto, otra sección—, y el móvil
 * la pinta como una tira que avanza con su reloj de compás.
 *
 * Y el móvil puede SALTAR a una sección que viene (`{tipo:"salta-seccion", indice, clave}`): es el
 * mismo truco que el drop (PlanDeCancion.empujar('salta')), en la próxima frontera de frase y con su
 * redoble. Solo hacia delante. Contesta con un acuse a quien lo pidió.
 *
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  let firmaEnviada = '';

  function puente() {
    return window.MandoMovil;
  }

  function compasDeRavero() {
    const st = window.state || {};
    const paso = Number(st.playbackStepCounter);
    if (typeof window.getBarBeatPosition !== 'function' || !Number.isFinite(paso)) return 0;
    try {
      return window.getBarBeatPosition(paso).bar || 0;
    } catch (_e) {
      return 0;
    }
  }

  /** La forma de ahora, o null si no hay plan (apagado, parado sin canción). */
  function leerForma() {
    const plan = window.PlanDeCancion;
    const actual = plan && typeof plan.actual === 'function' ? plan.actual() : null;
    if (!actual || !Array.isArray(actual.segmentos) || !actual.segmentos.length) return null;
    const bar = typeof plan.barActual === 'function' ? plan.barActual() : 0;
    const segmentos = actual.segmentos;
    let indice = segmentos.findIndex((segmento) => bar >= segmento.desde && bar <= segmento.hasta);
    if (indice < 0) indice = bar < segmentos[0].desde ? 0 : segmentos.length - 1;
    return {
      v: 1,
      tipo: 'forma',
      cancion: actual.cancion,
      secciones: segmentos.map((segmento) => ({
        clave: segmento.key,
        compases: segmento.hasta - segmento.desde + 1,
        energia: Number.isFinite(segmento.energia) ? Math.round(segmento.energia * 100) / 100 : null,
      })),
      actual: indice,
      compasEnLaActual: Math.max(0, bar - segmentos[indice].desde),
      compasDeRavero: compasDeRavero(),
    };
  }

  // Dentro de una sección el móvil cuenta solo; la forma se repite al cambiar de sección y cada
  // COMPASES_ENTRE_REPASOS, para corregir la deriva (y un reloj de Ravero que vuelve a empezar con el
  // bucle del arreglo, que dejaba el cursor quieto hasta la sección siguiente).
  const COMPASES_ENTRE_REPASOS = 8;
  function firmaDe(forma) {
    return forma
      ? forma.cancion + '|' + forma.actual + '|' + Math.floor(forma.compasDeRavero / COMPASES_ENTRE_REPASOS) + '|' + forma.secciones.map((seccion) => seccion.clave + seccion.compases).join(',')
      : 'sin';
  }

  function enviarSiCambio(aunqueNoCambie) {
    const p = puente();
    if (!p || typeof p.enviar !== 'function') return;
    let forma = null;
    try {
      forma = leerForma();
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'la forma de la canción para el mando');
      return;
    }
    const firma = firmaDe(forma);
    if (firma === firmaEnviada && !aunqueNoCambie) return;
    firmaEnviada = firma;
    p.enviar(forma || { v: 1, tipo: 'forma', secciones: [], actual: -1 });
  }

  function recibirSalto(dato) {
    const p = puente();
    const plan = window.PlanDeCancion;
    let resultado = null;
    try {
      // Otra canción desde que el móvil miró el mapa: el índice ya no es aquel tramo.
      const actual = plan && typeof plan.actual === 'function' ? plan.actual() : null;
      if (actual && Number.isFinite(dato.cancion) && dato.cancion !== actual.cancion) resultado = { sinEfecto: 'la canción ha cambiado' };
      else resultado = plan && typeof plan.empujar === 'function' ? plan.empujar('salta', { indice: dato.indice, clave: typeof dato.clave === 'string' ? dato.clave : null }) : null;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'un salto de sección del mando');
    }
    const aceptada = Boolean(resultado && !resultado.sinEfecto);
    p?.enviar?.({ v: 1, tipo: 'acuse', accion: 'salta-seccion', aceptada: aceptada, motivo: aceptada ? null : (resultado && resultado.sinEfecto) || 'sin-plan', para: dato.origen && dato.origen.id });
    if (aceptada) enviarSiCambio(true);   // el móvil ve ya la forma recortada
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones['salta-seccion'] = { recibir: recibirSalto, soltar: () => {} };
    p.extensiones['pide-forma'] = { recibir: () => enviarSiCambio(true), soltar: () => {} };
    p.forma = { enviarSiCambio: enviarSiCambio };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
