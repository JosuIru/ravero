/**
 * LOS JUGADORES (2026-10-22, «que no solo juegues, que te sientas parte del juego y de las creaciones»).
 * Lo que hace cada niño se QUEDA y vuelve. Cuatro piezas, todas por jugador:
 *
 *   · EL PERFIL: nombre, color y muñeco (un emoji). El color viste al personaje de cada juego (tema.jugador),
 *     el muñeco va en la barra y en la cara del corredor, y los récords son de cada uno.
 *   · EL TEMA: la mejor frase que ha tocado (la robada en Frases, la de una racha larga). Vuelve: suena al
 *     empezar cada canción de los juegos, es la primera pregunta de Frases, y la app de Ravero (misma web,
 *     mismo localStorage) la toma como TEMA DEL OYENTE: la canción siguiente nace de ella.
 *   · EL RECUERDO DEL MUNDO: cada acierto en una canción suma; cada RECUERDO_POR_ESTRELLA, una estrella suya
 *     se queda en el cielo de ese género (en su color, siempre en el mismo sitio: su constelación) y la
 *     ciudad tiene más ventanas encendidas.
 *   · LA ESTANTERÍA: las versiones grabadas (la vuelta al viaje, el ⏺), con portada sacada del lienzo y el
 *     nombre que le ponga el niño. IndexedDB, en este navegador; estanteria.html las enseña.
 *
 * Sin perfil se juega igual: es «Tú», con los récords de siempre (prefijo vacío). El primer perfil que se
 * crea HEREDA esos récords, para que nadie pierda lo que ya tenía.
 *
 *   JugadoresRavero.perfiles() · activo() · elegir(id) · crear(datos) · editar(id, cambios) · borrar(id)
 *   JugadoresRavero.prefijo()                    → '' o 'p-<id>-': lo antepone el común a sus claves de récord
 *   JugadoresRavero.abrirFicha(perfil, alTerminar) · pedirTexto(titulo, valor, alTerminar) · fichaAbierta()
 *   JugadoresRavero.guardarTema(notas, escala, fuente) · tema() · notasDelTema(raizMidi, intervalos)
 *   JugadoresRavero.sumarRecuerdo(genero, puntos) · recuerdoDe(genero)
 *   JugadoresRavero.estanteria.guardar(datos, audio) · lista() · renombrar(id, titulo) · borrar(id)
 */
