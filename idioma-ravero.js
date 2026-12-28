/**
 * EL IDIOMA DE RAVERO (2026-12-27): castellano, inglés y euskera en la web y en la app.
 * ===================================================================================
 * El castellano sigue escrito donde siempre (HTML y JS): es la fuente. Este archivo traduce lo que ya está
 * en pantalla buscando cada texto en idiomas/textos-*.js, tablas «castellano → [inglés, euskera]». Así no hay
 * que sembrar claves por 200 archivos, y un texto sin traducir se queda en castellano en vez de romperse.
 *
 * En castellano NO hace nada: ni descarga las tablas ni vigila la página. En los otros idiomas vigila los
 * textos que cambian solos (estado, avisos, cuentas atrás). La mesa del Estudio tiene su propia tabla y solo se
 * vigila mientras se ve (simple-mode.js llama a ampliar y reducir): debajo de la portada escribe para nadie.
 *
 * Las opciones de los desplegables se traducen en su atributo label, nunca en su texto: el compositor busca
 * escalas, modos e instrumentos leyendo ese texto, y traducirlo cambiaría la música según el idioma.
 *
 * Quién decide el idioma, por orden: ?idioma=en en la dirección, lo que eligió la persona, el del navegador.
 * Un navegador automático (pruebas, capturas) se queda en castellano, que es lo que buscan las varas.
 *
 * Para traducir algo nuevo: añadir la frase a la tabla. {} vale por cualquier trozo variable. Lo que falte se
 * ve con IdiomaRavero.faltan() en la consola. Lo que escribe la gente (nombres, frases) lleva translate="no".
 * También lo usa el build en Node para generar las páginas en/ y eu/ (scripts/build/paginas-por-idioma.js).
 */
