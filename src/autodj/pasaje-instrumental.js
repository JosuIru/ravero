// ============================================================================
// EL PASAJE INSTRUMENTAL — la voz descansa y otro músico de la canción toma la palabra
// ----------------------------------------------------------------------------
// Medido el 2026-11-21 (`npm run perfil:real`, la voz principal de Ravero rasgo a rasgo contra 874 canciones de pop
// reales de POP909): el paso, las repetidas, el largo de frase, el contratiempo y la cola reciclada de Ravero están
// dentro de lo real; lo que se sale es que la voz NO DESCANSA NUNCA. En el pop real la melodía calla el 12 % de los
// compases (p10-p90: 5-20 %); en Ravero, el 1 %. La diferencia son los pasajes largos: el 68 % de las canciones reales
// tiene UNO (1,1 por canción) de unos 8 compases (p25-p75: 7-9) hacia el 36-52 % de la canción, donde la voz calla y la
// banda lleva la canción. En Ravero la voz toca también el solo y el puente: en rock y blues la voz ES el solista, en pop
// el lead sigue en el bridge. Sin cambio de timbre no hay pasaje.
//
// Decisión del usuario (11-21): en ese pasaje la voz calla y OTRO músico de la canción solea.
//
// Qué decide (una vez por canción, determinista por canción, sin Math.random):
//   · SI hay pasaje: 2 de cada 3 canciones (como el 68 % del pop real; la que no lo tiene no es fórmula que falte).
//   · DÓNDE: una sección `solo` o `bridge` de 4 a 16 compases, después del primer estribillo y entre el 25 y el 75 % de
//     la canción; antes el `solo` (el puente es el valle) y, si no, el puente más cercano a 8 compases, donde el que toma
//     la palabra toca la frase adelgazada. Sin ninguna, no hay pasaje: no se alarga ni se recorta la forma.
//   · QUIÉN: uno de los músicos melódicos o armónicos de la plantilla que no sea la voz (teclas, órgano, metales,
//     rítmica, cuerdas, flauta…), sorteado por canción.
//
// Quién lo pregunta (por COMPÁS, porque los clips se componen por delante del oído):
//   · refresh-managed-clip-midi: la voz calla en los clips que tocan el pasaje (`callaLaVoz`) y el elegido solea con el
//     escritor del solo prestado de dirigir-la-banda (`soleaElClip`, marca `__soloPrestado`: la cadena de acabado no se
//     lo ralea y su papel es protagonista).
//   · section-orchestration (`esElPasaje`): en esa sección el rol de la voz sale y entra el del elegido, para que la
//     mezcla por sección le dé su nivel.
//   · director-musical (`soleaAhora`): mientras suena el pasaje, el elegido es protagonista en la mezcla.
// Jazz queda fuera: sus solos por turnos los reparte ComboSoloTurns, que es la autoridad de eso. Metal y punk también (12-25):
// su voz es la guitarra solista y el solo es suyo (ver GENEROS_FUERA).
// `PasajeInstrumental.apagado = true` lo quita (para medir A/B en el arnés; no es una preferencia de usuario).
// ============================================================================
(() => {
  'use strict';

  const PROPORCION_DE_CANCIONES_CON_PASAJE = 2 / 3;
  const SECCION_DE_PASAJE = /^(solo|bridge)$/;
  const COMPASES_MINIMOS = 4;
  const COMPASES_MAXIMOS = 16;   // un puente de 24 con la voz callada ya no es un pasaje: es otra canción
  const COMPASES_DEL_PASAJE_REAL = 8;
  const FRACCION_MINIMA_DE_LA_CANCION = 0.25;
  const FRACCION_MAXIMA_DE_LA_CANCION = 0.75;
  const COMPASES_QUE_SE_RECORREN = 400;
  // Quién puede tomar la palabra: los que tienen escritor de solo prestado (no la batería ni el bajo, que siguen siendo el
  // suelo, ni las pistas `lead`/`melody`/`solo`, que ya son voces y no pasan por el solo prestado).
  const PUEDE_SOLEAR = /^(keys|organ|brass|sax|trumpet|horns|guitar_rhythm|guitar_rhythm2|guitar_lead|strings|flute|violin|fiddle|accordion|instrument|piano)$/;
  const ES_VOZ_SIN_SOLO_PRESTADO = /(lead|solo|melody)/;
  // METAL Y PUNK, FUERA (2026-12-25, «¿se pueden mejorar sus composiciones?»): su voz YA es una guitarra y el solo de guitarra
  // es el idioma del género. Con el pasaje, la solista callaba en la sección `solo` y la palabra la tomaba el teclado, que
  // sus planes de capas llaman ajeno al género: medido en thrash 1, ocho compases de «solo» tocados por el colchón oscuro.
  // GRUNGE TAMBIÉN (misma fecha, himno-sucio 2): callaba la solista y el «solo» lo tocaba la guitarra rítmica en su registro
  // grave (46-64), así que la sección se quedaba además sin riff debajo; su carta pide «solo de guitarra largo».
  const GENEROS_FUERA = /^(jazz|metal|punk|grunge)$/;

  let planGuardado = null;
  let claveDelPlanGuardado = null;

  function estado() { return window.state || {}; }
  function generoActual() { return String(estado().autoComposerGenre || '').toLowerCase(); }
  function claveDeLaCancion(genero) {
    const st = estado();
    return `${genero}|${Number(st.autoComposerSongCounter) || 0}|${Number(st.autoComposerSongVariant) || 0}|${String((st.autoComposerSongRecipe && st.autoComposerSongRecipe.name) || '')}`;
  }

  // Azar de la canción: el mismo número cada vez que se pregunta por la misma canción.
  function azarDeLaCancion(clave, salto) {
    let semilla = 2166136261 ^ salto;
    for (let indice = 0; indice < clave.length; indice += 1) semilla = Math.imul(semilla ^ clave.charCodeAt(indice), 16777619) >>> 0;
    semilla = Math.imul(semilla ^ (semilla >>> 15), 2246822507) >>> 0;
    return ((semilla ^ (semilla >>> 13)) >>> 0) / 4294967296;
  }

  function esGeneroDeBanda(genero) {
    const deBanda = window.AUTO_COMPOSER_REAL_BAND_GENRES;
    return Boolean(deBanda && typeof deBanda.has === 'function' && deBanda.has(genero)) && !GENEROS_FUERA.test(genero);
  }

  // LOS DOS RELOJES (12-25). `desde`/`hasta` cuentan desde el inicio de la canción; los clips llegan en el compás de la
  // ventana del arreglo, que en la segunda canción ya no coincide: la mezcla cedía el sitio en la sección buena (esElPasaje,
  // por índice) y la voz callaba en otra. Un compás es del pasaje si la banda dice que cae en SU sección, como esElPasaje.
  function relojDeLaCancion() { return window.getAutoComposerCycleClock?.() || { startBar: 0, totalBars: 0 }; }
  function caeEnElPasaje(pasaje, compasMusical) {
    const { startBar, totalBars } = relojDeLaCancion();
    if (compasMusical < startBar || (totalBars > 0 && compasMusical >= startBar + totalBars)) return false;   // otra canción
    const banda = window.BandComposer || window._autoDjBandComposer;
    return Number(banda?.getCurrentSection?.(pasaje.genero, compasMusical)?.index) === pasaje.indiceDeSeccion;
  }
  function compasesDelClipEnElPasaje(pasaje, compasDeInicio, compases) {
    const inicio = Math.max(0, Math.round(Number(window.UtilesDeClipMidi?.compasMusicalDelClip?.({ startBar: compasDeInicio }) ?? compasDeInicio) || 0));
    const largo = Math.max(1, Math.round(Number(compases) || 1));
    let dentro = 0;
    for (let compas = inicio; compas < inicio + largo; compas += 1) if (caeEnElPasaje(pasaje, compas)) dentro += 1;
    return { dentro, largo };
  }

  // Las secciones de la canción en orden. Salen del plan de la forma, que está completo desde que nace la canción: leerlas con
  // el reloj compás a compás daba «outro» entera en el compás del relevo (el ciclo publicado aún es el de la anterior) y la
  // canción se quedaba sin pasaje, o con uno en un compás de la ventana. Sin arreglo en marcha manda la estructura de la banda.
  function seccionesDeLaCancion(genero) {
    const banda = window.BandComposer || window._autoDjBandComposer;
    if (!banda || typeof banda.getCurrentSection !== 'function') return [];
    const forma = estado().arrangementEnabled ? window.getArrangementPlanForStep?.() : null;
    if (forma && Array.isArray(forma.sections) && Array.isArray(forma.offsets) && forma.sections.length) {
      return forma.sections.map((seccion, indice) => ({ indice, nombre: banda.nombreDeLaSeccion(seccion.name),
        desde: Number(forma.offsets[indice]) || 0, compases: Math.max(1, Number(seccion.bars) || 1) }));
    }
    const secciones = [];
    let indiceAnterior = -1;
    for (let compas = 0; compas < COMPASES_QUE_SE_RECORREN; compas += 1) {
      let seccion = null;
      try { seccion = banda.getCurrentSection(genero, compas); } catch (error) { return secciones; }
      if (!seccion) break;
      const indice = Number(seccion.index);
      if (indice === indiceAnterior) continue;
      if (indice < indiceAnterior) break;   // la forma vuelve a empezar: se acabó la canción
      indiceAnterior = indice;
      secciones.push({ indice, nombre: String(seccion.section || '').toLowerCase(), desde: compas, compases: Math.max(1, Number(seccion.bars) || 1) });
    }
    return secciones;
  }

  function pistasDeLaPlantilla(genero) {
    try {
      const plantilla = typeof window.getAutoDjComposerTrackBlueprints === 'function' ? window.getAutoDjComposerTrackBlueprints(genero) || [] : [];
      return plantilla.map((fila) => String((fila && fila.id) || '').toLowerCase()).filter(Boolean);
    } catch (error) {
      window.RedDeFallos?.anotar?.(error, 'PasajeInstrumental: plantilla del género');
      return [];
    }
  }

  function calcularPlan(genero) {
    if (!esGeneroDeBanda(genero)) return null;
    const clave = claveDeLaCancion(genero);
    if (azarDeLaCancion(clave, 1) >= PROPORCION_DE_CANCIONES_CON_PASAJE) return null;
    const secciones = seccionesDeLaCancion(genero);
    const estribillos = secciones.filter((seccion) => seccion.nombre === 'chorus');
    if (estribillos.length < 2) return null;
    const finDelPrimerEstribillo = estribillos[0].desde + estribillos[0].compases;
    const ultima = secciones[secciones.length - 1];
    const largoDeLaCancion = ultima.desde + ultima.compases;
    // Donde lo pone el pop real: después del primer estribillo y en la parte central (el 36-52 % de la canción; se deja
    // del 25 al 75 % para que quepan las formas cortas). Primero el `solo`: el puente de las formas de banda es su fase
    // `break`, el valle de la canción, y con el pasaje encima (aun con la frase adelgazada) el lector `dramaturgia` dejó
    // al rock sin respiro (valle al 60-68 % del bloque más lleno; medido en rock 3, 11-21). Después, la más cercana a
    // 8 compases (la mediana real) y la primera.
    const reparto = window.RepartoDePapeles;
    const voz = String((reparto && typeof reparto.pistaDeVozDe === 'function' && reparto.pistaDeVozDe(genero)) || '').toLowerCase();
    if (!voz) return null;
    // EL PUENTE A CAPELA ES DE LA VOZ (2026-12-25, medido en el navegador: bossanova, canción 11, ocho compases sin una nota).
    // Una de cada tres canciones de banda saca de la baraja de breaks el «solista a capela»: calla la banda entera y se queda la
    // voz. Con el pasaje encima callaba también la voz, y a quien tomaba la palabra lo callaba la baraja. Ese puente ya tiene su
    // respiro; el pasaje busca otra sección (un `solo`) o esta canción no lo tiene.
    const elPuenteEsDeLaVoz = window.BarajaDeBreaks?.capaSuenaEnElBreak?.(genero, voz) === true;
    const candidatas = secciones.filter((candidata) => SECCION_DE_PASAJE.test(candidata.nombre)
      && !(elPuenteEsDeLaVoz && candidata.nombre === 'bridge')
      && candidata.compases >= COMPASES_MINIMOS && candidata.compases <= COMPASES_MAXIMOS
      && candidata.desde >= finDelPrimerEstribillo
      && candidata.desde >= FRACCION_MINIMA_DE_LA_CANCION * largoDeLaCancion
      && candidata.desde <= FRACCION_MAXIMA_DE_LA_CANCION * largoDeLaCancion);
    candidatas.sort((una, otra) => (una.nombre === 'solo' ? -1 : 0) - (otra.nombre === 'solo' ? -1 : 0)
      || Math.abs(una.compases - COMPASES_DEL_PASAJE_REAL) - Math.abs(otra.compases - COMPASES_DEL_PASAJE_REAL) || una.desde - otra.desde);
    const seccion = candidatas[0];
    if (!seccion) return null;
    const candidatos = pistasDeLaPlantilla(genero).filter((pista) => pista !== voz && PUEDE_SOLEAR.test(pista) && !ES_VOZ_SIN_SOLO_PRESTADO.test(pista));
    if (!candidatos.length) return null;
    const solista = candidatos[Math.floor(azarDeLaCancion(clave, 2) * candidatos.length)];
    return { genero, indiceDeSeccion: seccion.indice, seccion: seccion.nombre, desde: seccion.desde, hasta: seccion.desde + seccion.compases, voz, solista };
  }

  /** El pasaje de la canción que suena ({ desde, hasta, voz, solista, … }) o null si esta no lo tiene. */
  function plan() {
    if (PasajeInstrumental.apagado === true) return null;
    const genero = generoActual();
    // Con el inicio y la forma de la canción en la clave: el número de canción cambia un momento antes de que se planten los
    // dos, y el plan leído en ese hueco salía de la canción anterior.
    const forma = window.getArrangementPlanForStep?.();
    const clave = `${claveDeLaCancion(genero)}|${relojDeLaCancion().startBar}|${((forma && forma.offsets) || []).join('.')}`;
    if (clave !== claveDelPlanGuardado) {
      claveDelPlanGuardado = clave;
      planGuardado = calcularPlan(genero);
    }
    return planGuardado;
  }

  /** ¿Calla la voz en este clip? Basta con que toque un compás del pasaje: un compás de más sin voz es respiro; dos melodías a la vez, no. */
  function callaLaVoz(pista, compasDeInicio, compases) {
    const pasaje = plan();
    if (!pasaje || String(pista || '').toLowerCase() !== pasaje.voz) return false;
    return compasesDelClipEnElPasaje(pasaje, compasDeInicio, compases).dentro > 0;
  }

  /** ¿Solea esta pista en este clip? Solo si el clip ENTERO cae en el pasaje (la misma regla que los turnos del combo). */
  function soleaElClip(pista, compasDeInicio, compases) {
    const pasaje = plan();
    if (!pasaje || String(pista || '').toLowerCase() !== pasaje.solista) return false;
    const { dentro, largo } = compasesDelClipEnElPasaje(pasaje, compasDeInicio, compases);
    return dentro === largo;
  }

  /** ¿Es `sectionInfo` (de BandComposer.getCurrentSection) la sección del pasaje? */
  function esElPasaje(sectionInfo) {
    const pasaje = plan();
    return Boolean(pasaje && sectionInfo && Number(sectionInfo.index) === pasaje.indiceDeSeccion);
  }

  /** ¿Solea `pista` en el compás que suena ahora? Para la mezcla y el papel del director. */
  function soleaAhora(pista) {
    const pasaje = plan();
    if (!pasaje || String(pista || '').toLowerCase() !== pasaje.solista) return false;
    return caeEnElPasaje(pasaje, window.PlanDeCancion?.barActual?.() || 0);
  }

  /** Por qué esta canción tiene (o no) pasaje: el sorteo, las secciones leídas, la voz y los candidatos. */
  function diagnostico() {
    const genero = generoActual();
    const clave = claveDeLaCancion(genero);
    const reparto = window.RepartoDePapeles;
    return {
      genero, clave, deBanda: esGeneroDeBanda(genero), sorteo: +azarDeLaCancion(clave, 1).toFixed(3), umbral: +PROPORCION_DE_CANCIONES_CON_PASAJE.toFixed(3),
      secciones: seccionesDeLaCancion(genero).map((seccion) => `${seccion.nombre}${seccion.compases}@${seccion.desde}#${seccion.indice}`).join(' '),
      voz: reparto && typeof reparto.pistaDeVozDe === 'function' ? reparto.pistaDeVozDe(genero) : null,
      plantilla: pistasDeLaPlantilla(genero).join(','), plan: plan(),
    };
  }

  const PasajeInstrumental = { plan, diagnostico, callaLaVoz, soleaElClip, esElPasaje, soleaAhora, apagado: false };
  window.PasajeInstrumental = PasajeInstrumental;
})();
