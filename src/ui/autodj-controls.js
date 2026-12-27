/**
 * AutoDJ Controls Module
 * Centraliza todos los event listeners del panel AutoDJ/AutoComposer con cleanup automático
 * para evitar memory leaks por listeners duplicados.
 */

(function () {
  "use strict";

  // ============================================================
  // LISTENER REGISTRY - Tracking y cleanup automático
  // ============================================================

  const listenerRegistry = new Map();
  let isInitialized = false;

  // ============================================================
  // SELECTS DE GÉNERO SECUNDARIO — generados de la lista CANÓNICA
  // Los <option> estáticos de index.html se quedaban CORTOS (15 y 26 de los
  // 53 géneros) cada vez que se añadía un género ("le faltan géneros para
  // mezclar"). Se pueblan ambos selects desde AUTO_COMPOSER_ALL_GENRES,
  // conservando la selección actual. 'mixed' se excluye (es la rotación
  // automática, no un género concreto que mezclar).
  // ============================================================

  function populateSecondaryGenreSelects(retriesLeft = 5) {
    const all = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) ? window.AUTO_COMPOSER_ALL_GENRES : [];
    if (!all.length) {
      // La init de este módulo puede correr ANTES de que cargue auto-composer-config
      // (orden de <script>): reintentar hasta que la lista canónica exista.
      if (retriesLeft > 0) setTimeout(() => populateSecondaryGenreSelects(retriesLeft - 1), 800);
      return;
    }
    const genres = all.filter((g) => g && g !== "mixed");
    for (const selectId of ["autoDjSecondaryGenreUnified", "autoComposerSecondaryGenre"]) {
      const select = document.getElementById(selectId);
      if (!select) continue;
      const current = select.value || "none";
      select.innerHTML = "";
      const noneOption = document.createElement("option");
      noneOption.value = "none";
      noneOption.textContent = "Sin mezcla";
      select.appendChild(noneOption);
      // Mismos grupos y nombres que el selector de estilo (genre-display-groups.js, la taxonomía para
      // buscar con el dedo): antes iban por la familia del MOTOR —lofi y clásica en «Mundo / Étnico»— y
      // con nombres propios de aquí («DnB», «Native American»). Auditoría 12-15.
      for (const grupo of window.agruparGenerosParaInterfaz(genres)) {
        const optgroup = document.createElement("optgroup");
        optgroup.label = grupo.titulo;
        for (const genero of grupo.generos) {
          const option = document.createElement("option");
          option.value = genero.id;
          option.textContent = "+ " + genero.nombre;
          optgroup.appendChild(option);
        }
        select.appendChild(optgroup);
      }
      select.value = (current === "none" || genres.includes(current)) ? current : "none";
    }
  }

  // Población LAZY y DELEGADA (a nivel de document): el Centro de control re-monta/
  // clona el panel DESPUÉS de init() y el select recién montado vuelve a traer los
  // <option> estáticos cortos (la población del init se perdía). Delegando en document
  // funciona sea cual sea la instancia viva del select, justo antes de abrirse.
  for (const eventType of ["pointerdown", "focusin"]) {
    document.addEventListener(eventType, (ev) => {
      const target = ev.target;
      if (!target || typeof target.closest !== "function") return;
      const select = target.closest("#autoDjSecondaryGenreUnified, #autoComposerSecondaryGenre");
      if (!select) return;
      const all = window.AUTO_COMPOSER_ALL_GENRES;
      if (Array.isArray(all) && all.length > 0 && select.options.length < all.length) {
        populateSecondaryGenreSelects();
      }
    }, true);
  }

  // El selector PRINCIPAL del panel DJ (#autoDjGenreUnified) tenía sus <option> ESTÁTICOS (planos +
  // sin los géneros nuevos). Lo reconstruimos agrupado por familia al abrirlo (delegado en document
  // → sobrevive al re-montaje del panel) y una vez al cargar (con reintento hasta que exista la lista).
  for (const eventType of ["pointerdown", "focusin"]) {
    document.addEventListener(eventType, (ev) => {
      const target = ev.target;
      if (!target || typeof target.closest !== "function") return;
      if (!target.closest("#autoDjGenreUnified")) return;
      const sel = document.getElementById("autoDjGenreUnified");
      if (sel && !sel.querySelector("optgroup") && typeof window.rebuildUnifiedGenreSelectGrouped === "function") {
        window.rebuildUnifiedGenreSelectGrouped();
      }
    }, true);
  }
  (function initUnifiedGenreSelect(retriesLeft) {
    if (typeof window.rebuildUnifiedGenreSelectGrouped === "function"
        && Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) && window.AUTO_COMPOSER_ALL_GENRES.length) {
      window.rebuildUnifiedGenreSelectGrouped();
    } else if (retriesLeft > 0) {
      setTimeout(() => initUnifiedGenreSelect(retriesLeft - 1), 800);
    }
  })(6);

  // Listeners DELEGADOS para el 2º género y los sliders de mezcla: los paneles se
  // re-montan (dock) y los listeners por-elemento mueren con la instancia vieja →
  // el usuario cambiaba el select y el state NI SE ENTERABA ("creo que no se
  // mezclan"). La delegación a document sobrevive a cualquier re-montaje. Si el
  // listener por-elemento sigue vivo, esto solo repite escrituras idempotentes.
  // EMOCIÓN de la sesión: chips multi-selección (marca una o varias → el set rota
  // entre ellas; vacío = aleatorio por género). Delegado en document porque el panel
  // se re-monta y mataría un listener por-elemento. Lee TODOS los checkboxes marcados.
  document.addEventListener("change", (ev) => {
    const t = ev.target;
    if (!t || !t.closest || !t.closest("#autoDjEmotionChips")) return;
    const st = window.state;
    if (!st) return;
    const marcadas = Array.from(document.querySelectorAll("#autoDjEmotionChips input[type=checkbox]:checked"))
      .map((cb) => cb.value);
    st.autoComposerSessionEmotions = marcadas;
  });

  document.addEventListener("change", (ev) => {
    const target = ev.target;
    if (!target || !target.id) return;
    if (target.id !== "autoDjSecondaryGenreUnified" && target.id !== "autoComposerSecondaryGenre") return;
    const st = window.state;
    if (!st) return;
    window.Timon?.oyenteCambiaLaMezcla?.(window.SegundoGenero.aLaVista(st), target.value || "none");
    window.RepartoDePapeles?.laManoAbreLaMezcla?.();   // sonando, el alma entra en la raya del compás (reparto-de-papeles.js)
    // Por el setter del segundo género: «taller» se guarda como industrial con su marca (set-auto-composer-genre.js).
    window.SegundoGenero.fijar(st, target.value || "none");
    const otherId = target.id === "autoComposerSecondaryGenre"
      ? "autoDjSecondaryGenreUnified" : "autoComposerSecondaryGenre";
    const other = document.getElementById(otherId);
    if (other && other.value !== target.value) other.value = target.value;
    if (st.autoComposerSecondaryGenre !== "none") {
      // Arranque útil si el slider está a 0 (sin blend la mezcla no hace nada).
      // …y el deslizador lo enseña (12-12: marcaba 0 con la mezcla al 35 %, y al tocarlo saltaba de 35 a lo que dijera el dedo).
      if (!(Number(st.autoComposerGenreBlend) > 0)) { st.autoComposerGenreBlend = 0.35; window.__RelevoDeMezcla?.pintarSliders?.(0.35); }
      if (typeof window.applyBlendedGenreSettings === "function") window.applyBlendedGenreSettings();
    }
    if (typeof window.refreshAutoComposerStatus === "function") {
      window.refreshAutoComposerStatus(st.autoComposerSecondaryGenre === "none"
        ? "sin mezcla"
        : `mezcla + ${window.SegundoGenero.aLaVista(st)} ${Math.round((st.autoComposerGenreBlend || 0) * 100)}%`);
    }
  }, true);
  document.addEventListener("input", (ev) => {
    const target = ev.target;
    if (!target || !target.id) return;
    const st = window.state;
    if (!st) return;
    if (target.id === "autoDjBlendUnified") {
      st.autoComposerGenreBlend = Math.max(0, Math.min(100, Number(target.value) || 0)) / 100;
    } else if (target.id === "autoComposerGenreBlend") {
      st.autoComposerGenreBlend = Math.max(0, Math.min(1, Number(target.value) || 0));
      // El slider del panel Pro solo escribía el estado: la mezcla no se oía hasta el siguiente
      // tick de variación (el slider unificado sí aplica en cada movimiento). Mismo trato (2026-10-05).
      const etiquetaPro = document.getElementById("autoComposerGenreBlendValue");
      if (etiquetaPro) etiquetaPro.textContent = `${Math.round(st.autoComposerGenreBlend * 100)}%`;
      if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla();
      const unificado = document.getElementById("autoDjBlendUnified");
      if (unificado) unificado.value = String(Math.round(st.autoComposerGenreBlend * 100));
      if (st.autoComposerSecondaryGenre && st.autoComposerSecondaryGenre !== "none"
          && typeof window.applyBlendedGenreSettings === "function") {
        window.applyBlendedGenreSettings();
      }
    }
  }, true);

  /**
   * Registra un listener con tracking automático para cleanup.
   * @param {string} elementId - ID del elemento DOM
   * @param {string} eventType - Tipo de evento (click, input, change)
   * @param {Function} handler - Función manejadora
   * @returns {boolean} true si se registró exitosamente
   */
  function registerListener(elementId, eventType, handler) {
    const element = document.getElementById(elementId);
    if (!element) {
      return false;
    }

    const registryKey = `${elementId}:${eventType}`;

    // Remover listener previo si existe
    const previousEntry = listenerRegistry.get(registryKey);
    if (previousEntry) {
      previousEntry.element.removeEventListener(eventType, previousEntry.handler);
    }

    // Registrar nuevo listener
    element.addEventListener(eventType, handler);
    listenerRegistry.set(registryKey, { element, handler, eventType });

    return true;
  }

  /**
   * Registra listeners en múltiples elementos con querySelectorAll
   * @param {string} selector - Selector CSS
   * @param {string} eventType - Tipo de evento
   * @param {Function} handlerFactory - Función que recibe el elemento y retorna el handler
   * @returns {number} Número de listeners registrados
   */
  function registerListenerAll(selector, eventType, handlerFactory) {
    const elements = document.querySelectorAll(selector);
    let count = 0;

    elements.forEach((element, index) => {
      const handler = handlerFactory(element, index);
      const registryKey = `${selector}[${index}]:${eventType}`;

      const previousEntry = listenerRegistry.get(registryKey);
      if (previousEntry) {
        previousEntry.element.removeEventListener(eventType, previousEntry.handler);
      }

      element.addEventListener(eventType, handler);
      listenerRegistry.set(registryKey, { element, handler, eventType });
      count++;
    });

    return count;
  }

  /**
   * Remueve todos los listeners registrados
   */
  function removeAllListeners() {
    listenerRegistry.forEach(({ element, handler, eventType }) => {
      element.removeEventListener(eventType, handler);
    });
    listenerRegistry.clear();
  }

  // ============================================================
  // GRUPO 1: AutoDJ Header y Toggle Controls
  // ============================================================

  function setupHeaderControls() {
    registerListener("autoDjHeaderBtn", "click", () => {
      if (typeof toggleAutoDjFromHeader === "function") {
        toggleAutoDjFromHeader();
      }
    });

    registerListener("toggleAutoDjDiagBtn", "click", () => {
      if (typeof setAutoDjDiagnosticsExpanded === "function" && typeof autoDjDiagnosticsExpanded !== "undefined") {
        setAutoDjDiagnosticsExpanded(!autoDjDiagnosticsExpanded);
      }
    });

    registerListener("autoComposerSongFormCycleBtn", "click", () => {
      if (typeof cycleAutoComposerSongForm === "function") {
        cycleAutoComposerSongForm();
      }
    });

    registerListener("autoDjSimpleProToggleBtn", "click", () => {
      if (typeof handleAutoDjModeToggleClick === "function") {
        handleAutoDjModeToggleClick();
      }
    });

    registerListener("autoDjToolbarModeBtn", "click", () => {
      if (typeof handleAutoDjModeToggleClick === "function") {
        handleAutoDjModeToggleClick();
      }
    });
  }

  // ============================================================
  // GRUPO 2: AutoDJ Simple Panel
  // ============================================================

  function setupSimplePanelControls() {
    registerListener("autoDjSimplePrompt", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoDjSimplePrompt = String(event.target.value || "");
      }
    });

    registerListener("autoDjSimplePrompt", "keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        const promptValue = document.getElementById("autoDjSimplePrompt")?.value || "";
        const templateValue = typeof getAutoDjSimpleTemplateInputValue === "function"
          ? getAutoDjSimpleTemplateInputValue() : "";
        const genreValue = document.getElementById("autoDjSimpleGenre")?.value || "mixed";
        const bpmValue = Number(document.getElementById("autoDjSimpleBpm")?.value);
        const barsValue = Number(document.getElementById("autoDjSimpleBars")?.value);
        if (typeof applyAutoDjSimpleRecipe === "function") {
          applyAutoDjSimpleRecipe({ prompt: promptValue, template: templateValue, genre: genreValue, bpm: bpmValue, bars: barsValue });
        }
      }
    });

    registerListener("autoDjSimpleGenerateBtn", "click", () => {
      const promptValue = document.getElementById("autoDjSimplePrompt")?.value || "";
      const templateValue = typeof getAutoDjSimpleTemplateInputValue === "function"
        ? getAutoDjSimpleTemplateInputValue() : "";
      const genreValue = document.getElementById("autoDjSimpleGenre")?.value || "mixed";
      const bpmValue = Number(document.getElementById("autoDjSimpleBpm")?.value);
      const barsValue = Number(document.getElementById("autoDjSimpleBars")?.value);
      if (typeof applyAutoDjSimpleRecipe === "function") {
        applyAutoDjSimpleRecipe({ prompt: promptValue, template: templateValue, genre: genreValue, bpm: bpmValue, bars: barsValue });
      }
    });

    registerListener("autoDjSimpleSurpriseBtn", "click", () => {
      const templateValue = typeof getAutoDjSimpleTemplateInputValue === "function"
        ? getAutoDjSimpleTemplateInputValue() : "";
      const barsValue = Number(document.getElementById("autoDjSimpleBars")?.value);
      if (typeof applyAutoDjSimpleRecipe === "function") {
        applyAutoDjSimpleRecipe({ surprise: true, template: templateValue, bars: barsValue });
      }
    });

    registerListener("autoDjSimpleVariationBtn", "click", () => {
      const promptValue = document.getElementById("autoDjSimplePrompt")?.value || state?.autoDjSimplePrompt || "";
      const templateValue = typeof getAutoDjSimpleTemplateInputValue === "function"
        ? getAutoDjSimpleTemplateInputValue() : "";
      const genreValue = document.getElementById("autoDjSimpleGenre")?.value || state?.autoComposerGenre || "mixed";
      const barsValue = Number(document.getElementById("autoDjSimpleBars")?.value || state?.autoDjSimpleBars);
      if (typeof applyAutoDjSimpleRecipe === "function") {
        applyAutoDjSimpleRecipe({ prompt: promptValue, template: templateValue, genre: genreValue, bars: barsValue, variation: true });
      }
    });

    registerListener("autoDjSimpleEnergyBtn", "click", () => {
      const promptValue = document.getElementById("autoDjSimplePrompt")?.value || state?.autoDjSimplePrompt || "";
      const templateValue = typeof getAutoDjSimpleTemplateInputValue === "function"
        ? getAutoDjSimpleTemplateInputValue() : "";
      const genreValue = document.getElementById("autoDjSimpleGenre")?.value || state?.autoComposerGenre || "mixed";
      const barsValue = Number(document.getElementById("autoDjSimpleBars")?.value || state?.autoDjSimpleBars);
      if (typeof applyAutoDjSimpleRecipe === "function") {
        applyAutoDjSimpleRecipe({ prompt: promptValue, template: templateValue, genre: genreValue, bars: barsValue, energyBoost: true });
      }
    });

    registerListener("autoDjSimpleSongBtn", "click", () => {
      if (typeof generateFullSongWithStructure === "function") {
        generateFullSongWithStructure();
      }
    });

    registerListener("autoDjSimpleToAiBtn", "click", () => {
      if (typeof sendAutoDjSimplePromptToAiChat === "function") {
        sendAutoDjSimplePromptToAiChat();
      }
    });

    registerListener("autoDjSimpleGenre", "change", (event) => {
      const genreValue = String(event.target.value || "mixed");
      const bpmElement = document.getElementById("autoDjSimpleBpm");
      if (bpmElement && typeof getAutoDjSimpleGenreDefaultBpm === "function") {
        const currentBpm = Number(bpmElement.value);
        const currentGenreDefaultBpm = typeof state !== "undefined"
          ? getAutoDjSimpleGenreDefaultBpm(state.autoComposerGenre) : 0;
        if (!currentBpm || currentBpm === currentGenreDefaultBpm) {
          bpmElement.value = String(getAutoDjSimpleGenreDefaultBpm(genreValue));
        }
      }
      // BUG "el género rota aunque lo elija (no aleatorio)": este desplegable SOLO
      // ajustaba el BPM — no fijaba state.autoComposerGenre ni el manual-lock ni
      // sincronizaba con el resto de selectores. Resultado: el AutoDJ seguía rotando de
      // género porque el lock nunca se ponía. Propagamos al select pro (#autoComposerGenre),
      // cuyo handler fija autoComposerGenre + autoComposerGenreManualLock (igual que hace
      // el selector unificado autoDjGenreUnified).
      const proSelect = document.getElementById("autoComposerGenre");
      if (proSelect && proSelect.value !== genreValue) {
        proSelect.value = genreValue;
        proSelect.dispatchEvent(new Event("change"));
      }
    });

    registerListener("autoDjSimpleTemplate", "change", (event) => {
      if (typeof normalizeAutoDjSimpleTemplate !== "function") return;
      const templateValue = normalizeAutoDjSimpleTemplate(event.target.value);
      if (typeof state !== "undefined") {
        state.autoDjSimpleTemplate = templateValue;
      }
      if (typeof applyAutoDjSimpleTemplatePreset === "function") {
        applyAutoDjSimpleTemplatePreset(templateValue, { applySongForm: true });
      }
      const proTemplateSelect = document.getElementById("autoDjSimpleTemplatePro");
      if (proTemplateSelect && proTemplateSelect.value !== templateValue) {
        proTemplateSelect.value = templateValue;
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus(`template ${templateValue}`);
    });

    registerListener("autoDjSimpleTemplatePro", "change", (event) => {
      if (typeof normalizeAutoDjSimpleTemplate !== "function") return;
      const templateValue = normalizeAutoDjSimpleTemplate(event.target.value);
      if (typeof state !== "undefined") {
        state.autoDjSimpleTemplate = templateValue;
      }
      if (typeof applyAutoDjSimpleTemplatePreset === "function") {
        applyAutoDjSimpleTemplatePreset(templateValue, { applySongForm: true });
      }
      const simpleTemplateSelect = document.getElementById("autoDjSimpleTemplate");
      if (simpleTemplateSelect && simpleTemplateSelect.value !== templateValue) {
        simpleTemplateSelect.value = templateValue;
      }
      if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
      if (typeof refreshAutoComposerStatus === "function") refreshAutoComposerStatus(`template ${templateValue}`);
    });

    registerListener("autoDjSimpleBars", "change", (event) => {
      if (typeof state !== "undefined" && typeof normalizeAutoDjSimpleBars === "function") {
        state.autoDjSimpleBars = normalizeAutoDjSimpleBars(event.target.value);
      }
    });
  }

  // ============================================================
  // GRUPO 3: AutoDJ Unified Panel
  // ============================================================

  function setupUnifiedPanelControls() {
    // Selector de nivel (Básico/Normal/Pro)
    registerListenerAll(".auto-dj-level-selector .level-btn", "click", (btn) => {
      return () => {
        const levelValue = btn.dataset.level;
        const panelElement = document.getElementById("autoDjUnifiedPanel");
        if (panelElement) panelElement.dataset.level = levelValue;
        document.querySelectorAll(".auto-dj-level-selector .level-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        try { localStorage.setItem("autoDjLevel", levelValue); } catch {}
      };
    });

    // Género unificado, energía y PLAY: delegados a nivel de MÓDULO (fuera de
    // esta función) — ver el bloque "CONTROLES UNIFICADOS DELEGADOS" arriba.
    // El workspace re-monta/clona el panel DESPUÉS de init() y los listeners
    // por-elemento morían con la instancia vieja: la fachada móvil (mobile-dj)
    // dispara esos controles por eventos y nadie respondía ("aleatorio no
    // funciona en móvil", 2026-07-13).

    // Botón sorpresa
    registerListener("autoDjSurpriseBtn", "click", () => {
      if (typeof applyAutoDjSimpleRecipe === "function") {
        applyAutoDjSimpleRecipe({ surprise: true });
      }
      if (typeof state !== "undefined" && !state.playing && typeof window.start === "function") {
        window.start();
      }
    });
    return setupUnifiedPanelControlsRest();
  }

  // ============================================================
  // CONTROLES UNIFICADOS DELEGADOS (a nivel de módulo, UNA vez)
  // ============================================================
  // El workspace re-monta/clona el panel AutoDJ después de init() → los
  // listeners por-elemento (registerListener) mueren con la instancia vieja.
  // La fachada móvil (mobile-dj) espeja play/género/energía disparando eventos
  // sobre estos controles: con los listeners muertos "no funciona nada" en
  // móvil (cazado 2026-07-13 con el modo aleatorio). Delegar en document
  // sobrevive a cualquier re-montaje; a nivel de módulo se adjuntan UNA sola
  // vez (refresh()/init() no los duplican). Mismo patrón que los selects
  // secundarios delegados de arriba.
  document.addEventListener("change", (event) => {
    const target = event.target;
    if (!target || target.id !== "autoDjGenreUnified") return;
    const genreValue = target.value;
    const proSelect = document.getElementById("autoComposerGenre");
    const simpleSelect = document.getElementById("autoDjSimpleGenre");
    // «ELIJO UN GÉNERO Y SE CAMBIA SOLO» (2026-10-18, usuario). Comparar solo con el select Pro no basta:
    // al cargar, el Pro puede enseñar el género de la sesión anterior con el motor aún en «auto». Elegir
    // ese mismo estilo aquí no avisaba a nadie, el motor seguía en auto y al dar a sonar sorteaba otro
    // (cazado en headless: techno elegido → flamenco). Se avisa también si el MOTOR no está en lo elegido.
    // Aleatorio/Combinar quedan como antes: reelegirlos sonando no debe volver a sortear.
    const motorEnOtroGenero = !/^(auto|mixed)$/.test(genreValue)
      && String(window.DirectorDeFusion?.generoALaVista?.((window.state || {}).autoComposerGenre) ?? (window.state || {}).autoComposerGenre ?? "") !== genreValue;
    if (proSelect && (proSelect.value !== genreValue || motorEnOtroGenero)) {
      proSelect.value = genreValue;
      proSelect.dispatchEvent(new Event("change"));
    }
    if (simpleSelect && simpleSelect.value !== genreValue) {
      simpleSelect.value = genreValue;
    }
    sincronizarVisibilidadFusionDura();
  }, true);

  // ── CUÁNTO DURA UNA PAREJA DE ESTILOS EN "COMBINAR" ──────────────────────────
  // El knob window.MIXED_REMIX_SONGS existía pero solo desde la consola. Aquí se le da
  // control visible. Ojo a lo que gobierna: NO cuánto dura una canción (eso no cambia; el
  // reroll de variación sigue corriendo en cada frontera y cada tema es distinto), sino
  // cuántas canciones seguidas se sostiene LA MISMA PAREJA de géneros antes de rotar.
  const CLAVE_FUSION_DURA = "autoDjMixedRemixSongs";

  // Solo tiene sentido con Combinar elegido: en el resto de modos no hay pareja que sostener,
  // y un control que no hace nada visible es peor que no tenerlo.
  function sincronizarVisibilidadFusionDura() {
    const etiqueta = document.getElementById("autoDjMixedSongsLabel");
    if (!etiqueta) return;
    // Vale que lo diga CUALQUIERA de los dos selectores, no el primero que exista: el
    // unificado sincroniza al Pro cuando cambia, pero no al revés, así que preguntar solo al
    // unificado dejaba el control escondido al elegir Combinar desde el panel Pro (cazado al
    // probarlo en el navegador, no leyendo el código).
    const modoUnificado = document.getElementById("autoDjGenreUnified")?.value || "";
    const modoPro = document.getElementById("autoComposerGenre")?.value || "";
    etiqueta.hidden = !(modoUnificado === "mixed" || modoPro === "mixed");
  }

  function aplicarFusionDura(cancionesPorPareja, persistir) {
    const n = Math.max(1, Math.min(12, Math.round(Number(cancionesPorPareja) || 1)));
    window.MIXED_REMIX_SONGS = n;
    // Al cambiar la cadencia, el contador vuelve a cero: si no, pasar de 6 a 2 con cinco
    // canciones ya contadas rotaría en la siguiente frontera y el control parecería roto.
    if (window.state) window.state.__autoDjMixedCancionesDelPar = 0;
    if (persistir) {
      try { localStorage.setItem(CLAVE_FUSION_DURA, String(n)); } catch (_e) { /* modo privado */ }
    }
    return n;
  }

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (!target) return;
    if (target.id === "autoDjMixedSongs") { aplicarFusionDura(target.value, true); return; }
    // El modo también se puede cambiar desde el selector Pro, que no pasa por el handler
    // del unificado: sin esto, elegir Combinar allí dejaba el control escondido.
    if (target.id === "autoComposerGenre") sincronizarVisibilidadFusionDura();
  }, true);

  // Restaurar la preferencia guardada (y dejar el select coherente con ella).
  (function restaurarFusionDura() {
    let guardado = null;
    try { guardado = localStorage.getItem(CLAVE_FUSION_DURA); } catch (_e) { /* modo privado */ }
    const n = aplicarFusionDura(guardado || 1, false);
    const aplicarAlSelect = () => {
      const select = document.getElementById("autoDjMixedSongs");
      if (select) select.value = String(n);
      sincronizarVisibilidadFusionDura();
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", aplicarAlSelect, { once: true });
    } else {
      aplicarAlSelect();
    }
  })();

  document.addEventListener("input", (event) => {
    const target = event.target;
    if (!target || target.id !== "autoDjEnergyUnified") return;
    const energyValue = Number(target.value) / 100;
    if (typeof state !== "undefined") {
      state.autoComposerIntensity = energyValue;
    }
    const valueElement = document.getElementById("autoDjEnergyUnifiedValue");
    if (valueElement) valueElement.textContent = `${target.value}%`;
    const intensityInput = document.getElementById("autoComposerIntensity");
    if (intensityInput) intensityInput.value = energyValue;
    // (rama applyAutoComposerIntensity eliminada: nunca existió; el AutoDJ lee
    // state.autoComposerIntensity en cada ciclo, el sync de arriba ES la aplicación)
  }, true);

  // Botón principal de reproducir/generar (el control que pulsa el play de la
  // fachada móvil).
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== "function" || !target.closest("#autoDjPlayBtn")) return;
    {
      const genreValue = document.getElementById("autoDjGenreUnified")?.value || "auto";
      const energyValue = Number(document.getElementById("autoDjEnergyUnified")?.value || 50) / 100;
      const wasPlaying = typeof state !== "undefined" ? state.playing : false;
      const previousGenre = typeof state !== "undefined" ? state.autoComposerGenre : null;
      const genreChanged = previousGenre && previousGenre !== genreValue && genreValue !== "auto" && genreValue !== "mixed";

      // Sincronizar género
      const proSelect = document.getElementById("autoComposerGenre");
      const simpleSelect = document.getElementById("autoDjSimpleGenre");
      if (proSelect && proSelect.value !== genreValue) {
        proSelect.value = genreValue;
        proSelect.dispatchEvent(new Event("change"));
      }
      if (simpleSelect && simpleSelect.value !== genreValue) {
        simpleSelect.value = genreValue;
      }

      if (typeof state !== "undefined") {
        state.autoComposerIntensity = energyValue;
        if (!state.autoComposerEnabled) {
          // Por el SETTER canónico (oído 2026-07-10 "la duración ha dejado de
          // funcionar"): la escritura directa se saltaba armAutoDjSessionTimer
          // (el temporizador no se armaba al arrancar con ESTE botón) además del
          // lock del panel de armonía y el reset de flags.
          if (typeof window.setAutoComposerEnabled === "function") {
            window.setAutoComposerEnabled(true);
          } else {
            state.autoComposerEnabled = true;
          }
          if (typeof refreshAutoComposerControls === "function") refreshAutoComposerControls();
        }
      }

      if (wasPlaying && genreChanged) {
        if (typeof showToast === "function") {
          showToast(`🎛 Mezclando hacia ${genreValue.toUpperCase()}...`, { duration: 2000, key: "dj-transition" });
        }
        if (typeof Transitions !== "undefined" && Transitions.initiateGenreTransition) {
          Transitions.initiateGenreTransition(previousGenre, genreValue, { userInitiated: true });
        } else if (typeof initiateGenreTransition === "function") {
          initiateGenreTransition(previousGenre, genreValue, { userInitiated: true });
        }
        if (typeof applyAutoDjSimpleRecipe === "function") {
          applyAutoDjSimpleRecipe({ genre: genreValue, energyLevel: energyValue, smoothTransition: true });
        }
      } else {
        if (typeof applyAutoDjSimpleRecipe === "function") {
          // arranqueDelPlay: el ▶ no pisa el tempo, la escala ni la mezcla de la canción ya
          // sorteada (simple-recipe.js). Con la música sonando es una regeneración y va entera.
          applyAutoDjSimpleRecipe({ genre: genreValue, energyLevel: energyValue, arranqueDelPlay: !wasPlaying });
        }
        if (!wasPlaying && typeof window.start === "function") {
          window.start();
        }
      }
    }
  }, true);

  // Resto de controles por-elemento del panel unificado (BPM/bars/variación/
  // secundario/blend…): la fachada móvil NO los dispara directamente (los que
  // sí, están delegados arriba), así que el registro re-ejecutable por
  // refresh() les basta.
  function setupUnifiedPanelControlsRest() {
    // Sincronizar BPM unificado
    registerListener("autoDjBpmUnified", "change", (event) => {
      const bpmValue = Number(event.target.value);
      if (bpmValue >= 60 && bpmValue <= 200) {
        // FIX dead-call: setMasterBpm nunca existió; applyBpm es la ruta real
        // (state.bpm + tempo/hub UI + ArrangementHub/TransportSubsystem).
        if (typeof applyBpm === "function") applyBpm(bpmValue);
        else if (typeof state !== "undefined") state.bpm = bpmValue;
        const simpleBpm = document.getElementById("autoDjSimpleBpm");
        if (simpleBpm) simpleBpm.value = bpmValue;
      }
    });

    // Sincronizar Bars unificado
    registerListener("autoDjBarsUnified", "change", (event) => {
      const barsValue = Number(event.target.value);
      if (typeof state !== "undefined") {
        state.autoComposerBars = barsValue;
        state.autoDjSimpleBars = barsValue;
      }
      const simpleBars = document.getElementById("autoDjSimpleBars");
      if (simpleBars) simpleBars.value = barsValue;
    });

    // Variación unificada
    registerListener("autoDjVariationUnified", "input", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerVariationRate = Number(event.target.value) / 100;
      }
    });

    // Género secundario unificado
    // (las opciones de ambos selects las puebla populateSecondaryGenreSelects
    //  desde la lista canónica — los <option> estáticos se quedaban cortos)
    registerListener("autoDjSecondaryGenreUnified", "change", (event) => {
      if (typeof state !== "undefined") {
        window.Timon?.oyenteCambiaLaMezcla?.(window.SegundoGenero.aLaVista(state), event.target.value || "none");
        window.SegundoGenero.fijar(state, event.target.value);
      }
      const proSecondary = document.getElementById("autoComposerSecondaryGenre");
      if (proSecondary) proSecondary.value = event.target.value;
      if (event.target.value !== "none") {
        // Usa el % del slider unificado si existe (en vez del 0.35 fijo de antes).
        const blendSlider = document.getElementById("autoDjBlendUnified");
        const pct = blendSlider ? (Number(blendSlider.value) || 35) : 35;
        if (typeof state !== "undefined") state.autoComposerGenreBlend = pct / 100;
        if (typeof applyBlendedGenreSettings === "function") {
          applyBlendedGenreSettings();
        }
      }
    });

    // Slider de MEZCLA del panel simple (barra %). Mueve la cantidad del 2º género en
    // vivo y espeja al slider del panel Pro.
    registerListener("autoDjBlendUnified", "input", (event) => {
      if (typeof state === "undefined") return;
      const pct = Math.max(0, Math.min(100, Number(event.target.value) || 0));
      state.autoComposerGenreBlend = pct / 100;
      const disp = document.getElementById("autoDjBlendUnifiedValue");
      if (disp) disp.textContent = `${Math.round(pct)}%`;
      const proSlider = document.getElementById("autoComposerGenreBlend");
      if (proSlider) proSlider.value = String(state.autoComposerGenreBlend);
      const proVal = document.getElementById("autoComposerGenreBlendValue");
      if (proVal) proVal.textContent = `${Math.round(pct)}%`;
      if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla();
      if (state.autoComposerSecondaryGenre && state.autoComposerSecondaryGenre !== "none"
          && typeof applyBlendedGenreSettings === "function") {
        applyBlendedGenreSettings();
      }
    });

    // Botones de acción rápida
    registerListener("autoDjVariationBtn", "click", () => {
      if (typeof applyAutoDjSimpleRecipe === "function") {
        applyAutoDjSimpleRecipe({ variation: true });
      }
    });

    registerListener("autoDjMoreEnergyBtn", "click", () => {
      const currentEnergy = Number(document.getElementById("autoDjEnergyUnified")?.value || 50);
      const newEnergy = Math.min(100, currentEnergy + 15);
      const energySlider = document.getElementById("autoDjEnergyUnified");
      const energyValueEl = document.getElementById("autoDjEnergyUnifiedValue");
      if (energySlider) energySlider.value = newEnergy;
      if (energyValueEl) energyValueEl.textContent = `${newEnergy}%`;
      if (typeof state !== "undefined") state.autoComposerIntensity = newEnergy / 100;
      if (typeof applyAutoDjSimpleRecipe === "function") {
        applyAutoDjSimpleRecipe({ energyBoost: true });
      }
    });

    registerListener("autoDjDropBtn", "click", () => {
      if (typeof triggerAutoComposerDropNow === "function") {
        triggerAutoComposerDropNow();
      }
    });

    registerListener("autoDjBreakBtn", "click", () => {
      // (triggerAutoComposerBreak nunca existió; el "fallback" del dip de
      // intensidad ES la implementación real del botón Break desde siempre)
      if (typeof state !== "undefined") {
        const prevIntensity = state.autoComposerIntensity;
        state.autoComposerIntensity = 0.1;
        setTimeout(() => { state.autoComposerIntensity = prevIntensity; }, 4000);
        if (typeof showToast === "function") {
          showToast("🔇 Break de 4 segundos", { duration: 2000 });
        }
      }
    });

    // Feedback human-in-the-loop: el usuario puntúa el groove que suena y el GA lo
    // recuerda entre sesiones (👍 lo refuerza como élite, 👎 lo veta). Llama a las
    // funciones que YA existían en CreativityEngine; si no está cargado, no hace nada.
    registerListener("autoDjLikeBtn", "click", () => {
      if (window.CreativityEngine && typeof window.CreativityEngine.userLikesThis === "function") {
        window.CreativityEngine.userLikesThis();
        if (typeof showToast === "function") {
          showToast("👍 Guardado: el AutoDJ reforzará este groove", { duration: 2200 });
        }
      } else if (typeof showToast === "function") {
        showToast("El motor creativo aún no está listo", { duration: 1800 });
      }
    });

    registerListener("autoDjDislikeBtn", "click", () => {
      if (window.CreativityEngine && typeof window.CreativityEngine.userDislikesThis === "function") {
        window.CreativityEngine.userDislikesThis();
        if (typeof showToast === "function") {
          showToast("👎 Anotado: el AutoDJ evitará este groove", { duration: 2200 });
        }
      } else if (typeof showToast === "function") {
        showToast("El motor creativo aún no está listo", { duration: 1800 });
      }
    });

    // Toggles de funciones (Pro)
    registerListener("autoDjAutoInstrumentBtn", "click", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerAutoInstrumentEnabled = !state.autoComposerAutoInstrumentEnabled;
        event.target.classList.toggle("active", state.autoComposerAutoInstrumentEnabled);
      }
    });

    registerListener("autoDjEvolutionBtn", "click", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerEvolveEnabled = !state.autoComposerEvolveEnabled;
        event.target.classList.toggle("active", state.autoComposerEvolveEnabled);
      }
    });

    registerListener("autoDjThereminBtn", "click", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerThereminEnabled = !state.autoComposerThereminEnabled;
        event.target.classList.toggle("active", state.autoComposerThereminEnabled);
      }
    });

    registerListener("autoDjSawbladeBtn", "click", (event) => {
      if (typeof state !== "undefined") {
        state.autoComposerSawbladeEnabled = !state.autoComposerSawbladeEnabled;
        event.target.classList.toggle("active", state.autoComposerSawbladeEnabled);
      }
    });

    // Prompt unificado (Pro)
    registerListener("autoDjPromptUnified", "change", (event) => {
      if (typeof state !== "undefined") {
        state.autoDjSimplePrompt = event.target.value;
      }
      const simplePrompt = document.getElementById("autoDjSimplePrompt");
      if (simplePrompt) simplePrompt.value = event.target.value;
    });
  }

  // ============================================================
  // GRUPO 4: AutoComposer Toggle Buttons
  // ============================================================

  // Toggles extraidos a src/ui/autodj-toggles.js (~310 lineas).
  function setupAutoComposerToggles() {
    if (typeof window.setupAutoDjComposerToggles === "function") {
      window.setupAutoDjComposerToggles(registerListener);
    }
  }

  // Setups extraidos a src/ui/autodj-setups.js (~560 lineas: selects + sliders + energy presets).
  function setupAutoComposerSelects() {
    if (typeof window.setupAutoDjComposerSelects === "function") {
      window.setupAutoDjComposerSelects(registerListener);
    }
  }

  function setupAutoComposerSliders() {
    if (typeof window.setupAutoDjComposerSliders === "function") {
      window.setupAutoDjComposerSliders(registerListener);
    }
  }

  function setupEnergyAndSetPresets() {
    if (typeof window.setupAutoDjEnergyAndSetPresets === "function") {
      window.setupAutoDjEnergyAndSetPresets(registerListener);
    }
  }

  // ============================================================
  // API PÚBLICA
  // ============================================================

  /**
   * Inicializa todos los listeners del módulo AutoDJ Controls
   */
  function init() {
    if (isInitialized) {
      if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
        console.warn("[AutoDJControls] Ya inicializado, usa refresh() para reinicializar");
      }
      return;
    }

    setupHeaderControls();
    setupSimplePanelControls();
    setupUnifiedPanelControls();
    populateSecondaryGenreSelects();
    setupAutoComposerToggles();
    setupAutoComposerSelects();
    setupAutoComposerSliders();
    setupEnergyAndSetPresets();

    // Restaurar nivel guardado del panel unificado
    try {
      const savedLevel = localStorage.getItem("autoDjLevel");
      if (savedLevel) {
        const panelElement = document.getElementById("autoDjUnifiedPanel");
        if (panelElement) panelElement.dataset.level = savedLevel;
        document.querySelectorAll(".auto-dj-level-selector .level-btn").forEach((btn) => {
          btn.classList.toggle("active", btn.dataset.level === savedLevel);
        });
      }
    } catch {}

    isInitialized = true;
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
      console.log(`[AutoDJControls] Inicializado: ${listenerRegistry.size} listeners registrados`);
    }
  }

  /**
   * Destruye todos los listeners y limpia recursos
   */
  function destroy() {
    removeAllListeners();
    isInitialized = false;
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
      console.log("[AutoDJControls] Destruido: todos los listeners removidos");
    }
  }

  /**
   * Recarga todos los listeners (destroy + init)
   */
  function refresh() {
    destroy();
    init();
  }

  /**
   * Obtiene estadísticas del módulo
   */
  function getStats() {
    return {
      initialized: isInitialized,
      listenerCount: listenerRegistry.size,
      listeners: Array.from(listenerRegistry.keys()),
    };
  }

  // Exportar API pública
  window.AutoDJControls = {
    init,
    destroy,
    refresh,
    getStats,
    get isActive() {
      return isInitialized;
    },
  };
})();
