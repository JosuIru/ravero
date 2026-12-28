/**
 * LA VOZ QUE CANTA — el hueco del cantante, ocupado por el solista (2026-10-10).
 * ============================================================================
 * El usuario: «creo que cojea de melodías cortas». Medido sobre el catálogo (lector `melodia` +
 * longitud de frase cortando solo donde la voz respira): country canta frases de 0,8 compases y
 * 4 notas, soul de 4 notas, y el 45-65 % de sus frases no pasa de un compás. Mirando las celdas,
 * el solista de country toca TRES notas en la segunda mitad de cada compás —la respuesta de una
 * Telecaster a un cantante— y en el verso calla del todo; el de soul suelta 1-4 notas por compás
 * sobre la misma altura. Es lo que hace un guitarrista de sesión ALREDEDOR de una voz. Aquí no hay
 * voz, así que solo se oyen las respuestas: la melodía «corta» es una canción a la que le falta
 * quien cante.
 *
 * Lo que canta ya estaba escrito: la PARTITURA (partitura-de-cancion.js) compone en la frontera de
 * canción un período de 8 compases en grados —motivo, variación, secuencia, semicadencia, motivo,
 * ápice, descenso, cadencia—, por pasos y con sus notas largas. Hasta hoy solo se citaba (el
 * solista lo rozaba el 28 % de las veces). Aquí se CANTA:
 *   · en el ESTRIBILLO, el tema de la canción (el que citan las demás voces);
 *   · en el VERSO, un segundo tema compuesto igual con otra semilla — el verso no canta el
 *     estribillo, como en cualquier canción;
 *   · el período se cuenta desde el principio de la sección (compás 1 del verso = compás 1 del
 *     período), así la cadencia cae donde acaba la frase de la banda;
 *   · en los tiempos fuertes (pasos 0 y 8) la nota se cuadra a la nota del acorde más cercana:
 *     el tema se escribió en grados, sin saber la progresión;
 *   · PREGUNTA Y RESPUESTA: en los compases 4 y 8 del período (semicadencia y cadencia) la nota
 *     larga se corta en la mitad del compás y lo que el solista ya tenía escrito ahí —el lick—
 *     contesta. La guitarra vuelve a hacer lo que sabe hacer: responder.
 * Fuera del verso y el estribillo (intro, solo, final) el solista sigue como estaba; el puente, desde el
 * 10-16, canta un tercer tema (ver ES_PUENTE).
 *
 * Para que el verso no sea mudo, section-orchestration.js pregunta `cantaEnSeccion` y da al solista
 * por presente en el verso de estos géneros (la estructura de banda lo apagaba: ese sitio era del
 * cantante). Va ANTES de EstribilloSube (que la sube en el estribillo de soul) y del registro
 * negociado (que aparta al acompañamiento de su altura).
 *
 * Country y soul primero (los dos peor medidos con estructura verso/estribillo), pop después; rock,
 * funkrock y grunge el 10-10 por la noche. El blues canta AAB en su coro de 12 (ver BLUES_AAB).
 * Knob: window.VOZ_QUE_CANTA = false. Diagnóstico: window.VozQueCanta.stats().
 */
