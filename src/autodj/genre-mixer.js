/**
 * ============================================================================
 * AUTO DJ GENRE MIXER
 * Sistema de mezcla de géneros para el Auto Composer
 * ============================================================================
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('genre-mixer') : Math.random());

  // ============================================
  // APPLY BLENDED GENRE SETTINGS
  // La fuente de verdad vive en src/autocomposer/genre-blend.js (mezcla tono, espacio, tempo y
  // patrón). Aquí había una COPIA antigua sin espacio ni tempo que ya no se exportaba a window
  // pero seguía saliendo por el facade de AutoDJ: dos cuerpos para un mismo nombre (2026-10-05).
  // Queda la delegación para que el facade siga funcionando con UN solo cuerpo.
  // ============================================
  function applyBlendedGenreSettings() {
    if (typeof window.applyBlendedGenreSettings === "function") return window.applyBlendedGenreSettings();
  }

  // ============================================
  // GET BLENDED GENRE (probabilístico)
  // Devuelve el género SECUNDARIO con probabilidad = blend, si no el primario. Así la
  // GENERACIÓN (melodía, drums, instrumento) se mezcla de verdad: a 30% de mezcla, ~30%
  // de las frases/compases usan el estilo del segundo género. Es lo que hacía que el
  // blend "se notara poco" — antes solo mezclaba tono/patrón, no el contenido melódico.
  // ============================================
  function getBlendedGenre() {
    const state = window.state || {};
    const primary = String(state.autoComposerGenre || "mixed").toLowerCase();
    const secondary = String(state.autoComposerSecondaryGenre || "none").toLowerCase();
    const blend = Math.max(0, Math.min(1, Number(state.autoComposerGenreBlend) || 0));
    if (secondary === "none" || blend <= 0) return primary;
    // REPARTO DE PAPELES (2026-10-05): quien llama sin rol pide el pulso (batería por compás,
    // fallbacks): es de la BASE, fija mientras no se mueva el deslizador. Sin dado.
    const baseDelReparto = window.RepartoDePapeles && window.RepartoDePapeles.generoDe("base");
    if (baseDelReparto) return baseDelReparto;
    return tiradaDelCompas() < blend ? secondary : primary;
  }

  // MELODÍA SIMULTÁNEA (fusión): getBlendedGenre tira un dado plano (prob secundario = blend), así
  // que el LEAD y la capa SECUNDARIA, llamándolo por separado, a veces caen los DOS en el mismo
  // género → los dos mundos NUNCA suenan garantizadamente a la vez (alternan frases enteras). Esta
  // variante SESGA por rol: el 'lead' ANCLA el primario (cede al secundario solo a blend alto,
  // curva blend²) y la capa 'secondary' ADOPTA el otro mundo pronto (curva √blend). Resultado: a
  // blend medio el lead lleva el género principal y la capa lleva el secundario → fusión que se OYE
  // simultánea, no en turnos. role ausente/desconocido = comportamiento clásico (lineal).
  function getBlendedGenreForRole(role) {
    const state = window.state || {};
    const primary = String(state.autoComposerGenre || "mixed").toLowerCase();
    const secondary = String(state.autoComposerSecondaryGenre || "none").toLowerCase();
    const blend = Math.max(0, Math.min(1, Number(state.autoComposerGenreBlend) || 0));
    if (secondary === "none" || blend <= 0) return primary;
    // REPARTO DE PAPELES (2026-10-05): cada papel tiene UN dueño fijo — el lead y el bajo no
    // tiran dados. lead → el alma solo cuando llega a 'voz'; bass → la base; secondary (la capa
    // pad/arp) → el alma desde 'color'. Las curvas de abajo quedan para MEZCLA_POR_PAPELES=false
    // y para el crossfade DJ (ahí el reparto se declara inactivo).
    if (window.RepartoDePapeles) {
      const papel = role === "lead" ? "lead" : role === "bass" ? "base" : role === "secondary" ? "capa" : "base";
      const generoDelPapel = window.RepartoDePapeles.generoDe(papel);
      if (generoDelPapel) return generoDelPapel;
    }
    let pSecondary;
    // El 'bass' es el FUNDAMENTO: lo anclamos al primario igual que el lead (curva
    // blend²). Antes leía state.autoComposerGenre CRUDO (nunca el blend) → al combinar
    // géneros "iba a su bola, siempre igual, no evolucionaba". Con esto, a blend alto
    // adopta a veces la familia del segundo género (walking↔tumbao↔reese…) → evoluciona.
    if (role === "lead" || role === "bass") pSecondary = blend * blend; // lead/bass anclan el primario
    // ×1.35 (2026-07-09, blend MANUAL): con √blend a secas, a blend 0.5 la capa
    // caía al primario un 29% de los clips → la fusión iba y venía. Ahora a
    // blend ≥0.55 la capa lleva SIEMPRE el otro mundo (0.3→0.74, 0.5→0.95).
    else if (role === "secondary") pSecondary = Math.min(1, Math.sqrt(blend) * 1.35); // la capa lleva el otro mundo
    else pSecondary = blend;                                   // clásico
    return tiradaDelCompas() < pSecondary ? secondary : primary;
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const GenreMixerModule = {
    applyBlendedGenreSettings,
    getBlendedGenre,
    getBlendedGenreForRole,
  };

  // Export interno
  window._autoDjGenreMixer = GenreMixerModule;

  // Exports publicos
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (applyBlendedGenreSettings)
  window.getBlendedGenre = getBlendedGenre;
  window.getBlendedGenreForRole = getBlendedGenreForRole;

  console.log('[AutoDjGenreMixer] Modulo cargado');

})();
