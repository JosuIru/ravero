/**
 * MANDO MÓVIL — MÁSTER, AYUDANTES E INVITADOS (2026-10-01)
 * ==========================================================
 * Con varios móviles en la sala hacía falta alguien que decida. Tres niveles:
 *   · MÁSTER (uno, 👑): decide qué pueden hacer los demás. Puede hacerlo todo.
 *   · AYUDANTES («admin» en el relé): los que entran con el QR normal.
 *   · INVITADOS: los que entran con el QR de invitados (otra llave: el relé lo sabe).
 *
 * QUIÉN ES CADA UNO lo dice el RELÉ, no el móvil: todo lo que llega trae `origen: {id, nivel}`
 * escrito por la sala, que el móvil no puede falsear. Lo que llega sin `origen` (un relé de antes)
 * se trata como de un ayudante.
 *
 * LA CORONA. La arbitra Ravero:
 *   · si está libre y hay un solo ayudante conectado, es suya sin pedirla;
 *   · si está libre y hay varios, la coge el primero que la pide (`{tipo:"corona", accion:"pide"}`);
 *   · el máster la suelta (`suelta`) eligiendo otro avatar, o se libera cuando se va: con
 *     ESPERA_DEL_MASTER_MS de margen, por si es un corte de cobertura. Al dársela, Ravero le
 *     manda (solo a él, con `para`) una LLAVE; si vuelve en ese margen con otro número, la
 *     presenta (`reclama`) y la recupera;
 *   · desde el ordenador se puede quitar o dar (el panel del mando): quien está delante manda.
 *
 * LOS PERMISOS van por categorías (CATEGORIAS), una columna para ayudantes y otra para
 * invitados; solo el máster los cambia (`{tipo:"permisos", admins, invitados}`). Se recuerdan en
 * este navegador. Lo que no está permitido se ignora y al móvil se le dice (`acuse` con motivo
 * `permiso`, solo a él). Soltar algo (un dedo, una tecla, un pad) siempre vale: nada se queda
 * colgado porque cambien los permisos.
 *
 * Ravero cuenta el estado a todos los móviles: `{tipo:"permisos", master, moviles, admins,
 * invitados}`, cada vez que cambia algo y cuando se lo piden (`pide-permisos`).
 *
 * EL PÁNICO (`{tipo:"panico"}`, solo el máster; o el botón del ordenador): todo lo que viene del
 * mando, fuera de un golpe —ruletas a su sitio, notas y pads soltados, plato cerrado, grabaciones
 * y voces calladas, Ravero deja de lanzar voces— y la canción sigue limpia. Se cuenta a todos los
 * móviles (`acuse` de `panico`) para que pongan sus ruletas en el centro.
 *
 * ECHAR (`{tipo:"echar", id}` del máster, o el botón del ordenador), solo a INVITADOS: la llave de
 * invitados cambia (el QR de invitados del ordenador se repinta) y la sala cierra ese móvil, que
 * ya no puede volver con el QR viejo. Los invitados que siguen dentro no se caen; si se les corta,
 * vuelven con el QR nuevo. A un ayudante no se le echa así: comparte llave con el máster (para
 * eso está «Nuevo código», que obliga a todos a volver a escanear).
 *
 * LÍMITES DE LOS INVITADOS (03-10, con los permisos: `{tipo:"permisos", limites:{invitados:{volumen,
 * padsPorMinuto}}}`, solo el máster; se guardan con ellos). `volumen` (0..1, 1 = sin tope): sus
 * teclas y golpes no pasan de esa fuerza, sus ruletas de mezcla no suben el grupo de más, el plato y
 * las grabaciones no pasan de ese volumen y no pueden SUBIR el maestro. `padsPorMinuto` (0 = sin
 * límite): cuántos pads lanza cada invitado en un minuto. Al pasarse: `acuse` con motivo `limite`
 * (`accion` pads o volumen), solo a él. Bajar algo o soltarlo siempre vale.
 *
 * PASAR EL MICRO (03-10, `{tipo:"micro", id, segundos}` del máster; `id: null` lo corta): ese móvil
 * puede hacerlo TODO durante esos segundos (SEGUNDOS_DE_MICRO si no dice; como mucho
 * MAXIMO_DE_MICRO), como un ayudante con todos los permisos —no la corona: ni permisos, ni echar,
 * ni pánico—. Se cuenta en el estado (`micro: {id, apodo, hasta, quedan}`; `quedan` en ms, porque
 * el reloj del móvil no es el de Ravero), se acaba solo, o antes si el máster lo corta o el móvil se
 * va. El panel del ordenador lo enseña y también lo puede cortar.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA.
 */
