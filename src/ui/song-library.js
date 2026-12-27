/**
 * SONG LIBRARY — biblioteca de canciones generadas (idea 6 del roadmap; diseño en
 * docs/historico/planes-cumplidos/DISENO-SONG-LIBRARY.md). SIN semilla: la canción se guarda MATERIALIZADA
 * copiando los tres almacenes que ya persisten (proyecto + arrangement + midiClips)
 * tras forzar su flush, y se carga reponiéndolos y llamando a sus loaders. La
 * biblioteca no serializa nada por su cuenta.
 *
 * Almacén: IndexedDB ngm-song-library (las canciones pesan cientos de KB).
 * Cargar APAGA el AutoDJ (si no, rerollearía encima en pocos compases).
 */
(function () {
  'use strict';

  const DB_NAME = 'ngm-song-library';
  const STORE = 'songs';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function abrirDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function tx(mode, fn) {
    const db = await abrirDB();
    try {
      return await new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(req && req.result);
        t.onerror = () => reject(t.error);
      });
    } finally { db.close(); }
  }

  // --- capturar / restaurar (delegando en los dueños de cada almacén) ---------
  function capturarCancion(nombre) {
    if (typeof window.getProjectSnapshot !== 'function') throw new Error('getProjectSnapshot no disponible');
    // Flush de los dueños → sus claves de localStorage quedan al día.
    if (typeof window.saveArrangementToStorageNow === 'function') window.saveArrangementToStorageNow();
    // La variante Now es obligatoria aquí: la clave de localStorage se LEE unas líneas
    // más abajo y la versión sin sufijo ahora es debounced (~450 ms).
    if (typeof window.savePianoRollToStorageNow === 'function') window.savePianoRollToStorageNow();
    else if (typeof window.savePianoRollToStorage === 'function') window.savePianoRollToStorage();
    const arrKey = window.ARRANGEMENT_STORAGE_KEY || 'neon-grid-arrangement-v1';
    const prKey = window.PIANO_ROLL_STORAGE_KEY || 'neon-grid-piano-roll-v1';
    const st = window.state || {};
    return {
      id: `song-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      nombre: String(nombre || '').trim() || `${st.autoComposerGenre || 'canción'} ${new Date().toLocaleString('es', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`,
      fecha: Date.now(),
      genero: st.autoComposerGenre || null,
      bpm: st.bpm || null,
      favorito: false,
      proyecto: window.getProjectSnapshot(),
      arrangement: JSON.parse(localStorage.getItem(arrKey) || 'null'),
      midi: JSON.parse(localStorage.getItem(prKey) || 'null'),
    };
  }

  function cargarCancion(entry) {
    const arrKey = window.ARRANGEMENT_STORAGE_KEY || 'neon-grid-arrangement-v1';
    const prKey = window.PIANO_ROLL_STORAGE_KEY || 'neon-grid-piano-roll-v1';
    if (entry.midi) {
      localStorage.setItem(prKey, JSON.stringify(entry.midi));
      if (typeof window.loadPianoRollFromStorage === 'function') window.loadPianoRollFromStorage();
    }
    if (entry.arrangement) {
      localStorage.setItem(arrKey, JSON.stringify(entry.arrangement));
      if (typeof window.loadArrangementFromStorage === 'function') window.loadArrangementFromStorage();
    }
    if (entry.proyecto && typeof window.applyProjectSnapshot === 'function') {
      window.applyProjectSnapshot(entry.proyecto);
    }
    // DESPUÉS del snapshot (que restaura autoComposer.enabled tal como se guardó):
    // el AutoDJ regeneraría encima de lo cargado en pocos compases → se apaga;
    // reactivarlo = "evolucionar desde aquí", elección del usuario.
    if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(false);
    else if (window.state) window.state.autoComposerEnabled = false;
    if (typeof window.showToast === 'function') {
      window.showToast(`Canción "${entry.nombre}" cargada (AutoDJ apagado: reactívalo para evolucionarla)`, { severity: 'success' });
    }
  }

  // --- UI ----------------------------------------------------------------------
  async function renderLista(modal) {
    const cont = modal.querySelector('#slLista');
    let entradas = [];
    try { entradas = (await tx('readonly', (s) => s.getAll())) || []; }
    catch (e) { cont.innerHTML = `<p>✗ IndexedDB: ${esc(e && e.message)}</p>`; return; }
    entradas.sort((a, b) => (b.favorito - a.favorito) || (b.fecha - a.fecha));
    if (!entradas.length) {
      cont.innerHTML = '<p class="sl-dim">Sin canciones guardadas. Deja que el AutoDJ componga algo que te guste y dale a Guardar.</p>';
      return;
    }
    cont.innerHTML = `<table class="sl-tabla">${entradas.map((e) => `
      <tr data-id="${esc(e.id)}">
        <td class="sl-fav" data-accion="fav" title="Favorito">${e.favorito ? '★' : '☆'}</td>
        <td><strong>${esc(e.nombre)}</strong><br><span class="sl-dim">${esc(e.genero || '?')} · ${e.bpm || '?'} bpm · ${new Date(e.fecha).toLocaleString('es')}</span></td>
        <td class="sl-acciones">
          <button class="btn btn-small" data-accion="cargar">Cargar</button>
          <button class="btn btn-small" data-accion="json" title="Exportar a archivo">JSON</button>
          <button class="btn btn-small" data-accion="borrar" title="Borrar">🗑</button>
        </td>
      </tr>`).join('')}</table>`;
  }

  // Un archivo hecho a mano o de otra versión puede venir sin nombre ni fecha: sin esto la lista
  // pintaba «Invalid Date» y «JSON» reventaba al limpiar un nombre que no existe.
  function completarImportada(entry, nombreDelArchivo) {
    entry.nombre = String(entry.nombre || String(nombreDelArchivo || '').replace(/\.ngm-song\.json$|\.json$/i, '') || 'Importada');
    if (!Number.isFinite(entry.fecha)) entry.fecha = Date.now();
    entry.favorito = !!entry.favorito;
  }

  // Cargar escribe en localStorage: lleno, lanzaba y el clic no hacía nada sin decir por qué.
  function cargarConAviso(entry) {
    try { cargarCancion(entry); } catch (e) {
      window.RedDeFallos?.anotar(e, 'song-library.js · cargar');
      if (typeof window.showToast === 'function') window.showToast(`No se pudo cargar: ${e && e.message}`, { severity: 'error' });
    }
  }

  // Borrar no se deshace: el primer clic arma el botón y solo el segundo (en 3 s) confirma.
  function confirmaConSegundoClic(boton) {
    if (boton.dataset.armado === '1') return true;
    boton.dataset.armado = '1';
    boton.textContent = '¿Borrar?';
    setTimeout(() => { if (boton.isConnected) { boton.dataset.armado = ''; boton.textContent = '🗑'; } }, 3000);
    return false;
  }

  // Graba la mezcla REAL del máster mientras suena. exportSequenceWav (lo de antes) solo saca 8 compases
  // de la rejilla vieja —bombo, caja, charles, palmas y bajo con sus sintes—: ni instrumentos ni melodía.
  function grabarLoQueSuena() {
    if (window.StemsExport && typeof window.StemsExport.exportMasterWav === 'function') window.StemsExport.exportMasterWav({ bars: 16 });
    else if (typeof window.exportSequenceWav === 'function') window.exportSequenceWav();
  }

  function descargarJSON(entry) {
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${String(entry.nombre || '').replace(/[^\w\-áéíóúñ ]/gi, '').trim() || 'cancion'}.ngm-song.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // SINGLETON: createManagedModal APILA modales (mismo bug que el panel 🎧:
  // sin cierre, cada click añadía un panel más) → cerrar el abierto al reabrir.
  let cerrarPanelAbierto = null;

  function openSongLibrary() {
    if (typeof window.createManagedModal !== 'function') return;
    if (typeof cerrarPanelAbierto === 'function') { try { cerrarPanelAbierto(); } catch (e) { window.RedDeFallos?.anotar(e, 'song-library.js · openSongLibrary'); /* ya cerrado */ } }
    cerrarPanelAbierto = null;
    document.querySelectorAll('.song-library-modal').forEach((huerfano) => huerfano.remove());
    const html = `
      <div class="sl-panel">
        <div class="sl-cabecera"><h3>Canciones 🎵</h3><button id="slCerrar" class="btn" title="Cerrar">✕</button></div>
        <div class="sl-controls">
          <input id="slNombre" type="text" maxlength="60" placeholder="Nombre (vacío = género+fecha)" />
          <button id="slGuardar" class="btn">Guardar la actual</button>
          <button id="slWav" class="btn" title="Graba en WAV 16 compases de lo que está sonando">WAV</button>
          <label class="btn btn-small" title="Importar canción desde archivo">Importar<input id="slImportar" type="file" accept=".json,application/json" hidden /></label>
        </div>
        <p class="sl-dim">Guarda la canción MATERIALIZADA (clips + notas + mezcla). Cargar apaga el AutoDJ; reactívalo para evolucionar desde ahí. Compara dos guardadas con el panel 🎧.</p>
        <div id="slLista"><p class="sl-dim">Cargando…</p></div>
        <style>
          .sl-panel{max-width:640px;max-height:80vh;overflow-y:auto;padding:6px 4px}
          .sl-cabecera{display:flex;justify-content:space-between;align-items:center;gap:8px}
          .sl-cabecera .btn{padding:2px 9px;flex:0 0 auto}
          .sl-panel h3{margin:0 0 8px}
          .sl-controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px}
          .sl-controls input[type=text]{flex:1;min-width:180px}
          .sl-tabla{width:100%;border-collapse:collapse;font-size:.85rem}
          .sl-tabla td{padding:6px 8px;border-bottom:1px solid rgba(154,255,228,.14);vertical-align:middle}
          .sl-fav{cursor:pointer;font-size:1.1rem;width:28px}
          .sl-acciones{white-space:nowrap;text-align:right}
          .sl-dim{color:#9bc7be;font-size:.82rem}
        </style>
      </div>`;
    window.createManagedModal({
      html,
      className: 'modal song-library-modal',
      setup: (modal, addListener, close) => {
        cerrarPanelAbierto = close;
        addListener(modal.querySelector('#slCerrar'), 'click', () => { cerrarPanelAbierto = null; close(); });
        renderLista(modal);
        addListener(modal.querySelector('#slGuardar'), 'click', async () => {
          try {
            const entry = capturarCancion(modal.querySelector('#slNombre').value);
            await tx('readwrite', (s) => s.put(entry));
            modal.querySelector('#slNombre').value = '';
            if (typeof window.showToast === 'function') window.showToast(`Guardada "${entry.nombre}"`, { severity: 'success' });
          } catch (e) {
            if (typeof window.showToast === 'function') window.showToast(`No se pudo guardar: ${e && e.message}`, { severity: 'error' });
          }
          renderLista(modal);
        });
        addListener(modal.querySelector('#slWav'), 'click', grabarLoQueSuena);
        addListener(modal.querySelector('#slImportar'), 'change', async (ev) => {
          const file = ev.target.files && ev.target.files[0];
          if (!file) return;
          try {
            const entry = JSON.parse(await file.text());
            if (!entry || !entry.id || (!entry.arrangement && !entry.proyecto)) throw new Error('formato no reconocido');
            entry.id = `song-${Date.now()}-${Math.floor(Math.random() * 1e6)}`; // evitar pisar
            completarImportada(entry, file.name);
            await tx('readwrite', (s) => s.put(entry));
            if (typeof window.showToast === 'function') window.showToast(`Importada "${entry.nombre}"`, { severity: 'success' });
          } catch (e) {
            if (typeof window.showToast === 'function') window.showToast(`Import falló: ${e && e.message}`, { severity: 'error' });
          }
          ev.target.value = '';
          renderLista(modal);
        });
        addListener(modal.querySelector('#slLista'), 'click', async (ev) => {
          const btn = ev.target.closest('[data-accion]');
          const fila = ev.target.closest('tr[data-id]');
          if (!btn || !fila) return;
          const id = fila.dataset.id;
          const entry = await tx('readonly', (s) => s.get(id));
          if (!entry) return;
          const accion = btn.dataset.accion;
          if (accion === 'cargar') cargarConAviso(entry);
          else if (accion === 'json') descargarJSON(entry);
          else if (accion === 'fav') { entry.favorito = !entry.favorito; await tx('readwrite', (s) => s.put(entry)); renderLista(modal); }
          else if (accion === 'borrar' && confirmaConSegundoClic(btn)) { await tx('readwrite', (s) => s.delete(id)); renderLista(modal); }
        });
      },
    });
  }

  window.openSongLibrary = openSongLibrary;
})();