(function () {
  'use strict';

  // Género → la pista donde vive su solista (la que declaran sus caras y mide el lector `tema`).
  // Pop desde el 10-10 por la tarde (el usuario: «dale», tras ver que sus frases seguían en 1,25 compases).
  // Rock, funkrock y grunge desde el 10-10 por la noche: en el censo de 63 géneros su solista no citaba el
  // tema en las secciones fuertes en 4/4, 4/4 y 1/4 canciones (lector `tema-citado`). Son canciones con
  // verso y estribillo cuyo solista toca lo que haría la guitarra alrededor de un cantante.
  const VOZ_POR_GENERO = { country: 'lead', soul: 'guitar_lead', pop: 'lead', rock: 'guitar_lead', funkrock: 'guitar_lead', grunge: 'guitar_lead', blues: 'guitar_lead', jazz: 'guitar_lead', funk: 'lead', gospel: 'lead', rnb: 'lead' };
  // EL JAZZ TOCA EL TEMA (2026-10-16, revisión de la creación). La forma del jazz es tema → solos → tema, y su
  // `verse` es el tema: lo que lo identifica es que el de salida sea EL MISMO que el de entrada. Medido en el
  // censo del 10-16: coincidían 2 de 8, 9 de 16 y 5 de 24 compases (JazzMelodyGenerator improvisaba también
  // encima del tema). Aquí el `verse` del jazz canta el tema de la canción, no un segundo tema como el verso de
  // una canción; con 32 compases, en AABA como un standard (la B es el segundo tema, el que el verso de banda
  // usa). Los solos siguen improvisando. Knob: window.JAZZ_TOCA_EL_TEMA = false.
  const TEMA_DE_STANDARD = /^jazz$/;
  // FUNK Y HIPHOP CANTAN SU TEMA (2026-10-16, revisión de la creación). Censo del 10-16, lector `tema-citado`: el
  // hiphop no citaba el tema ni en el pico ni en el final en 3 de 3 canciones, y el funk no lo citaba en el pico
  // en 2 de 3. El funk es canción de verso y estribillo, como soul y funkrock, que ya cantan. El pico del hiphop
  // es el hook, lo que se repite: canta como el clímax de la electrónica. Knob: window.VOZ_EN_FUNK_Y_HIPHOP = false.
  const VOZ_DEL_10_16 = /^(funk|hiphop)$/;
  // GOSPEL Y RNB, CON QUIEN CANTE (2026-10-19, PLAN-DIEZ F3.5): no tenían pista solista (la estructura pedía `lead` y el
  // blueprint no la creaba), y el lector medía como melodía los acordes del coro y las cuerdas: paso 2-11 %. Ahora
  // tienen `lead` y canta el período de la partitura, como soul. Knob: window.VOZ_EN_GOSPEL_Y_RNB = false.
  const VOZ_DEL_10_19 = /^(gospel|rnb)$/;
  function vozApagadaPorKnob(genero) {
    return (VOZ_DEL_10_16.test(genero) && window.VOZ_EN_FUNK_Y_HIPHOP === false)
      || (VOZ_DEL_10_19.test(genero) && window.VOZ_EN_GOSPEL_Y_RNB === false);
  }
  const COMPASES_PARA_AABA = 32;
  // EL PUENTE SE CANTA (2026-10-16, revisión «de músico»). En pop, funk y soul el puente caía en la fase
  // `break` y la voz callaba en 7 de 7 canciones con puente: el middle eight —el único sitio de la canción
  // donde la voz canta algo que no ha cantado antes— era instrumental por sistema, y desde el arreglo del
  // contraste antes del final (forma-por-secciones) TODAS esas canciones tienen puente. Ahora la voz canta
  // ahí un TERCER tema, compuesto igual que el del verso y elegido para alejarse de verso y estribillo, en
  // el centro del atril y a media voz, sobre la banda que ya baja. Jazz y blues no: su forma no tiene puente
  // cantado (el jazz tiene su B dentro del AABA). Knob: window.VOZ_CANTA_EL_PUENTE = false.
  const ES_PUENTE = /^bridge/;
  const GENEROS_QUE_CANTAN_EL_PUENTE = /^(pop|soul|country|rock|funkrock|grunge|funk|gospel|rnb)$/;
  function cantaElPuente(genero) { return window.VOZ_CANTA_EL_PUENTE !== false && GENEROS_QUE_CANTAN_EL_PUENTE.test(genero); }
  function esStandard(genero) { return TEMA_DE_STANDARD.test(genero) && window.JAZZ_TOCA_EL_TEMA !== false; }
  // EL BLUES CANTA AAB (2026-10-10). Su verso es un coro de 12 compases, no un período de 8: la voz canta
  // la línea A dos compases y la guitarra contesta dos; repite A sobre el IV (la misma frase, que suena
  // distinta encima de otro acorde: eso es el blues) y la B cierra en la tónica en los compases 9-10.
  // Los compases que la voz deja vacíos son de la guitarra: ahí suena el lick que ya estaba escrito.
  const BLUES_AAB = /^blues$/;
  // EL CLÍMAX DE LA ELECTRÓNICA CANTA EL TEMA (2026-10-10). Censo de 63 géneros, lector `tema-citado`: en
  // synthwave, trance y deephouse el solista cita el tema en el groove y en el break, pero NO en el build
  // ni en el peak/final en 11 de 12 canciones — el clímax era la única parte sin la melodía de la canción.
  // Sin secciones de banda, el «estribillo» es la fase de clímax del plan; el resto sigue como estaba.
  // Newage y chillout (10-10, misma acusación: el tema en groove y break, nunca en build/peak/final). Dark NO:
  // su solista canta grave, una nota por tiempo y sostenida a propósito (2a6720ec); la voz lo pisaría.
  const VOZ_EN_EL_CLIMAX = { synthwave: 'lead', trance: 'lead', deephouse: 'lead', newage: 'lead', chillout: 'lead', hiphop: 'melody' };
  const ES_FASE_DE_CLIMAX = /^(peak|final|drop)$/;
  const COMPASES_MAXIMOS_HACIA_ATRAS = 64;
  const COMPASES_DEL_CORO_DE_BLUES = 12;
  const ES_VERSO = /^verse/;
  const ES_ESTRIBILLO = /^chorus/;
  const COMPASES_DEL_PERIODO = 8;
  const CANDIDATOS_DEL_VERSO = 4;
  // Compases del período con nota larga (semicadencia y cadencia): ahí contesta el lick.
  const COMPASES_DE_RESPUESTA = new Set([3, 7]);
  // La voz RESPIRA al final de cada frase de 4 compases (una negra, como cualquier cantante): con
  // respuesta, la voz acaba en el paso 6 y el lick entra desde el 10; sin respuesta, la nota larga
  // acaba en el 12. Sin esto, el lick contestaba pegado a la voz y soul cantaba 11 compases sin
  // un respiro (medido en el A/B del 10-10).
  const FIN_DE_LA_VOZ_CON_RESPUESTA = 6;
  const PASO_DE_LA_RESPUESTA = 10;
  const FIN_DE_LA_VOZ_SIN_RESPUESTA = 12;
  // El verso canta un poco más abajo que el estribillo: el estribillo se abre.
  const BAJADA_DEL_VERSO = 3;
  const contadores = { clips: 0, compasesCantados: 0, notas: 0, respuestas: 0, cuadradasAlAcorde: 0, adornos: 0, atrilesBajadosAlBanco: 0 };

  const claseDeAltura = (altura) => ((Math.round(altura) % 12) + 12) % 12;

  function generoActual() { return String((window.state || {}).autoComposerGenre || '').toLowerCase(); }

  function seccionDeBanda(genero, compas) {
    const banda = window.BandComposer || window._autoDjBandComposer;
    if (!banda || typeof banda.getCurrentSection !== 'function') return null;
    const info = banda.getCurrentSection(genero, Math.max(0, Math.round(compas)));
    return info ? { nombre: String(info.section || '').toLowerCase(), compasEnSeccion: Math.max(0, Number(info.barInSection) || 0), compases: Math.max(0, Number(info.bars) || 0) } : null;
  }

  // La fase de clímax como «estribillo»: el compás dentro de ella se cuenta desde que empieza (la fase por
  // compás no dice dónde empieza: se busca hacia atrás hasta que cambia).
  function seccionDeFase(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return null;
    const fase = window.getAutoComposerPhaseAtBar(compas);
    if (!fase || !fase.key) return null;
    if (!ES_FASE_DE_CLIMAX.test(fase.key)) return { nombre: fase.key, compasEnSeccion: 0 };
    let atras = 0;
    while (atras < COMPASES_MAXIMOS_HACIA_ATRAS && compas - atras - 1 >= 0) {
      const anterior = window.getAutoComposerPhaseAtBar(compas - atras - 1);
      if (!anterior || anterior.key !== fase.key) break;
      atras += 1;
    }
    return { nombre: 'chorus', compasEnSeccion: atras };
  }
  function seccionDelCompas(genero, compas) {
    return Object.prototype.hasOwnProperty.call(VOZ_EN_EL_CLIMAX, genero) ? seccionDeFase(compas) : seccionDeBanda(genero, compas);
  }

  // ¿ES EL ÚLTIMO ESTRIBILLO? (2026-10-18, boletín: «cola reciclada» 39 %). El último estribillo cantaba el período
  // del tema calcado: 24-32 compases finales sin una figura nueva en pop, soul o bossa. Es la recapitulación —y el tema
  // tiene que volver—, pero un cantante no canta la última vuelta igual que la primera: la ADORNA. Se mira por compás
  // (la sección de banda del compás, no la que suena: el clip se compone por adelantado) si queda otro estribillo
  // antes del outro o de la canción siguiente. Con secciones de banda; en la fase de clímax, esElUltimoClimax.
  const ADORNO_DURACION_MINIMA = 6;
  // EL ÚLTIMO CLÍMAX (2026-10-19, PLAN-DIEZ F6.3): en los géneros que cantan en la fase de clímax (trance, synthwave,
  // deephouse…) sí se sabe, mirando la fase de los compases que vienen frase a frase: si tras salir de este clímax
  // vuelve otro, no es la última vuelta; si llega el outro o la canción siguiente (el progreso del ciclo vuelve
  // atrás), lo es. En estos géneros el adorno de banda no aplica, así que VOZ_ADORNA_LA_ULTIMA_VUELTA = false apaga solo esto.
  const FRASES_HACIA_DELANTE = 40;
  const COMPASES_DE_FRASE = 4;
  function esElUltimoClimax(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return false;
    const actual = window.getAutoComposerPhaseAtBar(compas);
    if (!actual || !ES_FASE_DE_CLIMAX.test(actual.key)) return false;
    let progresoPrevio = Number(actual.progreso) || 0;
    let salioDelClimax = false;
    for (let frase = 1; frase <= FRASES_HACIA_DELANTE; frase += 1) {
      const fase = window.getAutoComposerPhaseAtBar(compas + frase * COMPASES_DE_FRASE);
      if (!fase || !fase.key) return false;
      const progreso = Number(fase.progreso) || 0;
      if (progreso < progresoPrevio || /^outro/.test(fase.key)) return true;
      progresoPrevio = progreso;
      if (!ES_FASE_DE_CLIMAX.test(fase.key)) salioDelClimax = true;
      else if (salioDelClimax) return false;
    }
    return false;
  }
  function esElUltimoEstribillo(genero, compas, seccion) {
    if (window.VOZ_ADORNA_LA_ULTIMA_VUELTA === false || !seccion || !ES_ESTRIBILLO.test(seccion.nombre)) return false;
    if (Object.prototype.hasOwnProperty.call(VOZ_EN_EL_CLIMAX, genero)) return esElUltimoClimax(compas);
    if (!(seccion.compases > 0)) return false;
    let siguiente = compas + (seccion.compases - seccion.compasEnSeccion);
    for (let vueltas = 0; vueltas < 12; vueltas += 1) {
      const otra = seccionDeBanda(genero, siguiente);
      if (!otra || !(otra.compases > 0) || /^(outro|intro)/.test(otra.nombre)) return true;
      if (ES_ESTRIBILLO.test(otra.nombre)) return false;
      siguiente += otra.compases - otra.compasEnSeccion;
    }
    return false;
  }

  /** ¿Canta la voz en esta sección de este género? (section-orchestration la da por presente). */
  function cantaEnSeccion(genero, seccion) {
    if (window.VOZ_QUE_CANTA === false) return false;
    if (!Object.prototype.hasOwnProperty.call(VOZ_POR_GENERO, String(genero || '').toLowerCase())) return false;
    if (TEMA_DE_STANDARD.test(String(genero || '').toLowerCase()) && !esStandard(String(genero || '').toLowerCase())) return false;
    if (vozApagadaPorKnob(String(genero || '').toLowerCase())) return false;
    const nombre = String(seccion || '').toLowerCase();
    return ES_VERSO.test(nombre) || ES_ESTRIBILLO.test(nombre) || (ES_PUENTE.test(nombre) && cantaElPuente(String(genero || '').toLowerCase()));
  }

  // El tema del estribillo es el de la canción; el del verso, otro compuesto igual con otra semilla.
  const temasDelVerso = new Map();
  // A = motivo + variación (2 compases) · guitarra (2) · A otra vez · guitarra · B = ápice + cadencia · turnaround.
  function coroDeBlues(tema) {
    const [motivo, variacion, , , , apice, , cadencia] = tema.compases;
    return Object.assign({}, tema, { compases: [motivo, variacion, [], [], motivo, variacion, [], [], apice, cadencia, [], []] });
  }
  function temaPara(seccion, genero, porOrdenDeAmbito = false) {
    const partitura = window.PartituraDeCancion;
    if (!partitura || typeof partitura.actual !== 'function') return null;
    const actual = partitura.actual();
    if (!actual || !actual.tema || !Array.isArray(actual.tema.compases)) return null;
    // El blues no tiene estribillo: sus coros cantan EL tema de la canción, en AAB.
    if (BLUES_AAB.test(genero)) return coroDeBlues(actual.tema);
    if (ES_ESTRIBILLO.test(seccion)) return actual.tema;
    if (ES_PUENTE.test(seccion)) return temaDelPuente(actual, genero, partitura);
    const clave = actual.cancion + '|' + genero;
    if (!temasDelVerso.has(clave)) {
      temasDelVerso.clear();
      // El verso canta ESTRECHO: de cuatro candidatos (deterministas por canción) el de menor ámbito.
      // Es la convención de canción —el verso cuenta, el estribillo se abre— y deja sitio arriba al
      // estribillo (pop «synthpop», 10-10: un verso de más de octava y media no cabía por debajo).
      // Se guardan los cuatro, del más estrecho al más ancho: si el más estrecho no cabe por debajo del estribillo,
      // colocarElVerso prueba con los siguientes (candidatosDelVerso).
      const candidatos = [];
      if (typeof partitura.componerTema === 'function') {
        for (let candidato = 0; candidato < CANDIDATOS_DEL_VERSO; candidato += 1) {
          const tema = partitura.componerTema(actual.cancion * 31 + 7919 + candidato * 104729, genero);
          const grados = tema.compases.flat().map((nota) => Number(nota.grado)).filter(Number.isFinite);
          if (grados.length) candidatos.push({ tema, ambito: Math.max(...grados) - Math.min(...grados), orden: candidato });
        }
      }
      candidatos.sort((uno, otro) => uno.ambito - otro.ambito || uno.orden - otro.orden);
      temasDelVerso.set(clave, candidatos.length ? candidatos.map((candidato) => candidato.tema) : [actual.tema]);
    }
    return porOrdenDeAmbito ? temasDelVerso.get(clave) : temasDelVerso.get(clave)[0];
  }
  const candidatosDelVerso = (genero) => { const temas = temaPara('verse', genero, true); return Array.isArray(temas) ? temas : (temas ? [temas] : []); };

  // El tema del puente: de cuatro candidatos, el que más se aleja en altura media del verso y del
  // estribillo — el puente se va a otro sitio de la escala, es lo que lo hace oírse como puente.
  const temasDelPuente = new Map();
  const CANDIDATOS_DEL_PUENTE = 4;
  function gradoMedio(tema) {
    const grados = tema.compases.flat().map((nota) => Number(nota.grado)).filter(Number.isFinite);
    return grados.length ? grados.reduce((suma, grado) => suma + grado, 0) / grados.length : 0;
  }
  function temaDelPuente(actual, genero, partitura) {
    const clave = actual.cancion + '|' + genero;
    if (temasDelPuente.has(clave)) return temasDelPuente.get(clave);
    temasDelPuente.clear();
    let elegido = null;
    if (typeof partitura.componerTema === 'function') {
      const medioDelEstribillo = gradoMedio(actual.tema);
      // LEJOS DE CUALQUIER VERSO QUE PUEDA CANTARSE (repaso del 12-03). Desde el 12-02, donde el verso se coloca bajo el
      // estribillo puede cantarse otro de sus candidatos y no el más estrecho, y cuál depende del atril: el puente se
      // aleja de todos (determinista, sin saber el atril). En los demás géneros, del más estrecho, como siempre.
      const versosPosibles = GENEROS_CON_VERSO_BAJO_EL_ESTRIBILLO.test(genero) ? candidatosDelVerso(genero).slice(0, CANDIDATOS_DEL_VERSO) : [];
      const mediosDeLosVersos = (versosPosibles.length ? versosPosibles : [temaPara('verse', genero) || actual.tema]).map(gradoMedio);
      let mayorDistancia = -Infinity;
      for (let candidato = 0; candidato < CANDIDATOS_DEL_PUENTE; candidato += 1) {
        const tema = partitura.componerTema(actual.cancion * 37 + 15013 + candidato * 130363, genero);
        const medio = gradoMedio(tema);
        const distancia = Math.min(Math.abs(medio - medioDelEstribillo), ...mediosDeLosVersos.map((medioDelVerso) => Math.abs(medio - medioDelVerso)));
        if (distancia > mayorDistancia) { mayorDistancia = distancia; elegido = tema; }
      }
    }
    temasDelPuente.set(clave, elegido);
    return elegido;
  }

  // AUMENTACIÓN del puente: la primera mitad de cada compás del tema, a la mitad de velocidad (pasos y
  // duraciones ×2). Medido el 10-16: los temas de la partitura comparten el esqueleto rítmico y las
  // cadencias, así que el puente salía con el ritmo del estribillo y solo otras alturas. A medio tiempo
  // flota sobre la batería del puente, que también va a medio tiempo, y se oye como otro sitio.
  // Y a medio tiempo, POR GRADOS (2026-10-17, boletín «melodía saltarina»): las corcheas del tema se vuelven negras y
  // sus terceras quedan desnudas —el relleno de la partitura solo parte notas largas—; el puente medía 26-29 % de paso
  // en pop, country, soul y rock, la sección más saltarina de las cuatro. Se le aplica la misma regla que al tema.
  // Knob: el del tema, window.TEMA_RELLENA_TERCERAS = false.
  function aumentada(frase, pasosPorCompas) {
    if (!Array.isArray(frase)) return frase;
    const lenta = frase
      .filter((nota) => Math.round(Number(nota.paso) || 0) * 2 < pasosPorCompas)
      .map((nota) => Object.assign({}, nota, { paso: Math.round(Number(nota.paso) || 0) * 2, dur: Math.max(2, Math.round(Number(nota.dur) || 1) * 2) }));
    const partitura = window.PartituraDeCancion;
    const rellena = window.TEMA_RELLENA_TERCERAS !== false && partitura && typeof partitura.porGrados === 'function';
    return rellena ? partitura.porGrados(lenta) : lenta;
  }

  // EL TEMA EN BLANCAS (2026-12-18, newage santuario): la nota que suena al empezar cada mitad del compás, sostenida la
  // mitad entera; dos blancas iguales seguidas se funden. Ni alturas nuevas (el aumentado del puente rellena terceras con
  // notas de paso, que en el canto llano rozaban: 4,2 %) ni compases a medias (el aumentado se queda con la primera mitad
  // y perdía la cadencia: frases sin reposo). El contorno del tema, al paso del canto.
  function reducidaABlancas(frase, pasosPorCompas) {
    if (!Array.isArray(frase) || !frase.length) return frase;
    const mitad = Math.max(1, Math.round(pasosPorCompas / 2));
    const ordenadas = frase.slice().sort((una, otra) => (Number(una.paso) || 0) - (Number(otra.paso) || 0));
    const blancas = [];
    for (let inicio = 0; inicio < pasosPorCompas; inicio += mitad) {
      const queSuena = ordenadas.filter((nota) => (Number(nota.paso) || 0) <= inicio).pop()
        || ordenadas.find((nota) => (Number(nota.paso) || 0) < inicio + mitad);
      if (!queSuena) continue;
      const anterior = blancas[blancas.length - 1];
      if (anterior && anterior.grado === queSuena.grado) { anterior.dur += mitad; continue; }
      blancas.push(Object.assign({}, queSuena, { paso: inicio, dur: mitad }));
    }
    return blancas;
  }

  // La escala madre (siete grados) como intervalos desde la tónica: el tema piensa en grados.
  function intervalosDeLaEscala(escala) {
    return [...escala.pcs].map((pc) => (pc - claseDeAltura(escala.tonica) + 12) % 12).sort((a, b) => a - b);
  }
  function gradoASemitonos(grado, intervalos) {
    const n = intervalos.length;
    return intervalos[((grado % n) + n) % n] + 12 * Math.floor(grado / n);
  }

  // OCTAVA DE CADA TEMA. Cada tema se centra por el PUNTO MEDIO DE SU ÁMBITO —no por su primera nota:
  // un tema que sube una décima se salía por arriba—, el verso un poco por debajo del centro del atril y
  // el estribillo un poco por encima. Y el estribillo, además, con su cumbre por ENCIMA de la del verso
  // sin pasar del techo: el A/B del 10-10 dio un country con el estribillo 7,5 st por debajo del verso
  // (el verso, colocado por su primera nota, llegaba al techo y al estribillo no le quedaba sitio).
  const SUBIDA_DEL_ESTRIBILLO = 2;
  const MARGEN_PARA_EL_ESTRIBILLO = 3;
  function ambitoDe(tema, intervalos) {
    let grave = Infinity; let agudo = -Infinity;
    for (const compas of tema.compases) for (const nota of (compas || [])) {
      const semitonos = gradoASemitonos(nota.grado, intervalos);
      grave = Math.min(grave, semitonos); agudo = Math.max(agudo, semitonos);
    }
    return { grave, agudo };
  }
  // EL VERSO CANTA POR DEBAJO DEL ESTRIBILLO EN CADA FRASE, NO SOLO EN LA NOTA MÁS ALTA (2026-11-25, juez de caras:
  // CUMBRE-PLANA en las cinco caras de soul — la cumbre de las frases del estribillo, mediana 76, igual que la del
  // verso). La octava de cada tema solo se elige entera, y dos temas compuestos igual con otra semilla llegan a la
  // misma altura frase a frase: el estribillo tocaba una nota más arriba alguna vez y el resto sonaba en el mismo
  // sitio. El verso es el segundo tema (nadie lo cita), así que se baja POR GRADOS de la escala: la mediana de sus
  // cumbres de frase (cada dos compases) queda una tercera bajo la del estribillo. Los dos temas se cantan entonces en
  // la misma octava (octavaDelTema) y el estribillo se abre por arriba. Los tiempos fuertes se siguen cuadrando al acorde.
  const GRADOS_DEL_VERSO_BAJO_EL_ESTRIBILLO = 2;
  const COMPASES_POR_FRASE_DE_CUMBRE = 2;
  // …Y TAMBIÉN COMPÁS A COMPÁS (2026-12-02, juez: CUMBRE-PLANA en pop indie y rock indie). De dos en dos compases el
  // verso de pop indie quedaba cinco semitonos bajo el estribillo (69 y 74) y se daba por bueno; compás a compás los dos
  // temas tenían la misma mediana (69 y 69) y la misma nota más alta: se oían a la misma altura. El verso tiene que
  // quedar por debajo con las DOS reglas.
  const TROCEOS_DE_CUMBRE = [COMPASES_POR_FRASE_DE_CUMBRE, 1];
  function medianaDeCumbresEnGrados(tema, compasesPorFrase = COMPASES_POR_FRASE_DE_CUMBRE) {
    const cumbres = [];
    for (let desde = 0; desde < tema.compases.length; desde += compasesPorFrase) {
      const grados = tema.compases.slice(desde, desde + compasesPorFrase).flat().map((nota) => Number(nota && nota.grado)).filter(Number.isFinite);
      if (grados.length) cumbres.push(Math.max(...grados));
    }
    cumbres.sort((uno, otro) => uno - otro);
    return cumbres.length ? cumbres[Math.floor(cumbres.length / 2)] : null;
  }
  function bajoElEstribillo(temaDelVerso, temaDelEstribillo) {
    if (medianaDeCumbresEnGrados(temaDelVerso) === null || medianaDeCumbresEnGrados(temaDelEstribillo) === null) return temaDelVerso;
    const bajada = Math.max(...TROCEOS_DE_CUMBRE.map((troceo) => medianaDeCumbresEnGrados(temaDelVerso, troceo)
      - (medianaDeCumbresEnGrados(temaDelEstribillo, troceo) - GRADOS_DEL_VERSO_BAJO_EL_ESTRIBILLO)));
    if (bajada <= 0) return Object.assign({}, temaDelVerso, { bajoElEstribillo: true });
    const compases = temaDelVerso.compases.map((compas) => (compas || []).map((nota) => (nota && Number.isFinite(Number(nota.grado))
      ? Object.assign({}, nota, { grado: Number(nota.grado) - bajada }) : nota)));
    return Object.assign({}, temaDelVerso, { compases, bajoElEstribillo: true });
  }
  function octavaCentrada(tema, escala, intervalos, objetivo) {
    const { grave, agudo } = ambitoDe(tema, intervalos);
    const medio = escala.tonica + (grave + agudo) / 2;
    return 12 * Math.round((objetivo - medio) / 12);
  }
  // La octava del verso según la regla de siempre: un poco bajo el centro del atril y con sitio arriba para el estribillo.
  function octavaDeSiempreDelVerso(temaDelVerso, escala, intervalos, centroDelAtril, techo, suelo) {
    // El verso deja SITIO al estribillo: su cumbre no pasa de MARGEN_PARA_EL_ESTRIBILLO bajo el techo
    // (pop «synthpop», 10-10: el verso, de más de una octava de ámbito, cantaba hasta el 86 con techo 84
    // y el estribillo, sin sitio arriba, caía 4,5 st por debajo).
    const cumbreDelVersoEn = (octava) => escala.tonica + ambitoDe(temaDelVerso, intervalos).agudo + octava;
    // …sin bajar por debajo del suelo del atril: ahí empieza el colchón (country «outlaw», mismo A/B:
    // bajar el verso una octava lo metió en el pad, roce tenido del 33 %).
    const graveDelVersoEn = (octava) => escala.tonica + ambitoDe(temaDelVerso, intervalos).grave + octava;
    let octavaDelVerso = octavaCentrada(temaDelVerso, escala, intervalos, centroDelAtril - BAJADA_DEL_VERSO);
    while (cumbreDelVersoEn(octavaDelVerso) > techo - MARGEN_PARA_EL_ESTRIBILLO
        && graveDelVersoEn(octavaDelVerso - 12) >= suelo) octavaDelVerso -= 12;
    return octavaDelVerso;
  }
  // El verso que canta: su tema y su octava. Si colocado como siempre ya queda frase a frase por debajo del estribillo
  // (rock y funkrock lo bajaban una octava entera), se queda así. Si no (soul: los dos temas en el mismo sitio), el tema
  // baja por grados bajo el del estribillo (bajoElEstribillo) y se canta en la octava del estribillo, si cabe sobre el suelo.
  // Soul (11-25) y funk (12-01, mismo defecto en tres de sus caras): en rock, funkrock y pop el verso ya cantaba una octava más abajo o con sitio, y medido con el
  // juez esta colocación les dejaba el estribillo PLANO (rock indie: verso 66 → 69). Una tercera menor de margen: con
  // dos semitonos sobre el papel, las frases que suenan quedaban a la misma altura (classic-soul 76/76).
  // Gospel y rnb (12-01, noche, al darles ritmos de motivo reales): con más variedad de temas el estribillo dejaba de
  // subir sobre el verso (CUMBRE-PLANA en 3 de 12 canciones; con esto, 1 de 12).
  // Pop, rock, country y grunge (12-02): el 11-25 esta colocación les empeoraba, pero desde entonces el verso que ya
  // queda debajo no se toca y el que no cabe baja en su octava. Medido (6 canciones por género, con y sin): CUMBRE-PLANA
  // 4 → 1 en pop+rock+country y 2 → 0 en grunge (grunge garaje saca a cambio un SALTOS-SIN-COMPENSAR); soul, funk,
  // gospel y rnb, idénticos canción a canción. Funkrock se quedó fuera sin medirlo; medido el 12-17 (24 canciones × 24
  // tonalidades), su estribillo no subía en el 25 % de los casos y dentro de la lista en el 0,5 %.
  const GENEROS_CON_VERSO_BAJO_EL_ESTRIBILLO = /^(soul|funk|gospel|rnb|pop|rock|country|grunge|funkrock)$/;
  const SEMITONOS_DEL_VERSO_BAJO_EL_ESTRIBILLO = 3;
  const cumbreMedianaEn = (tema, escala, intervalos, octava, troceo) => escala.tonica + gradoASemitonos(medianaDeCumbresEnGrados(tema, troceo) ?? 0, intervalos) + octava;
  // ¿El verso, en su octava, queda el margen por debajo del estribillo, de dos en dos compases Y compás a compás?
  const versoQuedaDebajo = (temaDelVerso, octavaDelVerso, temaDelEstribillo, octavaDelEstribillo, escala, intervalos) => TROCEOS_DE_CUMBRE.every((troceo) => cumbreMedianaEn(temaDelVerso, escala, intervalos, octavaDelVerso, troceo)
    <= cumbreMedianaEn(temaDelEstribillo, escala, intervalos, octavaDelEstribillo, troceo) - SEMITONOS_DEL_VERSO_BAJO_EL_ESTRIBILLO);
  // …Y SI NO CABE EN LA OCTAVA DEL ESTRIBILLO, BAJA EN LA SUYA (2026-12-01, juez: CUMBRE-PLANA en funk soul, disco-funk y
  // jazz-funk). Espiado en funk: el estribillo abarca octava y media y se canta una octava bajo el verso con la misma
  // cumbre (73 y 73); llevar el verso a esa octava lo dejaba bajo el suelo del atril (52 con suelo 56), así que se
  // quedaba como estaba y las dos secciones sonaban a la misma altura. Aquí el verso se queda en su octava y baja los
  // grados justos (hasta cuatro) para que la mediana de sus cumbres quede la tercera menor de margen bajo la del estribillo.
  const BAJADA_MAXIMA_EN_GRADOS = 4;
  // …Y SI EL SUELO NO DEJA BAJAR EL MARGEN ENTERO, BAJA LO QUE QUEPA (2026-12-17, country honky-tonk: al verso le cabía
  // un grado antes del suelo del atril y hacían falta dos; como era todo o nada se quedaba donde estaba, a la altura del
  // estribillo). Un grado de diferencia se oye; ninguno, no.
  function versoBajadoEnSuOctava(temaDelVerso, escala, intervalos, octava, quedaDebajo, suelo) {
    let loQueCupo = null;
    for (let bajada = 1; bajada <= BAJADA_MAXIMA_EN_GRADOS; bajada += 1) {
      const compases = temaDelVerso.compases.map((compas) => (compas || []).map((nota) => (nota && Number.isFinite(Number(nota.grado))
        ? Object.assign({}, nota, { grado: Number(nota.grado) - bajada }) : nota)));
      const bajado = Object.assign({}, temaDelVerso, { compases, bajoElEstribillo: true });
      if (escala.tonica + ambitoDe(bajado, intervalos).grave + octava < suelo) break;
      if (quedaDebajo(bajado, octava)) return { tema: bajado, octava };
      loQueCupo = { tema: bajado, octava };
    }
    return loQueCupo;
  }
  // SI EL VERSO MÁS ESTRECHO NO CABE POR DEBAJO, CANTA OTRO (2026-12-02, juez: CUMBRE-PLANA en pop indie y pop radio).
  // El verso de pop indie abarcaba 15 semitonos y no se podía bajar sin salirse del atril, así que se quedaba a la altura
  // del estribillo. De los cuatro candidatos se canta el primero —del más estrecho al más ancho— que, colocado, quede por
  // debajo; si ninguno, el que más se le acerca.
  // EL VERSO SE MIDE CONTRA EL ESTRIBILLO DONDE DE VERDAD SE CANTA (2026-12-17, juez: CUMBRE-PLANA en country honky-tonk,
  // verso y estribillo con la misma cumbre de frase, 64 y 64). Aquí se comparaba el verso con el estribillo en su octava
  // «cercana» al centro del atril, pero octavaDelTema baja el estribillo una octava cuando su cumbre pasa del techo
  // (honky-tonk: La4 + 11 semitonos = 80, techo 78). Sobre el papel el verso quedaba una octava por debajo y no se tocaba;
  // sonando, los dos estaban en la misma. La octava con la que se compara es la que cabe bajo el techo.
  function octavaDelEstribilloBajoElTecho(temaDelEstribillo, escala, intervalos, centroDelAtril, techo) {
    const cercana = octavaCentrada(temaDelEstribillo, escala, intervalos, centroDelAtril + SUBIDA_DEL_ESTRIBILLO);
    const cumbreEn = (octava) => escala.tonica + ambitoDe(temaDelEstribillo, intervalos).agudo + octava;
    return cumbreEn(cercana) > techo && cumbreEn(cercana - 12) <= techo ? cercana - 12 : cercana;
  }
  // SI NINGÚN VERSO CABE DEBAJO, SUBE EL ESTRIBILLO (2026-12-17, juez: soul motown y philly 8, el estribillo 4 semitonos por
  // debajo del verso). El tema salía grave (59-73), el verso no podía bajar más sin pasar del suelo del atril y el estribillo
  // no subía su octava por UN semitono (85, techo 84). Un cantante sube ahí: dos semitonos de holgura, y solo en ese caso.
  // Simulado con la colocación real (9 géneros × 24 canciones × 24 tonalidades): estribillos que no suben, 6,2 → 1,2 %.
  const HOLGURA_DEL_TECHO = 2;
  function octavaEnQueElEstribilloSube(genero, temaDelEstribillo, escala, intervalos, centroDelAtril, techo, suelo) {
    const bajoElTecho = octavaDelEstribilloBajoElTecho(temaDelEstribillo, escala, intervalos, centroDelAtril, techo);
    if (!GENEROS_CON_VERSO_BAJO_EL_ESTRIBILLO.test(genero)) return bajoElTecho;
    if (escala.tonica + ambitoDe(temaDelEstribillo, intervalos).agudo + bajoElTecho + 12 > techo + HOLGURA_DEL_TECHO) return bajoElTecho;
    const algunoCabe = (octava) => candidatosDelVerso(genero).some((candidato) => {
      const colocado = colocarEsteVerso(candidato, temaDelEstribillo, octava, genero, escala, intervalos, centroDelAtril, techo, suelo);
      return versoQuedaDebajo(colocado.tema, colocado.octava, temaDelEstribillo, octava, escala, intervalos);
    });
    return !algunoCabe(bajoElTecho) && algunoCabe(bajoElTecho + 12) ? bajoElTecho + 12 : bajoElTecho;
  }
  function colocarElVerso(genero, escala, intervalos, centroDelAtril, techo, suelo) {
    const temaDelEstribillo = temaPara('chorus', genero);
    const candidatos = candidatosDelVerso(genero);
    if (!candidatos.length || !temaDelEstribillo) return { tema: candidatos[0] || null, octava: 0 };
    const octavaDelEstribillo = octavaEnQueElEstribilloSube(genero, temaDelEstribillo, escala, intervalos, centroDelAtril, techo, suelo);
    const elMasEstrecho = colocarEsteVerso(candidatos[0], temaDelEstribillo, octavaDelEstribillo, genero, escala, intervalos, centroDelAtril, techo, suelo);
    if (!GENEROS_CON_VERSO_BAJO_EL_ESTRIBILLO.test(genero)) return elMasEstrecho;
    // Si ninguno cabe, el que más sitio le deja al estribillo (hasta el 12-17, el más estrecho, quedase donde quedase).
    const margenBajoElEstribillo = (colocado) => Math.min(...TROCEOS_DE_CUMBRE.map((troceo) => cumbreMedianaEn(temaDelEstribillo, escala, intervalos, octavaDelEstribillo, troceo) - cumbreMedianaEn(colocado.tema, escala, intervalos, colocado.octava, troceo)));
    let elMejor = elMasEstrecho;
    for (const candidato of candidatos) {
      const colocado = candidato === candidatos[0] ? elMasEstrecho : colocarEsteVerso(candidato, temaDelEstribillo, octavaDelEstribillo, genero, escala, intervalos, centroDelAtril, techo, suelo);
      if (versoQuedaDebajo(colocado.tema, colocado.octava, temaDelEstribillo, octavaDelEstribillo, escala, intervalos)) return colocado;
      if (margenBajoElEstribillo(colocado) > margenBajoElEstribillo(elMejor)) elMejor = colocado;
    }
    return elMejor;
  }
  function colocarEsteVerso(temaDelVerso, temaDelEstribillo, octavaDelEstribillo, genero, escala, intervalos, centroDelAtril, techo, suelo) {
    const deSiempre = octavaDeSiempreDelVerso(temaDelVerso, escala, intervalos, centroDelAtril, techo, suelo);
    const quedaDebajo = (tema, octava) => versoQuedaDebajo(tema, octava, temaDelEstribillo, octavaDelEstribillo, escala, intervalos);
    if (!GENEROS_CON_VERSO_BAJO_EL_ESTRIBILLO.test(genero) || quedaDebajo(temaDelVerso, deSiempre)) return { tema: temaDelVerso, octava: deSiempre };
    const bajado = bajoElEstribillo(temaDelVerso, temaDelEstribillo);
    const cabe = escala.tonica + ambitoDe(bajado, intervalos).grave + octavaDelEstribillo >= suelo
      && escala.tonica + ambitoDe(temaDelEstribillo, intervalos).agudo + octavaDelEstribillo <= techo;
    if (cabe) return { tema: bajado, octava: octavaDelEstribillo };
    return versoBajadoEnSuOctava(temaDelVerso, escala, intervalos, deSiempre, quedaDebajo, suelo) || { tema: temaDelVerso, octava: deSiempre };
  }
  function octavaDelTema(seccion, genero, escala, intervalos, centroDelAtril, techo, suelo) {
    const verso = colocarElVerso(genero, escala, intervalos, centroDelAtril, techo, suelo);
    const temaDelEstribillo = temaPara('chorus', genero);
    if (!verso.tema || !temaDelEstribillo) return 0;
    if (ES_VERSO.test(seccion)) return verso.octava;
    const subida = octavaEnQueElEstribilloSube(genero, temaDelEstribillo, escala, intervalos, centroDelAtril, techo, suelo);
    if (subida !== octavaDelEstribilloBajoElTecho(temaDelEstribillo, escala, intervalos, centroDelAtril, techo)) return subida;
    const cercana = octavaCentrada(temaDelEstribillo, escala, intervalos, centroDelAtril + SUBIDA_DEL_ESTRIBILLO);
    const cumbreDelVerso = escala.tonica + ambitoDe(verso.tema, intervalos).agudo + verso.octava;
    const cumbreDelEstribillo = (octava) => escala.tonica + ambitoDe(temaDelEstribillo, intervalos).agudo + octava;
    for (const octava of [cercana, cercana + 12, cercana - 12]) {
      if (cumbreDelEstribillo(octava) > cumbreDelVerso && cumbreDelEstribillo(octava) <= techo) return octava;
    }
    // SI NO PUEDE SUBIR SOBRE EL VERSO, AL MENOS QUE QUEPA (2026-12-18, barrido: grunge himno-sucio). Sin octava que deje
    // el estribillo encima del verso y bajo el techo, se quedaba la cercana aunque se pasara: con la apuesta de octava
    // (el tema 12 st más ancho) la guitarra limpia cantaba hasta La#5 con su última muestra en Mi5, y el sampler, que
    // pliega cada nota por su cuenta, partía la frase en 19 compases. Un estribillo a la altura del verso se oye menos
    // abierto; uno partido en dos octavas no se oye como tema.
    if (cumbreDelEstribillo(cercana) <= techo) return cercana;
    const graveDelEstribillo = (octava) => escala.tonica + ambitoDe(temaDelEstribillo, intervalos).grave + octava;
    // Si no cabe en ninguna (un tema más ancho que el atril), la que menos se sale por los dos lados (revisión cruzada 12-18).
    const cuantoSeSale = (octava) => Math.max(0, cumbreDelEstribillo(octava) - techo) + Math.max(0, suelo - graveDelEstribillo(octava));
    return [cercana - 12, cercana + 12].reduce((mejor, octava) => (cuantoSeSale(octava) < cuantoSeSale(mejor) ? octava : mejor), cercana);
  }

  // LA VOZ CANTA CON DINÁMICA (2026-10-13, vara `cadena-en-marcha`). Esta pasada reescribe al solista DESPUÉS de las que
  // le dan fraseo y dinámica (acento métrico, suavizado, director de frase): esas trabajaban sobre las notas que aquí se
  // tiran, y la voz salía con tres fuerzas fijas (96 en el 1, 88, 80 la última) — una voz que no respira en volumen.
  // Las genéricas no se le pueden pasar después (el aire de fin de frase cortaría sus notas largas en el paso 12; el
  // período del solista le reescribiría las alturas), y además no saben lo que esta pasada sí sabe: en qué punto del
  // PERÍODO está cada nota. Así canta un cantante:
  //   · el arco del período: el motivo se presenta, la secuencia empuja, la semicadencia se posa, el ÁPICE (compás 6)
  //     es lo más fuerte y la cadencia se deja caer;
  //   · la altura pesa: lo agudo se canta más fuerte (la cumbre del tema, aún más), lo grave más recogido;
  //   · el compás: el 1 apoya, el 3 algo, el contratiempo cede;
  //   · el estribillo por encima del verso;
  //   · y un ±2 determinista para que dos notas iguales no suenen clavadas.
  // Knob: window.VOZ_CON_DINAMICA = false (vuelven las tres fuerzas fijas).
  const NIVEL_DEL_PERIODO = [86, 88, 92, 84, 88, 100, 92, 82];
  const NIVEL_DEL_CORO_DE_BLUES = [86, 88, 84, 84, 88, 90, 84, 84, 98, 84, 84, 84];
  function fuerzaDeLaVoz({ posicion, esBlues, esEstribillo, paso, altura, mediana, cumbre, ultima, semilla }) {
    const niveles = esBlues ? NIVEL_DEL_CORO_DE_BLUES : NIVEL_DEL_PERIODO;
    let fuerza = niveles[posicion % niveles.length] + (esEstribillo ? 5 : -3);
    fuerza += paso === 0 ? 6 : (paso === 8 ? 3 : (paso % 4 === 0 ? 0 : (paso % 2 === 0 ? -3 : -6)));
    fuerza += Math.max(-6, Math.min(6, Math.round((altura - mediana) * 0.8)));
    if (altura >= cumbre) fuerza += 4;
    if (ultima) fuerza -= 4;
    fuerza += (Math.abs(semilla * 7 + paso * 13) % 5) - 2;
    return Math.max(50, Math.min(118, Math.round(fuerza)));
  }
  // La mediana y la cumbre del TEMA entero en su octava (no las del trozo que cae en este clip).
  function centroYCumbreDelTema(tema, escala, intervalos, octava) {
    const alturas = tema.compases.flat().map((nota) => escala.tonica + gradoASemitonos(nota.grado, intervalos) + octava).sort((a, b) => a - b);
    if (!alturas.length) return { mediana: 0, cumbre: Infinity };
    return { mediana: alturas[Math.floor(alturas.length / 2)], cumbre: alturas[alturas.length - 1] };
  }

  function notaDelAcordeMasCercana(altura, acorde) {
    if (!acorde || !acorde.size || acorde.has(claseDeAltura(altura))) return altura;
    for (let distancia = 1; distancia <= 6; distancia += 1) {
      if (acorde.has(claseDeAltura(altura - distancia))) return altura - distancia;
      if (acorde.has(claseDeAltura(altura + distancia))) return altura + distancia;
    }
    return altura;
  }

  // El giro de la última vuelta (ver esElUltimoEstribillo y su uso en aplicar): nota, vecina de arriba en la escala, nota,
  // en la segunda mitad de la nota larga. Devuelve las tres notas, o null si la nota no se presta (corta, sin vecina a
  // uno o dos semitonos, o por encima del techo del atril).
  function giroDeLaUltimaVuelta({ nueva, nota, altura, duracion, inicio, velocidad, escala, intervalos, octava, techo }) {
    if (duracion < ADORNO_DURACION_MINIMA) return null;
    // La vecina es la nota de la ESCALA que sigue a la altura que suena. Hasta el 12-26 se le sumaba a la nota cuadrada al
    // acorde el paso del grado original, y donde ese paso era de medio tono salía Si♭-Si-Si♭ en Do dórico (juez: santuario).
    const vecina = [altura + 1, altura + 2].find((candidata) => escala.pcs.has(claseDeAltura(candidata))) ?? NaN;
    if (!(vecina > altura && vecina - altura <= 2 && vecina <= techo)) return null;
    const crea = (alturaDelGiro, desde, largo, fuerza) => {
      const notaDelGiro = typeof window.createMidiNote === 'function'
        ? window.createMidiNote(alturaDelGiro, desde, largo, fuerza)
        : { pitch: alturaDelGiro, startStep: desde, durationSteps: largo, velocity: fuerza, selected: false };
      notaDelGiro.__vozQueCanta = true;
      return notaDelGiro;
    };
    const mitad = Math.max(2, Math.floor(duracion / 2));
    const resto = duracion - mitad;
    const largoDeLaVecina = Math.max(1, Math.floor(resto / 2));
    nueva.durationSteps = mitad;
    return [nueva, crea(vecina, inicio + mitad, largoDeLaVecina, Math.round(velocidad * 0.9)),
      crea(altura, inicio + mitad + largoDeLaVecina, Math.max(1, resto - largoDeLaVecina), Math.round(velocidad * 0.86))];
  }

  // LA VOZ SE ESCRIBE CONTRA EL ACORDE, COMO EL TEMA DEL PERÍODO (2026-11-05, F2/F4). Aquí la voz cantaba el tema en grados
  // y cuadraba después a la nota del acorde MÁS CERCANA en semitonos (cuatro reglas: la que roza, la larga, la de la parte
  // que no resuelve), sin mirar hacia dónde iba la línea; y FuerteEsAcorde volvía a mover lo que quedaba. La partitura ya
  // sabe escribir un compás del tema con el acorde delante (escribirContraElAcorde, F3.3 del 11-03): en el 1 y el 3 una
  // nota de la tríada (la raíz en la cadencia), buscando el grado vecino POR EL LADO DEL DIBUJO, y el resto con la regla
  // del solista. La voz la usa: el mismo tema, la misma regla, el contorno conservado. null = la ruta de antes.
  function escribirElCompasContraElAcorde({ genero, frase, tema, posicion, esBlues, raices, compasDelClip, pistaDeLaVoz, escala, intervalos, octava }) {
    const partitura = window.PartituraDeCancion;
    if (!partitura || typeof partitura.escribirContraElAcorde !== 'function' || !raices) return null;
    // Rock no: medido (censo 11-05, 2 canciones), la guitarra solista perdía apoyo (89 → 86 %) y paso (→ 41 %) a la vez;
    // su tema vive sobre el riff y el power chord, no sobre la tríada del 1 y el 3. Sigue con el cuadre de antes.
    if (genero === 'rock') return null;
    const raiz = Number(raices[Math.min(compasDelClip, raices.length - 1)]);
    if (!Number.isFinite(raiz)) return null;
    const raizSiguiente = Number(raices[Math.min(compasDelClip + 1, raices.length - 1)]);
    const largoDelPeriodo = esBlues ? COMPASES_DEL_CORO_DE_BLUES : COMPASES_DEL_PERIODO;
    const siguienteDelTema = ((tema.compases || [])[(posicion + 1) % largoDelPeriodo] || [])[0] || null;
    const compas = frase.map((nota) => ({ paso: Math.round(Number(nota.paso) || 0), dur: Math.max(1, Math.round(Number(nota.dur) || 1)), grado: nota.grado, dePaso: !!nota.dePaso }));
    try {
      const escrita = partitura.escribirContraElAcorde(compas, siguienteDelTema,
        { raiz, raizSiguiente: Number.isFinite(raizSiguiente) ? raizSiguiente : raiz, pista: pistaDeLaVoz, suave: true },
        (grado) => escala.tonica + gradoASemitonos(grado, intervalos) + octava, posicion === largoDelPeriodo - 1);
      return Array.isArray(escrita) && escrita.length === frase.length ? escrita : null;
    } catch (error) { window.RedDeFallos?.avisar(error, 'VozQueCanta: escribir contra el acorde'); return null; }
  }

  // LA NOTA TENIDA NO ROZA EL RIFF (2026-12-17, censo: grunge quiet-loud, ROCE-TENIDO en 14 de 72 compases —la voz
  // sostiene el La mientras el riff pasa al power chord de Sib—). La voz se cuadra con el acorde del compás, pero en las
  // caras con riff de banda la guitarra no toca ese acorde: se mueve dentro del compás, y un semitono tenido contra una
  // guitarra distorsionada no es una apoyatura, es un batido. La nota de una negra o más que queda a semitono de lo que
  // el riff toca MIENTRAS ella suena se va a la nota de la escala más cercana que no roza (casi siempre, la del riff:
  // el cantante se sube a él). Las cortas pasan: son notas de paso. Sin riff de banda en la cara, nada cambia.
  const DURACION_DE_NOTA_TENIDA = 4;
  function sinRozarElRiffDeLaBanda(altura, paso, duracion, compasAbsoluto, raizDelCompas, escala) {
    const riffs = window.RiffDeBajoDeCancion;
    if (duracion < DURACION_DE_NOTA_TENIDA || !riffs || typeof riffs.sinRozarElRiff !== 'function' || !Number.isFinite(raizDelCompas)) return altura;
    const tramo = { desde: paso, hasta: paso + duracion };
    const libre = (candidata) => riffs.sinRozarElRiff([candidata], compasAbsoluto, raizDelCompas, tramo).length > 0;
    if (libre(altura)) return altura;
    for (const distancia of [1, 2, 3]) {
      for (const candidata of [altura - distancia, altura + distancia]) {
        if (escala.pcs.has(claseDeAltura(candidata)) && libre(candidata)) return candidata;
      }
    }
    return altura;
  }

  // LA VOZ CANTA DONDE SU INSTRUMENTO TIENE NOTAS (2026-12-28, censo de 6 canciones, lector registro-del-banco: soul
  // memphis, 61/349 notas de `guitar_lead` sobre la guitarra limpia, hasta 8 st —nota 84—, frase partida en 42 compases;
  // newage meditacion, 116/335 notas del `lead` sobre el hang, hasta 10 st —nota 84—, 23 compases). Espiado pase a pase:
  // quien las sube es esta pasada, que coloca verso y estribillo en el atril del GÉNERO (soul 60-82, pensado para el
  // saxo; newage 64-84) y va DESPUÉS del pliegue que cruza el atril con el banco, así que nadie las recoge: el sampler
  // bajaba una octava cada nota que pasaba de la última muestra, ella sola, justo en la cumbre del estribillo. Si el
  // instrumento que va a sonar acaba antes que el atril (la guitarra limpia en Mi5, el hang en Re5), el atril de la voz
  // baja ENTERO hasta ese borde —sin pasar del suelo del banco— y verso y estribillo se colocan dentro con las reglas
  // de siempre. Un sinte no tiene borde y un banco que llega al techo del atril no cambia nada.
  // El banco es el que SONARÁ en el clip: el invitado del plan en sus compases; y si el canal lleva ahora a un
  // invitado que ya se habrá ido (el clip se escribe compases antes de sonar), el que declara la cara.
  function bancoConElQueSonara(pista, compasDelClip, pasosPorCompas) {
    const utiles = window.UtilesDeClipMidi || {};
    const delCanal = typeof utiles.bancoEfectivoDePista === 'function' ? String(utiles.bancoEfectivoDePista(pista) || '').toLowerCase() : '';
    const plan = window.PlanDeCancion;
    if (!plan || typeof plan.bancoInvitadoEn !== 'function') return delCanal;
    const invitadoEnElClip = plan.bancoInvitadoEn(pista, compasDelClip);
    if (invitadoEnElClip) return String(invitadoEnElClip).toLowerCase();
    const compasQueSuena = Math.floor(Math.max(0, Number((window.state || {}).playbackStepCounter) || 0) / pasosPorCompas);
    const invitadoQueSuena = String(plan.bancoInvitadoEn(pista, compasQueSuena) || '').toLowerCase();
    if (!invitadoQueSuena || invitadoQueSuena !== delCanal) return delCanal;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const deLaCara = receta ? ((receta.bancos || {})[pista] || (pista === 'lead' ? receta.lead : '')) : '';
    return String(deLaCara || delCanal).toLowerCase();
  }
  const OCTAVA_QUE_NECESITA_EL_TEMA = 12;
  function atrilQueElBancoAlcanza(atril, pista, compasDelClip, pasosPorCompas) {
    if (!Array.isArray(atril)) return atril;
    let banco = bancoConElQueSonara(pista, compasDelClip, pasosPorCompas);
    if (banco && typeof window.normalizeRealSamplerBankKey === 'function') banco = String(window.normalizeRealSamplerBankKey(banco) || banco);
    const perfil = (window.REAL_BANK_PLAYBACK_PROFILE || {})[banco];
    const agudoDelBanco = perfil ? Number(perfil.midiMax) : NaN;
    const graveDelBanco = perfil ? Number(perfil.midiMin) : NaN;
    // `techo` es atril[1] + 2 y `suelo`, atril[0] − 2 (más abajo): el atril que se devuelve deja el techo en la última muestra.
    if (!(agudoDelBanco > 0) || !Number.isFinite(graveDelBanco) || atril[1] + 2 <= agudoDelBanco) return atril;
    const sueloDeLaVoz = Math.max(graveDelBanco, Math.min(atril[0] - 2, agudoDelBanco - OCTAVA_QUE_NECESITA_EL_TEMA));
    if (agudoDelBanco - sueloDeLaVoz < OCTAVA_QUE_NECESITA_EL_TEMA) return atril;   // un banco de menos de una octava no es una voz
    contadores.atrilesBajadosAlBanco += 1;
    return [sueloDeLaVoz + 2, agudoDelBanco - 2];
  }

  function aplicar(clip) {
    if (window.VOZ_QUE_CANTA === false || !clip) return;
    if (window.FiddleDeBluegrass?.activo?.()) return;   // un breakdown no tiene cantante: canta el fiddle
    const genero = generoActual();
    if (vozApagadaPorKnob(genero)) return;
    const pistaDeLaVoz = VOZ_POR_GENERO[genero] || VOZ_EN_EL_CLIMAX[genero];
    if (!pistaDeLaVoz || String(clip.trackId || '').toLowerCase() !== pistaDeLaVoz) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes)) return;
    // UN SOLO DUEÑO DEL TEMA EN EL CLUB (2026-10-13, docs/PLAN-CLUB-VIVO-2026-10-13.md). En trance el período
    // (PeriodoDelSolista, `historiaDelClub`) ya canta el tema en el break y el drop, en la misma octava y con la
    // segunda vuelta que empuja; aquí se volvía a escribir una octava arriba (espiado: el drop de trance#2 en
    // 76-91 sobre un break en 64-79, con trozos del período en las respuestas). Ese clip ya está cantado.
    if (midiClip.__temaDelClub) return;
    const fuerte = window.FuerteEsAcorde;
    const escala = fuerte && typeof fuerte.escalaViva === 'function' ? fuerte.escalaViva() : null;
    if (!escala || escala.pcs.size < 5) return;
    const intervalos = intervalosDeLaEscala(escala);
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    const pasosPorCompas = window.STEPS || 16;
    // En el compás de la canción (2026-12-25): dónde empieza el clímax se busca contando hacia atrás, y con el compás del
    // arreglo la cuenta se cortaba en el 0 de la ventana — el período volvía a empezar a mitad de clímax.
    const compasInicial = window.UtilesDeClipMidi.compasMusicalDelClip(clip);
    const compasesDelClip = Math.max(1, Math.round(Number(clip.durationBars) || (Number(midiClip.length) / pasosPorCompas) || 1));
    const atril = atrilQueElBancoAlcanza((((window.UtilesDeClipMidi || {}).REGISTRO_POR_GENERO_Y_ATRIL || {})[genero] || {})[pistaDeLaVoz], pistaDeLaVoz, clip.startBar, pasosPorCompas);
    const centroDelAtril = Array.isArray(atril) ? Math.round((atril[0] + atril[1]) / 2) : 66;
    const techo = Array.isArray(atril) ? atril[1] + 2 : centroDelAtril + 12;
    const suelo = Array.isArray(atril) ? atril[0] - 2 : centroDelAtril - 12;

    const conservadas = [];
    const cantadas = [];
    let compasesCantados = 0;
    for (let compasDelClip = 0; compasDelClip < compasesDelClip; compasDelClip += 1) {
      const desde = compasDelClip * pasosPorCompas;
      const hasta = desde + pasosPorCompas;
      const delCompas = midiClip.notes.filter((nota) => Number(nota.startStep) >= desde && Number(nota.startStep) < hasta);
      const seccion = seccionDelCompas(genero, compasInicial + compasDelClip);
      const enElClimax = Object.prototype.hasOwnProperty.call(VOZ_EN_EL_CLIMAX, genero) && seccion && ES_ESTRIBILLO.test(seccion.nombre);
      const canta = seccion && (enElClimax || cantaEnSeccion(genero, seccion.nombre));
      // El standard: A es el tema de la canción; en un tema de 32 compases el tercer bloque de 8 es la B.
      const standard = canta && esStandard(genero);
      const esElPuente = standard && seccion.compases >= COMPASES_PARA_AABA && Math.floor(seccion.compasEnSeccion / COMPASES_DEL_PERIODO) % 4 === 2;
      const tema = !canta ? null : (standard ? temaPara(esElPuente ? 'verse' : 'chorus', genero)
        : (ES_VERSO.test(seccion.nombre) && !BLUES_AAB.test(genero) ? colocarElVerso(genero, escala, intervalos, centroDelAtril, techo, suelo).tema : temaPara(seccion.nombre, genero)));
      if (!tema) { conservadas.push(...delCompas); continue; }
      const esBlues = BLUES_AAB.test(genero);
      const posicion = seccion.compasEnSeccion % (esBlues ? COMPASES_DEL_CORO_DE_BLUES : COMPASES_DEL_PERIODO);
      const esElPuenteCantado = !standard && ES_PUENTE.test(seccion.nombre);
      // EL CANTO LLANO NO SE PONE A CORRER EN EL CLÍMAX (2026-12-18, juez: newage santuario, duración media 3,4-3,8 pasos
      // con su carta pidiendo ≥4). La cara de `fraseo: 'sostenido'` canta en blancas y redondas, y aquí el clímax le
      // ponía el tema en negras y corcheas (2,9 pasos de media en 32 compases de pico). Canta el tema como el puente.
      const recetaViva = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
      const cantoSostenido = enElClimax && recetaViva && recetaViva.fraseo === 'sostenido';
      const frase = esElPuenteCantado ? aumentada(tema.compases[posicion], pasosPorCompas)
        : (cantoSostenido ? reducidaABlancas(tema.compases[posicion], pasosPorCompas) : tema.compases[posicion]);
      if (!Array.isArray(frase) || !frase.length) { conservadas.push(...delCompas); continue; }
      // A y B comparten octava (la de A, centrada en el atril): el puente se oye como parte del mismo tema.
      const octava = standard
        ? octavaCentrada(temaPara('chorus', genero), escala, intervalos, centroDelAtril)
        : (ES_PUENTE.test(seccion.nombre) ? octavaCentrada(tema, escala, intervalos, centroDelAtril)
          : octavaDelTema(seccion.nombre, genero, escala, intervalos, centroDelAtril, techo, suelo));
      const centroDelTema = centroYCumbreDelTema(tema, escala, intervalos, octava);
      const raiz = raices ? Number(raices[Math.min(compasDelClip, raices.length - 1)]) : NaN;
      const acorde = Number.isFinite(raiz) && typeof fuerte.acordeReal === 'function' ? fuerte.acordeReal(raiz, escala) : null;
      // En el blues la guitarra contesta en sus propios compases (los vacíos del coro), no a mitad de la frase.
      const contesta = !esBlues && COMPASES_DE_RESPUESTA.has(posicion);
      const adorna = !standard && !esBlues && esElUltimoEstribillo(genero, compasInicial + compasDelClip, seccion);
      const trasLaVoz = contesta ? delCompas.filter((nota) => Number(nota.startStep) - desde >= PASO_DE_LA_RESPUESTA) : [];
      // UNA NOTA SUELTA NO ES UNA RESPUESTA (2026-12-27, synthwave: 4 de 12 canciones con FRASE-SIN-REPOSO): era la última
      // nota de la frase de debajo, y por ella la voz recortaba su llegada de ocho pasos a dos. Medido solo en synthwave.
      const respuesta = genero === 'synthwave' && trasLaVoz.length < 2 ? [] : trasLaVoz;
      const escritaContraElAcorde = escribirElCompasContraElAcorde({ genero, frase, tema, posicion, esBlues, raices, compasDelClip, pistaDeLaVoz, escala, intervalos, octava });
      for (const [indice, nota] of frase.entries()) {
        const paso = Math.max(0, Math.round(Number(nota.paso) || 0));
        if (paso >= pasosPorCompas) continue;
        // Fin de frase: la voz respira; con respuesta, deja además la segunda mitad al lick.
        const tope = !contesta ? pasosPorCompas : (respuesta.length ? FIN_DE_LA_VOZ_CON_RESPUESTA : FIN_DE_LA_VOZ_SIN_RESPUESTA);
        if (paso >= tope) continue;
        let duracion = Math.max(1, Math.round(Number(nota.dur) || 1));
        duracion = Math.min(duracion, tope - paso);
        let altura = escala.tonica + gradoASemitonos(nota.grado, intervalos) + octava;
        // Al acorde SOLO la nota que roza: la que cae a un semitono de una nota del acorde, en tiempo fuerte
        // o tenida (una negra o más). La 9ª o la 4ª en el tiempo fuerte es una apoyatura legítima y se
        // queda: cuadrar TODA nota fuerte al acorde convertía pasos en terceras (pop, A/B del 10-10:
        // paso de escala 43 → 32 %). Lo que sí se oye mal es el semitono contra el colchón (country
        // «outlaw»: Do# de la voz contra el Re del pad, 4 pasos, en un tercio de los compases).
        const rozaAlAcorde = acorde && !acorde.has(claseDeAltura(altura))
          && (acorde.has(claseDeAltura(altura + 1)) || acorde.has(claseDeAltura(altura - 1)));
        // …Y LA NOTA LARGA EN TIEMPO FUERTE, aunque no roce (2026-10-10). Extendida la voz a rock y deephouse,
        // el apoyo en el acorde cayó (rock 88-90 → 64-77 %, deephouse 65 → 52 %): la 2ª, la 4ª o la 6ª TENIDA en
        // el 1 o el 3 suena a voz perdida, no a apoyatura. La corta sigue libre: es la que hace el paso.
        // Knob: window.VOZ_LARGA_AL_ACORDE = false.
        const largaFueraDelAcorde = window.VOZ_LARGA_AL_ACORDE !== false && acorde
          && !acorde.has(claseDeAltura(altura)) && paso % 8 === 0 && duracion >= 4;
        // …Y LA DE LA PARTE QUE NO RESUELVE (2026-10-17, boletín «roce sin resolver»): fuera del acorde en el pulso, la
        // apoyatura vale si la siguiente baja o sube por paso a una nota del acorde; si salta, o no hay siguiente en el
        // compás, no es apoyatura sino nota perdida (pop synthpop: C#-E-G-E del verso sobre Sol, el C# en el 1 y a
        // tercera del Mi). Medido con el lector `expresion` sobre el acorde que suena. Knob: VOZ_FUERTE_RESUELVE = false.
        const siguienteDeLaFrase = frase[indice + 1];
        const alturaSiguiente = siguienteDeLaFrase && Math.round(Number(siguienteDeLaFrase.paso) || 0) < tope
          ? escala.tonica + gradoASemitonos(siguienteDeLaFrase.grado, intervalos) + octava : null;
        const resuelvePorPaso = alturaSiguiente !== null && alturaSiguiente !== altura && Math.abs(alturaSiguiente - altura) <= 2
          && acorde && acorde.has(claseDeAltura(alturaSiguiente));
        const fuerteSinResolver = window.VOZ_FUERTE_RESUELVE !== false && acorde && paso % 4 === 0
          && !acorde.has(claseDeAltura(altura)) && !resuelvePorPaso;
        if (escritaContraElAcorde) {
          altura = escritaContraElAcorde[indice].pitch;
        } else if ((rozaAlAcorde && (paso % 8 === 0 || duracion >= 4)) || largaFueraDelAcorde || fuerteSinResolver) {
          const cuadrada = notaDelAcordeMasCercana(altura, acorde);
          if (cuadrada !== altura) contadores.cuadradasAlAcorde += 1;
          altura = cuadrada;
        }
        altura = sinRozarElRiffDeLaBanda(altura, paso, duracion, compasInicial + compasDelClip, raiz, escala);
        // Dinámica de frase (ver fuerzaDeLaVoz): el arco del período, la altura, el compás y la sección.
        const ultima = indice === frase.length - 1;
        const velocidad = window.VOZ_CON_DINAMICA === false
          ? (paso === 0 ? 96 : (ultima ? 80 : 88))
          : fuerzaDeLaVoz({ posicion, esBlues, esEstribillo: ES_ESTRIBILLO.test(seccion.nombre), paso, altura, mediana: centroDelTema.mediana,
            cumbre: centroDelTema.cumbre, ultima, semilla: compasInicial + compasDelClip + indice });
        const nueva = typeof window.createMidiNote === 'function'
          ? window.createMidiNote(altura, desde + paso, duracion, velocidad)
          : { pitch: altura, startStep: desde + paso, durationSteps: duracion, velocity: velocidad, selected: false };
        nueva.__vozQueCanta = true;
        // EL GIRO DE LA ÚLTIMA VUELTA (ver esElUltimoEstribillo): la nota larga —salvo la cadencia del período— se
        // adorna —nota, vecina de arriba en la escala, nota—, en su segunda mitad, como hace un cantante. Las alturas
        // del tema no cambian (se reconoce igual); cambian el ritmo y el contorno. La cadencia (compás 8) se deja quieta.
        // Knob: window.VOZ_ADORNA_LA_ULTIMA_VUELTA = false.
        const giro = adorna && !(ultima && posicion === COMPASES_DEL_PERIODO - 1)
          ? giroDeLaUltimaVuelta({ nueva, nota, altura, duracion, inicio: desde + paso, velocidad, escala, intervalos, octava, techo })
          : null;
        if (giro) { cantadas.push(...giro); contadores.adornos += 1; continue; }
        cantadas.push(nueva);
      }
      if (respuesta.length) { conservadas.push(...respuesta); contadores.respuestas += 1; }
      compasesCantados += 1;
    }
    if (!compasesCantados) return;
    midiClip.notes = conservadas.concat(cantadas).sort((a, b) => Number(a.startStep) - Number(b.startStep));
    delete midiClip.__intentionalRest;
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora: el motor no toca el reloj (check:motorpuro)
    contadores.clips += 1;
    contadores.compasesCantados += compasesCantados;
    contadores.notas += cantadas.length;
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { vozQueCanta: true });
  }

  function stats() { return Object.assign({ activo: window.VOZ_QUE_CANTA !== false, generos: Object.keys(VOZ_POR_GENERO).concat(Object.keys(VOZ_EN_EL_CLIMAX)) }, contadores); }

  /** ¿Va a cantar la voz en `pista` en el compás `compas` de `genero`? Las mismas puertas que `aplicar`, por compás: lo
   *  pregunta song-theme antes de citar el tema donde esta pasada lo reescribiría (2026-10-27). */
  function cantaEnCompas(genero, compas, pista) {
    const clave = String(genero || '').toLowerCase();
    if (window.VOZ_QUE_CANTA === false || vozApagadaPorKnob(clave)) return false;
    const pistaDeLaVoz = VOZ_POR_GENERO[clave] || VOZ_EN_EL_CLIMAX[clave];
    if (!pistaDeLaVoz || String(pista || '').toLowerCase() !== pistaDeLaVoz) return false;
    const seccion = seccionDelCompas(clave, Math.round(Number(compas) || 0));
    if (!seccion) return false;
    const enElClimax = Object.prototype.hasOwnProperty.call(VOZ_EN_EL_CLIMAX, clave) && ES_ESTRIBILLO.test(seccion.nombre);
    return Boolean(enElClimax || cantaEnSeccion(clave, seccion.nombre));
  }

  window.VozQueCanta = { aplicar, cantaEnSeccion, cantaEnCompas, stats };
})();
