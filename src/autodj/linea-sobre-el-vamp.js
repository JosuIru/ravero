/**
 * LÍNEA SOBRE EL VAMP — la melodía viaja por el acorde cuando la armonía se queda quieta (2026-12-19)
 * ================================================================================================
 * Las caras marcadas `esVamp` (deep house dubby, jungle rollers, hip hop bounce…) tocan por fin el acorde o los dos
 * acordes de su carta. Medido al cerrarlas (sonda de figuras, jungle:rollers ×4): el solista perdió un 18 % de sus
 * figuras por ritmo + contorno (142 → 117) con el mismo ritmo (101 → 95). La línea dibujaba una forma distinta sobre
 * cada acorde de la bolsa; con la raíz quieta se ancla siempre en la misma nota y el juez marca COLA-RECICLADA.
 *
 * Lo que hace un solista sobre un pedal (el modal del jazz, el melódica del dub, el lead de un roller) es moverse por
 * ZONAS del mismo acorde: canta desde la tónica, luego desde la tercera, la quinta, la séptima. Aquí lo mismo: a las
 * pistas que cantan se les da, cada dos compases, un ANCLA distinta —siempre una nota del acorde con séptima, así que
 * lo que construyan encima son las extensiones del propio acorde (3-5-7, 5-7-9, 7-9-11)— y cada frase de ocho vuelve
 * a casa en su primer bloque. El bajo, los acordes y el colchón no pasan por aquí: la armonía que suena no se mueve.
 *
 *   window.RegistroDeAcordes.anclasSobreElVamp({ pista, raices, compasDeInicio, tonica }) → raíces por compás para ESA pista
 *   (cuelga del registro de acordes, que es quien reparte la raíz por compás: el censo de globals no admite uno más)
 *
 * Solo géneros que no son de banda (en banda la armonía la lleva band-composer y el solista ya tiene su período).
 */
(function () {
  'use strict';

  const PISTAS_QUE_CANTAN = /^(lead|instrument|melody)$/;
  const COMPASES_POR_ZONA = 2;
  const ZONAS_POR_FRASE = 4;
  // Tercera, quinta y séptima en semitonos de un acorde menor con séptima; raizDentroDeLaEscala las lleva al modo vivo
  // (en dórico o mayor la tercera y la séptima caen donde las tenga la escala).
  const ZONAS_FUERA_DE_CASA = [3, 7, 10];

  function mezclaDeterminista(semilla) {
    let estado = (Math.imul(semilla | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
    estado = Math.imul(estado ^ (estado >>> 15), 2246822507) >>> 0;
    return (estado ^ (estado >>> 13)) >>> 0;
  }

  /** La zona (semitonos sobre la raíz del vamp) del bloque de dos compases que contiene a `compas`. */
  function zonaDelCompas(compas, cancion) {
    const bloque = Math.floor(compas / COMPASES_POR_ZONA);
    const dentroDeLaFrase = bloque % ZONAS_POR_FRASE;
    if (dentroDeLaFrase === 0) return 0;   // cada frase de ocho arranca en casa
    const frase = Math.floor(bloque / ZONAS_POR_FRASE);
    // Las tres zonas en un orden que cambia con la canción y gira con la frase: ninguna frase repite el viaje de la anterior.
    const giro = mezclaDeterminista(cancion * 31 + 7) % ZONAS_FUERA_DE_CASA.length;
    return ZONAS_FUERA_DE_CASA[(dentroDeLaFrase - 1 + giro + frase) % ZONAS_FUERA_DE_CASA.length];
  }

  // LA SENSIBLE NO ES UNA ZONA (2026-12-26, barrido nocturno: dubstep riddim, semitono tenido instrument+pad en el 29 % de los
  // compases). El viaje va por las notas de un acorde MENOR CON SÉPTIMA; en la menor armónica no hay séptima menor y la escala
  // la llevaba a la sensible: la línea se anclaba en Fa sobre un colchón que sostiene Fa♯. Esa zona se canta desde la quinta.
  const ZONA_DE_LA_QUINTA = 7;
  const claseDe = (altura) => ((Math.round(altura) % 12) + 12) % 12;
  const esLaSensibleDe = (altura, raiz) => claseDe(altura + 1) === claseDe(raiz);

  function actuaEn(pista) {
    const estado = window.state || {};
    const receta = estado.autoComposerSongRecipe || {};
    if (receta.esVamp !== true) return false;
    // LA CARA QUE COMPONE CON SU MÁQUINA RECIBE LA RAÍZ DE VERDAD (2026-12-29, render de raíz tribal con testigo de notas). Sus
    // solistas ya viajan solos y construyen un modo entero o doblan el riff del bajo sobre lo que reciben: con el ancla en la
    // quinta, el frigio de La salía en Mi (Fa♯ y Do♯ sobre un colchón de La) y crossover doblaba el riff en otro tono.
    if (receta.maquinaDeLaTribu === true || receta.maquinaDeLaRabia === true) return false;
    if (!PISTAS_QUE_CANTAN.test(String(pista || '').toLowerCase())) return false;
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    return !(typeof window.isBandGenre === 'function' && window.isBandGenre(genero));
  }

  function anclas({ pista, raices, compasDeInicio, tonica }) {
    if (!Array.isArray(raices) || !actuaEn(pista)) return raices;
    const dentroDeLaEscala = window.UtilesDeClipMidi?.raizDentroDeLaEscala;
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    const conAnclas = raices.map((raiz, indice) => {
      if (!Number.isFinite(Number(raiz))) return raiz;
      const zona = zonaDelCompas((Number(compasDeInicio) || 0) + indice, cancion);
      if (zona === 0) return raiz;
      const enLaEscala = (altura) => (typeof dentroDeLaEscala === 'function' ? dentroDeLaEscala(altura, tonica) : altura);
      const ancla = enLaEscala(Number(raiz) + zona);
      return esLaSensibleDe(ancla, Number(raiz)) ? enLaEscala(Number(raiz) + ZONA_DE_LA_QUINTA) : ancla;
    });
    // Lo que cuelga del array (segunda mitad, raíz tras el clip) viaja con él. Y las raíces que SUENAN debajo: la revisión de
    // la nota tenida (fuerte-es-acorde) juzga contra el colchón, que no se ha movido de casa.
    return Object.assign(conAnclas, { raicesDelVamp: raices.slice(), segundaMitad: raices.segundaMitad, raizTrasElClip: raices.raizTrasElClip });
  }

  if (window.RegistroDeAcordes) window.RegistroDeAcordes.anclasSobreElVamp = anclas;
})();
