/**
 * MANDO MÓVIL — GRABAR LA SESIÓN (2026-10-02)
 * ============================================
 * «Que se guarde la sesión con todo lo del mando como ha sonado»: la canción y todo lo que se
 * tocó desde los móviles (pads, voces, grabaciones, plato, teclado, efectos), grabado de la
 * salida que se OYE —la del directo o la del reproductor de la radio, como guardar el momento—,
 * de principio a fin, para compartirlo.
 *
 * Se empieza y se termina desde el panel del ordenador o desde un móvil con permiso de
 * dirección (`sesion`, accion graba | para | estado). Al terminar la sesión:
 *   · queda en la carpeta de las grabaciones del mando (mando-pistas.js), así que se puede
 *     volver a lanzar desde el móvil o copiar desde el ordenador;
 *   · y el panel ofrece descargarla, para mandarla a quien sea.
 * Opus a 192 kbps: una hora son ~85 MB. Tope de HORAS_MAXIMAS por si se olvida encendida.
 * Ravero cuenta a los móviles si está grabando (`sesion` con grabando, segundos y la última).
 *
 * COMPARTIR (02-10): «🔗 Compartir» la sube al relé en la nube (src/sesiones.js del repo del
 * mando: R2 de Cloudflare) en trozos de 8 MiB y da un enlace que se escucha en cualquier sitio, con
 * el ordenador apagado. Caducan a los 30 días. Las compartidas se recuerdan en este navegador
 * (con su llave de borrado) y se cuentan a los móviles, que las abren y las oyen en el propio móvil.
 *
 * LA LISTA (03-10): mientras se graba, mando-sesion-lista.js apunta qué sonó (estilos y canciones
 * con su hora, sus secciones y quién tocó). Va con la sesión: se sube junto al audio al compartirla
 * y se ve en la página de escucha del relé (y desde el móvil, debajo de cada compartida).
 *
 * Si mientras se graba se cambia entre el directo y la radio, la sesión sigue con la salida
 * con la que empezó: para la otra, terminar y volver a empezar.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; encendido, no hay grabadora hasta que alguien pulsa grabar.
 */
