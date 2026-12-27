/**
 * ============================================================================
 * PRODUCER PACKS SUBSYSTEM
 * Remix Sessions UI y gestión de Producer Packs
 * ============================================================================
 *
 * Exporta:
 * - producerPacksState, openProducerPacks
 * - renderProducerPacksGrid, getCategoryEmoji, formatDownloads
 * - previewPack, stopPackPreview, installPack, expandPack
 * - loadInstalledProducerPacks
 */

(function() {
  'use strict';

// === PRODUCER PACKS / REMIX SESSIONS UI ===
// ============================================================================


/**
 * Estado de Producer Packs
 */
const producerPacksState = {
  selectedCategory: "All",
  searchQuery: "",
  sortBy: "Popular",
  installedPacks: [],
  downloadingPack: null,
  previewingPack: null,
  previewSource: null,
  expandedPack: null
};

/**
 * Abre el modal de Producer Packs
 */
function openProducerPacks() {
  const existingModal = document.getElementById("producerPacksModal");
  if (existingModal) existingModal.remove();

  const modal = document.createElement("div");
  modal.id = "producerPacksModal";
  modal.className = "pattern-editor-modal glass";
  modal.style.cssText = "width: 95vw; max-width: 1200px; height: 85vh; max-height: 800px;";
  modal.innerHTML = `
    <div class="pattern-editor-header" style="background: linear-gradient(135deg, #9B59B6 0%, #3498DB 100%);">
      <div class="pattern-editor-title">
        <span class="pattern-editor-track-name">📦 PRODUCER PACKS</span>
        <span class="pattern-editor-pattern-name">Colecciones de sonidos profesionales</span>
      </div>
      <div class="pattern-editor-controls">
        <button class="btn btn-small producer-packs-close" title="Cerrar">✕</button>
      </div>
    </div>

    <div class="producer-packs-content" style="display: flex; height: calc(100% - 56px);">
      <!-- Sidebar de filtros -->
      <div class="producer-packs-sidebar" style="width: 200px; padding: 16px; border-right: 1px solid var(--line); overflow-y: auto;">
        <div style="margin-bottom: 16px;">
          <input type="text" id="producerPacksSearch" placeholder="Buscar packs..."
                 value="${producerPacksState.searchQuery}"
                 style="width: 100%; padding: 8px; background: var(--bg); border: 1px solid var(--line); border-radius: 6px; color: var(--text);">
        </div>

        <div style="margin-bottom: 16px;">
          <label style="font-size: 0.75rem; color: var(--muted); display: block; margin-bottom: 6px;">Categoría</label>
          <select id="producerPacksCategory" style="width: 100%; padding: 8px; background: var(--bg); border: 1px solid var(--line); border-radius: 6px; color: var(--text);">
            ${PRODUCER_PACKS_CONFIG.categories.map(cat =>
              `<option value="${cat}" ${producerPacksState.selectedCategory === cat ? 'selected' : ''}>${cat}</option>`
            ).join('')}
          </select>
        </div>

        <div style="margin-bottom: 16px;">
          <label style="font-size: 0.75rem; color: var(--muted); display: block; margin-bottom: 6px;">Ordenar por</label>
          <select id="producerPacksSort" style="width: 100%; padding: 8px; background: var(--bg); border: 1px solid var(--line); border-radius: 6px; color: var(--text);">
            ${PRODUCER_PACKS_CONFIG.sortOptions.map(opt =>
              `<option value="${opt}" ${producerPacksState.sortBy === opt ? 'selected' : ''}>${opt}</option>`
            ).join('')}
          </select>
        </div>

        <div style="border-top: 1px solid var(--line); padding-top: 16px;">
          <h4 style="font-size: 0.8rem; margin-bottom: 8px; color: var(--text);">Mis Packs</h4>
          <div id="installedPacksList" style="font-size: 0.75rem; color: var(--muted);">
            ${producerPacksState.installedPacks.length === 0
              ? '<p>No hay packs instalados</p>'
              : producerPacksState.installedPacks.map(packId => {
                  const pack = PRODUCER_PACKS_LIBRARY.find(p => p.id === packId);
                  return pack ? `<div style="padding: 4px 0; color: var(--accent);">✓ ${pack.name}</div>` : '';
                }).join('')
            }
          </div>
        </div>
      </div>

      <!-- Grid de packs -->
      <div class="producer-packs-grid-container" style="flex: 1; padding: 16px; overflow-y: auto;">
        <div id="producerPacksGrid" class="producer-packs-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px;">
          ${renderProducerPacksGrid()}
        </div>
      </div>

      <!-- Panel de detalles (aparece al expandir un pack) -->
      <div id="producerPackDetails" class="producer-pack-details" style="display: none; width: 320px; padding: 16px; border-left: 1px solid var(--line); overflow-y: auto;">
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  setupProducerPacksEvents(modal);
  requestAnimationFrame(() => modal.classList.add("open"));
}

/**
 * Renderiza el grid de Producer Packs
 */
function renderProducerPacksGrid() {
  const filteredPacks = getFilteredProducerPacks();

  if (filteredPacks.length === 0) {
    return '<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--muted);">No se encontraron packs</div>';
  }

  return filteredPacks.map(pack => {
    const isInstalled = producerPacksState.installedPacks.includes(pack.id);
    const isDownloading = producerPacksState.downloadingPack === pack.id;

    return `
      <div class="producer-pack-card" data-pack-id="${pack.id}"
           style="background: linear-gradient(135deg, ${pack.coverColor}22 0%, rgba(0,0,0,0.3) 100%);
                  border: 1px solid ${pack.coverColor}44;
                  border-radius: 12px;
                  padding: 16px;
                  cursor: pointer;
                  transition: background 0.2s, border-color 0.2s;
                  position: relative;
                  ${pack.featured ? `box-shadow: 0 0 20px ${pack.coverColor}33;` : ''}">
        ${pack.featured ? '<span style="position: absolute; top: -8px; right: 12px; background: var(--accent); color: #000; font-size: 0.6rem; padding: 2px 8px; border-radius: 10px; font-weight: bold;">FEATURED</span>' : ''}

        <div style="display: flex; align-items: center; margin-bottom: 12px;">
          <div style="width: 48px; height: 48px; border-radius: 8px; background: ${pack.coverColor}; display: flex; align-items: center; justify-content: center; font-size: 1.5rem;">
            ${getCategoryEmoji(pack.category)}
          </div>
          <div style="margin-left: 12px; flex: 1;">
            <h3 style="font-size: 0.95rem; margin: 0; color: var(--text);">${pack.name}</h3>
            <p style="font-size: 0.7rem; margin: 2px 0 0; color: var(--muted);">por ${pack.producer}</p>
          </div>
        </div>

        <p style="font-size: 0.75rem; color: var(--text); margin-bottom: 12px; line-height: 1.4; min-height: 40px;">
          ${pack.description.slice(0, 100)}${pack.description.length > 100 ? '...' : ''}
        </p>

        <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;">
          <span style="font-size: 0.65rem; padding: 2px 6px; background: ${pack.coverColor}33; border-radius: 4px;">${pack.bpm} BPM</span>
          <span style="font-size: 0.65rem; padding: 2px 6px; background: ${pack.coverColor}33; border-radius: 4px;">${pack.key}</span>
          <span style="font-size: 0.65rem; padding: 2px 6px; background: ${pack.coverColor}33; border-radius: 4px;">${pack.category}</span>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.7rem; color: var(--muted); margin-bottom: 12px;">
          <span>⭐ ${pack.rating}</span>
          <span>📥 ${formatDownloads(pack.downloads)}</span>
          <span>💾 ${pack.size}</span>
        </div>

        <div style="display: flex; gap: 8px;">
          <button class="btn btn-small pack-preview-btn" data-pack-id="${pack.id}"
                  style="flex: 1; background: rgba(255,255,255,0.1);">
            ▶ Preview
          </button>
          <button class="btn btn-small pack-install-btn" data-pack-id="${pack.id}"
                  style="flex: 1; background: ${isInstalled ? 'var(--accent)' : pack.coverColor};"
                  ${isDownloading ? 'disabled' : ''}>
            ${isDownloading ? '⏳ Installing...' : isInstalled ? '✓ Installed' : '📥 Install'}
          </button>
        </div>

        <div style="margin-top: 12px; display: flex; gap: 4px; justify-content: center;">
          <span style="font-size: 0.6rem; color: var(--muted);">${pack.totalLoops} loops</span>
          <span style="font-size: 0.6rem; color: var(--muted);">·</span>
          <span style="font-size: 0.6rem; color: var(--muted);">${pack.totalSamples} samples</span>
          <span style="font-size: 0.6rem; color: var(--muted);">·</span>
          <span style="font-size: 0.6rem; color: var(--muted);">${pack.totalPresets} presets</span>
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Obtiene emoji según categoría
 */
function getCategoryEmoji(category) {
  const emojis = {
    "EDM": "🎛️",
    "Hip Hop": "🎤",
    "Pop": "🎵",
    "Rock": "🎸",
    "Jazz": "🎷",
    "Trap": "🔥",
    "House": "🏠",
    "Dubstep": "💥",
    "Lo-Fi": "☕",
    "Cinematic": "🎬"
  };
  return emojis[category] || "🎵";
}

/**
 * Formatea número de descargas
 */
function formatDownloads(num) {
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toString();
}

/**
 * Filtra los packs según criterios
 */
function getFilteredProducerPacks() {
  let filtered = [...PRODUCER_PACKS_LIBRARY];

  // Filtrar por categoría
  if (producerPacksState.selectedCategory !== "All") {
    filtered = filtered.filter(p => p.category === producerPacksState.selectedCategory);
  }

  // Filtrar por búsqueda
  if (producerPacksState.searchQuery) {
    const query = producerPacksState.searchQuery.toLowerCase();
    filtered = filtered.filter(p =>
      p.name.toLowerCase().includes(query) ||
      p.producer.toLowerCase().includes(query) ||
      p.tags.some(t => t.toLowerCase().includes(query)) ||
      p.description.toLowerCase().includes(query)
    );
  }

  // Ordenar
  filtered.sort((a, b) => {
    switch (producerPacksState.sortBy) {
      case "Popular":
        return b.downloads - a.downloads;
      case "Recent":
        return 0; // Mantener orden original
      case "Name":
        return a.name.localeCompare(b.name);
      case "Size":
        return parseInt(b.size, 10) - parseInt(a.size, 10);
      default:
        return 0;
    }
  });

  // Featured primero
  filtered.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

  return filtered;
}

/**
 * Configura eventos del modal de Producer Packs
 */
function setupProducerPacksEvents(modal) {
  // Cerrar modal
  modal.querySelector('.producer-packs-close').addEventListener('click', () => {
    stopProducerPackPreview();
    modal.classList.remove('open');
    setTimeout(() => modal.remove(), 200);
  });

  // Búsqueda
  const searchInput = modal.querySelector('#producerPacksSearch');
  searchInput.addEventListener('input', (e) => {
    producerPacksState.searchQuery = e.target.value;
    updateProducerPacksGrid();
  });

  // Categoría
  const categorySelect = modal.querySelector('#producerPacksCategory');
  categorySelect.addEventListener('change', (e) => {
    producerPacksState.selectedCategory = e.target.value;
    updateProducerPacksGrid();
  });

  // Ordenar
  const sortSelect = modal.querySelector('#producerPacksSort');
  sortSelect.addEventListener('change', (e) => {
    producerPacksState.sortBy = e.target.value;
    updateProducerPacksGrid();
  });

  // Clicks en el grid
  const grid = modal.querySelector('#producerPacksGrid');
  grid.addEventListener('click', (e) => {
    const previewBtn = e.target.closest('.pack-preview-btn');
    const installBtn = e.target.closest('.pack-install-btn');
    const card = e.target.closest('.producer-pack-card');

    if (previewBtn) {
      e.stopPropagation();
      const packId = previewBtn.dataset.packId;
      toggleProducerPackPreview(packId);
    } else if (installBtn) {
      e.stopPropagation();
      const packId = installBtn.dataset.packId;
      installProducerPack(packId);
    } else if (card) {
      const packId = card.dataset.packId;
      showProducerPackDetails(packId);
    }
  });
}

/**
 * Actualiza el grid de packs
 */
function updateProducerPacksGrid() {
  const grid = document.getElementById('producerPacksGrid');
  if (grid) {
    grid.innerHTML = renderProducerPacksGrid();
  }
}

/**
 * Toggle preview de un pack
 */
function toggleProducerPackPreview(packId) {
  if (producerPacksState.previewingPack === packId) {
    stopProducerPackPreview();
  } else {
    playProducerPackPreview(packId);
  }
}

/**
 * Reproduce preview de un pack
 */
function playProducerPackPreview(packId) {
  stopProducerPackPreview();

  const pack = PRODUCER_PACKS_LIBRARY.find(p => p.id === packId);
  if (!pack) return;

  producerPacksState.previewingPack = packId;

  // Crear un loop de preview simulado
  // En una implementación real, cargaríamos audio de un CDN
  const audioContext = getAudioContext();

  // Generar sonido de preview simple basado en el BPM y estilo del pack
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = pack.category === 'EDM' || pack.category === 'House' ? 'sawtooth' :
                    pack.category === 'Lo-Fi' ? 'sine' : 'square';

  const baseFreq = 220; // A3
  oscillator.frequency.setValueAtTime(baseFreq, audioContext.currentTime);

  gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);

  // Crear patrón rítmico simple basado en BPM
  const beatDuration = 60 / pack.bpm;
  const now = audioContext.currentTime;

  for (let i = 0; i < 8; i++) {
    const noteFreq = baseFreq * (1 + Math.random() * 0.5);
    oscillator.frequency.setValueAtTime(noteFreq, now + i * beatDuration);
    gainNode.gain.setValueAtTime(0.15, now + i * beatDuration);
    gainNode.gain.setValueAtTime(0.05, now + i * beatDuration + beatDuration * 0.5);
  }

  // Fade out al final
  gainNode.gain.setValueAtTime(0.05, now + 8 * beatDuration);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 9 * beatDuration);

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 9 * beatDuration);

  producerPacksState.previewSource = { oscillator, gainNode };

  // Auto-stop después del preview
  setTimeout(() => {
    if (producerPacksState.previewingPack === packId) {
      stopProducerPackPreview();
    }
  }, 9 * beatDuration * 1000);

  showToast(`Preview: ${pack.name}`, { severity: 'info' });
  updateProducerPacksGrid();
}

