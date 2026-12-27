#!/usr/bin/env node
/**
 * GUARDIÁN del puente del mando — Fase 1 del PLAN-MANDO-MOVIL (2026-09-27).
 *
 * Demuestra, SIN navegador, la condición que manda (§0 del plan):
 *   - SIN `?mando=`: el puente no crea NADA (ni global, ni WebSocket, ni listener).
 *   - CON `?mando=`: un único socket, acciones contra los botones reales, versión
 *     y lista blanca respetadas, preferencia por los botones de la fachada con
 *     repliegue a los del panel, el token de emparejamiento (Fase 4) en el hola, y los
 *     desvíos continuos (Fases 3 y 4: filtro, envíos y aire) con su neutro y su desvanecido.
 *
 * Carga src/mando/mando-puente.js dentro de un `vm` con un entorno falso mínimo.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const RUTA = path.join(__dirname, "..", "..", "src", "mando", "mando-puente.js");
const CODIGO = fs.readFileSync(RUTA, "utf8");
// El puente, partido el 29-09 al llegar a su tope: estos archivos son parte de él y van siempre.
const CODIGOS_DEL_PUENTE = ["mando-panel.js", "mando-acciones.js", "mando-catalogo.js", "mando-entradas.js"].map((nombre) => ({
  nombre: nombre,
  codigo: fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", nombre), "utf8"),
}));
const RUTA_INSTRUMENTO = path.join(__dirname, "..", "..", "src", "mando", "mando-instrumento.js");
const CODIGO_INSTRUMENTO = fs.readFileSync(RUTA_INSTRUMENTO, "utf8");
// La medida del refuerzo de la txalaparta salió de mando-instrumento.js (2026-11-18): se carga con él, justo antes.
const CODIGO_REFUERZO_DE_LA_MEZCLA = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-refuerzo-de-la-mezcla.js"), "utf8");
const CODIGO_TABLAS = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-tablas.js"), "utf8");
const RUTA_NUBE = path.join(__dirname, "..", "..", "src", "mando", "mando-nube.js");
const CODIGO_NUBE = fs.readFileSync(RUTA_NUBE, "utf8");
// Los QR del panel los pinta mando-qr.js desde el 24-12 (salió de mando-nube.js): se carga antes, como en index.html.
const CODIGO_QR = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-qr.js"), "utf8");
const RUTA_DESVIO = path.join(__dirname, "..", "..", "src", "mando", "mando-desvio.js");
const CODIGO_DESVIO = fs.readFileSync(RUTA_DESVIO, "utf8");
// Picado y bombeo (mando-ritmo.js) y jet y lo-fi (mando-color.js) se cuelgan de MandoDesvio: van con él.
const CODIGO_RITMO = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-ritmo.js"), "utf8");
const CODIGO_LAZO_CORTO = fs.readFileSync(path.join(__dirname, "..", "..", "src", "audio", "lazo-corto.js"), "utf8");
const CODIGO_COLOR = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-color.js"), "utf8");
const CODIGO_GESTOS = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-gestos.js"), "utf8");
const RUTA_SENAL = path.join(__dirname, "..", "..", "src", "mando", "mando-senal.js");
const CODIGO_SENAL = fs.readFileSync(RUTA_SENAL, "utf8");
const RUTA_ACTIVIDAD = path.join(__dirname, "..", "..", "src", "mando", "mando-actividad.js");
const CODIGO_ACTIVIDAD = fs.readFileSync(RUTA_ACTIVIDAD, "utf8");
const RUTA_MOMENTO = path.join(__dirname, "..", "..", "src", "mando", "mando-momento.js");
const CODIGO_MOMENTO = fs.readFileSync(RUTA_MOMENTO, "utf8");
// El anillo del momento salió del mando el 10-14 (lo comparte con la portada): se carga antes que él.
const CODIGO_ANILLO_DEL_MOMENTO = fs.readFileSync(path.join(__dirname, "..", "..", "src", "export", "anillo-del-momento.js"), "utf8");
const RUTA_VOTOS = path.join(__dirname, "..", "..", "src", "mando", "mando-votos.js");
const CODIGO_VOTOS = fs.readFileSync(RUTA_VOTOS, "utf8");
const RUTA_REPETIR = path.join(__dirname, "..", "..", "src", "mando", "mando-repetir.js");
const CODIGO_REPETIR = fs.readFileSync(RUTA_REPETIR, "utf8");
const RUTA_VOZ = path.join(__dirname, "..", "..", "src", "mando", "mando-voz.js");
const CODIGO_VOZ = fs.readFileSync(RUTA_VOZ, "utf8");
const CODIGO_PERMISOS = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-permisos.js"), "utf8");
const CODIGO_PISTAS = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-pistas.js"), "utf8");
const CODIGO_FORMAS = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-voz-formas.js"), "utf8");
const RUTA_SUBIDA = path.join(__dirname, "..", "..", "src", "mando", "mando-subida.js");
const CODIGO_SUBIDA = fs.readFileSync(RUTA_SUBIDA, "utf8");
const RUTA_PLATO = path.join(__dirname, "..", "..", "src", "mando", "mando-plato.js");
const CODIGO_PLATO = fs.readFileSync(RUTA_PLATO, "utf8");
const CODIGO_PROCESADOR_DEL_PLATO = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-plato-procesador.js"), "utf8");
const CODIGO_REACCIONES = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-reacciones.js"), "utf8");
const CODIGO_REGISTRO = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-registro.js"), "utf8");
const CODIGO_SESION_LISTA = fs.readFileSync(path.join(__dirname, "..", "..", "src", "mando", "mando-sesion-lista.js"), "utf8");

let fallos = 0;
function comprobar(condicion, mensaje) {
  if (condicion) console.log("  ✓ " + mensaje);
  else {
    console.error("  ✗ " + mensaje);
    fallos += 1;
  }
}

function crearEntorno(search, extra, hash) {
  const sockets = [];
  const clics = [];
  const cuadros = []; // requestAnimationFrame falso: el check lo bombea a mano

  class WebSocketFalso {
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.enviados = [];
      this.oyentes = {};
      sockets.push(this);
    }
    addEventListener(tipo, fn) {
      (this.oyentes[tipo] || (this.oyentes[tipo] = [])).push(fn);
    }
    send(dato) {
      this.enviados.push(dato);
    }
    close() {
      this.readyState = 3;
    }
    emitir(tipo, evento) {
      for (const fn of this.oyentes[tipo] || []) fn(evento);
    }
  }
  WebSocketFalso.OPEN = 1;

  const botones = {};
  const soloIds = (extra && extra.soloIds) || null; // simula "la fachada no esta montada"
  // `almacenInicial` no es un global del sandbox: solo siembra el almacenamiento falso.
  const extraLimpio = Object.assign({}, extra);
  delete extraLimpio.almacenInicial;
  delete extraLimpio.cargarInstrumento;
  delete extraLimpio.cargarDesvio;
  delete extraLimpio.cargarSenal;
  delete extraLimpio.cargarPlato;
  delete extraLimpio.cargarActividad;
  delete extraLimpio.cargarSubida;
  delete extraLimpio.cargarVoz;
  delete extraLimpio.cargarPistas;
  delete extraLimpio.cargarPermisos;
  delete extraLimpio.cargarRepetir;
  delete extraLimpio.cargarVotos;
  delete extraLimpio.cargarMomento;
  delete extraLimpio.sinReleNube;
  delete extraLimpio.cargarReacciones;
  delete extraLimpio.cargarRegistro;
  delete extraLimpio.cargarSesionLista;
  const window = {
    WebSocket: WebSocketFalso,
    // rAF de mentira: guarda la función para que el check la bombee. Llamarla en el
    // acto sería recursión infinita — que es justo lo que hace un navegador de verdad.
    requestAnimationFrame(fn) {
      cuadros.push(fn);
      return cuadros.length;
    },
  };
  window.window = window;

  // DOM falso con lo justo para que el panel de la URL pueda montarse.
  const creados = [];
  const temporizadores = [];
  const intervalosDelEntorno = [];
  function crearElementoFalso(etiqueta) {
    const elemento = {
      etiqueta: etiqueta,
      id: "",
      textContent: "",
      title: "",
      type: "",
      value: "",
      placeholder: "",
      hidden: false,
      style: { cssText: "", setProperty() {} },
      remove() {},
      hijos: [],
      oyentes: {},
      addEventListener(tipo, fn) {
        (this.oyentes[tipo] || (this.oyentes[tipo] = [])).push(fn);
      },
      setAttribute(nombre, valor) {
        this.atributos = Object.assign(this.atributos || {}, { [nombre]: String(valor) });
      },
      emitir(tipo) {
        for (const fn of this.oyentes[tipo] || []) fn({});
      },
      append() {
        for (const nodo of arguments) this.hijos.push(nodo);
      },
    };
    creados.push(elemento);
    return elemento;
  }

  const cuerpo = {
    hijos: [],
    append() {
      for (const nodo of arguments) this.hijos.push(nodo);
    },
  };

  // Eventos de documento de verdad (el puente avisa con uno a desvío e instrumento de que el
  // mando se ha encendido) y una cabeza donde cae el <script> perezoso del QR.
  const oyentesDocumento = {};
  const guionesCargados = [];
  const document = {
    body: cuerpo,
    head: {
      append() {
        for (const nodo of arguments) guionesCargados.push(nodo);
      },
    },
    createElement(etiqueta) {
      return crearElementoFalso(etiqueta);
    },
    addEventListener(tipo, fn) {
      (oyentesDocumento[tipo] || (oyentesDocumento[tipo] = [])).push(fn);
    },
    dispatchEvent(evento) {
      const lista = oyentesDocumento[evento.type] || [];
      // El de encendido se registra con { once: true }; el de sala se queda para siempre.
      if (evento.type === "ravero:mando-encendido") delete oyentesDocumento[evento.type];
      for (const fn of lista.slice()) fn(evento);
      return true;
    },
    // Solo para el catalogo de estilos: las tarjetas de la portada llegan por `extra.tarjetas`
    // (con su dataset, su nombre y su grupo). Sin ellas, como en un Ravero sin portada montada.
    querySelectorAll(selector) {
      if (!extra || !extra.tarjetas) return [];
      return selector.indexOf("sm-tarjeta") >= 0 ? extra.tarjetas : [];
    },
    getElementById(id) {
      if (soloIds && soloIds.indexOf(id) < 0) return null;
      if (!botones[id]) {
        botones[id] = {
          id: id,
          options: [],
          sucesos: [],
          click() {
            clics.push(id);
          },
          dispatchEvent(evento) {
            this.sucesos.push(evento.type);
            return true;
          },
        };
      }
      return botones[id];
    },
  };

  // Almacenamiento falso: el panel recuerda la direccion aqui.
  const almacen = new Map(Object.entries((extra && extra.almacenInicial) || {}));
  const localStorage = {
    getItem(clave) {
      return almacen.has(clave) ? almacen.get(clave) : null;
    },
    setItem(clave, valor) {
      almacen.set(clave, String(valor));
    },
  };

  const sandbox = Object.assign(
    {
      window: window,
      document: document,
      location: { search: search, hash: hash || "", pathname: "/", href: "" },
      URLSearchParams: URLSearchParams,
      WebSocket: WebSocketFalso,
      JSON: JSON,
      Object: Object,
      Number: Number,
      Math: Math,
      performance: { now: () => Date.now() + msAdelantadosPorLosCuadros },
      Event: class Evento {
        constructor(tipo) {
          this.type = tipo;
        }
      },
      CustomEvent: class EventoConDetalle {
        constructor(tipo, opciones) {
          this.type = tipo;
          this.detail = opciones && opciones.detail;
        }
      },
      Uint8Array: Uint8Array,
      console: console,
      localStorage: localStorage,
      crypto: require("crypto").webcrypto,
      // Temporizador falso: la reconexión de la nube se programa aquí y el check la dispara.
      setTimeout(fn, espera) {
        temporizadores.push({ fn: fn, espera: espera });
        return temporizadores.length;
      },
      // 12-10: mando-desvio.js anula la suelta pendiente de una fuente que vuelve a moverse.
      clearTimeout(numero) {
        if (numero && temporizadores[numero - 1]) temporizadores[numero - 1].fn = () => {};
      },
      // El vigilante del estado (29-09) late con setInterval: aquí no late solo, se apunta y ya.
      // Las pruebas que quieren moverlo (ESTADO EMPUJADO, SEÑAL) traen el suyo en `extra`.
      setInterval(fn, espera) {
        intervalosDelEntorno.push({ fn: fn, espera: espera });
        return intervalosDelEntorno.length;
      },
      clearInterval(numero) {
        if (numero) intervalosDelEntorno[numero - 1] = null;
      },
    },
    extraLimpio
  );
  sandbox.globalThis = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(CODIGO, sandbox, { filename: "mando-puente.js" });
  for (const { nombre, codigo } of CODIGOS_DEL_PUENTE) vm.runInContext(codigo, sandbox, { filename: nombre });
  // `sinReleNube`: como si el relé no estuviera desplegado (la constante vacía), para probar el rollback.
  const codigoNube = extra && extra.sinReleNube
    ? CODIGO_NUBE.replace(/const RELE_NUBE_POR_DEFECTO = "[^"]*";/, 'const RELE_NUBE_POR_DEFECTO = "";')
    : CODIGO_NUBE;
  vm.runInContext(CODIGO_QR, sandbox, { filename: "mando-qr.js" });
  vm.runInContext(codigoNube, sandbox, { filename: "mando-nube.js" });
  if (extra && extra.cargarDesvio) {
    vm.runInContext(CODIGO_DESVIO, sandbox, { filename: "mando-desvio.js" });
    vm.runInContext(CODIGO_RITMO, sandbox, { filename: "mando-ritmo.js" });
    vm.runInContext(CODIGO_LAZO_CORTO, sandbox, { filename: "lazo-corto.js" });
    vm.runInContext(CODIGO_COLOR, sandbox, { filename: "mando-color.js" });
    vm.runInContext(CODIGO_GESTOS, sandbox, { filename: "mando-gestos.js" });
  }
  if (extra && extra.cargarSenal) {
    vm.runInContext(CODIGO_SENAL, sandbox, { filename: "mando-senal.js" });
  }
  if (extra && extra.cargarPlato) {
    vm.runInContext(CODIGO_FORMAS, sandbox, { filename: "mando-voz-formas.js" }); // el disco del plato se hace con sus cuentas
    vm.runInContext(CODIGO_PROCESADOR_DEL_PLATO, sandbox, { filename: "mando-plato-procesador.js" });
    vm.runInContext(CODIGO_PLATO, sandbox, { filename: "mando-plato.js" });
  }
  if (extra && extra.cargarMomento) {
    vm.runInContext(CODIGO_ANILLO_DEL_MOMENTO, sandbox, { filename: "anillo-del-momento.js" });
    vm.runInContext(CODIGO_MOMENTO, sandbox, { filename: "mando-momento.js" });
  }
  if (extra && extra.cargarVotos) {
    vm.runInContext(CODIGO_VOTOS, sandbox, { filename: "mando-votos.js" });
  }
  if (extra && extra.cargarRepetir) {
    vm.runInContext(CODIGO_REPETIR, sandbox, { filename: "mando-repetir.js" });
  }
  if (extra && extra.cargarVoz) {
    vm.runInContext(CODIGO_VOZ, sandbox, { filename: "mando-voz.js" });
    vm.runInContext(CODIGO_FORMAS, sandbox, { filename: "mando-voz-formas.js" });
  }
  if (extra && extra.cargarPermisos) {
    vm.runInContext(CODIGO_PERMISOS, sandbox, { filename: "mando-permisos.js" });
  }
  if (extra && extra.cargarPistas) {
    vm.runInContext(CODIGO_PISTAS, sandbox, { filename: "mando-pistas.js" });
  }
  if (extra && extra.cargarSubida) {
    vm.runInContext(CODIGO_SUBIDA, sandbox, { filename: "mando-subida.js" });
  }
  if (extra && extra.cargarActividad) {
    vm.runInContext(CODIGO_ACTIVIDAD, sandbox, { filename: "mando-actividad.js" });
  }
  if (extra && extra.cargarInstrumento) {
    vm.runInContext(CODIGO_REFUERZO_DE_LA_MEZCLA, sandbox, { filename: "mando-refuerzo-de-la-mezcla.js" });
    vm.runInContext(CODIGO_TABLAS, sandbox, { filename: "mando-tablas.js" });
    vm.runInContext(CODIGO_INSTRUMENTO, sandbox, { filename: "mando-instrumento.js" });
  }
  if (extra && extra.cargarReacciones) {
    vm.runInContext(CODIGO_REACCIONES, sandbox, { filename: "mando-reacciones.js" });
  }
  if (extra && extra.cargarRegistro) {
    vm.runInContext(CODIGO_REGISTRO, sandbox, { filename: "mando-registro.js" }); // después de los permisos, como en index.html
  }
  if (extra && extra.cargarSesionLista) {
    vm.runInContext(CODIGO_SESION_LISTA, sandbox, { filename: "mando-sesion-lista.js" });
  }
  return {
    sandbox: sandbox,
    window: window,
    sockets: sockets,
    clics: clics,
    creados: creados,
    almacen: almacen,
    location: sandbox.location,
    cuadros: cuadros,
    temporizadores: temporizadores,
    guionesCargados: guionesCargados,
    porId: (id) => creados.find((elemento) => elemento.id === id),
  };
}

// Cada cuadro bombeado adelanta el reloj de la página 16 ms: el desvanecido al soltar va por TIEMPO
// (10-22, SOLTAR SIN ARRASTRE) y, con el reloj quieto, cien cuadros seguidos no avanzaban nada.
let msAdelantadosPorLosCuadros = 0;

/** Ejecuta los callbacks de requestAnimationFrame pendientes (el desvanecido de ~0,5 s). */
function bombear(cuadros, veces) {
  for (let i = 0; i < veces; i += 1) {
    const fn = cuadros.shift();
    if (!fn) return;
    msAdelantadosPorLosCuadros += 16;
    fn();
  }
}

// 1) §0 (relajado el 28-09): sin mando, solo el botón «Mando». Nada que toque red ni audio.
console.log("SIN ?mando:");
const a = crearEntorno("", { cargarDesvio: true, cargarInstrumento: true, sinReleNube: true });
comprobar(a.window.MandoMovil === undefined, "no existe window.MandoMovil");
comprobar(a.window.MandoDesvio === undefined, "no existe window.MandoDesvio");
comprobar(a.window.MandoInstrumento === undefined, "no existe window.MandoInstrumento");
comprobar(a.sockets.length === 0, "no se crea ningún WebSocket");
comprobar(a.cuadros.length === 0 && a.temporizadores.length === 0, "ni un requestAnimationFrame ni un timer");
comprobar(a.creados.length === 0, "sin relé en la nube configurado, ni siquiera hay botón (no se ofrece lo que no funciona)");

// 1a) Con el relé desplegado (la constante del archivo, sin ?relenube=), el botón aparece solo.
const conReleDesplegado = crearEntorno("", { cargarDesvio: true, cargarInstrumento: true });
comprobar(
  conReleDesplegado.creados.length === 1 && conReleDesplegado.creados[0].id === "mandoBotonNube" &&
    conReleDesplegado.window.MandoMovil === undefined && conReleDesplegado.sockets.length === 0,
  "con el relé desplegado, sin ?relenube= ni ?mando=, sale el botón y nada más"
);

// 1b) Con relé configurado, el botón es lo ÚNICO que existe hasta pulsarlo.
console.log("BOTÓN «MANDO» (nube):");
const conRele = crearEntorno("?relenube=ws://127.0.0.1:8787", { cargarDesvio: true, cargarInstrumento: true });
comprobar(
  conRele.creados.length === 1 && conRele.creados[0].id === "mandoBotonNube",
  "con relé configurado, el único elemento que se crea es el botón «Mando»"
);
comprobar(
  conRele.window.MandoMovil === undefined && conRele.sockets.length === 0 && conRele.cuadros.length === 0,
  "y hasta pulsarlo, ni global, ni socket, ni requestAnimationFrame"
);

// 1c) Con relé (aquí por ?relenube=, en producción la constante del archivo).
const FORMATO_CLAVE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const n = crearEntorno("?relenube=ws://127.0.0.1:8787/", {
  state: { bpm: 128 },
  cargarDesvio: true,
  cargarInstrumento: true,
});
comprobar(n.window.MandoMovil === undefined, "antes de pulsar, tampoco con relé configurado hay nada");
n.porId("mandoBotonNube").emitir("click");
comprobar(typeof n.window.MandoMovil === "object", "al pulsar se publica window.MandoMovil");
comprobar(
  typeof n.window.MandoDesvio === "object" && typeof n.window.MandoInstrumento === "object",
  "y desvío e instrumento arrancan con el aviso de encendido"
);
comprobar(n.sockets.length === 1, "exactamente un WebSocket");
const urlSala = n.sockets[0].url;
const codigoSala = urlSala.split("/sala/")[1] || "";
comprobar(
  urlSala.indexOf("ws://127.0.0.1:8787/sala/") === 0 && FORMATO_CLAVE.test(codigoSala),
  "apunta a /sala/<código de 26> del relé en la nube"
);
n.sockets[0].readyState = 1;
n.sockets[0].emitir("open", {});
const holaNube = n.sockets[0].enviados.map((texto) => JSON.parse(texto)).find((m) => m.tipo === "hola");
comprobar(
  !!holaNube && holaNube.cliente === "ravero" && FORMATO_CLAVE.test(holaNube.token),
  "el hola lleva rol ravero y un token de 26"
);
const enlaceQr = n.porId("mandoEnlaceNube").href || "";
comprobar(
  enlaceQr === "http://127.0.0.1:8787/#s=" + codigoSala + "&t=" + (holaNube && holaNube.token),
  "el QR lleva la página del mando con sala y token en el FRAGMENTO"
);
comprobar(
  n.guionesCargados.some((guion) => guion.src === "vendor/qrcode-generator.js"),
  "el generador de QR se carga al abrir el panel, no antes"
);
const guardada = JSON.parse(n.almacen.get("ravero.mando.sala") || "null");
comprobar(
  !!guardada && guardada.sala === codigoSala && guardada.token === (holaNube && holaNube.token),
  "la sala se recuerda en este navegador"
);

const estadoNube = n.porId("mandoEstadoNube");
n.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 0 }) });
comprobar(/Esperando al móvil/.test(estadoNube.textContent), "presencia 0 → «Esperando al móvil…»");
n.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 1 }) });
comprobar(/Móvil conectado/.test(estadoNube.textContent), "presencia 1 → «Móvil conectado»");
n.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: 1 }) });
bombear(n.cuadros, 5);
const filtroConMovil = n.window.MandoMovil.desvios.filtro;
n.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 0 }) });
bombear(n.cuadros, 400);
comprobar(
  filtroConMovil > 0 && Math.abs(n.window.MandoMovil.desvios.filtro) < 1e-6,
  "si el móvil desaparece (presencia 0), el filtro vuelve solo a neutro"
);

// LO PRIMERO QUE LLEGUE (10-09, «al darle a los auriculares dejan de funcionar las ruletas»): un fotograma pedido con la
// pestaña visible no llega si se oculta justo después; el temporizador de reserva (100 ms) tiene que dar el paso.
{
  let pasos = 0;
  const cuadrosAntes = n.cuadros.length;
  const reservasAntes = n.temporizadores.length;
  n.window.MandoMovil.alSiguientePaso(() => { pasos += 1; });
  const reserva = n.temporizadores[n.temporizadores.length - 1];
  const fotograma = n.cuadros[n.cuadros.length - 1];
  comprobar(n.cuadros.length === cuadrosAntes + 1 && n.temporizadores.length === reservasAntes + 1 && reserva.espera === 100,
    "un paso del mando pide fotograma Y un temporizador de reserva de 100 ms");
  reserva.fn();
  fotograma();
  comprobar(pasos === 1, "si el fotograma no llega (pestaña oculta tras pedirlo), la reserva da el paso — y una sola vez aunque llegue luego");
  n.cuadros.splice(cuadrosAntes);
}
// Las reservas de los bucles no son reintentos de red: fuera de la cuenta.
const sinReservas = () => n.temporizadores.filter((temporizador) => temporizador.espera !== 100);

// Un bache de red: se reintenta solo, en la misma sala.
n.temporizadores.splice(0, n.temporizadores.length, ...sinReservas());
n.sockets[0].emitir("close", { code: 1006 });
comprobar(sinReservas().length === 1, "al caer la conexión se programa un reintento");
n.temporizadores.splice(n.temporizadores.indexOf(sinReservas()[0]), 1)[0].fn();
comprobar(
  n.sockets.length === 2 && n.sockets[1].url === urlSala,
  "el reintento vuelve a la misma sala"
);
// Un rechazo del token no se reintenta: fallaría igual.
n.sockets[1].emitir("close", { code: 4001 });
comprobar(sinReservas().length === 0, "un rechazo (4001) no se reintenta");

// Ocultar el QR igual que se muestra (29-09): con `hidden` no se ocultaba, porque el estilo del
// panel lleva display:flex. Ahora «📱 Mando» alterna y la ✕ oculta sin apagar el mando.
const panelNube = n.porId("mandoPanelNube");
const socketsAntesDeOcultar = n.sockets.length;
n.porId("mandoBotonNube").emitir("click");
comprobar(panelNube.style.display === "none", "pulsar «📱 Mando» con el panel abierto lo oculta");
n.porId("mandoBotonNube").emitir("click");
comprobar(panelNube.style.display === "flex", "y pulsarlo otra vez lo vuelve a enseñar");
n.porId("mandoCerrarPanel").emitir("click");
comprobar(
  panelNube.style.display === "none" && n.sockets.length === socketsAntesDeOcultar && sinReservas().length === 0,
  "la ✕ oculta el QR sin apagar el mando (ni socket nuevo ni reconexión)"
);
n.porId("mandoBotonNube").emitir("click");

// «Nuevo código»: otra sala, y el cierre del socket viejo no pisa al nuevo.
const socketsAntes = n.sockets.length;
n.porId("mandoNuevoCodigo").emitir("click");
const socketNuevo = n.sockets[n.sockets.length - 1];
comprobar(
  n.sockets.length === socketsAntes + 1 && socketNuevo.url !== urlSala,
  "«Nuevo código» entra en otra sala"
);
n.sockets[1].emitir("close", { code: 1000 });
n.window.MandoMovil.conectar();
comprobar(n.sockets[n.sockets.length - 1] === socketNuevo, "el cierre de un socket viejo no pisa al nuevo");

// «Apagar»: suelta y no reintenta.
n.porId("mandoApagar").emitir("click");
socketNuevo.emitir("close", { code: 1006 });
comprobar(sinReservas().length === 0, "tras «Apagar» no se reintenta");

// Recargar Ravero: la misma sala, sin reescanear.
const r = crearEntorno("?relenube=ws://127.0.0.1:8787", {
  almacenInicial: { "ravero.mando.sala": n.almacen.get("ravero.mando.sala") },
});
r.porId("mandoBotonNube").emitir("click");
comprobar(
  r.sockets.length === 1 && r.sockets[0].url === "ws://127.0.0.1:8787/sala/" + JSON.parse(n.almacen.get("ravero.mando.sala")).sala,
  "al recargar Ravero, el botón vuelve a la sala recordada"
);

// 2) §0: con mando, un socket y hola+estado.
console.log("CON ?mando:");
const estadoFalso = {
  bpm: 128,
  autoComposerGenre: "techno",
  currentStep: 400,
  playing: true,
  arrangementSectionName: "chorus",
};
const b = crearEntorno("?mando=ws://localhost:8124", { state: estadoFalso });
b.window.getBarBeatPosition = () => ({ bar: 25 });
comprobar(typeof b.window.MandoMovil === "object", "existe window.MandoMovil");
comprobar(b.sockets.length === 1, "exactamente un WebSocket");
comprobar(b.sockets[0].url === "ws://localhost:8124", "apunta a la URL del parámetro");

const s = b.sockets[0];
s.readyState = 1;
s.emitir("open", {});
const mensajes = s.enviados.map((t) => JSON.parse(t));
comprobar(
  mensajes.some((m) => m.tipo === "hola" && m.cliente === "ravero"),
  "al abrir manda hola de ravero"
);
comprobar(
  mensajes.some((m) => m.tipo === "hola" && m.cliente === "ravero" && m.token === ""),
  "el hola lleva el campo token (vacío si no se emparejó)"
);
const est = mensajes.find((m) => m.tipo === "estado");
comprobar(
  !!est && est.compas === 25 && est.genero === "techno" && est.bpm === 128,
  "al abrir manda estado real (compás/género/bpm)"
);
comprobar(!!est && typeof est.fase === "number" && est.fase >= 0 && est.fase < 1, "el estado dice por dónde va dentro del compás (fase 0..1)");

// 3) Acciones discretas contra los botones reales.
console.log("ACCIONES:");
s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "drop" }) });
comprobar(
  b.clics.indexOf("smEmpujeDrop") >= 0,
  "drop → clic en el boton de la fachada (#smEmpujeDrop)"
);
const acuses = () => s.enviados.map((texto) => JSON.parse(texto)).filter((mensaje) => mensaje.tipo === "acuse");
comprobar(
  acuses().some((acuse) => acuse.accion === "drop" && acuse.aceptada === true && acuse.motivo === null),
  "y el móvil recibe el acuse: drop aceptado"
);

const antes = b.clics.length;
s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "reiniciarUniverso" }) });
comprobar(b.clics.length === antes, "acción fuera de la lista blanca → ignorada");

s.emitir("message", { data: JSON.stringify({ v: 2, tipo: "accion", accion: "drop" }) });
comprobar(b.clics.length === antes, "versión distinta → ignorada");

s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "energia" }) });
comprobar(
  b.clics.indexOf("smEmpujeEnergia") < 0 && b.clics.indexOf("autoDjMoreEnergyBtn") < 0,
  "segunda acción en el mismo compás → frenada"
);
comprobar(
  acuses().some((acuse) => acuse.accion === "energia" && acuse.aceptada === false && acuse.motivo === "espera"),
  "y el acuse lo dice: energía no aceptada, hay que esperar al compás"
);

// 4) panic no espera al compás; el desvío (Fase 3) no toca nada.
console.log("EMERGENCIA Y DESVÍO:");
let panics = 0;
b.window.panicAllAudio = () => {
  panics += 1;
};
s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "panic" }) });
comprobar(panics === 1, "panic → llama a panicAllAudio aunque el compás no haya pasado");

const antesDesvio = b.clics.length;
comprobar(b.window.MandoMovil.desvios.filtro === 0, "el desvío arranca en neutro (0)");

s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: 0.5 }) });
comprobar(b.window.MandoMovil.desvios.filtro === 0.5, "desvío 0.5 → el motor lo lee tal cual");

s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: 9 }) });
comprobar(b.window.MandoMovil.desvios.filtro === 1, "un desvío fuera de rango se acota a 1");

s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "noExiste", valor: 0.7 }) });
comprobar(b.window.MandoMovil.desvios.filtro === 1, "un destino fuera de la lista blanca no hace nada");

s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: "basura" }) });
comprobar(b.window.MandoMovil.desvios.filtro === 0, "un valor no numérico vuelve al neutro");

// Soltar desvanece en vez de cortar: un escalón del filtro se oiría como un golpe.
s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: 1 }) });
s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "filtro" }) });
comprobar(b.window.MandoMovil.desvios.filtro === 1, "soltar no corta en seco: el valor sigue un instante");
comprobar(b.cuadros.length === 1, "soltar programa el desvanecido (requestAnimationFrame)");
bombear(b.cuadros, 200);
comprobar(b.window.MandoMovil.desvios.filtro === 0, "tras el desvanecido queda en neutro");
comprobar(b.cuadros.length === 0, "y el bucle de desvanecido se para solo");
comprobar(b.clics.length === antesDesvio, "ningún desvío toca los botones del motor");

