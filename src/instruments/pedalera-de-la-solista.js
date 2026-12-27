/**
 * LA PEDALERA DE LA SOLISTA (2026-11-04, el usuario sobre metal: «me chirrían las guitarras lead, es como que siempre
 * tiene la misma voz, no lleva pedalera o efectos o tonos más graves… frase aguda, respuesta atronadora»; y después:
 * «¿extendible a otros géneros con guitarra eléctrica? — extiende»).
 *
 * Medida la solista de metal sola: centroide clavado en 2,6-3 kHz toque la nota que toque, sin eco, sin sala propia
 * y con el mismo ampli que la rítmica en toda la canción: el verso, el estribillo y el solo sonaban con la misma voz.
 * Un guitarrista lleva pedales y los pisa por sección: delay a tempo que crece en el solo, wah a medio pedal en el
 * estribillo, chorus en el verso limpio, y limpia en el verso. Eso es lo que hay aquí, colgado del ampli compartido
 * de la pista solista (guitar_lead/lead) en los géneros donde la guitarra eléctrica es protagonista:
 *   · la voz: un pico de medios que se mueve por sección — el wah pisado a medio, no el barrido.
 *   · el eco a tempo: corchea con puntillo en los duros, corchea en rock, slapback (semicorchea) en blues y country;
 *     oscuro, con más cola en el solo y el final que en el verso.
 *   · el chorus: un delay corto modulado, solo donde es idioma — el verso de grunge, un toque en rock y country.
 *   · el drive por sección (driveDeLaSeccion): quién lo aplica es el ampli (trigger-one-shot) y solo en metal, que es
 *     el único con tope propio de solista; los demás ya llevan el pedal por sección de guitar-amp-tone.
 * Cada género tiene su BASE y las secciones la multiplican (SECCIONES): así un cambio de gusto es un número, no ocho.
 * El cambio entra con rampa de 0,3 s: pisar un pedal, no cambiar de guitarra.
 *
 * Sin knobs: se oye en Ravero y, si algo sobra, se ajusta BASES o SECCIONES (publicadas en el namespace). El tope de
 * drive de la solista de metal sí tiene knob, en trigger-one-shot (GUITAR_SOLISTA_METAL_DRIVE).
 */
