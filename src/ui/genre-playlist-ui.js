/**
 * VISTA DE ESCRITORIO de la lista de reproducción de géneros (fase 1)
 * ============================================================================
 * Vista fina sobre window.GenrePlaylist (el cerebro está en
 * src/autodj/genre-playlist.js). Pinta la lista, puebla el selector de "añadir"
 * y cablea los controles. Toda la mutación de estado pasa por GenrePlaylist.
 *
 * Delegación en document + render idempotente: el Centro de control re-monta/
 * clona el panel AutoDJ, así que ni los listeners ni el render pueden depender
 * de una instancia concreta del nodo (mismo patrón que autodj-controls.js).
 */
(function () {
  "use strict";

  function genreLabel(genre) {
    if (typeof window.formatAutoDjGenreLabel === "function") return window.formatAutoDjGenreLabel(genre);
    return String(genre || "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  // Opciones de estilos agrupadas como en el selector de estilo (los mismos grupos y nombres:
  // rebuild-autodj-genre-select · optgroupsDeGeneros); las comparten «Añadir estilo…» y la mezcla de
  // cada entrada. 'mixed' se excluye: es la rotación automática, no un estilo concreto para un setlist.
  function opcionesDeEstilos(textoDeLaPrimera, generoExcluido, generoMarcado) {
    const all = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) ? window.AUTO_COMPOSER_ALL_GENRES : [];
    if (!all.length) return "";
    const genres = all.filter((genre) => genre && genre !== "mixed" && genre !== generoExcluido);
    return `<option value="">${textoDeLaPrimera}</option>` + window.rebuildAutoDjGenreSelect.optgroupsDeGeneros(genres, generoMarcado);
  }

  // --- Selector "Añadir estilo…": poblado agrupado por familia desde la lista canónica.
  // Acepta un <select> concreto (lo comparte la vista móvil) o, por defecto, el de escritorio.
  function populateAddSelect(selectEl) {
    const select = selectEl || document.getElementById("autoDjPlaylistAdd");
    if (!select) return;
    const html = opcionesDeEstilos("Añadir estilo…", null, null);
    if (html && select.innerHTML !== html) select.innerHTML = html;
  }

  // Caras de un estilo (la misma fuente que el chip «cara» de la portada); [] si aún no cargó.
  function carasDelEstilo(genre) {
    if (typeof window.recetasDelGenero !== "function") return [];
    try { return window.recetasDelGenero(genre) || []; } catch (_e) { return []; }
  }

  // Cara y mezcla de una entrada: dos desplegables bajo su nombre.
  function opcionesDeLaEntrada(entry) {
    const caras = carasDelEstilo(entry.genre);
    const selectorDeCara = caras.length
      ? `<label class="playlist-opcion" title="Cara del estilo: auto = la sortea el motor">cara `
        + `<select class="playlist-cara" aria-label="Cara de ${esc(genreLabel(entry.genre))}">`
        + `<option value="">auto</option>`
        + caras.map((cara) => `<option value="${esc(cara)}"${cara === entry.cara ? " selected" : ""}>${esc(cara)}</option>`).join("")
        + `</select></label>`
      : "";
    const selectorDeMezcla = `<label class="playlist-opcion" title="Mezcla: otro estilo fundido como alma (30 %)">mezcla `
      + `<select class="playlist-mezcla" aria-label="Mezcla de ${esc(genreLabel(entry.genre))}">`
      + opcionesDeEstilos("sin mezcla", entry.genre, entry.mezcla)
      + `</select></label>`;
    return `<span class="playlist-opciones">${selectorDeCara}${selectorDeMezcla}</span>`;
  }

  function esc(text) {
    return String(text).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  }

  // --- Render de la lista completa desde el snapshot del cerebro.
  function render() {
    const panel = document.getElementById("autoDjPlaylist");
    if (!panel || !window.GenrePlaylist) return;
    const snap = window.GenrePlaylist.snapshot();
    const items = document.getElementById("autoDjPlaylistItems");
    const empty = document.getElementById("autoDjPlaylistEmpty");
    const toggleBtn = document.getElementById("autoDjPlaylistToggleBtn");
    const loopBtn = document.getElementById("autoDjPlaylistLoopBtn");
    const orderSel = document.getElementById("autoDjPlaylistOrder");

    panel.dataset.active = snap.active ? "true" : "false";

    if (items) {
      items.innerHTML = snap.entries.map((entry, index) => {
        const playing = snap.active && index === snap.currentIndex;
        return `<li class="playlist-item${playing ? " playing" : ""}" data-id="${esc(entry.id)}">`
          + `<span class="playlist-cue" aria-hidden="true">${playing ? "▶" : (index + 1)}</span>`
          + `<span class="playlist-name">${esc(genreLabel(entry.genre))}${entry.mezcla ? ` <span class="playlist-con">+ ${esc(genreLabel(entry.mezcla))}</span>` : ""}</span>`
          + `<span class="playlist-item-actions">`
          + `<button type="button" class="playlist-btn" data-act="up" title="Subir" aria-label="Subir">▲</button>`
          + `<button type="button" class="playlist-btn" data-act="down" title="Bajar" aria-label="Bajar">▼</button>`
          + `<button type="button" class="playlist-btn playlist-remove" data-act="remove" title="Quitar" aria-label="Quitar">✕</button>`
          + `</span>`
          + opcionesDeLaEntrada(entry)
          + `</li>`;
      }).join("");
    }

    if (empty) empty.style.display = snap.entries.length ? "none" : "";
    if (toggleBtn) {
      toggleBtn.disabled = snap.entries.length === 0;
      toggleBtn.textContent = snap.active ? "⏹ Detener lista" : "▶ Reproducir lista";
      toggleBtn.classList.toggle("active", snap.active);
    }
    if (loopBtn) loopBtn.classList.toggle("active", snap.loop);
    if (orderSel && orderSel.value !== snap.order) orderSel.value = snap.order;
    const transitionSel = document.getElementById("autoDjPlaylistTransition");
    if (transitionSel && snap.transition && transitionSel.value !== snap.transition) transitionSel.value = snap.transition;
  }

  // --- Cableado por delegación en document (sobrevive al re-montaje del panel).
  document.addEventListener("change", (ev) => {
    const target = ev.target;
    if (!target || !window.GenrePlaylist) return;
    const selectorDeEntrada = typeof target.closest === "function" && target.closest(".playlist-cara, .playlist-mezcla");
    if (selectorDeEntrada) {
      const idDeLaEntrada = selectorDeEntrada.closest(".playlist-item")?.dataset.id;
      if (!idDeLaEntrada) return;
      if (selectorDeEntrada.classList.contains("playlist-cara")) window.GenrePlaylist.setCara(idDeLaEntrada, selectorDeEntrada.value);
      else window.GenrePlaylist.setMezcla(idDeLaEntrada, selectorDeEntrada.value);
      return;
    }
    if (!target.id) return;
    if (target.id === "autoDjPlaylistAdd") {
      if (target.value) { window.GenrePlaylist.add(target.value); target.value = ""; }
    } else if (target.id === "autoDjPlaylistOrder") {
      window.GenrePlaylist.setOrder(target.value);
    } else if (target.id === "autoDjPlaylistTransition") {
      window.GenrePlaylist.setTransition(target.value);
    }
  });

  document.addEventListener("click", (ev) => {
    const target = ev.target;
    if (!target || typeof target.closest !== "function" || !window.GenrePlaylist) return;

    if (target.closest("#autoDjPlaylistLoopBtn")) {
      const snap = window.GenrePlaylist.snapshot();
      window.GenrePlaylist.setLoop(!snap.loop);
      return;
    }
    if (target.closest("#autoDjPlaylistToggleBtn")) {
      window.GenrePlaylist.toggleActive();
      return;
    }
    if (target.closest("#autoDjPlaylistClearBtn")) {
      window.GenrePlaylist.clear();
      return;
    }
    const itemBtn = target.closest(".playlist-btn");
    if (itemBtn) {
      const li = itemBtn.closest(".playlist-item");
      const id = li && li.dataset.id;
      if (!id) return;
      const act = itemBtn.dataset.act;
      if (act === "remove") window.GenrePlaylist.remove(id);
      else if (act === "up") window.GenrePlaylist.move(id, -1);
      else if (act === "down") window.GenrePlaylist.move(id, 1);
    }
  });

  // Re-render cuando el cerebro cambia (incluido el avance automático en cada tema).
  document.addEventListener(window.GenrePlaylist ? window.GenrePlaylist.CHANGE_EVENT : "genre-playlist-changed", render);

  // Poblar el selector de añadir al abrirlo (la lista canónica puede cargar tarde).
  for (const eventType of ["pointerdown", "focusin"]) {
    document.addEventListener(eventType, (ev) => {
      const target = ev.target;
      if (!target || typeof target.closest !== "function") return;
      if (target.closest("#autoDjPlaylistAdd")) populateAddSelect();
    }, true);
  }

  // Init: poblar + primer render en cuanto exista el panel (reintento por orden de <script>).
  (function init(retriesLeft) {
    if (document.getElementById("autoDjPlaylist") && window.GenrePlaylist) {
      populateAddSelect();
      render();
    } else if (retriesLeft > 0) {
      setTimeout(() => init(retriesLeft - 1), 800);
    }
  })(8);

  window.renderGenrePlaylist = render;
  // Compartido con la vista móvil (mobile-dj.js): mismo poblado de estilos.
  window.genrePlaylistAddOptions = populateAddSelect;
})();
