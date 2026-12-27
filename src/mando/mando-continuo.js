/**
 * MANDO MÓVIL — INSTRUMENTOS CONTINUOS: THEREMÍN Y SIERRA MUSICAL (2026-10-23)
 * ============================================================================
 * El usuario: «¿en Tocar podemos añadir theremín y sierra?». Los dos son lo contrario de un teclado:
 * una sola voz que se DESLIZA sin escalones. No hay banco de muestras que haga eso bien, así que aquí
 * se sintetizan, una voz por móvil, directas al máster como el teclado (mando-teclado-sonido.js):
 *
 *   {tipo:"continuo", instrumento:"teremin"|"sierra", on:true, nota, nivel}   nota MIDI con decimales,
 *   {tipo:"continuo", on:false}                                               nivel 0..1
 *
 *   · THEREMÍN: seno con un poco de triángulo, vibrato ligero (5,5 Hz, ±12 cents), portamento corto.
 *   · SIERRA: seno casi puro con su segundo armónico tenue, vibrato ancho y lento que entra a los
 *     ~0,5 s (la mano que tiembla el serrucho), ataque de arco y un soplo de ruido; más reverb.
 *
 * EL VIBRATO A MANO (2026-10-29): si el mensaje trae `vibrato` (0..1, lo da el eje libre del dedo de la
 * altura), la profundidad la pone la mano: 0,5 = la de serie, 1 = el doble, 0 = sin vibrato. Sin el campo
 * (mando de antes, o tocando con una mano) sigue el vibrato de serie, que entra poco a poco.
 *
 * EL PORTAMENTO DEL LEGATO (2026-10-29): `glide` (segundos, constante de tiempo) desliza ESTE movimiento más
 * despacio que el de serie: el móvil lo manda al pasar de un dedo a otro o de octava, y la nota se desliza.
 *
 * LA SIERRA CON BAQUETA (2026-10-29): un toque corto (`{on:false, golpe:true}` al soltar) no corta la voz: le da el
 * golpe —el volumen salta, el filtro se abre un instante y se oye el armónico de la hoja— y la deja SONAR sola, con
 * una cola de unos segundos, como la sierra golpeada con una baqueta de vibráfono. Mantener el dedo sigue siendo arco.
 *
 * LA VOZ BRILLANTE DEL THEREMÍN (2026-10-29): `voz:"brillante"` cambia el seno por una sierra y una cuadrada detrás de
 * un filtro con resonancia (el theremín de Moog): más armónicos para que se oiga encima de una mezcla cargada.
 *
 * Seguridad: si un móvil deja de mandar (se fue, se le cayó la red), su voz se apaga sola a los
 * CALLA_SIN_NOTICIAS_MS: el móvil recuerda la nota cada 400 ms mientras el dedo está puesto.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const CALLA_SIN_NOTICIAS_MS = 1200;
  const NIVEL_MAXIMO = 0.16;
  const TIMBRE = {
    teremin: { forma: 'sine', triangulo: 0.18, armonico: 0, vibratoHz: 5.5, vibratoCents: 12, vibratoEntra: 0.15, glide: 0.035, ataque: 0.05, soplo: 0, reverb: 0.3, brillo: 3200 },
    sierra: { forma: 'sine', triangulo: 0, armonico: 0.07, vibratoHz: 5.8, vibratoCents: 32, vibratoEntra: 0.6, glide: 0.07, ataque: 0.16, soplo: 0.012, reverb: 0.5, brillo: 2600 },
    // Sierra + cuadrada (un pelo desafinada: se mueve), filtro con resonancia. Más energía por amplitud: nivel 0,55.
    'teremin-brillante': { forma: 'sawtooth', cuadrada: 0.3, desafinado: 6, triangulo: 0, armonico: 0, vibratoHz: 5.5, vibratoCents: 10, vibratoEntra: 0.15, glide: 0.035, ataque: 0.03, soplo: 0, reverb: 0.22, brillo: 2400, resonancia: 5, nivel: 0.55 },
  };
  const COLA_DEL_GOLPE = 0.9;     // s (constante de tiempo): la hoja golpeada suena ~3 s
  const PICO_DEL_GOLPE = 1.4;     // el golpe, por encima del nivel del arco
  const BRILLO_DEL_GOLPE = 7000;  // Hz: el filtro se abre en el golpe y vuelve en ~0,1 s
  const voces = new Map();   // id del móvil → voz
  // Voces ya soltadas que siguen sonando su cola (la sierra golpeada ~4,5 s, el resto 0,6 s): el pánico también las
  // calla. En orden de soltado, la primera es la más vieja.
  const colas = new Set();
  // TOPE DE COLAS (2026-11-03): la sierra con baqueta a 6-8 golpes/s dejaba ~30 colas vivas (cada una 3-4
  // osciladores, filtros y su ruido) y el theremín alternando on/off, lo mismo en corto: el hilo de audio se
  // llenaba de voces que ya casi no se oyen. Una hoja golpeada de nuevo tapa la cola anterior, así que la más
  // vieja se corta con una rampa corta (sin clic) en cuanto se pasa del tope.
  const COLAS_POR_MOVIL = 4;
  const COLAS_EN_TOTAL = 12;
  const RAMPA_DEL_CORTE = 0.008;   // s (constante de tiempo): ~40 ms hasta el silencio, sin chasquido
  // El soplo es ruido blanco: el mismo segundo de ruido vale para todas las voces de un contexto. Rellenarlo con
  // Math.random en cada nota eran 48.000 llamadas en el hilo principal por golpe de baqueta.
  const ruidoPorContexto = new WeakMap();
  // Tras el pánico, quien seguía tocando no vuelve a sonar hasta que levante el dedo (on:false) o calle.
  const silenciados = new Map();   // id → hora del último mensaje
  let vigilante = null;

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  const hercios = (nota) => 440 * Math.pow(2, (nota - 69) / 12);

  function ruidoDelContexto(ctx) {
    let ruido = ruidoPorContexto.get(ctx);
    if (!ruido) {
      const largo = ctx.sampleRate;
      ruido = ctx.createBuffer(1, largo, ctx.sampleRate);
      const muestras = ruido.getChannelData(0);
      for (let indice = 0; indice < largo; indice += 1) muestras[indice] = Math.random() * 2 - 1;
      ruidoPorContexto.set(ctx, ruido);
    }
    return ruido;
  }

  // EL REALCE EN LA RADIO (24-12, el usuario: «la trompeta en la radio parece muy baja»). La entrada de la radio baja todos
  // los instrumentos del móvil a 0,3 porque la guitarra saturaba (mando-puente.js), y los que ya iban flojos se quedaban
  // enterrados. Medido contra la música (rock y house): piano, guitarra, violín y txistu, de −5 a +4 dB; los metales, de
  // −13 a −16; la percusión, de −12 a −16; la alboka, de −8 a −11. Esto los pone a la altura de los otros. En directo, nada.
  const REALCE_EN_LA_RADIO = { metales: 3.2, percusion: 2.5, alboka: 1.9 };

  function destinos(ctx, reverb, instrumento) {
    // Con la radio (13-11): por la entrada que deja para el mando, tras su volumen; la reverb del motor es de otro contexto.
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio && donde.ctx === ctx) {
      const salidaEnLaRadio = ctx.createGain();
      salidaEnLaRadio.gain.value = REALCE_EN_LA_RADIO[instrumento] || 1;
      salidaEnLaRadio.connect(donde.salida);
      return salidaEnLaRadio;
    }
    const destino = typeof window.busDelContexto === 'function' ? window.busDelContexto(ctx, window.masterBus) : (window.masterBus || ctx.destination);
    const salida = ctx.createGain();
    salida.connect(destino);
    const envio = window.instrumentReverbSend;
    if (envio && envio.context === ctx) {
      const gananciaDeEnvio = ctx.createGain();
      gananciaDeEnvio.gain.value = reverb;
      salida.connect(gananciaDeEnvio);
      gananciaDeEnvio.connect(envio);
    }
    return salida;
  }

  function crearVoz(ctx, instrumento, nota, id) {
    const timbre = TIMBRE[instrumento];
    const ahora = ctx.currentTime;
    // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
    const sonidoPropio = window.MandoMovil && window.MandoMovil.sonidoPropio;
    const deSiempre = () => destinos(ctx, timbre.reverb);
    const salida = sonidoPropio ? sonidoPropio.salidaPara(ctx, id, instrumento === 'sierra' ? 'sierra' : 'teremin', deSiempre) : deSiempre();
    const volumen = ctx.createGain();
    volumen.gain.value = 0;
    const brillo = ctx.createBiquadFilter();
    brillo.type = 'lowpass';
    brillo.frequency.value = timbre.brillo;
    if (timbre.resonancia) brillo.Q.value = timbre.resonancia;
    volumen.connect(brillo);
    brillo.connect(salida);
    const fuentes = [];
    const principal = ctx.createOscillator();
    principal.type = timbre.forma || 'sine';
    principal.frequency.value = hercios(nota);
    principal.connect(volumen);
    fuentes.push(principal);
    // Los acompañantes siguen a la principal por su frecuencia (se mueven juntos en el glide).
    const acompanantes = [];
    if (timbre.cuadrada > 0) {
      const cuadrada = ctx.createOscillator();
      cuadrada.type = 'square';
      cuadrada.frequency.value = hercios(nota);
      cuadrada.detune.value = timbre.desafinado || 0;
      const nivel = ctx.createGain();
      nivel.gain.value = timbre.cuadrada;
      cuadrada.connect(nivel);
      nivel.connect(volumen);
      fuentes.push(cuadrada);
      acompanantes.push({ oscilador: cuadrada, multiplo: 1 });
    }
    if (timbre.triangulo > 0) {
      const triangulo = ctx.createOscillator();
      triangulo.type = 'triangle';
      triangulo.frequency.value = hercios(nota);
      const nivel = ctx.createGain();
      nivel.gain.value = timbre.triangulo;
      triangulo.connect(nivel);
      nivel.connect(volumen);
      fuentes.push(triangulo);
      acompanantes.push({ oscilador: triangulo, multiplo: 1 });
    }
    if (timbre.armonico > 0) {
      const armonico = ctx.createOscillator();
      armonico.type = 'sine';
      armonico.frequency.value = hercios(nota) * 2;
      const nivel = ctx.createGain();
      nivel.gain.value = timbre.armonico;
      armonico.connect(nivel);
      nivel.connect(volumen);
      fuentes.push(armonico);
      acompanantes.push({ oscilador: armonico, multiplo: 2 });
    }
    // Vibrato: un LFO en cents sobre todas, que entra poco a poco.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = timbre.vibratoHz;
    const profundidad = ctx.createGain();
    profundidad.gain.setValueAtTime(0, ahora);
    profundidad.gain.linearRampToValueAtTime(timbre.vibratoCents, ahora + timbre.vibratoEntra);
    lfo.connect(profundidad);
    for (const oscilador of [principal, ...acompanantes.map((uno) => uno.oscilador)]) profundidad.connect(oscilador.detune);
    fuentes.push(lfo);
    // El soplo del arco (sierra): ruido estrecho alrededor de la nota.
    let soplo = null;
    let nivelDelSoplo = null;
    if (timbre.soplo > 0) {
      const ruido = ctx.createBufferSource();
      ruido.buffer = ruidoDelContexto(ctx);
      ruido.loop = true;
      soplo = ctx.createBiquadFilter();
      soplo.type = 'bandpass';
      soplo.Q.value = 6;
      soplo.frequency.value = hercios(nota);
      nivelDelSoplo = ctx.createGain();
      nivelDelSoplo.gain.value = timbre.soplo;
      ruido.connect(soplo);
      soplo.connect(nivelDelSoplo);
      nivelDelSoplo.connect(volumen);
      fuentes.push(ruido);
    }
    for (const fuente of fuentes) fuente.start(ahora);
    return { ctx, instrumento, timbre, salida, volumen, brillo, principal, acompanantes, soplo, nivelDelSoplo, fuentes, profundidad, nivel: 0, hora: Date.now(), apagandose: false };
  }

  function mover(voz, nota, nivel, vibrato, glide) {
    const ahora = voz.ctx.currentTime;
    const deslizamiento = Number.isFinite(glide) ? Math.max(0.01, Math.min(0.5, glide)) : voz.timbre.glide;
    if (Number.isFinite(vibrato)) {
      // La mano manda: fuera la entrada de serie y la profundidad sigue al dedo (sin saltos: 80 ms).
      if (!voz.vibratoAMano) { voz.profundidad.gain.cancelScheduledValues(ahora); voz.vibratoAMano = true; }
      voz.profundidad.gain.setTargetAtTime(Math.max(0, Math.min(1, vibrato)) * 2 * voz.timbre.vibratoCents, ahora, 0.08);
    }
    const frecuencia = hercios(nota);
    voz.principal.frequency.setTargetAtTime(frecuencia, ahora, deslizamiento);
    for (const { oscilador, multiplo } of voz.acompanantes) oscilador.frequency.setTargetAtTime(frecuencia * multiplo, ahora, deslizamiento);
    if (voz.soplo) voz.soplo.frequency.setTargetAtTime(frecuencia, ahora, deslizamiento);
    voz.nivel = Math.max(0, Math.min(1, nivel));
    voz.volumen.gain.setTargetAtTime(voz.nivel * NIVEL_MAXIMO * (voz.timbre.nivel || 1), ahora, voz.timbre.ataque / 3);
  }

  // El golpe de la baqueta sobre la voz que ya suena: salta, se abre y se queda sonando sola (sin arco: sin soplo).
  function golpear(voz) {
    const ahora = voz.ctx.currentTime;
    const pico = Math.max(0.35, voz.nivel) * NIVEL_MAXIMO * PICO_DEL_GOLPE;
    voz.volumen.gain.cancelScheduledValues(ahora);
    voz.volumen.gain.setValueAtTime(voz.volumen.gain.value, ahora);
    voz.volumen.gain.linearRampToValueAtTime(pico, ahora + 0.004);
    voz.volumen.gain.setTargetAtTime(0, ahora + 0.004, COLA_DEL_GOLPE);
    voz.brillo.frequency.cancelScheduledValues(ahora);
    voz.brillo.frequency.setValueAtTime(BRILLO_DEL_GOLPE, ahora);
    voz.brillo.frequency.setTargetAtTime(voz.timbre.brillo, ahora + 0.01, 0.1);
    if (voz.nivelDelSoplo) voz.nivelDelSoplo.gain.setTargetAtTime(0, ahora, 0.02);
    return COLA_DEL_GOLPE * 5;
  }

  // Para las fuentes y suelta la salida: la voz deja de existir para el grafo de audio.
  function liberar(voz) {
    colas.delete(voz);
    clearTimeout(voz.temporizadorDeLaCola);
    for (const fuente of voz.fuentes) { try { fuente.stop(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, "ya parada"); } }
    try { voz.salida.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, "ya suelta"); }
  }

  // La cola que sobra se apaga en unos 40 ms (rampa, no corte seco: un corte a media onda chasca) y luego se libera.
  function cortarCola(voz) {
    colas.delete(voz);
    clearTimeout(voz.temporizadorDeLaCola);
    const ahora = voz.ctx.currentTime;
    try {
      voz.volumen.gain.cancelScheduledValues(ahora);
      voz.volumen.gain.setValueAtTime(voz.volumen.gain.value, ahora);
      voz.volumen.gain.setTargetAtTime(0, ahora, RAMPA_DEL_CORTE);
    } catch (_e) { window.RedDeFallos?.anotar?.(_e, "cola ya parada"); }
    voz.temporizadorDeLaCola = setTimeout(() => liberar(voz), RAMPA_DEL_CORTE * 5 * 1000 + 10);
  }

  // Antes de que entre una cola nueva de `idDelMovil`: hueco por móvil y hueco en total, cortando las más viejas.
  function hacerSitioALaCola(idDelMovil) {
    const delMismoMovil = [...colas].filter((voz) => voz.idDelMovil === idDelMovil);
    while (delMismoMovil.length >= COLAS_POR_MOVIL) cortarCola(delMismoMovil.shift());
    while (colas.size >= COLAS_EN_TOTAL) cortarCola(colas.values().next().value);
  }

  function apagar(id, conGolpe = false) {
    const voz = voces.get(id);
    if (!voz) return;
    voces.delete(id);
    const ahora = voz.ctx.currentTime;
    let cola = 0.6;
    if (conGolpe && voz.instrumento === 'sierra') cola = golpear(voz);
    else {
      voz.volumen.gain.cancelScheduledValues(ahora);
      voz.volumen.gain.setTargetAtTime(0, ahora, 0.06);
    }
    hacerSitioALaCola(id);
    voz.idDelMovil = id;
    colas.add(voz);
    voz.temporizadorDeLaCola = setTimeout(() => liberar(voz), cola * 1000);
    if (!voces.size && vigilante) { clearInterval(vigilante); vigilante = null; }
  }

  function vigilar() {
    const ahora = Date.now();
    for (const [id, voz] of voces) if (ahora - voz.hora > CALLA_SIN_NOTICIAS_MS) apagar(id);
  }

  function recibir(dato) {
    const id = (dato.origen && dato.origen.id) || dato.de || 'mando';
    if (silenciados.has(id)) {
      if (dato.on !== true || Date.now() - silenciados.get(id) > CALLA_SIN_NOTICIAS_MS) silenciados.delete(id);
      else { silenciados.set(id, Date.now()); return; }
    }
    if (dato.on !== true) { apagar(id, dato.golpe === true); return; }
    const instrumento = dato.instrumento === 'teremin' && dato.voz === 'brillante' ? 'teremin-brillante'
      : (dato.instrumento === 'teremin' || dato.instrumento === 'sierra') ? dato.instrumento : null;
    const nota = Number(dato.nota);
    const nivel = Number(dato.nivel);
    if (!instrumento || !Number.isFinite(nota) || nota < 24 || nota > 108 || !Number.isFinite(nivel)) return;
    const ctx = contexto();
    if (!ctx) return;
    let voz = voces.get(id);
    if (voz && (voz.instrumento !== instrumento || voz.ctx !== ctx)) { apagar(id); voz = null; }
    try {
      if (!voz) {
        voz = crearVoz(ctx, instrumento, nota, id);
        voces.set(id, voz);
        if (!vigilante) vigilante = setInterval(vigilar, 300);
      }
      voz.hora = Date.now();
      const numeroOpcional = (valor) => (valor === undefined || valor === null ? NaN : Number(valor));
      mover(voz, nota, nivel, numeroOpcional(dato.vibrato), numeroOpcional(dato.glide));
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'el theremín o la sierra del mando');
    }
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    // Que se vaya OTRO móvil no corta al que toca (la voz de quien se va calla sola en 1,2 s); el
    // pánico sí, y deja callado a quien siga con el dedo puesto hasta que lo levante.
    p.extensiones.continuo = { recibir, soltar: () => {} };
    p.continuo = {
      salida: destinos,   // la misma salida al máster para el omnichord (mando-omnichord.js)
      cuantas: () => voces.size,   // para las pruebas y el monitor: cuántas voces suenan
      colas: () => colas.size,     // cuántas voces soltadas siguen sonando su cola (tope COLAS_EN_TOTAL)
      alturas: () => [...voces.values()].map((voz) => voz.principal.frequency.value),
      timbres: () => [...voces.values()].map((voz) => voz.instrumento),
      callar: () => {
        const ahora = Date.now();
        for (const id of [...voces.keys()]) { silenciados.set(id, ahora); apagar(id); }
        for (const voz of colas) { voz.volumen.gain.cancelScheduledValues(voz.ctx.currentTime); voz.volumen.gain.setTargetAtTime(0, voz.ctx.currentTime, 0.03); }
      },
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
