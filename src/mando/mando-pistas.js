/**
 * MANDO MÓVIL — PISTAS: LA CARPETA DE GRABACIONES (2026-10-01)
 * ==============================================================
 * Las voces de mando-voz.js son golpes de hasta 6 s que viven en memoria. Esto es otra cosa: una
 * BIBLIOTECA de grabaciones todo lo largas que se quiera, guardadas en el ordenador como archivos,
 * que el móvil lista y lanza cuando quiere.
 *
 * DE DÓNDE VIENEN LAS PISTAS
 *   · del MÓVIL: graba comprimido (Opus o AAC, lo que dé su navegador) y manda el archivo tal
 *     cual en trozos de base64 por el relé (`pista`). Un minuto son ~350 KB: unos 40 mensajes.
 *   · de RAVERO: el botón «Grabar con el micro» del panel del mando, y «guardar el momento»
 *     (mando-momento.js), que además de descargarse se deja aquí.
 *   · de TI: cualquier audio que copies a la carpeta desde el ordenador.
 *
 * DÓNDE SE GUARDAN. En una carpeta DE VERDAD si el navegador deja elegirla (Chrome y Edge: botón
 * «Elegir carpeta», una vez; se recuerda). Si no, o hasta que se elija, en una carpeta interna
 * del navegador (privada de esta página: no se ve en el explorador de archivos, pero no se pierde
 * al recargar). Las dos se manejan igual.
 *
 * CÓMO SUENAN. Al lanzarla se lee el archivo, se descifra y sale por la cadena de pads del mando
 * (compresor → máster), seca, encima de la canción. Con la canción sonando arranca en el
 * siguiente 1 del compás. Puede ir en bucle. Las últimas descifradas se guardan en memoria.
 *
 * CON EFECTOS, SI SE PIDE (01-10). Una pista puede ser una voz, pero también música o un
 * ambiente: por eso sale seca salvo que el móvil diga otra cosa al lanzarla:
 *   · `efectos`: entra por el eco y la sala del género (como los pads de voz) y la música se
 *     aparta mientras suena;
 *   · `modo`: «grave» o «aguda» (una quinta, como un vinilo a otra velocidad), «reves», o
 *     «robot» (el vocoder de mando-voz-formas.js), que aquí SIGUE el acorde mientras dura.
 * PADS CON GRABACIONES (01-10): el móvil puede tocar una grabación como un pad (`pad: true`): cae
 * en la siguiente semicorchea en vez de esperar al compás, vuelve a empezar si se toca otra vez, y
 * no se contesta con la lista (un pad se toca muchas veces). `precarga` la deja descifrada al
 * asignarla a un pad, para que el primer toque no espere. Las descifradas se guardan por
 * DURACIÓN (MUESTRAS_EN_MEMORIA), no por número: caben muchos golpes cortos y pocas pistas largas.
 * El «a compás» de los pads no está: una pista de minutos no cabe en un compás. El afinado sí
 * (02-10): `afinar` («suave» o «tope») la afina NOTA A NOTA a la escala que suena (mando-afinado.js).
 *
 * Todo lo que llega se desconfía: id corto, partes acotadas, base64 de verdad, nombre sin rutas.
 * Desde el móvil no se puede borrar nada: los archivos se ordenan desde el ordenador.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; encendido, no toca el disco hasta que llega una pista o se pide la lista.
 */
