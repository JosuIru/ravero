/**
 * RED DE FALLOS — que un error deje rastro aunque nadie mire la consola.
 * ============================================================================
 * Este motor pierde el 60% de sus errores: 787 de los 1.317 `catch` del código están
 * vacíos, y hasta ahora no había NADA escuchando a nivel de ventana. El resultado es el
 * fallo típico de aquí: algo revienta, el catch se lo traga, una capa deja de sonar, y lo
 * único que queda es un "suena raro" sin una sola línea en ningún sitio. Peor en MÓVIL,
 * que es donde se escucha de verdad y donde no hay consola que abrir.
 *
 * Tres cosas, y ninguna toca el sonido:
 *
 *  1. ERRORES NO CAPTURADOS — window 'error' y 'unhandledrejection'. Se guardan con su
 *     sitio y su hora, deduplicados (un fallo dentro del bucle de audio se repetiría a
 *     cientos por minuto y taparía al resto).
 *
 *  2. SCRIPTS QUE NO CARGAN — el fallo que ya ha mordido dos veces en producción: añadir
 *     un módulo empuja el troceo de 28 bundles a 29, la subida "solo modificados" deja
 *     fuera el archivo NUEVO, y el 404 se manifiesta como ReferenceError en cascada
 *     (UI_TIER_LABELS / audioCtx sin definir = un bundle entero que no está). El evento
 *     'error' de un <script> no burbujea, así que se escucha en fase de CAPTURA.
 *
 *  3. UN AVISO QUE SE VE SIN CONSOLA — franja discreta abajo con el sello de build y el
 *     primer error. Con el sello a la vista se distingue de un vistazo el bug real del
 *     "el hosting me está sirviendo un bundle rancio", que es la otra mitad de las veces.
 *
 * Se carga PRONTO a propósito (tras logger.js y knobs-por-url.js): lo que pasa antes de
 * registrarse no lo ve nadie, y el arranque es justo donde más se rompe.
 *
 * Consultar a mano:  window.RedDeFallos.informe()   → tabla en consola
 *                    window.RedDeFallos.fallos()    → los objetos, para inspeccionar
 * Apagar la franja:  ?knob=RED_DE_FALLOS_AVISO=false   (el registro sigue)
 * Apagar todo:       ?knob=RED_DE_FALLOS=false
 */
