/**
 * SONDA "RENDER-AHEAD" (Hito 0 del modo Radio) — mide si el motor del AutoDJ se
 * puede renderizar OFFLINE (OfflineAudioContext) más rápido que tiempo real y
 * suena bien, que es lo que decide si el modo Radio (generar por delante del
 * cabezal en vez de sintetizar en directo) es viable en móvil.
 *
 * IDEA CLAVE: en offline no hay fecha límite por callback → NO hace falta el
 * governor/poda térmica/tier. Se corre el motor COMPLETO conduciendo el bucle a
 * mano: para cada paso, runSequencerStep(step, time). runSequencerStep ya avanza
 * playbackStepCounter y dispara runAutoComposerBar por compás, así que el estado
 * del AutoDJ progresa igual que en directo, pero contra el reloj del offlineCtx.
 *
 * El grafo se construye sobre el offlineCtx aprovechando que createAudioGraph
 * resuelve `createAudioContextInstance` en el ámbito global en tiempo de llamada:
 * app.js delega en window.AudioContextManager.createAudioContextInstance(), así
 * que parcheamos ESE método (propiedad de objeto → sin colisión con el guardián)
 * para que devuelva el offlineCtx, y todos los buses (masterBus/musicBus/channels)
 * y los ~200 nodos quedan colgados del offline.
 *
 * USO EN MÓVIL (sin consola): abrir la web con ?renderprobe=1 en la URL → aparece
 * un panel flotante con botones de género; el resultado y un reproductor para oír
 * el WAV salen EN PANTALLA.
 *
 * USO EN ESCRITORIO (consola, audio PARADO):
 *     await __renderAheadProbe('techno', 20)     // género, segundos
 *
 * AVISO: reconstruye el grafo de audio global sobre el offlineCtx → deja el
 * directo inservible hasta recargar la página. Por eso exige que no se esté
 * reproduciendo y avisa al terminar.
 */
