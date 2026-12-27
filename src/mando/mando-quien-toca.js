/**
 * MANDO MÓVIL — QUIÉN TOCA QUÉ, para todos los móviles (2026-11-16)
 * =================================================================
 * Con varios móviles en la sala, en Tocar no se sabía que otro estaba ya con la guitarra o el bajo. Aquí se apunta qué
 * instrumento tocó cada móvil y, como mucho cada CADA_ENVIO_MS y solo si algo cambió, se reparte a TODOS:
 *   `{tipo:"tocan", tocan:[{id, quien, instrumento}]}`
 * con los que tocaron algo en los últimos VIGENCIA_MS. Cada móvil se quita a sí mismo por su `id` (web/tocar.ts). Mientras
 * haya alguien, se reenvía cada REENVIO_MS aunque no cambie: el móvil que entra tarde también se entera.
 *
 * El puente avisa con `quienToca.entra(dato)` por cada mensaje que ha pasado los permisos (como el registro del
 * máster, mando-registro.js, que cuenta lo mismo pero solo al máster y con todo lo que no es tocar).
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';
  const VIGENCIA_MS = 15000;
  const CADA_ENVIO_MS = 2000;
  const REENVIO_MS = 6000;   // aunque no cambie: el móvil que entra tarde también se entera
  const APODO_MAXIMO = 24;

  /** El instrumento que dice un mensaje, o null si no es tocar (soltar, preparar, la palanca, el wah…). */
  function instrumentoDe(dato) {
    switch (dato.tipo) {
      case 'golpe': return '🪵 txalaparta';
      case 'nota': return dato.on === true ? '🎹 teclado' : null;
      case 'txistu': return dato.on === true ? '🪈 txistu' : null;
      case 'alboka': return dato.on === true ? '📯 alboka' : null;
      case 'metales':
        if (dato.instrumento === 'trompeta') return dato.on === true ? '🎺 trompeta' : null;
        return dato.instrumento === 'seccion' && dato.on !== false ? '🎺 metales' : null;
      case 'trikitixa': return Array.isArray(dato.notas) && dato.notas.length ? '🪗 trikitixa' : null;
      case 'percusion':
        if (dato.instrumento === 'taller') return Number(dato.velocidad) > 0 && dato.golpe !== 'preparar' ? '🔧 taller' : null;
        return dato.instrumento === 'ttunttun' ? '🪕 ttun-ttun' : '🪘 pandero';
      case 'cuerda': return '📻 omnichord';
      case 'guitarra': return dato.cuerda !== undefined || dato.raspado !== undefined ? '🎸 guitarra' : null;
      case 'bajo': return dato.on === true ? '🎸 bajo' : null;
      case 'caja-de-ritmos': return Array.isArray(dato.compases) && dato.compases.length ? '🥁 caja de ritmos' : null;
      case 'acid': return Array.isArray(dato.pasos) && dato.pasos.length ? (dato.voz === 'mono' ? '🎛 mono' : '🧪 303') : null;
      case 'arpegiador': return dato.on === true ? '🎹 arpegiador' : null;
      case 'stab': return dato.on === true ? '🎹 acordes' : null;
      case 'violin': return Number(dato.arco) > 0 ? '🎻 violín' : null;
      case 'continuo': return dato.on === true ? (dato.instrumento === 'sierra' ? '🪚 sierra' : '🛸 theremín') : null;
      case 'dibujo': return Array.isArray(dato.filas) && dato.filas.some((peldano) => peldano !== null) ? '✏️ dibujo' : null;
      case 'disparo': return '🎛 pads';
      case 'plato': return Array.isArray(dato.puntos) && dato.puntos.length ? '💿 plato' : null;
      case 'pistas': return dato.accion === 'lanza' ? '📼 grabaciones' : null;
      default: return null;
    }
  }

  const tocando = new Map();   // id del móvil → { quien, instrumento, ultima }
  let firmaEnviada = '';
  let ultimoEnvio = 0;
  let envio = 0;
  let enviados = 0;

  function puente() { return window.MandoMovil; }

  function quienEs(id, apodo) {
    if (typeof apodo === 'string' && apodo.trim()) return apodo.trim().slice(0, APODO_MAXIMO);
    const permisos = puente() && puente().permisos;
    const conocido = permisos && typeof permisos.apodoDe === 'function' && typeof id === 'string' ? permisos.apodoDe(id) : null;
    return conocido || 'Un móvil';
  }

  function vigentes(ahora) {
    for (const [id, uno] of tocando) if (ahora - uno.ultima > VIGENCIA_MS) tocando.delete(id);
    return [...tocando.entries()].map(([id, uno]) => ({ id, quien: uno.quien, instrumento: uno.instrumento }));
  }

  function enviarSiCambio() {
    envio = 0;
    const p = puente();
    if (!p || typeof p.enviar !== 'function') return;
    const lista = vigentes(Date.now());
    const firma = JSON.stringify(lista);
    const ahora = Date.now();
    if (firma !== firmaEnviada || (lista.length && ahora - ultimoEnvio >= REENVIO_MS)) {
      firmaEnviada = firma;
      ultimoEnvio = ahora;
      p.enviar({ v: 1, tipo: 'tocan', tocan: lista });
      enviados += 1;
    }
    // Mientras quede alguien, se vuelve a mirar: al caducar el último, la lista vacía también se manda.
    if (lista.length) envio = setTimeout(enviarSiCambio, CADA_ENVIO_MS);
  }

  function entra(dato) {
    if (!dato || typeof dato !== 'object') return;
    const instrumento = instrumentoDe(dato);
    if (!instrumento) return;
    const id = dato.origen && typeof dato.origen.id === 'string' ? dato.origen.id : (typeof dato.de === 'string' ? dato.de : 'mando');
    const antes = tocando.get(id);
    tocando.set(id, { quien: quienEs(id, dato.de), instrumento, ultima: Date.now() });
    if (!envio && (!antes || antes.instrumento !== instrumento)) envio = setTimeout(enviarSiCambio, 150);
    else if (!envio) envio = setTimeout(enviarSiCambio, CADA_ENVIO_MS);
  }

  function soltar() {
    tocando.clear();
    clearTimeout(envio);
    envio = 0;
    firmaEnviada = '';
  }

  function iniciar() {
    const p = puente();
    if (!p) return;
    p.quienToca = { entra, soltar, lista: () => vigentes(Date.now()), enviados: () => enviados, instrumentoDe };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
