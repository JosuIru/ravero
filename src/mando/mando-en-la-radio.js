/**
 * EL MANDO EN LA RADIO, EN EL MISMO MÓVIL (2026-11-13)
 * ====================================================
 * El usuario: «el mando podría servir también para la radio del móvil… desde el mismo». La radio suena en este
 * móvil y el mando se abre ENCIMA, en esta misma página: en otra pestaña el móvil congelaría la radio (las
 * pestañas de fondo no tienen audio ni temporizadores fiables). Es el mando de siempre (la web del relé, en un
 * iframe) conectado a la sala de este Ravero como 👑 máster; lo que toca suena por la radio a su compás
 * (MandoMovil.dondeSuena, mando-puente.js). Arriba, una barra para volver a la radio; al cerrarlo no se
 * desconecta, solo se esconde, y al abrirlo otra vez está como se dejó.
 *
 * El botón lo pone el panel de la radio (radio-panel-ui.js) con `MandoEnLaRadio.boton()`. Sin relé en la nube
 * configurado (MandoNube no existe) no hay botón: no se ofrece lo que no funciona.
 */
(function () {
  'use strict';

  let capa = null;

  function crearCapa() {
    // Un <dialog> modal: el panel de la radio ya usa el z-index máximo, y solo la capa superior del navegador
    // queda por encima. La radio sigue sonando debajo, inerte mientras el mando está abierto.
    const caja = document.createElement('dialog');
    caja.id = 'mandoEnLaRadio';
    caja.setAttribute('aria-label', 'Mando');
    caja.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;'
      + 'flex-direction:column;background:#07131a;color:inherit';
    // Atrás o Esc lo cierran como la barra: se esconde, no se desconecta.
    caja.addEventListener('cancel', (evento) => { evento.preventDefault(); cerrar(); });
    const barra = document.createElement('button');
    barra.type = 'button';
    barra.textContent = '📻 Volver a la radio';
    // El margen de la barra de estado solo en el navegador (iPhone a pantalla completa): dentro de la app del mando
    // la vista web también lo dice, pero la app ya lo reserva por fuera y salía un hueco doble (13-11).
    const margenDeArriba = 'ReactNativeWebView' in window ? '10px' : 'max(10px, env(safe-area-inset-top))';
    barra.style.cssText = 'flex:0 0 auto;min-height:44px;padding:10px 16px;padding-top:' + margenDeArriba + ';'
      + 'border:0;border-bottom:1px solid #1e4a44;background:#0c2128;color:#b9e0d4;font:600 15px system-ui,sans-serif;text-align:left;cursor:pointer';
    barra.addEventListener('click', cerrar);
    const marco = document.createElement('iframe');
    marco.title = 'Mando';
    // Los sensores (mover con el móvil), el micro (voces, pads grabados) y la cámara del mando, también aquí dentro.
    // web-share y clipboard-write (24-12): «Invitar a tocar» comparte o copia el enlace desde dentro del marco.
    marco.allow = 'accelerometer; gyroscope; magnetometer; microphone; camera; autoplay; screen-wake-lock; web-share; clipboard-write';
    marco.style.cssText = 'flex:1 1 auto;width:100%;border:0;background:#07131a';
    caja.append(barra, marco);
    document.body.append(caja);
    return { caja, marco };
  }

  function abrir() {
    if (!window.MandoNube) return;
    if (!capa) capa = crearCapa();
    window.MandoNube.conElEnlaceDeEsteMovil(cargarElMando);
    if (!capa.caja.open) capa.caja.showModal();
    capa.caja.style.display = 'flex';
  }

  /** Solo si el enlace ha cambiado (código nuevo, otra vía): si no, el mando sigue como se dejó. */
  function cargarElMando(enlace) {
    if (capa.enlace === enlace) return;
    capa.enlace = enlace;
    // Un marco nuevo: cambiando solo lo de detrás de la almohadilla, la página no se recarga.
    const marco = capa.marco.cloneNode(false);
    // `en=radio`: el mando sabe que va dentro de la radio y enseña lo que ahí funciona.
    marco.src = enlace + '&en=radio';
    capa.marco.replaceWith(marco);
    capa.marco = marco;
  }

  function cerrar() {
    if (!capa) return;
    capa.caja.style.display = '';
    if (capa.caja.open) capa.caja.close();
  }

  /** El botón para el panel de la radio: «🎛 Toca encima con el mando». */
  function boton() {
    const elBoton = document.createElement('button');
    elBoton.type = 'button';
    elBoton.textContent = '🎛 Toca encima con el mando';
    elBoton.title = 'Abre el mando en este móvil: guitarra, bajo, violín, teclado… a tiempo con la radio';
    elBoton.style.cssText = 'display:block;width:100%;min-height:48px;margin-bottom:10px;border-radius:12px;background:#0c2128;'
      + 'color:#b9e0d4;border:1px solid #1e4a44;cursor:pointer;font-size:15px;font-weight:600';
    elBoton.addEventListener('click', abrir);
    if (!window.MandoNube) elBoton.hidden = true;
    return elBoton;
  }

  // El mando de dentro pide volver a la radio (su botón «📻 Radio»): solo se le hace caso al iframe nuestro.
  window.addEventListener('message', (evento) => {
    if (!capa || evento.source !== capa.marco.contentWindow || !evento.data) return;
    // Lo que toca viene por este puerto, sin salir a la red (mando-directo.js). Solo a la página del mando de casa.
    if (evento.data.tipo === 'mando-por-dentro' && evento.ports[0] && window.MandoDirecto && window.MandoDirecto.casa().startsWith(evento.origin + '/')) {
      window.MandoDirecto.entrarPorDentro(evento.ports[0]);
      return;
    }
    if (evento.data.tipo === 'mando-volver-a-la-radio') cerrar();
  });

  window.MandoEnLaRadio = { boton, abrir, cerrar, abierto: () => Boolean(capa && capa.caja.open) };
})();
