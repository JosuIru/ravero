/**
 * PERCUSIÓN DE MANO DE ASIANDUB — el ciclo de tabla sobre el break (2026-08-13).
 * ============================================================================
 * El género tenía el break jungle, el skank, el sub y el eco… pero ninguna mano.
 * El modelo es el asian underground londinense de los 90: la percusión india NO sustituye a la
 * batería electrónica (en arabic la darbuka SÍ reemplaza al kit — aquí no): toca su
 * PROPIO ciclo encima, como un tablista invitado en la sesión.
 *
 * El ciclo es un keherwa aproximado (8 pulsos: Dha ge na ti · na ka dhi na) escrito
 * en 16 pasos, con el Dum grave (darbuka 36 + boom de framedrum) en los apoyos y el
 * Tak (38) en las sílabas agudas. Sin banco de tabla real en la casa, darbuka +
 * framedrum son la aproximación honesta (parche de mano grave + agudo seco).
 *
 * Mecánica calcada de latin-aux/arabic-percussion: se dispara POR PASO desde
 * trigger-hat (cada paso del secuenciador pasa por ahí), dedup por paso, buffer
 * directo → drumsBus (sin pool de voces), liberación con safety-timer. La capa
 * CALLA en intro/break/breakdown/outro (la fase macro manda — el dub vive del
 * espacio) y respira con variación determinista por compás.
 *
 * Opt-out: window.ASIANDUB_TABLA_ENABLED = false. Nivel: window.ASIANDUB_TABLA_GAIN.
 */
(function () {
  'use strict';

  const DARBUKA_BANK = 'darbuka';
  const FRAMEDRUM_BANK = 'framedrum';

  // Keherwa en 16 pasos: golpe → { midi darbuka, gana, boom de framedrum }.
  // Dha(0)=Dum+boom · ge(2) suave · na(4)=Tak · ti(6) suave ·
  // na(8)=Dum (el 2º apoyo del keherwa) · ka(10) suave · dhi(12)=Tak · na(14) suave.
  const CICLO_KEHERWA = {
    0:  { midi: 36, gain: 1.0, boom: true },
    2:  { midi: 38, gain: 0.35 },
    4:  { midi: 38, gain: 0.8 },
    6:  { midi: 38, gain: 0.3 },
    8:  { midi: 36, gain: 0.85, boom: true },
    10: { midi: 38, gain: 0.35 },
    12: { midi: 38, gain: 0.75 },
    14: { midi: 38, gain: 0.4 },
  };
  const FASES_SIN_MANO = /intro|outro|break|breakdown/;

  let precargaLanzada = false;
  function asegurarBancos() {
    if (precargaLanzada) return;
    if (typeof preloadInstrumentBanks !== 'function') return;
    precargaLanzada = true;
    try {
      const p = preloadInstrumentBanks([DARBUKA_BANK, FRAMEDRUM_BANK]);
      if (p && typeof p.catch === 'function') p.catch(() => { precargaLanzada = false; });
    } catch (e) { precargaLanzada = false; }
  }

  function capaActiva() {
    if (typeof state === 'undefined' || !state) return false;
    if (String(state.autoComposerGenre || '').toLowerCase() !== 'asiandub') return false;
    if (FASES_SIN_MANO.test(String(state.autoComposerMacroPhase || ''))) return false;
    if (typeof isBankCached !== 'function' || !isBankCached(DARBUKA_BANK)) { asegurarBancos(); return false; }
    return true;
  }

  // Los tres ayudantes viven en src/audio/percusion-de-muestras.js (eran idénticos en
  // asiandub y jungle; check:cuerposgemelos los cazó). Aquí solo quedan los atajos, y aquí
  // —lado app— se lee el contexto: el ayudante compartido lo recibe por parámetro para no
  // tocar window.audioCtx (check:motorpuro).
  const zonaParaMidi = (mapaDeZonas, midi) => window.PercusionDeMuestras.zonaParaMidi(mapaDeZonas, midi);
  const liberarAlAcabar = (fuente, nodos, tiempo, duracionSeg) => window.PercusionDeMuestras.liberarAlAcabar(fuente, nodos, tiempo, duracionSeg);
  const tocarBuffer = (banco, midi, tiempo, gainNivel, detuneCents) => window.PercusionDeMuestras.tocarBuffer(banco, midi, tiempo, gainNivel, detuneCents, window.audioCtx);

  // Dedup por paso: trigger-hat puede sonar más de una vez por paso (clip + vivo).
  let ultimoPasoDisparado = -1;

  /** Llamado desde trigger-hat en cada paso del secuenciador. */
  function maybeTriggerAsiandubTabla(time) {
    if (!capaActiva()) return;
    const paso = Number(state.playbackStepCounter);
    if (!Number.isFinite(paso) || paso === ultimoPasoDisparado) return;
    ultimoPasoDisparado = paso;
    const pasoEnCompas = ((paso % 16) + 16) % 16;
    const golpe = CICLO_KEHERWA[pasoEnCompas];
    if (!golpe) return;
    const compas = Math.floor(paso / 16);
    // Mano viva determinista: hueco ocasional en las sílabas suaves (nunca los apoyos)
    // y jitter de nivel — la misma filosofía que el skank humano.
    let h = (compas * 8191 + pasoEnCompas * 131 + 977) >>> 0;
    h ^= h >>> 13; h = Math.imul(h, 16777619) >>> 0; h ^= h >>> 16;
    const azar = h / 4294967295;
    if (golpe.gain < 0.6 && azar > 0.82) return;   // la mano respira
    const nivelBase = Number.isFinite(Number(window.ASIANDUB_TABLA_GAIN))
      ? Number(window.ASIANDUB_TABLA_GAIN) : 0.5;
    const jitter = 1 + (azar - 0.5) * 0.3;
    tocarBuffer(DARBUKA_BANK, golpe.midi, time, golpe.gain * nivelBase * jitter,
      ((h % 5) - 2) * 14);   // detune leve: dos manos, dos parches
    if (golpe.boom) {
      tocarBuffer(FRAMEDRUM_BANK, 36, time, 0.55 * nivelBase * jitter, -30);
    }
  }

  window.maybeTriggerAsiandubTabla = maybeTriggerAsiandubTabla;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[AsiandubHandPercussion] cargado — keherwa de darbuka sobre el break');
  }
})();
