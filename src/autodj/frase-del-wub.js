/**
 * LA FRASE DEL WUB — el bajo de dubstep habla (2026-12-04)
 * ================================================================================================
 * Repaso de dubstep. Las cinco caras cumplían su carta (4 de 5 al 100 %) y el género seguía sin su seña: el bajo
 * que habla. Medido con el reese a solas en el drop de riddim (render offline, 24 s):
 *   · suena el 27 % del tiempo: una nota de 0,3-0,4 s por compás;
 *   · dentro de la nota el timbre recorre 0,4 octavas (mediana de 15 notas): no hay wobble que se oiga. El LFO
 *     compartido va a negras (0,43 s a 140 BPM) y la nota no dura ni un ciclo;
 *   · la figura es la misma en todas las canciones y en las cinco caras: cuatro compases que rotan por
 *     `compasIndex % 4`, recortados después a «solo el golpe del 3» en los compases impares.
 * El recorte venía del 09-02 («el reese tapa todo constantemente»): lo que tapaba era un PEDAL de compás entero,
 * el mismo sonido sin moverse. La respuesta de entonces fue callarlo; la del género es moverlo.
 *
 * Aquí el wub es una FRASE de dos compases que elige la canción entre las de su cara, y cada nota trae su
 * PALABRA: cómo abre y cierra el filtro mientras dura.
 *   'negra' 'corchea' 'tresillo' 'semicorchea'   ciclos de abrir y cerrar clavados al tempo
 *   'largo'                                      un solo abrir y cerrar que ocupa la nota entera: el «wub»
 *   'quieto'                                     el golpe seco, sin mover el filtro: la coma de la frase
 * Los dos últimos compases de cada ocho los toca la frase siguiente del mazo: la pregunta y la respuesta.
 * En la segunda mitad del último drop entra la frase del mazo que faltaba por decir.
 * Solo en el groove y en el drop; en la intro, la subida y el break sigue el reese escaso de antes, que ahí es lo
 * que toca (el drop tiene que traer algo que no estaba).
 *
 * El filtro se mueve con rampas programadas en la propia nota (no con un oscilador): arranca siempre cerrado en el
 * ataque —con el LFO compartido la fase caía donde cayera—, vale igual para la voz nativa y la de worklet, y no
 * crea ningún nodo. El recorrido en octavas es de la cara: deep murmura, tearout muerde.
 *
 * Namespace: window.FraseDelWub. Sin knob: se juzga de oído.
 */
