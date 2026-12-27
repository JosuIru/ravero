/**
 * GUION DE SESIÓN — el recorrido previsto de una sesión con nombre (plan de sesiones, S4, 2026-10-13).
 * ============================================================================
 * Un guion son tramos: cuántos minutos dura cada uno, entre qué géneros rota, con qué energía, qué
 * emociones y qué timón. «Nave industrial»: quince minutos de minimal tenso, cuarenta de techno duro con
 * algo de industrial, diez de ambient para salir.
 *
 * EL RELOJ ES MUSICAL, NO DE PARED. PlanDeSesion (plan-de-sesion.js) cuenta minutos de pared y está bien
 * para una noche en vivo; un guion tiene que poder VOLVER A OÍRSE igual, así que aquí los minutos se
 * cuentan sumando lo que dura cada compás compuesto (4 tiempos al tempo de ese compás). El cambio de tramo
 * cae en el mismo compás en cualquier aparato, y se aplica antes de componerlo (lo llama SemillaDeSesion).
 *
 * QUÉ HACE UN TRAMO AL EMPEZAR:
 *  - la rotación de géneros se queda dentro de su lista (pick-next-genre consulta `poolActivo`);
 *  - si el género que suena no está en la lista, pide uno de ella para la próxima frase (transición suave);
 *  - pone su energía, sus emociones y sus ejes del timón, si los trae.
 * Con `fin: true` en el último tramo, al acabarlo se para el transporte (un final, no un corte).
 *
 * El oyente sigue mandando: lo que mueva por encima del guion vale hasta el tramo siguiente.
 *
 * Namespace único: window.GuionDeSesion = { empezar, parar, estado, poolActivo, antesDelCompas }.
 * Knob: window.GUION_DE_SESION = false.
 */
(function () {
  'use strict';

  let guion = null;   // { tramos, minutosTranscurridos, tramoActual, terminado }

  function normalizarTramos(tramos) {
    return (Array.isArray(tramos) ? tramos : [])
      .map((tramo) => ({
        minutos: Math.max(1, Math.min(240, Number(tramo.minutos) || 10)),
        generos: Array.isArray(tramo.generos) ? tramo.generos.map((genero) => String(genero).toLowerCase()).filter(Boolean) : [],
        energia: Number.isFinite(Number(tramo.energia)) ? Math.max(0, Math.min(1, Number(tramo.energia))) : null,
        emociones: Array.isArray(tramo.emociones) ? tramo.emociones.slice() : null,
        timon: tramo.timon && typeof tramo.timon === 'object' ? tramo.timon : null,
        mezcla: tramo.mezcla && tramo.mezcla.con ? { con: String(tramo.mezcla.con), alma: Math.max(0, Math.min(1, Number(tramo.mezcla.alma) || 0.3)) } : null,
        nombre: String(tramo.nombre || ''),
        fin: tramo.fin === true,
      }))
      .filter((tramo) => tramo.generos.length);
  }

  function empezar(tramos) {
    const normalizados = normalizarTramos(tramos);
    if (!normalizados.length || window.GUION_DE_SESION === false) { guion = null; return null; }
    guion = { tramos: normalizados, minutosTranscurridos: 0, tramoActual: -1, terminado: false };
    // El primer tramo se aplica ya: la primera canción ya es del guion.
    entrarEnTramo(0);
    return estado();
  }

  function parar() { guion = null; }

  function tramoParaMinuto(minuto) {
    let acumulado = 0;
    for (let indice = 0; indice < guion.tramos.length; indice += 1) {
      acumulado += guion.tramos[indice].minutos;
      if (minuto < acumulado) return indice;
    }
    return guion.tramos.length;   // pasado el último
  }

  function entrarEnTramo(indice) {
    const tramo = guion.tramos[indice];
    guion.tramoActual = indice;
    const estadoDelMotor = window.state;
    if (!tramo || !estadoDelMotor) return;
    try {
      if (tramo.energia !== null && window.Timon) window.Timon.aplicarFoto({ energia: tramo.energia });
      if (tramo.emociones) {
        estadoDelMotor.autoComposerSessionEmotions = tramo.emociones.slice();
        document.querySelectorAll('#autoDjEmotionChips input[type=checkbox]').forEach((casilla) => { casilla.checked = tramo.emociones.includes(casilla.value); });
      }
      if (tramo.timon && window.Timon) window.Timon.aplicarFoto(tramo.timon);
      window.SegundoGenero.fijar(estadoDelMotor, tramo.mezcla ? tramo.mezcla.con : 'none');
      estadoDelMotor.autoComposerGenreBlend = tramo.mezcla ? tramo.mezcla.alma : 0;
      if (typeof window.applyBlendedGenreSettings === 'function') window.applyBlendedGenreSettings();
      // El guion manda la rotación: sin el género fijado a mano, para que rote dentro de la lista.
      estadoDelMotor.autoComposerGenreManualLock = false;
      const generoQueSuena = String(estadoDelMotor.autoComposerGenre || '').toLowerCase();
      if (!tramo.generos.includes(generoQueSuena)) {
        window.SemillaDeSesion?.sembrarPara?.('tramo', indice);   // el mismo tramo pide el mismo género en cualquier aparato
        const siguiente = tramo.generos[Math.floor(Math.random() * tramo.generos.length)];
        estadoDelMotor.autoComposerPendingGenre = siguiente;
        estadoDelMotor.autoComposerPendingGenreManual = false;
      }
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'GuionDeSesion.entrarEnTramo');
    }
    document.dispatchEvent(new CustomEvent('ravero:guion', { detail: estado() }));
  }

  /** Antes de componer cada compás: suma su duración y cambia de tramo cuando toca. */
  function antesDelCompas() {
    if (!guion || guion.terminado || window.GUION_DE_SESION === false) return;
    const tempo = Number((window.state || {}).bpm) || 120;
    guion.minutosTranscurridos += 4 / tempo;   // un compás de 4 tiempos, en minutos
    const indice = tramoParaMinuto(guion.minutosTranscurridos);
    if (indice === guion.tramoActual) return;
    if (indice >= guion.tramos.length) {
      guion.terminado = true;
      const ultimo = guion.tramos[guion.tramos.length - 1];
      if (ultimo && ultimo.fin && window.state && window.state.playing && typeof window.togglePlay === 'function') {
        try { window.togglePlay(); } catch (error) { window.RedDeFallos?.avisar(error, 'GuionDeSesion: final'); }
      }
      return;
    }
    entrarEnTramo(indice);
  }

  /** Géneros del tramo en curso (para la rotación), o null sin guion. */
  function poolActivo() {
    if (!guion || guion.terminado || window.GUION_DE_SESION === false) return null;
    const tramo = guion.tramos[guion.tramoActual];
    return tramo ? tramo.generos.slice() : null;
  }

  function estado() {
    if (!guion) return null;
    const tramo = guion.tramos[guion.tramoActual] || null;
    const total = guion.tramos.reduce((suma, otro) => suma + otro.minutos, 0);
    return {
      tramo: guion.tramoActual, nombreDelTramo: tramo ? tramo.nombre : '', tramos: guion.tramos.length,
      minuto: +guion.minutosTranscurridos.toFixed(1), total, terminado: guion.terminado,
      generos: tramo ? tramo.generos.slice() : [],
    };
  }

  window.GuionDeSesion = { empezar, parar, estado, poolActivo, antesDelCompas, normalizarTramos };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[GuionDeSesion] cargado');
})();
