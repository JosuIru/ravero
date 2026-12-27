/**
 * RADIO POR URL — lo que las apps del directorio (apps.html) le piden a la radio por enlace.
 * ============================================================================
 * Las apps finas no copian el motor: abren index.html?renderprobe=1 con parámetros. Este
 * módulo los lee y el panel de la radio (radio-panel-ui.js) los aplica:
 *   ?g=<género>          → el selector de la radio arranca en ese género. Sin esto la radio
 *                          ignoraba el enlace: su selector empieza en "Mix electrónico" y el
 *                          play arrancaba ESO aunque state ya estuviera en el género pedido
 *                          (el enlace de canción solo preparaba el estudio, 2026-09-24).
 *   ?apagar=<minutos>    → el temporizador de dormir viene puesto y empieza a contar al PLAY,
 *                          no al cargar (cargar y tardar en pulsar se comía los minutos).
 *   ?franjas=8:chillout,12:jazz,16:house,21:lofi
 *                        → hilo musical: cada franja empieza a su hora y dura hasta la
 *                          siguiente (la última enlaza con la primera pasada la medianoche).
 *                          Manda sobre ?g=. Un vigía cambia de género al cruzar la hora.
 * Géneros desconocidos se descartan aquí: el setter del motor no valida y una clave mal
 * escrita sonaría como un género fantasma, sin recetas ni paleta.
 *
 * Namespace único: window.RadioPorUrl = { generoInicial, minutosDeApagado, franjas,
 * generoDeLaFranja, arrancarVigiaDeFranjas }.
 */
(function () {
  'use strict';

  const MINUTOS_DE_APAGADO_PERMITIDOS = [15, 30, 45, 60, 120];
  const SEGUNDOS_ENTRE_VISTAZOS_AL_RELOJ = 30;

  function parametros() {
    try { return new URLSearchParams(window.location.search); } catch (_e) { return new URLSearchParams(''); }
  }

  // sueno y orbita no están en la lista del motor (son virtuales sobre ingravidez) pero el
  // setter los reconoce y la radio los ofrece.
  function esGeneroConocido(clave) {
    if (!clave) return false;
    if (clave === 'sueno' || clave === 'orbita' || clave === 'taller' || clave === 'asia' || clave === 'dub') return true;
    const todos = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) ? window.AUTO_COMPOSER_ALL_GENRES : null;
    return todos ? todos.indexOf(clave) >= 0 : true;   // sin lista cargada: no bloquear
  }

  function franjas() {
    const texto = String(parametros().get('franjas') || '').trim();
    if (!texto) return [];
    const lista = [];
    texto.split(',').forEach((trozo) => {
      const [horaTexto, generoTexto] = trozo.split(':');
      const hora = Number(horaTexto);
      const genero = String(generoTexto || '').trim().toLowerCase();
      if (!Number.isInteger(hora) || hora < 0 || hora > 23 || !esGeneroConocido(genero)) return;
      lista.push({ hora, genero });
    });
    return lista.sort((franjaA, franjaB) => franjaA.hora - franjaB.hora);
  }

  function generoDeLaFranja(fecha) {
    const lista = franjas();
    if (!lista.length) return null;
    const horaActual = (fecha || new Date()).getHours();
    // La franja vigente es la última que ya empezó; antes de la primera, sigue la última de ayer.
    let vigente = lista[lista.length - 1];
    lista.forEach((franja) => { if (franja.hora <= horaActual) vigente = franja; });
    return vigente.genero;
  }

  function generoInicial() {
    const deLaFranja = generoDeLaFranja(new Date());
    if (deLaFranja) return deLaFranja;
    const pedido = String(parametros().get('g') || '').trim().toLowerCase();
    return esGeneroConocido(pedido) ? pedido : null;
  }

  function minutosDeApagado() {
    const minutos = Number(parametros().get('apagar'));
    return MINUTOS_DE_APAGADO_PERMITIDOS.indexOf(minutos) >= 0 ? minutos : 0;
  }

  // Mira el reloj cada 30 s y, con la radio sonando, salta al género de la franja cuando
  // cambia. Solo actúa al CRUZAR una franja: si el usuario elige otro género a mano, se
  // respeta hasta la franja siguiente.
  let vigiaEnMarcha = null;
  function arrancarVigiaDeFranjas(alCambiar) {
    if (vigiaEnMarcha || !franjas().length) return;
    let ultimaFranjaAplicada = generoDeLaFranja(new Date());
    vigiaEnMarcha = setInterval(() => {
      const objetivo = generoDeLaFranja(new Date());
      if (!objetivo || objetivo === ultimaFranjaAplicada) return;
      if (!window.RadioEstado || !window.RadioEstado.activo) return;
      if (typeof window.__radioCambiarGeneroAhora !== 'function') return;
      ultimaFranjaAplicada = objetivo;
      window.RadioEstado.listaRotacion = null;
      window.__radioCambiarGeneroAhora(objetivo)
        .then(() => { if (typeof alCambiar === 'function') alCambiar(objetivo); })
        .catch((error) => window.RedDeFallos?.avisar(error, 'RadioPorUrl.franja'));
    }, SEGUNDOS_ENTRE_VISTAZOS_AL_RELOJ * 1000);
  }

  window.RadioPorUrl = { generoInicial, minutosDeApagado, franjas, generoDeLaFranja, arrancarVigiaDeFranjas };
})();
