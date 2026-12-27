/**
 * AUTO-MIGRATED: resolveAutoComposerLongFormBars (Fase 3)
 */
(function() {
  'use strict';

  // EL LARGO POR GÉNERO, EN MINUTOS, Y SU TECHO EN COMPASES — un solo sitio (2026-11-03). El trance lo pidió el 11-02 («hipnótica
  // de verdad») y el techo se escribió a mano en cinco archivos; psytrance, goa y acid lo piden ahora: medidos en directo, el psy
  // duraba 3,2-3,6 minutos y el acid unos 2 (el suelo «hipnótico» de techno), cuando un tema de psy dura 6-9 y uno de acid 5-7.
  // Para una radio de escucha: psy y goa 4,75 (cabe el break largo y el segundo pico), acid 4 (la 303 abre y cierra el filtro varias
  // veces). Lo leen el suelo de la canción (apply-macro-structure), el reloj de canción (run-bar) y la semilla del arreglo.
  const LARGO_POR_GENERO = {
    trance: { minutos: 5.5, techo: 208 },
    psytrance: { minutos: 4.75, techo: 208 },
    goa: { minutos: 4.75, techo: 208 },
    acid: { minutos: 4, techo: 160 },
    // EL RESTO DEL CLUB (2026-11-03, «alarga»): 2-3,2 minutos medidos → el radio edit de un tema de club. Los hipnóticos algo
    // menos (3,75): «el techno sin respiro se hacía largo» (09-15). Los rápidos llevan techo 208 para que les quepan sus minutos.
    techno: { minutos: 3.75, techo: 160 }, minimal: { minutos: 3.75, techo: 160 }, hardtechno: { minutos: 3.75, techo: 160 },
    industrial: { minutos: 3.75, techo: 160 }, dark: { minutos: 3.75, techo: 160 },
    gabber: { minutos: 3.75, techo: 208 }, hardcore: { minutos: 3.75, techo: 208 },
    house: { minutos: 4, techo: 160 }, deephouse: { minutos: 4, techo: 160 }, techhouse: { minutos: 4, techo: 160 },
    edm: { minutos: 4, techo: 160 }, breakbeat: { minutos: 4, techo: 160 }, dubstep: { minutos: 4, techo: 160 },
    drumandbass: { minutos: 4, techo: 208 }, jungle: { minutos: 4, techo: 208 },
  };
  function largoDelGenero(genero) {
    return LARGO_POR_GENERO[String(genero || '').toLowerCase()] || null;
  }
  /** Techo de compases de una canción del género (128 si no tiene fila; `porDefecto` para los topes que ya eran 160). */
  function techoDeCompases(genero, porDefecto = 128) {
    const largo = largoDelGenero(genero);
    return largo ? Math.max(largo.techo, porDefecto) : porDefecto;
  }
  /** Suelo en compases para durar sus minutos al tempo dado, a frase de 4. null si el género no tiene fila. */
  function sueloEnCompases(genero, bpm) {
    const largo = largoDelGenero(genero);
    if (!largo) return null;
    const compases = Math.round((largo.minutos * (Number(bpm) || 120) / 4) / 4) * 4;
    return Math.min(largo.techo, compases);
  }

  function resolveAutoComposerLongFormBars(baseBars = 64, songForm = state.autoComposerSongForm, bpm = state.bpm) {
    const safeBase = Math.max(32, Math.round(Number(baseBars) || 64));
    const form = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(songForm) ? songForm : "auto";
    const bpmSafe = clamp(Number(bpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200));
    const targetMinutesByForm = {
      "lofi-tape": 3.6,
      "deep-house-journey": 3.4,
      "cinematic-drop": 3.2,
      "warmup-set": 3.6,
      "closing-set": 3.5,
      "festival-edm": 3.0,
      "prime-time-set": 2.8,
      "techno-peak-time": 2.8,
      "dnb-roller": 2.6,
      "rock-anthem": 3.2,
      "metal-breakdown": 2.8,
      "pop-radio": 2.9,
      "reggae-roots": 3.4,
      "reggae-dub": 3.5,
      "ska-party": 2.8,
      "punk-fast": 2.4,
      "arabic-journey": 3.6,
      classic: 3.1,
      auto: 3.1,
    };
    // EL TRANCE NECESITA TIEMPO (2026-11-02, «que sea hipnótica de verdad»). A 3 minutos llegaba al pico en menos de uno y medio: nadie
    // se suelta si algo cambia a cada rato. Las secciones crecen en proporción y con ellas el break y el barrido del filtro. Igual el
    // psy, el goa y el acid (11-03): LARGO_POR_GENERO.
    const largo = largoDelGenero(state.autoComposerGenre);
    const targetMinutes = largo ? largo.minutos : Number(targetMinutesByForm[form] || targetMinutesByForm.auto);
    const techo = techoDeCompases(state.autoComposerGenre);
    const barsPerMinute = bpmSafe / 4;
    const targetBarsRaw = Math.round(targetMinutes * barsPerMinute);
    const stepped = Math.max(64, Math.min(techo, Math.round(targetBarsRaw / 16) * 16));
    const bounded = Math.max(safeBase, stepped);
    return Math.max(64, Math.min(techo, bounded));
  }

  // Sin global nuevo: las consultas del largo cuelgan de la función que ya se exporta.
  Object.assign(resolveAutoComposerLongFormBars, { largoDelGenero, techoDeCompases, sueloEnCompases });
  window.resolveAutoComposerLongFormBars = resolveAutoComposerLongFormBars;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] resolveAutoComposerLongFormBars cargado');
})();
