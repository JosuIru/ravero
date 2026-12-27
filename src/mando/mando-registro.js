/**
 * MANDO MÓVIL — QUIÉN HIZO QUÉ, para el máster (2026-10-03)
 * ===========================================================
 * Con muchos móviles, el máster necesita saber quién ha hecho cada cosa: «Ane lanzó 🎛 Airhorn ×3»,
 * «Mikel bajó 🎚 Filtro», «Invitado 3: sin permiso para 🎚 Efectos». Aquí se lleva esa lista —las
 * últimas ENTRADAS_MAXIMAS— y se le manda SOLO al máster (con `para`, como la llave de la corona):
 *   `{tipo:"registro", para, entradas:[{quien, texto, cuenta, hace, negada}]}`
 * (`hace`: segundos desde la última vez que se tocó; el reloj del móvil no es el de Ravero).
 *
 * UNA ENTRADA POR GESTO, como mando-actividad.js: lo continuo (una ruleta a 30 mensajes por
 * segundo, los golpes de la txalaparta, los pads de un mismo móvil) se junta en la entrada que ya
 * existe mientras siga llegando antes de AGRUPAR_MS; si no, entrada nueva.
 *
 * Con freno de envío: como mucho un paquete cada CADA_ENVIO_MS, y solo si algo cambió y hay
 * máster. El máster lo pide al abrir su hoja (`{tipo:"registro"}`) y le llega al coger la corona.
 *
 * El puente avisa: `registro.entra(dato)` por cada mensaje que ha pasado los permisos y
 * `registro.sale(mensaje)` por cada respuesta (de ahí salen los «no»: los acuses con `permiso` o
 * `limite`). Los nombres de cada cosa son los de mando-actividad.js. Lo que tocó cada móvil se
 * apunta también en la lista de la sesión que se graba (mando-sesion-lista.js).
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este archivo
 * no hace NADA; sin máster no se manda nada.
 */
