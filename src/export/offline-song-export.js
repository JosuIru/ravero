/**
 * EXPORTACIÓN OFFLINE DE CANCIÓN — máster y stems, más rápido que tiempo real
 * ============================================================================
 * El exportador de audio del proyecto grababa EN TIEMPO REAL (stems-export.js) porque
 * "no existe render offline funcional": renderProjectToContext y ProExporter.renderAudio
 * devuelven silencio. Eso es cierto de esos dos caminos, pero NO del motor: la sonda del
 * modo Radio (render-ahead-probe.js) lleva tiempo renderizando el motor COMPLETO sobre un
 * OfflineAudioContext, y funciona. Lo que faltaba no era la pieza difícil, era el cable.
 *
 * Esto es ese cable. Lo que gana el usuario:
 *   · exportar 3 minutos sin esperar 3 minutos (offline va a la velocidad del equipo);
 *   · un máster que no depende de que el navegador no tenga un tirón mientras graba;
 *   · STEMS PERFECTAMENTE ALINEADOS, que con captura en directo era imposible garantizar.
 *
 * EL TRUCO DE LOS STEMS. Con grabación en vivo hay que capturar todos los buses a la vez
 * (el motor es generativo: cada vuelta suena distinta, así que dos pasadas no cuadran).
 * Offline tiene el mismo problema si se renderiza una vez por stem... salvo que no hace
 * falta: un OfflineAudioContext admite MÁS DE DOS CANALES. Se rinde UNA sola pasada a 6
 * canales y cada bus escribe en su par:
 *
 *      master → canales 0-1        drums → canales 2-3        música → canales 4-5
 *
 * Una pasada, un solo recorrido del motor, stems que cuadran muestra a muestra por
 * construcción. Después se parten en tres WAV estéreo.
 *
 * EL DIRECTO SE DEVUELVE AL TERMINAR. Construir el grafo offline reasigna los buses globales
 * (audioCtx, masterBus, channels…) al contexto offline — en la sonda del modo Radio eso deja
 * la app muda hasta recargar. Aquí no: como createAudioGraph toma su contexto del
 * AudioContextManager, basta volver a llamarlo con el creador original para reconstruir el
 * grafo sobre un AudioContext real. Verificado en navegador: tras exportar, el contexto vuelve
 * a estar "running" y una nota disparada suena. Si por lo que sea fallara, se avisa de que hay
 * que recargar (que es donde se estaba antes) y el informe lo dice en `directoRecuperado`.
 * Aun así se exige el transporte PARADO: reconstruir el grafo con el secuenciador en marcha
 * dejaría notas colgadas de un contexto que ya no existe.
 *
 * Uso desde consola (con el transporte PARADO):
 *     await exportarCancionOffline({ segundos: 60 })                    // solo máster
 *     await exportarCancionOffline({ segundos: 60, stems: true })       // máster + stems
 *     await exportarCancionOffline({ genero: 'techno', segundos: 30 })  // fijando género
 *     await exportarCancionOffline({ segundos: 60, restaurarDirecto: false })  // sin devolver el directo
 *     await exportarCancionOffline({ segundos: 60, soloPista: 'melody' })       // BOUNCE de una pista
 *
 * BOUNCE POR PISTA (`soloPista`). Silencia todas las demás con el MUTE real antes de
 * conducir el motor y las restaura al terminar (también si el render falla). Se usa el
 * mute y no el volumen porque los gobernadores reescriben volúmenes cada compás —
 * resucitarían los ceros—, mientras que el mute lo consulta track-step-trigger antes de
 * disparar, así que corta también las pistas melódicas, que no tienen nodo propio en
 * window.channels y por eso no se pueden pinchar por bus.
 */
