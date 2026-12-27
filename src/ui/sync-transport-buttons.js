/**
 * PUNTO ÚNICO de sincronización visual del transporte MAESTRO.
 *
 * El estado de reproducción se reflejaba en 3 botones distintos (playBtn,
 * hubPlayBtn, arrangementPlayBtn) actualizados desde archivos separados que se
 * pisaban → se veían inconsistentes. Esta función los pone TODOS en el mismo
 * estado de una vez. Se llama desde start()/stop() (playback-start.js /
 * playback-stop.js), que son la fuente de verdad de `state.playing`.
 *
 * Los plays CONTEXTUALES no se tocan aquí (controlan subsistemas distintos):
 *   - autoDjPlayBtn  (AutoDJ: genera + reproduce, con cambio de género)
 *   - macroPlayBtn   (Reactor: reproducción de macro gestual)
 *   - songPlayBtn    (pista de audio importada de referencia)
 */
(function() {
  'use strict';

  function syncTransportButtons(playing) {
    const p = (typeof playing === 'boolean')
      ? playing
      : !!(typeof window.state !== 'undefined' && window.state && window.state.playing);

    // 1) Play maestro de la barra de transporte principal (.transport-primary).
    //    No tocamos su textContent (es label i18n "Play"); marcamos estado por clase.
    const playBtn = document.getElementById('playBtn');
    if (playBtn) {
      playBtn.classList.toggle('active', p);
      playBtn.setAttribute('aria-pressed', String(p));
      // Feedback TEXTUAL de estado: antes solo cambiaba de color (.active) → era fácil no
      // notar que está sonando. Hay un botón Stop aparte, así que NO convertimos Play en
      // Pause; solo prefijamos un punto de actividad. i18n-safe: guardamos el label base
      // (sea cual sea el idioma) y lo restauramos al parar.
      if (!playBtn.dataset.baseLabel) playBtn.dataset.baseLabel = playBtn.textContent.trim();
      playBtn.textContent = p ? ('● ' + playBtn.dataset.baseLabel) : playBtn.dataset.baseLabel;
    }

    // 2) Play del Arrangement Hub (toolbar).
    const hubBtn = document.getElementById('hubPlayBtn');
    if (hubBtn) {
      hubBtn.classList.toggle('playing', p);
      hubBtn.setAttribute('aria-pressed', String(p));
    }

    // 3) Play del panel Arrangement (botón con icono ▶/⏸).
    const arrBtn = document.getElementById('arrangementPlayBtn');
    if (arrBtn) {
      arrBtn.textContent = p ? '⏸' : '▶';
      arrBtn.classList.toggle('active', p);
      arrBtn.setAttribute('aria-pressed', String(p));
    }
  }

  window.syncTransportButtons = syncTransportButtons;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[SyncTransportButtons] cargado');
})();
