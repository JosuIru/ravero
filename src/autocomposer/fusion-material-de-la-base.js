/**
 * EL MATERIAL DE LA BASE en las caras de fusión (2026-10-19, tanda 1 de «fusión que aprovecha el motor»).
 * ======================================================================================================
 * Cada cara de fusión declara una `base` (breakbeat, dark, synthwave, funk, industrial), pero de ella
 * solo heredaba el groove y el rumble: el kit era el de fusión (el de breakbeat con otro bajo, pisado
 * por KIT_POR_RECETA cara a cara) y el bajo un `sub` genérico. Reconocimiento del 10-19: ninguna cara
 * sonaba con el kit de su base, y breakbeat lleva reese, dark infernalbass y synthwave su bajo outrun.
 *
 * Aquí la cara toma de su base, sin dejar de ser fusión (el género sigue siendo `fusion`, sus caras,
 * su solista, su patrón y su máster):
 *   - el KIT: los presets sintéticos del género base (genre-drum-presets) y su kit de muestras
 *     (real-drum-samples: club en breakbeat, chapa en dark/industrial, acústico en funk, máquina en
 *     synthwave). Sin KIT_POR_RECETA ni el kit de big beat de fusión encima.
 *   - el BAJO: si la cara pedía el `sub` genérico, el bajo con firma de su base. Las caras que eligieron
 *     bajo por su referente (crossover bass-electric, riff pesado reese, synthpop frío reese, electro-funk) lo conservan.
 *
 * Knob: window.FUSION_MATERIAL_DE_LA_BASE = false → el kit y el bajo de fusión de siempre (B del A/B).
 *
 * TANDA 3 — LA PISTA DE LA BASE: cada cara suma la pista que firma su base, con el escritor y el timbre de
 * ese género, en la pista `strings` de fusión (la que la `banda` de cada cara calla si no es suya). dark → la
 * campana fúnebre (DarkBell, bell); synthwave → la cama (TechnoCama, darkpad); funk → los acordes los toca la guitarra rítmica del funk (el chank ya era el de funk, faltaba
 * la guitarra). breakbeat no suma pista: su firma es el break y el reese (tanda 1). riffsaturado tampoco (la cara de riff pesado
 * es riff, batería y voz) ni balada-que-crece (la cuerda es su único colchón: `seccionDeUnTimbre`). El plan de
 * capas de fusión la deja sonar en groove, subida y pico (section-layer-plan.js, conLaPistaDeLaBase).
 * Knob: window.FUSION_PISTA_DE_LA_BASE = false → sin la pista de la base.
 */
(function () {
  'use strict';

  // El bajo con firma de cada base (genre-track-instrument-map: breakbeat `reese`, dark `bass: infernalbass`,
  // la cara outrun de synthwave). Solo sustituye al `sub` genérico.
  const BAJO_DE_LA_BASE = { breakbeat: 'reese', dark: 'infernalbass', synthwave: 'bajo-outrun' };

  // La pista de la base: en qué pista de fusión entra y de qué pista del género base sale el timbre.
  const PISTA_DE_LA_BASE = {
    dark: { pista: 'strings', timbreDe: 'strings' },
    synthwave: { pista: 'strings', timbreDe: 'texture' },
    funk: { pista: 'chords', timbreDe: 'guitar_rhythm' },
  };
  // riffsaturado: la cara de riff pesado es riff, batería y voz. balada-que-crece: cara «de un solo timbre» (la cuerda), con un único colchón.
  const CARAS_SIN_PISTA_DE_LA_BASE = /^(riff-saturado|balada-que-crece)$/;

  function activo() { return window.FUSION_MATERIAL_DE_LA_BASE !== false; }
  function pistaDeLaBaseActiva() { return window.FUSION_PISTA_DE_LA_BASE !== false; }

  function baseDeLaCara() {
    return typeof window.fusionBaseActiva === 'function' ? window.fusionBaseActiva() : '';
  }

  // El género cuyo kit suena: la base de la cara en fusión, el propio género en todo lo demás.
  function generoDelKit(genero) {
    const generoPedido = String(genero || '').toLowerCase();
    if (generoPedido !== 'fusion' || !activo()) return generoPedido;
    return baseDeLaCara() || generoPedido;
  }

  // ¿Fusión suena con el kit de su base? (para saltarse KIT_POR_RECETA y el kit de big beat).
  function kitDeLaBaseActivo(genero) {
    return generoDelKit(genero) !== String(genero || '').toLowerCase();
  }

  // Sobre la copia de la receta de la canción (reroll): el bajo de la base donde la cara pedía el genérico.
  function aplicarALaReceta(receta) {
    if (!activo() || !receta || receta.genre !== 'fusion' || !receta.base) return;
    const base = String(receta.base).toLowerCase();
    const bajo = BAJO_DE_LA_BASE[base];
    if (bajo && receta.bassBank === 'sub') {
      receta.bassBankDeLaCara = receta.bassBank;
      receta.bassBank = bajo;
    }
    const deLaBase = PISTA_DE_LA_BASE[base];
    if (!deLaBase || !pistaDeLaBaseActiva() || CARAS_SIN_PISTA_DE_LA_BASE.test(String(receta.name || ''))) return;
    const timbre = ((window.GENRE_TRACK_INSTRUMENTS || {})[base] || {})[deLaBase.timbreDe];
    if (typeof timbre !== 'string' || !timbre) return;
    // Si la cara declara su propio timbre para esa pista, manda (12-28, dark-synthpop: la campana `bell` desafinaba).
    receta.bancos = { [deLaBase.pista]: timbre, ...(receta.bancos || {}) };
    if (Array.isArray(receta.banda) && !receta.banda.includes(deLaBase.pista)) receta.banda = [...receta.banda, deLaBase.pista];
    receta.pistaDeLaBase = deLaBase.pista;
  }

  // ¿Esta pista de fusión la escribe el escritor del género base? (refresh-managed-clip-midi: campana, cama).
  function escribeLaBase(pista) {
    if (!activo() || !pistaDeLaBaseActiva()) return '';
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!receta || receta.genre !== 'fusion' || receta.pistaDeLaBase !== pista) return '';
    return String(receta.base || '').toLowerCase();
  }

  window.MaterialDeLaBase = { BAJO_DE_LA_BASE, PISTA_DE_LA_BASE, generoDelKit, kitDeLaBaseActivo, aplicarALaReceta, escribeLaBase };
})();