/**
 * Detiene el preview
 */
function stopProducerPackPreview() {
  if (producerPacksState.previewSource) {
    try {
      producerPacksState.previewSource.oscillator.stop();
    } catch (e) {
      // Ya detenido
    }
    producerPacksState.previewSource = null;
  }
  producerPacksState.previewingPack = null;
  updateProducerPacksGrid();
}

/**
 * Instala un pack (simula la descarga)
 */
async function installProducerPack(packId) {
  const pack = PRODUCER_PACKS_LIBRARY.find(p => p.id === packId);
  if (!pack) return;

  // Verificar si ya está instalado
  if (producerPacksState.installedPacks.includes(packId)) {
    showToast(`${pack.name} ya está instalado`, { severity: 'info' });
    return;
  }

  producerPacksState.downloadingPack = packId;
  updateProducerPacksGrid();

  showToast(`Instalando ${pack.name}...`, { severity: 'info' });

  // Simular descarga (en una implementación real, descargaríamos archivos reales)
  await new Promise(resolve => setTimeout(resolve, 1500 + Math.random() * 1000));

  // Marcar como instalado
  producerPacksState.installedPacks.push(packId);
  producerPacksState.downloadingPack = null;

  // Guardar en localStorage
  localStorage.setItem('neon-grid-producer-packs', JSON.stringify(producerPacksState.installedPacks));

  // Actualizar lista de packs instalados
  const installedList = document.getElementById('installedPacksList');
  if (installedList) {
    installedList.innerHTML = producerPacksState.installedPacks.map(pId => {
      const p = PRODUCER_PACKS_LIBRARY.find(x => x.id === pId);
      return p ? `<div style="padding: 4px 0; color: var(--accent);">✓ ${p.name}</div>` : '';
    }).join('');
  }

  // Añadir los loops del pack a la biblioteca de loops
  addPackLoopsToLibrary(pack);

  updateProducerPacksGrid();
  showToast(`${pack.name} instalado correctamente!`, { severity: 'success' });
}

