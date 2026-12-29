/**
 * LA MÁQUINA DE LA TRIBU — los sintes que contestan a los tambores en `raiz-tribal` (2026-12-27).
 * ================================================================================================
 * El usuario: la cara «desentona… lo otro es electrónico y esto es como muy de guitarreo», «es muy sosa». Bajo y guitarra
 * tocaban el mismo riff de principio a fin y no había nada más. El riff se queda —frigio, oscuro, es su carácter—
 * pero lo lleva solo el bajo sintético (riff-de-bajo-de-cancion.js, `riffDeBajo: 'tribal'`). Encima, tres papeles:
 *   lead        la voz: en el verso contesta en el hueco que dejan los tambores (tambores-de-la-tribu.js); en la subida
 *               insiste cada vez más arriba; en el estribillo canta el grito de la canción.
 *   synth_stab  los golpes: solo en el estribillo y al final de la subida, con el acento del compás.
 *   pad         el suelo: raíz y quinta tenidas, sin tercera, para no rozar la segunda menor del riff.
 * Cada canción compone los suyos. Los clips vacíos son silencio A PROPÓSITO.
 *
 * La cara lo pide con `maquinaDeLaTribu: true`. Lo llama refresh-managed-clip-midi.js antes que a los escritores genéricos.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const COMPASES_DEL_GRITO_LARGO = 16;   // cada tantos compases de estribillo, la última frase sube
  const MITAD_DE_LA_CANCION = 48;        // compases: la forma de la cara ronda los 96
  const SUELO_DE_LA_VOZ = 57;     // La3: por encima del bajo y de los tambores
  const TECHO_DE_LA_VOZ = 84;     // Do6: más arriba el hoover pincha
  const SUELO_DEL_GOLPE = 50;
  const SUELO_DEL_COLCHON = 45;

  // CADA CANCIÓN COMPONE SU GRITO Y SU LLAMADA. Son reglas, no una lista: con cuatro frases escritas a mano se
  // aprenderían en una tarde. Dentro de la canción el motivo sí vuelve, que es lo que la hace canción.
  // Semitonos del frigio sobre la raíz, una octava y media: 1 y 13 son la segunda menor, la nota que lo hace oscuro.
  const FRIGIO = [0, 1, 3, 5, 7, 8, 10, 12, 13, 15];
  const GRADO_DE_LA_QUINTA = 4;
  const GRADO_DE_LA_OCTAVA = 7;
  const enElFrigio = (grado) => FRIGIO[Math.max(0, Math.min(FRIGIO.length - 1, grado))];

  // La llamada del verso: de dos a cuatro notas con su propio ritmo (los pasos entre una y otra). La pregunta se queda en el
  // aire; la respuesta lleva el mismo ritmo y baja hasta la raíz por la segunda menor.
  const RITMOS_DE_LLAMADA = [[2], [3], [1, 1], [1, 2], [2, 1], [2, 2], [1, 3], [3, 1], [1, 1, 1], [1, 1, 2], [2, 1, 1], [1, 2, 1]];
  function componerLlamada(tirar) {
    const separaciones = RITMOS_DE_LLAMADA[Math.floor(tirar() * RITMOS_DE_LLAMADA.length)];
    const cuantas = separaciones.length + 1;
    const pregunta = [1 + Math.floor(tirar() * GRADO_DE_LA_OCTAVA)];
    while (pregunta.length < cuantas) {
      const movimiento = [-2, -1, -1, 0, 1, 1, 2, 3][Math.floor(tirar() * 8)];
      pregunta.push(Math.max(1, Math.min(GRADO_DE_LA_OCTAVA + 1, pregunta[pregunta.length - 1] + movimiento)));
    }
    // Todas en la misma altura es un timbre de puerta, no una pregunta.
    if (new Set(pregunta).size === 1) pregunta[cuantas - 1] += pregunta[0] > 2 ? -1 : 2;
    const respuesta = pregunta.map((grado, orden) => Math.min(grado, cuantas - 1 - orden + (orden < cuantas - 2 ? 1 : 0)));
    return { separaciones, pregunta: pregunta.map(enElFrigio), respuesta: respuesta.map(enElFrigio) };
  }

  // El ritmo del grito: de dos a cuatro notas que llenan el compás. A veces entra tarde y deja que el bombo hable antes.
  function componerRitmo(tirar) {
    const entrada = tirar() < 0.3 ? 2 : 0;
    const golpes = [];
    let paso = entrada;
    while (paso < PASOS && golpes.length < 4) {
      const quedan = PASOS - paso;
      const posibles = [2, 3, 4, 6, 6, 8].filter((largo) => largo === quedan || quedan - largo >= 2);
      const duracion = golpes.length === 3 ? quedan : posibles[Math.floor(tirar() * posibles.length)];
      golpes.push([paso, duracion]);
      paso += duracion;
    }
    // Una sola nota que ocupe el compás no es un ritmo: se parte por donde se siente.
    return golpes.length > 1 ? golpes : [[entrada, 6], [entrada + 6, PASOS - entrada - 6]];
  }

  // El grito: A · A un grado abajo · A con la cima · cadencia. Por grados, con un solo salto, y siempre cierra b2 → raíz
  // (o b6 → quinta).
  function componerGrito(tirar) {
    const ritmo = componerRitmo(tirar);
    const enLaOctava = tirar() < 0.6;
    const centro = enLaOctava ? GRADO_DE_LA_OCTAVA : GRADO_DE_LA_QUINTA;
    const dondeSalta = Math.floor(tirar() * ritmo.length);
    let grado = centro;
    const contorno = ritmo.map((sinUso, orden) => {
      if (orden > 0) grado += (tirar() < 0.5 ? 1 : -1) * (orden === dondeSalta ? 2 : 1);
      grado = Math.max(centro - 3, Math.min(centro + 2, grado));
      return grado;
    });
    const conAlturas = (grados) => ritmo.map(([paso, duracion], orden) => [paso, enElFrigio(grados[orden]), duracion]);
    const conCima = contorno.slice();
    conCima[conCima.length - 1] = Math.max(...contorno) + 1;
    const cadencia = [[ritmo[0][0], enElFrigio(centro + 1), 8 - ritmo[0][0]], [8, enElFrigio(centro), 8]];
    return [conAlturas(contorno), conAlturas(contorno.map((altura) => altura - 1)), conAlturas(conCima), cadencia];
  }

  // Los golpes del estribillo: tres contratiempos del bombo a negras, separados al menos dos pasos.
  function componerGolpes(tirar) {
    const libres = [2, 3, 6, 7, 10, 11, 14];
    const elegidos = [];
    while (elegidos.length < 3 && libres.length) {
      const [paso] = libres.splice(Math.floor(tirar() * libres.length), 1);
      if (elegidos.every((otro) => Math.abs(otro - paso) >= 2)) elegidos.push(paso);
    }
    return elegidos.sort((uno, otro) => uno - otro);
  }

  function recetaDeLaTribu() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return receta && receta.maquinaDeLaTribu === true && String(receta.genre || '').toLowerCase() === 'fusion' ? receta : null;
  }

  let laDeAhora = { clave: '', material: null };
  function materialDeLaCancion() {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const clave = `${cancion}${window.Semillas ? window.Semillas.salDeLaSesion() : ''}`;
    if (laDeAhora.clave !== clave || !laDeAhora.material) {
      const dado = (que) => (window.Semillas ? window.Semillas.azar('fusion', 'tribu', que, clave) : Math.random);
      laDeAhora = { clave, material: { llamada: componerLlamada(dado('llamada')), grito: componerGrito(dado('grito')), golpes: componerGolpes(dado('golpes')), golpesDelCierre: componerGolpes(dado('golpes-cierre')), golpesDelRegreso: componerGolpes(dado('golpes-regreso')) } };
    }
    return laDeAhora.material;
  }

  function enSuOctava(raiz, suelo) {
    return suelo + ((((Math.round(raiz) - suelo) % 12) + 12) % 12);
  }

  const nota = (altura, paso, duracion, velocidad) => ({
    pitch: altura, startStep: paso, durationSteps: Math.max(1, duracion), velocity: Math.round(Math.max(40, Math.min(127, velocidad))),
  });

  const unaOctavaMas = (altura) => (altura + 12 <= TECHO_DE_LA_VOZ ? altura + 12 : altura);

  // Coloca la llamada en el hueco de los tambores: la última nota se queda sonando hasta que ellos vuelven.
  function enElHueco(alturas, separaciones, [desde, hasta], raiz, velocidad) {
    const largo = separaciones.reduce((suma, separacion) => suma + separacion, 0);
    let paso = desde + (hasta - desde - largo >= 3 ? 1 : 0);
    return alturas.map((intervalo, orden) => {
      const esLaUltima = orden === alturas.length - 1;
      const golpe = nota(raiz + intervalo, paso, esLaUltima ? hasta - paso + 1 : separaciones[orden], velocidad + (esLaUltima ? 6 : 0));
      paso += separaciones[orden] || 0;
      return golpe;
    });
  }

  function vozDelCompas(delCompas, momento, raiz) {
    const { papel, hueco } = delCompas;
    const llamada = materialDeLaCancion().llamada;
    if (papel === 'groove') {
      // El primer compás de la frase es solo de los tambores: si la máquina hablara en todos dejaría de ser respuesta.
      if (!hueco || momento.dentro % 4 === 0) return [];
      return enElHueco(momento.dentro % 4 === 1 ? llamada.pregunta : llamada.respuesta, llamada.separaciones, hueco, raiz, 92);
    }
    if (papel === 'build') {
      if (!hueco) return [];
      const respuesta = enElHueco(llamada.pregunta, llamada.separaciones, hueco, raiz, 94 + Math.min(16, momento.dentro * 2));
      return momento.quedan <= 4 ? respuesta.map((golpe) => ({ ...golpe, pitch: unaOctavaMas(golpe.pitch) })) : respuesta;
    }
    if (papel === 'estribillo') {
      const grito = materialDeLaCancion().grito;
      // La última frase de cada dieciséis compases sube lo que le quepa: el grito crece sin dejar de ser él.
      const compasDelGrito = grito[momento.dentro % 4];
      const conOctava = momento.dentro % COMPASES_DEL_GRITO_LARGO >= COMPASES_DEL_GRITO_LARGO - 4;
      return compasDelGrito.map(([paso, intervalo, duracion]) => nota(conOctava ? unaOctavaMas(raiz + intervalo) : raiz + intervalo, paso, duracion, paso === 0 ? 112 : 104));
    }
    return [];
  }

  // TRES DIBUJOS, NO UNO (2026-12-28, juez: el mismo ritmo en el 83 % de los compases y nada nuevo desde el 33). El cuarto compás
  // de cada frase contesta con otro, y los estribillos de la segunda mitad vuelven con uno sin estrenar.
  function golpesDelCompas(delCompas, momento, raiz, compasAbsoluto) {
    const { golpes, golpesDelCierre, golpesDelRegreso } = materialDeLaCancion();
    const esElRegreso = compasAbsoluto - momento.dentro >= MITAD_DE_LA_CANCION;
    const dibujo = momento.dentro % 4 === 3 ? golpesDelCierre : (esElRegreso ? golpesDelRegreso : golpes);
    if (delCompas.papel === 'build') return momento.quedan <= 4 ? [nota(raiz, 0, 2, 100), nota(raiz + 7, 0, 2, 92)] : [];
    if (delCompas.papel !== 'estribillo') return [];
    // La segunda menor en el último golpe del segundo y cuarto compás: el mordisco frigio que tira hacia la raíz.
    return dibujo.flatMap((paso, orden) => {
      const muerde = momento.dentro % 2 === 1 && orden === dibujo.length - 1 ? 1 : 0;
      return [nota(raiz + muerde, paso, 2, 108), nota(raiz + 7 + muerde, paso, 2, 98)];
    });
  }

  function colchonDelCompas(delCompas, momento, raiz) {
    if (delCompas.papel === 'intro' && momento.dentro < 4) return [];
    // Flojo a propósito: era la pista más fuerte de la cara y tapaba los tambores, que son los que mandan (12-27).
    return [nota(raiz, 0, PASOS, 62), nota(raiz + 7, 0, PASOS, 54), nota(raiz + 12, 0, PASOS, 48)];
  }

  const ESCRITORES = {
    lead: { suelo: SUELO_DE_LA_VOZ, escribir: vozDelCompas },
    synth_stab: { suelo: SUELO_DEL_GOLPE, escribir: golpesDelCompas },
    pad: { suelo: SUELO_DEL_COLCHON, escribir: colchonDelCompas },
  };

  // EL MODO ES EL DE LA CANCIÓN, NO EL DE CADA ACORDE (2026-12-29, raíz tribal «desentona»: el 35 % de lo que cantaba el solista
  // caía fuera). La armonía alterna la tónica y su segunda menor; escrito sobre esa raíz, el frigio entero subía un semitono y
  // en el compás de La♯ sonaban Re♯, Fa♯ y Sol♯ contra una canción en La. Lo que se sale baja al grado que tiene debajo. Solo en
  // ese acorde: sobre la tónica los colores de paso del bajo (la quinta bemol) son a propósito. Lo usa también riffTribal.
  const claseDe = (altura) => ((Math.round(altura) % 12) + 12) % 12;
  const CLASES_DEL_FRIGIO = new Set(FRIGIO.map(claseDe));
  function enElModoDeLaCancion(altura, raizDelAcorde, desplazamiento) {
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number.isFinite(Number(desplazamiento)) ? Number(desplazamiento) : Number(estado.autoComposerKeyShift) || 0);
    if (claseDe(raizDelAcorde - tonica) !== 1) return altura;
    return CLASES_DEL_FRIGIO.has(claseDe(altura - tonica)) ? altura : altura - 1;
  }

  /** Escribe el clip si la cara lo pide y la pista es suya. Devuelve true si lo ha escrito (aunque quede en silencio). */
  function escribir(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, traceComposition } = {}) {
    const escritor = ESCRITORES[trackLower];
    const tambores = window.TamboresDeLaTribu;
    if (!escritor || !midiClip || !clip || !tambores || !recetaDeLaTribu()) return false;
    tambores.coro?.pedirSonidos();   // al componer, para que el djembé y la gente estén cuando suene el primer compás
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const notas = [];
    for (let indice = 0; indice < compases; indice += 1) {
      const raizDelCompas = Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[indice]))
        ? Number(chordRootPerBarForClip[indice]) : Number(chordRootForClip);
      if (!Number.isFinite(raizDelCompas)) continue;
      const delCompas = tambores.compas(compasInicial + indice);
      const momento = tambores.momento(compasInicial + indice);
      for (const golpe of escritor.escribir(delCompas, momento, enSuOctava(raizDelCompas, escritor.suelo), compasInicial + indice)) {
        notas.push({ ...golpe, pitch: enElModoDeLaCancion(golpe.pitch, raizDelCompas, keyShiftForClip), startStep: golpe.startStep + indice * PASOS });
      }
    }
    midiClip.notes = notas;
    midiClip.length = compases * PASOS;
    window.normalizeMidiClipNotePositionsInClip?.(midiClip);
    window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    if (typeof traceComposition === 'function') traceComposition({ generator: 'MaquinaDeLaTribu', role: notas.length ? trackLower : 'silencio' });
    // La foto que el final de refresh-managed-clip-midi restaura: los pases del solista no valen para una respuesta medida.
    midiClip.__notasDelRiffDeBanda = midiClip.notes.map((golpe) => ({ ...golpe }));
    return true;
  }

  window.MaquinaDeLaTribu = { escribir, materialDeLaCancion, enElModoDeLaCancion };
})();
