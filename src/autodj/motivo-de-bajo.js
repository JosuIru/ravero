/**
 * EL MOTIVO DE BAJO DE LA CANCIÓN: qué notas toca, no cuándo (2026-12-27).
 * ============================================================================
 * El usuario: «sub bass, bass… en techno por ejemplo, ¿cómo ves sus progresiones?». Medido en seis canciones por género: el
 * ritmo del bajo ya es de la canción, pero la línea no tenía dibujo. En techno, minimal, disco, edm, dark, los duros, los
 * urbanos y breakbeat, entre el 83 y el 95 % de los golpes eran la raíz del acorde, y lo poco que se movía (quinta, octava)
 * lo decidía la CARA: dos canciones del mismo estilo movían el bajo igual. Un riff de bajo se reconoce por su dibujo.
 *
 * Cada canción escribe aquí el suyo una vez: una frase de cuatro compases (A A A B, A B A C…) donde A es la figura que vuelve,
 * B su respuesta y C el cierre. Es un dibujo de ALTURAS sobre las ocho corcheas del compás: los golpes que haya en esa corchea
 * toman esa altura, así que el ritmo que escribió cada generador no se mueve ni un paso, y cuando el pico se llena de
 * semicorcheas se sigue oyendo el mismo riff.
 *
 * Lo que NO hace, y por qué: ya se probó a mover este bajo con la b2 y la b7 fijas contra acordes que cambian y sonó «sucio»
 * (techno-por-cara.js, 10-05). Aquí el primer golpe del compás es siempre la raíz del acorde, y las demás notas solo entran si
 * son de la escala de la canción. La cuarta, la única que discute con el acorde, solo de paso y nunca en tiempo fuerte.
 *
 *   window.MotivoDeBajo.aplicar(notas, { genero, compasBase, raices, raiz, pasosPorCompas }) → las mismas notas, con dibujo
 *   window.MotivoDeBajo.deLaCancion(genero) → { frase, cuerpo… } | null
 *   window.MotivoDeBajo.aquietarElSub(notas, {…}) → el sub que va debajo del bajo medio, solo en raíz y octava
 *   window.MotivoDeBajo.elSubSeMueve(genero) → si la canción no lleva bajo medio, el dibujo lo hace el propio sub
 */
