/**
 * GUSTO DEL OYENTE — lo que el oyente enseña sin decirlo (plan de sesiones, S3, 2026-10-13).
 * ============================================================================
 * Los veredictos 👍😐👎 (veredictos.js) son lo que el oyente DICE; casi nadie los pulsa. Lo que HACE dice
 * más: saltar una canción a los pocos compases es un «no» claro; dejarla sonar entera, un «sí» suave.
 *
 *   saltar antes del compás 16 de la canción   → −0,6 para esa cara (y ese género)
 *   saltar más tarde                            → −0,2
 *   la canción acaba sola                       → +0,3
 *
 * Se guarda en `ravero.gustoImplicito` (tope 800) y lo suma Veredictos.gustoPorCara a los pulgares, así
 * la bolsa de caras lo tiene en cuenta sin un segundo camino. `porGenero` lo usa la rotación de géneros.
 *
 * NO APRENDE NI INCLINA en una sesión abierta por enlace o repetida: ese gusto es de otro, y el mismo
 * enlace tiene que sonar igual en cualquier aparato.
 *
 * Namespace único: window.GustoDelOyente. Knob: window.GUSTO_IMPLICITO = false.
 */
(function () {
  'use strict';

  const CLAVE = 'ravero.gustoImplicito';
  const TOPE = 800;
  const COMPASES_DE_SALTO_TEMPRANO = 16;

  const sesionDeEnlace = /[?&](g|n|cara|a|bpm|tono|s|repetir|retomar)=/.test(String(window.location.search || ''));
  let cancionQueSuena = null;   // { genero, cara, cancion }
  let saltoPedido = false;
  let ultimoFalloDeAlmacen = null;   // sin almacén (ventana privada) no aprende: queda aquí, visible en GustoDelOyente.ultimoFallo()

  function activo() { return window.GUSTO_IMPLICITO !== false && !sesionDeEnlace; }

  function leer() {
    try { const lista = JSON.parse(window.localStorage.getItem(CLAVE) || '[]'); return Array.isArray(lista) ? lista : []; } catch (_e) { return []; }
  }
  function apuntar(genero, cara, valor, motivo) {
    if (!activo() || !genero) return;
    const lista = leer();
    lista.push({ g: genero, cara: cara || '', v: valor, m: motivo, ts: Date.now() });
    try { window.localStorage.setItem(CLAVE, JSON.stringify(lista.slice(-TOPE))); } catch (error) { ultimoFalloDeAlmacen = error; }
  }

  function caraQueSuena() {
    const receta = (window.state || {}).autoComposerSongRecipe || {};
    return String(receta.name || receta.subgenre || '');
  }

  /** Lo llama el reroll al empezar canción: cierra la anterior (saltada o entera). */
  function alEmpezarCancion() {
    const estado = window.state || {};
    if (cancionQueSuena && activo()) {
      if (saltoPedido) {
        const compas = window.SemillaDeSesion ? window.SemillaDeSesion.compasEnLaCancion((window.SemillaDeSesion.ultimoCompasSembrado || 0)) : 99;
        apuntar(cancionQueSuena.genero, cancionQueSuena.cara, compas < COMPASES_DE_SALTO_TEMPRANO ? -0.6 : -0.2, 'salto');
      } else {
        apuntar(cancionQueSuena.genero, cancionQueSuena.cara, 0.3, 'entera');
      }
    }
    saltoPedido = false;
    // La cara se sortea dentro del reroll: se lee en el compás siguiente.
    setTimeout(() => { cancionQueSuena = { genero: String(estado.autoComposerGenre || '').toLowerCase(), cara: caraQueSuena(), cancion: Number(estado.autoComposerSongCounter) || 0 }; }, 0);
  }

  /** Suma por cara de lo aprendido: { cara: { n, total } } para un género. */
  function porCara(genero) {
    const salida = {};
    if (!activo()) return salida;
    const clave = String(genero || '').toLowerCase();
    for (const entrada of leer()) {
      if (entrada.g !== clave || !entrada.cara) continue;
      const suma = salida[entrada.cara] || (salida[entrada.cara] = { n: 0, total: 0 });
      suma.n += 1; suma.total += Number(entrada.v) || 0;
    }
    return salida;
  }

  /** Media aprendida por género (−1…+1), solo con al menos tres señales. */
  function porGenero() {
    const salida = {};
    if (!activo()) return salida;
    const sumas = {};
    for (const entrada of leer()) {
      const suma = sumas[entrada.g] || (sumas[entrada.g] = { n: 0, total: 0 });
      suma.n += 1; suma.total += Number(entrada.v) || 0;
    }
    for (const [genero, suma] of Object.entries(sumas)) if (suma.n >= 3) salida[genero] = suma.total / suma.n;
    return salida;
  }

  /** Peso de un género en la rotación: el que gusta sale más, el que se salta, menos (×0,5 … ×2). */
  function pesoDeGenero(genero) {
    const media = porGenero()[String(genero || '').toLowerCase()];
    return Number.isFinite(media) ? Math.pow(2, Math.max(-1, Math.min(1, media))) : 1;
  }

  function olvidar() { try { window.localStorage.removeItem(CLAVE); } catch (error) { ultimoFalloDeAlmacen = error; } }

  // El salto, venga del ratón o del mando (que pulsa el mismo botón).
  document.addEventListener('click', (evento) => {
    const objetivo = evento.target;
    if (objetivo && typeof objetivo.closest === 'function' && objetivo.closest('#smSiguiente, #autoDjSimpleSongBtn')) saltoPedido = true;
  }, true);

  window.GustoDelOyente = { alEmpezarCancion, porCara, porGenero, pesoDeGenero, olvidar, marcarSalto: () => { saltoPedido = true; }, activo, ultimoFallo: () => ultimoFalloDeAlmacen };
})();