/**
 * Añade los loops de un pack a la biblioteca
 */
function addPackLoopsToLibrary(pack) {
  if (!pack.contents) return;

  // Crear loops virtuales basados en el contenido del pack
  Object.entries(pack.contents).forEach(([category, items]) => {
    items.forEach((item, index) => {
      const virtualLoop = {
        id: `${pack.id}_${category}_${index}`,
        name: `${pack.name} - ${item}`,
        fileName: `${item}.wav`,
        category: category.charAt(0).toUpperCase() + category.slice(1),
        bpm: pack.bpm,
        duration: 4 * (60 / pack.bpm), // 4 beats
        sampleRate: 44100,
        channels: 2,
        buffer: null, // Se cargaría en una implementación real
        waveformData: null,
        color: pack.coverColor,
        tags: pack.tags,
        favorite: false,
        createdAt: Date.now(),
        fromPack: pack.id
      };

      // Verificar que no existe ya
      const existingLoop = loopLibraryState.loops.find(l => l.id === virtualLoop.id);
      if (!existingLoop) {
        loopLibraryState.loops.push(virtualLoop);
      }
    });
  });

  // Actualizar la biblioteca si está visible
  if (document.getElementById('loopLibraryContent')) {
    renderLoopLibrary();
  }
}

/**
 * Muestra detalles de un pack
 */
