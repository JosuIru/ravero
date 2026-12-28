/**
 * LA MÁQUINA DE LA RABIA — la cara `crossover-rage` de fusión, en electrónico (2026-12-28).
 * ================================================================================================
 * El usuario: «no pega mucho dentro de fusión, tiene que ser más electrónica para que encaje, y aparte es un poco sosa». Era
 * una banda de tres. Se queda lo que es suyo —el riff sincopado a 86-106 ES la melodía (riffs-de-crossover.js, que
 * escribe uno por canción)— y cambia quién lo toca: un bajo que gruñe y HABLA. Cada nota larga trae su palabra: cómo abre y
 * cierra el filtro mientras dura (el mecanismo de frase-del-wub.js).
 *
 *   bass        el riff, con sus palabras. Al final de la subida se engancha en un trozo cada vez más corto y se queda
 *               callado un tiempo antes del estribillo; dentro del estribillo se atasca una vez cada ocho compases.
 *   lead        en el verso contesta en el hueco del riff, con la voz de la canción; en el estribillo dobla los golpes
 *               fuertes del riff por arriba.
 *   synth_stab  el martillazo del estribillo, con el patrón de la canción.
 *   pad         la raíz tenida, en dos octavas, en la intro, la subida y el break: aire para que el estribillo pese.
 *
 * El enganche y el atasco se aplican al compás ya escrito, así que bajo y solista se atascan a la vez.
 * La cara lo pide con `maquinaDeLaRabia: true` y `riffDeBajo: 'rabia'`.
 */