// La mano (Fase 4) tiene su canal propio `aire`, que SUMA al de `envios` en el motor: aquí
// solo se comprueba que el puente lo acepta, lo acota y lo suelta como cualquier otro.
s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "aire", valor: 0.6 }) });
comprobar(b.window.MandoMovil.desvios.aire === 0.6, "aire: el canal de la mano llega tal cual");
s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "aire", valor: -9 }) });
comprobar(b.window.MandoMovil.desvios.aire === -1, "aire: un valor fuera de rango se acota a -1");
s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "aire" }) });
bombear(b.cuadros, 200);
comprobar(b.window.MandoMovil.desvios.aire === 0, "aire: soltar desvanece a neutro");

// 5) Emparejamiento: el token viaja en el fragmento, no en la dirección.
console.log("EMPAREJAMIENTO (token):");
const t1 = crearEntorno("?mando=ws://localhost:8124", undefined, "#t=ABC123");
comprobar(
  t1.sockets.length === 1 && t1.sockets[0].url === "ws://localhost:8124",
  "el token del fragmento de la página NO se cuela en la dirección del socket"
);
t1.sockets[0].readyState = 1;
t1.sockets[0].emitir("open", {});
comprobar(JSON.parse(t1.sockets[0].enviados[0]).token === "ABC123", "y sí viaja en el hola");

const t2 = crearEntorno("?mando=ws://localhost:8124#t=XYZ");
comprobar(
  t2.sockets.length === 1 && t2.sockets[0].url === "ws://localhost:8124",
  "?mando= con fragmento: el socket se abre sin el fragmento"
);
t2.sockets[0].readyState = 1;
t2.sockets[0].emitir("open", {});
comprobar(JSON.parse(t2.sockets[0].enviados[0]).token === "XYZ", "y el token llega en el hola");

// Si se cae la conexión, el filtro vuelve a su sitio solo (y desvaneciendo).
const caida = crearEntorno("?mando=ws://localhost:8124");
caida.sockets[0].readyState = 1;
caida.sockets[0].emitir("open", {});
caida.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: -0.8 }) });
comprobar(caida.window.MandoMovil.desvios.filtro === -0.8, "el desvío llega al motor");
caida.sockets[0].emitir("close", { code: 1006 });
bombear(caida.cuadros, 200);
comprobar(caida.window.MandoMovil.desvios.filtro === 0, "al caerse la conexión el desvío vuelve a neutro");

// 6) Preferencia por la fachada "Ravero" y repliegue al panel AutoDJ.
console.log("FACHADA Y REPLIEGUE:");
const soloPanel = ["autoDjDropBtn", "autoDjMoreEnergyBtn", "autoDjSurpriseBtn"];
const c1 = crearEntorno("?mando=ws://localhost:8124", {
  state: { bpm: 120, autoComposerGenre: "techno", currentStep: 0, playing: true },
  soloIds: soloPanel,
});
c1.sockets[0].readyState = 1;
c1.sockets[0].emitir("open", {});
c1.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "drop" }) });
comprobar(
  c1.clics.indexOf("autoDjDropBtn") >= 0 && c1.clics.indexOf("smEmpujeDrop") < 0,
  "fachada sin montar → drop repliega al boton del panel"
);

let siguientesLlamadas = 0;
const c2 = crearEntorno("?mando=ws://localhost:8124", { soloIds: soloPanel });
c2.window.SimpleMode = { siguiente: () => { siguientesLlamadas += 1; } };
c2.sockets[0].readyState = 1;
c2.sockets[0].emitir("open", {});
c2.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "siguiente" }) });
comprobar(siguientesLlamadas === 1, "fachada sin montar → siguiente usa la API publica");

const c3 = crearEntorno("?mando=ws://localhost:8124", { state: { bpm: 120, playing: true } });
c3.sockets[0].readyState = 1;
c3.sockets[0].emitir("open", {});
c3.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "siguiente" }) });
comprobar(c3.clics.indexOf("smSiguiente") >= 0, "fachada montada → siguiente clica #smSiguiente");

// 7) Play/pausa y elegir estilo: los dos mandos que faltaban.
console.log("PLAY/PAUSA Y ESTILO:");
const enviadosDe = (socket) => socket.enviados.map((t) => JSON.parse(t));

// Con la fachada montada, play clica el boton real y su manejador decide parar o arrancar.
const p1 = crearEntorno("?mando=ws://localhost:8124", { state: { bpm: 120, playing: true } });
p1.sockets[0].readyState = 1;
p1.sockets[0].emitir("open", {});
p1.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "play" }) });
comprobar(p1.clics.indexOf("smPlay") >= 0, "play con la fachada montada -> clica #smPlay");

// Sin fachada: el interruptor mira el MISMO estado que #smPlay y usa su misma pareja.
let paradas = 0;
const p2 = crearEntorno("?mando=ws://localhost:8124", {
  state: { bpm: 120, playing: true },
  soloIds: ["autoDjPlayBtn"],
});
p2.window.stop = () => { paradas += 1; };
p2.sockets[0].readyState = 1;
p2.sockets[0].emitir("open", {});
p2.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "play" }) });
comprobar(paradas === 1, "fachada sin montar y sonando -> play para (window.stop)");

const p3 = crearEntorno("?mando=ws://localhost:8124", {
  state: { bpm: 120, playing: false },
  soloIds: ["autoDjPlayBtn"],
});
p3.sockets[0].readyState = 1;
p3.sockets[0].emitir("open", {});
p3.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "play" }) });
comprobar(p3.clics.indexOf("autoDjPlayBtn") >= 0,
  "fachada sin montar y parado -> play arranca (#autoDjPlayBtn)");

// Play no espera al compas (como panic): a 60 BPM el compas dura 4 s.
const p4 = crearEntorno("?mando=ws://localhost:8124", { state: { bpm: 60, playing: true } });
p4.sockets[0].readyState = 1;
p4.sockets[0].emitir("open", {});
const clicsAntesDePlay = p4.clics.length;
p4.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "play" }) });
p4.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "accion", accion: "play" }) });
comprobar(p4.clics.length - clicsAntesDePlay === 2,
  "play dos veces en el mismo compas -> las dos pasan (no espera al compas)");

// El catalogo sale de las tarjetas de la portada, con su nombre y su grupo.
const clicsDeEstilo = [];
const tarjetaFalsa = (genero, nombre, grupo) => ({
  dataset: { genero: genero },
  querySelector: () => ({ textContent: nombre }),
  closest: () => ({ querySelector: () => ({ textContent: grupo }) }),
  click: () => clicsDeEstilo.push(genero),
});
const g1 = crearEntorno("?mando=ws://localhost:8124", {
  tarjetas: [
    tarjetaFalsa("techno", "Techno", "PARA BAILAR"),
    tarjetaFalsa("flamenco", "Flamenco", "MUSICAS DEL MUNDO"),
  ],
});
g1.sockets[0].readyState = 1;
g1.sockets[0].emitir("open", {});
const catalogo = enviadosDe(g1.sockets[0]).find((m) => m.tipo === "catalogo");
comprobar(!!catalogo && catalogo.generos.length === 2,
  "al abrir manda el catalogo de la portada (2 estilos)");
comprobar(!!catalogo && catalogo.generos[1].id === "flamenco" && catalogo.generos[1].nombre === "Flamenco"
  && catalogo.generos[1].grupo === "MUSICAS DEL MUNDO", "cada estilo viaja con su nombre y su grupo");

// No se repite en cada latido: solo cuando cambia (o cuando lo piden).
const enviadosAntes = g1.sockets[0].enviados.length;
g1.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "pide-estado" }) });
comprobar(g1.sockets[0].enviados.length === enviadosAntes + 1,
  "pide-estado -> estado, y el catalogo no se repite si no ha cambiado");
g1.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "pide-catalogo" }) });
const catalogoPedido = enviadosDe(g1.sockets[0]).pop();
comprobar(catalogoPedido.tipo === "catalogo" && catalogoPedido.generos.length === 2,
  "pide-catalogo -> se manda el catalogo aunque no haya cambiado");

g1.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "genero", genero: "flamenco" }) });
comprobar(clicsDeEstilo.join(",") === "flamenco",
  "elegir estilo -> clic en la tarjeta real de la portada");
g1.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "genero", genero: "no-existe" }) });
comprobar(clicsDeEstilo.join(",") === "flamenco", "un estilo que no esta en el catalogo -> ignorado");

// Sin portada, el repliegue es el selector unificado del panel AutoDJ (como en los botones).
const s1 = crearEntorno("?mando=ws://localhost:8124", { soloIds: ["autoDjGenreUnified"] });
s1.sockets[0].readyState = 1;
s1.sockets[0].emitir("open", {});
const selectorFalso = s1.sandbox.document.getElementById("autoDjGenreUnified");
const grupoElectronica = { tagName: "OPTGROUP", label: "🎛 Electrónica" };
const grupoMundo = { tagName: "OPTGROUP", label: "🌍 Mundo / Étnico" };
selectorFalso.options = [
  { value: "aleatorio", textContent: "🎲 Aleatorio", parentElement: selectorFalso },
  { value: "techno", textContent: "Techno", parentElement: grupoElectronica },
  { value: "flamenco", textContent: "Flamenco", parentElement: grupoMundo },
];
s1.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "pide-catalogo" }) });
const catalogoDelPanel = enviadosDe(s1.sockets[0]).pop();
comprobar(catalogoDelPanel.generos.length === 3 && catalogoDelPanel.generos[2].id === "flamenco",
  "sin portada, el catalogo sale del selector unificado del panel");
comprobar(
  catalogoDelPanel.generos.map((genero) => genero.grupo).join("|") === "Modos|🎛 Electrónica|🌍 Mundo / Étnico",
  "y cada estilo viaja con la categoría de su <optgroup> (los sueltos, «Modos»)"
);
s1.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "genero", genero: "flamenco" }) });
comprobar(selectorFalso.value === "flamenco" && selectorFalso.sucesos.indexOf("change") >= 0,
  "sin portada, elegir estilo mueve el selector y avisa del cambio");

console.log(fallos === 0 ? "\n✓ Puente del mando: §0 se sostiene." : "\n✗ " + fallos + " fallo(s).");
// 6) Panel de la URL (solo con ?mando=): pegar, recordar y recargar.
console.log("PANEL DE LA URL:");
const d = crearEntorno("?mando=ws://localhost:8124");
const botonPanel = d.creados.find((e) => e.id === "mandoBotonUrl");
const cajaPanel = d.creados.find((e) => e.id === "mandoPanelUrl");
comprobar(!!botonPanel && !!cajaPanel, "con ?mando= aparece el panel de la dirección");
// Plegado de verdad: con `display:none` en su estilo (con `hidden` + display:flex se veía siempre).
comprobar(cajaPanel ? /display:none/.test(cajaPanel.style.cssText) : false, "el panel arranca plegado");
cajaPanel.style.display = "none"; // lo que el navegador lee de ese cssText
botonPanel.emitir("click");
comprobar(cajaPanel.style.display === "flex", "pulsar «mando» lo despliega");
botonPanel.emitir("click");
comprobar(cajaPanel.style.display === "none", "y pulsarlo otra vez lo pliega");

const entradaUrl = d.creados.find((e) => e.etiqueta === "input");
comprobar(entradaUrl ? entradaUrl.value === "ws://localhost:8124" : false, "el campo trae la dirección en uso");

const botonGuardar = d.creados.find((e) => e.id === "mandoGuardarUrl");
entradaUrl.value = "wss://algo.trycloudflare.com";
botonGuardar.emitir("click");
comprobar(
  d.almacen.get("ravero.mando.url") === "wss://algo.trycloudflare.com",
  "guardar recuerda la dirección"
);
comprobar(
  d.location.href === "/?mando=wss%3A%2F%2Falgo.trycloudflare.com",
  "guardar recarga con la dirección nueva"
);

entradaUrl.value = "ws://10.0.0.2:8124#t=SEIS";
botonGuardar.emitir("click");
comprobar(
  d.location.href === "/?mando=ws%3A%2F%2F10.0.0.2%3A8124#t=SEIS",
  "al guardar, el token va al FRAGMENTO y no a la query"
);

const e1 = crearEntorno("?mando=recordar", {
  almacenInicial: { "ravero.mando.url": "wss://recordada.trycloudflare.com" },
});
comprobar(
  e1.sockets.length === 1 && e1.sockets[0].url === "wss://recordada.trycloudflare.com",
  "?mando=recordar usa la dirección guardada"
);

const e2 = crearEntorno("?mando=recordar");
comprobar(e2.sockets.length === 0, "?mando=recordar sin nada guardado no abre nada");

// 7) Fase 4: instrumento (txalaparta) y tempo sugerido.
console.log("INSTRUMENTO Y TEMPO (Fase 4):");
const f = crearEntorno("?mando=ws://localhost:8124", {
  cargarInstrumento: true,
  state: { bpm: 128, playing: true, autoComposerGenre: "techno" },
});
const sf = f.sockets[0];
sf.readyState = 1;
sf.emitir("open", {});
sf.emitir("message", { data: JSON.stringify({ v: 1, tipo: "golpe", mano: "der", velocidad: 0.7 }) });
comprobar(
  f.window.MandoMovil.golpes.length === 1 && f.window.MandoMovil.golpes[0].mano === "der",
  "un golpe se encola con su mano"
);
sf.emitir("message", { data: JSON.stringify({ v: 1, tipo: "golpe", velocidad: 5 }) });
comprobar(
  f.window.MandoMovil.golpes.length === 2
    && f.window.MandoMovil.golpes[1].velocidad === 1
    && f.window.MandoMovil.golpes[1].mano === "izq",
  "la velocidad se acota a [0,1] y la mano por defecto es izq"
);
sf.emitir("message", { data: JSON.stringify({ v: 1, tipo: "tempo", valor: 132 }) });
comprobar(f.window.MandoMovil.tempoSugerido === 132, "el tempo sugerido se guarda");
sf.emitir("message", { data: JSON.stringify({ v: 1, tipo: "tempo", valor: null }) });
comprobar(f.window.MandoMovil.tempoSugerido === null, "tempo null suelta la sugerencia");
sf.emitir("message", { data: JSON.stringify({ v: 1, tipo: "golpe", mano: "izq", velocidad: 0.5 }) });
sf.emitir("close", {});
comprobar(f.window.MandoMovil.golpes.length === 0, "al caer la conexión se vacía la cola de golpes");

// 8) El módulo del motor (mando-instrumento.js): §0 y cuantización a la corchea.
console.log("MÓDULO DEL INSTRUMENTO (Fase 4):");
const g0 = crearEntorno("", { cargarInstrumento: true });
comprobar(g0.window.MandoInstrumento === undefined, "sin ?mando= no existe window.MandoInstrumento");
comprobar(g0.cuadros.length === 0, "sin ?mando= no se programa ningún requestAnimationFrame");

const tiros = [];
const g = crearEntorno("?mando=ws://localhost:8124", {
  cargarInstrumento: true,
  state: { bpm: 120, playing: true, autoComposerGenre: "techno", nextNoteTime: 10, step: 3 },
});
g.window.rangoTempoDelGenero = () => ({ min: 130, max: 150 });
g.window.stepDuration = () => 0.125;
g.sandbox.audioCtx = { currentTime: 9.9 };
g.window.triggerInstrumentOneShotAt = (midi, t, dur, vel, opts) => {
  tiros.push({ midi: midi, t: t, dur: dur, vel: vel, opts: opts });
};
comprobar(typeof g.window.MandoInstrumento === "object", "con ?mando= existe window.MandoInstrumento");
const sg = g.sockets[0];
sg.readyState = 1;
sg.emitir("open", {});
sg.emitir("message", { data: JSON.stringify({ v: 1, tipo: "tempo", valor: 140 }) });
comprobar(g.window.MandoInstrumento.desvioDeTempo() === 6, "tempo dentro de rango → delta acotado a +6");
sg.emitir("message", { data: JSON.stringify({ v: 1, tipo: "tempo", valor: 200 }) });
comprobar(g.window.MandoInstrumento.desvioDeTempo() === 0, "tempo fuera del rango del género → se ignora");
sg.emitir("message", { data: JSON.stringify({ v: 1, tipo: "golpe", mano: "izq", velocidad: 0.6 }) });
bombear(g.cuadros, 3);
comprobar(tiros.length === 1 && tiros[0].midi === 36, "un golpe izq toca la tabla grave (36, su nota natural)");
// Llega a 9,9 s: su semicorchea más cercana (9,875) acaba de pasar → a la siguiente, 10,0 (30-09:
// siempre en la rejilla; sonar «ya» dejaba casi todos los golpes fuera de ella).
comprobar(
  tiros.length === 1 && Math.abs(tiros[0].t - 10) < 1e-9,
  "el golpe cuya semicorchea acaba de pasar cae en la siguiente: en la rejilla, no al llegar"
);
comprobar(
  tiros.length === 1 && tiros[0].opts.instrumentId === "txalaparta" && tiros[0].opts.trackId === "perc",
  "suena en la pista perc con el banco txalaparta"
);
comprobar(g.window.MandoMovil.golpes.length === 0, "la cola de golpes se vacía al tocarlos");
sg.emitir("message", { data: JSON.stringify({ v: 1, tipo: "golpe", mano: "der", velocidad: 0.6 }) });
bombear(g.cuadros, 3);
comprobar(tiros.length === 2 && tiros[1].midi === 43, "un golpe der toca la tabla aguda (43, su nota natural)");

// 9) Fase 6: el piano. La mano delante de la cámara del móvil toca el teclado de Ravero.
console.log("PIANO (Fase 6):");
// Tres teclas bastan: C, C# y D. El puente no inventa semitonos, los lee del layout de Ravero.
const PIANO_LAYOUT_FALSO = [
  { note: "C", type: "white", semitone: 0 },
  { note: "C#", type: "black", semitone: 1 },
  { note: "D", type: "white", semitone: 2 },
];
const notas = []; // lo que el puente le pide al instrumento de Ravero
const p = crearEntorno("?mando=ws://localhost:8124", {
  cargarInstrumento: true,
  state: { bpm: 120, playing: true, instrumentOctave: 4 },
});
p.window.PIANO_LAYOUT = PIANO_LAYOUT_FALSO;
p.window.warmupAudioFromUserGesture = () => {
  notas.push("warmup");
};
p.window.startInstrumentNote = (midi) => {
  notas.push("+" + midi);
};
p.window.stopInstrumentNote = (midi) => {
  notas.push("-" + midi);
};
const sp = p.sockets[0];
sp.readyState = 1;
sp.emitir("open", {});

// Con la octava de Ravero (4) el midi es 12 * 5 + semitono: la tecla 2 (D) suena en 62.
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 2, on: true, velocidad: 0.8 }) });
comprobar(notas.join(",") === "warmup,+62", "una nota enciende la tecla con el midi de la octava de Ravero");

// El relé reenvía: el mismo `on` no puede repetir el ataque de una tecla que ya suena.
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 2, on: true, velocidad: 0.8 }) });
comprobar(notas.join(",") === "warmup,+62", "un on repetido de la misma tecla no repite el ataque");

sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 2, on: false, velocidad: 0 }) });
comprobar(notas.join(",") === "warmup,+62,-62", "el off suelta el mismo midi");

// Cambio de tecla: la vieja se suelta y la nueva suena, cada una en su midi.
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 0, on: true, velocidad: 0.5 }) });
comprobar(notas.join(",") === "warmup,+62,-62,warmup,+60", "otra tecla suena en su propio midi");

// Ravero cambia de octava con la música: el off tiene que soltar el midi que SONÓ, no uno
// recalculado con la octava nueva (antes se quedaba colgado y las notas se amontonaban).
p.sandbox.state.instrumentOctave = 3;
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 0, on: false, velocidad: 0 }) });
comprobar(notas[notas.length - 1] === "-60", "aunque Ravero cambie de octava, el off suelta la nota que sonó (60, no 48)");
p.sandbox.state.instrumentOctave = 4;

// El teclado en fila (01-10): varios móviles, cada uno su octava. La tecla son semitonos desde el
// Do de la octava de Ravero (4 → 60): el móvil de la izquierda toca por debajo y los de la derecha, por encima.
const antesDeLaFila = notas.length;
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: -12, on: true }) });
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 31, on: true }) });
comprobar(notas.slice(antesDeLaFila).filter((nota) => nota !== "warmup").join(",") === "+48,+91", "el móvil de la izquierda toca una octava por debajo (48) y el tercero, dos y pico por encima (91)");
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: -12, on: false }) });
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 31, on: false }) });
// Fuera del teclado del mando (61, -25, 1.5, texto): se ignora, no se toca nada.
const antesDeBasura = notas.length;
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 61, on: true }) });
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: -25, on: true }) });
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 1.5, on: true }) });
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: "dos", on: true }) });
comprobar(notas.length === antesDeBasura, "una tecla fuera del teclado (61, -25, 1.5, texto) se ignora");

// Un `off` de algo que no suena no toca el instrumento.
const antesDeOffSuelto = notas.length;
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 1, on: false }) });
comprobar(notas.length === antesDeOffSuelto, "un off de una tecla que no suena no hace nada");

// Al caer la conexión se sueltan las notas del mando: ninguna puede quedar colgada.
sp.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 1, on: true }) });
sp.emitir("close", { code: 1006 });
comprobar(notas[notas.length - 1] === "-61", "al caer la conexión se suelta la nota del mando");

// Sin el instrumento cargado (Ravero a medio arrancar) una nota no tumba el puente.
const p5 = crearEntorno("?mando=ws://localhost:8124", { cargarInstrumento: true, state: { bpm: 120 } });
p5.window.PIANO_LAYOUT = PIANO_LAYOUT_FALSO;
p5.sockets[0].readyState = 1;
p5.sockets[0].emitir("open", {});
p5.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 0, on: true }) });
comprobar(p5.window.MandoMovil !== undefined, "sin startInstrumentNote, una nota no tumba el puente");

// Tope de 16 notas del mando a la vez (01-10: varios móviles en fila): si se pierden los «soltar», la más vieja se suelta sola.
const tope = crearEntorno("?mando=ws://localhost:8124", { cargarInstrumento: true, state: { bpm: 120, instrumentOctave: 4 } });
const LAYOUT_DE_DIEZ = Array.from({ length: 10 }, (_, semitono) => ({ note: "x", type: "white", semitone: semitono }));
tope.window.PIANO_LAYOUT = LAYOUT_DE_DIEZ;
const sonando = new Set();
tope.window.startInstrumentNote = (midi) => sonando.add(midi);
tope.window.stopInstrumentNote = (midi) => sonando.delete(midi);
tope.sockets[0].readyState = 1;
tope.sockets[0].emitir("open", {});
for (let tecla = 0; tecla < 18; tecla++) {
  tope.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: tecla, on: true, velocidad: 0.8 }) });
}
comprobar(
  sonando.size === 16 && !sonando.has(60) && !sonando.has(61) && sonando.has(77),
  "con los «soltar» perdidos, nunca suenan más de 16 notas del mando: se sueltan las más viejas"
);

// Y sin ?mando= el piano no existe: ni global, ni socket, ni listener.
const p6 = crearEntorno("");
comprobar(p6.window.MandoMovil === undefined, "sin ?mando= el piano no crea nada");

// REVERB Y DELAY POR SEPARADO (28-09): cada canal suma solo sobre SUS buses de envío.
console.log("REVERB Y DELAY (ruletas del mando web):");
function parametroFalso(valor) {
  return { value: valor };
}
function contextoDeAudioFalso() {
  const fuentes = [];
  return {
    fuentes: fuentes,
    createConstantSource() {
      const fuente = {
        offset: { value: 0 },
        // 12-10: la fuente en reposo no está enchufada (mando-desvio.js, enchufar/soltarSiSigueEnCero). `destino` es el
        // parámetro al que pertenece (enchufada o no); `conectadaA`, a qué está conectada de verdad ahora.
        conectadaA: null,
        get destino() { return this.conectadaA || this.__param || null; },
        connect(destino) { this.conectadaA = destino; },
        start() {},
        stop() {},
        disconnect() { this.conectadaA = null; },
      };
      fuentes.push(fuente);
      return fuente;
    },
  };
}
const busDelay = { gain: parametroFalso(0.5) };
const busReverb = { gain: parametroFalso(0.4) };
const busInstrumentos = { gain: parametroFalso(0.2) };
const e = crearEntorno("?mando=ws://localhost:8124", {
  cargarDesvio: true,
  fxDelayInput: busDelay,
  fxReverbInput: busReverb,
});
e.window.instrumentReverbSend = busInstrumentos;
e.sockets[0].readyState = 1;
e.sockets[0].emitir("open", {});
e.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "reverb", valor: 1 }) });
e.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "delay", valor: -1 }) });
comprobar(e.window.MandoMovil.desvios.reverb === 1 && e.window.MandoMovil.desvios.delay === -1, "el puente acepta los destinos reverb y delay");
const ctxFalso = contextoDeAudioFalso();
e.window.MandoDesvio.asegurarDesvioEnvios(ctxFalso);
comprobar(ctxFalso.fuentes.length === 9, "3 buses: envios y aire en los tres, reverb en dos, delay en uno (9 fuentes)");
bombear(e.cuadros, 400);
const reverbAplicado = e.window.MandoDesvio.aplicadoEnCanal("reverb");
const delayAplicado = e.window.MandoDesvio.aplicadoEnCanal("delay");
const cerca = (a, b) => Math.abs(a - b) < 1e-9;
comprobar(
  cerca(reverbAplicado.reverb, 1 * 0.4) && cerca(reverbAplicado.instrumentos, 1 * 0.2) && reverbAplicado.delay === 0,
  "reverb +1 DOBLA los buses de reverb (+100 %) y NO toca el delay"
);
comprobar(
  cerca(delayAplicado.delay, -1 * 0.5) && delayAplicado.reverb === 0 && delayAplicado.instrumentos === 0,
  "delay -1 deja el bus de delay SECO (resta el 100 %) y NO toca la reverb"
);
// Espacio a −1 encima del delay seco: la suma pediría −120 %, pero la ganancia no baja de cero
// (por debajo invertiría la fase del envío y sonaría igual de fuerte).
e.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "envios", valor: -1 }) });
bombear(e.cuadros, 400);
const delayConEspacio = e.window.MandoDesvio.aplicadoEnCanal("delay").delay + e.window.__desvioEnviosAplicado().delay;
comprobar(cerca(delayConEspacio, -0.5), "delay −1 y espacio −1 juntos dejan el bus en cero, nunca en negativo");
e.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "envios" }) });
bombear(e.cuadros, 400);
comprobar(
  e.window.__desvioEnviosAplicado().delay === 0 && e.window.__desvioAireAplicado().reverb === 0,
  "envios y aire siguen a cero: cada canal va por su nodo"
);
e.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "reverb" }) });
bombear(e.cuadros, 400);
comprobar(cerca(e.window.MandoDesvio.aplicadoEnCanal("reverb").reverb, 0), "soltar reverb desvanece a neutro");

// VOLUMEN POR GRUPO (28-09): cada grupo suma sobre la ganancia de SUS canales.
console.log("VOLUMEN POR GRUPO (ruletas del mando web):");
const canalFalso = (valor) => ({ gain: { gain: parametroFalso(valor) } });
const vol = crearEntorno("?mando=ws://localhost:8124", { cargarDesvio: true });
vol.window.channels = { kick: canalFalso(1), snare: canalFalso(0.8), bass: canalFalso(0.9), instrument: canalFalso(0.5) };
vol.window.instrumentOutSum = { gain: parametroFalso(1) };
vol.window.ChannelMixer = { isDrumLikeInstrument: (nombre) => /kick|snare|hat|clap/.test(nombre) };
vol.sockets[0].readyState = 1;
vol.sockets[0].emitir("open", {});
const ctxVolumen = contextoDeAudioFalso();
vol.window.MandoDesvio.asegurarDesvioEnvios(ctxVolumen);
const conectadosA = (param) => ctxVolumen.fuentes.filter((fuente) => fuente.destino === param).length;
comprobar(
  conectadosA(vol.window.channels.kick.gain.gain) === 1 && conectadosA(vol.window.channels.bass.gain.gain) === 1,
  "cada canal recibe UNA fuente: la de su grupo"
);
const fuenteDe = (param) => ctxVolumen.fuentes.find((fuente) => fuente.destino === param);
comprobar(
  fuenteDe(vol.window.channels.kick.gain.gain).conectadaA === null && fuenteDe(vol.window.channels.bass.gain.gain).conectadaA === null,
  "con la ruleta en el centro la fuente NO está enchufada al motor (no gasta)"
);
vol.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "bateria", valor: -1 }) });
vol.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "bajo", valor: 1 }) });
bombear(vol.cuadros, 400);
comprobar(
  fuenteDe(vol.window.channels.kick.gain.gain).conectadaA === vol.window.channels.kick.gain.gain
    && fuenteDe(vol.window.channels.instrument.gain.gain).conectadaA === null,
  "al mover la batería se enchufa la suya, y la de la melodía sigue suelta"
);
comprobar(
  cerca(fuenteDe(vol.window.channels.kick.gain.gain).offset.value, -1) &&
    cerca(fuenteDe(vol.window.channels.snare.gain.gain).offset.value, -0.8),
  "batería a tope abajo calla kick y snare (suma −su propio valor)"
);
comprobar(cerca(fuenteDe(vol.window.channels.bass.gain.gain).offset.value, 0.4 * 0.9), "bajo a tope arriba: +40 %");
comprobar(
  cerca(fuenteDe(vol.window.channels.instrument.gain.gain).offset.value, 0) &&
    cerca(fuenteDe(vol.window.instrumentOutSum.gain).offset.value, 0),
  "la melodía (canal instrument y cadena de instrumentos) no se mueve"
);
vol.sockets[0].emitir("close", { code: 1006 });
bombear(vol.cuadros, 400);
comprobar(cerca(fuenteDe(vol.window.channels.kick.gain.gain).offset.value, 0), "al caer la conexión, la batería vuelve sola");

// VOLUMEN MAESTRO (28-09): el mismo deslizador que el ratón. Desde el 12-07 los pasos son del 5 % de la POSICIÓN (como se
// oye: curva cuadrática hasta el nominal, que cae en el 90 %), no de la ganancia: MasterChain.valorDelVolumenEnLaPosicion.
console.log("VOLUMEN MAESTRO (mando web y botones del móvil):");
const volumen = crearEntorno("?mando=ws://localhost:8124", { state: { bpm: 120 }, cargarInstrumento: true });
const deslizador = volumen.sandbox.document.getElementById("headerMasterVol");
Object.assign(deslizador, { value: "0.8", min: "0", max: "1.5" });
{
  const cajaDelMaster = { window: {}, console: { log() {} }, module: { exports: {} } };
  require("vm").runInNewContext(fs.readFileSync(path.join(__dirname, "..", "..", "src", "core", "master-chain.js"), "utf8"), cajaDelMaster);
  volumen.window.MasterChain = cajaDelMaster.window.MasterChain;
}
volumen.sockets[0].readyState = 1;
volumen.sockets[0].emitir("open", {});
volumen.sockets[0].enviados.length = 0;
volumen.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "volumen", paso: 1 }) });
comprobar(deslizador.value === "0.89" && deslizador.sucesos.join(",") === "input,change", "subir: al escalón siguiente de la posición (80 → 85 %: 0,89) y su evento, como el ratón");
const estadoTrasSubir = volumen.sockets[0].enviados.map((texto) => JSON.parse(texto)).find((mensaje) => mensaje.tipo === "estado");
comprobar(!!estadoTrasSubir && estadoTrasSubir.volumen === 85, "y el móvil recibe el volumen nuevo al momento (85 %: el mismo porcentaje que la fachada)");
deslizador.value = "1.45";
volumen.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "volumen", paso: 1 }) });
comprobar(deslizador.value === "1.5", "subir llega hasta arriba, como el ratón (por encima del nominal empuja el limitador, sin recortar)");
volumen.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "volumen", paso: 1 }) });
comprobar(deslizador.value === "1.5", "y de ahí no pasa");
volumen.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "volumen", paso: -1 }) });
comprobar(deslizador.value === "1.25", "y baja un escalón: el empuje sobre el nominal son solo los dos de arriba");
for (let pulsacion = 0; pulsacion < 9; pulsacion += 1) volumen.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "volumen", paso: -1 }) });
comprobar(deslizador.value === "0.31", "diez pulsaciones abajo (50 %) quedan a −10 dB, no a medio recorrido de ganancia");
deslizador.value = "0.01";
volumen.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "volumen", paso: -1 }) });
comprobar(deslizador.value === "0", "bajar no pasa de 0");
volumen.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "volumen", paso: 20 }) });
comprobar(deslizador.value === "0", "un paso que no es +1 o -1 se ignora");

