/**
 * CANCIÓN DE UNA FRASE — un texto se convierte en (género, nº de canción) por hash.
 * ============================================================================
 * Nació inline en tu-cancion.html (2026-09-24): «escribe tu nombre, una fecha o una frase y Ravero te
 * compone una canción». El 2026-10-08 el usuario pidió lo mismo para las QUEDADAS («cualquier texto que
 * escribías se convertía en una canción, ¿podríamos aplicar eso?»), así que la receta sale a UN módulo
 * que cargan las dos páginas: la misma frase da la misma canción en Tu canción y en una quedada.
 *
 * La lista de géneros es la de src/config/genre-display-groups.js SIN 'mixed' (es la rotación, no un
 * género) ni los virtuales de dormir. Si se BORRA un género allí hay que borrarlo aquí, o su enlace caerá
 * al por defecto. Si se AÑADE uno aquí, cambian las canciones de todas las frases (el hash elige por
 * posición): añadir SOLO AL FINAL y asumir que las frases ya compartidas que cayeran en el último
 * resto cambian de género.
 *
 * Sin dependencias: lo carga tu-cancion.html solo, y index.html entre los demás. Namespace único:
 * window.CancionDeFrase = { generos, normalizar, hash, cancionDe }.
 */
(function () {
  'use strict';

  // Clave del motor → nombre para enseñar.
  const generos = [
    ['house', 'House'], ['deephouse', 'Deep house'], ['techhouse', 'Tech house'], ['techno', 'Techno'],
    ['minimal', 'Minimal'], ['acid', 'Acid'], ['trance', 'Trance'], ['synthwave', 'Synthwave'],
    ['drumandbass', 'Drum and bass'], ['jungle', 'Jungle'], ['breakbeat', 'Breakbeat'], ['dubstep', 'Dubstep'],
    ['hiphop', 'Hip hop'], ['trap', 'Trap'], ['reggaeton', 'Reguetón'], ['afrobeats', 'Afrobeats'],
    ['rock', 'Rock'], ['punk', 'Punk'], ['metal', 'Metal'], ['funkrock', 'Funk rock'], ['pop', 'Pop'],
    ['jazz', 'Jazz'], ['blues', 'Blues'], ['soul', 'Soul'], ['funk', 'Funk'], ['bossanova', 'Bossa nova'],
    ['salsa', 'Salsa'], ['latin', 'Latino'], ['reggae', 'Reggae'], ['ska', 'Ska'], ['acustico', 'Acústico'],
    ['flamenco', 'Flamenco'], ['celtic', 'Atlántica'], ['balkan', 'Balcánica'], ['gypsyswing', 'Swing gitano'],
    ['arabic', 'Árabe'], ['indian', 'India'], ['medieval', 'Medieval'], ['world', 'Músicas del mundo'],
    ['classical', 'Clásica'], ['orchestral', 'Orquestal'], ['cinematic', 'Cine'],
    ['ambient', 'Ambient'], ['chillout', 'Chill out'], ['lofi', 'Lo-fi'], ['newage', 'New age'],
  ];
  const CANCIONES_POR_GENERO = 999;

  // "Ane" y "  ane " son la misma persona: se normaliza antes de hacer el hash.
  function normalizar(frase) {
    return String(frase || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
  }

  // FNV-1a de 32 bits: estable entre navegadores y sin dependencias.
  function hash(texto) {
    let acumulado = 0x811c9dc5;
    for (let indice = 0; indice < texto.length; indice += 1) {
      acumulado ^= texto.charCodeAt(indice);
      acumulado = Math.imul(acumulado, 0x01000193) >>> 0;
    }
    return acumulado;
  }

  /** { claveDeGenero, nombreDeGenero, numeroDeCancion } o null si la frase está vacía. */
  function cancionDe(frase) {
    const fraseNormalizada = normalizar(frase);
    if (!fraseNormalizada) return null;
    const hashPrincipal = hash(fraseNormalizada);
    const hashDelNumero = hash('n:' + fraseNormalizada);
    const [claveDeGenero, nombreDeGenero] = generos[hashPrincipal % generos.length];
    const numeroDeCancion = 1 + (hashDelNumero % CANCIONES_POR_GENERO);
    return { claveDeGenero, nombreDeGenero, numeroDeCancion };
  }

  window.CancionDeFrase = { generos, normalizar, hash, cancionDe };
})();
