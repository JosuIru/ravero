/**
 * MÁQUINAS RÍTMICAS — prensa, motor y robot oxidado tocando su ritmo en algunas caras de industrial (2026-10-15).
 * ============================================================================
 * El usuario, con una prensa hidráulica en YouTube: «un sonido que me gustaría para industrial, como un
 * traqueteo» → «me gusta el sonido y el ritmo y la idea, pero no busco eso mismo; solo en algunas caras
 * (rhythmic-noise, warehouse-dark, machine-techno) y otros ritmos tipo motor, prensa, robot oxidado».
 *
 * Ya había maquinaria en industrial (industrial-texture.js: motor, locomotora, martillo, sierra, sirena), pero
 * como EVENTOS sueltos cada pocos compases. Esto es otra cosa: una CAPA RÍTMICA que toca todo el tramo, como el
 * traqueteo de la prensa, con sonidos fabricados offline (scripts/build/generar-maquinas.py → assets/maquinas/).
 *
 * El ritmo de cada máquina (16 pasos por compás, ciclos de dos compases):
 *   prensa   ráfagas de golpes separados como una corchea con puntillo (medido en la prensa: ~320 ms), que
 *            frena dentro de la ráfaga (cada golpe llega un poco más tarde) y cierra con el siseo hidráulico;
 *            el segundo compás, ráfaga corta y aire.
 *   motor    chug en corcheas con los acentos del orden de encendido y un régimen que no está quieto (el
 *            tiempo se mece unos milisegundos), y fantasmas en semicorchea.
 *   robot    golpes de chapa en 2 y 4 (el servo que llega) y chirridos en sitios que no se esperan, distintos
 *            cada compás; a veces el golpe repite (la pieza suelta).
 * La irregularidad es deliberada y DETERMINISTA (hash de canción, compás y paso): la misma canción suena igual.
 *
 * Por cara, dos máquinas que se alternan por canción. Por fase: entra en el groove, llena build/peak/final,
 * calla en el break y deja solo golpes sueltos en intro y outro. Va al bus de música con un envío a la nave
 * (getIndustrialCavernReverbSend). Se engancha por PASO desde run-sequencer-step (directo y render offline).
 * Calla en las pistas aisladas del export (ELECTRONIC_PERC = false, como la percusión secundaria).
 *
 * Knobs: window.MAQUINAS_RITMICAS = false · MAQUINAS_RITMICAS_GAIN (def 0,5) ·
 *        MAQUINAS_FORZAR = 'prensa' | 'motor' | 'robot' (para oírlas a propósito).
 */