// RESONANCIA (28-09, rehecha 13-10): dB que se suman a la Q de la voz que nace, neutro 0.
console.log("RESONANCIA (ruleta del mando web):");
const res = crearEntorno("?mando=ws://localhost:8124", { cargarDesvio: true });
res.sockets[0].readyState = 1;
res.sockets[0].emitir("open", {});
comprobar(res.window.MandoDesvio.resonanciaExtraDb() === 0, "sin mover la ruleta, la voz no suma nada (neutro)");
res.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "resonancia", valor: 1 }) });
bombear(res.cuadros, 400);
comprobar(Math.abs(res.window.MandoDesvio.resonanciaExtraDb() - 8) < 1e-9, "a tope arriba, la voz suma +8 dB de Q (la Q de un lowpass va en dB)");
res.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "resonancia", valor: -1 }) });
bombear(res.cuadros, 400);
comprobar(Math.abs(res.window.MandoDesvio.resonanciaExtraDb() + 3) < 1e-9, "a tope abajo, −3 dB: más redondo");
res.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "resonancia" }) });
bombear(res.cuadros, 400);
comprobar(res.window.MandoDesvio.resonanciaExtraDb() === 0, "al soltar vuelve a 0");

// FILTRO POR OCTAVAS (29-09): antes era ±25 % en Hz y cerrar del todo no se oía.
console.log("FILTRO (ruleta del mando web):");
const fil = crearEntorno("?mando=ws://localhost:8124", {
  cargarDesvio: true,
  state: { bpm: 120, channels: { lead: { filterCutoff: 12000 }, sub: { filterCutoff: 800 } } },
});
fil.window.state = fil.sandbox.state; // en Ravero el estado es window.state
fil.sockets[0].readyState = 1;
fil.sockets[0].emitir("open", {});
const cutoffCon = (canal, valor) => {
  fil.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor }) });
  const base = fil.window.state.channels[canal].filterCutoff;
  return base + fil.window.MandoDesvio.desvioDeMando(canal);
};
comprobar(Math.abs(cutoffCon("lead", -1) - 750) < 1e-6, "a tope abajo cierra 4 octavas: 12 kHz → 750 Hz");
comprobar(Math.abs(cutoffCon("lead", -0.5) - 3000) < 1e-6, "a media ruleta, 2 octavas: 12 kHz → 3 kHz");
comprobar(Math.abs(cutoffCon("sub", 1) - 3200) < 1e-6, "a tope arriba abre 2 octavas: 800 Hz → 3,2 kHz");
comprobar(fil.window.MandoDesvio.desvioDeMando("sinCanal") > 0, "un canal sin cutoff propio parte de 12 kHz");
fil.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: 0 }) });
comprobar(fil.window.MandoDesvio.desvioDeMando("lead") === 0, "en el centro no desvía nada");

// PADS DE EFECTOS (28-09): el puente encola, el instrumento dispara por lista blanca.
console.log("PADS DE EFECTOS (mando web):");
const llamadas = [];
const pads = crearEntorno("?mando=ws://localhost:8124", { cargarInstrumento: true, state: { bpm: 120 } });
const relojDeAudio = { currentTime: 5 };
pads.sandbox.audioCtx = relojDeAudio;
pads.window.ensureDjScratch = { aDemanda: (tipo) => { llamadas.push("plato:" + tipo); return true; } };
pads.window.ensureGenreSignatureFx = { aDemanda: (nombre) => { llamadas.push("firma:" + nombre); return true; } };
pads.window.triggerDropImpact = (cuando, energia) => { llamadas.push("impacto:" + cuando.toFixed(2) + ":" + energia); };
const socketPads = pads.sockets[0];
socketPads.readyState = 1;
socketPads.emitir("open", {});
const pad = (efecto) => socketPads.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: efecto }) });
pad("baby");
pad("sirena");
pad("impacto");
bombear(pads.cuadros, 2);
comprobar(
  llamadas.join(",") === "plato:baby,firma:sirena,impacto:5.03:0.8",
  "cada pad llama a la función del módulo dueño (scratch, sirena, impacto)"
);
comprobar(pads.window.MandoMovil.disparos.length === 0, "la cola de pads se vacía al dispararlos");
pad("baby");
bombear(pads.cuadros, 2);
comprobar(llamadas.length === 3, "el mismo pad no se repite en el acto (el mensaje duplicado)");
relojDeAudio.currentTime = 5.5;
pad("baby");
bombear(pads.cuadros, 2);
comprobar(llamadas[llamadas.length - 1] === "plato:baby" && llamadas.length === 4, "pasado ese margen, vuelve a sonar");
pad("tapestop");
relojDeAudio.currentTime = 6;
pad("backspin");
bombear(pads.cuadros, 2);
comprobar(
  llamadas.filter((llamada) => /tapestop|backspin/.test(llamada)).length === 1,
  "tape stop y backspin: uno por compás (paran la música)"
);
pad("rm -rf");
pad("__proto__");
bombear(pads.cuadros, 2);
comprobar(llamadas.length === 5, "un efecto fuera de la lista blanca se ignora");
// «A veces puedo usar el mando sin darle al play y otras no» (01-10): un pad despierta el audio si
// duerme y, si el navegador no deja (nadie ha hecho clic en Ravero), se le dice al móvil.
const dormido = crearEntorno("?mando=ws://localhost:8124", { cargarInstrumento: true, state: { bpm: 120 } });
let despertares = 0;
dormido.window.warmupAudioFromUserGesture = () => { despertares += 1; };
const socketDormido = dormido.sockets[0];
socketDormido.readyState = 1;
socketDormido.emitir("open", {});
socketDormido.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pide-estado" }) });
comprobar(despertares === 0, "pedir el estado no despierta nada");
socketDormido.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "zap" }) });
socketDormido.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "airhorn" }) });
comprobar(despertares === 1, "un pad con el audio dormido lo despierta (una vez, no a cada toque)");
const avisosSinAudio = () => socketDormido.enviados.map((texto) => JSON.parse(texto)).filter((mensaje) => mensaje.tipo === "acuse" && mensaje.motivo === "sin-audio");
for (const temporizador of dormido.temporizadores.splice(0)) temporizador.fn();
comprobar(avisosSinAudio().length === 1, "si aun así no arranca (falta un clic en Ravero), el móvil se entera");
dormido.sandbox.audioCtx = { state: "running", currentTime: 1 };
socketDormido.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "zap" }) });
comprobar(despertares === 1, "con el audio en marcha no se despierta nada más");

// «Muchas veces no suenan» (01-10): dos toques seguidos que la red entrega JUNTOS son dos toques; el
// mismo mensaje repetido, uno. Y un pad que falla no deja el bucle (y con él todos los pads) muerto.
const padCuando = (efecto, t) => socketPads.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: efecto, t: t }) });
relojDeAudio.currentTime = 7;
llamadas.length = 0;
padCuando("zap", 5000);
padCuando("zap", 5180);
padCuando("zap", 5180);
bombear(pads.cuadros, 2);
comprobar(llamadas.join(",") === "firma:zap,firma:zap", "dos toques a 180 ms que llegan en el mismo fotograma suenan los dos (y el mensaje repetido, una vez)");
const drenarDeVerdad = pads.window.MandoMovil.disparos.shift;
pads.window.MandoMovil.disparos.shift = () => { throw new Error("un golpe roto"); };
padCuando("zap", 6000);
bombear(pads.cuadros, 1);
pads.window.MandoMovil.disparos.shift = drenarDeVerdad;
pads.window.MandoMovil.disparos.length = 0;
relojDeAudio.currentTime = 8;
llamadas.length = 0;
padCuando("airhorn", 7000);
bombear(pads.cuadros, 2);
comprobar(llamadas.join(",") === "firma:airhorn", "tras un fallo dentro del bucle, el siguiente pad sigue sonando (antes el mando se quedaba sordo hasta recargar)");
socketPads.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "zap" }) });
socketPads.emitir("close", { code: 1006 });
bombear(pads.cuadros, 2);
comprobar(!llamadas.includes("firma:zap"), "al caer la conexión, un pad pendiente no suena");

// PADS A TEMPO Y EN REDOBLE (29-09).
console.log("PADS A TEMPO, EN REDOBLE Y CON ACUSE:");
const tocados = [];
const rejillaPads = crearEntorno("?mando=ws://localhost:8124", {
  cargarInstrumento: true,
  // Paso 5 programado para 10,2 s; el audio va por 9,9. Un paso = 0,125 s (120 BPM).
  state: { bpm: 120, playing: true, nextNoteTime: 10.2, step: 5 },
});
const relojPads = { currentTime: 9.9 };
rejillaPads.sandbox.audioCtx = relojPads;
rejillaPads.window.stepDuration = () => 0.125;
const apuntar = (quien) => (nombre, opciones) => { tocados.push({ quien: quien + ":" + nombre, cuando: opciones && opciones.cuando, segundos: opciones && opciones.segundos }); return true; };
rejillaPads.window.ensureDjScratch = { aDemanda: apuntar("plato") };
rejillaPads.window.ensureGenreSignatureFx = { aDemanda: apuntar("firma") };
const socketRejillaPads = rejillaPads.sockets[0];
socketRejillaPads.readyState = 1;
socketRejillaPads.emitir("open", {});
const padCon = (efecto, extra) => socketRejillaPads.emitir("message", { data: JSON.stringify(Object.assign({ v: 1, tipo: "disparo", efecto: efecto }, extra || {})) });
padCon("zap");
bombear(rejillaPads.cuadros, 2);
comprobar(tocados.length === 1 && Math.abs(tocados[0].cuando - 9.95) < 1e-9, "un pad cae en su semicorchea más cercana (9,95), no «echado ahí»");
padCon("chirp", { retraso: 100 });
bombear(rejillaPads.cuadros, 2);
comprobar(Math.abs(tocados[1].cuando - 9.95) < 1e-9, "y con la red de por medio sigue en la rejilla, como la txalaparta");
padCon("reverseCrash");
bombear(rejillaPads.cuadros, 2);
// El próximo 1 es el paso 16 → 10,2 + 11 × 0,125 = 11,575; el reverse dura 1,6 s y acaba ahí.
comprobar(Math.abs(tocados[2].cuando + tocados[2].segundos - 11.575) < 1e-9 && Math.abs(tocados[2].segundos - 1.6) < 1e-9,
  "el reverse crash crece hasta desembocar justo en el próximo 1 del compás");

// Redoble: airhorn mantenido se repite cada negra hasta la suelta.
tocados.length = 0;
padCon("airhorn", { mantener: true });
bombear(rejillaPads.cuadros, 2);
comprobar(tocados.length === 1 && Math.abs(tocados[0].segundos - 0.45) < 1e-9, "airhorn mantenido: el primero ya dura lo del redoble (3,6 semicorcheas)");
relojPads.currentTime = 10.4; // a 0,05 s del siguiente (9,95 + 0,5 = 10,45)
bombear(rejillaPads.cuadros, 2);
comprobar(tocados.length === 2 && Math.abs(tocados[1].cuando - 10.45) < 1e-9, "mantenido, repite en la negra siguiente, en su sitio exacto");
bombear(rejillaPads.cuadros, 2);
comprobar(tocados.length === 2, "y no repite dos veces el mismo golpe");
socketRejillaPads.emitir("message", { data: JSON.stringify({ v: 1, tipo: "suelta-pad", efecto: "airhorn" }) });
relojPads.currentTime = 10.9;
bombear(rejillaPads.cuadros, 2);
comprobar(tocados.length === 2, "al soltar el pad, el redoble se calla");
padCon("zap", { mantener: true });
bombear(rejillaPads.cuadros, 2);
const antesDelTope = tocados.length;
relojPads.currentTime = 30;
bombear(rejillaPads.cuadros, 2);
comprobar(tocados.length === antesDelTope, "un redoble cuya suelta se perdió se calla solo (tope de 8 s)");
padCon("sirena", { mantener: true });
bombear(rejillaPads.cuadros, 2);
socketRejillaPads.emitir("close", { code: 1006 });
relojPads.currentTime = 31;
const antesDelCorte = tocados.length;
bombear(rejillaPads.cuadros, 4);
comprobar(tocados.length === antesDelCorte, "al caer la conexión, ningún pad se queda redoblando");

// Tape stop antes de tiempo: Ravero lo dice.
const acusePads = crearEntorno("?mando=ws://localhost:8124", { cargarInstrumento: true, state: { bpm: 120 } });
acusePads.sandbox.audioCtx = { currentTime: 5 };
acusePads.window.ensureDjScratch = { aDemanda: () => true };
const socketAcuse = acusePads.sockets[0];
socketAcuse.readyState = 1;
socketAcuse.emitir("open", {});
socketAcuse.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "tapestop" }) });
socketAcuse.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "backspin" }) });
bombear(acusePads.cuadros, 2);
const acusesDePad = socketAcuse.enviados.map((texto) => JSON.parse(texto)).filter((mensaje) => mensaje.tipo === "acuse");
comprobar(acusesDePad.length === 1 && acusesDePad[0].accion === "backspin" && acusesDePad[0].aceptada === false && acusesDePad[0].motivo === "espera",
  "un backspin antes de tiempo no se pierde en silencio: acuse «espera»");

// SEÑAL PARA EL ESCENARIO (29-09): el máster resumido en 16 bandas, solo mientras el móvil mira.
console.log("SEÑAL DEL ESCENARIO:");
const intervalos = [];
const conexionesMaster = [];
const analizadorFalso = {
  fftSize: 0,
  get frequencyBinCount() { return this.fftSize / 2; },
  getFloatFrequencyData(datos) { datos.fill(-55); },
};
const senal = crearEntorno("?mando=ws://localhost:8124", {
  cargarSenal: true,
  setInterval: (fn) => { intervalos.push(fn); return intervalos.length; },
  clearInterval: (numero) => { intervalos[numero - 1] = null; },
});
senal.window.audioCtx = { sampleRate: 48000, createAnalyser: () => analizadorFalso };
senal.window.masterBus = {
  connect: (nodo) => conexionesMaster.push(nodo),
  disconnect: (nodo) => conexionesMaster.splice(conexionesMaster.indexOf(nodo), 1),
};
const socketSenal = senal.sockets[0];
socketSenal.readyState = 1;
socketSenal.emitir("open", {});
const intervalosDelPuente = intervalos.length; // el vigilante del estado (ver ESTADO EMPUJADO)
comprobar(intervalos.length === intervalosDelPuente && conexionesMaster.length === 0, "sin que el móvil la pida, ni temporizador ni analizador");
socketSenal.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pide-senal", activa: true }) });
comprobar(intervalos.length === intervalosDelPuente + 1 && senal.window.MandoMovil.senal.activa(), "el móvil la pide: arranca el temporizador");
socketSenal.enviados.length = 0;
intervalos[intervalosDelPuente]();
const senalEnviada = socketSenal.enviados.map((texto) => JSON.parse(texto)).find((mensaje) => mensaje.tipo === "senal");
comprobar(
  !!senalEnviada && senalEnviada.bandas.length === 16 && senalEnviada.bandas.every((banda) => banda === 50) && senalEnviada.nivel === 50,
  "manda 16 bandas y el nivel en 0..99 (−55 dB, a medio camino entre −90 y −20 → 50)"
);
comprobar(conexionesMaster.length === 1, "el analizador cuelga del máster como derivación");
socketSenal.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pide-senal", activa: false }) });
comprobar(!senal.window.MandoMovil.senal.activa() && conexionesMaster.length === 0, "el móvil deja de mirar: se para y se desconecta del máster");
socketSenal.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pide-senal", activa: true }) });
socketSenal.emitir("close", { code: 1006 });
comprobar(!senal.window.MandoMovil.senal.activa(), "al caer la conexión, la señal se para sola");

// ESTADO EMPUJADO (29-09): el móvil ya no pregunta cada segundo; Ravero lo manda al cambiar.
console.log("ESTADO EMPUJADO:");
const vigilancias = [];
const estadoVigilado = { bpm: 124, autoComposerGenre: "techno", currentStep: 0, playing: true };
const vigilado = crearEntorno("?mando=ws://localhost:8124", {
  state: estadoVigilado,
  setInterval: (fn, espera) => { vigilancias.push({ fn: fn, espera: espera }); return vigilancias.length; },
  clearInterval: (numero) => { vigilancias[numero - 1] = null; },
});
let compasVigilado = 1;
vigilado.window.getBarBeatPosition = () => ({ bar: compasVigilado });
const socketVigilado = vigilado.sockets[0];
socketVigilado.readyState = 1;
socketVigilado.emitir("open", {});
const estadoAlAbrir = enviadosDe(socketVigilado).find((mensaje) => mensaje.tipo === "estado");
comprobar(!!estadoAlAbrir && estadoAlAbrir.empuja === true, "el estado dice `empuja`: el móvil ya no tiene que preguntar");
comprobar(vigilancias.length === 1 && vigilancias[0].espera === 250, "al abrir arranca el vigilante (local, 4 veces por segundo)");
const vigilar = (vueltas) => { for (let vuelta = 0; vuelta < vueltas; vuelta += 1) vigilancias[0].fn(); };
const estadosEnviados = () => enviadosDe(socketVigilado).filter((mensaje) => mensaje.tipo === "estado").length;
const estadosAlEmpezar = estadosEnviados();
estadoVigilado.currentStep = 5; // solo avanza la fase dentro del compás
vigilar(3);
comprobar(estadosEnviados() === estadosAlEmpezar, "si solo cambia la fase, no sale nada");
compasVigilado = 2;
vigilar(3);
comprobar(estadosEnviados() === estadosAlEmpezar + 1, "al cambiar de compás sale UN estado, no uno por vuelta");
estadoVigilado.playing = false;
vigilar(1);
const trasParar = enviadosDe(socketVigilado).filter((mensaje) => mensaje.tipo === "estado").pop();
comprobar(estadosEnviados() === estadosAlEmpezar + 2 && trasParar.sonando === false, "al parar la música, el móvil se entera en el acto");
socketVigilado.emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 0 }) });
compasVigilado = 3;
vigilar(3);
comprobar(estadosEnviados() === estadosAlEmpezar + 2, "sin móviles en la sala no se gasta relé");
socketVigilado.emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 1 }) });
vigilar(1);
comprobar(estadosEnviados() === estadosAlEmpezar + 3, "cuando vuelve un móvil, lo que cambió entre tanto sale en la siguiente vuelta");
socketVigilado.enviados.length = 0;
vigilar(120);
comprobar(socketVigilado.enviados.filter((texto) => texto === "ping").length === 1, "cada 120 vueltas (~30 s) sale un «ping» para el relé");
socketVigilado.emitir("message", { data: "pong" });
comprobar(socketVigilado.enviados.every((texto) => texto === "ping"), "y el «pong» se ignora sin contestar nada");
socketVigilado.emitir("close", { code: 1006 });
comprobar(vigilancias[0] === null, "al caer la conexión se para el vigilante");

// EL FILTRO EN TIEMPO REAL (29-09): la ruleta suma sobre el lowpass vivo del bus de música.
console.log("FILTRO EN EL BUS DE MÚSICA (se oye en el acto):");
const filtroBus = crearEntorno("?mando=ws://localhost:8124", { cargarDesvio: true });
filtroBus.window.musicSweepFilterNode = { frequency: parametroFalso(24000) };
filtroBus.sockets[0].readyState = 1;
filtroBus.sockets[0].emitir("open", {});
const ctxFiltro = Object.assign(contextoDeAudioFalso(), { sampleRate: 48000 });
filtroBus.window.MandoDesvio.asegurarDesvioEnvios(ctxFiltro);
const fuenteDelFiltro = ctxFiltro.fuentes.find((fuente) => fuente.destino === filtroBus.window.musicSweepFilterNode.frequency);
comprobar(!!fuenteDelFiltro, "el filtro de la ruleta cuelga del lowpass del bus de música");
filtroBus.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: -1 }) });
bombear(filtroBus.cuadros, 3);
comprobar(cerca(24000 + fuenteDelFiltro.offset.value, 1000), "a tope abajo cierra el bus 4 octavas desde 16 kHz: 1 kHz");
filtroBus.window.musicSweepFilterNode.frequency.value = 2000; // el motor está en un breakdown
filtroBus.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: 1 }) });
bombear(filtroBus.cuadros, 3);
comprobar(cerca(2000 + fuenteDelFiltro.offset.value, 24000), "a tope arriba abre el breakdown del motor hasta Nyquist");
filtroBus.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "filtro" }) });
bombear(filtroBus.cuadros, 600);
comprobar(cerca(fuenteDelFiltro.offset.value, 0), "al soltar vuelve a no sumar nada: el motor manda");

// CON RAVERO EN SEGUNDO PLANO (29-09): Chrome para los fotogramas; el mando sigue con temporizador.
console.log("CON LA PESTAÑA DE RAVERO OCULTA:");
const oculta = crearEntorno("?mando=ws://localhost:8124", {});
oculta.sandbox.document.hidden = true;
oculta.sockets[0].readyState = 1;
oculta.sockets[0].emitir("open", {});
oculta.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "filtro", valor: 1 }) });
const cuadrosAntes = oculta.cuadros.length;
oculta.temporizadores.length = 0;
oculta.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "filtro" }) });
comprobar(oculta.cuadros.length === cuadrosAntes && oculta.temporizadores.length === 1, "soltar con la pestaña oculta programa un temporizador, no un fotograma");
for (let vuelta = 0; vuelta < 600 && oculta.temporizadores.length > 0; vuelta += 1) {
  const temporizador = oculta.temporizadores.shift();
  msAdelantadosPorLosCuadros += temporizador.espera || 0; // el paso oculto también corre el reloj
  temporizador.fn();
}
comprobar(oculta.window.MandoMovil.desvios.filtro === 0, "y el filtro vuelve a neutro aunque Ravero no esté a la vista");

// A TIEMPO (29-09): la txalaparta sin el adelanto del secuenciador y el piano en su semicorchea.
console.log("A TIEMPO: TXALAPARTA Y PIANO EN LA REJILLA:");
const golpesATiempo = [];
const rejilla = crearEntorno("?mando=ws://localhost:8124", {
  cargarInstrumento: true,
  clearTimeout: () => {},
  // El secuenciador ya ha programado hasta 10,2 s (paso 5): el audio va por 9,9 s.
  state: { bpm: 120, playing: true, nextNoteTime: 10.2, step: 5, instrumentOctave: 4 },
});
rejilla.window.stepDuration = () => 0.125;
rejilla.sandbox.audioCtx = { currentTime: 9.9 };
rejilla.window.triggerInstrumentOneShotAt = (midi, t) => golpesATiempo.push(t);
rejilla.window.PIANO_LAYOUT = [{ note: "C", type: "white", semitone: 0 }, { note: "C#", type: "black", semitone: 1 }];
const notasATiempo = [];
rejilla.window.startInstrumentNote = (midi) => notasATiempo.push("on:" + midi);
rejilla.window.stopInstrumentNote = (midi) => notasATiempo.push("off:" + midi);
const socketRejilla = rejilla.sockets[0];
socketRejilla.readyState = 1;
socketRejilla.emitir("open", {});
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "golpe", mano: "izq", velocidad: 0.6 }) });
bombear(rejilla.cuadros, 3);
// Pasos hacia atrás desde el ancla: la semicorchea más cercana a 9,9 es 9,95 (paso 3), aún por sonar.
comprobar(golpesATiempo.length === 1 && Math.abs(golpesATiempo[0] - 9.95) < 1e-9, "el golpe cae en su semicorchea más cercana, no detrás del secuenciador");

// A LA SEMICORCHEA QUE SE TOCÓ (29-09): el móvil dice cuánto tarda la red y a qué hora tocó.
const golpeConRetraso = (retraso, extra) => JSON.stringify(Object.assign({ v: 1, tipo: "golpe", mano: "izq", velocidad: 0.6, retraso: retraso }, extra || {}));
socketRejilla.emitir("message", { data: golpeConRetraso(100) });
bombear(rejilla.cuadros, 3);
// Tocado a 9,8 → su semicorchea (9,825) pasó hace 80 ms: ya no se puede tocar → a la siguiente.
comprobar(Math.abs(golpesATiempo[1] - 9.95) < 1e-9, "con 100 ms de red, el golpe cuya semicorchea acaba de pasar cae en la siguiente (no suena al llegar, fuera de la rejilla)");
socketRejilla.emitir("message", { data: golpeConRetraso(250) });
bombear(rejilla.cuadros, 3);
// Tocado a 9,65 → su semicorchea (9,7) pasó hace 205 ms: ya no; a la siguiente de la rejilla.
comprobar(Math.abs(golpesATiempo[2] - 9.95) < 1e-9, "si su semicorchea pasó hace mucho, cae en la siguiente de la rejilla (no en tierra de nadie)");
socketRejilla.emitir("message", { data: golpeConRetraso(0, { t: 1000 }) });
socketRejilla.emitir("message", { data: golpeConRetraso(0, { t: 940 }) });
bombear(rejilla.cuadros, 3);
// El segundo llega a la vez que el primero pero se tocó 60 ms antes: tardó 60 ms de más.
comprobar(Math.abs(golpesATiempo[3] - 9.95) < 1e-9 && Math.abs(golpesATiempo[4] - 9.95) < 1e-9,
  "el golpe que tarda más que los otros (jitter) tampoco se sale de la rejilla");
// El knob devuelve lo de antes: con tolerancia, el que acaba de pasar suena ya.
rejilla.window.MANDO_TOLERANCIA_TARDE_S = 0.1;
socketRejilla.emitir("message", { data: golpeConRetraso(100) });
bombear(rejilla.cuadros, 3);
comprobar(Math.abs(golpesATiempo[5] - 9.905) < 1e-9, "con MANDO_TOLERANCIA_TARDE_S = 0,1 vuelve el «suena ya» de antes");
rejilla.window.MANDO_TOLERANCIA_TARDE_S = undefined;
const tablasTocadas = [];
rejilla.window.triggerInstrumentOneShotAt = (midi) => tablasTocadas.push(midi);
for (const tabla of [0, 1, 2, 3, 9]) socketRejilla.emitir("message", { data: golpeConRetraso(0, { tabla: tabla, mano: "der" }) });
bombear(rejilla.cuadros, 3);
comprobar(tablasTocadas.join(",") === "36,38,41,43,43", "cuatro tablas de la grave a la aguda; una tabla que no existe usa la mano");
rejilla.window.triggerInstrumentOneShotAt = (midi, t) => golpesATiempo.push(t);
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "eco", t: 1234.5 }) });
const ultimoEnviado = JSON.parse(socketRejilla.enviados[socketRejilla.enviados.length - 1]);
comprobar(ultimoEnviado.tipo === "eco" && ultimoEnviado.t === 1234.5, "el eco vuelve al móvil en el acto y con su hora tal cual");

rejilla.temporizadores.length = 0;
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 0, on: true, velocidad: 0.8 }) });
comprobar(notasATiempo.length === 0 && rejilla.temporizadores.length === 1, "la nota del piano no suena al llegar: espera a su semicorchea");
comprobar(Math.abs(rejilla.temporizadores[0].espera - 45) < 1e-6, "y la espera es hasta la semicorchea siguiente (9,95 s → 50 ms, menos 5 de margen)");
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 0, on: false, velocidad: 0 }) });
rejilla.temporizadores.shift().fn();
comprobar(notasATiempo.join(",") === "on:60", "soltada antes de sonar, suena igual al llegar su semicorchea");
comprobar(rejilla.temporizadores.length === 1, "y se programa su apagado un paso después");
rejilla.temporizadores.shift().fn();
comprobar(notasATiempo.join(",") === "on:60,off:60", "un toque rápido suena un paso y se apaga: no se pierde");

// EL PIANO A SU HORA EXACTA (12-11, «el piano parece que ahora no cae en el compás»): con el ordenador cargado
// el temporizador llegaba hasta 44 ms tarde. El sonido propio se programa en el reloj de audio, sin esperar.
rejilla.temporizadores.length = 0;
notasATiempo.length = 0;
const horasDelSonidoPropio = [];
const soltadasDelSonidoPropio = [];
rejilla.window.MandoTecladoSonido = {
  tocar: (midi, sonido, nivel, velocidad, ajustes, origen, horaDeAudio) => { horasDelSonidoPropio.push(horaDeAudio); return true; },
  soltar: (midi) => { soltadasDelSonidoPropio.push(midi); return true; },
  soltarTodo: () => {},
};
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 1, on: true, velocidad: 0.8, sonido: "piano" }) });
comprobar(horasDelSonidoPropio.length === 1 && Math.abs(horasDelSonidoPropio[0] - 9.95) < 1e-9 && rejilla.temporizadores.length === 0,
  "con sonido propio, la nota se programa en el reloj de audio a su semicorchea exacta (9,95), sin temporizador");
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 1, on: false, velocidad: 0 }) });
comprobar(soltadasDelSonidoPropio.length === 0 && rejilla.temporizadores.length === 1 && rejilla.temporizadores[0].espera >= 50,
  "soltada antes de su hora, no se corta: se apaga un paso después de sonar");
rejilla.temporizadores.shift().fn();
comprobar(soltadasDelSonidoPropio.length === 1, "y entonces se apaga");
delete rejilla.window.MandoTecladoSonido;

// EL DEDO QUE RESBALA (31-10): la nota de arrastre no espera y no deja atrás a la pisada que esperaba.
rejilla.temporizadores.length = 0;
notasATiempo.length = 0;
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 2, on: true, velocidad: 0.8 }) });
comprobar(notasATiempo.length === 0, "la pisada sigue esperando a su semicorchea");
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 4, on: true, velocidad: 0.8, deslizada: true }) });
comprobar(notasATiempo.join(",") === "on:62,on:64", "la nota de arrastre suena al llegar, y la pisada sale antes que ella");
rejilla.temporizadores.length = 0;
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 4, on: false, velocidad: 0 }) });
comprobar(notasATiempo.length === 2 && rejilla.temporizadores.length === 1 && rejilla.temporizadores[0].espera > 50, "una tecla apenas rozada dura su mínimo");
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 4, on: true, velocidad: 0.8, deslizada: true }) });
comprobar(notasATiempo.join(",") === "on:62,on:64,off:64,on:64", "volver a una tecla que aún suena la ataca otra vez");
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 2, on: false, velocidad: 0 }) });
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 4, on: false, velocidad: 0 }) });
rejilla.temporizadores.shift()?.fn();
rejilla.temporizadores.shift()?.fn();
rejilla.temporizadores.length = 0;

rejilla.sandbox.state.playing = false;
socketRejilla.emitir("message", { data: JSON.stringify({ v: 1, tipo: "nota", tecla: 1, on: true, velocidad: 0.8 }) });
comprobar(notasATiempo[notasATiempo.length - 1] === "on:61", "con la música parada no hay rejilla: la nota suena en el acto");

