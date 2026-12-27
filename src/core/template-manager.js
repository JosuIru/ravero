/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Template Manager                    ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de templates de proyecto:                                       ║
 * ║  - Crear template desde proyecto actual                                  ║
 * ║  - Templates predefinidos por género                                     ║
 * ║  - Incluye: tracks, efectos, routing, presets                           ║
 * ║  - Import/export como JSON                                               ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const STORAGE_KEY = 'ngm-templates';
  const TEMPLATE_VERSION = '1.0.0';

  // ============================================
  // TEMPLATES PREDEFINIDOS
  // ============================================

  const PRESET_TEMPLATES = {
    techno: {
      id: 'preset_techno',
      name: 'Techno',
      description: 'Template para techno con kick potente, hi-hats y bass',
      genre: 'techno',
      bpm: 130,
      timeSignature: { numerator: 4, denominator: 4 },
      tracks: [
        { name: 'Kick', type: 'drums', color: '#ff4444', synth: 'membrane', muted: false, volume: 0.85 },
        { name: 'Clap', type: 'drums', color: '#ff6644', synth: 'noise', muted: false, volume: 0.7 },
        { name: 'HiHat', type: 'drums', color: '#ffaa44', synth: 'metal', muted: false, volume: 0.6 },
        { name: 'Perc', type: 'drums', color: '#ffcc44', synth: 'fm', muted: false, volume: 0.5 },
        { name: 'Bass', type: 'bass', color: '#44ff44', synth: 'mono', muted: false, volume: 0.8 },
        { name: 'Lead', type: 'synth', color: '#44ffff', synth: 'poly', muted: true, volume: 0.6 },
        { name: 'Pad', type: 'synth', color: '#4444ff', synth: 'duo', muted: true, volume: 0.4 },
        { name: 'FX', type: 'fx', color: '#ff44ff', synth: 'noise', muted: true, volume: 0.3 }
      ],
      sends: [
        { name: 'Reverb', type: 'reverb', wetLevel: 0.3 },
        { name: 'Delay', type: 'delay', wetLevel: 0.25 }
      ],
      patterns: {
        0: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], // Kick four-on-floor
        1: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], // Clap on 2 and 4
        2: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0]  // Offbeat hi-hat
      }
    },

    house: {
      id: 'preset_house',
      name: 'House',
      description: 'Template para house con groove clásico',
      genre: 'house',
      bpm: 124,
      timeSignature: { numerator: 4, denominator: 4 },
      tracks: [
        { name: 'Kick', type: 'drums', color: '#e64444', synth: 'membrane', muted: false, volume: 0.8 },
        { name: 'Clap', type: 'drums', color: '#e66644', synth: 'noise', muted: false, volume: 0.65 },
        { name: 'HiHat', type: 'drums', color: '#e6aa44', synth: 'metal', muted: false, volume: 0.55 },
        { name: 'Shaker', type: 'drums', color: '#e6cc44', synth: 'noise', muted: false, volume: 0.4 },
        { name: 'Bass', type: 'bass', color: '#44e644', synth: 'mono', muted: false, volume: 0.75 },
        { name: 'Chords', type: 'synth', color: '#44e6e6', synth: 'poly', muted: false, volume: 0.5 },
        { name: 'Stab', type: 'synth', color: '#4444e6', synth: 'fm', muted: true, volume: 0.6 },
        { name: 'Vocal', type: 'vocal', color: '#e644e6', synth: 'sampler', muted: true, volume: 0.5 }
      ],
      sends: [
        { name: 'Reverb', type: 'reverb', wetLevel: 0.35 },
        { name: 'Delay', type: 'delay', wetLevel: 0.2 }
      ],
      patterns: {
        0: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
        1: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        2: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0]
      }
    },

    ambient: {
      id: 'preset_ambient',
      name: 'Ambient',
      description: 'Template atmosférico con pads y texturas',
      genre: 'ambient',
      bpm: 80,
      timeSignature: { numerator: 4, denominator: 4 },
      tracks: [
        { name: 'Pad 1', type: 'synth', color: '#6688cc', synth: 'duo', muted: false, volume: 0.5 },
        { name: 'Pad 2', type: 'synth', color: '#8866cc', synth: 'poly', muted: false, volume: 0.4 },
        { name: 'Texture', type: 'fx', color: '#cc8866', synth: 'noise', muted: false, volume: 0.3 },
        { name: 'Drone', type: 'synth', color: '#66ccaa', synth: 'mono', muted: false, volume: 0.35 },
        { name: 'Bell', type: 'synth', color: '#ccaa66', synth: 'fm', muted: true, volume: 0.4 },
        { name: 'Pluck', type: 'synth', color: '#aa66cc', synth: 'pluck', muted: true, volume: 0.45 },
        { name: 'Sub', type: 'bass', color: '#66aacc', synth: 'mono', muted: true, volume: 0.5 },
        { name: 'FX', type: 'fx', color: '#cc66aa', synth: 'noise', muted: true, volume: 0.25 }
      ],
      sends: [
        { name: 'Reverb', type: 'reverb', wetLevel: 0.6 },
        { name: 'Delay', type: 'delay', wetLevel: 0.4 }
      ],
      patterns: {}
    },

    dnb: {
      id: 'preset_dnb',
      name: 'Drum & Bass',
      description: 'Template para D&B con breaks y bass pesado',
      genre: 'dnb',
      bpm: 174,
      timeSignature: { numerator: 4, denominator: 4 },
      tracks: [
        { name: 'Kick', type: 'drums', color: '#ff3333', synth: 'membrane', muted: false, volume: 0.85 },
        { name: 'Snare', type: 'drums', color: '#ff5533', synth: 'noise', muted: false, volume: 0.75 },
        { name: 'HiHat', type: 'drums', color: '#ff9933', synth: 'metal', muted: false, volume: 0.5 },
        { name: 'Break', type: 'drums', color: '#ffbb33', synth: 'sampler', muted: true, volume: 0.6 },
        { name: 'Sub', type: 'bass', color: '#33ff33', synth: 'mono', muted: false, volume: 0.9 },
        { name: 'Reese', type: 'bass', color: '#33ff99', synth: 'duo', muted: true, volume: 0.7 },
        { name: 'Pad', type: 'synth', color: '#3399ff', synth: 'poly', muted: true, volume: 0.4 },
        { name: 'Lead', type: 'synth', color: '#9933ff', synth: 'fm', muted: true, volume: 0.55 }
      ],
      sends: [
        { name: 'Reverb', type: 'reverb', wetLevel: 0.25 },
        { name: 'Delay', type: 'delay', wetLevel: 0.3 }
      ],
      patterns: {
        0: [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
        1: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1]
      }
    },

    lofi: {
      id: 'preset_lofi',
      name: 'Lo-Fi Hip Hop',
      description: 'Template relajado con textura vintage',
      genre: 'lofi',
      bpm: 85,
      timeSignature: { numerator: 4, denominator: 4 },
      tracks: [
        { name: 'Kick', type: 'drums', color: '#aa7755', synth: 'membrane', muted: false, volume: 0.7 },
        { name: 'Snare', type: 'drums', color: '#aa8855', synth: 'noise', muted: false, volume: 0.6 },
        { name: 'HiHat', type: 'drums', color: '#aa9955', synth: 'metal', muted: false, volume: 0.45 },
        { name: 'Perc', type: 'drums', color: '#aaaa55', synth: 'fm', muted: true, volume: 0.35 },
        { name: 'Bass', type: 'bass', color: '#55aa77', synth: 'mono', muted: false, volume: 0.65 },
        { name: 'Keys', type: 'synth', color: '#5577aa', synth: 'poly', muted: false, volume: 0.5 },
        { name: 'Guitar', type: 'synth', color: '#7755aa', synth: 'pluck', muted: true, volume: 0.55 },
        { name: 'Vinyl', type: 'fx', color: '#aa5577', synth: 'noise', muted: false, volume: 0.15 }
      ],
      sends: [
        { name: 'Reverb', type: 'reverb', wetLevel: 0.4 },
        { name: 'Delay', type: 'delay', wetLevel: 0.2 }
      ],
      patterns: {
        0: [1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,0],
        1: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0]
      }
    },

    empty: {
      id: 'preset_empty',
      name: 'Proyecto Vacío',
      description: '8 pistas vacías para empezar desde cero',
      genre: 'other',
      bpm: 120,
      timeSignature: { numerator: 4, denominator: 4 },
      tracks: [
        { name: 'Track 1', type: 'synth', color: '#ff6b6b', synth: 'poly', muted: false, volume: 0.7 },
        { name: 'Track 2', type: 'synth', color: '#feca57', synth: 'poly', muted: false, volume: 0.7 },
        { name: 'Track 3', type: 'synth', color: '#48dbfb', synth: 'poly', muted: false, volume: 0.7 },
        { name: 'Track 4', type: 'synth', color: '#ff9ff3', synth: 'poly', muted: false, volume: 0.7 },
        { name: 'Track 5', type: 'synth', color: '#54a0ff', synth: 'poly', muted: false, volume: 0.7 },
        { name: 'Track 6', type: 'synth', color: '#5f27cd', synth: 'poly', muted: false, volume: 0.7 },
        { name: 'Track 7', type: 'synth', color: '#00d2d3', synth: 'poly', muted: false, volume: 0.7 },
        { name: 'Track 8', type: 'synth', color: '#1dd1a1', synth: 'poly', muted: false, volume: 0.7 }
      ],
      sends: [
        { name: 'Reverb', type: 'reverb', wetLevel: 0.3 },
        { name: 'Delay', type: 'delay', wetLevel: 0.25 }
      ],
      patterns: {}
    }
  };

  // ============================================
  // CLASE: TemplateManager
  // ============================================

  class TemplateManager {
    constructor() {
      this.userTemplates = new Map();
      this._loadFromStorage();
    }

    // ============================================
    // TEMPLATES PREDEFINIDOS
    // ============================================

    getPresetTemplates() {
      return Object.values(PRESET_TEMPLATES);
    }

    getPresetTemplate(id) {
      return PRESET_TEMPLATES[id] || Object.values(PRESET_TEMPLATES).find(t => t.id === id);
    }

    // ============================================
    // TEMPLATES DE USUARIO
    // ============================================

    getUserTemplates() {
      return Array.from(this.userTemplates.values());
    }

    getUserTemplate(id) {
      return this.userTemplates.get(id);
    }

    getAllTemplates() {
      return [...this.getPresetTemplates(), ...this.getUserTemplates()];
    }

    // ============================================
    // CREAR TEMPLATE DESDE PROYECTO
    // ============================================

    createFromProject(projectState, options = {}) {
      const id = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const template = {
        id,
        version: TEMPLATE_VERSION,
        name: options.name || 'Mi Template',
        description: options.description || '',
        genre: options.genre || 'other',
        createdAt: new Date().toISOString(),
        isUserTemplate: true,

        // Datos del proyecto
        bpm: projectState.bpm || 120,
        timeSignature: projectState.timeSignature || { numerator: 4, denominator: 4 },

        // Tracks
        tracks: this._extractTracksFromProject(projectState),

        // Sends
        sends: this._extractSendsFromProject(projectState),

        // Patterns (opcional)
        patterns: options.includePatterns ? this._extractPatternsFromProject(projectState) : {},

        // Master settings
        masterSettings: {
          volume: projectState.masterVolume || 1,
          limiter: projectState.limiterEnabled || false
        }
      };

      this.userTemplates.set(id, template);
      this._saveToStorage();

      return template;
    }

    _extractTracksFromProject(projectState) {
      const tracks = [];
      const projectTracks = projectState.tracks || [];

      for (const track of projectTracks) {
        tracks.push({
          name: track.name || `Track ${tracks.length + 1}`,
          type: track.type || 'synth',
          color: track.color || '#888888',
          synth: track.synth || 'poly',
          muted: track.muted || false,
          volume: track.volume || 0.7,
          pan: track.pan || 0,
          effects: track.effects || []
        });
      }

      return tracks;
    }

    _extractSendsFromProject(projectState) {
      const sends = [];
      const projectSends = projectState.sends || [];

      for (const send of projectSends) {
        sends.push({
          name: send.name || `Send ${sends.length + 1}`,
          type: send.type || 'reverb',
          wetLevel: send.wetLevel || 0.3
        });
      }

      return sends;
    }

    _extractPatternsFromProject(projectState) {
      // Copiar patrones del proyecto
      return projectState.patterns || {};
    }

    // ============================================
    // APLICAR TEMPLATE
    // ============================================

    applyTemplate(templateId, targetState) {
      const template = this.getPresetTemplate(templateId) || this.getUserTemplate(templateId);
      if (!template) {
        throw new Error(`Template no encontrado: ${templateId}`);
      }

      // Aplicar configuración básica
      if (targetState.setBpm) {
        targetState.setBpm(template.bpm);
      } else {
        targetState.bpm = template.bpm;
      }

      if (targetState.setTimeSignature) {
        targetState.setTimeSignature(template.timeSignature);
      } else {
        targetState.timeSignature = template.timeSignature;
      }

      // Aplicar tracks
      targetState.tracks = template.tracks.map(t => ({ ...t }));

      // Aplicar sends
      targetState.sends = template.sends.map(s => ({ ...s }));

      // Aplicar patterns si existen
      if (template.patterns && Object.keys(template.patterns).length > 0) {
        targetState.patterns = JSON.parse(JSON.stringify(template.patterns));
      }

      // Master settings
      if (template.masterSettings) {
        targetState.masterVolume = template.masterSettings.volume;
        targetState.limiterEnabled = template.masterSettings.limiter;
      }

      return targetState;
    }

    // ============================================
    // GESTIÓN DE TEMPLATES
    // ============================================

    deleteUserTemplate(id) {
      if (!this.userTemplates.has(id)) return false;

      this.userTemplates.delete(id);
      this._saveToStorage();

      return true;
    }

    renameUserTemplate(id, newName) {
      const template = this.userTemplates.get(id);
      if (!template) return false;

      template.name = newName;
      this._saveToStorage();

      return true;
    }

    duplicateTemplate(id, newName) {
      const original = this.getPresetTemplate(id) || this.getUserTemplate(id);
      if (!original) return null;

      const newId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const duplicate = {
        ...JSON.parse(JSON.stringify(original)),
        id: newId,
        name: newName || `${original.name} (copia)`,
        isUserTemplate: true,
        createdAt: new Date().toISOString()
      };

      this.userTemplates.set(newId, duplicate);
      this._saveToStorage();

      return duplicate;
    }

    // ============================================
    // IMPORT / EXPORT
    // ============================================

    exportTemplate(id) {
      const template = this.getPresetTemplate(id) || this.getUserTemplate(id);
      if (!template) return null;

      return JSON.stringify(template, null, 2);
    }

    importTemplate(jsonString) {
      try {
        const template = JSON.parse(jsonString);

        // Validar estructura básica
        if (!template.name || !template.tracks) {
          throw new Error('Template inválido: faltan campos requeridos');
        }

        // Generar nuevo ID para evitar colisiones
        const id = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        template.id = id;
        template.isUserTemplate = true;
        template.importedAt = new Date().toISOString();

        this.userTemplates.set(id, template);
        this._saveToStorage();

        return template;
      } catch (error) {
        console.error('[TemplateManager] Error importando template:', error);
        throw error;
      }
    }

    exportAllUserTemplates() {
      const templates = this.getUserTemplates();
      return JSON.stringify(templates, null, 2);
    }

    // ============================================
    // PERSISTENCIA
    // ============================================

    _saveToStorage() {
      try {
        const data = Array.from(this.userTemplates.values());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (error) {
        console.error('[TemplateManager] Error guardando:', error);
      }
    }

    _loadFromStorage() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return;

        const templates = JSON.parse(stored);
        for (const template of templates) {
          this.userTemplates.set(template.id, template);
        }
      } catch (error) {
        console.error('[TemplateManager] Error cargando:', error);
      }
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let templateManagerInstance = null;

  function getTemplateManager() {
    if (!templateManagerInstance) {
      templateManagerInstance = new TemplateManager();
    }
    return templateManagerInstance;
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TemplateManager, getTemplateManager, PRESET_TEMPLATES };
  }

  if (typeof window !== 'undefined') {
    window.TemplateManager = TemplateManager;
    window.getTemplateManager = getTemplateManager;
    window.PRESET_TEMPLATES = PRESET_TEMPLATES;
  }

})();