(function () {
  'use strict';

  // `notas`: intervalos sobre la raíz, con el peso de cada uno (los del idioma del género). 't' es la tercera que toque en la
  // escala. `mueve`: cuántas de las ocho corcheas dejan la raíz en la figura A. `quietud`: probabilidad de que un compás de la
  // frase sea pedal puro. `quintaLibre`: su generador cierra siempre con la misma quinta (era el único gesto del bajo, igual en
  // todas las canciones), así que el motivo decide también esa nota.
  // Los géneros que no están aquí ya llevan línea propia o viven del pedal (goa, psytrance, trance).
  const IDIOMAS = {
    techno:      { notas: [[7, 3], [-5, 2], [12, 2], [10, 2], ['t', 3], [-2, 2]], mueve: [2, 3], quietud: 0.2, quintaLibre: true },
    minimal:     { notas: [[7, 3], [-5, 2], [12, 2], ['t', 2], [-2, 2]], mueve: [1, 2], quietud: 0.3, quintaLibre: true },
    hardtechno:  { notas: [[12, 2], [7, 3], ['t', 3], [-2, 3], [10, 2]], mueve: [2, 3], quietud: 0.2 },
    gabber:      { notas: [[12, 2], [7, 3], ['t', 3], [-2, 2]], mueve: [2, 3], quietud: 0.2 },
    hardcore:    { notas: [[12, 2], [7, 3], ['t', 3], [10, 2]], mueve: [2, 3], quietud: 0.15 },
    industrial:  { notas: [[7, 2], ['t', 3], [-2, 3], [12, 1]], mueve: [1, 2], quietud: 0.3 },
    dark:        { notas: [['t', 3], [-2, 3], [-5, 2], [7, 1]], mueve: [1, 2], quietud: 0.35 },
    edm:         { notas: [[7, 3], [12, 3], ['t', 2], [9, 1]], mueve: [2, 2], quietud: 0.25, quintaLibre: true },
    // El bajo de disco es de los que más andan: octava, sexta y tercera arriba.
    disco:       { notas: [[12, 3], [7, 3], [9, 2], ['t', 3], [10, 1]], mueve: [3, 4], quietud: 0.05 },
    funk:        { notas: [[10, 3], [12, 3], [7, 3], ['t', 2]], mueve: [2, 3], quietud: 0.1 },
    techhouse:   { notas: [[10, 2], [12, 2], [7, 2], ['t', 3], [-2, 2]], mueve: [2, 3], quietud: 0.15 },
    breakbeat:   { notas: [['t', 3], [-2, 3], [-5, 2], [7, 2]], mueve: [2, 3], quietud: 0.15 },
    // El 808 canta con pocas notas: los saltos caen en los últimos golpes del compás.
    trap:        { notas: [['t', 3], [-2, 2], [7, 2], [12, 1], [-5, 2]], mueve: [2, 3], quietud: 0.15, quintaLibre: true },
    drill:       { notas: [['t', 3], [7, 2], [12, 2], [5, 1], [-2, 2]], mueve: [3, 4], quietud: 0.05, quintaLibre: true },
    afrobeats:   { notas: [[7, 3], [-5, 3], ['t', 3], [9, 1], [12, 1]], mueve: [2, 3], quietud: 0.1, quintaLibre: true },
    dubstep:     { notas: [['t', 3], [-2, 3], [7, 2], [-5, 1]], mueve: [1, 2], quietud: 0.3 },
  };
  // Las caras cuya seña es insistir en una nota: el dibujo asoma solo al cerrar la frase.
  const CARAS_DE_PEDAL = /^(tk-deepdub|tk-bunker|tk-hipnotico|dub-techno|dub-minimal|hipnotico|deep|drone|ritual|doom)$/;

  // Dónde se mueve la figura dentro de las ocho corcheas. La 0 no está nunca: el compás empieza en la raíz.
  const SITIOS = [
    [7, 6, 5, 3], [3, 7, 5, 1], [6, 7, 2, 3], [5, 7, 1, 3], [2, 3, 6, 7], [1, 5, 3, 7], [3, 5, 7, 6], [7, 3, 4, 5], [4, 5, 7, 2],
  ];
  const FORMAS = [['A', 'A', 'A', 'B'], ['A', 'B', 'A', 'C'], ['A', 'A', 'B', 'C'], ['A', 'B', 'B', 'C'], ['A', 'B', 'C', 'B'], ['A', 'C', 'A', 'B']];

  const FUERA_DE_LA_RAIZ_HASTA = 0.42;

  const unoDe = (tirar, lista) => lista[Math.min(lista.length - 1, Math.floor(tirar() * lista.length))];
  function conPeso(tirar, notas) {
    let tirada = tirar() * notas.reduce((suma, [, peso]) => suma + peso, 0);
    for (const [nota, peso] of notas) { tirada -= peso; if (tirada <= 0) return nota; }
    return notas[0][0];
  }

  function escribir(tirar, idioma, esDePedal) {
    // Dos o tres notas además de la raíz: con más ya no es un motivo, es una escala.
    const paleta = [];
    for (let intento = 0; intento < 12 && paleta.length < 3; intento += 1) {
      const nota = conPeso(tirar, idioma.notas);
      if (!paleta.includes(nota)) paleta.push(nota);
    }
    const sitios = unoDe(tirar, SITIOS);
    const [minimo, maximo] = idioma.mueve;
    const cuantas = esDePedal ? 1 : minimo + Math.floor(tirar() * (maximo - minimo + 1));
    const figura = (lugares, notas) => {
      const alturas = Array(8).fill(0);
      lugares.forEach((lugar, indice) => { alturas[lugar] = notas[indice % notas.length]; });
      return alturas;
    };
    const lugaresDeA = sitios.slice(0, cuantas).sort((antes, despues) => antes - despues);
    // La respuesta empieza como la pregunta y acaba en otra nota; el cierre junta su movimiento al final del compás.
    const paletaDeB = [...paleta.slice(1), paleta[0]];
    const lugaresDeB = tirar() < 0.5 ? lugaresDeA : sitios.slice(0, cuantas + 1).sort((antes, despues) => antes - despues);
    const figuras = {
      A: figura(lugaresDeA, paleta),
      B: figura(lugaresDeB, paletaDeB),
      C: figura(cuantas > 1 ? [5, 6, 7] : [6, 7], tirar() < 0.5 ? paleta : [...paleta].reverse()),
      '·': Array(8).fill(0),
    };
    const forma = esDePedal
      ? unoDe(tirar, [['·', '·', '·', 'B'], ['·', 'A', '·', 'B'], ['·', '·', 'A', 'C']])
      : unoDe(tirar, FORMAS).map((letra, indice) => (indice > 0 && indice < 3 && tirar() < idioma.quietud ? '·' : letra));
    return { forma, figuras, paleta, quintaLibre: idioma.quintaLibre === true };
  }

  let guardado = { llave: null, motivo: null };
  function recetaViva() {
    return (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
  }
  function deLaCancion(genero) {
    const nombre = String(genero || '').toLowerCase();
    const idioma = Object.prototype.hasOwnProperty.call(IDIOMAS, nombre) ? IDIOMAS[nombre] : null;
    if (!idioma || !window.Semillas) return null;
    // El tema que se parte en dos y las naves llevan su propio bajo escrito.
    if (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()) return null;
    const receta = recetaViva();
    const cara = String(receta.subgenre || receta.id || '').toLowerCase();
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const llave = `${nombre}|${cara}|${cancion}`;
    if (guardado.llave !== llave) {
      const tirar = window.Semillas.azar(nombre, cara, cancion, 'motivo-de-bajo');
      guardado = { llave, motivo: escribir(tirar, idioma, CARAS_DE_PEDAL.test(cara) || receta.bajoEnPedal === true) };
    }
    return guardado.motivo;
  }

  function clasesDeLaEscala() {
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 36) + (Number(estado.autoComposerKeyShift) || 0);
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || !intervalos.length) return null;
    return new Set(intervalos.map((intervalo) => (((tonica + intervalo) % 12) + 12) % 12));
  }

  /** El intervalo ya decidido para este acorde: la tercera que toque, y nada que no sea de la escala. */
  function intervaloEnLaEscala(intervalo, raiz, escala) {
    const cabe = (semitonos) => !escala || escala.has((((raiz + semitonos) % 12) + 12) % 12);
    if (intervalo === 't') return cabe(3) ? 3 : cabe(4) ? 4 : 0;
    if (cabe(intervalo)) return intervalo;
    return intervalo === 9 && cabe(8) ? 7 : 0;
  }

  function faseDelCompas(compasAbsoluto) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return '';
    return String((window.getAutoComposerPhaseAtBar(compasAbsoluto) || {}).key || '').toLowerCase();
  }

  function aplicar(notas, { genero, compasBase = 0, raices = null, raiz = 36, pasosPorCompas = 16 } = {}) {
    if (!Array.isArray(notas) || notas.length < 2) return notas;
    const motivo = deLaCancion(genero);
    if (!motivo) return notas;
    const escala = clasesDeLaEscala();
    const porCompas = new Map();
    for (const nota of notas) {
      const compas = Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      if (!porCompas.has(compas)) porCompas.set(compas, []);
      porCompas.get(compas).push(nota);
    }
    for (const [compas, delCompas] of porCompas) {
      const compasAbsoluto = compasBase + compas;
      // El valle descansa en la raíz: ahí el bajo es una nota larga o casi nada, y el riff vuelve cuando vuelve el motor.
      if (/^(break|breakdown|outro)$/.test(faseDelCompas(compasAbsoluto))) continue;
      const letra = motivo.forma[((compasAbsoluto % 4) + 4) % 4];
      if (letra === '·') continue;
      const figura = motivo.figuras[letra];
      const raizDelCompas = Math.round(Array.isArray(raices) && Number.isFinite(Number(raices[compas])) ? Number(raices[compas]) : Number(raiz));
      if (!Number.isFinite(raizDelCompas)) continue;
      delCompas.sort((antes, despues) => antes.startStep - despues.startStep);
      const distancia = (nota) => (((Math.round(nota.pitch) - raizDelCompas) % 12) + 12) % 12;
      const suya = (nota) => distancia(nota) === 0 || (motivo.quintaLibre && distancia(nota) === 7);
      const suelos = delCompas.filter((nota) => distancia(nota) === 0).map((nota) => Math.round(nota.pitch));
      const enSuMano = delCompas.filter((nota, indice) => indice > 0 && !nota.__delWub && suya(nota));
      if (!enSuMano.length || !suelos.length) continue;
      const suelo = Math.min(...suelos);
      for (const nota of enSuMano) if (distancia(nota) === 7) nota.pitch = suelo;
      const corchea = (nota) => Math.min(7, Math.floor((nota.startStep - compas * pasosPorCompas) / (pasosPorCompas / 8)));
      let movidas = enSuMano.map((nota) => [nota, figura[corchea(nota)]]).filter(([, intervalo]) => intervalo !== 0);
      // Con pocos golpes la figura puede caer toda en silencios: entonces habla el último golpe, que es donde contesta un bajista.
      if (!movidas.length) movidas = [[enSuMano[enSuMano.length - 1], figura.filter((intervalo) => intervalo !== 0).pop()]];
      // La línea que ya venía con dibujo (la 303, un riff escrito) se queda con el suyo: aquí se llega como mucho a dos de cada
      // cinco golpes fuera de la raíz. Lo que sobra se quita por delante, que el final del compás es el que contesta.
      const yaSeMueven = delCompas.filter((nota) => distancia(nota) !== 0).length;
      const sitioLibre = Math.max(yaSeMueven ? 0 : 1, Math.floor(delCompas.length * FUERA_DE_LA_RAIZ_HASTA) - yaSeMueven);
      if (!sitioLibre) continue;
      for (const [nota, pedido] of movidas.slice(-sitioLibre)) {
        const intervalo = intervaloEnLaEscala(pedido, raizDelCompas, escala);
        if (!intervalo) continue;
        const pasoEnCompas = nota.startStep - compas * pasosPorCompas;
        if (intervalo === 5 && pasoEnCompas % 4 === 0) continue;
        nota.pitch = suelo + intervalo;
        nota.__delRiff = true;   // es composición: la regla del tiempo fuerte la lee y no la corrige
        nota.__delMotivo = true;
      }
    }
    return notas;
  }

  /** Con bajo medio, el sub se queda quieto debajo y canta el de arriba; sin él, el dibujo lo hace el sub. */
  function elSubSeMueve(genero) {
    // Al plano y no solo al arreglo: en los primeros clips el bajo medio aún no está puesto y el sub se movía unos compases.
    const planos = typeof window.getAutoDjComposerTrackBlueprints === 'function' ? window.getAutoDjComposerTrackBlueprints(genero) : null;
    if (Array.isArray(planos) && planos.some((pista) => String((pista && pista.id) || '').toLowerCase() === 'bass_mid')) return false;
    const medio = typeof window.getClipsForTrack === 'function' ? window.getClipsForTrack('bass_mid') : null;
    return !(Array.isArray(medio) && medio.length);
  }

  /** El sub debajo de un bajo medio que canta: solo raíz y octava (dos notas distintas ahí abajo es barro). */
  function aquietarElSub(notas, { genero, raices = null, raiz = 36, pasosPorCompas = 16 } = {}) {
    if (!Array.isArray(notas) || !deLaCancion(genero)) return notas;
    for (const nota of notas) {
      const compas = Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      const raizDelCompas = Math.round(Array.isArray(raices) && Number.isFinite(Number(raices[compas])) ? Number(raices[compas]) : Number(raiz));
      // La cuarta, la quinta y la b7 de los cierres bajan a la raíz; la b2 del búnker se queda, que es su amenaza.
      const distancia = (((nota.pitch - raizDelCompas) % 12) + 12) % 12;
      if (distancia === 5 || distancia === 7 || distancia === 10) nota.pitch -= distancia;
    }
    return notas;
  }

  window.MotivoDeBajo = { aplicar, aquietarElSub, deLaCancion, elSubSeMueve };
})();