(function () {
  'use strict';

  const CARPETA_INTERNA = 'grabaciones-del-mando';
  const BASE_DE_DATOS = 'ravero-mando';
  const ALMACEN = 'ajustes';
  const CLAVE_DE_LA_CARPETA = 'carpeta-de-pistas';
  const EXTENSIONES_DE_AUDIO = ['webm', 'ogg', 'opus', 'm4a', 'mp4', 'aac', 'mp3', 'wav', 'flac'];
  const EXTENSION_DEL_TIPO = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/mpeg': 'mp3' };
  const PARTES_MAXIMAS = 1500;              // ×12 000 caracteres ≈ 13 MB: media hora larga a 48 kbps
  const CARACTERES_MAXIMOS_POR_PARTE = 16000;
  const LARGO_MAXIMO_DEL_NOMBRE = 60;
  const LARGO_MAXIMO_EN_LA_LISTA = 120;     // lo que el móvil acepta; 80 nombres así caben en los 16 KB del relé
  const MEGAS_POR_SESION = 300;             // lo que el mando puede dejar en la carpeta de una sentada (un invitado no la llena)
  const PISTAS_A_MEDIAS = 3;
  const SUBIDAS_RECORDADAS = 20;
  const TROZOS_POR_RESPIRO = 150;           // ~1,3 MB descifrados entre respiro y respiro (pocos: con la pestaña oculta cada respiro es 1 s)
  const MUESTRAS_POR_TANDA = 2000000;       // al dar la vuelta a una pista: unos milisegundos por tanda
  const PISTAS_EN_LA_LISTA = 80;            // la lista cabe en un mensaje del relé (16 KB)
  const MUESTRAS_EN_MEMORIA = 48000 * 2 * 60 * 8; // ~8 min de estéreo descifrado (~185 MB en Float32, contando las del revés): muchos golpes cortos o pocas pistas largas
  const SUBIDA_ABANDONADA_MS = 2 * 60 * 1000; // una subida a medias sin trozos nuevos en 2 min no va a terminar: se tira
  const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
  const CORTE_AL_PARAR_S = 0.03;
  // EL VOLUMEN (01-10, «se escuchan muy altas»): las pistas salían a 0,8 fijo hacia el compresor de
  // la cadena de pads (que además sube ×2,2), sin que nadie pudiera bajarlas. Ahora el móvil tiene
  // un regulador (`volumen`, de 0 a 1) que vale para las que suenan y para las siguientes. La
  // curva es cuadrática: la mitad del recorrido es ~−10 dB respecto al tope, donde nace.
  const NIVEL_MAXIMO = 1.2;
  const VOLUMEN_INICIAL = 0.5;
  const CAMBIO_DE_VOLUMEN_S = 0.04;
  const SEMITONOS_DEL_MODO = { grave: -7, aguda: 7 };
  const COLA_DEL_ROBOT_S = 0.3;
  const SEGUNDOS_DE_UN_BUCLE_SIN_FIN = 3600; // lo que se le dice a quien necesita un final (el aparte, el robot)

  let volumen = VOLUMEN_INICIAL; // el regulador del móvil, de 0 a 1
  let carpeta = null;            // FileSystemDirectoryHandle: la elegida o la interna
  let carpetaElegida = null;     // la de verdad, si hay permiso; su nombre se le dice al móvil
  let carpetaPorReabrir = null;  // elegida otro día: el navegador pide un clic para volver a dejar entrar
  const pendientes = new Map();  // id → { partes, trozos, llegadas, nombre, tipo }
  let bytesRecibidos = 0;        // lo que el mando ha dejado en la carpeta en esta sesión
  const guardadas = new Map();   // id de subida → archivo con el que se guardó (las últimas: un reenvío no la duplica)
  const descifradas = new Map(); // archivo → { buffer, modificado } (en orden de uso)
  const sonando = new Map();     // archivo → { fuente, ganancia, ctx, robot, conEfectos, hasta… }
  const turnos = new Map();      // archivo → número del último «lanza» o «para» (lo que carga y ya no es vigente no arranca)
  const alCambiarLaCarpeta = new Set();

  function puente() {
    return window.MandoMovil || null;
  }

  function enviar(mensaje) {
    const p = puente();
    if (p && typeof p.enviar === 'function') p.enviar(Object.assign({ v: 1 }, mensaje));
  }

  // --- LA CARPETA ---------------------------------------------------------------------
  /** Lo poco que se recuerda entre sesiones (el permiso de la carpeta elegida) va a IndexedDB: un handle no cabe en localStorage. */
  function ajuste(modo, valor) {
    return new Promise((resolver) => {
      if (typeof indexedDB === 'undefined') {
        resolver(null);
        return;
      }
      const apertura = indexedDB.open(BASE_DE_DATOS, 1);
      apertura.onupgradeneeded = () => apertura.result.createObjectStore(ALMACEN);
      apertura.onerror = () => resolver(null);
      apertura.onsuccess = () => {
        const almacen = apertura.result.transaction(ALMACEN, modo).objectStore(ALMACEN);
        const pedido = modo === 'readwrite' ? almacen.put(valor, CLAVE_DE_LA_CARPETA) : almacen.get(CLAVE_DE_LA_CARPETA);
        pedido.onsuccess = () => resolver(modo === 'readwrite' ? valor : pedido.result || null);
        pedido.onerror = () => resolver(null);
      };
    });
  }

  /** La carpeta donde viven las pistas: la elegida si hay permiso; si no, la interna. Null si el navegador no tiene ninguna. */
  async function abrirCarpeta() {
    if (carpeta) return carpeta;
    try {
      const recordada = await ajuste('readonly');
      if (recordada && typeof recordada.queryPermission === 'function') {
        if ((await recordada.queryPermission({ mode: 'readwrite' })) === 'granted') carpetaElegida = recordada;
        else carpetaPorReabrir = recordada;
      }
      if (carpetaElegida) {
        carpeta = carpetaElegida;
        await mudarLoInterno(carpetaElegida); // lo que se guardó en la interna otra sesión, esperando el clic que no llegó
      } else if (navigator.storage && typeof navigator.storage.getDirectory === 'function') {
        carpeta = await (await navigator.storage.getDirectory()).getDirectoryHandle(CARPETA_INTERNA, { create: true });
      }
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'abrir la carpeta de pistas del mando');
    }
    return carpeta;
  }

  /**
   * Lo que se guardó en la carpeta interna mientras la de verdad esperaba su clic (o antes de
   * elegirla) se MUDA a ella: sin esto esas grabaciones seguían existiendo, pero dejaban de salir
   * en la lista y no había manera de volver a verlas.
   */
  async function mudarLoInterno(nueva) {
    try {
      if (!navigator.storage || typeof navigator.storage.getDirectory !== 'function') return;
      const interna = await (await navigator.storage.getDirectory()).getDirectoryHandle(CARPETA_INTERNA, { create: true });
      const porMudar = [];
      for await (const [archivo, entrada] of interna.entries()) if (entrada.kind === 'file' && esAudio(archivo)) porMudar.push(archivo);
      for (const archivo of porMudar) {
        const punto = archivo.lastIndexOf('.');
        const contenido = await (await interna.getFileHandle(archivo)).getFile();
        const destino = await nombreLibre(archivo.slice(0, punto), archivo.slice(punto + 1));
        const escritor = await (await nueva.getFileHandle(destino, { create: true })).createWritable();
        await escritor.write(contenido);
        await escritor.close();
        await interna.removeEntry(archivo);
      }
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'mudar las grabaciones a la carpeta elegida');
    }
  }

  async function usarCarpeta(nueva, elegida) {
    carpeta = nueva;
    carpetaElegida = elegida ? nueva : null;
    carpetaPorReabrir = null;
    descifradas.clear();
    if (elegida) await mudarLoInterno(nueva);
    for (const avisar of alCambiarLaCarpeta) avisar();
    return enviarLista();
  }

  /** ¿Este navegador deja elegir una carpeta de verdad? (Chrome y Edge sí; Firefox y Safari, no.) */
  function puedeElegirCarpeta() {
    return 'showDirectoryPicker' in window;
  }

  /** Clic en «Elegir carpeta» (o «Volver a abrir»): el navegador solo deja con un gesto del usuario. */
  async function elegirCarpeta() {
    try {
      if (carpetaPorReabrir && (await carpetaPorReabrir.requestPermission({ mode: 'readwrite' })) === 'granted') {
        await usarCarpeta(carpetaPorReabrir, true);
        return true;
      }
      if (!puedeElegirCarpeta()) return false;
      const nueva = await window.showDirectoryPicker({ id: 'ravero-pistas', mode: 'readwrite' });
      await ajuste('readwrite', nueva);
      await usarCarpeta(nueva, true);
      return true;
    } catch (e) {
      if (!e || e.name !== 'AbortError') window.RedDeFallos?.avisar(e, 'elegir la carpeta de pistas del mando'); // cancelar no es un fallo
      return false;
    }
  }

  function esAudio(archivo) {
    const punto = archivo.lastIndexOf('.');
    return punto > 0 && EXTENSIONES_DE_AUDIO.indexOf(archivo.slice(punto + 1).toLowerCase()) >= 0;
  }

  /** Los archivos de audio de la carpeta, por orden alfabético. */
  async function listar() {
    const donde = await abrirCarpeta();
    const archivos = [];
    if (!donde) return archivos;
    try {
      for await (const [archivo, entrada] of donde.entries()) {
        if (entrada.kind === 'file' && esAudio(archivo)) archivos.push(archivo);
      }
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'leer la carpeta de pistas del mando');
    }
    return archivos.sort((a, b) => a.localeCompare(b)).slice(0, PISTAS_EN_LA_LISTA);
  }

  async function enviarLista() {
    const archivos = await listar();
    enviar({
      tipo: 'pistas',
      // De la que suena se dice también CON QUÉ suena: así el móvil que no la lanzó (u otro móvil)
      // no le apaga los efectos al tocarle el bucle. Los nombres larguísimos se dejan fuera: con
      // ellos la lista no cabía en un mensaje del relé y el móvil se quedaba sin lista.
      pistas: archivos.filter((archivo) => archivo.length <= LARGO_MAXIMO_EN_LA_LISTA).map((archivo) => {
        const pista = sonando.get(archivo);
        const entrada = pista ? { nombre: archivo, sonando: true, bucle: pista.fuente.loop === true, efectos: pista.conEfectos === true } : { nombre: archivo, sonando: false };
        const recorte = puente() && puente().recortes ? puente().recortes.de(archivo) : null;   // ✂️ (09-11, mando-pistas-recorte.js)
        if (recorte) entrada.recorte = recorte;
        return entrada;
      }),
      carpeta: carpetaElegida ? carpetaElegida.name : null,
      volumen: volumen,
      guarda: Boolean(carpeta),
    });
  }

  /** Un nombre de archivo sin rutas ni caracteres raros, que no pise a otro de la carpeta. */
  async function nombreLibre(pedido, extension) {
    const limpio = String(pedido || '').replace(/[^\p{L}\p{N} _.-]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, LARGO_MAXIMO_DEL_NOMBRE) || 'pista';
    // Se pregunta a la CARPETA, archivo por archivo (revisión del 01-10): antes se miraba la lista,
    // que solo trae los primeros PISTAS_EN_LA_LISTA, y en una carpeta grande una pista nueva podía
    // pisar un archivo que quedaba fuera de ella.
    const donde = await abrirCarpeta();
    const existe = async (archivo) => {
      try {
        await donde.getFileHandle(archivo);
        return true;
      } catch (e) {
        return false; // NotFoundError: libre
      }
    };
    let archivo = limpio + '.' + extension;
    for (let copia = 2; copia < 1000 && (await existe(archivo)); copia += 1) archivo = limpio + ' ' + copia + '.' + extension;
    return archivo;
  }

  // De una en una: dos subidas con el mismo nombre a la vez veían las dos «libre» ese nombre y una pisaba a la otra.
  let colaDeGuardado = Promise.resolve();
  function guardarArchivo(nombrePedido, extension, contenido) {
    const turno = colaDeGuardado.then(() => guardarDeVerdad(nombrePedido, extension, contenido));
    colaDeGuardado = turno.catch(() => null);
    return turno;
  }

  /** Guarda `contenido` (bytes o Blob) en la carpeta; devuelve el nombre del archivo o null. */
  async function guardarDeVerdad(nombrePedido, extension, contenido) {
    const donde = await abrirCarpeta();
    if (!donde) return null;
    try {
      const archivo = await nombreLibre(nombrePedido, extension);
      const escritor = await (await donde.getFileHandle(archivo, { create: true })).createWritable();
      await escritor.write(contenido);
      await escritor.close();
      await enviarLista();
      return archivo;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'guardar una pista del mando');
      return null;
    }
  }

  // --- LO QUE LLEGA DEL MÓVIL ---------------------------------------------------------
  function contestar(id, archivo) {
    enviar({ tipo: 'pista-lista', id: id, ok: Boolean(archivo), nombre: archivo || null });
  }

  /** Suelta el hilo principal un momento: el audio y los pads pasan entre tanda y tanda de trabajo. */
  function respiro() {
    return new Promise((resolver) => setTimeout(resolver, 0));
  }

  async function juntar(id, grabacion) {
    try {
      // Trozo a trozo y soltando el hilo cada pocos (revisión del 01-10): descifrar de una vez los
      // 13 MB de una pista larga paraba el hilo principal justo al llegar el último trozo. Cada
      // trozo se descifra solo si acaba en frontera de base64 (los del mando lo hacen: 12 000
      // caracteres); si alguno no, se juntan todos como antes.
      const sueltos = grabacion.trozos.slice(0, -1).every((trozo) => trozo.length % 4 === 0);
      const textos = sueltos ? grabacion.trozos : [grabacion.trozos.join('')];
      const partes = [];
      let total = 0;
      for (let indice = 0; indice < textos.length; indice += 1) {
        const binario = atob(textos[indice]);
        const parte = new Uint8Array(binario.length);
        for (let i = 0; i < binario.length; i += 1) parte[i] = binario.charCodeAt(i);
        partes.push(parte);
        total += parte.length;
        if (indice % TROZOS_POR_RESPIRO === TROZOS_POR_RESPIRO - 1) await respiro();
      }
      const bytes = new Uint8Array(total);
      let desde = 0;
      for (const parte of partes) {
        bytes.set(parte, desde);
        desde += parte.length;
      }
      const cabe = bytesRecibidos + bytes.length <= MEGAS_POR_SESION * 1048576;
      const archivo = cabe ? await guardarArchivo(grabacion.nombre, EXTENSION_DEL_TIPO[grabacion.tipo] || 'webm', bytes) : null;
      if (archivo) {
        bytesRecibidos += bytes.length;
        guardadas.set(id, archivo);
        while (guardadas.size > SUBIDAS_RECORDADAS) guardadas.delete(guardadas.keys().next().value);
      }
      contestar(id, archivo);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'montar una pista del mando');
      contestar(id, null);
    }
  }

  /** Un trozo de una pista (`pista`): se juntan por `id` y, completa, se guarda. */
  function recibirTrozo(dato) {
    const id = typeof dato.id === 'string' && dato.id.length <= 40 ? dato.id : null;
    const partes = Number(dato.partes);
    const parte = Number(dato.parte);
    const datos = typeof dato.datos === 'string' ? dato.datos : null;
    if (!id || !Number.isInteger(partes) || partes < 1 || partes > PARTES_MAXIMAS) return;
    if (!Number.isInteger(parte) || parte < 0 || parte >= partes) return;
    if (!datos || datos.length > CARACTERES_MAXIMOS_POR_PARTE || !BASE64.test(datos)) return;
    // Un REENVÍO de una pista que ya se guardó (el móvil no vio la confirmación): se contesta con
    // el archivo que ya hay, sin guardarla otra vez. Antes, reenviar duplicaba el archivo.
    if (guardadas.has(id)) {
      if (parte === partes - 1) contestar(id, guardadas.get(id));
      return;
    }
    tirarSubidasAbandonadas();
    let grabacion = pendientes.get(id);
    if (!grabacion) {
      // Varios móviles pueden subir a la vez: como mucho PISTAS_A_MEDIAS, y la más vieja se cae.
      while (pendientes.size >= PISTAS_A_MEDIAS) pendientes.delete(pendientes.keys().next().value);
      const tipo = String(dato.mime || '').split(';')[0].trim().toLowerCase();
      grabacion = { partes: partes, trozos: new Array(partes), llegadas: 0, nombre: dato.nombre, tipo: tipo };
      pendientes.set(id, grabacion);
    }
    if (grabacion.partes !== partes || grabacion.trozos[parte] !== undefined) return;
    grabacion.trozos[parte] = datos;
    grabacion.llegadas += 1;
    grabacion.ultimoTrozo = Date.now();
    if (grabacion.llegadas === partes) {
      pendientes.delete(id);
      return juntar(id, grabacion);
    }
  }

  /** Las subidas a medias de un móvil que se fue (sin cobertura a mitad): decenas de MB cada una. */
  function tirarSubidasAbandonadas() {
    for (const [id, grabacion] of pendientes) if (Date.now() - (grabacion.ultimoTrozo || 0) > SUBIDA_ABANDONADA_MS) pendientes.delete(id);
  }

  // --- LANZAR -------------------------------------------------------------------------
  // Lo que se está descifrando ahora mismo: dos «lanza» seguidos de la misma pista (o el plato y un
  // lanzamiento) comparten la cuenta en vez de descifrarla dos veces (~100 MB cada una).
  const descifrando = new Map(); // archivo → promesa
  function descifrar(ctx, archivo) {
    const enMarcha = descifrando.get(archivo);
    if (enMarcha && enMarcha.ctx === ctx) return enMarcha.promesa;
    const promesa = descifrarDeVerdad(ctx, archivo).finally(() => {
      if (descifrando.get(archivo) && descifrando.get(archivo).promesa === promesa) descifrando.delete(archivo);
    });
    descifrando.set(archivo, { ctx: ctx, promesa: promesa });
    return promesa;
  }

  // Lo que el mando retiene descifrado (hasta MUESTRAS_EN_MEMORIA): la caja negra lo apunta junto a las demás cachés.
  window.CajaNegraDelMotor?.registrarMedidor('pistasDelMando', () => {
    let megas = 0;
    for (const guardada of descifradas.values()) megas += window.CajaNegraDelMotor.megasDeBuffer(guardada.buffer) * (guardada.reves ? 2 : 1);
    return megas;
  });

  /** La pista descifrada (de memoria si no ha cambiado en el disco). */
  async function descifrarDeVerdad(ctx, archivo) {
    const donde = await abrirCarpeta();
    const fichero = await (await donde.getFileHandle(archivo)).getFile();
    const guardada = descifradas.get(archivo);
    if (guardada && guardada.modificado === fichero.lastModified && guardada.ctx === ctx) {
      descifradas.delete(archivo); // vuelve al final: la más usada es la última en irse
      descifradas.set(archivo, guardada);
      return guardada.buffer;
    }
    const buffer = await ctx.decodeAudioData(await fichero.arrayBuffer());
    descifradas.set(archivo, { buffer: buffer, modificado: fichero.lastModified, ctx: ctx });
    // Se tira la más vieja mientras se pase de MUESTRAS_EN_MEMORIA (la recién descifrada se queda siempre).
    const muestrasDe = (guardada) => guardada.buffer.length * guardada.buffer.numberOfChannels * (guardada.reves ? 2 : 1); // la del revés ocupa otro tanto
    let total = 0;
    for (const guardada of descifradas.values()) total += muestrasDe(guardada);
    while (total > MUESTRAS_EN_MEMORIA && descifradas.size > 1) {
      const vieja = descifradas.keys().next().value;
      total -= muestrasDe(descifradas.get(vieja));
      descifradas.delete(vieja);
    }
    return buffer;
  }

  /**
   * El principio de una pista para el disco del plato (mando-plato.js): sus primeros `segundos`,
   * en un canal, a la frecuencia de `ctx`. Si aún no está descifrada devuelve null, la descifra
   * y llama a `alTenerla` (una vez): el plato vuelve entonces a pedirla.
   */
  const descifrandoParaElPlato = new Set();
  function paraElPlato(ctx, archivo, segundos, alTenerla, alFallar) {
    if (typeof archivo !== 'string' || !esAudio(archivo) || archivo.indexOf('/') >= 0) return null;
    const guardada = descifradas.get(archivo);
    if (guardada && guardada.ctx === ctx) {
      const buffer = guardada.buffer;
      const largo = Math.min(buffer.length, Math.round(segundos * buffer.sampleRate));
      const sonido = new Float32Array(largo);
      for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
        const datos = buffer.getChannelData(canal);
        for (let i = 0; i < largo; i += 1) sonido[i] += datos[i] / buffer.numberOfChannels;
      }
      return sonido;
    }
    if (descifrandoParaElPlato.has(archivo)) return null; // ya está en ello
    descifrandoParaElPlato.add(archivo);
    descifrar(ctx, archivo)
      .then(() => {
        descifrandoParaElPlato.delete(archivo);
        alTenerla();
      })
      .catch((e) => {
        descifrandoParaElPlato.delete(archivo);
        window.RedDeFallos?.avisar(e, 'descifrar una pista para el plato del mando');
        if (typeof alFallar === 'function') alFallar(); // sin esto el móvil se quedaba en «cargando» para siempre
      });
    return null;
  }

  /** El siguiente 1 del compás (reloj de audio) si la canción suena; si no, ya. */
  /** La siguiente semicorchea (reloj de audio) si la canción suena; si no, ya. Para las grabaciones tocadas como pad. */
  function siguientePaso(ctx) {
    const ya = ctx.currentTime + 0.03;
    const estado = typeof state !== 'undefined' && state ? state : null;
    const paso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0;
    const proximoPaso = estado ? Number(estado.nextNoteTime) : NaN;
    if (!estado || estado.playing === false || !(paso > 0) || !Number.isFinite(proximoPaso)) return ya;
    let punto = proximoPaso - Math.floor((proximoPaso - ya) / paso) * paso; // hacia atrás desde el ancla, el primero que aún se puede tocar
    while (punto < ya) punto += paso;
    return punto;
  }

  function siguienteUno(ctx) {
    const ya = ctx.currentTime + 0.05;
    const estado = typeof state !== 'undefined' && state ? state : null;
    const paso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0;
    const proximoPaso = estado ? Number(estado.nextNoteTime) : NaN;
    if (!estado || estado.playing === false || !(paso > 0) || !Number.isFinite(proximoPaso)) return ya;
    const pasosPorCompas = Number(window.timeSignatureSystem?.stepsPerBar) || 16;
    const enElCompas = (((Math.round(Number(estado.step) || 0) % pasosPorCompas) + pasosPorCompas) % pasosPorCompas);
    let uno = proximoPaso - enElCompas * paso;
    while (uno < ya) uno += pasosPorCompas * paso;
    return uno;
  }

  /** La música se aparta mientras suene alguna pista con efectos; al callar la última, vuelve. */
  function apartarPorLasPistas(ctx, desde) {
    const voz = puente() && puente().voz;
    if (!voz || typeof voz.apartarLaMusica !== 'function') return;
    let hasta = desde;
    for (const pista of sonando.values()) if (pista.conEfectos) hasta = Math.max(hasta, pista.hasta);
    voz.apartarLaMusica(Math.max(desde, ctx.currentTime), hasta, 'pista');
  }

  function parar(archivo, cuando) {
    // Lo que aún se está cargando para sonar, tampoco arranca.
    for (const pendiente of archivo ? [archivo] : Array.from(turnos.keys())) {
      if (turnos.has(pendiente)) turnos.set(pendiente, turnos.get(pendiente) + 1); // un nombre cualquiera no apunta nada
    }
    const nombres = archivo ? [archivo] : Array.from(sonando.keys());
    for (const nombre of nombres) {
      const pista = sonando.get(nombre);
      if (!pista) continue;
      sonando.delete(nombre);
      try {
        const desde = Math.max(cuando || 0, pista.ctx.currentTime);
        pista.ganancia.gain.setTargetAtTime(0, desde, CORTE_AL_PARAR_S / 3);
        pista.fuente.stop(desde + CORTE_AL_PARAR_S * 2);
        if (pista.robot) pista.robot.parar(desde + CORTE_AL_PARAR_S * 2);
        if (pista.conEfectos) apartarPorLasPistas(pista.ctx, desde);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'parar una pista del mando');
      }
    }
  }

  /** La pista del revés (todos sus canales); se guarda junto a la descifrada. */
  async function delReves(ctx, archivo, buffer) {
    const guardada = descifradas.get(archivo);
    if (guardada && guardada.reves && guardada.revesDe === buffer) return guardada.reves;   // otro recorte, otro revés
    const reves = ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
      const original = buffer.getChannelData(canal);
      const destino = reves.getChannelData(canal);
      // Por tandas (revisión del 01-10): una pista de minutos son decenas de millones de muestras,
      // y de una vez se notaba como un tirón al lanzarla.
      for (let desde = 0; desde < original.length; desde += MUESTRAS_POR_TANDA) {
        const hasta = Math.min(original.length, desde + MUESTRAS_POR_TANDA);
        for (let i = desde; i < hasta; i += 1) destino[i] = original[original.length - 1 - i];
        if (hasta < original.length) await respiro();
      }
    }
    if (guardada) { guardada.reves = reves; guardada.revesDe = buffer; }
    return reves;
  }

  // Los robots que suenan siguen el acorde: una pista dura minutos y la canción cambia debajo.
  let siguiendoElAcorde = false;
  function seguirElAcorde() {
    const p = puente();
    const robots = Array.from(sonando.values()).filter((pista) => pista.robot);
    if (!robots.length || !p || !p.voz || typeof p.alSiguientePaso !== 'function') {
      siguiendoElAcorde = false;
      return;
    }
    siguiendoElAcorde = true;
    p.alSiguientePaso(seguirElAcorde);
    const notas = p.voz.notasDelRobot();
    const acorde = notas.join();
    for (const pista of robots) {
      if (pista.acorde === acorde) continue;
      pista.acorde = acorde;
      pista.robot.afinar(notas, pista.ctx.currentTime + 0.02);
    }
  }

  async function lanzar(archivo, opciones) {
    const enBucle = opciones.bucle === true;
    const conEfectos = opciones.efectos === true;
    const modo = typeof opciones.modo === 'string' ? opciones.modo : 'entera';
    const ctx = window.audioCtx;
    const p = puente();
    if (!ctx || typeof archivo !== 'string' || !esAudio(archivo) || archivo.indexOf('/') >= 0) return false;
    // Cada lanzamiento lleva su número: si mientras se descifra llega un «para» (o otro «lanza»),
    // este ya no es el vigente y no arranca (antes sonaba igual en el siguiente compás).
    const turno = (turnos.get(archivo) || 0) + 1;
    turnos.set(archivo, turno);
    try {
      // ✂️ Solo el tramo recortado desde el móvil (09-11, mando-pistas-recorte.js): todo lo de abajo lo ve como la pista entera.
      const descifrada = p && p.recortes ? p.recortes.recortar(ctx, archivo, await descifrar(ctx, archivo)) : await descifrar(ctx, archivo);
      if (turnos.get(archivo) !== turno) return true; // pedido retirado mientras cargaba: no es un fallo
      let buffer = modo === 'reves' ? await delReves(ctx, archivo, descifrada) : descifrada;
      // Una voz, afinada nota a nota a la escala que suena (02-10, mando-afinado.js); el robot ya va al acorde.
      if (opciones.afinar && modo !== 'robot' && p && p.afinado) buffer = await p.afinado.afinada(ctx, archivo + '|' + modo + '|' + descifrada.length, buffer, opciones.afinar, SEMITONOS_DEL_MODO[modo] || 0);
      if (turnos.get(archivo) !== turno) return true; // un «para» mientras se le daba la vuelta (o se afinaba)
      // TOCAR ENCIMA (08-10, tocar-encima.js): la banda sigue tempo y tono de la grabación, y su primer 1 cae en
      // el 1 de la banda. Se mide ANTES de calcular el 1 de la banda: imponer el tempo lo mueve.
      const tocarEncima = window.TocarEncima;
      const quiereSeguir = opciones.pad !== true && tocarEncima && typeof tocarEncima.seguirGrabacion === 'function'
        && (opciones.seguir === true || (opciones.seguir !== false && tocarEncima.sigueLasGrabaciones()));
      // Cada lanzamiento lleva su FICHA: el final de uno anterior de la misma grabación (al relanzarla) no suelta a la banda.
      const ficha = {};
      const seguida = quiereSeguir
        ? await tocarEncima.seguirGrabacion(buffer, archivo, { tasa: Math.pow(2, (SEMITONOS_DEL_MODO[modo] || 0) / 12), sinTono: Boolean(opciones.afinar) || modo === 'robot', ficha })
        : null;
      if (turnos.get(archivo) !== turno) { if (seguida) tocarEncima.alAcabarLaGrabacion(archivo, ficha); return true; } // un «para» mientras se medía
      let cuando = opciones.pad === true ? siguientePaso(ctx) : siguienteUno(ctx);
      let inicioDeLaGrabacion = cuando;
      if (seguida && Number.isFinite(seguida.unoSegundos)) {
        // La grabación arranca ANTES del 1 de la banda lo que tarda en llegar a su primer 1; si eso ya pasó, un compás más tarde.
        const segundosPorCompas = (Number(window.timeSignatureSystem?.stepsPerBar) || 16) * Number(window.stepDuration());
        inicioDeLaGrabacion = cuando - seguida.unoSegundos;
        while (inicioDeLaGrabacion < ctx.currentTime + 0.05 && segundosPorCompas > 0) { cuando += segundosPorCompas; inicioDeLaGrabacion += segundosPorCompas; }
        // Su primer 1 cae en `cuando`, un 1 de la banda: desde ahí, sus acordes compás a compás (tocar-encima.js).
        if (typeof tocarEncima.anclarGrabacion === 'function') tocarEncima.anclarGrabacion(archivo, cuando);
      }
      const voz = p && p.voz && typeof p.voz.entradaDeLosPads === 'function' ? p.voz : null;
      // Con efectos, por el eco y la sala del género; sin ellos, seca al compresor de la cadena de pads.
      const salida = (voz ? voz.entradaDeLosPads(inicioDeLaGrabacion, !conEfectos, true) : null) || window.masterBus;
      if (!salida) return false;
      parar(archivo, inicioDeLaGrabacion); // la misma pista no se monta sobre sí misma: vuelve a empezar
      const tasa = Math.pow(2, (SEMITONOS_DEL_MODO[modo] || 0) / 12);
      const hasta = inicioDeLaGrabacion + (enBucle ? SEGUNDOS_DE_UN_BUCLE_SIN_FIN : buffer.duration / tasa);
      const formas = p && p.vozFormas;
      const robot = modo === 'robot' && voz && formas ? formas.montarRobot(ctx, salida, voz.notasDelRobot(), inicioDeLaGrabacion, hasta) : null;
      const fuente = ctx.createBufferSource();
      fuente.buffer = buffer;
      fuente.loop = enBucle;
      // EN BUCLE Y SEGUIDA, VUELTAS DE COMPASES ENTEROS (10-09, revisión): la vuelta duraba lo que la grabación, que no es
      // un número de compases, y su 1 se iba separando del de la banda en cada vuelta. Ahora, tras la primera pasada
      // (con lo que haya antes de su primer 1), da vueltas desde su 1 durante los compases enteros que caben.
      if (enBucle && seguida && seguida.compasEnElBuffer > 0 && Number.isFinite(seguida.unoEnElBuffer)) {
        const compasesQueCaben = Math.floor((buffer.duration - seguida.unoEnElBuffer) / seguida.compasEnElBuffer);
        if (compasesQueCaben >= 1) {
          fuente.loopStart = seguida.unoEnElBuffer;
          fuente.loopEnd = seguida.unoEnElBuffer + compasesQueCaben * seguida.compasEnElBuffer;
        }
      }
      fuente.playbackRate.value = tasa;
      const ganancia = ctx.createGain();
      ganancia.gain.setValueAtTime(0, inicioDeLaGrabacion); // entra en 4 ms (02-10): sin clic en el borde
      ganancia.gain.linearRampToValueAtTime(nivelDelVolumen(), inicioDeLaGrabacion + 0.004);
      fuente.connect(ganancia);
      ganancia.connect(robot ? robot.entrada : salida);
      const pista = { fuente: fuente, ganancia: ganancia, ctx: ctx, robot: robot, conEfectos: conEfectos, hasta: hasta, empezo: inicioDeLaGrabacion, tasa: tasa, acorde: null };
      fuente.onended = () => {
        try {
          fuente.disconnect();
          ganancia.disconnect();
        } catch (e) {
          window.RedDeFallos?.avisar(e, 'soltar una pista del mando');
        }
        if (seguida) tocarEncima.alAcabarLaGrabacion(archivo, ficha);
        if (sonando.get(archivo) === pista) {
          sonando.delete(archivo);
          if (robot) robot.parar(ctx.currentTime);
          if (pista.conEfectos) apartarPorLasPistas(ctx, ctx.currentTime); // la música vuelve al acabar ELLA, diga lo que diga la cuenta
          enviarLista();
        }
      };
      sonando.set(archivo, pista);
      fuente.start(inicioDeLaGrabacion);
      if (enBucle) fuente.stop(hasta); // el bucle «sin fin» acaba con su robot y su aparte, no sigue mudo
      if (conEfectos) apartarPorLasPistas(ctx, inicioDeLaGrabacion);
      if (robot && !siguiendoElAcorde) seguirElAcorde();
      return true;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'lanzar una pista del mando');
      return false;
    }
  }

  function nivelDelVolumen() {
    return NIVEL_MAXIMO * volumen * volumen;
  }

  /** El regulador del móvil: vale para las pistas que suenan y para las que se lancen después. */
  function ponerVolumen(valor) {
    const pedido = Number(valor);
    if (!Number.isFinite(pedido)) return;
    volumen = Math.max(0, Math.min(1, pedido));
    for (const pista of sonando.values()) {
      try {
        pista.ganancia.gain.setTargetAtTime(nivelDelVolumen(), pista.ctx.currentTime, CAMBIO_DE_VOLUMEN_S);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'cambiar el volumen de una pista del mando');
      }
    }
  }

  /**
   * Cambia el bucle y los efectos de una pista QUE YA SUENA (01-10: los botones del móvil solo
   * valían para el siguiente lanzamiento, y tocados con la pista sonando «no funcionaban»).
   * Un robot ya montado no cambia de camino: sus efectos se quedan como se lanzó.
   */
  function ajustar(archivo, dato) {
    const pista = sonando.get(archivo);
    if (!pista) return;
    const ahora = pista.ctx.currentTime;
    const enBucle = dato.bucle === true;
    try {
      pista.fuente.loop = enBucle;
      // Sin bucle acaba al final de la pasada EN CURSO, no una duración entera después (revisión del
      // 01-10: con eso la música seguía apartada minutos después de callarse la pista).
      const pasada = pista.fuente.buffer.duration / pista.tasa;
      const sonado = Math.max(0, ahora - pista.empezo);
      const desde = Math.max(ahora, pista.empezo); // aún no ha arrancado (espera al 1 del compás): cuenta desde que arranque
      pista.hasta = desde + (enBucle ? SEGUNDOS_DE_UN_BUCLE_SIN_FIN : pasada - (sonado % pasada));
      // El robot vive lo que la pista: sin esto, al ponerla en bucle sus sierras paraban al final
      // de la primera pasada y la pista seguía «sonando» muda para siempre.
      if (pista.robot) pista.robot.parar(pista.hasta + COLA_DEL_ROBOT_S);
      if (enBucle) pista.fuente.stop(pista.hasta);
      const conEfectos = dato.efectos === true;
      const voz = puente() && puente().voz;
      if (conEfectos !== pista.conEfectos && !pista.robot && voz && typeof voz.entradaDeLosPads === 'function') {
        const salida = voz.entradaDeLosPads(ahora, !conEfectos, true);
        if (salida) {
          pista.ganancia.disconnect();
          pista.ganancia.connect(salida);
          pista.conEfectos = conEfectos;
        }
      }
      apartarPorLasPistas(pista.ctx, ahora);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'ajustar una pista del mando');
    }
  }

  /** Lo que pide el móvil (`pistas`): la lista, lanzar una, cambiarle el bucle o los efectos, o parar. */
  async function recibirOrden(dato) {
    if (dato.accion === 'volumen') {
      ponerVolumen(dato.volumen);
      return; // sin lista de vuelta: el regulador manda muchos seguidos
    }
    if (dato.accion === 'precarga') {
      const ctx = window.audioCtx;
      if (ctx && typeof dato.nombre === 'string' && esAudio(dato.nombre) && dato.nombre.indexOf('/') < 0) {
        descifrar(ctx, dato.nombre).catch((e) => (e && e.name === 'NotFoundError' ? enviarLista() : window.RedDeFallos?.avisar(e, 'precargar una pista del mando'))); // ya no está en la carpeta (10-04): el móvil recibe la lista al día
      }
      return;
    }
    if (dato.accion === 'lanza') {
      const sono = await lanzar(dato.nombre, dato);
      if (!sono) enviar({ tipo: 'pista-lista', id: null, ok: false, nombre: typeof dato.nombre === 'string' ? dato.nombre.slice(0, 80) : null });
      if (dato.pad === true) return; // un pad se toca muchas veces: sin lista de vuelta a cada golpe
    } else if (dato.accion === 'ajusta') {
      if (typeof dato.nombre === 'string') ajustar(dato.nombre, dato);
    } else if (dato.accion === 'para') {
      parar(typeof dato.nombre === 'string' ? dato.nombre : null, 0);
    } else if (dato.accion === 'mide') {
      return medir(dato.nombre);
    } else if (dato.accion === 'recorta') {
      if (esUnArchivo(dato.nombre) && puente() && puente().recortes) puente().recortes.poner(dato.nombre, Number(dato.desde), Number(dato.hasta));
    } else if (dato.accion === 'renombra') {
      await renombrar(dato.nombre, dato.nuevo);
    }
    return enviarLista();
  }

  const esUnArchivo = (archivo) => typeof archivo === 'string' && esAudio(archivo) && archivo.indexOf('/') < 0;

  /** ✂️ Para recortarla desde el móvil (09-11): cuánto dura, su forma y el recorte que ya tenga. */
  async function medir(archivo) {
    const ctx = window.audioCtx;
    const recortes = puente() && puente().recortes;
    if (!ctx || !recortes || !esUnArchivo(archivo)) return;
    try {
      const buffer = await descifrar(ctx, archivo);
      enviar({ tipo: 'pista-medida', nombre: archivo, segundos: Math.round(buffer.duration * 100) / 100, picos: recortes.forma(buffer), recorte: recortes.de(archivo) });
    } catch (e) {
      if (e && e.name === 'NotFoundError') enviarLista(); else window.RedDeFallos?.avisar(e, 'medir una pista del mando');
    }
  }

  /**
   * ✏️ RENOMBRAR (09-11): con el mismo cuidado que al guardar (sin rutas, sin pisar otra) y en la misma cola. El archivo
   * se mueve (o se copia y se borra el viejo, en navegadores sin `move`); su recorte se va con él. Si sonaba, para.
   */
  function renombrar(archivo, pedido) {
    if (!esUnArchivo(archivo) || typeof pedido !== 'string' || !pedido.trim()) return Promise.resolve();
    const turno = colaDeGuardado.then(async () => {
      const donde = await abrirCarpeta();
      if (!donde) return;
      try {
        const nuevo = await nombreLibre(pedido, archivo.slice(archivo.lastIndexOf('.') + 1));
        const origen = await donde.getFileHandle(archivo);
        parar(archivo, 0);
        if (typeof origen.move === 'function') await origen.move(nuevo);
        else {
          const escritor = await (await donde.getFileHandle(nuevo, { create: true })).createWritable();
          await escritor.write(await origen.getFile());
          await escritor.close();
          await donde.removeEntry(archivo);
        }
        descifradas.delete(archivo);
        if (puente() && puente().recortes) puente().recortes.mover(archivo, nuevo);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'renombrar una pista del mando');
      }
    });
    colaDeGuardado = turno.catch(() => null);
    return turno;
  }

  // --- GRABAR DESDE RAVERO ------------------------------------------------------------
  let grabadora = null; // { medio, flujo, trozos }

  function nombreConFecha(prefijo) {
    const ahora = new Date();
    const dos = (numero) => String(numero).padStart(2, '0');
    return prefijo + ' ' + ahora.getFullYear() + '-' + dos(ahora.getMonth() + 1) + '-' + dos(ahora.getDate()) + ' ' + dos(ahora.getHours()) + '.' + dos(ahora.getMinutes()) + '.' + dos(ahora.getSeconds());
  }

  /** Empieza o termina una grabación con el micro del ordenador; al terminar, a la carpeta. Devuelve si queda grabando. */
  async function grabarConElMicro() {
    if (grabadora) {
      grabadora.medio.stop();
      return false;
    }
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
      const medio = new MediaRecorder(flujo, { audioBitsPerSecond: 96000 });
      const actual = { medio: medio, flujo: flujo, trozos: [] };
      medio.ondataavailable = (evento) => {
        if (evento.data && evento.data.size) actual.trozos.push(evento.data);
      };
      medio.onstop = async () => {
        grabadora = null;
        for (const pista of flujo.getTracks()) pista.stop(); // el micro se cierra
        const tipo = String(medio.mimeType || 'audio/webm').split(';')[0];
        await guardarArchivo(nombreConFecha('ravero'), EXTENSION_DEL_TIPO[tipo] || 'webm', new Blob(actual.trozos, { type: tipo }));
        for (const avisar of alCambiarLaCarpeta) avisar();
      };
      grabadora = actual;
      medio.start();
      return true;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'grabar con el micro del ordenador');
      return false;
    }
  }

  /** Los controles del ordenador, para el panel del mando: dónde se guarda, elegir carpeta y grabar. */
  function controles() {
    const caja = document.createElement('div');
    caja.id = 'mandoPistas';
    caja.style.cssText = 'display:flex;flex-direction:column;gap:6px;border-top:1px solid rgba(255,255,255,.14);padding-top:8px;margin-top:4px;font:12px/1.4 system-ui,sans-serif';
    const donde = document.createElement('div');
    donde.style.cssText = 'opacity:.85;word-break:break-word';
    const fila = document.createElement('div');
    fila.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
    const estilo = 'background:rgba(255,255,255,.08);color:#eee;border:1px solid rgba(255,255,255,.2);border-radius:6px;padding:5px 8px;font:12px system-ui,sans-serif;cursor:pointer';
    const botonDeCarpeta = document.createElement('button');
    botonDeCarpeta.type = 'button';
    botonDeCarpeta.style.cssText = estilo;
    const botonDeGrabar = document.createElement('button');
    botonDeGrabar.type = 'button';
    botonDeGrabar.style.cssText = estilo;
    botonDeGrabar.textContent = '⏺ Grabar con el micro';
    // Lo que suena no se corta si el móvil se va; por eso se tiene que poder parar desde aquí.
    const botonDeParar = document.createElement('button');
    botonDeParar.type = 'button';
    botonDeParar.style.cssText = estilo;
    botonDeParar.textContent = '⏹ Parar las pistas';
    botonDeParar.addEventListener('click', () => {
      parar(null, 0);
      enviarLista();
    });
    // TOCAR ENCIMA de las grabaciones (08-10): con esto encendido, la banda sigue la que se lance (tocar-encima.js).
    const botonDeSeguir = document.createElement('button');
    botonDeSeguir.type = 'button';
    botonDeSeguir.style.cssText = estilo;
    const pintarSeguir = () => {
      const activo = Boolean(window.TocarEncima && window.TocarEncima.sigueLasGrabaciones());
      botonDeSeguir.textContent = activo ? '🎧 La banda sigue las grabaciones: sí' : '🎧 La banda sigue las grabaciones: no';
      botonDeSeguir.title = 'Al lanzar una grabación (no un pad), la banda toca encima a su tempo y en su tono, con su primer tiempo en el 1';
    };
    botonDeSeguir.addEventListener('click', () => {
      if (window.TocarEncima) window.TocarEncima.alternarGrabaciones();
      pintarSeguir();
    });
    pintarSeguir();
    async function pintar() {
      const cuantas = (await listar()).length;
      const sitio = carpetaElegida ? 'la carpeta «' + carpetaElegida.name + '»' : (carpeta ? 'una carpeta interna del navegador' : 'ningún sitio: este navegador no deja guardar');
      donde.textContent = '📼 Grabaciones del mando: ' + cuantas + ' en ' + sitio + '.' + (!carpetaElegida && !carpetaPorReabrir && !puedeElegirCarpeta() ? ' Este navegador no deja elegir una carpeta del disco (en Brave: activa brave://flags/#file-system-access-api y reinicia; o usa Chrome). Lo de la carpeta interna se pierde si el navegador borra los datos del sitio.' : '');
      botonDeCarpeta.textContent = carpetaPorReabrir ? '📁 Volver a abrir «' + carpetaPorReabrir.name + '»' : '📁 Elegir carpeta';
      botonDeCarpeta.style.display = carpetaPorReabrir || puedeElegirCarpeta() ? '' : 'none';
    }
    botonDeCarpeta.addEventListener('click', () => {
      elegirCarpeta().then(pintar);
    });
    botonDeGrabar.addEventListener('click', () => {
      grabarConElMicro().then((grabando) => {
        botonDeGrabar.textContent = grabando ? '⏹ Terminar y guardar' : '⏺ Grabar con el micro';
      });
    });
    alCambiarLaCarpeta.add(pintar);
    fila.append(botonDeCarpeta, botonDeGrabar, botonDeParar, botonDeSeguir);
    caja.append(donde, fila);
    pintar();
    return caja;
  }

  // Lo que suena, sigue: una pista larga no se corta porque el móvil pierda la cobertura (se para
  // desde el panel del ordenador). Y las subidas a medias tampoco se tiran: esto salta cuando se
  // va CUALQUIER móvil, y la de otro que sigue conectado se quedaba coja.
  function soltar() {
    tirarSubidasAbandonadas();
    // Sin ningún móvil, las descifradas que no suenan se sueltan (02-10: una larga eran cientos de MB toda la noche).
    if (puente() && typeof puente().mandos === 'function' && puente().mandos() === 0) for (const archivo of Array.from(descifradas.keys())) if (!sonando.has(archivo)) descifradas.delete(archivo);
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.pista = { recibir: recibirTrozo, soltar: soltar };
    p.extensiones.pistas = { recibir: recibirOrden, soltar: () => {} };
    p.pistas = {
      controles: controles,
      guardarArchivo: guardarArchivo,
      paraElPlato: paraElPlato,
      usarCarpeta: usarCarpeta, // para las sondas (y para quien traiga su propia carpeta)
      sonando: () => Array.from(sonando.keys()),
      recorteDe: (archivo) => (p.recortes ? p.recortes.de(archivo) : null),   // para las sondas
      pararTodas: () => { parar(null, 0); enviarLista(); }, // el pánico del máster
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
