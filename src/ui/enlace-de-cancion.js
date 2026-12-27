/**
 * ENLACE DE CANCIÓN — compartir y volver (frente 3 del plan 2026-09-08).
 * ============================================================================
 * Cada canción está determinada por (género, nº de canción) más, si lo hay, el plan manual
 * del autor: recetas, variante de batería, forma, plan del director y plan tonal salen de ahí
 * por hash. Este módulo hace dos cosas:
 *   1) Al cargar, lee `?g=<género>&n=<nº>` (y `?plan=` lo lee PlanDeCancion) y deja el motor
 *      preparado para que la PRIMERA canción sea esa: fija el género con cierre manual y pone el
 *      contador en n−1 (el reroll de arranque suma uno). La rotación no se pierde: solo cambia
 *      el punto de partida.
 *   2) `EnlaceDeCancion.actual()` devuelve la URL de lo que suena ahora; el panel tiene el botón
 *      "copiar enlace" y los veredictos 👍 se pueden listar como enlaces (Veredictos.enlaces()).
 *
 * Honestidad sobre la reproducibilidad: misma receta, forma, plan, tonalidad y estructura sí;
 * nota a nota, casi — algunos generadores todavía usan azar sin semilla (ver memoria
 * "variación de clip no idempotente"). Y la receta puede variar si la canción no es la primera
 * de la sesión (el sorteo evita repetir la anterior). El enlace lleva el sello de build: un
 * enlace de ayer suena igual hoy salvo cambios de motor declarados.
 *
 * Namespace único: window.EnlaceDeCancion = { actual, copiar, aplicarDesdeURL, esSesionEfimera,
 * antesDeRerollar, aplicarAlRerollar, imponerTono, numeroParaElSorteo }.
 *
 * TEMPO Y TONO PEDIDOS (2026-10-08, «suena como esto»: el enlace sale de un tema real y arranca a SU
 * tempo y en SU tonalidad). `?bpm=123&tono=Em` (Do-Si en inglés, `b`, `s` o `%23` para sostenido, `m` menor). Solo la PRIMERA
 * canción, con el tempo bloqueado mientras dura (sin bloqueo run-bar lo devolvía a la franja de la cara).
 * Se aplican al acabar cada reroll (gancho en la exportación de rerollAutoComposerSongVariation: tiene
 * varias salidas tempranas y varios escritores de tónica). La ESCALA no se toca (identidad de la cara):
 * con el modo cruzado, la tónica RELATIVA. Con el bloqueo de tempo del USUARIO, el tempo no se toca.
 *
 * SESIÓN EFÍMERA (2026-10-08). Un enlace promete ESTA canción en cualquier navegador, pero la app
 * restauraba al arrancar la sesión anterior —arreglo, banco de patrones, piano roll y estado del
 * espacio— y el autocompositor siembra ALREDEDOR de lo que hay: la misma canción cambiaba la batería
 * en 23 de 24 compases y el bajo en 19 (medido en el arnés, bastaban esas claves heredadas; con el
 * almacén limpio, 0/24). Con un enlace en la URL la sesión es efímera: esos cuatro NI RESTAURAN NI
 * GUARDAN (guardar pisaría la sesión propia del que abre el enlace con la del enlace). El predicado
 * vive aquí y los cuatro lo consultan: un solo dueño, como el ?seguir= de la red.
 */