(function () {
  'use strict';

  const CATEGORIAS = ['tocar', 'voces', 'plato', 'pistas', 'subir', 'efectos', 'direccion', 'imagen'];
  const POR_DEFECTO = {
    admins: { tocar: true, voces: true, plato: true, pistas: true, subir: true, efectos: true, direccion: true, imagen: true },
    invitados: { tocar: true, voces: false, plato: true, pistas: false, subir: false, efectos: false, direccion: false, imagen: false },
  };
  const CLAVE_GUARDADA = 'ravero.mando.permisos';
  const ESPERA_DEL_MASTER_MS = 30000;
  const CADA_AVISO_DE_PERMISO_MS = 3000;
  // Lo que se puede mandar siempre: preguntar, medir, votar, soltar, y la propia corona.
  const SIEMPRE = ['hola', 'pide-estado', 'pide-catalogo', 'pide-aparatos', 'pide-senal', 'eco', 'voto', 'gramola', 'soltar', 'suelta-pad', 'corona', 'permisos', 'pide-permisos', 'panico', 'echar', 'micro', 'reaccion', 'registro', 'empuje', 'pide-timon', 'limites-publico', 'pide-forma', 'tiron', 'fiesta-pide', 'pide-sonidos'];   // empuje: el público colorea el timón con poco peso (mando-timon.js); limites-publico lo filtra el propio módulo (solo el máster)
  const SEGUNDOS_DE_MICRO = 30;
  const LIMITES_SIN_TOPE = { volumen: 1, padsPorMinuto: 0 };
  const DESTINOS_DE_MEZCLA = ['bateria', 'bajo', 'melodia', 'energia']; // las ruletas que SUBEN un grupo
  const VENTANA_DE_PADS_MS = 60000;
  const MAXIMO_DE_MICRO = 120;

  let permisos = leerGuardados();
  let master = null;          // { id, apodo, llave, ausenteDesde }
  let soltarMaster = 0;       // el temporizador del margen
  let libreAPropósito = false; // la quitó el ordenador: nadie la recibe sin pedirla
  let micro = null;           // { id, hasta (ms), temporizador }: quien tiene el micro (03-10)
  let moviles = [];           // [{ id, nivel }] según la última presencia
  let relConNumeros = false;  // la presencia trae la lista: el relé sabe quién es quién
  const apodos = new Map();   // id → apodo (lo firma cada móvil en sus mensajes)
  const ultimoAviso = new Map();
  const padsRecientes = new Map(); // id → horas (ms) de sus últimos pads, para «pads por minuto»
  const alCambiar = new Set();

  function leerGuardados() {
    const copia = { admins: Object.assign({}, POR_DEFECTO.admins), invitados: Object.assign({}, POR_DEFECTO.invitados) };
    try {
      const guardados = JSON.parse(localStorage.getItem(CLAVE_GUARDADA) || 'null');
      for (const columna of ['admins', 'invitados']) {
        for (const categoria of CATEGORIAS) {
          if (guardados && guardados[columna] && typeof guardados[columna][categoria] === 'boolean') copia[columna][categoria] = guardados[columna][categoria];
        }
      }
      copia.limites = limitesLimpios(guardados && guardados.limites && guardados.limites.invitados, LIMITES_SIN_TOPE);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'leer los permisos del mando');
    }
    if (!copia.limites) copia.limites = Object.assign({}, LIMITES_SIN_TOPE);
    return copia;
  }

  /** Los límites que llegan (del móvil o de lo guardado), acotados; lo que falte, como estaba. */
  function limitesLimpios(dados, comoEstaban) {
    const limpios = Object.assign({}, comoEstaban);
    if (!dados || typeof dados !== 'object') return limpios;
    const volumen = Number(dados.volumen);
    if (Number.isFinite(volumen) && volumen > 0) limpios.volumen = Math.min(1, Math.max(0.05, volumen));
    const pads = Number(dados.padsPorMinuto);
    if (Number.isFinite(pads) && pads >= 0) limpios.padsPorMinuto = Math.min(600, Math.round(pads));
    return limpios;
  }

  function guardar() {
    try {
      localStorage.setItem(CLAVE_GUARDADA, JSON.stringify(permisos));
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'guardar los permisos del mando');
    }
  }

  function puente() {
    return window.MandoMovil || null;
  }

  function enviar(mensaje) {
    const p = puente();
    if (p && typeof p.enviar === 'function') p.enviar(Object.assign({ v: 1 }, mensaje));
  }

  function llaveNueva() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  /** Lo que se cuenta a los móviles (y al panel del ordenador). */
  function resumen() {
    return {
      master: master ? { id: master.id, apodo: master.apodo || null, ausente: master.ausenteDesde !== null } : null,
      moviles: moviles.map((movil) => ({ id: movil.id, nivel: movil.nivel, apodo: apodos.get(movil.id) || null })),
      admins: Object.assign({}, permisos.admins),
      invitados: Object.assign({}, permisos.invitados),
      limites: { invitados: Object.assign({}, permisos.limites) },
      micro: micro ? { id: micro.id, apodo: apodos.get(micro.id) || null, hasta: micro.hasta, quedan: Math.max(0, micro.hasta - Date.now()) } : null,
    };
  }

  function contar() {
    enviar(Object.assign({ tipo: 'permisos' }, resumen()));
    for (const avisar of alCambiar) {
      try {
        avisar(resumen());
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'avisar de los permisos del mando');
      }
    }
  }

  function darCorona(id, aviso) {
    const movil = moviles.find((uno) => uno.id === id);
    if (!movil || movil.nivel !== 'admin') return false; // a un invitado, no
    clearTimeout(soltarMaster);
    libreAPropósito = false;
    master = { id: id, apodo: apodos.get(id) || null, llave: llaveNueva(), ausenteDesde: null };
    // La llave, solo a él (un relé de antes no sabe repartir con `para`: entonces no se manda).
    if (relConNumeros) enviar({ tipo: 'corona-llave', llave: master.llave, para: id });
    if (aviso !== false) contar();
    return true;
  }

  function quitarCorona(aPropósito) {
    clearTimeout(soltarMaster);
    master = null;
    libreAPropósito = aPropósito === true;
    repartirSiHaceFalta();
    contar();
  }

  /** Con la corona libre y un solo ayudante, es suya: no hay a quién más dársela. */
  function repartirSiHaceFalta() {
    if (master || libreAPropósito) return;
    const ayudantes = moviles.filter((movil) => movil.nivel === 'admin');
    if (ayudantes.length === 1) darCorona(ayudantes[0].id, false);
  }

  /** El micro (03-10): `id` puede hacerlo todo durante `segundos`. Devuelve si se ha podido. */
  function darMicro(id, segundos) {
    const movil = moviles.find((uno) => uno.id === id);
    if (!movil || (master && master.id === id)) return false; // el máster ya lo puede todo
    const duracion = Math.round(Math.max(5, Math.min(MAXIMO_DE_MICRO, Number(segundos) || SEGUNDOS_DE_MICRO)));
    if (micro) clearTimeout(micro.temporizador);
    micro = { id: id, hasta: Date.now() + duracion * 1000, temporizador: setTimeout(() => quitarMicro(), duracion * 1000) };
    contar();
    return true;
  }

  function quitarMicro(sinContar) {
    if (!micro) return;
    clearTimeout(micro.temporizador);
    micro = null;
    if (sinContar !== true) contar();
  }

  function tieneElMicro(id) {
    return Boolean(micro && micro.id === id && Date.now() < micro.hasta);
  }

  function recibirMicro(dato) {
    const id = dato.origen && dato.origen.id;
    if (!master || master.id !== id) {
      if (typeof id === 'string') enviar({ tipo: 'acuse', accion: 'micro', aceptada: false, motivo: 'permiso', para: id });
      return;
    }
    if (typeof dato.id === 'string') darMicro(dato.id, dato.segundos);
    else quitarMicro();
  }

  /** El relé cuenta quién hay (`moviles`, o solo cuántos si es un relé de antes). */
  function alPresencia(lista) {
    relConNumeros = Array.isArray(lista);
    moviles = relConNumeros ? lista.filter((movil) => movil && typeof movil.id === 'string').map((movil) => ({ id: movil.id, nivel: movil.nivel === 'invitado' ? 'invitado' : 'admin' })) : [];
    for (const id of Array.from(apodos.keys())) if (!moviles.some((movil) => movil.id === id)) apodos.delete(id);
    if (micro && !moviles.some((movil) => movil.id === micro.id)) quitarMicro(true); // se fue con el micro: se cuenta abajo
    for (const clave of Array.from(ultimoAviso.keys())) if (!moviles.some((movil) => clave.indexOf(movil.id + ':') === 0)) ultimoAviso.delete(clave); // ídem los avisos de «sin permiso» (02-10)
    for (const id of Array.from(padsRecientes.keys())) if (!moviles.some((movil) => movil.id === id)) padsRecientes.delete(id);
    if (master && master.ausenteDesde !== null && moviles.some((movil) => movil.id === master.id)) {
      // Ha vuelto con el mismo número antes del margen: la corona sigue siendo suya (19-11, auditoría).
      clearTimeout(soltarMaster);
      master.ausenteDesde = null;
    }
    if (master && master.ausenteDesde === null && !moviles.some((movil) => movil.id === master.id)) {
      // Se ha ido el máster: margen por si es la cobertura.
      master.ausenteDesde = Date.now();
      soltarMaster = setTimeout(() => {
        if (master && master.ausenteDesde !== null) quitarCorona(false);
      }, ESPERA_DEL_MASTER_MS);
    }
    repartirSiHaceFalta();
    contar();
  }

  function recibirCorona(dato) {
    const id = dato.origen && dato.origen.id;
    const nivel = dato.origen && dato.origen.nivel;
    if (typeof id !== 'string') return; // sin número no hay a quién darla
    if (dato.accion === 'pide') {
      if (nivel !== 'admin') return;
      if (master && master.id !== id && master.ausenteDesde === null) {
        enviar({ tipo: 'acuse', accion: 'corona', aceptada: false, motivo: 'ocupada', para: id });
        return;
      }
      darCorona(id);
    } else if (dato.accion === 'suelta') {
      if (master && master.id === id) quitarCorona(false);
    } else if (dato.accion === 'reclama') {
      // Vuelve el máster con otro número (se le cortó la conexión): presenta su llave.
      if (master && typeof dato.llave === 'string' && dato.llave === master.llave && nivel === 'admin') {
        clearTimeout(soltarMaster);
        master.id = id;
        master.ausenteDesde = null;
        master.apodo = apodos.get(id) || master.apodo;
        contar();
      }
    }
  }

  /** Todo lo del mando, fuera. Sin comprobar quién: eso lo hace quien llama. */
  function panico() {
    const p = puente();
    if (!p) return;
    const pasos = [
      ['soltar todo', () => p.soltarTodo && p.soltarTodo()],
      ['cerrar los platos', () => p.plato && p.plato.soltarTodos && p.plato.soltarTodos()], // los de todos los móviles, no solo los de los que se fueron
      ['parar las grabaciones', () => p.pistas && p.pistas.pararTodas()],
      ['callar las voces', () => p.voz && p.voz.callarTodo && p.voz.callarTodo()],
      ['soltar el tirón de la sala', () => p.tiron && p.tiron.soltar()],
      ['que vuelva toda la banda', () => p.banda && p.banda.soltar()],
      ['callar el theremín y la sierra', () => p.continuo && p.continuo.callar()],
      ['callar el omnichord', () => p.omnichord && p.omnichord.callar()],
      ['callar la guitarra', () => p.guitarra && p.guitarra.callar()],
      ['callar el bajo', () => p.bajo && p.bajo.callar()],
      ['callar el violín', () => p.violin && p.violin.callar()],
      ['desconectar las clavijas', () => p.clavijas && p.clavijas.callar()],
      ['callar los trozos', () => p.trozos && p.trozos.callar()],
      ['vaciar la gramola', () => p.gramola && p.gramola.callar()],
      ['borrar los dibujos', () => p.dibujo && p.dibujo.callar()],
      ['callar la trikitixa', () => p.trikitixa && p.trikitixa.callar()],
      ['callar el txistu', () => p.txistu && p.txistu.callar()],
      ['callar la alboka', () => p.alboka && p.alboka.callar()],
      ['callar los metales', () => p.metales && p.metales.callar()],
      ['parar la caja de ritmos', () => p.cajaDeRitmos && p.cajaDeRitmos.callar()],
      ['parar la 303', () => p.acid && p.acid.callar()],
      ['parar el arpegiador', () => p.arpegiador && p.arpegiador.callar()],
      ['callar el taller', () => p.taller && p.taller.callar && p.taller.callar()],
      ['soltar la mesa del técnico', () => p.tecnico && p.tecnico.soltarTodo()],
      ['secar los instrumentos', () => p.sonidoPropio && p.sonidoPropio.secar()],   // espacio y eco a 0; los volúmenes se quedan
    ];
    for (const [que, hacer] of pasos) {
      try {
        hacer();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'pánico del mando: ' + que); // que un paso falle no deja los demás sin hacer
      }
    }
    enviar({ tipo: 'acuse', accion: 'panico', aceptada: true });
    if (p.enviarEstado) p.enviarEstado();
  }

  function recibirPanico(dato) {
    const id = dato.origen && dato.origen.id;
    // Solo el máster (o un relé de antes, sin números, donde no hay máster que valga).
    if (typeof id === 'string' && (!master || master.id !== id)) {
      enviar({ tipo: 'acuse', accion: 'panico', aceptada: false, motivo: 'permiso', para: id });
      return;
    }
    panico();
  }

  /** Echa a un invitado: llave nueva y la sala lo cierra. Devuelve si se ha podido. */
  function echar(id) {
    const movil = moviles.find((uno) => uno.id === id);
    const p = puente();
    if (!movil || movil.nivel !== 'invitado' || !p || typeof p.nuevaLlaveDeInvitados !== 'function') return false;
    const llave = p.nuevaLlaveDeInvitados();
    enviar({ tipo: 'sala-echar', id: id, tokenInvitados: llave }); // lo atiende la sala: no llega a ningún móvil
    return true;
  }

  function recibirEchar(dato) {
    const id = dato.origen && dato.origen.id;
    if (!master || master.id !== id) {
      if (typeof id === 'string') enviar({ tipo: 'acuse', accion: 'echar', aceptada: false, motivo: 'permiso', para: id });
      return;
    }
    if (typeof dato.id === 'string') echar(dato.id);
  }

  function recibirPermisos(dato) {
    const id = dato.origen && dato.origen.id;
    if (!master || master.id !== id) return; // solo el máster
    for (const columna of ['admins', 'invitados']) {
      if (!dato[columna] || typeof dato[columna] !== 'object') continue;
      for (const categoria of CATEGORIAS) {
        if (typeof dato[columna][categoria] === 'boolean') permisos[columna][categoria] = dato[columna][categoria];
      }
    }
    if (dato.limites && typeof dato.limites === 'object') permisos.limites = limitesLimpios(dato.limites.invitados, permisos.limites);
    guardar();
    contar();
  }

  /** La categoría de un mensaje del móvil, o null si siempre vale. */
  // La Makina (23-11): callar un patrón siempre vale; el desorden y los mandos de la 303 son tocar.
  // undefined = no es de la Makina (sigue categoriaDe).
  function categoriaDeLaMakina(dato) {
    switch (dato.tipo) {
      case 'caja-de-ritmos':   // mando-makina-ritmo.js
        return Array.isArray(dato.compases) && dato.compases.length === 0 ? null : 'tocar';
      case 'acid':   // mando-makina-303.js
        return Array.isArray(dato.pasos) && dato.pasos.length === 0 ? null : 'tocar';
      case 'arpegiador':   // mando-makina-arpegio.js; la palanca también es tocar
        return dato.on === true || (dato.bender && dato.on === undefined) ? 'tocar' : null;
      case 'stab':   // el chord memory (mando-makina-arpegio.js); soltar siempre vale
        return dato.on === true ? 'tocar' : null;
      default:
        return undefined;
    }
  }

  /** Instrumentos cuyo «soltar» va sin permiso, mirando lo mismo que mira su receptor (si no, un mensaje manipulado
   *  que el filtro daba por «soltar» sonaba sin permiso ni tope de volumen). */
  function categoriaDeInstrumentoConSoltar(dato) {
    if (dato.tipo === 'metales') {   // mando-metales.js (19-11): soltar el largo, callar la trompeta y preparar siempre valen
      if (dato.instrumento === 'preparar') return null;
      return dato.on === false && (dato.instrumento === 'trompeta' || dato.figura === 'largo') ? null : 'tocar';
    }
    if (dato.tipo === 'guitarra') {   // mando-guitarra.js (13-11): devolver la palanca (o el estirón) a su sitio siempre vale
      if (dato.wah !== undefined || dato.raspado !== undefined) return 'tocar';   // el receptor los mira antes
      if (dato.estirar !== undefined) return Number(dato.estirar) === 0 ? null : 'tocar';
      return dato.palanca !== undefined && Number(dato.palanca) === 0 ? null : 'tocar';
    }
    // taller (mando-taller.js): abrirlo solo pide los bancos; velocidad 0 suelta un sostenido
    if (dato.golpe === 'preparar') return null;
    return dato.velocidad !== undefined && Number(dato.velocidad) === 0 ? null : 'tocar';
  }

  function categoriaDe(dato) {
    const tipo = dato.tipo;
    if (SIEMPRE.indexOf(tipo) >= 0) return null;
    const deLaMakina = categoriaDeLaMakina(dato); if (deLaMakina !== undefined) return deLaMakina;   // mando-makina-*.js
    switch (tipo) {
      case 'golpe':
        return 'tocar';
      case 'nota':
        return dato.on === true ? 'tocar' : null; // soltar una tecla siempre vale
      case 'continuo':   // theremín y sierra (mando-continuo.js, 23-10); soltar siempre vale
        return dato.on === true ? 'tocar' : null;
      case 'txistu':   // mando-txistu.js (31-10); dejar de soplar siempre vale
        return dato.on === true ? 'tocar' : null;
      case 'alboka':   // mando-alboka.js (09-11); dejar de soplar siempre vale
        return dato.on === true ? 'tocar' : null;
      case 'percusion':   // ttun-ttun y pandero (mando-percusion.js, 09-11)
        return 'tocar';
      case 'tecnico':   // 🎚 la mesa del técnico (mando-tecnico.js, 24-12); preguntar cómo está siempre vale
        return dato.nivel !== undefined || dato.base !== undefined || dato.gesto !== undefined ? 'efectos' : null;
      case 'sonido':   // 🎚 el volumen, el espacio y el eco del instrumento de cada uno (mando-sonido-propio.js, 24-12)
        return 'tocar';
      case 'metales': case 'guitarra': case 'taller':
        return categoriaDeInstrumentoConSoltar(dato);
      case 'trikitixa':   // el acordeón (mando-trikitixa.js, 31-10); soltar siempre vale
        return Array.isArray(dato.notas) && dato.notas.length ? 'tocar' : null;
      case 'dibujo':   // dibujar la música (mando-dibujo.js, 31-10); borrarlo siempre vale
        return Array.isArray(dato.filas) && dato.filas.some((peldano) => peldano !== null) ? 'tocar' : null;
      case 'trozos':   // trocear lo que acaba de sonar (mando-trozos.js, 31-10)
      case 'cuerda':   // el omnichord (mando-omnichord.js, 30-10)
        return 'tocar';
      case 'bajo':   // mando-bajo.js (13-11); soltar una nota siempre vale
        return dato.on === true ? 'tocar' : null;
      case 'violin':   // mando-violin.js (13-11); parar el arco siempre vale
        return dato.arco !== undefined && !(Number(dato.arco) > 0) ? null : 'tocar';
      case 'teclado-ajustes':
        return 'tocar'; // las ruletas del sonido con la tecla pisada (mando-teclado-sonido.js, 23-10)
      case 'disparo':
        return /^voz\d?$/.test(String(dato.efecto)) ? 'voces' : 'tocar';
      case 'voz':
        return 'voces';
      case 'plato':
        return dato.abierto === false || (dato.suelta && !dato.puntos) ? null : 'plato';
      case 'pista':
        return 'subir';
      case 'pistas':   // ✂️ recortar y ✏️ renombrar (09-11) cambian la carpeta: los de «subir»; medir es mirar
        if (dato.accion === 'recorta' || dato.accion === 'renombra') return 'subir';
        return dato.accion === 'lista' || dato.accion === 'mide' ? null : dato.pad === true || dato.accion === 'precarga' ? 'tocar' : 'pistas'; // tocarla como pad es tocar
      case 'desvio':
        return 'efectos';
      case 'clavijas':   // la matriz (mando-clavijas.js, 30-10); quitarlas siempre vale
        return Array.isArray(dato.conexiones) && dato.conexiones.length ? 'efectos' : null;
      case 'repetir':   // también ⏪ al revés y ❄️ congelar (16-11): el mismo gesto con otro `modo`
        return dato.accion === 'empieza' ? 'efectos' : null;
      case 'parte':   // a qué parte van los efectos (mando-parte.js, 16-11)
        return 'efectos';
      case 'subida':
        return dato.accion === 'empieza' ? 'direccion' : null;
      case 'banda':   // dirigir la banda (mando-banda.js): mirarla siempre vale; ordenar es dirección
        return dato.accion === 'orden' || dato.accion === 'llegada' ? 'direccion' : null;
      case 'salta-seccion':   // el mapa de la canción (mando-forma.js)
      case 'timon':   // mover el carácter de la sesión (mando-timon.js)
      case 'accion':
      case 'genero':
      case 'voces': case 'mezcla':   // voces (12-07, el coro): como la mezcla, cambia lo que suena para todos · 2026-11-03: cambia el género secundario y la mezcla como `genero`; sin esto «siempre valía»
      case 'tempo':
      case 'volumen':
      case 'momento':
        return 'direccion';
      case 'musica':
        return Number.isFinite(Number(dato.nivel)) ? 'direccion' : null; // preguntar dónde está siempre vale
      case 'imagen':
        return dato.orden === 'pide-lista' ? null : 'imagen'; // el mando 🎬 (mando-imagen.js); ver la lista siempre vale
      case 'sesion':
        return dato.accion === 'graba' || dato.accion === 'para' || dato.accion === 'comparte' ? 'direccion' : null; // preguntar si se graba siempre vale
      default:
        return null; // un tipo que nadie atiende no hace nada de todos modos
    }
  }

  /** ¿Puede hacerse lo que pide este mensaje? Lo llama el puente antes de repartirlo. */
  function permite(dato) {
    const origen = dato.origen;
    if (origen && typeof origen.id === 'string' && typeof dato.de === 'string' && dato.de.length <= 40 && apodos.get(origen.id) !== dato.de) {
      apodos.set(origen.id, dato.de);
      if (master && master.id === origen.id) master.apodo = dato.de;
    }
    const categoria = categoriaDe(dato);
    if (categoria === null || !origen || typeof origen.id !== 'string') return true; // sin origen: un relé de antes
    if (master && master.id === origen.id) return true;
    if (tieneElMicro(origen.id)) return true; // con el micro, todo (03-10)
    const columna = origen.nivel === 'invitado' ? permisos.invitados : permisos.admins;
    if (columna[categoria] !== false) return origen.nivel === 'invitado' ? dentroDeLosLimites(dato, origen.id) : true;
    avisarUnaVez(origen.id, categoria, 'permiso');
    return false;
  }

  /** El acuse de «no» a un móvil, como mucho uno cada CADA_AVISO_DE_PERMISO_MS por cosa. */
  function avisarUnaVez(id, accion, motivo) {
    const clave = id + ':' + motivo + ':' + accion;
    const ahora = Date.now();
    if (ahora - (ultimoAviso.get(clave) || 0) <= CADA_AVISO_DE_PERMISO_MS) return;
    ultimoAviso.set(clave, ahora);
    enviar({ tipo: 'acuse', accion: accion, aceptada: false, motivo: motivo, para: id });
  }

  function esUnPad(dato) {
    return dato.tipo === 'disparo' || (dato.tipo === 'pistas' && dato.accion === 'lanza' && dato.pad === true)
      || (dato.tipo === 'trozos' && dato.accion === 'golpe');   // los 16 pads de Trozos también cuentan (2026-11-03)
  }

  /**
   * Los límites del máster para un invitado (03-10). Lo que lleva volumen se ACOTA aquí mismo (el
   * resto del mando ya lee el valor acotado); subir el maestro o pasarse de pads, no pasa.
   */
  function dentroDeLosLimites(dato, id) {
    const tope = permisos.limites.volumen;
    if (tope < 1) {
      if (dato.tipo === 'volumen' && Number(dato.paso) > 0) {
        avisarUnaVez(id, 'volumen', 'limite');
        return false;
      }
      const acotar = (campo, techo) => {
        const valor = Number(dato[campo]);
        if (Number.isFinite(valor) && valor > techo) dato[campo] = techo;
      };
      if (dato.tipo === 'nota' || dato.tipo === 'golpe' || dato.tipo === 'percusion' || dato.tipo === 'metales') acotar('velocidad', tope);
      if (dato.tipo === 'nota' || dato.tipo === 'cuerda' || dato.tipo === 'dibujo' || dato.tipo === 'guitarra' || dato.tipo === 'bajo' || dato.tipo === 'violin') acotar('nivel', tope);
      if (dato.tipo === 'caja-de-ritmos' || dato.tipo === 'acid' || dato.tipo === 'arpegiador' || dato.tipo === 'stab') acotar('nivel', tope);   // la Makina (23-11)
      if (dato.tipo === 'continuo' || dato.tipo === 'trozos') acotar('nivel', tope);   // theremín, sierra y trozos (2026-11-03): sonaban al 100 % con tope
      if (dato.tipo === 'trikitixa') acotar('fuelle', tope);
      if (dato.tipo === 'sonido') acotar('volumen', 0.5);   // con tope, nadie sube su instrumento por encima de «como siempre» (0,5)
      if (dato.tipo === 'txistu' || dato.tipo === 'alboka' || dato.tipo === 'metales') acotar('nivel', tope); // el volumen propio del teclado (mando-teclado-sonido.js, 17-10)
      if (dato.tipo === 'plato' || (dato.tipo === 'pistas' && dato.accion === 'volumen')) acotar('volumen', tope);
      if (dato.tipo === 'desvio' && DESTINOS_DE_MEZCLA.indexOf(dato.destino) >= 0) acotar('valor', Math.max(0, (tope - 0.5) * 2)); // con tope 50 % o menos, el grupo no sube nada
    }
    const porMinuto = permisos.limites.padsPorMinuto;
    if (porMinuto > 0 && esUnPad(dato)) {
      const ahora = Date.now();
      const recientes = (padsRecientes.get(id) || []).filter((cuando) => ahora - cuando < VENTANA_DE_PADS_MS);
      if (recientes.length >= porMinuto) {
        padsRecientes.set(id, recientes);
        avisarUnaVez(id, 'pads', 'limite');
        return false;
      }
      recientes.push(ahora);
      padsRecientes.set(id, recientes);
    }
    return true;
  }

  function soltar() {
    // Sin ningún móvil: la corona se queda donde estaba (el margen la soltará si no vuelve).
  }

  // --- en el ordenador: quién está y la corona --------------------------------------
  function controles() {
    const caja = document.createElement('div');
    caja.id = 'mandoPermisos';
    caja.style.cssText = 'display:flex;flex-direction:column;gap:6px;border-top:1px solid rgba(255,255,255,.14);padding-top:8px;margin-top:4px;font:12px/1.4 system-ui,sans-serif';
    const titulo = document.createElement('div');
    const lineaDelMicro = document.createElement('div');
    lineaDelMicro.style.cssText = 'display:flex;gap:6px;align-items:center;color:#5dffc9';
    let relojDelMicro = 0;
    const lineaDeLimites = document.createElement('div');
    lineaDeLimites.style.cssText = 'opacity:.8';
    const lista = document.createElement('div');
    lista.style.cssText = 'display:flex;flex-direction:column;gap:4px';
    const estilo = 'background:rgba(255,255,255,.08);color:#eee;border:1px solid rgba(255,255,255,.2);border-radius:6px;padding:3px 8px;font:12px system-ui,sans-serif;cursor:pointer';
    function pintar() {
      const actual = resumen();
      titulo.textContent = actual.master
        ? '👑 Máster: ' + (actual.master.apodo || actual.master.id) + (actual.master.ausente ? ' (se ha ido; se le guarda un momento)' : '')
        : '👑 La corona está libre' + (moviles.length ? ': cualquier móvil del QR normal puede cogerla.' : '.');
      // El micro (03-10): quién lo tiene y cuánto le queda, con un botón para cortarlo.
      lineaDelMicro.replaceChildren();
      lineaDelMicro.style.display = actual.micro ? 'flex' : 'none';
      if (actual.micro) {
        const texto = document.createElement('span');
        texto.style.cssText = 'flex:1';
        texto.textContent = '🎤 ' + (actual.micro.apodo || 'Móvil ' + actual.micro.id) + ' tiene el micro: ' + Math.ceil(actual.micro.quedan / 1000) + ' s';
        const cortar = document.createElement('button');
        cortar.type = 'button';
        cortar.style.cssText = estilo;
        cortar.textContent = 'Cortar';
        cortar.addEventListener('click', () => quitarMicro());
        lineaDelMicro.append(texto, cortar);
      }
      if (actual.micro && !relojDelMicro) relojDelMicro = setInterval(pintar, 1000);
      if (!actual.micro && relojDelMicro) {
        clearInterval(relojDelMicro);
        relojDelMicro = 0;
      }
      const limites = actual.limites.invitados;
      lineaDeLimites.textContent = limites.volumen >= 1 && !limites.padsPorMinuto ? ''
        : '🧯 Invitados: ' + [limites.volumen < 1 ? 'volumen hasta el ' + Math.round(limites.volumen * 100) + ' %' : '', limites.padsPorMinuto ? limites.padsPorMinuto + ' pads por minuto' : ''].filter(Boolean).join(' · ');
      lista.replaceChildren();
      const enOrden = actual.moviles.slice().sort((a, b) => Number(actual.master && b.id === actual.master.id) - Number(actual.master && a.id === actual.master.id) || (a.nivel === b.nivel ? 0 : a.nivel === 'admin' ? -1 : 1));
      for (const movil of enOrden) {
        const fila = document.createElement('div');
        fila.style.cssText = 'display:flex;gap:6px;align-items:center';
        const nombre = document.createElement('span');
        nombre.style.cssText = 'flex:1';
        const esMaster = actual.master && actual.master.id === movil.id;
        nombre.textContent = (esMaster ? '👑 ' : '') + (movil.apodo || 'Móvil ' + movil.id) + (movil.nivel === 'invitado' ? ' · invitado' : ' · ayudante');
        fila.append(nombre);
        if (movil.nivel === 'admin' && !esMaster) {
          const dar = document.createElement('button');
          dar.type = 'button';
          dar.style.cssText = estilo;
          dar.textContent = 'Dar 👑';
          dar.addEventListener('click', () => darCorona(movil.id));
          fila.append(dar);
        }
        if (movil.nivel === 'invitado') {
          const fuera = document.createElement('button');
          fuera.type = 'button';
          fuera.style.cssText = estilo;
          fuera.textContent = 'Echar';
          fuera.title = 'Lo saca de la sala y cambia el QR de invitados: con el viejo ya no puede volver';
          fuera.addEventListener('click', () => echar(movil.id));
          fila.append(fuera);
        }
        if (esMaster) {
          const quitar = document.createElement('button');
          quitar.type = 'button';
          quitar.style.cssText = estilo;
          quitar.textContent = 'Quitar 👑';
          quitar.addEventListener('click', () => quitarCorona(true));
          fila.append(quitar);
        }
        lista.append(fila);
      }
    }
    const botonDePanico = document.createElement('button');
    botonDePanico.type = 'button';
    botonDePanico.style.cssText = 'background:#7a1f3d;color:#fff;border:0;border-radius:6px;padding:6px 8px;font:600 12px system-ui,sans-serif;cursor:pointer';
    botonDePanico.textContent = '🛑 Parar todo lo del mando';
    botonDePanico.title = 'Ruletas a su sitio, grabaciones y voces calladas, plato cerrado: la canción sigue limpia';
    botonDePanico.addEventListener('click', panico);
    alCambiar.add(pintar);
    pintar();
    caja.append(titulo, lineaDelMicro, lineaDeLimites, lista, botonDePanico);
    return caja;
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.corona = { recibir: recibirCorona, soltar: soltar };
    p.extensiones.permisos = { recibir: recibirPermisos, soltar: () => {} };
    p.extensiones['pide-permisos'] = { recibir: contar, soltar: () => {} };
    p.extensiones.panico = { recibir: recibirPanico, soltar: () => {} };
    p.extensiones.echar = { recibir: recibirEchar, soltar: () => {} };
    p.extensiones.micro = { recibir: recibirMicro, soltar: () => {} }; // el micro se va con su móvil (alPresencia), no con cualquiera
    p.permisos = {
      permite: permite,
      alPresencia: alPresencia,
      estado: resumen,
      darCorona: darCorona,
      quitarCorona: () => quitarCorona(true),
      panico: panico,
      echar: echar,
      darMicro: darMicro,
      quitarMicro: () => quitarMicro(),
      apodoDe: (id) => apodos.get(id) || null, // quién hizo qué (mando-registro.js)
      alCambiar: (avisar) => alCambiar.add(avisar),
      controles: controles,
      categorias: CATEGORIAS.slice(),
    };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
