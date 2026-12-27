/**
 * MANDO MÓVIL — LA MAKINA: LA 303 (2026-11-23)
 * ============================================
 * La TB-303 no se toca nota a nota: se programa una línea de dieciséis pasos —cada uno con su nota, su ACENTO y su
 * SLIDE— y luego, con la línea corriendo, se giran cuatro mandos: corte, resonancia, profundidad de la envolvente y
 * caída. Ese giro es el acid. El móvil programa la línea y es la mano en los mandos; Ravero la toca en su rejilla
 * (mando-makina-reloj.js).
 *
 *   {tipo:"acid", pasos:[16 × {g, a?, s?, o?}|null], corte, resonancia, envolvente, caida, onda?, transporte?, nivel,
 *    callaElBajo?}
 *     g           peldaño de la escala que suena (0 = la tónica); nunca hay nota mala
 *     a / s / o   acento, slide (desliza hasta la nota SIGUIENTE sin reabrir el filtro) y octava (−1, 0, 1)
 *     corte, resonancia, envolvente, caida   0..1, los cuatro mandos
 *     onda        "cancion" (la 303 que le tocó a esta canción, acento-303.js), "sierra" o "cuadrada"
 *     transporte  −12, 0 o 12: toda la línea una octava abajo o arriba
 *   {tipo:"acid", mandos:{corte?, resonancia?, envolvente?, caida?}}   solo los mandos, mientras se giran
 *   {tipo:"acid", pasos:[]}                                             calla
 *   {tipo:"acid", desplazamiento}   TRANSPORTAR EN VIVO (11-23, cuarta tanda): 0..7 peldaños de la escala que suena; toda
 *                                   la línea sube esos peldaños desde el paso siguiente, como la tecla de transporte de la
 *                                   303 y la MC-202 (una línea sirve para toda la progresión). Viaja también con la línea.
 *   {tipo:"acid", pedal}   EL PEDAL (11-23, séptima tanda): 0..1 de distorsión detrás del filtro, la del pedal en el
 *                          suelo que se le pone a la 303 en el acid duro. Viaja también con la línea.
 *   {tipo:"acid", bender:{tono, filtro}}   la palanca: tono −1..1 dobla hasta ±2 semitonos, filtro 0..1 lo abre
 *                                         (vuelve sola al soltar: el móvil manda {tono:0, filtro:0})
 *   {tipo:"acid", motion:{pasos, corte?, resonancia?, envolvente?, caida?}|null}   el MOTION: lo que se giró durante
 *                                         uno o dos compases (un valor por paso, null = sin tocar) y se repite en bucle
 *
 * La voz es la de la casa: el acento que CARGA el condensador y el slide que no reabre son los de Acento303.barrido
 * (acento-303.js), la cascada de dos paso bajos es el «ladder» de trigger-one-shot, y la onda, el desafinado y el
 * drive salen de la 303 de la canción (getInstrumentConfig('acid')). Lo que cambia es el dueño de los mandos: aquí
 * los gira el móvil, no el gesto de la canción. Es monofónica y continua, como el aparato: un oscilador que no para
 * mientras corre la línea y una puerta que se abre en cada nota. Sale directa al máster (como el bajo del mando) y,
 * mientras suena, el grupo de bajo de Ravero se aparta. `callaElBajo:false` la deja encima.
 *
 * LA SEGUNDA VOZ (11-23, tercera tanda: «¿algo más?… genial dale»): `voz:"mono"` en cualquiera de los mensajes de
 * arriba es OTRA línea del mismo móvil, que suena a la vez que la 303: el mono-sinte de la casa (el de la palanca y el
 * sub-oscilador, la SH-101 y la MC-202). Una octava por encima (vive en Do3), sierra o cuadrada con su sub una octava
 * abajo, filtro con menos chillido, puerta más larga y el SLIDE como portamento de verdad (~60 ms hasta llegar,
 * frente a los 22 de la 303): es la voz para líneas encima del bajo. No carga el acento de la 303 (eso es del
 * condensador de aquella) y no aparta el bajo de Ravero salvo que se pida (`callaElBajo:true`). Se anuncia en las
 * capacidades como `acid-mono`: un Ravero sin ella tomaría la línea por la de la 303.
 *
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const CADUCA_SIN_NOTICIAS_MS = 8000;
  const NOTA_DE_LA_TONICA = 36;          // Do2: la 303 vive entre Do1 y Do4
  const PELDANOS = 15;
  const NIVEL_DE_LA_303 = 0.24;          // pico de la puerta a nivel 1, sin acento (0,32 pasaba de 1 con acento y resonancia alta)
  const EXTRA_DEL_ACENTO = 1.45;
  const PUERTA = 0.55;                   // la nota dura algo más de medio paso, como la puerta de la 303
  const DESLIZ_S = 0.022;
  const CENTS_DEL_BENDER = 200;          // la palanca de la SH-101 y la Juno: un tono entero a cada lado
  const PASOS_DE_MOTION = [16, 32];      // uno o dos compases                // constante del slide: llega en ~60 ms, el tiempo fijo del aparato
  const ENVIO_A_LA_REVERB = 0.06;
  const APORTE = 'acidDelMovil';

  // Lo que distingue a las dos voces. `tonica`: nota midi del peldaño 0; `desliz`: constante del slide (s); `puerta`:
  // fracción del paso que dura la nota; `resonancia`: dB de Q a mando 1; `sub`: nivel del sub-oscilador (null = el de
  // la canción); `acento`: si el acento carga como el condensador de la 303.
  const VOCES = {
    303: { tonica: NOTA_DE_LA_TONICA, nivel: NIVEL_DE_LA_303, desliz: DESLIZ_S, puerta: PUERTA, resonancia: 18, sub: null, acento: true, callaElBajo: true },
    mono: { tonica: NOTA_DE_LA_TONICA + 12, nivel: 0.14, desliz: 0.055, puerta: 0.8, resonancia: 11, sub: 0.32, acento: false, callaElBajo: false },
  };
  const vozDe = (dato) => (dato && dato.voz === 'mono' ? 'mono' : '303');
  const claveDe = (origen, voz) => (voz === 'mono' ? origen + '|mono' : origen);

  const lineas = new Map();   // origen (|mono) → { origen, tipoDeVoz, pasos, mandos, onda, transporte, nivel, callaElBajo, hora, voz }
  const silenciados = new Set();   // tras el pánico, hasta que el móvil pare él mismo

  const acotado = (valor, minimo, maximo, porDefecto) => (Number.isFinite(Number(valor)) ? Math.max(minimo, Math.min(maximo, Number(valor))) : porDefecto);

  // Los mandos, de 0..1 al aparato: el corte de 90 Hz a 6 kHz (exponencial, como el potenciómetro), la resonancia
  // en dB de la Q del biquad (en Web Audio la Q del paso bajo va en dB: 18 dB ya chilla), la envolvente como cuántas
  // veces abre el pico sobre el corte, y la caída de la envolvente de 60 ms a 1,2 s.
  const corteHz = (mando) => 90 * 2 ** (mando * 6.1);
  const resonanciaDb = (mando, tope = 18) => 0.5 + mando * tope;
  const aperturaDelPico = (mando) => 1 + mando * 7;
  const caidaS = (mando) => 0.06 * 20 ** mando;

  function mandosSaneados(mandos, anteriores) {
    const base = anteriores || { corte: 0.35, resonancia: 0.6, envolvente: 0.55, caida: 0.35 };
    return {
      corte: acotado(mandos && mandos.corte, 0, 1, base.corte),
      resonancia: acotado(mandos && mandos.resonancia, 0, 1, base.resonancia),
      envolvente: acotado(mandos && mandos.envolvente, 0, 1, base.envolvente),
      caida: acotado(mandos && mandos.caida, 0, 1, base.caida),
    };
  }

  const desplazamientoSaneado = (valor) => (Number.isInteger(Number(valor)) ? Math.max(0, Math.min(7, Number(valor))) : 0);

  function pasosSaneados(pasos) {
    if (!Array.isArray(pasos)) return [];
    const limpios = Array.from({ length: PASOS }, (_vacio, indice) => {
      const paso = pasos[indice];
      if (!paso || !Number.isInteger(paso.g) || paso.g < 0 || paso.g >= PELDANOS) return null;
      return { g: paso.g, a: paso.a === true, s: paso.s === true, o: [-1, 0, 1].includes(paso.o) ? paso.o : 0 };
    });
    return limpios.some(Boolean) ? limpios : [];
  }

  /** La nota midi de un paso: su peldaño en la escala que suena, encima de la tónica en Do2-Si2. */
  function notaDelPaso(paso, transporte, tonicaDeLaVoz = NOTA_DE_LA_TONICA) {
    const reloj = window.MandoMovil.makina;
    const escala = reloj.escalaViva();
    const grados = escala.grados;
    const tonica = ((escala.tonica % 12) + 12) % 12;
    const octavas = Math.floor(paso.g / grados.length);
    return tonicaDeLaVoz + tonica + grados[paso.g % grados.length] + 12 * (octavas + paso.o) + transporte;
  }

  const frecuenciaDe = (midi) => 440 * 2 ** ((midi - 69) / 12);

  /** La onda y el color de la 303: los de la canción, o la sierra o la cuadrada pelada. */
  function colorDeLaOnda(onda, tipoDeVoz) {
    // La mono no hereda la 303 de la canción: sierra (o cuadrada) con su sub, poco drive.
    if (tipoDeVoz === 'mono') return { forma: onda === 'cuadrada' ? 'square' : 'sawtooth', detune: 0, drive: 0.08, sub: VOCES.mono.sub };
    const deLaCancion = typeof window.getInstrumentConfig === 'function' ? (window.getInstrumentConfig('acid') || {}) : {};
    const drive = Number.isFinite(Number(deLaCancion.drive)) ? Number(deLaCancion.drive) : 0.2;
    if (onda === 'cuadrada') return { forma: 'square', detune: 0, drive, sub: 0 };
    if (onda === 'sierra') return { forma: 'sawtooth', detune: 0, drive, sub: 0 };
    return {
      forma: deLaCancion.wave1 === 'square' ? 'square' : 'sawtooth',
      detune: Number(deLaCancion.detune) || 0,
      drive,
      sub: Math.max(0, Math.min(0.4, Number(deLaCancion.subGain) || 0)),
    };
  }

  function curvaDeDrive(cantidad) {
    const muestras = 1024;
    const curva = new Float32Array(muestras);
    const empuje = 1 + cantidad * 8;
    for (let indice = 0; indice < muestras; indice += 1) {
      const entrada = (indice / (muestras - 1)) * 2 - 1;
      curva[indice] = Math.tanh(entrada * empuje) / Math.tanh(empuje);
    }
    return curva;
  }

  // EL PEDAL: va DETRÁS del filtro (el chillido de la resonancia es lo que se rompe, como con el pedal en el suelo) y
  // DELANTE de la puerta, para que el volumen y la puerta de cada nota sigan mandando aunque el pedal recorte. La curva
  // es asimétrica (un lado recorta antes: los pares del transistor) y lleva un paso alto que quita el continuo que eso
  // deja y un paso bajo que es el «tono» del pedal. Sin pedal ese camino ni se conecta.
  const TONO_DEL_PEDAL_HZ = 4200;
  const NIVEL_DEL_PEDAL = 0.5;    // la señal recortada tiene más energía que la limpia: se compensa
  function curvaDelPedal() {
    const muestras = 2048;
    const curva = new Float32Array(muestras);
    for (let indice = 0; indice < muestras; indice += 1) {
      const entrada = (indice / (muestras - 1)) * 2 - 1;
      curva[indice] = entrada >= 0 ? Math.tanh(3 * entrada) / Math.tanh(3) : 0.85 * Math.tanh(2.2 * entrada) / Math.tanh(2.2);
    }
    return curva;
  }
  let curvaCompartidaDelPedal = null;
  const pedalSaneado = (valor) => acotado(valor, 0, 1, 0);

  function montarPedal(voz) {
    const { ctx } = voz;
    const empuje = ctx.createGain();
    const recorte = ctx.createWaveShaper();
    curvaCompartidaDelPedal = curvaCompartidaDelPedal || curvaDelPedal();
    recorte.curve = curvaCompartidaDelPedal;
    recorte.oversample = '4x';
    const sinContinuo = ctx.createBiquadFilter();
    sinContinuo.type = 'highpass';
    sinContinuo.frequency.value = 30;
    const tono = ctx.createBiquadFilter();
    tono.type = 'lowpass';
    tono.frequency.value = TONO_DEL_PEDAL_HZ;
    const humedo = ctx.createGain();
    humedo.gain.value = 0;
    empuje.connect(recorte).connect(sinContinuo).connect(tono).connect(humedo).connect(voz.puerta);
    return { empuje, humedo, conectado: false };
  }

  /** Cuánto pedal: el limpio baja lo que sube el roto, y el empuje crece con el mando (de casi limpio a recorte duro). */
  function ponerPedal(voz, pedal) {
    const ahora = voz.ctx.currentTime;
    if (pedal > 0 && !voz.pedal) voz.pedal = montarPedal(voz);
    if (voz.pedal) {
      if (pedal > 0 && !voz.pedal.conectado) { voz.cascada.connect(voz.pedal.empuje); voz.pedal.conectado = true; }
      voz.pedal.empuje.gain.setTargetAtTime(1 + pedal * 12, ahora, 0.02);
      voz.pedal.humedo.gain.setTargetAtTime(pedal * NIVEL_DEL_PEDAL, ahora, 0.02);
      if (pedal === 0 && voz.pedal.conectado) {
        // Se desconecta cuando el húmedo ya ha bajado: al momento daría un chasquido.
        const pedalDeLaVoz = voz.pedal;
        setTimeout(() => {
          if (voz.valorDelPedal === 0 && pedalDeLaVoz.conectado) {
            try { voz.cascada.disconnect(pedalDeLaVoz.empuje); } catch (error) { window.RedDeFallos?.anotar?.(error, 'el pedal de la 303 ya estaba suelto'); }
            pedalDeLaVoz.conectado = false;
          }
        }, 200);
      }
    }
    voz.seco.gain.setTargetAtTime(1 - pedal, ahora, 0.02);
    voz.valorDelPedal = pedal;
  }

  function montarVoz(ctx, destino, onda, tipoDeVoz = '303') {
    const color = colorDeLaOnda(onda, tipoDeVoz);
    const oscilador = ctx.createOscillator();
    oscilador.type = color.forma;
    oscilador.detune.value = color.detune;
    const sub = color.sub > 0 ? ctx.createOscillator() : null;
    const nivelDelSub = sub ? ctx.createGain() : null;
    const drive = ctx.createWaveShaper();
    drive.curve = curvaDeDrive(color.drive);
    drive.oversample = '2x';
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    const cascada = ctx.createBiquadFilter();   // el «ladder»: dos etapas de 12 dB, la resonancia en la primera
    cascada.type = 'lowpass';
    cascada.Q.value = 0.55;
    const puerta = ctx.createGain();
    puerta.gain.value = 0;
    oscilador.connect(drive);
    if (sub) {
      sub.type = 'square';
      nivelDelSub.gain.value = color.sub;
      sub.connect(nivelDelSub).connect(drive);
      sub.start();
    }
    const seco = ctx.createGain();
    drive.connect(filtro).connect(cascada).connect(seco).connect(puerta).connect(destino);
    oscilador.start();
    return { ctx, oscilador, sub, filtro, cascada, seco, puerta, pedal: null, valorDelPedal: 0, onda, tipoDeVoz, abierta: false, midi: null, deslizaHastaLaSiguiente: false, destino, detuneBase: color.detune };
  }

  function desmontarVoz(voz) {
    if (!voz) return;
    const ahora = voz.ctx.currentTime;
    try {
      voz.puerta.gain.cancelScheduledValues(ahora);
      voz.puerta.gain.setTargetAtTime(0, ahora, 0.02);
      voz.oscilador.stop(ahora + 0.2);
      if (voz.sub) voz.sub.stop(ahora + 0.2);
    } catch (error) {
      window.RedDeFallos?.anotar?.(error, 'la 303 del mando ya estaba parada');
    }
  }

  function ponerMandos(voz, mandos, cuando) {
    const nyquist = voz.ctx.sampleRate / 2 - 200;
    const corte = Math.min(nyquist, corteHz(mandos.corte));
    voz.filtro.Q.setTargetAtTime(resonanciaDb(mandos.resonancia, VOCES[voz.tipoDeVoz].resonancia), cuando, 0.02);
    // Fuera de una nota el corte reposa donde dice el mando; dentro, la envolvente lo devuelve allí al caer.
    if (!voz.abierta) {
      voz.filtro.frequency.setTargetAtTime(corte, cuando, 0.02);
      voz.cascada.frequency.setTargetAtTime(corte, cuando, 0.02);
    }
  }

  /**
   * Los mandos que suenan en este paso: los del móvil, con el MOTION encima (si ese mando se grabó, manda la
   * grabación) y la palanca abriendo el filtro (el corte sube hacia arriba del todo con el bender).
   */
  function mandosEfectivos(linea, paso) {
    const efectivos = { ...linea.mandos };
    const motion = linea.motion;
    if (motion) {
      for (const mando of ['corte', 'resonancia', 'envolvente', 'caida']) {
        const grabado = motion[mando] && motion[mando][((paso % motion.pasos) + motion.pasos) % motion.pasos];
        if (Number.isFinite(grabado)) efectivos[mando] = grabado;
      }
    }
    const filtro = linea.bender ? linea.bender.filtro : 0;
    if (filtro > 0) efectivos.corte = efectivos.corte + (1 - efectivos.corte) * 0.8 * filtro;
    return efectivos;
  }

  function doblarLaVoz(voz, tono) {
    const ahora = voz.ctx.currentTime;
    voz.oscilador.detune.setTargetAtTime(voz.detuneBase + tono * CENTS_DEL_BENDER, ahora, 0.015);
    if (voz.sub) voz.sub.detune.setTargetAtTime(tono * CENTS_DEL_BENDER, ahora, 0.015);
  }

  function motionSaneado(motion) {
    if (!motion || !PASOS_DE_MOTION.includes(Number(motion.pasos))) return null;
    const pasos = Number(motion.pasos);
    const limpio = { pasos };
    let alguno = false;
    for (const mando of ['corte', 'resonancia', 'envolvente', 'caida']) {
      if (!Array.isArray(motion[mando])) continue;
      limpio[mando] = Array.from({ length: pasos }, (_vacio, indice) => {
        const valor = motion[mando][indice];
        return valor === null || valor === undefined || !Number.isFinite(Number(valor)) ? null : Math.max(0, Math.min(1, Number(valor)));
      });
      if (limpio[mando].some((valor) => valor !== null)) alguno = true;
    }
    return alguno ? limpio : null;
  }

  function tocarPaso(linea, momento) {
    const pasoEnCompas = momento.pasoEnCompas;
    const paso = linea.pasos[pasoEnCompas];
    const voz = linea.voz;
    const cuando = momento.cuando;
    const nyquist = voz.ctx.sampleRate / 2 - 200;
    if (!paso) {
      // Un silencio cierra la puerta si la nota anterior deslizaba hacia él.
      if (voz.abierta && voz.deslizaHastaLaSiguiente) {
        voz.puerta.gain.setTargetAtTime(0, cuando, 0.012);
        voz.abierta = false;
        voz.deslizaHastaLaSiguiente = false;
      }
      return;
    }
    const comoSuena = VOCES[linea.tipoDeVoz];
    const midi = notaDelPaso(linea.desplazamiento ? { ...paso, g: paso.g + linea.desplazamiento } : paso, linea.transporte, comoSuena.tonica);
    const deslizando = voz.abierta && voz.deslizaHastaLaSiguiente && voz.midi !== null;
    const frecuencia = Math.min(nyquist, frecuenciaDe(midi));
    const mandos = linea.efectivos || linea.mandos;
    const corte = Math.min(nyquist, corteHz(mandos.corte));
    const declarado = { inicio: 0.6, pico: aperturaDelPico(mandos.envolvente), caida: caidaS(mandos.caida) };
    const barrido = comoSuena.acento && window.Acento303 && typeof window.Acento303.barrido === 'function'
      ? window.Acento303.barrido({ tiempo: cuando, options: { acento303: paso.a, slideFromMidi: deslizando ? voz.midi : undefined }, targetMidi: midi, velocity: paso.a ? 1 : 0.5, ...declarado })
      : declarado;
    voz.puerta.gain.cancelScheduledValues(cuando);
    if (deslizando) {
      // El slide: la puerta sigue abierta y solo se mueve la altura. El filtro se queda donde estaba.
      voz.oscilador.frequency.setTargetAtTime(frecuencia, cuando, comoSuena.desliz);
      if (voz.sub) voz.sub.frequency.setTargetAtTime(frecuencia / 2, cuando, comoSuena.desliz);
    } else {
      voz.oscilador.frequency.setValueAtTime(frecuencia, cuando);
      if (voz.sub) voz.sub.frequency.setValueAtTime(frecuencia / 2, cuando);
      const pico = comoSuena.nivel * linea.nivel * (paso.a ? EXTRA_DEL_ACENTO : 1);
      voz.puerta.gain.setTargetAtTime(pico, cuando, 0.0015);
      for (const filtro of [voz.filtro, voz.cascada]) {
        filtro.frequency.cancelScheduledValues(cuando);
        filtro.frequency.setValueAtTime(Math.max(60, Math.min(nyquist, corte * barrido.inicio)), cuando);
        filtro.frequency.linearRampToValueAtTime(Math.max(80, Math.min(nyquist, corte * barrido.pico)), cuando + 0.004);
        filtro.frequency.setTargetAtTime(corte, cuando + 0.004, Math.max(0.02, barrido.caida) / 3);
      }
    }
    voz.abierta = true;
    voz.midi = midi;
    voz.deslizaHastaLaSiguiente = paso.s;
    // Sin slide, la puerta se cierra a algo más de medio paso. Con slide se queda abierta hasta la siguiente.
    if (!paso.s) {
      voz.puerta.gain.setTargetAtTime(0, cuando + momento.duracion * comoSuena.puerta, 0.01);
      voz.abierta = false;
    }
  }

  function alPaso(momento) {
    const ahora = Date.now();
    for (const [origen, linea] of lineas) {
      if (ahora - linea.hora > CADUCA_SIN_NOTICIAS_MS) { desmontarVoz(linea.voz); lineas.delete(origen); }
    }
    if (!lineas.size) { apagar(); return; }
    const reloj = window.MandoMovil.makina;
    const destino = reloj.salida('acid', momento.ctx, ENVIO_A_LA_REVERB);
    if (!destino) return;
    if (momento.sola) reloj.abrirSiNoHayMusica(momento.ctx);
    let algunaCallaElBajo = false;
    for (const linea of lineas.values()) {
      if (!linea.voz || linea.voz.ctx !== momento.ctx || linea.voz.destino !== destino || linea.voz.onda !== linea.onda) {
        desmontarVoz(linea.voz);
        linea.voz = montarVoz(momento.ctx, destino, linea.onda, linea.tipoDeVoz);
        ponerMandos(linea.voz, linea.mandos, momento.ctx.currentTime);
        if (linea.pedal > 0) ponerPedal(linea.voz, linea.pedal);
        if (linea.bender && linea.bender.tono) doblarLaVoz(linea.voz, linea.bender.tono);
      }
      // Con motion o con la palanca, los mandos de este paso pueden no ser los del móvil: se ponen en su hora.
      if (linea.motion || (linea.bender && linea.bender.filtro > 0)) {
        linea.efectivos = mandosEfectivos(linea, momento.paso);
        ponerMandos(linea.voz, linea.efectivos, momento.cuando);
      } else linea.efectivos = null;
      tocarPaso(linea, momento);
      if (linea.callaElBajo) algunaCallaElBajo = true;
    }
    if (algunaCallaElBajo) reloj.apartar(APORTE, { bajo: -1 }, momento.ctx);
    else reloj.devolver(APORTE);
  }

  function recibir(dato) {
    try {
      const reloj = window.MandoMovil && window.MandoMovil.makina;
      if (!reloj) return;
      const origen = reloj.origenDe(dato);
      const tipoDeVoz = vozDe(dato);
      const clave = claveDe(origen, tipoDeVoz);
      const linea = lineas.get(clave);
      const esParar = Array.isArray(dato.pasos) && dato.pasos.length === 0;
      if (esParar) silenciados.delete(origen);
      else if (silenciados.has(origen)) return;
      // Solo los mandos (mientras se giran): al momento, sin esperar al paso siguiente.
      if (!Array.isArray(dato.pasos)) {
        if (linea && dato.bender) {
          linea.bender = { tono: acotado(dato.bender.tono, -1, 1, 0), filtro: acotado(dato.bender.filtro, 0, 1, 0) };
          linea.hora = Date.now();
          if (linea.voz) {
            doblarLaVoz(linea.voz, linea.bender.tono);
            ponerMandos(linea.voz, mandosEfectivos(linea, 0), linea.voz.ctx.currentTime);
          }
        }
        if (linea && dato.motion !== undefined) { linea.motion = motionSaneado(dato.motion); linea.hora = Date.now(); }
        if (linea && dato.desplazamiento !== undefined) { linea.desplazamiento = desplazamientoSaneado(dato.desplazamiento); linea.hora = Date.now(); }
        if (linea && dato.pedal !== undefined) {
          linea.pedal = pedalSaneado(dato.pedal);
          linea.hora = Date.now();
          if (linea.voz) ponerPedal(linea.voz, linea.pedal);
        }
        if (linea && dato.mandos) {
          linea.mandos = mandosSaneados(dato.mandos, linea.mandos);
          linea.hora = Date.now();
          if (linea.voz) ponerMandos(linea.voz, linea.mandos, linea.voz.ctx.currentTime);
        }
        return;
      }
      const pasos = pasosSaneados(dato.pasos);
      if (!pasos.length) {
        if (linea) desmontarVoz(linea.voz);
        lineas.delete(clave);
        if (!lineas.size) apagar();
        return;
      }
      const mandos = mandosSaneados(dato, linea && linea.mandos);
      const nueva = {
        origen,
        tipoDeVoz,
        pasos,
        mandos,
        onda: ['cancion', 'sierra', 'cuadrada'].includes(dato.onda) ? dato.onda : 'cancion',
        transporte: [-12, 0, 12].includes(Number(dato.transporte)) ? Number(dato.transporte) : 0,
        desplazamiento: dato.desplazamiento !== undefined ? desplazamientoSaneado(dato.desplazamiento) : (linea ? linea.desplazamiento : 0),
        nivel: acotado(dato.nivel, 0, 1, 0.8),
        pedal: dato.pedal !== undefined ? pedalSaneado(dato.pedal) : (linea ? linea.pedal : 0),
        callaElBajo: typeof dato.callaElBajo === 'boolean' ? dato.callaElBajo : VOCES[tipoDeVoz].callaElBajo,
        hora: Date.now(),
        voz: linea ? linea.voz : null,
        // La palanca y el motion no viajan con la línea: siguen hasta que el móvil los cambie.
        bender: linea ? linea.bender : null,
        motion: dato.motion !== undefined ? motionSaneado(dato.motion) : (linea ? linea.motion : null),
        efectivos: null,
      };
      lineas.set(clave, nueva);
      if (nueva.voz) {
        ponerMandos(nueva.voz, mandos, nueva.voz.ctx.currentTime);
        if (nueva.voz.valorDelPedal !== nueva.pedal) ponerPedal(nueva.voz, nueva.pedal);
      }
      reloj.suscribir('acid', alPaso);
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'la 303 del mando');
    }
  }

  /** Sin líneas: la voz se desmonta, el reloj la suelta y el bajo de Ravero vuelve. */
  function apagar() {
    for (const linea of lineas.values()) desmontarVoz(linea.voz);
    lineas.clear();
    const reloj = window.MandoMovil && window.MandoMovil.makina;
    if (!reloj) return;
    reloj.soltar('acid');
    reloj.devolver(APORTE);
  }

  /** Pánico: todo callado, y quien tocaba no vuelve hasta que pare él. */
  function callar() {
    for (const linea of lineas.values()) silenciados.add(linea.origen);
    apagar();
  }

  function iniciar() {
    const p = window.MandoMovil;
    if (!p || !p.extensiones) return;
    p.extensiones.acid = { recibir, soltar: () => {} };
    // Solo para las capacidades: el móvil enseña la voz mono si este Ravero la entiende (los mensajes van por `acid`).
    p.extensiones['acid-mono'] = { recibir: () => {}, soltar: () => {} };
    p.acid = {
      recibir, callar, cuantas: () => lineas.size, notaDelPaso, mandosDe: (origen, voz) => (lineas.get(claveDe(origen, voz)) || {}).mandos || null,
      // Para las sondas: lo que suena de verdad en una línea (mandos con motion y palanca, y el detune de la palanca).
      __estado: () => [...lineas.values()].map((linea) => ({ voz: linea.tipoDeVoz, midi: linea.voz ? linea.voz.midi : null, efectivos: linea.efectivos, motion: Boolean(linea.motion), bender: linea.bender, detune: linea.voz ? linea.voz.oscilador.detune.value : null, corteHz: linea.voz ? linea.voz.filtro.frequency.value : null, pedal: linea.voz ? linea.voz.valorDelPedal : null, pedalConectado: Boolean(linea.voz && linea.voz.pedal && linea.voz.pedal.conectado) })),
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
