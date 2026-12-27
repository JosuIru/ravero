/**
 * GOBERNADOR DE LOUDNESS DE TRANSICIÓN — el fader del DJ en la frontera de género.
 *
 * El maratón de radio (2026-08-04) midió 17 escalones de sonoridad entre géneros
 * contiguos de 6 a 14 dB: ambient −30.4 → industrial −16.1 (+14.3 dB de golpe),
 * dubstep −11.8 → lofi −24.1. Los extremos POR GÉNERO son legítimos (ambient DEBE ser
 * tenue) — el problema es de SECUENCIA: una radio real no salta 14 dB entre canciones,
 * el DJ compensa con el fader y lo va soltando. El lazo del medidor
 * (meter-loudness-control.js) no puede con esto: corrige ×0.95/compás con trim
 * acotado — reacciona tarde y poco ante un escalón grande.
 *
 * Mecánica (feed-forward, como el trim de fusión):
 *   - Tabla de RMS TÍPICO por género MEDIDA (maratón 08-04, tubería real de
 *     render-ahead). No es una promesa: es lo que cada género dio en la ventana.
 *   - Al detectar cambio de género, préstamo = la MITAD del salto, con tope:
 *     entrante más fuerte → se le baja hasta 6 dB; entrante más flojo → se le sube
 *     hasta 3 dB (subir de más empuja los buses contra el máster; el tope pequeño
 *     mantiene el carácter tenue del género que lo quiere).
 *   - El préstamo se DESHACE linealmente en ~12 compases: la canción entrante llega
 *     a su nivel propio — solo cambia el punto de partida del fader, nunca la mezcla
 *     interna ni el carácter del género (la lección del molde: cambiar CUÁNTO, no QUIÉN).
 *   - Doble reloj de deshecho: compases (playbackStepCounter) Y pared (60 s) — el que
 *     avance primero libera. La pared cubre el gotcha de los relojes que la radio no
 *     avanza (dos-relojes-escritura-vs-reproduccion): un préstamo atascado sería peor
 *     que el escalón que cura.
 *
 * Consumidor: update-bus-pregains.js multiplica transitionLoudnessTrim() junto al
 * resto de trims (medidor × fusión × presencia × saturación).
 *        window.TRANSITION_LOAN_BARS (def 12); TRANSITION_LOAN_MAX_DB (def 6).
 *
 * DERIVA: la tabla retrata la mezcla del 08-04; tras un cambio gordo de mastering
 * conviene regenerarla del maratón (un valor rancio solo des-calibra un préstamo que
 * ya va a la mitad, acotado y en extinción — degradación suave, no rotura).
 */
