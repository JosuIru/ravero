/**
 * LA VOZ DE LA CARA DEL ALMA — un alma sin tabla de instrumentos canta con el solista de su cara (2026-12-15)
 * ============================================================================
 * El usuario pidió revisar las mezclas. MEDIDO en vivo, techno + asia al 35 %: ni una nota de Asia en 60 s; la voz del
 * alma tocaba el sinte de techno (control indian, mismas condiciones: sitar y flauta a los 20 s). Asia es un género
 * virtual sobre world y no tiene fila en GENRE_TRACK_INSTRUMENTS, así que instrumentoDelReparto no encontraba con qué
 * cantar. Canta el SOLISTA de la cara de la canción —el gayageum, el dizi, el erhu— con la misma cuenta por canción que
 * su segunda voz (capas-del-alma.js); y todos los de sus caras se precargan con el invitado, o el banco frío caería en
 * síntesis. Solo para almas SIN tabla: donde hay tabla, manda la tabla.
 *
 * (12-15, el usuario: «cuando mezclo techno con sueño parece que no pasa nada») Lo mismo para un alma CON tabla pero
 * SIN instrumento de voz: ingravidez no fija lead/instrument a propósito (de principal lo sortea por canción de su paleta:
 * arpa, cello, flauta…), así que de alma la voz caía al instrumento de la BASE —el golpe FM oscuro de techno— y la frase
 * fantasmal de ingravidez sonaba a techno. Ahora sortea de la paleta de su género (GENRE_LEAD_PALETTE), con la misma
 * cuenta por canción; y con el alma Sueño, sin campanas ni mazos (lo que desvela, como en ingravidez-sleep-mode.js).
 *
 * Vive aparte de capas-del-alma.js (en su tope de tamaño) y se cuelga de su namespace: sin global nuevo.
 */
(function () {
  'use strict';

  const GENERICOS_DE_SINTE = new Set(['lead', 'pad', 'pluck']);

  function normalizar(genero) { return String(genero || '').toLowerCase(); }
  // Tabla con VOZ: declara lead o instrument. Una tabla sin ellos (ingravidez) es como no tenerla para la voz.
  function tieneTabla(alma) {
    const tabla = (window.GENRE_TRACK_INSTRUMENTS || {})[normalizar(alma)];
    return Boolean(tabla) && (typeof tabla.lead === 'string' || typeof tabla.instrument === 'string');
  }
  // Lo que desvela en Sueño: ataque metálico que tintinea (la lista de ingravidez-sleep-mode.js, BANCOS_NO_SUENO).
  const DESVELAN = /^(glass|kalimba|vibraphone|vibes|tubular-bells|bagpipe|bell|celesta)$/;
  function paletaDe(alma) {
    const paleta = ((window.RecetasYPaletas || {}).GENRE_LEAD_PALETTE || {})[normalizar(alma)];
    if (!Array.isArray(paleta) || !paleta.length) return [];
    const esSueno = normalizar(alma) === 'ingravidez' && (window.state || {}).autoComposerSecondaryVirtual === 'sueno';
    const filtrada = esSueno ? paleta.filter((banco) => !DESVELAN.test(String(banco).toLowerCase())) : paleta;
    return (filtrada.length ? filtrada : paleta).filter((banco) => typeof banco === 'string' && !GENERICOS_DE_SINTE.has(banco));
  }
  // Asia no tiene entrada en GENRE_RECIPE_FAMILY: sus caras son asiaFamily (como en capas-del-alma.js).
  function carasDe(alma) {
    const recetas = window.RecetasYPaletas || {};
    const familias = recetas.RECIPE_FAMILIES || {};
    const clave = normalizar(alma);
    const familia = clave === 'asia' ? familias.asiaFamily : familias[(recetas.GENRE_RECIPE_FAMILY || {})[clave]];
    return Array.isArray(familia) ? familia : [];
  }
  function solistaDe(cara) {
    const banco = cara && ((cara.bancos && cara.bancos.lead) || cara.lead);
    return typeof banco === 'string' && banco && !GENERICOS_DE_SINTE.has(banco) ? banco : null;
  }

  /** El instrumento con el que canta la voz de un alma sin tabla en esta canción, o null. */
  function vozDeLaCaraDelAlma(alma) {
    if (tieneTabla(alma)) return null;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    // Primero la paleta de solistas del género (lo que sortea cuando es el principal); si no tiene, el de su cara.
    const paleta = paletaDe(alma);
    if (paleta.length) return paleta[(cancion * 5 + 2) % paleta.length];
    const familia = carasDe(alma);
    if (!familia.length) return null;
    return solistaDe(familia[(cancion * 5 + 2) % familia.length]);
  }
  function solistasDeLasCaras(alma) {
    if (tieneTabla(alma)) return [];
    return [...new Set([...paletaDe(alma), ...carasDe(alma).map(solistaDe).filter(Boolean)])];
  }

  const capas = window.CapasDelAlma;
  if (!capas) return;
  capas.vozDeLaCaraDelAlma = vozDeLaCaraDelAlma;
  // La precarga del invitado (genre-blend.js la pide por el namespace) suma los solistas de sus caras.
  const precargaDeLasCapas = capas.bancosParaPrecargar;
  if (typeof precargaDeLasCapas === 'function') {
    capas.bancosParaPrecargar = (alma) => [...new Set([...precargaDeLasCapas(alma), ...solistasDeLasCaras(alma)])];
  }
})();
