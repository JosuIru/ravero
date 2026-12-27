/**
 * CORTE DE GRAVES DEL ACOMPAÑAMIENTO, POR GÉNERO (2026-10-11)
 * ============================================================================
 * Desde el 09-08 los canales de acompañamiento (pad, acordes, teclas, stab, cuerdas, órgano…)
 * llevan un paso-alto de 110 Hz y 12 dB/octava: «solo bajo y bombo por debajo de ~100 Hz»
 * (ver trigger-one-shot, CORTE DE GRAVES DEL ACOMPAÑAMIENTO). Bastaba para la fundamental
 * honda, pero no para la octava de 125 Hz (88-177 Hz), que es donde vive el GOLPE del bombo de
 * house y la parte alta del bajo.
 *
 * Medido con el monitor del motor (informe del usuario de las 15:58 + sonda de octavas en house
 * jackin, 75 s, media en potencia): en 125 Hz los acordes daban −20 dB contra −28 del bombo y −32
 * del bajo. Ocho y doce decibelios por encima de los dos dueños de esa octava, y el oído lo
 * llama «embarrado». En 63 Hz no había problema (bajo −25, bombo −40, acordes −48).
 *
 * En house el corte sube a 160 Hz con el DOBLE de pendiente (24 dB/octava, dos etapas
 * Butterworth): en 125 Hz quita ~9 dB (acordes ≈ −29, por debajo del bombo) y en 250 Hz, donde
 * está el cuerpo del rhodes y del supersaw, ~0,1 dB (medido en Chrome el 11-01, con la Q ya en dB).
 *
 * Por qué un módulo y dos etapas siempre montadas: el canal melódico se crea UNA vez por pista y
 * el AutoDJ cambia de género sin recrearlo. El corte tiene que seguir al género, así que se
 * ajusta en cada voz (seguir), y solo cuando el género cambió, con una rampa corta.
 *
 * EL BAJO DE BANDA CEDE EL SÓTANO AL SUB DE LA FUSIÓN (2026-10-11, «cuando mezclo bandas con electrónicos la
 * mezcla se podía hacer mucho mejor»). Con base de banda y alma electrónica, genre-fusion mete un sub de
 * worklet DEBAJO del bajo de banda (trigger-bass) y el bajo seguía de banda completa: dos fuentes en 40-90 Hz
 * que no se conocen, fases que se suman y se restan nota a nota = el grave sucio y blando. En una mezcla de
 * verdad cada octava tiene UN dueño: mientras el sub de la fusión suena de verdad (fuerza × respiración de la
 * sección ≥ 0,5), el bajo de banda se corta a 80 Hz con 24 dB/oct y se queda con lo suyo (la nota, el
 * ataque, los 100-400 Hz); en el break, cuando el sub descansa, se vuelve a abrir. Pista `bass` solamente.
 * Knob: window.BAJO_CEDE_AL_SUB = false.
 *
 * Knobs: window.CORTE_GRAVES_POR_GENERO = false → todos los géneros vuelven al corte de siempre
 * (110 Hz, 12 dB/oct), para el A/B a oído · window.CORTE_GRAVES_ACOMPANAMIENTO_HZ (def 110;
 * 0 = sin corte) sigue mandando en el resto. PENDIENTE OÍR.
 */