(function () {
  'use strict';

  const MAQUINAS_POR_CARA = {
    'industrial:rhythmic-noise': ['prensa', 'robot'],
    'industrial:warehouse-dark': ['prensa', 'motor'],
    'industrial:machine-techno': ['motor', 'robot'],
  };
  const RUTA = 'assets/maquinas/';
  const ARCHIVOS = []
    .concat(...['prensa-golpe', 'motor-golpe', 'robot-golpe'].map((pieza) => [1, 2, 3].flatMap((capa) => [1, 2].map((alternancia) => `${pieza}-v${capa}-${alternancia}`))))
    .concat(['prensa-siseo-1', 'prensa-siseo-2', 'robot-chirrido-1', 'robot-chirrido-2', 'robot-chirrido-3', 'robot-chirrido-4']);
  // Un AudioBuffer vale en cualquier contexto (el del directo y el OfflineAudioContext del export): una sola caché.
  const buffers = new Map();   // nombre → AudioBuffer
  let cargaEnCurso = null;
  const contadores = { golpes: 0, porMaquina: {} };

  // Hash entero estable → [0, 1): la irregularidad de la máquina, igual en cada escucha de la misma canción.
  function azar(...partes) {
    let h = 2166136261;
    for (const parte of partes) {
      h ^= Math.round(Number(parte) || 0) + 0x9e3779b9;
      h = Math.imul(h, 16777619) >>> 0;
    }
    return (h % 100000) / 100000;
  }

  function cargar(ctx) {
    if (!cargaEnCurso && ctx) {
      cargaEnCurso = Promise.all(ARCHIVOS.map((nombre) => fetch(RUTA + nombre + '.wav', { cache: 'force-cache' })
        .then((respuesta) => { if (!respuesta.ok) throw new Error(nombre + ' ' + respuesta.status); return respuesta.arrayBuffer(); })
        .then((datos) => ctx.decodeAudioData(datos))
        .then((buffer) => { buffers.set(nombre, buffer); })
        .catch((error) => window.RedDeFallos?.avisar(error, 'máquinas rítmicas: cargar ' + nombre))))
        .then(() => {
          // Si faltó alguno (corte de red), ese golpe callaba toda la sesión: se vuelve a pedir a los 15 s.
          if (buffers.size < ARCHIVOS.length) setTimeout(() => { cargaEnCurso = null; }, 15000);
        });
    }
    return buffers;
  }
  window.CajaNegraDelMotor?.registrarMedidor('maquinasRitmicas', () => {
    let megas = 0;
    for (const buffer of buffers.values()) megas += window.CajaNegraDelMotor.megasDeBuffer(buffer);
    return megas;
  });

  // EL EXPORT LAS ESPERA (offline-song-export, junto a los kits de batería): compone y programa las notas antes de
  // renderizar, y sin esto los golpes encontraban la caché vacía y callaban (medido: 0 golpes en el primer render).
  function precargarParaExport(genero) {
    if (window.MAQUINAS_RITMICAS === false || String(genero || '').toLowerCase() !== 'industrial') return Promise.resolve(false);
    const ctx = window.audioCtx;
    if (!ctx) return Promise.resolve(false);
    cargar(ctx);
    return Promise.race([cargaEnCurso.then(() => true), new Promise((listo) => setTimeout(() => listo(false), 15000))]);
  }

  function caraActual() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    return genero + ':' + String((receta && receta.name) || '').toLowerCase();
  }

  function maquinaDeLaCancion() {
    const forzada = String(window.MAQUINAS_FORZAR || '');
    if (/^(prensa|motor|robot)$/.test(forzada) && String(window.state?.autoComposerGenre || '').toLowerCase() === 'industrial') return forzada;
    // El break de máquinas del hard techno (baraja de breaks, duros-que-respiran.js): una de las tres por canción.
    if (window.BarajaDeBreaks?.tipoDeBreak?.() === 'maquinas') {
      return ['prensa', 'motor', 'robot'][Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0)) % 3];
    }
    const dos = MAQUINAS_POR_CARA[caraActual()];
    if (!dos) return null;
    const cancion = Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    return dos[cancion % 2];
  }

  // Densidad por fase: 1 = todo el patrón, 0,35 = golpes sueltos, 0 = calla.
  function presenciaEnLaFase() {
    const fase = String(window.state?.autoComposerMacroPhase || 'groove');
    // En el hard techno solo tocan su break (y lo tocan entero).
    if (window.BarajaDeBreaks?.tipoDeBreak?.() === 'maquinas') return fase === 'break' ? 1 : 0;
    if (/^(break)$/.test(fase)) return 0;
    if (/^(intro|outro)$/.test(fase)) return 0.35;
    return 1;
  }

  // [paso, fuerza 0-1, pieza, retraso en ms] del compás `compas` (posición en el ciclo de dos compases).
  function golpesDelCompas(maquina, compas, cancion) {
    const primero = compas % 2 === 0;
    const golpes = [];
    if (maquina === 'prensa') {
      // La ráfaga frena: cada golpe llega un poco más tarde que el anterior (el pistón que pierde fuerza).
      const pasos = primero ? [0, 3, 6, 9, 12] : [0, 3, 6];
      pasos.forEach((paso, orden) => {
        const fuerza = orden === 0 ? 1 : 0.62 + 0.18 * azar(cancion, compas, paso, 1);
        golpes.push([paso, fuerza, 'prensa-golpe', orden * (4 + 6 * azar(cancion, compas, paso, 2))]);
      });
      golpes.push([primero ? 14 : 9, 0.7, 'prensa-siseo', 0]);
    } else if (maquina === 'motor') {
      const ORDEN_DE_ENCENDIDO = [1, 0.5, 0.8, 0.45];
      for (let paso = 0; paso < 16; paso += 2) {
        const meceo = 7 * Math.sin((compas * 16 + paso) * 0.23 + cancion);   // el régimen no está quieto
        golpes.push([paso, ORDEN_DE_ENCENDIDO[(paso / 2) % 4], 'motor-golpe', Math.max(0, meceo)]);
      }
      for (const paso of [7, 15]) if (azar(cancion, compas, paso, 3) < 0.6) golpes.push([paso, 0.3, 'motor-golpe', 0]);
    } else if (maquina === 'robot') {
      golpes.push([4, 0.95, 'robot-golpe', 0], [12, 0.85, 'robot-golpe', 0]);
      if (azar(cancion, compas, 4) < 0.3) golpes.push([5, 0.4, 'robot-golpe', 12]);   // la pieza suelta repite
      const huecos = [1, 6, 9, 10, 13, 15];
      const cuantos = 1 + Math.floor(azar(cancion, compas, 5) * 2.4);
      for (let i = 0; i < cuantos; i += 1) {
        const paso = huecos[Math.floor(azar(cancion, compas, 6, i) * huecos.length)];
        golpes.push([paso, 0.5 + 0.4 * azar(cancion, compas, paso, 7), 'robot-chirrido', 18 * azar(cancion, compas, paso, 8)]);
      }
    }
    return golpes;
  }

  function nombreDeArchivo(pieza, fuerza, alternancia) {
    if (pieza === 'prensa-siseo') return 'prensa-siseo-' + (1 + (alternancia % 2));
    if (pieza === 'robot-chirrido') return 'robot-chirrido-' + (1 + (alternancia % 4));
    const capa = fuerza > 0.8 ? 3 : (fuerza > 0.55 ? 2 : 1);
    return pieza + '-v' + capa + '-' + (1 + (alternancia % 2));
  }

  const salidaPorCtx = new WeakMap();
  function salida(ctx) {
    let nodo = salidaPorCtx.get(ctx);
    if (nodo) return nodo;
    nodo = ctx.createGain();
    // Con ?solo=maquinas el bus va amordazado para las capas sueltas (solo-por-url.js): ellas piden el de verdad.
    // Se mira la URL y no state.soloed: al dar play la app vacía los solos y esta salida se crea UNA vez.
    const enSolo = Boolean(window.SoloPorUrl && window.SoloPorUrl.pistas.includes('maquinas'));
    const pedido = window.busDelContexto ? window.busDelContexto(ctx, window.musicBus, window.masterBus) : null;
    const destino = enSolo ? window.SoloPorUrl.sinMordaza(pedido) : pedido;
    if (!destino) return null;
    nodo.connect(destino);
    const nave = typeof window.getIndustrialCavernReverbSend === 'function' ? window.getIndustrialCavernReverbSend() : null;
    if (nave && nave.context === ctx) { const envio = ctx.createGain(); envio.gain.value = 0.35; nodo.connect(envio); envio.connect(nave); }
    salidaPorCtx.set(ctx, nodo);
    return nodo;
  }

  // `pasoAbsoluto`: el paso dentro de la canción (run-sequencer-step); el ciclo de dos compases cuenta desde ahí.
  function paso(numeroDePaso, cuando, pasoAbsoluto) {
    if (window.MAQUINAS_RITMICAS === false || window.ELECTRONIC_PERC === false) return;
    const estado = window.state;
    if (!estado || !estado.autoComposerEnabled || estado.__songFinalTacet) return;
    // Van directas al bus, sin canal propio: el solo de pistas no las callaría. Respetan el solo a mano
    // («maquinas» es su nombre de pista para ?solo=, así escucha.html las puede oír solas).
    if (estado.soloed && estado.soloed.size > 0 && !estado.soloed.has('maquinas')) return;
    const maquina = maquinaDeLaCancion();
    if (!maquina) return;
    const ctx = window.audioCtx;
    if (!ctx || !Number.isFinite(Number(cuando))) return;
    cargar(ctx);
    const pasosPorCompas = Number(window.STEPS) || 16;
    const pasoDelCompas = ((Math.round(Number(numeroDePaso)) % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
    const compas = Math.floor(Math.max(0, Number(pasoAbsoluto) || Number(estado.playbackStepCounter) || 0) / pasosPorCompas);
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const presencia = presenciaEnLaFase();
    if (!presencia) return;
    const nodoDeSalida = salida(ctx);
    if (!nodoDeSalida) return;
    const pedida = Number(window.MAQUINAS_RITMICAS_GAIN);
    // Solas en el break del hard techno (baraja de breaks) no tienen la mezcla de industrial encima: ×3 (medido: el break
    // de máquinas quedaba a −17,5 dB del total; el de la referencia que respira, a −7).
    const solasEnElBreak = window.BarajaDeBreaks?.tipoDeBreak?.() === 'maquinas' ? 3 : 1;
    nodoDeSalida.gain.value = (Number.isFinite(pedida) ? Math.max(0, Math.min(2, pedida)) : 0.5) * solasEnElBreak;
    for (const [pasoDelGolpe, fuerza, pieza, retrasoMs] of golpesDelCompas(maquina, compas, cancion)) {
      if (pasoDelGolpe !== pasoDelCompas) continue;
      // En intro/outro solo asoman los golpes fuertes, y no todos.
      if (presencia < 1 && (fuerza < 0.75 || azar(cancion, compas, pasoDelGolpe, 9) > presencia)) continue;
      const alternancia = Math.floor(azar(cancion, compas, pasoDelGolpe, 10) * 4);
      const buffer = buffers.get(nombreDeArchivo(pieza, fuerza, alternancia));
      if (!buffer) continue;   // aún cargando: mejor callar que sonar a destiempo
      try {
        const fuente = ctx.createBufferSource();
        fuente.buffer = buffer;
        fuente.playbackRate.value = 1 + (azar(cancion, compas, pasoDelGolpe, 11) - 0.5) * 0.04;   // ninguna máquina golpea igual dos veces
        const nivel = ctx.createGain();
        nivel.gain.value = 0.35 + 0.65 * fuerza;
        fuente.connect(nivel);
        nivel.connect(nodoDeSalida);
        fuente.start(Number(cuando) + Math.max(0, retrasoMs) / 1000);
        fuente.onended = () => { try { fuente.disconnect(); nivel.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'máquinas rítmicas: soltar'); } };
        contadores.golpes += 1;
        contadores.porMaquina[maquina] = (contadores.porMaquina[maquina] || 0) + 1;
      } catch (error) { window.RedDeFallos?.avisar(error, 'máquinas rítmicas: golpe'); }
    }
  }

  function estado() {
    return { maquina: maquinaDeLaCancion(), cara: caraActual(), presencia: presenciaEnLaFase(), golpes: contadores.golpes, porMaquina: Object.assign({}, contadores.porMaquina) };
  }

  window.MaquinasRitmicas = { paso, estado, precargarParaExport };
})();
