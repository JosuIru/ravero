/**
 * QUÉ SE ESTÁ REPRODUCIENDO — metadatos para la pantalla del coche y la notificación.
 * ============================================================================
 * Punto ÚNICO que construye el texto y la carátula que publica MediaSession, para el modo
 * directo (src/core/background-playback.js) y para el modo radio (render-ahead-probe.js).
 * Antes cada uno tenía su propio texto y divergían: la radio firmaba como 'Ravero' y el
 * directo como 'Mesa de Mezclas — AutoDJ' (el nombre viejo del proyecto), así que la misma
 * app aparecía con dos nombres distintos en el coche según el modo.
 *
 * Deps globales: state (autoComposerGenre, autoComposerSecondaryGenre, autoComposerSongCounter).
 */
(function () {
  'use strict';

  // El icono de marca (la "O" con el play y la gorra), 512×512 real. Va por URL ABSOLUTA:
  // en el coche la resuelve el navegador desde su propio contexto y una ruta relativa
  // puede quedar colgando según desde dónde se sirva la página.
  const RUTA_CARATULA_RAVERO = 'assets/brand/ravero-icon.png';

  function urlDeCaratulaRavero() {
    try {
      return new URL(RUTA_CARATULA_RAVERO, document.baseURI || window.location.href).href;
    } catch (_e) {
      return RUTA_CARATULA_RAVERO;
    }
  }

  function caratulaRavero() {
    // Un solo tamaño porque el PNG es 512×512 y declarar medidas que no existen hace que
    // algunos coches escalen mal o descarten la imagen.
    return [{ src: urlDeCaratulaRavero(), sizes: '512x512', type: 'image/png' }];
  }

  /**
   * "techno + dubstep · canción #3" — género, subgénero cuando hay mezcla, y número de
   * canción. Es lo que cambia mientras suena, así que va en el TÍTULO (la línea grande):
   * el nombre de la app va en `artist`, que no se mueve.
   */
  function describirGeneroQueSuena() {
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '').trim();
    if (!genero || genero === 'mixed' || genero === 'auto') return 'AutoDJ';
    const secundario = String(estado.autoComposerSecondaryGenre || 'none').trim();
    const hayMezcla = secundario && secundario !== 'none' && secundario !== genero;
    const parejaDeGeneros = hayMezcla ? `${genero} + ${secundario}` : genero;
    const numeroDeCancion = Math.abs(Number(estado.autoComposerSongCounter) || 0);
    return parejaDeGeneros + (numeroDeCancion ? ` · canción #${numeroDeCancion}` : '');
  }

  /**
   * Publica los metadatos. `album` distingue el modo (Radio / Sesión en directo), que es
   * la tercera línea en la mayoría de coches.
   * Cosmético por definición: si algo falla, se traga — nunca romper el audio por esto.
   */
  function publicarQueSuenaRavero(opciones = {}) {
    if (!('mediaSession' in navigator)) return false;
    try {
      if (typeof window.MediaMetadata !== 'function') return false;
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: String(opciones.titulo || describirGeneroQueSuena()),
        artist: 'Ravero',
        album: String(opciones.album || 'Dale al play'),
        artwork: caratulaRavero(),
      });
      if (opciones.estado === 'playing' || opciones.estado === 'paused' || opciones.estado === 'none') {
        navigator.mediaSession.playbackState = opciones.estado;
      }
      return true;
    } catch (_e) {
      return false;
    }
  }

  window.RUTA_CARATULA_RAVERO = RUTA_CARATULA_RAVERO;
  window.caratulaRavero = caratulaRavero;
  window.describirGeneroQueSuena = describirGeneroQueSuena;
  window.publicarQueSuenaRavero = publicarQueSuenaRavero;
})();
