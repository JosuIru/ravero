/**
 * EL APARATO QUE ENTRA ELIGE SU PAPEL (2026-10-22)
 * =================================================
 * Se abre con el QR «✨ Otro aparato» del panel del mando del máster:
 *   index.html?seguir=<wss://relé/sala/CÓDIGO>#t=<llave del anfitrión>&m=elige
 * Antes el máster tenía nueve enlaces (uno por papel y por aparato) y había que acertar cuál pasar.
 * Ahora pasa uno y aquí se pregunta: ¿qué hace este aparato? Al elegir, se reescribe el enlace con su
 * `&m=` (mando-seguidor.js y los módulos de cada papel lo leen al cargar) y se recarga; Imagen es otra
 * página (imagen.html, servida por el relé). `&de=elige` deja en el panel del seguidor un «↺ Otro
 * papel» para volver aquí sin pedir otro QR.
 *
 * Sin `&m=elige` este archivo no hace NADA. Sin global.
 */
(function () {
  'use strict';

  const direccion = new URLSearchParams(location.search).get('seguir');
  const fragmento = new URLSearchParams((location.hash || '').slice(1));
  if (!direccion || fragmento.get('m') !== 'elige') return;
  // El mismo relé que admite mando-seguidor.js: de aquí sale la dirección de Imagen.
  if (!/^(wss:\/\/[a-z0-9-]+\.mando-ravero-rele-nube\.workers\.dev|wss:\/\/rele\.raverostudio\.app|wss?:\/\/(127\.0\.0\.1|localhost|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?)\/sala\/[A-Za-z0-9]+$/.test(direccion)) {
    console.warn('[mando] ?seguir ignorado: relé no admitido');
    return;
  }

  const enElMovil = window.__NGM_REAL_MOBILE === true;
  // `modo` es el &m= de mando-seguidor.js (null = tocar pistas). `paraMovil`: lo que un móvil hace bien;
  // los demás piden un ordenador (componer entero, tomar el relevo de la sala, grabar en archivos).
  const PAPELES = [
    { modo: null, icono: '🔊', nombre: 'Tocar pistas', detalle: 'Batería, bajo… a la vez que el máster', paraMovil: true },
    { modo: 'envolvente', icono: '🎧', nombre: 'Altavoz envolvente', detalle: 'Un altavoz más, en otro rincón de la sala', paraMovil: true },
    { modo: 'imagen', icono: '🎬', nombre: 'Pantalla de Imagen', detalle: 'Vídeo y luz al compás de la música', paraMovil: true },
    { modo: 'compone', icono: '🎼', nombre: 'Componer a la vez', detalle: 'Tu estilo, con su tempo y sus acordes', paraMovil: false },
    { modo: 'reserva', icono: '🛟', nombre: 'Ordenador de reserva', detalle: 'Sigue en silencio y suena si el máster se cae', paraMovil: false },
    { modo: 'graba', icono: '🎙', nombre: 'Grabar las pistas', detalle: 'Cada grupo en su archivo, alineados', paraMovil: false },
  ];

  function enlaceDelPapel(papel) {
    const llave = fragmento.get('t') || '';
    if (papel.modo === 'imagen') {
      const corte = direccion.lastIndexOf('/sala/');
      const web = direccion.slice(0, corte).replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
      return web + '/imagen.html#s=' + direccion.slice(corte + 6) + '&t=' + llave;
    }
    const nuevo = new URLSearchParams();
    nuevo.set('t', llave);
    if (papel.modo) nuevo.set('m', papel.modo);
    nuevo.set('de', 'elige');
    return location.origin + location.pathname + location.search + '#' + nuevo.toString();
  }

  function elegir(papel) {
    const destino = enlaceDelPapel(papel);
    // Mismo documento con otro fragmento: cambiar el hash no recarga, y cada papel se monta al cargar.
    location.replace(destino);
    if (papel.modo !== 'imagen') location.reload();
  }

  function montar() {
    const fondo = document.createElement('div');
    fondo.id = 'raveroEligePapel';
    fondo.className = 'sm-flota-encima'; // el modo simple esconde lo demás que cuelga del body
    fondo.style.cssText = 'position:fixed;inset:0;z-index:100001;background:#071419;color:#e9fff7;overflow-y:auto;' +
      "font:14px/1.45 'Space Grotesk',system-ui,sans-serif;display:flex;justify-content:center;padding:24px 16px;box-sizing:border-box";
    const caja = document.createElement('div');
    caja.style.cssText = 'width:min(440px,100%);display:flex;flex-direction:column;gap:10px';
    const titulo = document.createElement('h1');
    titulo.textContent = '¿Qué hace este aparato?';
    titulo.style.cssText = "font:800 24px/1.15 'Syne',sans-serif;margin:8px 0 0";
    const ayuda = document.createElement('p');
    ayuda.textContent = 'Se une al Ravero que te ha pasado el QR. Elige su papel; luego se puede cambiar.';
    ayuda.style.cssText = 'margin:0 0 6px;color:#9db8b2';
    caja.append(titulo, ayuda);
    // En el móvil, primero lo que un móvil hace bien; lo de ordenador queda debajo, avisado.
    const ordenados = enElMovil ? PAPELES.filter((papel) => papel.paraMovil).concat(PAPELES.filter((papel) => !papel.paraMovil)) : PAPELES;
    for (const papel of ordenados) {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.style.cssText = 'display:grid;grid-template-columns:36px 1fr;column-gap:12px;align-items:center;text-align:left;' +
        'padding:12px 14px;border-radius:14px;border:1px solid rgba(154,255,228,.22);background:#0c252e;color:inherit;font:inherit;cursor:pointer';
      const icono = document.createElement('span');
      icono.textContent = papel.icono;
      icono.style.cssText = 'grid-row:span 2;font-size:24px;text-align:center';
      const nombre = document.createElement('b');
      nombre.textContent = papel.nombre;
      const detalle = document.createElement('small');
      detalle.textContent = papel.detalle + (enElMovil && !papel.paraMovil ? ' · mejor en un ordenador' : '');
      detalle.style.cssText = 'color:#9db8b2;font-size:12.5px';
      boton.append(icono, nombre, detalle);
      boton.addEventListener('click', () => elegir(papel));
      caja.append(boton);
    }
    fondo.append(caja);
    document.body.append(fondo);
  }

  if (document.body) montar();
  else document.addEventListener('DOMContentLoaded', montar);
})();