(function () {
  'use strict';

  // Buses que se exportan como stem, en el orden en que ocupan los canales del render.
  // 'master' va el primero a propósito: si algo sale mal en los otros, el par 0-1 sigue
  // siendo la mezcla completa y el WAV principal se salva.
  const BUSES_STEM = [
    { clave: 'master', etiqueta: 'Master', global: 'masterOutputGain', respaldo: 'masterBus' },
    { clave: 'drums', etiqueta: 'Drums', global: 'drumsBus', respaldo: null },
    { clave: 'music', etiqueta: 'Instruments', global: 'musicBus', respaldo: null },
  ];

  // LA VOZ SECA (2026-11-13, banco de timbre): con `opciones.tomaDeVoz`, un stem más con la salida de cada voz ANTES del
  // canal, la reverb y el bus (trigger-one-shot conecta ahí su ganancia). Para saber qué parte del camino estropea un
  // instrumento: el violín de Iowa en crudo pasa por real ante el detector (+1,1) y por el bus de Ravero, por máquina (−7,5).
  const TOMA_DE_VOZ = { clave: 'voz', etiqueta: 'Voz seca', global: null, respaldo: null, nodo: () => window.state && window.state.__tomaDeVoz };

  function nodoDelBus(descriptor) {
    if (descriptor.nodo) return descriptor.nodo();
    const principal = window[descriptor.global];
    if (principal) return principal;
    return descriptor.respaldo ? window[descriptor.respaldo] : null;
  }

  /** Extrae un par de canales del render multicanal como AudioBuffer estéreo propio. */
  function extraerEstereo(bufferMulticanal, canalIzquierdo, contextoParaCrear) {
    const largo = bufferMulticanal.length;
    const salida = contextoParaCrear.createBuffer(2, largo, bufferMulticanal.sampleRate);
    for (let canal = 0; canal < 2; canal += 1) {
      const origen = canalIzquierdo + canal;
      if (origen < bufferMulticanal.numberOfChannels) {
        salida.copyToChannel(bufferMulticanal.getChannelData(origen), canal);
      }
    }
    return salida;
  }

  function medirBuffer(buffer) {
    let pico = 0;
    let sumaCuadrados = 0;
    let contadas = 0;
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
      const datos = buffer.getChannelData(canal);
      for (let i = 0; i < datos.length; i += 64) {
        const magnitud = Math.abs(datos[i]);
        if (magnitud > pico) pico = magnitud;
        sumaCuadrados += datos[i] * datos[i];
        contadas += 1;
      }
    }
    return {
      pico: Number(pico.toFixed(3)),
      rms: Number(Math.sqrt(sumaCuadrados / Math.max(1, contadas)).toFixed(4)),
      mudo: pico < 0.005,
    };
  }

  /** Envolvente de energía (media móvil del valor absoluto) para comparar dos señales sin
   *  que la fase mande: el máster está saturado y ecualizado, así que su forma de onda ya no
   *  se parece a la suma de los stems, pero su ENERGÍA sigue el mismo perfil temporal. */
  function envolvente(datos, ventana) {
    const salida = new Float32Array(Math.ceil(datos.length / ventana));
    for (let bloque = 0; bloque < salida.length; bloque += 1) {
      let suma = 0;
      const inicio = bloque * ventana;
      const fin = Math.min(datos.length, inicio + ventana);
      for (let i = inicio; i < fin; i += 1) suma += Math.abs(datos[i]);
      salida[bloque] = suma / Math.max(1, fin - inicio);
    }
    return salida;
  }

  function correlacion(a, b) {
    const n = Math.min(a.length, b.length);
    if (n < 8) return 0;
    let ma = 0; let mb = 0;
    for (let i = 0; i < n; i += 1) { ma += a[i]; mb += b[i]; }
    ma /= n; mb /= n;
    let num = 0; let va = 0; let vb = 0;
    for (let i = 0; i < n; i += 1) {
      const da = a[i] - ma; const db = b[i] - mb;
      num += da * db; va += da * da; vb += db * db;
    }
    return (va > 0 && vb > 0) ? num / Math.sqrt(va * vb) : 0;
  }

  /**
   * Desfase, en muestras, del máster respecto a los stems. La cadena de mastering (EQ,
   * saturación, brick-wall) retrasa la señal: medido, 27 ms en una prueba real. Los stems se
   * toman ANTES de esa cadena, así que en el DAW el máster entra tarde y al compararlo con
   * ellos suena doblado. Se MIDE en cada exportación en vez de fijar una constante, porque el
   * retardo depende de la compensación PDC activa y de la configuración del máster.
   * Devuelve 0 si la medición no es concluyente: más vale no tocar nada que desplazar mal.
   */
  function desfaseDelMaster(bufferMaster, bufferDrums, bufferMusic, sampleRate) {
    const VENTANA = 64;                                   // ~1,3 ms por bloque a 48 kHz
    const topeMuestras = Math.round(sampleRate * 0.12);    // nadie retrasa más de 120 ms
    const topeBloques = Math.round(topeMuestras / VENTANA);
    const m = envolvente(bufferMaster.getChannelData(0), VENTANA);
    const d = envolvente(bufferDrums.getChannelData(0), VENTANA);
    const u = envolvente(bufferMusic.getChannelData(0), VENTANA);
    const suma = new Float32Array(Math.min(d.length, u.length));
    for (let i = 0; i < suma.length; i += 1) suma[i] = d[i] + u[i];

    let mejorDesplazamiento = 0;
    let mejorCorrelacion = -2;
    for (let desplazamiento = 0; desplazamiento <= topeBloques; desplazamiento += 1) {
      // El máster solo puede ir IGUAL o MÁS TARDE que los stems (la cadena añade retardo,
      // no lo quita), así que no se buscan desplazamientos negativos.
      const trozoMaster = m.subarray(desplazamiento);
      const c = correlacion(trozoMaster, suma);
      if (c > mejorCorrelacion) { mejorCorrelacion = c; mejorDesplazamiento = desplazamiento; }
    }
    // Sin una correlación decente, la medida no significa nada (género sin percusión, tramo
    // casi mudo…): se deja el máster como está y se dice en el informe.
    if (mejorCorrelacion < 0.5) return { muestras: 0, correlacion: mejorCorrelacion, fiable: false };
    return { muestras: mejorDesplazamiento * VENTANA, correlacion: mejorCorrelacion, fiable: true };
  }

  /** Adelanta un buffer N muestras (recorta el arranque y rellena el final con silencio). */
  function adelantarBuffer(buffer, muestras, contexto) {
    if (muestras <= 0) return buffer;
    const salida = contexto.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
      const origen = buffer.getChannelData(canal);
      const destino = salida.getChannelData(canal);
      destino.set(origen.subarray(muestras), 0);
    }
    return salida;
  }

  function descargarBuffer(buffer, nombre) {
    if (typeof window.audioBufferToWav !== 'function') return null;
    const wav = window.audioBufferToWav(buffer);
    const blob = (wav instanceof Blob) ? wav : new Blob([wav], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    // El objeto URL se libera tarde a propósito: revocarlo en el acto cancela la descarga
    // en algunos navegadores.
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_e) { window.RedDeFallos?.anotar(_e, 'export: soltar la URL de la descarga'); } }, 60000);
    return { blob, url };
  }

  /**
   * RETARDO REAL DE LA CADENA DE MÁSTER, medido con un impulso.
   * ------------------------------------------------------------------------------
   * Los stems se toman en los buses (antes del mastering) y el máster después, así que el
   * máster llega tarde. Intentar deducir cuánto correlacionando la música con la suma de
   * stems NO funciona: en material saturado (metal, hardtechno) el máster deja de parecerse
   * a la suma y la medida se va — probado, y "corregir" empeoraba el desfase.
   *
   * Un impulso no tiene ese problema. Se manda un pico de una muestra por musicBus en un
   * render corto y se mira en qué instante aparece a la salida del máster: la diferencia ES
   * el retardo, sin depender del género ni del contenido. Es como se mide la latencia de una
   * cadena de efectos en cualquier DAW.
   *
   * Devuelve { muestras, ms, fiable }.
   */
  async function medirRetardoDeMaster(sampleRate) {
    const manager = window.AudioContextManager;
    if (!manager || typeof manager.createAudioContextInstance !== 'function') {
      return { muestras: 0, ms: 0, fiable: false, motivo: 'sin AudioContextManager' };
    }
    const DURACION = 1.0;                       // de sobra: ningún mastering retrasa 1 s
    const INSTANTE_IMPULSO = 0.2;               // deja margen para que la cadena se asiente
    const frames = Math.ceil(DURACION * sampleRate);
    const ctxMedida = new OfflineAudioContext(4, frames, sampleRate);
    if (typeof ctxMedida.createMediaStreamDestination !== 'function') {
      ctxMedida.createMediaStreamDestination = function () {
        const ficticio = ctxMedida.createGain();
        try { ficticio.stream = (typeof MediaStream === 'function') ? new MediaStream() : {}; }
        catch (_e) { ficticio.stream = {}; }
        return ficticio;
      };
    }
    const creadorPrevio = manager.createAudioContextInstance;
    manager.createAudioContextInstance = function () { return ctxMedida; };
    let ok = false;
    try {
      createAudioGraph();
      ok = (window.audioCtx === ctxMedida);
    } catch (_e) {
      ok = false;
    } finally {
      manager.createAudioContextInstance = creadorPrevio;
    }
    if (!ok) return { muestras: 0, ms: 0, fiable: false, motivo: 'no se pudo construir el grafo de medida' };

    const entrada = window.musicBus || window.instrumentBus;
    const salida = window.masterOutputGain || window.masterBus;
    if (!entrada || !salida) return { muestras: 0, ms: 0, fiable: false, motivo: 'faltan buses' };

    // Canales 0-1: máster. Canales 2-3: la referencia, tomada en el propio bus de entrada.
    const merger = ctxMedida.createChannelMerger(4);
    const sepMaster = ctxMedida.createChannelSplitter(2);
    const sepRef = ctxMedida.createChannelSplitter(2);
    salida.connect(sepMaster);
    sepMaster.connect(merger, 0, 0);
    sepMaster.connect(merger, 1, 1);
    entrada.connect(sepRef);
    sepRef.connect(merger, 0, 2);
    sepRef.connect(merger, 1, 3);
    merger.connect(ctxMedida.destination);

    // El impulso: una sola muestra a fondo de escala. Amplitud alta a propósito, para que
    // sobreviva al limitador y siga siendo el transitorio más claro de la señal.
    const bufferImpulso = ctxMedida.createBuffer(1, Math.max(2, Math.round(sampleRate * 0.01)), sampleRate);
    bufferImpulso.getChannelData(0)[0] = 1;
    const fuente = ctxMedida.createBufferSource();
    fuente.buffer = bufferImpulso;
    fuente.connect(entrada);
    fuente.start(INSTANTE_IMPULSO);

    let renderizado = null;
    try {
      renderizado = await ctxMedida.startRendering();
    } catch (e) {
      return { muestras: 0, ms: 0, fiable: false, motivo: 'render de medida falló: ' + (e && e.message) };
    }

    const primerPico = (datos, desde) => {
      let umbral = 0;
      for (let i = desde; i < datos.length; i += 1) umbral = Math.max(umbral, Math.abs(datos[i]));
      if (umbral < 1e-4) return -1;
      const limite = umbral * 0.35;   // el primer cruce claro, no el máximo absoluto
      for (let i = desde; i < datos.length; i += 1) if (Math.abs(datos[i]) >= limite) return i;
      return -1;
    };
    const desde = Math.max(0, Math.round((INSTANTE_IMPULSO - 0.02) * sampleRate));
    const enMaster = primerPico(renderizado.getChannelData(0), desde);
    const enReferencia = primerPico(renderizado.getChannelData(2), desde);
    if (enMaster < 0 || enReferencia < 0 || enMaster < enReferencia) {
      return { muestras: 0, ms: 0, fiable: false, motivo: 'el impulso no se detectó a ambos lados' };
    }
    const muestras = enMaster - enReferencia;
    // Un retardo de más de 250 ms no es una cadena de mastering, es una medida mal hecha.
    const fiable = muestras >= 0 && muestras < sampleRate * 0.25;
    return { muestras: fiable ? muestras : 0, ms: Number((muestras / sampleRate * 1000).toFixed(2)), fiable };
  }

  /**
   * Devuelve el grafo de audio al directo. Se llama al terminar Y en cada salida por error a
   * partir del momento en que algo ha podido reasignar los buses al contexto offline.
   * Sin esto, un fallo a mitad (el navegador se queda sin memoria en startRendering, por
   * ejemplo) dejaba la app MUDA y encima con un mensaje de error que no lo mencionaba: el
   * usuario veía "no se pudo exportar" y perdía el audio sin saber por qué.
   */
  async function devolverElDirecto(silencioso) {
    try {
      if (typeof createAudioGraph !== 'function') return false;
      createAudioGraph();
      if (typeof window.attachChannelControls === 'function') window.attachChannelControls();
      const vivo = Boolean(window.audioCtx && typeof window.audioCtx.resume === 'function'
        && typeof window.audioCtx.startRendering !== 'function');   // un offline no vale
      if (vivo && window.audioCtx.state === 'suspended') {
        try { await window.audioCtx.resume(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'offline-song-export.js · devolverElDirecto'); }
      }
      if (!vivo && !silencioso) {
        console.warn('[export-offline] El grafo quedó sobre un contexto offline: RECARGA LA PÁGINA.');
      }
      return vivo;
    } catch (e) {
      if (!silencioso) console.warn('[export-offline] no se pudo reconstruir el grafo en vivo:', e);
      return false;
    }
  }

  // QUÉ BANCOS SE PRECARGAN ANTES DE GRABAR.
  // LA LISTA CORTA NO BASTA (2026-09-22, informe del usuario en su móvil: "los cortes han ido al
  // cambiar a fusión"). Esta precarga miraba AUTO_COMPOSER_GENRE_BANKS, la misma lista parcial que
  // ya causó el agujero del directo: quien decide el instrumento de cada pista es
  // GENRE_TRACK_INSTRUMENTS, y `bancosQueNecesitaElGenero` une las dos. Medido: fusión necesita 20
  // bancos —el que más del catálogo, contra 5 de house o 7 de rock—, así que era justo el género
  // donde más samples quedaban por decodificar DESPUÉS del cambio.
  // opciones.bancos: quien ya sabe qué suena (tonos.html, tras componer) pide solo esos; en un
  // móvil con 4G, los que sobran de house eran ~30 s de descarga (2026-09-25).
  // + LOS DEL ALMA (2026-10-07, tanda de oído de la mezcla): con un segundo género, el export solo
  // precargaba los bancos del primario y el bucle offline es síncrono — la precarga tardía del alma
  // (oud, ney, darbuka, bendir…) nunca llegaba: la mano salía MUDA (sinPerc idéntico al control) y la
  // voz del alma caía a sinte. Lo mismo le pasaba a la radio. Aquí entran los bancos que necesita el
  // secundario, su segunda voz y su mano.
  function bancosDelAlmaParaElExport() {
    const secundario = String((window.state || {}).autoComposerSecondaryGenre || 'none').toLowerCase();
    const blend = Number((window.state || {}).autoComposerGenreBlend) || 0;
    if (!secundario || secundario === 'none' || blend <= 0) return [];
    const bancos = (typeof window.bancosQueNecesitaElGenero === 'function') ? window.bancosQueNecesitaElGenero(secundario).slice() : [];
    const segundaVoz = window.CapasDelAlma ? window.CapasDelAlma.instrumentoDeSegundaVoz(secundario) : null;
    if (segundaVoz) bancos.push(segundaVoz);
    const mano = (window.PercusionDelAlma && window.PercusionDelAlma.MANO_POR_GENERO || {})[secundario];
    for (const banco of ((mano && mano.bancos) || [])) bancos.push(banco);
    const reales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    return bancos.filter((banco) => banco && Object.prototype.hasOwnProperty.call(reales, banco));
  }
  function bancosAPrecargarParaElExport(opciones, generoEfectivo) {
    if (Array.isArray(opciones.bancos)) return opciones.bancos;
    const delPrimario = (typeof window.bancosQueNecesitaElGenero === 'function')
      ? window.bancosQueNecesitaElGenero(generoEfectivo)
      : ((window.AUTO_COMPOSER_GENRE_BANKS || {})[generoEfectivo] || []);
    return [...new Set([...delPrimario, ...bancosDelAlmaParaElExport()])];
  }

  // Bounce por pista o por grupo: mutea todo lo que no se pidió (apuntando el mute previo en
  // `muteosPrevios` para restaurarlo) y devuelve cuántas pistas silenció.
  function silenciarLoQueNoSePidio(estado, pistasSolas, muteosPrevios, soloEsGrupo) {
    const candidatas = new Set([
      ...(Array.isArray(window.TRACKS) ? window.TRACKS : []),
      ...Object.keys(estado.channels || {}),
      ...((window.arrangementState?.clips) || []).map((c) => String(c?.trackId || '')).filter(Boolean),
    ]);
    pistasSolas.forEach((pista) => candidatas.delete(pista));
    for (const pista of candidatas) {
      if (!muteosPrevios.has(pista)) muteosPrevios.set(pista, Boolean(estado.channels?.[pista]?.muted));
      try { window.setChannelMute(pista, true); } catch (_e) { window.RedDeFallos?.anotar(_e, 'offline-song-export.js · silenciarLoQueNoSePidio'); /* tolerar */ }
    }
    // UNA pista pedida: audible sí o sí (podría venir muteada del directo; quien la pide quiere
    // oírla). Un GRUPO no: sus pistas conservan el silencio que decidió el motor. Forzarlas a sonar
    // encendía capas que el género tiene apagadas — en house el grupo "acompañamiento" traía capas
    // que en la mezcla no suenan, y la unión de grupos difería de la mezcla (−20,6 dB de residuo
    // frente a −91 en flamenco, 2026-09-25). Quien pide un grupo lo DICE (`soloEsGrupo`): contar
    // pistas no basta, un grupo de una sola pista (el bajo de la anatomía) se forzaba a sonar.
    if (pistasSolas.length === 1 && !soloEsGrupo) {
      const pista = pistasSolas[0];
      if (!muteosPrevios.has(pista)) muteosPrevios.set(pista, Boolean(estado.channels?.[pista]?.muted));
      try { window.setChannelMute(pista, false); } catch (_e) { window.RedDeFallos?.anotar(_e, 'offline-song-export.js · silenciarLoQueNoSePidio'); /* tolerar */ }
    }
    return candidatas.size;
  }

  // EL ARCHIVO DE UN STEM: medirlo, bajarlo si recortaría y descargarlo (sacado de exportarCancionOffline el 2026-11-18,
  // sin cambiar una línea). Devuelve la ficha que va a la lista de archivos del informe.
  function archivoDelStem(stem, buffer, { opciones, conStems, marca }) {
    let medida = medirBuffer(buffer);
    // ANTI-RECORTE. Los stems se toman ANTES del máster, así que no han pasado por el
    // limitador: medido, el de instrumentos sale a pico 1,66 en rock. Un WAV de 16 bits
    // corta en 1,0, de modo que el archivo saldría distorsionado sin que nada avisara.
    // Se baja el stem justo lo necesario y se anota la ganancia aplicada: quien lo cargue
    // en el DAW puede deshacerla exactamente. Nunca se sube nada — un stem flojo es
    // decisión del arreglo, no un defecto que corregir aquí.
    let gananciaAplicada = 1;
    if (medida.pico > 1) {
      gananciaAplicada = 0.99 / medida.pico;
      for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
        const datos = buffer.getChannelData(canal);
        for (let i = 0; i < datos.length; i += 1) datos[i] *= gananciaAplicada;
      }
      medida = medirBuffer(buffer);
      console.warn(`[export-offline] "${stem.clave}" excedía 0 dBFS (pico ${(1 / gananciaAplicada * 0.99).toFixed(2)}); `
        + `bajado ${(20 * Math.log10(gananciaAplicada)).toFixed(1)} dB para que el WAV no recorte.`);
    }
    let descarga = null;
    if (opciones.download !== false) {
      // Sin stems solo sale el máster: añadirle el sufijo "-master" confunde (en un
      // bounce por pista el archivo ES la pista, no una mezcla).
      const nombreArchivoWav = conStems
        ? `ravero-${marca}-${stem.clave}.wav`
        : `ravero-${marca}.wav`;
      descarga = descargarBuffer(buffer, nombreArchivoWav);
    }
    const archivo = { clave: stem.clave, etiqueta: stem.etiqueta, buffer, ...medida,
      gananciaAplicadaDb: Number((20 * Math.log10(gananciaAplicada)).toFixed(2)),
      blob: descarga && descarga.blob };
    if (medida.mudo) console.warn(`[export-offline] el stem "${stem.clave}" salió MUDO`);
    return archivo;
  }

  async function exportarCancionOffline(opciones = {}) {
    const estado = window.state;
    const avisar = typeof opciones.onStatus === 'function' ? opciones.onStatus : null;
    const decir = async (texto) => {
      console.log('[export-offline]', texto);
      if (avisar) avisar(texto);
      await new Promise((r) => setTimeout(r, 0));   // ceder el hilo para que la UI respire
    };

    if (!estado) return { error: 'window.state no disponible — ¿app cargada?' };
    if (estado.playing) {
      return { error: 'Para el transporte antes de exportar: esto reconstruye el grafo de audio.' };
    }
    if (typeof createAudioGraph !== 'function' || typeof runSequencerStep !== 'function') {
      return { error: 'Falta createAudioGraph/runSequencerStep en el ámbito global.' };
    }
    if (typeof OfflineAudioContext !== 'function') {
      return { error: 'Este navegador no expone OfflineAudioContext.' };
    }

    const segundos = Math.max(5, Math.min(600, Number(opciones.segundos) || 60));
    const conStems = Boolean(opciones.stems);
    const sampleRate = Number(opciones.sampleRate) || Number(window.AUDIO_FORCE_SAMPLE_RATE) || 44100;
    const busesDelRender = opciones.tomaDeVoz ? BUSES_STEM.concat([TOMA_DE_VOZ]) : BUSES_STEM;
    const canales = conStems ? busesDelRender.length * 2 : 2;

    // INSTANTÁNEA DE MUTES DE TODO EL MEZCLADOR, haya aislamiento o no (2026-08-17).
    // Va lo PRIMERO, antes de tocar género o AutoComposer: los dos mutean por su cuenta
    // (fijar género apaga las capas que ese género no usa; encender el AutoComposer apaga
    // theremin/sawblade si no suenan). Tomada más tarde, guardaba ESE estado como "el
    // previo" y el usuario se quedaba con esas pistas mudas tras exportar. Lo cazó
    // scripts/validate/bounce-por-pista-suena.js.
    const muteosPrevios = new Map();
    for (const pista of Object.keys(estado.channels || {})) {
      muteosPrevios.set(pista, Boolean(estado.channels[pista]?.muted));
    }

    // ── 1) Género y bancos, como en la sonda: exportar en frío daría un primer tramo
    //       con instrumentos de reserva mientras cargan los samples de verdad.
    if (opciones.genero) {
      try { window.setAutoComposerGenre(opciones.genero, { apply: 'immediate' }); }
      catch (e) { console.warn('[export-offline] no se pudo fijar el género:', e); }
    }
    // Se recuerda el estado previo: setAutoComposerEnabled(true) ARRANCA el transporte,
    // y sin devolverlo a su sitio una SEGUNDA exportación se rechazaba a sí misma con
    // "para el transporte antes de exportar" (2026-08-17, encontrado al encadenar
    // bounces por pista). Se restaura en restaurarEstadoDeTransporte().
    const autoComposerPrevio = Boolean(estado.autoComposerEnabled);
    // `componer: false` (2026-09-16, Ravero Composer): renderizar el arrangement TAL CUAL está
    // —la canción que Motor.componer acaba de escribir— sin que el AutoDJ componga otra encima.
    // El bucle offline llama a runSequencerStep, que toca los clips con el AutoDJ apagado.
    const componerDurante = opciones.componer !== false;
    try { if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(componerDurante); }
    catch (_e) { window.RedDeFallos?.anotar(_e, 'offline-song-export.js · exportarCancionOffline'); }
    const restaurarEstadoDeTransporte = () => {
      if (Boolean(estado.autoComposerEnabled) !== autoComposerPrevio) {
        try { if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(autoComposerPrevio); }
        catch (_e) { window.RedDeFallos?.anotar(_e, 'offline-song-export.js · restaurarEstadoDeTransporte'); /* tolerar */ }
      }
      // El bucle offline no reproduce nada en directo: si el transporte quedó "tocando"
      // por el arranque de arriba, se devuelve a parado para no bloquear la próxima.
      if (estado.playing && typeof window.stop === 'function') {
        try { window.stop(); } catch (_e) { estado.playing = false; }
      }
    };
    const generoEfectivo = estado.autoComposerGenre || opciones.genero || 'mixed';
    const bancos = bancosAPrecargarParaElExport(opciones, generoEfectivo);
    if (bancos.length && typeof window.preloadInstrumentBanks === 'function') {
      await decir(`Precargando ${bancos.length} bancos de "${generoEfectivo}"…`);
      try { await window.preloadInstrumentBanks(bancos); }
      catch (e) { console.warn('[export-offline] precarga parcial:', e); }
    }
    // Los gongs de las caras de Asia 🏯 los dispara el secuenciador, no una pista: nadie más los espera.
    try { await window.AsiaIdioma?.asegurarParaExport?.(); } catch (e) { window.RedDeFallos?.avisar(e, 'export: gongs de Asia'); }
    // Los tambores de raíz tribal y su gente (coro-de-la-tribu.js), por lo mismo.
    try { await window.TamboresDeLaTribu?.coro?.asegurarParaExport?.(); } catch (e) { window.RedDeFallos?.avisar(e, 'export: tambores de la tribu'); }
    // La batería de samples también se espera (ver asegurarKitsParaExport en real-drum-samples.js): sin
    // esto el export tomaba la batería sintética de reserva si la segunda fase de carga no había llegado.
    if (typeof window.asegurarKitsParaExport === 'function') {
      await decir('Esperando a los kits de batería…');
      try { await window.asegurarKitsParaExport(generoEfectivo); } catch (e) { console.warn('[export-offline] kits de batería:', e); }
    }
    // La PANTALLA GRABADA del ampli de guitarra (pantalla-de-guitarra.js) carga aparte, y hasta que llega el ampli usa los
    // biquads de reserva: un export de rock lanzado nada más abrir la página sacaba la guitarra con otra pantalla. Lo
    // cazó el banco de timbre (scripts/timbre/, 11-12): la rítmica se movía 1,5 dB entre sesiones según quién ganaba.
    if (window.PantallaDeGuitarra && typeof window.PantallaDeGuitarra.estaLista === 'function' && !window.PantallaDeGuitarra.estaLista()) {
      window.PantallaDeGuitarra.cargar();
      for (let espera = 0; espera < 100 && !window.PantallaDeGuitarra.estaLista(); espera += 1) await new Promise((r) => setTimeout(r, 50));
    }
    // Las máquinas rítmicas de industrial (maquinas-ritmicas.js), por lo mismo: sin esperar, el render salía sin ellas.
    if (window.MaquinasRitmicas && typeof window.MaquinasRitmicas.precargarParaExport === 'function') {
      try { await window.MaquinasRitmicas.precargarParaExport(generoEfectivo); } catch (e) { console.warn('[export-offline] máquinas:', e); }
    }

    // ── 1b) Retardo de la cadena de máster, medido con impulso ANTES del render de verdad.
    // Va antes a propósito: la medida reconstruye el grafo, y hacerlo después estropearía el
    // que acabamos de usar para exportar.
    let retardoMedido = null;
    if (conStems) {
      await decir('Midiendo el retardo del máster con un impulso…');
      try { retardoMedido = await medirRetardoDeMaster(sampleRate); }
      catch (e) { console.warn('[export-offline] medida de retardo falló:', e); }
      if (retardoMedido && retardoMedido.fiable) {
        await decir(`Retardo del máster: ${retardoMedido.ms} ms.`);
      }
    }

    // ── 2) Grafo completo sobre el contexto offline ──
    await decir(`Construyendo grafo offline (${canales} canales, ${sampleRate} Hz)…`);
    const manager = window.AudioContextManager;
    if (!manager || typeof manager.createAudioContextInstance !== 'function') {
      await devolverElDirecto(true);
      return { error: 'AudioContextManager no disponible' };
    }
    const totalFrames = Math.max(1024, Math.ceil(segundos * sampleRate));
    const offlineCtx = new OfflineAudioContext(canales, totalFrames, sampleRate);
    // createAudioGraph llama a createMediaStreamDestination (modo coche/MediaSession) y
    // offline no lo tiene → sin este apaño el grafo entero aborta.
    if (typeof offlineCtx.createMediaStreamDestination !== 'function') {
      offlineCtx.createMediaStreamDestination = function () {
        const ficticio = offlineCtx.createGain();
        try { ficticio.stream = (typeof MediaStream === 'function') ? new MediaStream() : {}; }
        catch (_e) { ficticio.stream = {}; }
        return ficticio;
      };
    }
    const creadorPrevio = manager.createAudioContextInstance;
    manager.createAudioContextInstance = function () { return offlineCtx; };
    let grafoOk = false;
    let errorGrafo = null;
    // `antesDelGrafo` (Ravero Composer, determinismo): crear el grafo consume azar (buffers de
    // ruido, capas de atmósfera) y hasta aquí llegan temporizadores vivos que han tirado un
    // número variable de dados. Quien quiera renders byte a byte iguales siembra AQUÍ.
    if (typeof opciones.antesDelGrafo === 'function') {
      try { opciones.antesDelGrafo(); } catch (e) { console.warn('[export-offline] antesDelGrafo:', e); }
    }
    try {
      createAudioGraph();
      grafoOk = (window.audioCtx === offlineCtx);
    } catch (e) {
      errorGrafo = e;
    } finally {
      manager.createAudioContextInstance = creadorPrevio;
    }
    if (!grafoOk) {
      await devolverElDirecto(true);
      return { error: 'grafo offline: ' + (errorGrafo ? (errorGrafo.message || String(errorGrafo)) : 'audioCtx no quedó en el offline') };
    }
    // LA CUERDA FÍSICA NO SONABA NUNCA EN EL EXPORT (2026-09-24, sonda en country con pedal steel:
    // voces 0, sinModulo 109). Su worklet se registra con addModule POR CONTEXTO y es asíncrono;
    // el export programa todas las notas en cuanto hay grafo, antes de que el módulo termine, y
    // cada voz caía a la reserva sustractiva. Afectaba a todo preset cuerda-* (oud, sitar, koto,
    // clave, nylon, pedal steel) en cada WAV. Se espera aquí, antes de componer.
    if (window.CuerdaFisica && typeof window.CuerdaFisica.asegurarModulo === 'function') {
      try { await window.CuerdaFisica.asegurarModulo(offlineCtx); } catch (e) { window.RedDeFallos?.avisar(e, 'export: módulo de cuerda'); }
    }

    // ── 3) Enrutado multicanal para los stems ──
    // Cada bus se parte en L/R y se vuelve a juntar en su par del merger. Sin el splitter,
    // conectar un bus estéreo a una entrada del merger lo colapsaría a mono.
    const stemsPresentes = [];
    if (opciones.tomaDeVoz && window.state) window.state.__tomaDeVoz = offlineCtx.createGain();
    if (conStems) {
      const merger = offlineCtx.createChannelMerger(canales);
      busesDelRender.forEach((descriptor, indice) => {
        const nodo = nodoDelBus(descriptor);
        if (!nodo) {
          console.warn(`[export-offline] sin bus "${descriptor.global}" — ese stem saldrá vacío`);
          return;
        }
        const separador = offlineCtx.createChannelSplitter(2);
        try {
          nodo.connect(separador);
          separador.connect(merger, 0, indice * 2);
          separador.connect(merger, 1, indice * 2 + 1);
          stemsPresentes.push({ ...descriptor, canalIzquierdo: indice * 2 });
        } catch (e) {
          console.warn(`[export-offline] no se pudo enrutar ${descriptor.clave}:`, e);
        }
      });
      merger.connect(offlineCtx.destination);
      // El máster ya va por el par 0-1 del merger; el monitor directo también acaba en `destination`, en esos mismos canales, y
      // lo sumaba otra vez: +6 dB, pico 1,63 donde la mezcla de verdad da 0,82 (2026-12-27, medido con y sin stems).
      if (window.directMonitorGain && window.directMonitorGain.context === offlineCtx) window.directMonitorGain.gain.value = 0;
    } else {
      stemsPresentes.push({ ...BUSES_STEM[0], canalIzquierdo: 0 });
    }

    // ── 3b) MODO "SOLO UNA PISTA" (bounce por pista, 2026-08-17) ──────────────────
    // El bounce por pista no puede hacerse pinchando un nodo: las pistas melódicas NO
    // tienen AudioParam propio en window.channels (solo kick/snare/hihat/bass/clap), así
    // que no hay dónde derivar su señal. La vía que sí vale es silenciar TODO lo demás en
    // la fuente y quedarse con el máster: el motor ya corre entero aquí.
    //   Se usa el MUTE, no el volumen: los gobernadores reescriben volúmenes cada compás
    // (y resucitarían los ceros), pero nadie toca el mute — y track-step-trigger lo
    // consulta antes de disparar, así que corta también las melódicas.
    // Varias pistas a la vez separadas por comas ('kick,snare,hihat'): el GRUPO que se oye junto
    // (la batería, la armonía…). Lo usa la app de educación para separar una canción por familias
    // (scripts/build/render-anatomia.js, 2026-09-25). Una sola pista sigue funcionando igual.
    const pistaSola = String(opciones.soloPista || '').trim();
    const pistasSolas = pistaSola ? pistaSola.split(',').map((pista) => pista.trim()).filter(Boolean) : [];
    if (pistasSolas.length) {
      const silenciadas = silenciarLoQueNoSePidio(estado, pistasSolas, muteosPrevios, Boolean(opciones.soloEsGrupo));
      await decir(`Aislando "${pistasSolas.join(', ')}" (${silenciadas} pistas silenciadas)…`);
    }
    // El theremin es la ÚNICA capa que se DESMUTEA sola (expressive-layers lo enciende
    // cuando decide activarlo), así que con solo mutear se colaría en el bounce de otra
    // pista. Se apaga su gate durante el aislamiento y se restaura después.
    const thereminPrevio = estado.autoComposerThereminEnabled;
    const sawbladePrevio = estado.autoComposerSawbladeEnabled;
    if (pistasSolas.length && !pistasSolas.includes('theremin')) estado.autoComposerThereminEnabled = false;
    if (pistasSolas.length && !pistasSolas.includes('sawblade')) estado.autoComposerSawbladeEnabled = false;
    // LA PERCUSIÓN ELECTRÓNICA TAMPOCO ES UNA PISTA (2026-10-13): shaker, rim, conga y pandereta
    // (electronic-percussion.js) se disparan paso a paso sin mirar ningún mute, así que se colaban en el
    // bounce de cualquier pista. Medido en house: `--solo=bass` y `--solo=bass_synth` daban el MISMO
    // espectro, 68 % por encima de 4 kHz (el shaker) y la conga en 150-300 Hz. Se apaga mientras dura el
    // aislamiento, salvo que se pida con el nombre 'perc-electronica'.
    const percusionElectronicaPrevia = window.ELECTRONIC_PERC;
    if (pistasSolas.length && !pistasSolas.includes('perc-electronica')) window.ELECTRONIC_PERC = false;
    const restaurarMuteos = () => {
      for (const [pista, muteada] of muteosPrevios) {
        try { window.setChannelMute(pista, muteada); } catch (_e) { window.RedDeFallos?.anotar(_e, 'offline-song-export.js · restaurarMuteos'); /* tolerar */ }
      }
      // Pistas que NO existían al empezar y que el motor muteó durante el render: se
      // dejan sin mutear, que es como habría llegado el usuario a ellas.
      for (const pista of Object.keys(estado.channels || {})) {
        if (!muteosPrevios.has(pista) && estado.channels[pista]?.muted) {
          try { window.setChannelMute(pista, false); } catch (_e) { window.RedDeFallos?.anotar(_e, 'offline-song-export.js · restaurarMuteos'); /* tolerar */ }
        }
      }
      muteosPrevios.clear();
      if (pistaSola) {
        estado.autoComposerThereminEnabled = thereminPrevio;
        estado.autoComposerSawbladeEnabled = sawbladePrevio;
        window.ELECTRONIC_PERC = percusionElectronicaPrevia;
      }
    };

    // ── 4) Conducir el motor paso a paso contra el reloj del offline ──
    const stepDur = (typeof stepDuration === 'function' && Number(stepDuration()) > 0)
      ? stepDuration()
      : (60 / (Number(estado.bpm) || 120) / 4);
    estado.step = 0;
    estado.playbackStepCounter = 0;
    estado.nextNoteTime = 0;
    const pasosPorCompas = (typeof STEPS !== 'undefined') ? STEPS : 16;
    const pasosTotales = Math.max(1, Math.floor(segundos / stepDur));
    await decir(`Componiendo ${pasosTotales} pasos de "${generoEfectivo}"…`);
    // Gancho síncrono justo antes de componer: el bucle de pasos no cede el hilo, así que lo
    // que se haga aquí (resembrar el azar, scripts/oido/renderizar.js) no lo pisa ningún timer
    // del directo. Sin él, dos exports iguales con la misma semilla daban otra tonalidad.
    if (typeof opciones.antesDeComponer === 'function') {
      try { opciones.antesDeComponer(); } catch (e) { console.warn('[export-offline] antesDeComponer:', e); }
    }
    // EL BALANCE DE LA CANCIÓN LO HACE EL EXPORT, NO LO HEREDA DEL DIRECTO (2026-09-24, paridad con el
    // motor de Node). El ajuste inicial de balance (BALANCE_SNAP en run-bar: los faders al perfil del
    // género al entrar en él) solo corre al CERRAR un ciclo, y en un export corto no llega a cerrarse: el
    // export salía con los faders que hubiera dejado el directo — con el snap hecho si la app llevaba un
    // rato abierta, con la siembra genérica si se exportaba nada más abrir (y siempre en Node, que no
    // tiene directo). Aquí se hace al empezar a componer, con la canción y la cara ya fijadas. Es un
    // salto de frontera de canción, así que el limitador de pendiente se aparta para esta escritura.
    const fadersGrabados = Array.isArray(opciones.fadersPorCompas);
    if (!fadersGrabados && typeof window.applyAutoComposerVolumeBalance === 'function') {
      const recetaDelExport = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
      const pendientePrevia = window.FADER_SLEW;
      try {
        window.FADER_SLEW = false;
        window.applyAutoComposerVolumeBalance(generoEfectivo, false);
        estado.__balanceSnappedGenre = String(generoEfectivo).toLowerCase() + '|' + String((recetaDelExport && recetaDelExport.name) || '');
      } catch (e) { window.RedDeFallos?.avisar(e, 'export: balance inicial'); }
      finally { window.FADER_SLEW = pendientePrevia; }
    }
    let pasosConError = 0;
    // Cuánto cuesta COMPONER, aparte de lo que cuesta RENDERIZAR. Son dos trabajos muy
    // distintos —este bucle es JS del motor en el hilo principal; startRendering es el
    // grafo de audio— y sin separarlos no se sabe a cuál atacar cuando el export va lento.
    const relojComponer = performance.now();
    // `fadersPorCompas` (Ravero Composer): con el AutoDJ apagado nadie mueve los faders; se
    // reponen los grabados por Motor.componer al entrar en cada compás (userTouched salta el slew).
    const fadersPorCompas = Array.isArray(opciones.fadersPorCompas) ? opciones.fadersPorCompas : null;
    let msComponer = 0;
    // EL AZAR DE LA CANCIÓN ES SOLO PARA COMPONER (2026-11-10). Entre trozo y trozo el hilo queda
    // libre y el dibujo del escenario (escenario-visual.js, por requestAnimationFrame) y algún
    // temporizador gastan Math.random en cantidades que dependen del reloj: con la semilla fija
    // del oído artificial, dos renders iguales daban otra canción (−17 dB entre ellos). Mientras el
    // export espera, Math.random es un generador desechable; al componer vuelve el de la canción.
    const azarDeLaCancion = Math.random;
    let semillaDesechable = 0x9E3779B9;
    const azarDesechable = function () {
      semillaDesechable = (semillaDesechable + 0x6D2B79F5) >>> 0;
      let mezcla = Math.imul(semillaDesechable ^ (semillaDesechable >>> 15), semillaDesechable | 1);
      mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
      return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
    };
    const componerPasos = (desde, hasta) => {
      const reloj = performance.now();
      Math.random = azarDeLaCancion;
      for (let paso = desde; paso < hasta; paso += 1) {
        if (fadersPorCompas && paso % pasosPorCompas === 0 && typeof window.setChannelVolume === 'function') {
          const foto = fadersPorCompas[Math.min(fadersPorCompas.length - 1, Math.floor(paso / pasosPorCompas))];
          window.Motor?.reponerCompas(foto);
        }
        try {
          runSequencerStep(paso % pasosPorCompas, paso * stepDur);
        } catch (e) {
          pasosConError += 1;
          if (pasosConError <= 3) console.warn(`[export-offline] paso ${paso}:`, e);
        }
      }
      Math.random = azarDesechable;
      msComponer += performance.now() - reloj;
    };
    // COMPONER POR TROZOS, UN TROZO POR DELANTE DEL RENDER (2026-11-10). Componer la canción entera
    // antes de startRendering dejaba vivos desde el primer bloque los ~20 nodos de CADA nota de la
    // canción, y el grafo los procesa todos en cada bloque de 128 muestras aunque aún no suenen: el
    // coste crecía con el cuadrado de la duración (medido: 20 s a 0,76× del tiempo real, 90 s a
    // 0,22×). Con suspend() en cada frontera de trozo se compone el siguiente justo entonces, como
    // hace el directo, y solo viven las notas cercanas. El orden de los pasos (y el azar que gastan)
    // es el mismo y las notas salen idénticas (sonda 11-10: mismas 109 notas, mismo hash). LO QUE QUEDA:
    // dos renders por trozos con la misma semilla coinciden en notas y nivel (±0,1 dB) pero la onda
    // se descorrelaciona a partir del segundo 8 (−17 dB entre ellos; de golpe, −38 dB): algún
    // temporizador de pared toca un parámetro continuo entre trozos. Para un A/B muestra a muestra,
    // opciones.porTrozos = false (`--de-golpe` en scripts/oido/renderizar.js).
    const COMPASES_POR_TROZO = 2;
    const pasosPorTrozo = COMPASES_POR_TROZO * pasosPorCompas;
    const porTrozos = opciones.porTrozos !== false && typeof offlineCtx.suspend === 'function' && pasosTotales > 2 * pasosPorTrozo;
    // `tocar` (2026-11-11, banco de timbre scripts/timbre/): en vez de componer, quien llama toca SUS notas sobre el
    // grafo offline ya montado (la misma cadena por género, el mismo camino de la nota) y se renderiza solo eso. Es lo
    // que permite probar un instrumento en segundos con una frase fija, sin canción ni AutoDJ.
    if (typeof opciones.tocar === 'function') {
      try { await opciones.tocar({ contexto: offlineCtx, segundos, sampleRate }); }
      catch (e) { window.RedDeFallos?.avisar(e, 'export: tocar'); }
    } else if (!porTrozos) {
      componerPasos(0, pasosTotales);
    } else {
      // Los dos primeros trozos antes de arrancar; en la frontera del trozo k se compone el k+2.
      componerPasos(0, Math.min(pasosTotales, 2 * pasosPorTrozo));
      for (let trozo = 1; (trozo + 1) * pasosPorTrozo < pasosTotales; trozo += 1) {
        const segundoDeLaFrontera = trozo * pasosPorTrozo * stepDur;
        const desde = (trozo + 1) * pasosPorTrozo;
        const hasta = Math.min(pasosTotales, desde + pasosPorTrozo);
        offlineCtx.suspend(segundoDeLaFrontera).then(() => {
          componerPasos(desde, hasta);
          return offlineCtx.resume();
        }).catch((e) => { window.RedDeFallos?.avisar(e, 'export: componer por trozos'); try { offlineCtx.resume(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'export: reanudar tras fallar un trozo'); } });
      }
    }

    // ── 5) Render ──
    await decir('Renderizando…');
    const relojRender = performance.now();
    let renderizado = null;
    try {
      renderizado = await offlineCtx.startRendering();
    } catch (e) {
      Math.random = azarDeLaCancion;
      restaurarEstadoDeTransporte();
      restaurarMuteos();
      await devolverElDirecto(true);
      return { error: 'startRendering falló: ' + (e && e.message) };
    }
    Math.random = azarDeLaCancion;
    const msRender = performance.now() - relojRender;
    const velocidad = (segundos * 1000) / Math.max(1, msRender);

    // ── 6) Partir en stems y descargar ──
    const contextoParaBuffers = renderizado;   // el propio buffer sabe crear hermanos vía ctx
    const archivos = [];
    // `nombreArchivo` permite que quien llama mande el nombre (el bounce por pista lo usa
    // para que el WAV se llame por la pista y no por el género). Se sanea: va a un
    // atributo download.
    const marca = opciones.nombreArchivo
      ? String(opciones.nombreArchivo).replace(/[^\w.-]+/g, '-').slice(0, 60)
      : `${generoEfectivo}-${segundos}s`;

    // Se extraen todos primero: alinear el máster necesita ver los otros dos.
    const crudos = new Map();
    for (const stem of stemsPresentes) {
      crudos.set(stem.clave, conStems ? extraerEstereo(renderizado, stem.canalIzquierdo, offlineCtx) : renderizado);
    }
    // ALINEACIÓN DEL MÁSTER. Los stems salen antes de la cadena de mastering y el máster
    // después, así que el máster llega tarde (medido: 27 ms). Entre ellos los stems cuadran
    // por construcción —misma pasada, mismo reloj—, pero el máster no, y en el DAW eso se oye
    // como eco al compararlos. Se mide el retardo real de esta exportación y se compensa.
    let alineacion = null;
    if (conStems && crudos.has('master') && crudos.has('drums') && crudos.has('music')) {
      // Preferimos SIEMPRE el retardo medido con impulso (independiente del material). La
      // estimación por correlación queda de reserva para cuando la medida no salga.
      alineacion = retardoMedido && retardoMedido.fiable
        ? { muestras: retardoMedido.muestras, correlacion: 1, fiable: true, metodo: 'impulso' }
        : { ...desfaseDelMaster(crudos.get('master'), crudos.get('drums'), crudos.get('music'), sampleRate), metodo: 'correlación' };
      // NO se aplica por defecto, y la razón es empírica: la correlación entre el máster y la
      // suma de stems depende del material. En un minimal limpio mide bien (27 ms, correlación
      // 0,8), pero en hardtechno —donde la saturación del máster reescribe la forma de onda— la
      // medida se va y "corregir" dejó el residual PEOR que sin tocar (39 ms). Medir el retardo
      // de verdad pide un impulso por la cadena, no música. Así que se informa el valor y se
      // deja la decisión: exportarCancionOffline({ alinearMaster: true }) lo aplica.
      // Con el impulso la corrección es de fiar, así que se aplica por defecto; con la
      // estimación por correlación NO, porque probado empeoraba en géneros saturados.
      const aplicar = alineacion.metodo === 'impulso' ? (opciones.alinearMaster !== false) : Boolean(opciones.alinearMaster);
      if (aplicar && alineacion.fiable && alineacion.muestras > 0) {
        crudos.set('master', adelantarBuffer(crudos.get('master'), alineacion.muestras, offlineCtx));
        await decir(`Máster adelantado ${(alineacion.muestras / sampleRate * 1000).toFixed(1)} ms `
          + `para que cuadre con los stems (medido por ${alineacion.metodo}).`);
      } else if (alineacion.fiable && alineacion.muestras > 0) {
        console.warn(`[export-offline] el máster va ~${(alineacion.muestras / sampleRate * 1000).toFixed(1)} ms `
          + `por detrás de los stems (su cadena de mastering lo retrasa). Los stems SÍ cuadran entre sí. `
          + `Si los mezclas con el máster en el DAW, adelántalo esa cantidad.`);
      } else {
        console.warn('[export-offline] no se pudo medir el desfase del máster con confianza '
          + `(correlación ${alineacion.correlacion.toFixed(2)}): compáralo a oído si vas a mezclarlo con los stems.`);
      }
    }

    for (const stem of stemsPresentes) archivos.push(archivoDelStem(stem, crudos.get(stem.clave), { opciones, conStems, marca }));

    const informe = {
      genero: generoEfectivo,
      segundos,
      frecuenciaMuestreo: sampleRate,
      stems: conStems,
      pasosTotales,
      pasosConError,
      msRender: Math.round(msRender),
      msComponer: Math.round(msComponer),
      pasosCompuestos: pasosTotales,
      velocidadVsTiempoReal: Number(velocidad.toFixed(2)),
      // Retardo MEDIDO del máster respecto a los stems (informativo salvo que se pida
      // alinearMaster). Los stems entre sí no necesitan corrección: misma pasada, mismo reloj.
      desfaseMasterMs: alineacion && alineacion.fiable
        ? Number((alineacion.muestras / sampleRate * 1000).toFixed(1)) : null,
      desfaseMasterAplicado: Boolean(alineacion && alineacion.fiable && alineacion.muestras > 0
        && (alineacion.metodo === 'impulso' ? opciones.alinearMaster !== false : opciones.alinearMaster)),
      metodoDesfase: alineacion ? alineacion.metodo : null,
      directoRecuperado: false,   // lo rellena el paso 7, más abajo
      // El informe es texto (los buffers se sueltan) salvo que el llamador pida conservarlos:
      // la CLI del motor (scripts/motor/componer.js) los saca de la página archivo a archivo y
      // se hace responsable de la memoria (~110 MB por minuto a 48 kHz con stems).
      archivos: archivos.map((a) => ({ clave: a.clave, pico: a.pico, rms: a.rms, mudo: a.mudo, ajusteDb: a.gananciaAplicadaDb, ...(opciones.conservarBuffers ? { buffer: a.buffer } : {}) })),
    };
    console.log(`[export-offline] ${informe.velocidadVsTiempoReal}× tiempo real · ${archivos.length} archivo(s)`
      + ` · componer ${Math.round(msComponer)} ms + renderizar ${Math.round(msRender)} ms`);
    if (typeof console.table === 'function') console.table(informe.archivos);
    // ── 7) DEVOLVER EL DIRECTO. Construir el grafo offline reasigna audioCtx, los buses y los
    // canales al contexto offline, así que al terminar la app se queda muda hasta recargar —
    // la pega más molesta de exportar. Como createAudioGraph coge su contexto de
    // AudioContextManager (ya restaurado arriba), volver a llamarlo reconstruye el grafo sobre
    // un AudioContext REAL. Se hace con red: si algo falla, se dice que hay que recargar, que
    // es exactamente donde estábamos antes de intentarlo.
    // Los mutes del aislamiento se deshacen SIEMPRE antes de devolver el directo:
    // si no, el usuario volvería a un mezclador con todo muteado menos una pista.
    // ORDEN IMPORTANTE (2026-08-17, lo cazó el guardián del bounce): primero el
    // transporte y luego los mutes. Apagar el AutoComposer mutea theremin/sawblade por su
    // cuenta, así que restaurar los mutes ANTES dejaba esos dos silenciados en el directo.
    restaurarEstadoDeTransporte();
    restaurarMuteos();
    let directoRecuperado = false;
    if (opciones.restaurarDirecto !== false) {
      await decir('Devolviendo el audio al directo…');
      directoRecuperado = await devolverElDirecto(false);
    }
    if (!directoRecuperado) {
      console.warn('[export-offline] El grafo de audio quedó sobre el contexto offline: RECARGA LA PÁGINA para volver a tocar en directo.');
    }
    informe.directoRecuperado = directoRecuperado;
    // Solo el INFORME (2026-08-17): esto guardaba además el AudioBuffer renderizado
    // entero y el contexto, que nadie leía nunca — una canción de 5 min en estéreo a
    // 48 kHz son ~110 MB retenidos hasta recargar la página. El informe es texto.
    window.__ultimaExportacionOffline = { informe };
    return informe;
  }

  // EL PLANIFICADOR EN VIVO COMPONÍA UNA SEGUNDA CANCIÓN DENTRO DEL RENDER (2026-09-10, medido
  // con traza de pila). setAutoComposerEnabled(true) arranca el transporte, y mientras se espera
  // a startRendering() el scheduler del directo sigue disparando runSequencerStep — con
  // window.audioCtx ya apuntando al contexto OFFLINE, cuyo currentTime avanza con el render. En
  // 30 s de synthwave: 217 pasos del bucle del export + 217 del scheduler (scheduler.js:115,
  // esOffline=true). Cada exportación llevaba dos composiciones superpuestas y el estado de la
  // canción avanzaba al doble. Mientras exporta, el directo no dispara pasos: ver la guarda en
  // scheduler.js y handle-transport-tick.js. La bandera se baja en CUALQUIER salida.
  window.exportarCancionOffline = async function exportarCancionOfflineAislado(opciones = {}) {
    window.__exportOfflineEnCurso = true;
    try {
      return await exportarCancionOffline(opciones);
    } finally {
      window.__exportOfflineEnCurso = false;
      if (window.state) window.state.__tomaDeVoz = null;
    }
  };
  window.medirRetardoDeMaster = medirRetardoDeMaster;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[export-offline] cargado');
}());