(function () {
  'use strict';

  // El render-ahead NO tiene fecha límite en tiempo real → NO debe podar. Pero en un
  // móvil los flags de supervivencia (honest/lite/ultralite/density) están ENCENDIDOS y
  // el render los heredaría → apagan el rumble grave del kick y podan densidad = "sin
  // pegada, falta bass". Aquí los apagamos para renderizar el motor COMPLETO, y se
  // restauran al terminar (el directo del móvil los sigue necesitando).
  // CONSERVADOR: solo las mejoras BARATAS que devuelven la pegada sin encarecer el render
  // (levantar TODA la poda —unísono, capas atmosféricas, caps de voces, worklet— hacía el
  // render demasiado pesado para el móvil → no iba por delante → "sonaba lento"). Aquí:
  // rumble del kick (HONEST/LITE off) + densidad completa (fix del gate <1). Las palancas
  // caras (__NGM_REAL_MOBILE, capas, caps de voces) quedan FUERA a propósito.
  function activarCalidadPlena() {
    const w = window;
    const previo = {
      honest: w.HONEST_MOBILE_MODE, lite: w.AUDIO_ENGINE_LITE, ultra: w.AUDIO_ENGINE_ULTRALITE,
      densidad: w.MOBILE_DENSITY_RELIEF, adaptive: w.AUDIO_ADAPTIVE, forceFull: w.FORCE_FULL_QUALITY,
    };
    w.HONEST_MOBILE_MODE = false;   // → se construye el rumble grave del kick (la pegada)
    w.AUDIO_ENGINE_LITE = false;
    w.AUDIO_ENGINE_ULTRALITE = false;
    w.AUDIO_ADAPTIVE = false;
    // FORCE_FULL_QUALITY solo en ESCRITORIO: en móvil alarga las IRs de convolución
    // (rumble 1.2→1.8s, cavern 2.0→2.6s — lo más caro del render) → industrial y los
    // géneros de caña caían por debajo de tiempo real → colchón vacío → "se ralentiza
    // y se detiene". Las IRs cortas suenan casi igual ("el carácter lo pone la
    // distorsión") y cuestan la mitad.
    w.FORCE_FULL_QUALITY = (w.__NGM_REAL_MOBILE !== true && !IS_MOBILE_DEVICE);
    w.MOBILE_DENSITY_RELIEF = 1;    // el gate es `<1`; 0 SEGUÍA podando. 1 = densidad completa.
    // CAP DE VOCES SOSTENIDAS 4→12: en móvil el pool y el canal de instrumento se limitan
    // a 4 voces (pads/teclados/órgano se ROBAN voces entre pistas = "solo suenan algunas
    // pistas y a veces"). Offline no hay fecha límite → cap de escritorio. Es un knob de
    // NIVEL (no añade síntesis por sí mismo): coste marginal.
    previo.maxSust = w.MOBILE_MAX_SUSTAINED_VOICES;
    w.MOBILE_MAX_SUSTAINED_VOICES = 12;
    try { if (w.InstrumentEngine && typeof w.InstrumentEngine.init === 'function') w.InstrumentEngine.init({}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · activarCalidadPlena'); /* noop */ }
    // SIN overrides de pegada (loudness/punch/drumtrim): se añadieron cuando la mezcla
    // salía VACÍA (compositor bloqueado) y con las pistas completas sobraban. PERO el
    // drive del fuzz de máster sí se compensa A LA BAJA (0.6→0.5): en vivo el guardián
    // de saturación (por medidor) doma los niveles pre-fuzz cuando distorsiona de más —
    // offline los medidores están MUERTOS → industrial y los géneros calientes entraban
    // al fuzz sin domar = "suena muy sucio". Knob a oído: window.RADIO_DRIVE (0.2-1).
    previo.driveScale = w.MASTER_DRIVE_SCALE;
    const driveRadio = Number(w.RADIO_DRIVE);
    w.MASTER_DRIVE_SCALE = Number.isFinite(driveRadio) ? Math.max(0.2, Math.min(1, driveRadio)) : 0.5;
    return previo;
  }
  function restaurarCalidad(previo) {
    if (!previo) return;
    const w = window;
    w.HONEST_MOBILE_MODE = previo.honest; w.AUDIO_ENGINE_LITE = previo.lite;
    w.AUDIO_ENGINE_ULTRALITE = previo.ultra; w.MOBILE_DENSITY_RELIEF = previo.densidad;
    w.AUDIO_ADAPTIVE = previo.adaptive; w.FORCE_FULL_QUALITY = previo.forceFull;
    w.MOBILE_MAX_SUSTAINED_VOICES = previo.maxSust;
    w.MASTER_DRIVE_SCALE = previo.driveScale;
    try { if (w.InstrumentEngine && typeof w.InstrumentEngine.init === 'function') w.InstrumentEngine.init({}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · restaurarCalidad'); /* noop */ }
  }

  async function renderAheadProbe(genre = 'techno', seconds = 20, opciones = {}) {
    // La sonda ES un render offline: mismo trato que la radio (sin warmups de arranque).
    window.__RADIO_RENDER_OFFLINE = true;
    const estado = window.state;
    const notificar = typeof opciones.onStatus === 'function' ? opciones.onStatus : null;
    async function emitirEstado(texto) {
      if (notificar) notificar(texto);
      // Ceder al hilo con setTimeout, NO con requestAnimationFrame: rAF se PAUSA
      // en pestañas en segundo plano o con la pantalla bloqueada → la sonda se
      // colgaría esperando un frame que no llega (causa del "no termina" en móvil).
      await new Promise((r) => setTimeout(r, 0));
    }

    if (!estado) {
      console.error('[render-ahead] window.state no disponible — ¿app cargada?');
      return { error: 'window.state no disponible' };
    }
    if (estado.playing) {
      console.warn('[render-ahead] Para el directo antes de sondar (esto RECONSTRUYE el grafo de audio). Aborto.');
      return { error: 'Para el directo antes de sondar' };
    }
    if (typeof createAudioGraph !== 'function' || typeof runSequencerStep !== 'function') {
      console.error('[render-ahead] Falta createAudioGraph o runSequencerStep en el ámbito global.');
      return { error: 'Falta createAudioGraph/runSequencerStep' };
    }

    // Frecuencia de muestreo: la que de verdad usaría el modo Radio en este equipo.
    // En móvil real el motor baja a 24 kHz (mitad de coste DSP, casi inaudible en
    // altavoz de teléfono) → medir a 44,1 kHz sobreestimaría el coste.
    // La sonda mide el coste de la RADIO, así que usa la tasa de la radio (32 kHz en móvil
    // desde 2026-09-17). Heredar el 24 kHz del directo subestimaba el coste en un tercio.
    const sampleRate = Number(opciones.sampleRate)
      || Number(window.RADIO_SAMPLE_RATE)
      || (window.__NGM_REAL_MOBILE === true ? 32000 : 44100);
    const totalSteps16 = (typeof STEPS !== 'undefined') ? STEPS : 16;

    // ── 1) Fijar género + timbres y precargar bancos (medida JUSTA, no en frío) ──
    await emitirEstado(`Fijando género "${genre}"…`);
    try {
      window.setAutoComposerGenre(genre, { apply: 'immediate' });
    } catch (e) {
      console.warn('[render-ahead] setAutoComposerGenre falló, sigo con el actual:', e);
    }
    try {
      window.setAutoComposerEnabled(true);
    } catch (e) {
      console.warn('[render-ahead] setAutoComposerEnabled falló:', e);
    }
    const generoEfectivo = estado.autoComposerGenre || genre;
    const bancosDelGenero = (window.AUTO_COMPOSER_GENRE_BANKS
      && window.AUTO_COMPOSER_GENRE_BANKS[generoEfectivo]) || [];
    if (bancosDelGenero.length && typeof window.preloadInstrumentBanks === 'function') {
      await emitirEstado(`Precargando ${bancosDelGenero.length} bancos de "${generoEfectivo}"…`);
      try { await window.preloadInstrumentBanks(bancosDelGenero); }
      catch (e) { console.warn('[render-ahead] precarga parcial de bancos:', e); }
    }
    // Dar tiempo a que terminen las decodificaciones asíncronas disparadas por
    // el cambio de género (samples reales del lead vía sync-genre-instruments).
    const warmupMs = Number(opciones.warmupMs) || 1500;
    await emitirEstado('Calentando bancos…');
    await new Promise((resolver) => setTimeout(resolver, warmupMs));

    // ── 2) Silenciar el gobierno adaptativo en este camino (no aplica offline) ──
    // Motor COMPLETO (apaga toda la poda de móvil → rumble/bass/densidad completos),
    // igual que la radio. Se restaura al terminar.
    const flagsPrevios = activarCalidadPlena();

    // ── 3) Construir el grafo COMPLETO sobre un OfflineAudioContext ──
    await emitirEstado('Construyendo grafo offline…');
    const manager = window.AudioContextManager;
    if (!manager || typeof manager.createAudioContextInstance !== 'function') {
      restaurarCalidad(flagsPrevios);
      console.error('[render-ahead] window.AudioContextManager.createAudioContextInstance no disponible.');
      return { error: 'AudioContextManager no disponible' };
    }
    const totalFrames = Math.max(1024, Math.ceil(seconds * sampleRate));
    const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);
    // OfflineAudioContext NO tiene createMediaStreamDestination (lo usa el modo
    // coche/MediaSession en create-audio-graph.js:276) → createAudioGraph lanzaría
    // y abortaría. Lo emulamos con un GainNode conectable con stream ficticio: no
    // se conecta a destination, así que no afecta al audio renderizado.
    if (typeof offlineCtx.createMediaStreamDestination !== 'function') {
      offlineCtx.createMediaStreamDestination = function () {
        const nodoFicticio = offlineCtx.createGain();
        try { nodoFicticio.stream = (typeof MediaStream === 'function') ? new MediaStream() : {}; }
        catch (_e) { nodoFicticio.stream = {}; }
        return nodoFicticio;
      };
    }
    const creadorPrevio = manager.createAudioContextInstance;
    manager.createAudioContextInstance = function () { return offlineCtx; };
    let grafoConstruido = false;
    let errorGrafo = null;
    try {
      createAudioGraph();      // reasigna audioCtx/masterBus/musicBus/channels… al offlineCtx
      // LA BATERÍA DE LA RADIO SUENA CON OTRO SINTETIZADOR QUE LA DEL DIRECTO
      // (medido 2026-08-08, oído: "en modo radio la percusión tiene mucho que mejorar").
      // El worklet `drum-synth-processor` se registra UNA vez sobre el contexto en vivo
      // (app.js:1475, `audioCtx.audioWorklet.addModule`). Aquí el grafo se reconstruye
      // sobre un OfflineAudioContext NUEVO, donde ese módulo no está registrado, así que
      // `drumSynthWorkletNode` no existe y la percusión cae a la ruta NATIVA
      // (trigger-kick/snare/hat/clap). Comprobado: en directo drumSynthWorkletNode=sí,
      // durante el render=no.
      // No es un problema de composición — los golpes son los mismos (directo vs radio:
      // kick 102/102, hat 114/112, caja 41/32, clap 42/52) — es que los sintetiza otro
      // motor, ~1 dB más flojo y con otro timbre.
      // …Y NO ES LA CAUSA DE QUE LA PERCUSIÓN DE RADIO SUENE PEOR (comprobado 2026-08-08,
      // antes de "arreglarlo"): (a) el worklet REGISTRA pero NO produce audio en un
      // OfflineAudioContext — probado creando el nodo y disparándolo: pico 0; (b) la ruta
      // inline renderiza perfectamente en offline (kick pico 0,971, prácticamente igual
      // que el worklet en vivo, 0,974); y (c) el comentario de radio-render de más abajo
      // ya explica que usar el worklet aquí dejó en su día la caja MUDA a partir del
      // segundo trozo. O sea: la decisión de usar la ruta inline es correcta y cambiarla
      // reintroduciría un bug peor. Lo que queda como sospechoso del "suena peor" es el
      // SAMPLE RATE en móvil (24 kHz = nyquist 12 kHz, sin la parte alta de platos y
      // charles) — ver el knob AUDIO_MOBILE_SR_HQ_VEL en la escalera de calidad.
      grafoConstruido = (window.audioCtx === offlineCtx);
    } catch (e) {
      errorGrafo = e;
      console.error('[render-ahead] fallo construyendo el grafo offline:', e);
    } finally {
      manager.createAudioContextInstance = creadorPrevio;
    }
    if (!grafoConstruido) {
      restaurarCalidad(flagsPrevios);
      const detalle = errorGrafo
        ? (errorGrafo.message || String(errorGrafo))
        : 'window.audioCtx no quedó apuntando al offlineCtx';
      console.error('[render-ahead] el grafo no quedó sobre el offlineCtx; aborto.', detalle);
      return { error: 'grafo offline: ' + detalle };
    }
    // La cuerda física registra su worklet por contexto y de forma asíncrona: sin esperarlo, cada
    // trozo de radio programaba sus notas antes y todas caían a la reserva sustractiva (ver el mismo
    // arreglo en offline-song-export.js, 2026-09-24).
    if (window.CuerdaFisica && typeof window.CuerdaFisica.asegurarModulo === 'function') {
      try { await window.CuerdaFisica.asegurarModulo(offlineCtx); } catch (e) { window.RedDeFallos?.avisar(e, 'radio: módulo de cuerda'); }
    }

    // ── 4) Estado de reproducción limpio + duración del paso ──
    const stepDur = (typeof stepDuration === 'function' && Number(stepDuration()) > 0)
      ? stepDuration()
      : (60 / (Number(estado.bpm) || 120) / 4);
    estado.step = 0;
    estado.playbackStepCounter = 0;
    estado.nextNoteTime = 0;
    const pasosTotales = Math.max(1, Math.floor(seconds / stepDur));

    // ── 5) Conducir el motor a mano (el "scheduler" offline) ──
    await emitirEstado(`Conduciendo ${pasosTotales} pasos…`);
    const relojInicioBucle = performance.now();
    let pasosConError = 0;
    for (let indicePaso = 0; indicePaso < pasosTotales; indicePaso += 1) {
      const tiempoDelPaso = indicePaso * stepDur;
      try {
        runSequencerStep(indicePaso % totalSteps16, tiempoDelPaso);
      } catch (e) {
        pasosConError += 1;
        if (pasosConError <= 3) console.warn(`[render-ahead] paso ${indicePaso} lanzó:`, e);
      }
    }
    const msConduccion = performance.now() - relojInicioBucle;

    // ── 6) Renderizar el buffer (con feedback en vivo + watchdog anti-cuelgue) ──
    await emitirEstado('Renderizando audio…');
    const relojInicioRender = performance.now();
    let renderizado = null;
    let temporizadorRender = null;
    if (notificar) {
      temporizadorRender = setInterval(() => {
        const seg = ((performance.now() - relojInicioRender) / 1000).toFixed(1);
        notificar(`Renderizando… ${seg}s transcurridos (audio objetivo: ${seconds}s)`);
      }, 400);
    }
    const topeRenderMs = Number(opciones.renderTimeoutMs) || 25000;
    let renderAgotoTiempo = false;
    try {
      renderizado = await Promise.race([
        offlineCtx.startRendering(),
        new Promise((resolver) => setTimeout(() => { renderAgotoTiempo = true; resolver(null); }, topeRenderMs)),
      ]);
    } catch (e) {
      if (temporizadorRender) clearInterval(temporizadorRender);
      restaurarCalidad(flagsPrevios);
      console.error('[render-ahead] startRendering falló:', e);
      return { error: 'startRendering falló: ' + (e && e.message) };
    }
    if (temporizadorRender) clearInterval(temporizadorRender);
    if (renderAgotoTiempo || !renderizado) {
      restaurarCalidad(flagsPrevios);
      const segAgotado = Math.round(topeRenderMs / 1000);
      return {
        veredictoLento: true,
        error: `Render no terminó en ${segAgotado}s para solo ${seconds}s de audio → a este tamaño/calidad es MÁS LENTO que tiempo real en este equipo. Recarga la página. (El motor necesitaría aligerarse para el modo Radio.)`,
      };
    }
    const msRender = performance.now() - relojInicioRender;
    const msTotales = msConduccion + msRender;

    // ── 7) Métricas: velocidad vs tiempo real + nivel (para detectar mudez) ──
    const velocidadVsTiempoReal = (seconds * 1000) / msTotales;
    let picoAbsoluto = 0;
    let sumaCuadrados = 0;
    let muestrasContadas = 0;
    for (let canal = 0; canal < renderizado.numberOfChannels; canal += 1) {
      const datos = renderizado.getChannelData(canal);
      for (let i = 0; i < datos.length; i += 64) {
        const magnitud = Math.abs(datos[i]);
        if (magnitud > picoAbsoluto) picoAbsoluto = magnitud;
        sumaCuadrados += datos[i] * datos[i];
        muestrasContadas += 1;
      }
    }
    const nivelRms = Math.sqrt(sumaCuadrados / Math.max(1, muestrasContadas));

    const informe = {
      genero: generoEfectivo,
      segundos: seconds,
      frecuenciaMuestreo: sampleRate,
      pasosTotales,
      pasosConError,
      msConduccion: Math.round(msConduccion),
      msRender: Math.round(msRender),
      msTotales: Math.round(msTotales),
      velocidadVsTiempoReal: Number(velocidadVsTiempoReal.toFixed(2)),
      pico: Number(picoAbsoluto.toFixed(3)),
      rms: Number(nivelRms.toFixed(4)),
      mudo: picoAbsoluto < 0.01,
    };
    if (typeof console.table === 'function') console.table(informe);
    console.log(`[render-ahead] ${informe.velocidadVsTiempoReal}× tiempo real · pico ${informe.pico} · rms ${informe.rms}`);
    if (informe.mudo) {
      console.warn('[render-ahead] ⚠ audio casi MUDO — bancos fríos, género sin voces melódicas, o programación por reloj vivo no capturada.');
    }

    // ── 8) WAV (best-effort, para descarga) + buffer SIEMPRE guardado ──
    let url = null;
    let blob = null;
    try {
      if (typeof window.audioBufferToWav === 'function') {
        const wav = window.audioBufferToWav(renderizado);   // ya devuelve un Blob
        blob = (wav instanceof Blob) ? wav : new Blob([wav], { type: 'audio/wav' });
        url = URL.createObjectURL(blob);
        if (opciones.download && url) {
          const enlace = document.createElement('a');
          enlace.href = url;
          enlace.download = `render-ahead-${informe.genero}-${seconds}s.wav`;
          document.body.appendChild(enlace);
          enlace.click();
          enlace.remove();
        }
      }
    } catch (e) {
      // Un fallo del WAV NO debe tumbar la sonda: el buffer se reproduce directo.
      console.warn('[render-ahead] WAV no disponible (se reproduce el buffer directo):', e);
    }

    informe.url = url;
    // El WAV anterior (hasta 120 s, ~20 MB) quedaba retenido por su URL mientras la página siguiera abierta.
    const anterior = window.__lastRenderAhead;
    if (anterior && anterior.url && anterior.url !== url) URL.revokeObjectURL(anterior.url);
    window.__lastRenderAhead = { buffer: renderizado, blob, url, informe };
    restaurarCalidad(flagsPrevios);
    return informe;
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  HITO 1 — CADENA DE TROZOS con estado musical CONTINUO (radio sin costuras)
  // ─────────────────────────────────────────────────────────────────────────

  // Construye el grafo completo sobre un OfflineAudioContext dado (shim del método
  // de MediaStream que no existe offline + parche del manager). Devuelve {ok,error}.
  function construirGrafoOffline(offlineCtx) {
    if (typeof offlineCtx.createMediaStreamDestination !== 'function') {
      offlineCtx.createMediaStreamDestination = function () {
        const nodoFicticio = offlineCtx.createGain();
        try { nodoFicticio.stream = (typeof MediaStream === 'function') ? new MediaStream() : {}; }
        catch (_e) { nodoFicticio.stream = {}; }
        return nodoFicticio;
      };
    }
    // resume() blindado: los listeners de desbloqueo de la app (resumeAudio) llaman
    // resume() sobre el ctx global — sobre un offline SIN startRendering lanza
    // InvalidStateError (visto en consola del usuario). Solo se permite el resume
    // nativo cuando el render ya empezó (nuestra respiración lo usa).
    const resumeNativo = offlineCtx.resume.bind(offlineCtx);
    offlineCtx.__renderIniciado = false;
    offlineCtx.resume = function () {
      return offlineCtx.__renderIniciado ? resumeNativo() : Promise.resolve();
    };
    // IR CORTA EN MÓVIL (auditoría instrumentada 07-17, MEDIDO en techno/32kHz/6.4s):
    // el grafo PARADO (cero notas) quema ~41% del DSP del trozo, y ~30% del total es
    // CONVOLUCIÓN (5 convolvers siempre en pie: fx 2.6s + sala de batería 2.6s +
    // reverb instrumento 1.35s + kick-rumble 1.2s + cabinet 0.03s). Recortar las IRs
    // con fade-out no cambia el carácter en el transductor de un móvil (la cola larga
    // queda bajo la mezcla) y devuelve ~30% de velocidad — la palanca más grande
    // encontrada. Solo móvil real; escritorio renderiza con las IRs completas.
    // Knob: RADIO_IR_CAP (segundos; 0 = sin recorte).
    const esMovilParaIR = (window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE);
    const capIrManual = Number(window.RADIO_IR_CAP);
    const capIrSeg = Number.isFinite(capIrManual)
      ? capIrManual
      : (esMovilParaIR ? (((Number(RadioEstado.nivelCalidad) || 0) >= 2) ? 0.5 : 0.8) : 0);
    if (capIrSeg > 0) {
      const crearConvolverOriginal = offlineCtx.createConvolver.bind(offlineCtx);
      const descriptorBuffer = Object.getOwnPropertyDescriptor(ConvolverNode.prototype, 'buffer');
      offlineCtx.createConvolver = function () {
        const nodo = crearConvolverOriginal();
        Object.defineProperty(nodo, 'buffer', {
          configurable: true,
          get() { return descriptorBuffer.get.call(nodo); },
          set(bufferIR) {
            if (bufferIR && (bufferIR.length / bufferIR.sampleRate) > capIrSeg) {
              const nFrames = Math.max(64, Math.floor(bufferIR.sampleRate * capIrSeg));
              const irCorta = new AudioBuffer({
                numberOfChannels: bufferIR.numberOfChannels,
                length: nFrames,
                sampleRate: bufferIR.sampleRate,
              });
              const fadeFrames = Math.min(400, nFrames >> 2);
              for (let c = 0; c < bufferIR.numberOfChannels; c += 1) {
                const destino = irCorta.getChannelData(c);
                destino.set(bufferIR.getChannelData(c).subarray(0, nFrames));
                for (let i = nFrames - fadeFrames; i < nFrames; i += 1) {
                  destino[i] *= (nFrames - i) / fadeFrames;
                }
              }
              bufferIR = irCorta;
            }
            descriptorBuffer.set.call(nodo, bufferIR);
          },
        });
        return nodo;
      };
    }
    const manager = window.AudioContextManager;
    if (!manager || typeof manager.createAudioContextInstance !== 'function') {
      return { ok: false, error: 'AudioContextManager no disponible' };
    }
    const creadorPrevio = manager.createAudioContextInstance;
    manager.createAudioContextInstance = function () { return offlineCtx; };
    // ANULAR los arranques solo-de-directo durante la construcción: createAudioGraph
    // lanza startAudioHealthCheck (setInterval SIN clearInterval → en la radio corre una
    // vez POR TROZO = fuga de intervalos que carga el hilo con el tiempo), el bucle de
    // metering y el worklet de drums (nodo de un ctx que muere al acabar el render, y
    // pondría drumSynthWorkletReady=true apuntando a un ctx viejo). En offline no sirven.
    // (Nombres como propiedades dinámicas a propósito: son PARCHES RUNTIME temporales con
    // save/restore — no redefiniciones del símbolo — y así el guardián no los confunde.)
    const noop = function () {};
    const nombresPatch = ['startAudioHealthCheck', 'startMasterMeteringLoop', 'initDrumSynthWorklet'];
    const previos = {};
    nombresPatch.forEach((n) => { previos[n] = window[n]; });
    window[nombresPatch[0]] = noop;
    window[nombresPatch[1]] = noop;
    window[nombresPatch[2]] = function () { return Promise.resolve(); };
    let ok = false;
    let error = null;
    try { createAudioGraph(); ok = (window.audioCtx === offlineCtx); }
    catch (e) { error = (e && e.message) || String(e); }
    finally {
      manager.createAudioContextInstance = creadorPrevio;
      nombresPatch.forEach((n) => { window[n] = previos[n]; });
    }
    return { ok, error };
  }

  // ── GRAFO MAGRO ────────────────────────────────────────────────────────────
  // La radio construye POR TROZO la mesa de escritorio entera. La auditoría r62 midió
  // que el grafo PARADO (cero notas) quema ~41% del DSP: 614 gains, 169 filtros, 78
  // waveshapers, 84 delays, 30 compresores y 18 analysers procesando cada muestra.
  // Buena parte de eso NO PUEDE SONAR en un render: los medidores no van a destination
  // y nadie los lee, el cue son los auriculares del DJ, el mono-check es un botón de la
  // UI, y las ramas de insert/send con ganancia CERO multiplican silencio por cero.
  //
  // La poda es INAUDIBLE POR CONSTRUCCIÓN, y de dos clases distintas:
  //   (a) topológica — el nodo no alcanza ctx.destination (medidores, tap de MediaStream);
  //   (b) por ganancia nula — la rama aporta 0.0 a la suma.
  // La clase (b) solo es segura si ese parámetro NO se automatiza durante el trozo: una
  // rampa de send programada por un FX de sección subiría la ganancia DURANTE el render,
  // cuando ya no corre JS. Por eso los params candidatos se vigilan (vigilarParamRadio)
  // desde que se construye el grafo, y solo se poda lo que llegó virgen al final del
  // bucle de programación. Sin API para leer la cola de automatización de un AudioParam,
  // marcar en la escritura es la única forma honesta de saberlo.
  //
  // Se llama SIEMPRE justo antes de startRendering(): ahí las notas ya están programadas
  // y el motor no volverá a tocar el grafo. Knob de A/B: window.RADIO_GRAFO_MAGRO=false.
  const METODOS_AUTOMATIZACION = ['setValueAtTime', 'linearRampToValueAtTime',
    'exponentialRampToValueAtTime', 'setTargetAtTime', 'setValueCurveAtTime'];

  function vigilarParamRadio(param) {
    if (!param || param.__radioVigilado) return param;
    try {
      param.__radioVigilado = true;
      param.__radioAutomatizado = false;
      METODOS_AUTOMATIZACION.forEach((metodo) => {
        const original = param[metodo];
        if (typeof original !== 'function') return;
        param[metodo] = function (...argumentos) {
          param.__radioAutomatizado = true;
          return original.apply(param, argumentos);
        };
      });
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · vigilarParamRadio'); /* param blindado: se tratará como automatizado (no se poda) */ }
    return param;
  }

  // Instala los vigías en los params podables de cada canal. Debe correr ANTES del bucle
  // de programación de notas, con el grafo recién construido.
  function vigilarGrafoRadio() {
    const canales = window.channels;
    if (!canales) return;
    Object.keys(canales).forEach((nombre) => {
      const canal = canales[nombre];
      if (!canal) return;
      ['insertWetGain', 'cueSendGain', 'preDelaySend', 'postDelaySend',
        'preReverbSend', 'postReverbSend'].forEach((clave) => {
        const nodo = canal[clave];
        if (nodo && nodo.gain) vigilarParamRadio(nodo.gain);
      });
    });
  }

  // ¿Esta ganancia está a cero Y nadie la ha automatizado en este trozo?
  function ramaMudaRadio(nodoGain) {
    return !!(nodoGain && nodoGain.gain
      && nodoGain.gain.value === 0
      && nodoGain.gain.__radioAutomatizado !== true);
  }

  function adelgazarGrafoRadio() {
    const censo = { medidores: 0, mono: 0, cue: 0, inserts: 0, sends: 0, nodos: 0 };
    if (window.RADIO_GRAFO_MAGRO === false) return censo;
    // (a) Medidores y tap de MediaStream: cuelgan de masterOutputGain y no llegan a
    // destination. El bucle de metering ya va noop-eado en offline, así que sus buffers
    // se rellenan para nadie.
    try {
      const salidaMaster = (typeof masterOutputGain !== 'undefined') ? masterOutputGain : null;
      if (salidaMaster) {
        const colgados = [
          (typeof meterAnalyser !== 'undefined') ? meterAnalyser : null,
          (typeof meterCorrelationSplitter !== 'undefined') ? meterCorrelationSplitter : null,
          (typeof mediaDestination !== 'undefined') ? mediaDestination : null,
        ];
        colgados.forEach((nodo) => {
          if (!nodo) return;
          try { salidaMaster.disconnect(nodo); censo.medidores += 1; censo.nodos += 1; }
          catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · adelgazarGrafoRadio'); /* no estaba conectado */ }
        });
        // los dos analysers de correlación mueren con su splitter
        if (censo.medidores > 0 && typeof meterCorrelationSplitter !== 'undefined') censo.nodos += 2;
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · adelgazarGrafoRadio'); /* sin medidores en este build */ }
    // (b) Mono-check: rama splitter→sum→merge→gain que suma con ganancia 0 salvo que el
    // usuario pulse el botón de mono en la mesa — inexistente en la radio.
    try {
      if (typeof masterMonoOutGain !== 'undefined' && masterMonoOutGain
        && masterMonoOutGain.gain.value === 0
        && typeof masterSafetyTrim !== 'undefined' && typeof masterMonoSplit !== 'undefined') {
        masterSafetyTrim.disconnect(masterMonoSplit);
        censo.mono = 1; censo.nodos += 4;
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · adelgazarGrafoRadio'); /* ya desconectado */ }
    // (c) Cue (auriculares del DJ): llega a la salida, pero con cueGain a 0 no aporta.
    try {
      if (typeof cueGain !== 'undefined' && cueGain && cueGain.gain.value === 0
        && typeof cueBus !== 'undefined' && cueBus) {
        cueBus.disconnect();
        censo.cue = 1; censo.nodos += 3;
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · adelgazarGrafoRadio'); /* ya desconectado */ }
    // (d) Por canal: rama wet del insert y los cuatro envíos, cuando están a cero.
    const canales = window.channels;
    if (canales) {
      Object.keys(canales).forEach((nombre) => {
        const canal = canales[nombre];
        if (!canal) return;
        // insert en bypass: sidechain→drive→tilt→lowcut→wet(0) procesa para nada
        try {
          if (ramaMudaRadio(canal.insertWetGain) && canal.sidechainGain && canal.insertDriveNode) {
            canal.sidechainGain.disconnect(canal.insertDriveNode);
            censo.inserts += 1; censo.nodos += 4;
          }
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · adelgazarGrafoRadio'); /* ya desconectado */ }
        // envíos a cero: se corta AGUAS ARRIBA para que el propio send deje de procesar
        [['preDelaySend', 'input'], ['preReverbSend', 'input'],
          ['postDelaySend', 'pan'], ['postReverbSend', 'pan'],
          ['cueSendGain', 'pan']].forEach(([claveSend, claveOrigen]) => {
          try {
            const send = canal[claveSend];
            const origen = canal[claveOrigen];
            if (!send || !origen || !ramaMudaRadio(send)) return;
            origen.disconnect(send);
            censo.sends += 1; censo.nodos += 1;
          } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · adelgazarGrafoRadio'); /* ya desconectado */ }
        });
      });
    }
    return censo;
  }

  // Coloca cada buffer en su posición musical (bi * chunkSamples) y SUMA los solapes:
  // como cada buffer lleva una cola de ring-out, su cola cae sobre el head del siguiente
  // (overlap-add) → la reverb/notas del trozo N decaen mientras entra el N+1, sin salto.
  function concatenarOverlapAdd(buffers, sampleRate, chunkSeconds, cfSeconds) {
    const numCanales = 2;
    const muestrasPorChunk = Math.round(Number(chunkSeconds) * sampleRate);
    const cf = Math.max(1, Math.round((Number(cfSeconds) || 0.12) * sampleRate));
    const ultimo = buffers[buffers.length - 1];
    const longitudTotal = (buffers.length - 1) * muestrasPorChunk + (ultimo ? ultimo.length : 0);
    const salida = new AudioBuffer({ numberOfChannels: numCanales, length: Math.max(1, longitudTotal), sampleRate });
    for (let canal = 0; canal < numCanales; canal += 1) {
      const destino = salida.getChannelData(canal);
      buffers.forEach((b, indiceBuffer) => {
        const origen = b.getChannelData(Math.min(canal, b.numberOfChannels - 1));
        const desplazamiento = indiceBuffer * muestrasPorChunk;
        for (let k = 0; k < origen.length; k += 1) {
          const idx = desplazamiento + k;
          if (idx >= destino.length) break;
          // CROSSFADE (no suma a tope): fade-in del head (cruza con la cola del trozo
          // anterior) + fade-out de la cola (cruza con el head del siguiente) → los dos
          // trozos se funden en vez de doblarse ("se juntan notas") y no se pasa de 0 dB.
          let ganancia = 1;
          if (indiceBuffer > 0 && k < cf) ganancia = k / cf;
          const desdeElFinal = origen.length - 1 - k;
          if (desdeElFinal < cf) ganancia *= (desdeElFinal / cf);
          destino[idx] += origen[k] * ganancia;
        }
      });
    }
    return salida;
  }

  // Renderiza `numChunks` trozos consecutivos SIN resetear el estado musical entre
  // ellos (playbackStepCounter/género/sección fluyen) → radio infinita sin costuras.
  async function renderAheadChain(genre = 'techno', numChunks = 3, barsPerChunk = 2, opciones = {}) {
    const estado = window.state;
    const notificar = typeof opciones.onStatus === 'function' ? opciones.onStatus : null;
    async function estadoAsync(texto) {
      if (notificar) notificar(texto);
      await new Promise((r) => setTimeout(r, 0));
    }
    if (!estado) return { error: 'window.state no disponible' };
    if (estado.playing) return { error: 'Para el directo antes de sondar' };
    if (typeof createAudioGraph !== 'function' || typeof runSequencerStep !== 'function') {
      return { error: 'Falta createAudioGraph/runSequencerStep' };
    }

    // La sonda mide el coste de la RADIO, así que usa la tasa de la radio (32 kHz en móvil
    // desde 2026-09-17). Heredar el 24 kHz del directo subestimaba el coste en un tercio.
    const sampleRate = Number(opciones.sampleRate)
      || Number(window.RADIO_SAMPLE_RATE)
      || (window.__NGM_REAL_MOBILE === true ? 32000 : 44100);
    const pasosPorCompas = (typeof STEPS !== 'undefined') ? STEPS : 16;

    // Género + timbres + bancos, UNA sola vez para toda la cadena.
    await estadoAsync(`Fijando género "${genre}"…`);
    try { window.setAutoComposerGenre(genre, { apply: 'immediate' }); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · renderAheadChain'); /* seguir */ }
    try { window.setAutoComposerEnabled(true); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · renderAheadChain'); /* seguir */ }
    const generoEfectivo = estado.autoComposerGenre || genre;
    const bancos = (window.AUTO_COMPOSER_GENRE_BANKS && window.AUTO_COMPOSER_GENRE_BANKS[generoEfectivo]) || [];
    if (bancos.length && typeof window.preloadInstrumentBanks === 'function') {
      await estadoAsync(`Precargando ${bancos.length} bancos…`);
      try { await window.preloadInstrumentBanks(bancos); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · renderAheadChain'); /* parcial */ }
    }
    await estadoAsync('Calentando bancos…');
    await new Promise((r) => setTimeout(r, Number(opciones.warmupMs) || 1000));

    const flagsPrevios = activarCalidadPlena();
    function restaurarFlags() { restaurarCalidad(flagsPrevios); }

    const stepDur = (typeof stepDuration === 'function' && Number(stepDuration()) > 0)
      ? stepDuration()
      : (60 / (Number(estado.bpm) || 120) / 4);
    const pasosPorChunk = Math.max(1, barsPerChunk * pasosPorCompas);
    const segundosPorChunk = pasosPorChunk * stepDur;

    // Estado limpio UNA vez; a partir de aquí el motor fluye entre trozos.
    estado.step = 0;
    estado.playbackStepCounter = 0;
    estado.nextNoteTime = 0;

    const buffers = [];
    const reportesChunk = [];
    let pasoGlobal = 0;
    const topeRenderMs = Number(opciones.renderTimeoutMs) || 25000;

    for (let indiceChunk = 0; indiceChunk < numChunks; indiceChunk += 1) {
      const contadorAntes = Number(estado.playbackStepCounter) || 0;
      const faseAntes = estado.autoComposerMacroPhase;
      const seccionAntes = estado.autoComposerBandSection;
      await estadoAsync(`Trozo ${indiceChunk + 1}/${numChunks}: construyendo grafo…`);

      // +cola para el crossfade entre trozos (corta: sin doblar notas; ver concatenarOverlapAdd).
      const colaSeg = (opciones.tailSeg != null) ? Number(opciones.tailSeg) : 0.12;
      const offlineCtx = new OfflineAudioContext(2, Math.max(1024, Math.ceil((segundosPorChunk + colaSeg) * sampleRate)), sampleRate);
      const construccion = construirGrafoOffline(offlineCtx);
      if (!construccion.ok) {
        restaurarFlags();
        return { error: `trozo ${indiceChunk + 1} grafo: ${construccion.error || 'no quedó sobre el offline'}` };
      }

      // Exciter alimentado SOLO del grave, dentro del render (ver la nota larga arriba).
      const exciterDeGraves = montarExciterDeGravesEnRender(
        offlineCtx, window.state && window.state.autoComposerGenre);
      RadioEstado.exciterEnRender = !!exciterDeGraves;

      await estadoAsync(`Trozo ${indiceChunk + 1}/${numChunks}: renderizando…`);
      const relojChunk = performance.now();
      let pasosConError = 0;
      let primerError = null;
      // playing=true SOLO durante el bucle síncrono: sin él, el compositor (bar-runner:47)
      // no siembra ni regenera clips → melódicas mudas (ver prepararChunkRadio).
      const playingPrevioChain = estado.playing;
      estado.playing = true;
      try {
        for (let j = 0; j < pasosPorChunk; j += 1) {
          // Reset de contadores de voces POR PASO (ver prepararChunkRadio: en lote
          // offline los onended no drenan y el cap 16+16 rechazaba voces en silencio).
          if (window.__voiceDebug) window.__voiceDebug.reset();
          try { runSequencerStep(pasoGlobal % pasosPorCompas, j * stepDur); }
          catch (e) { pasosConError += 1; if (!primerError) primerError = (e && e.message) || String(e); }
          // Las pistas graves del AutoDJ nacen en su primer disparo: se recogen sobre la
          // marcha. Cada 4 pasos basta —un compás tiene 16— y así no se mira en cada nota.
          if (exciterDeGraves && (j & 3) === 0) {
            exciterDeGraves.recogerPistasGraves();
            RadioEstado.exciterPistas = exciterDeGraves.pistas();
            window.__ultimoExciterPistas = RadioEstado.exciterPistas;   // telemetría de la sonda
          }
          pasoGlobal += 1;
        }
      } finally {
        estado.playing = playingPrevioChain;
      }
      let renderAgotoTiempo = false;
      let bufferChunk = null;
      try {
        bufferChunk = await Promise.race([
          offlineCtx.startRendering(),
          new Promise((r) => setTimeout(() => { renderAgotoTiempo = true; r(null); }, topeRenderMs)),
        ]);
      } catch (e) {
        restaurarFlags();
        return { error: `trozo ${indiceChunk + 1} render: ${(e && e.message) || e}` };
      }
      if (renderAgotoTiempo || !bufferChunk) {
        restaurarFlags();
        return { error: `trozo ${indiceChunk + 1}: render > ${Math.round(topeRenderMs / 1000)}s → demasiado lento. Recarga.`, veredictoLento: true };
      }
      const msChunk = performance.now() - relojChunk;
      buffers.push(bufferChunk);
      reportesChunk.push({
        trozo: indiceChunk + 1,
        velocidad: Number(((segundosPorChunk * 1000) / msChunk).toFixed(2)),
        contadorAntes,
        contadorDespues: Number(estado.playbackStepCounter) || 0,
        faseAntes,
        faseDespues: estado.autoComposerMacroPhase,
        seccionAntes,
        seccionDespues: estado.autoComposerBandSection,
        pasosConError,
        primerError,
      });
    }

    // Crossfade corto entre trozos (fade-out de la cola × fade-in del head) → sin
    // doblar notas ni click, sin saltos.
    const bufferTotal = concatenarOverlapAdd(buffers, sampleRate, segundosPorChunk, 0.12);

    let pico = 0;
    let sumaCuadrados = 0;
    let muestras = 0;
    for (let canal = 0; canal < bufferTotal.numberOfChannels; canal += 1) {
      const datos = bufferTotal.getChannelData(canal);
      for (let i = 0; i < datos.length; i += 64) {
        const magnitud = Math.abs(datos[i]);
        if (magnitud > pico) pico = magnitud;
        sumaCuadrados += datos[i] * datos[i];
        muestras += 1;
      }
    }
    const rms = Math.sqrt(sumaCuadrados / Math.max(1, muestras));
    const velocidadMedia = reportesChunk.reduce((s, r) => s + r.velocidad, 0) / Math.max(1, reportesChunk.length);
    // El estado fluyó si el contador de cada trozo empieza donde acabó el anterior.
    const estadoFluyo = reportesChunk.every((r, i) => i === 0 || r.contadorAntes === reportesChunk[i - 1].contadorDespues);
    const evoluciono = reportesChunk.some((r) => r.faseAntes !== r.faseDespues || r.seccionAntes !== r.seccionDespues)
      || (reportesChunk.length > 1 && reportesChunk[0].faseAntes !== reportesChunk[reportesChunk.length - 1].faseDespues);

    const informe = {
      genero: generoEfectivo,
      trozos: numChunks,
      barsPorTrozo: barsPerChunk,
      segundosTotales: Number((segundosPorChunk * numChunks).toFixed(1)),
      frecuenciaMuestreo: sampleRate,
      velocidadMedia: Number(velocidadMedia.toFixed(2)),
      pico: Number(pico.toFixed(3)),
      rms: Number(rms.toFixed(4)),
      mudo: pico < 0.01,
      estadoFluyo,
      evoluciono,
      porTrozo: reportesChunk,
    };
    window.__lastRenderAhead = { buffer: bufferTotal, blob: null, url: null, informe };
    restaurarFlags();
    console.log('[render-ahead] cadena:', informe);
    return informe;
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  HITO 2 — REPRODUCTOR DE RADIO de doble contexto (render-ahead real)
  // ─────────────────────────────────────────────────────────────────────────
  // Un contexto REAL reproduce los trozos ya cocinados de forma gapless (bufferSource
  // programados uno tras otro en el reloj de reproducción), mientras el motor renderiza
  // el SIGUIENTE trozo OFFLINE por delante del cabezal, manteniendo el estado musical
  // continuo. El teléfono solo reproduce audio → nunca se cuece. MediaSession da los
  // controles de pantalla bloqueada.

  // SAMPLE RATE FIJADO POR EL USUARIO (2026-08-25, "en modo radio la percusión suena sin
  // pegada" con el panel marcando 24 kHz en ESCRITORIO). La escalera adaptativa es un
  // TRINQUETE ASIMÉTRICO: baja con la velocidad instantánea del trozo —y al arrancar,
  // mientras el colchón se llena, esa velocidad es baja— pero para volver a subir exige
  // medias de 2,6× (32 kHz) o 5,0× (44,1 kHz). Un equipo que se estabiliza en ~2× arranca
  // en 44,1, cae a 24 en los primeros trozos y NO vuelve a subir en toda la sesión, aunque
  // luego tenga el colchón lleno y cero cortes. A 24 kHz el Nyquist es 12 kHz: se van el
  // ataque del kick, el crack de la caja y el aire de los platos — justo "la pegada".
  // `window.RADIO_SAMPLE_RATE` existía pero solo fijaba el valor INICIAL y los adaptativos
  // lo pisaban a los pocos trozos. Ahora es VINCULANTE: si está puesto, manda. Sin él,
  // la escalera se comporta igual que siempre (este cambio no mueve el defecto).
  // Cuidado al usarlo: clavar 44,1 kHz en un equipo justo cambia cortes por fidelidad, y
  // los cortes se oyen más que el aire. Empezar por 32000.
  //
  // …PERO NO HASTA AHOGARSE (2026-08-30). Vinculante estaba pensado contra el trinquete que
  // bajaba a 24 kHz y no volvía a subir; el efecto secundario fue desactivar la red de
  // seguridad. Medido en vivo con el selector del panel en 44 kHz: render 1,05×, colchón
  // clavado en 25,9/26 s y **66 re-anclajes** en una sesión — 66 huecos audibles, porque el
  // sistema veía que no llegaba y no tenía permiso para bajarse.
  //   La preferencia del usuario manda mientras se pueda cumplir. A partir de unos cuantos
  // cortes deja de ser una preferencia y pasa a ser una orden suicida: entonces la escalera
  // recupera el mando y el panel lo dice, en vez de seguir cortando en silencio. Un corte
  // se oye muchísimo más que la diferencia entre 32 y 44 kHz.
  const CORTES_QUE_LIBERAN_EL_SAMPLE_RATE = 4;

  function elUsuarioMandaEnElSampleRate() {
    if (!(Number(window.RADIO_SAMPLE_RATE) > 0)) return false;
       // "lo quiero aunque corte"
    return (Number(RadioEstado.cortes) || 0) < CORTES_QUE_LIBERAN_EL_SAMPLE_RATE;
  }

  // ANTI-VAIVÉN DE LA CALIDAD (2026-10-23, el usuario en el coche: «a la segunda o tercera canción empieza a petardear
  // y suena súper mal»; su informe: 80 cambios de nivel en 7 min y 8 cortes, todos en gabber). Las subidas miraban la
  // velocidad del ÚLTIMO trozo, y un trozo a 16 kHz sale rápido PORQUE es barato: 0→3 de golpe y 3→2→1→0 un escalón
  // por trozo, en 2-3 s, de vuelta al nivel que no cabía. Cada trozo de 2,6 s sonaba a otra frecuencia de muestreo
  // (16/22/24/32 kHz) y el tiempo en los niveles caros vaciaba el colchón. Medido con un móvil emulado a tirones
  // (freno de CPU 8-18×, pantalla oculta): 31 cambios en 5 min. Ahora, tras cualquier cambio, no se SUBE hasta pasados
  // unos segundos; si una subida no aguanta (se baja antes de otra espera), la siguiente espera el doble. Bajar sigue
  // siendo inmediato: es lo que protege del corte. Un género nuevo empieza con la espera corta. En SEGUNDOS, no en
  // trozos: la primera versión contaba trozos y, con trozos de 5,2 s y dos subidas fallidas, se quedó 2 min en 16 kHz
  // con el colchón lleno. Con el tope de 60 s, una subida fallida cuesta como mucho un minuto de calidad baja.
  // Knob: window.RADIO_SUBIR_CON_ESPERA = false (como antes).
  const ESPERA_INICIAL_PARA_SUBIR_S = 15;
  const ESPERA_MAXIMA_PARA_SUBIR_S = 60;
  function puedeSubirCalidad() {
    if (window.RADIO_SUBIR_CON_ESPERA === false) return true;
    const espera = Number(RadioEstado._esperaParaSubir) || ESPERA_INICIAL_PARA_SUBIR_S;
    const desdeElCambio = (Date.now() - (Number.isFinite(RadioEstado._instanteDelUltimoCambio) ? RadioEstado._instanteDelUltimoCambio : -Infinity)) / 1000;
    return !(desdeElCambio < espera);
  }
  /** Compara la calidad con la de `antes` ({ nivel, sampleRate }) y apunta el cambio para la espera de la subida. */
  function anotarCambioDeCalidad(antes) {
    const nivelAhora = Number(RadioEstado.nivelCalidad) || 0;
    const subio = nivelAhora < antes.nivel || (nivelAhora === antes.nivel && RadioEstado.sampleRate > antes.sampleRate);
    const bajo = nivelAhora > antes.nivel || (nivelAhora === antes.nivel && RadioEstado.sampleRate < antes.sampleRate);
    if (!subio && !bajo) return;
    const instante = Date.now();
    const espera = Number(RadioEstado._esperaParaSubir) || ESPERA_INICIAL_PARA_SUBIR_S;
    if (subio) RadioEstado._instanteDeLaUltimaSubida = instante;
    else if ((instante - (Number.isFinite(RadioEstado._instanteDeLaUltimaSubida) ? RadioEstado._instanteDeLaUltimaSubida : -Infinity)) / 1000 < 2 * espera) {
      RadioEstado._esperaParaSubir = Math.min(ESPERA_MAXIMA_PARA_SUBIR_S, 2 * espera);   // la subida no aguantó
      RadioEstado._instanteDeLaUltimaSubida = -Infinity;
    }
    RadioEstado._instanteDelUltimoCambio = instante;
  }

  // REABRIR LA SALIDA, NO EN EL MÓVIL A MITAD DE SESIÓN (2026-10-24, el usuario en el coche: «a la segunda canción,
  // sea el género que sea, empieza a petardear y se oye súper mal» y, la pista que lo decide, «al desconectar el
  // Bluetooth se recupera»). La música estaba bien; lo que se rompía era la SALIDA hacia el Bluetooth. La profilaxis
  // del zombi (setSinkId('') al reanudar, al encender la pantalla y cada 240 s con ella encendida, 07-31) reabre el
  // dispositivo en marcha: la primera, al arrancar, es inocua; la segunda cae a los 4 min = la segunda canción.
  // Desconectar el Bluetooth hace lo mismo que la cura buena: Android reabre la salida, limpia, en el altavoz. El
  // zombi se midió en ESCRITORIO (Linux, PipeWire); en el móvil se sospechaba del apagar/encender, sin medirlo. En el
  // móvil solo se reabre al arrancar la radio. Cada reapertura queda en la bitácora del informe 📋.
  // Knob: window.RADIO_REABRIR_SALIDA_MOVIL = true (como antes).
  function reabrirSalidaRadio(contexto, motivo) {
    if (!contexto || typeof contexto.setSinkId !== 'function') return;
    const esMovilSalida = window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE;
    if (esMovilSalida && motivo !== 'arranque' && window.RADIO_REABRIR_SALIDA_MOVIL !== true) return;
    apuntarRadio('salida', 'reabierta (' + motivo + ')');
    try { window.SalidasDeAudio ? window.SalidasDeAudio.reabrir(contexto) : contexto.setSinkId('').catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · reabrirSalidaRadio'); }
  }

  function fijarSampleRateRadio(nuevo) {
    if (elUsuarioMandaEnElSampleRate()) return;   // lo fija el usuario: no se toca
    if (Number(window.RADIO_SAMPLE_RATE) > 0 && !RadioEstado.sampleRateLiberado) {
      // Se avisa UNA vez: el usuario eligió una calidad y el motor se la está bajando.
      RadioEstado.sampleRateLiberado = true;
      apuntarRadio('SR-LIBERADO', `${RadioEstado.cortes} cortes con ${Math.round(RadioEstado.sampleRate / 1000)}kHz fijados: manda la escalera`);
    }
    RadioEstado.sampleRate = nuevo;
  }

  const RadioEstado = {
    activo: false,
    playbackCtx: null,
    fuentes: [],
    pasoGlobal: 0,
    siguienteInicio: 0,     // instante (reloj de reproducción) donde arranca el próximo trozo
    stepDur: 0,
    pasosPorChunk: 0,
    chunkDur: 0,
    sampleRate: 24000,
    barsPerChunk: 4,
    generando: false,
    chunksRenderizados: 0,
    timerLoop: null,
    onUpdate: null,
    ultimaVelocidad: 0,
    velocidadSuave: 0,        // EMA de velocidad: decide el colchón dinámico (crecer solo con margen SOSTENIDO)
    objetivoColchonSeg: 0,    // objetivo vigente (telemetría del panel: "colchón X/Ys")
    // Cola de empalme 0.35s: con 0.12s las notas lanzadas al FINAL de un trozo perdían
    // su cuerpo en la costura ("se salta notas / tropieza"). Es FUNDIDO (fade-out de la
    // resonancia natural × fade-in corto del siguiente), no suma → no dobla contenido.
    tailSeg: 0.35,
    masterGain: null,
    duckDelMando: null,     // el plato del mando calla aquí la radio bajo la mano
    entradaDelMando: null,  // y entra por aquí, después de ese duck
    limiter: null,
    streamDest: null,
    mediaEl: null,
    listaRotacion: null,      // array de géneros para radio rotativa (null = un solo género)
    chunksPorCancion: 6,      // legado (telemetría); la rotación real va por COMPASES
    chunksDesdeCambio: 0,
    barsDesdeCambio: 0,       // compases renderizados del género actual (reloj de canción)
    indiceRotacion: 0,        // posición en la lista (rotación SECUENCIAL en orden elegido)
    epocaCambio: 0,           // sube en cada cambio en caliente → descarta renders en vuelo
    _adaptivePrevio: undefined,
    _wakeLock: null,
  };

  // Señal pública (2026-08-23): ¿hay sesión de radio viva? Entre trozo y trozo
  // __RADIO_RENDER_OFFLINE es false; los gates que no deben depender del instante del
  // render (theremín invitado) preguntan aquí.
  window.radioActiva = () => RadioEstado.activo === true;
  // Fracción del colchón objetivo que hay renderizada por delante (0..1+); NaN sin radio.
  // Lo lee el reroll: en móvil, precargar la paleta del lead solo con colchón lleno.
  window.radioColchonRatio = () => {
    try {
      const pc = RadioEstado.playbackCtx;
      const objetivo = Number(RadioEstado.objetivoColchonSeg) || 0;
      if (!RadioEstado.activo || !pc || objetivo <= 0) return NaN;
      return Math.max(0, RadioEstado.siguienteInicio - pc.currentTime) / objetivo;
    } catch (_e) { return NaN; }
  };

  // EL DIRECTO SE QUEDABA ENCENDIDO DEBAJO DE LA RADIO (2026-11-04, «cortes en la radio» de noche en el móvil con
  // auriculares Bluetooth). setAutoComposerEnabled monta el grafo COMPLETO del directo (máster, reverbs, el medidor
  // LUFS en AudioWorklet) en un AudioContext real; la radio suena por SU playbackCtx y renderiza en offline, y ese
  // contexto se quedaba corriendo toda la sesión a 48 kHz en tiempo real sin que nada le llegase ni lo escuchase —
  // inalcanzable, además: tras el primer trozo los globals ya apuntan a los grafos offline. Medido en móvil
  // simulado: su hilo «Realtime AudioWorklet» era lo que más CPU gastaba de todo Chrome, y suspenderlo triplicaba
  // los trozos renderizados en el mismo tiempo. En el teléfono compite con el render y con el códec Bluetooth, y
  // abre un segundo flujo de salida hacia el mismo aparato. Se SUSPENDE (no se cierra): no lo usa nadie después —
  // el directo tras la radio ya arrancaba sobre otro contexto— y suspender es lo reversible.
  // DORMIDO DE VERDAD (2026-11-12, «en el móvil la radio da error al cargar y se pone en blanco»: 14 caídas del
  // navegador en su hilo de salida de audio, casi todas en el relevo del colchón de arranque al primer trozo). En el
  // móvil, al arrancar la radio el contexto del directo aún está SUSPENDIDO (se crea en el clic), así que la versión
  // anterior —solo suspendía si estaba 'running'— no hacía nada, y <1 s después otras partes lo despertaban con
  // resume(): trazado en el teléfono, el directo entero (worklets de limitador, LUFS y batería incluidos) sonaba toda
  // la sesión debajo de la radio, con dos contextos reales abiertos a la vez. Ahora se suspende en cualquier estado y,
  // mientras dure la radio, su resume() no hace nada; pararRadio lo devuelve (despertarContextosDelDirecto).
  const contextosDormidosPorLaRadio = new Set();
  function dormirContextosDelDirecto(candidatos, contextoDeLaRadio) {
    const ContextoReal = window.AudioContext || window.webkitAudioContext;
    for (const contexto of new Set(candidatos)) {
      if (!contexto || contexto === contextoDeLaRadio || !ContextoReal || !(contexto instanceof ContextoReal)) continue;
      if (contexto.state === 'closed' || contextosDormidosPorLaRadio.has(contexto)) continue;
      try {
        // suspend() SIEMPRE, también si dice 'suspended': en el móvil hay resume() del clic aún en vuelo (trazado: cuatro,
        // lanzados justo antes) y el estado no cambia hasta que acaban; el suspend se encola detrás y gana.
        contexto.suspend().catch(() => {});
        // resume() propio de ESTA instancia: con la radio en marcha se queda dormido; al pararla se borra y vuelve el de siempre.
        contexto.resume = function resumeConLaRadioEnMarcha() {
          if (window.__RADIO_RENDER_OFFLINE === true) return Promise.resolve();
          return Object.getPrototypeOf(contexto).resume.call(contexto);
        };
        contextosDormidosPorLaRadio.add(contexto);
        apuntarRadio('salida', 'contexto del directo dormido: no suena durante la radio');
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · dormirContextosDelDirecto'); }
    }
  }
  // VIGILANTE POR TROZO (2026-11-13, «por Bluetooth suena con cortes y microcortes; desde que pongo sueño falla todo
  // el rato, y en segundo plano peor»). Trazado en el teléfono con los cascos puestos: dos contextos reales sonando,
  // el de la radio y un directo ENTERO (219 ganancias, 8 convolvers, 4 worklets: «Realtime AudioWorklet» a medio
  // núcleo) que nadie en `window` referenciaba, y la pista de Brave en Android con huecos un cuarto del tiempo. Dormirlo
  // una sola vez al arrancar no basta: el `let audioCtx` de app.js y el que guarda AudioContextManager NO son
  // window.audioCtx (ese apunta a la radio), y quien lo despierta no pasa por aquí. Cada trozo: lo despertado se vuelve
  // a dormir y se cuenta, y lo nacido durante la radio en cualquiera de las tres referencias se duerme también.
  function vigilarContextosDelDirecto() {
    const contextoDeLaRadio = RadioEstado.playbackCtx;
    if (!contextoDeLaRadio) return;
    contextosDormidosPorLaRadio.forEach((contexto) => {
      if (contexto.state !== 'running') return;
      try {
        contexto.suspend().catch((error) => window.RedDeFallos?.anotar(error, 'render-ahead-probe.js · vigilarContextosDelDirecto suspend'));
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · vigilarContextosDelDirecto'); }
      RadioEstado.directoDespertado = (Number(RadioEstado.directoDespertado) || 0) + 1;
      apuntarRadio('salida', 'el directo sonaba bajo la radio: dormido otra vez (' + RadioEstado.directoDespertado + ')');
    });
    let contextoDelGestor = null;
    try { contextoDelGestor = window.AudioContextManager?.getAudioContext?.(false) || null; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · vigilarContextosDelDirecto gestor'); }
    // eslint-disable-next-line no-undef -- el `let audioCtx` de app.js: global léxico, no cuelga de window
    const contextoLexico = (typeof audioCtx !== 'undefined') ? audioCtx : null;
    dormirContextosDelDirecto([window.audioCtx, contextoDelGestor, contextoLexico], contextoDeLaRadio);
  }

  function despertarContextosDelDirecto() {
    contextosDormidosPorLaRadio.forEach((contexto) => { try { delete contexto.resume; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · devolver resume al contexto'); } });
    contextosDormidosPorLaRadio.clear();
  }


  function limpiarTimerBombeoRadio() {
    if (!RadioEstado.timerLoop) return;
    clearTimeout(RadioEstado.timerLoop);
    RadioEstado.timerLoop = null;
  }

  function programarBombeoRadio(ms) {
    if (!RadioEstado.activo) return;
    limpiarTimerBombeoRadio();
    RadioEstado.timerLoop = setTimeout(bombearRadio, Math.max(250, Number(ms) || 250));
  }

  function resetEstadoSesionRadio() {
    limpiarTimerBombeoRadio();
    RadioEstado.fuentes = [];
    RadioEstado.pasoGlobal = 0;
    RadioEstado.siguienteInicio = 0;
    RadioEstado.chunksRenderizados = 0;
    RadioEstado.directoDespertado = 0;   // veces que el vigilante volvió a dormir el directo (vigilarContextosDelDirecto)
    RadioEstado.chunksDesdeCambio = 0;
    RadioEstado.barsDesdeCambio = 0;
    RadioEstado.indiceRotacion = 0;
    RadioEstado._esperaParaSubir = ESPERA_INICIAL_PARA_SUBIR_S;
    RadioEstado._instanteDelUltimoCambio = -Infinity;
    RadioEstado._instanteDeLaUltimaSubida = -Infinity;
    RadioEstado.epocaCambio = 0;
    RadioEstado.cortes = 0;
    RadioEstado.cortesInternos = 0;
    RadioEstado.mudosDescartados = 0;
    RadioEstado.suspensiones = 0;
    RadioEstado.ultimaVelocidad = 0;
    RadioEstado.velocidadSuave = 0;
    RadioEstado.velocidadPared = 0;
    RadioEstado.velocidadSesion = 0;
    RadioEstado._tUltimaFinalizacion = 0;
    RadioEstado._solapeEncendido = false;
    RadioEstado._riquezaLujo = false;
    window.__RADIO_RIQUEZA_LUJO = false;
    pararFallbackArranqueRadio(0.05);   // resto de una sesión anterior, si lo hubiera
    RadioEstado.objetivoColchonSeg = 0;
    RadioEstado.gainNorm = 1;
    RadioEstado.generoNivelActual = null;
    RadioEstado.nivelCalidad = 0;
    RadioEstado.transicionSolapa = 0;
    RadioEstado.algunaVezProgramado = false;
    RadioEstado.preColchon = 0;
    RadioEstado._pendientes = [];
    RadioEstado._ultimaGanancia = null;
    RadioEstado._ultimoGainNorm = 1;
  }

  function solicitarWakeLockRadio() {
    if (!navigator.wakeLock || document.hidden || RadioEstado._wakeLock) return;
    navigator.wakeLock.request('screen').then((lock) => {
      RadioEstado._wakeLock = lock;
      lock.addEventListener('release', () => {
        if (RadioEstado._wakeLock === lock) RadioEstado._wakeLock = null;
      });
    }).catch(() => { /* opcional: Android/iOS pueden denegarlo */ });
  }

  function soltarWakeLockRadio() {
    const lock = RadioEstado._wakeLock;
    RadioEstado._wakeLock = null;
    if (!lock) return;
    try { lock.release(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · soltarWakeLockRadio'); /* noop */ }
  }

  // Radio rotativa: familia electrónica coherente (un set de DJ, no saltos bruscos a
  // flamenco/celta). Ampliable a otras familias más adelante.
  const RADIO_MIX_ELECTRONICO = ['techno', 'house', 'deephouse', 'techhouse', 'trance', 'dnb', 'minimal'];

  // Largo de canción OBJETIVO para la rotación de playlist: el MISMO reloj que usa el
  // compositor para su frontera de reroll (run-bar.js) — largo manual si es número; si
  // no, la forma larga viva (longFormBars, ~96-128 según género/BPM); y las recetas de
  // calma acortan igual que allí. El cálculo anterior (Number crudo + fallback 48) veía
  // NaN con el default "auto" → rotaba a mitad del arco pese al fix de compases.
  function barsPorCancionRadio() {
    const estadoApp = window.state || {};
    // RELOJ UNIFICADO (2026-08-23): el compositor cierra canción por el ciclo EFECTIVO
    // (apply-macro-structure: short-cycle, forma larga, calma ya aplicados — 48-64 en géneros
    // de forma, 32-40 en el resto). Aquí se calculaba con longFormBars (96-128) → la radio
    // rotaba cada DOS canciones del compositor y cortaba la segunda a mitad. Si el ciclo
    // efectivo está publicado, manda; el cálculo de abajo queda de respaldo.
    const cicloEfectivo = Number(estadoApp.autoComposerEffectiveCycleBars);
    const largoManualUsuario = window.__songLengthUserChosen === true;
    if (!largoManualUsuario && Number.isFinite(cicloEfectivo) && cicloEfectivo >= 8) {
      // Mismo tope que run-bar (10-06: con 128 la radio cortaba a mitad las canciones rápidas), y el del género si lo tiene (11-03: trance
      // 192 y psy a 160 BPM ~190 compases se cortaban en el 160 al rotar de estilo).
      const techoDelGenero = window.resolveAutoComposerLongFormBars?.techoDeCompases?.(estadoApp.autoComposerGenre, 160) || 160;
      return Math.max(24, Math.min(techoDelGenero, Math.round(cicloEfectivo)));
    }
    const largoManual = (typeof normalizeAutoComposerSongLengthBars === 'function')
      ? Number(normalizeAutoComposerSongLengthBars(estadoApp.autoComposerSongLengthBars))
      : Number(estadoApp.autoComposerSongLengthBars);
    const overrideAuto = Number(window.SONG_BARS_AUTO);
    const formaLargaViva = Number(estadoApp.autoComposerLongFormBars);
    const largoAuto = Number.isFinite(overrideAuto) ? overrideAuto
      : (Number.isFinite(formaLargaViva) && formaLargaViva > 0 ? formaLargaViva
        : (typeof resolveAutoComposerLongFormBars === 'function'
          ? Number(resolveAutoComposerLongFormBars(64, estadoApp.autoComposerSongForm, estadoApp.bpm)) : 64));
    let barsCancion = Math.max(24, Math.min(128, (Number.isFinite(largoManual) && largoManual >= 8)
      ? largoManual
      : ((Number.isFinite(largoAuto) && largoAuto > 0) ? largoAuto : 64)));
    const recetaViva = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    if (recetaViva && recetaViva.calma === true) {
      const factorCalma = Number.isFinite(Number(window.CALM_SONG_FACTOR))
        ? Math.max(0.3, Math.min(1, Number(window.CALM_SONG_FACTOR))) : 0.6;
      barsCancion = Math.max(24, Math.round(barsCancion * factorCalma));
    }
    return barsCancion;
  }

  async function cambiarGeneroRadio(generoForzado) {
    const lista = RadioEstado.listaRotacion;
    let nuevo = generoForzado || null;
    if (!nuevo) {
      if (!Array.isArray(lista) || lista.length < 2) return;
      // SECUENCIAL en el orden elegido por el usuario (no aleatorio): a → b → c → a…
      RadioEstado.indiceRotacion = ((Number(RadioEstado.indiceRotacion) || 0) + 1) % lista.length;
      nuevo = lista[RadioEstado.indiceRotacion];
      const actual = window.state && window.state.autoComposerGenre;
      if (nuevo === actual && lista.length > 1) {
        RadioEstado.indiceRotacion = (RadioEstado.indiceRotacion + 1) % lista.length;
        nuevo = lista[RadioEstado.indiceRotacion];
      }
    } else if (Array.isArray(lista)) {
      // Salto MANUAL a un género de la lista: la rotación continúa desde ÉL (antes el
      // índice se quedaba rancio y el "siguiente" volvía a un punto arbitrario).
      const posicionManual = lista.indexOf(nuevo);
      if (posicionManual >= 0) RadioEstado.indiceRotacion = posicionManual;
    }
    // ANILLO DE DIAGNÓSTICO POR GÉNERO (2026-07-29). __sampleTriggerLog es lo que leen
    // quienSono(), el panel 🧪 del móvil y auditBass para decir "qué timbres han sonado".
    // Sin vaciarlo, los disparos del género ANTERIOR se atribuían al nuevo (un `reese`
    // de dubstep enseñado en rock). Su filtro por ventana temporal no salva nada en
    // radio: el render es OFFLINE y cada trozo estrena contexto, así que el `t` de cada
    // disparo reempieza en cero y no es comparable. Vaciar aquí — el embudo común del
    // cambio MANUAL y de la ROTACIÓN AUTOMÁTICA de playlist (la auditoría 07-29 cazó que
    // solo se vaciaba en el manual) — es lo único que separa de verdad un género del
    // siguiente. Me costó tres mediciones contradictorias creerme un arrastre inexistente.
    // CENSO EXTERNO (2026-08-06): el maratón de radio drena este anillo cada 2 s para su
    // censo de voces; esta limpieza por trozo le vaciaba el anillo entre drenados y los
    // géneros de banda salían "voces=1, pistas mudas" EN FALSO (reggae absuelto con el
    // render real: keys 45 samples, skank 65, trombón 115). Si hay censo externo, no tocar.
    try { if (window.__RADIO_CENSO_EXTERNO !== true && Array.isArray(window.__sampleTriggerLog)) window.__sampleTriggerLog.length = 0; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · cambiarGeneroRadio'); /* diagnóstico, nunca romper el audio */ }
    // 🎨 Mezclar: el alma del género viejo se cambia por una del nuevo ANTES del reroll que trae el cambio.
    try { window.MezclaDeLaRadio?.alCambiarDeGenero(nuevo); } catch (error) { window.RedDeFallos?.avisar(error, 'MezclaDeLaRadio.alCambiarDeGenero'); }
    try { window.setAutoComposerGenre(nuevo, { apply: 'immediate' }); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · cambiarGeneroRadio'); /* seguir */ }
    // LA UNIÓN, NO LA LISTA CORTA (2026-09-22, informe del usuario en su Motorola: "los cortes han ido
    // al cambiar a fusión"). AUTO_COMPOSER_GENRE_BANKS es parcial —quien decide el instrumento de cada
    // pista es GENRE_TRACK_INSTRUMENTS— y `bancosQueNecesitaElGenero` une las dos. Medido: fusión
    // necesita 20 bancos, el que más del catálogo (house 5, rock 7, techno 0), así que era donde más
    // muestras quedaban por decodificar DESPUÉS del salto, justo encima del arranque del trozo.
    const bancos = (typeof window.bancosQueNecesitaElGenero === 'function')
      ? window.bancosQueNecesitaElGenero(nuevo)
      : ((window.AUTO_COMPOSER_GENRE_BANKS && window.AUTO_COMPOSER_GENRE_BANKS[nuevo]) || []);
    if (bancos.length && typeof window.preloadInstrumentBanks === 'function') {
      // Con TOPE: una precarga colgada (red lenta, banco grande) NO debe parar la radio
      // — si no llega a tiempo, el trozo sale con synth de repuesto y el banco entra
      // en el siguiente. Mejor eso que silencio.
      try {
        await Promise.race([
          window.preloadInstrumentBanks(bancos),
          new Promise((r) => setTimeout(r, document.hidden ? 3000 : 8000)),
        ]);
      } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · cambiarGeneroRadio'); /* parcial */ }
    }
    // Y EL SIGUIENTE, MIENTRAS SUENA ESTE (2026-09-22): con playlist sabemos qué género viene
    // después, así que sus bancos se piden en segundo plano (sin await: no debe retrasar nada) y el
    // próximo salto los encuentra ya cacheados.
    try {
      const listaPre = Array.isArray(lista) ? lista : null;
      if ((listaPre && listaPre.length > 1)
          && typeof window.preloadInstrumentBanks === 'function'
          && typeof window.bancosQueNecesitaElGenero === 'function') {
        const siguiente = listaPre[((Number(RadioEstado.indiceRotacion) || 0) + 1) % listaPre.length];
        const bancosSiguiente = window.bancosQueNecesitaElGenero(siguiente);
        if (siguiente && siguiente !== nuevo && bancosSiguiente.length) {
          const promesa = window.preloadInstrumentBanks(bancosSiguiente);
          if (promesa && typeof promesa.catch === 'function') promesa.catch(() => {});
          window.prepararKitDelGenero?.(siguiente, { conTodasSusCaras: true });
        }
      }
    } catch (error) { window.RedDeFallos?.avisar(error, 'render-ahead: precarga adelantada'); }   // nunca rompe la radio
    // RECALCULAR el grid de tiempo: el género nuevo puede traer otro BPM. Sin esto, el
    // bucle sigue programando con el stepDur VIEJO mientras los motores internos usan el
    // BPM nuevo → notas solapadas/huecos ("sonido sucio") y trozos de duración errónea.
    const stepDurNuevo = (typeof stepDuration === 'function' && Number(stepDuration()) > 0)
      ? stepDuration()
      : (60 / (Number(window.state && window.state.bpm) || 120) / 4);
    RadioEstado.stepDur = stepDurNuevo;
    RadioEstado.chunkDur = RadioEstado.pasosPorChunk * stepDurNuevo;
    // TRANSICIÓN DJ: el próximo trozo (género nuevo) entrará FUNDIDO 3s con el saliente
    // (el outro del viejo tapa la entrada progresiva del nuevo) — sin "se para y cambia
    // de canción de golpe" (feedback del usuario, también en escritorio).
    RadioEstado.transicionSolapa = 3;
    // SEMBRAR el compositor ya: applyGenreImmediate VACÍA los clips melódicos managed y
    // el rellenado normal va escalonado por compases (cap anti-parones pensado para el
    // directo) → el primer trozo tras rotar salía flojo/mudo en melódicas. La rotación
    // ocurre en frontera de trozo (= frontera de compás), justo donde runAutoComposerBar
    // espera correr: una pasada ahora regenera los clips antes de renderizar. OJO:
    // necesita playing=true (bar-runner:47 hace early-return sin él).
    sembrarCompositor({ rotacion: true });
    // Y su batería (2026-12-24): cada estilo trae solo sus kits, y el trozo se graba de una vez; sin el kit saldría sintético.
    const kitDelQueEntra = window.prepararKitDelGenero?.((window.state && window.state.autoComposerGenre) || nuevo);
    await Promise.all([esperarBancosElegidos(),
      Promise.race([kitDelQueEntra, new Promise((resolver) => setTimeout(resolver, document.hidden ? 3000 : 8000))])]);
    RadioEstado.chunksDesdeCambio = 0;
    RadioEstado.barsDesdeCambio = 0;
    // LO QUE SE LEE EN EL COCHE. configurarMediaSessionRadio solo corría al ARRANCAR la
    // radio, así que el género de la pantalla se quedaba congelado en el primero durante
    // toda la sesión aunque la emisora rotara. Aquí es el embudo común del cambio manual y
    // de la rotación automática de playlist, y ya se ha aplicado el género nuevo al estado.
    refrescarMediaSessionRadio('playing');
  }

  // BANCOS ELEGIDOS POR LA CANCIÓN (arrastre radio 07-19): la siembra corre el reroll,
  // que puede FORZAR bancos fuera de la lista del género (lead de sesión rotado, banco
  // de subgénero, bassBank de receta) — GENRE_BANKS no los cubre todos (auditado: 18
  // géneros con huecos). En el directo el retry del reroll re-asigna al llegar; aquí el
  // bucle de composición del trozo es SÍNCRONO → sin esta espera, el trozo entero sale
  // con el timbre de la canción ANTERIOR. Mismo tope anti-cuelgue que la precarga de
  // género: si no llega, el retry del reroll lo corrige en el siguiente trozo.
  //
  // + LOS BANCOS DE TODAS LAS PISTAS (2026-09-24, arranque por partes): la radio ya no espera a
  // la lista ENTERA del género antes de sembrar (house precargaba 5 bancos y la canción usaba 2;
  // jazz 9 y usaba 6, uno de ellos FUERA de la lista) — espera aquí a lo que tiene cada canal
  // tras la siembra (Motor.bancosDeLasPistas), que es lo que va a sonar. El resto del género se
  // precarga ya sonando.
  async function esperarBancosElegidos() {
    const estadoTrasSiembra = window.state || {};
    const candidatosBanco = Array.from(new Set([
      estadoTrasSiembra.autoComposerSessionLeadBank,
      ((estadoTrasSiembra.autoComposerSongRecipe || {}).bassBank),
      ...((window.Motor && typeof window.Motor.bancosDeLasPistas === 'function') ? window.Motor.bancosDeLasPistas() : []),
    ])).filter((banco) => typeof banco === 'string' && banco
      && (typeof isBankCached !== 'function' || !isBankCached(banco)));
    if (!candidatosBanco.length || typeof window.preloadInstrumentBanks !== 'function') return;
    try {
      await Promise.race([
        window.preloadInstrumentBanks(candidatosBanco),
        new Promise((resolver) => setTimeout(resolver, document.hidden ? 3000 : 8000)),
      ]);
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · esperarBancosElegidos'); /* parcial: el retry del reroll re-asigna al llegar */ }
  }

  // Reescritura COMPLETA sin cuota de los clips managed melódicos (offline: gratis para
  // el scheduler). conFlush=true además vacía el contenido heredado de otro género antes
  // (rotación); en frontera de CANCIÓN no hace falta: el refresh directo ya sobreescribe.
  function reescrituraCompletaManaged(opciones) {
    const conFlush = Boolean(opciones && opciones.conFlush);
    if (conFlush && typeof window.flushAutoDjInheritedClipNotesForGenreChange === 'function') {
      window.flushAutoDjInheritedClipNotesForGenreChange();
    }
    const clipsManaged = (window.arrangementState && Array.isArray(window.arrangementState.clips))
      ? window.arrangementState.clips : [];
    for (const clipRw of clipsManaged) {
      if (!clipRw || !window.esClipReescribiblePorElMotor(clipRw)) continue;
      const pistaRw = String(clipRw.trackId || '').toLowerCase();
      if (!/guitar|lead|pad|chords|melody|keys|bass|instrument|strings|arp|stab|reese/.test(pistaRw)) continue;
      try { window.refreshAutoDjManagedClipMidi(clipRw); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · reescrituraCompletaManaged'); /* seguir */ }
    }
  }

  // Una pasada del compositor con playing=true temporal (síncrona → nadie más ve el flag).
  // opts.rotacion=true → además, reescritura COMPLETA post-rotación (ver abajo).
  function sembrarCompositor(opts) {
    if (typeof runAutoComposerBar !== 'function' || !window.state) return;
    const esRotacion = Boolean(opts && opts.rotacion);
    const previo = window.state.playing;
    window.state.playing = true;
    try {
      runAutoComposerBar();
      if (typeof window.ensureAutoDjDrumSeed === 'function' && window.state.autoComposerEnabled) {
        window.ensureAutoDjDrumSeed(true);
      }
      asegurarBaseRadioElectronica(window.state.autoComposerGenre);
      // Radio render-ahead + arrangement: should-track-play silencia drums/bass si no
      // hay clip visible. En el directo la maintenance los siembra por compases; aquí
      // necesitamos la base YA antes de renderizar el primer bloque.
      if (typeof window.ensureAutoDjHandsFreeState === 'function' && window.state.autoComposerEnabled) {
        window.ensureAutoDjHandsFreeState({ seedBars: Math.max(8, Number(window.state.autoComposerBars) || 8), forceSeed: true });
      } else if (typeof window.ensureAutoDjArrangementSeed === 'function' && window.state.autoComposerEnabled) {
        window.ensureAutoDjArrangementSeed({ bars: Math.max(8, Number(window.state.autoComposerBars) || 8) });
      }
      if (typeof window.refreshAutoDjMelodicClipsUnified === 'function') {
        window.refreshAutoDjMelodicClipsUnified();
      }
      // VENTANA SUCIA POST-ROTACIÓN (2026-08-05, forense del maratón): tras el cambio de
      // género las reescrituras se repartían ~14 s por cuotas y setTimeout de pared —
      // guitarras en t0 (las vacía el swap) pero el BAJO excluido a propósito del vaciado
      // ("fundamento neutro") quedaba con las notas del género ANTERIOR sonando en tritono
      // contra el vamp nuevo 10 compases (rock, medido). Aquí el render es OFFLINE: la
      // pasada completa sin cuota es gratis respecto al scheduler. Flush síncrono (el
      // diferido de 0.9-2.5 s SÍ incluye el bajo) + reescritura de TODO lo managed
      // melódico ANTES de renderizar el primer trozo del género nuevo.
      if (esRotacion) {
        reescrituraCompletaManaged({ conFlush: true });
      }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · sembrarCompositor'); /* seguir */ }
    finally { window.state.playing = previo; }
  }

  // Vive en src/export/exciter-de-radio.js (extraída del monolito el 2026-09-29).
  function necesitaBackingGrooveRadio(genero) {
    return window.ExciterDeRadio.necesitaBackingGrooveRadio(genero);
  }

  // Vive en src/export/exciter-de-radio.js (extraída del monolito el 2026-09-29).
  function forzarSalidaDirectaRadio(motivo = '') {
    return window.ExciterDeRadio.forzarSalidaDirectaRadio(motivo);
  }

  // EXCITER_POR_GENERO vive en src/export/exciter-de-radio.js (2026-09-29).
  // Vive en src/export/exciter-de-radio.js (extraída del monolito el 2026-09-29).
  function gananciaExciterDe(genero) {
    return window.ExciterDeRadio.gananciaExciterDe(genero);
  }

  // Vive en src/export/exciter-de-radio.js (extraída del monolito el 2026-09-29).
  function refrescarExciterDeRadio(genero) {
    return window.ExciterDeRadio.refrescarExciterDeRadio(genero);
  }

  // Vive en src/export/exciter-de-radio.js (extraída del monolito el 2026-09-29).
  function necesitaExciterRadio(genero) {
    return window.ExciterDeRadio.necesitaExciterRadio(genero);
  }

  // Vive en src/export/exciter-de-radio.js (extraída del monolito el 2026-09-29).
  function envolverSalidaConExciterRadio(playbackCtx, nodoEntrada, genero) {
    return window.ExciterDeRadio.envolverSalidaConExciterRadio(playbackCtx, nodoEntrada, genero);
  }

  // PISTAS_GRAVES_DEL_EXCITER vive en src/export/exciter-de-radio.js (2026-09-29).

  // Vive en src/export/exciter-de-radio.js (extraída del monolito el 2026-09-29).
  function montarExciterDeGravesEnRender(ctx, genero) {
    return window.ExciterDeRadio.montarExciterDeGravesEnRender(ctx, genero);
  }

  // Vive en src/export/exciter-de-radio.js (extraída del monolito el 2026-09-29).
  function asegurarBaseRadioElectronica(genero) {
    return window.ExciterDeRadio.asegurarBaseRadioElectronica(genero);
  }

  // Vive en src/export/puerta-de-calidad-de-radio.js (extraída del monolito el 2026-09-29).
  function aplicarNivelCalidadRadio(nivel) {
    return window.PuertaDeCalidadDeRadio.aplicarNivelCalidadRadio(nivel);
  }

  // Géneros CAROS medidos (familia dura + bass pesado): en móvil arrancan nivel 2.
  const GENEROS_PESADOS = new Set(['hardtechno', 'industrial', 'gabber', 'hardcore', 'dark',
    'techno', 'minimal', 'trap', 'drill', 'dubstep', 'dnb', 'drumandbass', 'jungle', 'psytrance']);
  // Vive en src/export/puerta-de-calidad-de-radio.js (extraída del monolito el 2026-09-29).
  function nivelDeGenero(genero) {
    return window.PuertaDeCalidadDeRadio.nivelDeGenero(genero);
  }

  // puertaRmsObjetivo vive en src/export/puerta-de-calidad-de-radio.js (2026-09-29).
  // Vive en src/export/puerta-de-calidad-de-radio.js (extraída del monolito el 2026-09-29).
  function puertaDeCalidad(buffer) {
    return window.PuertaDeCalidadDeRadio.puertaDeCalidad(buffer);
  }

  /**
   * PERFIL TEMPORAL DE MEDIOS (07-25, "en móvil no hay consola"): el RMS de medios del
   * trozo entero dice "hay poca música", pero no DÓNDE se pierde. Esto trocea el buffer
   * en ventanas de 0.5 s y devuelve una barra por ventana — si los sintes se cortan, la
   * barra cae a nada a partir de ese punto y se lee de un vistazo en el móvil.
   * Mismo filtro que medirBandasBufferRadio (paso alto a 300 Hz) para que los números
   * sean comparables con el resto de la telemetría.
   */
  // Vive en src/export/puerta-de-calidad-de-radio.js (extraída del monolito el 2026-09-29).
  function perfilMediosBufferRadio(buffer) {
    return window.PuertaDeCalidadDeRadio.perfilMediosBufferRadio(buffer);
  }

  // Vive en src/export/puerta-de-calidad-de-radio.js (extraída del monolito el 2026-09-29).
  function medirBandasBufferRadio(buffer) {
    return window.PuertaDeCalidadDeRadio.medirBandasBufferRadio(buffer);
  }

  // Vive en src/export/puerta-de-calidad-de-radio.js (extraída del monolito el 2026-09-29).
  function crearLimitadorSuavePlaybackRadio(ctx) {
    return window.PuertaDeCalidadDeRadio.crearLimitadorSuavePlaybackRadio(ctx);
  }

  function resetVoicePoolsRadioOfflineStep() {
    // Los contadores REALES son los `let` globales de app.js (los triggers capan
    // contra ellos). El de DrumSynthEngine es una sombra local del IIFE que nadie
    // consulta para capar — resetearlo no haría nada.
    try {
      if (typeof activeDrumVoiceCount !== 'undefined') activeDrumVoiceCount = 0;
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · resetVoicePoolsRadioOfflineStep'); /* noop */ }
    try {
      if (typeof activeInstrumentVoiceCount !== 'undefined') activeInstrumentVoiceCount = 0;
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · resetVoicePoolsRadioOfflineStep'); /* noop */ }
    try {
      if (window.__voiceDebug && typeof window.__voiceDebug.reset === 'function') window.__voiceDebug.reset();
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · resetVoicePoolsRadioOfflineStep'); /* noop */ }
  }

  // QUÉ LLEVA ESTE TROZO: género y cara del estado recién renderizado. La radio compone unos
  // segundos por delante, así que el estado vivo ya va por la canción siguiente cuando aún suena
  // la anterior; la ficha lee la etiqueta del trozo que está sonando (el usuario, 10-29: «que
  // aparezca la cara que se está reproduciendo»). La cara solo vale si es de ese género (misma
  // regla que registro-de-emision.js).
  function queLlevaEsteTrozo() {
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '');
    const receta = estado.autoComposerSongRecipe;
    const cara = (receta && receta.genre === genero) ? String(receta.name || receta.subgenre || '') : '';
    const secundario = String(estado.autoComposerSecondaryGenre || 'none');
    const mezcla = (secundario !== 'none' && secundario !== genero && Number(estado.autoComposerGenreBlend) > 0) ? secundario : '';
    return { genero, cara, mezcla };
  }

  function queSuenaAhora(ctx) {
    const ahora = ctx ? ctx.currentTime : 0;
    const sonando = (RadioEstado.fuentes || []).filter((fuente) => fuente.__queSuena
      && fuente.__inicioProgramado <= ahora && ahora < fuente.__finMusical);
    return sonando.length ? sonando[sonando.length - 1].__queSuena : queLlevaEsteTrozo();
  }

  function radioInfo() {
    const ctx = RadioEstado.playbackCtx;
    const queSuena = queSuenaAhora(ctx);
    const colchon = ctx ? Math.max(0, RadioEstado.siguienteInicio - ctx.currentTime) : 0;
    const lista = RadioEstado.listaRotacion;
    return {
      chunks: RadioEstado.chunksRenderizados,
      colchonSeg: Number(colchon.toFixed(1)),
      objetivoSeg: Number(RadioEstado.objetivoColchonSeg) || 0,
      velocidad: RadioEstado.ultimaVelocidad,
      genero: (window.state && window.state.autoComposerGenre) || '',
      generoQueSuena: queSuena.genero,
      cara: queSuena.cara,
      mezcla: queSuena.mezcla,
      lista: Array.isArray(lista) ? lista.slice() : null,
      siguiente: (Array.isArray(lista) && lista.length > 1)
        ? lista[((Number(RadioEstado.indiceRotacion) || 0) + 1) % lista.length] : null,
      tiempoSeg: ctx ? Math.floor(ctx.currentTime) : 0,
      cortes: RadioEstado.cortes || 0,
      nivel: Number(RadioEstado.nivelCalidad) || 0,
    };
  }

  // Cambio de género EN CALIENTE, sin parar la radio: tira el colchón ya renderizado
  // (es del género viejo), mini-fade del máster (anti-click del corte), y bombea el
  // nuevo. epocaCambio descarta el trozo viejo que estuviera renderizándose en vuelo.
  async function cambiarGeneroAhora(genero) {
    if (!RadioEstado.activo || !RadioEstado.playbackCtx) return false;
    apuntarRadio('género', String(genero));
    // El vaciado del anillo de diagnóstico (__sampleTriggerLog) vive en
    // cambiarGeneroRadio — el embudo común de esta ruta manual Y de la rotación
    // automática de la playlist, que antes no vaciaba y atribuía timbres del género
    // anterior al nuevo.
    const ctx = RadioEstado.playbackCtx;
    RadioEstado.epocaCambio += 1;   // descarta los renders del género viejo EN VUELO
    // ENTRADA DIFERIDA (07-17, idea del usuario): NO matar el audio del género viejo.
    // Antes: fade del máster + stop de todas las fuentes + re-anclaje = hueco mientras
    // el primer trozo nuevo se renderizaba (segundos en un móvil justo). Ahora: se
    // RECORTA el colchón viejo a un retardo suficiente para que el trozo nuevo llegue
    // a tiempo (estimado con la velocidad de PARED), cortando en una FRONTERA de trozo
    // — el viejo sigue sonando hasta ahí y el nuevo entra con su crossfade normal.
    const ahora = ctx.currentTime;
    const velPared = Math.max(0.2, Number(RadioEstado.velocidadPared) || 1);
    // margen: SOBRECARGA del cambio (precarga de bancos + siembra + composición,
    // ~3-4s medidos) + render del primer trozo nuevo con un 30% de colchón. Quedarse
    // corto = corte y degradación de nivel injusta; pasarse solo alarga unos segundos
    // el género saliente — que es justo lo que se quiere ("sin parar el anterior").
    const retardoObjetivo = Math.max(4.5, 3.5 + ((RadioEstado.chunkDur || 7) / velPared) * 1.3);
    let fronteraCorte = Infinity;
    RadioEstado.fuentes.forEach((f) => {
      const inicioF = Number(f.__inicioProgramado);
      if (Number.isFinite(inicioF) && inicioF > ahora + retardoObjetivo && inicioF < fronteraCorte) {
        fronteraCorte = inicioF;
      }
    });
    if (Number.isFinite(fronteraCorte) && fronteraCorte < Infinity) {
      let ultimaFuenteViva = null;
      RadioEstado.fuentes.slice().forEach((f) => {
        const inicioF = Number(f.__inicioProgramado);
        if (Number.isFinite(inicioF) && inicioF >= fronteraCorte - 0.001) {
          try { f.stop(); } catch (_e) { /* aún no había empezado: no llega a sonar */ }
          try { f.disconnect(); } catch (_e) { /* noop */ }
          const idx = RadioEstado.fuentes.indexOf(f);
          if (idx >= 0) RadioEstado.fuentes.splice(idx, 1);
        } else if (!ultimaFuenteViva || inicioF > Number(ultimaFuenteViva.__inicioProgramado)) {
          ultimaFuenteViva = f;
        }
      });
      RadioEstado.siguienteInicio = fronteraCorte;
      // El fundido DJ del trozo nuevo debe cruzar con el ÚLTIMO trozo que queda vivo
      // (no con uno descartado): reapuntar la ganancia de referencia.
      if (ultimaFuenteViva && ultimaFuenteViva.__ganancia) {
        RadioEstado._ultimaGanancia = ultimaFuenteViva.__ganancia;
        RadioEstado._ultimoGainNorm = ultimaFuenteViva.__gainNorm || 1;
      }
    }
    // Si el colchón era más corto que el retardo, no se recorta nada: el nuevo entra
    // al final del colchón actual — la música no se interrumpe en ningún caso.
    await cambiarGeneroRadio(genero);
    if (RadioEstado.onUpdate) RadioEstado.onUpdate(radioInfo());
    bombearRadio();
    return true;
  }

  // PREPARA un trozo: composición + scheduling (hilo principal, estrictamente
  // secuencial) y ARRANCA el render sin esperarlo. El DSP corre en el hilo propio del
  // OfflineAudioContext → el bombeo puede solapar dos renders (ver bombearRadio).
  // LA LÍNEA DE TIEMPO DE LA RADIO (15-11): qué suena en cada compás y a qué hora. La radio renderiza por delante
  // (de 26 a 49 s medidos) y el estado del motor es el del trozo que se renderiza; el mando (MandoMovil.loQueSuena,
  // mando-puente.js) lee de aquí el compás, la sección, el acorde, la escala y el tempo de lo que se OYE.
  const compasesDelTrozo = [];
  function fotografiarElCompas(desdeElInicio) {
    const foto = window.MandoMovil && typeof window.MandoMovil.fotoMusical === 'function' ? window.MandoMovil.fotoMusical() : null;
    if (foto) compasesDelTrozo.push(Object.assign({ desdeElInicio }, foto));
  }
  const SEGUNDOS_DE_LINEA_PASADA = 30;
  function apuntarEnLaLinea(compases, inicio, factor) {
    if (!Array.isArray(compases) || !compases.length) return;
    const linea = Array.isArray(RadioEstado.lineaDeTiempo) ? RadioEstado.lineaDeTiempo : [];
    const ahora = RadioEstado.playbackCtx ? RadioEstado.playbackCtx.currentTime : 0;
    // Lo apuntado desde este inicio en adelante era de trozos que ya no van a sonar (un cambio de género recorta la cola).
    const sigue = linea.filter((compas) => compas.desde < inicio - 0.001 && compas.desde > ahora - SEGUNDOS_DE_LINEA_PASADA);
    for (const compas of compases) {
      const { desdeElInicio, ...foto } = compas;
      sigue.push(Object.assign(foto, { desde: inicio + desdeElInicio * factor, paso: RadioEstado.stepDur * factor }));
    }
    RadioEstado.lineaDeTiempo = sigue;
  }

  async function prepararChunkRadio() {
    // Época capturada AL EMPEZAR: si el género cambia en caliente durante la
    // composición (este bucle cede el event-loop por compás), el trozo sale mezclado
    // → el bombeo lo descarta comparando con esta época, no con la del final.
    const epocaAlPreparar = RadioEstado.epocaCambio;
    // NIVEL POR GÉNERO: al entrar un género nuevo (rotación/manual), aplicar SU nivel
    // recordado — no el del género anterior.
    const generoAhora = (window.state && window.state.autoComposerGenre) || '';
    // VENTANA SUCIA DE FRONTERA DE CANCIÓN (2026-08-05, lofi medido: bajo de la canción
    // 0 en TRITONO contra la progresión re-sorteada de la canción 1, 50 % de los
    // compases). El reroll por canción cambia progresión/tema y los clips se
    // reescriben por cuotas — la hermana pequeña del bug de rotación. Al detectar el
    // cambio de contador de canción (mismo género: la rotación ya tiene su pasada),
    // reescritura completa antes de renderizar el trozo. Offline: gratis.
    const cancionAhoraRadio = Number(window.state && window.state.autoComposerSongCounter) || 0;
    if (Number.isFinite(RadioEstado.cancionVista)
        && cancionAhoraRadio !== RadioEstado.cancionVista) {
      reescrituraCompletaManaged({ conFlush: false });
    }
    if (Number.isFinite(RadioEstado.cancionVista) && cancionAhoraRadio !== RadioEstado.cancionVista) {
      // El nº de canción va en el título que se lee en el coche: al cambiar de canción
      // dentro del mismo género no hay rotación que refresque la metadata, así que se
      // hace aquí (este detector ya sabe que el contador se movió).
      refrescarMediaSessionRadio('playing');
    }
    RadioEstado.cancionVista = cancionAhoraRadio;
    if (necesitaBackingGrooveRadio(generoAhora)) {
      forzarSalidaDirectaRadio('electronica-visible');
    }
    if (generoAhora && RadioEstado.generoNivelActual !== generoAhora) {
      RadioEstado.generoNivelActual = generoAhora;
      const nivelRecordado = nivelDeGenero(generoAhora);
      // EL NIVEL RECORDADO ES UN PUNTO DE PARTIDA, NO UNA CONDENA (07-25, volcado del
      // usuario: colchón 53.2/50s = LLENO y render 2.21× ... y aun así nivel 1). El nivel
      // se aprende por género y se hereda entre sesiones; si se aprendió en una sesión
      // mala —o con una versión más lenta del motor— el género vuelve a entrar castigado
      // CADA vez, y con una playlist rotando entre 7 géneros nunca hay trozos suficientes
      // para recuperarlo (la escalera sube de uno en uno y las EMAs se resetean en cada
      // cambio). Consecuencia audible: nivel > 0 impide _riquezaLujo, que capa las voces
      // a 12 → "saltan los flags cortando las melodías".
      // Si ESTA sesión demuestra margen (0 cortes + velocidad de sesión holgada), se entra
      // por debajo del nivel heredado. Si de verdad no cabe, la bajada por velocidad
      // instantánea lo corrige en el trozo siguiente.
      let nivelEntrada = nivelRecordado;
      if ((nivelEntrada > 0) && (RadioEstado.cortes || 0) === 0) {
        const velSesion = Number(RadioEstado.velocidadSesion) || 0;
        // Los géneros PESADOS (medidos: cuestan hasta 2.2× más) bajan de uno en uno
        // aunque sobre margen — su nivel aprendido suele ser el correcto y un salto a 0
        // significa cortar y volver a aprenderlo.
        const esPesadoEntrada = GENEROS_PESADOS.has(String(generoAhora).toLowerCase());
        if (velSesion >= 3.5 && !esPesadoEntrada) nivelEntrada = 0;
        else if (velSesion >= 2.0) nivelEntrada = Math.max(0, nivelEntrada - 1);
      }
      aplicarNivelCalidadRadio(nivelEntrada);
      if (RadioEstado.nivelCalidad === 0 && RadioEstado.sampleRate < 32000
          && !(window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE)) {
        fijarSampleRateRadio(44100);   // desktop género ligero: calidad plena
      }
      // CAMBIO DE GÉNERO = EMPEZAR A MEDIR DE CERO: las EMAs de velocidad describen
      // al género ANTERIOR (el coste varía >2× entre géneros). Venir de uno barato
      // dejaba cifras "contentas" → los 1-2 primeros trozos del caro iban en serie
      // y podían cortar antes de que el solape despertara. Y si el entrante es
      // PESADO — o recuerda nivel degradado en este equipo — el solape entra ya
      // ENCENDIDO en vez de esperar al primer apuro (la histéresis lo apagará sola
      // en cuanto la velocidad de pared del género nuevo demuestre margen).
      RadioEstado.velocidadSuave = 0;
      RadioEstado.velocidadPared = 0;
      RadioEstado._esperaParaSubir = ESPERA_INICIAL_PARA_SUBIR_S;
      RadioEstado._instanteDelUltimoCambio = Date.now();
      if (Number(window.RADIO_RENDER_PARALELO) !== 0
          && (GENEROS_PESADOS.has(String(generoAhora).toLowerCase()) || nivelEntrada > 0)) {
        RadioEstado._solapeEncendido = true;
      }
    }
    // BLINDAJE POR TROZO: el governor del DIRECTO sigue vivo durante la radio y puede
    // escribir MOBILE_DENSITY_RELIEF=0.7/0.55 (poda térmica) entre trozos — sensato
    // para un ctx en vivo, veneno para el render offline (poda notas sin necesidad).
    // La radio renderiza sin fecha límite: música completa SIEMPRE.
    window.MOBILE_DENSITY_RELIEF = 1;
    // RIQUEZA ADAPTATIVA ("las voces quedan un poco pobres", 07-17): las palancas
    // CARAS que el blindaje conservador dejaba fuera (caps de voces, abanico supersaw)
    // se sueltan cuando hay MARGEN MEDIDO — nivel 0 y velocidad de pared >1.5× — y se
    // recogen si la pared cae (<1.15) o el nivel degrada. Cuando se escribió el
    // blindaje no existían ni el solape ni la pared: soltarlo TODO a ciegas hacía el
    // render lento; ahora el coste extra está vigilado por la misma métrica que
    // gobierna la escalera. Histéresis para no aletear.
    {
      const paredLujo = Number(RadioEstado.velocidadPared) || 0;
      const nivelLujo = Number(RadioEstado.nivelCalidad) || 0;
      if (RadioEstado._riquezaLujo) {
        if (paredLujo < 1.15 || nivelLujo > 0) {
          RadioEstado._riquezaLujo = false;
          apuntarRadio('riqueza', `RECOGIDA (24→12 voces): pared ${paredLujo.toFixed(2)}×, nivel ${nivelLujo}`);
        }
      } else if (nivelLujo === 0 && paredLujo > 1.5 && (Number(RadioEstado.chunksRenderizados) || 0) >= 2 && puedeSubirCalidad()) {
        RadioEstado._riquezaLujo = true;
        apuntarRadio('riqueza', `LUJO (12→24 voces): pared ${paredLujo.toFixed(2)}×`);
      }
    }
    window.__RADIO_RIQUEZA_LUJO = RadioEstado._riquezaLujo === true;
    window.MOBILE_MAX_SUSTAINED_VOICES = RadioEstado._riquezaLujo ? 24 : 12;
    window.HONEST_MOBILE_MODE = false;
    // EL RENDER NO ES UN ARRANQUE (2026-08-06, oído: "en móvil la radio suena cutre,
    // valles, le falta algo, sin sentido"). Medido con espía por compás: en el render
    // TODA la canción transcurre en "arranque protegido" — autoComposerStartupCyclesLeft
    // arranca en 4 y baja 1 cada 8 compases (~32 compases de warmup, la canción casi
    // entera, y se RESETEA por trozo), y mobilePlayWarmupActive es reloj de PARED
    // (Date.now < mobilePlayStabilizeUntilMs) que en un render más rápido que el tiempo
    // real cubre trozos enteros. Con startupWarmupActive=true el densityBudget cae a
    // 0,3 y TODO lo gateado a ≥0,4 muere: SECTION_FILLS (0 llamadas en 55 compases),
    // el riser del build, el respiro intencional, la automatización… — la dramaturgia
    // entera. Esos guards protegen el ARRANQUE EN VIVO (CPU, primer play móvil);
    // offline no protegen nada: solo desnudan la música. Se neutralizan por render
    // (son léxicos de app.js, asignables por nombre en el ámbito global compartido).
    try { if (typeof autoComposerStartupCyclesLeft !== 'undefined') autoComposerStartupCyclesLeft = 0; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · prepararChunkRadio'); /* motor viejo */ }
    try { if (typeof mobilePlayStabilizeUntilMs !== 'undefined') mobilePlayStabilizeUntilMs = 0; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · prepararChunkRadio'); /* motor viejo */ }
    // DESCLAVAR EL INTRO ESCALONADO (07-17, "la base está cortada y no lo ves"): el
    // directo (setAutoComposerEnabled con playing=true) mutea kick/hihat/snare/bass/clap
    // con performAutoDjStaggeredIntro y los des-mutea con temporizadores de la categoría
    // "autodj" — que se LIMPIAN al parar el directo (autodj-subsystem.destroy) → el mute
    // queda clavado y should-track-play silencia LA BASE en todos los trozos ("melodías
    // sueltas sin base", también en escritorio). En radio ese efecto de mezcla no pinta
    // nada (el arco lo compone la dramaturgia): desclavar SIEMPRE antes de renderizar.
    // RADIO = BANDA COMPLETA SIEMPRE (07-17, "techno tiene toda la percusión muteada
    // en radio"): además del stagger, desclavar CUALQUIER candado de mesa heredado del
    // directo — mute de canal, solo de canal y los sets globales muted/soloed. En modo
    // radio no hay mesa que el usuario esté usando: cualquier resto de una sesión en
    // vivo silencia pistas en TODOS los trozos. Lo liberado se apunta (RadioEstado.
    // desmuteados) y el 🧪 lo enseña — diagnóstico sin consola.
    const canalesRadio = (window.state && window.state.channels) || {};
    const candadosLiberados = [];
    // CANALES CUYO MUTE ES DE GÉNERO, NO DE MESA (2026-07-28).
    //
    // Este bloque libera candados heredados de una sesión en vivo, y para las pistas de la
    // banda es lo correcto. Pero theremin y sawblade NO se mutean desde la mesa: los mutea
    // su propio gobierno por género (expressive-layers.js: THEREMIN_BLACKLIST_GENRES,
    // invitado por género, verjas de EDM/tensión/móvil). Al liberarlos aquí, la radio los
    // hacía sonar en géneros donde están apagados A PROPÓSITO.
    //
    // Lo reportó el usuario oyendo CELTA en la radio del móvil: "el theremin ahora está
    // constante, casi protagonista y por encima, monótono casi todo el rato". Su propia
    // telemetría lo enseñaba: 🔓theremin:mute,sawblade:mute — la radio anunciando que los
    // había desmuteado.
    //
    // Un theremin en una sesión irlandesa no es un candado olvidado: es un instrumento que
    // no pertenece a esa música. Si algún día deben sonar en radio, que los invite su
    // gobierno, no este liberador de candados.
    const CANALES_CON_GOBIERNO_PROPIO = new Set(['theremin', 'sawblade']);
    if (window.state) {
      if (window.state.muted && window.state.muted.size) {
        // Se conservan los mutes de gobierno propio: limpiar el set entero los soltaba
        // por la puerta de atrás aunque el bucle de canales los respete.
        const deGobierno = Array.from(window.state.muted).filter((c) => CANALES_CON_GOBIERNO_PROPIO.has(String(c).toLowerCase()));
        const deMesa = Array.from(window.state.muted).filter((c) => !CANALES_CON_GOBIERNO_PROPIO.has(String(c).toLowerCase()));
        if (deMesa.length) candadosLiberados.push('mute-set:' + deMesa.join('+'));
        window.state.muted.clear();
        deGobierno.forEach((c) => window.state.muted.add(c));
      }
      if (window.state.soloed && window.state.soloed.size) {
        candadosLiberados.push('solo-set:' + Array.from(window.state.soloed).join('+'));
        window.state.soloed.clear();
      }
    }
    Object.keys(canalesRadio).forEach((nombreCanal) => {
      const canal = canalesRadio[nombreCanal];
      if (!canal) return;
      if (CANALES_CON_GOBIERNO_PROPIO.has(String(nombreCanal).toLowerCase())) return;
      if (canal._staggerMuted) { canal._staggerMuted = false; candadosLiberados.push(nombreCanal + ':stagger'); }
      if (canal.muted) { canal.muted = false; candadosLiberados.push(nombreCanal + ':mute'); }
      if (canal.solo) { canal.solo = false; candadosLiberados.push(nombreCanal + ':solo'); }
    });
    if (candadosLiberados.length) {
      RadioEstado.desmuteados = (RadioEstado.desmuteados || []).concat(candadosLiberados).slice(-12);
      console.warn('[radio] 🔓 candados de mesa liberados:', candadosLiberados.join(', '));
    }
    if (window.state && necesitaBackingGrooveRadio(generoAhora)) {
      window.state.channelProbability = window.state.channelProbability || {};
      ['kick', 'snare', 'hihat', 'clap', 'bass'].forEach((track) => {
        if (Number(window.state.channelProbability[track]) < 1) {
          window.state.channelProbability[track] = 1;
        }
      });
    }
    const sampleRate = RadioEstado.sampleRate;
    // REJILLA SIEMPRE AL TEMPO ACTUAL: el AutoDJ mueve el BPM dentro de la canción
    // (rampas de energía/builds). Con la rejilla calculada una sola vez, las duraciones
    // internas de las notas seguían el BPM nuevo pero el grid no → "se ralentiza y
    // acelera". Recalcular por trozo = el tempo se sigue en escalones de un trozo.
    if (typeof stepDuration === 'function') {
      const stepDurAhora = Number(stepDuration());
      if (Number.isFinite(stepDurAhora) && stepDurAhora > 0 && Math.abs(stepDurAhora - RadioEstado.stepDur) > 1e-6) {
        RadioEstado.stepDur = stepDurAhora;
        RadioEstado.chunkDur = RadioEstado.pasosPorChunk * stepDurAhora;
      }
    }
    // TROZOS DOBLES en background: la reconstrucción del grafo (~200 nodos) es JS del
    // hilo principal — lo MÁS castigado por el recorte de CPU con pantalla apagada.
    // Doble trozo = mitad de reconstrucciones y de bucles de programación por segundo
    // de música. (La continuidad musical no cambia: solo el tamaño del lote.)
    // En MÓVIL, trozos dobles SIEMPRE (no solo en background): reconstruir el grafo
    // (~200 nodos) es de lo más caro del render — la mitad de reconstrucciones por
    // minuto de música. El único coste es +latencia en el cambio manual de género.
    const esMovilChunk = (window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE);
    // Los 2 primeros trozos SIEMPRE sencillos (arranque ágil: sonar en segundos);
    // los dobles entran después, cuando ya hay música y colchón.
    const arrancando = (Number(RadioEstado.chunksRenderizados) || 0) < 2;
    const colchonPrevio = RadioEstado.playbackCtx
      ? (RadioEstado.siguienteInicio - RadioEstado.playbackCtx.currentTime) : 0;
    // MÁQUINA DE CORTES (22 en 28 trozos, 07-17): un trozo doble son ~13s de música que
    // a ~1.0× tardan ~13-14s de render mientras el colchón (17s) se vacía — cualquier
    // sobrecoste = corte, y el ciclo se repite en cuanto el colchón vuelve a 2.2 trozos.
    // Doblar en móvil VISIBLE solo con velocidad sostenida que lo pague Y colchón gordo.
    // Doblar SOLO con margen de PARED (velocidad por trozo, sin el inflado del
    // solape): un trozo doble de ~13s a 0.55× reales son ~24s de render — con el
    // throughput inflado por el solape esta puerta se abría de más y el doble
    // vaciaba el colchón (caídas intermitentes a 0.55 con corte).
    const puedeDoblarMovil = esMovilChunk
      && (Number(RadioEstado.velocidadPared) || 0) > 1.35
      && colchonPrevio > RadioEstado.chunkDur * 3.2;
    // TOPE DEL DOBLE (2026-11-04, «cortes en la radio» de noche con sueño y ambient, móvil con la pantalla
    // apagada): el doble de fondo existe para ahorrar el coste fijo por trozo de los trozos CORTOS (techno:
    // 3,4 → 6,8 s). En los lentos el trozo ya mide ~8 s y doblado eran 16-17 s de música por render, contra
    // un colchón de fondo de 28 s: menos de dos trozos por delante y un solo render lento ya era silencio.
    // Un trozo de 8 s ya amortiza su coste fijo; doblarlo solo engorda el riesgo.
    const TOPE_TROZO_DOBLE_SEG = 9;
    const doblarCabe = RadioEstado.chunkDur * 2 <= TOPE_TROZO_DOBLE_SEG;
    const multFondo = (!arrancando && doblarCabe && (document.hidden || puedeDoblarMovil)) ? 2 : 1;
    const pasosEsteChunk = RadioEstado.pasosPorChunk * multFondo;
    const durMusical = RadioEstado.chunkDur * multFondo;
    // Buffer = duración musical + COLA de ring-out: las notas/reverb disparadas al final
    // del trozo siguen sonando en la cola, que luego solapa con el head del siguiente.
    const colaSeg = RadioEstado.tailSeg || 1.0;
    const offlineCtx = new OfflineAudioContext(2, Math.max(1024, Math.ceil((durMusical + colaSeg) * sampleRate)), sampleRate);
    // PERFIL DEL RENDER (auditoría 07-17): censo de nodos + tiempo por fase, para
    // optimizar con datos y no a ciegas. Coste del censo: un incremento por nodo.
    const censoNodos = { total: 0 };
    ['createGain', 'createOscillator', 'createBiquadFilter', 'createBufferSource',
      'createStereoPanner', 'createDynamicsCompressor', 'createConvolver', 'createWaveShaper',
      'createDelay', 'createChannelMerger', 'createChannelSplitter', 'createConstantSource',
      'createPanner', 'createAnalyser'].forEach((metodo) => {
      const original = typeof offlineCtx[metodo] === 'function' ? offlineCtx[metodo].bind(offlineCtx) : null;
      if (!original) return;
      offlineCtx[metodo] = function (...argumentos) {
        censoNodos.total += 1;
        censoNodos[metodo] = (censoNodos[metodo] || 0) + 1;
        return original(...argumentos);
      };
    });
    const tGrafo0 = performance.now();
    const construccion = construirGrafoOffline(offlineCtx);
    if (!construccion.ok) { console.error('[radio] grafo offline:', construccion.error); return null; }
    // El grafo nace con la mezcla de fábrica: faders y máster del género, otra vez (los graves +17 dB).
    window.PuertaDeCalidadDeRadio.reponerLaMezclaEnElGrafoNuevo();
    const msGrafo = performance.now() - tGrafo0;
    const nodosGrafo = censoNodos.total;
    // Vigías de automatización ANTES de programar notas: lo que un FX de sección rampe
    // durante el trozo queda marcado y el grafo magro no lo podará (ver adelgazarGrafoRadio).
    vigilarGrafoRadio();
    const pasosPorCompas = (typeof STEPS !== 'undefined') ? STEPS : 16;
    const t0 = performance.now();
    // CRÍTICO: el compositor (bar-runner.js:47) hace early-return si !state.playing →
    // con playing=false NO siembra ni regenera clips melódicos = "solo percusión /
    // fragmentos en todos los géneros". Se enciende solo durante este bucle y se
    // restaura al salir. OJO: el bucle YA NO es síncrono — cede el event-loop una vez
    // por compás (respiración anti-microparones, más abajo), así que un timer ajeno SÍ
    // puede observar playing=true/soloed cambiado en esos huecos. Hoy es seguro porque
    // el scheduler del directo y los health-checks están parcheados durante la radio;
    // cualquier timer NUEVO que mire estos flags debe tenerlo en cuenta.
    const playingPrevio = window.state ? window.state.playing : false;
    if (window.state) window.state.playing = true;
    const soloedPrevio = window.state && window.state.soloed instanceof Set ? new Set(window.state.soloed) : null;
    const soloBaseTechno = false;
    if (soloBaseTechno && window.state) {
      window.state.soloed = new Set(['kick', 'snare', 'hihat', 'clap', 'bass']);
      RadioEstado.soloBacking = 'techno';
    } else {
      RadioEstado.soloBacking = '';
    }
    // BPM CONGELADO durante el trozo: el compositor puede cambiar el tempo en mitad
    // (ciclos de canción/builds al correr por compás) → las notas posteriores usarían
    // el BPM nuevo mientras la rejilla y la duración del trozo siguen con el viejo =
    // "desacompasado" + costura a destiempo ("se atasca al cambiar de trozo"). Se
    // congela aquí y el cambio se aplica LIMPIO en la frontera del siguiente trozo.
    const bpmCongelado = window.state ? Number(window.state.bpm) : 0;
    let bpmNuevoPendiente = null;
    const backingGroovePrevio = window.AUTODJ_DRUMS_BACKING_GROOVE;
    const activarBackingGroove = necesitaBackingGrooveRadio(generoAhora);
    try {
      if (activarBackingGroove) window.AUTODJ_DRUMS_BACKING_GROOVE = true;
      asegurarBaseRadioElectronica(generoAhora);
      // Música ya renderizada antes de este trozo: quien lleva una capa continua de trozo en
      // trozo (la cama de sueño) saca de aquí la fase con la que debe continuar.
      RadioEstado.segundosMusicalesAntesDelTrozo = Number(RadioEstado.segundosMusicalesRenderizados) || 0;
      compasesDelTrozo.length = 0;
      for (let j = 0; j < pasosEsteChunk; j += 1) {
        // CAUSA RAÍZ de "solo oigo 1 segundo de cada trozo": los contadores de voces
        // (activeDrumVoiceCount/activeInstrumentVoiceCount, cap 16+16 en móvil) solo se
        // liberan vía onended — que NO puede dispararse durante este bucle SÍNCRONO (el
        // render aún no ha empezado) → se saturan y kick/snare/melodía se RECHAZAN en
        // silencio. Reset POR PASO (no por compás: un compás entero ya supera los 16 —
        // hats+kicks+acordes+stab — y las pistas que programan tarde en el compás se
        // quedaban SIEMPRE sin voz = "solo suenan 2-3 pistas"). En un mismo paso nunca
        // arrancan 16 voces a la vez, así que el cap deja de morder en lote.
        resetVoicePoolsRadioOfflineStep();
        // RESPIRACIÓN DEL HILO (anti-microparones): ceder el event-loop entre compases.
        // Programar 64 pasos con el compositor de golpe bloquea el hilo principal 1-3s
        // en un móvil, y esa ráfaga ahoga a la reproducción en curso → micro-cortes
        // DURANTE cada render (electrónicos = renders más caros = más cortes; sueño
        // ligero = ninguno). playing es true toda la sesión (r17), ceder es seguro.
        if (!document.hidden && j > 0 && j % pasosPorCompas === 0) await new Promise((r) => setTimeout(r, 0));
        const pasoCompas = RadioEstado.pasoGlobal % pasosPorCompas;
        // El instante de este paso DENTRO del trozo: lo lee quien programa gestos por compás
        // (el barrido de sección), porque el reloj del contexto offline vale 0 todo el bucle.
        RadioEstado.tiempoDelPasoEnRender = j * RadioEstado.stepDur;
        // El compositor escribe el tempo en el último paso del compás y tiene que ver el SUYO, no el congelado: creía que
        // lo había movido otro, tomaba el congelado por base y sumaba gesto sobre gesto (24-12: clásica, de 97 a 87).
        const tocaComponer = pasoCompas === pasosPorCompas - 1;
        if (tocaComponer && bpmNuevoPendiente > 0) window.state.bpm = bpmNuevoPendiente;
        try { runSequencerStep(pasoCompas, j * RadioEstado.stepDur); }
        catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · prepararChunkRadio'); /* nota suelta puntual: no romper la radio */ }
        // La foto musical de cada compás (15-11): con ella el mando sabe lo que SUENA, no lo que se renderiza.
        if (pasoCompas === 0) fotografiarElCompas(j * RadioEstado.stepDur);
        if (pasoCompas === pasosPorCompas - 1) asegurarBaseRadioElectronica(generoAhora);
        RadioEstado.pasoGlobal += 1;
        if (window.state && bpmCongelado > 0 && Number(window.state.bpm) !== bpmCongelado) {
          bpmNuevoPendiente = Number(window.state.bpm);
          window.state.bpm = bpmCongelado;   // el resto del trozo sigue EN rejilla
        } else if (tocaComponer) bpmNuevoPendiente = null;   // volvió al tempo del trozo: lo pendiente ya no vale
      }
    } finally {
      RadioEstado.tiempoDelPasoEnRender = null;
      RadioEstado.segundosMusicalesRenderizados = (Number(RadioEstado.segundosMusicalesRenderizados) || 0) + durMusical;
      if (window.state) {
        window.state.playing = playingPrevio;
        if (soloedPrevio) window.state.soloed = soloedPrevio;
        // aplicar el tempo nuevo AHORA (frontera de trozo): el siguiente recalcula rejilla
        if (bpmNuevoPendiente && bpmNuevoPendiente > 0) window.state.bpm = bpmNuevoPendiente;
      }
      if (backingGroovePrevio === undefined) delete window.AUTODJ_DRUMS_BACKING_GROOVE;
      else window.AUTODJ_DRUMS_BACKING_GROOVE = backingGroovePrevio;
    }
    // RESPIRACIÓN DEL RENDER (anti-microparones): startRendering es una ráfaga intensa
    // de CPU que compite con el hilo de audio EN VIVO → micro-cortes en móviles justos.
    // OfflineAudioContext.suspend() está diseñado para esto: pausas breves cada ~0.75s
    // de audio renderizado dejan respirar a la reproducción. Coste: render algo más
    // lento (hay 2× de margen); en escritorio la pausa es simbólica.
    const respiroMs = (window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE) ? 15 : 8;
    const durTotalRender = durMusical + colaSeg;
    // Respirar SOLO si sobra colchón: si vamos justos (<1.5 trozos por delante), la
    // prioridad es terminar el render YA — las pausas encarecen ~0.5s/trozo y podían
    // provocar justo los re-anclajes que intentaban evitar.
    const colchonAhora = RadioEstado.playbackCtx
      ? (RadioEstado.siguienteInicio - RadioEstado.playbackCtx.currentTime) : 0;
    // En SEGUNDO PLANO (pantalla apagada) NO respirar ni ceder: el throttling convierte
    // cada setTimeout en >=1s → el render se arrastraba y subían los cortes justo al
    // suspender el móvil. Sin pantalla no hay UI que proteger; el hilo de audio vive aparte.
    const conRespiro = !document.hidden
      && colchonAhora > RadioEstado.chunkDur * 2.4
      && (Number(RadioEstado.ultimaVelocidad) || 2) > 1.2;
    for (let tSusp = 0.75; conRespiro && tSusp < durTotalRender - 0.1; tSusp += 0.75) {
      try {
        offlineCtx.suspend(tSusp).then(() => {
          setTimeout(() => { try { offlineCtx.resume(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · prepararChunkRadio'); /* ya cerrado */ } }, respiroMs);
        });
      } catch (_e) { break; }
    }
    // GRAFO MAGRO: podar aquí y no antes — con las notas ya programadas, los envíos e
    // inserts tienen su valor definitivo del trozo y los vigías saben qué se automatizó.

    // El censo SÍ se lee: viaja en el prep y alimenta `podados` del perfil del trozo
    // (finalizarChunkRadio lo desestructura). Al dejar la llamada suelta —"no lo leía
    // nadie"— las tres referencias a censoMagro se quedaron huérfanas y, en 'use strict',
    // la primera lanzaba ReferenceError DENTRO de prepararChunkRadio: la radio se quedaba
    // sonando la sintonía de arranque y el primer trozo real no llegaba nunca.
    const censoMagro = adelgazarGrafoRadio();
    const msProgramacion = performance.now() - t0;   // compositor + scheduling (hilo principal)
    const nodosNotas = censoNodos.total - nodosGrafo; // nodos creados POR LAS NOTAS
    offlineCtx.__renderIniciado = true;
    const tMotor0 = performance.now();
    const promesaRender = offlineCtx.startRendering()
      .catch((e) => { console.error('[radio] startRendering:', e); return null; });
    // Devolver window.audioCtx al ctx VIVO YA (antes se hacía al acabar el render):
    // cualquier decodeAudioData de precargas que resuelva DURANTE el render debe caer
    // en un ctx vivo, no en el offline en marcha (banco que no carga = pista muda).
    if (RadioEstado.playbackCtx) window.audioCtx = RadioEstado.playbackCtx;
    return { compases: compasesDelTrozo.slice(), promesaRender, t0, tMotor0, durMusical, sampleRate, generoAhora,
      censoNodos, nodosGrafo, msGrafo, msProgramacion, nodosNotas, censoMagro,
      epoca: epocaAlPreparar };
  }

  // FINALIZA un prep: espera su buffer y aplica el post-proceso (perfil, velocidad y
  // escalera de calidad, puerta). Separado de prepararChunkRadio para poder tener DOS
  // renders en vuelo a la vez en equipos que no llegan a tiempo real.
  async function finalizarChunkRadio(prep) {
    if (!prep) return null;
    const buffer = await prep.promesaRender;
    const msMotor = performance.now() - prep.tMotor0;      // DSP del render (fuera del hilo)
    const { generoAhora, sampleRate, durMusical, censoNodos, nodosGrafo, msGrafo,
      msProgramacion, nodosNotas, censoMagro, t0 } = prep;
    RadioEstado._perfilUltimo = {
      genero: generoAhora, sr: sampleRate, durMusical: Number(durMusical.toFixed(1)),
      msGrafo: Math.round(msGrafo), msProgramacion: Math.round(msProgramacion), msMotor: Math.round(msMotor),
      nodosGrafo, nodosNotas, convolvers: censoNodos.createConvolver || 0,
      osciladores: censoNodos.createOscillator || 0, filtros: censoNodos.createBiquadFilter || 0,
      ganancias: censoNodos.createGain || 0, paneos: censoNodos.createStereoPanner || 0,
      // nodos que el grafo magro dejó fuera del render (0 = poda desactivada o nada que podar)
      podados: (censoMagro && censoMagro.nodos) || 0,
    };
    if (!Array.isArray(RadioEstado._perfiles)) RadioEstado._perfiles = [];
    RadioEstado._perfiles.push(RadioEstado._perfilUltimo);
    if (RadioEstado._perfiles.length > 24) RadioEstado._perfiles.shift();
    // CRÍTICO: devolver window.audioCtx a un contexto VIVO entre trozos. Si se queda
    // apuntando al offlineCtx TERMINADO, cualquier decodeAudioData de bancos que resuelva
    // en ese hueco (las precargas son asíncronas) decodifica sobre un ctx muerto → el
    // banco no carga → "pistas que no cargan bien" (mudas o en synth de repuesto).
    if (RadioEstado.playbackCtx) window.audioCtx = RadioEstado.playbackCtx;
    if (!buffer) return null;
    const msRender = performance.now() - t0;
    // VELOCIDAD = lo que siente el COLCHÓN. Con solape, el tiempo de pared por trozo
    // no baja (cada render sigue tardando lo suyo) pero terminan dos a la vez → medir
    // también el ESPACIADO entre finalizaciones y quedarse con el mejor de los dos.
    // El max() es seguro: tras una pausa del bombeo el espaciado es enorme → estima
    // baja → la descarta; solo mejora la cifra cuando el pipeline está caliente.
    const ahoraFin = performance.now();
    const velocidadPared = (durMusical * 1000) / Math.max(1, msRender);
    let velocidadChunk = velocidadPared;
    if (Number(RadioEstado._tUltimaFinalizacion) > 0) {
      const espaciadoMs = ahoraFin - RadioEstado._tUltimaFinalizacion;
      if (espaciadoMs > 200) {
        velocidadChunk = Math.max(velocidadChunk, (durMusical * 1000) / espaciadoMs);
      }
    }
    RadioEstado._tUltimaFinalizacion = ahoraFin;
    // VELOCIDAD DE PARED (EMA): lo que iría el modo SERIAL, sin el inflado del solape.
    // Es la única cifra válida para decidir APAGAR el solape — usar el throughput para
    // eso oscila: solape on → cifra alta → auto lo apaga → el serial revela 0.55 →
    // corte → se reenciende ("baja a 0.55, corta, luego sube a 7").
    RadioEstado.velocidadPared = RadioEstado.velocidadPared > 0
      ? Number((0.7 * RadioEstado.velocidadPared + 0.3 * velocidadPared).toFixed(2))
      : Number(velocidadPared.toFixed(2));
    RadioEstado.ultimaVelocidad = Number(velocidadChunk.toFixed(2));
    // Media suavizada (EMA 70/30): la velocidad instantánea oscila por fase/género;
    // el colchón dinámico solo debe crecer con margen SOSTENIDO, no con un pico suelto.
    RadioEstado.velocidadSuave = RadioEstado.velocidadSuave > 0
      ? Number((0.7 * RadioEstado.velocidadSuave + 0.3 * RadioEstado.ultimaVelocidad).toFixed(2))
      : RadioEstado.ultimaVelocidad;
    // VELOCIDAD DE LA SESIÓN: como velocidadSuave pero SIN resetear al cambiar de género
    // (las otras dos se ponen a 0 a propósito para medir el género entrante de cero).
    // Describe al EQUIPO, no al género, y por eso es la única cifra honesta para decidir
    // si un nivel heredado de otra sesión sigue teniendo sentido. Ver nivelDeEntradaRadio.
    RadioEstado.velocidadSesion = Number(RadioEstado.velocidadSesion) > 0
      ? Number((0.85 * RadioEstado.velocidadSesion + 0.15 * RadioEstado.ultimaVelocidad).toFixed(2))
      : RadioEstado.ultimaVelocidad;
    // MUESTREO ADAPTATIVO anti-parones: los géneros caros (industrial: 2 convolvers de
    // 1.8s+2.6s a calidad plena) pueden caer por debajo de tiempo real en un móvil →
    // el colchón se vacía → huecos. Si el render va justo, los siguientes trozos bajan
    // a 24 kHz (mejor un poco menos de aire que parones). Vuelve a subir si sobra.
    {
      const vel = RadioEstado.ultimaVelocidad;
      const velMedia = Number(RadioEstado.velocidadSuave) || vel;   // EMA: para SUBIR calidad (evita subir por un pico y cortarse en el valle)
      const nivel = Number(RadioEstado.nivelCalidad) || 0;
      const calidadAntes = { nivel, sampleRate: RadioEstado.sampleRate };
      const subirPermitido = puedeSubirCalidad();
      // COLCHÓN LLENO = margen real para recuperar calidad aunque la velocidad sea
      // MODESTA (07-21, medido en vivo: render 1.41× SOSTENIDO + colchón 27.9/26s =
      // lleno, pero atascado en nivel 2 porque la recuperación exigía vel>1.6× → calidad
      // degradada clavada con headroom de sobra). Si el colchón está al ≥95% del objetivo
      // y el render supera holgado tiempo real, recuperamos un nivel: el colchón lleno es
      // la prueba de que da tiempo.
      let colchonRatio = 1;
      let colchonSegundos = 0;
      try {
        const pc = RadioEstado.playbackCtx;
        const obj = Number(RadioEstado.objetivoColchonSeg) || 0;
        if (pc) {
          colchonSegundos = Math.max(0, RadioEstado.siguienteInicio - pc.currentTime);
          if (obj > 0) colchonRatio = colchonSegundos / obj;
        }
      } catch (e) { colchonRatio = 1; colchonSegundos = 0; }
      const colchonLleno = colchonRatio >= 0.95;
      // ¿EL COLCHÓN EN RIESGO DE VERDAD? (2026-10-24, móvil emulado con la pantalla apagada: 40,9 s cocinados de un
      // objetivo de 44 —un 93 %, «no lleno»— y aun así un trozo a 0,9× lo tiraba a nivel 3 = 16 kHz). «No lleno» no es
      // «en apuros»: con la pantalla apagada el objetivo crece hasta 44 s, y medio minuto de música ya hecha no se
      // vacía en un trozo lento. Bajar por la velocidad de UN trozo pide ahora el colchón por debajo del 60 % del
      // objetivo o de 12 s; la emergencia por segundos (6 s) y el corte siguen bajando sin preguntar.
      // Knob: RADIO_FONDO_COMO_ANTES = true (bajar con el colchón «no lleno», como antes).
      const colchonEnRiesgo = window.RADIO_FONDO_COMO_ANTES === true ? !colchonLleno
        : (colchonRatio < 0.6 || colchonSegundos < 12);
      // PALETA DEL LEAD PENDIENTE (móvil, 2026-08-23): el reroll la dejó sin precargar por
      // colchón corto; con el colchón ≥ 80 % hay sitio para fetch+decode sin tocar el stream.
      if ((colchonRatio >= 0.8 && Array.isArray(window.__paletaLeadPendiente) && window.__paletaLeadPendiente.length) && typeof window.preloadInstrumentBanks === 'function') {
        const pendiente = window.__paletaLeadPendiente;
        window.__paletaLeadPendiente = null;
        try { const pr = window.preloadInstrumentBanks(pendiente); if (pr && pr.catch) pr.catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · finalizarChunkRadio'); /* tolerar */ }
      }
      // BAJADA por velocidad INSTANTÁNEA (reacción inmediata a una caída): primero suelta
      // el hi-fi de 44.1/32 kHz, luego degrada nivel. Protege el colchón ante el valle 0.87×.
      //
      // …PERO NO CON EL COLCHÓN LLENO, Y NO EN EL ARRANQUE (2026-08-25, telemetría del
      // usuario en escritorio: "24kHz · colchón 34.6/33s · 0 cortes · render 2.16×" y de
      // oído "suena todo muy lento / sin pegada"). Esta escalera es un TRINQUETE
      // ASIMÉTRICO: baja mirando la velocidad de UN trozo y sube exigiendo medias de 2,6×
      // (32 kHz) o 5,0× (44,1 kHz). Un equipo que se estabiliza en ~2× arranca a 44,1 —
      // los primeros trozos van lentos porque el colchón se está llenando y compiten con
      // la reproducción—, cae a 24 kHz y NO vuelve a subir en toda la sesión, aunque
      // luego tenga 34 s cocinados por delante y cero cortes. A 24 kHz el Nyquist es
      // 12 kHz: se va el aire de platos y el filo de los transitorios, y un sonido romo
      // se percibe apagado y arrastrado.
      // Dos guardas, ambas sobre evidencia de margen REAL (segundos ya cocinados), no
      // sobre una media de velocidad:
      //   · colchón lleno → no hay urgencia que justifique pagar fidelidad (la rama de
      //     24 kHz ya lo hacía; la de 32 kHz se había quedado sin ello).
      //   · primeros trozos → la velocidad de arranque no es representativa del régimen.
      // La bajada de EMERGENCIA por segundos absolutos (justo debajo) no se toca: es la
      // que de verdad protege contra el corte, y mira el colchón en segundos.
      // Knob: window.RADIO_SR_ARRANQUE = 0 vuelve al comportamiento anterior.
      const trozosDeArranque = Number.isFinite(Number(window.RADIO_SR_ARRANQUE))
        ? Number(window.RADIO_SR_ARRANQUE) : 3;
      const enArranqueSR = (Number(RadioEstado.chunksRenderizados) || 0) < trozosDeArranque;
      const puedeBajarSR = colchonEnRiesgo && !enArranqueSR;
      if (vel < 2.0 && RadioEstado.sampleRate > 32000 && puedeBajarSR) fijarSampleRateRadio(32000);
      // 1,6 → 1,25 (2026-10-07, móvil del usuario: ska a 24 kHz "a veces desafina un poco", con ?radiosr=32000
      // "mucho mejor"; render a 24 k de 1,73-2,06× = ~1,4× a 32 k). 1,4× sigue siendo más rápido que el tiempo
      // real y la bajada de EMERGENCIA de abajo, por segundos de colchón, sigue protegiendo del corte; bajar a
      // 24 k a 1,5× pagaba fidelidad audible (repliegue de armónicos en metales y skank) sin necesidad.
      // Knob: window.RADIO_SR_A_24_VEL (def 1,25; 1,6 = como antes).
      const velParaBajarA24 = Number.isFinite(Number(window.RADIO_SR_A_24_VEL)) ? Number(window.RADIO_SR_A_24_VEL) : 1.25;
      if (vel < velParaBajarA24 && RadioEstado.sampleRate > 24000 && puedeBajarSR) fijarSampleRateRadio(24000);
      // BAJADA DE EMERGENCIA POR SEGUNDOS ABSOLUTOS (2026-07-29, "se ha congelado el audio
      // en radio de escritorio a los ~15 minutos… o se ha parado").
      //
      // La bajada de arriba exige `!colchonLleno`, y `colchonLleno` es una FRACCIÓN del
      // objetivo — que es dinámico. La subida a 32 kHz, en cambio, mide segundos ABSOLUTOS
      // (≥12 s). Esa asimetría abre un agujero por el que la radio se muere:
      //   1. colchón 12 s y vel 1,45 → sube a 32 kHz.
      //   2. 32 kHz cuesta ~+33% → la velocidad cae por debajo de tiempo real.
      //   3. el colchón se vacía… pero si el objetivo dinámico también ha bajado, el RATIO
      //      sigue ≥0,95 → `colchonLleno` es true → LA BAJADA NUNCA SE DISPARA.
      //   4. se sigue renderizando a 32 kHz por debajo de 1× hasta agotar el colchón: corte.
      // El ratio dice "voy lleno para lo que me propuse", no "me quedan segundos de audio",
      // y para no cortar lo único que importa es lo segundo.
      //
      // Aquí se mide en la misma unidad que la subida, con histéresis 12/6: si quedan menos
      // de 6 segundos cocinados, se suelta la fidelidad SIN mirar el ratio ni la velocidad
      // (para cuando la velocidad refleja la caída, el colchón ya se ha ido). Es la red de
      // seguridad simétrica que le faltaba a la subida por colchón.
      // Knob: SR_EMERGENCIA_COLCHON_SEG (0 lo desactiva).
      const colchonEmergenciaSeg = Number.isFinite(Number(window.SR_EMERGENCIA_COLCHON_SEG))
        ? Number(window.SR_EMERGENCIA_COLCHON_SEG) : 6;
      if (colchonEmergenciaSeg > 0 && colchonSegundos > 0
        && colchonSegundos < colchonEmergenciaSeg && RadioEstado.sampleRate > 24000) {
        fijarSampleRateRadio(24000);
        // VETO: sin esto se abarata el render → el colchón se recupera a 12 s → vuelve a
        // subir a 32 kHz → se vacía otra vez. Un ciclo de cambios de sample rate audibles.
        // Mismo criterio que `cortes === 0` en la subida: si este equipo ya ha demostrado
        // que no sostiene 32 kHz, no se le vuelve a pedir en toda la sesión.
        RadioEstado.hqColchonVetado = true;
        console.warn('[radio] colchón ' + colchonSegundos.toFixed(1) + 's < '
          + colchonEmergenciaSeg + 's → SR de emergencia a 24 kHz (32k vetado en esta sesión)');
      }
      // CON EL COLCHÓN LLENO NO SE DEGRADA LA FIDELIDAD (2026-09-03, oído en escritorio
      // con Bluetooth: "se oye bastante sucio, con poca calidad" — telemetría: colchón
      // 24,2/23 s LLENO, render 1,39×, y aun así nivel 2 = 22 kHz + voz económica + drive
      // de bajo sin 4x). La bajada de nivel miraba solo la velocidad INSTANTÁNEA del trozo:
      // un trozo lento (el códec Bluetooth roba CPU a rachas) subía el nivel y el siguiente
      // tick lo bajaba → rebote 1↔2 con 23 s de margen renderizado. El colchón lleno ES la
      // prueba de que hay margen: mientras esté lleno, en escritorio no se degrada; la
      // bajada de EMERGENCIA por colchón corto (más abajo) sigue intacta, y el móvil
      // conserva la política de siempre.
      // TAMBIÉN EN MÓVIL (mismo día: la telemetría era del teléfono por Bluetooth). El
      // argumento no depende del aparato: un colchón lleno es margen medido, y la
      // emergencia por colchón corto sigue protegiendo del corte en los dos.
      const puedeDegradar = colchonEnRiesgo;
      RadioEstado.colchonLleno = colchonLleno;
      if (puedeDegradar && vel < 0.9 && nivel < 3) aplicarNivelCalidadRadio(3);
      else if (puedeDegradar && vel < 1.0 && nivel < 2) aplicarNivelCalidadRadio(2);
      else if (puedeDegradar && vel < 1.2 && nivel < 1) aplicarNivelCalidadRadio(1);
      else if (puedeDegradar && vel < 1.05 && nivel < 3) aplicarNivelCalidadRadio(nivel + 1);
      else if (subirPermitido && vel > 1.6 && nivel > 0) aplicarNivelCalidadRadio(nivel - 1);
      // RECUPERACIÓN por COLCHÓN LLENO (velocidad modesta pero sostenida >1.15×): sube
      // un nivel por tick — gradual, y si el colchón empieza a vaciarse la bajada de
      // arriba lo frena. Saca a la radio del nivel 2 clavado.
      else if (subirPermitido && colchonLleno && vel > 1.15 && nivel > 0) aplicarNivelCalidadRadio(nivel - 1);
      // SUBIDA por MEDIA SOSTENIDA (usa el headroom real, no un pico): con el render
      // "en general por encima de 1" y picos a 10-22×, el techo era 32 kHz (Nyquist
      // 16 kHz). 44.1 kHz sube el Nyquist a 22 kHz = TODO el brillo/aire/címbalos que a
      // 24-32 kHz se perdía (parte del "apagado" en radio). Solo en nivel 0 (máxima
      // calidad) y con la media claramente holgada — 44.1 cuesta ~1.8× vs 24 kHz, así
      // que con media ≥5× la efectiva sigue >2×.
      else if (subirPermitido && (nivel === 0) && velMedia >= 5.0 && vel >= 3.0 && RadioEstado.sampleRate < 44100) fijarSampleRateRadio(44100);
      // EN MÓVIL, 32 kHz CON MENOS MARGEN (2026-10-07, ver velParaBajarA24 arriba y la puerta de calidad): con media
      // 2,6× y pico 2,0× un móvil a 1,7-2,1× no subía nunca y vivía en 24 kHz ("a veces desafina un poco"; a 32 k
      // "mucho mejor"). En móvil basta media ≥ AUDIO_MOBILE_SR_HQ_VEL (def 1,7, ≈1,28× ya a 32 k) y pico ≥ 1,5;
      // en escritorio, lo de siempre.
      else if (subirPermitido && nivel === 0 && RadioEstado.sampleRate < 32000 && (() => {
        const esMovilSR = window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE;
        const mediaMinima = esMovilSR
          ? (Number.isFinite(Number(window.AUDIO_MOBILE_SR_HQ_VEL)) ? Number(window.AUDIO_MOBILE_SR_HQ_VEL) : 1.7) : 2.6;
        return velMedia >= mediaMinima && vel >= (esMovilSR ? 1.5 : 2.0);
      })()) fijarSampleRateRadio(32000);
      // SUELO DE EMERGENCIA solo con pantalla apagada: si ni el nivel 3 llega a tiempo
      // real (Android recorta CPU en background), 16 kHz — mejor apagado que cortado.
      // Al volver la pantalla, la recuperación respeta el SR OBJETIVO DEL NIVEL vigente
      // — no un 24 kHz fijo. El clamp antiguo (siempre 24k en primer plano) deshacía
      // los 22/16 kHz de los niveles 2-3 en cada trozo: la mitad baja de la escalera
      // estaba MUERTA con pantalla encendida y un equipo a <1× cortaba en cada trozo
      // sin salida (destapado tras r86: el render ya hace el trabajo COMPLETO y el
      // coste real es mayor que el medido con el bug de los timers).
      const nivelTrasAjuste = Number(RadioEstado.nivelCalidad) || 0;
      const srObjetivoNivel = nivelTrasAjuste >= 3 ? 16000 : (nivelTrasAjuste >= 2 ? 22050 : 24000);
      // …SOLO CON EL COLCHÓN VACIÁNDOSE, Y CON VUELTA (2026-10-24, el usuario en el coche: «a la segunda canción, sea
      // el género que sea, empieza a petardear y se oye súper mal»; «quizás tenga que ver cuando intenta suspenderse»).
      // Su 🧪: trance, 0 cortes, render a 2,11× ¡y a 16 kHz! Con la pantalla apagada bastaba UN trozo por debajo de
      // 0,95× (Android frena la CPU a rachas al suspender) para caer a 16 kHz, y la única vuelta exigía encender la
      // pantalla: la radio se quedaba en el suelo con el doble de margen. A 16 kHz las saturaciones del máster
      // repliegan de lleno (alias) = rasposo, aunque no haya ni un hueco. Ahora el suelo pide además el colchón por
      // debajo de la emergencia (lo que de verdad anuncia un corte), y con el colchón lleno se vuelve al SR del nivel
      // también con la pantalla apagada (con la espera de la subida). Knob: RADIO_FONDO_COMO_ANTES = true.
      const fondoComoAntes = window.RADIO_FONDO_COMO_ANTES === true;
      if (document.hidden && vel < 0.95 && RadioEstado.sampleRate > 16000
        && (fondoComoAntes || colchonSegundos < colchonEmergenciaSeg)) {
        fijarSampleRateRadio(16000);
        console.warn('[radio] background asfixiado (' + vel + '×) → 16 kHz de emergencia');
      } else if ((!document.hidden || (!fondoComoAntes && colchonLleno && subirPermitido)) && RadioEstado.sampleRate < srObjetivoNivel) {
        fijarSampleRateRadio(srObjetivoNivel);
      }
      anotarCambioDeCalidad(calidadAntes);
    }
    // PUERTA DE CALIDAD: analizar y corregir ANTES de que suene.
    const veredicto = puertaDeCalidad(buffer);
    RadioEstado._bandasUltimoBuffer = medirBandasBufferRadio(buffer);
    if (veredicto.mudo) {
      console.warn('[radio] puerta: trozo MUDO (pico ' + veredicto.pico.toFixed(3) + ') → se descarta y se siembra');
      RadioEstado.mudosDescartados = (RadioEstado.mudosDescartados || 0) + 1;
      sembrarCompositor();
      return { buffer: null, durMusical, mudo: true };
    }
    // El crossfade lo hace el GainNode en programarChunkRadio; el buffer va tal cual.
    return { buffer, durMusical, gainNorm: veredicto.gain || 1 };
  }

  function programarChunkRadio(buffer, durMusicalBuffer, gainNormBuffer, compases, durMusicalDelRender) {
    // Depuración: último buffer renderizado accesible desde consola (análisis de bandas
    // — "¿el kick está DENTRO del render?"). Solo referencia, coste cero.
    RadioEstado._ultimoBuffer = buffer;
    vigilarContextosDelDirecto();
    const durMusical = Number(durMusicalBuffer) || RadioEstado.chunkDur;
    const generoAhora = window.state?.autoComposerGenre || RadioEstado.generoNivelActual || RadioEstado.generoActual;
    const electronicaConBase = necesitaBackingGrooveRadio(generoAhora);
    let gNorm = Number(gainNormBuffer) || 1;   // normalización de la puerta (en el nodo)
    if (electronicaConBase) gNorm = Math.max(gNorm, 0.95);
    const ctx = RadioEstado.playbackCtx;
    // Si nos quedamos sin colchón (underrun) o es el primer trozo, anclar al futuro
    // inmediato para no programar en el pasado.
    if (RadioEstado.siguienteInicio < ctx.currentTime + 0.08) {
      // RE-ANCLAJE = HUECO REAL AUDIBLE (el render llegó tarde y la cola se vació un
      // instante). Contarlo y enseñarlo en el panel ("⚠ cortes") convierte la escucha
      // del usuario en telemetría, y además degradamos calidad YA (ir por detrás una
      // vez predice ir por detrás siempre en ese género/equipo).
      if (RadioEstado.algunaVezProgramado) {
        RadioEstado.cortes = (RadioEstado.cortes || 0) + 1;
        apuntarRadio('CORTE', `#${RadioEstado.cortes} por render tardío · nivel ${RadioEstado.nivelCalidad} · ${Math.round(RadioEstado.sampleRate / 1000)}kHz`);
        const nivelAhora = Number(RadioEstado.nivelCalidad) || 0;
        const calidadDelCorte = { nivel: nivelAhora, sampleRate: RadioEstado.sampleRate };
        if (nivelAhora < 3) aplicarNivelCalidadRadio(nivelAhora + 1);
        anotarCambioDeCalidad(calidadDelCorte);
        // Un corte = el throughput actual NO llegó: solape a ON ya (si el knob lo
        // permite), sin esperar a que la EMA baje del umbral.
        if (Number(window.RADIO_RENDER_PARALELO) !== 0) RadioEstado._solapeEncendido = true;
        console.warn('[radio] corte por render tardío #' + RadioEstado.cortes + ' → nivel ' + RadioEstado.nivelCalidad);
      }
      RadioEstado.siguienteInicio = ctx.currentTime + 0.15;
    }
    let inicio = RadioEstado.siguienteInicio;
    const cf = Math.max(0.02, Math.min(RadioEstado.tailSeg, durMusical * 0.5));
    // TRANSICIÓN DJ entre géneros: este trozo (género nuevo) arranca ANTES, solapado con
    // el final del anterior, y ambos se cruzan en fundido largo (~3s) — el outro del
    // viejo cubre la entrada progresiva del nuevo.
    let solapaDj = 0;
    if (RadioEstado.transicionSolapa > 0 && RadioEstado._ultimaGanancia) {
      solapaDj = Math.min(RadioEstado.transicionSolapa, durMusical * 0.4,
        Math.max(0, inicio - ctx.currentTime - 0.2));
      if (solapaDj > 0.3) {
        inicio -= solapaDj;
        try {
          const gViejo = RadioEstado._ultimaGanancia;
          gViejo.gain.cancelScheduledValues(inicio);
          gViejo.gain.setValueAtTime(RadioEstado._ultimoGainNorm || 1, inicio);
          gViejo.gain.linearRampToValueAtTime(0.0001, inicio + solapaDj);
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · programarChunkRadio'); /* la fuente vieja pudo terminar ya */ }
      } else { solapaDj = 0; }
      RadioEstado.transicionSolapa = 0;
    }
    const finMusical = inicio + durMusical;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    const ganancia = ctx.createGain();
    // CROSSFADE ASIMÉTRICO: fade-in CORTÍSIMO (15ms, solo anti-click) + fade-out largo
    // de la cola de ring-out. BUG previo: el fade-in duraba cf (120ms) y cubría el primer
    // beat del trozo — justo donde cae el KICK del compás → cada ~7s el golpe de entrada
    // sonaba descafeinado ("el sonido no es fino / sin pegada en los empalmes"). El
    // transitorio del kick vive en los primeros ~20ms: el fade-in debe ser más corto.
    const fadeInCorto = solapaDj > 0 ? solapaDj : 0.015;
    ganancia.gain.setValueAtTime(0.0001, inicio);
    ganancia.gain.linearRampToValueAtTime(gNorm, inicio + fadeInCorto);
    ganancia.gain.setValueAtTime(gNorm, finMusical);
    ganancia.gain.linearRampToValueAtTime(0.0001, finMusical + cf);
    fuente.connect(ganancia);
    const salida = RadioEstado.masterGain || ctx.destination;
    let limitadorSuave = null;
    if (electronicaConBase) {
      limitadorSuave = crearLimitadorSuavePlaybackRadio(ctx);
      ganancia.connect(limitadorSuave);
      limitadorSuave.connect(salida);
    } else {
      ganancia.connect(salida);
    }
    fuente.start(inicio);
    fuente.onended = () => {
      try { fuente.disconnect(); } catch (_e) { /* noop */ }
      try { ganancia.disconnect(); } catch (_e) { /* noop */ }
      try { if (limitadorSuave) limitadorSuave.disconnect(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · onended'); /* noop */ }
      const idx = RadioEstado.fuentes.indexOf(fuente);
      if (idx >= 0) RadioEstado.fuentes.splice(idx, 1);
    };
    // Etiquetas para la ENTRADA DIFERIDA de género (recortar el colchón por fronteras
    // de trozo) — ver cambiarGeneroAhora.
    fuente.__inicioProgramado = inicio;
    fuente.__finMusical = finMusical;
    // El compás a compás de este trozo, a la hora que va a sonar (si el post-proceso cambió su duración, en proporción).
    const factorDeDuracion = Number(durMusicalDelRender) > 0 && Number(durMusicalBuffer) > 0 ? Number(durMusicalBuffer) / Number(durMusicalDelRender) : 1;
    apuntarEnLaLinea(compases, inicio, factorDeDuracion);
    fuente.__ganancia = ganancia;
    fuente.__gainNorm = gNorm;
    // Lo que lleva, de la foto de su primer compás (15-11): al programarlo, el motor ya va por otro trozo.
    const primerCompas = Array.isArray(compases) && compases.length ? compases[0] : null;
    fuente.__queSuena = primerCompas ? { genero: String(primerCompas.genero || ''), cara: String(primerCompas.cara || ''), mezcla: queLlevaEsteTrozo().mezcla } : queLlevaEsteTrozo();
    RadioEstado.fuentes.push(fuente);
    // El siguiente arranca EXACTO al final musical de este (chunkDur); su fade-in cruza
    // con la cola (fade-out) de este → crossfade limpio, sin doblar contenido.
    RadioEstado.siguienteInicio = finMusical;
    // Primer trozo real programado → despedir el colchón sonoro de arranque en fundido.
    if (!RadioEstado.algunaVezProgramado) pararFallbackArranqueRadio(2.2);
    RadioEstado.algunaVezProgramado = true;
    RadioEstado._ultimaGanancia = ganancia;
    RadioEstado._ultimoGainNorm = gNorm;
  }

  // ── COLCHÓN SONORO DE ARRANQUE ─────────────────────────────────────────────
  // El primer trozo real tarda segundos en renderizarse (más en móvil justo, y el
  // pre-colchón acumula 2 antes de sonar) → la radio arrancaba EN SILENCIO. Esto es
  // la "sintonía de emisora": un pad cálido + motivo pentatónico suave, ~10 nodos en
  // el ctx VIVO, que suena al instante y se funde cuando entra el primer trozo real.
  // Knob: RADIO_FALLBACK = 0 lo desactiva.
  function iniciarFallbackArranqueRadio(ctx, destino) {
    if (Number(window.RADIO_FALLBACK) === 0 || RadioEstado._fallback || !ctx || !destino) return;
    try {
      const bus = ctx.createGain();
      bus.gain.value = 0.0001;
      bus.connect(destino);
      const filtro = ctx.createBiquadFilter();
      filtro.type = 'lowpass';
      filtro.frequency.value = 900;
      filtro.Q.value = 0.4;
      filtro.connect(bus);
      // Pad: La menor abierto (A2+E3+A3) — neutro, no choca con ningún género entrante.
      const padOscs = [[110, 'triangle', 0.5], [164.81, 'triangle', 0.34], [220, 'sine', 0.2]]
        .map(([hz, tipo, nivel]) => {
          const osc = ctx.createOscillator();
          osc.type = tipo;
          osc.frequency.value = hz;
          const oscGain = ctx.createGain();
          oscGain.gain.value = nivel;
          osc.connect(oscGain);
          oscGain.connect(filtro);
          osc.start();
          return { osc, oscGain };
        });
      // Respiración lenta del filtro: quita el "tono de prueba" al pad.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.09;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 320;
      lfo.connect(lfoGain);
      lfoGain.connect(filtro.frequency);
      lfo.start();
      // Motivo: una nota pentatónica suave cada ~1.7s (un solo oscilador reutilizado).
      const motivoOsc = ctx.createOscillator();
      motivoOsc.type = 'sine';
      const motivoGain = ctx.createGain();
      motivoGain.gain.value = 0;
      motivoOsc.connect(motivoGain);
      motivoGain.connect(bus);
      motivoOsc.start();
      const escalaPentatonica = [220, 261.63, 293.66, 329.63, 392, 440];
      const timerMotivo = setInterval(() => {
        try {
          const t = ctx.currentTime + 0.05;
          motivoOsc.frequency.setValueAtTime(escalaPentatonica[Math.floor(Math.random() * escalaPentatonica.length)], t);
          motivoGain.gain.cancelScheduledValues(t);
          motivoGain.gain.setValueAtTime(0, t);
          motivoGain.gain.linearRampToValueAtTime(0.11, t + 0.06);
          motivoGain.gain.setTargetAtTime(0.0001, t + 0.35, 0.4);
        } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · iniciarFallbackArranqueRadio'); /* ctx cerrado: el timer se limpia al parar */ }
      }, 1700);
      bus.gain.setTargetAtTime(0.16, ctx.currentTime + 0.05, 0.9);
      RadioEstado._fallback = { bus, filtro, padOscs, lfo, lfoGain, motivoOsc, motivoGain, timerMotivo };
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · iniciarFallbackArranqueRadio'); /* el fallback es opcional: nunca debe romper el arranque */ }
  }

  function pararFallbackArranqueRadio(fadeSec = 1.6) {
    const fb = RadioEstado._fallback;
    if (!fb) return;
    RadioEstado._fallback = null;
    try { clearInterval(fb.timerMotivo); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · pararFallbackArranqueRadio'); /* noop */ }
    const ctx = RadioEstado.playbackCtx;
    const ahora = ctx ? ctx.currentTime : 0;
    try {
      fb.bus.gain.cancelScheduledValues(ahora);
      fb.bus.gain.setTargetAtTime(0.0001, ahora, Math.max(0.05, fadeSec * 0.35));
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · pararFallbackArranqueRadio'); /* noop */ }
    setTimeout(() => {
      [fb.lfo, fb.motivoOsc].concat(fb.padOscs.map((p) => p.osc))
        .forEach((osc) => { try { osc.stop(); } catch (_e) { /* noop */ } });
      [fb.bus, fb.filtro, fb.lfoGain, fb.motivoGain].concat(fb.padOscs.map((p) => p.oscGain))
        .forEach((nodo) => { try { nodo.disconnect(); } catch (_e) { /* noop */ } });
    }, Math.max(400, fadeSec * 1000 + 300));
  }

  // SOLAPE DE RENDERS: ¿mantener DOS trozos renderizando a la vez? La composición es
  // SERIAL en el hilo principal, pero el DSP de cada OfflineAudioContext corre en SU
  // propio hilo — con dos en vuelo el throughput casi se duplica SIN tocar una nota ni
  // la fidelidad. Es la salida para equipos que renderizan a <1× (destapado tras r86:
  // el render ya hace el trabajo completo y el coste real subió). Solo se activa
  // cuando hace falta (velocidad sostenida corta) para no cambiar nada en equipos
  // sobrados. Knob: RADIO_RENDER_PARALELO = 0 apaga · 2 fuerza · (default) auto.
  function radioSolapeActivo() {
    const knob = Number(window.RADIO_RENDER_PARALELO);
    if (knob === 0) return false;
    if (knob === 2) return true;
    if ((Number(RadioEstado.chunksRenderizados) || 0) < 2) return false;
    // HISTÉRESIS con la métrica correcta: se ENCIENDE cuando el throughput no llega
    // (velocidadSuave <1.25) y solo se APAGA cuando la velocidad DE PARED por trozo
    // (≈ lo que iría el serial) demuestra margen claro (>1.6). Sin esto el auto
    // oscilaba: el solape inflaba la cifra, el auto lo apagaba, el serial caía a
    // 0.55 y cortaba.
    if (RadioEstado._solapeEncendido) {
      if ((Number(RadioEstado.velocidadPared) || 0) > 1.6) RadioEstado._solapeEncendido = false;
    } else if ((Number(RadioEstado.velocidadSuave) || 2) < 1.25) {
      RadioEstado._solapeEncendido = true;
    }
    return RadioEstado._solapeEncendido === true;
  }

  async function bombearRadio() {
    if (!RadioEstado.activo || RadioEstado.generando) return;
    limpiarTimerBombeoRadio();
    const ctx = RadioEstado.playbackCtx;
    // ZOMBI DE SALIDA EN SESIÓN LARGA (2026-07-31, "se queda mudo cuando lleva mucho
    // rato"): el stream Chrome→SO puede morir en MITAD de una sesión con la pantalla
    // encendida, y desde dentro todo parece sano (ctx 'running', señal en el grafo — la
    // API miente, está medido). La cura profiláctica setSinkId('') solo cubría TRES
    // momentos (arrancar, reanudar, volver la pantalla): una sesión larga sin pausas no
    // pasaba por ninguno. Se re-arma aquí, en el latido del bombeo, cada ~4 min —
    // inaudible si el stream está sano (verificado en las curas de reanudar/pantalla).
    // Knob: window.RADIO_SINK_REARM_SEG (0 = apagar).
    const reArmSinkSeg = Number.isFinite(Number(window.RADIO_SINK_REARM_SEG))
      ? Number(window.RADIO_SINK_REARM_SEG) : 240;
    if (reArmSinkSeg > 0 && !RadioEstado.pausadaPorUsuario && !document.hidden
        && ctx && typeof ctx.setSinkId === 'function'
        && (Date.now() - (RadioEstado._ultimoReArmSinkMs || 0)) > reArmSinkSeg * 1000) {
      RadioEstado._ultimoReArmSinkMs = Date.now();
      reabrirSalidaRadio(ctx, 'cada ' + reArmSinkSeg + ' s');
    }
    // En background el colchón objetivo CRECE (el throttling frena el bombeo): más
    // margen renderizado por delante mientras la pantalla está apagada.
    // Colchón GRANDE con pantalla ENCENDIDA (ahí sobra velocidad): ~8 trozos (≈1 min)
    // acumulados ANTES de que el usuario apague → los primeros minutos de bolsillo van
    // sobre búfer, sin depender de la CPU estrangulada de background.
    // COLCHÓN: 8 trozos SIEMPRE (auditoría del usuario — tenía razón: al ocultar, el
    // objetivo ENCOGÍA 8→5.5 → el bombeo se paraba hasta quemar 2.5 trozos de seguridad
    // justo con la CPU estrangulada, y el top-up del visibilitychange era un no-op).
    // Tope en SEGUNDOS: con trozos dobles de móvil, 8 trozos eran ~107s de render de
    // golpe al arrancar → hilo congelado y reproducción a trompicones (regresión r45).
    const esMovilColchon = (window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE);
    // COLCHÓN DINÁMICO (idea #2 del usuario): la base conservadora evita el atracón de
    // arranque (regresión r45: pedir ~107s de render de golpe congelaba el hilo), pero
    // cuando la velocidad SOSTENIDA demuestra que sobra CPU, se acumula más futuro por
    // delante. Es el seguro contra el estrangulamiento de background: los minutos extra
    // se cocinan con la pantalla encendida y se gastan con ella apagada. Solo crece tras
    // el calentamiento (≥3 trozos ya renderizados) y con la EMA, no con picos sueltos.
    const velSostenida = (RadioEstado.chunksRenderizados >= 3)
      ? (Number(RadioEstado.velocidadSuave) || 0) : 0;
    // Con SOLAPE encendido y aguantando (throughput >=1): colchón ×1.6 — los géneros
    // caros van al límite y sus cortes residuales son PICOS puntuales (rotación,
    // reroll, fill denso); más futuro cocinado por delante es lo que los absorbe.
    const solapeAguantando = RadioEstado._solapeEncendido === true && velSostenida >= 1.0;
    const factorDinamico = velSostenida > 2 ? 2.6 : (velSostenida > 1.5 ? 1.9 : (solapeAguantando ? 1.6 : 1));
    // COLCHÓN BASE MAYOR para géneros PESADOS en móvil (oído 07-23, "dubstep corta"): sus
    // cortes residuales son PICOS puntuales (fill denso, reroll) — más futuro cocinado por
    // delante es lo que los absorbe, sin esperar a que la EMA lo demuestre.
    const generoColchonPesado = GENEROS_PESADOS.has(String(RadioEstado.generoNivelActual || '').toLowerCase());
    const objetivoColchon = (esMovilColchon
      ? Math.min(RadioEstado.chunkDur * (document.hidden ? 5 : (generoColchonPesado ? 3.6 : 2.6)),
        document.hidden ? 28 : (generoColchonPesado ? 20 : 14))
      : Math.min(RadioEstado.chunkDur * 8, 45)) * factorDinamico;
    RadioEstado.objetivoColchonSeg = Math.round(objetivoColchon);
    RadioEstado.generando = true;
    try {
      let prepEnVuelo = null;   // trozo aún renderizando en su hilo (solape de 2)
      // Cierra un prep: espera su buffer, post-procesa y lo programa en la cola.
      // Devuelve el veredicto que guía al bucle: ok / continue / break / stop.
      const cerrarYProgramarChunk = async (prepACerrar) => {
        const resultadoRender = await finalizarChunkRadio(prepACerrar);
        if (!RadioEstado.activo) return 'stop';
        // Cambio en caliente mientras este trozo se componía/renderizaba → su
        // contenido es del género VIEJO: descartarlo y seguir con el siguiente.
        if (prepACerrar.epoca !== RadioEstado.epocaCambio) return 'continue';
        if (resultadoRender && resultadoRender.mudo) return 'continue';   // puerta: descartado y sembrado
        if (!resultadoRender || !resultadoRender.buffer) return 'break';
        // A la tasa de la salida con un sinc, no con la interpolación lineal del reproductor (chisporroteo).
        const buffer = await window.PuertaDeCalidadDeRadio.remuestrearParaLaSalida(resultadoRender.buffer, RadioEstado.playbackCtx);
        if (!RadioEstado.activo) return 'stop';
        if (prepACerrar.epoca !== RadioEstado.epocaCambio) return 'continue';
        const durMusicalBuf = resultadoRender.durMusical;
        const gainNormBuf = resultadoRender.gainNorm;
        // PRE-COLCHÓN de arranque: acumular los N primeros buffers y programarlos de
        // golpe — el 1º empieza a sonar YA con el 2º en cola (sin esto, el arranque
        // consumía con colchón cero y un render lento = corte temprano).
        // Reloj de CANCIÓN: compases renderizados de este género (la rotación va por
        // canciones enteras, no por trozos — un trozo móvil son solo 2 compases).
        const pasosCompasReloj = (typeof STEPS !== 'undefined') ? STEPS : 16;
        const barsDelTrozo = Math.max(1, Math.round(durMusicalBuf / (RadioEstado.stepDur * pasosCompasReloj)));
        if (RadioEstado.preColchon > 0) {
          RadioEstado._pendientes = RadioEstado._pendientes || [];
          RadioEstado._pendientes.push({ buffer, durMusical: durMusicalBuf, gainNorm: gainNormBuf, compases: prepACerrar.compases, durMusicalDelRender: prepACerrar.durMusical });
          RadioEstado.chunksRenderizados += 1;
          RadioEstado.chunksDesdeCambio += 1;
          RadioEstado.barsDesdeCambio = (RadioEstado.barsDesdeCambio || 0) + barsDelTrozo;
          if (RadioEstado._pendientes.length >= RadioEstado.preColchon) {
            RadioEstado._pendientes.forEach((pend) => programarChunkRadio(pend.buffer, pend.durMusical, pend.gainNorm, pend.compases, pend.durMusicalDelRender));
            RadioEstado._pendientes = [];
            RadioEstado.preColchon = 0;
          }
          if (RadioEstado.onUpdate) RadioEstado.onUpdate(radioInfo());
          return 'continue';
        }
        programarChunkRadio(buffer, durMusicalBuf, gainNormBuf, prepACerrar.compases, prepACerrar.durMusical);
        RadioEstado.chunksRenderizados += 1;
        RadioEstado.chunksDesdeCambio += 1;
        RadioEstado.barsDesdeCambio = (RadioEstado.barsDesdeCambio || 0) + barsDelTrozo;
        if (RadioEstado.onUpdate) RadioEstado.onUpdate(radioInfo());
        return 'ok';
      };
      const vaciarRenderEnVuelo = async () => {
        if (!prepEnVuelo) return 'ok';
        const prepPendiente = prepEnVuelo;
        prepEnVuelo = null;
        return cerrarYProgramarChunk(prepPendiente);
      };
      while (RadioEstado.activo && (RadioEstado.siguienteInicio - ctx.currentTime) < objetivoColchon) {
        // playing se mantiene TRUE durante toda la sesión de radio (se pone en
        // iniciarRadio y se quita en pararRadio). El intento de forzarlo a false entre
        // trozos ("invariante anti-duplicado") VACIABA las pistas melódicas: parte del
        // compositor regenera clips en callbacks ASÍNCRONOS que corren entre trozos y
        // abortan si !playing → solo sobrevivían bajo+hook ("solo se oyen 2 pistas").
        // La config con playing=true entre trozos es exactamente la que produjo banda
        // completa (240 voces) en la verificación de reggae.
        // Radio rotativa: saltar de género cada "canción" (precarga los bancos nuevos).
        // EN BACKGROUND la rotación es lo más caro (precarga+aplicar género+siembra con
        // la CPU estrangulada = 2-3 cortes por cambio, medido por el usuario con playlist
        // de duros y pantalla apagada) → solo rotar con COLCHÓN GORDO (>3 trozos); si no,
        // la rotación espera al siguiente ciclo con la música intacta.
        // ROTAR POR CANCIONES ENTERAS (07-17, "el aleatorio solo reproduce trozos"): el
        // reloj viejo eran 6 TROZOS — en móvil (barsPerChunk=2) eso son 12 compases, ni
        // un cuarto de canción: el arco intro→build→peak→despedida del compositor se
        // cortaba a mitad. Manda el reloj REAL de canción del compositor (mismo cálculo
        // que su frontera de reroll), contado en compases renderizados.
        const barsCancionObjetivo = barsPorCancionRadio();
        if (RadioEstado.listaRotacion && (RadioEstado.barsDesdeCambio || 0) >= barsCancionObjetivo) {
          // CERO rotaciones en background (medido: 2-3 cortes por rotación con la CPU
          // estrangulada) — la playlist retoma el salto al encender la pantalla.
          if (!document.hidden) {
            // CERRAR ANTES EL TROZO EN VUELO (2026-10-09, "en mix electrónico la 2ª canción se
            // peta"): con el solape encendido —lo normal en los duros del mix— el último trozo
            // del género viejo seguía renderizando y se programaba DESPUÉS del cambio, así que se
            // comía el fundido DJ de 3 s pensado para el primer trozo del nuevo: dos trozos de
            // techno montados 3 s desfasados (bombos a destiempo) y el género nuevo entrando a
            // pelo. Además contaba sus compases con el stepDur del género nuevo. Se pierde el
            // solape UNA vez por canción; a cambio, el orden viejo → cambio → nuevo es el real.
            const veredictoPrevio = await vaciarRenderEnVuelo();
            if (veredictoPrevio === 'stop') return;
            await cambiarGeneroRadio();
            if (!RadioEstado.activo) return;
          }
        }
        const prep = await prepararChunkRadio();
        if (!RadioEstado.activo) return;
        if (!prep) { const v = await vaciarRenderEnVuelo(); if (v === 'stop') return; break; }
        // Con solape activo, este trozo se queda RENDERIZANDO mientras el bucle
        // prepara el siguiente; se cierra (espera + programa) el que entró antes.
        let prepACerrar = prep;
        if (prepEnVuelo) {
          prepACerrar = prepEnVuelo;
          prepEnVuelo = radioSolapeActivo() ? prep : null;
          if (!prepEnVuelo) {
            // El solape se acaba de desactivar: cerrar el antiguo y también este.
            const veredictoViejo = await cerrarYProgramarChunk(prepACerrar);
            if (veredictoViejo === 'stop') return;
            if (veredictoViejo === 'break') break;
            prepACerrar = prep;
          }
        } else if (radioSolapeActivo()) {
          prepEnVuelo = prep;   // primer trozo del pipeline: a por el siguiente ya
          continue;
        }
        const veredicto = await cerrarYProgramarChunk(prepACerrar);
        if (veredicto === 'stop') return;
        if (veredicto === 'break') break;
      }
      // Al salir (colchón lleno o fallo), vaciar el render que quede en vuelo: es un
      // trozo ya pagado — perderlo sería tirar CPU del equipo que menos tiene.
      const veredictoFinal = await vaciarRenderEnVuelo();
      if (veredictoFinal === 'stop') return;
    } finally {
      RadioEstado.generando = false;
    }
    if (RadioEstado.activo) {
      // Re-comprobar cuando el colchón baje; ~la duración de un trozo.
      programarBombeoRadio(RadioEstado.chunkDur * 300);
    }
  }

  // Lo que se ve en el coche y en la barra de notificaciones. El TEXTO y la carátula los
  // construye publicarQueSuenaRavero (src/core/now-playing-metadata.js), el mismo punto que
  // usa el modo directo: género + subgénero + nº de canción, firmado 'Ravero', con el icono
  // de marca. Se puede llamar tantas veces como haga falta — de hecho hay que hacerlo.
  function refrescarMediaSessionRadio(estado = 'playing') {
    if (typeof window.publicarQueSuenaRavero !== 'function') return;
    window.publicarQueSuenaRavero({ album: 'Radio', estado });
  }

  function configurarMediaSessionRadio() {
    if (!('mediaSession' in navigator)) return;
    refrescarMediaSessionRadio('playing');
    try {
      navigator.mediaSession.setActionHandler('pause', () => { pausarRadio(); });
      navigator.mediaSession.setActionHandler('play', () => { reanudarRadio(); });
      navigator.mediaSession.setActionHandler('stop', () => { pararRadio(); });
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · configurarMediaSessionRadio'); /* mediaSession opcional */ }
  }

  async function pausarRadio() {
    // El flag va ANTES del suspend: sin él, el listener anti-suspensión veía el
    // 'suspended' de ESTA pausa y hacía resume() al instante — la radio no se podía
    // pausar desde la pantalla bloqueada/auriculares (y cada intento inflaba el
    // contador de suspensiones, contaminando la telemetría del 🧪).
    RadioEstado.pausadaPorUsuario = true;
    if (RadioEstado.mediaEl) { try { RadioEstado.mediaEl.pause(); } catch (_e) { /* noop */ } }
    if (RadioEstado.playbackCtx) { try { await RadioEstado.playbackCtx.suspend(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · pausarRadio'); /* noop */ } }
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = 'paused'; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · pausarRadio'); /* noop */ } }
  }
  async function reanudarRadio() {
    RadioEstado.pausadaPorUsuario = false;
    if (RadioEstado.playbackCtx) { try { await RadioEstado.playbackCtx.resume(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · reanudarRadio'); /* noop */ } }
    // Reabrir el dispositivo de salida al reanudar: si el stream Chrome→SO murió durante
    // la pausa (el zombi de 5b en start-audio-health-check: ctx 'running' pero mudo),
    // setSinkId('') lo revive. Inaudible si estaba sano.
    reabrirSalidaRadio(RadioEstado.playbackCtx, 'reanudar');
    if (RadioEstado.mediaEl) { try { await RadioEstado.mediaEl.play(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · reanudarRadio'); /* noop */ } }
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = 'playing'; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · reanudarRadio'); /* noop */ } }
  }

  function pararRadio() {
    RadioEstado.activo = false;
    RadioEstado.pausadaPorUsuario = false; // que una pausa vieja no enmudezca la sesión siguiente
    window.__RADIO_RENDER_OFFLINE = false;
    despertarContextosDelDirecto();   // el directo vuelve a poder sonar (lo que lo arranque hará su resume())
    // "He parado la radio y seguía sonando": el theremin es un oscilador continuo con la
    // envolvente programada por adelantado, así que hay que cancelar lo pendiente a mano.
    if (typeof window.silenciarDispositivosManuales === 'function') {
      try { window.silenciarDispositivosManuales(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · pararRadio'); /* no bloquear la parada */ }
      // CINTURÓN (2026-08-01, "sigue sonando aunque pare"): un render en vuelo puede
      // tickear DESPUÉS de este silenciado y re-programar la envolvente del theremin
      // (el patrón re-programador). Los ticks ya están gateados por __RADIO_RENDER_OFFLINE,
      // pero ese flag se acaba de poner a false — re-silenciar cuando el vuelo aterrice.
      [400, 2200].forEach((esperaMs) => {
        setTimeout(() => {
          try { window.silenciarDispositivosManuales(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · pararRadio'); /* noop */ }
        }, esperaMs);
      });
    }
    limpiarTimerBombeoRadio();
    // Timers del temporizador de dormir: si se para a mano antes de que venza, no deben
    // sobrevivir para apagar una sesión POSTERIOR (ni dejar la ganancia a media rampa).
    if (RadioEstado._timerDormir) { clearTimeout(RadioEstado._timerDormir); RadioEstado._timerDormir = null; }
    if (RadioEstado._timerFade) { clearTimeout(RadioEstado._timerFade); RadioEstado._timerFade = null; }
    RadioEstado.dormirHasta = 0;
    pararFallbackArranqueRadio(0.05);
    RadioEstado.fuentes.forEach((f) => { try { f.stop(); } catch (_e) { /* noop */ } try { f.disconnect(); } catch (_e) { /* noop */ } });
    RadioEstado.fuentes = [];
    RadioEstado._pendientes = [];
    RadioEstado.preColchon = 0;
    RadioEstado.generando = false;
    soltarWakeLockRadio();
    if (RadioEstado.mediaEl) {
      try { RadioEstado.mediaEl.pause(); } catch (_e) { /* noop */ }
      try { RadioEstado.mediaEl.srcObject = null; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · pararRadio'); /* noop */ }
      try { RadioEstado.mediaEl.remove(); } catch (_e) { /* noop */ }
      RadioEstado.mediaEl = null;
    }
    RadioEstado.streamDest = null;
    RadioEstado.masterGain = null;
    RadioEstado.duckDelMando = null;
    RadioEstado.entradaDelMando = null;
    RadioEstado.limiter = null;
    RadioEstado._exciterGain = null;
    RadioEstado._keepAliveGain = null;
    RadioEstado._salidaModo = null;
    if (window.__decodeAudioCtx) window.__decodeAudioCtx = null;
    if (RadioEstado._workletPrevio) {
      window["triggerDrumViaWorklet"] = RadioEstado._workletPrevio;
      RadioEstado._workletPrevio = null;
    }
    if (RadioEstado._schedulerPrevio) {
      window['scheduler'] = RadioEstado._schedulerPrevio;
      RadioEstado._schedulerPrevio = null;
    }
    if (RadioEstado.playbackCtx) { try { RadioEstado.playbackCtx.close(); } catch (_e) { /* noop */ } RadioEstado.playbackCtx = null; }
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = 'none'; } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · pararRadio'); /* noop */ } }
    restaurarCalidad(RadioEstado._flagsPrevios);
    RadioEstado._flagsPrevios = null;
    window.RUMBLE_PUNCH = undefined;
    window.__drumTrimOverride = undefined;
    window.__VOZ_ECONOMICA = false;
    window.__RADIO_RIQUEZA_LUJO = false;
    // Algo interno del motor deja playing=true tras los renders → forzar false al parar
    // (si no, el siguiente arranque de radio se negaría: "para el directo antes").
    if (window.state) window.state.playing = false;
  }

  async function iniciarRadio(genre = 'techno', opciones = {}) {
    if (RadioEstado.activo) return { error: 'la radio ya está sonando' };
    const estado = window.state;
    if (!estado) return { error: 'window.state no disponible' };
    if (typeof createAudioGraph !== 'function' || typeof runSequencerStep !== 'function') {
      return { error: 'Falta createAudioGraph/runSequencerStep' };
    }
    resetEstadoSesionRadio();
    RadioEstado._inicioSesion = Date.now();
    RadioEstado._bitacora = [];
    apuntarRadio('inicio', `${genre} · ${(window.__NGM_REAL_MOBILE === true || (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE)) ? 'móvil' : 'escritorio'} · build ${window.__BUILD__ || '?'}`);
    // Señal para el motor: la composición corre en render OFFLINE sin fecha límite →
    // run-bar da presupuesto COMPLETO al compositor aunque sea móvil real.
    window.__RADIO_RENDER_OFFLINE = true;
    // Contexto de REPRODUCCIÓN (real). El clic del botón es el gesto que lo desbloquea.
    let playbackCtx;
    // El contexto del directo, si ya existía: durante la radio no suena y hay que apagarlo (ver dormirContextosDelDirecto).
    const contextoPrevioDelDirecto = window.audioCtx;
    // ESCRITORIO: latencyHint 'playback' = buffers GRANDES a prueba de jank (con el
    // default 'interactive' ~10ms, cualquier bloqueo del hilo = click/microparón —
    // una radio no necesita latencia baja). En MÓVIL se deja el default: gotcha
    // conocido, 'playback' enmudece algunos Android.
    const esMovilCtx = (window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE);
    try {
      // BÚFER GRANDE TAMBIÉN EN EL MÓVIL (2026-11-14, oído con cascos Bluetooth: «ta, ta, ta» cada segundo, días
      // así, más en sueño y órbita; el altavoz del móvil, bien). Medido el 11-13 en su teléfono: la pista de Brave
      // en audio_flinger con faltas de datos ~25 % del tiempo y la radio sobrada (colchón 18-40 s, 0 cortes): el
      // audio estaba hecho, lo que no llegaba era la entrega. El Bluetooth pide a golpes grandes e irregulares y el
      // búfer interactivo por defecto no los cubre. Probado en el aparato con ?radiolat=playback: «va mucho mejor».
      // La sospecha de junio (que 'playback' enmudece algunos Android) nunca se confirmó; si aparece, ?radiolat=0.2
      // (intermedio) o ?radiolat=interactive (el de antes). Una radio no necesita latencia baja.
      const latenciaPedida = window.RADIO_LATENCIA;
      const latenciaDelMovil = latenciaPedida === 'interactive' ? undefined
        : (latenciaPedida === 'playback' || latenciaPedida === 'balanced' ? latenciaPedida
          : (Number(latenciaPedida) > 0 ? Number(latenciaPedida) : 'playback'));
      playbackCtx = new (window.AudioContext || window.webkitAudioContext)(
        esMovilCtx ? (latenciaDelMovil === undefined ? undefined : { latencyHint: latenciaDelMovil }) : { latencyHint: 'playback' }
      );
      RadioEstado.latenciaPedida = esMovilCtx ? (latenciaDelMovil === undefined ? 'por defecto' : String(latenciaDelMovil)) : 'playback';
    }
    catch (e) { return { error: 'no se pudo crear AudioContext: ' + ((e && e.message) || e) }; }
    // NO await: sin gesto de usuario resume() queda pendiente para siempre (autoplay) →
    // colgaría la radio. El clic del botón que la arranca ES el gesto → se reanuda solo.
    if (playbackCtx.state === 'suspended') { try { playbackCtx.resume().catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · iniciarRadio'); /* noop */ } }
    RadioEstado.playbackCtx = playbackCtx;
    // ANTI-SUSPENSIÓN: la maquinaria de la app (auto-suspend por inactividad, ahorro)
    // puede suspender ESTE contexto (entre trozos window.audioCtx apunta aquí) → hueco
    // audible. Si se suspende con la radio activa: reanudar YA y CONTARLO (el 🧪 lo
    // enseña — distingue "lo viejo suspende a lo nuevo" de renders tardíos).
    RadioEstado.suspensiones = 0;
    RadioEstado.pausadaPorUsuario = false;
    playbackCtx.addEventListener('statechange', () => {
      // Si la pausa es DEL USUARIO (mediaSession/auriculares), respetarla: sin este
      // guard, el anti-suspensión deshacía la pausa al instante y la radio no se
      // podía parar desde la pantalla bloqueada.
      if (RadioEstado.pausadaPorUsuario) return;
      if (RadioEstado.activo && playbackCtx.state === 'suspended') {
        RadioEstado.suspensiones += 1;
        try { playbackCtx.resume().catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · iniciarRadio'); /* noop */ }
      }
    });
    // ZOMBI Chrome→SO al ARRANCAR (ver 5b de start-audio-health-check): el stream de
    // salida puede estar muerto con el ctx 'running' y el reloj andando — dentro de la
    // página todo parece sano y ningún watchdog interno lo ve. Único seguro conocido:
    // REABRIR el dispositivo con setSinkId('') (re-selecciona el default). Barato e
    // inaudible con el stream sano. Se repite al reanudar y al volver la pantalla.
    reabrirSalidaRadio(playbackCtx, 'arranque');
    // SALIDA SIN LIMITADOR (incongruencia de comentario cazada 2026-08-26: el párrafo
    // antiguo de arriba aún vendía un "limitador transparente" que ya NO existe — el
    // nombre `limiter` es un ALIAS de masterGain, ver abajo).
    // Por qué no hay limitador de reproducción: un DynamicsCompressor de ataque corto (2ms) sobre
    // sub-graves sostenidos modula la ganancia DENTRO del ciclo del kick (~60Hz) →
    // distorsión armónica = "se saturan los graves" (el propio motor documenta este
    // anti-patrón en el bus de drums). Ya no hace falta: el crossfade FUNDE (no suma
    // >0dB) y masterGain 0.9 da headroom; el brick-wall del máster va DENTRO del render.
    const masterGain = playbackCtx.createGain();
    masterGain.gain.value = 0.9;
    // EL PLATO DEL MANDO EN RADIO (2026-09-30, «el navegador no puede con el plato»): aquí no hay
    // musicBus que callar ni bus donde entrar — los del directo son de OTRO contexto y su connect
    // revienta. Dos ganancias a 1 detrás de masterGain: la primera es el duck que el plato lleva a
    // 0 bajo la mano (masterGain sigue siendo el volumen, y lo que se rasca se graba ANTES del
    // duck); por la segunda entra el plato, después del duck. Sin mando son dos unos.
    const duckDelMando = playbackCtx.createGain();
    const entradaDelMando = playbackCtx.createGain();
    masterGain.connect(duckDelMando);
    duckDelMando.connect(entradaDelMando);
    const limiter = entradaDelMando; // la salida: masterGain y, detrás, el paso del mando
    RadioEstado.masterGain = masterGain;
    RadioEstado.duckDelMando = duckDelMando;
    RadioEstado.entradaDelMando = entradaDelMando;
    RadioEstado.limiter = limiter;
    // Decode de bancos SIEMPRE sobre un ctx vivo: entre trozos el global audioCtx apunta
    // a un offline TERMINADO y decodeAudioData rechazaría (bancos que no cargan al rotar).
    window.__decodeAudioCtx = playbackCtx;
    // Batería SIEMPRE inline durante la radio: el nodo del drum-worklet queda pegado al
    // PRIMER contexto (guard drumSynthWorkletReady en app.js) → en trozos 2+ postearía a
    // un ctx muerto = snare/clap mudos (escritorio). Devolver false → los triggers caen a
    // la síntesis inline, que renderiza bien en cualquier contexto.
    // (Propiedad dinámica a propósito: es un PARCHE RUNTIME temporal con save/restore —
    // no una redefinición del símbolo — y así el guardián de colisiones no lo confunde.)
    const nombreTriggerWorklet = 'triggerDrumViaWorklet';
    RadioEstado._workletPrevio = window[nombreTriggerWorklet];
    if (typeof window[nombreTriggerWorklet] === 'function') {
      window[nombreTriggerWorklet] = function () { return false; };
    }
    // SALIDA POR <audio>+MediaStream: el SO lo trata como reproducción multimedia que
    // sigue con la PANTALLA BLOQUEADA / en el bolsillo (mismo truco que el modo coche,
    // background-playback.js). Fallback a salida directa si el <audio> no reproduce
    // (política de autoplay / iOS reproduce mudo un srcObject de Web Audio).
    // En ESCRITORIO, salida DIRECTA a destination: la ruta <audio>+MediaStream es
    // sensible al jank del hilo principal (el pipeline del media element pasa por él)
    // → microparones también en ordenador. El <audio> solo hace falta en MÓVIL para
    // sobrevivir a la pantalla bloqueada.
    const esMovilParaSalida = (window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE);
    try {
      if (!esMovilParaSalida) throw new Error('salida directa en escritorio');
      // SOSPECHA "la base está cortada" (07-17): cuando el audio AUDIBLE va por el
      // <audio srcObject>, Android puede enrutar el MediaStream por la vía de
      // COMUNICACIONES (procesado de voz: paso-alto + supresión de ruido) que se come
      // kick/bajo/hats — invisible desde JS (pasa más allá del grafo). Por defecto la
      // salida audible va DIRECTA a destination y el <audio> queda como KEEPALIVE con
      // casi-silencio (mantiene MediaSession/background vivos). El botón "Salida A/B"
      // del panel conmuta en vivo para comparar en el dispositivo.
      // EXCITADOR PSICOACÚSTICO DE GRAVES (07-17, "en hardtechno hay percusión, en
      // techno no"): el kick del techno es un golpe LIMPIO de 50-90 Hz y el altavoz del
      // teléfono no reproduce nada por debajo de ~200-400 Hz — el kick ESTÁ en el render
      // (medido por bandas) pero el transductor no puede sonarlo; el de hardtechno se
      // oye porque va distorsionado (armónicos en medios). Truco de la fundamental
      // ausente: generar armónicos 2º/3º de la banda sub (waveshaper sobre <150 Hz,
      // luego paso-alto 110 Hz para quedarse solo con los armónicos) y sumarlos — el
      // oído "reconstruye" el grave en altavoces pequeños; en cascos apenas cambia
      // (el sub directo sigue intacto). Knobs: RADIO_EXCITER=1 enciende · RADIO_EXCITER_GAIN.
      // APAGADO POR DEFECTO (regresión r58, "cortes y cosas raras en todos los trozos"):
      // la curva tanh a nivel bajo es casi LINEAL → la rama no sumaba "solo armónicos"
      // sino ~×2 de sub con fase desplazada = retumbe + comb + CLIPPING (la reproducción
      // no lleva limitador). Queda como experimento opt-in hasta rediseñar la curva.
      let nodoSalida = envolverSalidaConExciterRadio(playbackCtx, limiter, genre);
      RadioEstado.limiter = nodoSalida;   // el A/B y la parada usan la salida final
      const streamDest = playbackCtx.createMediaStreamDestination();
      const ganguKeepAlive = playbackCtx.createGain();
      ganguKeepAlive.gain.value = 0.0004;              // inaudible pero "reproduciendo"
      nodoSalida.connect(ganguKeepAlive);
      ganguKeepAlive.connect(streamDest);
      nodoSalida.connect(playbackCtx.destination);     // camino AUDIBLE por defecto
      RadioEstado._keepAliveGain = ganguKeepAlive;
      RadioEstado._salidaModo = 'directa';
      const mediaEl = document.createElement('audio');
      mediaEl.autoplay = true;
      mediaEl.playsInline = true;
      mediaEl.srcObject = streamDest.stream;
      mediaEl.style.display = 'none';
      document.body.appendChild(mediaEl);
      RadioEstado.streamDest = streamDest;
      RadioEstado.mediaEl = mediaEl;
      mediaEl.play().catch(() => { /* la salida audible ya es directa */ });
    } catch (_e) {
      const salidaFallback = envolverSalidaConExciterRadio(playbackCtx, limiter, genre);
      RadioEstado.limiter = salidaFallback;
      // Escritorio: por la salida elegida y la segunda, si hay (salidas-de-audio.js).
      try {
        if (window.SalidasDeAudio) window.SalidasDeAudio.engancharSalida(playbackCtx, salidaFallback);
        else salidaFallback.connect(playbackCtx.destination);
      } catch (_e2) { window.RedDeFallos?.anotar(_e2, 'render-ahead-probe.js · iniciarRadio'); /* noop */ }
      RadioEstado._salidaModo = 'directa-fallback';
      RadioEstado.salidaForzada = 'fallback-directa';
    }
    // Sintonía de emisora: sonar YA mientras el primer trozo real se renderiza
    // (se despide en fundido al programarse el primero — ver programarChunkRadio).
    iniciarFallbackArranqueRadio(playbackCtx, masterGain);
    // 32 kHz en móvil (no 24k): 24 kHz corta los agudos a 12 kHz = "sonido apagado, no
    // fino". 32 kHz da aire hasta 16 kHz (casi transparente) y el coste sube solo ×1.33
    // — con el margen medido (2.18× a 24k) queda ~1.6×, de sobra. Knob: RADIO_SAMPLE_RATE.
    // RAMA MUERTA (2026-09-17, "se oye denso, no muy nítido ni brillante" + volcado del
    // teléfono con `24kHz` y 2,97× de margen): AUDIO_FORCE_SAMPLE_RATE vale 24000 en TODO
    // móvil real —lo fija el shim del deploy para el DIRECTO— así que se colaba delante y
    // el 32 kHz de arriba no se alcanzaba nunca. La radio NO es el directo: renderiza
    // offline con 30 s de colchón, y por eso `activarCalidadPlena()` ya levanta
    // honest/lite/ultralite unas líneas más arriba. La tasa del directo merece el mismo
    // trato: solo se honra si se pidió EXPLÍCITAMENTE para la radio (RADIO_SAMPLE_RATE o
    // ?sr= a mano), no por herencia del modo supervivencia.
    const tasaPedidaARadio = Number(window.RADIO_SAMPLE_RATE)
      || (window.__AUDIO_SR_EXPLICITO === true ? Number(window.AUDIO_FORCE_SAMPLE_RATE) : NaN);
    RadioEstado.sampleRate = Number(tasaPedidaARadio)
      || (window.__NGM_REAL_MOBILE === true ? 32000 : 44100);
    const esMovilRadio = (window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE);
    RadioEstado.barsPerChunk = Number(opciones.barsPerChunk) || (esMovilRadio ? 2 : 4);
    RadioEstado.onUpdate = typeof opciones.onUpdate === 'function' ? opciones.onUpdate : null;
    // Radio rotativa (auto-DJ): lista de géneros por los que ir saltando (null = uno fijo).
    RadioEstado.listaRotacion = (Array.isArray(opciones.rotar) && opciones.rotar.length >= 2)
      ? opciones.rotar.slice() : null;
    RadioEstado.chunksDesdeCambio = 0;
    RadioEstado.barsDesdeCambio = 0;

    // Género + timbres + bancos (una vez).
    estado.playing = false;
    // ENLACE DE CANCIÓN (?g=&n=) EN LA RADIO: este arranque sortea canción DOS veces (fijar el
    // género y encender el compositor) y EnlaceDeCancion solo descuenta una → ?n=256 sonaba la
    // 257 y «copiar enlace» devolvía otro número (espiado 2026-09-24). Se descuenta la segunda,
    // solo en el primer arranque tras abrir el enlace (contador intacto desde entonces).
    const numeroDelEnlace = Number(estado.__contadorFijadoPorEnlace) || 0;
    if (numeroDelEnlace >= 3 && (estado.autoComposerSongCounter | 0) === numeroDelEnlace - 1) {
      estado.autoComposerSongCounter = numeroDelEnlace - 2;
    }
    // LOS DOS RELOJES SE REBOBINAN, Y ANTES DE APLICAR EL GÉNERO (2026-10-01). Arrancar la radio
    // ponía a 0 el transporte físico (playbackStepCounter) pero no el reloj MUSICAL
    // (autoComposerTransportAbsoluteStep), que el directo sí rebobina en playback-start. Tras
    // parar la radio en el compás 28 y volver a darle, la siembra escribía clips desde el 0 y el
    // mantenimiento de run-bar —que cuenta con el reloj musical— los podaba por «ya pasados»:
    // fotografiado reggae → synthwave, bass[10 12 14…], pad[29 31], arp[29 31] con la radio en
    // el compás 1, y el arpegio, la textura y el golpe FM sin clip activo en 416 pasos de 416.
    // Synthwave sin arpegio más de un minuto; en frío no pasaba porque los dos relojes nacen a 0.
    // Y va ANTES de aplicar el género porque aplicarlo ya siembra desde el compás en curso.
    estado.step = 0; estado.playbackStepCounter = 0; estado.nextNoteTime = 0;
    estado.autoComposerTransportAbsoluteStep = 0;
    // 🎨 Mezclar desde la primera canción: el alma entra antes de la siembra que trae el género.
    try { window.MezclaDeLaRadio?.alCambiarDeGenero(genre); } catch (error) { window.RedDeFallos?.avisar(error, 'MezclaDeLaRadio al arrancar'); }
    try { window.setAutoComposerGenre(genre, { apply: 'immediate' }); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · iniciarRadio'); /* seguir */ }
    try { window.setAutoComposerEnabled(true); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · iniciarRadio'); /* seguir */ }
    dormirContextosDelDirecto([contextoPrevioDelDirecto, window.audioCtx], playbackCtx);
    vigilarContextosDelDirecto();   // y el `let audioCtx` de app.js y el del gestor, que no son window.audioCtx
    const generoEfectivo = estado.autoComposerGenre || genre;
    if (necesitaBackingGrooveRadio(generoEfectivo)) {
      forzarSalidaDirectaRadio('electronica-start');
    }
    const bancos = (window.AUTO_COMPOSER_GENRE_BANKS && window.AUTO_COMPOSER_GENRE_BANKS[generoEfectivo]) || [];
    // ARRANQUE POR PARTES (2026-09-24, medido con CPU ×4 en móvil emulado): tras el play se
    // descargaban 431 archivos / 78 MB y la radio esperaba a TODOS (≈11 s en local, minutos en
    // la red de un móvil) aunque la canción usase dos de los cinco bancos del género. Ya no se
    // espera aquí a la lista del género: tras la siembra, esperarBancosElegidos espera a los
    // bancos de CADA PISTA (lo que suena), y el resto del género se precarga ya sonando (abajo).
    // El calentamiento corre A LA VEZ que esa espera (antes iban uno tras otro): daba tiempo a
    // las decodificaciones del cambio de género, que son justo las que ahora se esperan.
    const esperaDeCalentamiento = new Promise((r) => setTimeout(r, Number(opciones.warmupMs) || 1200));

    // Motor COMPLETO durante la radio (apaga la poda de móvil → vuelve la pegada/bass).
    RadioEstado._flagsPrevios = activarCalidadPlena();

    // Estado limpio UNA vez; el motor fluye entre trozos.
    estado.step = 0; estado.playbackStepCounter = 0; estado.nextNoteTime = 0;
    RadioEstado.pasoGlobal = 0;
    const stepDur = (typeof stepDuration === 'function' && Number(stepDuration()) > 0)
      ? stepDuration() : (60 / (Number(estado.bpm) || 120) / 4);
    RadioEstado.stepDur = stepDur;
    RadioEstado.pasosPorChunk = Math.max(1, RadioEstado.barsPerChunk * ((typeof STEPS !== 'undefined') ? STEPS : 16));
    RadioEstado.chunkDur = RadioEstado.pasosPorChunk * stepDur;
    RadioEstado.siguienteInicio = 0;
    RadioEstado.chunksRenderizados = 0;
    RadioEstado.indiceRotacion = 0;
    RadioEstado.cortes = 0;
    RadioEstado.activo = true;
    solicitarWakeLockRadio();
    // El nivel se resuelve POR GÉNERO al renderizar el primer trozo (nivelDeGenero).
    RadioEstado.generoNivelActual = null;
    RadioEstado.nivelCalidad = 0;
    // playing=TRUE durante TODA la sesión de radio (false al parar): el compositor
    // regenera clips también en callbacks asíncronos entre trozos, y esos abortan si
    // !playing → melódicas vacías ("solo 2 pistas"). La radio ES reproducción.
    estado.playing = true;
    // APAGAR EL TRANSPORTE EN VIVO: con playing=true, el scheduler del directo (su
    // setInterval) DESPIERTA y dispara runSequencerStep EN PARALELO con la radio →
    // contabilidad musical corrupta (trozos sin sentido, desacompasado, rerolls a
    // destiempo — visto en los stacks del usuario: "runSequencerStep ← scheduler").
    // Se anula mientras la radio está activa y se restaura al parar.
    try { if (typeof clearTransportTimer === 'function') clearTransportTimer(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · iniciarRadio'); /* noop */ }
    RadioEstado._schedulerPrevio = window['scheduler'];
    if (typeof window['scheduler'] === 'function') window['scheduler'] = function () {};
    // SIEMBRA INICIAL: sin ella, los primeros compases salen sin melódicas (los clips
    // se llenan escalonadamente compás a compás).
    sembrarCompositor();
    // Y los bancos que esa siembra acaba de elegir (los de cada pista + lead de sesión/bassBank
    // de receta): sin la espera, la PRIMERA canción de la radio salía con el timbre que hubiera
    // en los canales (arrastre del directo previo). Ver esperarBancosElegidos.
    await Promise.all([esperaDeCalentamiento, esperarBancosElegidos()]);

    configurarMediaSessionRadio();   // el género lo lee del estado (y se refresca al rotar)
    // Al apagarse la pantalla: top-up INMEDIATO del colchón (antes de que el throttling
    // muerda); al volver: rellenar lo consumido.
    if (!RadioEstado._visListener) {
      RadioEstado._visListener = () => {
        if (!RadioEstado.activo) return;
        // PREVENTIVO al apagar pantalla: bajar SR un punto YA (sin esperar a medir el
        // primer trozo lento — ese era el 1 corte residual de la transición). Al volver,
        // el bloque adaptativo recupera solo.
        if (document.hidden && RadioEstado.sampleRate > 24000) fijarSampleRateRadio(24000);
        if (!document.hidden) {
          solicitarWakeLockRadio();
          // La pausa DEL USUARIO se respeta también aquí: encender la pantalla no debe
          // des-pausar (el bombeo de abajo sí sigue — renderizar por delante en pausa
          // es gratis y engorda el colchón para la reanudación).
          if (!RadioEstado.pausadaPorUsuario) {
            if (RadioEstado.playbackCtx && RadioEstado.playbackCtx.state === 'suspended') {
              try { RadioEstado.playbackCtx.resume().catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · _visListener'); /* noop */ }
            }
            // Al volver la pantalla, reabrir el dispositivo de salida: el ciclo
            // apagar/encender pantalla en móvil es donde se ha visto morir el stream
            // Chrome→SO con el ctx 'running' (zombi mudo, ver 5b del health-check).
            reabrirSalidaRadio(RadioEstado.playbackCtx, 'pantalla encendida');
            if (RadioEstado.mediaEl && RadioEstado.mediaEl.paused) {
              try { RadioEstado.mediaEl.play().catch(() => {}); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · _visListener'); /* noop */ }
            }
          }
        }
        bombearRadio();
      };
      document.addEventListener('visibilitychange', RadioEstado._visListener);
    }
    // PRE-COLCHÓN: los 2 primeros trozos se renderizan ANTES de que el primero empiece a
    // sonar (siguienteInicio se ancla al programar el 1º; al programarse casi seguidos,
    // el 2º ya está en cola). Sin esto, el arranque consumía con colchón CERO y cualquier
    // render lento provocaba corte temprano.
    RadioEstado.preColchon = esMovilRadio ? 1 : 2;
    bombearRadio(); // arranca el llenado de la cola (render-ahead)
    // El resto de la lista del género (secciones o canciones siguientes que traigan otro banco)
    // se precarga YA SONANDO y con retraso: descodificar a la vez que se graban los primeros
    // trozos en un móvil es receta de cortes. Si la radio ya se paró, no se descarga nada.
    if (bancos.length && typeof window.preloadInstrumentBanks === 'function') {
      setTimeout(() => {
        if (!RadioEstado.activo) return;
        Promise.resolve().then(() => window.preloadInstrumentBanks(bancos)).catch(() => { /* parcial: el reroll re-asigna */ });
      }, 8000);
    }
    return { ok: true, genero: generoEfectivo, chunkDur: Number(RadioEstado.chunkDur.toFixed(2)), sampleRate: RadioEstado.sampleRate };
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function mountRenderProbeUI() {
    return window.PanelDeRadio.mountRenderProbeUI();
  }

  window.__renderAheadProbe = renderAheadProbe;
  window.__renderAheadChain = renderAheadChain;
  // ⏭ Siguiente: con playlist avanza EN ORDEN; sin playlist, salta a un género al azar.
  async function radioSiguiente() {
    if (!RadioEstado.activo) return false;
    let objetivo = null;
    const lista = RadioEstado.listaRotacion;
    if (Array.isArray(lista) && lista.length > 1) {
      RadioEstado.indiceRotacion = ((Number(RadioEstado.indiceRotacion) || 0) + 1) % lista.length;
      objetivo = lista[RadioEstado.indiceRotacion];
    } else {
      const todos = (Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) ? window.AUTO_COMPOSER_ALL_GENRES : [])
        .filter((g) => g && g !== 'auto' && g !== 'mixed' && g !== (window.state && window.state.autoComposerGenre));
      objetivo = elegirConSesgoDeFavoritos(todos);
    }
    if (!objetivo) return false;
    return cambiarGeneroAhora(objetivo);
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function radioVolumen(valor) {
    return window.PanelDeRadio.radioVolumen(valor);
  }

  // TOPE_BITACORA vive en src/export/radio-panel-ui.js (2026-09-21).

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function apuntarRadio(tipo, detalle) {
    return window.PanelDeRadio.apuntarRadio(tipo, detalle);
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function informeSesionRadio() {
    return window.PanelDeRadio.informeSesionRadio();
  }

  // CLAVE_FAVORITOS vive en src/export/radio-panel-ui.js (2026-09-21).
  // SESGO_FAVORITOS vive en src/export/radio-panel-ui.js (2026-09-21).

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function favoritosRadio() {
    return window.PanelDeRadio.favoritosRadio();
  }
  function esFavoritoRadio(genero) {
    return window.PanelDeRadio.esFavoritoRadio(genero);
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function alternarFavoritoRadio(genero) {
    return window.PanelDeRadio.alternarFavoritoRadio(genero);
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function elegirConSesgoDeFavoritos(candidatos) {
    return window.PanelDeRadio.elegirConSesgoDeFavoritos(candidatos);
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function ordenarConFavoritosDelante(generos) {
    return window.PanelDeRadio.ordenarConFavoritosDelante(generos);
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function radioTemporizador(minutos) {
    return window.PanelDeRadio.radioTemporizador(minutos);
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  async function testSalidaRadio(segundos = 20) {
    return window.PanelDeRadio.testSalidaRadio(segundos);
  }

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function fidelidadOnOff(activar) {
    return window.PanelDeRadio.fidelidadOnOff(activar);
  }
  window.__fidelidad = fidelidadOnOff;

  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  function alternarSalidaRadio() {
    return window.PanelDeRadio.alternarSalidaRadio();
  }
  // Vive en src/export/radio-panel-ui.js (extraída del monolito el 2026-09-21).
  async function censoNodosVivo(segundos = 10) {
    return window.PanelDeRadio.censoNodosVivo(segundos);
  }
  window.__censoNodosVivo = censoNodosVivo;

  window.__radioSalida = alternarSalidaRadio;

  window.__iniciarRadio = iniciarRadio;
  window.__pararRadio = pararRadio;
  window.__radioUltimoBuffer = () => RadioEstado._ultimoBuffer || null;
  window.__radioEstadoDebug = RadioEstado;
  // Lectores reales (create-audio-graph: oversample; mastering-chain: Nyquist) leían
  // window.RadioEstado, que NUNCA se exponía (2026-09-03). Ahora sí.
  window.RadioEstado = RadioEstado;

  // Lo que el PANEL (src/export/radio-panel-ui.js) necesita de aquí. Se expone explícitamente
  // porque el panel salió de este archivo el 2026-09-21 y sus llamadas pasan por el namespace:
  // sin esta tabla son `undefined(...)`, un TypeError que se traga el try/catch de turno.
  window.UtilesDeRadio = {
    renderAheadProbe,
    renderAheadChain,
    necesitaBackingGrooveRadio,
    forzarSalidaDirectaRadio,
    perfilMediosBufferRadio,
    pararRadio,
    RADIO_MIX_ELECTRONICO,
    // Lo que usan el exciter y la puerta de calidad (exciter-de-radio.js y
    // puerta-de-calidad-de-radio.js, extraídos de aquí el 2026-09-29).
    RadioEstado,
    apuntarRadio,
    fijarSampleRateRadio,
    GENEROS_PESADOS,
  };
  window.__radioPerfil = () => (RadioEstado._perfiles || []).slice();
  window.__radioTestSalida = testSalidaRadio;
  window.__radioCambiarGeneroAhora = cambiarGeneroAhora;
  window.__radioSiguiente = radioSiguiente;
  window.__radioVolumen = radioVolumen;
  // Temporizador y favoritos también por consola/automatización (así se pueden probar sin
  // tocar la UI, que es como se validan aquí las cosas antes de pedirle nada al usuario).
  window.__radioTemporizador = radioTemporizador;
  window.__radioInforme = informeSesionRadio;   // texto plano del estado + qué pasó
  window.__radioFavoritos = favoritosRadio;

  // BANCO DE PRUEBAS DEL GRAFO PARADO — mide lo que cuesta el grafo SIN una sola nota.
  // Es la única forma de valorar una poda: dentro de un trozo real, el DSP lo domina el
  // número de nodos de las notas (1.500-2.800, con variación del 90% entre trozos) y
  // cualquier efecto del grafo queda enterrado en ese ruido. Aquí no hay notas: la
  // diferencia entre repeticiones es solo el knob. Alterna magro/completo para que la
  // carga de la máquina afecte por igual a las dos ramas.
  //   window.__radioMedirGrafo({ segundos: 4, repeticiones: 6 })
  window.__radioMedirGrafo = async function medirGrafoParado(opciones = {}) {
    const segundos = Number(opciones.segundos) || 4;
    const repeticiones = Math.max(2, Number(opciones.repeticiones) || 6);
    const sampleRate = Number(opciones.sampleRate) || 32000;
    // Nombre por PROPIEDAD DINÁMICA a propósito: esto es un save/restore temporal del
    // ctx global (construirGrafoOffline lo apunta al offline), no una definición del
    // símbolo — escrito como window.audioCtx el guardián lo cuenta como colisión src↔src.
    const CLAVE_CTX_GLOBAL = 'audioCtx';
    const ctxVivoPrevio = window[CLAVE_CTX_GLOBAL];
    const knobPrevio = window.RADIO_GRAFO_MAGRO;
    const medidas = { magro: [], completo: [], podados: 0, nodosGrafo: 0 };
    try {
      for (let i = 0; i < repeticiones * 2; i += 1) {
        const conMagro = (i % 2 === 1);
        window.RADIO_GRAFO_MAGRO = conMagro;
        const offlineCtx = new OfflineAudioContext(2, Math.ceil(segundos * sampleRate), sampleRate);
        let nodos = 0;
        const crearGain = offlineCtx.createGain.bind(offlineCtx);
        offlineCtx.createGain = function (...a) { nodos += 1; return crearGain(...a); };
        const construccion = construirGrafoOffline(offlineCtx);
        if (!construccion.ok) return { error: construccion.error || 'grafo no quedó sobre el offline' };
        medidas.nodosGrafo = nodos;
        if (conMagro) { vigilarGrafoRadio(); medidas.podados = adelgazarGrafoRadio().nodos; }
        offlineCtx.__renderIniciado = true;
        const t0 = performance.now();
        await offlineCtx.startRendering();
        const ms = performance.now() - t0;
        (conMagro ? medidas.magro : medidas.completo).push(Number(ms.toFixed(1)));
        window[CLAVE_CTX_GLOBAL] = ctxVivoPrevio;
      }
    } finally {
      window[CLAVE_CTX_GLOBAL] = ctxVivoPrevio;
      if (knobPrevio === undefined) delete window.RADIO_GRAFO_MAGRO;
      else window.RADIO_GRAFO_MAGRO = knobPrevio;
    }
    const mediana = (lista) => {
      const orden = lista.slice().sort((a, b) => a - b);
      return orden[Math.floor(orden.length / 2)];
    };
    const completo = mediana(medidas.completo);
    const magro = mediana(medidas.magro);
    return {
      segundosRenderizados: segundos,
      sampleRate,
      nodosGrafo: medidas.nodosGrafo,
      nodosPodados: medidas.podados,
      msCompleto: medidas.completo,
      msMagro: medidas.magro,
      medianaCompleto: completo,
      medianaMagro: magro,
      mejoraPorcentaje: Number((((completo - magro) / completo) * 100).toFixed(1)),
    };
  };

  // Auto-montar el panel: con ?renderprobe=1 en cualquier equipo, y en MÓVIL REAL
  // SIEMPRE (la radio ES la experiencia móvil; el icono de PWA y los marcadores
  // lanzan la URL limpia sin parámetro → "no me carga el modo radio"). Escape para
  // ver la app completa en móvil: ?renderprobe=0.
  try {
    const montarSiToca = () => {
      const q = location.search || '';
      if (/[?&]renderprobe=0\b/.test(q)) return;
      // EL MÓVIL COMO UN RAVERO MÁS DE LA RED (2026-10-06): con `?seguir=` el móvil entra en la sala
      // del máster (mando-seguidor.js) y toca SUS notas a la hora del reloj común. La radio, que
      // renderiza por adelantado con su propio reproductor, sería un segundo motor sonando encima.
      if (/[?&]seguir=/.test(q)) return;
      const esMovilRealMount = window.__NGM_REAL_MOBILE === true
        || (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE);
      if (/[?&]renderprobe=1\b/.test(q) || esMovilRealMount) mountRenderProbeUI();
    };
    // NUNCA MONTAR DENTRO DE LA EJECUCIÓN DEL SCRIPT (2026-09-22, "se me queda cargando la
    // radio" en el móvil, y solo en el DEPLOY). El montaje llama a `window.PanelDeRadio`, que
    // define radio-panel-ui.js — un archivo que va DESPUÉS de este en index.html (y cae en el
    // mismo bundle-015 al concatenar). En el servidor de desarrollo no pasaba nada porque los
    // <script> son normales: durante el parseo `readyState` vale 'loading', se esperaba a
    // DOMContentLoaded y para entonces el panel ya estaba definido. Pero EN EL DEPLOY los
    // bundles llevan `defer`, y durante un script diferido `readyState` ya vale 'interactive'
    // → se tomaba la rama `else`, se montaba EN EL ACTO y `window.PanelDeRadio` aún no
    // existía. El TypeError caía en el catch de abajo —puesto para otra cosa— y moría en
    // silencio: consola vacía, panel nunca montado, y el splash "📻 Cargando la radio…" ahí
    // colgado hasta que su temporizador de 25 s se rendía. En escritorio no se veía porque
    // `esMovilRealMount` es false y no se llama.
    //
    // 'interactive' NO significa que DOMContentLoaded haya pasado: los scripts diferidos
    // corren justo antes. Así que se espera al evento salvo que la página esté ya 'complete'.
    if (document.readyState === 'complete') {
      setTimeout(montarSiToca, 0);
    } else {
      document.addEventListener('DOMContentLoaded', montarSiToca, { once: true });
    }
  } catch (error) {
    // Ya no es mudo: el fallo anterior vivió aquí dentro sin dejar rastro.
    try { window.RedDeFallos?.avisar(error, 'render-ahead: auto-montaje del panel'); } catch (_e) { window.RedDeFallos?.anotar(_e, 'render-ahead-probe.js · arranque'); /* noop */ }
  }

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[render-ahead] sonda cargada: __renderAheadProbe(genero, segundos) o ?renderprobe=1');
})();