function showProducerPackDetails(packId) {
  const pack = PRODUCER_PACKS_LIBRARY.find(p => p.id === packId);
  if (!pack) return;

  const detailsPanel = document.getElementById('producerPackDetails');
  if (!detailsPanel) return;

  producerPacksState.expandedPack = packId;

  detailsPanel.style.display = 'block';
  detailsPanel.innerHTML = `
    <div style="margin-bottom: 16px;">
      <button class="btn btn-small close-details-btn" style="float: right;">✕</button>
      <div style="width: 80px; height: 80px; border-radius: 12px; background: ${pack.coverColor}; display: flex; align-items: center; justify-content: center; font-size: 2.5rem; margin-bottom: 12px;">
        ${getCategoryEmoji(pack.category)}
      </div>
      <h2 style="font-size: 1.2rem; margin: 0 0 4px 0;">${pack.name}</h2>
      <p style="font-size: 0.8rem; color: var(--muted); margin: 0;">por ${pack.producer}</p>
    </div>

    <p style="font-size: 0.85rem; line-height: 1.5; margin-bottom: 16px;">${pack.description}</p>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px;">
      <div style="background: rgba(255,255,255,0.05); padding: 8px; border-radius: 6px; text-align: center;">
        <div style="font-size: 1.1rem; font-weight: bold;">${pack.bpm}</div>
        <div style="font-size: 0.65rem; color: var(--muted);">BPM</div>
      </div>
      <div style="background: rgba(255,255,255,0.05); padding: 8px; border-radius: 6px; text-align: center;">
        <div style="font-size: 1.1rem; font-weight: bold;">${pack.key}</div>
        <div style="font-size: 0.65rem; color: var(--muted);">Key</div>
      </div>
      <div style="background: rgba(255,255,255,0.05); padding: 8px; border-radius: 6px; text-align: center;">
        <div style="font-size: 1.1rem; font-weight: bold;">${pack.totalLoops}</div>
        <div style="font-size: 0.65rem; color: var(--muted);">Loops</div>
      </div>
      <div style="background: rgba(255,255,255,0.05); padding: 8px; border-radius: 6px; text-align: center;">
        <div style="font-size: 1.1rem; font-weight: bold;">${pack.totalSamples}</div>
        <div style="font-size: 0.65rem; color: var(--muted);">Samples</div>
      </div>
    </div>

    <div style="margin-bottom: 16px;">
      <h4 style="font-size: 0.8rem; margin-bottom: 8px;">Tags</h4>
      <div style="display: flex; gap: 6px; flex-wrap: wrap;">
        ${pack.tags.map(tag => `<span style="font-size: 0.7rem; padding: 3px 8px; background: ${pack.coverColor}33; border-radius: 10px;">${tag}</span>`).join('')}
      </div>
    </div>

    <div style="margin-bottom: 16px;">
      <h4 style="font-size: 0.8rem; margin-bottom: 8px;">Contenido</h4>
      ${Object.entries(pack.contents).map(([category, items]) => `
        <div style="margin-bottom: 8px;">
          <div style="font-size: 0.7rem; color: var(--muted); margin-bottom: 4px;">${category.toUpperCase()} (${items.length})</div>
          <div style="font-size: 0.65rem; color: var(--text); opacity: 0.8; line-height: 1.5;">
            ${items.slice(0, 3).join(', ')}${items.length > 3 ? ` +${items.length - 3} más` : ''}
          </div>
        </div>
      `).join('')}
    </div>

    <div style="display: flex; gap: 8px;">
      <button class="btn detail-preview-btn" data-pack-id="${pack.id}" style="flex: 1;">▶ Preview</button>
      <button class="btn detail-install-btn" data-pack-id="${pack.id}" style="flex: 1; background: ${pack.coverColor};">
        ${producerPacksState.installedPacks.includes(pack.id) ? '✓ Installed' : '📥 Install'}
      </button>
    </div>
  `;

  // Eventos del panel de detalles
  detailsPanel.querySelector('.close-details-btn').addEventListener('click', () => {
    detailsPanel.style.display = 'none';
    producerPacksState.expandedPack = null;
  });

  detailsPanel.querySelector('.detail-preview-btn').addEventListener('click', (e) => {
    const packId = e.target.dataset.packId;
    toggleProducerPackPreview(packId);
  });

  detailsPanel.querySelector('.detail-install-btn').addEventListener('click', (e) => {
    const packId = e.target.dataset.packId;
    installProducerPack(packId);
  });
}

