/**
 * PERCUSIÓN DE MANO DE JUNGLE — bongó y djembé sobre el break (2026-08-25).
 * ============================================================================
 * Oído del 08-25: "le echo en falta sonidos de jungla, djembes y movidas de esas".
 * Y es idiomático: el ragga jungle de los 90 llevaba congas/
 * bongós rodando ENCIMA del amen — la "jungla" del nombre. Como en asiandub (el
 * modelo de este módulo, calcado de asiandub-hand-percussion.js): la mano NO
 * sustituye al break (en arabic la darbuka sí reemplaza al kit — aquí no), toca su
 * propio ciclo encima, como un percusionista invitado del sound system.
 *
 * El ciclo en 16 pasos: djembé grave en los apoyos del sub a medio tiempo (0 y 10,
 * alineado con la fila de bass del patrón de jungle) y el martillo de bongó
 * rodando sincopado en los huecos del break, a nivel de textura.
 *
 * Mecánica calcada de asiandub: disparo POR PASO desde trigger-hat, dedup por paso,
 * buffer directo → drumsBus, liberación con safety-timer, hueco determinista en los
 * golpes suaves (la mano respira). CALLA en intro/outro (el arranque del jungle es
 * el break solo); en break/breakdown SIGUE — el percusionista es quien sostiene
 * cuando la batería se va.
 *
 * Opt-out: window.JUNGLE_PERC_ENABLED = false. Nivel: window.JUNGLE_PERC_GAIN (def 0.5).
 */
