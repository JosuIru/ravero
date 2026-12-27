/**
 * LISTA DE REPRODUCCIÓN DE GÉNEROS DEL AUTODJ (fase 1)
 * ============================================================================
 * Un "setlist" de géneros: el usuario ordena una lista y el AutoDJ los va
 * reproduciendo, UN TEMA por entrada, saltando al siguiente en la FRONTERA DE
 * TEMA (donde run-bar ya rerollea la canción — src/autocomposer/run-bar.js).
 *
 * CEREBRO ÚNICO / VISTAS FINAS: todo el estado vive aquí (state.autoComposerPlaylist*)
 * y la UI de escritorio, la fachada Sencilla y la móvil son solo vistas que leen
 * este estado y llaman a estos métodos. No se duplica lógica en cada pantalla.
 *
 * REUTILIZA la maquinaria existente, no toca el motor de audio:
 *   - avanza encolando con setAutoComposerGenre(next,{mode:'queued',lockTarget}),
 *     que ya confirma en frontera de frase con el crossfade DJ actual.
 *   - el "bloqueo manual" que impone activar la lista ya frena la rotación
 *     aleatoria (maybeQueueGenreTransition aborta si hay manual lock).
 *
 * Ejes de comportamiento (fase 1):
 *   - loop:  al terminar la lista, ¿vuelve al principio o para?
 *   - order: 'sequential' (en orden) | 'shuffle' (barajado SIN repetir hasta agotar).
 * Transición 'suave'/'fusión' llegan en la fase 3.
 *
 * CARA Y MEZCLA POR ENTRADA (2026-11-04, el usuario: «que pueda elegir la cara del género que
 * selecciono y si lleva mezcla o no y con qué género»). Cada entrada lleva `cara` ('' = sorteo) y
 * `mezcla` ('' = sin mezcla, o el género que se le funde como alma). La cara se fija con
 * forceSongRecipe ANTES del sorteo de la canción de esa entrada; la mezcla espera a que el estilo
 * haya entrado de verdad (la transición DJ usa el secundario para su crossfade y lo vacía al
 * acabar: escribirla antes la pisaba). La lista solo deshace lo que ELLA puso: una cara elegida a
 * mano en el chip «cara» o una mezcla del deslizador no se tocan.
 */
