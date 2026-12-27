/**
 * MANDO MÓVIL — REACCIONES (2026-10-03)
 * =======================================
 * Cualquier móvil, también un invitado (no piden permiso), manda 🔥 👏 🙌 💃 ❤️ desde su barrita
 * (`{tipo:"reaccion", emoji}`). Ravero:
 *   · las enseña FLOTANDO en su pantalla, subiendo desde abajo a la derecha, con el apodo debajo;
 *   · y las REPARTE a todos los móviles (`{tipo:"reaccion", lista:[{emoji, de}]}`), juntas en un
 *     paquete cada CADA_REPARTO_MS: con veinte móviles aplaudiendo es un mensaje, no veinte.
 *
 * Con freno: una cada ESPERA_POR_MOVIL_MS por móvil (lo que llegue antes se tira).
 *
 * BARATO A PROPÓSITO (el motor de audio va primero, como mando-actividad.js): cada reacción es UN
 * elemento con una animación de CSS (transform y opacidad, que no repintan la página) que se borra
 * sola al acabar; como mucho FLOTANDO_A_LA_VEZ en pantalla (las demás se reparten, pero no se
 * pintan). Con la pestaña de Ravero oculta no se pinta nada. Ni fotogramas ni temporizadores fijos.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este archivo
 * no hace NADA; la capa y su estilo no existen hasta la primera reacción.
 */
(function () {
  'use strict';

  const EMOJIS = ['🔥', '👏', '🙌', '💃', '❤️'];
  const ESPERA_POR_MOVIL_MS = 700;
  const CADA_REPARTO_MS = 300;
  const POR_PAQUETE = 20;
  const FLOTANDO_A_LA_VEZ = 14;
  const VIDA_MS = 2800;
  const APODO_MAXIMO = 24;

  const ultimaDeCadaMovil = new Map(); // quién → cuándo (ms) mandó la última que valió
  let pendientes = [];
  let reparto = 0;
  let capa = null;
  let flotando = 0;

  function puente() {
    return window.MandoMovil;
  }

  function montarCapa() {
    if (capa || !document.body) return capa;
    const estilo = document.createElement('style');
    estilo.textContent =
      '@keyframes ravero-reaccion-sube{0%{transform:translate(0,20px) scale(.6);opacity:0}' +
      '12%{opacity:1}100%{transform:translate(var(--deriva,0px),-46vh) scale(1.15);opacity:0}}' +
      '#mandoReacciones span{position:absolute;bottom:0;display:flex;flex-direction:column;align-items:center;' +
      'font-size:46px;line-height:1;animation:ravero-reaccion-sube ' + VIDA_MS + 'ms ease-out forwards;will-change:transform,opacity}' +
      '#mandoReacciones small{font:12px/1.2 system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;margin-top:2px}';
    document.head.append(estilo);
    capa = document.createElement('div');
    capa.id = 'mandoReacciones';
    capa.className = 'sm-flota-encima'; // visible también sobre la fachada «Ravero»
    capa.setAttribute('aria-hidden', 'true');
    capa.style.cssText = 'position:fixed;right:0;bottom:0;width:min(360px,40vw);height:70vh;pointer-events:none;overflow:hidden;z-index:99996';
    document.body.append(capa);
    return capa;
  }

  function flotar(emoji, apodo) {
    if (document.hidden || flotando >= FLOTANDO_A_LA_VEZ || !montarCapa()) return;
    const una = document.createElement('span');
    una.textContent = emoji;
    if (apodo) {
      const quien = document.createElement('small');
      quien.textContent = apodo;
      una.append(quien);
    }
    una.style.left = Math.round(10 + Math.random() * 70) + '%';
    una.style.setProperty('--deriva', Math.round((Math.random() - 0.5) * 90) + 'px');
    flotando += 1;
    let quitada = false;
    const quitar = () => {
      if (quitada) return;
      quitada = true;
      flotando -= 1;
      una.remove();
    };
    una.addEventListener('animationend', quitar, { once: true });
    setTimeout(quitar, VIDA_MS + 400); // por si la animación no llega a acabar (la pestaña se oculta)
    capa.append(una);
  }

  function repartir() {
    reparto = 0;
    if (!pendientes.length) return;
    const p = puente();
    if (p && typeof p.enviar === 'function') p.enviar({ v: 1, tipo: 'reaccion', lista: pendientes });
    pendientes = [];
  }

  function recibir(dato) {
    const emoji = EMOJIS.indexOf(dato.emoji) >= 0 ? dato.emoji : null;
    if (!emoji) return;
    const apodo = typeof dato.de === 'string' && dato.de.trim() ? dato.de.trim().slice(0, APODO_MAXIMO) : null;
    // El número que pone la sala; con un relé de antes, el apodo.
    const quien = dato.origen && typeof dato.origen.id === 'string' ? dato.origen.id : 'apodo:' + (apodo || '');
    const ahora = Date.now();
    if (ahora - (ultimaDeCadaMovil.get(quien) || 0) < ESPERA_POR_MOVIL_MS) return;
    ultimaDeCadaMovil.set(quien, ahora);
    if (ultimaDeCadaMovil.size > 64) ultimaDeCadaMovil.delete(ultimaDeCadaMovil.keys().next().value);
    pendientes.push(apodo ? { emoji: emoji, de: apodo } : { emoji: emoji });
    if (pendientes.length > POR_PAQUETE) pendientes.shift();
    if (!reparto) reparto = setTimeout(repartir, CADA_REPARTO_MS);
    if (puente() && puente().duelo) puente().duelo.alReaccion(); // en un duelo, un aplauso para quien suena (mando-duelo.js)
    flotar(emoji, apodo); // lo último: si no se puede pintar, a los móviles les llega igual
  }

  function envolver(funcion) {
    return (dato) => {
      try {
        funcion(dato);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'una reacción del mando'); // una reacción no tumba el mando
      }
    };
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.reaccion = { recibir: envolver(recibir), soltar: () => {} };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
