/**
 * AUTO-MIGRATED: parsePromptToAutoDj (Fase 3)
 */
(function() {
  'use strict';

  function parsePromptToAutoDj(promptText = "", fallbackGenre = "mixed") {
    const prompt = String(promptText || "").trim();
    const lower = prompt.toLowerCase();
    const recipe = {
      genre: Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, fallbackGenre) ? fallbackGenre : "mixed",
      bpm: null,
      energy: 0.58,
      intensity: 0.55,
      stability: 0.72,
      melody: 0.62,
      hook: 0.68,
      bars: normalizeAutoDjSimpleBars(state.autoDjSimpleBars),
      buildLong: false,
      dropNow: false,
      mood: {
        happy: 0.5,
        bright: 0.5,
        aggro: 0.5,
        melodic: 0.5,
        energy: 0.5,
        space: 0.5,
      },
    };
    const genreHints = [
      ["hard techno", "hardtechno"],
      ["hardtechno", "hardtechno"],
      ["drum and bass", "drumandbass"],
      ["dnb", "drumandbass"],
      ["drum&bass", "drumandbass"],
      ["techno", "techno"],
      ["house", "house"],
      ["trance", "trance"],
      ["trap", "trap"],
      ["lofi", "lofi"],
      ["lo-fi", "lofi"],
      ["ambient", "ambient"],
      ["reggaeton", "reggaeton"],
      ["synthwave", "synthwave"],
      ["rock", "rock"],
      ["metal", "metal"],
    ];
    for (const [needle, genre] of genreHints) {
      if (lower.includes(needle)) {
        recipe.genre = genre;
        break;
      }
    }
  
    if (/\b(\d{2,3})\s*bpm\b/.test(lower)) {
      const bpm = Number(lower.match(/\b(\d{2,3})\s*bpm\b/)?.[1]);
      if (Number.isFinite(bpm)) recipe.bpm = clamp(bpm, 60, 200);
    }
  
    if (!recipe.bpm) recipe.bpm = getAutoDjSimpleGenreDefaultBpm(recipe.genre);
  
    if (/\b(alta|high|intensa|intenso|agresiv|potente|duro|dark|oscuro)\b/.test(lower)) {
      recipe.energy = 0.82;
      recipe.intensity = 0.78;
      recipe.stability = 0.58;
      recipe.mood.aggro = 0.82;
      recipe.mood.energy = 0.78;
      recipe.mood.bright = /\boscuro|dark\b/.test(lower) ? 0.22 : 0.5;
    }
    if (/\b(baja|suave|soft|chill|relax|tranquilo|ambient)\b/.test(lower)) {
      recipe.energy = 0.36;
      recipe.intensity = 0.38;
      recipe.stability = 0.84;
      recipe.mood.aggro = 0.22;
      recipe.mood.energy = 0.3;
      recipe.mood.space = 0.72;
    }
    if (/\b(mel[oó]dic|melodic|arm[oó]nic|armon[ií]a)\b/.test(lower)) {
      recipe.melody = 0.82;
      recipe.hook = 0.8;
      recipe.mood.melodic = 0.82;
    }
    if (/\b(minimal|minimalista|percusiv|drum)\b/.test(lower)) {
      recipe.melody = 0.42;
      recipe.hook = 0.46;
      recipe.mood.melodic = 0.3;
    }
    if (/\b(triste|melanc[oó]lic|sad)\b/.test(lower)) {
      recipe.mood.happy = 0.2;
      recipe.mood.bright = 0.34;
    }
    if (/\b(alegre|happy|uplift)\b/.test(lower)) {
      recipe.mood.happy = 0.78;
      recipe.mood.bright = 0.72;
    }
    if (/\b(espacial|atmosf[eé]ric|wide|airy)\b/.test(lower)) {
      recipe.mood.space = 0.82;
    }
    if (/\b(subgrave|sub bass|sub-bass|808|bajo profundo)\b/.test(lower)) {
      recipe.genre = recipe.genre === "mixed" ? "trap" : recipe.genre;
      recipe.melody = Math.max(0.4, recipe.melody - 0.12);
      recipe.hook = Math.max(0.45, recipe.hook - 0.08);
      recipe.intensity = clamp(recipe.intensity + 0.08, 0, 1);
      recipe.mood.energy = clamp(recipe.mood.energy + 0.08, 0, 1);
    }
    if (/\b(percusi[oó]n seca|dry percussion|dry drums|bater[ií]a seca)\b/.test(lower)) {
      recipe.mood.space = 0.18;
      recipe.stability = clamp(recipe.stability + 0.08, 0, 1);
      recipe.melody = clamp(recipe.melody - 0.1, 0, 1);
    }
    if (/\b(build largo|subid[oó]n largo|build long|long build)\b/.test(lower)) {
      recipe.bars = Math.max(recipe.bars, 16);
      recipe.energy = Math.min(recipe.energy, 0.72);
      recipe.intensity = Math.min(recipe.intensity, 0.74);
      recipe.buildLong = true;
    }
    if (/\b(drop r[aá]pido|quick drop|drop inmediato|drop now)\b/.test(lower)) {
      recipe.bars = Math.min(recipe.bars, 8);
      recipe.energy = clamp(recipe.energy + 0.15, 0, 1);
      recipe.intensity = clamp(recipe.intensity + 0.16, 0, 1);
      recipe.stability = clamp(recipe.stability - 0.1, 0, 1);
      recipe.dropNow = true;
    }
    if (/\b(groove|groovero|swing)\b/.test(lower)) {
      recipe.energy = clamp(recipe.energy + 0.06, 0, 1);
      recipe.mood.melodic = clamp(recipe.mood.melodic + 0.05, 0, 1);
    }
    if (/\b(cinem[aá]tico|epic|epico)\b/.test(lower)) {
      recipe.mood.space = clamp(recipe.mood.space + 0.16, 0, 1);
      recipe.melody = clamp(recipe.melody + 0.1, 0, 1);
      recipe.hook = clamp(recipe.hook + 0.08, 0, 1);
    }
    if (/\b(8\s*bar|8\s*bars)\b/.test(lower)) recipe.bars = 8;
    if (/\b(16\s*bar|16\s*bars)\b/.test(lower)) recipe.bars = 16;
    if (/\b(32\s*bar|32\s*bars)\b/.test(lower)) recipe.bars = 32;
    if (/\b(4\s*bar|4\s*bars)\b/.test(lower)) recipe.bars = 4;
  
    return recipe;
  }

  window.parsePromptToAutoDj = parsePromptToAutoDj;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] parsePromptToAutoDj cargado');
})();