(function () {
  'use strict';


  const MAXIMO_GUARDADO = 50;      // suficiente para diagnosticar, no un log infinito
  const fallos = [];
  // Cuántas veces se ha avisado de cada contexto. Sirve para dos cosas: contar de verdad
  // (el informe no miente aunque se deje de registrar) y, sobre todo, para poder salir
  // barato cuando el aviso vive en el camino caliente del audio. Ver `avisar`.
  const vecesPorContexto = new Map();
  const TOPE_POR_CONTEXTO = 3;
  const vistos = new Map();        // firma -> índice en `fallos`, para deduplicar
  const anotaciones = [];          // los errores tragados a propósito (anotar): aparte de los fallos
  const vecesAnotadas = new Map();
  let franja = null;

  const ahora = () => {
    try { return new Date().toTimeString().slice(0, 8); } catch (e) { return '??:??:??'; }
  };

  /** De una línea de pila saca "archivo.js:línea"; sin ella, lo que haya. */
  function sitioDePila(pila) {
    const linea = String(pila || '').split('\n')[1] || '';
    const con = linea.match(/([\w.@-]+\.js):(\d+)/);
    if (con) return con[1] + ':' + con[2];
    const sin = linea.match(/([\w.@-]+\.js)/);
    return sin ? sin[1] : 'desconocido';
  }

  /** Nombre corto del archivo: "…/src/audio/trigger-bass.js:120" → "trigger-bass.js:120". */
  function sitioCorto(url, linea) {
    let nombre = String(url || '').split('?')[0].split('/').pop() || 'desconocido';
    if (Number.isFinite(Number(linea)) && Number(linea) > 0) nombre += ':' + linea;
    return nombre;
  }

  function registrar(tipo, mensaje, sitio) {
    const firma = tipo + '|' + mensaje + '|' + sitio;
    if (vistos.has(firma)) {
      const previo = fallos[vistos.get(firma)];
      previo.veces += 1;
      previo.ultimaVez = ahora();
      return previo;
    }
    if (fallos.length >= MAXIMO_GUARDADO) return null;
    const fallo = { tipo, mensaje, sitio, veces: 1, primeraVez: ahora(), ultimaVez: ahora(), build: window.__BUILD__ || '?' };
    vistos.set(firma, fallos.length);
    fallos.push(fallo);
    try { console.error('[red-de-fallos] ' + tipo + ' · ' + sitio + ' · ' + mensaje); } catch (e) { /* consola cerrada */ }
    mostrarFranja(fallo);
    // Con fecha y con lo que sonaba, y sobrevive a la recarga (esta lista no): caja-negra-del-motor.js.
    try { window.CajaNegraDelMotor?.anotar('fallo', { clase: tipo, mensaje: String(mensaje).slice(0, 200), sitio }); } catch (e) { void e; /* la caja negra nunca tumba al que registra */ }
    return fallo;
  }

  // ── 1 y 2: errores de código y recursos que no cargan ─────────────────────
  window.addEventListener('error', function (evento) {
    try {
      const destino = evento && evento.target;
      // Un recurso que falla (script/img/audio) dispara 'error' sobre el ELEMENTO y sin
      // mensaje. Es el 404 de bundle nuevo, y es el más útil de todos los avisos.
      if (destino && destino !== window && destino.tagName) {
        const etiqueta = String(destino.tagName).toLowerCase();
        if (etiqueta === 'script' || etiqueta === 'link') {
          // SOLO LO NUESTRO (2026-09-18, el usuario: franja roja "FALLO EN EL MOTOR · no carga
          // count.js"). count.js es la analítica de un tercero (gc.zgo.at): la bloquea cualquier
          // adblock, o un móvil sin salida, y el motor está perfecto. Alarmar con eso gasta la
          // credibilidad de la franja, que existe para el bundle que falta. Un recurso de OTRO
          // ORIGEN se anota en consola y no pinta nada.
          const url = String(destino.src || destino.href || '');
          const esDeFuera = /^(https?:)?\/\//.test(url) && url.indexOf(window.location.origin) !== 0;
          if (esDeFuera) { console.warn('[red-de-fallos] recurso externo que no cargó (no es del motor):', url); return; }
          registrar('no carga', etiqueta + ' que el navegador no pudo traer (¿404? ¿subida incompleta?)',
            sitioCorto(url));
        }
        return;
      }
      registrar('error', String((evento && evento.message) || 'error sin mensaje'),
        sitioCorto(evento && evento.filename, evento && evento.lineno));
    } catch (e) { /* el vigía nunca puede ser la causa de un fallo */ }
  }, true);   // CAPTURA: el 'error' de un <script> no burbujea hasta window

  window.addEventListener('unhandledrejection', function (evento) {
    try {
      const razon = evento && evento.reason;
      const mensaje = (razon && (razon.message || razon.toString && razon.toString())) || 'promesa rechazada sin motivo';
      registrar('promesa', String(mensaje).slice(0, 200), sitioDePila(razon && razon.stack));
    } catch (e) { /* idem */ }
  });

  // ── 3: la franja, para quien escucha en el móvil ──────────────────────────
  /**
   * Dónde colgar la franja. Igual que el panel de diagnóstico: la pantalla de Ravero entra
   * en PANTALLA COMPLETA, y lo que no sea descendiente del elemento en fullscreen queda por
   * detrás pase lo que pase con el z-index (la top layer no se negocia). Una franja de
   * fallos que no se ve cuando el usuario está mirando la pantalla no sirve de nada.
   */
  function contenedorDeLaFranja() {
    try {
      return document.fullscreenElement || document.webkitFullscreenElement || document.body;
    } catch (error) { return document.body; }
  }

  function mostrarFranja(fallo) {
    try {
      if (!document.body) {   // error durante el arranque: esperar al DOM
        document.addEventListener('DOMContentLoaded', () => mostrarFranja(fallo), { once: true });
        return;
      }
      if (!franja) {
        franja = document.createElement('div');
        franja.id = 'redDeFallos';
        franja.setAttribute('role', 'status');
        franja.style.cssText = [
          'position:fixed', 'left:0', 'right:0', 'bottom:0', 'z-index:2147483647',
          'background:#3a0d0d', 'color:#ffd9d9', 'font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace',
          'padding:8px 40px 8px 12px', 'border-top:2px solid #ff5a5a', 'max-height:38vh', 'overflow:auto',
          'white-space:pre-wrap', 'word-break:break-word',
        ].join(';');
        const cerrar = document.createElement('button');
        cerrar.textContent = '✕';
        cerrar.setAttribute('aria-label', 'Cerrar el aviso de fallos');
        cerrar.style.cssText = 'position:absolute;top:4px;right:6px;background:none;border:0;color:#ffd9d9;font-size:18px;cursor:pointer;line-height:1';
        cerrar.addEventListener('click', () => { franja.remove(); franja = null; });
        franja.appendChild(cerrar);
        contenedorDeLaFranja().appendChild(franja);
      }
      franja.firstChild.after(textoDeLaFranja());
    } catch (e) { /* si ni la franja se puede pintar, queda el console.error */ }
  }

  function textoDeLaFranja() {
    const cabecera = 'FALLO EN EL MOTOR · build ' + (window.__BUILD__ || '?') + '\n';
    const lineas = fallos.slice(0, 6).map((f) =>
      '· [' + f.tipo + '] ' + f.sitio + ' — ' + f.mensaje.slice(0, 140) + (f.veces > 1 ? '  (×' + f.veces + ')' : ''));
    const cola = fallos.length > 6 ? '\n… y ' + (fallos.length - 6) + ' más (window.RedDeFallos.informe())' : '';
    const nodo = document.createTextNode(cabecera + lineas.join('\n') + cola);
    // Se reemplaza el texto anterior en cada actualización, no se acumula.
    if (franja) for (const hijo of [...franja.childNodes]) if (hijo.nodeType === 3) hijo.remove();
    return nodo;
  }

  // ── Comprobación de arranque: ¿está todo el motor cargado? ────────────────
  // Un bundle que falta puede no dar 'error' (por ejemplo si el servidor devuelve una
  // página de error con 200), así que además se cuentan los <script> declarados.
  window.addEventListener('load', function () {
    try {
      const scripts = [...document.querySelectorAll('script[src]')];
      const bundles = scripts.filter((s) => /bundle-\d+\.js/.test(s.src));
      if (bundles.length) {
        const numeros = bundles.map((s) => Number((s.src.match(/bundle-(\d+)\.js/) || [])[1])).filter(Number.isFinite);
        const esperados = Math.max(...numeros) + 1;   // van correlativos desde 000
        if (numeros.length !== esperados) {
          registrar('incompleto', 'faltan bundles: declarados ' + numeros.length + ' de ' + esperados, 'index.html');
        }
      }
      if (typeof window.__BUILD__ === 'undefined') {
        registrar('incompleto', 'no hay sello de build: el primer script del motor no llegó a ejecutarse', 'index.html');
      }
    } catch (e) { /* nunca estorbar al arranque */ }
  });

  // Si se entra o se sale de pantalla completa con la franja puesta, hay que re-anclarla:
  // si no, se queda en un `body` que ya nadie ve.
  const reanclarFranja = () => {
    if (!franja) return;
    const destino = contenedorDeLaFranja();
    if (franja.parentNode !== destino) destino.appendChild(franja);
  };
  document.addEventListener('fullscreenchange', reanclarFranja);
  document.addEventListener('webkitfullscreenchange', reanclarFranja);

  // ── API de consulta ───────────────────────────────────────────────────────
  window.RedDeFallos = {
    fallos: () => fallos.slice(),
    informe() {
      if (!fallos.length) { console.log('[red-de-fallos] sin fallos · build ' + (window.__BUILD__ || '?')); return []; }
      const tabla = fallos.map((f) => ({ tipo: f.tipo, sitio: f.sitio, veces: f.veces, desde: f.primeraVez, mensaje: f.mensaje.slice(0, 120) }));
      try { console.table(tabla); } catch (e) { console.log(tabla); }
      return tabla;
    },
    /** Para los `catch` del código: deja rastro sin cambiar el flujo. */
    /**
     * Para los `catch` del código: deja rastro sin cambiar el flujo.
     *
     * TOPE POR CONTEXTO, y es lo que hace que se pueda llamar desde el BUCLE DE AUDIO
     * (2026-09-04, "es como que le faltaba CPU"): trece de estos avisos viven en
     * trigger-kick/snare/hat/one-shot, o sea que si una capa falla, falla en CADA NOTA.
     * Antes eran `catch (e) {}` y costaban cero. Sin este corte, cada nota fallida
     * construiría el mensaje, la pila y la firma para acabar tirándolos por duplicado —
     * cientos de veces por minuto, justo donde el motor no tiene margen.
     *
     * A partir del tope solo se incrementa un contador con el contexto (una cadena
     * LITERAL del código, no construida) y se sale. Nada de leer .stack, que es lo caro.
     * El informe sigue diciendo la verdad: cuántas veces pasó y desde dónde.
     */
    avisar(error, contexto) {
      const clave = String(contexto || '?');
      const yaVistas = (vecesPorContexto.get(clave) || 0) + 1;
      vecesPorContexto.set(clave, yaVistas);
      if (yaVistas > TOPE_POR_CONTEXTO) {
        const previo = fallos.find((f) => f.contexto === clave);
        if (previo) { previo.veces = yaVistas; previo.ultimaVez = ahora(); }
        return previo || null;
      }
      let mensaje = (error && (error.message || String(error))) || 'sin mensaje';
      // PILA DESBORDADA (2026-10-22, «capturado · bundle-008.js · noop: Maximum call stack size exceeded»):
      // el primer marco de un desbordamiento solo dice dónde se acabó la pila, no quién da vueltas, y el
      // contexto «noop» lo comparten 138 capturas. Aquí sí se lee la pila (pasa una vez por contexto, el
      // tope de arriba corta el resto): las funciones que más se repiten en ella SON el bucle.
      if (/call stack/i.test(String(mensaje)) && error && error.stack) {
        const repeticiones = new Map();
        for (const linea of String(error.stack).split('\n').slice(1)) {
          const marco = linea.trim().replace(/^at /, '').replace(/\?v=\d+/, '').replace(/^(.*?) \(.*\/([^/]+)\)$/, '$1 ($2)');
          repeticiones.set(marco, (repeticiones.get(marco) || 0) + 1);
        }
        const bucle = [...repeticiones.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
          .map(([marco, veces]) => veces + '× ' + marco).join(' | ');
        mensaje += ' — se repite: ' + bucle;
        try { console.warn('[red-de-fallos] pila desbordada en «' + clave + '»:\n' + String(error.stack).split('\n').slice(0, 30).join('\n')); } catch (error) { void error; /* consola ausente: el vigía no puede avisarse a sí mismo */ }
      }
      const fallo = registrar('capturado', clave + ': ' + String(mensaje).slice(0, 400),
        sitioDePila(error && error.stack));
      if (fallo) fallo.contexto = clave;
      return fallo;
    },
    /**
     * ANOTAR — el error que se traga A PROPÓSITO deja rastro, sin franja ni consola (2026-10-17). Quedaban 245 `catch`
     * vacíos que no eran los benignos de siempre (disconnect/stop/almacenamiento), y muchos envuelven cosas que fallan
     * por diseño (detección de funciones, un nodo ya parado): avisar los convertiría en una franja roja falsa. Aquí se
     * cuentan por contexto y se guardan los tres primeros de cada uno en una lista APARTE (no desplazan a los fallos
     * de verdad). Coste en el camino caliente: un Map.get y una suma. Consultar: RedDeFallos.anotados().
     */
    anotar(error, contexto) {
      const clave = String(contexto || '?');
      const yaVistas = (vecesAnotadas.get(clave) || 0) + 1;
      vecesAnotadas.set(clave, yaVistas);
      if (yaVistas > TOPE_POR_CONTEXTO) return null;
      if (anotaciones.length >= MAXIMO_GUARDADO) anotaciones.shift();
      const anotacion = { contexto: clave, mensaje: String((error && (error.message || error)) || 'sin mensaje').slice(0, 180), hora: ahora() };
      anotaciones.push(anotacion);
      return anotacion;
    },
    anotados() { return anotaciones.map((anotacion) => Object.assign({ veces: vecesAnotadas.get(anotacion.contexto) || 1 }, anotacion)); },
    limpiar() { fallos.length = 0; vistos.clear(); vecesPorContexto.clear(); anotaciones.length = 0; vecesAnotadas.clear(); if (franja) { franja.remove(); franja = null; } },
  };
})();
