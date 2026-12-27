/**
 * RAVERO COMPOSER — la interfaz mínima del motor como producto (P1 del plan
 * docs/PLAN-MOTOR-LIBRERIA-2026-09-16.md): género, semilla, compases → componer, descargar el
 * .mid y ENVIARLO POR WEB MIDI a tempo al puerto que elija el usuario (un puerto virtual —
 * loopMIDI, IAC, ALSA— lo lleva al DAW como si fuera un teclado).
 *
 * Vive en su propia página (dist/motor/composer.html, generada por scripts/motor/build-motor.js)
 * sobre el bundle del motor. Se carga también en index.html por el manifest, donde NO hace nada:
 * solo actúa si existe #ravero-composer. Un namespace, sin funciones sueltas.
 */
(function () {
  'use strict';

  const PASOS_POR_COMPAS = 16;
  const CANAL_BATERIA = 9; // canal 10 GM (0-indexado)
  const ES_BATERIA = /(kick|snare|hihat|hat|clap|tom|perc|cymbal|ride|crash|drum|808|909|shaker|cowbell|conga|bongo)/i;
  // Mapa GM mínimo para pistas de batería (el mismo criterio que src/export/midi-export.js).
  const NOTA_GM = [['kick', 36], ['snare', 38], ['clap', 39], ['hihat', 42], ['hat', 42], ['tom', 45], ['ride', 51], ['crash', 49], ['shaker', 70], ['cowbell', 56], ['conga', 63], ['bongo', 60], ['perc', 37]];

  const estado = {
    cancion: null,
    accesoMidi: null,
    salida: null,
    temporizadores: [],
    notasSonando: new Set(),
    reproduciendo: false,
    escuchando: false,
    relojFaders: null,
    // El motor arrastra estado de una canción a la siguiente (receta, cara, plan, transición de
    // género a medias, barajas…): la segunda canción de la página NO es la que daría esa semilla.
    // Por eso cada canción se compone en una página recién cargada; ver recargarParaComponer.
    motorUsado: false,
  };

  const $ = (id) => document.getElementById(id);

  function notaDeBateria(idPista) {
    const bajo = String(idPista || '').toLowerCase();
    for (const [clave, nota] of NOTA_GM) if (bajo.includes(clave)) return nota;
    return 37;
  }

  function canalDePista(idPista, mapa) {
    if (ES_BATERIA.test(idPista)) return CANAL_BATERIA;
    if (!mapa.has(idPista)) {
      // Canales 1..9 y 11..16 para las melódicas, en orden de aparición.
      const usados = mapa.size;
      const canal = usados < 9 ? usados : usados + 1;
      mapa.set(idPista, Math.min(15, canal));
    }
    return mapa.get(idPista);
  }

  /** Eventos MIDI absolutos (ms desde el inicio) a partir de la canción del motor. */
  function eventosDeLaCancion(cancion) {
    const msPorPaso = (60 / (Number(cancion.tempo) || 120)) * 1000 / 4;
    const finEnMs = cancion.compases * PASOS_POR_COMPAS * msPorPaso;   // el arrangement sigue tras el último compás pedido
    const mapaCanales = new Map();
    const eventos = [];
    for (const pista of cancion.pistas) {
      if (!pista.escrita || !pista.notas.length) continue;
      const canal = canalDePista(pista.id, mapaCanales);
      const esBateria = canal === CANAL_BATERIA;
      for (const nota of pista.notas) {
        const pasoInicio = pista.inicioCompas * PASOS_POR_COMPAS + nota.inicio + (Number(nota.microDesfase) || 0);
        const tInicio = pasoInicio * msPorPaso;
        if (tInicio >= finEnMs) continue;
        const tFin = Math.min(finEnMs, tInicio + Math.max(1, nota.duracion) * msPorPaso * 0.95);
        const altura = esBateria ? notaDeBateria(pista.id) : Math.max(0, Math.min(127, Math.round(nota.midi)));
        const velocidad = Math.max(1, Math.min(127, Math.round(nota.velocidad <= 1 ? nota.velocidad * 127 : nota.velocidad)));
        eventos.push({ t: tInicio, datos: [0x90 | canal, altura, velocidad] });
        eventos.push({ t: tFin, datos: [0x80 | canal, altura, 0] });
      }
    }
    eventos.sort((a, b) => a.t - b.t);
    return eventos;
  }

  // El nombre de un puerto lo pone el sistema o un puerto virtual: no se mete crudo en innerHTML.
  function escaparHtml(texto) {
    return String(texto == null ? '' : texto).replace(/[&<>"']/g, (caracter) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[caracter]));
  }

  function panico() {
    for (const temporizador of estado.temporizadores) clearTimeout(temporizador);
    estado.temporizadores = [];
    if (estado.salida) {
      // Lo ya encolado con marca de tiempo (hasta 2-6 s por delante) salía DESPUÉS del pánico y sus note-off, si caían
      // más allá del lote, no se mandaban nunca: nota colgada en el DAW. Se vacía la cola (Web MIDI) y, por si el
      // puerto no sabe, el «todo fuera» se repite al final del último lote posible.
      try { estado.salida.clear?.(); } catch (_error) { window.RedDeFallos?.anotar(_error, 'composer-ui.js · vaciar la cola MIDI'); }
      const trasElUltimoLote = performance.now() + 6100;
      for (let canal = 0; canal < 16; canal += 1) {
        for (const cuando of [undefined, trasElUltimoLote]) {
          try { estado.salida.send([0xB0 | canal, 123, 0], cuando); } catch (_error) { window.RedDeFallos?.anotar(_error, 'composer-ui.js · panico'); /* puerto cerrado */ }
          try { estado.salida.send([0xB0 | canal, 120, 0], cuando); } catch (_error) { window.RedDeFallos?.anotar(_error, 'composer-ui.js · panico'); /* puerto cerrado */ }
        }
      }
    }
    estado.reproduciendo = false;
    if (!estado.escuchando) pintarEstado('Parado.');
  }

  /** Envía la canción al puerto elegido, por lotes de 2 s con marca de tiempo del propio Web MIDI. */
  function enviarPorMidi() {
    if (!estado.cancion) return pintarEstado('Primero compón algo.');
    if (!estado.salida) return pintarEstado('Elige un puerto MIDI de salida.');
    panico();
    const eventos = eventosDeLaCancion(estado.cancion);
    if (!eventos.length) return pintarEstado('La canción no tiene notas que enviar.');
    const origen = performance.now() + 200;
    // En la app de escritorio el pulso lo lleva el hilo de Rust, así que se le puede dar material
    // con mucho adelanto: con la ventana minimizada (mirando el DAW) el WebView frena los
    // temporizadores, y con 2 s de colchón los eventos llegaban tarde y salían en ráfaga.
    const LOTE_MS = typeof estado.salida.invocar === 'function' ? 6000 : 2000;
    const CADA_LOTE_MS = 1000;
    let indice = 0;
    estado.reproduciendo = true;
    const programarLote = () => {
      if (!estado.reproduciendo) return;
      const ahora = performance.now();
      const horizonte = ahora - origen + LOTE_MS;
      while (indice < eventos.length && eventos[indice].t <= horizonte) {
        const evento = eventos[indice];
        try { estado.salida.send(evento.datos, origen + evento.t); } catch (error) { pintarEstado(`Error enviando MIDI: ${error.message}`); }
        indice += 1;
      }
      if (indice < eventos.length) {
        estado.temporizadores.push(setTimeout(programarLote, CADA_LOTE_MS));
      } else {
        const fin = origen + eventos[eventos.length - 1].t - performance.now() + 100;
        estado.temporizadores.push(setTimeout(() => { estado.reproduciendo = false; pintarEstado('Enviado entero.'); }, Math.max(0, fin)));
      }
      pintarEstado(`Enviando por MIDI… ${Math.round((indice / eventos.length) * 100)} %`);
    };
    programarLote();
    return undefined;
  }

  /** Toca la canción con los instrumentos de Ravero en el propio navegador. */
  function escuchar() {
    if (!estado.cancion) return pintarEstado('Primero compón algo.');
    if (typeof window.start !== 'function' || typeof window.setAutoComposerEnabled !== 'function') return pintarEstado('Esta build no trae el transporte.');
    // El AutoDJ se APAGA: si siguiera encendido compondría otra canción encima mientras suena.
    // Con el AutoDJ apagado el secuenciador toca los clips del arrangement tal cual están.
    pararTodo();
    window.setAutoComposerEnabled(false);
    window.state.playbackStepCounter = 0;
    aplicarFaders(0);
    try { window.start({ source: 'composer' }); } catch (error) { return pintarEstado(`No arranca: ${error.message}`); }
    estado.escuchando = true;
    // Los faders grabados por compás (ver Motor.componer) se reponen al cambiar de compás.
    let compasAplicado = 0;
    estado.relojFaders = setInterval(() => {
      const compas = Math.floor((Number(window.state.playbackStepCounter) || 0) / PASOS_POR_COMPAS);
      if (compas !== compasAplicado) { compasAplicado = compas; aplicarFaders(compas); }
      if (estado.cancion && compas >= estado.cancion.compases) { pararTodo(); pintarEstado('Fin de la canción.'); }
    }, 20); // por debajo de un paso: el patrón del compás tiene que llegar antes de su primer golpe
    return pintarEstado('Sonando en el navegador…');
  }

  function aplicarFaders(compas) {
    const lista = estado.cancion && estado.cancion.fadersPorCompas;
    if (!Array.isArray(lista) || !lista.length) return;
    window.Motor.reponerCompas(lista[Math.min(lista.length - 1, Math.max(0, compas))]);
  }

  function pararTodo() {
    if (estado.relojFaders) { clearInterval(estado.relojFaders); estado.relojFaders = null; }
    if (estado.escuchando && typeof window.stop === 'function') {
      try { window.stop(); } catch (_error) { /* ya parado */ }
    }
    estado.escuchando = false;
    if (window.state) window.state.playing = false;
    panico();
  }

  /** Render offline de la canción tal cual está (AutoDJ apagado) y descarga del .wav. */
  async function descargarWav() {
    if (!estado.cancion) return pintarEstado('Primero compón algo.');
    if (typeof window.exportarCancionOffline !== 'function') return pintarEstado('Esta build no trae el export offline.');
    pararTodo();
    const boton = $('rcWav');
    boton.disabled = true;
    const segundos = Math.max(5, Math.ceil(estado.cancion.compases * 4 * (60 / (Number(estado.cancion.tempo) || 120))) + 2);
    try {
      const informe = await window.exportarCancionOffline({ segundos, stems: false, componer: false, fadersPorCompas: estado.cancion.fadersPorCompas, onStatus: (texto) => pintarEstado(`Render: ${texto}`) });
      if (informe && informe.error) return pintarEstado(`No se pudo renderizar: ${informe.error}`);
      const master = (informe && informe.archivos || []).find((a) => /master/i.test(a.clave || '')) || (informe && informe.archivos || [])[0];
      if (master && master.mudo) return pintarEstado('El render salió mudo. ¿Se cargaron los bancos?');
      return pintarEstado(`Descargado el .wav (${segundos} s).`);
    } catch (error) {
      return pintarEstado(`Error al renderizar: ${error.message}`);
    } finally {
      boton.disabled = false;
    }
  }

  function descargarMidi() {
    if (!estado.cancion) return pintarEstado('Primero compón algo.');
    const blob = window.Motor.aMidi();
    if (!blob) return pintarEstado('El escritor MIDI no devolvió nada.');
    const nombre = `ravero-${estado.cancion.genero}-${estado.cancion.semilla ?? 'azar'}-${estado.cancion.compases}c.mid`;
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url; enlace.download = nombre; document.body.appendChild(enlace); enlace.click();
    setTimeout(() => { URL.revokeObjectURL(url); enlace.remove(); }, 1000);
    return pintarEstado(`Descargado ${nombre}.`);
  }

  /**
   * La promesa del producto es «misma semilla + género + cara + compases = misma canción». Con
   * una canción ya compuesta en esta página el motor está sucio (medido el 29-09: house tras celtic,
   * o incluso house tras house, sale otra canción), así que la siguiente se pide a una página nueva
   * con la petición en la URL. Es más robusto que perseguir cada rincón de estado que se hereda.
   */
  function recargarParaComponer(peticion) {
    const direccion = new URL(window.location.href);
    direccion.searchParams.set('genero', peticion.genero);
    if (peticion.cara) direccion.searchParams.set('cara', peticion.cara);
    else direccion.searchParams.delete('cara');
    direccion.searchParams.set('semilla', String(peticion.semilla));
    direccion.searchParams.set('compases', String(peticion.compases));
    if (estado.salida && estado.salida.id) direccion.searchParams.set('puerto', estado.salida.id);
    direccion.searchParams.set('componer', '1');
    pintarEstado('Preparando una página limpia para que la semilla dé siempre la misma canción…');
    window.location.assign(direccion.toString());
  }

  async function componer() {
    pararTodo();
    const genero = $('rcGenero').value;
    const cara = $('rcCara') ? $('rcCara').value : '';
    // Sin semilla no hay canción que recuperar: se sortea una y se enseña, para que siempre se pueda
    // volver a pedir la misma.
    if (!/^\d+$/.test($('rcSemilla').value.trim())) $('rcSemilla').value = String(Math.floor(Math.random() * 1e9));
    const semillaTexto = $('rcSemilla').value.trim();
    const compases = Math.max(4, Math.min(256, Number($('rcCompases').value) || 64));
    if (estado.motorUsado) {
      recargarParaComponer({ genero, cara, semilla: Number(semillaTexto), compases });
      return;
    }
    const boton = $('rcComponer');
    boton.disabled = true;
    pintarEstado(`Preparando ${genero} (bancos, batería)…`);
    try {
      // Sin red (Max for Live, app de escritorio: build-m4l.js) los samples no llegan nunca y preparar
      // esperaba 60 s por ellos en cada canción. El MIDI no depende de los samples; lo vigila
      // `npm run check:sinred`, que exige la misma canción que con red.
      const sinRed = Boolean(window.__RAVERO_SIN_RED__);
      const preparacion = await window.Motor.preparar(genero, sinRed ? { tiempoMaximoMs: 60000, bancos: [], bateria: false } : { tiempoMaximoMs: 60000 });
      if (preparacion.faltan.length) pintarEstado(`Aviso: sin cargar ${preparacion.faltan.join(', ')}. Componiendo igual…`);
      else pintarEstado('Componiendo…');
      await new Promise((resolver) => setTimeout(resolver, 30)); // que se pinte el estado antes del trabajo síncrono
      const peticion = { genero, compases, completa: true };
      if (cara) peticion.cara = cara;
      if (semillaTexto !== '' && Number.isFinite(Number(semillaTexto))) peticion.semilla = Number(semillaTexto);
      estado.motorUsado = true;
      const cancion = window.Motor.componer(peticion);
      estado.cancion = cancion;
      const pistasEscritas = cancion.pistas.filter((p) => p.escrita && p.notas.length);
      const porPista = {};
      for (const p of pistasEscritas) porPista[p.id] = (porPista[p.id] || 0) + p.notas.length;
      // Línea a línea: traducido de una vez perdería los saltos (por eso el <pre> lleva translate="no").
      $('rcResumen').textContent = [
        `${cancion.genero} · cara ${cancion.cara || '—'} · ${cancion.tempo} BPM · escala ${cancion.escala || '—'}`,
        `${cancion.compases} compases · ${cancion.huella.notas} notas · huella ${cancion.huella.hash}${cancion.semilla !== null ? ` · semilla ${cancion.semilla}` : ' · sin semilla'}`,
        Object.entries(porPista).map(([id, n]) => `${id} ${n}`).join(' · '),
        cancion.errores.length ? `avisos: ${cancion.errores.slice(0, 2).join(' | ')}` : '',
      ].filter(Boolean).map((linea) => (window.IdiomaRavero ? window.IdiomaRavero.t(linea) : linea)).join('\n');
      $('rcDescargar').disabled = false;
      $('rcEscuchar').disabled = false;
      $('rcWav').disabled = false;
      $('rcEnviar').disabled = !estado.salida;
      pintarEstado('Lista.');
    } catch (error) {
      pintarEstado(`Error al componer: ${error.message}`);
    } finally {
      boton.disabled = false;
    }
  }

  /**
   * SALIDA A MAX (Max for Live, escalón P2): dentro de `jweb` no hay Web MIDI, pero sí
   * `window.max.outlet`. Se presenta como un puerto más, con el mismo `send(bytes, marcaMs)` que
   * Web MIDI: cada evento sale como lista `midi status d1 d2 retardoMs` y en el patch un [pipe]
   * lo retiene hasta su instante (el reloj de Max, no el de la página). `panico` vacía el pipe.
   */
  function puertoDeMax() {
    if (typeof window.max !== 'object' || !window.max || typeof window.max.outlet !== 'function') return null;
    return {
      id: 'max', name: 'Max for Live (salida del dispositivo)',
      send(datos, marcaMs) {
        const retardoMs = Number.isFinite(marcaMs) ? Math.max(0, Math.round(marcaMs - performance.now())) : 0;
        // Mensajes de canal 0xB0 123/120 (all notes off / all sound off) son el pánico: vacían el pipe.
        if ((datos[0] & 0xF0) === 0xB0 && (datos[1] === 123 || datos[1] === 120)) window.max.outlet('panico');
        window.max.outlet('midi', datos[0], datos[1], datos[2] || 0, retardoMs);
      },
    };
  }

  // La salida de la app de escritorio (Tauri) vive en composer-midi-de-escritorio.js.
  const midiDeEscritorio = window.ComposerMidiDeEscritorio.crear({ estado, pintarEstado, panico, $ });
  const puertoDeTauri = midiDeEscritorio.puertoDeTauri;
  const conectarMidiDeTauri = midiDeEscritorio.conectarMidiDeTauri;

  async function conectarMidi(puertoPreferido) {
    const selector = $('rcPuerto');
    const tauri = puertoDeTauri();
    if (tauri) {
      await conectarMidiDeTauri(tauri, selector, puertoPreferido);
      return;
    }
    const max = puertoDeMax();
    if (max) {
      estado.salida = max;
      selector.innerHTML = `<option value="max">${max.name}</option>`;
      selector.disabled = true;
      $('rcEnviar').disabled = !estado.cancion;
      return;
    }
    if (!navigator.requestMIDIAccess) {
      selector.innerHTML = '<option value="">Este navegador no tiene Web MIDI (usa Chrome, Edge o Firefox 108+)</option>';
      return;
    }
    try {
      estado.accesoMidi = await navigator.requestMIDIAccess({ sysex: false });
    } catch (error) {
      selector.innerHTML = `<option value="">Sin permiso MIDI: ${error.message}</option>`;
      return;
    }
    const refrescar = () => {
      const salidas = [...estado.accesoMidi.outputs.values()];
      selector.innerHTML = '<option value="">— sin salida MIDI —</option>'
        + salidas.map((s) => `<option value="${escaparHtml(s.id)}">${escaparHtml(s.name)}${s.manufacturer ? ` (${escaparHtml(s.manufacturer)})` : ''}</option>`).join('');
      if (!estado.salida && puertoPreferido) estado.salida = estado.accesoMidi.outputs.get(puertoPreferido) || null;
      if (estado.salida && !salidas.some((s) => s.id === estado.salida.id)) estado.salida = null;
      if (estado.salida) selector.value = estado.salida.id;
    };
    refrescar();
    estado.accesoMidi.onstatechange = refrescar;
    selector.addEventListener('change', () => {
      panico();
      estado.salida = estado.accesoMidi.outputs.get(selector.value) || null;
      $('rcEnviar').disabled = !(estado.salida && estado.cancion);
    });
  }

  function pintarEstado(texto) {
    const nodo = $('rcEstado');
    if (nodo) nodo.textContent = texto;
  }

  function iniciar() {
    const raiz = $('ravero-composer');
    if (!raiz || !window.Motor) return;
    const selector = $('rcGenero');
    const generos = window.Motor.generos();
    selector.innerHTML = generos.map((g) => `<option value="${g.id}">${g.id}${g.tempo ? ` · ${g.tempo.min}-${g.tempo.max} BPM` : ''}</option>`).join('');
    if (generos.some((g) => g.id === 'house')) selector.value = 'house';
    // Caras del género elegido: la misma lista que el selector de la app (recetasDelGenero).
    const poblarCaras = () => {
      const selCara = $('rcCara');
      if (!selCara) return;
      const entrada = generos.find((g) => g.id === selector.value);
      const caras = (entrada && entrada.caras) || [];
      selCara.innerHTML = `<option value="">${caras.length ? 'cara: auto (sorteo)' : 'cara: (este género no tiene)'}</option>`
        + caras.map((c) => `<option value="${c}">${c}</option>`).join('');
      selCara.disabled = !caras.length;
    };
    poblarCaras();
    selector.addEventListener('change', poblarCaras);
    $('rcComponer').addEventListener('click', componer);
    $('rcDescargar').addEventListener('click', descargarMidi);
    $('rcEnviar').addEventListener('click', enviarPorMidi);
    $('rcParar').addEventListener('click', pararTodo);
    $('rcEscuchar').addEventListener('click', escuchar);
    $('rcWav').addEventListener('click', descargarWav);
    $('rcAzar').addEventListener('click', () => { $('rcSemilla').value = String(Math.floor(Math.random() * 1e9)); });
    const pedida = new URL(window.location.href).searchParams;
    if (pedida.get('genero') && generos.some((g) => g.id === pedida.get('genero'))) {
      selector.value = pedida.get('genero');
      poblarCaras();
    }
    if (pedida.get('cara') && $('rcCara')) $('rcCara').value = pedida.get('cara');
    if (pedida.get('semilla')) $('rcSemilla').value = pedida.get('semilla');
    if (pedida.get('compases')) $('rcCompases').value = pedida.get('compases');
    const conexion = conectarMidi(pedida.get('puerto') || '');
    pintarEstado(`Motor ${window.Motor.VERSION} · ${generos.length} géneros. Elige, siembra y compón.`);
    if (pedida.get('componer') === '1') {
      // Recargar esta dirección no debe volver a componer sola: se quita la orden y se compone una vez.
      const sinOrden = new URL(window.location.href);
      sinOrden.searchParams.delete('componer');
      window.history.replaceState(null, '', sinOrden.toString());
      conexion.finally(componer);
    }
  }

  window.ComposerUI = Object.freeze({ iniciar, componer, escuchar, pararTodo, descargarWav, descargarMidi, enviarPorMidi, panico, eventosDeLaCancion, cancionActual: () => estado.cancion });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