// EFECTOS QUE SE OYEN (29-09, «se notan pero no demasiado»): toda la mezcla y envíos propios.
console.log("EFECTOS QUE SE OYEN (filtro del máster, retornos, repeticiones y envíos propios):");
const conexionesDeAudio = [];
const nodoFalso = (nombre) => ({
  nombre: nombre,
  connect(destino) { conexionesDeAudio.push([nombre, destino.nombre || "?"]); },
  disconnect() {},
});
const lowpassMaster = { frequency: parametroFalso(18400), Q: parametroFalso(0.7) };
const fuerte = crearEntorno("?mando=ws://localhost:8124", {
  cargarDesvio: true,
  fxDelayInput: Object.assign(nodoFalso("entradaEco"), { gain: parametroFalso(1) }),
  fxReverbInput: Object.assign(nodoFalso("entradaReverb"), { gain: parametroFalso(1) }),
  masterPostFuzzLowpassNode: lowpassMaster,
});
fuerte.window.fxReverbWet = { gain: parametroFalso(0.1) };
fuerte.window.fxDelayWet = { gain: parametroFalso(0.15) };
fuerte.window.fxDelayFeedback = { gain: parametroFalso(0.32) };
fuerte.window.musicBus = nodoFalso("musica");
fuerte.window.drumsBus = nodoFalso("bateria");
const ctxFuerte = Object.assign(contextoDeAudioFalso(), {
  sampleRate: 48000,
  createGain() { const nodo = nodoFalso("envioPropio" + conexionesDeAudio.length); nodo.gain = { value: 0 }; return nodo; },
});
fuerte.sockets[0].readyState = 1;
fuerte.sockets[0].emitir("open", {});
fuerte.window.MandoDesvio.asegurarDesvioEnvios(ctxFuerte);
const offsetEn = (param) => ctxFuerte.fuentes.filter((fuente) => fuente.destino === param).reduce((suma, fuente) => suma + fuente.offset.value, 0);
const enviar = (destino, valor) => fuerte.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino, valor }) });
comprobar(
  fuerte.window.MandoDesvio.enviosPropios().length === 4 && fuerte.window.MandoDesvio.enviosPropios().every((envio) => envio.ganancia === 0),
  "el mando tiene sus envíos propios (música y batería → reverb y eco), a cero en reposo"
);
comprobar(
  conexionesDeAudio.filter(([, destino]) => destino === "entradaReverb" || destino === "entradaEco").length === 4,
  "y van a la entrada de la reverb y del eco"
);
enviar("filtro", -1);
bombear(fuerte.cuadros, 3);
comprobar(cerca(18400 + offsetEn(lowpassMaster.frequency), 1000), "el filtro cierra TODA la mezcla: el lowpass del máster baja a 1 kHz");
comprobar(cerca(offsetEn(lowpassMaster.Q), 1.5), "y le da resonancia al cerrar (+1,5 de Q), como un filtro de DJ");
enviar("resonancia", 1);
bombear(fuerte.cuadros, 3);
comprobar(cerca(offsetEn(lowpassMaster.Q), 13.5), "con la Resonancia a tope, el filtro cerrado del máster gana +12 dB de pico");
enviar("filtro", 0);
bombear(fuerte.cuadros, 3);
comprobar(cerca(offsetEn(lowpassMaster.Q), 0), "y con el Filtro suelto no hay pico: un lowpass abierto no silba sobre toda la mezcla");
enviar("resonancia", 0);
enviar("reverb", 1);
bombear(fuerte.cuadros, 3);
comprobar(cerca(0.1 + offsetEn(fuerte.window.fxReverbWet.gain), 1.0), "reverb a tope: el retorno sube a 1,0 (cola a ~−10 dB del seco, un lavado) aunque el estilo lo tenga bajo");
const propiosReverb = fuerte.window.MandoDesvio.enviosPropios().filter((envio) => envio.efecto === "reverb");
comprobar(propiosReverb.length === 2 && propiosReverb.every((envio) => cerca(envio.ganancia, 0.9)), "y abre sus envíos propios a la reverb (0,9)");
enviar("reverb", 0);
enviar("delay", 1);
bombear(fuerte.cuadros, 3);
comprobar(cerca(0.32 + offsetEn(fuerte.window.fxDelayFeedback.gain), 0.67), "eco a tope: más repeticiones (realimentación 0,32 → 0,67)");
comprobar(cerca(0.15 + offsetEn(fuerte.window.fxDelayWet.gain), 0.35), "y el retorno del eco sube a 0,35, como antes (el eco ya se oía)");
fuerte.window.fxDelayFeedback.gain.value = 0.7;
bombear(fuerte.cuadros, 3);
comprobar(0.7 + offsetEn(fuerte.window.fxDelayFeedback.gain) <= 0.85 + 1e-9, "la realimentación nunca pasa de 0,85: el eco no se desboca");
enviar("delay", -1);
bombear(fuerte.cuadros, 3);
comprobar(
  cerca(offsetEn(fuerte.window.fxDelayFeedback.gain), 0) && cerca(offsetEn(fuerte.window.fxDelayWet.gain), 0) &&
    fuerte.window.MandoDesvio.enviosPropios().every((envio) => envio.ganancia === 0),
  "hacia abajo no se tocan retorno, repeticiones ni envíos propios: solo se seca"
);
enviar("delay", 0);
enviar("envios", 1);
bombear(fuerte.cuadros, 3);
comprobar(
  fuerte.window.MandoDesvio.enviosPropios().every((envio) => cerca(envio.ganancia, 0.45)),
  "espacio a tope abre reverb y eco a la vez, a la mitad"
);
enviar("envios", 0);
// SALAS QUE NO PASAN POR LOS ENVÍOS y LO QUE NACE DESPUÉS DEL MANDO (13-10).
fuerte.window.drumRoomSend = { gain: parametroFalso(0.2) };
const salaDelGenero = parametroFalso(0.6);
fuerte.window.setConvolutionReverbForBar = Object.assign(() => {}, { retornoDelGenero: () => salaDelGenero });
fuerte.window.channels = { bassline: { gain: { gain: parametroFalso(0.8) } } };
ctxFuerte.currentTime = (Number(ctxFuerte.currentTime) || 0) + 60; // que toque rebuscar
enviar("reverb", -1);
enviar("bajo", -1);
bombear(fuerte.cuadros, 3);
comprobar(cerca(0.2 + offsetEn(fuerte.window.drumRoomSend.gain), 0) && cerca(0.6 + offsetEn(salaDelGenero), 0),
  "reverb abajo seca también la sala de la batería y la del género, que aparecieron después de montar");
comprobar(cerca(0.8 + offsetEn(fuerte.window.channels.bassline.gain.gain), 0), "y Bajo calla un canal que nació después de encender el mando");
enviar("reverb", 0);
enviar("bajo", 0);
// AISLADOR (13-10): dB sobre los filtros que create-audio-graph pone tras el paso alto (neutros a 0).
fuerte.window.AisladorDelMaster = { graves: { gain: parametroFalso(0) }, medios: { gain: parametroFalso(0) }, agudos: { gain: parametroFalso(0) } };
ctxFuerte.currentTime = (Number(ctxFuerte.currentTime) || 0) + 60;
enviar("graves", -1);
enviar("agudos", 1);
bombear(fuerte.cuadros, 3);
comprobar(cerca(offsetEn(fuerte.window.AisladorDelMaster.graves.gain), -40), "graves abajo del todo: −40 dB, la banda fuera (y en dB puede bajar de cero, no se recorta como una ganancia)");
comprobar(cerca(offsetEn(fuerte.window.AisladorDelMaster.agudos.gain), 6) && cerca(offsetEn(fuerte.window.AisladorDelMaster.medios.gain), 0), "agudos arriba: +6 dB; los medios, quietos");
enviar("graves", 0);
enviar("agudos", 0);

// EL FILTRO DE DOS CARAS Y LOS EFECTOS A TEMPO (06-10): paso alto del máster, picado y bombeo.
console.log("FILTRO DE DOS CARAS, PICADO Y BOMBEO:");
{
  const pasoAlto = { frequency: parametroFalso(20), Q: parametroFalso(1) };
  const curvasPorParametro = new Map();
  const ctxRitmo = Object.assign(contextoDeAudioFalso(), { sampleRate: 48000, currentTime: 10 });
  const crearFuente = ctxRitmo.createConstantSource;
  ctxRitmo.createConstantSource = () => {
    const fuente = crearFuente();
    Object.assign(fuente.offset, {
      setValueCurveAtTime(curva, cuando, duracion) { curvasPorParametro.get(fuente.destino).push({ curva: Array.from(curva), cuando, duracion }); },
      setTargetAtTime(valor) { this.value = valor; },
      cancelAndHoldAtTime() {},
    });
    const conectar = fuente.connect;
    fuente.connect = (destino) => { conectar.call(fuente, destino); if (!curvasPorParametro.has(destino)) curvasPorParametro.set(destino, []); };
    return fuente;
  };
  const ritmo = crearEntorno("?mando=ws://localhost:8124", { cargarDesvio: true, drumsBusPreGainNode: { gain: parametroFalso(1) } });
  ritmo.window.masterHighpassNode = pasoAlto;
  ritmo.window.musicDuckGainNode = { gain: parametroFalso(1) };
  ritmo.window.state = { playing: true, nextNoteTime: 10.05, playbackStepCounter: 18 }; // a mitad de pulso
  ritmo.window.stepDuration = () => 0.125; // 120 BPM
  ritmo.sockets[0].readyState = 1;
  ritmo.sockets[0].emitir("open", {});
  ritmo.window.MandoDesvio.asegurarDesvioEnvios(ctxRitmo);
  const offsetDe = (param) => ctxRitmo.fuentes.filter((fuente) => fuente.destino === param).reduce((suma, fuente) => suma + fuente.offset.value, 0);
  const mandarRitmo = (destino, valor) => ritmo.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino, valor }) });

  mandarRitmo("filtro", 1);
  bombear(ritmo.cuadros, 3);
  comprobar(cerca(20 + offsetDe(pasoAlto.frequency), 3000), "filtro a tope a la derecha: el paso alto del máster sube a 3 kHz (sin graves)");
  comprobar(cerca(offsetDe(pasoAlto.Q), 4), "con resonancia en el corte (+4 dB)");
  mandarRitmo("filtro", 0.5);
  bombear(ritmo.cuadros, 3);
  comprobar(cerca(20 + offsetDe(pasoAlto.frequency), Math.sqrt(20 * 3000)), "a media ruleta, a mitad de camino en octavas");
  mandarRitmo("filtro", -1);
  bombear(ritmo.cuadros, 3);
  comprobar(cerca(offsetDe(pasoAlto.frequency), 0) && cerca(offsetDe(pasoAlto.Q), 0), "hacia la izquierda el paso alto no se toca");
  mandarRitmo("filtro", 0);

  const curvasDe = (param) => curvasPorParametro.get(param) || [];
  mandarRitmo("picado", 1);
  bombear(ritmo.cuadros, 2);
  const picadoMusica = curvasDe(ritmo.window.musicDuckGainNode.gain).slice();
  const picadoBateria = curvasDe(ritmo.sandbox.drumsBusPreGainNode.gain);
  comprobar(picadoMusica.length > 0 && picadoBateria.length > 0, "el picado corta a la vez la música y la batería");
  // El pulso empezó en 10,05 − 2 × 0,125 = 9,8: las semicorcheas caen en 9,8 + k × 0,125.
  comprobar(picadoMusica.every(({ cuando }) => cerca(((cuando - 9.8) / 0.125) % 1, 0) || cerca(((cuando - 9.8) / 0.125) % 1, 1)), "cada corte cae en una semicorchea de la rejilla del motor");
  comprobar(picadoMusica.every(({ cuando }, indice) => indice === 0 || cuando > picadoMusica[indice - 1].cuando + picadoMusica[indice - 1].duracion), "las curvas no se pisan");
  const unCorte = picadoMusica[0].curva;
  comprobar(unCorte[0] === 0 && cerca(Math.min(...unCorte), -1) && unCorte[unCorte.length - 1] === 0, "a tope calla media semicorchea y vuelve a sonar sin escalón");
  comprobar(picadoMusica[picadoMusica.length - 1].cuando < 10.15 + 0.125, "solo programa lo que está a punto de sonar");
  mandarRitmo("picado", -1);
  ctxRitmo.currentTime = 10.3; // lo ya programado suena; la figura nueva entra en la siguiente
  bombear(ritmo.cuadros, 2);
  const tresillos = curvasDe(ritmo.window.musicDuckGainNode.gain).slice(picadoMusica.length);
  comprobar(tresillos.length > 0 && cerca(tresillos[0].duracion, 0.5 / 3 - 0.0005), "a la izquierda, tresillos: tres cortes por pulso");
  mandarRitmo("picado", 0);
  bombear(ritmo.cuadros, 2);

  const antesDelBombeo = curvasDe(ritmo.window.musicDuckGainNode.gain).length;
  const bateriaAntes = curvasDe(ritmo.sandbox.drumsBusPreGainNode.gain).length;
  mandarRitmo("bombeo", 1);
  ctxRitmo.currentTime = 10.7;
  bombear(ritmo.cuadros, 2);
  const bombeos = curvasDe(ritmo.window.musicDuckGainNode.gain).slice(antesDelBombeo);
  comprobar(bombeos.length > 0 && cerca(bombeos[0].duracion, 0.5 - 0.0005) && cerca(((bombeos[0].cuando - 9.8) / 0.5) % 1, 0), "el bombeo va a negras, en el pulso");
  comprobar(Math.abs(Math.min(...bombeos[0].curva) + 0.85) < 1e-6 && bombeos[0].curva[bombeos[0].curva.length - 1] > -0.02, "hunde la música al 15 % en el golpe y la deja volver");
  comprobar(curvasDe(ritmo.sandbox.drumsBusPreGainNode.gain).length === bateriaAntes, "y la batería no bombea: es la que empuja");
  mandarRitmo("picado", 1);
  ctxRitmo.currentTime = 11.2;
  bombear(ritmo.cuadros, 2);
  const juntas = curvasDe(ritmo.window.musicDuckGainNode.gain).filter(({ cuando }) => cuando >= 11.3);
  comprobar(juntas.length > 1, "picado y bombeo suenan a la vez");
  comprobar(juntas.every(({ curva }) => Math.min(...curva) >= -0.5 - 1e-6), "picado y bombeo a tope a la vez: cada uno a la mitad, la música nunca cruza el cero");
  mandarRitmo("picado", 0);
  // El tempo sube un pelo (12-24): el pulso siguiente cae 8 ms antes del final de la curva en curso y no se pierde.
  const antesDelCorrimiento = curvasDe(ritmo.window.musicDuckGainNode.gain).length;
  const ultimoBombeo = curvasDe(ritmo.window.musicDuckGainNode.gain).filter(({ duracion }) => duracion > 0.4).pop();
  const finDeLaCurva = ultimoBombeo.cuando + ultimoBombeo.duracion;
  const rejillaDeAntes = ritmo.window.state.nextNoteTime;
  ritmo.window.state.nextNoteTime = rejillaDeAntes - 0.008;
  ctxRitmo.currentTime = finDeLaCurva - 0.1;
  bombear(ritmo.cuadros, 2);
  const trasElCorrimiento = curvasDe(ritmo.window.musicDuckGainNode.gain)[antesDelCorrimiento];
  comprobar(Boolean(trasElCorrimiento) && trasElCorrimiento.cuando > finDeLaCurva && trasElCorrimiento.cuando - finDeLaCurva < 0.002, "si el tempo corre la rejilla unos ms, el pulso siguiente entra pegado y no se salta");
  ritmo.window.state.nextNoteTime = rejillaDeAntes;
  mandarRitmo("bombeo", 0);
  ritmo.window.state.playing = false;
  bombear(ritmo.cuadros, 2);
  comprobar(cerca(offsetDe(ritmo.window.musicDuckGainNode.gain), 0), "soltados (o sin música), vuelven a no sumar nada");
}

// JET Y LO-FI (06-10): cadenas en paralelo del máster que restan el seco en el mismo sitio.
console.log("JET Y LO-FI (el color del máster):");
{
  const conexiones = [];
  const parametro = (valor) => ({ value: valor, setTargetAtTime(objetivo) { this.value = objetivo; } });
  let contador = 0;
  const nodo = (tipo, extra) => Object.assign({
    tipo, id: tipo + contador++,
    connect(destino) { conexiones.push([this, destino, true]); },
    disconnect(destino) { conexiones.push([this, destino, false]); },
  }, extra);
  const ctxColor = Object.assign(contextoDeAudioFalso(), {
    currentTime: 1,
    createGain: () => nodo("ganancia", { gain: parametro(1) }),
    createBiquadFilter: () => nodo("filtro", { type: "", frequency: parametro(350), Q: parametro(1) }),
    createWaveShaper: () => nodo("curva", { curve: null, oversample: "none" }),
    createOscillator: () => nodo("oscilador", { frequency: parametro(440), start() {}, stop() {} }),
    createDelay: () => nodo("retardo", { delayTime: parametro(0) }),
  });
  const color = crearEntorno("?mando=ws://localhost:8124", { cargarDesvio: true });
  color.window.masterBus = nodo("masterBus");
  color.window.masterHighpassNode = nodo("pasoAlto", { frequency: parametro(20), Q: parametro(1) });
  color.window.state = { bpm: 120 };
  color.sockets[0].readyState = 1;
  color.sockets[0].emitir("open", {});
  color.window.MandoDesvio.asegurarDesvioEnvios(ctxColor);
  const conectadoAhora = (desde, hacia) => {
    let conectado = false;
    for (const [origen, destino, conecta] of conexiones) if (origen === desde && destino === hacia) conectado = conecta;
    return conectado;
  };
  const tomasDelMaster = () => [...new Set(conexiones.filter(([origen]) => origen === color.window.masterBus).map(([, destino]) => destino))].filter((destino) => conectadoAhora(color.window.masterBus, destino));
  const mandarColor = (destino, valor) => color.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino, valor }) });
  const devueltas = () => conexiones.filter(([, destino, conecta]) => conecta && destino === color.window.masterHighpassNode).map(([origen]) => origen);
  comprobar(tomasDelMaster().length === 0, "quieto, el máster no alimenta ninguna cadena (no paga nada)");
  // 12-10: quieto, las vueltas tampoco cuelgan del máster (Chrome recorría sus nodos en cada bloque); se cuelgan con la toma.
  comprobar(devueltas().length === 0, "quieto, ninguna vuelta cuelga del paso alto del máster (ni se recorre)");
  mandarColor("jet", 1);
  bombear(color.cuadros, 2);
  comprobar(devueltas().length === 5, "al girar, las cinco vueltas (seco restado, phaser, flanger, lo-fi, saturación) entran por el paso alto del máster");
  const [secoRestado, mezclaPhaser, mezclaFlanger, mezclaLofi] = devueltas();
  comprobar(tomasDelMaster().length === 5, "al girar el jet, el máster alimenta las cuatro cadenas y la resta del seco");
  comprobar(cerca(mezclaPhaser.gain.value, 0.5) && cerca(secoRestado.gain.value, -0.5) && cerca(mezclaFlanger.gain.value, 0), "jet a la derecha: phaser a medias con el seco (muescas hondas, mismo nivel)");
  mandarColor("jet", -1);
  bombear(color.cuadros, 2);
  comprobar(cerca(mezclaFlanger.gain.value, 0.5) && cerca(mezclaPhaser.gain.value, 0), "jet a la izquierda: flanger");
  mandarColor("jet", 0);
  mandarColor("lofi", 1);
  bombear(color.cuadros, 2);
  comprobar(cerca(mezclaLofi.gain.value, 1) && cerca(secoRestado.gain.value, -1), "lo-fi a tope: solo suena el efecto, el seco se resta entero");
  mandarColor("jet", 1);
  bombear(color.cuadros, 2);
  comprobar(secoRestado.gain.value >= -1 - 1e-9, "jet y lo-fi juntos: el seco nunca se resta más que entero (no se invierte)");
  mandarColor("jet", 0);
  mandarColor("lofi", -1);
  bombear(color.cuadros, 2);
  const filtrosDeRadio = conexiones.filter(([origen, destino, conecta]) => conecta && origen.tipo === "filtro" && destino.tipo === "filtro" && origen.frequency.value > 300).map(([origen, destino]) => [origen.frequency.value, destino.frequency.value]);
  comprobar(filtrosDeRadio.some(([grave, agudo]) => cerca(grave, 600) && cerca(agudo, 2500)), "lo-fi a la izquierda: la radio deja solo 600 Hz – 2,5 kHz");
  comprobar(mezclaLofi.gain.value > 1, "y devuelve el nivel que la banda quita");
  mandarColor("lofi", 0);
  color.window.MandoDesvio.desmontarDesvioEnvios();
  comprobar(tomasDelMaster().length === 0, "al desmontar, el máster suelta todas las tomas");
}

// RUIDO, FRENO Y TIRO DE ECO (13-10): gestos de mesa en paralelo del máster; mandan sobre el seco.
console.log("RUIDO, FRENO Y TIRO DE ECO (los gestos de mesa):");
{
  const conexiones = [];
  const parametro = (valor) => ({
    value: valor, eventos: [],
    setTargetAtTime(objetivo) { this.value = objetivo; this.__ultimo = objetivo; },
    setValueAtTime(valorNuevo, cuando) { this.eventos.push(["fijar", valorNuevo, cuando]); },
    linearRampToValueAtTime(valorNuevo, cuando) { this.eventos.push(["rampa", valorNuevo, cuando]); },
    cancelScheduledValues() {}, cancelAndHoldAtTime() {},
  });
  let contador = 0;
  const nodo = (tipo, extra) => Object.assign({
    tipo, id: tipo + contador++,
    connect(destino) { conexiones.push([this, destino, true]); },
    disconnect(destino) { conexiones.push([this, destino, false]); },
  }, extra);
  const ctxGestos = Object.assign(contextoDeAudioFalso(), {
    currentTime: 1, sampleRate: 1000,
    createGain: () => nodo("ganancia", { gain: parametro(1) }),
    createBiquadFilter: () => nodo("filtro", { type: "", frequency: parametro(350), Q: parametro(1) }),
    createWaveShaper: () => nodo("curva", { curve: null, oversample: "none" }),
    createOscillator: () => nodo("oscilador", { frequency: parametro(440), start() {}, stop() {} }),
    createDelay: () => nodo("retardo", { delayTime: parametro(0) }),
    createBuffer: (canales, largo) => ({ getChannelData: () => new Float32Array(largo) }),
    createBufferSource: () => nodo("fuente", { start() {}, stop() {} }),
    createChannelSplitter: () => nodo("divisor"),
    createChannelMerger: () => nodo("juntar"),
  });
  const gestos = crearEntorno("?mando=ws://localhost:8124", { cargarDesvio: true });
  gestos.window.masterBus = nodo("masterBus");
  gestos.window.masterHighpassNode = nodo("pasoAlto", { frequency: parametro(20), Q: parametro(1) });
  gestos.window.state = { bpm: 120 };
  gestos.sockets[0].readyState = 1;
  gestos.sockets[0].emitir("open", {});
  gestos.window.MandoDesvio.asegurarDesvioEnvios(ctxGestos);
  const mandar = (destino, valor) => gestos.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino, valor }) });
  const alPasoAlto = () => conexiones.filter(([, destino, conecta]) => conecta && destino === gestos.window.masterHighpassNode).map(([origen]) => origen);
  // 12-10: quietos, ni el color ni los gestos cuelgan del paso alto (Chrome recorría sus nodos); se cuelgan al usarlos.
  comprobar(alPasoAlto().length === 0, "quietos, ni el color ni los gestos cuelgan del paso alto del máster");
  const estado = () => gestos.window.MandoDesvio.secoDeLosGestos;
  mandar("ruido", 1);
  bombear(gestos.cuadros, 2);
  const devueltasFijas = alPasoAlto();
  comprobar(devueltasFijas.length === 5, "al usar un gesto cuelgan los suyos: ruido, seco restado, freno, tiro y anchura (el color, no)");
  const [salidaRuido, secoDeLosGestos, salidaFreno] = devueltasFijas;
  comprobar(!!salidaRuido && cerca(salidaRuido.gain.value, 0.3), "ruido a la derecha: el soplido entra (y su salida solo se conecta al pedirlo)");
  const banda = conexiones.find(([origen, destino]) => destino === salidaRuido && origen.tipo === "filtro")[0];
  comprobar(cerca(banda.frequency.value, 9000), "y a tope ha subido hasta 9 kHz");
  mandar("ruido", -1);
  bombear(gestos.cuadros, 2);
  comprobar(cerca(banda.frequency.value, 180) && cerca(salidaRuido.gain.value, 0.5), "ruido a la izquierda: viento grave (180 Hz)");
  comprobar(cerca(secoDeLosGestos.gain.value, 0), "el ruido suena encima: no quita música");
  mandar("ruido", 0);
  mandar("freno", 0.75);
  bombear(gestos.cuadros, 2);
  comprobar(cerca(secoDeLosGestos.gain.value, -1) && cerca(salidaFreno.gain.value, 0.5), "frenando: la música seca sale entera y suena la frenada (apagándose: √(1 − 0,75) = 0,5)");
  const retardoFreno = conexiones.find(([origen, destino]) => origen.tipo === "ganancia" && destino.tipo === "retardo" && destino.delayTime.eventos.length)[1];
  const rampas = retardoFreno.delayTime.eventos.filter(([tipo]) => tipo === "rampa");
  comprobar(rampas.length > 0 && cerca(rampas[0][1], 0.075), "el retardo crece a 0,75 s por segundo: suena a un cuarto de velocidad");
  mandar("freno", 0);
  bombear(gestos.cuadros, 2);
  comprobar(cerca(secoDeLosGestos.gain.value, 0) && cerca(salidaFreno.gain.value, 0), "al soltar (sin música sonando: sin rejilla) vuelve la música en vivo en el acto");
  // A tempo: sonando, con el próximo paso (el 3 del compás, semicorcheas de 0,125 s) a 2,1 s.
  gestos.window.state = { bpm: 120, playing: true, nextNoteTime: 2.1, step: 3 };
  gestos.window.stepDuration = () => 0.125;
  ctxGestos.currentTime = 2;
  comprobar(cerca(gestos.window.MandoDesvio.ritmo.siguientePulso(2), 2.225) && cerca(gestos.window.MandoDesvio.ritmo.siguienteUno(2), 3.725),
    "la rejilla: el siguiente pulso cae en el paso 4 y el siguiente uno en el 16");
  mandar("tiro", 1);
  bombear(gestos.cuadros, 2);
  const puerta = conexiones.find(([origen, destino]) => origen === gestos.window.masterBus && destino.tipo === "ganancia" && destino.gain.eventos.length)[1];
  comprobar(puerta.gain.eventos.some(([tipo, valor, cuando]) => tipo === "rampa" && valor === 1 && cerca(cuando, 2.23)), "tiro de eco: la puerta se abre en el siguiente pulso y guarda ese pulso entero");
  comprobar(gestos.window.MandoDesvio.secoDeLosGestos !== 1, "y la música sigue mientras suena el pulso capturado");
  ctxGestos.currentTime = 2.8;
  bombear(gestos.cuadros, 2);
  comprobar(gestos.window.MandoDesvio.secoDeLosGestos === 1 && cerca(secoDeLosGestos.gain.value, -1), "cuando entra la primera repetición, la música se va");
  mandar("jet", 1);
  bombear(gestos.cuadros, 2);
  const [secoDelColor, mezclaPhaser] = alPasoAlto().filter((origen) => !devueltasFijas.includes(origen));   // el color se cuelga al girar el jet
  comprobar(cerca(mezclaPhaser.gain.value, 0) && cerca(secoDelColor.gain.value, 0), "con el tiro llevándose el seco, el jet se aparta (si no, la música volvería en contrafase)");
  mandar("jet", 0);
  mandar("tiro", -1);
  bombear(gestos.cuadros, 2);
  comprobar(estado() === 0, "tiro a la izquierda (dub): el eco suena encima, la música sigue");
  mandar("tiro", 0);
  bombear(gestos.cuadros, 2);
  comprobar(estado() === 0, "al soltar el tiro la música vuelve y la cola se apaga sola");
  ctxGestos.currentTime = 2;
  mandar("freno", 1);
  bombear(gestos.cuadros, 2);
  mandar("freno", 0);
  bombear(gestos.cuadros, 2);
  comprobar(estado() === 1, "freno sonando: al soltar NO vuelve aún, espera al uno");
  ctxGestos.currentTime = 3.7;
  bombear(gestos.cuadros, 2);
  comprobar(estado() === 0 && cerca(secoDeLosGestos.gain.value, 0), "y en el uno del compás vuelve la música");

  // ANCHURA (13-10): el lado, sin graves, se suma a la izquierda y se resta a la derecha.
  const juntar = devueltasFijas.find((origen) => origen.tipo === "juntar");
  const factor = conexiones.find(([origen, destino]) => destino === juntar && origen.tipo === "ganancia" && origen.gain.value === 0)[0];
  const divisor = conexiones.find(([, destino]) => destino.tipo === "divisor")[1];
  const ladoSinGraves = conexiones.find(([, destino]) => destino === factor)[0];
  comprobar(ladoSinGraves.tipo === "filtro" && ladoSinGraves.frequency.value === 150, "anchura: al lado se le quitan los graves (el bombo y el bajo no se tocan)");
  mandar("anchura", -1);
  bombear(gestos.cuadros, 2);
  comprobar(cerca(factor.gain.value, -1) && conexiones.some(([origen, destino, conecta]) => origen === gestos.window.masterBus && destino === divisor && conecta),
    "anchura a la izquierda: se resta el lado entero (mono)");
  comprobar(estado() === 0, "y no quita música seca");
  mandar("anchura", 1);
  bombear(gestos.cuadros, 2);
  comprobar(cerca(factor.gain.value, 1), "a la derecha: el lado se duplica (más ancho)");
  mandar("freno", 1);
  bombear(gestos.cuadros, 2);
  comprobar(cerca(factor.gain.value, 0), "con el freno llevándose la música, la anchura no la devuelve por el lado");
  mandar("freno", 0);
  mandar("anchura", 0);
  ctxGestos.currentTime = 6;
  bombear(gestos.cuadros, 2);
  comprobar(cerca(factor.gain.value, 0), "al soltar, el estéreo vuelve a como venía");
}

