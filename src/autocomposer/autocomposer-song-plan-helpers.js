// Helpers de plan de canción y clasificación de secciones del AutoComposer,
// migrados del monolito (lotes 74 y 125). Dependen de globals (state) y de funciones/consts
// globales ya disponibles (buildAutoComposerSongPlanV1 / AUTO_COMPOSER_* en src/).
(function () {
  "use strict";

  // Huella estable de un plan de canción (forma::género::compases::firma-secciones). [lote 125]
  function getAutoComposerSongPlanFingerprint(plan, songForm, genreKey) {
    const totalBars = Math.max(1, Number(plan?.totalBars) || 64);
    const sectionSig = Array.isArray(plan?.sections)
      ? plan.sections.map((section) => `${String(section?.name || "loop").toLowerCase()}:${Math.max(1, Number(section?.bars) || 1)}`).join("|")
      : "none";
    const form = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(songForm) ? songForm : "auto";
    return `${form}::${String(genreKey || "mixed")}::${totalBars}::${sectionSig}`;
  }

  // Traduce un nombre de sección arbitrario (verse, chorus, peak, groove…) a la
  // clave de fase macro del AutoComposer (verse/build/drop/break/loop). Las fases
  // del AutoDJ infinito (peak/groove) se mapean a su sección equivalente para que
  // no caigan al "loop" neutro.
  function getAutoComposerSectionKey(sectionName = "") {
    const normalizedName = String(sectionName || "").toLowerCase();
    if (normalizedName.includes("pre-chorus") || normalizedName.includes("prechorus")) return "build";
    if (normalizedName.includes("chorus")) return "drop";
    if (normalizedName.includes("intro") || normalizedName.includes("outro")) return "break";
    if (normalizedName.includes("bridge")) return "build";
    if (normalizedName.includes("drop")) return "drop";
    if (normalizedName.includes("build")) return "build";
    if (normalizedName.includes("break")) return "break";
    if (normalizedName.includes("verse")) return "verse";
    // Fases macro del AutoDJ infinito → sección equivalente (antes caían a "loop" neutro):
    if (normalizedName.includes("peak")) return "drop";    // clímax = drop (low + sidechain + todo entra)
    if (normalizedName.includes("final")) return "drop";   // clímax FINAL del template base (caía a "loop" → drums de verse en el clímax)
    if (normalizedName.includes("groove")) return "verse"; // cuerpo del tema
    return "loop";
  }

  // Garantiza que state.autoComposerSongPlan corresponda al plan/forma/género dados,
  // reconstruyéndolo solo si cambió la huella (evita regenerar en cada llamada).
  // Devuelve el plan con goals válidos, o null si no se pudo construir.
  function ensureAutoComposerSongPlanV1(plan, options = {}) {
    if (!plan || !Array.isArray(plan.sections) || !plan.sections.length) return null;
    const songForm = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(options.songForm) ? options.songForm : "auto";
    const genreKey = Object.prototype.hasOwnProperty.call(AUTO_COMPOSER_STYLE_POOLS, options.genreKey) ? options.genreKey : "mixed";
    const fingerprint = getAutoComposerSongPlanFingerprint(plan, songForm, genreKey);
    if (!state.autoComposerSongPlan || state.autoComposerSongPlanFingerprint !== fingerprint) {
      state.autoComposerSongPlan = buildAutoComposerSongPlanV1(plan, { songForm, genreKey });
      state.autoComposerSongPlanFingerprint = fingerprint;
    }
    const songPlan = state.autoComposerSongPlan;
    if (!songPlan || !Array.isArray(songPlan.goals) || !songPlan.goals.length) return null;
    return songPlan;
  }

  window.getAutoComposerSectionKey = getAutoComposerSectionKey;
  window.ensureAutoComposerSongPlanV1 = ensureAutoComposerSongPlanV1;
  window.getAutoComposerSongPlanFingerprint = getAutoComposerSongPlanFingerprint;
})();