(function () {
  'use strict';

  const BITS_POR_SEGUNDO = 192000;
  const TROZO_MS = 10000;          // la grabadora entrega lo grabado cada 10 s (si el navegador cae, se pierde poco)
  const HORAS_MAXIMAS = 4;
  const TIPOS_PREFERIDOS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm'];

  let grabacion = null; // { medio, destino, nodo, trozos, desde, tope }
  let ultima = null;    // { url, sonido, nombre, segundos, bytes, guardada, compartida }
  let subiendo = null;  // { parte, partes } mientras se comparte
  let avisoDeCompartir = '';
  const BYTES_POR_PARTE = 8 * 1024 * 1024;
  const CLAVE_DE_LAS_COMPARTIDAS = 'ravero.mando.sesionesCompartidas';
  const COMPARTIDAS_RECORDADAS = 40;
  let guardando = false;
  const alCambiar = new Set();

  function puente() {
    return window.MandoMovil;
  }

  /** La salida que se oye: la del reproductor de la radio si está puesta; si no, la del directo. */
  function salidaQueSeOye() {
    const deLaRadio = puente() && typeof puente().salidaDeLaRadio === 'function' ? puente().salidaDeLaRadio() : null;
    return deLaRadio || { ctx: window.audioCtx || null, nodo: window.masterOutputGain || null };
  }

  function segundosGrabados() {
    return grabacion ? Math.round((Date.now() - grabacion.desde) / 1000) : 0;
  }

  /** A los móviles (y al panel): si se graba, cuánto lleva y cuál fue la última. */
  function contar() {
    const p = puente();
    if (p && typeof p.enviar === 'function') {
      p.enviar({
        v: 1, tipo: 'sesion', grabando: Boolean(grabacion), segundos: segundosGrabados(), guardando: guardando,
        ultima: ultima ? { nombre: ultima.nombre, segundos: ultima.segundos, guardada: ultima.guardada, compartible: !ultima.compartida && Boolean(ultima.sonido) } : null,
        subiendo: subiendo ? Math.round((subiendo.parte / subiendo.partes) * 100) : null,
        // Las compartidas, sin su llave de borrado: el móvil solo las abre (las 10 últimas: el mensaje cabe en el relé).
        compartidas: compartidas().slice(0, 10).map((una) => ({ nombre: una.nombre, enlace: una.enlace, segundos: una.segundos, creada: una.creada })),
      });
    }
    for (const avisar of alCambiar) avisar();
  }

  /** Empieza a grabar lo que suena. Devuelve un motivo si no puede ('sin-grabadora', 'sin-audio'), o null. */
  function empezar() {
    if (grabacion) return null;
    if (typeof MediaRecorder === 'undefined') return 'sin-grabadora';
    const { ctx, nodo } = salidaQueSeOye();
    if (!ctx || !nodo || typeof ctx.createMediaStreamDestination !== 'function') return 'sin-audio';
    try {
      const destino = ctx.createMediaStreamDestination();
      nodo.connect(destino);
      const tipo = TIPOS_PREFERIDOS.find((candidato) => MediaRecorder.isTypeSupported(candidato)) || '';
      const medio = new MediaRecorder(destino.stream, tipo ? { mimeType: tipo, audioBitsPerSecond: BITS_POR_SEGUNDO } : { audioBitsPerSecond: BITS_POR_SEGUNDO });
      const esta = { medio: medio, destino: destino, nodo: nodo, trozos: [], desde: Date.now(), tope: null };
      medio.ondataavailable = (evento) => {
        if (evento.data && evento.data.size > 0) esta.trozos.push(evento.data);
      };
      medio.onstop = () => terminar(esta);
      medio.start(TROZO_MS);
      esta.tope = setTimeout(parar, HORAS_MAXIMAS * 3600 * 1000);
      grabacion = esta;
      if (puente().listaDeSesion) puente().listaDeSesion.empezar(); // qué suena y quién toca (03-10)
      contar();
      return null;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'empezar a grabar la sesión del mando');
      return 'sin-grabadora';
    }
  }

  function parar() {
    if (!grabacion) return;
    const esta = grabacion;
    grabacion = null;
    clearTimeout(esta.tope);
    esta.lista = puente().listaDeSesion ? puente().listaDeSesion.terminar() : null;
    try {
      esta.medio.stop(); // entrega el último trozo y llama a terminar
    } catch (e) {
      terminar(esta);
    }
    contar();
  }

  function nombreConFecha() {
    const ahora = new Date();
    const dos = (numero) => String(numero).padStart(2, '0');
    return 'Sesión ' + ahora.getFullYear() + '-' + dos(ahora.getMonth() + 1) + '-' + dos(ahora.getDate()) + ' ' + dos(ahora.getHours()) + 'h' + dos(ahora.getMinutes());
  }

  /** La sesión terminada: a la carpeta de grabaciones y lista para descargar. */
  async function terminar(esta) {
    try {
      esta.nodo.disconnect(esta.destino);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'soltar la grabadora de la sesión');
    }
    const sonido = new Blob(esta.trozos, { type: esta.medio.mimeType || 'audio/webm' });
    esta.trozos.length = 0;
    if (!sonido.size) return contar();
    const extension = /ogg/.test(sonido.type) ? 'ogg' : 'webm';
    const nombre = nombreConFecha();
    if (ultima) URL.revokeObjectURL(ultima.url);
    ultima = { url: URL.createObjectURL(sonido), sonido: sonido, nombre: nombre + '.' + extension, segundos: Math.round((Date.now() - esta.desde) / 1000), bytes: sonido.size, guardada: false, compartida: false, lista: esta.lista || null };
    const pistas = puente() && puente().pistas;
    if (pistas && typeof pistas.guardarArchivo === 'function') {
      guardando = true;
      contar();
      try {
        const guardada = await pistas.guardarArchivo(nombre, extension, new Uint8Array(await sonido.arrayBuffer()));
        if (guardada) Object.assign(ultima, { nombre: guardada, guardada: true });
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'guardar la sesión del mando');
      }
      guardando = false;
    }
    contar();
  }

  // --- COMPARTIR -----------------------------------------------------------------------
  function compartidas() {
    try {
      const guardadas = JSON.parse(localStorage.getItem(CLAVE_DE_LAS_COMPARTIDAS) || '[]');
      return Array.isArray(guardadas) ? guardadas : [];
    } catch (e) {
      return [];
    }
  }
  function guardarCompartidas(lista) {
    try {
      localStorage.setItem(CLAVE_DE_LAS_COMPARTIDAS, JSON.stringify(lista.slice(0, COMPARTIDAS_RECORDADAS)));
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'recordar las sesiones compartidas');
    }
  }

  async function pedir(sala, ruta, opciones) {
    const respuesta = await fetch(sala.base + '/sesiones/' + sala.sala + ruta, Object.assign({}, opciones, { headers: Object.assign({ Authorization: 'Bearer ' + sala.token }, opciones.headers || {}) }));
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(datos.error || ('HTTP ' + respuesta.status));
    return datos;
  }

  /** Sube la última sesión al relé en la nube y devuelve su enlace (o null, con el porqué en el panel). */
  async function compartir() {
    if (!ultima || !ultima.sonido || subiendo || ultima.compartida) return null;
    const sala = puente() && typeof puente().salaEnLaNube === 'function' ? puente().salaEnLaNube() : null;
    if (!sala) { avisoDeCompartir = 'Para compartir, enciende el mando en la nube (📱 Mando).'; contar(); return null; }
    const sonido = ultima.sonido;
    const partes = Math.max(1, Math.ceil(sonido.size / BYTES_POR_PARTE));
    subiendo = { parte: 0, partes: partes };
    avisoDeCompartir = '';
    contar();
    try {
      const nombre = ultima.nombre.replace(/\.(webm|ogg)$/i, '');
      const empezada = await pedir(sala, '/empezar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: nombre, segundos: ultima.segundos, tipo: String(sonido.type).split(';')[0] }) });
      const hechas = [];
      for (let n = 1; n <= partes; n += 1) {
        const trozo = sonido.slice((n - 1) * BYTES_POR_PARTE, n * BYTES_POR_PARTE);
        hechas.push(await pedir(sala, '/parte?id=' + empezada.id + '&subida=' + encodeURIComponent(empezada.subida) + '&n=' + n, { method: 'PUT', body: trozo }));
        subiendo.parte = n;
        contar();
      }
      const terminada = await pedir(sala, '/terminar?id=' + empezada.id + '&subida=' + encodeURIComponent(empezada.subida), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ partes: hechas, lista: ultima.lista || undefined }) }); // la lista de lo que sonó va al lado (un relé de antes la ignora)
      ultima.compartida = true;
      guardarCompartidas([{ id: terminada.id, enlace: terminada.enlace, llave: terminada.llave, nombre: nombre, segundos: ultima.segundos, creada: new Date().toISOString() }].concat(compartidas()));
      return terminada.enlace;
    } catch (e) {
      const motivo = String(e && e.message);
      avisoDeCompartir = motivo === 'tope-del-dia' ? 'Hoy ya se ha compartido mucho desde esta sala (2 GB): mañana se puede otra vez.'
        : motivo === 'sesion-demasiado-larga' ? 'La sesión es demasiado larga para compartirla (más de 300 MB).'
          : motivo === 'sin-almacen' ? 'El relé aún no tiene activadas las sesiones compartidas.'
            : 'No se pudo compartir (' + motivo + '). Prueba otra vez.';
      window.RedDeFallos?.avisar(e, 'compartir la sesión del mando');
      return null;
    } finally {
      subiendo = null;
      contar();
    }
  }

  /** Borra una compartida del relé (con su llave) y de la lista. */
  async function borrarCompartida(id) {
    const una = compartidas().find((otra) => otra.id === id);
    if (!una) return;
    try {
      const respuesta = await fetch(una.enlace + '?llave=' + encodeURIComponent(una.llave), { method: 'DELETE' });
      if (!respuesta.ok && respuesta.status !== 404 && respuesta.status !== 403) throw new Error('HTTP ' + respuesta.status);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'borrar una sesión compartida');
      return;
    }
    guardarCompartidas(compartidas().filter((otra) => otra.id !== id));
    contar();
  }

  function descargar() {
    if (!ultima) return;
    const enlace = document.createElement('a');
    enlace.href = ultima.url;
    enlace.download = ultima.nombre;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
  }

  function recibir(dato) {
    if (dato.accion === 'graba') {
      const motivo = empezar();
      if (motivo) puente().enviar({ v: 1, tipo: 'acuse', accion: 'sesion', aceptada: false, motivo: motivo });
    } else if (dato.accion === 'para') {
      parar();
    } else if (dato.accion === 'comparte') {
      compartir();
    } else {
      contar(); // 'estado': el móvil que acaba de entrar pregunta
    }
  }

  function reloj(segundos) {
    const horas = Math.floor(segundos / 3600);
    const minutos = String(Math.floor((segundos % 3600) / 60)).padStart(horas ? 2 : 1, '0');
    return (horas ? horas + ':' : '') + minutos + ':' + String(segundos % 60).padStart(2, '0');
  }

  /** Para el panel del ordenador: grabar, terminar y descargar la última. */
  function controles() {
    const caja = document.createElement('div');
    caja.style.cssText = 'display:flex;flex-direction:column;gap:6px;border-top:1px solid rgba(255,255,255,.14);padding-top:8px;margin-top:4px;font:12px/1.4 system-ui,sans-serif';
    const texto = document.createElement('div');
    texto.style.cssText = 'opacity:.85;word-break:break-word';
    const fila = document.createElement('div');
    fila.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
    const estilo = 'background:rgba(255,255,255,.08);color:#eee;border:1px solid rgba(255,255,255,.2);border-radius:6px;padding:5px 8px;font:12px system-ui,sans-serif;cursor:pointer';
    const botonDeGrabar = document.createElement('button');
    botonDeGrabar.type = 'button';
    botonDeGrabar.style.cssText = estilo;
    const botonDeDescargar = document.createElement('button');
    botonDeDescargar.type = 'button';
    botonDeDescargar.style.cssText = estilo;
    botonDeDescargar.textContent = '⬇ Descargar la sesión';
    botonDeGrabar.addEventListener('click', () => {
      if (grabacion) parar();
      else {
        const motivo = empezar();
        if (motivo) texto.textContent = motivo === 'sin-audio' ? '🎙 Dale al play primero: aún no hay audio que grabar.' : '🎙 Este navegador no deja grabar el audio.';
      }
    });
    botonDeDescargar.addEventListener('click', descargar);
    const botonDeCompartir = document.createElement('button');
    botonDeCompartir.type = 'button';
    botonDeCompartir.style.cssText = estilo;
    botonDeCompartir.textContent = '🔗 Compartir la sesión';
    botonDeCompartir.title = 'La sube a la nube: un enlace que se escucha en cualquier sitio, con el ordenador apagado (30 días)';
    botonDeCompartir.addEventListener('click', compartir);
    const enlaceNuevo = document.createElement('div');
    enlaceNuevo.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px';
    const lista = document.createElement('div');
    lista.style.cssText = 'display:flex;flex-direction:column;gap:4px';
    let enlacePintado = null;
    function pintarCompartidas() {
      const todas = compartidas();
      // La recién compartida, con su QR para abrirla en un móvil al momento.
      const nueva = ultima && ultima.compartida ? todas[0] : null;
      if (nueva && nueva.enlace !== enlacePintado) {
        enlacePintado = nueva.enlace;
        enlaceNuevo.replaceChildren();
        const caja = document.createElement('div');
        if (typeof window.qrcode === 'function') {
          const codigo = window.qrcode(0, 'M');
          codigo.addData(nueva.enlace);
          codigo.make();
          caja.innerHTML = codigo.createSvgTag({ cellSize: 3, margin: 2, scalable: true });
          caja.style.cssText = 'width:140px;background:#fff;border-radius:6px';
        }
        const enlace = document.createElement('a');
        enlace.href = nueva.enlace;
        enlace.target = '_blank';
        enlace.rel = 'noopener';
        enlace.textContent = nueva.enlace;
        enlace.style.cssText = 'color:#8ab4ff;word-break:break-all;font-size:11px';
        const copiar = document.createElement('button');
        copiar.type = 'button';
        copiar.style.cssText = estilo;
        copiar.textContent = '📋 Copiar el enlace';
        copiar.addEventListener('click', () => { if (navigator.clipboard) navigator.clipboard.writeText(nueva.enlace).then(() => { copiar.textContent = '✓ Copiado'; }, () => {}); });
        enlaceNuevo.append(caja, enlace, copiar);
      }
      if (!nueva) { enlaceNuevo.replaceChildren(); enlacePintado = null; }
      lista.replaceChildren();
      if (!todas.length) return;
      const titulo = document.createElement('div');
      titulo.style.cssText = 'opacity:.85;margin-top:4px';
      titulo.textContent = '🔗 Compartidas (caducan a los 30 días):';
      lista.append(titulo);
      for (const una of todas.slice(0, 12)) {
        const fila = document.createElement('div');
        fila.style.cssText = 'display:flex;gap:6px;align-items:center';
        const abrir = document.createElement('a');
        abrir.href = una.enlace;
        abrir.target = '_blank';
        abrir.rel = 'noopener';
        abrir.textContent = '▶ ' + una.nombre + ' (' + reloj(una.segundos || 0) + ')';
        abrir.style.cssText = 'color:#8ab4ff;flex:1;word-break:break-word';
        const borrar = document.createElement('button');
        borrar.type = 'button';
        borrar.style.cssText = estilo + ';padding:2px 6px';
        borrar.textContent = '🗑';
        borrar.title = 'Borrarla de la nube (el enlace deja de funcionar)';
        borrar.setAttribute('aria-label', 'Borrar ' + una.nombre);
        borrar.addEventListener('click', () => {
          if (borrar.dataset.armado) borrarCompartida(una.id);
          else { borrar.dataset.armado = '1'; borrar.textContent = '¿Borrar?'; setTimeout(() => { delete borrar.dataset.armado; borrar.textContent = '🗑'; }, 3000); }
        });
        fila.append(abrir, borrar);
        lista.append(fila);
      }
    }
    let reloj1s = null;
    function pintar() {
      botonDeGrabar.textContent = grabacion ? '⏹ Terminar la sesión' : '⏺ Grabar la sesión';
      botonDeDescargar.style.display = ultima && !grabacion ? '' : 'none';
      botonDeCompartir.style.display = ultima && ultima.sonido && !ultima.compartida && !grabacion ? '' : 'none';
      botonDeCompartir.disabled = Boolean(subiendo);
      botonDeCompartir.textContent = subiendo ? '🔗 Subiendo… ' + Math.round((subiendo.parte / subiendo.partes) * 100) + ' %' : '🔗 Compartir la sesión';
      pintarCompartidas();
      if (grabacion) texto.textContent = '🔴 Grabando la sesión (canción y mando): ' + reloj(segundosGrabados());
      else if (guardando) texto.textContent = '🎙 Guardando la sesión…';
      else if (ultima) texto.textContent = '🎙 Última sesión: ' + ultima.nombre + ' (' + reloj(ultima.segundos) + ', ' + Math.round(ultima.bytes / 1048576) + ' MB)' + (ultima.guardada ? ', también en la carpeta de grabaciones.' : '.') + (ultima.lista && ultima.lista.tramos.length ? ' Con la lista de lo que sonó (' + ultima.lista.tramos.length + (ultima.lista.tramos.length === 1 ? ' estilo).' : ' tramos).') : '');
      else texto.textContent = '🎙 Graba todo lo que suena —la canción y lo que se toca desde los móviles— para compartirlo.';
      if (avisoDeCompartir && !grabacion) texto.textContent += ' ' + avisoDeCompartir;
      if (grabacion && !reloj1s) reloj1s = setInterval(pintar, 1000);
      if (!grabacion && reloj1s) { clearInterval(reloj1s); reloj1s = null; }
    }
    alCambiar.add(pintar);
    fila.append(botonDeGrabar, botonDeDescargar, botonDeCompartir);
    caja.append(texto, fila, enlaceNuevo, lista);
    pintar();
    return caja;
  }

  // Cuelga del MandoMovil que crea el puente: sin global nuevo. Si los móviles se van, la sesión
  // sigue grabando: es del ordenador, y se termina desde el panel (o desde otro móvil).
  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.sesion = { recibir: recibir, soltar: () => {} };
    p.sesion = { controles: controles, empezar: empezar, parar: parar, compartir: compartir, compartidas: compartidas, borrarCompartida: borrarCompartida, grabando: () => Boolean(grabacion), ultima: () => ultima };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
