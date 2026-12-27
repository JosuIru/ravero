/**
 * TOCAR ENCIMA · EL BALANCEO DEL TEMA Y EL HUECO PARA SU VOZ (2026-10-28)
 * ============================================================================
 * El usuario: «¿podemos hacer que tocar encima se adapte mejor a lo que suena en la otra pestaña?» — y, preguntado, que
 * lo que no encaja es el groove (el swing), que la banda pisa la melodía del tema y que se descuadra. Tempo, tono,
 * acordes y secciones ya se seguían; esto añade dos cosas que se oyen aunque todo eso esté bien:
 *
 *   · EL BALANCEO. La banda tocaba con el swing y la plantilla de groove de SU género: un hiphop con su semicorchea
 *     arrastrada encima de un house recto, o una banda recta encima de un shuffle de blues, son dos relojes a la vez —
 *     los charles de los dos caen a 20-60 ms el uno del otro en cada contratiempo. Cada medida del encaje pliega los
 *     golpes del tema sobre una negra (OidoDelTema.perfilDelPulsoDe), el perfil se ACUMULA (una medida sola de 8 s es
 *     ruidosa: en el mismo shuffle un trozo daba tresillo y otro recto) y, con tres medidas, dónde caen sus semicorcheas
 *     pasa a ser dónde caen las de la banda (get-step-timing.js lee `pasos()`). Medido en Node sobre las referencias
 *     (ventanas de 8 s cada 2 s, como aquí): un Texas shuffle, dos jazz y un pop en tresillo convergen a
 *     corchea 0,66-0,68; un house de Chicago, un UK garage, un techno berlinés y un pop recto se quedan en 0,48-0,52; el hip-hop de muestras da
 *     la semicorchea arrastrada (+0,27). Una grabación del mando está entera: se mide de una vez al lanzarla.
 *   · EL HUECO. «Lo que falta» ya callaba la voz principal de la banda, pero pads, acordes, arpegios y teclados seguían en
 *     la misma octava que la voz del tema. Ahora se mide DÓNDE canta (OidoDelTema.registroDe: la nota que destaca con sus
 *     armónicos, percentiles 20-50-80) y se ahonda una campana en el bus de música de la banda en esa franja —lo que hace
 *     un técnico de mezcla para que se entienda la voz—: hasta −4,5 dB, ancha (de la nota grave del tema a la octava de
 *     la aguda), entrando en un segundo. Sin melodía clara (un techno sin voz, un colchón) no se toca nada. El nodo es
 *     window.musicHuecoDelTemaNode (create-audio-graph.js, neutro de fábrica); al soltar vuelve a 0 dB.
 *
 *   · EL HUECO RESPIRA (mismo día, «¿se podría mejorar más?»). Fijo, el hueco quitaba −4,5 dB a la banda también en los
 *     compases sin voz. Ahora, en una pestaña, cada cuarto de segundo se mira si el tema CANTA AHORA (OidoDelTema.
 *     melodiaAhora: una FFT, ~1 ms) y en su franja: se abre en ~0,2 s cuando entra la voz y se cierra en ~1 s cuando calla
 *     (como un técnico que baja la banda bajo la voz). Una grabación no se escucha en vivo: su hueco se queda fijo.
 *   · LAS OCTAVAS FUERA DE LA VOZ. El hueco baja la banda en la franja; esto la SACA de ella: un clip melódico de la banda
 *     (ni batería ni bajo) cuyas notas caen sobre todo dentro de donde canta el tema suena una octava abajo —o arriba si
 *     abajo se metería en el bajo— entero, por clip y no por nota (el contorno no se parte; la misma lección que el
 *     «regalo de octava» de track-step-trigger.js, que es quien lo pregunta: octavaFueraDeLaVoz).
 *
 * Cuelga de TocarEncima (tocar-encima.js, que carga antes): TocarEncima.groove = { medir, medirGrabacion, pasos,
 * octavaFueraDeLaVoz, soltar, estado, describir }.
 */
