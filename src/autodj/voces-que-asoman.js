/**
 * VOCES QUE ASOMAN — las intros y los parones largos de techno no se quedan parados (2026-12-28).
 * ============================================================================
 * El usuario: «las intros y los breaks a veces se quedan un poco pobres» → «sigue con los intros y breaks de techno».
 * Medido (censo intros-y-breaks, 8 canciones): 7 señaladas. Intros de 32 compases con el bajo y la batería iguales los
 * últimos 24, y un parón de 24 compases de un bajo que se iba vaciando. Dos causas: la partitura guarda las tres voces
 * melódicas para después de la intro en cuatro de las siete caras, y la política del colchón callaba la cama en la intro
 * y en el break aunque la carta del break la pidiera.
 *
 * Aquí se dice qué voz ASOMA y en qué compás de la intro o del parón: el tema (`instrument`, el proceso con uno o dos
 * golpes que van creciendo) y la cama (`texture`). El principio sigue desnudo, que es la mezcla del DJ.
 *   intro de 16 o más   la cama a los ocho compases, de fondo; el tema a los 8 o a los 12, y también a los 16 si la intro llega a 24.
 *   intro de 8 a 15     el tema a la mitad, y una de cada tres canciones nada: que desnuda también sea una intro.
 *   parón de 12 o más   el tema vuelve a la mitad, sobre lo que haya dejado la carta del break.
 * El compás del tema cambia por canción (?n= suena igual). La cama no puede abrir sola: suena 20 dB bajo la mezcla (medido). Lo que la partitura ya deja sonar desde el principio no se toca.
 * Consultan: section-layer-plan (el veto por sección), baraja-de-breaks, colchon-por-excepcion, director-musical y, compás a compás,
 * porQueCallaPorLasCartas (track-step-trigger) y escenas-ab al escribir. Para apagarlo: window.VocesQueAsoman.apagado = true.
 */
