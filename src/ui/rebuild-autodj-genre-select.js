/**
 * AUTO-MIGRATED: rebuildAutoDjGenreSelect (Fase 3)
 */
(function() {
  'use strict';

  // GRUPOS Y NOMBRES DE PRESENTACIÓN (auditoría 12-15): se agrupaba con la taxonomía del MOTOR
  // (genre-taxonomy.js, cuyo cajón 'world' mete lofi, chill out, new age y clásica en «Mundo / Étnico») y
  // se nombraba con formatAutoDjGenreLabel, que vive en formatters.js y carga DESPUÉS: el selector se
  // construía antes y se quedaba con las claves crudas («Drumandbass», «Sueno», «Acustico») en el
  // catálogo del panel sencillo. genre-display-groups.js (carga antes) es la taxonomía para buscar con el
  // dedo y la tabla de nombres visibles: la comparten este selector, «Añadir estilo…» y el de mezcla.
  function optgroupsDeGeneros(generos, generoMarcado) {
    const grupos = window.agruparGenerosParaInterfaz(generos);
    return grupos.map((grupo) => `<optgroup label="${grupo.titulo}">`
      + grupo.generos.map((genero) => `<option value="${genero.id}"${genero.id === generoMarcado ? " selected" : ""}>${genero.nombre}</option>`).join("")
      + "</optgroup>").join("");
  }

  // JAM SESSION (2026-11-19): un MODO como Aleatorio/Combinar, no un género de POOLS — una banda que se turna y la
  // canción pasa poco a poco al género de cada músico (jam-session.js). El setter lo resuelve al músico que abre.
  const OPCION_JAM = '<option value="jam" title="Una banda que se turna: cada músico toca su estilo y la canción pasa poco a poco al suyo">🎷 Jam session — una banda que se turna</option>';

  function rebuildAutoDjGenreSelect(selectEl, selectedValue, includeMixed = true, includeRotationModes = false) {
    if (!selectEl) return;
    const POOLS = AUTO_COMPOSER_STYLE_POOLS || {};
    const genres = Object.keys(POOLS).filter((genre) => genre !== "mixed");

    let html = "";
    // MODOS DE ROTACIÓN (select Pro #autoComposerGenre): 'auto' (rota estilos) y
    // 'mixed' (combina 2) son MODOS, no géneros, y toda la lógica los detecta por
    // el VALOR de este select (bar-runner shouldRemixGenres, sync del unificado…).
    // BUG cazado 2026-07-13 ("aleatorio no funciona en móvil"): esta reconstrucción
    // los borraba (el HTML estático los traía, el rebuild no) → asignar 'auto'/'mixed'
    // al select fallaba en silencio y el modo quedaba corrupto.
    if (includeRotationModes) {
      html += '<option value="auto">🎲 Auto (Rota géneros)</option>'
        + '<option value="mixed">🎨 Mixed (Combina 2)</option>'
        + OPCION_JAM;
    } else if (includeMixed && Object.prototype.hasOwnProperty.call(POOLS, "mixed")) {
      // "Auto" (mixed) primero, fuera de grupos (es el modo por defecto, no un género).
      html += '<option value="mixed">Auto</option>';
    }
    html += optgroupsDeGeneros(genres, null);
    if (selectEl.innerHTML !== html) {
      selectEl.innerHTML = html;
    }

    const isRotationMode = includeRotationModes && (selectedValue === "auto" || selectedValue === "mixed" || selectedValue === "jam");
    const target = isRotationMode || Object.prototype.hasOwnProperty.call(POOLS, selectedValue)
      ? selectedValue
      : (includeMixed ? "mixed"
        : (includeRotationModes ? "auto" : genres.sort((a, b) => a.localeCompare(b, "es"))[0]));
    if (target) selectEl.value = target;
  }

  // El selector PRINCIPAL del panel DJ (#autoDjGenreUnified) tenía sus <option> escritos A MANO en
  // index.html (lista plana + desactualizada: sin los géneros nuevos) y su propia semántica
  // 'auto'=Aleatorio / 'mixed'=Combinar (distinta del otro selector). Lo reconstruimos dinámicamente
  // desde la lista canónica, AGRUPADO por familia, conservando Aleatorio/Combinar primero → una sola
  // fuente de verdad, siempre completo y navegable. Idempotente (conserva el valor seleccionado).
  function rebuildUnifiedGenreSelectGrouped() {
    const sel = document.getElementById("autoDjGenreUnified");
    if (!sel) return;
    const all = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) ? window.AUTO_COMPOSER_ALL_GENRES : [];
    if (!all.length) return;
    const genres = all.filter((g) => g && g !== "mixed" && g !== "auto");
    const prev = sel.value || "auto";
    const html = '<option value="auto">🎲 Aleatorio</option><option value="mixed">🎨 Combinar</option>' + OPCION_JAM
      + optgroupsDeGeneros(genres, null);
    sel.innerHTML = html;
    sel.value = (prev && sel.querySelector(`option[value="${prev}"]`)) ? prev : "auto";
  }

  window.rebuildAutoDjGenreSelect = rebuildAutoDjGenreSelect;
  rebuildAutoDjGenreSelect.optgroupsDeGeneros = optgroupsDeGeneros;
  window.rebuildUnifiedGenreSelectGrouped = rebuildUnifiedGenreSelectGrouped;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] rebuildAutoDjGenreSelect cargado');
})();
