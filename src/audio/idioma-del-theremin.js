/**
 * IDIOMA DEL THEREMIN — cada género toca el theremin a su manera.
 * ============================================================================
 * (2026-09-16, el usuario: "ajusta las composiciones de theremin para géneros, creo que le
 * podemos sacar mucho más partido y adaptarlo mejor a lo que dice cada género").
 *
 * Auditado antes de escribir: el generador de frases de theremin-subsystem.js era EL MISMO en
 * todos los géneros — pasos por grado, pregunta/respuesta cada 4 compases — y solo la ENERGÍA
 * movía densidad, registro y vibrato. Las tablas por género que ya existían (glide, vibrato de
 * AUTO_COMPOSER_THEREMIN_PROFILES) iban al panel manual y la frase ni las leía. Un theremin en
 * techno y uno en ambient decían exactamente lo mismo.
 *
 * Aquí cada género elige un IDIOMA, sacado de cómo se ha usado el instrumento de verdad:
 *   · sirena  — techno, dark: pocas notas larguísimas, glissando ancho entre raíz, quinta y
 *               octava. La señal de alarma de la ciencia ficción; no canta, avisa.
 *   · llamada — house: un gancho corto que se REPITE frase a frase, como un sample vocal
 *               cortado. En house la voz no improvisa: vuelve.
 *   · arco    — trance: registro alto, notas largas que suben por la escala hacia el clímax.
 *   · canto   — ambient, newage, ingravidez, cinematic, synthwave: el theremin de Clara
 *               Rockmore. Legato, pocas notas, glissando lento y vibrato hondo que entra tarde.
 *   · eco     — chillout, asiandub: una frase y un compás callado; el delay contesta.
 *   · pasos   — el resto: el generador de siempre.
 * Además, por género: registro, notas por compás, multiplicador de glissando y vibrato.
 *
 * Lo consume updateAutoDjModulation (theremin-subsystem.js). Knob: window.IDIOMA_THEREMIN = false
 * devuelve el generador único de antes. Diagnóstico: window.IdiomaDelTheremin.perfil('techno').
 */