// EL PLATO DE SCRATCH (29-09): el procesador lee por posición y el montaje traduce relojes.
async function probarPlato() {
  console.log("PLATO DE SCRATCH:");
  const mensajesAlWorklet = [];
  const conexionesDelPlato = [];
  const nodoConNombre = (nombre) => ({
    nombre: nombre,
    connect(destino) { conexionesDelPlato.push(nombre + "→" + (destino.nombre || "?")); },
    disconnect(destino) { conexionesDelPlato.push(nombre + "✂" + (destino ? destino.nombre || "?" : "todo")); },
  });
  class NodoDeWorkletFalso {
    constructor(ctx, nombre) {
      Object.assign(this, nodoConNombre("plato"));
      this.port = { postMessage: (mensaje) => mensajesAlWorklet.push(mensaje) };
    }
  }
  const plato = crearEntorno("?mando=ws://localhost:8124", {
    cargarPlato: true,
    cargarPermisos: true, // con la lista de quién queda, como en Ravero (19-11: «Apagar» con el dedo en el plato)
    clearTimeout: () => {},
    AudioWorkletNode: NodoDeWorkletFalso,
    URL: { createObjectURL: () => "blob:plato", revokeObjectURL: () => {} },
    Blob: class BlobFalso {},
    Array: Array,
    Float32Array: Float32Array,
    Infinity: Infinity,
  });
  const programadoEnElDuck = [];
  let cargasDelModulo = 0;
  const salidasDelPlato = [];
  const ctxPlato = {
    currentTime: 20,
    sampleRate: 1000,
    // Como el navegador: registrar dos veces el mismo procesador en un contexto falla.
    audioWorklet: { addModule: () => (cargasDelModulo += 1) > 1 ? Promise.reject(new Error("ng-plato is already registered")) : Promise.resolve() },
    // El limitador de los instrumentos en la radio (mando-puente.js, entradaDeLosInstrumentosEnLaRadio).
    createWaveShaper: () => Object.assign(nodoConNombre("limitador"), { curve: null, oversample: "none" }),
    createGain: () => { const salidaFalsa = Object.assign(nodoConNombre("salida"), { gain: { value: 0, setTargetAtTime(valor) { this.value = valor; } } }); salidasDelPlato.push(salidaFalsa); return salidaFalsa; },
    createConstantSource: () => Object.assign(nodoConNombre("duck"), {
      offset: {
        value: 0,
        cancelScheduledValues(cuando) { programadoEnElDuck.push(["cancelar", cuando]); },
        setTargetAtTime(valor, cuando) { programadoEnElDuck.push([valor, cuando]); },
      },
      start() {},
      stop() {},
    }),
  };
  plato.window.audioCtx = ctxPlato;
  plato.window.masterBus = { nombre: "master" };
  plato.window.musicBus = nodoConNombre("musicBus");
  plato.window.musicSweepFilterNode = { nombre: "barrido" };
  plato.window.musicDuckGainNode = { gain: { nombre: "duckDelMotor", value: 1 } };
  plato.window.ensureDjScratch = { vinilo: () => ({ length: 900, getChannelData: () => new Float32Array(900).fill(0.5) }) };
  const socketPlato = plato.sockets[0];
  socketPlato.readyState = 1;
  socketPlato.emitir("open", {});
  const alPlato = (dato) => socketPlato.emitir("message", { data: JSON.stringify(Object.assign({ v: 1, tipo: "plato" }, dato)) });
  const ultimos = (tipo) => mensajesAlWorklet.filter((mensaje) => mensaje.tipo === tipo);
  alPlato({ puntos: [[1000, 0.1]] });
  comprobar(mensajesAlWorklet.length === 0 && !plato.window.MandoMovil.plato.montado(), "sin abrir el plato no se monta nada (ni worklet ni nodos)");
  alPlato({ abierto: true });
  await new Promise((listo) => setTimeout(listo, 0));
  const disco = ultimos("disco")[0];
  comprobar(plato.window.MandoMovil.plato.montado() && plato.window.MandoMovil.plato.fuente() === "musica",
    "al abrirlo se monta el worklet, y por defecto rasca la música");
  comprobar(conexionesDelPlato.includes("musicBus→plato") && conexionesDelPlato.includes("salida→barrido") && conexionesDelPlato.includes("duck→duckDelMotor"),
    "música: graba musicBus, suena DESPUÉS del duck (en el barrido) y el duck del mando suma sobre el del motor");
  comprobar(disco && disco.datos.length === 1800 && Math.abs(disco.datos[100 + 450] - 0.5) < 0.05 && Math.abs(disco.finDelSonido - 1000 / 1800) < 1e-9,
    "y tiene listo el disco del vinilo: una vuelta con el «aaah» a 0,1 s");
  const listos = socketPlato.enviados.map((texto) => JSON.parse(texto)).filter((mensaje) => mensaje.tipo === "plato-listo");
  comprobar(listos.length === 1 && listos[0].ok === true && listos[0].fuente === "musica",
    "y le contesta al móvil que el plato está listo (así el móvil sabe que este Ravero lo tiene)");
  alPlato({ puntos: [[1000, 0.1], [1030, 0.12]], fader: [[1030, 1]] });
  const puntos = ultimos("puntos")[0];
  // El último punto se toca con el tránsito medido más el colchón: llegada (20) + 0,06.
  comprobar(puntos && Math.abs(puntos.puntos[1][0] - 20.06) < 1e-9 && Math.abs(puntos.puntos[0][0] - 20.03) < 1e-9,
    "los puntos pasan al reloj de audio con un retraso fijo (tránsito + 60 ms de colchón), respetando su separación");
  const toque = ultimos("toque")[0];
  comprobar(toque && Math.abs(toque.t - 20.03) < 1e-9 && toque.vueltas === 0.1, "el primer lote es un toque: con su momento y la aguja");
  comprobar(programadoEnElDuck.some(([valor, cuando]) => valor === -1 && Math.abs(cuando - 20.03) < 1e-9), "y la canción se calla justo en ese momento (duck a 0)");
  ctxPlato.currentTime = 20.2;
  alPlato({ puntos: [[1100, 0.05]] }); // llega 0,1 s más tarde de lo que tocaba: jitter
  const tarde = ultimos("puntos")[1];
  comprobar(tarde && Math.abs(tarde.puntos[0][0] - 20.13) < 1e-9, "un lote que se retrasa por la red no retrasa el gesto: sigue en su sitio");
  comprobar(ultimos("toque").length === 1, "mientras el dedo sigue, no hay toques nuevos");
  alPlato({ suelta: { t: 1150, vueltas: 0.0 } });
  const suelta = ultimos("suelta")[0];
  comprobar(suelta && Math.abs(suelta.t - 20.18) < 1e-9 && suelta.vueltas === 0, "soltar el disco llega con su hora y dónde quedó la aguja");
  // 0,1 vueltas hasta el ancla: 0,1 × 1,8 + 0,125 de arranque = 0,305 s → la canción vuelve a 20,485.
  comprobar(programadoEnElDuck.some(([valor, cuando]) => valor === 0 && Math.abs(cuando - 20.485) < 1e-9),
    "la canción vuelve justo cuando el release llega al momento en que se tocó");
  // Soltado con el disco en marcha (patinando, o lanzado): sale a esa velocidad y llega antes.
  ctxPlato.currentTime = 21;
  alPlato({ puntos: [[2000, 0.3]] });
  alPlato({ suelta: { t: 2050, vueltas: 0.2, velocidad: 1 / 1.8 } });
  const sueltaLanzada = ultimos("suelta").pop();
  comprobar(sueltaLanzada && Math.abs(sueltaLanzada.velocidad - 1 / 1.8) < 1e-9, "la suelta lleva la velocidad a la que iba el disco");
  // 0,1 vueltas ya a 33⅓: 0,18 s, sin arranque → la canción vuelve a 21,06 + 0,18.
  comprobar(programadoEnElDuck.some(([valor, cuando]) => valor === 0 && Math.abs(cuando - 21.24) < 1e-6),
    "y la canción vuelve antes: el disco no arrancó desde parado");
  alPlato({ fuente: "vinilo", abierto: true });
  comprobar(plato.window.MandoMovil.plato.fuente() === "vinilo" && conexionesDelPlato.includes("musicBus✂plato") && ultimos("fuente").pop().fuente === "vinilo",
    "cambiar al vinilo deja de grabar la música");
  // Tu voz como disco: sin grabación se dice por qué; con ella, la voz entra en el disco.
  const listosAntes = socketPlato.enviados.length;
  alPlato({ fuente: "voz", abierto: true });
  const sinVoz = socketPlato.enviados.slice(listosAntes).map((t) => JSON.parse(t)).find((m) => m.tipo === "plato-listo");
  comprobar(sinVoz && sinVoz.ok === false && sinVoz.motivo === "sin-voz" && plato.window.MandoMovil.plato.fuente() === "vinilo",
    "voz sin grabar: el plato lo dice («sin-voz») y sigue con lo que tenía");
  const vozFalsa = new Float32Array(1600).fill(0.7); // 0,1 s a 16 kHz
  plato.window.MandoMovil.voz = { buffer: () => ({ sampleRate: 16000, getChannelData: () => vozFalsa }) };
  alPlato({ fuente: "voz", abierto: true });
  const discoDeVoz = ultimos("disco").pop();
  comprobar(plato.window.MandoMovil.plato.fuente() === "voz" && discoDeVoz && Math.abs(discoDeVoz.datos[100 + 50] - 0.7) < 0.05 && ultimos("fuente").pop().fuente === "vinilo",
    "con tu voz grabada, el disco del plato es tu voz (y se rasca como un vinilo)");
  // Una voz larga (30-09, «no suenan enteras si son largas»): 5 s no caben en una vuelta de 1,8 s.
  const vozLarga = new Float32Array(5 * 16000).fill(0.7);
  plato.window.MandoMovil.voz = { buffer: () => ({ sampleRate: 16000, getChannelData: () => vozLarga }) };
  const listosAntesDeLaLarga = socketPlato.enviados.length;
  plato.window.MandoMovil.plato.alNuevaVoz(0);
  const discoLargo = ultimos("disco").pop();
  const listoConLaLarga = socketPlato.enviados.slice(listosAntesDeLaLarga).map((t) => JSON.parse(t)).find((m) => m.tipo === "plato-listo");
  comprobar(discoLargo && discoLargo.vueltas === 3 && discoLargo.datos.length === 5400 && Math.abs(discoLargo.datos[100 + 4900] - 0.7) < 0.05
    && Math.abs(discoLargo.finDelSonido - 5100 / 5400) < 1e-9,
    "una voz de 5 s entra ENTERA: el disco tiene las tres vueltas que necesita");
  comprobar(listoConLaLarga && listoConLaLarga.ok === true && listoConLaLarga.vueltas === 3 && Math.abs(listoConLaLarga.finDelSonido - 5100 / 5400) < 1e-9,
    "y el móvil sabe cuántas vueltas tiene el disco y dónde acaba la voz");
  // Una GRABACIÓN en el disco (01-10): mientras se descifra, «cargando»; al tenerla, sus primeros segundos al disco.
  let alTenerLaPista = null;
  let pistaDescifrada = null;
  plato.window.MandoMovil.pistas = { paraElPlato: (ctx, archivo, segundos, alTenerla) => { alTenerLaPista = alTenerla; return archivo === "discurso.webm" && segundos > 14 ? pistaDescifrada : null; } };
  const antesDeLaPista = socketPlato.enviados.length;
  alPlato({ fuente: "pista", pista: "discurso.webm", abierto: true });
  const cargando = socketPlato.enviados.slice(antesDeLaPista).map((t) => JSON.parse(t)).find((m) => m.tipo === "plato-listo");
  comprobar(cargando && cargando.ok === false && cargando.motivo === "cargando-pista" && plato.window.MandoMovil.plato.fuente() === "voz", "una grabación que aún se descifra: el plato dice «cargando» y sigue con lo que tenía");
  pistaDescifrada = new Float32Array(2000).fill(0.5);
  const antesDeTenerla = socketPlato.enviados.length;
  alTenerLaPista();
  const discoDePista = ultimos("disco").pop();
  const listoConLaPista = socketPlato.enviados.slice(antesDeTenerla).map((t) => JSON.parse(t)).find((m) => m.tipo === "plato-listo");
  comprobar(plato.window.MandoMovil.plato.fuente() === "pista" && discoDePista.vueltas === 2 && Math.abs(discoDePista.datos[100 + 1000] - 0.5) < 0.05 && listoConLaPista && listoConLaPista.ok === true && listoConLaPista.fuente === "pista",
    "descifrada, la grabación está en el disco (dos vueltas para 2 s) y el móvil lo sabe");
  alPlato({ fuente: "pista", abierto: true });
  comprobar(ultimos("disco").pop() === discoDePista, "recordarle el plato con la misma grabación no vuelve a montar el disco");
  // El volumen del disco (01-10): en automático, lo que hay en el disco se iguala al nivel de una voz de pad; el regulador va encima.
  const nivelDelPlato = () => salidasDelPlato[salidasDelPlato.length - 1].gain.value;
  comprobar(Math.abs(nivelDelPlato() - 0.3 / 0.5) < 1e-6, "en automático, una grabación a 0,5 de nivel medio se lleva a 0,3 (×0,6): todas se rascan igual de altas");
  alPlato({ auto: false });
  comprobar(Math.abs(nivelDelPlato() - 1) < 1e-9, "sin automático, suena como está grabada");
  alPlato({ volumen: 0.35 });
  comprobar(Math.abs(nivelDelPlato() - 0.25) < 1e-9, "el regulador a la mitad de donde nace: un cuarto de ganancia (−12 dB)");
  alPlato({ volumen: 9, auto: true });
  comprobar(Math.abs(nivelDelPlato() - 0.6 * (1 / 0.7) * (1 / 0.7)) < 1e-6, "a tope (+6 dB) y otra vez en automático; un valor fuera de rango se acota");
  alPlato({ volumen: 0.7 });
  socketPlato.emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 0 }) });
  // Tras el «parar» llega el «fin» (01-10): el procesador deja de vivir al desmontarse.
  comprobar(mensajesAlWorklet[mensajesAlWorklet.length - 2].tipo === "parar" && mensajesAlWorklet[mensajesAlWorklet.length - 1].tipo === "fin"
    && !plato.window.MandoMovil.plato.montado(),
    "sin móviles en la sala, el plato se calla, se desmonta y su procesador termina");
  // Volver a abrirlo en el mismo contexto (30-09, «ng-plato is already registered»): no se recarga.
  alPlato({ fuente: "musica", abierto: true });
  await new Promise((listo) => setTimeout(listo, 0));
  comprobar(cargasDelModulo === 1 && plato.window.MandoMovil.plato.montado(),
    "al volver a abrirlo en el mismo contexto se monta sin volver a cargar el módulo (no falla «already registered»)");

  // EN RADIO (30-09, «el navegador no puede con el plato»): lo que suena es el reproductor de la
  // radio, en OTRO contexto; los buses del directo no valen ahí y conectarse a ellos revienta.
  let cargasEnRadio = 0;
  const ctxDeRadio = Object.assign({}, ctxPlato, { audioWorklet: { addModule: () => { cargasEnRadio += 1; return Promise.resolve(); } } });
  plato.window.RadioEstado = {
    activo: true,
    playbackCtx: ctxDeRadio,
    masterGain: nodoConNombre("masterDeRadio"),
    duckDelMando: { gain: { nombre: "duckDeRadio", value: 1 } },
    entradaDelMando: { nombre: "entradaDeRadio" },
  };
  // Como en el navegador: un nodo del directo no admite conexiones desde otro contexto.
  plato.window.musicSweepFilterNode = { nombre: "barrido", context: ctxPlato };
  plato.window.musicBus = Object.assign(nodoConNombre("musicBus"), { context: ctxPlato });
  const conexionesAntesDeRadio = conexionesDelPlato.length;
  const listosAntesDeRadio = socketPlato.enviados.length;
  alPlato({ fuente: "musica", abierto: true });
  await new Promise((listo) => setTimeout(listo, 0));
  const conexionesEnRadio = conexionesDelPlato.slice(conexionesAntesDeRadio);
  const listoEnRadio = socketPlato.enviados.slice(listosAntesDeRadio).map((t) => JSON.parse(t)).find((m) => m.tipo === "plato-listo");
  comprobar(cargasEnRadio === 1 && listoEnRadio && listoEnRadio.ok === true
    && conexionesEnRadio.includes("masterDeRadio→plato") && conexionesEnRadio.includes("salida→entradaDeRadio") && conexionesEnRadio.includes("duck→duckDeRadio")
    && !conexionesEnRadio.includes("musicBus→plato") && !conexionesEnRadio.includes("salida→barrido"),
    "con la radio puesta el plato se monta en SU contexto: graba su mezcla, la calla en su duck y entra detrás");
  plato.window.RadioEstado = null;
  alPlato({ abierto: false });
  // «APAGAR» CON UN MÓVIL EN EL PLATO (19-11, auditoría): la lista de permisos seguía con él dentro (sin presencia nueva),
  // el plato no se desmontaba y su aparte sobre el duck dejaba la canción muda hasta recargar.
  socketPlato.emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 1, moviles: [{ id: "m1", nivel: "admin" }] }) });
  alPlato({ fuente: "musica", abierto: true, origen: { id: "m1", nivel: "admin" } });
  await new Promise((listo) => setTimeout(listo, 0));
  const montadoConElMovil = plato.window.MandoMovil.plato.montado();
  plato.window.MandoMovil.desconectar();
  comprobar(montadoConElMovil && !plato.window.MandoMovil.plato.montado(), "al apagar el mando con un móvil en el plato, el plato se desmonta (la canción no se queda muda)");

  // El procesador, con un reloj falso de 1000 muestras por segundo.
  function procesadorNuevo() {
    let Procesador = null;
    const ambito = {
      AudioWorkletProcessor: class { constructor() { this.port = {}; } },
      registerProcessor: (nombre, clase) => { Procesador = clase; },
      sampleRate: 1000,
      currentTime: 0,
      Math: Math,
      Float32Array: Float32Array,
      Boolean: Boolean,
    };
    vm.createContext(ambito);
    vm.runInContext(plato.window.MandoMovil.plato.fuenteDelWorklet, ambito);
    const procesador = new Procesador();
    const bloque = (desde, entrada) => {
      ambito.currentTime = desde;
      const salida = [new Float32Array(128), new Float32Array(128)];
      const canal = entrada ? Float32Array.from({ length: 128 }, (_, i) => entrada(desde + i / 1000)) : null;
      procesador.process(canal ? [[canal, canal]] : [[]], [salida]);
      return salida[0].reduce((suma, valor) => suma + Math.abs(valor), 0) / 128;
    };
    return { procesador, bloque };
  }

  console.log("PLATO: EL VINILO (v1):");
  const vinilo = procesadorNuevo();
  const rampa = new Float32Array(1800);
  for (let i = 0; i < 1800; i += 1) rampa[i] = Math.sin(i * 0.9); // un disco con sonido en toda la vuelta
  vinilo.procesador.recibir({ tipo: "fuente", fuente: "vinilo" });
  vinilo.procesador.recibir({ tipo: "disco", datos: rampa, finDelSonido: 0.5 });
  comprobar(vinilo.bloque(0) === 0, "sin tocar el disco, el plato no suena");
  vinilo.procesador.recibir({ tipo: "toque", t: 0, vueltas: 0 });
  vinilo.procesador.recibir({ tipo: "puntos", puntos: [[0, 0], [0.5, 0.1], [1, 0]] });
  comprobar(vinilo.bloque(0.1) > 0.05, "el dedo moviendo el disco hace sonar el vinilo");
  comprobar(vinilo.bloque(0.6) > 0.05, "y hacia atrás también suena (lee el mismo disco al revés)");
  vinilo.procesador.recibir({ tipo: "puntos", puntos: [[1.2, 0.3], [2, 0.3]] });
  vinilo.bloque(1.2);
  comprobar(vinilo.bloque(1.6) < 0.005, "con el disco quieto bajo el dedo, silencio (la aguja parada no suena)");
  vinilo.procesador.recibir({ tipo: "fader", puntos: [[2.1, 0]] });
  vinilo.procesador.recibir({ tipo: "puntos", puntos: [[2.1, 0.3], [2.6, 0.35]] });
  vinilo.bloque(2.1);
  comprobar(vinilo.bloque(2.3) < 0.005, "con el crossfader cerrado, el gesto no se oye (el corte)");
  vinilo.procesador.recibir({ tipo: "fader", puntos: [[2.7, 1]] });
  vinilo.procesador.recibir({ tipo: "suelta", t: 2.7, vueltas: 0.35 });
  vinilo.bloque(2.7);
  comprobar(vinilo.bloque(2.9) > 0.05, "al soltarlo antes del final del sonido, el disco arranca y suena lo que queda (release)");
  vinilo.bloque(3.3); vinilo.bloque(3.5);
  comprobar(vinilo.bloque(3.7) < 0.005, "y al acabar el sonido se calla solo, sin repetirlo en cada vuelta");
  vinilo.procesador.recibir({ tipo: "toque", t: 4, vueltas: 0.1 });
  vinilo.procesador.recibir({ tipo: "puntos", puntos: [[4, 0.1], [4.5, 0.2]] });
  comprobar(vinilo.bloque(4.1) > 0.05, "un toque nuevo tras soltar vuelve a mandar el dedo");

  console.log("PLATO: EL DISCO DE VARIAS VUELTAS (30-09):");
  const largo = procesadorNuevo();
  const dosVueltas = new Float32Array(3600); // la primera vuelta, muda; la segunda, con sonido
  for (let i = 1800; i < 3600; i += 1) dosVueltas[i] = Math.sin(i * 0.9);
  largo.procesador.recibir({ tipo: "fuente", fuente: "vinilo" });
  largo.procesador.recibir({ tipo: "disco", datos: dosVueltas, finDelSonido: 1, vueltas: 2 });
  largo.procesador.recibir({ tipo: "toque", t: 0, vueltas: 0.2 });
  largo.procesador.recibir({ tipo: "puntos", puntos: [[0, 0.2], [0.5, 0.5]] });
  comprobar(largo.bloque(0.2) < 0.005, "en la primera vuelta suena lo de la primera (aquí, nada)");
  largo.procesador.recibir({ tipo: "puntos", puntos: [[0.6, 1.2], [1.1, 1.5]] });
  largo.bloque(0.6);
  comprobar(largo.bloque(0.8) > 0.05, "una vuelta más allá suena lo SIGUIENTE, no lo mismo otra vez");
  largo.procesador.recibir({ tipo: "puntos", puntos: [[1.2, -0.5], [1.7, -0.8]] });
  largo.bloque(1.2);
  comprobar(largo.bloque(1.4) > 0.05, "y pasado el disco entero se vuelve a empezar: hacia atrás desde el principio está el final");
  largo.procesador.recibir({ tipo: "suelta", t: 1.8, vueltas: 1.1 });
  largo.bloque(1.8);
  comprobar(largo.bloque(3.0) > 0.05, "suelto, el disco largo sigue sonando más allá de una vuelta (hasta el final del sonido)");
  largo.bloque(3.3); largo.bloque(3.5);
  comprobar(largo.bloque(3.8) < 0.005, "y al acabar el sonido se calla");
  // En bucle A TEMPO (01-10): tras soltar, el sonido vuelve de su principio en cada periodo de la rejilla.
  const aTempo = procesadorNuevo();
  const unaVuelta = new Float32Array(1800); // el sonido, de 0,1 a 0,6 s del disco
  for (let i = 100; i < 600; i += 1) unaVuelta[i] = Math.sin(i * 0.9);
  aTempo.procesador.recibir({ tipo: "fuente", fuente: "vinilo" });
  aTempo.procesador.recibir({ tipo: "disco", datos: unaVuelta, inicioDelSonido: 100 / 1800, finDelSonido: 600 / 1800, vueltas: 1 });
  aTempo.procesador.recibir({ tipo: "bucle", activo: true, periodo: 1, uno: 0 });
  aTempo.procesador.recibir({ tipo: "toque", t: 0, vueltas: 0.7 });
  aTempo.procesador.recibir({ tipo: "puntos", puntos: [[0, 0.7], [0.2, 0.7]] });
  aTempo.procesador.recibir({ tipo: "suelta", t: 0.2, vueltas: 0.7 });
  aTempo.bloque(0.2);
  comprobar(aTempo.bloque(0.6) < 0.005, "bucle a tempo: soltado después del sonido, espera callado al siguiente punto de la rejilla");
  aTempo.bloque(1.0);
  comprobar(aTempo.bloque(1.2) > 0.05, "en el punto de la rejilla el sonido arranca de su principio");
  aTempo.bloque(1.5); aTempo.bloque(1.6);
  comprobar(aTempo.bloque(1.75) < 0.005, "acabado el sonido, calla hasta el siguiente periodo (no da la vuelta al disco)");
  aTempo.bloque(2.0);
  comprobar(aTempo.bloque(2.2) > 0.05, "y vuelve en cada periodo: el bucle va con la canción, no con el disco");
  // En bucle sin rejilla (01-10): el disco suelto no se calla, da vueltas y el sonido vuelve en cada pasada.
  largo.procesador.recibir({ tipo: "bucle", activo: true });
  largo.bloque(5.6);
  comprobar(largo.bloque(5.8) > 0.05, "en bucle, el disco suelto sigue girando y el sonido vuelve en la siguiente pasada");
  largo.procesador.recibir({ tipo: "bucle", activo: false });
  largo.bloque(6.0); largo.bloque(6.1);
  comprobar(largo.bloque(6.2) < 0.005, "y al quitar el bucle se calla");

  console.log("PLATO: LA MÚSICA (v2):");
  const musica = procesadorNuevo();
  const cancion = (t) => Math.sin(t * 2 * Math.PI * 97); // 97 Hz: se nota si se lee o no
  for (let desde = 0; desde < 1; desde += 0.128) musica.bloque(desde, cancion);
  comprobar(musica.procesador.escritas === 1024 && musica.bloque(1.024, cancion) === 0,
    "con el plato abierto graba la canción, pero sin tocar no suena nada");
  musica.procesador.recibir({ tipo: "toque", t: 1.2, vueltas: 5 });
  musica.procesador.recibir({ tipo: "puntos", puntos: [[1.2, 5], [1.7, 4.9]] }); // media vuelta atrás en 0,5 s... un poco
  musica.bloque(1.152, cancion);
  const grabadasAlTocar = musica.procesador.escritas;
  comprobar(musica.bloque(1.3, () => 0) > 0.05, "al tocar, el dedo rasca lo que acababa de sonar");
  musica.bloque(1.428, () => 0);
  // musicBus va ANTES del duck: bajo el dedo sigue llegando la canción, y se sigue grabando
  // (29-09) para que el disco patinando despacio tenga algo delante que leer.
  comprobar(musica.procesador.escritas === grabadasAlTocar + 256 && musica.procesador.ancla && Math.abs(musica.procesador.ancla.indice - 1200) <= 1,
    "la grabación sigue bajo el dedo y el ancla queda en el momento del toque");
  musica.procesador.recibir({ tipo: "puntos", puntos: [[1.8, 5.2]] });
  musica.bloque(1.7, () => 0);
  comprobar(musica.bloque(1.9, () => 0) < 0.005, "hacia delante del momento del toque no hay nada: es el futuro");
  musica.procesador.recibir({ tipo: "suelta", t: 2, vueltas: 4.9 });
  musica.bloque(2, () => 0);
  comprobar(musica.bloque(2.13, () => 0) > 0.05, "al soltar, el disco arranca y sigue la grabación (release)");
  // 0,1 vueltas: la canción vuelve a los 0,305 s de soltar (2,305).
  musica.bloque(2.26, () => 0);
  comprobar(musica.procesador.ancla === null && musica.bloque(2.4, () => 0) < 0.01,
    "al llegar al momento del toque, el plato se calla (vuelve la canción en directo)");
  const antes = musica.procesador.escritas;
  musica.bloque(2.53, cancion);
  comprobar(musica.procesador.escritas === antes + 128, "y se vuelve a grabar para el siguiente toque");
  musica.procesador.recibir({ tipo: "toque", t: 2.7, vueltas: 7 });
  musica.procesador.recibir({ tipo: "puntos", puntos: [[2.7, 7], [2.9, 7.05]] });
  musica.procesador.recibir({ tipo: "suelta", t: 2.9, vueltas: 6.7 }); // se soltó 0,3 vueltas atrás
  musica.procesador.recibir({ tipo: "toque", t: 3.1, vueltas: 6.75 }); // y se volvió a tocar antes de llegar
  musica.procesador.recibir({ tipo: "puntos", puntos: [[3.1, 6.75], [3.5, 6.6]] });
  for (let desde = 2.66; desde < 3.2; desde += 0.128) musica.bloque(desde, () => 0);
  comprobar(musica.procesador.ancla && musica.procesador.ancla.vueltas === 7,
    "tocado otra vez antes de que vuelva la canción: se sigue sobre la misma grabación");

  console.log("PLATO: EL DEDO QUE ROZA (29-09):");
  const rozando = procesadorNuevo();
  for (let desde = 0; desde < 1.2; desde += 0.128) rozando.bloque(desde, cancion);
  // El dedo roza: el disco patina a media velocidad, hacia delante del momento del toque.
  rozando.procesador.recibir({ tipo: "toque", t: 1.2, vueltas: 5 });
  rozando.procesador.recibir({ tipo: "puntos", puntos: [[1.2, 5], [1.8, 5 + 0.6 * 0.5 / 1.8]] });
  rozando.bloque(1.152, cancion);
  rozando.bloque(1.28, cancion);
  comprobar(rozando.bloque(1.408, cancion) > 0.05 && rozando.bloque(1.536, cancion) > 0.05,
    "rozando, el disco sigue sonando más lento: lee lo que la canción siguió sonando bajo el dedo");
  const lanzado = procesadorNuevo();
  lanzado.procesador.recibir({ tipo: "fuente", fuente: "vinilo" });
  lanzado.procesador.recibir({ tipo: "disco", datos: new Float32Array(1800).fill(0.1), finDelSonido: 0.9 });
  lanzado.procesador.recibir({ tipo: "suelta", t: 0, vueltas: 0.1, velocidad: 0.5 / 1.8 });
  lanzado.procesador.atenderEventos(0.01);
  const avance = lanzado.procesador.posicion(0.01) - 0.1;
  comprobar(avance > 0.0025 && avance < 0.0035, "soltado a media velocidad, el disco sale a esa velocidad (no desde parado)");
}

// LO QUE HACE EL MANDO, EN EL ESCRITORIO (29-09).
function probarActividad() {
  console.log("ACTIVIDAD DEL MANDO EN EL ESCRITORIO:");
  const act = crearEntorno("?mando=ws://localhost:8124", { cargarActividad: true, state: { bpm: 120 }, clearTimeout: () => {} });
  const socketAct = act.sockets[0];
  socketAct.readyState = 1;
  socketAct.emitir("open", {});
  const recibirDelMovil = (dato) => {
    socketAct.emitir("message", { data: JSON.stringify(Object.assign({ v: 1 }, dato)) });
    bombear(act.cuadros, 1);
  };
  const columna = () => act.sandbox.document.body.hijos.find((nodo) => nodo.id === "mandoActividad");
  const visibles = () => (columna() ? columna().hijos.filter((aviso) => aviso.style.opacity !== "0") : []);
  const textos = () => visibles().map((aviso) => aviso.textContent);
  comprobar(!columna(), "sin actividad, en el escritorio no hay nada");
  recibirDelMovil({ tipo: "presencia", mandos: 1 });
  comprobar(textos().includes("📱 Móvil conectado"), "se ve que el móvil se ha conectado");
  recibirDelMovil({ tipo: "desvio", destino: "filtro", valor: -0.2 });
  recibirDelMovil({ tipo: "desvio", destino: "filtro", valor: -0.4 });
  comprobar(textos().filter((texto) => /Filtro/.test(texto)).join() === "🎚 Filtro −40 %", "una ruleta tiene UN aviso que se actualiza en vivo");
  for (let golpe = 0; golpe < 3; golpe += 1) recibirDelMovil({ tipo: "golpe", mano: "izq", velocidad: 0.7, tabla: 3 });
  comprobar(textos().includes("🪵 Txalaparta · aguda ×3"), "los golpes se cuentan en un solo aviso");
  recibirDelMovil({ tipo: "accion", accion: "drop" });
  comprobar(textos().some((texto) => /Drop/.test(texto)), "una acción enseña lo que contestó Ravero (su acuse)");
  recibirDelMovil({ tipo: "disparo", efecto: "airhorn", mantener: true });
  recibirDelMovil({ tipo: "volumen", paso: 1 });
  comprobar(textos().length === 5 && columna().hijos[0].style.opacity === "0", "no se amontonan: como mucho cinco, se va el más viejo");
  // Una ruleta a tope de mensajes: un solo repintado por fotograma, no uno por mensaje.
  const cuadrosAntes = act.cuadros.length;
  for (let paso = 0; paso < 30; paso += 1) {
    socketAct.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: "reverb", valor: paso / 30 }) });
  }
  comprobar(act.cuadros.length === cuadrosAntes + 1, "30 mensajes de una ruleta piden UN fotograma de pintado");
  bombear(act.cuadros, 1);
  comprobar(textos().includes("⛪ Reverb +97 %"), "y se pinta el último valor");
  comprobar(textos().includes("🔊 Volumen +") || textos().some((texto) => /Volumen \d+ %/.test(texto)), "el volumen del móvil también se ve");
  recibirDelMovil({ tipo: "pide-estado" });
  recibirDelMovil({ tipo: "eco", t: 5 });
  comprobar(!textos().some((texto) => /estado|eco/i.test(texto)), "la fontanería (estado, eco) no se enseña");
  act.window.MandoMovil.enviar({ v: 1, tipo: "plato-listo", ok: false, motivo: "sin-audio" });
  bombear(act.cuadros, 1);
  comprobar(textos().includes("💿 Plato: dale al play en Ravero"), "si el plato no puede montarse, se dice por qué");
  act.window.MandoMovil.enviar({ v: 1, tipo: "plato-listo", ok: false, motivo: "sin-voz" });
  bombear(act.cuadros, 1);
  act.window.MandoMovil.enviar({ v: 1, tipo: "plato-listo", ok: false, motivo: "fallo" });
  bombear(act.cuadros, 1);
  comprobar(!textos().some((texto) => /navegador no puede/.test(texto)), "y solo se culpa al navegador cuando es el navegador (no por una voz vacía ni por un fallo al montar)");
  // Invitados: cada móvil firma con su apodo y tiene sus propios avisos.
  recibirDelMovil({ tipo: "golpe", mano: "izq", velocidad: 0.7, tabla: 0, de: "🦊 Zorro" });
  recibirDelMovil({ tipo: "golpe", mano: "izq", velocidad: 0.7, tabla: 0, de: "🦊 Zorro" });
  recibirDelMovil({ tipo: "golpe", mano: "der", velocidad: 0.7, tabla: 3, de: "🦉 Búho" });
  comprobar(textos().includes("🦊 Zorro · 🪵 Txalaparta · grave ×2") && textos().includes("🦉 Búho · 🪵 Txalaparta · aguda"),
    "con invitados, cada aviso dice quién toca, y los golpes de cada uno se cuentan aparte");
}