(function () {
  'use strict';

  function parametros() {
    try { return new URLSearchParams(window.location.search); } catch (e) { return new URLSearchParams(''); }
  }

  /** Deja el estado listo para que la primera canción sea la del enlace. Se llama al cargar. */
  function aplicarDesdeURL() {
    const p = parametros();
    const genero = String(p.get('g') || '').toLowerCase();
    // Sin `n`, Number(null) da 0 (finito) y la salida de abajo «no es un enlace» no saltaba nunca.
    const numero = p.has('n') ? Number(p.get('n')) : NaN;
    const cara = String(p.get('cara') || '');   // cara (receta) forzada, 2026-09-09
    const caraDeLaPrimera = String(p.get('primera') || '');   // la cara de ESA canción, solo para ella (10-14)
    if (!genero && !Number.isFinite(numero) && !cara) return null;
    // El estado y el setter del género nacen más tarde en la carga (app.js es el último
    // script): se espera a que existan y se escribe UNA vez, por el setter canónico del género
    // (nunca a mano: el guardián de escritores de estado crítico lo prohíbe, con razón).
    let intentos = 0;
    const aplicar = () => {
      intentos += 1;
      const st = window.state;
      // LISTO = la página ENTERA cargada (2026-10-17). `state` y el setter nacen pronto, pero las tablas de tono,
      // los normalizadores y app.js vienen después: aplicar el género en cuanto existía el setter lanzaba
      // «AUTO_COMPOSER_TONE_PROFILES is not defined» dentro de applyAutoComposerGenreImmediate (lo destapó
      // RedDeFallos) y la primera canción del enlace se quedaba a medias de timbres.
      const listo = st && typeof st === 'object' && typeof window.setAutoComposerGenre === 'function' && document.readyState === 'complete';
      if (!listo) { if (intentos < 240) setTimeout(aplicar, 250); return; }
      if (Number.isFinite(numero) && numero > 0) {
        // El reroll de arranque suma uno; restaurarContadorDeCancion solo pisa el 0.
        st.autoComposerSongCounter = Math.max(1, Math.round(numero) - 1);
        st.__contadorFijadoPorEnlace = Math.round(numero);
      }
      if (cara && typeof window.forceSongRecipe === 'function') window.forceSongRecipe(cara);
      else if (caraDeLaPrimera && numeroDelEnlaceVigente && typeof window.forceSongRecipe === 'function') {
        window.forceSongRecipe(caraDeLaPrimera);
        caraPrestadaALaPrimera = caraDeLaPrimera;
      }
      if (genero) {
        try { window.setAutoComposerGenre(genero, { apply: 'immediate' }); } catch (e) { window.RedDeFallos?.avisar(e, 'EnlaceDeCancion.setGenre'); }
        st.autoComposerGenreManualLock = true;
        st.autoComposerLockedGenre = genero;
        generoDelEnlaceResuelto = String(st.autoComposerGenre || genero).toLowerCase();
      }
    };
    setTimeout(aplicar, 0);
    return { genero, numero };
  }

  /** URL de la canción que suena ahora (con el plan manual si lo hay). */
  function actual() {
    const st = window.state || {};
    const url = new URL(window.location.href);
    // Un enlace copiado desde la radio debe abrir la radio, también en el ordenador.
    const desdeLaRadio = parametros().get('renderprobe') === '1';
    url.search = '';
    url.hash = '';
    if (desdeLaRadio) url.searchParams.set('renderprobe', '1');
    const genero = String(st.autoComposerGenre || '');
    const numero = Number(st.autoComposerSongCounter) || 0;
    if (genero) url.searchParams.set('g', genero);
    if (numero > 0) url.searchParams.set('n', String(numero));
    if (window.__forceSongRecipe) url.searchParams.set('cara', String(window.__forceSongRecipe));
    else {
      // La cara la sortea el reroll mirando la canción ANTERIOR de la sesión (no repetir): el mismo nº en otra
      // página puede sacar otra. Se lleva la de esta, para la primera canción nada más (`primera`, 10-14).
      const recetaViva = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
      if (numero > 0 && recetaViva && recetaViva.name) url.searchParams.set('primera', String(recetaViva.name));
    }
    const manual = st.autoComposerPlanManual;
    if (manual && typeof manual === 'object') {
      try { url.searchParams.set('plan', btoa(unescape(encodeURIComponent(JSON.stringify(manual))))); } catch (e) { window.RedDeFallos?.avisar(e, 'EnlaceDeCancion.plan'); }
    }
    const build = String(window.__BUILD__ || '').split('·')[0].trim();
    if (build && build !== '?') url.searchParams.set('b', build);
    // La semilla de la sesión: con ella, el enlace suena igual nota a nota (plan de sesiones S1).
    const semilla = window.SemillaDeSesion && window.SemillaDeSesion.semilla ? window.SemillaDeSesion.semilla() : null;
    if (semilla !== null) url.searchParams.set('s', String(semilla));
    return url.toString();
  }

  function copiar(boton) {
    const enlace = actual();
    const avisar = (texto) => { if (boton) { const antes = 'copiar enlace'; boton.textContent = texto; setTimeout(() => { boton.textContent = antes; }, 1800); } };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(enlace).then(() => avisar('enlace copiado ✓'), () => avisar('no se pudo copiar'));
      } else { avisar('sin portapapeles'); }
    } catch (e) { window.RedDeFallos?.avisar(e, 'EnlaceDeCancion.copiar'); avisar('no se pudo copiar'); }
    return enlace;
  }

  const NOTAS_DEL_TONO = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  // La primera canción ya ha sonado un rato: lo pedido caduca y la siguiente es de la rotación. Se vigila aparte (no
  // solo en el reroll, revisión 10-09): parar y cambiar de cara después de oírla reaplicaba el tempo y el tono.
  const COMPASES_DE_VIGENCIA = 8;
  let pedidoCaducado = false;
  let primeraCancionSonada = false;
  let generoDelEnlaceResuelto = '';
  const vigilaLaPrimeraCancion = setInterval(() => {
    const st = window.state;
    if (pedidoCaducado || !/[?&](bpm|tono)=/.test(String(window.location.search || ''))) { clearInterval(vigilaLaPrimeraCancion); return; }
    if (st && st.playing && Number(st.playbackStepCounter) > COMPASES_DE_VIGENCIA * (Number(window.STEPS) || 16)) primeraCancionSonada = true;
  }, 1000);

  /** `Em`, `Fsm` / `F%23m` (el `#` sin escapar abre el fragmento de la URL), `Bb`, `Ebmenor`… → { tonica, menor }. */
  function leerTono(texto) {
    const encontrado = String(texto || '').trim().match(/^([A-Ga-g])([#sb]?)(m|min|menor|mayor|maj)?$/);
    if (!encontrado) return null;
    const alteracion = (encontrado[2] === '#' || encontrado[2] === 's') ? 1 : (encontrado[2] === 'b' ? -1 : 0);
    const tonica = (NOTAS_DEL_TONO[encontrado[1].toUpperCase()] + alteracion + 12) % 12;
    return { tonica, menor: /^(m|min|menor)$/.test(encontrado[3] || '') };
  }

  /** Lo que el enlace pide para la canción de `genero` (bpm, tono), o null si no pide o ya caducó. */
  function pedidoParaLaCancion(genero) {
    if (pedidoCaducado) return null;
    const p = parametros();
    const bpm = Number(p.get('bpm'));
    const tono = leerTono(p.get('tono'));
    if (!(bpm > 0) && !tono) return null;
    // El género del enlace o el que resolvió el setter (orbita y sueno → ingravidez, dnb → drumandbass…).
    const generoDelEnlace = String(p.get('g') || '').toLowerCase();
    const delReroll = String(genero || '').toLowerCase();
    if (generoDelEnlace && generoDelEnlace !== delReroll && generoDelEnlaceResuelto !== delReroll) return null;
    if (primeraCancionSonada) { pedidoCaducado = true; return null; }
    return { bpm: bpm > 0 ? bpm : null, tono };
  }

  /** ¿Escala viva con tercera menor (y no mayor)? Decide si el tono pedido va a su relativa. */
  function escalaVivaEsMenor() {
    const intervalos = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || !intervalos.length) return null;
    const clases = intervalos.map((intervalo) => ((Number(intervalo) % 12) + 12) % 12);
    if (clases.includes(3) && !clases.includes(4)) return true;
    if (clases.includes(4) && !clases.includes(3)) return false;
    return null;
  }

  /** La tónica `tono` ({tonica, menor}) en la canción viva, o su RELATIVA si la escala es del otro modo, a
   *  la octava más cercana (el registro del género no se mueve). Devuelve la raíz. La usa también
   *  TocarEncima (tocar-encima.js): una regla, un sitio. */
  function imponerTono(tono) {
    const st = window.state;
    const raizViva = Number(st && st.autoComposerPhraseRoot);
    if (!tono || !Number.isFinite(raizViva)) return null;
    const escalaMenor = escalaVivaEsMenor();
    let tonica = tono.tonica;
    if (escalaMenor === true && !tono.menor) tonica = (tonica + 9) % 12;   // Do mayor → La menor
    if (escalaMenor === false && tono.menor) tonica = (tonica + 3) % 12;   // La menor → Do mayor
    const salto = (((tonica - raizViva) % 12) + 12) % 12;
    const raizNueva = raizViva + (salto > 6 ? salto - 12 : salto);
    if (raizNueva !== raizViva) {
      st.autoComposerPhraseRoot = raizNueva;
      // Lo escrito en la tónica anterior está en otra tonalidad entera (ver el reroll, 2026-09-06).
      try { window.limpiarMaterialDeOtraTonalidad?.('tonica'); } catch (e) { window.RedDeFallos?.avisar(e, 'EnlaceDeCancion: limpiar al cambiar de tónica'); }
    }
    return raizNueva;
  }

  // TEMPO PEDIDO BLOQUEADO durante la primera canción (sin bloqueo run-bar lo devuelve a la franja de la cara, house deep
  // 112 → 123 en 7 compases). El préstamo lo lleva TempoPrestado (un dueño para los tres que lo piden: enlace, relevo,
  // tocar encima); se suelta antes del reroll de la canción siguiente. Con el bloqueo del usuario, no se toca.
  /** Antes del reroll: con lo pedido caducado, soltar el bloqueo para que la cara nueva fije su tempo. */
  function antesDeRerollar(genero) {
    if (window.TempoPrestado?.tiene?.('enlace') && !pedidoParaLaCancion(genero)) window.TempoPrestado.soltar('enlace');
  }

  /** Gancho del reroll: aplica tempo y tónica pedidos a la canción recién sorteada. */
  function aplicarAlRerollar(genero, cambios) {
    const pedido = pedidoParaLaCancion(genero);
    const st = window.state;
    if (!st) return;
    if (!pedido) { window.TempoPrestado?.soltar?.('enlace'); return; }
    if (pedido.bpm && window.TempoPrestado?.pedir?.('enlace', pedido.bpm)) {
      st.autoComposerBpmDeLaCancion = st.bpm;
      if (cambios) cambios.bpmDelEnlace = st.bpm;
    }
    const raizNueva = pedido.tono ? imponerTono(pedido.tono) : null;
    if (cambios && raizNueva !== null) cambios.tonicaDelEnlace = raizNueva;
  }

  // EL NÚMERO DEL ENLACE MANDA EN LOS SORTEOS DE ARRANQUE (2026-10-14). Contar con «el reroll de arranque suma
  // uno» no basta: arrancar sortea DOS veces (aplicar el género y encender el compositor) y ?n=5 sonaba la 6 —el
  // «💾 Guarda esto» de la portada guardaba un enlace que, abierto en otra página, sonaba la canción siguiente—.
  // La radio lo había parcheado aparte (render-ahead-probe, 09-24). Ahora el reroll pregunta aquí: mientras no
  // haya sonado nada, la canción es la del enlace, se sortee las veces que se sortee. Deja de mandar cuando lo
  // pedido ya suena (un reroll con el transporte avanzado: ⏭ o fin de canción) o a los 15 s de sonar (la
  // radio no mueve el transporte del directo).
  const SEGUNDOS_DE_VIGENCIA_DEL_NUMERO = 15;
  let numeroDelEnlaceVigente = (() => {
    const numero = Number(parametros().get('n'));
    return Number.isFinite(numero) && numero > 0 ? Math.round(numero) : 0;
  })();
  let sonandoDesdeMs = 0;
  let caraPrestadaALaPrimera = '';
  /** Lo pedido por el enlace ya suena: el número deja de mandar y la cara de la primera se devuelve al sorteo. */
  function soltarLaPrimeraCancion() {
    numeroDelEnlaceVigente = 0;
    if (caraPrestadaALaPrimera && String(window.__forceSongRecipe || '') === caraPrestadaALaPrimera
        && typeof window.forceSongRecipe === 'function') window.forceSongRecipe(null);
    caraPrestadaALaPrimera = '';
  }
  if (numeroDelEnlaceVigente) {
    const vigilaElNumero = setInterval(() => {
      const st = window.state;
      const suena = Boolean((st && st.playing) || (window.RadioEstado && window.RadioEstado.activo));
      if (suena && !sonandoDesdeMs) sonandoDesdeMs = Date.now();
      if (sonandoDesdeMs && Date.now() - sonandoDesdeMs > SEGUNDOS_DE_VIGENCIA_DEL_NUMERO * 1000) soltarLaPrimeraCancion();
      if (!numeroDelEnlaceVigente) clearInterval(vigilaElNumero);
    }, 1000);
  }

  /** Para el reroll: el nº de canción que debe tener la que se sortea ahora, o null (la de siempre: +1). */
  function numeroParaElSorteo() {
    if (!numeroDelEnlaceVigente) return null;
    const st = window.state;
    if (st && st.playing && Number(st.playbackStepCounter) > 0) { soltarLaPrimeraCancion(); return null; }
    return numeroDelEnlaceVigente;
  }

  aplicarDesdeURL();
  /** ¿La URL trae una canción (g, n o cara)? Entonces la sesión no restaura ni guarda material propio. */
  function esSesionEfimera() {
    try { return /[?&](g|n|cara|primera|a|bpm|tono|s|c0|g0|repetir|retomar)=/.test(String(window.location.search || '')); } catch (e) { return false; }   // `a` = quedada (quedada.js)
  }

  window.EnlaceDeCancion = { actual, copiar, aplicarDesdeURL, esSesionEfimera, antesDeRerollar, aplicarAlRerollar, imponerTono, numeroParaElSorteo };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[EnlaceDeCancion] cargado');
})();