(function () {
  "use strict";

  const CHANGE_EVENT = "genre-playlist-changed";

  function getState() {
    return window.state || null;
  }

  // --- Identificadores estables de entrada (contador monotónico en state) -------
  function nextEntryId() {
    const state = getState();
    if (!state) return "e0";
    const n = (Number(state.__playlistIdCounter) || 0) + 1;
    state.__playlistIdCounter = n;
    return "e" + n;
  }

  function ensureFields() {
    const state = getState();
    if (!state) return null;
    if (!Array.isArray(state.autoComposerPlaylist)) state.autoComposerPlaylist = [];
    if (typeof state.autoComposerPlaylistActive !== "boolean") state.autoComposerPlaylistActive = false;
    if (typeof state.autoComposerPlaylistLoop !== "boolean") state.autoComposerPlaylistLoop = true;
    if (state.autoComposerPlaylistOrder !== "shuffle") state.autoComposerPlaylistOrder = "sequential";
    if (state.autoComposerPlaylistTransition !== "cut" && state.autoComposerPlaylistTransition !== "fusion") {
      state.autoComposerPlaylistTransition = "smooth";
    }
    if (!Array.isArray(state.autoComposerPlaylistSequence)) state.autoComposerPlaylistSequence = [];
    if (!Number.isFinite(state.autoComposerPlaylistSeqPos)) state.autoComposerPlaylistSeqPos = 0;
    if (typeof state.autoComposerPlaylistCurrentId !== "string") state.autoComposerPlaylistCurrentId = "";
    return state;
  }

  function findEntry(state, entryId) {
    return state.autoComposerPlaylist.find((entry) => entry.id === entryId) || null;
  }

  function currentEntry(state) {
    return findEntry(state, state.autoComposerPlaylistCurrentId);
  }

  // Índice (0-based) en la LISTA visible del tema que suena ahora — lo usa la UI
  // para resaltar la entrada activa.
  function currentIndex(state) {
    return state.autoComposerPlaylist.findIndex((entry) => entry.id === state.autoComposerPlaylistCurrentId);
  }

  function notify() {
    try {
      document.dispatchEvent(new CustomEvent(CHANGE_EVENT));
    } catch (_e) { window.RedDeFallos?.avisar(_e, "entorno sin DOM (sondas headless): la UI no escucha"); }
  }

  // Baraja Fisher-Yates in-place. Math.random es aceptable en código de app
  // (la restricción de determinismo es solo para los scripts de workflow).
  function shuffleInPlace(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));   // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2): orden aleatorio de la lista que pide el oyente
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }

  // Reconstruye el ORDEN DE REPRODUCCIÓN (secuencia de ids). En 'shuffle' es una
  // permutación → cada género suena una vez antes de repetir ("sin repetir nada").
  // preserveCurrent: mantener la posición del tema que ya está sonando (al editar
  // la lista en caliente).
  function rebuildSequence(state, preserveCurrent) {
    const ids = state.autoComposerPlaylist.map((entry) => entry.id);
    if (state.autoComposerPlaylistOrder === "shuffle" && ids.length > 1) {
      shuffleInPlace(ids);
      // Evitar que el barajado empiece por el que ya suena (repetición inmediata).
      if (preserveCurrent && ids[0] === state.autoComposerPlaylistCurrentId && ids.length > 1) {
        const swapWith = 1 + Math.floor(Math.random() * (ids.length - 1));
        const tmp = ids[0]; ids[0] = ids[swapWith]; ids[swapWith] = tmp;
      }
    }
    state.autoComposerPlaylistSequence = ids;
    const keep = preserveCurrent ? ids.indexOf(state.autoComposerPlaylistCurrentId) : -1;
    state.autoComposerPlaylistSeqPos = keep >= 0 ? keep : 0;
    state.autoComposerPlaylistCurrentId = ids[state.autoComposerPlaylistSeqPos] || "";
  }

  // ---------------------------------------------------------------------------
  // API pública (la consumen la UI y run-bar)
  // ---------------------------------------------------------------------------

  function snapshot() {
    const state = ensureFields();
    if (!state) return { entries: [], active: false, loop: true, order: "sequential", currentIndex: -1 };
    return {
      entries: state.autoComposerPlaylist.map((entry) => ({ id: entry.id, genre: entry.genre, cara: entry.cara || "", mezcla: entry.mezcla || "" })),
      active: state.autoComposerPlaylistActive,
      loop: state.autoComposerPlaylistLoop,
      order: state.autoComposerPlaylistOrder,
      transition: state.autoComposerPlaylistTransition,
      currentIndex: state.autoComposerPlaylistActive ? currentIndex(state) : -1,
    };
  }

  function add(genre, opciones = {}) {
    const state = ensureFields();
    if (!state || !genre) return;
    state.autoComposerPlaylist.push({
      id: nextEntryId(),
      genre: String(genre),
      cara: opciones.cara ? String(opciones.cara) : "",
      mezcla: (opciones.mezcla && opciones.mezcla !== String(genre)) ? String(opciones.mezcla) : "",
    });
    if (state.autoComposerPlaylistActive) rebuildSequence(state, true);
    notify();
  }

  // Cara de una entrada ('' = la sortea el motor). Si la entrada ya está sonando, vale para su
  // próxima canción: cambiar la cara a mitad de tema la cortaría.
  function setCara(entryId, cara) {
    const state = ensureFields();
    if (!state) return;
    const entry = findEntry(state, entryId);
    if (!entry) return;
    entry.cara = cara ? String(cara) : "";
    if (state.autoComposerPlaylistActive && entry.id === state.autoComposerPlaylistCurrentId) window.GenrePlaylist?.caraYMezcla?.alCambiarCara?.(state, entry);
    notify();
  }

  // Mezcla de una entrada ('' = sin mezcla). Si la entrada está sonando, se oye ya.
  function setMezcla(entryId, generoDeLaMezcla) {
    const state = ensureFields();
    if (!state) return;
    const entry = findEntry(state, entryId);
    if (!entry) return;
    entry.mezcla = (generoDeLaMezcla && generoDeLaMezcla !== entry.genre && generoDeLaMezcla !== "none") ? String(generoDeLaMezcla) : "";
    if (state.autoComposerPlaylistActive && entry.id === state.autoComposerPlaylistCurrentId) window.GenrePlaylist?.caraYMezcla?.alCambiarMezcla?.(state, entry);
    notify();
  }

  // Cara y mezcla de cada entrada: las aplica la capa del oyente (src/sesion/cara-y-mezcla-de-la-lista.js,
  // con su espera por reloj, que aquí no entra: este archivo va al motor). Sin ella, la lista suena igual.
  function prepararEntradaQueEntra(state, entry) { window.GenrePlaylist?.caraYMezcla?.alEntrar?.(state, entry); }

  function remove(entryId) {
    const state = ensureFields();
    if (!state) return;
    const idx = state.autoComposerPlaylist.findIndex((entry) => entry.id === entryId);
    if (idx < 0) return;
    state.autoComposerPlaylist.splice(idx, 1);
    if (state.autoComposerPlaylist.length === 0) {
      deactivate();
      notify();
      return;
    }
    if (state.autoComposerPlaylistActive) rebuildSequence(state, true);
    notify();
  }

  function move(entryId, direction) {
    const state = ensureFields();
    if (!state) return;
    const list = state.autoComposerPlaylist;
    const idx = list.findIndex((entry) => entry.id === entryId);
    if (idx < 0) return;
    const target = idx + (direction < 0 ? -1 : 1);
    if (target < 0 || target >= list.length) return;
    const tmp = list[idx]; list[idx] = list[target]; list[target] = tmp;
    if (state.autoComposerPlaylistActive) rebuildSequence(state, true);
    notify();
  }

  function clear() {
    const state = ensureFields();
    if (!state) return;
    state.autoComposerPlaylist = [];
    deactivate();
    notify();
  }

  function setLoop(value) {
    const state = ensureFields();
    if (!state) return;
    state.autoComposerPlaylistLoop = Boolean(value);
    notify();
  }

  function setOrder(order) {
    const state = ensureFields();
    if (!state) return;
    state.autoComposerPlaylistOrder = order === "shuffle" ? "shuffle" : "sequential";
    if (state.autoComposerPlaylistActive) rebuildSequence(state, true);
    notify();
  }

  // Deshace una fusión activa: resuelve la mezcla al género primario (secundario
  // fuera, blend a 0) para no dejar dos estilos sonando al cambiar de modo/parar.
  function clearFusionBlend(state) {
    if (state.autoComposerSecondaryGenre && state.autoComposerSecondaryGenre !== "none") {
      state.autoComposerSecondaryGenre = "none";
      state.autoComposerGenreBlend = 0;
      if (typeof window.applyBlendedGenreSettings === "function") {
        try { window.applyBlendedGenreSettings(); } catch (_e) { window.RedDeFallos?.avisar(_e, 'applyBlendedGenreSettings'); }
      }
    }
  }

  // El "corte seco" no tiene bypass per-transición: el DJ crossfade se decide por
  // el flag GLOBAL window.AUTODJ_DJ_BLEND (genre-transition.js). Mientras la lista
  // manda, su modo de transición gobierna ese flag; al soltar (otro modo o parar)
  // se restaura el crossfade por defecto.
  function applyTransitionSideEffects(state) {
    const cutActivo = state.autoComposerPlaylistActive && state.autoComposerPlaylistTransition === "cut";
    window.AUTODJ_DJ_BLEND = !cutActivo;
    // Al salir de fusión, resolver la mezcla a un solo estilo.
    if (state.autoComposerPlaylistTransition !== "fusion") clearFusionBlend(state);
  }

  function setTransition(mode) {
    const state = ensureFields();
    if (!state) return;
    state.autoComposerPlaylistTransition = (mode === "cut" || mode === "fusion") ? mode : "smooth";
    applyTransitionSideEffects(state);
    notify();
  }

  // Género de la SIGUIENTE entrada en la secuencia (sin consumir el cursor): el
  // segundo estilo de la pareja en modo fusión. Envuelve al principio.
  function peekNextGenre(state) {
    const seq = state.autoComposerPlaylistSequence;
    if (!Array.isArray(seq) || seq.length < 2) return null;
    const pos = (Number(state.autoComposerPlaylistSeqPos) || 0) + 1;
    const nextId = seq[pos >= seq.length ? 0 : pos];
    const entry = findEntry(state, nextId);
    return entry ? entry.genre : null;
  }

  // Funde el estilo primario con el SIGUIENTE de la lista al 50% (máxima
  // fusionStrength en genre-fusion.js). Misma vía que "Combinar" (applyMixedModeRemix):
  // fijar secundario + blend y aplicar la mezcla; el blend se MANTIENE (no se deja
  // llegar a ≥0.98, que dispararía el swap primario/secundario en run-bar).
  function applyFusionPair(state, primaryGenre) {
    const entradaQueSuena = currentEntry(state);
    // La mezcla elegida en la entrada manda sobre «fundir con la siguiente».
    const secondary = (entradaQueSuena && entradaQueSuena.mezcla) ? entradaQueSuena.mezcla : peekNextGenre(state);
    const sec = (secondary && secondary !== primaryGenre) ? secondary : "none";
    window.SegundoGenero.fijar(state, sec);   // una entrada «taller» mezcla la nave, no un género sin tablas
    state.autoComposerGenreBlend = sec === "none" ? 0 : 0.5;
    if (typeof window.applyBlendedGenreSettings === "function") {
      try { window.applyBlendedGenreSettings(); } catch (_e) { window.RedDeFallos?.avisar(_e, 'applyBlendedGenreSettings'); }
    }
  }

  // Arranca la lista: fija el primer tema como género MANUAL (lo cual bloquea la
  // rotación aleatoria) y deja que run-bar avance en cada frontera de tema.
  function activate() {
    const state = ensureFields();
    if (!state || state.autoComposerPlaylist.length === 0) return;
    state.autoComposerPlaylistActive = true;
    rebuildSequence(state, false);
    const entry = currentEntry(state);
    const yaSonabaEseEstilo = !!entry && entry.genre === state.autoComposerGenre;
    // La cara antes del cambio de estilo: el sorteo de la canción nueva ya la lee.
    if (entry) prepararEntradaQueEntra(state, entry);
    if (entry && typeof window.setAutoComposerGenre === "function") {
      window.setAutoComposerGenre(entry.genre, { apply: "smooth" });
    }
    // Mismo estilo que ya sonaba y cara pedida: canción nueva con ella (como el chip «cara»).
    if (yaSonabaEseEstilo && entry.cara && typeof window.FronterasDeCancion?.pedirCancionNuevaEnElProximoCompas === "function") {
      window.FronterasDeCancion.pedirCancionNuevaEnElProximoCompas("lista: cara " + entry.cara);
    }
    // Modo fusión: arrancar ya con el primer estilo fundido con el segundo.
    if (entry && state.autoComposerPlaylistTransition === "fusion") applyFusionPair(state, entry.genre);
    applyTransitionSideEffects(state);
    // Arrancar el tema desde su inicio (que suene un tema completo antes del salto).
    state.__songBoundaryBase = Number(state.autoComposerBarsSinceGenreChange) || 0;
    notify();
  }

  // Para de avanzar y DEVUELVE el control: quita el bloqueo manual (deja sonando
  // el género actual, pero el sistema puede volver a rotar si el usuario lo pide).
  // soltarCandado:false = la lista se acabó sola (sin bucle): el último estilo se QUEDA.
  // Antes también soltaba el candado y la rotación automática metía, en la frontera
  // siguiente, un género que no estaba en la lista (2026-11-03, «se meten géneros que
  // no están en la lista»). Soltar el control es cosa del botón «Detener lista».
  function deactivate(opciones = {}) {
    const state = ensureFields();
    if (!state) return;
    const wasActive = state.autoComposerPlaylistActive;
    state.autoComposerPlaylistActive = false;
    // Restaurar el DJ crossfade por defecto y deshacer una fusión colgada.
    window.AUTODJ_DJ_BLEND = true;
    clearFusionBlend(state);
    window.GenrePlaylist?.caraYMezcla?.alParar?.(state);
    if (wasActive && typeof window.setAutoComposerGenre === "function") {
      const soltarCandado = opciones.soltarCandado !== false;
      window.setAutoComposerGenre(state.autoComposerGenre || "mixed", { mode: "system", lock: !soltarCandado });
    }
    notify();
  }

  function toggleActive() {
    const state = ensureFields();
    if (!state) return;
    if (state.autoComposerPlaylistActive) deactivate();
    else activate();
  }

  // Elige la siguiente posición en la secuencia. Devuelve el id de entrada o null
  // si se llegó al final SIN bucle.
  function pickNextId(state) {
    const seq = state.autoComposerPlaylistSequence;
    if (!Array.isArray(seq) || seq.length === 0) return null;
    let pos = (Number(state.autoComposerPlaylistSeqPos) || 0) + 1;
    if (pos >= seq.length) {
      if (!state.autoComposerPlaylistLoop) return null;
      // Bucle: en shuffle re-barajar (evitando repetir el último); en orden, volver al 0.
      if (state.autoComposerPlaylistOrder === "shuffle" && seq.length > 1) {
        rebuildSequence(state, true);
      }
      pos = 0;
    }
    state.autoComposerPlaylistSeqPos = pos;
    state.autoComposerPlaylistCurrentId = state.autoComposerPlaylistSequence[pos] || "";
    return state.autoComposerPlaylistCurrentId;
  }

  // Saca una entrada de la lista y de la secuencia sin barajar de nuevo: el cursor sigue en el tema que suena.
  function retirarEntrada(state, entryId) {
    state.autoComposerPlaylist = state.autoComposerPlaylist.filter((entry) => entry.id !== entryId);
    state.autoComposerPlaylistSequence = state.autoComposerPlaylistSequence.filter((id) => id !== entryId);
    const posicion = state.autoComposerPlaylistSequence.indexOf(state.autoComposerPlaylistCurrentId);
    if (posicion >= 0) state.autoComposerPlaylistSeqPos = posicion;
  }

  // PETICIÓN DEL PÚBLICO (2026-11-04, la emisión 24/7 con `!genero` en el chat, scripts/emision/): el estilo
  // pedido se cuela como el SIGUIENTE tema, en la frontera de canción y con su precarga (peekNextGenre lo ve
  // ocho compases antes), en vez de cambiar a mitad de frase como el voto del mando. Suena una canción y se
  // retira; la parrilla sigue donde iba. Una sola petición pendiente: la nueva sustituye a la que no sonó aún
  // (el recuento de votos cambia de líder). Devuelve false si la lista no está sonando.
  function ponerSiguiente(genre) {
    const state = ensureFields();
    if (!state || !genre || !state.autoComposerPlaylistActive) return false;
    for (const entry of state.autoComposerPlaylist.slice()) {
      if (entry.pedida && entry.id !== state.autoComposerPlaylistCurrentId) retirarEntrada(state, entry.id);
    }
    const peticion = { id: nextEntryId(), genre: String(genre), pedida: true };
    state.autoComposerPlaylist.push(peticion);
    const posicionActual = Number(state.autoComposerPlaylistSeqPos) || 0;
    state.autoComposerPlaylistSequence.splice(posicionActual + 1, 0, peticion.id);
    notify();
    return true;
  }

  // LLAMADO POR run-bar en la frontera de tema. Devuelve:
  //   true  → hemos encolado un CAMBIO de género; run-bar NO debe rerollear el actual.
  //   false → no hay salto (mismo género, lista inactiva o fin sin bucle): reroll normal.
  function advanceAtSongBoundary() {
    const state = getState();
    if (!state || !state.autoComposerPlaylistActive) return false;
    const list = state.autoComposerPlaylist;
    if (!Array.isArray(list) || list.length === 0) return false;

    const saliente = currentEntry(state);
    const nextId = pickNextId(state);
    // La petición que acaba de sonar se va: era UNA canción, no un sitio fijo en la lista.
    if (saliente && saliente.pedida && saliente.id !== nextId) retirarEntrada(state, saliente.id);
    if (nextId == null) {
      // Fin de la lista sin bucle: parar de avanzar, dejar sonando el último tema
      // (con su candado: que la rotación no meta un estilo de fuera de la lista).
      deactivate({ soltarCandado: false });
      return false;
    }
    const entry = findEntry(state, nextId);
    if (!entry) { notify(); return false; }
    // Cara y mezcla de la entrada que entra, ANTES del sorteo de su canción.
    prepararEntradaQueEntra(state, entry);

    // MODO FUSIÓN (parejas): el primario avanza al siguiente estilo y se funde con
    // el que le sigue (~50%). Misma vía que "Combinar": primario por 'system' (sin
    // crossfade a-uno-solo) + secundario + blend + applyBlendedGenreSettings.
    if (state.autoComposerPlaylistTransition === "fusion") {
      if (typeof window.setAutoComposerGenre === "function") {
        // `lock: true` REANCLA el candado al género al que avanzamos (auditoría 08-03).
        // Sin él, la lista en modo fusión nunca pasaba de su primera entrada: activate()
        // pone el lock en la #1, y en modo "system" el setter solo toca el candado si
        // recibe la clave `lock` — que aquí no se pasaba. El género cambiaba, pero
        // autoComposerLockedGenre seguía apuntando a la #1, así que en la siguiente
        // frontera de frase el reforzador de run-bar.js lo revertía y además forzaba un
        // reroll de la canción: salto de género sin máscara y tema rerollado, en bucle.
        // La rama normal de abajo ya hacía lo equivalente con `lockTarget: true`.
        window.setAutoComposerGenre(entry.genre, { mode: "system", lock: true });
      }
      // Los timbres del estilo que entra, YA (en 'system' el setter no los aplica): sin esto la
      // canción nueva arrancaba con los instrumentos de la anterior hasta que el guardián de
      // timbres de run-bar lo notaba al cerrar el ciclo, hasta 8 compases después.
      // skipSongReroll: la canción la sortea run-bar justo después (devolvemos false).
      if (typeof window.applyAutoComposerGenreImmediate === "function") {
        try { window.applyAutoComposerGenreImmediate(state.autoComposerGenre, { smoothTransition: true, skipSongReroll: true }); }
        catch (_e) { window.RedDeFallos?.avisar(_e, "lista en fusión: timbres del estilo entrante"); }
      }
      applyFusionPair(state, entry.genre);
      notify();
      // false = «rerollea tú»: el género ya cambió aquí mismo, y la canción nueva (receta,
      // escala, tema) la tiene que sortear run-bar con ESTE género. Con true no se sorteaba
      // ninguna y el estilo nuevo tocaba la canción del anterior.
      return false;
    }

    notify();
    if (entry.genre === state.autoComposerGenre) {
      // Mismo género que ya suena: un tema nuevo del mismo estilo (reroll normal).
      return false;
    }
    // Suave (crossfade) o corte seco: el mismo encolado; el DJ crossfade se
    // enciende/apaga por window.AUTODJ_DJ_BLEND según el modo (applyTransitionSideEffects).
    if (typeof window.setAutoComposerGenre === "function") {
      window.setAutoComposerGenre(entry.genre, { mode: "queued", lockTarget: true });
    }
    // Empezar a bajar sus samples ya: run-bar lo empalma en este mismo compás.
    if (typeof window.precargarBancosDelGeneroPendiente === "function") {
      try { window.precargarBancosDelGeneroPendiente(state.autoComposerPendingGenre || entry.genre); }
      catch (_e) { window.RedDeFallos?.avisar(_e, "lista: precarga del estilo siguiente"); }
    }
    return true;
  }

  // PRECARGA DEL ESTILO SIGUIENTE antes de que acabe la canción (run-bar la llama a
  // unos compases del final): el empalme cae justo en la frontera de canción y, sin
  // margen, el estilo entrante nacía mudo mientras bajaban sus samples.
  function preloadUpcoming() {
    const state = getState();
    if (!state || !state.autoComposerPlaylistActive) return;
    const siguiente = peekNextGenre(state);
    if (!siguiente || siguiente === state.autoComposerGenre) return;
    if (typeof window.precargarBancosDelGeneroPendiente === "function") {
      try { window.precargarBancosDelGeneroPendiente(siguiente); }
      catch (_e) { window.RedDeFallos?.avisar(_e, "lista: precarga anticipada"); }
    }
  }

  // ⏭ SIGUIENTE con la lista sonando: saltar a la SIGUIENTE ENTRADA de la lista, no
  // rerollear el mismo estilo (el candado de la lista hacía que ⏭ se quedara en él).
  // Devuelve true si la lista se hizo cargo del salto.
  function skipToNext() {
    const state = getState();
    if (!state || !state.autoComposerPlaylistActive) return false;
    const encolado = advanceAtSongBoundary();
    if (!encolado) {
      // Mismo estilo en la entrada siguiente (o fusión ya aplicada): canción nueva de él, en el próximo compás.
      if (typeof window.FronterasDeCancion?.pedirCancionNuevaEnElProximoCompas === "function") window.FronterasDeCancion.pedirCancionNuevaEnElProximoCompas("lista ⏭");
      else if (typeof window.rerollAutoComposerSongVariation === "function") {
        try { window.rerollAutoComposerSongVariation(state.autoComposerGenre); }
        catch (_e) { window.RedDeFallos?.avisar(_e, "lista: ⏭ canción nueva"); }
      }
    }
    return true;
  }

  window.GenrePlaylist = {
    snapshot,
    add,
    setCara,
    setMezcla,
    remove,
    move,
    clear,
    setLoop,
    setOrder,
    setTransition,
    activate,
    deactivate,
    toggleActive,
    advanceAtSongBoundary,
    skipToNext,
    preloadUpcoming,
    ponerSiguiente,
    CHANGE_EVENT,
  };
})();
