/**
 * MOBILE DJ — vista de reproductor/DJ dedicada para móvil.
 * ============================================================================
 * El DAW de escritorio (timeline/clips/pianoroll/~440 paneles) es impracticable en un
 * teléfono. En móvil lo que se hace es ESCUCHAR y DIRIGIR. Esta shell es una FACHADA táctil
 * a pantalla completa con lo esencial del AutoDJ (play · género · mezcla · energía ·
 * visualizador · info), que NO duplica lógica: cada control espeja el control de escritorio
 * correspondiente y dispara su evento, de modo que los listeners existentes hacen el trabajo.
 *
 * Se activa en móvil (IS_MOBILE_DEVICE o viewport ≤768px). Botón "Avanzado" la oculta y deja el
 * DAW completo accesible. Opt-out total: window.MOBILE_DJ_ENABLED = false.
 * ============================================================================
 */
(function () {
  'use strict';

  const MQ = '(max-width: 768px)';
  let root = null, vizHost = null, vizCanvas = null, vizOriginalParent = null, vizOriginalNext = null;
  let built = false, visible = false;

  function isMobile() {
    // ELECCIÓN EXPLÍCITA DE "AVANZADO": si el usuario pulsó Avanzado (que recarga con
    // ?desktopmode=1 cuando el DOM ya estaba podado) o lo marcó en sesión, la fachada
    // NO debe reaparecer — antes volvía sola porque decide por VIEWPORT (≤768, cierto
    // en el móvil) y el disfraz de escritorio solo apaga IS_MOBILE_DEVICE, no el
    // viewport → "si cambio a avanzado se vuelve solo". Ahora desktopmode manda.
    try {
      if (/[?&]desktopmode=1/.test(location.search)) return false;
      if (window.sessionStorage && sessionStorage.getItem('ngm_dj_advanced') === '1') return false;
      // RADIO-PRIMERO en móvil real (oído 07-18 "sigue cargando la vista de AutoDJ"):
      // la fachada se auto-montaba A LA VEZ que el panel radio y su regla
      // body.mdj-active>*:not(#mobileDj){visibility:hidden} ESCONDÍA la radio (que es
      // hijo directo de body) pese a su z-index máximo. En móvil real la radio es la
      // vista principal → la fachada CEDE, salvo escape ?renderprobe=0 (que también
      // repone #main-content). Mismo gate que el shim del build.
      if (window.__NGM_REAL_MOBILE === true && !/[?&]renderprobe=0\b/.test(location.search)) return false;
      // …y RADIO PEDIDA A MANO: con ?renderprobe=1 el panel de radio se monta en cualquier
      // equipo, pero si la ventana es estrecha (≤768: móvil de escritorio, tablet, ventana
      // a media pantalla) la fachada se montaba igual y lo TAPABA con la misma regla de
      // visibility — el panel existía en el DOM y no se veía. Pedir la radio explícitamente
      // manda sobre la heurística de viewport, igual que manda en el móvil real.
      if (/[?&]renderprobe=1\b/.test(location.search)) return false;
    } catch (_e) { /* sin URL/sessionStorage: seguir con la detección normal */ }
    if (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE) return true;
    try { return window.matchMedia(MQ).matches; } catch (_e) { return window.innerWidth <= 768; }
  }

  // Dispara input+change para que los listeners (delegados en document) del control real reaccionen.
  function fire(el) {
    if (!el) return;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function byId(id) { return document.getElementById(id); }

  function injectStyles() {
    if (byId('mdjStyles')) return;
    const css = `
    #mobileDj{position:fixed;inset:0;z-index:9000;display:none;flex-direction:column;gap:14px;
      padding:16px 16px calc(16px + env(safe-area-inset-bottom));background:radial-gradient(120% 60% at 50% 0%,#0d2a2c,#07131a 60%,#050a0d);
      color:#eafff8;font-family:inherit;overflow-y:auto;-webkit-overflow-scrolling:touch;}
    #mobileDj.mdj-on{display:flex;}
    #mobileDj button,#mobileDj select{font-family:inherit;}   /* los controles nativos no heredan la letra solos */
    body.mdj-active>*:not(#mobileDj):not(.sm-flota-encima){visibility:hidden!important;}
    .mdj-top{display:flex;align-items:center;justify-content:space-between;}
    .mdj-top-botones{display:flex;gap:8px;align-items:center;}
    a.mdj-adv{text-decoration:none;}
    .mdj-logo{display:block;height:24px;width:auto;}   /* la misma marca que la portada de escritorio, no una palabra suelta */
    .mdj-adv{background:transparent;color:#7eb8aa;border:1px solid #1e4a44;border-radius:10px;
      padding:8px 12px;font-size:13px;}
    .mdj-now{text-align:center;}
    .mdj-genre{font-family:'Syne',sans-serif;font-size:32px;font-weight:800;line-height:1.1;}
    .mdj-badges{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;opacity:.8;font-size:12px;}
    .mdj-badges span{background:#0c2128;border:1px solid #1e4a44;color:#b9e0d4;border-radius:20px;padding:3px 10px;}
    .mdj-viz{border-radius:16px;overflow:hidden;min-height:120px;
      display:flex;align-items:center;justify-content:center;background:rgba(42,247,178,.04);}
    .mdj-viz canvas{width:100%!important;height:auto!important;display:block;border:0!important;border-radius:0!important;transition:opacity .4s;}
    /* En pausa el lienzo no pinta nada y quedaba un hueco de 120 px sobre el play: en su lugar,
       la onda en reposo — una línea plana del acento, que es lo que el silencio dibuja. */
    .mdj-viz{position:relative;}
    .mdj-viz::after{content:'';position:absolute;left:12%;right:12%;top:50%;height:2px;margin-top:-1px;border-radius:2px;
      background:linear-gradient(90deg,transparent,#2af7b2 25%,#2af7b2 75%,transparent);
      box-shadow:0 0 12px rgba(42,247,178,.45);opacity:0;transition:opacity .4s;pointer-events:none;}
    #mobileDj.mdj-reposo .mdj-viz canvas{opacity:0;}
    #mobileDj.mdj-reposo .mdj-viz::after{opacity:.55;}
    .mdj-play{align-self:center;flex:0 0 auto;width:84px;height:84px;border-radius:50%;border:none;
      background:#2af7b2;color:#042018;font-size:34px;
      box-shadow:0 0 0 6px rgba(42,247,178,.12),0 10px 30px rgba(42,247,178,.25);}
    .mdj-play.playing{background:transparent;color:#2af7b2;box-shadow:inset 0 0 0 2px #2af7b2,0 0 0 6px rgba(42,247,178,.12);}
    .mdj-ctl{display:flex;flex-direction:column;gap:6px;}
    .mdj-cajon>summary{cursor:pointer;font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:#7eb8aa;padding:6px 0;}
    .mdj-cajon label.cs-chip{text-transform:none;letter-spacing:0;font-size:13px;color:inherit;}
    .mdj-ctl label{font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:#7eb8aa;
      display:flex;justify-content:space-between;}
    .mdj-select{appearance:none;color:#eafff8;border:1px solid #1e4a44;
      border-radius:12px;padding:14px 40px 14px 12px;font-family:inherit;font-size:16px;width:100%;
      /* sin appearance el desplegable no parecía desplegable: la flecha lo devuelve. Con !important
         porque forms-tooltips.css le pone a TODO select un fondo liso con !important. */
      background:#0c2128 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%237eb8aa' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 16px center!important;}
    .mdj-slider{width:100%;height:34px;accent-color:#2af7b2;}
    .mdj-back{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9001;
      display:none;background:#2af7b2;color:#042018;font-weight:700;border:none;border-radius:24px;padding:10px 16px;font-size:13px;
      box-shadow:0 6px 18px rgba(0,0,0,.4);}
    body.mdj-hidden .mdj-back{display:block;}
    /* Lista de reproducción móvil: misma lógica (window.GenrePlaylist), maquillaje táctil. */
    .mdj-pl-items{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
    .mdj-pl-item{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:12px;
      border:1px solid #1e4a44;background:#0c2128;}
    .mdj-pl-item.playing{border-color:#2af7b2;background:#0f2f2c;}
    .mdj-pl-cue{flex:0 0 20px;text-align:center;font-size:13px;color:#7eb8aa;font-variant-numeric:tabular-nums;}
    .mdj-pl-item.playing .mdj-pl-cue{color:#2af7b2;}
    .mdj-pl-name{flex:1 1 auto;font-size:15px;text-transform:capitalize;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .mdj-pl-btn{width:34px;height:34px;border-radius:9px;border:1px solid #1e4a44;background:#0f2a30;
      color:#b9e0d4;font-size:15px;line-height:1;padding:0;}
    .mdj-pl-btn.mdj-pl-remove{color:#ff8a8a;}
    .mdj-pl-empty{color:#7eb8aa;font-size:13px;padding:4px 2px;}
    .mdj-pl-row{display:flex;gap:8px;margin-top:8px;}
    .mdj-pl-chip{flex:1;background:#0c2128;color:#eafff8;border:1px solid #1e4a44;border-radius:12px;
      padding:11px 8px;font-size:14px;text-align:center;appearance:none;}
    .mdj-pl-chip.active{border-color:#2af7b2;color:#2af7b2;background:#0f2f2c;}
    .mdj-pl-primary{background:#2af7b2;border:none;color:#042018;font-weight:700;}
    .mdj-pl-primary:disabled{opacity:.45;}
    `;
    const style = document.createElement('style');
    style.id = 'mdjStyles';
    style.textContent = css;
    document.head.appendChild(style);
  }

  function buildShell() {
    if (built) return;
    injectStyles();
    root = document.createElement('div');
    root.id = 'mobileDj';
    root.innerHTML = `
      <div class="mdj-top">
        <img class="mdj-logo" src="assets/brand/ravero-compact.png" alt="Ravero">
        <span class="mdj-top-botones">
          <a class="mdj-adv" href="apps.html" data-abre-menu-ravero aria-label="Más de Ravero: apps, juegos, aprender, ayuda">☰</a>
          <button class="mdj-adv" id="mdjAdvanced">Estudio ▸</button>
        </span>
      </div>
      <div class="mdj-now">
        <div class="mdj-genre" id="mdjGenreName">—</div>
        <div class="mdj-badges">
          <span id="mdjSection">—</span><span id="mdjScale">—</span><span id="mdjBpm">— BPM</span>
        </div>
      </div>
      <div class="mdj-viz" id="mdjViz"></div>
      <button class="mdj-play" id="mdjPlay" aria-label="Reproducir" aria-pressed="false">▶</button>
      <div class="mdj-ctl">
        <label for="mdjGenre">Género</label>
        <select class="mdj-select" id="mdjGenre"></select>
      </div>
      <div class="mdj-ctl">
        <label for="mdjSecondary">Mezclar con</label>
        <select class="mdj-select" id="mdjSecondary"></select>
      </div>
      <div class="mdj-ctl">
        <label for="mdjBlend">Mezcla <span id="mdjBlendVal">0%</span></label>
        <input class="mdj-slider" id="mdjBlend" type="range" min="0" max="100" value="0">
      </div>
      <div class="mdj-ctl">
        <label for="mdjEnergy">Energía <span id="mdjEnergyVal">50%</span></label>
        <input class="mdj-slider" id="mdjEnergy" type="range" min="0" max="100" value="50">
      </div>
      <div class="mdj-ctl mdj-playlist" id="mdjPlaylist">
        <label>Lista de reproducción <span id="mdjPlaylistHint">un tema por estilo</span></label>
        <ol class="mdj-pl-items" id="mdjPlaylistItems"></ol>
        <select class="mdj-select" id="mdjPlaylistAdd" aria-label="Añadir estilo a la lista"><option value="">➕ Añadir estilo…</option></select>
        <div class="mdj-pl-row">
          <button class="mdj-pl-chip" id="mdjPlaylistLoop" type="button">🔁 Bucle</button>
          <select class="mdj-pl-chip" id="mdjPlaylistOrder" aria-label="Orden">
            <option value="sequential">▦ Secuencial</option>
            <option value="shuffle">🔀 Aleatorio</option>
          </select>
          <select class="mdj-pl-chip" id="mdjPlaylistTransition" aria-label="Transición">
            <option value="smooth">🎚 Suave</option>
            <option value="cut">✂ Corte seco</option>
            <option value="fusion">🧬 Fusión</option>
          </select>
        </div>
        <div class="mdj-pl-row">
          <button class="mdj-pl-chip mdj-pl-primary" id="mdjPlaylistToggle" type="button" disabled>▶ Reproducir</button>
        </div>
      </div>
      <details class="mdj-ctl mdj-cajon" id="mdjCajonTimon"><summary>🧭 Carácter</summary><div id="mdjHuecoTimon"></div></details>
      <details class="mdj-ctl mdj-cajon" id="mdjCajonSesiones"><summary>🗂️ Sesiones</summary><div id="mdjHuecoSesiones"></div></details>
    `;
    document.body.appendChild(root);
    vizHost = byId('mdjViz');

    // Botón flotante para volver desde el modo avanzado.
    const back = document.createElement('button');
    back.className = 'mdj-back';
    back.id = 'mdjBack';
    back.textContent = '◂ Reproductor';
    back.addEventListener('click', () => {
      // Vuelve a la fachada: borra la marca de "avanzado" para que isMobile() la
      // deje mostrarse otra vez. (Si venimos de una recarga a ?desktopmode=1, ese
      // flag de URL seguiría bloqueándola → limpiar también recargando sin él.)
      try { if (window.sessionStorage) sessionStorage.removeItem('ngm_dj_advanced'); } catch (_e) { /* noop */ }
      if (/[?&]desktopmode=1/.test(location.search)) {
        try {
          const u = new URL(location.href); u.searchParams.delete('desktopmode');
          location.replace(u.toString()); return;
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'mobile-dj.js · buildShell'); /* seguir */ }
      }
      document.body.classList.remove('mdj-hidden'); show();
    });
    document.body.appendChild(back);

    wire();
    built = true;
  }

  // Clona las opciones (con optgroups) de un <select> de escritorio al espejo móvil.
  function mirrorOptions(srcId, dstEl) {
    const src = byId(srcId);
    if (!src || !dstEl) return;
    // Asegurar que el select de escritorio esté poblado (sus pobladores son perezosos/delegados).
    if (srcId === 'autoDjGenreUnified' && typeof window.rebuildUnifiedGenreSelectGrouped === 'function' && !src.querySelector('optgroup')) {
      window.rebuildUnifiedGenreSelectGrouped();
    }
    if (/Secondary/.test(srcId) && typeof window.populateSecondaryGenreSelects === 'function'
        && src.options.length < 5) {
      try { window.populateSecondaryGenreSelects(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mobile-dj.js · mirrorOptions'); }
    }
    const want = src.innerHTML;
    if (dstEl.dataset.mirror !== want) {
      dstEl.innerHTML = want;
      dstEl.dataset.mirror = want;
    }
    dstEl.value = src.value;
  }

  function wire() {
    // TIMÓN Y SESIONES (2026-10-13, plan de sesiones): los mismos cajones que la portada (cajon-de-sesiones.js).
    byId('mdjCajonTimon').addEventListener('toggle', (evento) => { if (evento.currentTarget.open) window.CajonDeSesiones?.montarTimon('mdjHuecoTimon'); });
    byId('mdjCajonSesiones').addEventListener('toggle', (evento) => { if (evento.currentTarget.open) window.CajonDeSesiones?.montarSesiones('mdjHuecoSesiones'); });
    const mGenre = byId('mdjGenre'), mSec = byId('mdjSecondary'),
      mBlend = byId('mdjBlend'), mEnergy = byId('mdjEnergy'), mPlay = byId('mdjPlay');

    // Género → espeja autoDjGenreUnified.
    mGenre.addEventListener('change', () => {
      const valorGenero = mGenre.value;
      const d = byId('autoDjGenreUnified'); if (d) { d.value = valorGenero; fire(d); }
      // RESPALDO (bug "sueño en móvil no funciona", medido headless): los listeners del AutoDJ
      // se enganchan tras el primer gesto + poll de 500ms → el change reenviado puede caer en
      // el hueco y PERDERSE (simple-mode reintenta por esto; aquí faltaba). Verificar que el
      // estado tomó el género y, si no, ir por el setter canónico — que ya maneja los géneros
      // virtuales (sueno/orbita → ingravidez + flag de modo).
      setTimeout(() => {
        const st = window.state || {};
        if (valorGenero === 'auto' || valorGenero === 'mixed') return;
        const generoEfectivo = (valorGenero === 'sueno' || valorGenero === 'orbita') ? 'ingravidez' : (valorGenero === 'taller' ? 'industrial' : (valorGenero === 'asia' ? 'world' : (valorGenero === 'dub' ? 'reggae' : valorGenero)));
        const tomado = st.autoComposerGenre === generoEfectivo
          || st.autoComposerPendingGenre === generoEfectivo
          || window.DirectorDeFusion?.generoALaVista?.(st.autoComposerGenre) === generoEfectivo
          || (valorGenero === 'sueno' && st.autoComposerSuenoMode === true)
          || (valorGenero === 'orbita' && st.autoComposerOrbitaMode === true)
          || (valorGenero === 'taller' && st.autoComposerTallerMode === true)
          || (valorGenero === 'asia' && st.autoComposerAsiaMode === true)
          || (valorGenero === 'dub' && st.autoComposerDubMode === true)
          || (valorGenero === 'jam' && window.JamSession?.dirige?.() === true);
        if (!tomado && typeof window.setAutoComposerGenre === 'function') {
          try { window.setAutoComposerGenre(valorGenero); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mobile-dj.js · wire'); /* mejor perderlo que romper */ }
        }
      }, 800);
    });
    // Secundario y mezcla → autoDjSecondaryGenreUnified / autoDjBlendUnified.
    mSec.addEventListener('change', () => {
      const d = byId('autoDjSecondaryGenreUnified'); if (!d) return; d.value = mSec.value; fire(d);
    });
    mBlend.addEventListener('input', () => {
      byId('mdjBlendVal').textContent = mBlend.value + '%';
      const d = byId('autoDjBlendUnified'); if (!d) return;
      // El slider de escritorio puede ser 0-1 o 0-100: respetar su escala.
      const max = Number(d.max) || 100;
      d.value = String(max <= 1 ? (mBlend.value / 100) : mBlend.value); fire(d);
    });
    mEnergy.addEventListener('input', () => {
      byId('mdjEnergyVal').textContent = mEnergy.value + '%';
      const d = byId('autoDjEnergyUnified'); if (!d) return; d.value = mEnergy.value; fire(d);
    });
    // Play/PAUSA → TOGGLE real. BUG (reportado en móvil: "play y luego pause no
    // funciona"): autoDjPlayBtn SOLO arranca/transiciona, nunca PARA → tocar el
    // botón sonando re-disparaba play en vez de pausar. Ahora: si suena, para por
    // la vía real (window.stop); si no, genera+reproduce (autoDjPlayBtn).
    mPlay.addEventListener('click', () => {
      const st = window.state || {};
      if (st.playing) {
        if (typeof window.stop === 'function') window.stop();
        else if (typeof window.togglePlay === 'function') window.togglePlay();
      } else {
        const adj = byId('autoDjPlayBtn');
        if (adj) adj.click();
        else if (typeof window.togglePlay === 'function') window.togglePlay();
        // Modo coche: activar la ruta <audio>+MediaSession DENTRO del gesto
        // (política de autoplay). El grafo ya existe en este punto: el
        // pointerdown de este mismo tap pasó por warmupFromUserGesture.
        if (window.BackgroundPlayback) window.BackgroundPlayback.enable();
      }
      setTimeout(refresh, 120);
    });
    // Avanzado → oculta la shell y muestra el DAW (con botón flotante para volver).
    // Marca la elección en sesión ANTES de hide() para que la fachada no reaparezca
    // sola por el resize/matchMedia (ni tras la recarga a ?desktopmode=1 si el DOM
    // estaba podado). El botón flotante "volver" (mdj-back) la borra.
    byId('mdjAdvanced').addEventListener('click', () => {
      try { if (window.sessionStorage) sessionStorage.setItem('ngm_dj_advanced', '1'); } catch (_e) { /* noop */ }
      hide(); document.body.classList.add('mdj-hidden');
    });

    // --- Lista de reproducción: toda la mutación pasa por window.GenrePlaylist.
    const plAdd = byId('mdjPlaylistAdd'), plItems = byId('mdjPlaylistItems');
    if (typeof window.genrePlaylistAddOptions === 'function') window.genrePlaylistAddOptions(plAdd);
    plAdd.addEventListener('focus', () => {
      if (typeof window.genrePlaylistAddOptions === 'function') window.genrePlaylistAddOptions(plAdd);
    });
    plAdd.addEventListener('change', () => {
      if (window.GenrePlaylist && plAdd.value) { window.GenrePlaylist.add(plAdd.value); plAdd.value = ''; }
    });
    byId('mdjPlaylistLoop').addEventListener('click', () => {
      if (!window.GenrePlaylist) return;
      window.GenrePlaylist.setLoop(!window.GenrePlaylist.snapshot().loop);
    });
    byId('mdjPlaylistOrder').addEventListener('change', (ev) => {
      if (window.GenrePlaylist) window.GenrePlaylist.setOrder(ev.target.value);
    });
    byId('mdjPlaylistTransition').addEventListener('change', (ev) => {
      if (window.GenrePlaylist) window.GenrePlaylist.setTransition(ev.target.value);
    });
    byId('mdjPlaylistToggle').addEventListener('click', () => {
      if (window.GenrePlaylist) window.GenrePlaylist.toggleActive();
    });
    plItems.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.mdj-pl-btn');
      if (!btn || !window.GenrePlaylist) return;
      const li = btn.closest('.mdj-pl-item');
      const id = li && li.dataset.id;
      if (!id) return;
      const act = btn.dataset.act;
      if (act === 'remove') window.GenrePlaylist.remove(id);
      else if (act === 'up') window.GenrePlaylist.move(id, -1);
      else if (act === 'down') window.GenrePlaylist.move(id, 1);
    });
    // Re-render al cambiar el estado (incluye el avance automático por tema).
    document.addEventListener(window.GenrePlaylist ? window.GenrePlaylist.CHANGE_EVENT : 'genre-playlist-changed', () => {
      if (visible) renderPlaylist();
    });
  }

  // Reposiciona el visualizador real dentro de la shell (mismo canvas, su loop sigue dibujando).
  function adoptVisualizer() {
    if (vizCanvas || !vizHost) return;
    const c = byId('visualizerCanvas');
    if (!c) return;
    vizCanvas = c; vizOriginalParent = c.parentNode; vizOriginalNext = c.nextSibling;
    vizHost.appendChild(c);
  }
  function releaseVisualizer() {
    if (!vizCanvas || !vizOriginalParent) { vizCanvas = null; return; }
    try { vizOriginalParent.insertBefore(vizCanvas, vizOriginalNext); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mobile-dj.js · releaseVisualizer'); }
    vizCanvas = null; vizOriginalParent = null; vizOriginalNext = null;
  }

  function plGenreLabel(genre) {
    if (typeof window.formatAutoDjGenreLabel === 'function') return window.formatAutoDjGenreLabel(genre);
    return String(genre || '');
  }
  function plEsc(text) {
    return String(text).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  }

  // Render de la lista desde el cerebro (window.GenrePlaylist). Solo maquillaje:
  // la lógica (orden/bucle/avance) vive en genre-playlist.js, igual que en escritorio.
  let ultimaListaPintada = null;
  function renderPlaylist() {
    if (!window.GenrePlaylist) return;
    const items = byId('mdjPlaylistItems');
    if (!items) return;
    const snap = window.GenrePlaylist.snapshot();
    let html;
    if (snap.entries.length === 0) {
      html = '<li class="mdj-pl-empty">Sin lista: el AutoDJ rota como siempre. Añade estilos para armar tu sesión.</li>';
    } else {
      html = snap.entries.map((entry, index) => {
        const playing = snap.active && index === snap.currentIndex;
        return `<li class="mdj-pl-item${playing ? ' playing' : ''}" data-id="${plEsc(entry.id)}">`
          + `<span class="mdj-pl-cue">${playing ? '▶' : (index + 1)}</span>`
          + `<span class="mdj-pl-name">${plEsc(plGenreLabel(entry.genre))}</span>`
          + `<button type="button" class="mdj-pl-btn" data-act="up" aria-label="Subir">▲</button>`
          + `<button type="button" class="mdj-pl-btn" data-act="down" aria-label="Bajar">▼</button>`
          + `<button type="button" class="mdj-pl-btn mdj-pl-remove" data-act="remove" aria-label="Quitar">✕</button>`
          + `</li>`;
      }).join('');
    }
    // refresh() llama aquí cada 700 ms: reescribir la lista sin cambios cambiaba los botones bajo el dedo y, si caía
    // entre pulsar y soltar, el toque en ▲/▼/✕ se perdía. Solo se repinta si cambió algo.
    if (html !== ultimaListaPintada || !items.firstChild) {
      items.innerHTML = html;
      ultimaListaPintada = html;
    }
    const loop = byId('mdjPlaylistLoop');
    if (loop) loop.classList.toggle('active', snap.loop);
    const order = byId('mdjPlaylistOrder');
    if (order && order.value !== snap.order) order.value = snap.order;
    const transition = byId('mdjPlaylistTransition');
    if (transition && snap.transition && transition.value !== snap.transition) transition.value = snap.transition;
    const toggle = byId('mdjPlaylistToggle');
    if (toggle) {
      toggle.disabled = snap.entries.length === 0;
      toggle.textContent = snap.active ? '⏹ Detener' : '▶ Reproducir';
      toggle.classList.toggle('active', snap.active);
    }
  }

  // Lo que se lee en grande: la clave cruda ('auto' salía como «Auto», 'drum_and_bass' tal
  // cual). Sin género concreto, el texto de la opción elegida (el mismo «Aleatorio» que la
  // portada de escritorio), sin su emoji; si no, la etiqueta legible del formateador común.
  function nombreVisibleDelGenero(clave) {
    if (!clave || clave === 'auto' || clave === 'mixed') {
      const selector = byId('mdjGenre');
      const opcion = selector && selector.selectedOptions && selector.selectedOptions[0];
      const texto = opcion ? opcion.textContent.replace(/^[^\p{L}]+/u, '').trim() : '';
      return texto || 'Aleatorio';
    }
    return typeof window.formatAutoDjGenreLabel === 'function' ? window.formatAutoDjGenreLabel(clave) : String(clave);
  }

  // Refresca info en vivo (género/sección/escala/bpm, estado de play) y valores de los controles.
  function refresh() {
    if (!visible) return;
    const st = window.state || {};
    const gName = byId('mdjGenreName');
    if (gName) gName.textContent = nombreVisibleDelGenero((typeof window.generoALaVista === 'function') ? window.generoALaVista(st.autoComposerGenre) : st.autoComposerGenre);
    const sec = byId('mdjSection'); if (sec) sec.textContent = (byId('autoDjSectionBadge') || {}).textContent || '—';
    const sc = byId('mdjScale'); if (sc) sc.textContent = (byId('autoDjScaleBadge') || {}).textContent || '—';
    const bpm = byId('mdjBpm'); if (bpm) bpm.textContent = (Math.round(Number(st.bpm) || 0) || '—') + ' BPM';
    const play = byId('mdjPlay');
    if (play) {
      const on = !!st.playing;
      play.textContent = on ? '⏸' : '▶';
      play.classList.toggle('playing', on);
      // El lector de pantalla oía siempre «Play»: como en la portada, el nombre dice lo que hará el botón.
      play.setAttribute('aria-label', on ? 'Pausar' : 'Reproducir');
      play.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (root) root.classList.toggle('mdj-reposo', !st.playing);
    mirrorOptions('autoDjGenreUnified', byId('mdjGenre'));
    mirrorOptions('autoDjSecondaryGenreUnified', byId('mdjSecondary'));
    const en = byId('autoDjEnergyUnified');
    if (en) { byId('mdjEnergy').value = en.value; byId('mdjEnergyVal').textContent = en.value + '%'; }
    renderPlaylist();
  }

  function show() {
    buildShell();
    root.classList.add('mdj-on');
    document.body.classList.add('mdj-active');
    visible = true;
    // Shell móvil ⇒ perfil mobile-fast SIEMPRE ("va lentísimo en el Redmi 8"): las
    // simplificaciones de móvil existían pero su gate (innerWidth<700 && perfil
    // 'mobile-fast') casi nunca se cumplía — el perfil solo se ponía por defecto
    // SIN localStorage previo, y el umbral del shell (768) ni coincide. Resultado:
    // fachada móvil con el DAW de escritorio entero vivo detrás. Alinear ambos
    // mundos aquí: si hay shell, hay modo rápido.
    try {
      if ((typeof window.applyWorkspaceProfile === 'function')
          && (typeof workspaceProfilePreset === 'undefined' || workspaceProfilePreset !== 'mobile-fast')) {
        window.applyWorkspaceProfile('mobile-fast');
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'mobile-dj.js · show'); /* la fachada nunca debe romperse por el perfil */ }
    adoptVisualizer();
    refresh();
    // PODA del DOM de escritorio ("en móvil sigue cargando el arrangement y todo"):
    // ocultarlo no basta — el árbol de ~440 paneles sigue costando memoria/estilo.
    // Diferida 6 s: deja terminar los inits del boot (timers de 300-1000 ms) y el
    // primer pintado. Ver src/ui/mobile-dom-prune.js. Opt-out: MOBILE_PRUNE_DOM=false.
    if (window.MOBILE_PRUNE_DOM !== false && !window.__desktopDomPruned) {
      setTimeout(() => {
        try {
          if (visible && typeof window.pruneDesktopDomForMobile === 'function') {
            window.pruneDesktopDomForMobile();
          }
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'mobile-dj.js · show'); /* la poda nunca debe romper la fachada */ }
      }, 6000);
    }
  }
  function hide() {
    // Con el DOM de escritorio ya podado no hay UI completa que revelar: recargar en
    // modo escritorio (?desktopmode=1, shim del deploy) para reconstruirla entera.
    if (window.__desktopDomPruned) {
      try {
        const urlEscritorio = new URL(window.location.href);
        urlEscritorio.searchParams.set('desktopmode', '1');
        window.location.replace(urlEscritorio.toString());
        return;
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'mobile-dj.js · hide'); /* URL rara: seguir con el hide normal */ }
    }
    if (root) root.classList.remove('mdj-on');
    document.body.classList.remove('mdj-active');
    visible = false;
    releaseVisualizer();
    // Al revelar el DAW completo (botón "Avanzado" o viewport de escritorio),
    // ejecutar los inits de UI de escritorio que el boot móvil dejó en cola.
    try { if (typeof window.ensureDesktopUiInitialized === 'function') window.ensureDesktopUiInitialized(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'mobile-dj.js · hide'); /* noop */ }
  }

  function syncToViewport() {
    if (document.body.classList.contains('mdj-hidden')) return; // el usuario eligió modo avanzado
    if (isMobile()) show(); else hide();
  }

  function init() {
    syncToViewport();
    try { window.matchMedia(MQ).addEventListener('change', syncToViewport); } catch (_e) {
      window.addEventListener('resize', syncToViewport);
    }
    setInterval(refresh, 700); // info en vivo mientras la shell está visible
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    setTimeout(init, 0);
  }
})();