(function () {
  'use strict';

  const ENTRADAS_MAXIMAS = 30;
  const AGRUPAR_MS = 2500;
  const CADA_ENVIO_MS = 500;
  const APODO_MAXIMO = 24;
  const NOMBRES_DE_LIMITE = { pads: 'pasarse de pads por minuto', volumen: 'subir el volumen (tiene tope)' };

  let entradas = []; // { clave, quien, texto, cuenta, ultima (ms), negada }, la más nueva primero
  let envio = 0;
  let ultimoEnvio = 0;
  let masterAvisado = null;

  function puente() {
    return window.MandoMovil;
  }

  function nombres() {
    const actividad = puente() && puente().actividad;
    return (actividad && actividad.nombres) || { acciones: {}, ruletas: {}, pads: {}, permisos: {} };
  }

  function masterPresente() {
    const permisos = puente() && puente().permisos;
    const estado = permisos ? permisos.estado() : null;
    return estado && estado.master && !estado.master.ausente ? estado.master.id : null;
  }

  /** Cómo se llama un móvil: su apodo, o «Invitado 3» / «Móvil 3» por su número en la sala. */
  function quienEs(id, apodo) {
    if (typeof apodo === 'string' && apodo.trim()) return apodo.trim().slice(0, APODO_MAXIMO);
    const permisos = puente() && puente().permisos;
    const conocido = permisos && typeof permisos.apodoDe === 'function' && typeof id === 'string' ? permisos.apodoDe(id) : null;
    if (conocido) return conocido;
    if (typeof id !== 'string') return 'Un móvil';
    const movil = permisos ? permisos.estado().moviles.find((uno) => uno.id === id) : null;
    return (movil && movil.nivel === 'invitado' ? 'Invitado ' : 'Móvil ') + id.replace(/^m/, '');
  }

  function nombreDelEstilo(genero) {
    const catalogo = puente() && puente().catalogo;
    const estilo = catalogo ? catalogo.generos().find((uno) => uno.id === genero) : null;
    return estilo ? estilo.nombre : String(genero);
  }

  /**
   * Apunta (o junta) una entrada. `clave`: lo que es el mismo gesto de la misma persona. `contar`:
   * si cada mensaje suma uno (pads, golpes) o solo actualiza el texto (una ruleta).
   */
  function anotar(clave, quien, texto, contar, negada) {
    const ahora = Date.now();
    const misma = entradas.find((una) => una.clave === clave && ahora - una.ultima < AGRUPAR_MS);
    if (misma) {
      misma.texto = texto;
      misma.ultima = ahora;
      if (contar) misma.cuenta += 1;
    } else {
      entradas.unshift({ clave: clave, quien: quien, texto: texto, cuenta: 1, ultima: ahora, negada: negada === true });
      if (entradas.length > ENTRADAS_MAXIMAS) entradas.length = ENTRADAS_MAXIMAS;
    }
    programarEnvio();
  }

  function programarEnvio() {
    if (envio || !masterPresente()) return;
    envio = setTimeout(enviarYa, Math.max(0, ultimoEnvio + CADA_ENVIO_MS - Date.now()));
  }

  function enviarYa() {
    envio = 0;
    const master = masterPresente();
    const p = puente();
    if (!master || !p || typeof p.enviar !== 'function') return;
    ultimoEnvio = Date.now();
    p.enviar({
      v: 1, tipo: 'registro', para: master,
      entradas: entradas.map((una) => ({ quien: una.quien, texto: una.texto, cuenta: una.cuenta, hace: Math.round((ultimoEnvio - una.ultima) / 1000), negada: una.negada })),
    });
  }

  /** Lo que dice cada mensaje que ha pasado los permisos: [clave del gesto, texto, ¿cuenta?] o null. */
  function describir(dato) {
    const { acciones, ruletas, pads } = nombres();
    switch (dato.tipo) {
      case 'accion': return ['accion:' + dato.accion, 'pidió ' + (acciones[dato.accion] || dato.accion), true];
      case 'genero': return ['genero', 'puso ' + nombreDelEstilo(dato.genero), false];
      case 'desvio': return ruletas[dato.destino] ? ['ruleta:' + dato.destino, (Number(dato.valor) < 0 ? 'bajó ' : 'subió ') + ruletas[dato.destino], false] : null;
      case 'golpe': return ['txalaparta', 'tocó la 🪵 txalaparta', true];
      case 'nota': return dato.on === true ? ['teclado', 'tocó el 🎹 teclado', true] : null;
      case 'gramola': return dato.accion === 'pedir' ? ['gramola', 'echó una 🪙 moneda en la gramola', true] : null;
      case 'txistu': return dato.on === true ? ['txistu', 'tocó el 🪈 txistu', true] : null;
      case 'trikitixa': return ['trikitixa', 'tocó la 🪗 trikitixa', true];
      case 'alboka': return dato.on === true ? ['alboka', 'tocó la 📯 alboka', true] : null;
      case 'metales':
        if (dato.instrumento === 'trompeta') return dato.on === true ? ['trompeta', 'tocó la 🎺 trompeta', true] : null;
        return dato.instrumento === 'seccion' && dato.on !== false ? ['metales', 'tocó los 🎺 metales', true] : null;
      case 'percusion':
        if (dato.instrumento === 'taller') return Number(dato.velocidad) > 0 && dato.golpe !== 'preparar' ? ['taller', 'tocó el 🔧 taller', true] : null;   // soltar la radial o preparar no es tocar
        return dato.instrumento === 'ttunttun' ? ['ttunttun', 'tocó el 🪕 ttun-ttun', true] : ['pandero', 'tocó el 🪘 pandero', true];
      case 'dibujo': return ['dibujo', 'dibujó ✏️ música', true];
      case 'cuerda': return ['omnichord', 'tocó el 📻 omnichord', true];
      // Guitarra, bajo, violín, theremín y sierra no se apuntaban (16-11): el máster no veía quién los tocaba.
      case 'guitarra': return dato.cuerda !== undefined || dato.raspado !== undefined ? ['guitarra', 'tocó la 🎸 guitarra', true] : null;
      case 'bajo': return dato.on === true ? ['bajo', 'tocó el 🎸 bajo', true] : null;
      // La Makina (23-11): el patrón se repite cada 3 s; cuenta como tocar mientras haya algo programado.
      case 'caja-de-ritmos': return Array.isArray(dato.compases) && dato.compases.length ? ['caja-de-ritmos', 'tocó la 🥁 caja de ritmos', true] : null;
      case 'acid': return Array.isArray(dato.pasos) && dato.pasos.length ? (dato.voz === 'mono' ? ['acid-mono', 'tocó la 🎛 voz mono', true] : ['acid', 'tocó la 🧪 303', true]) : null;
      case 'arpegiador': return dato.on === true ? ['arpegiador', 'tocó el 🎹 arpegiador', true] : null;
      case 'stab': return dato.on === true ? ['stab', 'tocó acordes 🎹 de memoria', true] : null;
      case 'violin': return Number(dato.arco) > 0 ? ['violin', 'tocó el 🎻 violín', true] : null;
      case 'continuo': return dato.on === true ? ['continuo:' + dato.instrumento, dato.instrumento === 'sierra' ? 'tocó la 🪚 sierra' : 'tocó el 🛸 theremín', true] : null;
      case 'trozos': return dato.accion === 'coger' ? ['trozos', 'cogió 🎛 trozos de la canción', true] : null;
      case 'clavijas': return describirClavijas(dato);
      case 'disparo': return pads[dato.efecto] ? ['pad:' + dato.efecto, 'lanzó 🎛 ' + pads[dato.efecto], true] : null;
      case 'voz': return typeof dato.sola === 'boolean' ? ['sola', dato.sola ? 'dejó que Ravero lance las voces' : 'paró las voces solas', false] : dato.parte === 0 ? ['voz', 'grabó una 🎤 voz', true] : null;
      case 'plato': return dato.abierto === true ? ['plato', 'abrió el 💿 plato', false] : Array.isArray(dato.puntos) && dato.puntos.length ? ['plato', 'rascó el 💿 plato', false] : null;
      case 'pista': return dato.parte === 0 ? ['pista', 'subió una ⏺ grabación', true] : null;
      case 'pistas':
        if (dato.accion === 'lanza') return ['pistas', 'lanzó 📼 ' + String(dato.nombre || 'una grabación').slice(0, 40), true];
        if (dato.accion === 'para') return ['pistas', 'paró las 📼 grabaciones', false];
        return dato.accion === 'volumen' ? ['pistas-volumen', 'movió el volumen de las 📼 grabaciones', false] : null;
      case 'subida': return dato.accion === 'empieza' ? ['subida', 'subió la tensión 🚀', false] : dato.accion === 'suelta' ? ['subida', 'soltó el drop 💥', false] : null;
      case 'repetir': return dato.accion === 'empieza' ? ['repetir', 'repitió el pulso 🔁', true] : null;
      case 'tempo': return ['tempo', dato.valor === null ? 'devolvió el tempo a Ravero' : 'sugirió ⏱ ' + Math.round(Number(dato.valor)) + ' BPM', false];
      case 'volumen': return ['volumen', Number(dato.paso) > 0 ? 'subió el 🔊 volumen' : 'bajó el 🔉 volumen', true];
      case 'momento': return dato.accion === 'guarda' ? ['momento', 'guardó el momento 📼', true] : null;
      case 'musica': return Number.isFinite(Number(dato.nivel)) ? ['musica', 'movió la 🎵 música', false] : null;
      case 'sesion': return dato.accion === 'graba' ? ['sesion', 'empezó a grabar la sesión', false] : dato.accion === 'para' ? ['sesion', 'terminó la sesión', false] : dato.accion === 'comparte' ? ['sesion', 'compartió la sesión', false] : null;
      case 'voto': return ['voto', 'votó ' + nombreDelEstilo(dato.genero), false];
      case 'reaccion': return ['reaccion', 'reaccionó ' + String(dato.emoji || ''), true];
      case 'micro': return ['micro', typeof dato.id === 'string' ? 'le pasó el 🎤 micro a ' + quienEs(dato.id) : 'cortó el 🎤 micro', false];
      case 'panico': return ['panico', 'lo paró todo 🛑', false];
      case 'echar': return typeof dato.id === 'string' ? ['echar', 'echó a ' + quienEs(dato.id), false] : null;
      case 'permisos': return ['permisos', 'cambió los permisos', false];
      default: return null; // hola, preguntas, eco, la corona, soltar…
    }
  }

  /** Un mensaje del móvil que ha pasado los permisos. */
  // El móvil repite su lista cada 3 s para seguir conectado: al registro solo va lo que cambia.
  const ultimasClavijas = new Map();   // id del móvil → su lista, en texto
  function describirClavijas(dato) {
    if (!Array.isArray(dato.conexiones)) return null;
    const id = (dato.origen && dato.origen.id) || dato.de || 'mando';
    const lista = JSON.stringify(dato.conexiones);
    if (ultimasClavijas.get(id) === lista) return null;
    ultimasClavijas.set(id, lista);
    return ['matriz', dato.conexiones.length ? 'cambió la 🔌 matriz' : 'quitó las clavijas de la 🔌 matriz', true];
  }

  function entra(dato) {
    const id = dato.origen && typeof dato.origen.id === 'string' ? dato.origen.id : null;
    if (dato.tipo === 'registro') {
      if (id && id === masterPresente()) {
        clearTimeout(envio);
        envio = 0;
        enviarYa(); // el máster abre su hoja: lo de ahora, ya
      }
      return;
    }
    const descripcion = describir(dato);
    if (!descripcion) return;
    const quien = quienEs(id, dato.de);
    // Quién tocó, para la lista de la sesión que se graba (las reacciones y los votos no son tocar).
    const lista = puente() && puente().listaDeSesion;
    if (lista && dato.tipo !== 'reaccion' && dato.tipo !== 'voto') lista.anotarQuien(quien);
    anotar((id || quien) + ':' + descripcion[0], quien, descripcion[1], descripcion[2], false);
  }

  /** Una respuesta de Ravero: los «no» a un móvil (sin permiso, o pasado de un límite). */
  function sale(mensaje) {
    if (mensaje.tipo !== 'acuse' || mensaje.aceptada !== false || typeof mensaje.para !== 'string') return;
    let texto = null;
    if (mensaje.motivo === 'permiso') texto = 'sin permiso para ' + (nombres().permisos[mensaje.accion] || mensaje.accion);
    else if (mensaje.motivo === 'limite') texto = 'quiso ' + (NOMBRES_DE_LIMITE[mensaje.accion] || mensaje.accion);
    if (texto) anotar(mensaje.para + ':no:' + mensaje.motivo + ':' + mensaje.accion, quienEs(mensaje.para), texto, true, true);
  }

  function envolver(funcion) {
    return (dato) => {
      if (!dato || typeof dato !== 'object') return;
      try {
        funcion(dato);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'apuntar quién hizo qué en el mando'); // no tumba el mando
      }
    };
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    // La extensión solo sirve para que el puente deje pasar la petición del máster (y la cuente en `capacidades`).
    p.extensiones.registro = { recibir: () => {}, soltar: () => {} };
    p.registro = { entra: envolver(entra), sale: envolver(sale), entradas: () => entradas.slice() };
    // Al coger la corona, el máster nuevo recibe la lista sin pedirla.
    if (p.permisos && typeof p.permisos.alCambiar === 'function') {
      p.permisos.alCambiar(() => {
        const master = masterPresente();
        if (master && master !== masterAvisado) programarEnvio();
        masterAvisado = master;
      });
    }
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
