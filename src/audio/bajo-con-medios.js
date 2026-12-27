/**
 * BAJO CON MEDIOS — armónicos en paralelo para que el bajo de house se oiga en altavoces pequeños (2026-10-14).
 * ============================================================================
 * Medido (bajo de house aislado, cuerpo de la canción): un sub casi puro — el 84 % de su energía entre 40 y
 * 80 Hz, el 14 % entre 80 y 150, el 2 % por encima de 150 Hz y NADA por encima de 300. Un móvil o un portátil
 * no reproducen por debajo de ~120-150 Hz: ahí el bajo de house desaparecía. Un bajo de house de disco lleva
 * armónicos hasta 300-1 000 Hz, y es por ellos por lo que el oído «oye» el grave aunque el altavoz no lo dé
 * (el fundamental ausente).
 *
 * La técnica de estudio: un realce de armónicos EN PARALELO. Copia del bajo (después del bombeo, para que
 * respire igual) → saturación suave (tanh: genera los armónicos) → paso banda 180-1 000 Hz (fuera el
 * fundamental, que ya lleva la ruta limpia, y fuera la aspereza de arriba) → mezcla → de vuelta al canal antes
 * de su filtro y su paneo. El sub sigue limpio; los armónicos se suman por debajo.
 *
 * Por compás (run-bar) se funde la mezcla: en house y deephouse sube; en el resto se queda a 0. OJO: lo que
 * queda a 0 es la SALIDA; la entrada seguía viva y el waveshaper (2x) y los dos filtros procesaban el bajo entero
 * en todos los géneros. Desde el 2026-11-03 la entrada se DESCONECTA cuando la mezcla lleva un compás en
 * silencio y se reconecta antes de subirla (el patrón de rhodes-de-house.js). Knob: window.BAJO_CON_MEDIOS = false.
 * Cuánto: window.BAJO_CON_MEDIOS_MEZCLA (def 0,8).
 *
 * EDM (2026-10-14, usuario sobre los electrónicos: «tan rústicos, rudimentarios, sosos»): su bajo es un `sub`
 * desnudo, el mismo que desaparecía en el móvil. Pero NO pasa por el canal `bass` de batería: medido en directo, en
 * techno, trance y edm el grave suena por un canal MELÓDICO (bass_synth / bass, trigger-one-shot) y el canal de
 * batería se queda a −180 dB. Por eso cada ruta lleva su pista y cada género dice cuál quiere. Techno y trance NO
 * están: techno ya tiene su capa `bass_mid` sonando más fuerte que el sub, y el reese de trance es una sierra
 * desafinada, con medios de serie. Knob: BAJO_CON_MEDIOS_RESTO = false.
 */
