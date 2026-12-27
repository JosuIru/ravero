/**
 * MODO FIESTA — la familia toca, cada uno con su móvil (2026-12-24)
 * ================================================================
 * El usuario, para Nochevieja: «juntarnos en familia con los que tenemos el móvil y tocar cada uno». Tocar ya se podía;
 * faltaba no tener que explicárselo a nadie. Se empieza desde el panel del mando («🎉 Fiesta»): sale el QR de invitados
 * a toda pantalla y a cada uno que entra se le da un instrumento. El móvil lo abre solo (web/ de mando-ravero).
 *
 *   Ravero → un móvil   {tipo:'fiesta', activa:true, puesto:clave|null, libre, puestos:[libres], motivo?}
 *   Ravero → todos      {tipo:'fiesta', activa:false}  ·  {tipo:'fiesta-cuenta', faltanMs}  (null: se ha cancelado)
 *   móvil  → Ravero     {tipo:'fiesta-pide', accion:'estado'|'otro'|'quiero', puesto?}
 *
 * QUIÉN DECIDE: solo Ravero, por el número que da el relé. Los permisos no cambian: si a los invitados se les quita
 * «tocar», su puesto pasa a null. Un puesto, una persona. Tocan a la vez hasta `plazas`: con más, es barullo; los demás
 * votan y aplauden, y entran cuando alguien se va.
 * QUIEN VUELVE: el relé da un número nuevo al reconectar (el móvil que se bloquea, la wifi), así que se le reconoce por
 * el apodo; su puesto se le guarda GRACIA_MS. Por eso al que entra se le espera un momento: el apodo llega después.
 *
 * §0: inerte hasta que el mando se enciende, y sin fiesta no manda nada. Sin global nuevo: MandoMovil.fiesta.
 */
