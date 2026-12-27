/**
 * MANDO MÓVIL — EL OMNICHORD: UNA TIRA DE CUERDAS QUE SIEMPRE ESTÁ EN EL ACORDE (2026-10-30)
 * ==========================================================================================
 * El Omnichord de Suzuki (1981): se pisa un botón de acorde y la otra mano roza una placa; cada punto de
 * la placa es una nota de ese acorde. No hay nota mala. Aquí va mejor que el original porque Ravero sabe
 * qué acorde suena: sin pisar nada, la tira sigue a la canción.
 *
 *   {tipo:"cuerda", cuerda, nivel, velocidad, sonido, acorde?}
 *     cuerda     0..CUERDAS-1, de grave a agudo: la enésima nota del acorde contando hacia arriba
 *     sonido     "omnichord" (sintetizado aquí) o un sonido del teclado (mando-teclado-sonido.js)
 *     acorde     de 0 a 11 con la raíz primero: el botón pisado. Sin él, el que suena al LLEGAR el
 *                mensaje: el acorde se decide aquí y no en el móvil para que la red nunca toque el anterior.
 *
 * Las cuerdas son punteadas: cada mensaje es una nota entera que se apaga sola. Por eso no hay «soltar» ni
 * nada que se quede sonando si el móvil se va.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const CUERDAS = 12;               // contrato con el móvil (mando-ravero/src/mando/omnichord.ts)
  const NOTA_MAS_GRAVE = 52;        // Mi3: por encima del bajo, para no embarrar la mezcla
  const NOTA_MAS_AGUDA = 100;       // un acorde de dos notas no sube seis octavas: las de arriba se pliegan
  const NIVEL_MAXIMO = 0.2;
  const COLA_SEGUNDOS = 1.1;        // constante de tiempo de la voz sintetizada: suena unos 3 s, como la placa original
  const SEGUNDOS_DE_VOZ = 3.5;      // ninguna voz, tampoco un banco con bucle, sigue después de esto
  const ENVIO_A_LA_REVERB = 0.4;
  const voces = new Set();          // las voces sintetizadas que suenan: el pánico las calla
  const apagadosDelBanco = new Map();   // midi → temporizador que suelta la voz de banco

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  const hercios = (nota) => 440 * Math.pow(2, (nota - 69) / 12);

  function acordeValido(acorde) {
    if (!Array.isArray(acorde) || acorde.length < 2 || acorde.length > 6) return null;
    return acorde.every((nota) => Number.isInteger(nota) && nota >= 0 && nota < 12) ? acorde : null;
  }

  /** El acorde que suena; si nadie lo publica (electrónica parada, canción sin banda), el de reposo de la tonalidad. */
  function acordeVivo() {
    const voz = puente().voz;
    if (!voz) return null;
    return voz.acorde() || voz.notasDelRobot().slice(0, -1).map((nota) => nota % 12);
  }

  /** La enésima nota del acorde hacia arriba, desde la primera nota suya que cabe en la tira. */
  function notaDeLaCuerda(acorde, cuerda) {
    const hacia = (nota) => (((nota - NOTA_MAS_GRAVE) % 12) + 12) % 12;
    const ordenado = [...new Set(acorde)].sort((nota, otra) => hacia(nota) - hacia(otra));
    const octavas = Math.floor(cuerda / ordenado.length);
    let nota = NOTA_MAS_GRAVE + hacia(ordenado[cuerda % ordenado.length]) + 12 * octavas;
    while (nota > NOTA_MAS_AGUDA) nota -= 12;
    return nota;
  }

  // La placa del original era un órgano de transistores con un decaimiento: seno, algo de triángulo y un
  // brillo a la octava que se apaga antes que el cuerpo. Eso es lo que la hace sonar a campana y no a sinte.
  function tocarSintetizada(ctx, nota, nivel, velocidad, cuando = ctx.currentTime, id = null) {
    const ahora = cuando;
    // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
    const deSiempre = () => puente().continuo.salida(ctx, ENVIO_A_LA_REVERB);
    const salida = puente().sonidoPropio ? puente().sonidoPropio.salidaPara(ctx, id, 'omnichord', deSiempre) : deSiempre();
    const volumen = ctx.createGain();
    const pico = Math.max(0.0002, NIVEL_MAXIMO * nivel * (0.55 + 0.45 * velocidad));
    volumen.gain.setValueAtTime(0.0001, ahora);
    volumen.gain.exponentialRampToValueAtTime(pico, ahora + 0.004);
    volumen.gain.setTargetAtTime(0.0001, ahora + 0.004, COLA_SEGUNDOS);
    volumen.connect(salida);
    const brillo = ctx.createGain();
    brillo.gain.setValueAtTime(0.3 * velocidad, ahora);
    brillo.gain.setTargetAtTime(0.0001, ahora, 0.12);
    brillo.connect(volumen);
    const osciladores = [
      { forma: 'sine', multiplo: 1, destino: volumen },
      { forma: 'triangle', multiplo: 1, destino: volumen },
      { forma: 'sine', multiplo: 2, destino: brillo },
    ].map(({ forma, multiplo, destino }) => {
      const oscilador = ctx.createOscillator();
      oscilador.type = forma;
      oscilador.frequency.value = hercios(nota) * multiplo;
      oscilador.connect(destino);
      oscilador.start(ahora);
      oscilador.stop(ahora + SEGUNDOS_DE_VOZ);
      return oscilador;
    });
    const voz = { volumen, salida, ctx };
    voces.add(voz);
    osciladores[0].onended = () => {
      voces.delete(voz);
      try { salida.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'ya suelta'); }
    };
  }

  function tocarDelBanco(nota, sonido, nivel, velocidad, origen) {
    const teclado = window.MandoTecladoSonido;
    if (!teclado || !teclado.sonidoValido(sonido) || !teclado.tocar(nota, sonido, nivel, velocidad, null, origen, undefined, { canalDe: 'omnichord', movil: origen && origen.id })) return false;
    clearTimeout(apagadosDelBanco.get(nota));
    apagadosDelBanco.set(nota, setTimeout(() => {
      apagadosDelBanco.delete(nota);
      teclado.soltar(nota);
    }, SEGUNDOS_DE_VOZ * 1000));
    return true;
  }

  function recibir(dato) {
    const cuerda = Number(dato.cuerda);
    const nivel = Number(dato.nivel);
    const velocidad = Number(dato.velocidad);
    if (!Number.isInteger(cuerda) || cuerda < 0 || cuerda >= CUERDAS || !Number.isFinite(nivel)) return;
    const ctx = contexto();
    if (!ctx) return;
    try {
      const acorde = acordeValido(dato.acorde) || acordeVivo();
      if (!acorde || !acorde.length) return;
      const nota = notaDeLaCuerda(acorde, cuerda);
      const fuerza = Number.isFinite(velocidad) ? Math.max(0, Math.min(1, velocidad)) : 0.7;
      // Banco sin cargar: la misma cuerda suena sintetizada. La primera pasada nunca se queda muda.
      if (dato.sonido !== 'omnichord' && tocarDelBanco(nota, dato.sonido, nivel, fuerza, dato.origen)) return;
      tocarSintetizada(ctx, nota, Math.max(0, Math.min(1, nivel)), fuerza, undefined, dato.origen && dato.origen.id);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'el omnichord del mando');
    }
  }

  function callar() {
    for (const voz of voces) {
      voz.volumen.gain.cancelScheduledValues(voz.ctx.currentTime);
      voz.volumen.gain.setTargetAtTime(0.0001, voz.ctx.currentTime, 0.03);
    }
    for (const [nota, temporizador] of apagadosDelBanco) {
      clearTimeout(temporizador);
      window.MandoTecladoSonido?.soltar(nota, 0.1);
    }
    apagadosDelBanco.clear();
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.cuerda = { recibir, soltar: () => {} };
    p.omnichord = { recibir, callar, notaDeLaCuerda, tocar: tocarSintetizada, cuantas: () => voces.size };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
