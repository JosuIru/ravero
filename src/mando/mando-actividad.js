/**
 * MANDO MÓVIL — lo que hace el mando, visto en el ESCRITORIO (2026-09-29)
 * =========================================================================
 * «Hay que enseñar en el ordenador lo que hace el mando, para que el usuario sepa que sus órdenes
 * llegan.» Encima del botón «📱 Mando» sale una columna de avisos cortos que se desvanecen solos:
 *
 *   📱 Móvil conectado            · 🔥 Drop ✓        · ⏳ Energía: al próximo compás
 *   🎚 Filtro −40 %  (en vivo)    · 🪵 Txalaparta ×12 · 🎛 Airhorn (redoble)
 *   💿 Plato: rascando la canción · 🔊 Volumen 80 %   · 🎵 Estilo: techno
 *
 * Con varios móviles (modo invitados), cada aviso lleva el apodo de quien lo hizo.
 *
 * Lo continuo (ruletas, golpes, teclas, el plato) no llena la pantalla: cada cosa tiene SU aviso,
 * que se actualiza en su sitio y se apaga cuando deja de llegar. Las acciones discretas enseñan
 * lo que contestó Ravero (el mismo acuse que ve el móvil).
 *
 * BARATO A PROPÓSITO (el motor de audio va primero): un mensaje solo apunta el texto en un mapa;
 * el DOM se toca como mucho una vez por fotograma y solo en los avisos que cambiaron (una ruleta
 * a 30 mensajes por segundo es UN repintado por fotograma). Con la pestaña de Ravero oculta no
 * hay fotogramas y no se pinta nada. Las caducidades comparten UN temporizador.
 *
 * El puente (mando-puente.js) solo avisa: `actividad.entra(dato)` por cada mensaje del móvil y
 * `actividad.sale(mensaje)` por cada respuesta. Aquí no se decide nada del mando.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA, y la columna no existe hasta el primer aviso.
 * = false la apaga.
 */
