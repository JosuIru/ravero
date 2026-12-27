/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Sample Browser                      ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Navegador de samples con:                                               ║
 * ║  - Navegación de carpetas (IndexedDB)                                    ║
 * ║  - Preview de audio al hover/click                                       ║
 * ║  - Filtros: tipo, duración, BPM                                          ║
 * ║  - Favoritos y búsqueda                                                  ║
 * ║  - Drag desde browser a proyecto                                         ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const STORAGE_KEY = 'ngm-sample-library';
  const DB_NAME = 'ngm-samples';
  const DB_VERSION = 1;

  const SAMPLE_CATEGORIES = {
    DRUMS: 'drums',
    BASS: 'bass',
    SYNTH: 'synth',
    FX: 'fx',
    VOCAL: 'vocal',
    LOOP: 'loop',
    ONESHOT: 'oneshot',
    OTHER: 'other'
  };

  // ============================================
  // CLASE: SampleLibrary (IndexedDB)
  // ============================================

  class SampleLibrary {
    constructor() {
      this.db = null;
      this.samples = new Map();
      this.folders = new Map();
      this.favorites = new Set();
    }

    async init() {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          this.db = request.result;
          this._loadFavorites();
          resolve(this);
        };

        request.onupgradeneeded = (event) => {
          const db = event.target.result;

          // Store para samples
          if (!db.objectStoreNames.contains('samples')) {
            const samplesStore = db.createObjectStore('samples', { keyPath: 'id' });
            samplesStore.createIndex('name', 'name', { unique: false });
            samplesStore.createIndex('category', 'category', { unique: false });
            samplesStore.createIndex('folder', 'folder', { unique: false });
          }

          // Store para folders
          if (!db.objectStoreNames.contains('folders')) {
            db.createObjectStore('folders', { keyPath: 'id' });
          }

          // Store para audio buffers
          if (!db.objectStoreNames.contains('buffers')) {
            db.createObjectStore('buffers', { keyPath: 'sampleId' });
          }
        };
      });
    }

    async addSample(sampleData, audioBuffer) {
      const id = `sample_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const sample = {
        id,
        name: sampleData.name,
        category: sampleData.category || SAMPLE_CATEGORIES.OTHER,
        folder: sampleData.folder || 'root',
        duration: audioBuffer.duration,
        sampleRate: audioBuffer.sampleRate,
        channels: audioBuffer.numberOfChannels,
        size: sampleData.size || 0,
        bpm: sampleData.bpm || null,
        key: sampleData.key || null,
        tags: sampleData.tags || [],
        addedAt: new Date().toISOString()
      };

      // Guardar sample metadata
      await this._dbPut('samples', sample);

      // Guardar audio buffer (convertido a ArrayBuffer)
      const bufferData = this._audioBufferToArrayBuffer(audioBuffer);
      await this._dbPut('buffers', { sampleId: id, data: bufferData, channels: audioBuffer.numberOfChannels, sampleRate: audioBuffer.sampleRate });

      this.samples.set(id, sample);

      return sample;
    }

    async getSample(id) {
      return this.samples.get(id) || await this._dbGet('samples', id);
    }

    async getSampleBuffer(id, audioContext) {
      const bufferData = await this._dbGet('buffers', id);
      if (!bufferData) return null;

      return this._arrayBufferToAudioBuffer(bufferData.data, bufferData.channels, bufferData.sampleRate, audioContext);
    }

    async deleteSample(id) {
      await this._dbDelete('samples', id);
      await this._dbDelete('buffers', id);
      this.samples.delete(id);
      this.favorites.delete(id);
      this._saveFavorites();
    }

    async getAllSamples() {
      const samples = await this._dbGetAll('samples');
      for (const sample of samples) {
        this.samples.set(sample.id, sample);
      }
      return samples;
    }

    async getSamplesByCategory(category) {
      const all = await this.getAllSamples();
      return all.filter(s => s.category === category);
    }

    async getSamplesByFolder(folder) {
      const all = await this.getAllSamples();
      return all.filter(s => s.folder === folder);
    }

    async searchSamples(query) {
      const all = await this.getAllSamples();
      const lowerQuery = query.toLowerCase();

      return all.filter(s =>
        s.name.toLowerCase().includes(lowerQuery) ||
        s.tags.some(t => t.toLowerCase().includes(lowerQuery))
      );
    }

    // Favoritos
    toggleFavorite(id) {
      if (this.favorites.has(id)) {
        this.favorites.delete(id);
      } else {
        this.favorites.add(id);
      }
      this._saveFavorites();
      return this.favorites.has(id);
    }

    isFavorite(id) {
      return this.favorites.has(id);
    }

    getFavorites() {
      return Array.from(this.favorites);
    }

    _saveFavorites() {
      localStorage.setItem(`${STORAGE_KEY}-favorites`, JSON.stringify(Array.from(this.favorites)));
    }

    _loadFavorites() {
      try {
        const stored = localStorage.getItem(`${STORAGE_KEY}-favorites`);
        if (stored) {
          this.favorites = new Set(JSON.parse(stored));
        }
      } catch (e) {
        console.error('[SampleLibrary] Error cargando favoritos:', e);
      }
    }

    // Helpers IndexedDB
    _dbPut(storeName, data) {
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const request = store.put(data);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }

    _dbGet(storeName, key) {
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const request = store.get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }

    _dbDelete(storeName, key) {
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const request = store.delete(key);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    }

    _dbGetAll(storeName) {
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }

    // Conversión de buffers
    _audioBufferToArrayBuffer(audioBuffer) {
      const channels = audioBuffer.numberOfChannels;
      const length = audioBuffer.length;
      const data = new Float32Array(channels * length);

      for (let c = 0; c < channels; c++) {
        const channelData = audioBuffer.getChannelData(c);
        data.set(channelData, c * length);
      }

      return data.buffer;
    }

    _arrayBufferToAudioBuffer(arrayBuffer, channels, sampleRate, audioContext) {
      const data = new Float32Array(arrayBuffer);
      const length = data.length / channels;
      const audioBuffer = audioContext.createBuffer(channels, length, sampleRate);

      for (let c = 0; c < channels; c++) {
        const channelData = audioBuffer.getChannelData(c);
        channelData.set(data.subarray(c * length, (c + 1) * length));
      }

      return audioBuffer;
    }
  }

  // ============================================
  // CLASE: SampleBrowser (UI)
  // ============================================

  class SampleBrowser {
    constructor(audioContext, options = {}) {
      this.audioContext = audioContext;
      this.library = new SampleLibrary();
      this.container = null;

      // Estado
      this.currentFolder = 'root';
      this.currentFilter = null;
      this.searchQuery = '';
      this.sortBy = 'name';
      this.sortOrder = 'asc';

      // Preview
      this.previewGain = audioContext.createGain();
      this.previewGain.gain.value = 0.5;
      this.previewGain.connect(audioContext.destination);
      this.currentPreviewSource = null;

      // Callbacks
      this.onSampleSelect = options.onSampleSelect || null;
      this.onSampleDrop = options.onSampleDrop || null;

      // Inicializar
      this._init();
    }

    async _init() {
      await this.library.init();
      await this._loadSamples();
    }

    async _loadSamples() {
      this.samples = await this.library.getAllSamples();
      this._renderSampleList();
    }

    // ============================================
    // RENDERIZADO UI
    // ============================================

    mount(container) {
      this.container = container;
      this._render();
    }

    _render() {
      if (!this.container) return;

      this.container.innerHTML = `
        <div class="sample-browser">
          <div class="sample-browser-header">
            <div class="sample-search">
              <input type="search" placeholder="Buscar samples..." class="sample-search-input" />
            </div>
            <div class="sample-filters">
              <select class="sample-category-filter">
                <option value="">Todas las categorías</option>
                ${Object.entries(SAMPLE_CATEGORIES).map(([key, value]) =>
                  `<option value="${value}">${key}</option>`
                ).join('')}
              </select>
              <button class="sample-favorites-btn" title="Mostrar favoritos">★</button>
            </div>
          </div>

          <div class="sample-browser-toolbar">
            <button class="sample-add-btn" title="Añadir samples">+ Añadir</button>
            <span class="sample-count">0 samples</span>
            <select class="sample-sort">
              <option value="name">Nombre</option>
              <option value="duration">Duración</option>
              <option value="addedAt">Fecha</option>
            </select>
          </div>

          <div class="sample-list" tabindex="0"></div>

          <div class="sample-preview-bar">
            <div class="preview-waveform"></div>
            <span class="preview-name">-</span>
            <span class="preview-duration">0:00</span>
          </div>
        </div>
      `;

      this._attachEventListeners();
      this._renderSampleList();
    }

    _renderSampleList() {
      const listContainer = this.container?.querySelector('.sample-list');
      if (!listContainer) return;

      let samples = this._getFilteredSamples();
      samples = this._sortSamples(samples);

      // Actualizar contador
      const countEl = this.container.querySelector('.sample-count');
      if (countEl) countEl.textContent = `${samples.length} samples`;

      if (samples.length === 0) {
        listContainer.innerHTML = `
          <div class="sample-empty">
            <p>No hay samples</p>
            <button class="sample-add-first-btn">Añadir samples</button>
          </div>
        `;
        return;
      }

      listContainer.innerHTML = samples.map(sample => `
        <div class="sample-item" data-id="${sample.id}" draggable="true">
          <div class="sample-waveform-mini"></div>
          <div class="sample-info">
            <span class="sample-name">${this._escapeHtml(sample.name)}</span>
            <span class="sample-meta">
              ${this._formatDuration(sample.duration)} | ${sample.category}
            </span>
          </div>
          <button class="sample-favorite-btn ${this.library.isFavorite(sample.id) ? 'active' : ''}" data-id="${sample.id}">★</button>
          <button class="sample-play-btn" data-id="${sample.id}">▶</button>
        </div>
      `).join('');
    }

    _getFilteredSamples() {
      let samples = Array.from(this.samples || []);

      // Filtro por búsqueda
      if (this.searchQuery) {
        const query = this.searchQuery.toLowerCase();
        samples = samples.filter(s =>
          s.name.toLowerCase().includes(query) ||
          (s.tags && s.tags.some(t => t.toLowerCase().includes(query)))
        );
      }

      // Filtro por categoría
      if (this.currentFilter) {
        samples = samples.filter(s => s.category === this.currentFilter);
      }

      // Filtro por favoritos
      if (this.showFavoritesOnly) {
        samples = samples.filter(s => this.library.isFavorite(s.id));
      }

      return samples;
    }

    _sortSamples(samples) {
      return samples.sort((a, b) => {
        let comparison = 0;

        switch (this.sortBy) {
          case 'name':
            comparison = a.name.localeCompare(b.name);
            break;
          case 'duration':
            comparison = a.duration - b.duration;
            break;
          case 'addedAt':
            comparison = new Date(a.addedAt) - new Date(b.addedAt);
            break;
        }

        return this.sortOrder === 'desc' ? -comparison : comparison;
      });
    }

    // ============================================
    // EVENT LISTENERS
    // ============================================

    _attachEventListeners() {
      if (!this.container) return;

      // Búsqueda
      const searchInput = this.container.querySelector('.sample-search-input');
      searchInput?.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this._renderSampleList();
      });

      // Filtro de categoría
      const categoryFilter = this.container.querySelector('.sample-category-filter');
      categoryFilter?.addEventListener('change', (e) => {
        this.currentFilter = e.target.value || null;
        this._renderSampleList();
      });

      // Favoritos
      const favBtn = this.container.querySelector('.sample-favorites-btn');
      favBtn?.addEventListener('click', () => {
        this.showFavoritesOnly = !this.showFavoritesOnly;
        favBtn.classList.toggle('active', this.showFavoritesOnly);
        this._renderSampleList();
      });

      // Sort
      const sortSelect = this.container.querySelector('.sample-sort');
      sortSelect?.addEventListener('change', (e) => {
        this.sortBy = e.target.value;
        this._renderSampleList();
      });

      // Añadir samples
      const addBtn = this.container.querySelector('.sample-add-btn');
      addBtn?.addEventListener('click', () => this._openFileDialog());

      // Delegación de eventos en la lista
      const listContainer = this.container.querySelector('.sample-list');
      listContainer?.addEventListener('click', (e) => this._handleListClick(e));
      listContainer?.addEventListener('dragstart', (e) => this._handleDragStart(e));
      listContainer?.addEventListener('mouseenter', (e) => this._handleMouseEnter(e), true);
      listContainer?.addEventListener('mouseleave', (e) => this._handleMouseLeave(e), true);
    }

    _handleListClick(e) {
      const playBtn = e.target.closest('.sample-play-btn');
      if (playBtn) {
        e.stopPropagation();
        this._playPreview(playBtn.dataset.id);
        return;
      }

      const favBtn = e.target.closest('.sample-favorite-btn');
      if (favBtn) {
        e.stopPropagation();
        const isFav = this.library.toggleFavorite(favBtn.dataset.id);
        favBtn.classList.toggle('active', isFav);
        return;
      }

      const item = e.target.closest('.sample-item');
      if (item) {
        this._selectSample(item.dataset.id);
      }

      const addFirstBtn = e.target.closest('.sample-add-first-btn');
      if (addFirstBtn) {
        this._openFileDialog();
      }
    }

    _handleDragStart(e) {
      const item = e.target.closest('.sample-item');
      if (!item) return;

      const sampleId = item.dataset.id;
      e.dataTransfer.setData('application/x-ngm-sample', sampleId);
      e.dataTransfer.effectAllowed = 'copy';

      // Visual feedback
      item.classList.add('dragging');
      setTimeout(() => item.classList.remove('dragging'), 0);
    }

    _handleMouseEnter(e) {
      const item = e.target.closest('.sample-item');
      if (item) {
        // Preview on hover (opcional)
        // this._playPreview(item.dataset.id);
      }
    }

    _handleMouseLeave(e) {
      const item = e.target.closest('.sample-item');
      if (item) {
        // Detener preview si está activo
      }
    }

    // ============================================
    // PREVIEW
    // ============================================

    async _playPreview(sampleId) {
      // Detener preview anterior
      this._stopPreview();

      try {
        const buffer = await this.library.getSampleBuffer(sampleId, this.audioContext);
        if (!buffer) return;

        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(this.previewGain);
        source.start();

        this.currentPreviewSource = source;

        // Actualizar UI de preview
        const sample = await this.library.getSample(sampleId);
        this._updatePreviewUI(sample);

        // Auto-stop al terminar
        source.onended = () => {
          this.currentPreviewSource = null;
        };

      } catch (error) {
        console.error('[SampleBrowser] Error reproduciendo preview:', error);
      }
    }

    _stopPreview() {
      if (this.currentPreviewSource) {
        try {
          this.currentPreviewSource.stop();
        } catch {
          // AudioBufferSourceNode.stop() puede fallar si ya se detuvo - ignorar
        }
        this.currentPreviewSource = null;
      }
    }

    _updatePreviewUI(sample) {
      const nameEl = this.container?.querySelector('.preview-name');
      const durationEl = this.container?.querySelector('.preview-duration');

      if (nameEl) nameEl.textContent = sample.name;
      if (durationEl) durationEl.textContent = this._formatDuration(sample.duration);
    }

    // ============================================
    // SELECCIÓN
    // ============================================

    async _selectSample(sampleId) {
      const sample = await this.library.getSample(sampleId);
      if (!sample) return;

      // Marcar como seleccionado en UI
      this.container?.querySelectorAll('.sample-item').forEach(item => {
        item.classList.toggle('selected', item.dataset.id === sampleId);
      });

      if (this.onSampleSelect) {
        const buffer = await this.library.getSampleBuffer(sampleId, this.audioContext);
        this.onSampleSelect({ sample, buffer });
      }
    }

    // ============================================
    // AÑADIR SAMPLES
    // ============================================

    async _openFileDialog() {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.wav,.mp3,.ogg,.flac,.aiff,.aif';
      input.multiple = true;

      input.onchange = async (e) => {
        const files = Array.from(e.target.files);
        await this._importFiles(files);
      };

      input.click();
    }

    async _importFiles(files) {
      for (const file of files) {
        try {
          const arrayBuffer = await file.arrayBuffer();
          const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

          const sampleData = {
            name: file.name.replace(/\.[^/.]+$/, ''),
            category: this._detectCategory(file.name),
            size: file.size
          };

          await this.library.addSample(sampleData, audioBuffer);
        } catch (error) {
          console.error(`[SampleBrowser] Error importando ${file.name}:`, error);
        }
      }

      await this._loadSamples();
    }

    _detectCategory(filename) {
      const lower = filename.toLowerCase();

      if (/kick|snare|hat|clap|tom|perc|drum/i.test(lower)) return SAMPLE_CATEGORIES.DRUMS;
      if (/bass|sub|808/i.test(lower)) return SAMPLE_CATEGORIES.BASS;
      if (/synth|lead|pad|chord/i.test(lower)) return SAMPLE_CATEGORIES.SYNTH;
      if (/fx|riser|sweep|impact|noise/i.test(lower)) return SAMPLE_CATEGORIES.FX;
      if (/vox|vocal|voice/i.test(lower)) return SAMPLE_CATEGORIES.VOCAL;
      if (/loop|bpm/i.test(lower)) return SAMPLE_CATEGORIES.LOOP;

      return SAMPLE_CATEGORIES.ONESHOT;
    }

    // ============================================
    // UTILIDADES
    // ============================================

    _formatDuration(seconds) {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    _escapeHtml(text) {
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    // Limpiar recursos
    destroy() {
      this._stopPreview();
      this.previewGain.disconnect();
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let sampleBrowserInstance = null;

  function getSampleBrowser(audioContext) {
    if (!sampleBrowserInstance && audioContext) {
      sampleBrowserInstance = new SampleBrowser(audioContext);
    }
    return sampleBrowserInstance;
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SampleBrowser, SampleLibrary, getSampleBrowser, SAMPLE_CATEGORIES };
  }

  if (typeof window !== 'undefined') {
    window.SampleBrowser = SampleBrowser;
    window.SampleLibrary = SampleLibrary;
    window.getSampleBrowser = getSampleBrowser;
    window.SAMPLE_CATEGORIES = SAMPLE_CATEGORIES;
  }

})();