(function () {
  'use strict';

  // En orden de reparto: primero, que con poca gente ya haya acorde, ritmo y bajo. Los de «quiero» piden técnica.
  const PUESTOS = {
    teclado: '🎹 Teclado', pandero: '🪘 Pandero', guitarra: '🎸 Guitarra', bajo: '🎸 Bajo', metales: '🎺 Metales',
    txalaparta: '🪵 Txalaparta', omnichord: '📻 Omnichord', taller: '🔧 Taller', ritmo: '🥁 Tu ritmo', bolas: '🏀 Bolas',
    violin: '🎻 Violín', trikitixa: '🪗 Trikitixa', teremin: '🛸 Theremín',
  };
  const SOLO_SI_SE_PIDEN = ['violin', 'trikitixa', 'teremin'];
  const EN_LA_RADIO_NO = ['ritmo', 'bolas'];
  const PLAZAS_POR_DEFECTO = 8;
  const GRACIA_MS = 25000;
  const ESPERA_AL_APODO_MS = 900;
  const CUENTA_MS = 10000;
  const REPETIR_LA_CUENTA_MS = 2000;

  let activa = false;
  let plazas = PLAZAS_POR_DEFECTO;
  let presentes = new Set();
  const ocupados = new Map();   // clave → { id, apodo, ausenteDesde }
  const yaDados = new Map();    // id → los que ha tenido, para que «otro» no le devuelva el mismo
  const enviados = new Map();   // id → lo último que se le dijo
  let finDeLaCuenta = 0;
  let relojDeLaCuenta = 0;
  let pantalla = null;

  const puente = () => window.MandoMovil;
  const nombreDe = (id) => puente()?.permisos?.apodoDe(id) || null;
  function enviar(mensaje) { puente()?.enviar?.(Object.assign({ v: 1 }, mensaje)); }

  function puestoDe(id) {
    for (const [clave, uno] of ocupados) if (uno.id === id) return clave;
    return null;
  }

  function sePuedeTocar(id) {
    const permisos = puente()?.permisos?.estado();
    const movil = permisos?.moviles.find((uno) => uno.id === id);
    if (!movil) return false;
    return (movil.nivel === 'invitado' ? permisos.invitados : permisos.admins).tocar !== false;
  }

  function existe(clave) {
    if (!Object.prototype.hasOwnProperty.call(PUESTOS, clave)) return false;
    return !(EN_LA_RADIO_NO.includes(clave) && typeof window.radioActiva === 'function' && window.radioActiva());
  }
  const libres = () => Object.keys(PUESTOS).filter((clave) => existe(clave) && !ocupados.has(clave));
  // Cambiarse de instrumento no gasta plaza; sentarse de nuevas, sí.
  const hayPlazaPara = (id) => puestoDe(id) !== null || ocupados.size < plazas;

  function sentar(id, clave) {
    const antes = puestoDe(id);
    if (antes) ocupados.delete(antes);
    ocupados.set(clave, { id, apodo: nombreDe(id), ausenteDesde: null });
    yaDados.set(id, (yaDados.get(id) || new Set()).add(clave));
  }

  /** Le da un puesto a quien no lo tiene: el que dejó al irse, o el primero libre de los sencillos. */
  function buscarleSitio(id) {
    if (puestoDe(id) || !sePuedeTocar(id)) return;
    const apodo = nombreDe(id);
    for (const [clave, uno] of ocupados) {
      if (apodo && uno.ausenteDesde !== null && uno.apodo === apodo) { sentar(id, clave); return; }
    }
    const clave = hayPlazaPara(id) && libres().find((una) => !SOLO_SI_SE_PIDEN.includes(una));
    if (clave) sentar(id, clave);
  }

  function contarselo(id, motivo) {
    const mensaje = { tipo: 'fiesta', activa: true, puesto: puestoDe(id), libre: true, puestos: hayPlazaPara(id) ? libres() : [] };
    if (motivo) mensaje.motivo = motivo;
    const firma = JSON.stringify(mensaje);
    if (!motivo && enviados.get(id) === firma) return;
    enviados.set(id, firma);
    enviar(Object.assign({ para: id }, mensaje));
  }

  /** Pone al día puestos y móviles. Los ayudantes no reciben instrumento solos: pueden pedirlo. */
  function repasar() {
    if (!activa) return;
    const permisos = puente()?.permisos?.estado();
    if (!permisos) return;
    const ahora = Date.now();
    for (const [clave, uno] of ocupados) {
      if (presentes.has(uno.id)) {
        uno.apodo = nombreDe(uno.id) || uno.apodo;
        if (!sePuedeTocar(uno.id)) ocupados.delete(clave);
      } else if (uno.ausenteDesde === null) {
        uno.ausenteDesde = ahora;
        setTimeout(repasar, GRACIA_MS + 50);
      } else if (ahora - uno.ausenteDesde >= GRACIA_MS) ocupados.delete(clave);
    }
    for (const movil of permisos.moviles) if (movil.nivel === 'invitado' && presentes.has(movil.id)) buscarleSitio(movil.id);
    for (const movil of permisos.moviles) if (enviados.has(movil.id) || presentes.has(movil.id)) contarselo(movil.id);
    pintar();
  }

  /** Cambia la presencia o los permisos (mando-permisos.js). */
  function alCambiar(permisos) {
    if (!activa) return;
    const dentro = new Set(permisos.moviles.map((movil) => movil.id));
    for (const id of presentes) if (!dentro.has(id)) { presentes.delete(id); enviados.delete(id); yaDados.delete(id); }
    const nuevos = [...dentro].filter((id) => !presentes.has(id));
    repasar();
    if (nuevos.length) setTimeout(() => entran(nuevos), ESPERA_AL_APODO_MS);
  }

  function entran(ids) {
    const permisos = puente()?.permisos?.estado();
    if (!activa || !permisos) return;
    for (const id of ids) if (permisos.moviles.some((movil) => movil.id === id)) presentes.add(id);
    repasar();
    if (finDeLaCuenta) contarLaCuenta();
  }

  function recibir(dato) {
    const id = dato.origen && dato.origen.id;
    if (typeof id !== 'string') return;
    if (!activa) { enviar({ tipo: 'fiesta', activa: false, para: id }); return; }
    if (!presentes.has(id)) { entran([id]); if (dato.accion === 'estado') return; }
    if (dato.accion === 'estado') enviados.delete(id);
    else if (!sePuedeTocar(id)) { contarselo(id, 'permiso'); return; }
    else if (dato.accion === 'quiero') {
      const clave = String(dato.puesto);
      if (clave !== puestoDe(id)) {
        if (!hayPlazaPara(id) || !libres().includes(clave)) { contarselo(id, 'ocupado'); return; }
        sentar(id, clave);
      }
    } else if (dato.accion === 'otro') {
      const sencillos = libres().filter((clave) => !SOLO_SI_SE_PIDEN.includes(clave));
      const vistos = yaDados.get(id) || new Set();
      const clave = sencillos.find((una) => !vistos.has(una)) || sencillos[0];
      if (!clave || !hayPlazaPara(id)) { contarselo(id, 'ocupado'); return; }
      if (vistos.has(clave)) yaDados.delete(id);   // los ha probado todos: vuelta a empezar
      sentar(id, clave);
    } else return;
    repasar();
  }

  // ── La cuenta atrás ─────────────────────────────────────────────────────────────────────────────
  // Va lo que FALTA y no la hora: los relojes de los móviles no van iguales. Se repite para corregir la deriva.
  function contarLaCuenta() { enviar({ tipo: 'fiesta-cuenta', faltanMs: Math.max(0, finDeLaCuenta - Date.now()) }); }

  function empezarLaCuenta() {
    if (!activa || finDeLaCuenta) return;
    finDeLaCuenta = Date.now() + CUENTA_MS;
    let ultimoAviso = 0;
    const latido = () => {
      const faltan = finDeLaCuenta - Date.now();
      if (faltan <= 0) {
        clearInterval(relojDeLaCuenta);
        contarLaCuenta();
        finDeLaCuenta = 0;
        // El estallido es el drop de siempre, por su puerta: aquí no se inventa otro.
        puente()?.extensiones?.accion?.recibir({ v: 1, tipo: 'accion', accion: 'drop' });
      } else if (Date.now() - ultimoAviso >= REPETIR_LA_CUENTA_MS) {
        ultimoAviso = Date.now();
        contarLaCuenta();
      }
      pintar();
    };
    relojDeLaCuenta = setInterval(latido, 100);
    latido();
  }

  function pararLaCuenta() {
    if (!finDeLaCuenta) return;
    clearInterval(relojDeLaCuenta);
    finDeLaCuenta = 0;
    enviar({ tipo: 'fiesta-cuenta', faltanMs: null });
  }

  // ── Empezar y terminar ──────────────────────────────────────────────────────────────────────────
  function empezar() {
    const permisos = puente()?.permisos;
    if (activa || !permisos) return false;
    activa = true;
    presentes = new Set(permisos.estado().moviles.map((movil) => movil.id));
    abrirPantalla();
    repasar();
    return true;
  }

  function terminar() {
    if (!activa) return;
    pararLaCuenta();
    activa = false;
    ocupados.clear();
    enviados.clear();
    yaDados.clear();
    presentes.clear();
    enviar({ tipo: 'fiesta', activa: false });
    if (pantalla) { pantalla.caja.remove(); pantalla = null; }
  }

  function ponerPlazas(cuantas) {
    plazas = Math.max(1, Math.min(Object.keys(PUESTOS).length, Math.round(Number(cuantas)) || PLAZAS_POR_DEFECTO));
    repasar();
  }

  // ── La pantalla: el QR grande y quién lleva qué ─────────────────────────────────────────────────
  function elemento(etiqueta, estilo, texto) {
    const nuevo = document.createElement(etiqueta);
    nuevo.style.cssText = estilo;
    if (texto) nuevo.textContent = texto;
    return nuevo;
  }
  const ESTILO_DE_BOTON = 'min-height:44px;padding:8px 16px;border-radius:12px;border:1px solid #2f6a60;background:#0c2128;color:#d6f2ea;font:600 16px system-ui;cursor:pointer';
  function botonDe(texto, alPulsar) {
    const boton = elemento('button', ESTILO_DE_BOTON, texto);
    boton.type = 'button';
    boton.addEventListener('click', alPulsar);
    return boton;
  }

  function abrirPantalla() {
    // Un <dialog> modal: por encima de todo, y con Escape se quita sin acabar la fiesta.
    const caja = elemento('dialog', 'width:100vw;height:100vh;max-width:none;max-height:none;margin:0;border:0;box-sizing:border-box;padding:3vmin;overflow:auto;background:#07131a;color:#eafff8;font-family:system-ui;text-align:center');
    caja.id = 'mandoFiesta';
    caja.classList.add('sm-flota-encima');   // sin esto la fachada la esconde (simple-mode.js): abierta y sin verse
    caja.setAttribute('aria-label', 'Modo fiesta');
    const titulo = elemento('h1', 'font-size:clamp(24px,5vmin,56px);margin:0 0 1vmin', '🎉 Coge el móvil y toca');
    const ayuda = elemento('p', 'font-size:clamp(15px,2.4vmin,26px);margin:0 0 2vmin;color:#a9d8cc', 'Apunta con la cámara al código. No hay que instalar nada.');
    const cuenta = elemento('div', 'display:none;font:800 38vmin system-ui;line-height:1');
    const qr = elemento('div', 'background:#fff;border-radius:16px;padding:1vmin;width:min(46vmin,460px);margin:0 auto 2vmin');
    const lista = elemento('ul', 'list-style:none;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;padding:0;margin:0 0 2vmin;font-size:clamp(15px,2.6vmin,28px)');
    lista.setAttribute('aria-live', 'polite');
    const botones = elemento('div', 'display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center');
    const elegirPlazas = elemento('select', ESTILO_DE_BOTON + ';width:auto');
    elegirPlazas.setAttribute('aria-label', 'Cuántos tocan a la vez');
    for (const cuantas of [4, 6, 8, 10]) {
      const opcion = elemento('option', '', 'Tocan ' + cuantas + ' a la vez');
      opcion.value = String(cuantas);
      opcion.selected = cuantas === plazas;
      elegirPlazas.append(opcion);
    }
    elegirPlazas.addEventListener('change', () => ponerPlazas(elegirPlazas.value));
    const botonDeCuenta = botonDe('🔔 Cuenta atrás', () => { if (finDeLaCuenta) pararLaCuenta(); else empezarLaCuenta(); pintar(); });
    botones.append(elegirPlazas, botonDeCuenta, botonDe('Ver Ravero', () => caja.close()), botonDe('Terminar la fiesta', terminar));
    caja.append(titulo, ayuda, cuenta, qr, lista, botones);
    document.body.append(caja);
    pantalla = { caja, cuenta, qr, lista, botonDeCuenta, enlace: null };
    caja.showModal();
    pintar();
  }

  function pintar() {
    if (!pantalla) return;
    // El enlace puede cambiar con la fiesta en marcha (echar a alguien cambia la llave; otra vía): el QR va detrás.
    const enlace = window.MandoNube?.enlaceDeInvitados?.() || null;
    if (enlace !== pantalla.enlace) {
      pantalla.enlace = enlace;
      if (enlace) window.MandoNube.pintarQr(pantalla.qr, enlace);
    }
    const contando = finDeLaCuenta > 0;
    pantalla.cuenta.style.display = contando ? 'block' : 'none';
    pantalla.qr.style.display = contando || !enlace ? 'none' : 'block';
    pantalla.botonDeCuenta.textContent = contando ? 'Parar la cuenta' : '🔔 Cuenta atrás';
    if (contando) pantalla.cuenta.textContent = String(Math.ceil((finDeLaCuenta - Date.now()) / 1000));
    const filas = [...ocupados].map(([clave, uno]) => PUESTOS[clave] + ' · ' + (uno.apodo || 'alguien') + (uno.ausenteDesde !== null ? ' (vuelve…)' : ''));
    const esperando = [...presentes].filter((id) => !puestoDe(id) && enviados.has(id) && puente()?.permisos?.estado().moviles.some((movil) => movil.id === id && movil.nivel === 'invitado')).length;
    if (esperando) filas.push('👏 ' + esperando + (esperando === 1 ? ' vota y aplaude' : ' votan y aplauden'));
    const firma = filas.join('|');
    if (pantalla.lista.dataset.firma === firma) return;
    pantalla.lista.dataset.firma = firma;
    pantalla.lista.replaceChildren(...filas.map((fila) => elemento('li', 'background:#0f2a30;border-radius:999px;padding:6px 16px', fila)));
  }

  /** El bloque del panel del mando (mando-nube.js, ponerControlesDePistas). */
  function controles() {
    const caja = elemento('div', 'display:flex;flex-direction:column;gap:6px;font-size:12px');
    caja.append(
      elemento('div', '', 'Un QR a toda pantalla y un instrumento para cada persona que entra.'),
      botonDe('🎉 Abrir la fiesta', () => { if (!empezar() && pantalla && !pantalla.caja.open) { pantalla.caja.showModal(); pintar(); } }),
    );
    return caja;
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones || p.fiesta) return;
    // `soltar` llega cuando se va CUALQUIER móvil: los puestos los lleva la presencia, con su margen.
    p.extensiones['fiesta-pide'] = { recibir, soltar: () => {} };
    p.fiesta = {
      controles, empezar, terminar, ponerPlazas, empezarLaCuenta, pararLaCuenta,
      activa: () => activa,
      puestos: () => [...ocupados].map(([clave, uno]) => ({ clave, id: uno.id, apodo: uno.apodo, ausente: uno.ausenteDesde !== null })),
    };
    p.permisos?.alCambiar(alCambiar);
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