(function () {
  'use strict';
  const PREFIJO = 'ravero-juego-';
  const CLAVE_PERFILES = 'ravero-jugadores', CLAVE_ACTIVO = 'ravero-jugadores-activo';
  const CLAVE_TEMA_PARA_RAVERO = 'ravero-tema-de-los-juegos';   // lo lee src/sesion/tema-del-oyente.js
  const EMOJIS = ['🦊', '🐸', '🐼', '🦄', '🐙', '🐯', '🐧', '🤖', '🐲', '👾', '🦖', '🐝'];
  const COLORES = ['#ff6b8b', '#ffb347', '#ffe066', '#7be08a', '#5fd3e8', '#8fa8ff', '#c38bff', '#f5f5f5'];
  const RECUERDO_POR_ESTRELLA = 12, ESTRELLAS_MAXIMAS = 90;
  const NOTAS_MINIMAS_DEL_TEMA = 3, NOTAS_MAXIMAS_DEL_TEMA = 6, PASOS_POR_COMPAS = 16;
  const ESCALAS = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], harmonicMinor: [0, 2, 3, 5, 7, 8, 11] };

  const leer = (clave, porDefecto) => { try { const valor = localStorage.getItem(clave); return valor === null ? porDefecto : JSON.parse(valor); } catch (_error) { return porDefecto; } };
  const escribir = (clave, valor) => { try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch (_error) { return false; } };
  const oyentes = new Set();
  const avisar = () => { for (const oyente of oyentes) { try { oyente(); } catch (_error) { /* un oyente roto no tumba al resto */ } } };

  // ─── perfiles ───
  // En memoria: el juego pregunta por el perfil activo en cada fotograma (la barra, el color del muñeco).
  // Se rehace al escribir y cuando otra pestaña cambia el almacenamiento.
  let enMemoria = null;
  const olvidar = () => { enMemoria = null; };
  addEventListener('storage', (evento) => { if (!evento.key || evento.key.startsWith('ravero-jugadores')) { olvidar(); avisar(); } });
  function memoria() {
    if (!enMemoria) { const lista = leer(CLAVE_PERFILES, []), id = leer(CLAVE_ACTIVO, null); enMemoria = { lista, activo: lista.find((perfil) => perfil.id === id) || null }; }
    return enMemoria;
  }
  const perfiles = () => memoria().lista.slice();
  const activo = () => memoria().activo;
  const prefijo = () => { const perfil = activo(); return perfil ? `p-${perfil.id}-` : ''; };
  const clavePropia = (nombre) => `${PREFIJO}${prefijo()}${nombre}`;
  function elegir(id) { escribir(CLAVE_ACTIVO, id); olvidar(); avisar(); }
  function crear({ nombre, emoji, color }) {
    const lista = perfiles();
    const perfil = { id: Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), nombre: limpiarNombre(nombre), emoji: emoji || EMOJIS[lista.length % EMOJIS.length], color: color || COLORES[lista.length % COLORES.length], creado: Date.now() };
    // El primero hereda lo que se jugó sin perfil (récords, canción de salida, recuerdo y tema).
    if (!lista.length) {
      try {
        const heredadas = [];
        for (let indice = 0; indice < localStorage.length; indice += 1) {
          const clave = localStorage.key(indice);
          if (clave && clave.startsWith(PREFIJO) && !clave.startsWith(`${PREFIJO}p-`)) heredadas.push(clave);
        }
        for (const clave of heredadas) localStorage.setItem(`${PREFIJO}p-${perfil.id}-${clave.slice(PREFIJO.length)}`, localStorage.getItem(clave));
      } catch (_error) { /* sin almacenamiento: empieza de cero */ }
    }
    escribir(CLAVE_PERFILES, lista.concat(perfil)); olvidar();
    elegir(perfil.id);
    return perfil;
  }
  function editar(id, cambios) {
    escribir(CLAVE_PERFILES, perfiles().map((perfil) => (perfil.id === id ? { ...perfil, ...cambios, nombre: limpiarNombre(cambios.nombre ?? perfil.nombre) } : perfil)));
    olvidar(); avisar();
  }
  function borrar(id) {
    escribir(CLAVE_PERFILES, perfiles().filter((perfil) => perfil.id !== id));
    if (leer(CLAVE_ACTIVO, null) === id) escribir(CLAVE_ACTIVO, null);
    olvidar(); avisar();
  }
  function limpiarNombre(nombre) { return String(nombre || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Sin nombre'; }
  const nombreDeAhora = () => (activo() ? activo().nombre : 'Tú');

  // ─── el tema ───
  // Las alturas se guardan en GRADOS de la escala que sonaba (7 por octava, como la partitura del motor):
  // en otra canción el tema cambia de tonalidad y de modo, pero se reconoce por el contorno.
  function gradoDe(midi, tonica, intervalos) {
    const desdeLaTonica = midi - tonica, octava = Math.floor(desdeLaTonica / 12), dentro = desdeLaTonica - octava * 12;
    let mejor = 0, distanciaMejor = Infinity;
    intervalos.concat([12]).forEach((intervalo, indice) => { const distancia = Math.abs(dentro - intervalo); if (distancia < distanciaMejor) { mejor = indice; distanciaMejor = distancia; } });
    return octava * intervalos.length + mejor;
  }
  // `notas`: [{ paso (semicorcheas desde el principio), midi, largo? }]. `escala`: { tonica (clase 0-11 o midi), intervalos }.
  function guardarTema(notas, escala, fuente = '') {
    if (!Array.isArray(notas) || !escala || !Array.isArray(escala.intervalos)) return false;
    const intervalos = escala.intervalos.length === 7 ? escala.intervalos : (escala.intervalos.includes(3) ? ESCALAS.minor : ESCALAS.major);
    const ordenadas = notas.filter((nota) => Number.isFinite(nota.paso) && Number.isFinite(nota.midi)).sort((una, otra) => una.paso - otra.paso);
    if (ordenadas.length < NOTAS_MINIMAS_DEL_TEMA) return false;
    // Cabe en un compás: si se tocó despacio, se comprime (el dibujo importa más que el tempo).
    const inicio = ordenadas[0].paso;
    let pasos = ordenadas.map((nota) => nota.paso - inicio), compresion = 1;
    while (compresion < 4 && pasos.filter((paso) => paso < PASOS_POR_COMPAS - 1).length < NOTAS_MINIMAS_DEL_TEMA) { compresion *= 2; pasos = pasos.map((paso) => paso / 2); }
    const elegidas = [];
    ordenadas.forEach((nota, indice) => {
      const paso = Math.round(pasos[indice]);
      if (paso > PASOS_POR_COMPAS - 2 || (elegidas.length && elegidas[elegidas.length - 1].paso >= paso) || elegidas.length >= NOTAS_MAXIMAS_DEL_TEMA) return;
      elegidas.push({ paso, midi: nota.midi, largo: Math.max(1, Math.round((nota.largo || 2) / compresion)) });
    });
    if (elegidas.length < NOTAS_MINIMAS_DEL_TEMA || new Set(elegidas.map((nota) => nota.midi)).size < 2) return false;
    const tonica = ((Number(escala.tonica) || 0) % 12 + 12) % 12;
    const grados = elegidas.map((nota) => gradoDe(nota.midi, tonica, intervalos));
    const tema = { notas: elegidas.map((nota, indice) => ({ paso: nota.paso, grado: grados[indice], largo: nota.largo })), fuente, fecha: Date.now(), de: nombreDeAhora() };
    escribir(clavePropia('tema'), tema);
    // Para la app de Ravero, en el formato de su motivo (ver motivoDeLaFrase en src/sesion/tema-del-oyente.js).
    const gradoInicial = ((grados[0] % 7) + 7) % 7;
    escribir(CLAVE_TEMA_PARA_RAVERO, {
      motivo: { gradoInicial, contorno: grados.map((grado) => grado - grados[0]), ritmo: elegidas.map((nota, indice) => [nota.paso, Math.max(1, (elegidas[indice + 1] ? elegidas[indice + 1].paso : PASOS_POR_COMPAS) - nota.paso)]), notas: elegidas.length },
      autor: tema.de, guardado: tema.fecha,
    });
    avisar();
    return true;
  }
  const tema = () => leer(clavePropia('tema'), null);
  // El tema en la canción que suena: `raizMidi` cualquier altura de la tónica, `intervalos` su escala.
  function notasDelTema(raizMidi, intervalos) {
    const guardado = tema();
    if (!guardado || !guardado.notas || !guardado.notas.length) return [];
    const escala = Array.isArray(intervalos) && intervalos.length === 7 ? intervalos : ESCALAS.major;
    const base = 60 + ((((Number(raizMidi) || 0) % 12) + 12) % 12);   // la tónica en la octava central: el tema canta, no gruñe
    const primera = guardado.notas[0].grado, octavaDeLaPrimera = Math.floor(primera / 7);
    return guardado.notas.map((nota) => {
      const grado = nota.grado - octavaDeLaPrimera * 7, octava = Math.floor(grado / 7), dentro = ((grado % 7) + 7) % 7;
      return { paso: nota.paso, midi: base + escala[dentro] + 12 * octava, largo: nota.largo || 2 };
    });
  }
  const escalaDe = (nombre) => ESCALAS[nombre] || null;

  // ─── el recuerdo del mundo ───
  function recuerdoDe(genero) {
    const puntos = Number(leer(clavePropia(`recuerdo-${genero || 'ravero'}`), 0)) || 0;
    return { puntos, estrellas: Math.min(ESTRELLAS_MAXIMAS, Math.floor(puntos / RECUERDO_POR_ESTRELLA)) };
  }
  function sumarRecuerdo(genero, puntos = 1) {
    const antes = recuerdoDe(genero);
    escribir(clavePropia(`recuerdo-${genero || 'ravero'}`), antes.puntos + puntos);
    const despues = recuerdoDe(genero);
    return { ...despues, nueva: despues.estrellas > antes.estrellas };
  }

  // ─── la estantería (IndexedDB: los audios pesan demasiado para localStorage) ───
  let baseAbierta = null;
  function base() {
    if (baseAbierta) return baseAbierta;
    baseAbierta = new Promise((resolver, rechazar) => {
      if (!window.indexedDB) { rechazar(new Error('Este navegador no guarda creaciones')); return; }
      const peticion = indexedDB.open('ravero-estanteria', 1);
      peticion.onupgradeneeded = () => { peticion.result.createObjectStore('creaciones', { keyPath: 'id' }); };
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    baseAbierta.catch(() => { baseAbierta = null; });
    return baseAbierta;
  }
  async function operar(modo, hacer) {
    const conexion = await base();
    return new Promise((resolver, rechazar) => {
      const transaccion = conexion.transaction('creaciones', modo);
      const almacen = transaccion.objectStore('creaciones');
      let resultado;
      const peticion = hacer(almacen);
      if (peticion) peticion.onsuccess = () => { resultado = peticion.result; };
      transaccion.oncomplete = () => resolver(resultado);
      transaccion.onerror = () => rechazar(transaccion.error);
    });
  }
  const estanteria = {
    // `datos`: { titulo, juego, cancion, segundos, portada (dataURL) }. Devuelve la creación guardada.
    async guardar(datos, audio) {
      const perfil = activo();
      const creacion = { id: `${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`, fecha: Date.now(), perfil: perfil ? perfil.id : '', de: perfil ? perfil.nombre : 'Tú', emoji: perfil ? perfil.emoji : '🎵', color: perfil ? perfil.color : '#8fb4ff', ...datos, audio };
      await operar('readwrite', (almacen) => almacen.put(creacion));
      return creacion;
    },
    async lista() { const todas = await operar('readonly', (almacen) => almacen.getAll()); return (todas || []).sort((una, otra) => otra.fecha - una.fecha); },
    async renombrar(id, titulo) {
      const creacion = await operar('readonly', (almacen) => almacen.get(id));
      if (!creacion) return;
      creacion.titulo = String(titulo || '').trim().slice(0, 40) || creacion.titulo;
      await operar('readwrite', (almacen) => almacen.put(creacion));
    },
    borrar(id) { return operar('readwrite', (almacen) => almacen.delete(id)); },
  };

  // ─── la ficha (un diálogo encima del lienzo: el nombre se escribe con el teclado del móvil) ───
  let fichaActual = null;
  function crearElemento(etiqueta, clase, texto) { const elemento = document.createElement(etiqueta); if (clase) elemento.className = clase; if (texto !== undefined) elemento.textContent = texto; return elemento; }
  function cerrarFicha() { if (fichaActual) { fichaActual.remove(); fichaActual = null; } }
  function montarFicha(titulo, construir) {
    cerrarFicha();
    const fondo = crearElemento('div', 'ficha-fondo');
    const hoja = crearElemento('div', 'ficha');
    hoja.append(crearElemento('h2', '', titulo));
    fondo.append(hoja);
    fondo.addEventListener('pointerdown', (evento) => { if (evento.target === fondo) cerrarFicha(); });
    // El juego escucha el teclado en window: dentro de la ficha, las teclas son del formulario.
    for (const tipo of ['keydown', 'keyup']) fondo.addEventListener(tipo, (evento) => { evento.stopPropagation(); if (evento.key === 'Escape') cerrarFicha(); });
    construir(hoja);
    document.body.append(fondo);
    fichaActual = fondo;
    const campo = hoja.querySelector('input');
    if (campo) setTimeout(() => campo.focus(), 30);
  }
  // Crear (perfil null) o cambiar un perfil. `alTerminar(perfil | null)`.
  function abrirFicha(perfil, alTerminar = () => {}) {
    const elegido = { emoji: perfil ? perfil.emoji : EMOJIS[perfiles().length % EMOJIS.length], color: perfil ? perfil.color : COLORES[perfiles().length % COLORES.length] };
    montarFicha(perfil ? 'Tu ficha' : '¿Quién juega?', (hoja) => {
      const campo = crearElemento('input', 'ficha-nombre');
      campo.type = 'text'; campo.maxLength = 14; campo.placeholder = 'Tu nombre'; campo.value = perfil ? perfil.nombre : ''; campo.autocomplete = 'off';
      hoja.append(campo);
      const fila = (opciones, clave, pintar) => {
        const contenedor = crearElemento('div', 'ficha-fila');
        for (const opcion of opciones) {
          const boton = crearElemento('button', 'ficha-opcion');
          boton.type = 'button';
          pintar(boton, opcion);
          const marcar = () => { for (const otro of contenedor.children) otro.classList.toggle('elegida', otro === boton); };
          if (elegido[clave] === opcion) boton.classList.add('elegida');
          boton.addEventListener('click', () => { elegido[clave] = opcion; marcar(); muestra.textContent = elegido.emoji; muestra.style.background = elegido.color; });
          contenedor.append(boton);
        }
        return contenedor;
      };
      const muestra = crearElemento('div', 'ficha-muestra', elegido.emoji);
      muestra.style.background = elegido.color;
      hoja.append(muestra);
      hoja.append(crearElemento('p', 'ficha-etiqueta', 'Tu muñeco'), fila(EMOJIS, 'emoji', (boton, emoji) => { boton.textContent = emoji; }));
      hoja.append(crearElemento('p', 'ficha-etiqueta', 'Tu color'), fila(COLORES, 'color', (boton, tono) => { boton.style.background = tono; boton.classList.add('ficha-color'); boton.setAttribute('aria-label', tono); }));
      const botones = crearElemento('div', 'ficha-botones');
      const guardar = crearElemento('button', 'ficha-principal', perfil ? 'Guardar' : '¡A jugar!');
      guardar.type = 'button';
      guardar.addEventListener('click', () => {
        const nombre = campo.value.trim();
        if (!nombre) { campo.focus(); campo.classList.add('falta'); return; }
        let resultado;
        if (perfil) { editar(perfil.id, { nombre, emoji: elegido.emoji, color: elegido.color }); resultado = perfiles().find((uno) => uno.id === perfil.id); }
        else resultado = crear({ nombre, emoji: elegido.emoji, color: elegido.color });
        cerrarFicha(); alTerminar(resultado);
      });
      campo.addEventListener('keydown', (evento) => { if (evento.key === 'Enter') guardar.click(); });
      const cancelar = crearElemento('button', '', 'Cancelar'); cancelar.type = 'button';
      cancelar.addEventListener('click', () => { cerrarFicha(); alTerminar(null); });
      botones.append(cancelar, guardar);
      if (perfil) {
        // Borrar pide un segundo toque: sin diálogos del navegador, que en el juego bloquean el audio.
        const quitar = crearElemento('button', 'ficha-borrar', 'Borrar'); quitar.type = 'button';
        let armado = false;
        quitar.addEventListener('click', () => {
          if (!armado) { armado = true; quitar.textContent = '¿Seguro? Toca otra vez'; return; }
          borrar(perfil.id); cerrarFicha(); alTerminar(null);
        });
        botones.prepend(quitar);
      }
      hoja.append(botones);
    });
  }
  // Un texto (el nombre de una creación). `alTerminar(texto | null)`.
  function pedirTexto(titulo, valor, alTerminar) {
    montarFicha(titulo, (hoja) => {
      const campo = crearElemento('input', 'ficha-nombre');
      campo.type = 'text'; campo.maxLength = 40; campo.value = valor || ''; campo.autocomplete = 'off';
      const botones = crearElemento('div', 'ficha-botones');
      const listo = crearElemento('button', 'ficha-principal', 'Listo'); listo.type = 'button';
      listo.addEventListener('click', () => { const texto = campo.value.trim(); cerrarFicha(); alTerminar(texto || null); });
      campo.addEventListener('keydown', (evento) => { if (evento.key === 'Enter') listo.click(); });
      const cancelar = crearElemento('button', '', 'Cancelar'); cancelar.type = 'button';
      cancelar.addEventListener('click', () => { cerrarFicha(); alTerminar(null); });
      botones.append(cancelar, listo);
      hoja.append(campo, botones);
    });
  }

  window.JugadoresRavero = Object.freeze({
    perfiles, activo, elegir, crear, editar, borrar, prefijo, nombre: nombreDeAhora,
    alCambiar(oyente) { oyentes.add(oyente); return () => oyentes.delete(oyente); },
    abrirFicha, pedirTexto, fichaAbierta: () => Boolean(fichaActual), cerrarFicha,
    guardarTema, tema, notasDelTema, escalaDe,
    sumarRecuerdo, recuerdoDe,
    estanteria,
    EMOJIS, COLORES,
  });
})();