/**
 * Carga los packs instalados desde localStorage
 */
function loadInstalledProducerPacks() {
  try {
    const saved = localStorage.getItem('neon-grid-producer-packs');
    if (saved) {
      producerPacksState.installedPacks = JSON.parse(saved);
    }
  } catch (e) {
    console.warn('[ProducerPacks] Error cargando packs instalados:', e);
  }
}

// Cargar packs instalados al iniciar
loadInstalledProducerPacks();

// ============================================================================
// === FIN PRODUCER PACKS ===
// ============================================================================

  // ============================================================================
  // === STUBS/FUNCIONES FALTANTES ===
  // ============================================================================

  let previewAudio = null;

  function previewPack(packId) {
    const pack = producerPacksState.packs?.find(p => p.id === packId);
    if (!pack || !pack.previewUrl) {
      devLog("ProducerPacks", " No hay preview disponible");
      return;
    }
    stopPackPreview();
    previewAudio = new Audio(pack.previewUrl);
    previewAudio.play().catch(e => console.error('[ProducerPacks] Error preview:', e));
    devLog("ProducerPacks", ` Reproduciendo preview de ${pack.name}`);
  }

  function stopPackPreview() {
    if (previewAudio) {
      previewAudio.pause();
      previewAudio = null;
    }
  }

  // ============================================================================
  // === EXPORTACIONES ===
  // ============================================================================

  // Funciones adicionales faltantes
  function installPack(packId) {
    const pack = producerPacksState.packs?.find(p => p.id === packId);
    if (!pack) return false;
    if (!producerPacksState.installedPacks) producerPacksState.installedPacks = [];
    if (!producerPacksState.installedPacks.includes(packId)) {
      producerPacksState.installedPacks.push(packId);
      devLog("ProducerPacks", ` Pack instalado: ${pack.name}`);
    }
    return true;
  }

  function expandPack(packId) {
    producerPacksState.expandedPackId = packId;
    if (typeof renderProducerPacksGrid === 'function') renderProducerPacksGrid();
  }

  // loadInstalledProducerPacks real definido ARRIBA (lee 'neon-grid-producer-packs', la MISMA
  // clave que usa el save). Este stub leía 'ngm-installed-packs' (clave nunca escrita) → no
  // cargaba los packs instalados; pisaba por hoisting. Eliminado.

  window.producerPacksState = producerPacksState;
  window.openProducerPacks = openProducerPacks;
  window.renderProducerPacksGrid = renderProducerPacksGrid;
  window.getCategoryEmoji = getCategoryEmoji;
  window.formatDownloads = formatDownloads;
  window.previewPack = previewPack;
  window.stopPackPreview = stopPackPreview;
  window.installPack = installPack;
  window.expandPack = expandPack;
  window.loadInstalledProducerPacks = loadInstalledProducerPacks;

  console.log('[ProducerPacks] Subsistema cargado (10 funciones/estados exportados)');

})();
