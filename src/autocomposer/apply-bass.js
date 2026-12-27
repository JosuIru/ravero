/**
 * AUTO-COMPOSER — Bass Pattern + Bass Role (Fase 1) · app.js:27438, 27490
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('apply-bass') : Math.random());

  function applyAutoComposerBassPattern(genreKey, intensity, isPhraseBoundary) {
    const state = window.state || {};
    if (!isPhraseBoundary) return 0;
    if (state.autoComposerEnabled && window.patternsExplicitlyCleared) {
      window.patternsExplicitlyCleared = false;
    }
    if (window.patternsExplicitlyCleared && !state.autoComposerEnabled) return 0;
    if (tiradaDelCompas() > 0.15 + intensity * 0.1) return 0;

    let actions = 0;
    const bassTrack = document.querySelector('[data-track="bass"]');
    if (!bassTrack) return actions;

    const bassPatterns = {
      industrial: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      house: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      techno: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      trance: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      goa: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
      // PSYTRANCE: el rolling off-kick — kick en el "1" de cada tiempo, bajo rodando en los 16avos
      // 3º y 4º (da-da). ES la seña del psy/goa melódico; antes caía a mixed (bajo house recto).
      psytrance: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1],
      drumandbass: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0],
      // BREAKBEat: bajo sincopado/troceado que rellena los huecos del break (no 4/4 house).
      breakbeat: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],
      // FUSIÓN (2026-08-28, informe de excelencia: dimensión bajo 17/100). Sin fila caía al
      // bajo genérico, cuando el género tiene un groove escrito y afinado en pattern-configs.
      // Se copia EXACTAMENTE esa rejilla (0-3-6-9-12-14) y no una "mejor": son dos tablas
      // distintas que describen el mismo bajo, y cuando se desalinean el resultado es que
      // un tercio de los golpes se queda sin nota escrita y cae al fallback de tónica —
      // la "nota repetida" que ya costó una sesión encontrar. El "y de" entre kicks es lo
      // que hace funk a este bajo: sincopa contra el four-on-the-floor, no lo dobla.
      fusion: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0],
      // ASIANDUB: sub dub profundo y espaciado a medio tiempo (deja respirar el break); peso jamaicano.
      asiandub: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      // GABBER/HARDCORE: el bajo DOBLA el kick distorsionado a negras (energía frontal, sin síncopa).
      gabber: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hardcore: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      // 11 que faltaban (auditoría 2026-08-24) — caían todos al bajo 'mixed' genérico:
      // ACID: la 303 no descansa — 16avos rodantes con síncopa (la línea ES el género).
      acid: [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0],
      // HARDTECHNO: martillo continuo con arrastre al final del compás.
      hardtechno: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
      // TECHHOUSE: rodante con empuje al contratiempo (ni house recto ni techno martillo).
      techhouse: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      // DEEPHOUSE: sub cálido y espaciado — pregunta al 1, respuesta breve.
      deephouse: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      // MINIMAL: la ausencia es el idioma — tres apoyos y aire.
      minimal: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      // EDM: corcheas al contratiempo (el hueco del kick es el sidechain hecho ritmo).
      edm: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      // HIPHOP: boom-bap escaso — el 1, el arrastre al 8 y la respuesta al 11.
      hiphop: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      // FUNKROCK: síncopa funk — el hueco del 2 es tan importante como el golpe.
      funkrock: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0],
      // GRUNGE: corcheas que muerden y paran en seco al final del compás.
      grunge: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0],
      // HARDROCK: corcheas motoras completas (el bajo dobla la rítmica).
      hardrock: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      // ACUSTICO: contrabajo de canción — 1 y 3 con paso de aproximación al 4º tiempo.
      acustico: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      // JUNGLE: sub REGGAE/DUB sincopado (no el reese continuo de dnb). Grave en el "1" y
      // contragolpes espaciados que dejan respirar al break — el peso jamaicano del ragga jungle.
      jungle: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],   // sub a MEDIO TIEMPO (1 y 3) coherente con pattern-configs: deja respirar el break (antes [0,6,9,14] lo contradecía)
      trap: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      dubstep: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1],
      lofi: [1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1],
      ambient: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      rock: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0],
      punk: [1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0],
      reggae: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      ska: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
      pop: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      reggaeton: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],
      afrobeats: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
      metal: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0],
      synthwave: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
      drill: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1],
      dark: [1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1],
      mixed: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]
    };

    state.autoComposerBassPattern = bassPatterns[genreKey] || bassPatterns.mixed;
    // EL SECUENCIADOR QUE NO PARA (2026-08-30) — cara `pursuit-theme` de synthwave, el
    // homenaje al instrumental de serie de acción de los 80. En esa pieza el bajo NO
    // acompaña: ES la pieza. Dieciseisavos constantes, sin hueco, y sobre un vamp menor
    // casi inmóvil; toda la tensión sale de esa insistencia. Con la rejilla normal de
    // synthwave (8 golpes de 16) el gesto no existe.
    // Se escriben las DOS rejillas a propósito: `autoComposerBassPattern` es la que consulta
    // el generador de rol, y `patterns.bass` la que el SECUENCIADOR mira para disparar —
    // están desacopladas (ver la nota de las "dos rejillas" en apply-bass-role) y con una
    // sola el bajo escribiría notas que nadie dispara, o al revés.
    try {
      const caraViva = String((typeof window.getActiveSongRecipe === 'function'
        ? (window.getActiveSongRecipe() || {}).name : '') || '').toLowerCase();
      if (caraViva === 'pursuit-theme') {
        const dieciseisavos = Array.from({ length: 16 }, () => 1);
        state.autoComposerBassPattern = dieciseisavos;
        if (state.patterns && Array.isArray(state.patterns.bass)) {
          state.patterns.bass = dieciseisavos.slice();
        }
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "si la receta no está lista, la rejilla normal del género"); }
    actions++;
    return actions;
  }

  function pickAutoComposerBassRole(genreKey) {
    const WEIGHTS = window.AUTO_COMPOSER_BASS_ROLE_WEIGHTS || {};
    const pool = WEIGHTS[genreKey] || WEIGHTS.mixed || { root: 1 };
    const entries = Object.entries(pool);
    const sum = entries.reduce((acc, [, value]) => acc + Math.max(0, Number(value) || 0), 0) || 1;
    let r = tiradaDelCompas() * sum;
    for (const [role, weight] of entries) {
      r -= Math.max(0, Number(weight) || 0);
      if (r <= 0) return role;
    }
    return "root";
  }

  window.applyAutoComposerBassPattern = applyAutoComposerBassPattern;
  window.pickAutoComposerBassRole = pickAutoComposerBassRole;

  console.log('[AutoComposer.ApplyBass] Modulo cargado (2 funciones)');
})();