(function () {
  'use strict';

  const BONGO_BANK = 'bongo';
  const DJEMBE_BANK = 'djembe';

  // Ciclo en 16 pasos: banco + midi + gana relativa. Djembé (grave) en los apoyos
  // del sub; bongó (martillo/agudo) sincopado en los huecos del break.
  const CICLO_JUNGLA = {
    0:  { banco: DJEMBE_BANK, midi: 55, gain: 0.9 },
    2:  { banco: BONGO_BANK,  midi: 60, gain: 0.35 },
    5:  { banco: BONGO_BANK,  midi: 64, gain: 0.55 },
    7:  { banco: BONGO_BANK,  midi: 60, gain: 0.3 },
    10: { banco: DJEMBE_BANK, midi: 57, gain: 0.75 },
    11: { banco: BONGO_BANK,  midi: 64, gain: 0.5 },
    13: { banco: BONGO_BANK,  midi: 60, gain: 0.35 },
    15: { banco: BONGO_BANK,  midi: 64, gain: 0.45 },
  };
  const FASES_SIN_MANO = /intro|outro/;

  // EL BREAK DE ROOTS ES DE LOS TAMBORES (10-29 noche, «algo más? → dales»). En el groove thrash tribal brasileño
  // el puente es la batucada: la guitarra se queda en una raíz tenida (guitarra-del-riff.js) y los toms graves de la
  // batería pisan con el djembé como surdos. En ese break el percusionista toca este ciclo además del suyo, y el último
  // compás redobla en semicorcheas subiendo de grave a agudo para devolver el riff.
  const TOMS_DEL_BREAK_DE_ROOTS = {
    0: { tom: 'low', fuerza: 1.0 }, 3: { tom: 'low', fuerza: 0.7 }, 4: { tom: 'mid', fuerza: 0.85 },
    6: { tom: 'low', fuerza: 0.75 }, 8: { tom: 'low', fuerza: 1.0 }, 10: { tom: 'mid', fuerza: 0.8 },
    11: { tom: 'mid', fuerza: 0.6 }, 12: { tom: 'high', fuerza: 0.85 }, 14: { tom: 'mid', fuerza: 0.7 },
  };
  const TOMS_DEL_REDOBLE = ['low', 'mid', 'high'];
  function esElBreakDeRaizTribal(caraMano) {
    return caraMano === 'raiztribal' && /break/.test(String(state.autoComposerMacroPhase || ''));
  }
  function tomsDelBreakDeRaizTribal(paso, pasoEnCompas, time) {
    if (typeof window.triggerTom !== 'function' || !window.audioCtx) return;
    let ultimoCompas = false;
    try { ultimoCompas = Boolean(window.getArrangementContextForStep?.(paso)?.isSectionEnd); } catch (e) { window.RedDeFallos?.avisar(e, 'tomsDelBreakDeRaizTribal: último compás del break'); }
    const golpe = ultimoCompas
      ? { tom: TOMS_DEL_REDOBLE[Math.min(2, Math.floor(pasoEnCompas / 6))], fuerza: pasoEnCompas % 4 === 0 ? 0.95 : 0.7 }
      : TOMS_DEL_BREAK_DE_ROOTS[pasoEnCompas];
    if (!golpe) return;
    const destino = (window.channels && window.channels.snare && window.channels.snare.input) || window.masterBus || window.audioCtx.destination;
    window.triggerTom(window.audioCtx, destino, time, golpe.fuerza, golpe.tom);
  }

  let precargaLanzada = false;
  function asegurarBancos() {
    if (precargaLanzada) return;
    if (typeof preloadInstrumentBanks !== 'function') return;
    precargaLanzada = true;
    try {
      const p = preloadInstrumentBanks([BONGO_BANK, DJEMBE_BANK]);
      if (p && typeof p.catch === 'function') p.catch(() => { precargaLanzada = false; });
    } catch (e) { precargaLanzada = false; }
  }

  function caraDeFusion() {
    if (String(state.autoComposerGenre || '').toLowerCase() !== 'fusion') return '';
    try {
      return String((typeof window.getActiveSongRecipe === 'function'
        ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase();
    } catch (e) { return ''; }
  }

  function capaActiva() {
    if (typeof state === 'undefined' || !state) return false;
    if (window.JUNGLE_PERC_ENABLED === false) return false;
    const generoMano = String(state.autoComposerGenre || '').toLowerCase();
    if (generoMano !== 'jungle') {
      // FUSIÓN PRESTA DE JUNGLE (oído 08-26 "usa más cosas de los géneros que
      // tenemos"): en las caras latina/fundamental/andina/indusjungle el
      // percusionista invitado rueda encima del beat — es su idioma también.
      if (generoMano !== 'fusion') return false;
      const caraMano = caraDeFusion();
      if (!/^(latina|fundamental|andina|indusjungle|flamenca|arabe|balcan|ragga|raiztribal)$/.test(caraMano)) return false;   // + raíz tribal (10-29): la batucada del groove thrash brasileño
      // En indus-jungle (11-01) la mano es jungle: solo acompaña al break roto de lo alto, no a la máquina.
      if (caraMano === 'indusjungle') {
        const conElBreak = state.autoComposerSongRecipe?.drumVariantAlta === 'rotoDoble';
        if (!conElBreak || !/(build|peak|drop|chorus|final)/i.test(String(state.autoComposerMacroPhase || ''))) return false;
      }
    }
    if (FASES_SIN_MANO.test(String(state.autoComposerMacroPhase || ''))) return false;
    if (typeof isBankCached !== 'function' || !isBankCached(BONGO_BANK)) { asegurarBancos(); return false; }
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
  function maybeTriggerJunglePerc(time) {
    if (typeof state === 'undefined' || !state) return;
    // Los toms son síntesis: no esperan a que carguen bongó y djembé.
    const tocanLosToms = window.JUNGLE_PERC_ENABLED !== false && esElBreakDeRaizTribal(caraDeFusion());
    const tocaLaMano = capaActiva();
    if (!tocaLaMano && !tocanLosToms) return;
    const paso = Number(state.playbackStepCounter);
    if (!Number.isFinite(paso) || paso === ultimoPasoDisparado) return;
    ultimoPasoDisparado = paso;
    const pasoEnCompas = ((paso % 16) + 16) % 16;
    if (tocanLosToms) tomsDelBreakDeRaizTribal(paso, pasoEnCompas, time);
    if (!tocaLaMano) return;
    const golpe = CICLO_JUNGLA[pasoEnCompas];
    if (!golpe) return;
    const compas = Math.floor(paso / 16);
    // Mano viva determinista (mismo hash que asiandub): hueco ocasional en los golpes
    // suaves (nunca los apoyos del djembé) y jitter de nivel.
    let h = (compas * 8191 + pasoEnCompas * 131 + 977) >>> 0;
    h ^= h >>> 13; h = Math.imul(h, 16777619) >>> 0; h ^= h >>> 16;
    const azar = h / 4294967295;
    if (golpe.gain < 0.6 && azar > 0.78) return;   // la mano respira
    const nivelBase = Number.isFinite(Number(window.JUNGLE_PERC_GAIN))
      ? Number(window.JUNGLE_PERC_GAIN) : 0.5;
    const jitter = 1 + (azar - 0.5) * 0.3;
    tocarBuffer(golpe.banco, golpe.midi, time, golpe.gain * nivelBase * jitter,
      ((h % 5) - 2) * 14);   // detune leve: dos manos, dos parches
  }

  window.maybeTriggerJunglePerc = maybeTriggerJunglePerc;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[JungleHandPercussion] cargado — bongó/djembé sobre el amen');
  }
})();
