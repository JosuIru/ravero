/**
 * LA NANA RECORDADA — en sueño, de vez en cuando, una canción de cuna que se reconoce a medias (2026-10-12)
 * ============================================================================
 * La dirección del usuario para sueño (07-29): «melodías místicas, que recuerden a canciones lejanas de
 * pueblos olvidados… añoranza, de volver… y también inquietante un poco». Y un pendiente suyo de entonces
 * que nunca se hizo: que de vez en cuando la flauta saque una frase LARGA y desarrollada, no notas sueltas.
 * En sueño pasaba lo contrario: el raleo (SUENO_DENSITY 0,4) deja el canto en anclas sueltas. No había
 * ninguna melodía que se pudiera RECORDAR.
 *
 * Esto es la frase larga, y es un recuerdo: el fragmento de una nana tradicional de dominio público,
 * tocado por la voz de sueño (el ney, el cello), lejos y despacio, sin ralear.
 *
 *   · SE RECUERDA EN EL MODO DE LA CASA. Las nanas se guardan como GRADOS de escala, no como alturas, y se
 *     cantan con la escala viva de sueño (eolia): Brahms en menor, «Frère Jacques» en menor —que es la
 *     marcha fúnebre de la Primera de Mahler—. Esa es la parte inquietante: la reconoces y está cambiada.
 *   · ESTÁ MEDIO BORRADA: ~1 de cada 6 notas del medio falta (el hueco se queda), la última se estira y se
 *     apaga, y la campana de velocidad emerge y se aleja. Un recuerdo, no una interpretación.
 *   · CUÁNDO: en ~1 de cada 5-6 tramos de la canción (nunca el primero), entera aunque la escriban varios
 *     clips (ver «LA NANA VIVE EN EL RELOJ DE LA CANCIÓN»), y solo los primeros 25 minutos de sueño; luego,
 *     dormido, no se canta (la noche profunda calla a los 45 de todas formas).
 *   · QUÉ NANA: una por canción (la misma cada vez que vuelve en esa canción: identidad, no lotería).
 *
 * Knobs: window.NANA_RECORDADA = false · window.NANA_RECORDADA_MINUTOS (def 25). Namespace: window.NanaRecordada.
 */
