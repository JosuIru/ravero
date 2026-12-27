/**
 * CARA Y MEZCLA DE CADA ENTRADA DE «TU SESIÓN» (2026-11-04)
 * ============================================================================
 * El usuario: «que pueda elegir la cara del género que selecciono y si lleva mezcla o no y con qué
 * género». Cada entrada de la lista (src/autodj/genre-playlist.js) guarda `cara` ('' = la sortea el
 * motor) y `mezcla` ('' = sin mezcla, o el estilo que se le funde como alma). Aquí se aplican cuando
 * esa entrada empieza a sonar:
 *
 *  - LA CARA se fija con forceSongRecipe ANTES del sorteo de la canción de la entrada (la lista la
 *    llama en la frontera de canción, antes del reroll). Si la entrada siguiente va en «auto», se
 *    suelta — pero solo la que puso la lista: una cara elegida a mano en el chip «cara» se respeta.
 *  - LA MEZCLA espera a que el estilo de la entrada haya entrado de verdad: la transición DJ usa el
 *    género secundario para su crossfade y lo vacía al acabar, así que escribirla antes la pisaba.
 *    Va al 30 % (como el guion de sesión): por debajo del centro manda el estilo de la entrada y no
 *    hay relevo de primario. La lista solo quita la mezcla que puso ella.
 *  - En la transición «fusión» la pareja la decide la propia lista (genre-playlist.js, applyFusionPair:
 *    la mezcla de la entrada manda sobre «fundir con la siguiente»); aquí solo la cara.
 *
 * Vive en src/sesion/ (capa del oyente, fuera del motor): la espera por reloj no entra en el
 * compositor. Sin este archivo la lista suena igual, sin cara ni mezcla por entrada.
 *
 * Sin global propio: window.GenrePlaylist.caraYMezcla = { alEntrar, alCambiarCara, alCambiarMezcla, alParar }
 * (carga justo detrás de genre-playlist.js en index.html).
 */
