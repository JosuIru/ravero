#!/usr/bin/env node
/**
 * Script para eliminar constantes duplicadas de app.js
 * que ya existen en módulos de src/config/
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ─── SEGURO ─────────────────────────────────────────────────────────────────────
// Reescribe app.js in-place y sin respaldo, borrando constantes enteras. No tenía
// guarda alguna: ejecutarlo —aunque fuera con `--help`— ponía a borrar. Mismo caso
// que scripts/auto-modularize.js, que causó un incidente real en la auditoría del
// 2026-08-03. Exige intención explícita.
const argumentos = process.argv.slice(2);
if (argumentos.includes('--help') || argumentos.includes('-h') || !argumentos.includes('--ejecutar')) {
  console.log(`
remove-duplicates.js — borra de app.js las constantes que ya viven en src/config/

  ⚠️  REESCRIBE app.js IN-PLACE Y SIN RESPALDO.

  Uso:  node scripts/remove-duplicates.js --ejecutar

  Sin --ejecutar no hace nada. Commitea antes, y pasa 'npm run check' después
  (check:duplicates dirá si de verdad quedó una sola definición por símbolo).
`);
  process.exit(argumentos.includes('--help') || argumentos.includes('-h') ? 0 : 1);
}

const APP_JS = path.join(__dirname, '..', 'app.js');

// Constantes a eliminar (ya están en módulos de src/config/)
const toRemove = [
  // Originales extraídos manualmente
  'STYLE_PRESETS', 'UI_TEXT', 'TOOLTIP_HINTS_BY_ID', 'TOOLTIP_HINTS_EN_BY_ID',
  'TOOLTIP_HINTS_EU_BY_ID', 'WORKSPACE_PANEL_DOCS', 'INSTRUMENT_SAMPLER_BANKS',
  'GARAGEBAND_VIRTUAL_INSTRUMENTS', 'PRODUCER_PACKS_LIBRARY', 'SONG_PRESETS_LIBRARY',
  'DRUM_FILLS_BY_GENRE', 'PROJECT_TEMPLATES', 'PEDAL_TYPES', 'TRANSITION_PROFILES',
  'SECTION_FX_PROFILES', 'TRACK_INSTRUMENT_PRESET_OVERRIDES',
  // auto-composer-extras.js
  'AUTO_COMPOSER_ARP_PROFILES', 'AUTO_COMPOSER_BAND_MIX_PRESETS', 'AUTO_COMPOSER_CUE_PROFILES',
  'AUTO_COMPOSER_DRUMS_PROFILES', 'AUTO_COMPOSER_EVOLVE_PROFILES', 'AUTO_COMPOSER_GENRE_DRUM_PRESETS',
  'AUTO_COMPOSER_MACRO_PROFILES', 'AUTO_COMPOSER_MASTER_EQ_PRESETS', 'AUTO_COMPOSER_MASTER_FX_PROFILES',
  'AUTO_COMPOSER_REACTOR_PROFILES', 'AUTO_COMPOSER_RETURN_PROFILES', 'AUTO_COMPOSER_SAWBLADE_PROFILES',
  'AUTO_COMPOSER_SCENE_PROFILES', 'AUTO_COMPOSER_SONG_PROFILES', 'AUTO_COMPOSER_SONIFY_PROFILES',
  'AUTO_COMPOSER_THEREMIN_PROFILES', 'AUTO_COMPOSER_VELOCITY_PROFILES', 'AUTO_COMPOSER_VISUALIZER_PROFILES',
  'AUTO_COMPOSER_VOICE_PROFILES',
  // auto-composer-profiles.js
  'AUTO_COMPOSER_GENRE_PROFILES', 'AUTO_COMPOSER_MELODY_PROFILES', 'AUTO_COMPOSER_TONE_PROFILES',
  // auto-composer-advanced.js
  'AUTO_COMPOSER_GENRE_BANKS', 'AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY', 'AUTO_COMPOSER_GROOVE_TEMPLATES',
  'AUTO_COMPOSER_REAL_BAND_SECTION_ROLES', 'AUTO_COMPOSER_REAL_DRUM_MICRO', 'AUTO_COMPOSER_RHYTHM_VOICE_PROFILES',
  'AUTO_COMPOSER_INSTRUMENT_BANK_TUNING', 'AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING', 'AUTO_COMPOSER_REAL_BAND_FEEL',
  'AUTO_COMPOSER_GENRE_INSTRUMENTS', 'AUTO_COMPOSER_DRUM_PROB_ANCHORS',
  'AUTO_COMPOSER_VOCAL_PHONEME_MACRO_MAP', 'AUTO_COMPOSER_DRUM_PHRASE2_PROFILES',
  // pattern-configs.js
  'AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS_MULTI', 'AUTO_COMPOSER_GENRE_PATTERNS', 'PATTERN_SECTION_MODIFIERS',
  'GENRE_PATTERN_VARIATIONS', 'GENRE_ENERGY_CURVES', 'GENRE_FILL_PATTERNS',
  // instrument-configs.js
  'AUTO_COMPOSER_DRUM_FILL_PROFILES', 'DRUMMER_PATTERNS', 'AUTO_COMPOSER_SECTION_REAL_BANKS',
  'INSTRUMENT_REAL_SAMPLER_BANKS', 'ORCHESTRATION_PROFILES', 'AMP_MODELS', 'GROOVE_TEMPLATES',
  // fx-configs.js
  'WORKSPACE_PANEL_TITLES_I18N', 'KILLSWITCH_GENRE_PATTERNS', 'GUITAR_FX_GENRE_PROFILES',
  'RIFF_GENRE_PRESETS', 'PERFORMANCE_PROFILE_PRESETS', 'REMIX_FX_CONFIG',
  // music-configs.js
  'REAL_INSTRUMENT_PLAY_PRESETS', 'TRANSITION_TYPES', 'WORKSPACE_PANEL_SECTION_DEFS',
  'GENRE_CHORD_PROGRESSIONS', 'CADENCE_STYLE_PRESETS', 'RISER_TYPES',
  // ui-configs.js
  'DRUM_PRESET_PARAMS', 'ARPEGGIATOR_GENRE_PROFILES', 'SMART_INSTRUMENTS', 'SHORTCUT_DEFAULTS',
  'SHORTCUT_COMMANDS', 'STYLE_GUIDES', 'HIHAT_GENRE_PROFILES', 'BEAT_SEQUENCER_CONFIG',
  // Otros generados por auto-modularize
  'PIANO_LAYOUT', 'WORKSPACE_PANEL_TITLES', 'WORKSPACE_PANEL_SHORT', 'LIVE_LEARN_ELEMENT_TARGETS',
  'LIVE_MIDI_TARGET_OPTIONS', 'DIATONIC_SCALES', 'FREQUENCY_CONFLICTS', 'MODULATION_RELATIONSHIPS',
  'CHORD_SUGGESTIONS', 'AUTO_COMPOSER_MULTIBAND_PROFILES', 'AUTO_COMPOSER_SONG_FORM_ORDER',
  'AUTO_COMPOSER_GENRE_HOOK_BLUEPRINTS', 'AUTO_COMPOSER_GENRE_TEMPOS', 'AUTO_COMPOSER_HARMONY_PROFILES',
  'AUTO_COMPOSER_MARKOV_PROFILES', 'AUTO_COMPOSER_CLIP_PROFILES', 'AUTO_COMPOSER_BASS_ROLE_WEIGHTS',
  'REAL_INSTRUMENT_PRESET_ALIASES'
];

let content = fs.readFileSync(APP_JS, 'utf8');
const originalLength = content.split('\n').length;
let totalRemoved = 0;

console.log(`\nEliminando constantes duplicadas de app.js (${originalLength} líneas)\n`);

for (const name of toRemove) {
  // Buscar "const NAME = {" o "const NAME = ["
  const pattern = new RegExp(`^const ${name}\\s*=\\s*[\\{\\[]`, 'm');
  const match = pattern.exec(content);

  if (!match) {
    continue;
  }

  const startIndex = match.index;
  const openChar = content.charAt(startIndex + match[0].length - 1);
  const closeChar = openChar === '{' ? '}' : ']';

  // Encontrar el final de la constante
  let depth = 0;
  let i = startIndex;
  let inString = false;
  let stringChar = null;
  let escaped = false;

  // Avanzar hasta el primer openChar
  while (i < content.length && content[i] !== openChar) i++;

  for (; i < content.length; i++) {
    const char = content[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === '\\' && inString) {
      escaped = true;
      continue;
    }

    if (!inString && (char === '"' || char === "'" || char === '`')) {
      inString = true;
      stringChar = char;
      continue;
    }

    if (inString && char === stringChar) {
      inString = false;
      stringChar = null;
      continue;
    }

    if (inString) continue;

    if (char === openChar) depth++;
    if (char === closeChar) {
      depth--;
      if (depth === 0) {
        // Buscar el punto y coma opcional
        let j = i + 1;
        while (j < content.length && /\s/.test(content[j])) j++;
        if (content[j] === ';') i = j;
        break;
      }
    }
  }

  const endIndex = i + 1;
  const removedContent = content.substring(startIndex, endIndex);
  const lines = removedContent.split('\n').length;

  // Eliminar también comentario JSDoc anterior si existe
  let actualStart = startIndex;
  const before = content.substring(Math.max(0, startIndex - 500), startIndex);
  const jsdocMatch = before.match(/\/\*\*[\s\S]*?\*\/\s*$/);
  if (jsdocMatch) {
    actualStart = startIndex - jsdocMatch[0].length;
  }

  // Eliminar líneas en blanco extras antes
  while (actualStart > 0 && content[actualStart - 1] === '\n' && content[actualStart - 2] === '\n') {
    actualStart--;
  }

  content = content.substring(0, actualStart) + content.substring(endIndex);

  const actualLines = content.substring(actualStart, endIndex).split('\n').length + (jsdocMatch ? jsdocMatch[0].split('\n').length : 0);
  console.log(`  ✓ ${name} (${lines} líneas)`);
  totalRemoved += lines;
}

// Validar sintaxis antes de guardar
try {
  new vm.Script(content, { filename: 'app.js' });
} catch (e) {
  console.error('\n❌ Error de sintaxis detectado, no se guardó:', e.message);
  process.exit(1);
}

fs.writeFileSync(APP_JS, content);
const newLength = content.split('\n').length;

console.log(`\n✅ Eliminadas ~${totalRemoved} líneas`);
console.log(`   app.js: ${originalLength} → ${newLength} líneas`);
