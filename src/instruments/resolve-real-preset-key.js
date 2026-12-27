/**
 * AUTO-MIGRATED: resolveRealInstrumentPresetKey (Fase 3)
 */
(function() {
  'use strict';

  function resolveRealInstrumentPresetKey(normalizedPreset) {
    const normalized = String(normalizedPreset || "").toLowerCase().replace(/[\s_-]+/g, "");
    if (!normalized) return "";
    // Camino canónico → RESOLVER CENTRAL (lote 3, docs/historico/planes-cumplidos/RESOLVER-INSTRUMENTOS.md):
    // mismas tablas y mismo ORDEN que el camino real del trigger (alias estricto,
    // clave exacta, normalizador de bancos) — así 'piano' suena igual entre por
    // donde entre. Este wrapper solo conserva la cola difusa de abajo.
    if (typeof window.resolveInstrumentId === "function") {
      // Se prueba PRIMERO el id TAL CUAL y solo después el normalizado. El normalizador
      // de aquí borra los guiones ("bass-electric-slap" → "basselectricslap") y con eso
      // el resolver central no encontraba las claves compuestas: caían a la cola difusa
      // de abajo, donde el primer includes("bass") las devolvía TODAS como "bass-electric".
      // Así el slap y el muted del bajo perdían su preset (y con él su carácter), y lo
      // mismo le pasaba ya al upright-bass. El central normaliza por su cuenta, así que
      // darle el id crudo solo le añade información.
      for (const candidato of [normalizedPreset, normalized]) {
        const resolved = window.resolveInstrumentId(candidato, {});
        if (resolved && resolved.kind === "real-bank" && resolved.playPreset) return resolved.playPreset;
      }
    } else if (REAL_INSTRUMENT_PRESET_ALIASES[normalized]) {
      return REAL_INSTRUMENT_PRESET_ALIASES[normalized];
    }
    // Cola difusa SOLO-UI (substrings): tolerancia a nombres escritos a mano en
    // el select ("hammond", "glass"…). NO añadir resolución nueva aquí: va al central.
    if (normalized.includes("guitar")) return "guitar-electric";
    if (normalized.includes("bass")) return "bass-electric";
    if (normalized.includes("trump")) return "trumpet";
    if (normalized.includes("sax")) return "sax";
    if (normalized.includes("hammond") || normalized === "organ") return "organ";
    if (normalized.includes("harp")) return "harp";
    if (normalized.includes("kalimba")) return "kalimba";
    if (normalized.includes("clarinet")) return "clarinet";
    if (normalized.includes("tubular") || normalized.includes("bell")) return "tubular-bells";
    if (normalized.includes("glass")) return "glass";
    if (normalized.includes("violin")) return "violin";
    if (normalized.includes("cello")) return "cello";
    if (normalized.includes("accordion") || normalized.includes("acordeon")) return "accordion-real";
    return "";
  }

  window.resolveRealInstrumentPresetKey = resolveRealInstrumentPresetKey;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] resolveRealInstrumentPresetKey cargado');
})();
