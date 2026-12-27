/**
 * LA GUITARRA DEL RIFF — la guitarra dobla el riff del bajo de la cara (2026-10-29).
 * ============================================================================
 * El usuario: «me gusta mucho la caña [del crossover y del thrash]; al ser fusión, ¿podemos tener en cuenta los estilos
 * metaleros y punks sin romper lo que tenemos?», y después: «dales». Medido antes: en crossover-rage —la cara de
 * crossover, cuyo comentario dice «el riff de guitarra ES la melodía»— la guitarra la escribía el solista genérico, una
 * melodía cantable encima de un bajo que tocaba otra cosa. En el crossover y en el groove thrash tribal no hay melodía
 * encima del riff: el riff ES la canción, y bajo y guitarra lo tocan juntos.
 *
 * Qué hace: si la cara de fusión declara `guitarraDelRiff: true` y un `riffDeBajo` (riff-de-bajo-de-cancion.js),
 * la pista `lead` toca ese MISMO riff, compás a compás y siguiendo el acorde, en el registro de la guitarra afinada
 * en Re, en las cuerdas medias (raíz entre Re3 y Do#4; en Re2 la muestra con ampli no tenía armónicos) y en quintas (power chord): raíz y quinta, que es como se toca un riff distorsionado.
 * El bajo lo toca una octava abajo por su lado. Mismo riff, misma semilla: unísono por construcción.
 *
 * Solo las caras que lo piden; el resto de fusión no cambia. Cuelga de window.RiffDeBajoDeCancion.guitarra (sin global nuevo).
 */