// MANTÉN PARA SUBIR, SUELTA PARA EL DROP (29-09).
function probarSubida() {
  console.log("SUBIDA Y DROP:");
  const cajas = [];
  const impactos = [];
  const sub = crearEntorno("?mando=ws://localhost:8124", {
    cargarSubida: true,
    cargarDesvio: true,
    // 120 BPM: paso 0,125 s, compás 2 s. El secuenciador va por el paso 0 en 10 s.
    state: { bpm: 120, playing: true, nextNoteTime: 10, step: 0 },
  });
  const reloj = { currentTime: 10 };
  sub.sandbox.audioCtx = reloj;
  sub.window.stepDuration = () => 0.125;
  sub.window.channels = { snare: { gain: { nombre: "caja" } } };
  sub.window.triggerSnare = (ctx, canal, t, vel) => cajas.push({ t: t, vel: vel });
  sub.window.triggerDropImpact = (t, energia) => impactos.push({ t: t, energia: energia });
  const s = sub.sockets[0];
  s.readyState = 1;
  s.emitir("open", {});
  const subida = (accion, extra) => s.emitir("message", { data: JSON.stringify(Object.assign({ v: 1, tipo: "subida", accion: accion }, extra || {})) });
  const avanzar = (hasta) => {
    while (reloj.currentTime < hasta - 1e-9) {
      reloj.currentTime = Math.min(hasta, reloj.currentTime + 0.05);
      bombear(sub.cuadros, 1);
    }
  };
  subida("empieza");
  const acuse = s.enviados.map((texto) => JSON.parse(texto)).find((m) => m.tipo === "acuse" && m.accion === "subida");
  comprobar(acuse && acuse.aceptada === true, "Ravero acepta la subida (acuse al móvil)");
  avanzar(10.5);
  comprobar(cajas.length > 0 && cajas.every((c) => Math.abs((c.t - 10) / 0.5 - Math.round((c.t - 10) / 0.5)) < 1e-6),
    "el redoble empieza en negras, en la rejilla del motor");
  const aportesPronto = sub.window.MandoMovil.aportes.subida;
  comprobar(aportesPronto && aportesPronto.bajo < 0 && aportesPronto.envios > 0, "mantenido: el bajo empieza a irse y la pista se moja");
  avanzar(17.5); // casi cuatro compases: tensión a tope
  const tension = sub.window.MandoMovil.subida.estado().tension;
  const ultimos = cajas.slice(-4);
  const separacion = ultimos[3].t - ultimos[2].t;
  comprobar(tension > 0.9 && separacion <= 0.0625 + 1e-9, "a los cuatro compases la tensión está a tope y el redoble va a fusas (" + separacion.toFixed(4) + " s)");
  comprobar(ultimos[3].vel > cajas[0].vel + 0.4, "y cada vez más fuerte");
  comprobar(Math.abs(sub.window.MandoMovil.aportes.subida.bajo + 0.95) < 1e-9, "el bajo, fuera del todo");
  comprobar(aportesPronto.ruido > 0 && sub.window.MandoMovil.aportes.subida.ruido > 0.8 && sub.window.MandoMovil.aportes.subida.ruido > 2 * aportesPronto.ruido,
    "el soplido de ruido sube con la tensión y llega casi a tope antes del drop");
  // Suelta a mitad de compás (17,5 → el siguiente 1 es 18): el drop cae en el 1.
  subida("suelta", { retraso: 40 });
  comprobar(impactos.length === 1 && Math.abs(impactos[0].t - 18) < 1e-9, "al soltar, el impacto cae en el siguiente 1 del compás (18 s)");
  const cajasAlSoltar = cajas.length;
  avanzar(17.99);
  comprobar(cajas.every((c) => c.t < 18), "el redoble no pasa del drop");
  comprobar(sub.window.MandoMovil.aportes.subida !== undefined, "hasta el 1, la tensión se mantiene");
  avanzar(18.05);
  comprobar(sub.window.MandoMovil.aportes.subida === undefined && !sub.window.MandoMovil.subida.estado().subiendo,
    "en el 1, la tensión desaparece de golpe: el contraste ES el drop");
  // Soltar justo después de un 1 (llega tarde por la red): cae YA, no un compás después.
  subida("empieza");
  avanzar(20.0);
  reloj.currentTime = 20.1; // el 1 fue a las 20; el dedo soltó en él y el mensaje llegó 100 ms tarde
  subida("suelta", { retraso: 90 });
  comprobar(impactos.length === 2 && Math.abs(impactos[1].t - 20.11) < 1e-9, "soltado en el 1 pero llegado tarde: cae ya, no un compás después");
  avanzar(20.3);
  // Cancelar: sin impacto y la tensión se va.
  subida("empieza");
  avanzar(21);
  subida("cancela");
  comprobar(impactos.length === 2 && sub.window.MandoMovil.aportes.subida === undefined, "cancelar deshace la tensión sin drop");
  // Se suelta sola a los 16 compases.
  subida("empieza");
  avanzar(21 + 16 * 2 + 0.2);
  comprobar(impactos.length === 3, "mantenida más de 16 compases, se suelta sola");
  avanzar(21 + 16 * 2 + 2.5);
  // Al caer la conexión, nada se queda tenso.
  subida("empieza");
  avanzar(reloj.currentTime + 1);
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 0 }) });
  comprobar(sub.window.MandoMovil.aportes.subida === undefined, "sin móviles en la sala, la tensión se suelta");
  // Sin música no hay subida.
  sub.sandbox.state.playing = false;
  s.enviados.length = 0;
  subida("empieza");
  const rechazo = s.enviados.map((texto) => JSON.parse(texto)).find((m) => m.tipo === "acuse" && m.accion === "subida");
  comprobar(rechazo && rechazo.aceptada === false, "con la música parada, la subida se rechaza (y el móvil lo sabe)");
  void cajasAlSoltar;

  // LA RULETA «ENERGÍA»: una rueda que mueve varias, sumada a las del usuario.
  console.log("RULETA ENERGÍA:");
  const pedido = (clave) => sub.window.MandoDesvio.pedidoEnCanal(clave);
  const ruleta = (destino, valor) => s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "desvio", destino: destino, valor: valor }) });
  ruleta("energia", 1);
  comprobar(cerca(pedido("bateria"), 0.6) && cerca(pedido("bajo"), 0.45) && cerca(pedido("envios"), -0.35) && pedido("filtro") === 0,
    "energía a tope: más batería y bajo, algo más seco, el filtro no se toca");
  ruleta("energia", -1);
  comprobar(cerca(pedido("filtro"), -0.65) && cerca(pedido("envios"), 0.6) && cerca(pedido("bateria"), -0.7),
    "energía abajo: el filtro se cierra, todo se moja y la batería se retira (hacia un break)");
  ruleta("bateria", -0.5);
  comprobar(cerca(pedido("bateria"), -1), "suma con la ruleta del usuario y se acota a −1");
  ruleta("energia", 0.5);
  comprobar(cerca(pedido("bateria"), -0.2), "a medias, la mitad (−0,5 del usuario + 0,3 de la energía)");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "energia" }) });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "soltar", destino: "bateria" }) });
}

// TU VOZ COMO PAD (29-09): trozos → AudioBuffer → pad a tempo y disco del plato.
// UN SOLO DUEÑO DE LO QUE SE LE QUITA A LA MÚSICA (01-10): el plato, repetir y la voz restaban cada
// uno por su cuenta sobre el mismo parámetro y la ganancia quedaba negativa.
function probarAparte() {
  console.log("EL APARTE DE LA MÚSICA (un solo dueño):");
  const entorno = crearEntorno("?mando=ws://localhost:8124", {});
  const fuentesCreadas = [];
  const ctx = {
    createConstantSource: () => {
      const fuente = { offset: { value: 0, programado: [], cancelScheduledValues(cuando) { this.programado = this.programado.filter(([, momento]) => momento < cuando); },
        setTargetAtTime(valor, cuando) { this.programado.push([valor, cuando]); } }, parado: false, connect() {}, start() {}, stop() { this.parado = true; }, disconnect() {} };
      fuentesCreadas.push(fuente);
      return fuente;
    },
  };
  const parametro = { value: 0.8 };
  const aparte = entorno.window.MandoMovil.aparte;
  const ultimoValor = () => { const programado = fuentesCreadas[0].offset.programado; return programado[programado.length - 1][0]; };
  const elMasBajo = () => Math.min(...fuentesCreadas[0].offset.programado.map(([valor]) => valor));
  aparte.pedir(ctx, parametro, "repetir", 1, 10, 0.01);
  aparte.pedir(ctx, parametro, "voz", 0.5, 11, 0.02, 13, 0.2);
  comprobar(fuentesCreadas.length === 1, "repetir y la voz comparten UNA fuente sobre el parámetro");
  comprobar(cerca(elMasBajo(), -0.8), "repetir + un pad de voz: se quita el valor entero, no más (antes la ganancia quedaba en −0,5)");
  comprobar(cerca(ultimoValor(), -0.8), "cuando la voz acaba, repetir sigue callando la canción");
  aparte.pedir(ctx, parametro, "plato", 1, 12, 0.01);
  comprobar(cerca(elMasBajo(), -0.8), "repetir + plato: tampoco pasa del valor entero (antes −1: la música a nivel pleno)");
  aparte.pedir(ctx, parametro, "repetir", 0, 14, 0.01);
  comprobar(cerca(ultimoValor(), -0.8), "repetir suelta con el dedo en el plato: la canción sigue callada");
  aparte.pedir(ctx, parametro, "plato", 0, 15, 0.01);
  comprobar(ultimoValor() === 0, "y al levantar el dedo vuelve entera");
  aparte.pedir(ctx, parametro, "voz", 0.5, 20, 0.02, 22, 0.2);
  const trasLaVoz = fuentesCreadas[0].offset.programado.slice(-2);
  comprobar(cerca(trasLaVoz[0][0], -0.4) && trasLaVoz[0][1] === 20 && trasLaVoz[1][0] === 0 && trasLaVoz[1][1] === 22, "la voz sola aparta la mitad y la devuelve a su hora");
  parametro.value = 0.5;
  aparte.pedir(ctx, parametro, "repetir", 1, 30, 0.01);
  parametro.value = 0.9;
  aparte.reajustar(parametro, 31, 0.01);
  comprobar(cerca(ultimoValor(), -0.9), "si el motor mueve el parámetro, lo apartado lo sigue");
  aparte.retirar(parametro, "repetir");
  comprobar(fuentesCreadas[0].parado && fuentesCreadas[0].offset.value === 0, "al desmontarse el último, la fuente se suelta y la canción queda entera");
}

// EL MÓVIL QUE SE VA (01-10): con invitados, la presencia baja sin llegar a 0 y nadie soltaba lo suyo.
function probarPresenciaQueBaja() {
  console.log("EL MÓVIL QUE SE VA:");
  const entorno = crearEntorno("?mando=ws://localhost:8124", {});
  let sueltas = 0;
  entorno.window.MandoMovil.extensiones.deprueba = { recibir() {}, soltar() { sueltas += 1; } };
  const avisar = (mandos) => entorno.sockets[0].emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: mandos }) });
  avisar(1);
  avisar(2);
  comprobar(sueltas === 0, "mientras llegan móviles no se suelta nada");
  avisar(1);
  comprobar(sueltas === 1, "se va uno de dos: lo que dejó se suelta, aunque quede otro");
  avisar(1);
  comprobar(sueltas === 1, "un aviso repetido con los mismos móviles no suelta nada");
  avisar(0);
  comprobar(sueltas === 2, "y al irse el último, también");
}

// LO QUE SOLO ESCUCHA, EN RADIO (01-10): el Escenario y guardar el momento se conectaban a buses
// del directo, que con la radio puesta son de otro contexto.
function probarSalidaDeLaRadio() {
  console.log("LA SALIDA QUE SE OYE, CON LA RADIO:");
  const entorno = crearEntorno("?mando=ws://localhost:8124", {});
  const salidaDeLaRadio = entorno.window.MandoMovil.salidaDeLaRadio;
  comprobar(salidaDeLaRadio() === null, "sin radio, nadie cambia de salida: suena el directo");
  const ctxDeRadio = { nombre: "reproductor" };
  const entrada = { nombre: "entradaDeRadio" };
  entorno.window.RadioEstado = { activo: false, playbackCtx: ctxDeRadio, entradaDelMando: entrada };
  comprobar(salidaDeLaRadio() === null, "con la radio montada pero parada, tampoco");
  entorno.window.RadioEstado.activo = true;
  const deLaRadio = salidaDeLaRadio();
  comprobar(!!deLaRadio && deLaRadio.ctx === ctxDeRadio && deLaRadio.nodo === entrada, "con la radio sonando, se escucha la salida de su reproductor, en su contexto");
  // Lo que no está portado a la radio lo dice (acuse con motivo «radio») en vez de callar.
  const socket = entorno.sockets[0];
  socket.readyState = 1;
  const acusesDeRadio = () => socket.enviados.map((textoEnviado) => JSON.parse(textoEnviado)).filter((mensaje) => mensaje.tipo === "acuse" && mensaje.motivo === "radio");
  comprobar(entorno.window.MandoMovil.soloEnDirecto("repetir") === true && acusesDeRadio().length === 1 && acusesDeRadio()[0].accion === "repetir" && acusesDeRadio()[0].aceptada === false,
    "con la radio sonando, repetir avisa al móvil de que es solo del directo");
  entorno.window.MandoMovil.soloEnDirecto("repetir");
  comprobar(acusesDeRadio().length === 1, "y no repite el aviso a cada toque");
  entorno.window.RadioEstado = null;
  comprobar(entorno.window.MandoMovil.soloEnDirecto("repetir") === false && acusesDeRadio().length === 1, "sin radio no avisa de nada: se hace");
}

function probarVoz() {
  console.log("TU VOZ COMO PAD:");
  const arranques = [];
  const paradas = [];
  const trozosSonados = []; // { cuando, segundos, buffer } de cada fuente que arranca
  const parametro = (valor) => ({ value: valor, programado: [], setTargetAtTime(destino, cuando) { this.programado.push([destino, cuando]); } });
  const nodosDelCaracter = { filtros: [], retardos: [], salas: [], osciladores: [] };
  const fuentesDelAparte = [];
  const voz = crearEntorno("?mando=ws://localhost:8124", {
    cargarVoz: true,
    cargarInstrumento: true,
    atob: atob,
    Array: Array,
    Float32Array: Float32Array,
    state: { bpm: 120, playing: true, nextNoteTime: 10.2, step: 5 },
  });
  const ctx = {
    currentTime: 9.9,
    sampleRate: 48000,
    createBuffer: (canales, largo, frecuencia) => {
      const datos = new Float32Array(largo);
      return { sampleRate: frecuencia, length: largo, canales: canales, getChannelData: () => datos };
    },
    createBufferSource: () => ({ playbackRate: { value: 1 }, connect() {}, disconnect() {}, start(t, desde, segundos) { if (this.loop) return; /* el soplo del robot no es un trozo de voz */ arranques.push(t); trozosSonados.push({ cuando: t, segundos: segundos, buffer: this.buffer, tasa: this.playbackRate.value }); }, stop(t) { paradas.push(t); } }),
    createGain: () => ({ gain: { value: 1, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime(valor) { this.value = valor; } }, connect() {}, disconnect() {} }),
    createBiquadFilter: () => { const filtro = { type: "", frequency: parametro(350), Q: parametro(1), connect() {}, disconnect() {} }; nodosDelCaracter.filtros.push(filtro); return filtro; },
    createWaveShaper: () => ({ curve: null, connect() {} }),
    createDelay: () => { const retardo = { delayTime: parametro(0), connect() {} }; nodosDelCaracter.retardos.push(retardo); return retardo; },
    createOscillator: () => { const oscilador = { type: "", frequency: parametro(440), detune: parametro(0), connect() {}, disconnect() {}, start(t) { this.desde = t; }, stop(t) { this.hasta = t; } }; nodosDelCaracter.osciladores.push(oscilador); return oscilador; },
    createStereoPanner: () => ({ pan: parametro(0), connect() {} }),
    createConvolver: () => { const sala = { buffer: null, connect() {} }; nodosDelCaracter.salas.push(sala); return sala; },
    createDynamicsCompressor: () => ({ threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, connect() {}, nombre: "compresor" }),
    createConstantSource: () => { const fuente = { offset: { value: 0, programado: [], cancelScheduledValues() {}, setTargetAtTime(valor, cuando) { this.programado.push([valor, cuando]); } }, connect() {}, start() {} }; fuentesDelAparte.push(fuente); return fuente; },
  };
  voz.window.masterBus = { nombre: "master" };
  voz.window.musicDuckGainNode = { gain: { value: 1 } };
  voz.window.audioCtx = ctx;
  voz.sandbox.audioCtx = ctx;
  voz.window.stepDuration = () => 0.125;
  voz.window.musicBus = { nombre: "musica" };
  const s = voz.sockets[0];
  s.readyState = 1;
  s.emitir("open", {});
  const enviar = (dato) => s.emitir("message", { data: JSON.stringify(Object.assign({ v: 1, tipo: "voz" }, dato)) });
  // 0,5 s de voz a 16 kHz, 16 bits: una rampa, partida en dos trozos.
  const pcm = new Int16Array(8000);
  for (let i = 0; i < pcm.length; i += 1) pcm[i] = Math.round(Math.sin(i / 20) * 20000);
  const texto = Buffer.from(pcm.buffer).toString("base64");
  const mitad = Math.ceil(texto.length / 8) * 4;
  enviar({ id: "abc", parte: 1, partes: 2, datos: texto.slice(mitad) });
  const antes = s.enviados.map((t) => JSON.parse(t)).filter((m) => m.tipo === "voz-lista").length;
  comprobar(antes === 0, "con la voz a medias todavía no hay nada");
  enviar({ id: "abc", parte: 1, partes: 2, datos: "@@@" }); // repetida y basura: se ignora
  enviar({ id: "abc", parte: 0, partes: 2, datos: texto.slice(0, mitad) });
  const lista = s.enviados.map((t) => JSON.parse(t)).find((m) => m.tipo === "voz-lista");
  comprobar(lista && lista.ok === true && lista.id === "abc" && Math.abs(lista.segundos - 0.5) < 0.01, "al llegar todos los trozos, Ravero tiene la voz (0,5 s) y se lo dice al móvil");
  const buffer = voz.window.MandoMovil.voz.buffer();
  comprobar(buffer && buffer.sampleRate === 16000 && Math.abs(buffer.getChannelData(0)[31] - pcm[31] / 32767) < 1e-6, "y es la misma voz, muestra a muestra");
  enviar({ id: "x", parte: 0, partes: 99, datos: "AAAA" });
  enviar({ id: "y", parte: 0, partes: 1, datos: "no es base64!" });
  comprobar(s.enviados.map((t) => JSON.parse(t)).filter((m) => m.tipo === "voz-lista").length === 1, "lo que no cuadra (demasiadas partes, base64 roto) se ignora");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "voz" }) });
  bombear(voz.cuadros, 2);
  comprobar(arranques.length === 1 && Math.abs(arranques[0] - 9.95) < 1e-9, "el pad «voz» suena, a tempo en su semicorchea");
  comprobar(voz.window.MandoMovil.voz.salida(ctx).nombre === "compresor", "y va por su propia cadena (compresor → máster), no por el bus de música");
  // Una frase de 6 s (29-09 noche): ~22 trozos de 12 000 caracteres.
  const frase = new Int16Array(16000 * 6);
  for (let i = 0; i < frase.length; i += 1) frase[i] = Math.round(Math.sin(i / 30) * 15000);
  const textoLargo = Buffer.from(frase.buffer).toString("base64");
  const trozosLargos = [];
  for (let i = 0; i < textoLargo.length; i += 12000) trozosLargos.push(textoLargo.slice(i, i + 12000));
  trozosLargos.forEach((datos, parte) => enviar({ id: "larga", parte: parte, partes: trozosLargos.length, datos: datos }));
  const larga = s.enviados.map((t) => JSON.parse(t)).find((m) => m.tipo === "voz-lista" && m.id === "larga");
  comprobar(trozosLargos.length > 12 && larga && larga.ok === true && Math.abs(larga.segundos - 6) < 0.01,
    "una frase de 6 s (" + trozosLargos.length + " trozos) llega entera");
  const tocar = (cuando) => voz.window.MandoMovil.voz.aDemanda("voz", { cuando: cuando });
  tocar(10.5);
  tocar(11);
  comprobar(paradas.length === 2 && paradas[0] > 10.5 && paradas[0] < 10.6 && paradas[1] > 11 && paradas[1] < 11.1,
    "volver a tocar el pad corta la voz que sonaba (tartamudeo de DJ, sin amontonar voces)");
  // Varias pistas (29-09 noche): la voz del hueco 3 no pisa la del 1.
  enviar({ id: "tercera", hueco: 2, parte: 0, partes: 2, datos: texto.slice(0, mitad) });
  enviar({ id: "tercera", hueco: 2, parte: 1, partes: 2, datos: texto.slice(mitad) });
  const tercera = s.enviados.map((t) => JSON.parse(t)).find((m) => m.tipo === "voz-lista" && m.id === "tercera");
  comprobar(tercera && tercera.ok === true && tercera.hueco === 2 && voz.window.MandoMovil.voz.buffer(2).length === 8000 && voz.window.MandoMovil.voz.buffer(0).length === 96000,
    "una voz en el hueco 3 se guarda aparte: la del hueco 1 sigue ahí");
  enviar({ id: "mala", hueco: 9, parte: 0, partes: 1, datos: texto.slice(0, 400) });
  comprobar(!s.enviados.map((t) => JSON.parse(t)).some((m) => m.id === "mala"), "un hueco que no existe se ignora");
  const arranquesAntes = arranques.length;
  tocar(12);
  voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: 12.1 });
  comprobar(arranques.length === arranquesAntes + 2 && paradas.length === 3,
    "el pad «voz3» suena su voz y no corta la del hueco 1 (dos voces a la vez)");
  comprobar(voz.window.MandoMovil.voz.aDemanda("voz4", { cuando: 12.2 }) === false, "el pad de un hueco vacío no suena");
  // ENCAJADA EN LA CANCIÓN (01-10): el carácter del género y los modos del pad.
  const [pasoAlto, pasoBajo] = nodosDelCaracter.filtros;
  const retardo = nodosDelCaracter.retardos[0];
  comprobar(voz.window.MandoMovil.voz.caracter() === "banda" && pasoAlto.frequency.value === 100 && nodosDelCaracter.salas[0].buffer && retardo.delayTime.value === 0,
    "sin género conocido, el carácter más discreto: un poco de sala y sin eco");
  comprobar(voz.window.MandoMovil.voz.salida(ctx).nombre === "compresor", "el plato sigue entrando seco al compresor (el carácter es solo de los pads)");
  comprobar(nodosDelCaracter.retardos.length === 2 && nodosDelCaracter.salas[0].buffer.canales === 2, "el eco son dos retardos que se pasan la voz de lado a lado, y la sala es estéreo");
  voz.sandbox.state.autoComposerGenre = "reggae";
  tocar(13);
  const ecoDeDub = retardo.delayTime.programado.pop();
  const ecoDeVuelta = nodosDelCaracter.retardos[1].delayTime.programado.pop();
  comprobar(voz.window.MandoMovil.voz.caracter() === "dub" && ecoDeDub && Math.abs(ecoDeDub[0] - 0.375) < 1e-9 && ecoDeDub[1] === 13 && ecoDeVuelta && ecoDeVuelta[0] === ecoDeDub[0],
    "en reggae, el eco de dub: corchea con puntillo al tempo que suena (0,375 s a 120)");
  voz.sandbox.state.autoComposerGenre = "hardtechno";
  tocar(13.5);
  comprobar(voz.window.MandoMovil.voz.caracter() === "duro" && pasoBajo.frequency.programado.pop()[0] === 3200, "en hardtechno, voz de megáfono: estrecha y sucia");
  voz.window.getGenreFamily = () => "world";
  voz.sandbox.state.autoComposerGenre = "ambient";
  comprobar(voz.window.MandoMovil.voz.caracter() === "aire", "los demás géneros, por su familia (ambient → aire)");
  const antesDelTartamudeo = trozosSonados.length;
  voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: 14, modo: "tartamudeo" });
  const tartamudeo = trozosSonados.slice(antesDelTartamudeo);
  comprobar(tartamudeo.length === 4 && tartamudeo.every((trozo, indice) => Math.abs(trozo.cuando - (14 + indice * 0.125)) < 1e-9)
    && tartamudeo.slice(0, 3).every((trozo) => trozo.segundos === 0.125) && tartamudeo[3].segundos === undefined,
    "tartamudeo: tres arranques de una semicorchea y, en la cuarta, la voz entera");
  const paradasAntes = paradas.length;
  voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: 14.5, modo: "reves" });
  const delReves = trozosSonados[trozosSonados.length - 1].buffer.getChannelData(0);
  const delDerecho = voz.window.MandoMovil.voz.buffer(2).getChannelData(0);
  comprobar(delReves[0] === delDerecho[7999] && delReves[7999] === delDerecho[0] && delReves[100] !== delDerecho[100], "al revés: la misma voz leída desde el final (y la original no se toca)");
  comprobar(paradas.length === paradasAntes + 4, "volver a tocar corta los cuatro trozos del tartamudeo");
  voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: 15, modo: "lo-que-sea" });
  comprobar(trozosSonados[trozosSonados.length - 1].buffer === voz.window.MandoMovil.voz.buffer(2), "un modo que no existe suena como la voz entera");
  // El modo llega del móvil con el disparo y se repite en el redoble.
  ctx.currentTime = 20;
  const antesDelDisparo = trozosSonados.length;
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "voz3", modo: "tartamudeo" }) });
  bombear(voz.cuadros, 2);
  comprobar(trozosSonados.length === antesDelDisparo + 4, "el disparo del móvil con modo «tartamudeo» llega hasta la voz");
  // AFINADA A LA CANCIÓN (01-10): un La sostenido (220 Hz) en Do mayor se va al Sol, que está a dos semitonos.
  const mandar = (id, hueco, muestras) => {
    const enBase64 = Buffer.from(muestras.buffer, muestras.byteOffset, muestras.byteLength).toString("base64");
    enviar({ id: id, hueco: hueco, parte: 0, partes: 1, datos: enBase64 });
  };
  const cantada = new Int16Array(8000);
  for (let i = 0; i < cantada.length; i += 1) cantada[i] = Math.round(Math.sin((2 * Math.PI * 220 * i) / 16000) * 20000);
  mandar("cantada", 3, cantada.subarray(0, 5600)); // 0,35 s: cabe en un mensaje
  const tonoMedido = voz.window.MandoMovil.voz.tono(3);
  comprobar(tonoMedido !== null && Math.abs(tonoMedido - 57) < 0.3, "una voz sostenida tiene tono: un La de 220 Hz se mide como La (57)");
  const ultimaTasa = (modo) => {
    voz.window.MandoMovil.voz.aDemanda("voz4", { cuando: ctx.currentTime + 1, modo: modo });
    return trozosSonados[trozosSonados.length - 1].tasa;
  };
  comprobar(ultimaTasa("entera") === 1, "sin tonalidad que leer, la voz suena a su tono");
  voz.window.getLiveScaleDegrees = () => ({ semis: [0, 2, 4, 5, 7, 9, 11] });
  voz.sandbox.state.autoComposerPhraseRoot = 0;
  const semitonos = (tasa) => 12 * Math.log2(tasa);
  comprobar(Math.abs(semitonos(ultimaTasa("entera")) - (55 - tonoMedido)) < 1e-6, "en Do mayor, el La baja al Sol: la nota de reposo más cercana");
  comprobar(Math.abs(semitonos(ultimaTasa("grave")) - (48 - tonoMedido)) < 1e-6, "grave: una quinta abajo y afinada (cae en Do)");
  comprobar(Math.abs(semitonos(ultimaTasa("aguda")) - (64 - tonoMedido)) < 1e-6, "aguda: una quinta arriba y afinada (cae en Mi)");
  const ruido = new Int16Array(5600);
  let semilla = 7;
  for (let i = 0; i < ruido.length; i += 1) { semilla = (semilla * 1103515245 + 12345) % 2147483648; ruido[i] = Math.round((semilla / 2147483648 - 0.5) * 30000); }
  mandar("hablada", 3, ruido);
  comprobar(voz.window.MandoMovil.voz.tono(3) === null && ultimaTasa("entera") === 1 && Math.abs(semitonos(ultimaTasa("grave")) + 7) < 1e-9,
    "una voz sin tono estable no se afina (y grave sigue siendo una quinta abajo)");
  // A COMPÁS (01-10): la voz de 0,5 s del hueco 3, con la negra a 0,4 s, se encoge a un tiempo justo.
  const escalaViva = voz.window.getLiveScaleDegrees;
  voz.window.getLiveScaleDegrees = null; // sin tonalidad: aquí se mira solo el estirado, no el afinado
  voz.window.stepDuration = () => 0.1;
  voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: ctx.currentTime + 2, modo: "compas" });
  const aCompas = trozosSonados[trozosSonados.length - 1];
  comprobar(aCompas.buffer.length === 6400 && aCompas.tasa === 1, "a compás: 0,5 s de voz se quedan en una negra de 0,4 s, sin cambiar de velocidad");
  voz.window.stepDuration = () => 0.125;
  voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: ctx.currentTime + 3, modo: "compas" });
  comprobar(trozosSonados[trozosSonados.length - 1].buffer === voz.window.MandoMovil.voz.buffer(2), "y si ya dura un tiempo justo, no se toca");
  voz.window.getLiveScaleDegrees = escalaViva;
  const tono = new Float32Array(8000);
  for (let i = 0; i < tono.length; i += 1) tono[i] = Math.sin((2 * Math.PI * 200 * i) / 16000) * 0.5;
  const estirado = voz.window.MandoMovil.vozFormas.estirar(tono, 1.5, 16000);
  const energiaDe = (canal, desde, hasta) => { let suma = 0; for (let i = desde; i < hasta; i += 1) suma += canal[i] * canal[i]; return Math.sqrt(suma / (hasta - desde)); };
  let crucesPorCero = 0;
  for (let i = 2001; i < 10000; i += 1) if (estirado[i - 1] < 0 && estirado[i] >= 0) crucesPorCero += 1;
  comprobar(estirado.length === 12000 && Math.abs(energiaDe(estirado, 2000, 10000) - energiaDe(tono, 2000, 6000)) < 0.03 && Math.abs(crucesPorCero - 100) <= 2,
    "estirar alarga la voz sin cambiarle ni el nivel ni el tono (200 Hz siguen siendo 200 Hz)");
  // ROBOT (01-10): en Do mayor canta Do-Mi-Sol-Do; los osciladores duran lo que la voz y un poco más.
  const osciladoresAntes = nodosDelCaracter.osciladores.length;
  voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: 30, modo: "robot" });
  const sierras = nodosDelCaracter.osciladores.slice(osciladoresAntes);
  comprobar(sierras.length === 8 && Math.abs(sierras[0].frequency.value - 130.81) < 0.01 && Math.abs(sierras[4].frequency.value - 196) < 0.01 && sierras[0].detune.value === -7 && sierras[1].detune.value === 7
    && sierras[0].desde === 30 && sierras[0].hasta > 30.5 && sierras[0].hasta < 31,
    "robot: el acorde de la tonalidad (Do-Mi-Sol-Do), cada nota con dos sierras que baten, mientras dura la voz");
  const osciladoresTrasElPrimero = nodosDelCaracter.osciladores.length;
  voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: 30.2, modo: "robot" });
  // 02-10: en un redoble el MISMO robot sigue (se reafina y se alarga), en vez de montar otro vocoder entero.
  comprobar(nodosDelCaracter.osciladores.length === osciladoresTrasElPrimero && sierras[0].hasta > 30.7, "y al volver a tocar, el mismo robot sigue con el golpe nuevo (en un redoble no se amontonan)");
  // El acorde que SUENA: la banda publica su raíz; en Do mayor, sobre Re sale Re-Fa-La (menor, por la escala).
  const notasDelRobotCon = (raiz) => {
    voz.sandbox.state.autoComposerBandChordRoot = raiz;
    const desde = nodosDelCaracter.osciladores.length;
    ctx.currentTime = 31 + desde - 0.5; // el robot del golpe anterior ya acabó: este monta el suyo
    voz.window.MandoMovil.voz.aDemanda("voz3", { cuando: 31 + desde, modo: "robot" });
    return nodosDelCaracter.osciladores.slice(desde).filter((oscilador, indice) => indice % 2 === 0).map((oscilador) => Math.round(69 + 12 * Math.log2(oscilador.frequency.value / 440)));
  };
  comprobar(notasDelRobotCon(50).join() === "50,53,57,62", "robot: con la banda en Re, canta Re-Fa-La-Re (el acorde que suena, no el de la tonalidad)");
  comprobar(notasDelRobotCon(43).join() === "55,59,62,67", "con la banda en Sol, Sol-Si-Re-Sol");
  comprobar(notasDelRobotCon(49).join() === "49,56,61", "una raíz fuera de la escala: raíz y quinta, sin inventar la tercera");
  comprobar(notasDelRobotCon(null).join() === "48,52,55,60", "y si nadie publica acorde (null no es Do), el de reposo de la tonalidad");
  // LA SOLA (01-10): Ravero lanza las voces por turnos al acabar la frase y al empezar una sección.
  const estado = voz.sandbox.state;
  const mirar = (paso, pasoAbsoluto, cuando) => {
    Object.assign(estado, { step: paso, playbackStepCounter: pasoAbsoluto, nextNoteTime: cuando });
    bombear(voz.cuadros, voz.cuadros.length); // un fotograma: cada bucle vivo da un paso
  };
  ctx.currentTime = 100;
  estado.arrangementSectionName = "verso";
  bombear(voz.cuadros, voz.cuadros.length);
  const buclesSinLaSola = voz.cuadros.length;
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "voz", sola: true }) });
  comprobar(voz.window.MandoMovil.voz.sola() === true && voz.cuadros.length === buclesSinLaSola + 1, "con «sola» puesta, Ravero mira la canción (un bucle, no más)");
  let antesDeLaSola = trozosSonados.length;
  mirar(0, 16 * 5, 100.1);
  mirar(13, 16 * 5 + 13, 101.7);
  comprobar(trozosSonados.length === antesDeLaSola, "a mitad de frase no entra nada");
  mirar(12, 16 * 7 + 12, 105.575);
  mirar(13, 16 * 7 + 13, 105.7);
  comprobar(trozosSonados.length === antesDeLaSola + 4 && trozosSonados[antesDeLaSola].cuando === 105.7 && Math.abs(trozosSonados[antesDeLaSola + 3].cuando - 106.075) < 1e-9,
    "al acabar la frase de 8 compases: tartamudeo en las tres últimas semicorcheas y la voz en el 1");
  const primeraVoz = trozosSonados[antesDeLaSola].buffer;
  antesDeLaSola = trozosSonados.length;
  estado.arrangementSectionName = "estribillo";
  mirar(0, 16 * 8, 106.075);
  comprobar(trozosSonados.length === antesDeLaSola, "pegada a la anterior no entra otra (dos compases de respiro)");
  estado.arrangementSectionName = "puente";
  mirar(5, 16 * 12 + 5, 114.6);
  mirar(0, 16 * 13, 116);
  comprobar(trozosSonados.length === antesDeLaSola + 1 && trozosSonados[antesDeLaSola].cuando === 116 && trozosSonados[antesDeLaSola].buffer !== primeraVoz,
    "al empezar una sección, la voz entera en el 1 — y le toca a OTRA voz (por turnos)");
  antesDeLaSola = trozosSonados.length;
  ctx.currentTime = 130;
  tocar(130.1);
  antesDeLaSola = trozosSonados.length;
  mirar(12, 16 * 15 + 12, 131.575);
  mirar(13, 16 * 15 + 13, 131.7);
  comprobar(trozosSonados.length === antesDeLaSola, "si acabas de tocar un pad de voz a mano, Ravero no se mete");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "voz", sola: false }) });
  bombear(voz.cuadros, voz.cuadros.length);
  comprobar(voz.window.MandoMovil.voz.sola() === false && voz.cuadros.length === buclesSinLaSola, "al quitarla, el bucle se para solo");
  // Varios móviles (revisión del 01-10): si se va uno y queda otro, Ravero sigue lanzando las voces; sin ninguno, no.
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "voz", sola: true }) });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 2 }) });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 1 }) });
  comprobar(voz.window.MandoMovil.voz.sola() === true, "se va un móvil y queda otro: la sola sigue puesta");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "presencia", mandos: 0 }) });
  comprobar(voz.window.MandoMovil.voz.sola() === false, "sin ningún móvil, Ravero deja de lanzar voces por su cuenta");
  bombear(voz.cuadros, voz.cuadros.length);
  // LAS FIRMAS DE PAD (01-10, «los pads parecen de juguete»): sirena, airhorn, zap y reverse salen
  // por la cadena de pads del mando (encima de la canción, con el eco del género), no por el bus de música.
  const firmas = [];
  voz.window.ensureGenreSignatureFx = { aDemanda: (nombre, opciones) => { firmas.push({ nombre: nombre, opciones: opciones }); return true; } };
  ctx.currentTime = 140;
  Object.assign(estado, { step: 0, nextNoteTime: 140.1 });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "sirena" }) });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: "airhorn" }) });
  bombear(voz.cuadros, voz.cuadros.length);
  comprobar(firmas.length === 2 && firmas[0].opciones.destino === pasoAlto && firmas[1].opciones.destino === pasoAlto,
    "la sirena y el airhorn del mando entran por la cadena de pads (la misma del eco y la sala del género)");
  comprobar(Math.abs(firmas[0].opciones.segundos - 4) < 1e-9 && firmas[1].opciones.segundos === null,
    "un toque de sirena es el aullido entero: dos compases (4 s a 120), sube uno y baja otro");
  // Los demás pads también (01-10, «sí suenan flojos los que no has tocado»): scratches por la
  // cadena de pads, tape stop y backspin callando la canción de verdad, y el impacto con su sub seco.
  const gestos = [];
  const impactosDePad = [];
  voz.window.ensureDjScratch = { aDemanda: (tipo, opciones) => { gestos.push({ tipo: tipo, opciones: opciones }); return true; } };
  voz.window.ensureGenreSignatureFx.dePad = { impacto: (contexto, destino, cuando) => { impactosDePad.push({ destino: destino, cuando: cuando }); return true; } };
  voz.window.triggerDropImpact = () => { impactosDePad.push({ deSiempre: true }); };
  ctx.currentTime = 150;
  Object.assign(estado, { step: 0, nextNoteTime: 150.1 });
  for (const efecto of ["baby", "tapestop", "impacto"]) s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "disparo", efecto: efecto }) });
  bombear(voz.cuadros, voz.cuadros.length);
  comprobar(gestos.length === 2 && gestos[0].opciones.destino === pasoAlto && typeof gestos[1].opciones.callar === "function",
    "el scratch entra por la cadena de pads y el tape stop recibe con qué callar la canción");
  comprobar(impactosDePad.length === 1 && impactosDePad[0].destino && impactosDePad[0].destino.nombre === "compresor",
    "el impacto es el de pad y entra SECO al compresor (su sub no pasaría el filtro del carácter)");
  const duckDeLaMusica = voz.window.musicDuckGainNode.gain;
  const pedidosAntes = fuentesDelAparte.length ? fuentesDelAparte[0].offset.programado.length : 0;
  gestos[1].opciones.callar(151, 151.9);
  const programado = fuentesDelAparte[0].offset.programado.slice(pedidosAntes);
  comprobar(duckDeLaMusica.value === 1 && programado.some(([valor, cuando]) => Math.abs(valor + 1) < 1e-9 && cuando === 151) && programado.some(([valor, cuando]) => valor === 0 && cuando === 151.9),
    "callar la canción: el duck del mando la lleva a cero durante el frenado y la devuelve al acabar (sin tocar el valor del motor)");
}

