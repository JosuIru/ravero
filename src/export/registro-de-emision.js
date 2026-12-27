/**
 * REGISTRO DE EMISIÓN — qué sonó en el local y cuándo (2026-09-25).
 * ============================================================================
 * Para el hilo musical (radio con ?franjas=): en España se presume que la música de un
 * local es repertorio de las entidades de gestión, y esa presunción se rebate con PRUEBA
 * ("SGAE y el hilo musical"). Este registro es la prueba:
 * una fila por canción con su hora, el género, el nº de canción, la cara y el sello de build,
 * más el enlace que la vuelve a abrir. La página hilo-musical.html (mismo origen, mismo
 * localStorage) lo descarga en CSV.
 *
 * Honestidad sobre lo que prueba: con (género, nº, cara, build) se reconstruyen receta, forma,
 * tonalidad y estructura; nota a nota, casi (ver la cabecera de enlace-de-cancion.js). La
 * hora es la de COMPOSICIÓN: la radio compone por delante y la canción empieza a sonar unos
 * segundos después (lo que dure el colchón).
 *
 * Solo se activa con ?franjas= o ?registro=1: la radio de casa no apunta nada.
 * Namespace único: window.RegistroDeEmision = { entradas, csv, borrar }.
 */
(function () {
  'use strict';

  const CLAVE_DE_GUARDADO = 'ravero.registroDeEmision';
  // ~15 canciones/hora × 12 h × 90 días. Cabe de sobra en localStorage (~120 bytes por fila).
  const MAXIMO_DE_ENTRADAS = 16000;
  const INTERVALO_DE_VIGILANCIA_MS = 3000;

  function entradas() {
    try {
      const guardadas = JSON.parse(localStorage.getItem(CLAVE_DE_GUARDADO) || '[]');
      return Array.isArray(guardadas) ? guardadas : [];
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'RegistroDeEmision.entradas');
      return [];
    }
  }

  function guardar(lista) {
    try {
      localStorage.setItem(CLAVE_DE_GUARDADO, JSON.stringify(lista.slice(-MAXIMO_DE_ENTRADAS)));
    } catch (error) {
      // Sin almacenamiento (modo privado): el registro no puede existir y la radio sigue sonando.
      window.RedDeFallos?.avisar(error, 'RegistroDeEmision.guardar');
    }
  }

  function borrar() {
    try { localStorage.removeItem(CLAVE_DE_GUARDADO); } catch (error) { window.RedDeFallos?.avisar(error, 'RegistroDeEmision.borrar'); }
  }

  function campoCsv(valor) {
    const texto = String(valor == null ? '' : valor);
    return /[",\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
  }

  function csv() {
    const cabecera = ['hora', 'genero', 'cancion', 'cara', 'build', 'enlace'];
    const filas = entradas().map((entrada) => cabecera.map((campo) => campoCsv(entrada[campo])).join(','));
    return [cabecera.join(',')].concat(filas).join('\n') + '\n';
  }

  function registroActivo() {
    try {
      const parametros = new URLSearchParams(window.location.search);
      return !!parametros.get('franjas') || parametros.get('registro') === '1';
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'RegistroDeEmision.registroActivo');
      return false;
    }
  }

  function radioSonando() {
    const contexto = window.RadioEstado && window.RadioEstado.playbackCtx;
    return !!(contexto && contexto.state === 'running');
  }

  function cancionActual() {
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '');
    const numero = Number(estado.autoComposerSongCounter) || 0;
    if (!genero || numero <= 0) return null;
    const receta = estado.autoComposerSongRecipe;
    const cara = (receta && receta.genre === genero) ? String(receta.name || receta.subgenre || '') : '';
    return { genero, numero, cara };
  }

  let ultimaHuella = '';

  function vigilar() {
    if (!radioSonando()) return;
    const cancion = cancionActual();
    if (!cancion) return;
    const huella = cancion.genero + '#' + cancion.numero;
    if (huella === ultimaHuella) return;
    ultimaHuella = huella;
    const lista = entradas();
    lista.push({
      hora: new Date().toISOString(),
      genero: cancion.genero,
      cancion: cancion.numero,
      cara: cancion.cara,
      build: String(window.__BUILD__ || '').split('·')[0].trim(),
      enlace: window.EnlaceDeCancion ? window.EnlaceDeCancion.actual() : '',
    });
    guardar(lista);
  }

  if (registroActivo()) setInterval(vigilar, INTERVALO_DE_VIGILANCIA_MS);

  window.RegistroDeEmision = { entradas, csv, borrar };
})();
