/**
 * MODO DEMO DE LA PORTADA (2026-10-14, PLAN-LA-REHOSTIA F1·T3)
 * ============================================================================================
 * Para una pantalla que suena sola —un quiosco, una feria, el ordenador del bar—: rota tres estilos
 * muy distintos (techno, flamenco, jazz) cada 2 minutos MIENTRAS NADIE TOQUE NADA. Quien se acerca y
 * elige un estilo manda: el demo se aparta y vuelve cuando la pantalla lleva 2 minutos sin tocar.
 *
 * Solo con `?demo` en la URL; sin él este archivo no hace nada. Variantes:
 *   ?demo=house,celtic,reggae   otra lista
 *   &democada=60                otra cadencia, en segundos (las pruebas usan 10)
 *
 * El navegador no deja sonar sin un gesto, así que alguien pulsa ▶ una vez; el primer estilo de la
 * lista ya está elegido para entonces. Los cambios van por la misma puerta que una tarjeta de la
 * portada (SimpleMode.elegirEstilo): sonando, se encolan en la siguiente frontera de frase con la
 * transición DJ de siempre. No se toca la lista de sesión del usuario (GenrePlaylist), que avanza por
 * canciones y se guarda: el demo no deja rastro.
 */
(function () {
  'use strict';

  const parametros = new URLSearchParams(location.search);
  const listaPedida = parametros.get('demo');
  if (listaPedida === null) return;

  const LISTA_POR_DEFECTO = ['techno', 'flamenco', 'jazz'];
  const listaDelDemo = listaPedida
    ? listaPedida.split(',').map((genero) => genero.trim().toLowerCase()).filter(Boolean)
    : LISTA_POR_DEFECTO;
  const segundosPedidos = Number(parametros.get('democada'));
  const CADA_MS = Number.isFinite(segundosPedidos) && segundosPedidos >= 5 ? segundosPedidos * 1000 : 120000;
  // Lo que tiene que estar la pantalla sin tocar para que el demo vuelva a mandar: lo mismo que la cadencia.
  const QUIETO_MS = CADA_MS;
  const PASO_MS = 1000;

  let ultimaInteraccionMs = -Infinity;
  let ultimoCambioMs = Date.now();
  let primerEstiloPuesto = false;

  // Solo los gestos de una persona (isTrusted): los clics que hace el propio demo no cuentan.
  for (const tipo of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    document.addEventListener(tipo, (evento) => {
      if (evento.isTrusted) ultimaInteraccionMs = Date.now();
    }, { capture: true, passive: true });
  }

  function siguienteDeLaLista(generoActual) {
    const posicion = listaDelDemo.indexOf(String(generoActual || '').toLowerCase());
    return listaDelDemo[(posicion + 1) % listaDelDemo.length];   // fuera de la lista (-1) → el primero
  }

  function vigilar() {
    const estado = window.state;
    const portada = window.SimpleMode;
    if (!estado || !portada || typeof portada.elegirEstilo !== 'function') return;
    const ahoraMs = Date.now();
    // Antes del primer ▶: el primer estilo de la lista ya elegido, para que el play a secas no lo sortee.
    // CON bloqueo: sin él la rotación propia del AutoDJ lo cambiaba al arrancar (medido: techno → acid
    // en el primer compás). Aquí el que rota es el demo.
    if (!primerEstiloPuesto && !estado.playing && typeof window.setAutoComposerGenre === 'function') {
      primerEstiloPuesto = true;
      window.setAutoComposerGenre(listaDelDemo[0], { mode: 'system', lock: true });
      if (typeof portada.refresh === 'function') portada.refresh();
    }
    // El reloj del demo solo corre sonando: el primer cambio llega a los CADA_MS de pulsar ▶.
    // Y no corre con un cambio ENCOLADO (el del demo o el de una persona) hasta que cuaja en la frontera de
    // frase: decidir sobre el encolado se saltaba un estilo, y pisaba el que alguien acababa de elegir
    // antes de que llegara a sonar.
    if (!estado.playing || estado.autoComposerPendingGenre) { ultimoCambioMs = ahoraMs; return; }
    if (ahoraMs - ultimoCambioMs < CADA_MS || ahoraMs - ultimaInteraccionMs < QUIETO_MS) return;
    ultimoCambioMs = ahoraMs;
    portada.elegirEstilo(siguienteDeLaLista(estado.autoComposerGenre));
  }

  setInterval(() => {
    try { vigilar(); } catch (error) { window.RedDeFallos?.avisar(error, 'demo de la portada'); }
  }, PASO_MS);
})();