(function () {
  'use strict';

  const MEZCLA_POR_DEFECTO = 0.8;   // medido: >150 Hz del 1,8 % al 9,9 % de la energía del bajo; con 0,5 solo al 6,3 %
  // Por género: qué pista lleva el grave, la dosis (null = la por defecto, que BAJO_CON_MEDIOS_MEZCLA puede pisar)
  // y su knob propio. `bass` = canal de batería (create-audio-graph); `bass_synth` = canal melódico.
  const DOSIS_POR_GENERO = {
    house: { pista: 'bass', mezcla: null },
    deephouse: { pista: 'bass', mezcla: null },
    // soloConTimbre: edm sortea su bajo por canción (accomp-reroll: sub, reese o wt-growl) y solo el sub va desnudo.
    // Medido en directo con un wt-growl: el realce le subía 7-8 dB (lo de >150 Hz, del 18-20 % al 50-53 %): un growl ya
    // es todo medios. Y con el sub, 0,8 llevaba lo de >150 Hz del 4-5 % al 25-30 % (+3 dB): mucho más que house con
    // la misma dosis (2 → 10 %). 0,6 para quedarse cerca de lo que se oyó bien en house.
    edm: { pista: 'bass_synth', mezcla: 0.6, knob: 'BAJO_CON_MEDIOS_RESTO', soloConTimbre: 'sub' },
  };
  // El timbre que sonó en el sorteo de la canción; sin sorteo manda el mapa del género, que en edm dice `sub`.
  function timbreDeLaCancion(pista) {
    const sorteo = window.state?.autoComposerSessionAccomp;
    return String((sorteo && sorteo[pista]) || 'sub').toLowerCase();
  }
  const PISTAS_CON_RUTA = new Set(['bass', 'bass_synth']);
  const FUNDIDO_S = 0.3;
  const porContexto = new WeakMap();   // ctx → { pista: mezcla }
  const conexionDeLaRuta = new WeakMap();   // mezcla → { entrada, saturacion, conectada }
  const SILENCIO = 1e-4;

  function curvaDeSaturacion(muestras, empuje) {
    const curva = new Float32Array(muestras);
    for (let i = 0; i < muestras; i += 1) {
      const x = (i / (muestras - 1)) * 2 - 1;
      curva[i] = Math.tanh(x * empuje) / Math.tanh(empuje);
    }
    return curva;
  }

  // entrada: el nodo tras el bombeo del canal (sidechainGain); salida: la entrada del filtro del canal.
  // pista: 'bass' (canal de batería, por defecto) o 'bass_synth' (canal melódico). Una ruta por pista y contexto.
  function cablear(ctx, entrada, salida, pista = 'bass') {
    if (!ctx || !entrada || !salida || !PISTAS_CON_RUTA.has(pista)) return;
    const rutas = porContexto.get(ctx) || {};
    if (rutas[pista]) return;
    try {
      const saturacion = ctx.createWaveShaper();
      saturacion.curve = curvaDeSaturacion(1024, 4);
      saturacion.oversample = '2x';
      const pasoAlto = ctx.createBiquadFilter();
      pasoAlto.type = 'highpass'; pasoAlto.frequency.value = 180; pasoAlto.Q.value = 0.7;
      const pasoBajo = ctx.createBiquadFilter();
      pasoBajo.type = 'lowpass'; pasoBajo.frequency.value = 1000; pasoBajo.Q.value = 0.7;
      const mezcla = ctx.createGain();
      mezcla.gain.value = 0;
      entrada.connect(saturacion);
      saturacion.connect(pasoAlto);
      pasoAlto.connect(pasoBajo);
      pasoBajo.connect(mezcla);
      mezcla.connect(salida);
      rutas[pista] = mezcla;
      conexionDeLaRuta.set(mezcla, { entrada, saturacion, conectada: true });
      porContexto.set(ctx, rutas);
    } catch (error) { window.RedDeFallos?.avisar(error, 'bajo con medios: cablear'); }
  }

  function actualizarPorCompas() {
    const ctx = window.audioCtx;
    const rutas = ctx && porContexto.get(ctx);
    if (!rutas) return;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const pedido = Number(window.BAJO_CON_MEDIOS_MEZCLA);
    const fila = DOSIS_POR_GENERO[genero];
    const suena = window.BAJO_CON_MEDIOS !== false && !!fila && !(fila.knob && window[fila.knob] === false)
      && !(fila.soloConTimbre && timbreDeLaCancion(fila.pista) !== fila.soloConTimbre);
    const dosis = fila && fila.mezcla != null ? fila.mezcla : MEZCLA_POR_DEFECTO;
    const mezcla = suena ? (Number.isFinite(pedido) ? Math.max(0, Math.min(1.5, pedido)) : dosis) : 0;
    for (const [pista, nodoDeMezcla] of Object.entries(rutas)) {
      const objetivo = pista === fila?.pista ? mezcla : 0;
      const conexion = conexionDeLaRuta.get(nodoDeMezcla);
      try {
        // Antes de subir, la entrada vuelve: la mezcla sale de ~0 con su fundido, sin escalón.
        if (objetivo > 0 && conexion && !conexion.conectada) { conexion.entrada.connect(conexion.saturacion); conexion.conectada = true; }
        // Callada del todo (el fundido de 0,3 s terminó hace rato, se mira una vez por compás): fuera la entrada.
        if (objetivo === 0 && conexion && conexion.conectada && nodoDeMezcla.gain.value < SILENCIO) {
          conexion.entrada.disconnect(conexion.saturacion); conexion.conectada = false;
        }
      } catch (error) { window.RedDeFallos?.avisar(error, 'bajo con medios: conectar/desconectar la entrada'); }
      nodoDeMezcla.gain.setTargetAtTime(objetivo, (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), FUNDIDO_S);
    }
  }

  function estado() {
    const ctx = window.audioCtx;
    const rutas = ctx && porContexto.get(ctx);
    return rutas ? Object.fromEntries(Object.entries(rutas).map(([pista, nodoDeMezcla]) => [pista, nodoDeMezcla.gain.value])) : null;
  }

  // curvaDeSaturacion la usa también rhodes-de-house.js (una sola copia: check:cuerposgemelos).
  window.BajoConMedios = { cablear, actualizarPorCompas, estado, curvaDeSaturacion };
})();