// REPETIR AL MANTENER (29-09): el procesador graba, congela y repite el último trozo.
function probarRepetir() {
  console.log("REPETIR AL MANTENER:");
  const rep = crearEntorno("?mando=ws://localhost:8124", { cargarRepetir: true });
  let Procesador = null;
  const ambito = {
    AudioWorkletProcessor: class { constructor() { this.port = {}; } },
    registerProcessor: (nombre, clase) => { Procesador = clase; },
    sampleRate: 1000,
    currentTime: 0,
    Math: Math,
    Float32Array: Float32Array,
  };
  vm.createContext(ambito);
  vm.runInContext(rep.window.MandoMovil.repetir.fuenteDelWorklet, ambito);
  const procesador = new Procesador();
  const bloque = (desde, entrada) => {
    ambito.currentTime = desde;
    const salida = [new Float32Array(100), new Float32Array(100)];
    const canal = Float32Array.from({ length: 100 }, (_, i) => entrada(desde + i / 1000));
    procesador.process([[canal, canal]], [salida]);
    return salida[0];
  };
  const cancion = (t) => (t % 1) - 0.5; // una rampa de 1 s: se sabe qué trozo suena
  for (let t = 0; t < 2; t += 0.1) bloque(t, cancion);
  comprobar(bloque(2, cancion).every((v) => v === 0), "sin mantener, el repetir graba y no suena");
  procesador.port.onmessage({ data: { tipo: "empieza", t: 2.1, segundos: 0.25 } });
  procesador.port.onmessage({ data: { tipo: "trozo", t: 2.6, segundos: 0.125 } });
  const oido = [];
  for (let t = 2.1; t < 2.95; t += 0.1) oido.push(...bloque(t, () => 0));
  // oido[0] es 2,1 s. Lo que se repite es lo último antes de 2,1 s: la rampa desde 1,85 s.
  comprobar(Math.abs(oido[50] - cancion(1.85 + 0.05)) < 0.01 && Math.abs(oido[50] - oido[300]) < 1e-9,
    "al mantener se repite el último pulso que sonó, igual en cada vuelta");
  comprobar(Math.abs(oido[520] - oido[520 + 125]) < 1e-9 && Math.abs(oido[520] - cancion(2.1 - 0.125 + 0.02)) < 0.01,
    "y se acorta a la mitad: el trozo nuevo es el final de lo grabado, y también se repite");
  procesador.port.onmessage({ data: { tipo: "suelta", t: 3 } });
  comprobar(bloque(3, cancion).every((v) => v === 0) && procesador.congeladaEn === -1, "al soltar se calla y vuelve a grabar");
}

// LA VOTACIÓN DE LOS INVITADOS (29-09).
function probarVotos() {
  console.log("VOTACIÓN DE INVITADOS:");
  const vot = crearEntorno("?mando=ws://localhost:8124", { cargarVotos: true, clearTimeout: () => {} });
  const elegidos = [];
  const tarjetas = ["techno", "reggae", "lofi"].map((genero) => ({ dataset: { genero: genero }, textContent: genero, querySelector: () => null, closest: () => null, click: () => elegidos.push(genero) }));
  // Las tarjetas de la portada no viven dentro de #smCatalogo (05-10): elegir las busca con .sm-tarjeta[data-genero].
  vot.sandbox.document.querySelectorAll = (selector) => (selector === "#smCatalogo .sm-tarjeta" || selector === ".sm-tarjeta[data-genero]" ? tarjetas : []);
  const s = vot.sockets[0];
  s.readyState = 1;
  s.emitir("open", {});
  const votar = (genero, de) => s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "voto", genero: genero, de: de }) });
  const anuncios = () => s.enviados.map((t) => JSON.parse(t)).filter((m) => m.tipo === "votacion");
  vot.temporizadores.length = 0;
  votar("reggae", "🦊 Zorro");
  votar("techno", "🦉 Búho");
  votar("techno", "🐙 Pulpo");
  votar("inventado", "🐝 Abeja");
  const ultimo = anuncios().pop();
  comprobar(ultimo && ultimo.votos.techno === 2 && ultimo.votos.reggae === 1 && !ultimo.votos.inventado && ultimo.quedan > 40,
    "cada voto se cuenta y todos los móviles reciben el recuento (un estilo que no existe no cuenta)");
  votar("reggae", "🐙 Pulpo"); // Pulpo cambia de idea
  comprobar(anuncios().pop().votos.reggae === 2 && anuncios().pop().votos.techno === 1, "un voto por apodo: el último manda");
  const ronda = vot.temporizadores.find((t) => t.espera === 45000);
  comprobar(!!ronda, "la ronda dura 45 s desde el primer voto");
  ronda.fn();
  const final = anuncios().pop();
  comprobar(elegidos.join() === "reggae" && final.ganador === "reggae" && !vot.window.MandoMovil.votos.enRonda(),
    "al acabar, gana el más votado y Ravero lo elige como el ratón (su tarjeta)");
  // Empate: gana el que llegó antes a ese número.
  vot.temporizadores.length = 0;
  votar("lofi", "🦊 Zorro");
  votar("techno", "🦉 Búho");
  vot.temporizadores.find((t) => t.espera === 45000).fn();
  comprobar(elegidos.pop() === "lofi", "empate: gana el que llegó antes a ese número de votos");
  // Versión (29-09): el estado dice qué sabe hacer este Ravero; el móvil avisa si le falta algo.
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pide-estado" }) });
  const estado = s.enviados.map((t) => JSON.parse(t)).filter((m) => m.tipo === "estado").pop();
  comprobar(estado && Array.isArray(estado.capacidades) && estado.capacidades.includes("voto"),
    "el estado cuenta las capacidades de este Ravero (" + (estado ? estado.capacidades.join(", ") : "—") + ")");
}

// GUARDAR EL MOMENTO (29-09): el anillo devuelve lo último en orden y el WAV sale bien hecho.
function probarMomento() {
  console.log("GUARDAR EL MOMENTO:");
  const mom = crearEntorno("?mando=ws://localhost:8124", { cargarMomento: true, Blob: class BlobFalso { constructor(partes) { this.partes = partes; } } });
  let Procesador = null;
  const entregas = [];
  const ambito = {
    AudioWorkletProcessor: class { constructor() { this.port = { postMessage: (m) => entregas.push(m) }; } },
    registerProcessor: (nombre, clase) => { Procesador = clase; },
    sampleRate: 100, // 30 s = 3000 muestras
    Math: Math,
    Int16Array: Int16Array,
  };
  vm.createContext(ambito);
  vm.runInContext(mom.window.MandoMovil.momento.fuenteDelWorklet, ambito);
  const procesador = new Procesador();
  let t = 0;
  const empujar = (segundos) => {
    for (let bloque = 0; bloque < segundos; bloque += 1) {
      const izquierda = Float32Array.from({ length: 100 }, () => ((t += 1) % 1000) / 1000);
      procesador.process([[izquierda, izquierda]]);
    }
  };
  empujar(10);
  procesador.entregar("a");
  comprobar(entregas[0].canales[0].length === 1000, "con 10 s grabados, se entregan esos 10 s");
  empujar(40);
  procesador.entregar("b");
  const ultimos = entregas[1].canales[0];
  // Lo último grabado fue t = 5000 (5000 % 1000 = 0) → el valor final es 0 y el anterior, 999/1000.
  comprobar(ultimos.length === 3000 && Math.abs(ultimos[2998] - Math.round(0.999 * 32767)) <= 1 && ultimos[2999] === 0,
    "pasados los 30 s, se entregan los ÚLTIMOS 30 s, en orden");
  const blob = mom.window.MandoMovil.momento.wav([new Int16Array([1, -2]), new Int16Array([3, -4])], 48000);
  const vista = new DataView(blob.partes[0]);
  const cadena = (desde, largo) => String.fromCharCode(...new Uint8Array(blob.partes[0], desde, largo));
  comprobar(cadena(0, 4) === "RIFF" && cadena(8, 4) === "WAVE" && vista.getUint16(22, true) === 2 && vista.getUint32(24, true) === 48000
    && vista.getInt16(44, true) === 1 && vista.getInt16(46, true) === 3 && vista.getInt16(50, true) === -4,
    "el WAV sale bien hecho: estéreo, 16 bits, muestras intercaladas");
}

probarActividad();
probarMomento();
probarVotos();
probarRepetir();
probarAparte();
probarPresenciaQueBaja();
probarSalidaDeLaRadio();
probarVoz();
probarSubida();
// LAS PISTAS (01-10): la carpeta de grabaciones largas. Con una carpeta falsa en memoria.
async function probarPistas() {
  console.log("PISTAS: LA CARPETA DE GRABACIONES:");
  const archivos = new Map(); // nombre → { bytes, modificado }
  const carpetaFalsa = {
    name: "Mis grabaciones",
    async *entries() { for (const nombre of archivos.keys()) yield [nombre, { kind: "file" }]; yield ["notas.txt", { kind: "file" }]; yield ["sub", { kind: "directory" }]; },
    async getFileHandle(nombre, opciones) {
      if (!archivos.has(nombre) && !(opciones && opciones.create)) throw new Error("no existe " + nombre);
      return {
        createWritable: async () => ({ write: async (contenido) => { archivos.set(nombre, { bytes: contenido, modificado: 1 }); }, close: async () => {} }),
        getFile: async () => ({ lastModified: archivos.get(nombre).modificado, arrayBuffer: async () => archivos.get(nombre).bytes.buffer }),
      };
    },
  };
  const arranques = [];
  const paradas = [];
  const fuentesDePista = [];
  let descifrados = 0;
  const pistas = crearEntorno("?mando=ws://localhost:8124", { cargarPistas: true, atob: atob, Uint8Array: Uint8Array, state: { bpm: 120, playing: true, nextNoteTime: 10.25, step: 2 } });
  const ctx = {
    currentTime: 10,
    decodeAudioData: async (datos) => { descifrados += 1; return { duration: 3, bytes: datos.byteLength }; },
    createBufferSource: () => { const fuente = { playbackRate: { value: 1 }, conectadaA: null, connect(nodo) { nodo.fuente = fuente; }, disconnect() {}, start(t) { arranques.push({ t: t, bucle: this.loop, buffer: this.buffer, tasa: this.playbackRate.value }); }, stop(t) { paradas.push(t); } }; fuentesDePista.push(fuente); return fuente; },
    createGain: () => { const ganancia = { gain: { value: 1, setTargetAtTime(valor) { this.value = valor; }, setValueAtTime() {}, linearRampToValueAtTime(valor) { this.value = valor; } }, fuente: null, connect(nodo) { if (ganancia.fuente) { ganancia.fuente.conectadaA = nodo; ganancia.fuente.ganancia = ganancia; } }, disconnect() {} }; return ganancia; },
    createBuffer: (canales, largo, frecuencia) => { const datos = new Float32Array(largo); return { numberOfChannels: canales, length: largo, sampleRate: frecuencia, duration: largo / frecuencia, getChannelData: () => datos }; },
  };
  pistas.window.audioCtx = ctx;
  pistas.window.masterBus = { nombre: "master" };
  pistas.window.stepDuration = () => 0.125;
  const s = pistas.sockets[0];
  s.readyState = 1;
  s.emitir("open", {});
  const recibidos = (tipo) => s.enviados.map((texto) => JSON.parse(texto)).filter((mensaje) => mensaje.tipo === tipo);
  const asentar = () => new Promise((resolver) => setTimeout(resolver, 5));
  await pistas.window.MandoMovil.pistas.usarCarpeta(carpetaFalsa, true);
  const bytes = Uint8Array.from({ length: 30000 }, (_, i) => (i * 7) % 256);
  const texto = Buffer.from(bytes).toString("base64");
  const trozos = [];
  for (let i = 0; i < texto.length; i += 12000) trozos.push(texto.slice(i, i + 12000));
  const mandar = (id, nombre) => trozos.forEach((datos, parte) => s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pista", id: id, nombre: nombre, mime: "audio/webm;codecs=opus", parte: parte, partes: trozos.length, datos: datos }) }));
  mandar("p1", "../../mi discurso/largo");
  await asentar();
  const guardado = recibidos("pista-lista").pop();
  comprobar(guardado && guardado.ok === true && guardado.nombre === "mi discurso largo.webm" && archivos.has("mi discurso largo.webm"),
    "una pista del móvil (" + trozos.length + " trozos) se guarda como archivo, con un nombre sin rutas");
  const enDisco = archivos.get("mi discurso largo.webm").bytes;
  comprobar(enDisco.length === 30000 && enDisco[12345] === bytes[12345] && enDisco[29999] === bytes[29999], "y es el mismo archivo, byte a byte");
  mandar("p2", "mi discurso largo");
  await asentar();
  comprobar(archivos.has("mi discurso largo 2.webm") && archivos.size === 2, "otra con el mismo nombre no pisa a la primera");
  mandar("p2", "mi discurso largo");
  await asentar();
  comprobar(archivos.size === 2 && recibidos("pista-lista").filter((mensaje) => mensaje.id === "p2" && mensaje.nombre === "mi discurso largo 2.webm").length === 2,
    "un REENVÍO de la misma subida (mismo id) no la guarda otra vez: se contesta con el archivo que ya hay");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pista", id: "mala", nombre: "x", parte: 0, partes: 1, datos: "no es base64!" }) });
  await asentar();
  comprobar(archivos.size === 2, "lo que no cuadra (base64 roto) se ignora");
  archivos.set("copiada a mano.mp3", { bytes: new Uint8Array(10), modificado: 5 });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lista" }) });
  await asentar();
  const lista = recibidos("pistas").pop();
  comprobar(lista && lista.carpeta === "Mis grabaciones" && lista.pistas.map((pista) => pista.nombre).join("|") === "copiada a mano.mp3|mi discurso largo 2.webm|mi discurso largo.webm",
    "la lista lleva lo que hay en la carpeta —también lo copiado a mano— y solo el audio");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "mi discurso largo.webm", bucle: true }) });
  await asentar();
  comprobar(arranques.length === 1 && Math.abs(arranques[0].t - 12) < 1e-9 && arranques[0].bucle === true && arranques[0].buffer.bytes === 30000,
    "lanzar: la pista arranca en el siguiente 1 del compás (12 s), en bucle si se pide");
  comprobar(recibidos("pistas").pop().pistas.find((pista) => pista.nombre === "mi discurso largo.webm").sonando === true, "y el móvil sabe cuál suena");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "mi discurso largo.webm" }) });
  await asentar();
  // El final del bucle «sin fin» (a la hora) también es un stop: no cuenta como parada.
  const paradasDeVerdad = () => paradas.filter((t) => t < 1000);
  comprobar(arranques.length === 2 && paradasDeVerdad().length === 1 && descifrados === 1, "lanzarla otra vez la reinicia (sin montarla sobre sí misma) y no la descifra de nuevo");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "../secreto.wav" }) });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "no-existe.wav" }) });
  await asentar();
  comprobar(arranques.length === 2 && recibidos("pista-lista").filter((mensaje) => mensaje.ok === false).length === 2, "una pista que no está (o un nombre con ruta) no suena, y se dice");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "para" }) });
  await asentar();
  comprobar(paradasDeVerdad().length === 2 && pistas.window.MandoMovil.pistas.sonando().length === 0, "parar las calla todas");
  // Con efectos y modos (01-10): la pista por la cadena de pads con eco, la música apartada, y a otra velocidad o del revés.
  const apartes = [];
  const entradas = [];
  pistas.window.MandoMovil.voz = {
    entradaDeLosPads: (cuando, seca, conEcoSeguro) => { entradas.push(seca === true ? "seca" : (conEcoSeguro === true ? "con-eco" : "eco-del-genero")); return { nombre: seca === true ? "seca" : "con-eco" }; },
    apartarLaMusica: (desde, hasta, quien) => apartes.push({ desde: desde, hasta: hasta, quien: quien }),
    notasDelRobot: () => [48, 52, 55, 60],
  };
  const rampa = Float32Array.from({ length: 1000 }, (_, i) => i / 1000);
  ctx.decodeAudioData = async () => ({ numberOfChannels: 1, length: 1000, sampleRate: 1000, duration: 1, getChannelData: () => rampa });
  const lanzarCon = async (opciones) => {
    s.emitir("message", { data: JSON.stringify(Object.assign({ v: 1, tipo: "pistas", accion: "lanza", nombre: "copiada a mano.mp3" }, opciones)) });
    await asentar();
    return arranques[arranques.length - 1];
  };
  const aguda = await lanzarCon({ modo: "aguda" });
  comprobar(Math.abs(aguda.tasa - Math.pow(2, 7 / 12)) < 1e-9 && entradas.pop() === "seca" && apartes.length === 0, "una pista «aguda» va una quinta arriba; sin efectos entra seca y la música no se toca");
  const conEfectos = await lanzarCon({ efectos: true, modo: "reves" });
  const delReves = conEfectos.buffer.getChannelData(0);
  comprobar(entradas.pop() === "con-eco" && Math.abs(delReves[0] - 0.999) < 1e-6 && delReves[999] === 0 && conEfectos.tasa === 1, "con efectos entra por el eco del género, y «al revés» es la misma pista leída desde el final");
  const aparte = apartes[apartes.length - 1];
  comprobar(aparte.quien === "pista" && Math.abs(aparte.hasta - aparte.desde - 1) < 0.2, "y la música se aparta lo que dura la pista (1 s), con su propio dueño");
  // El volumen (01-10, «se escuchan muy altas»): nacen a media altura y el regulador las mueve, también sonando.
  const conVolumen = await lanzarCon({});
  const gananciaQueSuena = fuentesDePista[fuentesDePista.length - 1].ganancia.gain;
  comprobar(conVolumen && Math.abs(gananciaQueSuena.value - 0.3) < 1e-9 && recibidos("pistas").pop().volumen === 0.5, "una pista nace a media altura (0,3 de ganancia, no 0,8) y el móvil sabe dónde está el regulador");
  const listasAntes = recibidos("pistas").length;
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "volumen", volumen: 0.25 }) });
  await asentar();
  comprobar(Math.abs(gananciaQueSuena.value - 0.075) < 1e-9 && recibidos("pistas").length === listasAntes, "mover el regulador baja la que suena (sin contestar con la lista a cada paso)");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "volumen", volumen: 7 }) });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "volumen", volumen: "alto" }) });
  await asentar();
  comprobar(Math.abs(gananciaQueSuena.value - 1.2) < 1e-9, "un valor fuera de rango se acota y uno que no es número se ignora");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "volumen", volumen: 0.5 }) });
  // Los botones del móvil con la pista YA sonando (01-10, «el botón de en bucle y el eco creo que no funcionan»).
  const sinNada = await lanzarCon({});
  const fuenteQueSuena = fuentesDePista[fuentesDePista.length - 1];
  comprobar(sinNada.bucle === false && entradas.pop() === "seca", "lanzada sin nada: una vez y seca");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "ajusta", nombre: "copiada a mano.mp3", bucle: true, efectos: true }) });
  await asentar();
  comprobar(fuenteQueSuena.loop === true && entradas.pop() === "con-eco" && fuenteQueSuena.conectadaA.nombre === "con-eco" && apartes[apartes.length - 1].hasta - apartes[apartes.length - 1].desde > 600,
    "tocar 🔁 y ✨ con la pista sonando: se pone en bucle y pasa al eco en el acto, sin relanzarla");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "ajusta", nombre: "copiada a mano.mp3", bucle: false, efectos: false }) });
  await asentar();
  comprobar(fuenteQueSuena.loop === false && fuenteQueSuena.conectadaA.nombre === "seca", "y quitarlos también: deja el bucle y vuelve seca");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "para" }) });
  await asentar();
  const vuelta = apartes[apartes.length - 1];
  comprobar(vuelta.hasta <= vuelta.desde + 1e-9, "al pararla, la música vuelve ya");
  // Revisión del 01-10: «para» mientras la pista aún se descifra, dos «lanza» seguidos y un nombre que ya existe.
  const arranquesAntesDeParar = arranques.length;
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "mi discurso largo 2.webm" }) });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "para" }) });
  await asentar();
  comprobar(arranques.length === arranquesAntesDeParar && pistas.window.MandoMovil.pistas.sonando().length === 0, "un «para» que llega mientras la pista se descifra la deja sin arrancar (antes sonaba igual en el siguiente compás)");
  let descifradosALaVez = 0;
  ctx.decodeAudioData = async () => { descifradosALaVez += 1; await asentar(); return { numberOfChannels: 1, length: 1000, sampleRate: 1000, duration: 1, getChannelData: () => rampa }; };
  archivos.set("sin descifrar.wav", { bytes: new Uint8Array(8), modificado: 9 });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "sin descifrar.wav" }) });
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "sin descifrar.wav" }) });
  await asentar(); await asentar(); await asentar();
  comprobar(descifradosALaVez === 1 && arranques.length === arranquesAntesDeParar + 1, "dos «lanza» seguidos de la misma pista la descifran una vez y suena una, no dos");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "para" }) });
  await asentar();
  const listarDeVerdad = carpetaFalsa.entries;
  carpetaFalsa.entries = async function* () {}; // como si el archivo quedara fuera de los 80 de la lista
  const sinPisar = await pistas.window.MandoMovil.pistas.guardarArchivo("copiada a mano", "mp3", new Uint8Array(3));
  carpetaFalsa.entries = listarDeVerdad;
  comprobar(sinPisar === "copiada a mano 2.mp3" && archivos.get("copiada a mano.mp3").bytes.length === 10, "un nombre que ya existe en la carpeta no se pisa aunque no salga en la lista (se pregunta a la carpeta)");
  // Como pad (01-10): cae en la siguiente semicorchea, no en el compás, y no contesta con la lista.
  const listasAntesDelPad = recibidos("pistas").length;
  pistas.sandbox.state.nextNoteTime = 10.25;
  pistas.sandbox.state.playing = true;
  ctx.currentTime = 10.1;
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "copiada a mano.mp3", pad: true }) });
  await asentar();
  const golpe = arranques[arranques.length - 1];
  comprobar(Math.abs(golpe.t - 0.125 * Math.ceil((10.13 - 10.25) / 0.125) - 10.25) < 1e-6 && golpe.t < 10.3 && recibidos("pistas").length === listasAntesDelPad,
    "como pad, la grabación cae en la siguiente semicorchea (" + golpe.t.toFixed(3) + " s, no en el 1) y sin lista de vuelta");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "para" }) });
  await asentar();
  const guardadoDesdeRavero = await pistas.window.MandoMovil.pistas.guardarArchivo("ravero-momento-1", "wav", new Uint8Array(4));
  comprobar(guardadoDesdeRavero === "ravero-momento-1.wav" && archivos.has("ravero-momento-1.wav"), "Ravero también deja sus grabaciones en la carpeta (el momento, el micro del ordenador)");
  // TOCAR ENCIMA (08-10, tocar-encima.js): con `seguir`, la banda sigue la grabación y esta arranca ANTES del 1
  // de la banda lo que tarda en llegar a su primer 1. Un TocarEncima falso dice «su primer 1 cae a 0,3 s».
  const seguidas = [];
  const soltadas = [];
  const anclajes = [];
  pistas.window.TocarEncima = {
    sigueLasGrabaciones: () => false,
    seguirGrabacion: (buffer, nombre, opciones) => { seguidas.push({ nombre: nombre, opciones: opciones }); return { bpm: 120, unoSegundos: 0.3 }; },
    alAcabarLaGrabacion: (nombre, ficha) => soltadas.push({ nombre: nombre, ficha: ficha }),
    anclarGrabacion: (nombre, segundos) => anclajes.push({ nombre: nombre, segundos: segundos }),
  };
  pistas.sandbox.state.nextNoteTime = 10.25;
  pistas.sandbox.state.step = 2;
  ctx.currentTime = 10.1;
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "copiada a mano.mp3", seguir: true }) });
  await asentar();
  const fuenteSeguida = fuentesDePista[fuentesDePista.length - 1];
  const arranqueSeguido = arranques[arranques.length - 1];
  // El 1 de la banda: 10,25 − 2 pasos = 10,0, ya pasado → el siguiente, 12,0; la grabación, 0,3 s antes.
  comprobar(seguidas.length === 1 && seguidas[0].opciones.tasa === 1 && Math.abs(arranqueSeguido.t - 11.7) < 1e-6,
    "con «seguir», la banda sigue la grabación y esta arranca 0,3 s antes del 1 (" + arranqueSeguido.t.toFixed(3) + " s) para que su primer 1 caiga en el de la banda");
  comprobar(anclajes.length === 1 && anclajes[0].nombre === "copiada a mano.mp3" && Math.abs(anclajes[0].segundos - 12) < 1e-6,
    "y sus acordes se anclan en ese 1 de la banda (12 s): desde ahí, compás a compás");
  // Relanzarla: la vieja se para DESPUÉS de que la nueva ya se siga; su final trae SU ficha, no la vigente.
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "copiada a mano.mp3", seguir: true }) });
  await asentar();
  fuenteSeguida.onended();
  comprobar(seguidas.length === 2 && soltadas.length === 1 && soltadas[0].nombre === "copiada a mano.mp3"
    && soltadas[0].ficha === seguidas[0].opciones.ficha && soltadas[0].ficha !== seguidas[1].opciones.ficha,
  "al acabar la grabación seguida se suelta con SU ficha: relanzarla no suelta a la que sigue sonando");
  fuentesDePista[fuentesDePista.length - 1].onended();
  seguidas.splice(1);
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "copiada a mano.mp3" }) });
  await asentar();
  comprobar(seguidas.length === 1 && Math.abs(arranques[arranques.length - 1].t - 12) < 1e-6, "sin «seguir» (y con el interruptor apagado) no se sigue nada y arranca en el 1 como siempre");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "lanza", nombre: "copiada a mano.mp3", pad: true, seguir: true }) });
  await asentar();
  comprobar(seguidas.length === 1, "un pad no se sigue nunca, aunque lo pida (un golpe no tiene pulso)");
  s.emitir("message", { data: JSON.stringify({ v: 1, tipo: "pistas", accion: "para" }) });
  await asentar();
}