(function () {
  'use strict';

  // RMS dBFS por género — REGENERADA 2026-08-06 (maratón 65 géneros post ley-POST del
  // volumen; los 5 quietos con makeup nuevo vienen de la medida asentada de 180 s).
  const RMS_TIPICO_DB = {
    acid: -18.3, afrobeats: -21.8, ambient: -27.7, arabic: -19, asiandub: -23, balkan: -22.4,
    balkanbeats: -29.1, blues: -24.2, bossanova: -23.4, breakbeat: -15.1, acustico: -27.1, celtic: -25.3,
    chillout: -30.3, cinematic: -29.7, classical: -28.6, dark: -18.3, deephouse: -25.4, drill: -17.4,
    drumandbass: -13.6, dubstep: -13.8, edm: -21.2, flamenco: -25.2, funk: -18.8, funkrock: -18.7,
    gabber: -13.9, goa: -15.4, grunge: -21.8, gypsyswing: -24.4, hardcore: -13.6, hardrock: -19.5,
    hardtechno: -13.1, hiphop: -24.5, house: -19.8, indian: -29, industrial: -16.5, ingravidez: -25.7,
    jazz: -28.4, jungle: -21.1, latin: -21, lofi: -20.9, medieval: -26, metal: -18.9,
    minimal: -23.4, nativeamerican: -27.6, newage: -30.7, orchestral: -28.5, palimpsesto: -30.6, pop: -25,
    psytrance: -17, punk: -17.5, raggamuffin: -17.5, reggae: -24.3, reggaeton: -25.3, rock: -16.5,
    salsa: -21.1, ska: -21.4, soul: -21.5, synthwave: -21, techhouse: -21.3, techno: -17.7,
    trance: -22.3, trap: -20.7, world: -24.5,
  };

  // Escalones menores que esto son variación normal entre canciones, no salto de fader.
  const UMBRAL_DB = 4;

  let generoVisto = '';
  let prestamoDb = 0;
  let compasInicio = 0;
  let paredInicioMs = 0;

  function compasActual() {
    const st = window.state || {};
    return Math.floor(Math.max(0, Number(st.playbackStepCounter) || 0) / (window.STEPS || 16));
  }

  /**
   * Multiplicador de ganancia [lineal] para los buses en este instante.
   * Detecta el cambio de género por sí mismo (autocontenido: vale para el cambio
   * manual, la rotación de radio y el subsistema, sin cablear cada máquina).
   */
  let dbVigente = 0;        // dB de préstamo que se está aplicando AHORA (para rampar)
  let dbAlEntrar = 0;       // desde dónde arrancó la rampa del préstamo actual
  let entradaInicioMs = 0;

  function transitionLoudnessTrim() {
    const st = window.state || {};
    if (!st.autoComposerEnabled) return 1;
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    if (!genero) return 1;
    if (genero !== generoVisto) {
      const rmsSaliente = RMS_TIPICO_DB[generoVisto];
      const rmsEntrante = RMS_TIPICO_DB[genero];
      generoVisto = genero;
      prestamoDb = 0;
      if (Number.isFinite(rmsSaliente) && Number.isFinite(rmsEntrante)) {
        // PROBADO Y DESCARTADO 2026-08-08: medir el nivel REAL del saliente en vez de
        // fiarse de la tabla (que solo acierta en media, ±4 dB entre canciones). Suena
        // sensato y empeora: el medidor se lee en el INSTANTE del cambio, que casi
        // siempre cae en un valle o en pleno crossfade, así que el gobernador concluye
        // que el saliente iba flojísimo y presta el MÁXIMO. Medido en ambient→dark: el
        // préstamo pasaba de 4,7 a 5,5 dB, justo al revés de lo buscado. Para hacerlo
        // bien haría falta una media móvil de varios segundos ANTES del corte, no una
        // lectura puntual — y aun así el entrante seguiría siendo una estimación.
        const saltoDb = rmsEntrante - rmsSaliente; // >0 = el entrante viene más fuerte
        const topeBajada = Number.isFinite(Number(window.TRANSITION_LOAN_MAX_DB))
          ? Math.abs(Number(window.TRANSITION_LOAN_MAX_DB)) : 6;
        if (saltoDb > UMBRAL_DB) {
          prestamoDb = -Math.min(saltoDb * 0.5, topeBajada);
        } else if (saltoDb < -UMBRAL_DB) {
          // Subir al flojo empuja los buses contra el máster: tope corto a propósito.
          prestamoDb = Math.min(-saltoDb * 0.5, 3);
        }
        compasInicio = compasActual();
        paredInicioMs = Date.now();
        // RAMPA DE ENTRADA (2026-08-08, oído: "el volumen a veces está muy bajo y se
        // sube de golpe de repente"). El préstamo se DESVANECÍA suave pero ENTRABA de
        // golpe: medido con la sonda de la curva, un ambient→dark metía −4,7 dB en
        // 250 ms. Y en rotación es peor, porque el préstamo nuevo pisa al viejo sin
        // pasar por cero: de dark (−4,7 en curso) a lofi (+3) son +7,7 dB instantáneos.
        // Se guarda de dónde venía el trim para interpolar hasta el objetivo en vez de
        // saltar. Es la misma idea que ya tenía la salida, aplicada a la entrada.
        dbAlEntrar = dbVigente;
        entradaInicioMs = Date.now();
      }
    }
    if (!prestamoDb && !dbAlEntrar) { dbVigente = 0; return 1; }
    const duracionCompases = Math.max(2, Number(window.TRANSITION_LOAN_BARS) || 12);
    const progresoCompases = (compasActual() - compasInicio) / duracionCompases;
    const progresoPared = (Date.now() - paredInicioMs) / 60000;
    const progreso = Math.max(progresoCompases, progresoPared);
    if (progreso >= 1) { prestamoDb = 0; }
    // objetivo del desvanecimiento (lo de siempre)
    const dbObjetivo = prestamoDb * (1 - Math.max(0, Math.min(1, progreso)));
    // …y la rampa de ENTRADA: durante los primeros ms tras el cambio, se viaja desde
    // donde estaba el trim hasta ese objetivo. Un escalón de 5-8 dB en 250 ms se oye
    // como un bajón; repartido en ~1,2 s pasa desapercibido y el préstamo sigue
    // cumpliendo su función (matar el escalón de sonoridad entre géneros).
    const msRampa = Math.max(0, Number(window.TRANSITION_LOAN_RAMP_MS) || 1200);
    const tEntrada = Date.now() - entradaInicioMs;
    const dbAhora = (msRampa > 0 && tEntrada < msRampa)
      ? dbAlEntrar + (dbObjetivo - dbAlEntrar) * (tEntrada / msRampa)
      : dbObjetivo;
    dbVigente = dbAhora;
    if (!prestamoDb && Math.abs(dbAhora) < 0.02) { dbAlEntrar = 0; return 1; }
    return Math.pow(10, dbAhora / 20);
  }

  // Diagnóstico en vivo: __transicionLoudness() → estado del préstamo.
  window.__transicionLoudness = function () {
    return { genero: generoVisto, prestamoDb, trim: transitionLoudnessTrim() };
  };
  window.transitionLoudnessTrim = transitionLoudnessTrim;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[TransitionLoudness] cargado');
})();