(function () {
  'use strict';

  // [grado de escala (0 = tónica; 7 = octava; negativos por debajo), duración en corcheas]. Melodías
  // tradicionales o de autor fallecido hace más de 70 años: todas de dominio público.
  const NANAS = [
    { id: 'brahms', nombre: 'Wiegenlied (Brahms, 1868)', notas: [
      [2, 1], [2, 1], [4, 4], [2, 1], [2, 1], [4, 4], [2, 1], [4, 1], [7, 2], [6, 3], [5, 1], [5, 2], [4, 2],
      [1, 1], [2, 1], [3, 2], [1, 2], [1, 1], [2, 1], [3, 4], [1, 1], [3, 1], [6, 1], [5, 1], [4, 2], [6, 2], [7, 6]] },
    { id: 'frere-jacques', nombre: 'Frère Jacques (tradicional; en menor, la marcha de Mahler)', notas: [
      [0, 2], [1, 2], [2, 2], [0, 2], [0, 2], [1, 2], [2, 2], [0, 2], [2, 2], [3, 2], [4, 4], [2, 2], [3, 2], [4, 4],
      [4, 1], [5, 1], [4, 1], [3, 1], [2, 2], [0, 2], [4, 1], [5, 1], [4, 1], [3, 1], [2, 2], [0, 2], [0, 2], [-3, 2], [0, 4]] },
    { id: 'au-clair-de-la-lune', nombre: 'Au clair de la lune (tradicional)', notas: [
      [0, 2], [0, 2], [0, 2], [1, 2], [2, 4], [1, 4], [0, 2], [2, 2], [1, 2], [1, 2], [0, 8]] },
    { id: 'twinkle', nombre: 'Ah ! vous dirai-je, maman (tradicional)', notas: [
      [0, 2], [0, 2], [4, 2], [4, 2], [5, 2], [5, 2], [4, 4], [3, 2], [3, 2], [2, 2], [2, 2], [1, 2], [1, 2], [0, 6]] },
  ];

  const PASOS_POR_CORCHEA = 2;
  const PASOS_POR_COMPAS = 16;
  const RESPIRO_INICIAL = 2;
  const MINUTOS_POR_DEFECTO = 25;
  const TRAMOS_CON_NANA = 18;   // de cada 100 tramos de la canción

  // LA NANA VIVE EN EL RELOJ DE LA CANCIÓN, NO EN EL CLIP. Los clips de canto de sueño son de 2 compases
  // (medido: 32 pasos) y una nana entera dura 4-7: escrita dentro de un clip se quedaba en cinco notas
  // («estrellita, dónde estás») y no era la frase larga que se pidió. Ahora la canción se parte en TRAMOS
  // del largo de su nana (+ un compás de aire); un tramo de cada ~5-6 es de nana, y cada clip que cae en
  // él toca el trozo que le toca. El borrado y el tramo salen de (canción, tramo): todos los clips de ese
  // tramo cuentan la MISMA nana con los MISMOS huecos.
  function hashEntero(a, b) {
    let mezcla = ((Math.abs(a) + 1) * 2654435761 + (Math.abs(b) + 3) * 40503) >>> 0;
    mezcla = ((mezcla ^ (mezcla >>> 13)) * 1274126177) >>> 0;
    return (mezcla ^ (mezcla >>> 16)) >>> 0;
  }
  function cancionActual() {
    return Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  }
  function nanaDeLaCancion() {
    return NANAS[cancionActual() % NANAS.length];
  }
  function pasosDe(nana) {
    return nana.notas.reduce((suma, [, corcheas]) => suma + corcheas * PASOS_POR_CORCHEA, 0);
  }
  function compasesDelTramo(nana) {
    return Math.ceil((RESPIRO_INICIAL + pasosDe(nana)) / PASOS_POR_COMPAS) + 1;   // + un compás de aire
  }

  function suenoYMinutos() {
    if (window.NANA_RECORDADA === false) return false;
    if (typeof window.isIngravidezSleepMode !== 'function' || !window.isIngravidezSleepMode()) return false;
    const minutosPedidos = Number(window.NANA_RECORDADA_MINUTOS);
    const tope = Number.isFinite(minutosPedidos) ? minutosPedidos : MINUTOS_POR_DEFECTO;
    const dormido = window.RelojDeSueno && typeof window.RelojDeSueno.minutos === 'function' ? window.RelojDeSueno.minutos() : 0;
    return dormido < tope;
  }

  /** El tramo de nana en el que empieza este compás, o null. */
  function tramoEn(compas) {
    if (!suenoYMinutos()) return null;
    const nana = nanaDeLaCancion();
    const largo = compasesDelTramo(nana);
    const indice = Math.floor(Math.max(0, Math.round(Number(compas) || 0)) / largo);
    if (indice === 0) return null;   // el primer tramo de la canción es para entrar en el sueño, no para recordar
    // LA ENTRADA: en la primera canción de la noche la nana llega segura en el segundo tramo (minuto 1-2): algo
    // conocido a lo que agarrarse mientras aún se está despierto. Ver RelojDeSueno.entrada.
    const primeraDeLaNoche = window.RelojDeSueno && window.RelojDeSueno.cancionDeLaNoche() === 0;
    if (!(primeraDeLaNoche && indice === 1) && hashEntero(cancionActual() * 31 + 7, indice) % 100 >= TRAMOS_CON_NANA) return null;
    return { nana, indice, desde: indice * largo, largo };
  }

  /**
   * Las notas de la nana que caen en este clip (puede ser [] = el aire del tramo), o null si el clip no está
   * en un tramo de nana. `tonica` en MIDI (se coloca en la octava de la voz), `pasosEscala` los semitonos
   * de la escala viva.
   */
  function escribir({ compasDelClip, pasosDelClip, tonica, pasosEscala }) {
    const tramo = tramoEn(compasDelClip);
    if (!tramo || !(pasosDelClip >= 1)) return null;
    const escala = Array.isArray(pasosEscala) && pasosEscala.length >= 5 ? pasosEscala : [0, 2, 3, 5, 7, 8, 10];
    // La tónica en Sol3-Fa#4: con la octava encima la nana no pasa de Fa#5 (techo de sueño).
    const tonicaDeLaVoz = 55 + ((((Math.round(Number(tonica) || 60) - 55) % 12) + 12) % 12);
    const alturaDe = (grado) => {
      const octava = Math.floor(grado / escala.length);
      const dentro = ((grado % escala.length) + escala.length) % escala.length;
      return tonicaDeLaVoz + octava * 12 + escala[dentro];
    };
    const finDelTramo = tramo.largo * PASOS_POR_COMPAS;
    const semillaDelTramo = hashEntero(cancionActual(), tramo.indice * 17 + 5);
    const ultima = tramo.nana.notas.length - 1;
    // La línea entera en pasos desde el principio del tramo.
    const linea = [];
    let cursor = RESPIRO_INICIAL;
    tramo.nana.notas.forEach(([grado, corcheas], indice) => {
      const duracion = corcheas * PASOS_POR_CORCHEA;
      // Medio borrada: falta ~1 de cada 6 del medio; la primera y la última siempre están.
      const borrada = indice > 0 && indice < ultima && ((semillaDelTramo + indice * 13) % 6) === 0;
      if (!borrada) {
        const campana = 0.6 + 0.4 * Math.sin(Math.PI * (indice + 0.5) / tramo.nana.notas.length);
        linea.push({
          altura: alturaDe(grado), inicio: cursor,
          duracion: indice === ultima ? Math.max(duracion, finDelTramo - cursor - 1) : duracion,   // la última se queda flotando
          velocidad: Math.round(54 * campana * (indice === ultima ? 0.8 : 1)),
        });
      }
      cursor += duracion;
    });
    // El trozo de este clip.
    const desplazamiento = (Math.round(Number(compasDelClip) || 0) - tramo.desde) * PASOS_POR_COMPAS;
    const notas = [];
    for (const pieza of linea) {
      const inicioEnElClip = pieza.inicio - desplazamiento;
      if (inicioEnElClip < 0 || inicioEnElClip >= pasosDelClip) continue;
      const duracion = Math.max(1, Math.min(pieza.duracion, pasosDelClip - inicioEnElClip));
      notas.push(typeof window.createMidiNote === 'function'
        ? window.createMidiNote(pieza.altura, inicioEnElClip, duracion, pieza.velocidad)
        : { pitch: pieza.altura, startStep: inicioEnElClip, durationSteps: duracion, velocity: pieza.velocidad, selected: false });
    }
    return { id: tramo.nana.id, notas };
  }

  window.NanaRecordada = { escribir, tramoEn, NANAS };
})();