(function () {
  'use strict';

  // Cada frase son DOS compases; nota: [paso dentro del compás, duración en pasos, intervalo sobre la raíz, palabra].
  // Intervalo: semitonos, 12 = la octava que se oye (saltoOctava), 'aprox' = la nota que conduce al acorde siguiente.
  const MAZO_POR_CARA = {
    // Deep: mucho aire y el filtro despacio; el sub manda y el wub murmura encima.
    deep: [
      [[[0, 10, 0, 'negra']],
        [[0, 6, 0, 'largo'], [8, 4, 0, 'largo']]],
      [[[0, 8, 0, 'largo'], [8, 4, 0, 'quieto']],
        [[0, 12, 0, 'negra']]],
      [[[0, 12, 0, 'negra']],
        [[0, 6, 0, 'largo'], [10, 4, 7, 'largo']]],
    ],
    // Halftime: pesado e hipnótico; negras que se parten en corcheas al final de la vuelta.
    halftime: [
      [[[0, 8, 0, 'negra'], [8, 6, 0, 'corchea']],
        [[0, 8, 0, 'negra'], [8, 4, 12, 'largo'], [12, 4, 0, 'largo']]],
      [[[0, 14, 0, 'negra']],
        [[0, 8, 0, 'corchea'], [8, 6, 7, 'largo']]],
      [[[0, 6, 0, 'largo'], [6, 6, 0, 'largo'], [12, 3, 12, 'quieto']],
        [[0, 12, 0, 'corchea'], [12, 4, 'aprox', 'largo']]],
    ],
    // Riddim: la misma palabra machacada con huecos; casi una sola nota y el tresillo de filtro.
    riddim: [
      [[[0, 3, 0, 'largo'], [3, 3, 0, 'largo'], [6, 2, 0, 'quieto'], [8, 6, 0, 'tresillo']],
        [[0, 3, 0, 'largo'], [3, 3, 0, 'largo'], [6, 2, 12, 'quieto'], [8, 6, 0, 'tresillo']]],
      [[[0, 4, 0, 'tresillo'], [4, 4, 0, 'tresillo'], [8, 2, 0, 'quieto'], [12, 4, 0, 'largo']],
        [[0, 4, 0, 'tresillo'], [4, 4, 0, 'tresillo'], [8, 2, 0, 'quieto'], [10, 2, 0, 'quieto'], [12, 4, 12, 'largo']]],
      [[[0, 6, 0, 'corchea'], [6, 2, 0, 'quieto'], [8, 3, 0, 'largo'], [11, 3, 0, 'largo']],
        [[0, 6, 0, 'corchea'], [6, 2, 0, 'quieto'], [8, 3, 0, 'largo'], [11, 3, 0, 'largo'], [14, 2, 12, 'quieto']]],
    ],
    // Tearout: denso y cambiando de palabra cada medio compás; la semicorchea es el gruñido.
    tearout: [
      [[[0, 4, 0, 'semicorchea'], [4, 4, 0, 'corchea'], [8, 2, 12, 'quieto'], [10, 6, 0, 'tresillo']],
        [[0, 6, 0, 'semicorchea'], [6, 2, 0, 'quieto'], [8, 4, 0, 'corchea'], [12, 4, 7, 'semicorchea']]],
      [[[0, 8, 0, 'corchea'], [8, 4, 0, 'semicorchea'], [12, 4, 12, 'largo']],
        [[0, 3, 0, 'largo'], [3, 3, 0, 'largo'], [6, 2, 0, 'quieto'], [8, 8, 0, 'semicorchea']]],
      [[[0, 2, 0, 'quieto'], [2, 6, 0, 'semicorchea'], [8, 8, 0, 'tresillo']],
        [[0, 4, 0, 'corchea'], [4, 4, 0, 'semicorchea'], [8, 2, 12, 'quieto'], [10, 6, 'aprox', 'corchea']]],
    ],
    // Melodic: notas largas que siguen la armonía; el filtro acompaña, no muerde.
    melodic: [
      [[[0, 16, 0, 'negra']],
        [[0, 8, 0, 'corchea'], [8, 8, 7, 'negra']]],
      [[[0, 8, 0, 'negra'], [8, 8, 7, 'negra']],
        [[0, 12, 0, 'corchea'], [12, 4, 'aprox', 'largo']]],
      [[[0, 12, 0, 'corchea'], [12, 4, 12, 'largo']],
        [[0, 16, 0, 'negra']]],
    ],
  };

  // Cuántas octavas cierra el filtro desde arriba. Medido 12-04 con el growl de riddim: su corte en reposo anda por
  // 2,2 kHz y casi toda su energía está por debajo de 1 kHz; cerrando solo una octava (hasta 1,1 kHz) el timbre no se
  // movía (0,43 octavas de centroide, lo mismo que sin wub). El wub tiene que cerrar hasta el cuerpo de la nota.
  const RECORRIDO_POR_CARA = { deep: 2.2, melodic: 2.4, halftime: 3.0, riddim: 3.4, tearout: 3.8,
    'crossover-rage': 4.2 /* fusión: su riff habla con el mismo filtro (maquina-de-la-rabia.js) */ };
  // El wub de dubstep suena en la pista `reese`; el de fusión, en la del bajo, que la mezcla deja oscura: con su corte en reposo el
  // filtro iba de 200 a 450 Hz y no se oía hablar (medido 12-28). Aquí la cara dice hasta dónde abre.
  const APERTURA_POR_CARA = { 'crossover-rage': 2800 };
  const CICLOS_POR_NEGRA = { negra: 1, corchea: 2, tresillo: 3, semicorchea: 4 };
  const FASES_CON_FRASE = /(groove|peak|drop)/i;
  // El filtro no abre más arriba: por encima el growl deja de ser un bajo y pelea con el charles.
  const TECHO_DEL_WUB_HZ = 3200;
  const SUELO_DEL_WUB_HZ = 140;
  // Arriba el filtro abre un poco más que en reposo: la vocal abierta del «uá».
  const APERTURA_SOBRE_EL_REPOSO = 1.25;
  // En cada ciclo el filtro llega arriba un poco antes de la mitad y cae más despacio: «uá», no un seno.
  const PUNTO_DE_APERTURA = 0.45;

  function estado() { return window.state || {}; }
  function cara() {
    return String((estado().autoComposerSongRecipe || {}).name || '').toLowerCase();
  }
  function esDubstep(genero) {
    return String(genero || '').toLowerCase() === 'dubstep'
      && String(estado().autoComposerGenre || '').toLowerCase() === 'dubstep';   // en una mezcla, el otro género lleva su bajo
  }

  /** La frase de dos compases que toca en este compás: la de la canción, o su respuesta al cerrar cada ocho. */
  function fraseDelCompas(compasAbsoluto) {
    const mazo = MAZO_POR_CARA[cara()];
    if (!mazo) return null;
    const cancion = Number(estado().autoComposerSongCounter) || 0;
    const indiceDeLaCancion = window.Semillas && typeof window.Semillas.indiceEstable === 'function'
      ? window.Semillas.indiceEstable(`frase-del-wub|${cara()}|${cancion}`, mazo.length)
      : Math.abs(cancion) % mazo.length;
    const compasEnLaFrase = ((Math.floor(compasAbsoluto) % 8) + 8) % 8;
    // LA FRASE QUE FALTABA (2026-12-25, juez: COLA-RECICLADA del reese en riddim, 76 compases). El mazo tiene tres frases y
    // la canción decía dos, la suya y su respuesta, igual en el primer drop que en el último. En la segunda mitad del
    // último drop entra la tercera, y la de la canción pasa a contestarla: el cambio de patrón del segundo drop.
    if ((window.SeccionQueVuelve?.ultimaVuelta?.tramo?.(compasAbsoluto) || 0) > 0) return mazo[(indiceDeLaCancion + (compasEnLaFrase >= 6 ? 0 : 2)) % mazo.length];
    return mazo[(indiceDeLaCancion + (compasEnLaFrase >= 6 ? 1 : 0)) % mazo.length];
  }

  /**
   * Las notas de un compás del wub, o null si aquí no hay frase (otro género, otra fase, cara sin mazo).
   * `ayudantes` = { nota, saltoOctava, aproxAlCambio } del generador de bajo.
   */
  function compas(genero, compasAbsoluto, raiz, inicioDelCompas, velocidad, raizSiguiente, ayudantes) {
    if (!esDubstep(genero) || !ayudantes) return null;
    const fase = String((typeof window.getAutoComposerPhaseAtBar === 'function'
      ? (window.getAutoComposerPhaseAtBar(compasAbsoluto) || {}).key : '') || '');
    if (!FASES_CON_FRASE.test(fase)) return null;
    const frase = fraseDelCompas(compasAbsoluto);
    if (!frase) return null;
    const mitadDeLaFrase = ((Math.floor(compasAbsoluto) % 2) + 2) % 2;
    const notasDelCompas = [];
    for (const [paso, duracion, intervalo, palabra] of frase[mitadDeLaFrase]) {
      let altura = raiz + (Number(intervalo) || 0);
      if (intervalo === 'aprox') altura = ayudantes.aproxAlCambio(raizSiguiente, raiz, raiz + 7);
      else if (intervalo === 12) altura = ayudantes.saltoOctava(raiz);
      const notaDelWub = ayudantes.nota(altura, inicioDelCompas + paso, duracion, paso % 8 === 0 ? velocidad : velocidad - 8);
      notaDelWub.palabraDelWub = palabra;
      notaDelWub.__delWub = true;
      notasDelCompas.push(notaDelWub);
    }
    return notasDelCompas;
  }

  // LA FRASE MUERDE PAREJO (medido 12-04, sonda en el disparo de riddim): las notas llegaban al sinte entre 0,15 y 0,63
  // —el acento compartido baja lo que no cae en tiempo fuerte— y la segunda de cada pareja «wub-wub» sonaba al 40 % de
  // la primera; los golpes secos, a 0,15, no se oían. En el dubstep el bajo medio va comprimido plano: el fraseo lo hace
  // el filtro, no la fuerza. El suelo deja el acento por encima y quita el hueco por debajo.
  const FUERZA_MINIMA_DE_LA_PALABRA = 0.5;
  const FUERZA_MINIMA_DEL_GOLPE_SECO = 0.4;
  function fuerzaMinima(palabra) {
    return palabra === 'quieto' ? FUERZA_MINIMA_DEL_GOLPE_SECO : FUERZA_MINIMA_DE_LA_PALABRA;
  }

  /** La palabra que trae la nota que nace, o null si no es del wub. */
  function palabraDe(opcionesDeLaNota) {
    const palabra = opcionesDeLaNota && opcionesDeLaNota.palabraDelWub;
    return (palabra === 'largo' || palabra === 'quieto' || CICLOS_POR_NEGRA[palabra]) ? palabra : null;
  }

  /**
   * Programa el abrir y cerrar del filtro durante la nota. `parametros` son los AudioParam de corte (el filtro y, si
   * la hay, su segunda etapa). Devuelve true si movió algo.
   */
  function automatizar(parametros, palabra, inicio, duracion, corteEnReposo) {
    if (palabra === 'quieto' || !Array.isArray(parametros) || !(duracion > 0) || !(corteEnReposo > 0)) return false;
    const recorrido = RECORRIDO_POR_CARA[cara()] || 2;
    const techo = APERTURA_POR_CARA[cara()] || Math.min(TECHO_DEL_WUB_HZ, corteEnReposo * APERTURA_SOBRE_EL_REPOSO);
    const suelo = Math.max(SUELO_DEL_WUB_HZ, techo / Math.pow(2, recorrido));
    if (!(techo > suelo * 1.2)) return false;
    const pulsosPorMinuto = Math.max(60, Math.min(200, Number(estado().bpm) || 140));
    const duracionDelCiclo = palabra === 'largo' ? duracion : (60 / pulsosPorMinuto) / CICLOS_POR_NEGRA[palabra];
    if (!(duracionDelCiclo > 0.03)) return false;
    const ciclos = Math.max(1, Math.min(32, Math.round(duracion / duracionDelCiclo)));
    for (const corte of parametros) {
      if (!corte) continue;
      try {
        corte.cancelScheduledValues(inicio);
        corte.setValueAtTime(suelo, inicio);
        for (let ciclo = 0; ciclo < ciclos; ciclo += 1) {
          const inicioDelCiclo = inicio + ciclo * duracionDelCiclo;
          corte.exponentialRampToValueAtTime(techo, inicioDelCiclo + duracionDelCiclo * PUNTO_DE_APERTURA);
          corte.exponentialRampToValueAtTime(suelo, inicioDelCiclo + duracionDelCiclo);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'frase del wub'); }
    }
    return true;
  }

  window.FraseDelWub = { MAZO_POR_CARA, RECORRIDO_POR_CARA, compas, fraseDelCompas, palabraDe, fuerzaMinima, automatizar };
})();