(function () {
  'use strict';

  // Por género: nivel del eco, su cola (realimentación), la voz [Hz, dB], el tiempo del eco en fracción del pulso,
  // hasta dónde llega el eco (lowpass) y cuánto chorus. Solo los géneros listados montan pedalera.
  const BASES = {
    metal:    { eco: 0.14, cola: 0.30, voz: [1100, 3], tiempo: 0.75, oscuro: 2600, coro: 0 },
    hardrock: { eco: 0.12, cola: 0.28, voz: [1000, 2], tiempo: 0.75, oscuro: 3000, coro: 0 },
    rock:     { eco: 0.12, cola: 0.25, voz: [900, 2],  tiempo: 0.5,  oscuro: 3200, coro: 0.15 },
    // Grunge: el contraste es el género (guitar-amp-tone): verso limpio CON chorus, estribillo roto sin él.
    grunge:   { eco: 0.06, cola: 0.20, voz: [800, 1],  tiempo: 0.5,  oscuro: 2800, coro: 0.45 },
    punk:     { eco: 0.03, cola: 0.15, voz: [1200, 2], tiempo: 0.5,  oscuro: 3000, coro: 0 },
    funkrock: { eco: 0.08, cola: 0.20, voz: [1300, 3], tiempo: 0.5,  oscuro: 3000, coro: 0 },
    // Blues y country: slapback corto (una semicorchea, ~100-170 ms) casi sin cola; en country, brillante.
    blues:    { eco: 0.10, cola: 0.12, voz: [750, 2],  tiempo: 0.25, oscuro: 2400, coro: 0 },
    country:  { eco: 0.18, cola: 0.10, voz: [1500, 2], tiempo: 0.25, oscuro: 3500, coro: 0.10 },
  };
  // Por sección, multiplicadores sobre la base: eco, cola, voz (frecuencia), coro y drive (solo lo usa metal).
  const SECCIONES = {
    intro:     { eco: 0.85, cola: 1.0,  voz: 0.9,  coro: 1.0, drive: 0.75 },
    verse:     { eco: 0.7,  cola: 0.9,  voz: 0.85, coro: 1.0, drive: 0.80 },
    prechorus: { eco: 1.15, cola: 1.05, voz: 1.1,  coro: 0.8, drive: 0.95 },
    chorus:    { eco: 1.5,  cola: 1.2,  voz: 1.3,  coro: 0.3, drive: 1.00 },
    solo:      { eco: 2.3,  cola: 1.5,  voz: 1.6,  coro: 0.3, drive: 1.25 },
    bridge:    { eco: 1.3,  cola: 1.3,  voz: 1.0,  coro: 0.8, drive: 0.85 },
    breakdown: { eco: 1.0,  cola: 1.0,  voz: 0.75, coro: 1.0, drive: 0.70 },
    final:     { eco: 2.0,  cola: 1.3,  voz: 1.45, coro: 0.3, drive: 1.20 },
    outro:     { eco: 2.1,  cola: 1.6,  voz: 1.0,  coro: 0.8, drive: 0.80 },
  };
  const SECCION_POR_DEFECTO = { eco: 1.0, cola: 1.0, voz: 1.0, coro: 0.7, drive: 0.90 };
  const RAMPA_SEG = 0.3;
  const TOPE_DE_ECO = 0.5;
  const TOPE_DE_COLA = 0.6;
  const CORO_RETARDO_SEG = 0.012;
  const CORO_PROFUNDIDAD_SEG = 0.0025;
  const CORO_HZ = 0.6;

  function generoActual() { return String(window.state?.autoComposerGenre || '').toLowerCase(); }
  // La clave del ampli compartido es `g:guitar_lead:F` (sufijo F/L = cadena completa o ligera); el id de pista a secas,
  // `guitar_lead`. Medido 11-04: con `$` detrás del nombre la pedalera nunca montaba (y las etapas de solista tampoco).
  function esPistaSolista(pista) { return /(^|:)(guitar_lead|lead)(:|$)/.test(String(pista || '')); }
  function esSolistaDeMetal(pista) { return generoActual() === 'metal' && esPistaSolista(pista); }
  function esSolistaConPedalera(pista) { return Boolean(BASES[generoActual()]) && esPistaSolista(pista); }

  function seccionActual() { return String(window.state?.autoComposerBandSection || '').toLowerCase(); }
  function ajusteDeSeccion(seccion) { return SECCIONES[seccion] || SECCION_POR_DEFECTO; }

  // Cuánto drive lleva la solista en la sección actual, a partir de su tope: verso limpio, solo a fondo.
  function driveDeLaSeccion(base) {
    return Math.max(12, Math.min(95, Number(base) * ajusteDeSeccion(seccionActual()).drive));
  }

  function montar(ctx, amp, clave, outTarget) {
    if (!ctx || !amp || !outTarget || !esSolistaConPedalera(clave)) return;
    const salidaDelAmpli = amp.nodes.find((nodo) => nodo && nodo.__ngmRolAmp === 'post');
    if (!salidaDelAmpli) return;
    const base = BASES[generoActual()];
    try {
      salidaDelAmpli.disconnect(outTarget);
      const voz = ctx.createBiquadFilter();
      voz.type = 'peaking'; voz.frequency.value = base.voz[0]; voz.Q.value = 0.9; voz.gain.value = base.voz[1];
      salidaDelAmpli.connect(voz); voz.connect(outTarget);
      // El eco: envío → delay → oscuro → salida, y la cola de vuelta al delay.
      const envio = ctx.createGain();
      envio.gain.value = base.eco;
      const eco = ctx.createDelay(2);
      eco.delayTime.value = 0.3;
      const oscuro = ctx.createBiquadFilter();
      oscuro.type = 'lowpass'; oscuro.frequency.value = base.oscuro; oscuro.Q.value = 0.7;
      const cola = ctx.createGain();
      cola.gain.value = base.cola;
      voz.connect(envio); envio.connect(eco); eco.connect(oscuro); oscuro.connect(outTarget);
      oscuro.connect(cola); cola.connect(eco);
      const nodos = [voz, envio, eco, oscuro, cola];
      const pedalera = { ctx, voz, envio, eco, cola, coro: null, clave: '' };
      // El chorus: un retardo de 12 ms que un LFO lento mueve ±2,5 ms, mezclado con la señal seca.
      if (base.coro > 0) {
        const retardo = ctx.createDelay(0.05);
        retardo.delayTime.value = CORO_RETARDO_SEG;
        const lfo = ctx.createOscillator();
        lfo.type = 'sine'; lfo.frequency.value = CORO_HZ;
        const profundidad = ctx.createGain();
        profundidad.gain.value = CORO_PROFUNDIDAD_SEG;
        const mezcla = ctx.createGain();
        mezcla.gain.value = base.coro;
        lfo.connect(profundidad); profundidad.connect(retardo.delayTime);
        voz.connect(retardo); retardo.connect(mezcla); mezcla.connect(outTarget);
        try { lfo.start(); } catch (e) { window.RedDeFallos?.avisar(e, 'pedalera: lfo'); }
        nodos.push(retardo, lfo, profundidad, mezcla);
        pedalera.coro = mezcla;
      }
      nodos.forEach((nodo, indice) => { nodo.__ngmRolAmp = 'pedal-' + indice; });
      // En la lista del ampli: al reconstruirlo (cambio de destino o de pantalla) se desconectan con él.
      amp.nodes.push(...nodos);
      amp.pedalera = pedalera;
      ajustar(amp);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'la pedalera es un extra: nunca debe impedir que suene la solista');
    }
  }

  // Llamado por nota desde el ampli compartido: solo mueve algo cuando cambian sección, género o tempo.
  function ajustar(amp) {
    const pedalera = amp && amp.pedalera;
    if (!pedalera) return;
    const genero = generoActual();
    const base = BASES[genero];
    if (!base) return;
    const seccion = seccionActual();
    const bpm = Math.max(40, Number(window.state?.bpm) || 120);
    const clave = genero + ':' + seccion + ':' + Math.round(bpm);
    if (clave === pedalera.clave) return;
    pedalera.clave = clave;
    const ajuste = ajusteDeSeccion(seccion);
    const tiempoDelEco = Math.max(0.06, Math.min(1.5, (60 / bpm) * base.tiempo));
    const ahora = pedalera.ctx.currentTime;
    try {
      pedalera.voz.frequency.setTargetAtTime(base.voz[0] * ajuste.voz, ahora, RAMPA_SEG);
      pedalera.voz.gain.setTargetAtTime(base.voz[1] * (ajuste.voz >= 1 ? 1 + (ajuste.voz - 1) : 1), ahora, RAMPA_SEG);
      pedalera.envio.gain.setTargetAtTime(Math.min(TOPE_DE_ECO, base.eco * ajuste.eco), ahora, RAMPA_SEG);
      pedalera.cola.gain.setTargetAtTime(Math.min(TOPE_DE_COLA, base.cola * ajuste.cola), ahora, RAMPA_SEG);
      pedalera.eco.delayTime.setTargetAtTime(tiempoDelEco, ahora, RAMPA_SEG);
      if (pedalera.coro) pedalera.coro.gain.setTargetAtTime(base.coro * ajuste.coro, ahora, RAMPA_SEG);
    } catch (e) { window.RedDeFallos?.avisar(e, 'pedalera: ajustar'); }
  }

  window.PedaleraDeLaSolista = { esSolistaDeMetal, esSolistaConPedalera, driveDeLaSeccion, montar, ajustar, BASES, SECCIONES };
})();
