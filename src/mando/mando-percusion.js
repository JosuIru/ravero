/**
 * MANDO MÓVIL — LA PERCUSIÓN VASCA (2026-11-09)
 * =============================================
 * Dos instrumentos de golpe que el móvil toca y Ravero sintetiza:
 *
 *   · TTUN-TTUN: el salterio de cuerdas que el txistulari golpea con un palo mientras toca el txistu con la otra mano.
 *     Seis cuerdas afinadas en la TÓNICA de la canción y su QUINTA: un bordón que late. Cuerda pulsada por
 *     Karplus-Strong (ruido → retardo de un periodo realimentado y amortiguado), más el «toc» del palo.
 *       golpe `tonica`: la cuerda grave sola · `todas`: tónica, quinta y octava, como el palo sobre las seis.
 *   · PANDERO: parche y sonajas.
 *       `centro`: el parche, un golpe grave que cae de tono · `borde`: el aro, seco y brillante · `sonajas`: agitarlo.
 *     Suena con MUESTRAS (09-11, «revisa las sonajas y el sonido del pandero»: el ruido filtrado no sonaba a metal ni a
 *     piel): el tambor de marco de VCSL (`framedrum`) para la piel y la pandereta gallega (`pandeireta`) para las
 *     sonajas. Se cargan con el primer golpe; hasta entonces, el sintetizado de siempre.
 *
 *   {tipo:"percusion", instrumento:"ttunttun"|"pandero", golpe, velocidad, t?, retraso?}
 *
 * Cada golpe trae su hora y se pone en la semicorchea donde se tocó, descontando la red, con la misma cuenta que la
 * txalaparta (MandoInstrumento.momentoDelToque). Sin música, suena ya.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const NIVEL = 0.55;
  const ENVIO_A_LA_REVERB = 0.16;
  const BASE_DEL_TTUNTTUN = 38;          // Re2: la tónica de la canción cae entre 38 y 49
  const REALIMENTACION_DE_LA_CUERDA = 0.986;
  const SEGUNDOS_DE_CUERDA = 2.6;
  const SEGUNDOS_DE_PARCHE = 0.6;
  const FRECUENCIAS_DE_LAS_SONAJAS = [6300, 8100, 10400];
  const GOLPES = { ttunttun: ['tonica', 'todas'], pandero: ['centro', 'borde', 'sonajas'] };
  // Las zonas de los manifiestos: framedrum 36 «dún» (el parche, grave), 41 «dún» más corto, 43 «tak» (el aro, sin
  // grave); pandeireta 36 golpe con sonajas, 41 sacudida de sonajas.
  const PIEL = 'framedrum';
  const METAL = 'pandeireta';
  const DEL_PANDERO = {
    centro: [{ banco: PIEL, midi: [36, 41], nivel: 1 }, { banco: METAL, midi: [36], nivel: 0.3 }],
    borde: [{ banco: PIEL, midi: [43], nivel: 0.7 }, { banco: METAL, midi: [36], nivel: 0.85 }],
    sonajas: [{ banco: METAL, midi: [41], nivel: 0.9 }],
  };
  const NIVEL_DE_LAS_MUESTRAS = 1.6;   // las muestras van normalizadas por pico: el sintetizado sonaba más
  const VARIACION_DE_TONO = 0.04;      // cada golpe, un pelo distinto: dos iguales seguidos suenan a máquina

  const salidaPorContexto = new WeakMap();
  // LAS SONAJAS VAN A FUSAS (10-11, «el botón de sonajas hace cosas raras»): se tocan más deprisa que el parche (un
  // redoble, agitar el móvil) y en la rejilla de semicorcheas dos seguidas caían EN EL MISMO INSTANTE: un golpe doble
  // de fuerte, con las dos muestras batiéndose. Ahora su rejilla es el doble de fina, y si aun así dos del mismo móvil
  // caen en el mismo punto, la segunda no suena.
  const PASOS_DE_LAS_SONAJAS = 0.5;
  const MISMO_PUNTO_S = 0.012;
  const ultimaSonajaPorMovil = new Map();
  let golpesTocados = 0;   // para las sondas
  let sonajasRepetidas = 0;
  let golpesGrabados = 0;

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  const hercios = (nota) => 440 * Math.pow(2, (nota - 69) / 12);

  // El búfer de ruido es el de RoceDeGuitarra (src/audio/roce-de-guitarra.js, 15-11): había tres copias iguales.
  const ruido = (ctx) => window.RoceDeGuitarra.ruidoBlanco(ctx);

  /** Una salida por contexto, al máster y un poco a la sala (la misma que usan el theremín y la trikitixa). */
  function salida(ctx) {
    let nodo = salidaPorContexto.get(ctx);
    if (!nodo) {
      const p = puente();
      nodo = p && p.continuo && typeof p.continuo.salida === 'function' ? p.continuo.salida(ctx, ENVIO_A_LA_REVERB, 'percusion') : null;
      if (!nodo) {
        nodo = ctx.createGain();
        nodo.connect(window.masterBus || ctx.destination);
      }
      salidaPorContexto.set(ctx, nodo);
    }
    return nodo;
  }

  /** Suelta los nodos de un golpe cuando ya no suenan. */
  function soltarLuego(ctx, hasta, nodos) {
    setTimeout(() => {
      for (const nodo of nodos) {
        try { nodo.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelto'); }
      }
    }, Math.max(0, (hasta - ctx.currentTime) * 1000) + 200);
  }

  function rafagaDeRuido(ctx, cuando, segundos) {
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido(ctx);
    fuente.start(cuando, Math.random() * 0.5);
    fuente.stop(cuando + segundos);
    return fuente;
  }

  // --- TTUN-TTUN -------------------------------------------------------------------------------------
  function cuerda(ctx, destino, cuando, nota, fuerza) {
    const excitacion = rafagaDeRuido(ctx, cuando, 0.02);
    const golpe = ctx.createGain();
    golpe.gain.setValueAtTime(fuerza, cuando);
    golpe.gain.exponentialRampToValueAtTime(0.001, cuando + 0.015);
    // La media de dos muestras seguidas (el filtro de Karplus-Strong): nunca da más de 1. Un lowpass biquad tiene un
    // pico de resonancia y, con la realimentación, el bucle se disparaba (medido el 09-11: picos de miles).
    const lazo = window.LazoCorto.crear(ctx, { segundos: 1 / hercios(nota), realimentacion: REALIMENTACION_DE_LA_CUERDA, b: [0.5, 0.5], a: [1], toma: 'filtro', vida: Math.max(0, cuando - ctx.currentTime) + SEGUNDOS_DE_CUERDA + 0.5 });
    const nivel = ctx.createGain();
    nivel.gain.setValueAtTime(0.5, cuando);
    nivel.gain.setTargetAtTime(0, cuando + SEGUNDOS_DE_CUERDA * 0.6, SEGUNDOS_DE_CUERDA / 8);
    excitacion.connect(golpe);
    golpe.connect(lazo.entrada);
    lazo.salida.connect(nivel);
    nivel.connect(destino);
    soltarLuego(ctx, cuando + SEGUNDOS_DE_CUERDA, [excitacion, golpe, ...lazo.nodos, nivel]);
  }

  /** El «toc» del palo sobre las cuerdas. */
  function palo(ctx, destino, cuando, fuerza) {
    const fuente = rafagaDeRuido(ctx, cuando, 0.04);
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = 900;
    banda.Q.value = 1.5;
    const nivel = ctx.createGain();
    nivel.gain.setValueAtTime(0.35 * fuerza, cuando);
    nivel.gain.exponentialRampToValueAtTime(0.001, cuando + 0.035);
    fuente.connect(banda);
    banda.connect(nivel);
    nivel.connect(destino);
    soltarLuego(ctx, cuando + 0.05, [fuente, banda, nivel]);
  }

  function tocarTtunTtun(ctx, destino, cuando, golpe, fuerza) {
    const escala = window.MandoInstrumento && typeof window.MandoInstrumento.escalaViva === 'function' ? window.MandoInstrumento.escalaViva() : null;
    const tonica = BASE_DEL_TTUNTTUN + (escala ? escala.tonica : 0);
    const notas = golpe === 'todas' ? [tonica, tonica + 7, tonica + 12] : [tonica];
    for (const nota of notas) cuerda(ctx, destino, cuando, nota, fuerza / Math.sqrt(notas.length));
    palo(ctx, destino, cuando, fuerza);
  }

  // --- PANDERO ---------------------------------------------------------------------------------------
  function sonajas(ctx, destino, cuando, fuerza, cuantas) {
    for (let sonaja = 0; sonaja < cuantas; sonaja += 1) {
      const momento = cuando + Math.random() * 0.03 * sonaja / Math.max(1, cuantas - 1) + sonaja * 0.008;
      const fuente = rafagaDeRuido(ctx, momento, 0.16);
      const nivel = ctx.createGain();
      nivel.gain.setValueAtTime(0.32 * fuerza / Math.sqrt(cuantas), momento);
      nivel.gain.exponentialRampToValueAtTime(0.001, momento + 0.14);
      for (const frecuencia of FRECUENCIAS_DE_LAS_SONAJAS) {
        const metal = ctx.createBiquadFilter();
        metal.type = 'bandpass';
        metal.frequency.value = frecuencia * (0.97 + Math.random() * 0.06);
        metal.Q.value = 9;
        fuente.connect(metal);
        metal.connect(nivel);
        soltarLuego(ctx, momento + 0.16, [metal]);
      }
      nivel.connect(destino);
      soltarLuego(ctx, momento + 0.16, [fuente, nivel]);
    }
  }

  function parche(ctx, destino, cuando, fuerza, agudo) {
    const tono = ctx.createOscillator();
    tono.type = agudo ? 'triangle' : 'sine';
    const desde = agudo ? 340 : 170;
    tono.frequency.setValueAtTime(desde, cuando);
    tono.frequency.exponentialRampToValueAtTime(desde * 0.58, cuando + 0.09);
    const nivel = ctx.createGain();
    const largo = agudo ? 0.09 : SEGUNDOS_DE_PARCHE * 0.5;
    nivel.gain.setValueAtTime(0.0001, cuando);
    nivel.gain.exponentialRampToValueAtTime((agudo ? 0.35 : 0.8) * fuerza, cuando + 0.004);
    nivel.gain.exponentialRampToValueAtTime(0.001, cuando + largo);
    tono.connect(nivel);
    nivel.connect(destino);
    tono.start(cuando);
    tono.stop(cuando + largo + 0.02);
    // La piel: un soplo de ruido, grave en el centro y brillante en el aro.
    const piel = rafagaDeRuido(ctx, cuando, 0.06);
    const filtro = ctx.createBiquadFilter();
    filtro.type = agudo ? 'bandpass' : 'lowpass';
    filtro.frequency.value = agudo ? 2200 : 900;
    const nivelDeLaPiel = ctx.createGain();
    nivelDeLaPiel.gain.setValueAtTime((agudo ? 0.6 : 0.25) * fuerza, cuando);
    nivelDeLaPiel.gain.exponentialRampToValueAtTime(0.001, cuando + (agudo ? 0.05 : 0.03));
    piel.connect(filtro);
    filtro.connect(nivelDeLaPiel);
    nivelDeLaPiel.connect(destino);
    soltarLuego(ctx, cuando + largo + 0.05, [tono, nivel, piel, filtro, nivelDeLaPiel]);
  }

  // (15-11: pedido UNA vez, si la caché lo expulsaba con la canción ya no volvía; ahora MandoTecladoSonido.pedirBanco lo vuelve a pedir)
  function bancoListo(banco) {
    if (typeof isBankCached === 'function' && isBankCached(banco)) return true;
    window.MandoTecladoSonido?.pedirBanco?.(banco);
    return false;
  }

  function bufferDe(banco, midi, fuerza) {
    if (typeof window.pickNearestSampleZoneFromBank !== 'function') return null;
    const zona = window.pickNearestSampleZoneFromBank(midi, banco, Math.min(1, fuerza / NIVEL), 'mando:pandero');
    const capa = zona && Array.isArray(zona.layers) && zona.layers.length ? zona.layers[0] : zona;
    return capa && capa.buffer ? capa.buffer : null;
  }

  /** El pandero con muestras. Devuelve false si aún no están (y entonces suena el sintetizado). */
  function panderoGrabado(ctx, destino, cuando, golpe, fuerza) {
    const capas = DEL_PANDERO[golpe];
    // Con el primer golpe se piden LOS DOS bancos, toque lo que toque (10-11, «el botón de sonajas hace cosas raras»):
    // antes cada golpe pedía solo el suyo y de uno en uno, así que el pandero cambiaba de sonido tres veces mientras
    // se tocaba (sintetizado → piel grabada → sonajas grabadas), y las sonajas eran las últimas en llegar.
    const listos = [PIEL, METAL].map((banco) => bancoListo(banco));
    if (!listos.every(Boolean)) return false;
    const fuentes = [];
    for (const capa of capas) {
      const buffer = bufferDe(capa.banco, capa.midi[Math.floor(Math.random() * capa.midi.length)], fuerza);
      if (!buffer) return false;
      fuentes.push({ buffer, nivel: capa.nivel });
    }
    for (const { buffer, nivel } of fuentes) {
      const fuente = ctx.createBufferSource();
      fuente.buffer = buffer;
      fuente.playbackRate.value = 1 + (Math.random() * 2 - 1) * VARIACION_DE_TONO;
      const ganancia = ctx.createGain();
      // Más fuerte, más nivel; y algo más que lineal, que un golpe flojo de verdad casi no mueve las sonajas.
      ganancia.gain.value = NIVEL_DE_LAS_MUESTRAS * nivel * Math.pow(fuerza / NIVEL, 1.3) * NIVEL;
      fuente.connect(ganancia);
      ganancia.connect(destino);
      fuente.start(cuando);
      fuente.onended = () => ganancia.disconnect();
    }
    golpesGrabados += 1;
    return true;
  }

  function tocarPandero(ctx, destino, cuando, golpe, fuerza) {
    if (panderoGrabado(ctx, destino, cuando, golpe, fuerza)) return;
    if (golpe === 'sonajas') { sonajas(ctx, destino, cuando, fuerza, 6); return; }
    parche(ctx, destino, cuando, fuerza, golpe === 'borde');
    sonajas(ctx, destino, cuando, fuerza * (golpe === 'borde' ? 0.7 : 0.35), 3);   // el pandero siempre suena un poco
  }

  /** Dónde cae el golpe: en su semicorchea, como la txalaparta; sin rejilla (o sin ella aún), ya. */
  function momento(ctx, dato) {
    const instrumento = window.MandoInstrumento;
    const toque = { t: dato.t, retraso: dato.retraso, llegada: ctx.currentTime };
    const pasosPorPunto = dato.golpe === 'sonajas' ? PASOS_DE_LAS_SONAJAS : undefined;
    const cuando = instrumento && typeof instrumento.momentoDelToque === 'function' ? instrumento.momentoDelToque(toque, pasosPorPunto) : null;
    return Number.isFinite(cuando) ? cuando : ctx.currentTime + 0.005;
  }

  function recibir(dato) {
    const golpes = GOLPES[dato.instrumento];
    if (!golpes || golpes.indexOf(dato.golpe) < 0) return;
    const ctx = contexto();
    if (!ctx) return;
    const velocidad = Number(dato.velocidad);
    const fuerza = NIVEL * (Number.isFinite(velocidad) ? Math.max(0.05, Math.min(1, velocidad)) : 0.8);
    try {
      const cuando = momento(ctx, dato);
      if (dato.golpe === 'sonajas' && window.state && window.state.playing === true) {
        const movil = (dato.origen && dato.origen.id) || dato.de || 'mando';
        if (Math.abs(cuando - (ultimaSonajaPorMovil.has(movil) ? ultimaSonajaPorMovil.get(movil) : -Infinity)) < MISMO_PUNTO_S) {
          sonajasRepetidas += 1;
          return;
        }
        ultimaSonajaPorMovil.set(movil, cuando);
      }
      // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco. Sin tocarlos, nada cambia.
      const sonidoPropio = puente() && puente().sonidoPropio;
      const destino = sonidoPropio ? sonidoPropio.canal(ctx, dato.origen && dato.origen.id, dato.instrumento, salida(ctx)) : salida(ctx);
      if (dato.instrumento === 'ttunttun') tocarTtunTtun(ctx, destino, cuando, dato.golpe, fuerza);
      else tocarPandero(ctx, destino, cuando, dato.golpe, fuerza);
      golpesTocados += 1;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'la percusión del mando');
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.percusion = { recibir, soltar: () => {} };
    p.percusion = { salida, golpes: () => golpesTocados, grabados: () => golpesGrabados, sonajasRepetidas: () => sonajasRepetidas };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