(function () {
  'use strict';

  const CANTIDAD_DE_MEZCLA_DE_ENTRADA = 0.3;
  const VUELTA_DE_LA_MEZCLA_MS = 250;
  const ESPERA_MAXIMA_DE_LA_MEZCLA_MS = 60000;

  let caraPuestaPorLaLista = '';
  let mezclaPuestaPorLaLista = '';
  let turnoDeVigilancia = 0;

  function aplicarCara(entrada) {
    if (typeof window.forceSongRecipe !== 'function') return;
    if (entrada && entrada.cara) {
      window.forceSongRecipe(entrada.cara);
      caraPuestaPorLaLista = entrada.cara;
    } else if (caraPuestaPorLaLista) {
      if (String(window.__forceSongRecipe || '') === caraPuestaPorLaLista) window.forceSongRecipe(null);
      caraPuestaPorLaLista = '';
    }
  }

  // Igual que el deslizador de la pantalla y el mando (mando-catalogo.js): estado, controles
  // espejados, mezcla aplicada y rótulo.
  function escribirMezcla(estado, generoDeLaMezcla, cantidad) {
    window.SegundoGenero.fijar(estado, generoDeLaMezcla);   // «taller» → industrial con su marca
    estado.autoComposerGenreBlend = cantidad;
    const fijarControl = (idDelControl, valor) => { const control = document.getElementById(idDelControl); if (control) control.value = String(valor); };
    for (const idDelControl of ['autoDjSecondaryGenreUnified', 'autoComposerSecondaryGenre']) fijarControl(idDelControl, generoDeLaMezcla);
    fijarControl('autoDjBlendUnified', Math.round(cantidad * 100));
    fijarControl('autoComposerGenreBlend', cantidad);
    for (const idDelRotulo of ['autoDjBlendUnifiedValue', 'autoComposerGenreBlendValue']) {
      const rotulo = document.getElementById(idDelRotulo);
      if (rotulo) rotulo.textContent = Math.round(cantidad * 100) + '%';
    }
    if (typeof window.applyBlendedGenreSettings === 'function') {
      try { window.applyBlendedGenreSettings(); } catch (error) { window.RedDeFallos?.avisar(error, 'lista: mezcla de la entrada'); }
    }
    if (typeof window.pintarRotuloDeMezcla === 'function') {
      try { window.pintarRotuloDeMezcla(); } catch (error) { window.RedDeFallos?.avisar(error, 'lista: rótulo de mezcla'); }
    }
  }

  function quitarMezcla(estado) {
    const puesta = mezclaPuestaPorLaLista;
    mezclaPuestaPorLaLista = '';
    if (puesta && window.SegundoGenero.aLaVista(estado) === puesta) escribirMezcla(estado, 'none', 0);
  }

  // La mezcla entra cuando el estilo de la entrada ya suena y no hay transición DJ en curso.
  function vigilarMezcla(entrada) {
    const turno = ++turnoDeVigilancia;
    const desde = Date.now();
    const vuelta = () => {
      if (turno !== turnoDeVigilancia) return;   // otra entrada tomó el relevo
      const estado = window.state;
      if (!estado || !estado.autoComposerPlaylistActive || estado.autoComposerPlaylistCurrentId !== entrada.id || !entrada.mezcla) return;
      if (Date.now() - desde > ESPERA_MAXIMA_DE_LA_MEZCLA_MS) return;
      const transicionEnCurso = !!(window.GenreTransition && typeof window.GenreTransition.isInProgress === 'function'
        && window.GenreTransition.isInProgress());
      const yaSuena = estado.autoComposerGenre === entrada.genre
        && (!estado.autoComposerPendingGenre || estado.autoComposerPendingGenre === entrada.genre);
      if (yaSuena && !transicionEnCurso) {
        escribirMezcla(estado, entrada.mezcla, CANTIDAD_DE_MEZCLA_DE_ENTRADA);
        mezclaPuestaPorLaLista = entrada.mezcla;
        return;
      }
      setTimeout(vuelta, VUELTA_DE_LA_MEZCLA_MS);
    };
    vuelta();
  }

  /** La entrada empieza a sonar (frontera de canción o «Reproducir lista»). */
  function alEntrar(estado, entrada) {
    if (!estado) return;
    aplicarCara(entrada);
    if (estado.autoComposerPlaylistTransition === 'fusion') return;
    alCambiarMezcla(estado, entrada);
  }

  /** La cara de la entrada que suena cambió: vale para su próxima canción (no corta la que suena). */
  function alCambiarCara(_estado, entrada) { aplicarCara(entrada); }

  /** La mezcla de la entrada que suena cambió (o entra una entrada nueva): se oye en cuanto se pueda. */
  function alCambiarMezcla(estado, entrada) {
    if (!estado || estado.autoComposerPlaylistTransition === 'fusion') return;
    if (entrada && entrada.mezcla) {
      // Si cambia de estilo, la mezcla de la anterior se va ya: el crossfade DJ usa el secundario.
      if (entrada.genre !== estado.autoComposerGenre || entrada.mezcla !== mezclaPuestaPorLaLista) quitarMezcla(estado);
      vigilarMezcla(entrada);
    } else {
      turnoDeVigilancia += 1;
      quitarMezcla(estado);
    }
  }

  /** La lista se para: suelta su cara; la mezcla la deshace la propia lista (clearFusionBlend). */
  function alParar() {
    turnoDeVigilancia += 1;
    mezclaPuestaPorLaLista = '';
    aplicarCara(null);
  }

  // Colgado del namespace de la lista (sin global nuevo): este archivo carga justo detrás de ella.
  if (window.GenrePlaylist) window.GenrePlaylist.caraYMezcla = { alEntrar, alCambiarCara, alCambiarMezcla, alParar };
})();