// MÁSTER, AYUDANTES E INVITADOS (01-10): la corona y los permisos, con mensajes firmados por el relé.
function probarPermisos() {
  console.log("MÁSTER, AYUDANTES E INVITADOS:");
  const sala = crearEntorno("?mando=ws://localhost:8124", { cargarPermisos: true, cargarInstrumento: true, clearTimeout: () => {}, state: { bpm: 120, playing: false } });
  const llamadas = [];
  sala.window.ensureGenreSignatureFx = { aDemanda: (nombre) => { llamadas.push(nombre); return true; } };
  sala.window.ensureDjScratch = { aDemanda: (nombre) => { llamadas.push(nombre); return true; } };
  sala.sandbox.audioCtx = { currentTime: 5, state: "running" };
  const s = sala.sockets[0];
  s.readyState = 1;
  s.emitir("open", {});
  const llega = (dato) => s.emitir("message", { data: JSON.stringify(Object.assign({ v: 1 }, dato)) });
  const de = (id, nivel, dato) => llega(Object.assign({ origen: { id: id, nivel: nivel } }, dato));
  const salidos = (tipo) => s.enviados.map((texto) => JSON.parse(texto)).filter((mensaje) => mensaje.tipo === tipo);
  const ultimoEstado = () => salidos("permisos").pop();
  const pad = (id, nivel, efecto, t) => {
    de(id, nivel, { tipo: "disparo", efecto: efecto, t: t });
    bombear(sala.cuadros, sala.cuadros.length);
  };

  llega({ tipo: "presencia", mandos: 1, moviles: [{ id: "m1", nivel: "admin" }] });
  comprobar(ultimoEstado().master && ultimoEstado().master.id === "m1", "el primer ayudante que entra, solo, es el máster sin pedirlo");
  const llave = salidos("corona-llave").pop();
  comprobar(llave && llave.para === "m1" && llave.llave.length === 32, "y recibe, solo él, la llave de la corona");

  llega({ tipo: "presencia", mandos: 3, moviles: [{ id: "m1", nivel: "admin" }, { id: "m2", nivel: "admin" }, { id: "m3", nivel: "invitado" }] });
  de("m3", "invitado", { tipo: "corona", accion: "pide" });
  de("m2", "admin", { tipo: "corona", accion: "pide" });
  comprobar(ultimoEstado().master.id === "m1" && salidos("acuse").some((acuse) => acuse.para === "m2" && acuse.motivo === "ocupada"), "con la corona cogida, otro ayudante no se la quita (se le dice que está ocupada); un invitado ni la pide");

  pad("m3", "invitado", "zap", 1000);
  pad("m3", "invitado", "voz", 2000);
  comprobar(llamadas.join(",") === "zap" && salidos("acuse").some((acuse) => acuse.para === "m3" && acuse.motivo === "permiso" && acuse.accion === "voces"),
    "por defecto un invitado toca los pads de efectos pero no las voces (y se le dice, solo a él)");
  de("m3", "invitado", { tipo: "accion", accion: "siguiente" });
  comprobar(salidos("acuse").some((acuse) => acuse.para === "m3" && acuse.accion === "direccion"), "ni cambia de canción");

  de("m2", "admin", { tipo: "permisos", admins: { tocar: false } });
  comprobar(ultimoEstado().admins.tocar === true, "un ayudante no puede cambiar los permisos");
  de("m1", "admin", { tipo: "permisos", admins: { tocar: false }, invitados: { voces: true } });
  comprobar(ultimoEstado().admins.tocar === false && ultimoEstado().invitados.voces === true, "el máster sí");
  llamadas.length = 0;
  pad("m2", "admin", "zap", 3000);
  pad("m1", "admin", "zap", 4000);
  comprobar(llamadas.join(",") === "zap", "y se aplica: el ayudante ya no toca los pads; el máster lo puede todo siempre");
  de("m2", "admin", { tipo: "nota", tecla: 3, on: false });
  de("m2", "admin", { tipo: "suelta-pad", efecto: "zap" });
  comprobar(!salidos("acuse").some((acuse) => acuse.para === "m2" && acuse.accion === null), "soltar una tecla o un pad siempre vale: nada se queda colgado");

  // Una presencia que trae `origen` la manda un móvil haciéndose pasar por el relé (19-11, auditoría): con ella un
  // invitado se ponía de «admin» y, sin el máster en la lista, se quedaba la corona a los 30 s.
  de("m3", "invitado", { tipo: "presencia", mandos: 1, moviles: [{ id: "m3", nivel: "admin" }] });
  comprobar(ultimoEstado().master.id === "m1" && ultimoEstado().master.ausente === false, "una presencia falsa de un móvil (con origen) no cambia nada: el máster sigue presente");
  // Se va un momento y vuelve con el MISMO número: la corona no se le quita al cumplirse el margen.
  llega({ tipo: "presencia", mandos: 2, moviles: [{ id: "m2", nivel: "admin" }, { id: "m3", nivel: "invitado" }] });
  llega({ tipo: "presencia", mandos: 3, moviles: [{ id: "m1", nivel: "admin" }, { id: "m2", nivel: "admin" }, { id: "m3", nivel: "invitado" }] });
  comprobar(ultimoEstado().master.id === "m1" && ultimoEstado().master.ausente === false, "si el máster vuelve con su mismo número, deja de contar como ausente");

  // El máster pierde la cobertura y vuelve con otro número y su llave.
  llega({ tipo: "presencia", mandos: 2, moviles: [{ id: "m2", nivel: "admin" }, { id: "m3", nivel: "invitado" }] });
  comprobar(ultimoEstado().master && ultimoEstado().master.ausente === true, "si el máster se va, se le guarda la corona un momento");
  llega({ tipo: "presencia", mandos: 3, moviles: [{ id: "m2", nivel: "admin" }, { id: "m3", nivel: "invitado" }, { id: "m4", nivel: "admin" }] });
  de("m4", "admin", { tipo: "corona", accion: "reclama", llave: "mala" });
  comprobar(ultimoEstado().master.id === "m1", "con una llave falsa no se recupera");
  de("m4", "admin", { tipo: "corona", accion: "reclama", llave: llave.llave });
  comprobar(ultimoEstado().master.id === "m4" && ultimoEstado().master.ausente === false, "con su llave la recupera, con su número nuevo");

  // Suelta la corona (elige otro avatar): libre, y con dos ayudantes la coge quien la pida.
  de("m4", "admin", { tipo: "corona", accion: "suelta" });
  comprobar(ultimoEstado().master === null, "al soltarla queda libre (hay dos ayudantes: nadie la recibe sin pedirla)");
  de("m2", "admin", { tipo: "corona", accion: "pide", de: "🦦 Nutria" });
  comprobar(ultimoEstado().master.id === "m2" && ultimoEstado().master.apodo === "🦦 Nutria", "libre, la coge el primero que la pide, con su apodo");

  // Desde el ordenador.
  sala.window.MandoMovil.permisos.quitarCorona();
  llega({ tipo: "presencia", mandos: 1, moviles: [{ id: "m2", nivel: "admin" }] });
  comprobar(ultimoEstado().master === null, "si la quita el ordenador, nadie la recibe sin pedirla (aunque quede uno solo)");
  comprobar(sala.window.MandoMovil.permisos.darCorona("m2") === true && ultimoEstado().master.id === "m2", "el ordenador también puede darla");
  comprobar(sala.window.MandoMovil.permisos.darCorona("m3") === false, "a un invitado, no");

  // Un relé de antes: sin origen ni lista, todo vale como hasta ahora.
  llamadas.length = 0;
  llega({ tipo: "disparo", efecto: "airhorn", t: 9000 });
  bombear(sala.cuadros, sala.cuadros.length);
  comprobar(llamadas.join(",") === "airhorn", "sin origen (un relé de antes) todo vale, como antes");
  // El pánico (01-10): solo el máster (m2 ahora); lo hace todo y se lo cuenta a todos.
  llega({ tipo: "presencia", mandos: 2, moviles: [{ id: "m2", nivel: "admin" }, { id: "m5", nivel: "invitado" }] });
  const hechos = [];
  sala.window.MandoMovil.soltarTodo = () => hechos.push("soltar");
  sala.window.MandoMovil.pistas = { pararTodas: () => hechos.push("pistas") };
  sala.window.MandoMovil.voz = { callarTodo: () => { throw new Error("roto"); } };
  de("m5", "invitado", { tipo: "panico" });
  comprobar(hechos.length === 0 && salidos("acuse").some((acuse) => acuse.accion === "panico" && acuse.para === "m5" && acuse.motivo === "permiso"), "un invitado no puede dar al pánico");
  de("m2", "admin", { tipo: "panico" });
  comprobar(hechos.join(",") === "soltar,pistas" && salidos("acuse").some((acuse) => acuse.accion === "panico" && acuse.aceptada === true && !acuse.para),
    "el máster sí: suelta todo y para las grabaciones (aunque un paso falle, los demás se hacen) y se lo cuenta a todos");
  // Echar (01-10): solo el máster, solo a invitados; llave nueva y la orden va a la sala.
  let llavesNuevas = 0;
  sala.window.MandoMovil.nuevaLlaveDeInvitados = () => { llavesNuevas += 1; return "LLAVENUEVA" + llavesNuevas; };
  de("m5", "invitado", { tipo: "echar", id: "m2" });
  de("m2", "admin", { tipo: "echar", id: "m2" });
  comprobar(llavesNuevas === 0 && salidos("acuse").some((acuse) => acuse.accion === "echar" && acuse.para === "m5"), "un invitado no echa a nadie, y a un ayudante no se le echa así");
  de("m2", "admin", { tipo: "echar", id: "m5" });
  const orden = salidos("sala-echar").pop();
  comprobar(llavesNuevas === 1 && orden && orden.id === "m5" && orden.tokenInvitados === "LLAVENUEVA1", "el máster echa al invitado: llave de invitados nueva y la sala lo cierra");
  const guardados = JSON.parse(sala.sandbox.localStorage.getItem("ravero.mando.permisos"));
  comprobar(guardados.admins.tocar === false && guardados.invitados.voces === true, "los permisos se recuerdan en el navegador");
}

/** Una sala con el puente encendido y su socket abierto, y las ayudas de siempre para hablarle. */
function salaAbierta(extra) {
  const sala = crearEntorno("?mando=ws://localhost:8124", Object.assign({ cargarPermisos: true, clearTimeout: () => {}, state: { bpm: 120, playing: false } }, extra));
  const s = sala.sockets[0];
  s.readyState = 1;
  s.emitir("open", {});
  const llega = (dato) => s.emitir("message", { data: JSON.stringify(Object.assign({ v: 1 }, dato)) });
  const de = (id, nivel, dato) => llega(Object.assign({ origen: { id: id, nivel: nivel } }, dato));
  const salidos = (tipo) => s.enviados.map((texto) => JSON.parse(texto)).filter((mensaje) => mensaje.tipo === tipo);
  const permite = (id, nivel, dato) => sala.window.MandoMovil.permisos.permite(Object.assign({ v: 1, origen: { id: id, nivel: nivel } }, dato));
  // El primer ayudante, solo, es el máster; luego llegan los demás.
  llega({ tipo: "presencia", mandos: 1, moviles: [{ id: "m1", nivel: "admin" }] });
  llega({ tipo: "presencia", mandos: 3, moviles: [{ id: "m1", nivel: "admin" }, { id: "m2", nivel: "admin" }, { id: "m3", nivel: "invitado" }] });
  return { sala: sala, llega: llega, de: de, salidos: salidos, permite: permite, ultimoEstado: () => salidos("permisos").pop() };
}

// PASAR EL MICRO (03-10): el máster le deja a un móvil hacerlo todo unos segundos.
function probarMicro() {
  console.log("PASAR EL MICRO:");
  const { sala, de, llega, permite, salidos, ultimoEstado } = salaAbierta();
  const siguiente = { tipo: "accion", accion: "siguiente" };
  comprobar(permite("m3", "invitado", siguiente) === false, "sin micro, un invitado no cambia de canción");
  de("m2", "admin", { tipo: "micro", id: "m3", segundos: 30 });
  comprobar(ultimoEstado().micro === null && salidos("acuse").some((acuse) => acuse.accion === "micro" && acuse.para === "m2" && acuse.motivo === "permiso"), "un ayudante no pasa el micro (y se le dice)");
  de("m1", "admin", { tipo: "micro", id: "m3", segundos: 30 });
  const micro = ultimoEstado().micro;
  comprobar(micro && micro.id === "m3" && micro.quedan > 29000 && micro.quedan <= 30000 && typeof micro.hasta === "number", "el máster se lo pasa: el estado dice quién y cuánto le queda");
  comprobar(permite("m3", "invitado", siguiente) === true && permite("m3", "invitado", { tipo: "desvio", destino: "filtro", valor: 0.5 }) === true, "con el micro, el invitado lo puede todo");
  de("m3", "invitado", { tipo: "permisos", invitados: { direccion: true } });
  de("m3", "invitado", { tipo: "micro", id: "m2" });
  comprobar(ultimoEstado().invitados.direccion === false && ultimoEstado().micro.id === "m3", "pero no es la corona: ni cambia permisos ni pasa el micro");
  const finDelMicro = sala.temporizadores.filter((temporizador) => temporizador.espera === 30000).pop();
  finDelMicro.fn();
  comprobar(ultimoEstado().micro === null && permite("m3", "invitado", siguiente) === false, "a los 30 s se acaba solo y vuelve a lo suyo");
  de("m1", "admin", { tipo: "micro", id: "m2", segundos: 999 });
  comprobar(ultimoEstado().micro.quedan > 119000 && ultimoEstado().micro.quedan <= 120000, "como mucho dos minutos");
  de("m1", "admin", { tipo: "micro", id: null });
  comprobar(ultimoEstado().micro === null, "el máster lo corta antes");
  sala.window.MandoMovil.permisos.darMicro("m3", 30);
  llega({ tipo: "presencia", mandos: 2, moviles: [{ id: "m1", nivel: "admin" }, { id: "m2", nivel: "admin" }] });
  comprobar(ultimoEstado().micro === null, "si se va quien lo tiene, se acaba");
  comprobar(sala.window.MandoMovil.permisos.darMicro("m1", 30) === false, "al máster no se le pasa: ya lo puede todo");
  comprobar(sala.window.MandoMovil.estado().capacidades.indexOf("micro") >= 0, "Ravero dice que sabe pasarlo");
}

// REACCIONES (03-10): de cualquiera, con freno, flotando en Ravero y repartidas a todos en paquetes.
function probarReacciones() {
  console.log("REACCIONES:");
  const { sala, de, salidos } = salaAbierta({ cargarReacciones: true });
  const temporizadoresAntes = sala.temporizadores.length;
  de("m3", "invitado", { tipo: "reaccion", emoji: "🔥", de: "🦊 Zorro" });
  de("m3", "invitado", { tipo: "reaccion", emoji: "👏", de: "🦊 Zorro" });
  de("m1", "admin", { tipo: "reaccion", emoji: "💃" });
  de("m2", "admin", { tipo: "reaccion", emoji: "💩" });
  comprobar(!salidos("acuse").some((acuse) => acuse.para === "m3"), "un invitado reacciona sin pedir permiso");
  const repartos = sala.temporizadores.slice(temporizadoresAntes).filter((temporizador) => temporizador.espera === 300);
  comprobar(repartos.length === 1, "las de varios móviles se juntan: un solo reparto");
  repartos[0].fn();
  const paquete = salidos("reaccion").pop();
  comprobar(paquete && JSON.stringify(paquete.lista) === JSON.stringify([{ emoji: "🔥", de: "🦊 Zorro" }, { emoji: "💃" }]) && !paquete.para,
    "llegan a todos los móviles (la segunda del mismo móvil, demasiado seguida, se frena; una que no es de la lista, fuera)");
  const capa = sala.creados.find((elemento) => elemento.id === "mandoReacciones");
  comprobar(capa && capa.hijos.length === 2 && capa.hijos[0].textContent === "🔥", "y flotan en la pantalla de Ravero");
  comprobar(sala.window.MandoMovil.estado().capacidades.indexOf("reaccion") >= 0, "Ravero dice que las sabe enseñar");
}

// QUIÉN HIZO QUÉ (03-10): una entrada por gesto, solo al máster y con freno de envío.
function probarRegistro() {
  console.log("QUIÉN HIZO QUÉ:");
  const { sala, de, salidos } = salaAbierta({ cargarActividad: true, cargarRegistro: true });
  const enviosDelRegistro = () => sala.temporizadores.filter((temporizador) => temporizador.fn.name === "enviarYa");
  comprobar(enviosDelRegistro().length === 1, "al coger la corona, al máster le llega la lista sin pedirla");
  enviosDelRegistro()[0].fn();
  const enviosAntes = enviosDelRegistro().length;
  for (let vez = 0; vez < 3; vez += 1) de("m2", "admin", { tipo: "disparo", efecto: "airhorn", de: "Ane" });
  for (let vez = 0; vez < 5; vez += 1) de("m2", "admin", { tipo: "desvio", destino: "filtro", valor: -0.1 * vez - 0.1, de: "Ane" });
  de("m3", "invitado", { tipo: "desvio", destino: "filtro", valor: 0.3 });
  const envios = enviosDelRegistro().slice(enviosAntes);
  comprobar(envios.length === 1 && envios[0].espera > 400, "muchos mensajes seguidos: un solo envío, y no antes de medio segundo del anterior");
  envios[0].fn();
  const paquete = salidos("registro").pop();
  const textos = paquete ? paquete.entradas.map((entrada) => entrada.quien + " " + entrada.texto + (entrada.cuenta > 1 ? " ×" + entrada.cuenta : "") + (entrada.negada ? " (no)" : "")) : [];
  comprobar(paquete && paquete.para === "m1", "va solo al máster");
  comprobar(textos.join(" | ") === "Invitado 3 sin permiso para 🎚 Efectos (no) | Ane bajó 🎚 Filtro | Ane lanzó 🎛 Airhorn ×3", "una entrada por gesto, con quién, y los «no» también: " + textos.join(" | "));
  const antes = salidos("registro").length;
  de("m2", "admin", { tipo: "registro" });
  comprobar(salidos("registro").length === antes, "un ayudante no lo puede pedir");
  de("m1", "admin", { tipo: "registro" });
  comprobar(salidos("registro").length === antes + 1, "el máster lo pide al abrir su hoja y le llega al momento");
}

// LÍMITES DEL MÁSTER (03-10): tope de volumen y pads por minuto para los invitados.
function probarLimites() {
  console.log("LÍMITES DEL MÁSTER:");
  const { sala, de, permite, salidos, ultimoEstado } = salaAbierta();
  de("m1", "admin", { tipo: "permisos", invitados: { efectos: true, direccion: true }, limites: { invitados: { volumen: 0.5, padsPorMinuto: 2 } } });
  comprobar(JSON.stringify(ultimoEstado().limites) === JSON.stringify({ invitados: { volumen: 0.5, padsPorMinuto: 2 } }), "el máster los pone y se cuentan con los permisos");
  const nota = { v: 1, tipo: "nota", tecla: 3, on: true, velocidad: 0.9, origen: { id: "m3", nivel: "invitado" } };
  const bateria = { v: 1, tipo: "desvio", destino: "bateria", valor: 0.8, origen: { id: "m3", nivel: "invitado" } };
  const filtro = { v: 1, tipo: "desvio", destino: "filtro", valor: 0.8, origen: { id: "m3", nivel: "invitado" } };
  const permisos = sala.window.MandoMovil.permisos;
  comprobar(permisos.permite(nota) && nota.velocidad === 0.5 && permisos.permite(bateria) && bateria.valor === 0 && permisos.permite(filtro) && filtro.valor === 0.8,
    "con tope del 50 %, sus teclas suenan al 50 % y su ruleta de mezcla no sube el grupo (el filtro, sí)");
  comprobar(permite("m3", "invitado", { tipo: "volumen", paso: 1 }) === false && permite("m3", "invitado", { tipo: "volumen", paso: -1 }) === true
    && salidos("acuse").some((acuse) => acuse.para === "m3" && acuse.accion === "volumen" && acuse.motivo === "limite"), "no sube el volumen general (bajarlo, sí), y se le dice por qué");
  const pad = { tipo: "disparo", efecto: "zap" };
  comprobar(permite("m3", "invitado", pad) && permite("m3", "invitado", pad) && !permite("m3", "invitado", pad)
    && salidos("acuse").some((acuse) => acuse.para === "m3" && acuse.accion === "pads" && acuse.motivo === "limite"), "dos pads por minuto: el tercero no, con su motivo");
  const deAyudante = { v: 1, tipo: "nota", tecla: 3, on: true, velocidad: 0.9, origen: { id: "m2", nivel: "admin" } };
  comprobar(permisos.permite(deAyudante) && deAyudante.velocidad === 0.9 && permite("m2", "admin", pad) && permite("m2", "admin", pad) && permite("m2", "admin", pad), "a los ayudantes no les afecta");
  de("m1", "admin", { tipo: "permisos", limites: { invitados: { padsPorMinuto: 0 } } });
  comprobar(permite("m3", "invitado", pad) === true && ultimoEstado().limites.invitados.volumen === 0.5, "sin límite de pads vuelve a poder (y el tope de volumen sigue como estaba)");
  const guardados = JSON.parse(sala.sandbox.localStorage.getItem("ravero.mando.permisos"));
  comprobar(guardados.limites && guardados.limites.volumen === 0.5, "se guardan con los permisos");
}

// LA LISTA DE LA SESIÓN (03-10): qué sonó mientras se grababa, con su hora y quién tocó.
function probarListaDeSesion() {
  console.log("LA LISTA DE LA SESIÓN:");
  const latidos = [];
  const estado = { bpm: 120, playing: true, autoComposerGenre: "techno", autoComposerSongCounter: 1, arrangementSectionName: "intro" };
  const { sala, de } = salaAbierta({ cargarActividad: true, cargarRegistro: true, cargarSesionLista: true, state: estado, setInterval: (fn) => latidos.push(fn) });
  const lista = sala.window.MandoMovil.listaDeSesion;
  lista.empezar();
  de("m2", "admin", { tipo: "disparo", efecto: "zap", de: "Ane" });
  de("m3", "invitado", { tipo: "reaccion", emoji: "🔥", de: "🦊 Zorro" });
  estado.arrangementSectionName = "drop";
  latidos[latidos.length - 1]();
  estado.autoComposerGenre = "asiandub";
  latidos[latidos.length - 1]();
  de("m3", "invitado", { tipo: "golpe", mano: "izq", velocidad: 0.7, de: "🦊 Zorro" });
  const hecha = lista.terminar();
  comprobar(hecha && hecha.tramos.length === 2 && hecha.tramos[0].genero === "techno" && hecha.tramos[1].genero === "asiandub" && hecha.tramos[0].t === 0, "un tramo por estilo, con su hora en la grabación");
  comprobar(hecha.tramos[0].secciones.map((una) => una.seccion).join(",") === "intro,drop", "con las secciones por las que pasó");
  comprobar(hecha.tramos[0].quien.join(",") === "Ane" && hecha.tramos[1].quien.join(",") === "🦊 Zorro", "y quién tocó en cada tramo (una reacción no es tocar)");
  comprobar(lista.terminar() === null && lista.ahora() === null, "sin grabar, no se apunta nada");
}

// UN PLATO POR MÓVIL (01-10): cada móvil (por su número en la sala) tiene su procesador, su disco y
// su silencio de la canción; al irse uno, se desmonta solo el suyo.
async function probarVariosPlatos() {
  console.log("UN PLATO POR MÓVIL:");
  const nodos = [];
  class NodoFalso {
    constructor() {
      this.mensajes = [];
      this.port = { postMessage: (mensaje) => this.mensajes.push(mensaje) };
      this.connect = () => {};
      this.disconnect = () => {};
      nodos.push(this);
    }
  }
  const entorno = crearEntorno("?mando=ws://localhost:8124", {
    cargarPlato: true, cargarPermisos: true, clearTimeout: () => {},
    AudioWorkletNode: NodoFalso, URL: { createObjectURL: () => "blob:plato", revokeObjectURL: () => {} }, Blob: class {},
    Array: Array, Float32Array: Float32Array, Infinity: Infinity,
  });
  const pedidosDeSilencio = [];
  const nodo = () => ({ connect() {}, disconnect() {} });
  entorno.window.audioCtx = {
    currentTime: 20, sampleRate: 1000,
    audioWorklet: { addModule: () => Promise.resolve() },
    createGain: () => Object.assign(nodo(), { gain: { value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} } }),
    createConstantSource: () => Object.assign(nodo(), { offset: { value: 0, cancelScheduledValues() {}, setTargetAtTime() {} }, start() {}, stop() {} }),
  };
  entorno.window.masterBus = nodo();
  entorno.window.musicBus = nodo();
  entorno.window.musicSweepFilterNode = nodo();
  entorno.window.musicDuckGainNode = { gain: { value: 1 } };
  entorno.window.ensureDjScratch = { vinilo: () => ({ length: 900, getChannelData: () => new Float32Array(900).fill(0.5) }) };
  const s = entorno.sockets[0];
  s.readyState = 1;
  s.emitir("open", {});
  const aparteDeVerdad = entorno.window.MandoMovil.aparte.pedir;
  entorno.window.MandoMovil.aparte.pedir = function (ctx, param, quien, profundidad) {
    pedidosDeSilencio.push(quien + ":" + profundidad);
    return aparteDeVerdad.apply(this, arguments);
  };
  const llega = (dato) => s.emitir("message", { data: JSON.stringify(Object.assign({ v: 1 }, dato)) });
  llega({ tipo: "presencia", mandos: 2, moviles: [{ id: "m1", nivel: "admin" }, { id: "m2", nivel: "admin" }] });
  llega({ tipo: "plato", abierto: true, fuente: "musica", origen: { id: "m1", nivel: "admin" } });
  llega({ tipo: "plato", abierto: true, fuente: "vinilo", origen: { id: "m2", nivel: "admin" } });
  await new Promise((listo) => setTimeout(listo, 0));
  const listos = s.enviados.map((texto) => JSON.parse(texto)).filter((mensaje) => mensaje.tipo === "plato-listo");
  comprobar(entorno.window.MandoMovil.plato.cuantos() === 2 && nodos.length === 2, "dos móviles abren el plato: dos platos, cada uno con su procesador");
  comprobar(listos.some((mensaje) => mensaje.para === "m1" && mensaje.fuente === "musica") && listos.some((mensaje) => mensaje.para === "m2" && mensaje.fuente === "vinilo"),
    "cada móvil tiene su fuente (uno la canción, otro el «aaah») y su respuesta le llega solo a él");
  llega({ tipo: "plato", puntos: [[1000, 0.1], [1030, 0.2]], origen: { id: "m2", nivel: "admin" } });
  comprobar(nodos[1].mensajes.some((mensaje) => mensaje.tipo === "puntos") && !nodos[0].mensajes.some((mensaje) => mensaje.tipo === "puntos"), "lo que rasca uno mueve SU disco, no el del otro");
  llega({ tipo: "plato", puntos: [[2000, 0.1]], origen: { id: "m1", nivel: "admin" } });
  comprobar(pedidosDeSilencio.includes("plato:m1:1"), "al rascar la canción, la calla con su propio nombre (los silencios de varios platos se suman, no se pisan)");
  llega({ tipo: "presencia", mandos: 1, moviles: [{ id: "m1", nivel: "admin" }] });
  comprobar(entorno.window.MandoMovil.plato.cuantos() === 1 && nodos[1].mensajes.some((mensaje) => mensaje.tipo === "fin") && !nodos[0].mensajes.some((mensaje) => mensaje.tipo === "fin"),
    "se va el segundo móvil: se desmonta su plato y el del primero sigue");
  entorno.window.MandoMovil.plato.soltarTodos();
  comprobar(entorno.window.MandoMovil.plato.cuantos() === 0, "el pánico cierra todos los platos");
}

probarPermisos();
probarMicro();
probarReacciones();
probarRegistro();
probarLimites();
probarListaDeSesion();
probarVariosPlatos()
  .catch((error) => {
    console.error("  ✗ la prueba de varios platos ha lanzado: " + error.stack);
    fallos += 1;
  })
  .then(probarPlato)
  .catch((error) => {
    console.error("  ✗ la prueba del plato ha lanzado: " + error.stack);
    fallos += 1;
  })
  .then(probarPistas)
  .catch((error) => {
    console.error("  ✗ la prueba de las pistas ha lanzado: " + error.stack);
    fallos += 1;
  })
  .then(() => process.exit(fallos === 0 ? 0 : 1));
