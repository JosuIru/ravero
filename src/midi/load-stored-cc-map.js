/**
 * AUTO-MIGRATED: loadStoredMidiCcMap (Fase 3)
 */
(function() {
  'use strict';

  function loadStoredMidiCcMap() {
    if (window.MidiController?.loadCcMap) {
      return window.MidiController.loadCcMap();
    }
    // Fallback si el módulo no está cargado
    try {
      const raw = localStorage.getItem(MIDI_MAPPING_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_MIDI_CC_MAP };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return { ...DEFAULT_MIDI_CC_MAP };
      const map = {};
      Object.entries(parsed).forEach(([cc, target]) => {
        const ccNum = Number(cc);
        if (!Number.isFinite(ccNum) || ccNum < 1 || ccNum > 127) return;
        if (typeof target !== "string") return;
        map[ccNum] = target;
      });
      return { ...DEFAULT_MIDI_CC_MAP, ...map };
    } catch (error) {
      console.debug('[MIDI] Error loading CC map from storage:', error.message);
      return { ...DEFAULT_MIDI_CC_MAP };
    }
  }

  window.loadStoredMidiCcMap = loadStoredMidiCcMap;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] loadStoredMidiCcMap cargado');
})();
