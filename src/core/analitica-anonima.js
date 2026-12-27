/**
 * ANALÍTICA ANÓNIMA DE USO (2026-09-08) — qué se escucha, no quién escucha.
 *
 * Va sobre GoatCounter (ya cargado en index.html fuera de localhost): sin cookies, sin
 * identificador de usuario ni de sesión, sin IP completa. Cada evento es un contador
 * agregado con nombre; nada permite reconstruir a una persona. Lo que sí responde:
 * qué géneros se eligen, cuáles se saltan y cuántos tramos de 5 minutos se escucha cada uno.
 *
 * Eventos (path de GoatCounter, `event: true`):
 *   evento/play               — primer play de la visita (title = género)
 *   evento/genero/<género>    — cambia el género que suena (title = manual|autodj)
 *   evento/salto/<género>     — el usuario salta ESE género (⏭ o Sorpréndeme)
 *   evento/escucha/<género>   — cada 5 minutos de reproducción REAL (pausas no cuentan)
 *   evento/rebote             — la visita se va sin haber pulsado play nunca
 *   evento/fallo/<tipo>       — un fallo de RedDeFallos (title = sitio corto, sin mensaje ni
 *                               pila); uno por firma y visita, tope 10 por visita
 *   El salto lleva en el title si fue TEMPRANO (<30 s de esa canción: "no me gusta") o
 *   TARDE ("ya vale"): son dos señales distintas y mezcladas no dicen nada.
 *
 * Sin GoatCounter (localhost) los eventos se apuntan en AnaliticaAnonima.registro para
 * poder comprobarlos en consola. Apagado: window.ANALITICA_ANONIMA = false.
 */
(function () {
  const TRAMO_ESCUCHA_MS = 5 * 60 * 1000;
  const SONDEO_MS = 2000;
  const SALTO_TEMPRANO_MS = 30 * 1000;
  const MAX_FALLOS_POR_VISITA = 10;
  const registro = [];
  let generoQueSuena = null;
  let primerPlayEnviado = false;
  let msEscuchados = 0;
  let ultimoTic = 0;
  let cancionEmpezoEn = 0;       // reloj de pared del arranque de la canción que suena
  let contadorCancionVisto = null;
  const fallosEnviados = new Set();

  function activa() {
    return window.ANALITICA_ANONIMA !== false;
  }

  function generoActual() {
    const s = window.state || {};
    return String(s.autoComposerGenre || '').toLowerCase() || null;
  }

  function evento(nombre, titulo) {
    if (!activa()) return false;
    const path = 'evento/' + String(nombre).replace(/[^a-z0-9/_-]/gi, '_');
    const title = titulo ? String(titulo).slice(0, 60) : undefined;
    registro.push({ t: Date.now(), path, title });
    if (registro.length > 200) registro.shift();
    const gc = window.goatcounter;
    if (!gc || typeof gc.count !== 'function') return false; // localhost o bloqueado: solo registro
    try { gc.count({ path, title, event: true }); return true; } catch (e) { window.RedDeFallos?.avisar(e, 'goatcounter.count'); return false; }
  }

  // Sondeo del estado en vez de enganchar generadores: el género y el play cambian por
  // media docena de rutas (AutoDJ, lista, tarjeta, teclado, radio) y todas acaban en state.
  function sondear() {
    const s = window.state || {};
    const ahora = performance.now();
    const genero = generoActual();
    if (s.playing && genero) {
      if (!primerPlayEnviado) { primerPlayEnviado = true; evento('play', genero); }
      if (genero !== generoQueSuena) {
        evento('genero/' + genero, s.autoComposerGenreManualLock ? 'manual' : 'autodj');
        generoQueSuena = genero;
        cancionEmpezoEn = ahora;
      }
      // Canción nueva dentro del mismo género (reroll): el reloj del salto vuelve a cero.
      const contadorCancion = s.autoComposerSongCounter | 0;
      if (contadorCancion !== contadorCancionVisto) { contadorCancionVisto = contadorCancion; cancionEmpezoEn = ahora; }
      if (ultimoTic) msEscuchados += Math.min(ahora - ultimoTic, SONDEO_MS * 2);
      if (msEscuchados >= TRAMO_ESCUCHA_MS) { msEscuchados -= TRAMO_ESCUCHA_MS; evento('escucha/' + genero, '5min'); }
    }
    ultimoTic = ahora;
    sondearFallos();
  }

  // Fallos en máquinas ajenas: lo único que no se puede reproducir aquí. Solo tipo y sitio
  // (archivo:línea), nunca el mensaje: podría llevar rutas o datos del usuario.
  function sondearFallos() {
    const red = window.RedDeFallos;
    if (!red || typeof red.fallos !== 'function' || fallosEnviados.size >= MAX_FALLOS_POR_VISITA) return;
    let lista;
    try { lista = red.fallos(); } catch (e) { return; }
    for (const fallo of lista) {
      const firma = String(fallo.tipo) + '|' + String(fallo.sitio);
      if (fallosEnviados.has(firma)) continue;
      if (fallosEnviados.size >= MAX_FALLOS_POR_VISITA) break;
      fallosEnviados.add(firma);
      evento('fallo/' + String(fallo.tipo || 'error'), String(fallo.sitio || '?'));
    }
  }

  function saltoEsTemprano() {
    return cancionEmpezoEn > 0 && (performance.now() - cancionEmpezoEn) < SALTO_TEMPRANO_MS;
  }

  function engancharSaltos() {
    ['smSiguiente', 'autoDjSimpleSurpriseBtn'].forEach((id) => {
      const boton = document.getElementById(id);
      if (!boton || boton.__analiticaSalto) return;
      boton.__analiticaSalto = true;
      boton.addEventListener('click', () => {
        const g = generoActual();
        if (!g) return;
        evento('salto/' + g, (id === 'smSiguiente' ? 'siguiente' : 'sorprendeme') + '/' + (saltoEsTemprano() ? 'temprano' : 'tarde'));
      });
    });
  }

  function arrancar() {
    setInterval(sondear, SONDEO_MS);
    // Rebote: se va sin haber escuchado nada. pagehide es lo que llega a dispararse al
    // cerrar la pestaña; GoatCounter envía con sendBeacon cuando puede.
    window.addEventListener('pagehide', () => { if (!primerPlayEnviado) evento('rebote'); }, { once: true });
    engancharSaltos();
    // El modo simple pinta sus botones después de cargar: reintentar un rato.
    let intentos = 0;
    const reintento = setInterval(() => { engancharSaltos(); if (++intentos > 30) clearInterval(reintento); }, 1000);
  }

  window.AnaliticaAnonima = { evento, registro, activa };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();
})();
