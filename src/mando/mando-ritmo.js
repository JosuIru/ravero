/**
 * MANDO MÓVIL — A TEMPO: PICADO Y BOMBEO (2026-10-06)
 * ====================================================
 * Los dos únicos efectos del mando que tienen RITMO. Salieron de mando-desvio.js el mismo día
 * (el guardián de tamaño lo paró): allí se monta una fuente por efecto y parámetro y en cada
 * vuelta se le pasa a `MandoDesvio.ritmo.programar`; aquí se decide qué curva y cuándo.
 */
(function () {
  'use strict';

  // Los dos únicos efectos del mando que tienen RITMO. No siguen a la ruleta con una rampa: cada
  // fotograma se programan por adelantado (ANTICIPO_DEL_RITMO_S) curvas de un periodo, cosidas a la
  // rejilla del motor (`state.nextNoteTime` + `playbackStepCounter`), sobre una fuente propia que
  // SUMA, como todo aquí. Lo que mide la ruleta es la PROFUNDIDAD; su sentido, la figura.
  //   - PICADO, el «trance gate» de un DJ: corta la música y la batería a la mitad de cada figura.
  //     Derecha, semicorcheas; izquierda, tresillos de corchea (tres por pulso: cojea, y engancha).
  //   - BOMBEO, el sidechain fingido: la música (no la batería) se hunde en cada pulso y vuelve
  //     respirando. Derecha, a negras (el four-on-the-floor); izquierda, a corcheas.
  // Sin música sonando no hay rejilla, y la fuente vuelve a cero.
  const ANTICIPO_DEL_RITMO_S = 0.15;
  const PUNTOS_POR_CURVA = 48;          // la arista de cada corte dura un tramo: ~2,5 ms a 125 BPM
  const HOLGURA_ENTRE_CURVAS_S = 0.0005; // dos curvas no pueden tocarse
  const PICADO_ABIERTO = 0.5;           // qué parte de la figura suena
  const BOMBEO_HONDO = 0.85;            // a tope la música baja al 15 % en el golpe
  const BOMBEO_VUELTA = 0.22;           // constante de la vuelta, en fracción de la figura

  function curvaDelPicado(profundidad, base) {
    const curva = new Float32Array(PUNTOS_POR_CURVA);
    const ultimo = PUNTOS_POR_CURVA - 1;
    // El último punto vuelve a 0: la curva siguiente empieza sonando y no hay escalón entre las dos.
    for (let indice = 0; indice < ultimo; indice += 1) curva[indice] = indice / ultimo < PICADO_ABIERTO ? 0 : -base * profundidad;
    return curva;
  }
  function curvaDelBombeo(profundidad, base) {
    const curva = new Float32Array(PUNTOS_POR_CURVA);
    const hondo = -base * profundidad * BOMBEO_HONDO;
    const cola = (indice) => hondo * Math.exp(-((indice - 1) / (PUNTOS_POR_CURVA - 2)) / BOMBEO_VUELTA);
    // El primer punto es donde acabó la anterior (casi arriba); el golpe entra en un tramo.
    curva[0] = cola(PUNTOS_POR_CURVA - 1);
    for (let indice = 1; indice < PUNTOS_POR_CURVA; indice += 1) curva[indice] = cola(indice);
    return curva;
  }

  /** La rejilla de una figura: { ancla (inicio de un pulso, en tiempo de audio), periodo }, o null. */
  function rejillaDelRitmo(pasosPorFigura) {
    const estado = window.state || (typeof state !== 'undefined' ? state : null);
    if (!estado || estado.playing !== true) return null;
    const proximo = Number(estado.nextNoteTime);
    const pasoAbsoluto = Number(estado.playbackStepCounter);
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!Number.isFinite(proximo) || !Number.isFinite(pasoAbsoluto) || !(duracionPaso > 0)) return null;
    const pasosPorPulso = Math.max(1, Math.round((Number(window.timeSignatureSystem?.stepsPerBar) || 16) / (Number(window.timeSignatureSystem?.beatsPerBar) || 4)));
    const pasoEnPulso = ((pasoAbsoluto % pasosPorPulso) + pasosPorPulso) % pasosPorPulso;
    return { ancla: proximo - pasoEnPulso * duracionPaso, periodo: pasosPorFigura * duracionPaso };
  }
  const primeraFiguraDesde = (rejilla, desde) => rejilla.ancla + Math.ceil((desde - rejilla.ancla) / rejilla.periodo - 1e-6) * rejilla.periodo;

  const DONDE_APARTA = { 'ritmo:musica': 'música', 'ritmo:bateria': 'batería' };
  function apartadoEn(nombreBus) {
    const vivos = window.MandoMovil?.aparte?.vivos;
    if (!DONDE_APARTA[nombreBus] || typeof vivos !== 'function') return 0;
    return Math.min(1, vivos().filter((pedido) => pedido.donde === DONDE_APARTA[nombreBus]).reduce((hondo, pedido) => Math.max(hondo, pedido.profundidad), 0));
  }

  // Cada efecto: su curva y sus figuras a cada lado, en semicorcheas.
  const FIGURAS = {
    picado: { curva: curvaDelPicado, derecha: 1, izquierda: 4 / 3 },
    bombeo: { curva: curvaDelBombeo, derecha: 4, izquierda: 2 },
  };
  const RAMPA_DE_VUELTA_S = 0.02;
  // EL PULSO PERDIDO (12-24, medido en Ravero): al moverse el tempo la rejilla se corre unos ms, y si el pulso
  // siguiente caía justo antes del final de la curva anterior se saltaba entero (un golpe sin hundir). Si se ha
  // corrido menos que esto (en fracción de la figura), entra pegado a la anterior y acaba en su sitio.
  const CORRIMIENTO_PERDONADO = 0.15;

  /** `rejillaPropia` (12-24): quien no va con el planificador del directo —la radio— trae la suya, con su `anticipo`. */
  /**
   * EL DIAL MANDA AUNQUE HAYA MUCHO PROGRAMADO (12-24): con el anticipo largo de la radio, girar la ruleta tardaba 0,6 s
   * en oírse. Si el valor ha cambiado, se tiran las curvas que aún no han empezado y se escriben con el nuevo.
   */
  const CAMBIO_QUE_REPROGRAMA = 0.03;
  function tirarLoQueYaNoVale(fuente, valor, ahora) {
    const curvas = (fuente.__ritmoCurvas || []).filter((curva) => curva.final > ahora);
    const primera = curvas.findIndex((curva) => curva.inicio > ahora + 0.01 && Math.abs(curva.valor - valor) > CAMBIO_QUE_REPROGRAMA);
    fuente.__ritmoCurvas = primera < 0 ? curvas : curvas.slice(0, primera);
    if (primera < 0) return;
    fuente.offset.cancelScheduledValues(curvas[primera].inicio);
    fuente.__ritmoHasta = primera > 0 ? curvas[primera - 1].final : 0;
  }

  function programarRitmo(fuente, clave, valor, profundidad, base, ctx, rejillaPropia) {
    const figura = FIGURAS[clave];
    if (!figura) return;
    const ahora = Number(ctx.currentTime) || 0;
    const pasosPorFigura = valor > 0 ? figura.derecha : figura.izquierda;
    const rejilla = valor === 0 ? null : (rejillaPropia || rejillaDelRitmo)(pasosPorFigura);
    if (!rejilla) {
      if (!fuente.__ritmoHasta) return;
      // Se suelta: corta la curva en curso donde esté y vuelve a cero sin escalón.
      try {
        if (typeof fuente.offset.cancelAndHoldAtTime === 'function') fuente.offset.cancelAndHoldAtTime(ahora);
        else fuente.offset.cancelScheduledValues(ahora);
        fuente.offset.setTargetAtTime(0, ahora, RAMPA_DE_VUELTA_S);
      } catch (e) {
        fuente.offset.setTargetAtTime(0, fuente.__ritmoHasta, RAMPA_DE_VUELTA_S); // tras la última curva
      }
      fuente.__ritmoHasta = 0;
      fuente.__ritmoCurvas = [];
      return;
    }
    if (rejilla.anticipo) tirarLoQueYaNoVale(fuente, valor, ahora);
    // Cada figura se recoloca en la rejilla vigente: si el tempo cambia, la siguiente ya cae en su sitio.
    const siguienteEnLaRejilla = () => {
      const hasta = fuente.__ritmoHasta || 0;
      const vieneSeguida = hasta >= ahora && fuente.__ritmoPasos === pasosPorFigura;
      return primeraFiguraDesde(rejilla, vieneSeguida ? hasta - rejilla.periodo * CORRIMIENTO_PERDONADO : Math.max(ahora, hasta));
    };
    let enLaRejilla = siguienteEnLaRejilla();
    while (enLaRejilla < ahora + (rejilla.anticipo || ANTICIPO_DEL_RITMO_S)) {
      const inicio = Math.max(enLaRejilla, (fuente.__ritmoHasta || 0) + HOLGURA_ENTRE_CURVAS_S / 2);
      const final = enLaRejilla + rejilla.periodo - HOLGURA_ENTRE_CURVAS_S;
      try {
        fuente.offset.setValueCurveAtTime(figura.curva(profundidad, base), inicio, final - inicio);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'programar el picado o el bombeo del mando');
        break;
      }
      fuente.__ritmoHasta = final;
      if (rejilla.anticipo) fuente.__ritmoCurvas.push({ inicio, final, valor });
      fuente.__ritmoPasos = pasosPorFigura;
      enLaRejilla = siguienteEnLaRejilla();
    }
  }

  // A TEMPO PARA LOS GESTOS (13-10): el tiro de eco captura desde el siguiente PULSO y el freno suelta
  // en el siguiente UNO del compás (mando-gestos.js), como hace la subida con su drop. `state.step` es el
  // paso dentro del compás al que corresponde `nextNoteTime`: contar desde ahí cae en la rejilla.
  function pasosPorCompas() {
    return Math.max(1, Number(window.timeSignatureSystem?.stepsPerBar) || 16);
  }
  /** El primer punto de la rejilla (cada `pasos` semicorcheas, contadas desde el uno) en o después de `desde`, o null. */
  function puntoDeRejilla(desde, pasos) {
    const estado = window.state || (typeof state !== 'undefined' ? state : null);
    if (!estado || estado.playing !== true) return null;
    const proximo = Number(estado.nextNoteTime);
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!Number.isFinite(proximo) || !(duracionPaso > 0)) return null;
    const pasoEnCompas = ((Math.round(Number(estado.step) || 0) % pasosPorCompas()) + pasosPorCompas()) % pasosPorCompas();
    const indice = Math.ceil(pasoEnCompas + (desde - proximo) / duracionPaso - 1e-9);
    return proximo + (Math.ceil(indice / pasos) * pasos - pasoEnCompas) * duracionPaso;
  }
  const pasosPorPulso = () => Math.max(1, Math.round(pasosPorCompas() / (Number(window.timeSignatureSystem?.beatsPerBar) || 4)));

  function colgar() {
    if (window.MandoDesvio) {
      window.MandoDesvio.ritmo = {
        programar: programarRitmo,
        apartadoEn: apartadoEn,
        siguientePulso: (desde) => puntoDeRejilla(desde, pasosPorPulso()),
        siguienteUno: (desde) => puntoDeRejilla(desde, pasosPorCompas()),
      };
    }
  }

  // Mismo encendido que mando-desvio.js (§0), cargado DESPUÉS: su oyente salta después.
  if (new URLSearchParams(location.search).get('mando')) {
    colgar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', colgar, { once: true });
  }
})();