(function () {
  'use strict';

  //                 idioma     octava  notas[min,max] gliss  vibrato(prof×, vel Hz)  compases callados de 4
  const PERFILES = {
    techno:      { idioma: 'sirena',  octava: 48, notas: [1, 2], gliss: 3.5, vibratoProfundidad: 0.5, vibratoVelocidad: 3, callados: 0 },
    dark:        { idioma: 'sirena',  octava: 48, notas: [1, 2], gliss: 4.0, vibratoProfundidad: 0.7, vibratoVelocidad: 2.5, callados: 1 },
    house:       { idioma: 'llamada', octava: 60, notas: [3, 4], gliss: 0.8, vibratoProfundidad: 0.4, vibratoVelocidad: 5.5, callados: 0 },
    trance:      { idioma: 'arco',    octava: 72, notas: [2, 3], gliss: 1.6, vibratoProfundidad: 1.1, vibratoVelocidad: 5.5, callados: 0 },
    ambient:     { idioma: 'canto',   octava: 60, notas: [1, 2], gliss: 2.5, vibratoProfundidad: 1.3, vibratoVelocidad: 5, callados: 1 },
    newage:      { idioma: 'canto',   octava: 60, notas: [1, 2], gliss: 2.2, vibratoProfundidad: 1.1, vibratoVelocidad: 4.8, callados: 1 },
    ingravidez:  { idioma: 'canto',   octava: 60, notas: [1, 2], gliss: 3.0, vibratoProfundidad: 1.2, vibratoVelocidad: 4.2, callados: 1 },
    cinematic:   { idioma: 'canto',   octava: 60, notas: [1, 3], gliss: 2.0, vibratoProfundidad: 1.3, vibratoVelocidad: 5.5, callados: 0 },
    synthwave:   { idioma: 'canto',   octava: 72, notas: [2, 3], gliss: 1.4, vibratoProfundidad: 1.0, vibratoVelocidad: 6.2, callados: 0 },
    chillout:    { idioma: 'eco',     octava: 60, notas: [2, 3], gliss: 1.5, vibratoProfundidad: 0.9, vibratoVelocidad: 5, callados: 2 },
    // `dub` y `downtempo` NO son géneros de la mesa (check:filasmuertas, 2026-09-17): esas filas no las
    // alcanzaba nadie. El dub de la mesa es asiandub (el gesto de dub cinematográfico); downtempo sería lofi, que tiene
    // el theremin marcado incompatible, así que su fila sale.
    asiandub:    { idioma: 'eco',     octava: 60, notas: [2, 3], gliss: 1.8, vibratoProfundidad: 0.8, vibratoVelocidad: 4.5, callados: 2 },
  };

  function perfil(genero) {
    if (window.IDIOMA_THEREMIN === false) return null;
    const clave = String(genero || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
    return PERFILES[clave] || null;
  }

  // Memoria del gancho de HOUSE: grados por (posición en la frase de 4, índice de nota), por canción.
  const llamada = { cancion: null, grados: new Map() };
  function gradoDeLlamada(posicionEnFrase, indiceDeNota, gradoPropuesto) {
    const cancion = Number(window.state && window.state.autoComposerSongCounter) || 0;
    if (llamada.cancion !== cancion) { llamada.cancion = cancion; llamada.grados.clear(); }
    // El gancho vive en los compases de PREGUNTA (0 y 2 repiten al 0; 1 y 3 hacen la respuesta).
    const clave = `${posicionEnFrase % 2}:${indiceDeNota}`;
    if (!llamada.grados.has(clave)) llamada.grados.set(clave, gradoPropuesto);
    return llamada.grados.get(clave);
  }

  /**
   * Grado de escala para la nota, según el idioma. Devuelve null si el idioma no decide (el
   * generador de siempre elige). `contexto`: { idioma, posicionEnFrase, indiceDeNota, numNotas,
   * gradoPropuesto, gradosDisponibles, bar }.
   */
  function elegirGrado(contexto) {
    const { idioma, posicionEnFrase, indiceDeNota, gradoPropuesto, gradosDisponibles, bar } = contexto;
    const quinta = gradosDisponibles >= 5 ? 4 : Math.max(0, gradosDisponibles - 2);
    if (idioma === 'sirena') {
      // Raíz → quinta → octava → quinta: cada compás un tramo del aullido. `octavaRel` lo pone el llamador.
      const recorrido = [{ grado: 0, octava: 0 }, { grado: quinta, octava: 0 }, { grado: 0, octava: 1 }, { grado: quinta, octava: 0 }];
      return recorrido[(((bar * 2 + indiceDeNota) % recorrido.length) + recorrido.length) % recorrido.length];
    }
    if (idioma === 'llamada') {
      return { grado: gradoDeLlamada(posicionEnFrase, indiceDeNota, gradoPropuesto) };
    }
    if (idioma === 'arco') {
      // Sube un grado por nota a lo largo de la frase de 4 y vuelve a empezar: la escalera hacia el clímax.
      return { grado: Math.min(gradosDisponibles - 1, posicionEnFrase + indiceDeNota) };
    }
    return null;   // canto, eco, pasos: pasos conjuntos del generador, solo cambia la articulación
  }

  /** ¿Calla este compás? Los `callados` últimos compases de cada 4 quedan en silencio. */
  function compasCallado(perfilDelGenero, bar) {
    if (!perfilDelGenero || !(perfilDelGenero.callados > 0)) return false;
    const posicion = ((bar % 4) + 4) % 4;
    return posicion >= 4 - perfilDelGenero.callados;
  }

  window.IdiomaDelTheremin = { perfil, elegirGrado, compasCallado, PERFILES };
})();