(function () {
  'use strict';

  const CORTE_POR_DEFECTO_HZ = 110;
  // Una etapa abierta del todo: un paso-alto a 10 Hz no toca nada que suene.
  const ABIERTO_HZ = 10;
  // La Q de un highpass de Web Audio va en DECIBELIOS, no lineal: 0,541 y 1,307 a secas daban una joroba de +3,8 dB
  // a 200 Hz en el corte de 160, y 125 Hz solo bajaba 4,8 dB en vez de los 9 de un Butterworth (medido en Chrome).
  const qEnDecibelios = (qLineal) => 20 * Math.log10(qLineal);
  // Butterworth de 4.º orden = dos biquads con estas Q: respuesta plana y −3 dB en la frecuencia de corte.
  const Q_DE_LA_PRIMERA_ETAPA = qEnDecibelios(0.541);
  const Q_DE_LA_SEGUNDA_ETAPA = qEnDecibelios(1.307);
  const Q_DE_UNA_ETAPA = qEnDecibelios(0.7);
  const RAMPA_S = 0.05;

  // Géneros con bajo y bombo fijos donde el acompañamiento tiene que dejarles libre la octava de 125 Hz.
  const CORTE_POR_GENERO = Object.freeze({
    house: { hz: 160, pendienteDoble: true },
    // GOA (2026-10-19, contra la pista de psy que grabó el usuario): aislado, el pad sostenido metía −16,5 dB en
    // 90-300 Hz, por encima del bombo (−20) y del bajo rodante (−26), y tapaba el hueco donde se turnan. En psy el
    // colchón vive arriba y el pulso es de bajo y bombo: corte a 200 Hz, 24 dB/oct.
    goa: { hz: 200, pendienteDoble: true },
  });

  // Donde el pad ES el grave, el acompañamiento no se corta (la misma lista de siempre).
  const GENEROS_SIN_BAJO_FIJO = /^(ambient|newage|classical|orchestral|cinematic|ingravidez|orbita|sueno|palimpsesto|medieval|chillout)$/;
  // `maquina` (2026-10-11): la secuencia del alma electrónica sobre una banda (maquina-del-alma.js); su stab de
  // techno baja hasta Do2 y sin el corte era un tercer grave encima del bajo y del sub.
  const ROL_DE_ACOMPANAMIENTO = /(pad|string|choir|chord|keys|piano|rhodes|wurli|arp|organ|hammond|pluck|stab|rhythm|atmos|textur|maquina)/;
  const NO_ES_ACOMPANAMIENTO = /(bass|sub|lead|melody|vocal)/;

  function esAcompanamiento(pista) {
    const nombre = String(pista || '').toLowerCase();
    return ROL_DE_ACOMPANAMIENTO.test(nombre) && !NO_ES_ACOMPANAMIENTO.test(nombre);
  }

  /** El corte que toca a un género: frecuencia y si va con pendiente doble. */
  function corteParaGenero(genero) {
    const nombre = String(genero || '').toLowerCase();
    if (GENEROS_SIN_BAJO_FIJO.test(nombre)) return { hz: 0, pendienteDoble: false };
    const pedido = Number(window.CORTE_GRAVES_ACOMPANAMIENTO_HZ);
    const base = Number.isFinite(pedido) ? pedido : CORTE_POR_DEFECTO_HZ;
    if (!(base > 0)) return { hz: 0, pendienteDoble: false };
    const fila = window.CORTE_GRAVES_POR_GENERO === false ? null : CORTE_POR_GENERO[nombre];
    if (!fila) return { hz: Math.min(300, base), pendienteDoble: false };
    return { hz: Math.min(300, Math.max(base, fila.hz)), pendienteDoble: fila.pendienteDoble === true };
  }

  const PISTA_DE_BAJO_DE_BANDA = /^bass$/;
  const CORTE_DEL_BAJO_BAJO_EL_SUB = { hz: 80, pendienteDoble: true };
  const SUB_QUE_SUENA_DE_VERDAD = 0.5;
  // EL RODANTE DE GOA SIN BANDAS DE SÓTANO (2026-10-20, contra una psy grabada por el usuario). Aun en Sol1 (49 Hz)
  // y sin sub, el bajo solo metía −14,9 dB por debajo de 36 Hz (la psy, −29,7 en la mezcla): el picado a
  // semicorcheas (9,8 Hz a 147 bpm) abre bandas laterales a 39, 29 y 20 Hz que no son nota y gastan margen del
  // máster. El productor de psy le pone al bajo un paso-alto empinado justo debajo de la tónica; aquí 36 Hz,
  // 24 dB/oct: Fa1 pierde ~1,5 dB, Sol1-La1 menos de medio, y 20-30 Hz ~10-20 dB.
  // Knob: window.GOA_BAJO_PASA_ALTOS = false.
  const CORTE_DEL_RODANTE_DE_GOA = { hz: 36, pendienteDoble: true };

  /** ¿Suena ahora el sub de la fusión bajo un bajo de banda? (mismas condiciones que trigger-bass) */
  function elSubDeLaFusionSuena() {
    if (window.BAJO_CEDE_AL_SUB === false || typeof window.getGenreFusion !== 'function') return false;
    const fusion = window.getGenreFusion();
    if (!fusion || !fusion.active || fusion.baseSide !== 'band') return false;
    const perfil = (window.EdmEngine && typeof window.EdmEngine.getEdmProfile === 'function') ? window.EdmEngine.getEdmProfile(fusion.edmGenre) : null;
    if (!perfil || !perfil.subbass || !perfil.subbass.enabled) return false;
    const respiracion = (typeof window.getFusionLayerAllowance === 'function')
      ? window.getFusionLayerAllowance('sub', window.state && window.state.autoComposerMacroPhase) : 1;
    return (Number(fusion.fusionStrength) || 0) * respiracion >= SUB_QUE_SUENA_DE_VERDAD;
  }

  /**
   * Monta las dos etapas entre la entrada del canal y su filtro. Devuelve null si la pista no es
   * de acompañamiento ni el bajo de banda (lead y percusión no pasan por aquí).
   */
  function montar(contexto, pista, entrada) {
    const esBajoDeBanda = PISTA_DE_BAJO_DE_BANDA.test(String(pista || '').toLowerCase());
    if (!esAcompanamiento(pista) && !esBajoDeBanda) return null;
    const primera = contexto.createBiquadFilter();
    const segunda = contexto.createBiquadFilter();
    primera.type = 'highpass'; segunda.type = 'highpass';
    entrada.connect(primera);
    primera.connect(segunda);
    const cortes = { primera, segunda, salida: segunda, generoAplicado: null, esBajoDeBanda };
    seguir(cortes, true);
    return cortes;
  }

  /** En cada voz: si cambió el género, el corte se mueve con él. */
  function seguir(cortes, inmediato) {
    if (!cortes) return;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const bajoCedeAlSub = cortes.esBajoDeBanda && elSubDeLaFusionSuena();
    const rodanteDeGoa = cortes.esBajoDeBanda && genero === 'goa' && window.GOA_BAJO_PASA_ALTOS !== false;
    const llave = cortes.esBajoDeBanda ? 'bajo|' + bajoCedeAlSub + '|' + rodanteDeGoa
      : genero + '|' + (window.CORTE_GRAVES_POR_GENERO === false ? 'sin' : 'con') + '|' + window.CORTE_GRAVES_ACOMPANAMIENTO_HZ;
    if (cortes.generoAplicado === llave) return;
    cortes.generoAplicado = llave;
    const { hz, pendienteDoble } = cortes.esBajoDeBanda
      ? (bajoCedeAlSub ? CORTE_DEL_BAJO_BAJO_EL_SUB : (rodanteDeGoa ? CORTE_DEL_RODANTE_DE_GOA : { hz: 0, pendienteDoble: false }))
      : corteParaGenero(genero);
    const contexto = cortes.primera.context;
    const fijar = (parametro, valor) => {
      if (inmediato) parametro.value = valor;
      else parametro.setTargetAtTime(valor, contexto.currentTime, RAMPA_S);
    };
    if (!(hz > 0)) {
      fijar(cortes.primera.frequency, ABIERTO_HZ); fijar(cortes.primera.Q, Q_DE_UNA_ETAPA);
    } else {
      fijar(cortes.primera.frequency, hz);
      fijar(cortes.primera.Q, pendienteDoble ? Q_DE_LA_PRIMERA_ETAPA : Q_DE_UNA_ETAPA);
    }
    fijar(cortes.segunda.frequency, hz > 0 && pendienteDoble ? hz : ABIERTO_HZ);
    fijar(cortes.segunda.Q, hz > 0 && pendienteDoble ? Q_DE_LA_SEGUNDA_ETAPA : Q_DE_UNA_ETAPA);
  }

  window.CorteDeGraves = { montar, seguir, corteParaGenero, esAcompanamiento, elSubDeLaFusionSuena };
})();