(function () {
  'use strict';

  const PESO_DE_CADA_PERFIL = 0.2;      // memoria de ~5 medidas (~10 s con medidas cada 2 s)
  const MEDIDAS_PARA_IMPONER = 3;
  // Los desvíos se acotan a lo que es un balanceo (del adelantado leve al más allá del tresillo): una lectura absurda
  // no puede llevar las semicorcheas de la banda al pulso siguiente.
  const DESVIO_MINIMO_PASOS = -0.3;
  const DESVIO_MAXIMO_PASOS = [0, 0.6, 0.8, 0.6];

  const HUECO_DB = 4.5;
  const PRESENCIA_MINIMA_DE_LA_VOZ = 0.35;   // fracción de ventanas con melodía clara (medido: techno sin voz ≤ 0,25; voces 0,45-0,95)
  const PESO_DE_CADA_REGISTRO = 0.3;
  const SEGUNDOS_DE_TRANSICION = 1;
  const OCTAVAS_MINIMAS_DEL_HUECO = 1.2;
  const OCTAVAS_MAXIMAS_DEL_HUECO = 3;
  const CADA_CUANTO_RESPIRA_MS = 250;
  const SUBIDA_DEL_HUECO = 0.6;    // por cuarto de segundo: abre en ~0,2 s
  const BAJADA_DEL_HUECO = 0.22;   // cierra en ~1 s: una respiración entre frases no lo abre y lo cierra a golpes
  const MARGEN_DE_LA_FRANJA = 3;   // semitonos alrededor de grave-aguda: la voz de ahora tiene que caer en la franja medida
  // Octavas: el clip se mueve si al menos esta fracción de sus notas cae en la franja de la voz (con su margen).
  const PROPORCION_PARA_MOVER_EL_CLIP = 0.5;
  const SUELO_DEL_CLIP_MOVIDO = 45;   // La2: por debajo empieza el bajo
  const TECHO_DEL_CLIP_MOVIDO = 96;
  const PISTA_QUE_NO_SE_MUEVE = /(bass|sub|808|kick|bd|drum|snare|sd|clap|rim|hat|perc|ride|crash|cymbal|tom|shaker|conga|bongo|cajon|tabla)/;

  let perfil = null;          // perfil del pulso acumulado (Float64Array de 48)
  let medidas = 0;
  let pasosImpuestos = null;  // [0, d1, d2, d3] en semicorcheas, o null: la banda con su propio balanceo
  let lectura = null;         // la última lectura del perfil (para el estado)
  let registro = null;        // { grave, central, aguda, presencia } acumulado (notas MIDI)
  let hueco = null;           // { hz, octavas, db } puesto ahora (db = el más hondo; respira entre 0 y él)
  let respiracion = null;     // { vigilante, abierto 0-1 } mientras se escucha una pestaña
  let versionDelRegistro = 0; // para la caché de octavas por clip
  const octavasPorClip = new WeakMap();   // notas del clip → { version, semitonos }

  const hercios = (nota) => 440 * Math.pow(2, (nota - 69) / 12);

  /** El nodo del hueco del grafo EN VIVO (un render offline reconstruye el grafo sobre otro contexto y pisa el global). */
  function nodoDelHueco() {
    const nodo = window.musicHuecoDelTemaNode;
    return nodo && window.audioCtx && nodo.context === window.audioCtx ? nodo : null;
  }

  function leerElPerfil() {
    const oido = window.OidoDelTema;
    lectura = oido && typeof oido.microtiempoDelPerfil === 'function' ? oido.microtiempoDelPerfil(perfil) : null;
    if (!lectura || medidas < MEDIDAS_PARA_IMPONER) return;
    pasosImpuestos = lectura.pasos.map((desvio, semicorchea) => Math.max(DESVIO_MINIMO_PASOS, Math.min(DESVIO_MAXIMO_PASOS[semicorchea], desvio)));
    pasosImpuestos[0] = 0;
  }

  function sumarPerfil(nuevo) {
    if (!nuevo) return;
    medidas += 1;
    perfil = perfil ? perfil.map((valor, casilla) => valor + PESO_DE_CADA_PERFIL * (nuevo[casilla] - valor)) : Float64Array.from(nuevo);
    leerElPerfil();
  }

  function sumarRegistro(nuevo) {
    // Una medida sin melodía cuenta como presencia 0 (la voz se calla en el puente: el hueco se cierra poco a poco).
    const presencia = nuevo ? nuevo.presencia : 0;
    if (!registro) {
      if (!nuevo) return;
      registro = { grave: nuevo.grave, central: nuevo.central, aguda: nuevo.aguda, presencia };
    } else {
      registro.presencia += PESO_DE_CADA_REGISTRO * (presencia - registro.presencia);
      if (nuevo) for (const clave of ['grave', 'central', 'aguda']) registro[clave] += PESO_DE_CADA_REGISTRO * (nuevo[clave] - registro[clave]);
    }
    ponerElHueco();
  }

  /** La campana: de la nota grave del tema a la octava de su aguda (la voz con su primer armónico), centrada en medio. */
  function ponerElHueco() {
    const nodo = nodoDelHueco();
    if (!nodo || !registro) return;
    const conVoz = registro.presencia >= PRESENCIA_MINIMA_DE_LA_VOZ;
    const desde = hercios(registro.grave);
    const hasta = hercios(registro.aguda) * 2;
    const octavas = Math.max(OCTAVAS_MINIMAS_DEL_HUECO, Math.min(OCTAVAS_MAXIMAS_DEL_HUECO, Math.log2(hasta / desde)));
    const centro = Math.sqrt(desde * hasta);
    const anchura = Math.pow(2, octavas);
    const factorQ = Math.sqrt(anchura) / (anchura - 1);
    // Más hondo cuanto más clara es la voz (0,35 → la mitad, ≥ 0,7 → entero).
    const db = conVoz ? -HUECO_DB * Math.min(1, registro.presencia / (2 * PRESENCIA_MINIMA_DE_LA_VOZ)) : 0;
    const ahora = window.audioCtx.currentTime;
    nodo.frequency.setTargetAtTime(centro, ahora, SEGUNDOS_DE_TRANSICION / 3);
    nodo.Q.setTargetAtTime(factorQ, ahora, SEGUNDOS_DE_TRANSICION / 3);
    hueco = { hz: Math.round(centro), octavas: Math.round(octavas * 10) / 10, db: Math.round(db * 10) / 10 };
    versionDelRegistro += 1;
    if (!respiracion) nodo.gain.setTargetAtTime(db, ahora, SEGUNDOS_DE_TRANSICION / 3);   // sin escucha en vivo: fijo
  }

  /** Cada cuarto de segundo: ¿canta el tema ahora, en su franja? El hueco se abre o se cierra hacia eso. */
  function respirar() {
    const nodo = nodoDelHueco();
    const tocarEncima = window.TocarEncima;
    if (!nodo || !hueco || !registro || !respiracion || !tocarEncima || typeof tocarEncima.audioReciente !== 'function') return;
    const reciente = tocarEncima.audioReciente(0.8);
    const ahora = reciente && window.OidoDelTema ? window.OidoDelTema.melodiaAhora(reciente.muestras, reciente.frecuencia) : null;
    const canta = Boolean(ahora && ahora.destaque >= window.OidoDelTema.DESTAQUE_MINIMO_DE_LA_MELODIA
      && ahora.nota >= registro.grave - MARGEN_DE_LA_FRANJA && ahora.nota <= registro.aguda + MARGEN_DE_LA_FRANJA);
    respiracion.abierto += (canta ? SUBIDA_DEL_HUECO : BAJADA_DEL_HUECO) * ((canta ? 1 : 0) - respiracion.abierto);
    nodo.gain.setTargetAtTime(hueco.db * respiracion.abierto, window.audioCtx.currentTime, 0.06);
  }

  function empezarARespirar() {
    if (respiracion) return;
    respiracion = { abierto: 0, vigilante: setInterval(() => {
      try { respirar(); } catch (e) { window.RedDeFallos?.avisar?.(e, 'TocarEncima: hueco que respira'); }
    }, CADA_CUANTO_RESPIRA_MS) };
  }

  /**
   * ¿Cuántos semitonos se mueve este clip para salir de la voz del tema? (0, −12 o +12; lo pregunta track-step-trigger.js
   * por cada paso con notas: va en caché por clip y por versión del registro).
   */
  function octavaFueraDeLaVoz(pista, notas) {
    if (!hueco || !hueco.db || !registro || !Array.isArray(notas) || !notas.length) return 0;
    if (PISTA_QUE_NO_SE_MUEVE.test(String(pista || '').toLowerCase())) return 0;
    const guardada = octavasPorClip.get(notas);
    if (guardada && guardada.version === versionDelRegistro) return guardada.semitonos;
    let dentro = 0;
    let masGrave = Infinity;
    let masAguda = -Infinity;
    for (const nota of notas) {
      const altura = Number(nota && nota.pitch);
      if (!Number.isFinite(altura)) continue;
      if (altura >= registro.grave - MARGEN_DE_LA_FRANJA && altura <= registro.aguda + MARGEN_DE_LA_FRANJA) dentro += 1;
      masGrave = Math.min(masGrave, altura);
      masAguda = Math.max(masAguda, altura);
    }
    let semitonos = 0;
    if (dentro / notas.length >= PROPORCION_PARA_MOVER_EL_CLIP) {
      if (masGrave - 12 >= SUELO_DEL_CLIP_MOVIDO) semitonos = -12;
      else if (masAguda + 12 <= TECHO_DEL_CLIP_MOVIDO) semitonos = 12;
    }
    octavasPorClip.set(notas, { version: versionDelRegistro, semitonos });
    return semitonos;
  }

  function quitarElHueco() {
    const nodo = nodoDelHueco();
    if (nodo) nodo.gain.setTargetAtTime(0, window.audioCtx.currentTime, SEGUNDOS_DE_TRANSICION / 3);
    hueco = null;
  }

  /** Una medida del encaje de la pestaña: lo oído (muestras), dónde cae su primer 1 y su tempo (el de la banda). */
  function medir(muestras, frecuencia, unoSegundos, bpm) {
    const oido = window.OidoDelTema;
    if (!oido || typeof oido.perfilDelPulsoDe !== 'function') return;
    sumarPerfil(oido.perfilDelPulsoDe(muestras, frecuencia, unoSegundos, bpm));
    sumarRegistro(oido.registroDe(muestras, frecuencia));
    empezarARespirar();   // solo la pestaña llega por aquí: se escucha en vivo
  }

  /** Una grabación del mando, entera y de una vez: no hace falta esperar a oírla. `bpm` en el tiempo del buffer. */
  function medirGrabacion(muestras, frecuencia, unoSegundos, bpm) {
    const oido = window.OidoDelTema;
    if (!oido || typeof oido.perfilDelPulsoDe !== 'function') return;
    soltar();
    const delPerfil = oido.perfilDelPulsoDe(muestras, frecuencia, unoSegundos, bpm);
    if (delPerfil) { medidas = MEDIDAS_PARA_IMPONER - 1; sumarPerfil(delPerfil); }
    sumarRegistro(oido.registroDe(muestras, frecuencia));
  }

  /** Lo que lee get-step-timing.js en cada nota: los desvíos de las cuatro semicorcheas del pulso, o null. */
  function pasos() { return pasosImpuestos; }

  function soltar() {
    perfil = null;
    medidas = 0;
    pasosImpuestos = null;
    lectura = null;
    registro = null;
    if (respiracion) { clearInterval(respiracion.vigilante); respiracion = null; }
    versionDelRegistro += 1;
    quitarElHueco();
  }

  function estado() {
    return { medidas, pasos: pasosImpuestos, corchea: lectura ? lectura.corchea : null, registro, hueco, abierto: respiracion ? Math.round(respiracion.abierto * 100) / 100 : null };
  }

  /** Para el aviso: «corchea en tresillo», «semicorchea arrastrada», «recto». */
  function describir() {
    if (!pasosImpuestos) return '';
    const corchea = (2 + pasosImpuestos[2]) / 4;
    if (corchea >= 0.6) return 'shuffle';
    if (corchea >= 0.54) return 'swing';
    if (Math.max(pasosImpuestos[1], pasosImpuestos[3]) >= 0.12) return 'semicorchea arrastrada';
    return 'recto';
  }

  if (window.TocarEncima) window.TocarEncima.groove = { medir, medirGrabacion, pasos, octavaFueraDeLaVoz, soltar, estado, describir };
})();
