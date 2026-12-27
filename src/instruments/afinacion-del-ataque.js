/**
 * LA AFINACIÓN DEL ATAQUE (2026-11-22, el usuario en celta: «a veces desafina un poco entre frases», acordeón y a veces
 * flauta). `centsDeAfinacion` corrige cada grabación midiendo su BUCLE, que es lo que suena en una nota larga. Pero una
 * corchea de reel a 180 BPM dura 0,16 s y nunca llega al bucle: lo que se oye es el tramo del golpe al bucle, y ahí la
 * flauta de pico va +6…+12 c alta (La#4, Re5, Sol5, La#5) y el acordeón arranca −9…−12 c bajo (Si3, Re4). Cada uno por
 * su lado casi no se nota; en las frases en que la segunda voz celta va al UNÍSONO con el acordeón, los dos se separan
 * 15-25 c en las notas rápidas y baten — y en las largas vuelven a coincidir: el «a veces, entre frases».
 *
 * El manifest trae `centsDeAtaque` (scripts/audit/afinacion-fina.py --ataque) en las muestras cuyo ataque se aparta
 * ≥4 c de su cuerpo. Aquí solo se decide la velocidad de lectura: la nota arranca corregida por su ataque y llega a la
 * corrección del cuerpo, en rampa, cuando la muestra entra en su bucle (o a los 0,45 s de muestra si no tiene). El
 * detune no se toca: es de los gestos (vibrato, adornos, caídas), que siguen sumándose encima.
 * Sin knob propio: AFINA_CADA_MUESTRA = false apaga la corrección por muestra entera, cuerpo y ataque (para el A/B).
 */
(function () {
  'use strict';

  const SEGUNDOS_DE_MUESTRA_SIN_BUCLE = 0.45;   // el mismo tramo que mide afinacion-fina.py --ataque

  function activo() {
    return window.AFINA_CADA_MUESTRA !== false;
  }

  /** Segundos de muestra en que acaba el tramo del ataque: la entrada del bucle o, sin bucle, el tramo que mide la vara. */
  function finDelAtaqueSeg(inicioDelBucleSeg) {
    return Number.isFinite(inicioDelBucleSeg) && inicioDelBucleSeg > 0 ? Math.min(inicioDelBucleSeg, 1.5) : SEGUNDOS_DE_MUESTRA_SIN_BUCLE;
  }

  /**
   * Factor de velocidad con el que ARRANCA la nota (1 si su ataque no se aparta del cuerpo).
   * `desdeSeg`: por dónde entra la lectura. LA NOTA QUE NO EMPIEZA EN EL PRINCIPIO (2026-11-22, reel escocés): el violín
   * corto se salta el arranque lento del arco (hasta 0,28 s) y el ligado entra por el cuerpo (0,20 más): una corchea
   * ligada de reel empieza a leer en 0,48 s. Si la lectura entra ya en el bucle, el ataque no suena y no se corrige.
   */
  function factorDelArranque(centsDelAtaque, centsDelCuerpo, desdeSeg, inicioDelBucleSeg) {
    // OJO: sin campo llega null, y Number(null) es 0 —«ataque afinado»—, que DESHARÍA la corrección del cuerpo en todas
    // las muestras de todos los bancos (medido: la Fs4 de la flauta arrancaba +6,9 c). Solo vale un número de verdad.
    if (!activo() || typeof centsDelAtaque !== 'number' || !Number.isFinite(centsDelAtaque)) return 1;
    if (Number(desdeSeg) >= finDelAtaqueSeg(inicioDelBucleSeg)) return 1;
    // El reproductor ya descuenta el cuerpo; falta lo que el ataque se separa de él.
    const diferencia = Number(centsDelAtaque) - (Number(centsDelCuerpo) || 0);
    return Math.pow(2, -diferencia / 1200);
  }

  /**
   * Programa la llegada a la velocidad del cuerpo. Se llama DESPUÉS de fijar el arranque (y la costura de ligado, si
   * la hay): la rampa sale del último valor programado.
   * @param {{ velocidad: AudioParam, velocidadDelCuerpo: number, factor: number, inicio: number,
   *           inicioDelBucleSeg: number, velocidadDeLectura: number, desdeSeg?: number }} nota
   */
  function programarLlegadaAlCuerpo(nota) {
    if (!nota || !nota.velocidad || nota.factor === 1 || !Number.isFinite(nota.factor)) return;
    // Lo que FALTA de ataque desde donde entra la lectura (si entra en 0,48 s, el bucle llega 0,48 s antes).
    const segundosDeMuestra = Math.max(0.02, finDelAtaqueSeg(nota.inicioDelBucleSeg) - Math.max(0, Number(nota.desdeSeg) || 0));
    // Segundos de reloj: la muestra avanza a su velocidad de lectura.
    const llegada = nota.inicio + segundosDeMuestra / Math.max(0.05, Number(nota.velocidadDeLectura) || 1);
    try {
      nota.velocidad.linearRampToValueAtTime(Math.max(0.01, nota.velocidadDelCuerpo), llegada);
    } catch (error) {
      window.RedDeFallos?.avisar?.(error, 'noop');
    }
  }

  window.AfinacionDelAtaque = { factorDelArranque, programarLlegadaAlCuerpo };
})();