(function () {
  'use strict';

  const VIDA_MS = 2600;           // lo que dura un aviso sin novedades
  const VIDA_DE_ESPERA_MS = 3600; // un «espera» o un fallo se lee con más calma
  const AVISOS_MAXIMOS = 5;

  // Por qué Ravero no ha montado el plato: cada motivo con su remedio (30-09: los cuatro decían
  // «este navegador no puede», y tres no eran cosa del navegador).
  const POR_QUE_NO_HAY_PLATO = {
    'sin-audio': '💿 Plato: dale al play en Ravero',
    'sin-voz': '💿 Plato: esa voz aún está vacía, grábala desde el móvil',
    'sin-https': '💿 Plato: abre Ravero por https o en localhost (por IP el navegador no lo deja)',
    'sin-worklet': '💿 Este navegador no puede con el plato',
  };
  const ACCIONES = {
    drop: '🔥 Drop',
    energia: '⚡ Energía',
    sorprende: '🎲 Sorpréndeme',
    siguiente: '⏭ Siguiente',
    variacion: '🔀 Variación',
    break: '🌫 Break',
    cancion: '🎶 Canción nueva',
    play: '⏯ Play / pausa',
    panic: '🛑 Pánico',
    tapestop: '📼 Tape stop',
    repetir: '🔁 Repetir',
    momento: '📼 Guardar el momento',
    backspin: '🔄 Backspin',
  };
  const RULETAS = {
    energia: '⚡ Energía (ruleta)',
    filtro: '🎚 Filtro',
    envios: '🌌 Espacio',
    aire: '🌬 Aire',
    reverb: '⛪ Reverb',
    delay: '🔁 Eco',
    resonancia: '〰 Resonancia',
    picado: '✂ Picado',
    bombeo: '💓 Bombeo',
    jet: '✈ Jet',
    lofi: '📻 Lo-fi',
    bateria: '🥁 Batería',
    bajo: '🎸 Bajo',
    melodia: '🎹 Melodía',
  };
  const PADS = {
    baby: 'Scratch',
    chirp: 'Chirp',
    scribble: 'Scribble',
    tapestop: 'Tape stop',
    backspin: 'Backspin',
    reverseCrash: 'Reverse',
    airhorn: 'Airhorn',
    sirena: 'Sirena',
    sirenaGuerra: 'Sirena de guerra',
    bocinaTurno: 'Bocina de turno',
    klaxon: 'Klaxon',
    pasoANivel: 'Paso a nivel',
    campanaDifuntos: 'Campana de difuntos',
    zap: 'Zap',
    impacto: 'Impacto',
    voz: 'Voz 1',
    voz2: 'Voz 2',
    voz3: 'Voz 3',
    voz4: 'Voz 4',
  };
  const TABLAS = ['grave', '2', '3', 'aguda'];

  let columna = null;
  // clave → { texto, tono, caduca, cuenta, elemento, pintado }. Los mensajes solo tocan esto; el
  // DOM se toca en `pintar`, como mucho una vez por fotograma y solo si algo cambió.
  const avisos = new Map();
  let fotogramaPedido = false;
  let temporizador = 0;
  let volumenPedidoMs = -Infinity;

  function montarColumna() {
    if (columna || !document.body) return columna;
    columna = document.createElement('div');
    columna.id = 'mandoActividad';
    columna.className = 'sm-flota-encima'; // visible también sobre la fachada «Ravero»
    columna.setAttribute('role', 'status');
    columna.setAttribute('aria-live', 'polite');
    columna.style.cssText =
      'position:fixed;right:10px;bottom:46px;z-index:99997;display:flex;flex-direction:column;' +
      'align-items:flex-end;gap:6px;pointer-events:none;font:13px/1.3 system-ui,sans-serif';
    document.body.append(columna);
    return columna;
  }

  function ahora() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  /**
   * Pone (o actualiza) el aviso `clave`. `tono`: 'bien' (verde), 'espera' (ámbar), 'fallo'
   * (rosa) o nada (neutro). Barato: no toca el DOM.
   */
  function avisar(clave, texto, tono, vidaMs) {
    let aviso = avisos.get(clave);
    if (!aviso) {
      aviso = { texto: '', tono: null, caduca: 0, cuenta: 0, elemento: null, pintado: '' };
      avisos.set(clave, aviso);
      while (avisos.size > AVISOS_MAXIMOS) quitar(avisos.keys().next().value);
    }
    aviso.texto = texto;
    aviso.tono = tono || null;
    aviso.caduca = ahora() + (vidaMs || VIDA_MS);
    pedirPintado();
    return aviso;
  }

  function pedirPintado() {
    if (fotogramaPedido) return;
    fotogramaPedido = true;
    // Con la pestaña de Ravero oculta el navegador no da fotogramas: no se pinta para nadie.
    window.requestAnimationFrame(pintar);
  }

  function colorDelTono(tono) {
    return tono === 'bien' ? '#5dffc9' : tono === 'espera' ? '#ffc46b' : tono === 'fallo' ? '#ff5fa8' : 'rgba(255,255,255,.35)';
  }

  function pintar() {
    fotogramaPedido = false;
    if (!montarColumna()) return;
    const instante = ahora();
    let proximaCaducidad = Infinity;
    for (const [clave, aviso] of avisos) {
      if (aviso.caduca <= instante) {
        quitar(clave);
        continue;
      }
      proximaCaducidad = Math.min(proximaCaducidad, aviso.caduca);
      if (!aviso.elemento) {
        aviso.elemento = document.createElement('div');
        aviso.elemento.style.cssText =
          'background:rgba(20,20,26,.92);color:#eee;border:1px solid rgba(255,255,255,.16);' +
          'border-left-width:3px;border-radius:8px;padding:5px 10px;max-width:280px;' +
          'box-shadow:0 4px 14px rgba(0,0,0,.35);transition:opacity .35s;opacity:1';
        columna.append(aviso.elemento);
      }
      const pintura = aviso.texto + '|' + aviso.tono;
      if (aviso.pintado !== pintura) {
        aviso.elemento.textContent = aviso.texto;
        aviso.elemento.style.borderLeftColor = colorDelTono(aviso.tono);
        aviso.pintado = pintura;
      }
    }
    // UN temporizador para todos: el de la caducidad más próxima.
    clearTimeout(temporizador);
    if (proximaCaducidad !== Infinity) temporizador = setTimeout(pedirPintado, Math.max(50, proximaCaducidad - instante));
  }

  function quitar(clave) {
    const aviso = avisos.get(clave);
    if (!aviso) return;
    avisos.delete(clave);
    const elemento = aviso.elemento;
    if (!elemento) return;
    elemento.style.opacity = '0';
    setTimeout(() => elemento.remove(), 400);
  }

  /** Un aviso que cuenta cuántas veces ha llegado mientras sigue vivo (golpes, teclas, pads). */
  function contar(clave, texto) {
    const previo = avisos.get(clave);
    const cuenta = previo ? previo.cuenta + 1 : 1;
    const aviso = avisar(clave, cuenta > 1 ? texto + ' ×' + cuenta : texto);
    if (aviso) aviso.cuenta = cuenta;
  }

  function porcentaje(valor) {
    const redondo = Math.round(Number(valor) * 100);
    return (redondo > 0 ? '+' : redondo < 0 ? '−' : '') + Math.abs(redondo) + ' %';
  }

  /** Un mensaje que llega del móvil. */
  function entra(dato) {
    // Con invitados (29-09) cada móvil firma con su apodo (`de`): el aviso dice quién, y cada
    // uno tiene los suyos (la txalaparta de Zorro no suma los golpes de Búho).
    const quien = typeof dato.de === 'string' && dato.de.trim() ? dato.de.trim().slice(0, 24) : null;
    const avisarDe = (clave, texto, tono, vidaMs) => avisar(quien ? clave + '@' + quien : clave, quien ? quien + ' · ' + texto : texto, tono, vidaMs);
    const contarDe = (clave, texto) => contar(quien ? clave + '@' + quien : clave, quien ? quien + ' · ' + texto : texto);
    switch (dato.tipo) {
      case 'presencia': {
        const mandos = Number(dato.mandos) || 0;
        if (mandos > 0) avisar('presencia', mandos === 1 ? '📱 Móvil conectado' : '📱 ' + mandos + ' móviles conectados', 'bien');
        else avisar('presencia', '📱 El móvil se ha ido', 'espera', VIDA_DE_ESPERA_MS);
        return;
      }
      case 'desvio':
        if (RULETAS[dato.destino]) avisarDe('ruleta:' + dato.destino, RULETAS[dato.destino] + ' ' + porcentaje(dato.valor));
        return;
      case 'soltar':
        if (RULETAS[dato.destino]) avisarDe('ruleta:' + dato.destino, RULETAS[dato.destino] + ' ↺ a su sitio');
        return;
      case 'golpe': {
        const tabla = Number.isInteger(dato.tabla) ? TABLAS[dato.tabla] : dato.mano === 'der' ? 'aguda' : 'grave';
        contarDe('txalaparta', '🪵 Txalaparta · ' + (tabla || 'tabla'));
        return;
      }
      case 'nota':
        if (dato.on === true) contarDe('teclado', '🎹 Teclado');
        return;
      case 'disparo':
        if (PADS[dato.efecto]) contarDe('pad:' + dato.efecto, '🎛 ' + PADS[dato.efecto] + (dato.mantener ? ' (redoble)' : ''));
        return;
      case 'subida':
        if (dato.accion === 'empieza') avisarDe('subida', '🚀 Subiendo… (suelta para el drop)', 'espera', 16000);
        else if (dato.accion === 'suelta') avisarDe('subida', '💥 ¡Drop!', 'bien');
        else if (dato.accion === 'cancela') avisarDe('subida', '🚀 Subida cancelada');
        return;
      case 'repetir':
        if (dato.accion === 'empieza') avisarDe('repetir', '🔁 Repitiendo el pulso…', 'bien', 16000);
        else if (dato.accion === 'suelta') avisarDe('repetir', '🔁 Vuelve la canción');
        return;
      case 'genero':
        avisarDe('genero', '🎵 Estilo: ' + String(dato.genero), 'bien');
        return;
      case 'tempo':
        avisarDe('tempo', dato.valor === null ? '⏱ Tempo: el suyo' : '⏱ Tempo ' + Math.round(Number(dato.valor)));
        return;
      case 'volumen':
        // El porcentaje de verdad llega en el estado que Ravero contesta enseguida (ver `sale`).
        volumenPedidoMs = ahora();
        avisarDe('volumen', Number(dato.paso) > 0 ? '🔊 Volumen +' : '🔉 Volumen −');
        return;
      case 'plato':
        if (dato.abierto === false) avisarDe('plato', '💿 Plato cerrado');
        else if (Array.isArray(dato.puntos) && dato.puntos.length) avisarDe('plato', '💿 Rascando…', 'bien', 900);
        return;
      default:
        // hola, pide-estado, pide-catalogo, pide-senal, eco, accion (se enseña con su acuse)…
    }
  }

  // Las categorías de permiso (mando-permisos.js), con el nombre que se enseña en el móvil.
  const NOMBRES_DE_PERMISO = { tocar: '🎹 Tocar', voces: '🎤 Voces', plato: '💿 Plato', pistas: '📼 Lanzar grabaciones', subir: '⏺ Subir grabaciones', efectos: '🎚 Efectos', direccion: '🎛 Dirigir' };

  /** Una respuesta de Ravero al móvil: los acuses, el plato y el volumen que quedó. */
  function sale(mensaje) {
    if (mensaje.tipo === 'estado') {
      // Solo el estado que contesta a un botón de volumen: el latido normal no se enseña.
      if (ahora() - volumenPedidoMs < 1000 && Number.isFinite(mensaje.volumen)) {
        avisar('volumen', '🔊 Volumen ' + Math.round(mensaje.volumen) + ' %');
      }
    } else if (mensaje.tipo === 'acuse') {
      const nombre = ACCIONES[mensaje.accion] || String(mensaje.accion);
      if (mensaje.aceptada) avisar('accion:' + mensaje.accion, nombre + ' ✓', 'bien');
      else if (mensaje.motivo === 'permiso') avisar('permiso:' + mensaje.accion, '🔒 ' + (NOMBRES_DE_PERMISO[mensaje.accion] || nombre) + ': sin permiso del máster', 'espera', VIDA_DE_ESPERA_MS);
      else if (mensaje.motivo === 'ocupada') avisar('corona', '👑 La corona ya tiene dueño', 'espera', VIDA_DE_ESPERA_MS);
      else if (mensaje.motivo === 'espera') avisar('accion:' + mensaje.accion, '⏳ ' + nombre + ': al próximo compás', 'espera', VIDA_DE_ESPERA_MS);
      else avisar('accion:' + mensaje.accion, '✗ ' + nombre + ': ahora no se puede', 'fallo', VIDA_DE_ESPERA_MS);
    } else if (mensaje.tipo === 'momento-guardado') {
      avisar('momento', '📼 Guardados los últimos ' + mensaje.segundos + ' s: ' + mensaje.archivo, 'bien', 6000);
    } else if (mensaje.tipo === 'votacion') {
      const lista = Object.entries(mensaje.votos || {}).sort((a, b) => b[1] - a[1]).map(([genero, cuantos]) => genero + ' ' + cuantos).join(' · ');
      if (mensaje.ganador) avisar('votos', '🗳 Gana ' + mensaje.ganador + ': suena en la siguiente frase', 'bien', 6000);
      else if (lista) avisar('votos', '🗳 ' + lista + ' (quedan ' + mensaje.quedan + ' s)', null, 6000);
    } else if (mensaje.tipo === 'voz-lista') {
      if (mensaje.ok) avisar('voz', '🎤 Voz ' + ((Number(mensaje.hueco) || 0) + 1) + ' grabada (' + mensaje.segundos + ' s): ya suena en su pad', 'bien');
    } else if (mensaje.tipo === 'plato-listo') {
      if (mensaje.ok) avisar('plato', mensaje.fuente === 'musica' ? '💿 Plato listo: rasca la canción' : '💿 Plato listo: rasca el «aaah»', 'bien');
      else avisar('plato', POR_QUE_NO_HAY_PLATO[mensaje.motivo] || '💿 El plato no se ha podido montar (mira la consola)', 'fallo', VIDA_DE_ESPERA_MS);
    }
  }

  function envolver(funcion) {
    return (mensaje) => {
      if (!mensaje || typeof mensaje !== 'object') return;
      try {
        funcion(mensaje);
      } catch (e) {
        // Un aviso que no se puede pintar no puede tumbar el mando.
        window.RedDeFallos?.avisar(e, 'pintar la actividad del mando');
      }
    };
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    if (!window.MandoMovil) return;
    // Los nombres los usa también quién hizo qué (mando-registro.js): una sola lista de cada cosa.
    window.MandoMovil.actividad = { entra: envolver(entra), sale: envolver(sale), nombres: { acciones: ACCIONES, ruletas: RULETAS, pads: PADS, permisos: NOMBRES_DE_PERMISO } };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
