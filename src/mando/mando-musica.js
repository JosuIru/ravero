/**
 * MANDO MÓVIL — LA RULETA DE LA MÚSICA (2026-10-03)
 * ==================================================
 * «Una ruleta con el volumen solo de la música, para bajarla y quedarme con las voces por
 * encima». El volumen del mando es el general (baja todo, también lo del mando). Esta baja SOLO
 * la canción: lo que tocan los móviles (voces, pads, grabaciones, plato) va por su propia cadena
 * directa al máster y no pasa por aquí.
 *
 * Usa el mismo «aparte» que las voces y el plato (mando-puente.js): un pedido más, con su nombre
 * (QUIEN), sobre la ganancia del duck de la música y la preganancia de la batería; en la radio,
 * sobre el duck que la radio deja para el mando. Si varios piden apartar, manda el más hondo, así
 * que una voz sigue apartando de más encima de la ruleta.
 *
 * El móvil manda {tipo:'musica', nivel: 0..1} (1 = la música entera). Ravero cuenta el nivel a
 * todos los móviles para que sus ruletas digan lo mismo. Si se van TODOS los móviles, la música
 * vuelve a su sitio: nadie se queda con la canción callada sin mando para subirla.
 *
 * LA BATERÍA SE COLABA (2026-12-24, el usuario: «solo suena percusión, ha sido al cambiar a techno y mezclarlo con dub»).
 * El aparte resta lo que valía la preganancia de la batería AL MOVER la ruleta, y el motor la cambia con el género y
 * la mezcla: la diferencia sonaba, con la ruleta a cero y el resto callado. Mientras la ruleta no esté entera, un
 * vigilante vuelve a pedir cada vez que el valor cambia (y también al pasar de directo a radio). Y Ravero lo DICE: un
 * cartel fijo con el nivel y un botón para devolver la música, porque con la ruleta olvidada a cero parecía una avería.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; encendido, nada toca el audio hasta que un móvil mueve la ruleta.
 */
(function () {
  'use strict';

  const QUIEN = 'ruleta-de-la-musica';
  const RAMPA_S = 0.06;
  const SEGUIR_CADA_MS = 50;
  const CAMBIO_MINIMO = 0.001;   // −60 dB: por debajo, lo que se cuela no se oye

  let nivel = 1;          // 1 = la música entera; 0 = callada
  let aplicadoEn = [];    // [{ ctx, param, base }] donde está puesto ahora y cuánto valía el parámetro
  let vigilante = 0;
  let cartel = null;
  let quienLaMovio = '';

  function puente() {
    return window.MandoMovil;
  }

  /** Los parámetros que bajan la música en lo que suena ahora (directo o radio). */
  function parametros() {
    const radio = window.RadioEstado;
    if (radio && radio.activo && radio.playbackCtx && radio.duckDelMando) return [{ ctx: radio.playbackCtx, param: radio.duckDelMando.gain }];
    const ctx = window.audioCtx || null;
    if (!ctx) return [];
    const lista = [];
    if (window.musicDuckGainNode && window.musicDuckGainNode.context === ctx) lista.push({ ctx, param: window.musicDuckGainNode.gain });
    if (typeof drumsBusPreGainNode !== 'undefined' && drumsBusPreGainNode && drumsBusPreGainNode.context === ctx) lista.push({ ctx, param: drumsBusPreGainNode.gain });
    return lista;
  }

  function aplicar() {
    const aparte = puente() && puente().aparte;
    if (!aparte) return;
    const ahora = parametros();
    // Lo que ya no suena (se cambió de directo a radio, o al revés) suelta su pedido.
    for (const viejo of aplicadoEn) {
      if (!ahora.some((nuevo) => nuevo.param === viejo.param)) aparte.retirar(viejo.param, QUIEN);
    }
    aplicadoEn = [];
    for (const { ctx, param } of ahora) {
      if (!aparte.preparar(ctx, param)) continue;
      aparte.pedir(ctx, param, QUIEN, 1 - nivel, Number(ctx.currentTime) || 0, RAMPA_S);
      aplicadoEn.push({ ctx, param, base: Number(param.value) });
    }
  }

  /** El motor ha movido lo que la ruleta aparta (otro género, otra mezcla) o ahora suena otro sitio (la radio). */
  function seguir() {
    const ahora = parametros();
    const cambiado = ahora.length !== aplicadoEn.length || ahora.some(({ param }) => {
      const puesto = aplicadoEn.find((uno) => uno.param === param);
      return !puesto || Math.abs(Number(param.value) - puesto.base) > CAMBIO_MINIMO;
    });
    if (cambiado) aplicar();
  }

  function vigilar() {
    if (nivel < 1 && !vigilante) vigilante = setInterval(seguir, SEGUIR_CADA_MS);
    else if (nivel === 1 && vigilante) { clearInterval(vigilante); vigilante = 0; }
  }

  function montarCartel() {
    const caja = document.createElement('div');
    caja.id = 'mandoMusicaBajada';
    caja.className = 'sm-flota-encima'; // visible también sobre la fachada «Ravero»
    caja.setAttribute('role', 'status');
    caja.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:99997;display:none;align-items:center;gap:12px;'
      + 'max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 8px 8px 14px;border-radius:10px;border:1px solid #f0b429;'
      + 'background:#1b1b22;color:#fff;font:14px/1.3 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.5)';
    const texto = document.createElement('span');
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.textContent = '↺ Música entera';
    boton.style.cssText = 'flex:none;min-height:36px;padding:0 12px;border:0;border-radius:7px;background:#f0b429;color:#1b1b22;font:600 14px system-ui,sans-serif;cursor:pointer';
    boton.addEventListener('click', () => poner(1));
    caja.append(texto, boton);
    document.body.append(caja);
    return { caja, texto };
  }

  function pintarCartel() {
    if (typeof document === 'undefined' || !document.body || (nivel === 1 && !cartel)) return;
    if (!cartel) cartel = montarCartel();
    const cuanto = nivel === 0 ? 'Música callada' : 'Música al ' + Math.round(nivel * 100) + ' %';
    cartel.texto.textContent = '🎵 ' + cuanto + ' desde el mando' + (quienLaMovio ? ' (' + quienLaMovio + ')' : '');
    cartel.caja.style.display = nivel < 1 ? 'flex' : 'none';
  }

  function cambiarNivel(nuevo) {
    nivel = Math.max(0, Math.min(1, nuevo));
    aplicar();
    vigilar();
    pintarCartel();
  }

  function poner(valor) { recibir({ nivel: valor }); }

  function contar() {
    const p = puente();
    if (p && typeof p.enviar === 'function') p.enviar({ v: 1, tipo: 'musica', nivel: Math.round(nivel * 100) / 100 });
  }

  function recibir(dato) {
    const pedido = Number(dato.nivel);
    if (Number.isFinite(pedido)) {
      quienLaMovio = typeof dato.de === 'string' ? dato.de.slice(0, 40) : '';
      cambiarNivel(pedido);
    }
    contar(); // sin nivel: un móvil que acaba de entrar pregunta dónde está
  }

  /** Se va alguien: si no queda NADIE, la música vuelve entera. */
  function soltar() {
    const p = puente();
    if (nivel === 1 || (p && typeof p.mandos === 'function' && p.mandos() > 0)) return;
    cambiarNivel(1);
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.musica = { recibir: recibir, soltar: soltar };
    p.musica = { nivel: () => nivel, poner: poner };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
