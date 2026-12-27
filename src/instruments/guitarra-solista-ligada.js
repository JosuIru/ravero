/**
 * GUITARRA SOLISTA LIGADA (2026-10-06)
 * ============================================================================
 * El usuario: «las guitarras suenan como notas sueltas, como golpes en la cuerda, les falta cuerpo y
 * conexión: ta ta ra ta ta en vez de tatatararata». Medido en el render de metal con guitar_lead a solo:
 * cada nota sonaba ~120 ms y caía 15-25 dB antes de la siguiente. La escritura ya encadenaba (74-89 %
 * de los ataques a ≤2 pasos); el que troceaba era el disparo. Tres piezas, las tres solo para la pista
 * `guitar_lead` con banco eléctrico — la rítmica, el doble y los acordes siguen sonando libres:
 *
 *   · UNA CUERDA: la nota nueva apaga la anterior (el dedo que pisa la siguiente), como el corte de
 *     solista monofónico de los vientos (trigger-one-shot). Sin él, el sostén de abajo montaría las notas.
 *     El sostén mínimo lo pone track-step-trigger (GUITARRA_SOLISTA_SOSTEN_SEC, def 0,6 s).
 *   · HAMMER-ON / PULL-OFF: la nota nueva se martillea o se tira sobre la cuerda que aún suena, sin
 *     púa: entra por el cuerpo de la muestra, con ataque de dedo y un pico algo más suave (el sostén
 *     no, o volverían los huecos). A 1-5 semitonos (más es cambio de posición) y en una de cada dos o
 *     tres: el guitarrista alterna púa y ligado. Sin glisado: un hammer-on salta. El slide escrito
 *     (`slideFromMidi`) es otro gesto y se respeta. Medido en vivo, 70 s: ~33 % de notas ligadas.
 *   · EL DOBLAJE L/R también se apaga: tiene su propia envolvente.
 *
 * Knobs: window.GUITARRA_SOLISTA_LIGADA = false (todo) · GUITARRA_HAMMER_ON_DOSIS.
 * Contador: state.__hammerOnStats.ligadas.
 * Un namespace: window.GuitarraSolistaLigada = { esSolistaLigada, ligaConHammerOn, apagarDoblaje }.
 */
(function () {
  'use strict';

  const BANCO_ELECTRICO = /(guitar-electric|distorted)/;
  const SALTO_MAXIMO_DE_MANO = 5;

  /** ¿Esta pista con este banco es la solista eléctrica que toca en una cuerda? */
  function esSolistaLigada(pista, banco) {
    return window.GUITARRA_SOLISTA_LIGADA !== false
      && String(pista || '').toLowerCase() === 'guitar_lead'
      && BANCO_ELECTRICO.test(String(banco || '').toLowerCase());
  }

  /**
   * ¿La nota entra ligada (hammer-on o pull-off) a la anterior de la solista?
   * `vozPrevia` es la entrada de window.__vozSolista de esa pista y banco ({inicio, fin, midi}).
   */
  function ligaConHammerOn({ vozPrevia, midi, time, pista, banco, slideFromMidi }) {
    if (!esSolistaLigada(pista, banco)) return false;
    if (!vozPrevia || !Number.isFinite(vozPrevia.inicio)) return false;
    if (time - vozPrevia.inicio <= 0.03 || vozPrevia.fin < time - 0.02) return false; // simultánea, o ya calló
    const salto = Math.abs(Number(midi) - Number(vozPrevia.midi));
    if (salto < 1 || salto > SALTO_MAXIMO_DE_MANO || Number(slideFromMidi) > 0) return false;
    const dosis = Number.isFinite(Number(window.GUITARRA_HAMMER_ON_DOSIS)) ? Number(window.GUITARRA_HAMMER_ON_DOSIS) : 0.55;
    const azar = window.AzarDeAudio && typeof window.AzarDeAudio.tirar === 'function' ? window.AzarDeAudio.tirar() : Math.random();
    if (azar >= dosis) return false;
    const estado = window.state;
    if (estado) {
      const cuenta = estado.__hammerOnStats || (estado.__hammerOnStats = { ligadas: 0 });
      cuenta.ligadas += 1;
    }
    return true;
  }

  /** Lo que suena con la nota ligada y no es su voz principal (doblaje L/R de la guitarra y voces de sección, que entran
   *  a milisegundos y ocupan el registro de la anterior) se apaga con ella, con el mismo cierre. */
  function apagarDoblaje(previa, time, cierre) {
    if (!previa) return;
    apagarVoz(previa.gainDoble, previa.sourceDoble, time, cierre);
    for (const acompanante of previa.acompanantes || []) {
      apagarVoz(acompanante.gain, acompanante.source, time, cierre);
      apagarDoblaje(acompanante, time, cierre);
    }
  }

  function apagarVoz(gainDeLaVoz, sourceDeLaVoz, time, cierre) {
    if (!gainDeLaVoz || !sourceDeLaVoz) return;
    try {
      const ganancia = gainDeLaVoz.gain;
      if (typeof ganancia.cancelAndHoldAtTime === 'function') ganancia.cancelAndHoldAtTime(time);
      else {
        ganancia.cancelScheduledValues(time);
        ganancia.setValueAtTime(Math.max(0.0001, ganancia.value), time);
      }
      ganancia.exponentialRampToValueAtTime(0.0001, time + cierre);
      sourceDeLaVoz.stop(time + cierre + 0.01);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'apagar el doblaje de la guitarra solista');
    }
  }

  window.GuitarraSolistaLigada = { esSolistaLigada, ligaConHammerOn, apagarDoblaje };
})();