(function () {
  'use strict';

  const PASOS = 16;
  const COMPASES_DEL_ESTRIBILLO_LARGO = 16;
  const SUELO_DEL_SOLISTA = 57;
  const TECHO_DEL_SOLISTA = 84;
  const SUELO_DEL_GOLPE = 50;
  const SUELO_DEL_COLCHON = 45;
  const FUERZA_DE_GOLPE_FUERTE = 100;   // el riff escribe los golpes a vel+4 y los flojos a vel−10

  const elegir = (lista, tirar) => lista[Math.floor(tirar() * lista.length)];
  const nota = (altura, paso, duracion, velocidad) => ({
    pitch: Math.round(altura), startStep: paso, durationSteps: Math.max(1, Math.round(duracion)),
    velocity: Math.round(Math.max(40, Math.min(127, velocidad))),
  });

  // LAS PALABRAS DE LA CANCIÓN: qué dice el filtro en las notas medias y en las largas. El verso y el estribillo no dicen lo
  // mismo, y la nota que cierra el compás a veces dice otra cosa.
  const PALABRAS_MEDIAS = ['largo', 'corchea', 'semicorchea'];
  const PALABRAS_LARGAS = ['corchea', 'tresillo', 'semicorchea', 'negra'];
  function componerPalabras(tirar) {
    const media = elegir(PALABRAS_MEDIAS, tirar);
    const larga = elegir(PALABRAS_LARGAS, tirar);
    return { media, larga, cierre: elegir(PALABRAS_LARGAS.filter((palabra) => palabra !== larga), tirar) };
  }

  // LA VOZ QUE CONTESTA: ritmo y contorno propios de la canción. Las cuatro maneras son gestos de máquina, no melodías.
  const PENTATONICA_MENOR = [0, 3, 5, 7, 10, 12, 15];
  const RITMOS_DE_RESPUESTA = [[0, 3], [0, 2, 3], [0, 3, 6], [0, 1, 3], [0, 2, 5], [0, 4], [0, 3, 4], [0, 2, 4, 5]];
  function componerRespuesta(tirar) {
    const manera = elegir(['frase', 'tartamudeo', 'sirena', 'grito'], tirar);
    const grado = 2 + Math.floor(tirar() * 4);
    const bajada = 1 + Math.floor(tirar() * 2);
    const paso = elegir([1, 2], tirar);
    const ritmo = elegir(RITMOS_DE_RESPUESTA, tirar);
    const contorno = ritmo.map((sinUso, orden) => Math.max(0, Math.min(PENTATONICA_MENOR.length - 1, grado + (orden ? elegir([-2, -1, 1, 2], tirar) : 0))));
    if (new Set(contorno).size === 1) contorno[contorno.length - 1] = grado - 1;
    return { manera, grado, bajada, paso, ritmo, contorno };
  }

  // Los martillazos: de dos a cuatro por compás, nunca en el uno (es del bombo y del bajo) y separados.
  function componerMartillo(tirar) {
    const libres = [3, 4, 6, 7, 10, 11, 12, 14];
    const cuantos = 2 + Math.floor(tirar() * 3);
    const elegidos = [];
    while (elegidos.length < cuantos && libres.length) {
      const [paso] = libres.splice(Math.floor(tirar() * libres.length), 1);
      if (elegidos.every((otro) => Math.abs(otro - paso) >= 2)) elegidos.push(paso);
    }
    return elegidos.sort((uno, otro) => uno - otro);
  }

  function recetaDeLaRabia() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return receta && receta.maquinaDeLaRabia === true && String(receta.genre || '').toLowerCase() === 'fusion' ? receta : null;
  }

  let laDeAhora = { clave: '', material: null };
  function materialDeLaCancion() {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const clave = `${cancion}${window.Semillas ? window.Semillas.salDeLaSesion() : ''}`;
    if (laDeAhora.clave !== clave || !laDeAhora.material) {
      const dado = (que) => (window.Semillas ? window.Semillas.azar('fusion', 'rabia', que, clave) : Math.random);
      const dadoDelAtasco = dado('atasco');
      laDeAhora = {
        clave,
        material: {
          palabrasDelVerso: componerPalabras(dado('palabras del verso')),
          palabrasDelEstribillo: componerPalabras(dado('palabras del estribillo')),
          respuesta: componerRespuesta(dado('respuesta')),
          martillo: componerMartillo(dado('martillo')),
          atasco: { compas: elegir([3, 5, 6, 7], dadoDelAtasco), trozo: elegir([2, 3, 4], dadoDelAtasco), desde: elegir([4, 8, 8], dadoDelAtasco) },
        },
      };
    }
    return laDeAhora.material;
  }

  const momento = (compasAbsoluto) => window.TamboresDeLaTribu?.momento(compasAbsoluto) || { papel: 'groove', dentro: 0, quedan: 8, conSeccion: false };

  // EL ENGANCHE: desde `desde`, el compás repite su primer trozo de `trozo` pasos hasta `hasta`, como un disco atascado.
  // Un trozo que empieza en silencio no engancha nada: se queda con la primera nota del compás.
  function enganchar(golpes, base, trozo, desde, hasta) {
    const enElCompas = golpes.map((golpe) => ({ ...golpe, startStep: golpe.startStep - base }));
    const delTrozo = enElCompas.filter((golpe) => golpe.startStep < trozo);
    const muestra = delTrozo.length ? delTrozo : enElCompas.slice(0, 1).map((golpe) => ({ ...golpe, startStep: 0 }));
    const salida = enElCompas.filter((golpe) => golpe.startStep < desde).map((golpe) => ({ ...golpe, durationSteps: Math.min(golpe.durationSteps, desde - golpe.startStep) }));
    for (let inicio = desde; inicio < hasta; inicio += trozo) {
      for (const golpe of muestra) {
        const paso = inicio + golpe.startStep;
        if (paso < hasta) salida.push({ ...golpe, startStep: paso, durationSteps: Math.min(golpe.durationSteps, trozo - golpe.startStep, hasta - paso) });
      }
    }
    return salida.map((golpe) => ({ ...golpe, startStep: golpe.startStep + base }));
  }

  // Lo que la máquina le hace al riff según dónde esté la canción. Lo comparten el bajo y el solista que lo dobla.
  function conSuGesto(golpes, base, { papel, dentro, quedan, conSeccion }) {
    if (!golpes.length) return golpes;
    // Solo si la subida tiene cuatro compases por delante: en una de dos se comería el riff entero.
    if (papel === 'build' && conSeccion && dentro + quedan >= 4) {
      if (quedan === 3) return enganchar(golpes, base, 8, 8, PASOS);
      if (quedan === 2) return enganchar(golpes, base, 4, 4, PASOS);
      // El último compás: dos pasos en bucle y un tiempo de silencio. El estribillo cae en ese hueco.
      if (quedan <= 1) return enganchar(golpes, base, 2, 0, 12);
    }
    const { atasco } = materialDeLaCancion();
    // Cada cuarto compás del verso el riff calla a la mitad: ahí contesta la voz, sin nadie debajo.
    if (papel === 'groove' && dentro % 4 === 3) {
      return golpes.filter((golpe) => golpe.startStep - base < 8).map((golpe) => ({ ...golpe, durationSteps: Math.min(golpe.durationSteps, 8 - (golpe.startStep - base)) }));
    }
    if (papel === 'estribillo' && dentro % 8 === atasco.compas) return enganchar(golpes, base, atasco.trozo, atasco.desde, PASOS);
    return golpes;
  }

  // EL RIFF SIN PÚA. El generador escribe para una mano derecha: la mitad de los golpes son cuerda apagada, y con ellos no quedaba
  // ni una nota larga en la que el filtro pudiera decir algo (simulado: 14 de 14 notas secas). Fuera las apagadas, y cada golpe
  // que queda dura hasta el siguiente. Si el riff para a mitad de compás, la parada se respeta.
  const DESVIO_DE_LA_APAGADA = 20;
  const TOPE_DE_LA_LIGADURA = 6;
  function sinPua(golpes, base, velocidad) {
    const vivos = golpes.filter((golpe) => golpe.velocity > velocidad - DESVIO_DE_LA_APAGADA).sort((uno, otro) => uno.startStep - otro.startStep);
    if (!vivos.length) return golpes;
    const fin = Math.max(...golpes.map((golpe) => golpe.startStep + golpe.durationSteps)) <= base + 8 ? base + 8 : base + PASOS;
    return vivos.map((golpe, orden) => {
      const siguiente = orden + 1 < vivos.length ? vivos[orden + 1].startStep : fin;
      return { ...golpe, durationSteps: Math.max(1, Math.min(TOPE_DE_LA_LIGADURA, siguiente - golpe.startStep)) };
    });
  }

  function palabraDe(golpe, palabras, esElCierre) {
    if (golpe.durationSteps < 2) return 'quieto';
    if (golpe.durationSteps < 4) return palabras.media;
    return esElCierre ? palabras.cierre : palabras.larga;
  }

  /** Envuelve el escritor del riff (riff-de-bajo-de-cancion.js → ESCRITORES_DE_CARA.rabia): gesto de la sección y palabras. */
  function conPalabras(compasDelRiff) {
    return function (riff, ayudantes, raiz, base, velocidad, energia, compasAbsoluto) {
      const donde = momento(compasAbsoluto);
      // En el break el bajo sostiene la raíz y es el filtro lo que se mueve, despacio.
      const golpes = donde.papel === 'break' && !ayudantes.esLaGuitarra
        ? [ayudantes.nota(raiz, base, 14, velocidad - 6)]
        // EL BAJO TOCA EL RIFF ENTERO, no lo acompaña: el escritor le daría el fraseo del bajista de la banda (raíces, octavas), y
        // medido en la primera grabación solo tocaba dos notas mientras el riff quedaba para el solista del estribillo.
        : compasDelRiff(riff, { ...ayudantes, esLaGuitarra: true }, raiz, base, velocidad, energia, compasAbsoluto)
          ?.map((golpe) => (!ayudantes.esLaGuitarra && golpe.pitch > raiz + 12 ? { ...golpe, pitch: golpe.pitch - 12 } : golpe));
      if (!Array.isArray(golpes) || !recetaDeLaRabia()) return golpes;
      const material = materialDeLaCancion();
      const palabras = donde.papel === 'estribillo' ? material.palabrasDelEstribillo : material.palabrasDelVerso;
      const conGesto = conSuGesto(donde.papel === 'break' ? golpes : sinPua(golpes, base, velocidad), base, donde);
      return conGesto.map((golpe, orden) => ({
        ...golpe, palabraDelWub: donde.papel === 'break' ? 'negra' : palabraDe(golpe, palabras, orden === conGesto.length - 1),
      }));
    };
  }

  function enSuOctava(raiz, suelo) {
    return suelo + ((((Math.round(raiz) - suelo) % 12) + 12) % 12);
  }

  // El tramo más largo del compás en el que el riff no ataca: ahí cabe la respuesta.
  function huecoDelRiff(golpesDelRiff) {
    const ataques = [...new Set(golpesDelRiff.filter((golpe) => golpe.velocity >= FUERZA_DE_GOLPE_FUERTE - 12).map((golpe) => golpe.startStep))].sort((uno, otro) => uno - otro);
    let mejor = [8, PASOS];
    let largo = 0;
    ataques.forEach((paso, orden) => {
      const siguiente = orden + 1 < ataques.length ? ataques[orden + 1] : PASOS;
      if (siguiente - paso - 1 > largo) { largo = siguiente - paso - 1; mejor = [paso + 1, siguiente]; }
    });
    // Un hueco de menos de cuatro pasos no da para contestar: la voz toma la segunda mitad, por encima del riff.
    return largo >= 4 ? mejor : [8, PASOS];
  }

  function respuestaDelVerso(golpesDelRiff, donde, raiz) {
    // Pregunta el riff solo; la máquina contesta en los compases pares. En el primero de ocho no hay nadie más.
    if (donde.dentro % 2 === 0) return [];
    const { manera, grado, bajada, paso: separacion, ritmo, contorno } = materialDeLaCancion().respuesta;
    const [desde, hasta] = huecoDelRiff(golpesDelRiff);
    const largo = hasta - desde;
    const cierraLaFrase = donde.dentro % 4 === 3;
    const altura = (cual) => raiz + PENTATONICA_MENOR[Math.max(0, Math.min(PENTATONICA_MENOR.length - 1, cual))];
    if (manera === 'grito') return [nota(altura(cierraLaFrase ? grado - bajada : grado), desde, largo, 104)];
    const notas = [];
    if (manera === 'frase') {
      ritmo.forEach((entrada, orden) => {
        if (entrada >= largo) return;
        const siguiente = orden + 1 < ritmo.length ? Math.min(largo, ritmo[orden + 1]) : largo;
        const esLaUltima = orden === ritmo.length - 1;
        notas.push(nota(altura(cierraLaFrase && esLaUltima ? 0 : contorno[orden]), desde + entrada, siguiente - entrada, esLaUltima ? 104 : 96));
      });
      return notas;
    }
    for (let entrada = 0; entrada < largo; entrada += separacion) {
      const vuelta = notas.length;
      const cual = manera === 'sirena' ? grado - (vuelta % 2 ? bajada : 0) : grado + (cierraLaFrase ? -Math.floor(vuelta / 2) : 0);
      notas.push(nota(altura(cual), desde + entrada, separacion, 86 + Math.min(20, vuelta * 3)));
    }
    return notas;
  }

  function solistaDelCompas(golpesDelRiff, donde, raiz) {
    if (donde.papel === 'groove') return respuestaDelVerso(golpesDelRiff, donde, raiz);
    if (donde.papel !== 'estribillo' && !(donde.papel === 'build' && donde.quedan <= 4)) return [];
    // Solo los golpes fuertes: doblar cada semicorchea convertía el riff en una ametralladora (11-01, electro-rage).
    // En la segunda mitad de cada dieciséis compases, la octava: el estribillo crece sin cambiar de riff.
    const octava = donde.papel === 'estribillo' && donde.dentro % COMPASES_DEL_ESTRIBILLO_LARGO >= COMPASES_DEL_ESTRIBILLO_LARGO / 2 ? 12 : 0;
    return golpesDelRiff.filter((golpe) => golpe.velocity >= FUERZA_DE_GOLPE_FUERTE).map((golpe) => {
      let altura = golpe.pitch + octava;
      while (altura > TECHO_DEL_SOLISTA) altura -= 12;   // el riff abre hasta dos octavas; por encima el sinte pincha
      return nota(altura, golpe.startStep, Math.min(golpe.durationSteps, 4), golpe.velocity + 6);
    });
  }

  function martillazosDelCompas(golpesDelRiff, donde, raiz) {
    if (donde.papel !== 'estribillo') return [];
    const { martillo, atasco } = materialDeLaCancion();
    // En el compás atascado el martillo calla: el enganche se tiene que oír limpio.
    if (donde.dentro % 8 === atasco.compas) return [];
    const cierraLaFrase = donde.dentro % 4 === 3;
    return martillo.flatMap((paso, orden) => {
      const sube = cierraLaFrase && orden === martillo.length - 1 ? 3 : 0;
      return [nota(raiz + sube, paso, 2, 108), nota(raiz + 7 + sube, paso, 2, 98)];
    });
  }

  function colchonDelCompas(golpesDelRiff, donde, raiz) {
    // El último compás de la subida se queda sin suelo: es el silencio que hace grande al estribillo.
    if (!['intro', 'build', 'break', 'outro'].includes(donde.papel) || (donde.papel === 'build' && donde.quedan <= 1)) return [];
    // Sin quinta: el riff vive de la quinta bemol, y tenida debajo se oía desafinada (medido: Sol♯ contra La toda la intro).
    return [nota(raiz, 0, PASOS, 66), nota(raiz + 12, 0, PASOS, 58)];
  }

  const ESCRITORES = {
    lead: { suelo: SUELO_DEL_SOLISTA, escribir: solistaDelCompas, necesitaElRiff: true },
    synth_stab: { suelo: SUELO_DEL_GOLPE, escribir: martillazosDelCompas },
    pad: { suelo: SUELO_DEL_COLCHON, escribir: colchonDelCompas },
  };

  /** Escribe el clip si la cara lo pide y la pista es suya. Devuelve true si lo ha escrito (aunque quede en silencio). */
  function escribir(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = {}) {
    const escritor = ESCRITORES[trackLower];
    if (!escritor || !midiClip || !clip || !recetaDeLaRabia()) return false;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const notas = [];
    for (let indice = 0; indice < compases; indice += 1) {
      const raizDelCompas = Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[indice]))
        ? Number(chordRootPerBarForClip[indice]) : Number(chordRootForClip);
      if (!Number.isFinite(raizDelCompas)) continue;
      const raiz = enSuOctava(raizDelCompas, escritor.suelo);
      const golpesDelRiff = escritor.necesitaElRiff
        ? window.RiffDeBajoDeCancion?.compas('fusion', { nota, esLaGuitarra: true }, raiz, 0, FUERZA_DE_GOLPE_FUERTE, 1, compasInicial + indice, null) || [] : [];
      for (const golpe of escritor.escribir(golpesDelRiff, momento(compasInicial + indice), raiz)) {
        notas.push({ ...golpe, startStep: golpe.startStep + indice * PASOS });
      }
    }
    midiClip.notes = notas;
    midiClip.length = compases * PASOS;
    window.normalizeMidiClipNotePositionsInClip?.(midiClip);
    window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    if (typeof traceComposition === 'function') traceComposition({ generator: 'MaquinaDeLaRabia', role: notas.length ? trackLower : 'silencio' });
    // La foto que el final de refresh-managed-clip-midi restaura: los pases del solista no valen para un riff al unísono.
    midiClip.__notasDelRiffDeBanda = midiClip.notes.map((golpe) => ({ ...golpe }));
    return true;
  }

  window.MaquinaDeLaRabia = { escribir, conPalabras, materialDeLaCancion };
})();