(function (raizGlobal) {
  "use strict";

  const IDIOMAS = { es: "Castellano", en: "English", eu: "Euskara" };
  const COLUMNA = { en: 0, eu: 1 };
  const REGION = { es: "es-ES", en: "en-GB", eu: "eu-ES" };
  const ATRIBUTOS = ["title", "aria-label", "placeholder", "alt", "data-tip", "data-native-title", "data-text", "label"];
  const CLAVE_GUARDADA = "ravero.idioma";
  const HAY_LETRAS = /\p{L}{2}/u;
  // Lecturas de medidor («-12.4 dB», «120 BPM»): cambian sin parar y dicen lo mismo en los tres idiomas.
  const SOLO_MEDIDA = /^[^\p{L}]*(?:dB|dBFS|LUFS|Hz|kHz|ms|BPM|CPU|kB|MB|px)?[^\p{L}]*$/u;
  // Emoji, flechas y signos que rodean al texto: «🔥 Drop» y «Drop» son la misma entrada de la tabla.
  const ADORNO = /^([^\p{L}\p{N}{«¿¡(]*)([\s\S]*?)([^\p{L}\p{N}»)}?!]*)$/u;

  const tabla = new Map();
  const tablaEnMinusculas = new Map();
  const plantillas = [];
  const yaTraducido = new Map();
  const sinTraducir = new Set();

  const normalizar = (texto) => String(texto).replace(/\s+/g, " ").trim();
  const escaparRegex = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function registrar(textos) {
    for (const [castellano, versiones] of Object.entries(textos)) {
      const clave = normalizar(castellano);
      tabla.set(clave, versiones);
      if (!tablaEnMinusculas.has(clave.toLowerCase())) tablaEnMinusculas.set(clave.toLowerCase(), versiones);
      if (clave.includes("{}")) {
        const patron = new RegExp("^" + clave.split("{}").map(escaparRegex).join("([\\s\\S]*?)") + "$", "u");
        plantillas.push({ patron, versiones, peso: clave.length });
      }
    }
    // La plantilla más larga primero: «Quedada a las {} · faltan {}» antes que «{} · {}».
    plantillas.sort((una, otra) => otra.peso - una.peso);
    yaTraducido.clear();
  }

  /** Busca una frase tal cual, y si no, la misma en minúsculas (los rótulos en MAYÚSCULAS de la portada). */
  function buscarTalCual(frase, columna) {
    const exacta = tabla.get(frase);
    if (exacta) return exacta[columna];
    const suelta = tablaEnMinusculas.get(frase.toLowerCase());
    if (!suelta || suelta[columna] == null) return null;
    const enMayusculas = frase === frase.toUpperCase() && frase !== frase.toLowerCase();
    if (enMayusculas) return suelta[columna].toUpperCase();
    // «lo que falta» y «Lo que falta» comparten entrada: manda la inicial de quien pregunta.
    const inicial = suelta[columna].charAt(0);
    const empiezaEnMayuscula = frase.charAt(0) !== frase.charAt(0).toLowerCase();
    return (empiezaEnMayuscula ? inicial.toUpperCase() : inicial.toLowerCase()) + suelta[columna].slice(1);
  }

  function buscar(frase, columna) {
    const directa = buscarTalCual(frase, columna);
    if (directa != null) return directa;
    // Antes que las plantillas: «Paso 1: pulsa Drone.» es su propia frase sin el punto, no «Paso {}: {}».
    const [, delante, centro, detras] = ADORNO.exec(frase) || [];
    const sinAdorno = centro && centro !== frase ? buscarTalCual(centro, columna) : null;
    if (sinAdorno != null) return delante + sinAdorno + detras;
    for (const { patron, versiones } of plantillas) {
      const casado = patron.exec(frase);
      if (!casado || versiones[columna] == null) continue;
      // {1}, {2}… permiten cambiar el orden: el euskera pone lo variable en otro sitio que el castellano.
      let siguiente = 1;
      return versiones[columna].replace(/\{(\d*)\}/g, (_hueco, numero) => {
        const trozo = casado[numero ? Number(numero) : siguiente++] || "";
        return traducirA(trozo, columna) ?? trozo;
      });
    }
    if (centro && centro !== frase) {
      const traducido = buscar(centro, columna);
      if (traducido != null) return delante + traducido + detras;
    }
    if (frase.includes(" · ")) {
      const trozos = frase.split(" · ");
      const traducidos = trozos.map((trozo) => buscar(trozo, columna));
      if (traducidos.some((trozo) => trozo != null)) return trozos.map((trozo, indice) => traducidos[indice] ?? trozo).join(" · ");
    }
    // Listas de instrumentos y de partes («guitarra eléctrica, órgano, piano»): solo trozos cortos, para no
    // dejar a medias una frase que lleve comas.
    const enumerados = frase.split(", ");
    if (enumerados.length > 1 && enumerados.every((trozo) => trozo.split(" ").length <= 5)) {
      const traducidos = enumerados.map((trozo) => buscar(trozo, columna));
      // Con más de la mitad en la tabla el resto son nombres propios; con menos, era una frase.
      if (traducidos.filter((trozo) => trozo != null).length * 2 > enumerados.length) return enumerados.map((trozo, indice) => traducidos[indice] ?? trozo).join(", ");
    }
    return null;
  }

  /** Traduce conservando los espacios de los bordes (separan el texto de la etiqueta de al lado). null = no está. */
  function traducirA(texto, columna) {
    if (texto == null || columna == null || !HAY_LETRAS.test(texto) || SOLO_MEDIDA.test(texto)) return null;
    const frase = normalizar(texto);
    const claveDeCache = columna + frase;
    let traducido = yaTraducido.get(claveDeCache);
    if (traducido === undefined) {
      traducido = buscar(frase, columna);
      if (yaTraducido.size > 3000) yaTraducido.clear();
      yaTraducido.set(claveDeCache, traducido);
      if (traducido == null && sinTraducir.size < 3000) sinTraducir.add(frase);
    }
    if (traducido == null) return null;
    return /^\s*/.exec(texto)[0] + traducido + /\s*$/.exec(texto)[0];
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { IDIOMAS, COLUMNA, ATRIBUTOS, registrar, traducirA, normalizar, faltan: () => [...sinTraducir] };
    return;
  }

  // ── En el navegador ──────────────────────────────────────────────────────────────────────────────────────

  const documento = raizGlobal.document;
  const scriptPropio = documento.currentScript;
  const direccionPropia = new URL(scriptPropio.src);
  // Quién lo carga elige el alcance: data-textos (qué tablas) y data-solo (traducir solo un trozo de la página,
  // que es lo que hace el menú en las páginas que aún no están traducidas).
  const tablasPedidas = (scriptPropio.dataset.textos || "web").split(" ");
  const soloDentroDe = scriptPropio.dataset.solo || null;
  // Las páginas en/ y eu/ ya vienen escritas en su idioma: el motor solo hace falta para lo que cambia solo.
  const idiomaDeLaPagina = documento.documentElement.dataset.idiomaFijo || null;

  let idioma = "es";
  let vigia = null;
  const cargasDeTablas = new Map(); // nombre → promesa
  const memoriaDeTextos = new WeakMap();    // nodo → { castellano, puesto }
  const memoriaDeAtributos = new WeakMap(); // elemento → { atributo: { castellano, puesto } }

  function idiomaDelNavegador() {
    const preferido = String((raizGlobal.navigator.languages || [])[0] || raizGlobal.navigator.language || "es").toLowerCase();
    if (preferido.startsWith("eu")) return "eu";
    return /^(es|ca|gl|ast|an|oc)\b/.test(preferido) ? "es" : "en";
  }
  function leerGuardado() {
    try { return raizGlobal.localStorage.getItem(CLAVE_GUARDADA); } catch (_sinAlmacen) { return null; }
  }
  function elegirAlEntrar() {
    if (idiomaDeLaPagina) return idiomaDeLaPagina;
    const pedido = new URLSearchParams(raizGlobal.location.search).get("idioma");
    if (IDIOMAS[pedido]) return pedido;
    const guardado = leerGuardado();
    if (IDIOMAS[guardado]) return guardado;
    return raizGlobal.navigator.webdriver ? "es" : idiomaDelNavegador();
  }

  function cargarTablas() {
    return Promise.all(tablasPedidas.map(cargarTabla));
  }
  function cargarTabla(nombre) {
    if (!cargasDeTablas.has(nombre)) cargasDeTablas.set(nombre, new Promise((listo) => {
      const etiqueta = documento.createElement("script");
      // Mismo ?v= que este archivo: los .js se sirven con caché de un año.
      etiqueta.src = new URL(`idiomas/textos-${nombre}.js`, direccionPropia).href + direccionPropia.search;
      etiqueta.onload = listo;
      etiqueta.onerror = listo; // sin tabla se queda en castellano, no en blanco
      documento.head.appendChild(etiqueta);
    }));
    return cargasDeTablas.get(nombre);
  }

  const estaFuera = (elemento) => !elemento || !!elemento.closest('[translate="no"],[data-idioma-fuera],script,style');

  /** El texto de una opción no se toca (lo lee el compositor): lo que se ve va en su atributo label. */
  function ponerOpcion(opcion) {
    const traducido = idioma === "es" ? null : traducirA(opcion.textContent, COLUMNA[idioma]);
    if (traducido == null) { if (opcion.hasAttribute("label")) opcion.removeAttribute("label"); return; }
    const rotulo = normalizar(traducido);
    if (opcion.getAttribute("label") !== rotulo) opcion.setAttribute("label", rotulo);
  }
  const opcionDe = (nodo) => (nodo.tagName === "OPTION" ? nodo : nodo.parentElement && nodo.parentElement.tagName === "OPTION" ? nodo.parentElement : null);

  function ponerTexto(nodo) {
    const opcion = opcionDe(nodo);
    if (opcion) { ponerOpcion(opcion); return; }
    const actual = nodo.nodeValue;
    const memoria = memoriaDeTextos.get(nodo);
    const castellano = memoria && memoria.puesto === actual ? memoria.castellano : actual;
    const puesto = (idioma === "es" ? null : traducirA(castellano, COLUMNA[idioma])) ?? castellano;
    if (puesto !== castellano || memoria) memoriaDeTextos.set(nodo, { castellano, puesto });
    if (puesto !== actual) nodo.nodeValue = puesto;
  }
  function ponerAtributo(elemento, atributo) {
    const actual = elemento.getAttribute(atributo);
    if (!actual || (atributo === "label" && elemento.tagName === "OPTION")) return;
    const memorias = memoriaDeAtributos.get(elemento) || {};
    const memoria = memorias[atributo];
    const castellano = memoria && memoria.puesto === actual ? memoria.castellano : actual;
    const puesto = (idioma === "es" ? null : traducirA(castellano, COLUMNA[idioma])) ?? castellano;
    if (puesto === castellano && !memoria) return;
    memorias[atributo] = { castellano, puesto };
    memoriaDeAtributos.set(elemento, memorias);
    if (puesto !== actual) elemento.setAttribute(atributo, puesto);
  }
  function ponerElemento(elemento) {
    for (const atributo of ATRIBUTOS) if (elemento.hasAttribute(atributo)) ponerAtributo(elemento, atributo);
  }
  function recorrer(raiz) {
    if (raiz.nodeType === 3) { if (!estaFuera(raiz.parentElement)) ponerTexto(raiz); return; }
    if (raiz.nodeType !== 1 || estaFuera(raiz)) return;
    ponerElemento(raiz);
    const caminante = documento.createTreeWalker(raiz, 5 /* elementos y textos */, (nodo) => {
      if (nodo.nodeType === 3) return 1;
      return /^(SCRIPT|STYLE)$/.test(nodo.tagName) || nodo.getAttribute("translate") === "no"
        || nodo.hasAttribute("data-idioma-fuera") ? 2 : 1;
    });
    while (caminante.nextNode()) {
      const nodo = caminante.currentNode;
      if (nodo.nodeType === 3) ponerTexto(nodo); else ponerElemento(nodo);
    }
  }

  const raices = () => (soloDentroDe ? [...documento.querySelectorAll(soloDentroDe)]
    : [...documento.body.children].filter((hijo) => !/^(SCRIPT|STYLE)$/.test(hijo.tagName) && !hijo.hasAttribute("data-idioma-fuera")));

  function vigilarRaiz(raiz) {
    vigia.observe(raiz, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
  }
  function atender(cambios) {
    for (const cambio of cambios) {
      if (cambio.type === "characterData") {
        if (!estaFuera(cambio.target.parentElement)) ponerTexto(cambio.target);
      } else if (cambio.type === "attributes") {
        if (!estaFuera(cambio.target)) ponerAtributo(cambio.target, cambio.attributeName);
      } else {
        for (const nuevo of cambio.addedNodes) {
          if (!nuevo.isConnected) continue;
          recorrer(nuevo);
          if (cambio.target === documento.body && nuevo.nodeType === 1 && !estaFuera(nuevo)) vigilarRaiz(nuevo);
        }
      }
    }
  }
  function ponerTitulo() {
    const etiqueta = documento.querySelector("title");
    if (etiqueta && etiqueta.firstChild && !soloDentroDe) ponerTexto(etiqueta.firstChild);
  }

  function aplicar() {
    if (!soloDentroDe) documento.documentElement.lang = idioma;
    ponerTitulo();
    for (const raiz of raices()) recorrer(raiz);
    if (idioma === "es") { if (vigia) vigia.disconnect(); vigia = null; return; }
    if (vigia) return;
    vigia = new MutationObserver(atender);
    if (!soloDentroDe) vigia.observe(documento.body, { childList: true });
    for (const raiz of raices()) vigilarRaiz(raiz);
  }

  /** Suma a lo vigilado un trozo grande de la página (la mesa del Estudio) y la tabla que necesita. */
  function ampliar(nombreDeTabla, elemento) {
    if (!tablasPedidas.includes(nombreDeTabla)) tablasPedidas.push(nombreDeTabla);
    if (elemento) elemento.removeAttribute("data-idioma-fuera");
    if (idioma === "es") return Promise.resolve();
    const yaEstaba = cargasDeTablas.has(nombreDeTabla);
    return cargarTabla(nombreDeTabla).then(() => {
      if (idioma === "es" || !vigia) return;
      // La tabla nueva también sirve a lo que ya estaba a la vista (los cajones de la portada).
      for (const raiz of yaEstaba && elemento ? [elemento] : raices()) recorrer(raiz);
      if (elemento && !elemento.hasAttribute("data-idioma-fuera")) vigilarRaiz(elemento);
    });
  }
  /** Deja de atender ese trozo mientras no se ve. */
  function reducir(elemento) {
    if (elemento) elemento.setAttribute("data-idioma-fuera", "");
  }

  const cuandoHayaPagina = new Promise((listo) => {
    if (documento.readyState !== "loading") listo();
    else documento.addEventListener("DOMContentLoaded", listo, { once: true });
  });
  async function activar() {
    if (idioma === "es" && !vigia) return; // castellano desde el principio: nada que hacer
    if (idioma !== "es") await cargarTablas();
    await cuandoHayaPagina;
    aplicar();
  }

  /** Cambia el idioma en caliente (sin cortar la música) y lo recuerda. */
  function poner(nuevo) {
    if (!IDIOMAS[nuevo]) return Promise.resolve();
    try { raizGlobal.localStorage.setItem(CLAVE_GUARDADA, nuevo); } catch (_sinAlmacen) { /* vale para esta visita */ }
    if (idiomaDeLaPagina && nuevo !== idiomaDeLaPagina) {
      // De en/landing.html se sale a la página de siempre, que ya leerá lo elegido.
      const pagina = raizGlobal.location.pathname.split("/").pop();
      raizGlobal.location.href = new URL(pagina, direccionPropia).href + raizGlobal.location.hash;
      return Promise.resolve();
    }
    idioma = nuevo;
    const hecho = activar();
    documento.dispatchEvent(new CustomEvent("ravero:idioma", { detail: idioma }));
    return hecho;
  }

  /** Un desplegable de idioma listo para poner donde haga falta (menú común, cabecera de la portada). */
  function crearSelector() {
    const selector = documento.createElement("select");
    selector.className = "ravero-idioma";
    selector.setAttribute("translate", "no");
    selector.setAttribute("aria-label", "Idioma / Language / Hizkuntza");
    // Solo las siglas (ES · EN · EU): el nombre entero ensanchaba la cabecera. El nombre queda para lectores de pantalla y al pasar el ratón.
    for (const [codigo, nombre] of Object.entries(IDIOMAS)) {
      const opcion = new Option(codigo.toUpperCase(), codigo);
      opcion.title = nombre;
      opcion.setAttribute("aria-label", nombre);
      selector.add(opcion);
    }
    selector.value = idioma;
    selector.addEventListener("change", () => poner(selector.value));
    documento.addEventListener("ravero:idioma", () => { selector.value = idioma; });
    return selector;
  }

  idioma = elegirAlEntrar();
  // Quien llega a en/ (desde un buscador o un enlace) sigue en inglés al pasar al resto de la web.
  if (idiomaDeLaPagina && !leerGuardado()) {
    try { raizGlobal.localStorage.setItem(CLAVE_GUARDADA, idiomaDeLaPagina); } catch (_sinAlmacen) { /* no pasa nada */ }
  }
  raizGlobal.IdiomaRavero = {
    registrar,
    poner,
    ampliar,
    reducir,
    crearSelector,
    /** Para lo que se pinta en un lienzo, que no pasa por la página: t("SUBIDA") → "BUILD". */
    t: (texto) => (idioma === "es" ? texto : traducirA(texto, COLUMNA[idioma]) ?? texto),
    get actual() { return idioma; },
    /** Lo que diría un elemento en castellano, para el código que se guía por su rótulo (las pestañas del mando). */
    castellano: (elemento) => {
      let texto = "";
      const caminante = documento.createTreeWalker(elemento, 4 /* textos */);
      while (caminante.nextNode()) {
        const nodo = caminante.currentNode;
        const memoria = memoriaDeTextos.get(nodo);
        texto += memoria && memoria.puesto === nodo.nodeValue ? memoria.castellano : nodo.nodeValue;
      }
      return texto;
    },
    /** Para fechas y horas: fecha.toLocaleDateString(IdiomaRavero.region). */
    get region() { return REGION[idioma]; },
    faltan: () => [...sinTraducir],
  };

  // Los avisos del navegador tampoco pasan por la página.
  for (const aviso of ["alert", "confirm", "prompt"]) {
    const original = raizGlobal[aviso];
    if (typeof original !== "function" || soloDentroDe) continue;
    raizGlobal[aviso] = (mensaje, ...resto) => original.call(raizGlobal, raizGlobal.IdiomaRavero.t(mensaje), ...resto);
  }

  // Los juegos pintan casi todos sus textos en un lienzo (data-lienzo en su <script>): se traducen al pintarlos.
  // Medir también, o los recuadros saldrían del ancho del castellano.
  if (scriptPropio.hasAttribute("data-lienzo") && raizGlobal.CanvasRenderingContext2D) {
    for (const metodo of ["fillText", "strokeText", "measureText"]) {
      const original = raizGlobal.CanvasRenderingContext2D.prototype[metodo];
      raizGlobal.CanvasRenderingContext2D.prototype[metodo] = function pintarTraducido(texto, ...resto) {
        const talCual = idioma === "es" || this.sinTraducir; // sinTraducir: nombres que ha escrito alguien
        return original.call(this, talCual ? texto : traducirA(texto, COLUMNA[idioma]) ?? texto, ...resto);
      };
    }
  }

  if (idioma !== "es" && !soloDentroDe) {
    // La página espera tapada a su tabla para no enseñar un parpadeo en castellano; nunca más de 0,8 s.
    const velo = documento.createElement("style");
    velo.textContent = "body{visibility:hidden}";
    documento.head.appendChild(velo);
    const destapar = () => velo.remove();
    setTimeout(destapar, 800);
    activar().then(destapar, destapar);
  } else {
    activar();
  }
})(typeof window !== "undefined" ? window : globalThis);
