/**
 * FRASES ROBADAS EN RED (2026-10-21): dos pantallas, cada una con su copia de la canción, que se
 * pasan FRASES por el relé del mando (mando-ravero/rele-nube). No hay reloj común ni audio por la
 * red: cada frase viaja como notas con su desfase en pasos dentro del turno, y el otro aparato la
 * toca en su propio compás siguiente. La latencia solo se nota como espera, nunca como desafine.
 *
 * El relé ya existe y no se toca: una SALA es `wss://…/sala/<código>` y el primer mensaje decide
 * el rol. El anfitrión entra como `ravero` (con su llave, que reclama la sala, y la llave de
 * invitados que reparte); el invitado entra como `pantalla` con la llave de invitados. El relé
 * reenvía lo del anfitrión a las pantallas y lo de las pantallas al anfitrión (firmado con `origen`).
 *
 *   FrasesRed.invitar({ nombre })  → { enlace, codigo }  (abre la sala y devuelve el enlace para el otro)
 *   FrasesRed.unirse(codigo, llave, { nombre })          (el invitado, desde ?sala=…&t=…)
 *   FrasesRed.enviar(objeto)   ·   FrasesRed.alMensaje(fn)   ·   FrasesRed.estado()
 *
 * El relé: el de la nube por defecto; `?rele=ws://192.168.1.20:8787` para el de casa (`npm run casa`
 * en mando-ravero/rele-nube). Solo se admiten el propio y los de la red local (auditoría 10-16 §4).
 */
(function () {
  'use strict';
  const RELE_POR_DEFECTO = 'wss://mando-ravero.mando-ravero-rele-nube.workers.dev';
  const RELE_ADMITIDO = /^(wss:\/\/[a-z0-9-]+\.mando-ravero-rele-nube\.workers\.dev|wss?:\/\/(127\.0\.0\.1|localhost|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?)(\/|$)/;
  const FORMATO_CLAVE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
  const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // base32 de Crockford, la misma que el relé exige
  const SEGUNDOS_ENTRE_PINGS = 25, SEGUNDOS_ANTES_DE_REINTENTAR = 3;

  let socket = null, rol = null, sala = null, llave = null, nombre = 'Alguien';
  let conectado = false, rivalPresente = false, reintentos = 0, cerradoAProposito = false;
  let temporizadorDePing = 0, temporizadorDeReintento = 0;
  const oyentes = new Set();

  function clave() {
    const bytes = new Uint8Array(26);
    crypto.getRandomValues(bytes);
    return [...bytes].map((byte) => ALFABETO[byte % 32]).join('');
  }
  function direccionDelRele() {
    const pedido = new URLSearchParams(location.search).get('rele');
    return pedido && RELE_ADMITIDO.test(pedido) ? pedido.replace(/\/$/, '') : RELE_POR_DEFECTO;
  }
  function avisar(mensaje) { for (const oyente of oyentes) { try { oyente(mensaje); } catch (_error) { /* un oyente roto no tumba la red */ } } }

  function conectar(saludo) {
    cerradoAProposito = false;
    try { socket = new WebSocket(`${direccionDelRele()}/sala/${sala}`); } catch (error) { avisar({ tipo: 'red', estado: 'error', detalle: String(error) }); return; }
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify(saludo));
      conectado = true; reintentos = 0;
      clearInterval(temporizadorDePing);
      temporizadorDePing = setInterval(() => { if (socket && socket.readyState === WebSocket.OPEN) socket.send('ping'); }, SEGUNDOS_ENTRE_PINGS * 1000);
      avisar({ tipo: 'red', estado: 'conectado', rol });
    });
    socket.addEventListener('message', (evento) => {
      if (typeof evento.data !== 'string' || evento.data === 'pong') return;
      let dato;
      try { dato = JSON.parse(evento.data); } catch (_error) { return; }
      if (!dato || typeof dato !== 'object') return;
      if (dato.tipo === 'presencia') { rivalPresente = (dato.pantallas || 0) > 0; avisar({ tipo: 'red', estado: rivalPresente ? 'rival' : 'solo' }); return; }
      if (dato.tipo === 'bienvenida') return;
      avisar(dato);
    });
    socket.addEventListener('close', (evento) => {
      conectado = false; clearInterval(temporizadorDePing);
      // 4001 = rechazo del relé (llave o sala): no tiene sentido insistir.
      if (cerradoAProposito || evento.code === 4001 || reintentos >= 10) { avisar({ tipo: 'red', estado: evento.code === 4001 ? 'rechazado' : 'cerrado', motivo: evento.reason || '' }); return; }
      reintentos += 1;
      avisar({ tipo: 'red', estado: 'reconectando' });
      temporizadorDeReintento = setTimeout(() => conectar(saludo), SEGUNDOS_ANTES_DE_REINTENTAR * 1000);
    });
    socket.addEventListener('error', () => { /* el close que sigue lo cuenta */ });
  }

  window.FrasesRed = Object.freeze({
    // El anfitrión abre una sala nueva y devuelve el enlace que el otro debe abrir.
    invitar(opciones = {}) {
      nombre = opciones.nombre || nombre;
      sala = clave(); llave = clave();
      const llaveDeInvitados = clave();
      rol = 'anfitrion';
      conectar({ v: 1, tipo: 'hola', cliente: 'ravero', nombre: `Frases robadas · ${nombre}`, token: llave, tokenInvitados: llaveDeInvitados });
      const enlace = new URL(location.href);
      enlace.search = '';
      enlace.searchParams.set('sala', sala); enlace.searchParams.set('t', llaveDeInvitados);
      const rele = new URLSearchParams(location.search).get('rele');
      if (rele && RELE_ADMITIDO.test(rele)) enlace.searchParams.set('rele', rele);
      return { enlace: enlace.href, codigo: sala };
    },
    // El invitado entra con el código y la llave de invitados del enlace.
    unirse(codigo, llaveDeInvitados, opciones = {}) {
      if (!FORMATO_CLAVE.test(codigo || '') || !FORMATO_CLAVE.test(llaveDeInvitados || '')) return false;
      nombre = opciones.nombre || nombre;
      sala = codigo; llave = llaveDeInvitados; rol = 'invitado';
      conectar({ v: 1, tipo: 'hola', cliente: 'pantalla', nombre: `Frases robadas · ${nombre}`, token: llave });
      return true;
    },
    // Lo que viene en el enlace, si es una invitación.
    invitacionDeLaDireccion() {
      const parametros = new URLSearchParams(location.search);
      const codigo = parametros.get('sala'), llaveDeInvitados = parametros.get('t');
      return FORMATO_CLAVE.test(codigo || '') && FORMATO_CLAVE.test(llaveDeInvitados || '') ? { codigo, llave: llaveDeInvitados } : null;
    },
    enviar(objeto) {
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify({ v: 1, ...objeto }));
      return true;
    },
    alMensaje(oyente) { oyentes.add(oyente); return () => oyentes.delete(oyente); },
    cerrar() { cerradoAProposito = true; clearTimeout(temporizadorDeReintento); clearInterval(temporizadorDePing); if (socket) socket.close(); socket = null; rol = null; conectado = false; rivalPresente = false; },
    estado: () => ({ rol, conectado, rivalPresente, sala, rele: direccionDelRele() }),
  });
})();