(function () {
  'use strict';

  const TEMA = 'instrument';
  const CAMA = 'texture';
  const INTRO_LARGA = 16;
  const INTRO_CON_TRES_SITIOS = 24;
  const INTRO_MINIMA = 8;
  const PARON_LARGO = 12;
  const COMPASES_DESNUDOS = 8;

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  const tirada = (sal, cuantos) => (((Math.imul(numeroDeCancion() + sal, 2654435761) >>> 0) >>> 9) % cuantos);
  const compasQueSuena = () => Math.floor((Number((window.state || {}).playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
  const activa = (genero) => !window.VocesQueAsoman.apagado && String(genero || '').toLowerCase() === 'techno';

  // Las intros y los parones de la canción, en compases absolutos. Una pasada por canción (la forma nace provisional y se
  // reajusta al empezar: por eso el inicio y el largo del reloj van en la llave).
  let cacheDeTramos = { llave: '', tramos: [] };
  function tramosDeLaCancion(compas) {
    const faseEn = window.getAutoComposerPhaseAtBar;
    const reloj = typeof faseEn === 'function' ? faseEn(compas) : null;
    if (!reloj || !(reloj.totalBars > 0)) return [];
    const inicioDeCancion = Math.max(0, Math.round(Number(reloj.startBar) || 0));
    const llave = `${numeroDeCancion()}|${inicioDeCancion}|${reloj.totalBars}`;
    if (cacheDeTramos.llave === llave) return cacheDeTramos.tramos;
    const tramos = [];
    for (let actual = inicioDeCancion; actual < inicioDeCancion + reloj.totalBars; actual += 1) {
      const clave = (faseEn(actual) || {}).key;
      const ultimo = tramos[tramos.length - 1];
      if (ultimo && ultimo.clave === clave) ultimo.largo += 1;
      else tramos.push({ clave, inicio: actual, largo: 1 });
    }
    // Solo la intro que abre la canción; los parones, todos.
    cacheDeTramos = { llave, tramos: tramos.filter((tramo, orden) => tramo.clave === 'break' || (tramo.clave === 'intro' && orden === 0)) };
    return cacheDeTramos.tramos;
  }

  /** { pista: compás del tramo en que asoma } */
  function entradasDelTramo({ clave, largo }) {
    if (clave === 'break') {
      // El corte de la canción que se parte en dos ya dice él qué suena (cancion-partida.js).
      if (largo < PARON_LARGO || window.CancionPartida?.esPartida?.('techno')) return {};
      return { [TEMA]: Math.floor(largo / 2) };
    }
    if (largo >= INTRO_LARGA) {
      const compasesDelTema = largo >= INTRO_CON_TRES_SITIOS ? [8, 12, 16] : [8, 12];
      return { [CAMA]: COMPASES_DESNUDOS, [TEMA]: compasesDelTema[tirada(211, compasesDelTema.length)] };
    }
    return largo >= INTRO_MINIMA && tirada(307, 3) !== 0 ? { [TEMA]: Math.floor(largo / 2) } : {};
  }

  // ¿La partitura ya deja sonar esta voz en la intro? Entonces entra cuando ella diga, no aquí.
  function yaSuenaEnLaIntro(pista) {
    const fila = window.PartituraUnica?.filaDelArreglo?.('techno', 'intro');
    return Boolean(pista === TEMA && fila && Array.isArray(fila.off) && !fila.off.includes(TEMA));
  }

  /** ¿Asoma esta voz en algún momento de la intro o del parón de esta canción? (para los vetos que hablan por secciones) */
  function asomaEn(genero, seccion, pista) {
    if (!activa(genero)) return false;
    const voz = String(pista || '').toLowerCase();
    if (voz !== TEMA && voz !== CAMA) return false;
    const clave = /^(break|breakdown|valle)$/.test(String(seccion || '').toLowerCase()) ? 'break' : String(seccion || '').toLowerCase();
    return tramosDeLaCancion(compasQueSuena()).some((tramo) => tramo.clave === clave && entradasDelTramo(tramo)[voz] !== undefined);
  }

  /**
   * El papel en la intro de quien asoma. El director tiene la cama en «descansa» (fader sellado a cero, notas escritas para nada) y
   * al tema sin papel: volumen de relleno, 11-12 dB bajo la mezcla en los medios (medido en bunker), tapado por el bajo. Entrar es el
   * acontecimiento de la intro, así que se tiene que oír. Su compás lo decide `capaSuena`.
   */
  const PAPEL_AL_ASOMAR = { [TEMA]: ['protagonista', 0.85], [CAMA]: ['colchon', 0.4] };
  function conSuPapel(genero, escena, contrato) {
    if (!contrato || String(escena || '').toLowerCase() !== 'intro' || !activa(genero)) return contrato;
    const sinPapel = [TEMA, CAMA].filter((voz) => (!contrato[voz] || contrato[voz][0] === 'descansa')
      && !yaSuenaEnLaIntro(voz) && asomaEn(genero, escena, voz));
    return sinPapel.length ? { ...contrato, ...Object.fromEntries(sinPapel.map((voz) => [voz, PAPEL_AL_ASOMAR[voz]])) } : contrato;
  }

  /** false = aún no le toca en este compás; null = no opina. `suenaSinAsomar`: la carta del break ya la deja sonar entera. */
  function capaSuena(genero, pista, compas) {
    if (!activa(genero)) return null;
    const voz = String(pista || '').toLowerCase();
    if (voz !== TEMA && voz !== CAMA) return null;
    const tramo = tramosDeLaCancion(compas).find((candidato) => compas >= candidato.inicio && compas < candidato.inicio + candidato.largo);
    if (!tramo) return null;
    const entrada = entradasDelTramo(tramo)[voz];
    if (tramo.clave === 'intro') {
      if (yaSuenaEnLaIntro(voz)) return null;
      return entrada !== undefined && compas - tramo.inicio >= entrada ? null : false;
    }
    if (entrada === undefined || window.BarajaDeBreaks?.laCartaLaPide?.(genero, voz)) return null;
    return compas - tramo.inicio >= entrada ? null : false;
  }

  /** Al escribir el clip: fuera las notas de los compases en los que la voz todavía no ha asomado. */
  function aplicarAlClip(clip, clipMidi, genero, pista) {
    if (!activa(genero) || !clip || !Array.isArray(clipMidi?.notes) || !clipMidi.notes.length) return;
    const pasos = Number(window.STEPS) || 16;
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    for (let indice = clipMidi.notes.length - 1; indice >= 0; indice -= 1) {
      const compas = compasDeInicio + Math.floor((Number(clipMidi.notes[indice].startStep) || 0) / pasos);
      if (capaSuena(genero, pista, compas) === false) clipMidi.notes.splice(indice, 1);
    }
  }

  window.VocesQueAsoman = { apagado: false, asomaEn, conSuPapel, capaSuena, aplicarAlClip, tramosDeLaCancion, entradasDelTramo };
})();
