/**
 * CUADERNO DE SESIÓN — guardar, retomar y volver a oír una sesión (plan de sesiones, S2, 2026-10-13).
 * ============================================================================
 * Una sesión es SEMILLA + GUION + CUADERNO. La semilla (semilla-de-sesion.js) hace que el motor tome las
 * mismas decisiones; el cuaderno apunta lo que hizo el oyente y en qué compás: saltó, subió la energía,
 * marcó una emoción, mezcló con otro género, empujó un drop… Con los dos, la sesión se vuelve a oír.
 *
 * UN SOLO GRABADOR, EN LA PUERTA. Los gestos se apuntan escuchando en FASE DE CAPTURA los clics y cambios
 * de las palancas del oyente (lista blanca `PALANCAS`), antes que sus propios manejadores. Así el mando
 * —que pulsa los mismos botones (mando-acciones.js)— y el ratón quedan apuntados igual, y ningún botón
 * tiene que acordarse de apuntar. Si cada botón apuntara por su cuenta, saldrían cuadernos que se
 * contradicen.
 *
 * EL AZAR DEL GESTO TAMBIÉN SE SIEMBRA. Saltar sortea el género siguiente; un empuje sortea su variante.
 * Al pasar por la puerta, Math.random se siembra con hash(semilla, canción, compás, gesto): el mismo gesto
 * en el mismo compás decide lo mismo en cualquier aparato.
 *
 * DÓNDE CAE CADA GESTO. Se apunta por (canción, compás DENTRO de la canción, paso), nunca por segundos: el
 * paso siguiente al último que pasó por el secuenciador. Al volver a oír la sesión, el gesto se repite justo
 * antes de ese paso — lo mismo que vio el motor la primera vez. (Por compás llegaba hasta 15 pasos tarde, y
 * lo que venía tras un salto sonaba distinto ocho compases: medido el 10-13.)
 *
 * VOLVER A OÍR Y TOMAR EL MANDO. Mientras se repite una sesión, cualquier gesto del oyente para la
 * repetición: desde ahí manda él, y lo que haga queda como VERSIÓN NUEVA (la original no se pisa).
 *
 * RETOMAR. «Retomar la última» abre la sesión anterior en la canción donde se dejó, con sus palancas
 * (energía, emociones, mezcla, carácter) y sigue apuntando en el mismo cuaderno. Se retoma por CANCIÓN, no
 * por compás: volver al principio de la canción en la que lo dejaste se oye natural; entrar a mitad de
 * un drop, no.
 *
 * Almacén: `ravero.sesionEnCurso` (la de esta página), `ravero.sesionAnterior` (la de la página anterior,
 * para retomar) y `ravero.misSesiones` (las guardadas con nombre, tope 60). Archivo `.ravero` = el mismo JSON.
 * Namespace único: window.CuadernoDeSesion. Knob: window.CUADERNO_DE_SESION = false no apunta nada.
 */
