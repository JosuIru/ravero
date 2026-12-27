/**
 * AUTO-MIGRATED: updateMasterPostToneShaping (Fase 3)
 */
(function() {
  'use strict';

  // PRESENCIA BASE DEL MÁSTER, único dueño del valor por defecto. 4→2 (09-09, frente 6): la zona que cansa; el brillo lo
  // pone la saturación por género. A/B: aspereza −0,8 dB. El recorte vivía en create-audio-graph y aquí seguía un 4
  // que lo pisaba nada más crear el grafo: +2 dB en 3,8 kHz en todo el catálogo.
  function presenciaBaseDelMasterDb() {
    return Number.isFinite(Number(window.MASTER_PRESENCE_DB))
      ? Number(window.MASTER_PRESENCE_DB)
      : (IS_MOBILE_DEVICE ? 1.5 : 2.0);
  }

  function updateMasterPostToneShaping() {
    if (!audioCtx || !masterPostFuzzLowpassNode || !masterPostFuzzPresenceNode || !masterPostFuzzSubTightNode) return;
    const fuzz = Math.max(0, Math.min(1.4, Number(state.masterFuzz) || 0));
    const genre = String(state.autoComposerGenre || "mixed").toLowerCase();
    const bassHeavy = getAutoComposerLowEndGuard(genre);
    const mobileLike = Boolean(IS_MOBILE_DEVICE || window.innerWidth <= 980);
    // Tope al Nyquist REAL del contexto: los renders de radio van a 32/24/22/16 kHz y
    // un lowpass por encima de Nyquist/2 clampa con warning en CADA trozo (spam de
    // consola). Un lowpass ≥Nyquist ya era transparente — capado suena idéntico.
    const nyquistSeguro = (Number(audioCtx.sampleRate) || 44100) * 0.49;
    const lowpassHz = Math.min(nyquistSeguro,
      Math.max(9800, Math.min(20000, 18400 - fuzz * 5200 - (mobileLike ? 1400 : 0))));
    const presenceBase = Math.max(-4.8, Math.min(0.6, -fuzz * 2.1 - (mobileLike ? 0.4 : 0) - (bassHeavy ? 0.35 : 0)));
    const subTightHz = Math.max(20, Math.min(42, 24 + fuzz * 8 + (bassHeavy ? 6 : 0) + (mobileLike ? 2 : 0)));
    masterPostPresenceBaseGain = presenceBase;
    masterPostFuzzLowpassNode.frequency.setTargetAtTime(lowpassHz, audioCtx.currentTime, 0.06);
    masterPostFuzzPresenceNode.gain.setTargetAtTime(presenceBase, audioCtx.currentTime, 0.08);
    masterPostFuzzSubTightNode.frequency.setTargetAtTime(subTightHz, audioCtx.currentTime, 0.08);

    // Presencia GLOBAL (masterPresenceNode, shelf @ 3.8 kHz post-ceiling): en géneros
    // duros la guitarra ya viene distorsionada con mucha energía >3.8 kHz, y ese realce
    // plano la vuelve "chillona/estridente". Restamos ~2 dB SOLO en esos géneros
    // (reversible: al salir a un género blando vuelve al valor base). Ajuste en vivo:
    // window.MASTER_PRESENCE_DB (base) y window.MASTER_PRESENCE_HARD_CUT (recorte).
    if (window.masterPresenceNode) {
      const presenceBaseDb = presenciaBaseDelMasterDb();
      const hardCut = Number.isFinite(Number(window.MASTER_PRESENCE_HARD_CUT))
        ? Number(window.MASTER_PRESENCE_HARD_CUT) : 2.0;
      // SOLO GÉNEROS DE GUITARRA (2026-10-08): el recorte es por la guitarra distorsionada, y la lista incluía
      // hardtechno, industrial, gabber y hardcore, que no la tienen: les quitaba 2 dB de presencia justo donde
      // más falta (medido en directo: presencia 2-6 kHz 6-12 dB por debajo de techno real). Knob
      // DUROS_CON_PRESENCIA = false vuelve a la lista de antes.
      const isHardGenre = window.DUROS_CON_PRESENCIA === false
        ? /^(hardrock|metal|punk|grunge|hardcore|industrial|hardtechno|gabber|deathmetal)$/.test(genre)
        : /^(hardrock|metal|punk|grunge|deathmetal)$/.test(genre);
      const presenceTarget = Math.max(0, presenceBaseDb - (isHardGenre ? hardCut : 0));
      window.masterPresenceNode.gain.setTargetAtTime(presenceTarget, audioCtx.currentTime, 0.1);
    }
  }

  updateMasterPostToneShaping.presenciaBaseDelMasterDb = presenciaBaseDelMasterDb;
  window.updateMasterPostToneShaping = updateMasterPostToneShaping;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] updateMasterPostToneShaping cargado');
})();
