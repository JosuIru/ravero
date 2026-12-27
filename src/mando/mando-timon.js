/**
 * MANDO MÓVIL — EL TIMÓN Y EL EMPUJE DEL PÚBLICO (plan de sesiones S3 y S5, 2026-10-13)
 * ======================================================================================
 * El mando es el timón de la sesión. Tres mensajes:
 *
 *   {tipo:"timon", eje, valor}         mueve un eje del carácter (0..1) — oscuridad, energia, densidad,
 *   {tipo:"timon", emociones:[…]}      organico, sorpresa — o marca las emociones de la sesión. Es
 *                                      DIRECCIÓN: el máster y los ayudantes (mando-permisos.js).
 *   {tipo:"empuje", eje, sentido:±1}   un invitado empuja un eje. Vale SIEMPRE, como votar: su peso es
 *                                      pequeño, se apaga solo (timon.js) y el máster decide qué ejes y
 *                                      cuánto con {tipo:"limites-publico", ejes, tope, paso} (solo él).
 *                                      Como mucho un empuje por eje cada SEGUNDOS_ENTRE_EMPUJES por móvil.
 *   {tipo:"pide-timon"}                el estado: ejes, empuje del público, emociones y límites.
 *   {tipo:"tiron", x, y} / {suelta}    TIRA Y AFLOJA (10-23): el dedo de un móvil en el pad de la sala
 *                                      (x = oscuridad, y = energía, 0..1). Vale SIEMPRE, como el empuje. La
 *                                      sala tira hacia la MEDIA de los dedos puestos (Timon.tirarComoPublico,
 *                                      dentro del tope del máster) y Ravero reparte a todos dónde está cada
 *                                      dedo y la media (`{tipo:"tiron", dedos:[{x,y}], media}`), así cada pad
 *                                      enseña los dedos de los demás. Un dedo que calla DEDO_CADUCA_MS se suelta.
 *
 * LA PANTALLA DE IMAGEN también lo recibe (pinta el carácter y hacia dónde tira la sala, web/imagen-publico.ts
 * en mando-ravero). Como el empuje del público se apaga solo, compás a compás, y una pantalla puede entrar
 * tarde, mientras el timón no esté neutro el estado se repite cada CADA_MS_SIN_NEUTRO (y una vez más al volver
 * al neutro, para que la pantalla lo esconda).
 *
 * Todo pasa por Timon (timon.js), que lo apunta en el cuaderno de la sesión: lo que hizo cada uno queda,
 * con quién lo hizo, y la sesión se vuelve a oír con el mismo timón. Cuando algo cambia, Ravero cuenta el
 * estado a todos los móviles (y a la pantalla del público, mando-publico.js lo pinta si quiere).
 *
 * Condición que manda (§0 del plan del mando): hasta que el mando se enciende, este archivo no hace NADA.
 */