(function () {
  'use strict';

  const FORMATO = 1;
  const CLAVE_EN_CURSO = 'ravero.sesionEnCurso';
  const CLAVE_ANTERIOR = 'ravero.sesionAnterior';
  const CLAVE_MIS_SESIONES = 'ravero.misSesiones';
  const TOPE_DE_SESIONES = 60;
  const TOPE_DE_GESTOS = 4000;

  // Las palancas del oyente: lo que cambia la MÚSICA (no el volumen ni la vista). Botones por id o por
  // selector; controles con su evento. El localizador es lo que se guarda y lo que se busca al repetir.
  const BOTONES = [
    'smSiguiente', 'smSorpresa', 'smEmpujeDrop', 'smEmpujeEnergia', 'smEmpujeTema',
    'autoDjBreakBtn', 'autoDjDropBtn', 'autoDjMoreEnergyBtn', 'autoDjSurpriseBtn', 'autoDjVariationBtn',
    'autoDjSimpleSongBtn', 'autoDjSimpleSurpriseBtn', 'autoDjSimpleVariationBtn', 'autoDjSimpleEnergyBtn',
    'autoDjSetWarmupBtn', 'autoDjSetPrimeBtn', 'autoDjSetClosingBtn', 'autoDjSetAutoBtn',
  ];
  const CONTROLES = [
    'smEnergia', 'smCara', 'smBpm', 'smEscala',
    'autoDjGenreUnified', 'autoDjSecondaryGenreUnified', 'autoDjBlendUnified', 'autoDjEnergyUnified',
    'autoDjCaraUnified', 'autoDjBpmUnified', 'autoComposerGenreBlend', 'autoComposerSecondaryGenre',
    'mdjGenre', 'mdjSecondary', 'mdjBlend', 'mdjEnergy',   // la fachada del móvil (mobile-dj.js)
  ];
  // Si el botón no está en la página al repetir (la portada aún sin montar), la MISMA función que usa.
  const FUNCION_DE_RESERVA = { smSiguiente: () => window.SimpleMode?.siguiente?.() };

  let sesion = null;            // la sesión en curso (lo que se apunta)
  let repeticion = null;        // { gestos, indice } mientras se vuelve a oír una sesión
  let aplicandoGesto = false;   // el gesto lo está repitiendo el cuaderno: no se apunta otra vez
  let guardadoPendiente = null;

  function activo() {
    return window.CUADERNO_DE_SESION !== false && Boolean(window.SemillaDeSesion && window.SemillaDeSesion.activa());
  }

  // ── Almacén ───────────────────────────────────────────────────────────────
  function leerJSON(clave) {
    try { return JSON.parse(window.localStorage.getItem(clave) || 'null'); } catch (_e) { return null; }
  }
  function escribirJSON(clave, valor) {
    try { window.localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch (error) {
      window.RedDeFallos?.avisar(error, `CuadernoDeSesion.escribir ${clave}`);
      return false;
    }
  }
  function guardarEnCursoPronto() {
    if (guardadoPendiente) return;
    guardadoPendiente = setTimeout(() => { guardadoPendiente = null; guardarEnCurso(); }, 1500);
  }
  function guardarEnCurso() {
    if (!sesion) return;
    sesion.fin = dondeVamos();
    sesion.palancas = fotoDePalancas();
    escribirJSON(CLAVE_EN_CURSO, sesion);
  }

  // ── Dónde estamos ─────────────────────────────────────────────────────────
  function dondeVamos() {
    const estado = window.state || {};
    return { genero: String(estado.autoComposerGenre || ''), cancion: Number(estado.autoComposerSongCounter) || 0 };
  }
  /** El compás que el motor va a componer ahora, dentro de la canción. */
  function compasSiguienteEnLaCancion() {
    const semilla = window.SemillaDeSesion;
    const ultimo = semilla ? semilla.ultimoCompasSembrado : null;
    const siguiente = ultimo === null || ultimo === undefined ? 0 : ultimo + 1;
    return semilla ? semilla.compasEnLaCancion(siguiente) : siguiente;
  }

  // ── Las palancas (lo que se restaura al retomar y al empezar a repetir) ────
  function fotoDePalancas() {
    const estado = window.state || {};
    const foto = {
      // La energía PEDIDA (el deslizador), no la intensidad viva que la curva de la canción mueve cada compás.
      energia: window.Timon && typeof window.Timon.leer === 'function' ? window.Timon.leer('energia') : Number(estado.autoComposerIntensity),
      emociones: Array.isArray(estado.autoComposerSessionEmotions) ? estado.autoComposerSessionEmotions.slice() : [],
      segundoGenero: window.SegundoGenero ? window.SegundoGenero.aLaVista(estado) : String(estado.autoComposerSecondaryGenre || 'none'),
      mezcla: Number(estado.autoComposerGenreBlend) || 0,
      generoFijado: estado.autoComposerGenreManualLock ? String(estado.autoComposerLockedGenre || estado.autoComposerGenre || '') : '',
    };
    if (window.Timon && typeof window.Timon.foto === 'function') foto.timon = window.Timon.foto();
    return foto;
  }
  function aplicarPalancas(foto) {
    const estado = window.state;
    if (!estado || !foto) return;
    if (Number.isFinite(foto.energia)) {
      const deslizador = document.getElementById('autoDjEnergyUnified');
      if (deslizador) { deslizador.value = String(Math.round(foto.energia * 100)); deslizador.dispatchEvent(new Event('input', { bubbles: true })); }   // el estado va de 0 a 1; el deslizador, de 0 a 100
    }
    if (Array.isArray(foto.emociones)) {
      estado.autoComposerSessionEmotions = foto.emociones.slice();
      document.querySelectorAll('#autoDjEmotionChips input[type=checkbox]').forEach((casilla) => { casilla.checked = foto.emociones.includes(casilla.value); });
    }
    if (foto.segundoGenero) {
      window.SegundoGenero.fijar(estado, foto.segundoGenero);
      estado.autoComposerGenreBlend = foto.segundoGenero === 'none' ? 0 : Number(foto.mezcla) || 0;
      if (typeof window.applyBlendedGenreSettings === 'function') { try { window.applyBlendedGenreSettings(); } catch (error) { window.RedDeFallos?.avisar(error, 'CuadernoDeSesion.mezcla'); } }
    }
    // El género fijado a mano (o no) es parte del punto de partida: con él fijado, saltar da otra canción del
    // mismo género; sin él, la rotación cambia de género. La repetición tiene que hacer lo mismo.
    if (foto.generoFijado) { estado.autoComposerGenreManualLock = true; estado.autoComposerLockedGenre = foto.generoFijado; }
    else if (foto.generoFijado === '') { estado.autoComposerGenreManualLock = false; }
    if (foto.timon && window.Timon && typeof window.Timon.aplicarFoto === 'function') window.Timon.aplicarFoto(foto.timon);
  }

  // ── Apuntar ───────────────────────────────────────────────────────────────
  function apuntar(gesto, valor, opciones = {}) {
    if (!activo() || aplicandoGesto || !sesion) return null;
    if (repeticion) tomarElMando();
    // Cae en el PASO siguiente al que acaba de pasar por el secuenciador: al repetir, se aplica justo ahí
    // (por compás llegaba hasta 15 pasos tarde, y lo que venía después del salto sonaba distinto 8 compases).
    const donde = window.SemillaDeSesion && window.SemillaDeSesion.pasoSiguiente ? window.SemillaDeSesion.pasoSiguiente() : { cancion: dondeVamos().cancion, compas: compasSiguienteEnLaCancion(), paso: 0 };
    const { cancion, compas } = donde;
    sembrarElGesto(cancion, compas, gesto, valor);
    const entrada = { c: cancion, k: compas, p: donde.paso, g: gesto, v: valor };
    if (opciones.quien) entrada.q = opciones.quien;
    // Un deslizador arrastrado dispara decenas de eventos: dentro del mismo compás manda el último.
    const ultima = sesion.gestos[sesion.gestos.length - 1];
    if (opciones.fundir && ultima && ultima.c === entrada.c && ultima.k === entrada.k && ultima.g === entrada.g && JSON.stringify(ultima.v && ultima.v.eje) === JSON.stringify(entrada.v && entrada.v.eje)) {
      sesion.gestos[sesion.gestos.length - 1] = entrada;
    } else {
      sesion.gestos.push(entrada);
      if (sesion.gestos.length > TOPE_DE_GESTOS) sesion.gestos.splice(0, sesion.gestos.length - TOPE_DE_GESTOS);
    }
    guardarEnCursoPronto();
    avisar('gesto', entrada);
    return entrada;
  }

  function sembrarElGesto(cancion, compas, gesto, valor) {
    const semilla = window.SemillaDeSesion;
    if (semilla && typeof semilla.sembrarPara === 'function') semilla.sembrarPara('gesto', cancion, compas, gesto, JSON.stringify(valor === undefined ? null : valor));
  }

  function localizadorDe(elemento) {
    if (!elemento || typeof elemento.closest !== 'function') return null;
    const tarjeta = elemento.closest('.sm-tarjeta[data-genero]');
    if (tarjeta) return `.sm-tarjeta[data-genero="${tarjeta.dataset.genero}"]`;
    const boton = elemento.closest('button[id], [role=button][id]');
    if (boton && BOTONES.includes(boton.id)) return `#${boton.id}`;
    return null;
  }

  function alHacerClic(evento) {
    if (!evento.isTrusted && !esDelMando(evento)) return;
    const localizador = localizadorDe(evento.target);
    if (localizador) apuntar('boton', localizador);
  }
  // El mando pulsa los botones con .click() (no es un evento «de confianza»): también es el oyente.
  function esDelMando(evento) { return Boolean(window.MandoMovil) && !aplicandoGesto && evento.type === 'click'; }

  function alCambiar(evento) {
    if (!evento.isTrusted) return;
    const objetivo = evento.target;
    if (!objetivo) return;
    if (objetivo.closest && objetivo.closest('#autoDjEmotionChips')) {
      if (evento.type !== 'change') return;
      const marcadas = Array.from(document.querySelectorAll('#autoDjEmotionChips input[type=checkbox]:checked')).map((casilla) => casilla.value);
      apuntar('emociones', marcadas, { fundir: true });
      return;
    }
    if (!objetivo.id || !CONTROLES.includes(objetivo.id)) return;
    apuntar('control', { id: objetivo.id, valor: String(objetivo.value), evento: evento.type }, { fundir: true });
  }

  // ── Repetir ───────────────────────────────────────────────────────────────
  function aplicarGesto(entrada) {
    aplicandoGesto = true;
    try {
      sembrarElGesto(entrada.c, entrada.k, entrada.g, entrada.v);
      if (entrada.g === 'boton') {
        const elemento = document.querySelector(entrada.v);
        if (elemento) elemento.click();
        else if (FUNCION_DE_RESERVA[String(entrada.v).replace(/^#/, '')]) FUNCION_DE_RESERVA[String(entrada.v).replace(/^#/, '')]();
      } else if (entrada.g === 'control') {
        const control = document.getElementById(entrada.v.id);
        if (control) { control.value = entrada.v.valor; control.dispatchEvent(new Event(entrada.v.evento || 'input', { bubbles: true })); }
      } else if (entrada.g === 'emociones') {
        aplicarPalancas({ emociones: entrada.v });
      } else if (entrada.g === 'tema-del-oyente') {
        window.TemaDelOyente?.aplicarGesto?.(entrada.v);
      } else if (entrada.g === 'banda') {
        window.DirigirLaBanda?.aplicarGesto?.(entrada.v);
      } else if (entrada.g === 'llegada') {
        window.DirigirLaBanda?.llegada?.aplicarGesto?.(entrada.v);
      } else if (entrada.g === 'contesta') {
        window.DirigirLaBanda?.contesta?.aplicarGesto?.(entrada.v);
      } else if (window.Timon && typeof window.Timon.aplicarGesto === 'function') {
        window.Timon.aplicarGesto(entrada.g, entrada.v, { repitiendo: true });
      }
    } catch (error) {
      window.RedDeFallos?.avisar(error, `CuadernoDeSesion.aplicarGesto ${entrada.g}`);
    } finally {
      aplicandoGesto = false;
    }
  }

  /** Antes de cada paso del secuenciador: repite los gestos que caen ahí. Lo llama SemillaDeSesion. */
  function antesDelPaso(cancion, compas, paso) {
    if (!repeticion) return;
    const posicion = (entrada) => [entrada.c, entrada.k, Number(entrada.p) || 0];
    const antesQue = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    const ahora = [cancion, compas, paso];
    while (repeticion && repeticion.indice < repeticion.gestos.length) {
      const entrada = repeticion.gestos[repeticion.indice];
      const comparacion = antesQue(posicion(entrada), ahora);
      // Gestos de un sitio que ya pasó (la repetición se desvió): se descartan sin aplicar.
      if (comparacion < 0) { repeticion.indice += 1; continue; }
      if (comparacion > 0) break;
      repeticion.indice += 1;
      aplicarGesto(entrada);
      // El gesto puede haber empezado otra canción (saltar): los siguientes se miden contra la nueva.
      if (dondeVamos().cancion !== cancion) break;
    }
    if (repeticion && repeticion.indice >= repeticion.gestos.length) {
      avisar('repeticion-terminada', null);
      repeticion = null;
    }
  }

  function tomarElMando() {
    if (!repeticion) return;
    // Lo que queda por repetir se descarta: desde aquí manda el oyente, y esto es una versión nueva.
    sesion.gestos = repeticion.gestos.slice(0, repeticion.indice);
    sesion.versionDe = sesion.id;
    sesion.id = nuevoId();
    sesion.nombre = sesion.nombre ? `${sesion.nombre} · mi versión` : '';
    repeticion = null;
    avisar('mando-tomado', null);
  }

  // ── Sesiones ──────────────────────────────────────────────────────────────
  function nuevoId() {
    return `s${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  }
  function sesionNueva() {
    const semilla = window.SemillaDeSesion;
    return {
      formato: FORMATO,
      id: nuevoId(),
      nombre: '',
      creada: new Date().toISOString(),
      build: String(window.__BUILD__ || '').split('·')[0].trim(),
      semilla: semilla ? semilla.semilla() : null,
      inicio: null,          // { genero, cancion } de la primera canción (se rellena al arrancar)
      palancasIniciales: null,
      gestos: [],
    };
  }

  function misSesiones() {
    const lista = leerJSON(CLAVE_MIS_SESIONES);
    return Array.isArray(lista) ? lista : [];
  }

  /** Guarda la sesión en curso con nombre. Devuelve la copia guardada. */
  function guardarComo(nombre) {
    if (!sesion) return null;
    guardarEnCurso();
    const copia = JSON.parse(JSON.stringify(sesion));
    copia.nombre = String(nombre || copia.nombre || `Sesión del ${new Date().toLocaleDateString()}`).slice(0, 80);
    copia.guardada = new Date().toISOString();
    const lista = misSesiones().filter((otra) => otra.id !== copia.id);
    lista.unshift(copia);
    escribirJSON(CLAVE_MIS_SESIONES, lista.slice(0, TOPE_DE_SESIONES));
    sesion.nombre = copia.nombre;
    avisar('guardada', copia);
    return copia;
  }

  function borrar(id) {
    escribirJSON(CLAVE_MIS_SESIONES, misSesiones().filter((otra) => otra.id !== id));
    avisar('borrada', id);
  }

  function buscar(id) {
    if (!id) return null;
    const anterior = leerJSON(CLAVE_ANTERIOR);
    if (anterior && anterior.id === id) return anterior;
    const enCurso = leerJSON(CLAVE_EN_CURSO);
    if (enCurso && enCurso.id === id) return enCurso;
    const deFabrica = window.SesionesDeFabrica && window.SesionesDeFabrica.buscar ? window.SesionesDeFabrica.buscar(id) : null;
    return misSesiones().find((otra) => otra.id === id) || deFabrica || null;
  }

  function ultima() { return leerJSON(CLAVE_ANTERIOR); }

  // ── Abrir: la sesión viaja en la URL ──────────────────────────────────────
  // repetir: desde el principio (semilla + primera canción + palancas iniciales + gestos).
  // retomar: en la canción donde se dejó, con las palancas de entonces, y se sigue apuntando.
  function urlPara(sesionParaAbrir, modo) {
    const url = new URL(window.location.href);
    const conservar = ['renderprobe', 'mando'];
    const nuevos = new URLSearchParams();
    conservar.forEach((clave) => { const valor = url.searchParams.get(clave); if (valor) nuevos.set(clave, valor); });
    if (sesionParaAbrir.semilla !== null && sesionParaAbrir.semilla !== undefined) nuevos.set('s', String(sesionParaAbrir.semilla));
    if (modo === 'retomar') {
      // Retomar: la canción donde se dejó (el camino del enlace de canción, que fija número y género).
      const punto = sesionParaAbrir.fin || sesionParaAbrir.inicio;
      if (punto && punto.genero) nuevos.set('g', punto.genero);
      if (punto && punto.cancion > 0) nuevos.set('n', String(punto.cancion));
    } else {
      // Repetir: el MISMO punto de partida que la original (semilla-de-sesion.js lo pone antes del primer sorteo).
      const inicio = sesionParaAbrir.inicio || {};
      if (inicio.contadorInicial > 0) nuevos.set('c0', String(inicio.contadorInicial));
      if (inicio.genero) nuevos.set('g0', inicio.genero);
    }
    nuevos.set(modo === 'retomar' ? 'retomar' : 'repetir', sesionParaAbrir.id);
    url.search = nuevos.toString();
    url.hash = '';
    return url.toString();
  }

  function abrir(idOSesion, modo = 'repetir') {
    const encontrada = typeof idOSesion === 'object' ? idOSesion : buscar(idOSesion);
    if (!encontrada) return false;
    // La que se abre se deja a mano por si no está guardada (un archivo, un enlace): la recoge la página nueva.
    escribirJSON('ravero.sesionPorAbrir', encontrada);
    window.location.href = urlPara(encontrada, modo);
    return true;
  }

  /** Enlace que lleva la sesión DENTRO (comprimida en el fragmento): no necesita servidor. */
  async function enlaceConLaSesion(idOSesion) {
    const encontrada = typeof idOSesion === 'object' ? idOSesion : (buscar(idOSesion) || sesion);
    if (!encontrada) return '';
    const base = new URL(urlPara(encontrada, 'repetir'));
    base.searchParams.set('repetir', 'enlace');
    base.hash = `sesion=${await comprimir(JSON.stringify(recortarParaCompartir(encontrada)))}`;
    return base.toString();
  }
  function recortarParaCompartir(original) {
    const { formato, id, nombre, semilla, inicio, palancasIniciales, gestos, guion, limites, build } = original;
    return { formato, id, nombre, semilla, inicio, palancasIniciales, gestos, guion, limites, build };
  }
  async function comprimir(texto) {
    const bytes = new TextEncoder().encode(texto);
    let salida = bytes;
    const sabeComprimir = 'CompressionStream' in window;   // del navegador (Chrome 80+, Firefox 113+, Safari 16.4+)
    if (sabeComprimir) {
      const flujo = new Blob([bytes]).stream().pipeThrough(new window.CompressionStream('deflate-raw'));
      salida = new Uint8Array(await new Response(flujo).arrayBuffer());
    }
    let binario = '';
    salida.forEach((byte) => { binario += String.fromCharCode(byte); });
    return (sabeComprimir ? 'z' : 'p') + btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function descomprimir(texto) {
    const tipo = texto[0];
    const base64 = texto.slice(1).replace(/-/g, '+').replace(/_/g, '/');
    const binario = atob(base64 + '==='.slice((base64.length + 3) % 4));
    const bytes = Uint8Array.from(binario, (caracter) => caracter.charCodeAt(0));
    if (tipo !== 'z') return new TextDecoder().decode(bytes);
    const flujo = new Blob([bytes]).stream().pipeThrough(new window.DecompressionStream('deflate-raw'));
    // Con tope: un enlace corto puede inflarse a cientos de MB (bomba de compresión). Una sesión real son KB.
    const lector = flujo.getReader();
    const trozos = [];
    let total = 0;
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.length;
      if (total > BYTES_MAXIMOS_DE_UNA_SESION) { lector.cancel().catch(() => {}); throw new Error('sesión del enlace demasiado grande'); }
      trozos.push(value);
    }
    const juntos = new Uint8Array(total);
    let posicion = 0;
    for (const trozo of trozos) { juntos.set(trozo, posicion); posicion += trozo.length; }
    return new TextDecoder().decode(juntos);
  }
  const BYTES_MAXIMOS_DE_UNA_SESION = 4 * 1024 * 1024;

  /** La misma comprobación que al importar un archivo: lo que llega por enlace también viene de fuera. */
  function esSesionValida(leida) {
    return Boolean(leida && typeof leida === 'object' && leida.formato === FORMATO && Array.isArray(leida.gestos));
  }

  function exportarArchivo(idOSesion) {
    const encontrada = typeof idOSesion === 'object' ? idOSesion : (buscar(idOSesion) || sesion);
    if (!encontrada) return false;
    const blob = new Blob([JSON.stringify(encontrada, null, 1)], { type: 'application/json' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `${(encontrada.nombre || 'sesion').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'sesion'}.ravero`;
    document.body.appendChild(enlace); enlace.click(); enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 2000);
    return true;
  }

  async function importarArchivo(archivo) {
    const texto = await archivo.text();
    const leida = JSON.parse(texto);
    if (!esSesionValida(leida)) throw new Error('No es una sesión de Ravero');
    const lista = misSesiones().filter((otra) => otra.id !== leida.id);
    lista.unshift(leida);
    escribirJSON(CLAVE_MIS_SESIONES, lista.slice(0, TOPE_DE_SESIONES));
    avisar('importada', leida);
    return leida;
  }

  // ── Arranque de la página ─────────────────────────────────────────────────
  async function sesionQuePideLaURL(parametros) {
    const id = parametros.get('repetir') || parametros.get('retomar');
    if (!id) return null;
    if (id === 'enlace') {
      const fragmento = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
      const empaquetada = fragmento.get('sesion');
      if (!empaquetada) return null;
      try {
        const leida = JSON.parse(await descomprimir(empaquetada));
        // Sin validar, con retomar se guardaba tal cual como sesión en curso y un `gestos` que no fuera lista
        // reventaba en arrancar(): el cuaderno se quedaba sin sesión en esa página.
        if (!esSesionValida(leida)) throw new Error('el enlace no trae una sesión de Ravero');
        return leida;
      } catch (error) { window.RedDeFallos?.avisar(error, 'CuadernoDeSesion: enlace roto'); return null; }
    }
    const porAbrir = leerJSON('ravero.sesionPorAbrir');
    if (porAbrir && porAbrir.id === id) return porAbrir;
    return buscar(id);
  }

  function cuandoElMotorEsteListo(hacer, intentos = 0) {
    const estado = window.state;
    const listo = estado && typeof estado === 'object' && typeof window.setAutoComposerGenre === 'function'
      && (Number(estado.autoComposerSongCounter) || 0) > 0;
    if (listo) { hacer(); return; }
    if (intentos < 240) setTimeout(() => cuandoElMotorEsteListo(hacer, intentos + 1), 250);
  }

  async function arrancar() {
    if (window.CUADERNO_DE_SESION === false) return;
    const parametros = new URLSearchParams(window.location.search);
    const pedida = await sesionQuePideLaURL(parametros);
    const modo = parametros.get('retomar') ? 'retomar' : (parametros.get('repetir') ? 'repetir' : null);
    // La de la página anterior pasa a «la última» (para retomarla), salvo que esta página la continúe.
    const enCursoAnterior = leerJSON(CLAVE_EN_CURSO);
    if (enCursoAnterior && Array.isArray(enCursoAnterior.gestos) && !(modo === 'retomar' && pedida && enCursoAnterior.id === pedida.id)) {
      const yaSono = enCursoAnterior.fin && enCursoAnterior.inicio && enCursoAnterior.fin.cancion !== undefined;
      if (yaSono) escribirJSON(CLAVE_ANTERIOR, enCursoAnterior);
    }
    if (!activo()) return;

    // Los límites del público de esa sesión (qué ejes y cuánto pueden empujar los invitados).
    if (pedida && pedida.limites && pedida.limites.publico && window.Timon) window.Timon.fijarLimitesDelPublico(pedida.limites.publico);
    if (pedida && modo === 'retomar') {
      sesion = pedida;
      sesion.retomas = (sesion.retomas || []).concat([{ en: new Date().toISOString(), cancion: (pedida.fin || {}).cancion }]);
      cuandoElMotorEsteListo(() => { aplicarPalancas(pedida.palancas || pedida.palancasIniciales); avisar('retomada', sesion); guardarEnCurso(); });
    } else if (pedida && modo === 'repetir') {
      sesion = Object.assign(sesionNueva(), { id: pedida.id, nombre: pedida.nombre || '', semilla: pedida.semilla, inicio: pedida.inicio, palancasIniciales: pedida.palancasIniciales, guion: pedida.guion, limites: pedida.limites });
      repeticion = { gestos: (pedida.gestos || []).slice().sort((a, b) => (a.c - b.c) || (a.k - b.k) || ((Number(a.p) || 0) - (Number(b.p) || 0))), indice: 0 };
      cuandoElMotorEsteListo(() => {
        aplicarPalancas(pedida.palancasIniciales);
        if (pedida.guion && window.GuionDeSesion) window.GuionDeSesion.empezar(pedida.guion);
        avisar('repitiendo', sesion);
      });
    } else {
      sesion = sesionNueva();
    }
    cuandoElMotorEsteListo(() => {
      if (!sesion.palancasIniciales) sesion.palancasIniciales = fotoDePalancas();
      guardarEnCurso();
    });
    // El inicio se apunta en el primer compás compuesto: ahí ya se sabe el género y la canción de partida.
    if (!sesion.inicio) {
      const esperarAlPrimerCompas = (intentos = 0) => {
        const punto = window.SemillaDeSesion && window.SemillaDeSesion.puntoDePartida();
        if (punto && punto.genero) { sesion.inicio = punto; guardarEnCurso(); return; }
        if (intentos < 2400) setTimeout(() => esperarAlPrimerCompas(intentos + 1), 500);
      };
      esperarAlPrimerCompas();
    }
    document.addEventListener('click', alHacerClic, true);
    document.addEventListener('input', alCambiar, true);
    document.addEventListener('change', alCambiar, true);
    window.addEventListener('pagehide', guardarEnCurso);
    setInterval(guardarEnCurso, 20000);   // lo que se lleve un cierre sin pagehide, como mucho 20 s
  }

  function avisar(tipo, detalle) {
    document.dispatchEvent(new CustomEvent('ravero:sesion', { detail: { tipo, detalle } }));
  }

  window.CuadernoDeSesion = {
    apuntar, antesDelPaso, guardarComo, borrar, buscar, misSesiones, ultima, abrir, enlaceConLaSesion,
    exportarArchivo, importarArchivo, fotoDePalancas, aplicarPalancas,
    actual: () => sesion,
    repitiendo: () => Boolean(repeticion),
    tomarElMando,
    FORMATO,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { arrancar(); }, { once: true });
  else setTimeout(() => { arrancar(); }, 0);
})();