(function () {
  'use strict';

  const PASOS_POR_COMPAS = () => window.STEPS || 16;
  const SUELO_DE_LA_GUITARRA = 50;   // Re3: medido 10-29, en Re2 (sexta en Drop D) la muestra con ampli no da armónicos (agudos −33)
  const QUINTA = 7;

  function recetaQueLoPide() {
    if (typeof window.getActiveSongRecipe !== 'function') return null;
    let receta = null;
    try { receta = window.getActiveSongRecipe(); } catch (e) { return null; }
    if (!receta || !receta.riffDeBajo) return null;
    const genero = String(receta.genre || '').toLowerCase();
    // METAL (2026-10-31, riffs-de-metal.js) y la familia del rock (11-03, riffs-de-rock.js): la cara con riff de banda
    // lo toca en la rítmica, sin más bandera.
    if (GENEROS_CON_RIFF_DE_BANDA.test(genero)) return /^riff-/.test(receta.riffDeBajo) ? receta : null;
    return genero === 'fusion' && receta.guitarraDelRiff === true ? receta : null;
  }
  // En fusión el riff va en la pista `lead` (la cara no tiene rítmica propia); en metal, en la rítmica, una octava más
  // abajo que en el crossover: el power chord de metal vive en Mi2-Mi3 (ritmica-desde-patron, esRiffGrave).
  // El rock va en el mismo Mi2-Mi3 que metal; el funk rock toca su célula de notas sueltas en las cuerdas agudas (Mi3).
  const GENEROS_CON_RIFF_DE_BANDA = /^(metal|rock|hardrock|punk|grunge|funkrock)$/;
  const PISTA_DEL_RIFF = { fusion: 'lead', metal: 'guitar_rhythm', rock: 'guitar_rhythm', hardrock: 'guitar_rhythm', punk: 'guitar_rhythm', grunge: 'guitar_rhythm', funkrock: 'guitar_rhythm' };
  // METAL AFINADO EN SI (2026-11-06, «más contundente, denso y pesado»). Con suelo 40 (Mi2, afinación estándar) una
  // canción en Re subía la raíz a Re3: medido, la rítmica de thrash, doom y djent nunca bajaba de La2 (45) y su mediana
  // era 57 —el riff una octava por encima de donde se toca—. Con 35 cada tonalidad cae en la sexta cuerda bajada (Mi 40,
  // Re 38, Do 36, Si 35), como el metal de verdad; la Emily tiene la sexta grabada en Re♭2 (37). Medido: mediana 57 → 48,
  // rítmica sola 90-350 Hz +2-3 dB y 1,4-5,6 kHz −1-3 dB (no el «−33 sin armónicos» del 10-29 en Re2). En la MEZCLA no
  // añade grave (lo mandan bajo y bombo, ya en rango de las referencias) y cuesta 0,5-1,7 dB de 2,8-5,6 kHz, donde la
  // mezcla de metal ya va 4-6 dB por debajo de las 8 referencias. Volver: metal: 40.
  const SUELO_POR_GENERO = { fusion: SUELO_DE_LA_GUITARRA, metal: 35, rock: 40, hardrock: 40, punk: 40, grunge: 40, funkrock: 52 };

  // La raíz del acorde, plegada a la primera octava de la guitarra afinada en Re (38-49).
  function raizEnLaGuitarra(raiz, suelo = SUELO_DE_LA_GUITARRA) {
    if (!Number.isFinite(raiz)) return null;
    let altura = Math.round(raiz);
    while (altura < suelo) altura += 12;
    while (altura >= suelo + 12) altura -= 12;
    return altura;
  }

  function energiaDeLaCancion() {
    const estado = window.state || {};
    const intensidad = Number(estado.autoComposerIntensity);
    return Number.isFinite(intensidad) ? intensidad : 0.7;
  }

  // LA GUITARRA RESPIRA CON LA FORMA (2026-10-29, segunda tanda). Medido: con el riff entero en todas las secciones
  // la cara era un muro (crest 8,1 frente a 12,3 de las referencias). En el crossover el verso es bajo y batería con la guitarra
  // dando el golpe del uno y callando; el riff entero estalla en el estribillo. Aquí: en Groove/Verso solo los
  // golpes de la primera mitad del compás que caen en tiempo; en el Break, la raíz larga; en Build y Drop, el riff.
  // LA ENTRADA Y EL CIERRE DE LA BANDA (10-29 noche, «algo más? → dales»): la canción de crossover arranca con la
  // guitarra SOLA tocando una frase entera del riff (AAAB, cuatro compases) y en el quinto cae la banda de golpe;
  // y acaba con el riff hasta el final y un último golpe de todos a la vez, en seco, sin desvanecerse. Por eso
  // intro y outro van con el riff entero, y el último compás del outro es 'final'.
  // Roots solo respira en el break: el riff calla en una raíz tenida y los tambores toman la canción.
  const COMPASES_DE_GUITARRA_SOLA = 4;
  function momentoDeLaSeccion(compasAbsoluto) {
    if (typeof window.getArrangementContextForStep !== 'function') return null;
    try {
      const contexto = window.getArrangementContextForStep(compasAbsoluto * PASOS_POR_COMPAS());
      return contexto ? { nombre: String(contexto.section?.name || ''), dentro: Number(contexto.barInSection), quedan: Number(contexto.barsLeftInSection) } : null;
    } catch (e) { return null; }
  }
  function papelEnLaSeccion(compasAbsoluto, riffDeLaCara) {
    const momento = momentoDeLaSeccion(compasAbsoluto);
    if (!momento) return 'riff';
    // EL BREAKDOWN DE METAL ES LO MÁS PESADO, NO UN HUECO (2026-11-04, el usuario: «los breaks de metal se quedan
    // vacíos»). Aquí el riff pasaba a «tenida» (una nota por compás), el plan de capas apagaba todo lo demás y el bombo no
    // doblaba: quedaba una nota larga y el bajo. En un breakdown el riff sigue, A MEDIO TIEMPO (compasDeBanda estira el
    // compás del riff a dos: ver breakPesado) y con la púa a fondo, bombo y bajo con él.
    if (/^riff-/.test(riffDeLaCara) && /^break/i.test(momento.nombre)) return 'breakdown';
    if (/^break/i.test(momento.nombre)) return 'tenida';
    // En metal el estribillo es el mismo riff con la octava encima y la púa más fuerte.
    if (/^riff-/.test(riffDeLaCara)) return /^(drop|peak|final|chorus|estribillo)/i.test(momento.nombre) || (/^intro/i.test(momento.nombre) && caraDeMetalConRiff()) ? 'estribillo' : 'riff';
    if (riffDeLaCara !== 'crossover') return 'riff';
    if (/^outro/i.test(momento.nombre)) return momento.quedan <= 1 ? 'final' : 'estribillo';   // el cierre: toda la banda machaca
    if (/^(groove|verse|verso)$/i.test(momento.nombre)) return 'golpe';
    if (/^(build|bridge|pre)/i.test(momento.nombre)) return 'solo';
    if (/^(drop|peak|final|chorus|estribillo)/i.test(momento.nombre)) return 'estribillo';
    return 'riff';
  }
  // EL VERSO DEJA OÍR EL RIFF (2026-11-01, «muy limitados, un poco pobres»). El golpe del uno y el dos eran dos notas por
  // compás casi siempre en la raíz: 3-4 dibujos en la sección más larga. Sigue respirando contra el muro, pero por frases:
  // la guitarra pregunta en una mitad y calla en la otra, y en cada verso se queda un poco más. El cuarto es del scratch.
  function respirar(golpes, papel, base, compasEnLaCancion = 0) {
    if (papel === 'golpe') {
      const enLaFraseDeCuatro = ((compasEnLaCancion % 4) + 4) % 4;
      const pasadaDelVerso = Math.floor(compasEnLaCancion / 32);
      if (pasadaDelVerso >= 1 && enLaFraseDeCuatro === 2) return golpes;
      const contesta = enLaFraseDeCuatro === 1;
      return golpes.filter((golpe) => (contesta ? golpe.startStep - base >= 8 || golpe.startStep === base : golpe.startStep - base < 8))
        .map((golpe) => ({ ...golpe, durationSteps: Math.min(golpe.durationSteps, 3) }));
    }
    if (papel === 'tenida') return golpes.slice(0, 1).map((golpe) => ({ ...golpe, durationSteps: PASOS_POR_COMPAS() }));
    // El breakdown ya viene estirado a medio tiempo desde compasDeBanda; aquí solo la púa, más fuerte que en el verso.
    if (papel === 'breakdown') return golpes.map((golpe) => ({ ...golpe, velocity: Math.min(127, golpe.velocity + 6) }));
    // El golpe final: la raíz en el uno, fuerte y de medio compás; después, silencio.
    if (papel === 'final') return golpes.slice(0, 1).map((golpe) => ({ ...golpe, durationSteps: 8, velocity: 124 }));
    // En el estribillo el riff pega más fuerte: la banda entera empuja y la púa va a fondo.
    if (papel === 'estribillo') return golpes.map((golpe) => ({ ...golpe, velocity: Math.min(127, golpe.velocity + 10) }));
    return golpes;
  }

  // Lo que bajo y batería preguntan a la forma de la banda (crossover): ¿la guitarra está sola?, ¿es el golpe final?
  function caraDeEntradaYCierre() {
    const receta = recetaQueLoPide();
    return Boolean(receta && receta.riffDeBajo === 'crossover');
  }
  function guitarraSola(compasAbsoluto) {
    if (!caraDeEntradaYCierre()) return false;
    const momento = momentoDeLaSeccion(compasAbsoluto);
    return Boolean(momento && /^intro/i.test(momento.nombre) && momento.dentro < COMPASES_DE_GUITARRA_SOLA);
  }
  /** Por dónde va el cierre: su compás y cuánto ha avanzado (0..1), o null fuera de él. */
  function cierre(compasAbsoluto) {
    if (!caraDeEntradaYCierre()) return null;
    const momento = momentoDeLaSeccion(compasAbsoluto);
    if (!momento || !/^outro/i.test(momento.nombre) || momento.quedan <= 1) return null;
    return { compas: momento.dentro, avance: momento.dentro / Math.max(1, momento.dentro + momento.quedan - 2) };
  }
  // El baterista toca cuando la banda toca: ni con la guitarra sola, ni en el Break (es de la guitarra), ni tras el golpe.
  function bateristaToca(pasoAbsoluto) {
    if (!caraDeEntradaYCierre() || bandaCalla(pasoAbsoluto)) return false;
    const momento = momentoDeLaSeccion(Math.floor(pasoAbsoluto / PASOS_POR_COMPAS()));
    return Boolean(momento && !/^break/i.test(momento.nombre));
  }
  // ¿Este compás es el breakdown de una cara de metal con riff? Guitarra, bajo y bombo lo leen en compasDeBanda para
  // tocar el riff a medio tiempo todos a la vez (ver papelEnLaSeccion).
  function breakPesado(compasAbsoluto) {
    const receta = recetaQueLoPide();
    if (!receta || String(receta.genre || '').toLowerCase() !== 'metal' || !/^riff-/.test(String(receta.riffDeBajo || ''))) return false;
    const momento = momentoDeLaSeccion(compasAbsoluto);
    if (momento && /^break/i.test(momento.nombre)) return true;
    // …Y EL BREAKDOWN QUE EL PLAN PONE DENTRO DEL ÚLTIMO ESTRIBILLO (2026-12-25). La carta `breakdown` del mazo de metal
    // (plan-de-cancion.js) solo la tocaba la batería: medido en thrash 1, bombo y caja a medio tiempo cuatro compases y la
    // guitarra y el bajo con el riff del estribillo a toda velocidad encima. Un breakdown es de toda la banda o no pesa.
    try { return window.PlanDeCancion?.eventoEn?.(compasAbsoluto)?.tipo === 'breakdown'; } catch (e) { window.RedDeFallos?.avisar(e, 'guitarraDelRiff.breakPesado'); return false; }
  }
  function caraDeMetalConRiff() {
    const receta = recetaQueLoPide();
    return Boolean(receta && String(receta.genre || '').toLowerCase() === 'metal' && /^riff-/.test(String(receta.riffDeBajo || '')));
  }
  // LA INTRO DE METAL ES LA PARED (2026-11-05, el usuario grabó la intro de una referencia: «así tiene que sonar nuestro
  // metal… sus guitarras suenan atronadoras»). Medida: su intro está plana a −4/−5 dB en cada semicorchea, acordes abiertos
  // y largos; la nuestra tocaba la celda del verso (la máquina, staccato) y subía y bajaba 6 dB por compás. En metal la
  // intro toca las figuras del estribillo —notas de 4-6 pasos, púa a fondo, power chord de tres notas— con bajo y bombo.
  function bandaEmpuja(pasoAbsoluto) {
    const momento = momentoDeLaSeccion(Math.floor(pasoAbsoluto / PASOS_POR_COMPAS()));
    if (!momento) return false;
    if (/^intro/i.test(momento.nombre) && caraDeMetalConRiff()) return true;
    return /^(drop|peak|final|chorus|estribillo|outro|build)/i.test(momento.nombre);
  }
  function golpeFinal(compasAbsoluto) {
    if (!caraDeEntradaYCierre()) return false;
    const momento = momentoDeLaSeccion(compasAbsoluto);
    return Boolean(momento && /^outro/i.test(momento.nombre) && momento.quedan <= 1);
  }
  // ¿Suena de verdad la guitarra de ESTA canción en este compás? Medido 10-29 con el arnés: al cambiar de canción, los
  // primeros compases todavía llevan clips de la anterior (la reconciliación tiene cuota por tick y se salta los vacíos),
  // y callar bajo y batería por la forma dejaba seis segundos de silencio total. Sin guitarra que se oiga, la banda toca.
  function guitarraDeEstaCancionSuena(compasAbsoluto) {
    if (typeof window.getActiveArrangementClipForTrack !== 'function' || typeof window.getMidiClip !== 'function') return false;
    const pasos = PASOS_POR_COMPAS();
    const clip = window.getActiveArrangementClipForTrack('lead', compasAbsoluto * pasos);
    const midiClip = clip && window.getMidiClip(clip.midiClipId);
    if (!midiClip || !Array.isArray(midiClip.notes)) return false;
    if (Number(clip.__genSong) !== (Number((window.state || {}).autoComposerSongCounter) || 0)) return false;
    const largo = Math.max(pasos, Number(midiClip.length) || pasos);
    const desde = (((compasAbsoluto - Math.round(Number(clip.startBar) || 0)) * pasos) % largo + largo) % largo;
    return midiClip.notes.some((golpe) => golpe.startStep >= desde && golpe.startStep < desde + pasos);
  }
  // El crash de la banda (schedule-note lo pregunta paso a paso): el uno del compás en que la banda cae tras la guitarra
  // sola, y el uno de cada frase de cuatro del estribillo. Nunca mientras la guitarra está sola.
  function crashDeLaBanda(pasoAbsoluto) {
    if (!Number.isFinite(pasoAbsoluto) || !caraDeEntradaYCierre()) return false;
    const pasos = PASOS_POR_COMPAS();
    if ((((pasoAbsoluto % pasos) + pasos) % pasos) !== 0) return false;
    const compasAbsoluto = Math.floor(pasoAbsoluto / pasos);
    const momento = momentoDeLaSeccion(compasAbsoluto);
    if (!momento) return false;
    if (/^intro/i.test(momento.nombre)) return momento.dentro === COMPASES_DE_GUITARRA_SOLA;
    if (/^(drop|peak|final|chorus|estribillo)/i.test(momento.nombre)) return momento.dentro % 4 === 0;
    return momento.dentro === 0 && !/^break/i.test(momento.nombre);   // la entrada de cada sección
  }

  // Bajo y batería, AL SONAR: esperan mientras la guitarra toca sola y en el golpe final solo dan el uno.
  function bandaCalla(pasoAbsoluto) {
    if (!Number.isFinite(pasoAbsoluto)) return false;
    const pasos = PASOS_POR_COMPAS();
    const compasAbsoluto = Math.floor(pasoAbsoluto / pasos);
    if (guitarraSola(compasAbsoluto)) return guitarraDeEstaCancionSuena(compasAbsoluto);
    return golpeFinal(compasAbsoluto) && (((pasoAbsoluto % pasos) + pasos) % pasos) !== 0;
  }

  const nota = (altura, paso, duracion, velocidad) => ({
    pitch: altura,
    startStep: paso,
    durationSteps: Math.max(1, duracion),
    velocity: Math.round(Math.max(40, Math.min(127, velocidad))),
  });

  // LOS RUIDOS Y EL PUNTEO de la guitarra del crossover (whammy, scratch, solo, break, el guitarrista de cada canción) viven en
  // guitarrista-del-crossover.js: RiffDeBajoDeCancion.ruidosDeGuitarra.

  // LA MÁQUINA DEL ESTRIBILLO (2026-10-30, el usuario: «¿y capa electro lleva?» → la del big beat punk). El crossover
  // de big beat: en el verso la banda de tres sola, y en el estribillo un sinte distorsionado dobla el riff una octava
  // por encima de la guitarra, picado, para que guitarra y máquina empujen juntas en lo alto. Fuera del estribillo el
  // clip queda vacío A PROPÓSITO (la pista es de la banda de la cara y otro escritor la llenaría con su comping).
  // La cara lo pide con `maquinaEnElEstribillo: true` y su banco en `bancos.synth_stab`.
  const VELOCIDAD_DEL_GOLPE_FUERTE = 100;
  const VELOCIDAD_DEL_GOLPE_DEBIL = 88;
  function generarMaquina(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition }, receta) {
    const riffs = window.RiffDeBajoDeCancion;
    if (!riffs || typeof riffs.compas !== 'function') return false;
    const pasos = PASOS_POR_COMPAS();
    const compasesDelClip = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const energia = energiaDeLaCancion();
    const notas = [];
    for (let compas = 0; compas < compasesDelClip; compas += 1) {
      // electro-rage (`maquinaEnToda`): la máquina toca toda la canción menos la guitarra sola, el break y el golpe final.
      const papelDeLaMaquina = papelEnLaSeccion(compasInicial + compas, receta.riffDeBajo);
      // LA MÁQUINA CONTESTA (11-01, electro-rage: «parece que no lleva nada electro»). Sin ella en el verso quedaba una banda de
      // rock; doblando a la guitarra, una ametralladora. Aquí toca donde la guitarra calla, y en el build, bajo el solo, marca el riff.
      const contesta = receta.maquinaQueContesta === true && papelDeLaMaquina === 'golpe';
      const tocaLaMaquina = receta.maquinaEnToda === true
        ? !['tenida', 'final'].includes(papelDeLaMaquina) && !guitarraSola(compasInicial + compas)
        : papelDeLaMaquina === 'estribillo' || contesta || (receta.maquinaQueContesta === true && papelDeLaMaquina === 'solo');
      if (!tocaLaMaquina) continue;
      const raizDelCompas = Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[compas]))
        ? Number(chordRootPerBarForClip[compas]) : Number(chordRootForClip);
      const raiz = raizEnLaGuitarra(raizDelCompas);
      if (raiz === null) continue;
      const delCompas = riffs.compas('fusion', { nota, esLaGuitarra: true }, raiz, compas * pasos, 100, energia, compasInicial + compas, null);
      if (!Array.isArray(delCompas)) continue;
      // Solo los golpes fuertes (11-01, informe de electro-rage: 8 ataques/s a dos octavas, «va super acelerado, suena feo»).
      // Doblar la púa entera convertía el riff en una ametralladora; la máquina marca, no corre detrás de la guitarra.
      const enLaCancion = riffs.compasEnLaCancion(compasInicial + compas);
      const enLaFraseDeCuatro = ((enLaCancion % 4) + 4) % 4;
      // Las mitades que la guitarra deja libres (`respirar`): el cuarto compás es del scratch y, desde el segundo verso, el tercero es suyo entero.
      const guitarraOcupaTodo = enLaFraseDeCuatro === 3 || (enLaFraseDeCuatro === 2 && Math.floor(enLaCancion / 32) >= 1);
      for (const golpe of delCompas) {
        const pasoEnElCompas = golpe.startStep - compas * pasos;
        if (contesta) {
          const huecoDeLaGuitarra = enLaFraseDeCuatro === 1 ? pasoEnElCompas < 8 && pasoEnElCompas > 0 : pasoEnElCompas >= 8;
          if (guitarraOcupaTodo || !huecoDeLaGuitarra || golpe.velocity < VELOCIDAD_DEL_GOLPE_DEBIL) continue;
          notas.push(nota(golpe.pitch + 12, golpe.startStep, Math.min(golpe.durationSteps, 2), golpe.velocity + 6));
          continue;
        }
        if (golpe.velocity < VELOCIDAD_DEL_GOLPE_FUERTE) continue;
        notas.push(nota(golpe.pitch + 12, golpe.startStep, Math.min(golpe.durationSteps, 2), golpe.velocity + 6));
      }
    }
    midiClip.notes = notas;
    midiClip.length = compasesDelClip * pasos;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    if (window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.marcarClipModificado === 'function') window.UtilesDeClipMidi.marcarClipModificado(midiClip);
    if (typeof traceComposition === 'function') traceComposition({ generator: 'MaquinaDelEstribillo', role: notas.length ? 'synth_stab' : 'reposo-fuera-del-estribillo' });
    midiClip.__notasDelRiffDeBanda = notas.map((golpe) => ({ ...golpe }));
    return true;
  }

  /**
   * Escribe el riff en la guitarra si la cara lo pide. Devuelve true si escribió (la cadena se detiene ahí).
   * Mismo contrato que los escritores de refresh-managed-clip-midi.
   */
  // LA MANO DERECHA QUE NO PARA (2026-12-06, juez de caras, funkrock:groove-uno: su carta es la guitarra rascada a
  // semicorcheas con las cuerdas apagadas, y la rítmica solo doblaba la célula del bajo: 7 ataques por compás donde el
  // estilo lleva de 12 a 16). En el funk la mano sube y baja en todas las semicorcheas y la izquierda decide cuáles
  // suenan: las notas del riff se quedan, cortas, y cada semicorchea libre lleva una cuerda apagada, floja (el pulso, no
  // otra nota). Los compases donde la guitarra sostiene un acorde (estribillo, cierre) o calla no se tocan, ni el break.
  // Solo la cara que declara `rascadoASemicorcheas`.
  function rascarLosHuecos(notas, pasoInicial, pasosDelCompas, raiz) {
    const delCompas = notas.filter((golpe) => golpe.startStep >= pasoInicial && golpe.startStep < pasoInicial + pasosDelCompas);
    if (!delCompas.length || delCompas.some((golpe) => golpe.durationSteps > 2)) return;
    const conAtaque = new Set(delCompas.map((golpe) => golpe.startStep));
    for (const golpe of delCompas) golpe.durationSteps = 1;
    for (let paso = pasoInicial; paso < pasoInicial + pasosDelCompas; paso += 1) {
      if (conAtaque.has(paso)) continue;
      // El golpe hacia arriba (semicorchea impar), más flojo que el de abajo: el vaivén de la mano.
      notas.push({ ...nota(raiz + 12, paso, 1, (paso - pasoInicial) % 2 ? 46 : 56), deadNote: true });
    }
  }

  function generar(midiClip, { trackLower, clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = {}) {
    if (!midiClip || !clip) return false;
    const receta = recetaQueLoPide();
    if (!receta) return false;
    if (trackLower === 'synth_stab' && (receta.maquinaEnElEstribillo === true || receta.maquinaEnToda === true || receta.maquinaQueContesta === true)) return generarMaquina(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition }, receta);
    const genero = String(receta.genre || '').toLowerCase();
    if (genero === 'metal' && trackLower === 'guitar_lead' && typeof window.RiffDeBajoDeCancion?.solista === 'function') {
      return window.RiffDeBajoDeCancion.solista(midiClip, { clip, chordRootForClip, chordRootPerBarForClip, traceComposition });
    }
    if (trackLower !== PISTA_DEL_RIFF[genero]) return false;
    // El crossover respira por secciones (y lleva los ruidos de guitarra); el tribal y el metal solo callan el riff en el break.
    const respira = receta.riffDeBajo === 'crossover' || receta.riffDeBajo === 'tribal' || GENEROS_CON_RIFF_DE_BANDA.test(genero);
    const conRuidosDeGuitarra = receta.riffDeBajo === 'crossover';
    const riffs = window.RiffDeBajoDeCancion;
    if (!riffs || typeof riffs.compas !== 'function' || !riffs.escritorDeCaraPara(genero)) return false;
    const pasos = PASOS_POR_COMPAS();
    const compasesDelClip = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const compasesAEscribir = (window.BucleDeClip && typeof window.BucleDeClip.compasesAEscribir === 'function')
      ? window.BucleDeClip.compasesAEscribir(compasesDelClip, chordRootPerBarForClip) : compasesDelClip;
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const energia = energiaDeLaCancion();
    const notas = [];
    for (let compas = 0; compas < compasesAEscribir; compas += 1) {
      const raizDelCompas = Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[compas]))
        ? Number(chordRootPerBarForClip[compas]) : Number(chordRootForClip);
      const raiz = raizEnLaGuitarra(raizDelCompas, SUELO_POR_GENERO[genero]);
      if (raiz === null) continue;
      const delCompas = riffs.compas(genero, { nota, esLaGuitarra: true }, raiz, compas * pasos, 100, energia, compasInicial + compas, null);
      if (!Array.isArray(delCompas)) continue;
      const papel = respira ? papelEnLaSeccion(compasInicial + compas, receta.riffDeBajo) : 'riff';
      // En el solo el riff lo llevan bajo y batería: la guitarra queda libre y por eso se oye.
      for (const golpeDelRiff of (respira && papel !== 'solo' ? respirar(delCompas, papel, compas * pasos, riffs.compasEnLaCancion(compasInicial + compas)) : (papel === 'solo' ? [] : delCompas))) {
        // El gesto del riff de rock (riffs-de-rock.js) se traduce a lo que el sampler ya ejecuta: el bend y la cuerda apagada.
        const { gestoDelRiff: gesto, ...golpe } = golpeDelRiff;
        notas.push(gesto ? { ...golpe, ...(gesto.bend ? { bendUpCents: gesto.bend } : {}), ...(gesto.muteada ? { deadNote: true } : {}) } : golpe);
        // En metal el pedal muteado (riffs-de-metal.js) es una cuerda sola: sin quinta ni octava. En rock, el bordón al
        // aire, la nota del lick y la muteada, igual.
        if (genero === 'metal' && golpe.velocity < 80) continue;
        if (gesto && (gesto.sola || gesto.muteada)) continue;
        // La quinta del power chord, un pelo más floja: el acorde de dos notas que suena a guitarra distorsionada. La doble
        // cuerda del rock lleva su compañera (cuarta o tercera) en vez de la quinta.
        notas.push(nota(golpe.pitch + (gesto && gesto.doble ? gesto.doble : QUINTA), golpe.startStep, golpe.durationSteps, golpe.velocity - 8));
        // En el estribillo, la octava: el power chord de tres notas, más cuerpo bajo los ruidos.
        if (papel === 'estribillo') notas.push(nota(golpe.pitch + 12, golpe.startStep, golpe.durationSteps, golpe.velocity - 12));
      }
      // En el break y el puente la mano descansa: es el valle de la canción y el rascado lo llenaba (juez: SIN-RESPIRO).
      if (receta.rascadoASemicorcheas === true && !/^(break|bridge|puente)/i.test(String(momentoDeLaSeccion(compasInicial + compas)?.nombre || ''))) rascarLosHuecos(notas, compas * pasos, pasos, raiz);
      if (conRuidosDeGuitarra && typeof riffs.ruidosDeGuitarra === 'function') {
        notas.push(...riffs.ruidosDeGuitarra(papel, compasInicial + compas, compas * pasos, raiz, momentoDeLaSeccion(compasInicial + compas)?.dentro, nota));
      }
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    midiClip.length = compasesAEscribir * pasos;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    if (window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.marcarClipModificado === 'function') window.UtilesDeClipMidi.marcarClipModificado(midiClip);
    if (typeof traceComposition === 'function') traceComposition({ generator: 'GuitarraDelRiff', role: trackLower });
    // La foto que el final de la cadena de refresh-managed-clip-midi restaura: el riff no es una melodía y los pases
    // del solista (registro, raleo, cierre de frase) no le valen. Mismo mecanismo que la heterofonía de balkan.
    midiClip.__notasDelRiffDeBanda = midiClip.notes.map((golpe) => ({ ...golpe }));
    return true;
  }

  // QUIEN SOSTIENE UN ACORDE ENCIMA NO ROZA EL RIFF (2026-11-20, juez de caras: hardrock medio-tiempo-pesado DESAFINADO.
  // Medido: bajo y guitarra van al unísono —el riff es de los dos—, pero las teclas sostenían la tríada de la progresión
  // debajo de un riff que pasa por la segunda menor, la cuarta y el tritono: 29-44 % de sus coincidencias con el bajo a
  // semitono). El Hammond ya esquivaba el riff leyendo el clip de la rítmica, pero ese clip se escribe después y lo
  // encontraba vacío o viejo. El riff es determinista por canción y compás: se le pregunta a él. Devuelve las voces que
  // no quedan a semitono de ninguna nota del riff (ni de su quinta de power chord) en ese compás; si la cara no lleva
  // riff de banda, las devuelve todas. Perder una voz —o callar el compás— es más barato que un roce sostenido.
  // Con `tramo` ({ desde, hasta } en pasos del compás) solo cuentan los golpes del riff que suenan en ese tramo: es lo
  // que pide la voz que canta, que no sostiene un acorde el compás entero sino una nota en un trozo (voz-que-canta.js).
  function sinRozarElRiff(voces, compasAbsoluto, raizDelCompas, tramo) {
    const receta = recetaQueLoPide();
    const riffs = window.RiffDeBajoDeCancion;
    if (!receta || !Array.isArray(voces) || !riffs || typeof riffs.compas !== 'function') return voces;
    const genero = String(receta.genre || '').toLowerCase();
    if (!riffs.escritorDeCaraPara(genero)) return voces;
    const raiz = raizEnLaGuitarra(Number(raizDelCompas), SUELO_POR_GENERO[genero]);
    if (raiz === null) return voces;
    const delCompas = riffs.compas(genero, { nota, esLaGuitarra: true }, raiz, 0, 100, energiaDeLaCancion(), Math.round(Number(compasAbsoluto) || 0), null);
    if (!Array.isArray(delCompas) || !delCompas.length) return voces;
    const clasesDelRiff = new Set();
    for (const golpe of delCompas) {
      const altura = Math.round(Number(golpe && golpe.pitch));
      if (!Number.isFinite(altura)) continue;
      if (tramo && !(Number(golpe.startStep) < tramo.hasta && Number(golpe.startStep) + (Number(golpe.durationSteps) || 1) > tramo.desde)) continue;
      clasesDelRiff.add(((altura % 12) + 12) % 12);
      const gesto = golpe.gestoDelRiff;
      if (!(gesto && (gesto.sola || gesto.muteada))) clasesDelRiff.add((((altura + (gesto && gesto.doble ? gesto.doble : QUINTA)) % 12) + 12) % 12);
    }
    return voces.filter((voz) => {
      const claseDeLaVoz = ((Math.round(voz) % 12) + 12) % 12;
      return !clasesDelRiff.has((claseDeLaVoz + 1) % 12) && !clasesDelRiff.has((claseDeLaVoz + 11) % 12);
    });
  }

  // Cuelga del riff de bajo (cargado antes): es la otra mano del mismo riff, no un módulo aparte.
  if (window.RiffDeBajoDeCancion) {
    window.RiffDeBajoDeCancion.guitarra = generar;
    window.RiffDeBajoDeCancion.sinRozarElRiff = sinRozarElRiff;
    window.RiffDeBajoDeCancion.forma = { guitarraSola, golpeFinal, cierre, bandaCalla, bateristaToca, bandaEmpuja, breakPesado, crashDeLaBanda };
    // Qué géneros tocan su riff de banda en la rítmica: el baterista (baterista-de-la-banda.js) pregunta lo mismo.
    window.RiffDeBajoDeCancion.generosConRiffDeBanda = GENEROS_CON_RIFF_DE_BANDA;
  }
})();