(function () {
  'use strict';

  const SEGUNDOS_ENTRE_EMPUJES = 4;
  const CADA_MS_SIN_NEUTRO = 5000;
  let estabaMovido = false;
  let emocionContada = null;
  const ultimoEmpuje = new Map();   // `${id}:${eje}` → ms
  let avisoPendiente = null;
  const DEDO_CADUCA_MS = 1500;
  const CADA_MS_DEL_TIRON = 200;
  const DEDOS_QUE_SE_CUENTAN = 40;
  const dedos = new Map();   // id del móvil → {x, y, hora}
  let vueltaDelTiron = null;
  let firmaDelTiron = '';
  let mediaContada = '';
  // Tras el pánico, los dedos que estaban puestos no cuentan hasta que se levantan (o callan 1,5 s):
  // si no, a 1 s del pánico la sala volvía a tirar (el móvil recuerda su dedo cada segundo).
  const silenciados = new Map();   // id → hora del último mensaje

  function puente() { return window.MandoMovil; }

  function estado() {
    const timon = window.Timon;
    return {
      v: 1, tipo: 'timon',
      ejes: timon ? timon.foto() : null,
      publico: timon ? timon.empujeDelPublico() : {},
      limites: timon ? timon.limitesDelPublico() : null,
      emociones: (window.state && Array.isArray(window.state.autoComposerSessionEmotions)) ? window.state.autoComposerSessionEmotions.slice() : [],
      // La de la canción que suena (10-23): en automático (sin emociones marcadas) es la que sorteó Ravero,
      // y el móvil la enseña bajo el chip «🤖 Automático».
      emocion: (window.state && typeof window.state.autoComposerSongEmotion === 'string') ? window.state.autoComposerSongEmotion : null,
    };
  }

  function contarPronto() {
    if (avisoPendiente) return;
    avisoPendiente = setTimeout(() => {
      avisoPendiente = null;
      const p = puente();
      if (p && typeof p.enviar === 'function') p.enviar(estado());
    }, 250);
  }

  function esMaster(dato) {
    const permisos = puente() && puente().permisos;
    const master = permisos && typeof permisos.estado === 'function' ? permisos.estado().master : null;
    return Boolean(!dato.origen || (master && dato.origen && master.id === dato.origen.id));
  }

  function recibirTimon(dato) {
    const timon = window.Timon;
    if (!timon) return;
    const quien = typeof dato.de === 'string' ? dato.de.slice(0, 24) : 'mando';
    if (Array.isArray(dato.emociones)) {
      // Solo las del menú (las casillas de la página): antes pasaba cualquier cadena, de hasta 16 KB, que iba al estado,
      // al cuaderno de sesión y de vuelta a todos los móviles.
      const delMenu = new Set(Array.from(document.querySelectorAll('#autoDjEmotionChips input[type=checkbox]'), (casilla) => casilla.value));
      const elegidas = dato.emociones.filter((emocion) => typeof emocion === 'string' && (delMenu.size === 0 ? emocion.length <= 32 : delMenu.has(emocion))).slice(0, 15);   // 15 = las del menú (10-21)
      if (window.state) window.state.autoComposerSessionEmotions = elegidas;
      document.querySelectorAll('#autoDjEmotionChips input[type=checkbox], .cs-chips input[type=checkbox]').forEach((casilla) => { casilla.checked = elegidas.includes(casilla.value); });
      window.CuadernoDeSesion?.apuntar?.('emociones', elegidas, { fundir: true, quien });
    } else if (typeof dato.eje === 'string' && Number.isFinite(Number(dato.valor))) {
      timon.mover(dato.eje, Number(dato.valor), { quien });
    }
    contarPronto();
  }

  function recibirEmpuje(dato) {
    const timon = window.Timon;
    if (!timon || typeof dato.eje !== 'string') return;
    const id = (dato.origen && dato.origen.id) || dato.de || 'anónimo';
    const clave = `${id}:${dato.eje}`;
    const ahora = Date.now();
    if (ahora - (ultimoEmpuje.get(clave) || 0) < SEGUNDOS_ENTRE_EMPUJES * 1000) {
      puente()?.enviar?.({ v: 1, tipo: 'acuse', accion: 'empuje', aceptada: false, motivo: 'espera', para: dato.origen && dato.origen.id });
      return;
    }
    const aceptado = timon.empujarComoPublico(dato.eje, Number(dato.sentido) >= 0 ? 1 : -1, typeof dato.de === 'string' ? dato.de.slice(0, 24) : 'público');
    if (aceptado) ultimoEmpuje.set(clave, ahora);
    puente()?.enviar?.({ v: 1, tipo: 'acuse', accion: 'empuje', aceptada: aceptado, motivo: aceptado ? null : 'permiso', para: dato.origen && dato.origen.id });
    contarPronto();
  }

  function acotar01(valor) { return Math.max(0, Math.min(1, Number(valor))); }

  function vueltaDeTiron() {
    const ahora = Date.now();
    for (const [id, dedo] of dedos) if (ahora - dedo.hora > DEDO_CADUCA_MS) dedos.delete(id);
    const lista = [...dedos.values()].slice(-DEDOS_QUE_SE_CUENTAN);
    const media = lista.length ? { x: lista.reduce((suma, dedo) => suma + dedo.x, 0) / lista.length, y: lista.reduce((suma, dedo) => suma + dedo.y, 0) / lista.length } : null;
    window.Timon?.tirarComoPublico?.(media ? { oscuridad: media.x * 2 - 1, energia: media.y * 2 - 1 } : null);
    const redondo = (valor) => Math.round(valor * 100) / 100;
    const mensaje = { v: 1, tipo: 'tiron', dedos: lista.map((dedo) => ({ x: redondo(dedo.x), y: redondo(dedo.y) })), media: media ? { x: redondo(media.x), y: redondo(media.y) } : null };
    // Solo se reparte lo que cambia: con un dedo quieto eran 9 difusiones por segundo a toda la sala.
    const firma = JSON.stringify([mensaje.dedos, mensaje.media]);
    if (firma !== firmaDelTiron) {
      firmaDelTiron = firma;
      puente()?.enviar?.(mensaje);
    }
    const firmaDeLaMedia = JSON.stringify(mensaje.media);
    if (firmaDeLaMedia !== mediaContada) {
      mediaContada = firmaDeLaMedia;
      contarPronto();   // los ejes se han movido: el máster y la pantalla lo ven ya, no a los 5 s
    }
    if (!lista.length) { clearInterval(vueltaDelTiron); vueltaDelTiron = null; }
  }

  function recibirTiron(dato) {
    if (!window.Timon || typeof window.Timon.tirarComoPublico !== 'function') return;
    const id = (dato.origen && dato.origen.id) || dato.de || 'anónimo';
    const ahora = Date.now();
    for (const [silenciado, hora] of silenciados) if (ahora - hora > DEDO_CADUCA_MS) silenciados.delete(silenciado);
    if (silenciados.has(id)) {
      if (dato.suelta === true) silenciados.delete(id);
      else silenciados.set(id, ahora);
      return;
    }
    if (dato.suelta === true) dedos.delete(id);
    else if (Number.isFinite(Number(dato.x)) && Number.isFinite(Number(dato.y))) {
      dedos.set(id, { x: acotar01(dato.x), y: acotar01(dato.y), hora: Date.now() });
      if (dedos.size > DEDOS_QUE_SE_CUENTAN * 2) dedos.delete(dedos.keys().next().value);
    } else return;
    if (!vueltaDelTiron) { vueltaDelTiron = setInterval(vueltaDeTiron, CADA_MS_DEL_TIRON); vueltaDeTiron(); }
  }

  function recibirLimites(dato) {
    if (!esMaster(dato) || !window.Timon) return;
    window.Timon.fijarLimitesDelPublico({ ejes: dato.ejes, tope: dato.tope, paso: dato.paso });
    contarPronto();
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.timon = { recibir: recibirTimon, soltar: () => {} };
    p.extensiones.empuje = { recibir: recibirEmpuje, soltar: () => {} };
    p.extensiones['limites-publico'] = { recibir: recibirLimites, soltar: () => {} };
    // Que se vaya un móvil NO suelta los dedos de los demás (el suyo caduca solo en 1,5 s): soltarlos
    // todos hacía un vaivén audible cada vez que alguien entraba o salía. El pánico sí (p.tiron.soltar).
    p.extensiones.tiron = { recibir: recibirTiron, soltar: () => {} };
    p.tiron = {
      soltar: () => {
        const ahora = Date.now();
        for (const id of dedos.keys()) silenciados.set(id, ahora);
        if (!dedos.size) return;
        dedos.clear();
        vueltaDeTiron();
      },
    };
    p.extensiones['pide-timon'] = { recibir: () => p.enviar(estado()), soltar: () => {} };
    p.timon = { estado };
    setInterval(() => {
      const actual = estado();
      const movido = Boolean(actual.ejes) && Object.entries(actual.ejes).some(([eje, valor]) => eje !== 'energia' && Math.abs(valor - 0.5) > 0.06)   // la energía casi nunca está en el centro: no cuenta
        || Object.values(actual.publico || {}).some((empuje) => Math.abs(empuje) > 0.02);
      // También si cambió la emoción de la canción (cada canción sortea la suya): el móvil la enseña.
      if (movido || estabaMovido || actual.emocion !== emocionContada) p.enviar(actual);
      estabaMovido = movido;
      emocionContada = actual.emocion;
    }, CADA_MS_SIN_NEUTRO);
    // El timón movido desde el ordenador (cajón 🧭) también se cuenta a los móviles.
    document.addEventListener('ravero:timon', contarPronto);
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
