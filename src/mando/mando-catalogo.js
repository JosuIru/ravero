/**
 * MANDO MÓVIL — el CATÁLOGO de estilos y elegir estilo (28-09; separado del puente el 29-09)
 * ============================================================================================
 * El móvil ofrece justo los estilos que se pueden elegir en Ravero (se leen del DOM, como el
 * ratón) y elige uno como lo haría el ratón. Vivía dentro de mando-puente.js; salió cuando el
 * puente llegó a su tope de tamaño. Se apunta como extensión de `genero` y `pide-catalogo`, y
 * el puente le pide que mande el catálogo si cambió (al conectar y en su vigilante).
 * La votación de los invitados (mando-votos.js) elige y comprueba estilos con esto mismo.
 */
(function () {
  "use strict";

  let firmaCatalogo = null; // lo último que se mandó: solo se repite si cambia

  // La lista NO se copia aquí: se lee del DOM, que es de donde la lee el ratón. Primero las
  // tarjetas de la portada (#smCatalogo, con su grupo y su nombre) y, si la fachada no está
  // montada, las opciones del selector unificado del panel AutoDJ. Así el móvil ofrece justo
  // lo que se puede elegir, en vez de una lista copiada que se queda vieja.
  // LAS CARAS DE CADA ESTILO (06-10, «si mantienes pulsado dos segundos, que te deje elegir la
  // cara»): viajan dentro del catálogo, con el mismo `recetasDelGenero` que rellena el selector de
  // cara del AutoDJ. Un modo (Aleatorio, Combinar) no tiene: lista vacía.
  function carasDe(genero) {
    if (typeof window.recetasDelGenero !== "function") return [];
    try {
      return window.recetasDelGenero(genero);
    } catch (e) {
      window.RedDeFallos?.avisar(e, "leer las caras de un estilo para el mando");
      return [];
    }
  }

  // CON LA RADIO PUESTA (13-11, el usuario con el mando dentro de la radio: «no me salen los géneros para
  // seleccionar»): ni la portada ni el AutoDJ están montados, y elegir con ellos cambiaría el directo, no la radio.
  // Mientras la radio suena, el catálogo es su selector (#renderAheadGenero, con sus familias y sus modos 🎲) y
  // elegir es lo que hace el dedo en él: la radio salta al estilo en caliente, sin parar. Sin radio, como siempre.
  function selectorDeLaRadio() {
    if (typeof window.radioActiva !== "function" || !window.radioActiva()) return null;
    const select = typeof document.getElementById === "function" ? document.getElementById("renderAheadGenero") : null;
    return select && select.options ? select : null;
  }

  function generosDeLaRadio(select) {
    const lista = [];
    for (const opcion of select.options) {
      if (!opcion.value) continue;
      const padre = opcion.parentElement;
      const grupo = padre && padre.tagName === "OPTGROUP" ? String(padre.label || "").trim() : "Modos";
      lista.push({ id: opcion.value, nombre: (opcion.textContent || opcion.value).trim(), grupo: grupo || null, caras: [] });
    }
    return lista;
  }

  /**
   * LOS ESTILOS DEL DIRECTO, AGRUPADOS COMO LOS DE LA RADIO (16-11, el usuario: «en el mando para tocar sobre la radio
   * aparecen mucho mejor categorizados y ordenados los géneros que en el mando normal»). La radio los lee de su
   * selector, ya repartido en las familias de genre-display-groups.js con sus nombres legibles; el directo leía las
   * tarjetas de la portada o, sin portada montada (lo normal mientras suena), el selector del AutoDJ: cuatro cajones
   * (Electrónica con 26 seguidos) y los nombres internos en crudo («Drumandbass», «Edm»). Ahora pasan por la misma
   * agrupación (agruparGenerosParaInterfaz); lo que no es un estilo del motor (Aleatorio, Combinar…) va arriba, en «Modos».
   */
  function agruparComoLaRadio(lista) {
    if (typeof window.agruparGenerosParaInterfaz !== "function" || !lista.length) return lista;
    const delMotor = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) && window.AUTO_COMPOSER_ALL_GENRES.length
      ? new Set(window.AUTO_COMPOSER_ALL_GENRES.map((genero) => String(genero).toLowerCase())) : null;
    const porId = new Map(lista.map((genero) => [String(genero.id).toLowerCase(), genero]));
    const esEstilo = (genero) => (delMotor ? delMotor.has(String(genero.id).toLowerCase()) : true);
    const modos = lista.filter((genero) => !esEstilo(genero)).map((genero) => Object.assign({}, genero, { grupo: "Modos" }));
    const grupos = window.agruparGenerosParaInterfaz(lista.filter(esEstilo).map((genero) => genero.id));
    const agrupados = [];
    for (const grupo of grupos) {
      for (const entrada of grupo.generos) {
        const original = porId.get(String(entrada.id).toLowerCase());
        agrupados.push({ id: original ? original.id : entrada.id, nombre: entrada.nombre, grupo: grupo.titulo, caras: original ? original.caras : [] });
      }
    }
    return agrupados.length ? modos.concat(agrupados) : lista;
  }

  // Con Ravero en inglés las tarjetas de la portada ya están traducidas: al móvil van en castellano, y él las pone en su idioma.
  const enCastellano = (elemento) => (window.IdiomaRavero && window.IdiomaRavero.castellano ? window.IdiomaRavero.castellano(elemento) : elemento.textContent);

  function leerGeneros() {
    const lista = leerGenerosDelDirecto();
    return selectorDeLaRadio() ? lista : agruparComoLaRadio(lista);   // la radio ya viene con sus familias
  }

  function leerGenerosDelDirecto() {
    const lista = [];
    // El DOM de las pruebas del puente no tiene querySelectorAll: sin catálogo, y ya está.
    if (typeof document.querySelectorAll !== "function") return lista;
    const deLaRadio = selectorDeLaRadio();
    if (deLaRadio) return generosDeLaRadio(deLaRadio);
    for (const tarjeta of document.querySelectorAll("#smCatalogo .sm-tarjeta")) {
      const id = tarjeta.dataset ? tarjeta.dataset.genero : null;
      if (!id) continue;
      const nombre = tarjeta.querySelector(".sm-nombre");
      const caja = typeof tarjeta.closest === "function" ? tarjeta.closest(".sm-grupo") : null;
      const titulo = caja ? caja.querySelector("h2") : null;
      lista.push({
        id: id,
        nombre: (nombre ? enCastellano(nombre) : id).trim(),
        grupo: titulo ? enCastellano(titulo).trim() : null,
        caras: carasDe(id),
      });
    }
    if (lista.length) return lista;
    const select = document.getElementById("autoDjGenreUnified");
    if (!select || !select.options) return lista;
    for (const opcion of select.options) {
      if (!opcion.value) continue;
      // El selector ya los agrupa (<optgroup>: Electrónica, Banda, Urbano, Mundo); lo sueltos
      // (Aleatorio, Combinar) son modos. El móvil los enseña con esas mismas categorías.
      const padre = opcion.parentElement;
      const grupo = padre && padre.tagName === "OPTGROUP" ? String(padre.label || "").trim() : "Modos";
      lista.push({ id: opcion.value, nombre: (opcion.textContent || opcion.value).trim(), grupo: grupo || null, caras: carasDe(opcion.value) });
    }
    return lista;
  }

  function firmaDelCatalogo(generos) {
    return generos.map((g) => g.id + "|" + g.nombre + "|" + (g.grupo || "") + "|" + (g.caras || []).join(",")).join("\n");
  }

  function enviarCatalogo() {
    const generos = leerGeneros();
    firmaCatalogo = firmaDelCatalogo(generos);
    window.MandoMovil.enviar({ v: 1, tipo: "catalogo", generos: generos });
  }

  /** Se manda solo si cambió: el vigilante del estado lo mira cuatro veces por segundo y no tiene
   *  por qué cargar setenta estilos cada vez. El móvil que llega tarde lo pide (pide-catalogo). */
  function enviarCatalogoSiCambio() {
    const generos = leerGeneros();
    const firma = firmaDelCatalogo(generos);
    if (firma === firmaCatalogo) return;
    firmaCatalogo = firma;
    window.MandoMovil.enviar({ v: 1, tipo: "catalogo", generos: generos });
  }

  /**
   * Elegir estilo: clica la MISMA tarjeta que clicaría el ratón en la portada, y así hereda su
   * intención entera —si estaba parado arranca, y si ya suena entra en la próxima frontera de
   * frase—. Si la portada no está montada, mueve el selector unificado y avisa del cambio, que
   * es exactamente lo que hace el panel AutoDJ. La comparación es por `data-genero` recorriendo
   * las tarjetas, nunca un selector con el valor interpolado: el id viene de fuera.
   */
  function elegirGenero(genero) {
    const deLaRadio = selectorDeLaRadio();
    if (deLaRadio) {
      if (![...deLaRadio.options].some((opcion) => opcion.value === genero)) return false;
      deLaRadio.value = genero;
      if (typeof Event === "function") deLaRadio.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    if (typeof document.querySelectorAll === "function") {
      // Las tarjetas de la portada (05-10): no viven dentro de #smCatalogo (allí no había ninguna: siempre
      // caía al selector, que cambia el estilo pero no arranca la música como el clic del ratón).
      for (const tarjeta of document.querySelectorAll(".sm-tarjeta[data-genero]")) {
        if (tarjeta.dataset && tarjeta.dataset.genero === genero) {
          tarjeta.click();
          return true;
        }
      }
    }
    const select = document.getElementById("autoDjGenreUnified");
    if (!select || !select.options) return false;
    for (const opcion of select.options) {
      if (opcion.value !== genero) continue;
      select.value = genero;
      if (typeof select.dispatchEvent === "function" && typeof Event === "function") {
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return true;
    }
    return false;
  }

  // ELEGIR ESTILO CON SU CARA (06-10). Si el estilo ya suena, es lo que hace el selector de cara
  // del AutoDJ: fijarla (forceSongRecipe) y canción nueva. Si no, se elige el estilo como siempre y
  // la cara queda PENDIENTE: el cambio de estilo suelta la cara fijada (era de otra familia) y llega
  // en la próxima frase, así que hasta que cuaja se vuelve a fijar en cada vuelta; cuajado, si la
  // canción salió con otra cara, se rehace una vez. Pasado PENDIENTE_MAXIMO_MS, se olvida.
  const PENDIENTE_MAXIMO_MS = 60000;
  const VUELTA_PENDIENTE_MS = 250;
  const GRACIA_TRAS_CUAJAR_MS = 1500;
  let caraPendiente = null; // { genero, cara, generoAlPedir, desde, cuajoEn }

  const estadoDelMotor = () => window.state || (typeof state !== "undefined" ? state : {});
  const mismasCaras = (unas, otras) => unas.length > 0 && unas.join("|") === otras.join("|");
  function caraQueSuena() {
    const receta = estadoDelMotor().autoComposerSongRecipe || {};
    return String(receta.name || receta.subgenre || "");
  }
  function fijarCaraYSonar(cara) {
    window.forceSongRecipe(cara);
    // Canción nueva con esa cara en el próximo compás, desde su intro y con tonalidad enlazada (run-bar).
    if (typeof window.FronterasDeCancion?.pedirCancionNuevaEnElProximoCompas === "function") { window.FronterasDeCancion.pedirCancionNuevaEnElProximoCompas('cara ' + cara); return; }
    if (typeof window.rerollAutoComposerSongVariation !== "function") return;
    try {
      window.rerollAutoComposerSongVariation();
    } catch (e) {
      window.RedDeFallos?.avisar(e, "rehacer la canción con la cara que pidió el mando");
    }
  }

  function vigilarCaraPendiente() {
    const pendiente = caraPendiente;
    if (!pendiente) return;
    const ahora = Date.now();
    if (ahora - pendiente.desde > PENDIENTE_MAXIMO_MS) { caraPendiente = null; return; }
    const generoVivo = String(estadoDelMotor().autoComposerGenre || "");
    // Cuajó cuando el motor cambió de estilo (los virtuales —sueño, órbita— viven bajo otro nombre).
    const cuajo = generoVivo === pendiente.genero || generoVivo !== pendiente.generoAlPedir;
    if (!cuajo) {
      if (String(window.__forceSongRecipe || "") !== pendiente.cara) window.forceSongRecipe(pendiente.cara);
    } else if (caraQueSuena().toLowerCase() === pendiente.cara.toLowerCase()) {
      caraPendiente = null; // salió con su cara: hecho
      return;
    } else if (!pendiente.cuajoEn) {
      pendiente.cuajoEn = ahora;
      if (String(window.__forceSongRecipe || "") !== pendiente.cara) window.forceSongRecipe(pendiente.cara);
    } else if (ahora - pendiente.cuajoEn > GRACIA_TRAS_CUAJAR_MS) {
      caraPendiente = null;
      fijarCaraYSonar(pendiente.cara);
      return;
    }
    setTimeout(vigilarCaraPendiente, VUELTA_PENDIENTE_MS);
  }

  function elegirConCara(genero, cara) {
    if (typeof window.forceSongRecipe !== "function" || carasDe(genero).indexOf(cara) < 0) return elegirGenero(genero);
    const generoVivo = String(estadoDelMotor().autoComposerGenre || "");
    // Ya suena (también un virtual que vive bajo otro nombre con las mismas caras): solo la cara.
    if (generoVivo === genero || mismasCaras(carasDe(genero), carasDe(generoVivo))) {
      caraPendiente = null;
      fijarCaraYSonar(cara);
      return true;
    }
    const elegido = elegirGenero(genero);
    if (!elegido) return false;
    const yaVigilando = !!caraPendiente;
    caraPendiente = { genero, cara, generoAlPedir: generoVivo, desde: Date.now(), cuajoEn: 0 };
    window.forceSongRecipe(cara);
    if (!yaVigilando) setTimeout(vigilarCaraPendiente, VUELTA_PENDIENTE_MS);
    return true;
  }

  // Elegir estilo no espera al compás: el motor ya lo encola a la próxima frase por su cuenta
  // (`elegirYSonar` deja una intención que persigue hasta que el género cuaja).
  function recibirGenero(dato) {
    if (typeof dato.genero !== "string") return;
    if (typeof dato.cara === "string" && dato.cara) { elegirConCara(dato.genero, dato.cara); return; }
    caraPendiente = null; // otro estilo sin cara: lo pendiente ya no vale
    elegirGenero(dato.genero);
  }

  // Un móvil que se engancha tarde no vio el catálogo (el relé tira lo que se mandó sin nadie
  // escuchando): lo pide al abrir.
  function recibirPideCatalogo() {
    enviarCatalogo();
  }

  // MEZCLAR CON (07-10, el usuario: «¿y con el mando móvil cómo mezclo géneros?»). El móvil manda el
  // alma y la cantidad; aquí se escribe el estado de la mezcla, se aplica, se espejan los controles de
  // la pantalla y se pasa por el relevo del centro (relevo-de-mezcla.js), igual que al soltar el
  // deslizador a mano. Alma nula = sin mezcla.
  function recibirMezcla(dato) {
    if (!dato || typeof dato !== "object") return;
    const st = estadoDelMotor();
    const alma = (typeof dato.genero === "string" && dato.genero && dato.genero !== "none") ? dato.genero : "none";
    const cantidad = alma === "none" ? 0 : Math.max(0, Math.min(1, Number(dato.cantidad) || 0));
    if (alma !== "none" && !(puenteCatalogo().some((g) => g.id === alma))) return;   // un estilo que no está en el catálogo no se mezcla
    window.Timon?.oyenteCambiaLaMezcla?.(window.SegundoGenero ? window.SegundoGenero.aLaVista(st) : st.autoComposerSecondaryGenre, alma);
    if (window.SegundoGenero) window.SegundoGenero.fijar(st, alma);   // «taller» desde el móvil: industrial con la marca de la nave
    else st.autoComposerSecondaryGenre = alma;
    st.autoComposerGenreBlend = cantidad;
    // Como el deslizador de la pantalla: por encima del centro la base no cambia hasta el relevo en frase (08-10).
    window.RepartoDePapeles?.contenerElCentro?.(cantidad);
    const fijar = (id, valor) => { const e = document.getElementById(id); if (e) e.value = String(valor); };
    for (const id of ["autoDjSecondaryGenreUnified", "autoComposerSecondaryGenre"]) fijar(id, alma);
    fijar("autoDjBlendUnified", Math.round(cantidad * 100));
    fijar("autoComposerGenreBlend", cantidad);
    for (const id of ["autoDjBlendUnifiedValue", "autoComposerGenreBlendValue"]) { const e = document.getElementById(id); if (e) e.textContent = Math.round(cantidad * 100) + "%"; }
    try { if (typeof window.applyBlendedGenreSettings === "function") window.applyBlendedGenreSettings(); } catch (e) { window.RedDeFallos?.avisar(e, "applyBlendedGenreSettings (mando)"); }
    if (window.__RelevoDeMezcla && typeof window.__RelevoDeMezcla.relevarSiCruzaElCentro === "function") {
      try { window.__RelevoDeMezcla.relevarSiCruzaElCentro(); } catch (e) { window.RedDeFallos?.avisar(e, "relevo de mezcla (mando)"); }
    }
    if (typeof window.pintarRotuloDeMezcla === "function") window.pintarRotuloDeMezcla();
    // El estado con la mezcla nueva sale solo: su firma (mando-puente.js) la incluye.
  }
  // VOCES (07-12, el usuario: «¿está también en el mando?»): el interruptor del coro (src/audio/coro-de-voces.js)
  // desde el móvil. La casilla de la pantalla y lo guardado se enteran solas (CoroDeVoces.alCambiar).
  function recibirVoces(dato) {
    if (!dato || typeof dato !== "object" || typeof dato.encendido !== "boolean" || !window.CoroDeVoces) return;
    window.CoroDeVoces.encender(dato.encendido);
    // El estado con las voces nuevas sale solo: su firma (mando-puente.js) las incluye.
  }
  /** Si el coro está encendido, para el `estado` del puente; null en un Ravero sin coro. */
  function vocesDelEstado() {
    return window.CoroDeVoces && typeof window.CoroDeVoces.encendido === "function" ? window.CoroDeVoces.encendido() === true : null;
  }
  function puenteCatalogo() { try { return leerGeneros() || []; } catch (e) { return []; } }
  /** La mezcla que suena, para el `estado` del puente: alma (o null), cantidad y el rótulo de quién manda. */
  function mezclaDelEstado() {
    const st = estadoDelMotor();
    const alma = window.SegundoGenero ? window.SegundoGenero.aLaVista(st) : String(st.autoComposerSecondaryGenre || "none");   // el móvil enseña «taller», no su tronco
    const cantidad = Math.round((Number(st.autoComposerGenreBlend) || 0) * 100) / 100;
    return {
      genero: (alma && alma !== "none") ? alma : null,
      cantidad: (alma && alma !== "none") ? cantidad : 0,
      rotulo: (window.RepartoDePapeles && typeof window.RepartoDePapeles.rotulo === "function") ? (window.RepartoDePapeles.rotulo() || null) : null,
    };
  }

  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente || !puente.extensiones) return;
    puente.extensiones.genero = { recibir: recibirGenero, soltar: () => {} };
    puente.extensiones.mezcla = { recibir: recibirMezcla, soltar: () => {} };
    if (window.CoroDeVoces) puente.extensiones.voces = { recibir: recibirVoces, soltar: () => {} };   // soltar no las apaga: no son del móvil, son de la sesión
    puente.extensiones["pide-catalogo"] = { recibir: recibirPideCatalogo, soltar: () => {} };
    puente.catalogo = {
      enviarSiCambio: enviarCatalogoSiCambio,
      generos: leerGeneros,
      elegir: elegirGenero,
      mezcla: mezclaDelEstado,
      voces: vocesDelEstado,
    };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get("mando")) {
    iniciar();
  } else if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("ravero:mando-encendido", iniciar, { once: true });
  }
})();
