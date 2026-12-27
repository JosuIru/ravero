/**
 * MANDO MÓVIL — LOS EFECTOS SOBRE LA RADIO (2026-11-13)
 * =====================================================
 * Con el mando dentro de la radio del mismo móvil (mando-en-la-radio.js), los diales de Efectos movían los buses
 * del DIRECTO, que ahí no suenan. La radio llega ya mezclada, así que solo tiene sentido lo que se aplica a la
 * mezcla entera; aquí van los que más se notan, con la misma cuenta que en el directo
 * (MandoDesvio.pedidoEnCanal: el dial, el móvil que se mueve y los aportes):
 *   - Filtro: el de una mesa de DJ. Abajo cierra los agudos (hasta 4 octavas); arriba quita los graves.
 *   - Resonancia: afila el corte del filtro.
 *   - Eco y Espacio: un eco a corchea con puntillo del tempo de la radio; más arriba, más eco y más repeticiones.
 *   - Reverb (12-24, «una ruleta con reverb al tocar encima»): una sala con dos entradas. La ruleta de Efectos mete en
 *     ella la radio (y Espacio, un poco menos); la de Tocar, solo los instrumentos del móvil, que aquí sonaban secos
 *     porque la reverb del motor es de otro contexto. Se monta al pedirla y se desconecta cuando nadie la usa.
 *   - Bombeo (12-24): las mismas curvas del directo (mando-ritmo.js) sobre la rejilla del compás que SUENA. La
 *     batería ya viene en la mezcla: se hunde de 200 Hz para arriba, y el bombo conserva su cuerpo.
 *   - Picado (12-24): corta la mezcla entera, eco incluido, en la rejilla.
 *   - Graves, Medios y Agudos: las tres bandas del aislador del directo. Aquí no hay limitador detrás: al subir una,
 *     baja el conjunto lo que haga falta para no saturar.
 *   - Lo-fi, Jet y Saturación: la misma cadena del directo (mando-color.js), montada la primera vez que se pide.
 *   - El bombeo de la caja de ritmos: su bombo suena aparte, así que ahí sí se hunde la radio entera.
 *
 * La cadena va entre el volumen de la radio (masterGain) y el paso del mando (duckDelMando), así el plato y los
 * instrumentos del mando no se filtran con ella. Solo se monta la PRIMERA vez que alguien mueve uno de estos
 * diales: a quien no usa el mando, su radio no se la toca. Cada radio nueva (otro playbackCtx) la monta de nuevo.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const CADA_MS = 33;
  const FILTRO_TECHO_HZ = 18000;
  const FILTRO_OCTAVAS_ABAJO = 4;      // a tope abajo: 18 kHz → 1,1 kHz, sordo
  const FILTRO_PASO_ALTO_SUELO_HZ = 20;
  const FILTRO_OCTAVAS_ARRIBA = 7;     // a tope arriba: 20 Hz → 2,5 kHz, sin graves
  const RESONANCIA_MAXIMA = 11;
  const ECO_MAXIMO = 0.55;
  const SUAVIZADO_S = 0.03;
  const REVERB_SEGUNDOS = 2.2;
  const REVERB_CAIDA = 2.4;
  const REVERB_SIN_GRAVES_HZ = 220;    // el bombo y el bajo, fuera de la sala: si no, la mezcla se embarra
  // Medido con la radio de rock: con 0,8 la sala sonaba más que la canción (+5 dB en total, pico 1,03: saturaba).
  const REVERB_DE_LA_RADIO = 0.35;
  const REVERB_DE_LO_TUYO = 1.1;       // más que la radio: un golpe seco llena mucho menos la sala que la canción entera
  const REVERB_QUIETA_MS = 4000;       // lo que tarda en apagarse la cola antes de desconectarla (el convolver cuesta CPU)
  const BOMBEO_DESDE_HZ = 200;
  const BOMBEO_FONDO_DB = 14;          // la base de la curva: a tope hunde su 85 %, unos 12 dB

  // Montar un trozo para el hilo 200-500 ms: con los 150 ms del directo se perdía un pulso de cada ocho o diez.
  const ANTICIPO_DEL_RITMO_S = 0.6;
  // Las bandas del aislador (create-audio-graph.js) y el recorrido de sus ruletas (mando-desvio.js).
  const BANDAS = {
    graves: { tipo: 'lowshelf', hz: 250, pesoEnElPico: 1 },
    medios: { tipo: 'peaking', hz: 1000, q: 0.7, pesoEnElPico: 0.6 },
    agudos: { tipo: 'highshelf', hz: 3500, pesoEnElPico: 0.35 },
  };
  const BANDA_QUITA_DB = 40;
  const BANDA_SUBE_DB = 6;
  const COLORES = ['jet', 'lofi', 'saturacion'];

  let cadena = null;     // los nodos de montar()
  let sala = null;       // los nodos de montarLaSala()
  let bucle = 0;

  function radioQueSuena() {
    const radio = window.RadioEstado;
    return radio && radio.activo && radio.playbackCtx && radio.masterGain && radio.duckDelMando ? radio : null;
  }

  function pedido(clave) {
    const desvio = window.MandoDesvio;
    const valor = desvio && typeof desvio.pedidoEnCanal === 'function' ? Number(desvio.pedidoEnCanal(clave)) : 0;
    return Number.isFinite(valor) ? Math.max(-1, Math.min(1, valor)) : 0;
  }

  function montar(radio) {
    if (cadena && cadena.ctx === radio.playbackCtx && cadena.masterGain === radio.masterGain) return cadena;
    const ctx = radio.playbackCtx;
    const pasoBajo = ctx.createBiquadFilter();
    pasoBajo.type = 'lowpass';
    pasoBajo.frequency.value = Math.min(FILTRO_TECHO_HZ, ctx.sampleRate / 2 - 100);
    const pasoAlto = ctx.createBiquadFilter();
    pasoAlto.type = 'highpass';
    pasoAlto.frequency.value = FILTRO_PASO_ALTO_SUELO_HZ;
    const retraso = ctx.createDelay(2);
    const colorDelEco = ctx.createBiquadFilter();   // las repeticiones, sin graves: no embarran el bombo
    colorDelEco.type = 'highpass';
    colorDelEco.frequency.value = 300;
    const realimentacion = ctx.createGain();
    realimentacion.gain.value = 0.3;
    const mojado = ctx.createGain();
    mojado.gain.value = 0;
    const estante = ctx.createBiquadFilter();   // a 0 dB es la identidad
    estante.type = 'highshelf';
    estante.frequency.value = BOMBEO_DESDE_HZ;
    estante.gain.value = 0;
    const gravesDelTecnico = ctx.createBiquadFilter();   // a 0 dB, la identidad; las ruletas de Graves no lo tocan
    gravesDelTecnico.type = 'lowshelf';
    gravesDelTecnico.frequency.value = BANDAS.graves.hz;
    gravesDelTecnico.gain.value = 0;
    const golpeDeLaCaja = ctx.createGain();
    const bandas = {};
    for (const [nombre, banda] of Object.entries(BANDAS)) {   // a 0 dB, las tres son la identidad
      const filtroDeBanda = ctx.createBiquadFilter();
      filtroDeBanda.type = banda.tipo;
      filtroDeBanda.frequency.value = banda.hz;
      if (banda.q) filtroDeBanda.Q.value = banda.q;
      filtroDeBanda.gain.value = 0;
      bandas[nombre] = filtroDeBanda;
    }
    const sitioParaSubir = ctx.createGain();
    const antesDelColor = ctx.createGain();   // de aquí toma el color y resta el seco: entre los dos no puede haber nada
    const trasElColor = ctx.createGain();
    const corte = ctx.createGain();           // el picado suma sobre su 1
    const picado = ctx.createConstantSource();
    picado.offset.value = 0;
    picado.connect(corte.gain);
    picado.start();
    // masterGain → paso bajo → paso alto → bandas → color → (los dos bombeos | eco) → corte → el paso del mando.
    // El eco no bombea, como en el directo, pero sí se corta.
    radio.masterGain.disconnect(radio.duckDelMando);
    radio.masterGain.connect(pasoBajo);
    pasoBajo.connect(pasoAlto);
    pasoAlto.connect(bandas.graves);
    bandas.graves.connect(bandas.medios);
    bandas.medios.connect(bandas.agudos);
    bandas.agudos.connect(sitioParaSubir);
    sitioParaSubir.connect(antesDelColor);
    antesDelColor.connect(trasElColor);
    trasElColor.connect(gravesDelTecnico);
    gravesDelTecnico.connect(estante);
    estante.connect(golpeDeLaCaja);
    golpeDeLaCaja.connect(corte);
    corte.connect(radio.duckDelMando);
    trasElColor.connect(retraso);
    retraso.connect(colorDelEco);
    colorDelEco.connect(realimentacion);
    realimentacion.connect(retraso);
    retraso.connect(mojado);
    mojado.connect(corte);
    cadena = { ctx, masterGain: radio.masterGain, pasoBajo, pasoAlto, estante, golpeDeLaCaja, bombeo: { offset: estante.gain }, retraso, realimentacion, mojado,
      bandas, sitioParaSubir, antesDelColor, trasElColor, gravesDelTecnico, corte, picado, color: null };
    return cadena;
  }

  /** La rejilla de lo que suena, la misma de la Makina y los instrumentos (dondeSuena, mando-puente.js). */
  function rejillaDeLaRadio(pasosPorFigura) {
    const rejilla = window.MandoMovil?.dondeSuena?.()?.rejilla;
    return rejilla ? { ancla: rejilla.ancla, periodo: pasosPorFigura * rejilla.paso, anticipo: ANTICIPO_DEL_RITMO_S } : null;
  }

  /** La sala: la radio (tras el color) y lo que toca el móvil entran cada uno por su envío; sale junto a los instrumentos. */
  function montarLaSala(radio) {
    const { ctx, trasElColor } = montar(radio);
    if (sala && sala.ctx === ctx && sala.trasElColor === trasElColor) return sala;
    const deLosInstrumentos = window.MandoMovil?.dondeSuena?.()?.salida;
    const sinGraves = ctx.createBiquadFilter();
    sinGraves.type = 'highpass';
    sinGraves.frequency.value = REVERB_SIN_GRAVES_HZ;
    const convolucion = ctx.createConvolver();
    convolucion.buffer = window.createImpulseResponse(ctx, REVERB_SEGUNDOS, REVERB_CAIDA, { sinColaBajoDb: -50 });
    const envioDeLaRadio = ctx.createGain();
    envioDeLaRadio.gain.value = 0;
    const envioDeLoTuyo = ctx.createGain();
    envioDeLoTuyo.gain.value = 0;
    trasElColor.connect(envioDeLaRadio);
    if (deLosInstrumentos) deLosInstrumentos.connect(envioDeLoTuyo);
    envioDeLaRadio.connect(sinGraves);
    envioDeLoTuyo.connect(sinGraves);
    sinGraves.connect(convolucion);
    sala = { ctx, trasElColor, sinGraves, convolucion, envioDeLaRadio, envioDeLoTuyo, salida: radio.entradaDelMando, conectada: false, usadaEn: 0 };
    return sala;
  }

  function aplicarLaReverb(radio, deLaRadio, deLoTuyo) {
    const algo = deLaRadio > 0 || deLoTuyo > 0;
    if (!algo && !(sala && sala.conectada)) return;
    const { ctx, sinGraves, convolucion, envioDeLaRadio, envioDeLoTuyo, salida } = montarLaSala(radio);
    const ahoraMs = Date.now();
    if (algo) sala.usadaEn = ahoraMs;
    if (algo && !sala.conectada) {
      sinGraves.connect(convolucion);
      convolucion.connect(salida);
      sala.conectada = true;
    }
    envioDeLaRadio.gain.setTargetAtTime(Math.min(1, deLaRadio) * REVERB_DE_LA_RADIO, ctx.currentTime, SUAVIZADO_S);
    envioDeLoTuyo.gain.setTargetAtTime(Math.min(1, deLoTuyo) * REVERB_DE_LO_TUYO, ctx.currentTime, SUAVIZADO_S);
    if (!algo && ahoraMs - sala.usadaEn > REVERB_QUIETA_MS) {
      sinGraves.disconnect();
      convolucion.disconnect();
      sala.conectada = false;
    }
  }

  function aplicar() {
    const radio = radioQueSuena();
    if (!radio) return;
    const filtro = pedido('filtro');
    const resonancia = Math.max(0, pedido('resonancia'));
    const eco = Math.max(0, pedido('delay')) + 0.6 * Math.max(0, pedido('envios'));
    const reverb = Math.max(0, pedido('reverb')) + 0.6 * Math.max(0, pedido('envios'));
    aplicarLaReverb(radio, reverb, Math.max(0, pedido('reverbPropia')));
    const bombeo = pedido('bombeo');
    const picado = pedido('picado');
    const tono = { graves: pedido('graves'), medios: pedido('medios'), agudos: pedido('agudos') };
    const color = Object.fromEntries(COLORES.map((nombre) => [nombre, pedido(nombre)]));
    const algoMovido = filtro !== 0 || resonancia > 0 || eco > 0 || bombeo !== 0 || picado !== 0
      || Object.values(tono).some((valor) => valor !== 0) || Object.values(color).some((valor) => valor !== 0);
    if (!algoMovido && !(cadena && cadena.ctx === radio.playbackCtx)) return;   // sin tocar la radio de quien no usa el mando
    const { ctx, bombeo: fuenteDelBombeo, pasoBajo, pasoAlto, retraso, realimentacion, mojado } = montar(radio);
    const ahora = ctx.currentTime;
    const techo = Math.min(FILTRO_TECHO_HZ, ctx.sampleRate / 2 - 100);
    const corteBajo = filtro < 0 ? techo * 2 ** (filtro * FILTRO_OCTAVAS_ABAJO) : techo;
    const corteAlto = filtro > 0 ? FILTRO_PASO_ALTO_SUELO_HZ * 2 ** (filtro * FILTRO_OCTAVAS_ARRIBA) : FILTRO_PASO_ALTO_SUELO_HZ;
    const agudeza = 0.707 + resonancia * RESONANCIA_MAXIMA;
    pasoBajo.frequency.setTargetAtTime(corteBajo, ahora, SUAVIZADO_S);
    pasoAlto.frequency.setTargetAtTime(corteAlto, ahora, SUAVIZADO_S);
    // La resonancia afila el filtro que esté trabajando (el otro se queda plano).
    pasoBajo.Q.setTargetAtTime(filtro < 0 ? agudeza : 0.707, ahora, SUAVIZADO_S);
    pasoAlto.Q.setTargetAtTime(filtro > 0 ? agudeza : 0.707, ahora, SUAVIZADO_S);
    const cantidadDeEco = Math.min(1, eco);
    mojado.gain.setTargetAtTime(cantidadDeEco * ECO_MAXIMO, ahora, SUAVIZADO_S);
    realimentacion.gain.setTargetAtTime(0.3 + 0.3 * cantidadDeEco, ahora, SUAVIZADO_S);
    const paso = Number(window.RadioEstado.stepDur);
    if (paso > 0) retraso.delayTime.setTargetAtTime(Math.min(1.9, paso * 3), ahora, 0.1);
    window.MandoDesvio?.ritmo?.programar(fuenteDelBombeo, 'bombeo', bombeo, Math.abs(bombeo), BOMBEO_FONDO_DB, ctx, rejillaDeLaRadio);
    window.MandoDesvio?.ritmo?.programar(cadena.picado, 'picado', picado, Math.abs(picado), 1, ctx, rejillaDeLaRadio);
    aplicarElTono(tono, ahora);
    // Sus 25 nodos solo se crean si alguien los pide; después, quietos, él mismo se desconecta.
    if (!cadena.color && Object.values(color).some((valor) => valor !== 0)) {
      cadena.color = window.MandoDesvio?.color?.montar(ctx, { toma: cadena.antesDelColor, vuelta: cadena.trasElColor }) || null;
    }
    if (cadena.color) cadena.color.animar(color);
  }

  function aplicarElTono(tono, ahora) {
    let subidaEnElPico = 0;
    for (const [nombre, banda] of Object.entries(BANDAS)) {
      const decibelios = tono[nombre] * (tono[nombre] < 0 ? BANDA_QUITA_DB : BANDA_SUBE_DB);
      cadena.bandas[nombre].gain.setTargetAtTime(decibelios, ahora, SUAVIZADO_S);
      subidaEnElPico += Math.max(0, decibelios) * banda.pesoEnElPico;
    }
    cadena.sitioParaSubir.gain.setTargetAtTime(10 ** (-subidaEnElPico / 20), ahora, SUAVIZADO_S);
  }

  function iniciar() {
    if (bucle || !window.MandoMovil) return;
    bucle = setInterval(() => {
      try {
        aplicar();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'los efectos del mando sobre la radio');
      }
    }, CADA_MS);
    window.MandoMovil.efectosEnLaRadio = {
      /** El nodo que hunde el bombo de la caja de ritmos (mando-makina-ritmo.js), o null sin radio. */
      nodoDelBombeoDeLaCaja: () => { const radio = radioQueSuena(); return radio ? montar(radio).golpeDeLaCaja : null; },
      /** De dónde toma la canción el técnico y con qué le quita los graves (mando-tecnico-en-la-radio.js), o null sin radio. */
      nodosDelTecnico: () => { const radio = radioQueSuena(); if (!radio) return null; const { trasElColor, gravesDelTecnico } = montar(radio); return { toma: trasElColor, graves: gravesDelTecnico }; },
      estado: () => (cadena ? { montada: true, corteBajo: cadena.pasoBajo.frequency.value, corteAlto: cadena.pasoAlto.frequency.value, eco: cadena.mojado.gain.value, reverb: sala && sala.conectada ? { radio: sala.envioDeLaRadio.gain.value, loTuyo: sala.envioDeLoTuyo.gain.value } : null, bombeoDb: cadena.estante.gain.value, golpeDeLaCaja: cadena.golpeDeLaCaja.gain.value,
        picado: cadena.picado.offset.value, graves: cadena.bandas.graves.gain.value, color: cadena.color ? cadena.color.estado() : null } : { montada: false }),
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
