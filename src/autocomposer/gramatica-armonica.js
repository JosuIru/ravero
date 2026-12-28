/**
 * GRAMÁTICA ARMÓNICA — muchas progresiones sin salirse del idioma (2026-10-04).
 * ============================================================================
 * El usuario: "a la larga, ¿va a sonar repetitivo?… cuatro progresiones me parecen pocas". Medido con la
 * huella armónica (`npm run variedad`, columna de progresión: ventanas de 8 compases de grados, 20
 * canciones por género): en celta el 100 % de las parejas de canciones compartían una progresión
 * idéntica, en house el 56 % (la misma en 14 de 20). Escribir veinte progresiones a mano por género
 * sería inventar; lo que hace un músico es partir de las del idioma y TRANSFORMARLAS con las reglas
 * de ese idioma. Esto es eso: reglas escritas, no azar — el azar solo elige cuáles se aplican, por
 * (género, nº de canción), así que el enlace de canción reproduce también la armonía.
 *
 * DOS CAMINOS, los dos por donde de verdad suena la armonía (no `receta.progression`, que en los
 * géneros que no son de banda casi nunca llega a sonar):
 *   · variarGrados: el del plan de frases (phrase-plan.js, buildProgression) — grados diatónicos
 *     0-6 con su calidad. House: rotar, sustituir por el relativo, préstamo del cuarto grado, un
 *     acorde cada dos compases, segunda mitad con otro final.
 *   · progresionModal: el de la tabla modal del folk (refresh-managed-clip-midi.js, modalProg) —
 *     un REPERTORIO de períodos de ocho escritos en GRADOS DEL MODO y traducidos con los intervalos
 *     de la escala viva: el mismo patrón es mixolidio, dórico o eólico sin plegarse a la tónica
 *     cuando el modo no tiene ese grado. Celta: parte A y parte B, cada canción las suyas. Flamenco, en
 *     semitonos (la andaluza no sigue al modo de la melodía).
 *   Minimal (plan de frases): el pedal se queda; cambia qué acorde respira, dónde y cada cuánto.
 *   · variarSemitonos: el de banda (band-composer.js, progresionDeSeccion) — semitonos desde la
 *     tónica. Funk: el vamp se queda; cambia el acorde con el que alterna, dónde cae y el remate.
 *
 * Solo los géneros de las tablas de abajo; el resto, intacto. Knob: window.GRAMATICA_ARMONICA =
 * false (o window.GramaticaArmonica.ajustes.activa = false).
 * Namespace único: window.GramaticaArmonica = { variarGrados, variarSemitonos, progresionModal, ajustes }.
 */
(function () {
  'use strict';

  const ajustes = { activa: true };

  function activa() {
    return ajustes.activa !== false && window.GRAMATICA_ARMONICA !== false;
  }

  // Un solo dueño de las semillas (src/core/semillas.js, contrato en `npm run check:contratos`).
  function azarDe(...partes) {
    if (window.Semillas) return window.Semillas.azar(...partes);
    let semilla = 2166136261;
    for (const caracter of partes.join('|')) semilla = Math.imul(semilla ^ caracter.charCodeAt(0), 16777619) >>> 0;
    return () => { semilla = (Math.imul(semilla ^ (semilla >>> 15), 2246822519) + 0x6D2B79F5) >>> 0; return semilla / 4294967296; };
  }


  // ── CAMINO DEL PLAN DE FRASES ─────────────────────────────────────────────────────────────────
  // Grados diatónicos (0 = tónica … 6 = séptimo) con calidad 'maj' | 'min', como los devuelve
  // parseRomanProgression. El relativo de cada grado: el acorde que comparte dos notas con él.
  const RELATIVO = { 0: 5, 5: 0, 3: 1, 1: 3, 4: 2, 2: 4 };

  const CALIDAD_CONTRARIA = { maj: 'min', min: 'maj' };

  const TRANSFORMACIONES = {
    // Empezar el mismo bucle desde otro acorde: I-V-vi-IV → vi-IV-I-V. Es la misma familia
    // armónica, otra canción: así se reutilizan las progresiones de manual en el pop y el house.
    rotar(grados, azar) {
      const giro = 1 + Math.floor(azar() * (grados.length - 1));
      return grados.slice(giro).concat(grados.slice(0, giro));
    },
    // Un acorde (nunca el primero: la tónica de arranque ancla la canción) por su relativo:
    // I→vi, IV→ii, V→iii. El color del deep: misma función, otra sombra.
    relativo(grados, azar) {
      const candidatos = grados.map((acorde, indice) => indice).filter((indice) => indice > 0 && RELATIVO[grados[indice].degree] !== undefined);
      if (!candidatos.length) return grados;
      const indice = candidatos[Math.floor(azar() * candidatos.length)];
      return grados.map((acorde, cual) => (cual === indice
        ? { ...acorde, degree: RELATIVO[acorde.degree], quality: CALIDAD_CONTRARIA[acorde.quality] || acorde.quality }
        : acorde));
    },
    // Préstamo del cuarto grado: iv menor en mayor (el suspiro del soulful), IV mayor en menor
    // (la subida dórica del deep). Solo la calidad; la raíz no se mueve.
    prestamo(grados) {
      if (!grados.some((acorde) => acorde.degree === 3)) return grados;
      return grados.map((acorde) => (acorde.degree === 3 ? { ...acorde, quality: CALIDAD_CONTRARIA[acorde.quality] || acorde.quality } : acorde));
    },
    // Sobre el pedal, QUÉ acorde respira (minimal): el séptimo, el sexto, el cuarto o el quinto. Las
    // posiciones que no son tónica cambian todas al mismo; un pedal puro (i-i-i-i) respira al final.
    respiro(grados, azar) {
      const RESPIROS = [[6, 'maj'], [5, 'maj'], [3, 'min'], [4, 'min']];
      const [grado, calidad] = RESPIROS[Math.floor(azar() * RESPIROS.length)];
      const hayRespiro = grados.some((acorde) => acorde.degree !== 0);
      return grados.map((acorde, indice) => ((hayRespiro ? acorde.degree !== 0 : indice === grados.length - 1)
        ? { degree: grado, quality: calidad } : acorde));
    },
    // PEDAL VIVO (2026-10-05, usuario: "¿no podríamos hacer las variaciones dinámicas dentro de unos rangos?").
    // En vez de elegir entre las tres variantes del pedal del pool (i-i-i-i, i-i-i-bVII, i-i-bVII-i), se
    // GENERA dentro de márgenes del idioma: período de 4 u 8, uno o dos respiros elegidos entre bVII, bVI,
    // iv, v y bIII, y dónde caen. La tónica manda siempre (≥ la mitad de los compases y el primero).
    pedalVivo(grados, azar) {
      const RESPIROS = [[6, 'maj'], [5, 'maj'], [3, 'min'], [4, 'min'], [2, 'maj']];
      const largo = azar() < 0.5 ? 4 : 8;
      const periodo = Array.from({ length: largo }, () => ({ degree: 0, quality: 'min' }));
      const cuantos = largo === 8 && azar() < 0.85 ? 2 : 1;
      // Dónde respira: al final de cada mitad, o a mitad de frase (el respiro que vuelve antes del cierre).
      const POSICIONES = largo === 4 ? [[3], [2], [1, 3]] : [[3, 7], [5, 7], [2, 6], [1, 5]];
      const posiciones = POSICIONES[Math.floor(azar() * POSICIONES.length)].slice(0, Math.max(1, cuantos));
      let anterior = -1;
      for (const posicion of posiciones) {
        let eleccion = Math.floor(azar() * RESPIROS.length);
        if (eleccion === anterior) eleccion = (eleccion + 1) % RESPIROS.length;   // dos respiros, dos acordes
        anterior = eleccion;
        const [grado, calidad] = RESPIROS[eleccion];
        periodo[posicion] = { degree: grado, quality: calidad };
      }
      return periodo;
    },
    // TECHNO OSCURO (2026-10-08): pedalOscuro y sinLuz viven en gramatica-oscura.js (este archivo pasaba su
    // tope de tamaño). Sin ese archivo, la base sigue igual.
    pedalOscuro(grados, azar) { return window.GramaticaOscura ? window.GramaticaOscura.pedalOscuro(grados, azar) : grados; },
    sinLuz(grados) { return window.GramaticaOscura ? window.GramaticaOscura.sinLuz(grados) : grados; },
    // Ritmo armónico a la mitad: cada acorde dura dos compases. El house que respira.
    lento(grados) {
      return grados.flatMap((acorde) => [acorde, acorde]);
    },
    // Período de ocho con la segunda mitad que cambia su último acorde por el relativo: A · A'.
    segundaMitad(grados) {
      if (grados.length > 4) return grados;
      const ultimo = grados[grados.length - 1];
      const sustituto = RELATIVO[ultimo.degree];
      if (sustituto === undefined) return grados;
      const variada = grados.slice(0, -1).concat([{ ...ultimo, degree: sustituto, quality: CALIDAD_CONTRARIA[ultimo.quality] || ultimo.quality }]);
      return grados.concat(variada);
    },
  };

  // Qué reglas usa cada idioma y con qué frecuencia (probabilidad por canción). El orden importa:
  // primero lo que cambia los acordes, después lo que cambia su duración.
  const REGLAS_POR_GENERO = {
    house: [['rotar', 0.5], ['relativo', 0.45], ['prestamo', 0.25], ['segundaMitad', 0.4], ['lento', 0.3]],
    // MINIMAL: el pedal ES el idioma y se queda; lo que cambia es qué acorde respira, dónde y cada cuánto.
    // 'lento' baja de 0,4 a 0,15 con el pedal vivo: doblaba un período de 8 con un respiro en 16 compases con
    // catorce de tónica pura, y esas ventanas son idénticas en todas las canciones (medido: 50 % compartido).
    minimal: [['pedalVivo', 0.7], ['respiro', 0.5], ['rotar', 0.35], ['segundaMitad', 0.3], ['lento', 0.15]],
    // TECHNO (2026-10-05): sus siete progresiones transformadas por canción Y sección, como house; sin el
    // préstamo mayor/menor, que le cambia el color oscuro al género.
    techno: [['rotar', 0.45], ['relativo', 0.3], ['segundaMitad', 0.35], ['lento', 0.25]],
    // ASIANDUB (2026-10-22): la base es la de la cara (phrase-plan, ASIANDUB_PROGRESION_DE_LA_CARA). Dub: el vamp se
    // queda; cambia desde dónde arranca, qué acorde respira y cada cuánto. Sin relativo ni préstamo: el modo es del raga.
    asiandub: [['rotar', 0.35], ['respiro', 0.35], ['segundaMitad', 0.4], ['lento', 0.35]],
  };
  // TECHNO OSCURO (2026-10-08). PENDIENTE OÍR. Sin rotar ni relativo: rotar movía la tónica del primer
  // compás y el relativo cambia mayor por menor, que es justo lo que abría. `sinLuz` siempre, al final.
  // Knob: window.TECHNO_OSCURO = false (techno vuelve a sus reglas de arriba; hardtechno e industrial, a nada).
  const REGLAS_OSCURAS = {
    techno: [['pedalOscuro', 0.8], ['segundaMitad', 0.3], ['lento', 0.15], ['sinLuz', 1]],
    hardtechno: [['pedalOscuro', 0.85], ['lento', 0.2], ['sinLuz', 1]],
    industrial: [['pedalOscuro', 0.85], ['lento', 0.2], ['sinLuz', 1]],
  };

  /**
   * La progresión de esta canción: `base` transformada con las reglas del género. Devuelve null si
   * el género no tiene gramática (el llamador sigue con su base). Determinista por (género, canción).
   */
  function variarGrados(base, { genero, cancion, seccion } = {}) {
    const claveDelGenero = String(genero || '').toLowerCase();
    const reglas = (window.TECHNO_OSCURO !== false && REGLAS_OSCURAS[claveDelGenero]) || REGLAS_POR_GENERO[claveDelGenero]
      || (window.GramaticaPorIdioma ? window.GramaticaPorIdioma.reglasDeGrados(claveDelGenero) : null);   // trance, hiphop (gramatica-por-idioma.js)
    if (!activa() || (claveDelGenero === 'asiandub' && window.ASIANDUB_PROGRESION_DE_LA_CARA === false) || !reglas || !Array.isArray(base) || base.length < 2) return null;
    // La sección entra en la semilla (2026-10-05): build, pico y break sorteaban LAS MISMAS reglas que el
    // groove. 'verse' conserva la semilla de antes, así el cuerpo de cada canción no cambia de armonía.
    const seccionDeLaSemilla = (seccion && seccion !== 'verse') ? seccion : '';
    const azar = seccionDeLaSemilla ? azarDe(genero, cancion, seccionDeLaSemilla, 'gramatica-armonica') : azarDe(genero, cancion, 'gramatica-armonica');
    let grados = base.map((acorde) => ({ degree: Number(acorde.degree) || 0, quality: String(acorde.quality || 'min') }));
    // UN VAMP SIGUE SIENDO UN VAMP (2026-10-30, house classic con houseVamp I-IV-I-IV: tras la gramática salían 4-5
    // raíces cada 8 compases). Dos acordes que van y vienen son el idioma, no una progresión corta por completar: el
    // relativo, el préstamo o la segunda mitad le meten un tercer acorde y ya es otra cosa. Se puede empezar por el
    // otro acorde o darle dos compases a cada uno.
    const esUnVamp = new Set(grados.map((acorde) => acorde.degree)).size <= 2;
    const TRANSFORMACIONES_DEL_VAMP = new Set(['rotar', 'lento']);
    for (const [nombre, probabilidad] of reglas) {
      if (esUnVamp && !TRANSFORMACIONES_DEL_VAMP.has(nombre)) continue;
      const transformar = TRANSFORMACIONES[nombre] || (window.GramaticaPorIdioma && window.GramaticaPorIdioma.transformacionDeGrados(nombre));
      if (transformar && azar() < probabilidad) grados = transformar(grados, azar);
    }
    return grados;
  }

  // ── CAMINO DE BANDA ───────────────────────────────────────────────────────────────────────────
  // band-composer.js (progresionDeSeccion) elige por canción y sección una progresión en SEMITONOS
  // desde la tónica, de un pool de dos a cuatro. Aquí se transforma esa elección con las reglas del
  // género; el orden de las reglas es el de aplicación.
  // El acorde de paso de `pasoAlCierre` y `pasoAMedias`: en la segunda mitad del compás `indice` suena el acorde que empuja
  // al siguiente: su dominante o, si el compás ya es esa dominante, su subdominante. Solo acordes que la vuelta ya usa o
  // los tres pilares del tono (I, IV, V): la raíz está en la escala y la tríada la saca de ella quien lo toca.
  function conAcordeDePaso(semitonos, indice) {
    if (semitonos.length < 2) return semitonos;
    const clase = (valor) => ((valor % 12) + 12) % 12;
    const actual = clase(semitonos[indice]);
    const siguiente = clase(semitonos[(indice + 1) % semitonos.length]);
    const permitidos = new Set([...semitonos.map(clase), 0, 5, 7]);
    const paso = [(siguiente + 7) % 12, (siguiente + 5) % 12].find((candidato) => candidato !== actual && candidato !== siguiente && permitidos.has(candidato));
    if (paso === undefined) return semitonos;
    const conPaso = semitonos.slice();
    if (semitonos.calidades) conPaso.calidades = semitonos.calidades;
    conPaso.segundaMitad = { ...(semitonos.segundaMitad || {}), [indice]: paso };
    return conPaso;
  }

  const TRANSFORMACIONES_EN_SEMITONOS = {
    // FUNK: el vamp es el idioma (la tónica que manda y UN acorde con el que alterna). Lo que cambia
    // por canción es ESE acorde: IV, bVII, V o el II del i-IV dórico. El vamp de un acorde se respeta.
    vamp(semitonos, azar) {
      if (!semitonos.some((desplazamiento) => desplazamiento !== 0)) return semitonos;
      const ALTERNA = [5, 10, 7, 2];
      const elegido = ALTERNA[Math.floor(azar() * ALTERNA.length)];
      return semitonos.map((desplazamiento) => (desplazamiento === 0 ? 0 : elegido));
    },
    rotar(semitonos, azar) {
      const giro = 1 + Math.floor(azar() * (semitonos.length - 1));
      return semitonos.slice(giro).concat(semitonos.slice(0, giro));
    },
    // Período de ocho que remata la segunda vuelta con un giro (V o bVII) que empuja al «uno».
    remate(semitonos, azar) {
      if (semitonos.length > 4) return semitonos;
      const giro = azar() < 0.5 ? 7 : 10;
      return semitonos.concat(semitonos.slice(0, -1), [giro]);
    },
    // ── METAL (2026-10-06, `npm run variedad`: las 9 canciones compartían una progresión de 8 compases;
    // la tabla de band-composer tiene 2-3 por sección). Power chords sobre i, bII, bIII, iv, v, bVI, bVII
    // y el tritono: las reglas cambian CUÁLES suenan sin salir de ese vocabulario.
    // EÓLICO ÉPICO: iv→bVI, v→bVII o bIII→bVI, en todas sus apariciones (i-bVI-bVII-i, el heavy británico y el épico).
    eolio(semitonos, azar) {
      const CAMBIOS = [[5, 8], [7, 10], [3, 8]].filter(([desde]) => semitonos.includes(desde));
      if (!CAMBIOS.length) return semitonos;
      const [desde, hacia] = CAMBIOS[Math.floor(azar() * CAMBIOS.length)];
      return semitonos.map((desplazamiento) => (desplazamiento === desde ? hacia : desplazamiento));
    },
    // FRIGIO: el bII, el semitono que hace oscuro al metal (el thrash extremo y el de estadio). Entra en
    // lugar de un acorde que no sea la tónica, y solo si la progresión aún no lo tiene.
    frigio(semitonos, azar) {
      if (semitonos.includes(1)) return semitonos;
      const huecos = semitonos.map((desplazamiento, indice) => (desplazamiento !== 0 && indice > 0 ? indice : -1)).filter((indice) => indice >= 0);
      if (!huecos.length) return semitonos;
      const sitio = huecos[Math.floor(azar() * huecos.length)];
      return semitonos.map((desplazamiento, indice) => (indice === sitio ? 1 : desplazamiento));
    },
    // PEDAL: el riff vuelve a la cuerda al aire cada dos compases (i-x-i-y). Si dejaría todo en la tónica,
    // no se aplica: el pedal de la sección de solo ya existe en la tabla.
    pedal(semitonos) {
      const conPedal = semitonos.map((desplazamiento, indice) => (indice % 2 === 0 ? 0 : desplazamiento));
      return conPedal.some((desplazamiento) => desplazamiento !== 0) ? conPedal : semitonos;
    },
    // Período de ocho con el giro del metal antes del «uno»: v, bVII, el bII que cae por semitono o el tritono.
    remateMetal(semitonos, azar) {
      if (semitonos.length > 4) return semitonos;
      const GIROS = [7, 10, 1, 6];
      return semitonos.concat(semitonos.slice(0, -1), [GIROS[Math.floor(azar() * GIROS.length)]]);
    },
    // ── ROCK (2026-10-06, revisión de compositores: `npm run variedad` daba el 100 % de las parejas de
    // canciones de rock compartiendo una progresión de 8 compases; la tabla tiene 4-5 por sección y ninguna
    // regla las movía). El vocabulario del rock clásico es el mayor con los préstamos del mixolidio y del
    // eólico: bVII y bVI. Las reglas cambian cuáles suenan sin salir de ahí.
    // MIXOLIDIO: el V se toca bVII (I-bVII-IV: el rock sureño, el garage de los 60, el rock británico de los 60).
    mixolidio(semitonos) {
      return semitonos.includes(7) ? semitonos.map((desplazamiento) => (desplazamiento === 7 ? 10 : desplazamiento)) : semitonos;
    },
    // PRÉSTAMO EÓLICO: el vi se toca bVI (I-bVI-bVII-I, el «Born to Run» y medio arena rock).
    prestamoEolio(semitonos) {
      return semitonos.includes(9) ? semitonos.map((desplazamiento) => (desplazamiento === 9 ? 8 : desplazamiento)) : semitonos;
    },
    // ── JAZZ (misma medida: el 67 % de las parejas compartían progresión). El jazz no inventa acordes: los
    // SUSTITUYE. Estas tres son las del manual de cualquier pianista, y la calidad que piden (el dominante)
    // se cuelga en `calidades` para que el bajo, el comping y el solista la oigan (calidadForzadaDeAcorde).
    // TRITONO: el V7 que resuelve en el I se toca bII7 (el bajo baja por semitono: Db7 → C).
    tritono(semitonos, azar, calidades) {
      const resuelven = semitonos.map((desplazamiento, indice) => (desplazamiento === 7 && semitonos[(indice + 1) % semitonos.length] === 0 ? indice : -1))
        .filter((indice) => indice >= 0);
      if (!resuelven.length) return semitonos;
      calidades[1] = 'dom7';
      return semitonos.map((desplazamiento, indice) => (resuelven.includes(indice) ? 1 : desplazamiento));
    },
    // DOMINANTE SECUNDARIA: un acorde que no es la tónica se sustituye por el V7 del acorde que le sigue
    // (I-vi-ii-V → I-VI7-ii-V: el VI7 que tira hacia el ii).
    dominanteSecundaria(semitonos, azar, calidades) {
      const sitios = semitonos.map((desplazamiento, indice) => {
        const destino = semitonos[(indice + 1) % semitonos.length];
        return (indice > 0 && desplazamiento !== 0 && destino !== 0 && desplazamiento !== (destino + 7) % 12) ? indice : -1;
      }).filter((indice) => indice >= 0);
      if (!sitios.length) return semitonos;
      const sitio = sitios[Math.floor(azar() * sitios.length)];
      const dominante = (semitonos[(sitio + 1) % semitonos.length] + 7) % 12;
      calidades[dominante] = 'dom7';
      return semitonos.map((desplazamiento, indice) => (indice === sitio ? dominante : desplazamiento));
    },
    // SUSTITUTO DE TÓNICA: un I que no abre la frase se toca iii (comparten dos notas: Em7 por Cmaj7).
    sustitutoDeTonica(semitonos) {
      return semitonos.map((desplazamiento, indice) => (indice > 0 && desplazamiento === 0 ? 4 : desplazamiento));
    },
    // DOMINANTE DE PASO (2026-10-07, "dos acordes por compás" del plan de compositores): en la SEGUNDA MITAD
    // de algunos compases suena el V7 del acorde que viene (I | vi → I·III7 | vi). Es el ritmo armónico de
    // medio compás del jazz: la armonía empuja hacia el siguiente acorde en vez de esperar al uno. Se guarda
    // aparte (`segundaMitad`, índice → semitonos) porque los consumidores leen la raíz por compás y solo los
    // que saben tocar dos acordes la miran (getBandSecondHalfOffsetForBar). No se marca dominante un grado
    // que la progresión ya usa como acorde: la calidad va por desplazamiento y cambiaría ese acorde.
    // Knob: window.JAZZ_MEDIO_COMPAS = false (la progresión sale idéntica).
    dominanteDePaso(semitonos, azar, calidades) {
      if (window.JAZZ_MEDIO_COMPAS === false) return semitonos;
      const segundaMitad = {};
      semitonos.forEach((actual, indice) => {
        const siguiente = semitonos[(indice + 1) % semitonos.length];
        const dominante = (siguiente + 7) % 12;
        const libre = !semitonos.includes(dominante) || calidades[dominante] === 'dom7';
        if (indice % 2 === 0 && siguiente !== actual && dominante !== actual && libre && azar() < 0.6) {
          segundaMitad[indice] = dominante;
          calidades[dominante] = 'dom7';
        }
      });
      if (!Object.keys(segundaMitad).length) return semitonos;
      const conMedioCompas = semitonos.slice();
      conMedioCompas.segundaMitad = segundaMitad;
      return conMedioCompas;
    },
    // ACORDE DE PASO AL CIERRE (2026-11-22, medido contra 878 canciones de pop: el 46 % de los compases reales lleva dos
    // acordes y Ravero, fuera de jazz, ninguno). En la segunda mitad del ÚLTIMO compás de la vuelta suena el acorde que
    // empuja al primero: su dominante (IV·V | I) o, si el compás ya es esa dominante, su subdominante (V·IV | I). Solo
    // con acordes que la vuelta ya usa o los tres pilares del tono (I, IV, V): sin calidades nuevas, la tríada sale de
    // la escala. Van las ÚLTIMAS de la lista de reglas: las que vienen después rehacen el array y perderían `segundaMitad`.
    // La toca toda la banda con segunda-mitad-del-compas.js.
    pasoAlCierre(semitonos) { return conAcordeDePaso(semitonos, semitonos.length - 1); },
    // …y a MEDIA vuelta (el final de la primera semifrase), en vueltas de cuatro acordes o más: IV·V | vi.
    pasoAMedias(semitonos) { return semitonos.length >= 4 && semitonos.length % 2 === 0 ? conAcordeDePaso(semitonos, semitonos.length / 2 - 1) : semitonos; },
    // Período de ocho que vuelve al principio por un ii-V (el «turnaround» de los dos últimos compases).
    turnaround(semitonos) {
      if (semitonos.length > 4) return semitonos;
      return semitonos.concat(semitonos.slice(0, 2), [2, 7]);
    },
    // ── POP (2026-10-07, `npm run variedad`: el 73 % de las parejas de canciones compartía progresión; las
    // ocho de la tabla son casi todas rotaciones de I-V-vi-IV). El iv menor prestado NO va aquí: lo pone
    // prestamo-modal.js por canción, y dos dueños del mismo gesto se pisarían.
    // CANON: el I-V-vi-IV se alarga al bajo descendente de Pachelbel, I-V-vi-iii-IV-I-IV-V (el «Basket Case»,
    // el «Graceful», medio pop de los noventa). Solo sobre esa progresión: en otra rotación no es el canon.
    canon(semitonos) {
      return semitonos.join(',') === '0,7,9,5' ? [0, 7, 9, 4, 5, 0, 5, 7] : semitonos;
    },
    // ii POR IV: la subdominante se toca en su relativo menor (I-vi-IV-V → I-vi-ii-V, el doo-wop). Misma
    // función, sombra menor; las dos comparten dos notas. No toca un período ya alargado: el canon de ocho
    // con sus IV cambiados por ii deja de ser el canon.
    iiPorIV(semitonos) {
      return semitonos.length <= 4 && semitonos.includes(5) ? semitonos.map((desplazamiento) => (desplazamiento === 5 ? 2 : desplazamiento)) : semitonos;
    },
    // ── SOUL (misma medida: 42 %). El cierre de iglesia: período de ocho cuya segunda vuelta acaba IV-I, el
    // «amén» que el soul heredó del gospel, en vez del V-I de manual.
    rematePlagal(semitonos) {
      if (semitonos.length > 4) return semitonos;
      return semitonos.concat(semitonos.slice(0, 2), [5, 0]);
    },
    // ── REGGAE (2026-10-07). El vamp ES el idioma (i-bVII, i-iv, Am-G de medio roots). Lo que cambia por
    // canción es el acorde con el que alterna: bVII, iv o bVI. Solo en un vamp estricto (tónica en los
    // compases pares y UN mismo acorde en los impares): un I-IV-I-V del lovers no es un vamp y convertirlo
    // en i-bVII le cambiaría el modo a la canción.
    vampReggae(semitonos, azar) {
      const impares = semitonos.filter((desplazamiento, indice) => indice % 2 === 1);
      const esVamp = semitonos.every((desplazamiento, indice) => indice % 2 === 1 || desplazamiento === 0)
        && impares.length && impares.every((desplazamiento) => desplazamiento === impares[0] && desplazamiento !== 0);
      if (!esVamp) return semitonos;
      const ALTERNA = [10, 5, 8].filter((desplazamiento) => desplazamiento !== impares[0]);
      const elegido = ALTERNA[Math.floor(azar() * ALTERNA.length)];
      return semitonos.map((desplazamiento) => (desplazamiento === 0 ? 0 : elegido));
    },
    // Ritmo armónico a la mitad: cada acorde dura dos compases. El roots y el dub respiran así.
    lento(semitonos) {
      if (semitonos.length > 4) return semitonos;
      return semitonos.flatMap((desplazamiento) => [desplazamiento, desplazamiento]);   // las calidades viajan aparte (variarSemitonos)
    },
    // Período de ocho que remata con el giro de SU modo: bVII si la progresión es menor (lleva bVI o
    // bVII), V si es mayor. Un V mayor en un roots menor sonaría a otra música.
    remateModal(semitonos) {
      // Un vamp de UN acorde no remata: su modo no se sabe y el giro lo decidiría por la canción.
      if (semitonos.length > 4 || semitonos.every((desplazamiento) => desplazamiento === semitonos[0])) return semitonos;
      const giro = semitonos.some((desplazamiento) => desplazamiento === 8 || desplazamiento === 10) ? 10 : 7;
      return semitonos.concat(semitonos.slice(0, -1), [giro]);
    },
    // ── COUNTRY (2026-10-07). «I-IV-V y nada más» (la tabla): su único color armónico de manual es el II7,
    // la dominante de la dominante (el country clásico de dos acordes y medio). Un acorde que precede al V, y que no es
    // la tónica de arranque, se toca II7; la calidad viaja en `calidades` como las del jazz.
    quintaDeLaQuinta(semitonos, azar, calidades) {
      const sitios = semitonos.map((desplazamiento, indice) => (indice > 0 && desplazamiento !== 7 && desplazamiento !== 2
        && semitonos[(indice + 1) % semitonos.length] === 7 ? indice : -1)).filter((indice) => indice >= 0);
      if (!sitios.length) return semitonos;
      const sitio = sitios[Math.floor(azar() * sitios.length)];
      calidades[2] = 'dom7';
      return semitonos.map((desplazamiento, indice) => (indice === sitio ? 2 : desplazamiento));
    },
    // El vi como único color (lo dice la tabla de country: «el giro de la copla»): un I que no abre la
    // frase, y que no es el último (el country cierra en casa), se toca vi.
    copla(semitonos, azar) {
      const sitios = semitonos.map((desplazamiento, indice) => (indice > 0 && indice < semitonos.length - 1 && desplazamiento === 0 ? indice : -1))
        .filter((indice) => indice >= 0);
      if (!sitios.length) return semitonos;
      const sitio = sitios[Math.floor(azar() * sitios.length)];
      return semitonos.map((desplazamiento, indice) => (indice === sitio ? 9 : desplazamiento));
    },
  };
  // funk: [['vamp', 0.7], ['rotar', 0.35], ['remate', 0.4]] — escrito y SIN MEDIR (2026-10-04): entra
  // cuando `npm run variedad` y los lectores con control lo den por bueno.
  const REGLAS_DE_BANDA_POR_GENERO = {
    // METAL (2026-10-06): medido con `npm run variedad` y los lectores con control (ver el commit).
    metal: [['eolio', 0.45], ['frigio', 0.3], ['pedal', 0.25], ['rotar', 0.3], ['remateMetal', 0.4]],
  };
  // ROCK Y JAZZ (2026-10-06, tanda B del plan de compositores). PENDIENTE OÍR.
  // Knob: window.GRAMATICA_ROCK_JAZZ = false (rock y jazz vuelven a su tabla sin transformar).
  // Se consulta al LLAMAR (variarSemitonos), no al cargar: los knobs por URL y los del arnés llegan
  // después de que este archivo se ejecute.
  const REGLAS_ROCK_JAZZ = {
    rock: [['mixolidio', 0.3], ['prestamoEolio', 0.25], ['rotar', 0.3], ['remate', 0.4], ['pasoAlCierre', 0.4]],
    jazz: [['sustitutoDeTonica', 0.2], ['dominanteSecundaria', 0.45], ['tritono', 0.35], ['turnaround', 0.45], ['dominanteDePaso', 0.7]],
  };
  // POP Y SOUL (2026-10-07, tras oír «rock y jazz van geniales»). PENDIENTE OÍR.
  // Pop toma los préstamos del rock en dosis menores (el bVII y el bVI son color, no idioma); el soul se
  // queda en mayor y empuja con dominantes secundarias. Knob: window.GRAMATICA_POP_SOUL = false.
  const REGLAS_POP_SOUL = {
    pop: [['iiPorIV', 0.25], ['mixolidio', 0.15], ['prestamoEolio', 0.15], ['rotar', 0.4], ['canon', 0.4], ['remate', 0.35], ['pasoAlCierre', 0.75], ['pasoAMedias', 0.5]],   // los pasos (11-22): siempre los últimos
    soul: [['dominanteSecundaria', 0.4], ['rotar', 0.3], ['rematePlagal', 0.35], ['turnaround', 0.3], ['pasoAlCierre', 0.65], ['pasoAMedias', 0.4]],
  };
  // REGGAE, SKA Y COUNTRY (2026-10-07). PENDIENTE OÍR. Knob: window.GRAMATICA_JAMAICA_COUNTRY = false.
  // Reggae: el vamp se queda, cambia con quién alterna, y el roots respira a dos compases por acorde.
  // Ska: viene del jazz y del R&B (el ska jamaicano de los 60 tocaba estándares): admite el ii por IV y el turnaround
  // ii-V, sin las sustituciones de tritono, que ya no son ska. Country: el II7 y nada de préstamos.
  const REGLAS_JAMAICA_COUNTRY = {
    reggae: [['vampReggae', 0.6], ['rotar', 0.25], ['lento', 0.3], ['remateModal', 0.35]],
    ska: [['iiPorIV', 0.25], ['rotar', 0.35], ['turnaround', 0.3], ['remateModal', 0.35], ['pasoAlCierre', 0.5]],
    country: [['copla', 0.3], ['quintaDeLaQuinta', 0.5], ['lento', 0.35], ['remateModal', 0.45], ['pasoAlCierre', 0.6]],   // sin rotar: arranca en casa; remate modal: V, nunca bVII
  };

  /**
   * La progresión de banda de esta canción y sección, transformada. Devuelve null si el género no
   * tiene reglas. Conserva `calidades` (las dominantes secundarias que band-composer cuelga del array).
   */
  function variarSemitonos(progresion, { genero, cancion, seccion } = {}) {
    const claveDeGenero = String(genero || '').toLowerCase();
    const reglas = REGLAS_DE_BANDA_POR_GENERO[claveDeGenero]
      || (window.GRAMATICA_ROCK_JAZZ !== false ? REGLAS_ROCK_JAZZ[claveDeGenero] : null)
      || (window.GRAMATICA_POP_SOUL !== false ? REGLAS_POP_SOUL[claveDeGenero] : null)
      || (window.GRAMATICA_JAMAICA_COUNTRY !== false ? REGLAS_JAMAICA_COUNTRY[claveDeGenero] : null)
      || (window.GramaticaPorIdioma ? window.GramaticaPorIdioma.reglasDeSemitonos(claveDeGenero) : null);   // salsa, gospel, rnb
    if (!activa() || !reglas || !Array.isArray(progresion) || progresion.length < 2) return null;
    const azar = azarDe(genero, cancion, seccion, 'gramatica-de-banda');
    let semitonos = progresion.map((desplazamiento) => Number(desplazamiento) || 0);
    // Las sustituciones del jazz añaden calidades (el bII7, el VI7): se escriben sobre una copia.
    const calidades = { ...(progresion.calidades || {}) };
    for (const [nombre, probabilidad] of reglas) {
      const transformar = TRANSFORMACIONES_EN_SEMITONOS[nombre] || (window.GramaticaPorIdioma && window.GramaticaPorIdioma.transformacionDeSemitonos(nombre));
      if (transformar && azar() < probabilidad) semitonos = transformar(semitonos, azar, calidades);
    }
    if (Object.keys(calidades).length) semitonos.calidades = calidades;
    return semitonos;   // conserva `segundaMitad` si la última regla la puso
  }

  // ── CAMINO MODAL DEL FOLK ─────────────────────────────────────────────────────────────────────
  // Períodos de ocho en grados del modo (0 = tónica, 6 = séptimo). Todos cierran en la tónica: el
  // lector `cadencia` midió en octubre que la doble tónica de cuatro no cerraba nunca en I.
  // CELTA (Irlanda y Escocia, el acompañamiento de bouzouki y guitarra de las sesiones):
  //   A — doble tónica (I-I-bVII-bVII), vaivén I-IV de las tonadas mixolidias, i-bVII-bVI-bVII de
  //       las eólicas, I-bVII-IV-I, i-bIII-bVII-i dórico, y la tónica sostenida que solo se mueve
  //       al final de la frase.
  //   B — la vuelta alta: IV-I-bVII-I, bVII-bVII-I-I, bIII-bIII-bVII-bVII, IV-IV-I-I, bVI-bVII-I-I.
  const REPERTORIO_MODAL = {
    celtic: {
      A: [
        [0, 0, 6, 6, 0, 0, 6, 0],
        [0, 0, 3, 3, 0, 0, 3, 0],
        [0, 6, 5, 6, 0, 6, 0, 0],
        [0, 6, 3, 0, 0, 6, 3, 0],
        [0, 2, 6, 0, 0, 2, 6, 0],
        [0, 0, 0, 3, 0, 0, 6, 0],
      ],
      B: [
        [3, 0, 6, 0, 3, 0, 6, 0],
        [6, 6, 0, 0, 6, 6, 3, 0],
        [2, 2, 6, 6, 0, 0, 6, 0],
        [3, 3, 0, 0, 3, 3, 6, 0],
        [5, 6, 0, 0, 5, 6, 0, 0],
      ],
    },
  };
  REPERTORIO_MODAL.celta = REPERTORIO_MODAL.celtic;
  // BALCANES (2026-12-27: las doce canciones medidas de balkan y balkan beats tocaban la MISMA i-i-V-i y la misma parte B).
  // Cocek y horo giran sobre la tónica y cierran en la dominante; en hijaz el vecino es el bII o el bvii; en menor, el iv y
  // la caída bVI-V. En semitonos, y solo valen los patrones cuyas raíces están en la escala viva (hijaz, húngara y menor
  // armónica no comparten grados). El de siempre sigue en la bolsa.
  REPERTORIO_MODAL.balkan = {
    enSemitonos: true, soloDelModo: true,
    A: [
      [0, 0, 7, 0], [0, 0, 5, 0, 0, 0, 7, 0], [0, 0, 5, 5, 7, 7, 0, 0], [0, 0, 1, 1, 0, 0, 1, 0], [0, 1, 0, 1, 5, 5, 1, 0],
      [0, 0, 8, 7, 0, 0, 7, 0], [0, 0, 0, 0, 7, 7, 0, 0], [0, 8, 7, 0, 0, 8, 7, 0], [0, 0, 3, 3, 7, 7, 0, 0], [0, 0, 3, 0, 0, 0, 7, 0],
      [0, 5, 7, 0, 0, 5, 7, 0], [0, 0, 1, 0, 0, 5, 1, 0], [0, 7, 0, 7, 8, 8, 7, 0], [0, 0, 5, 0, 1, 1, 0, 0],
    ],
    B: [
      [5, 5, 0, 0, 5, 5, 7, 0], [8, 8, 7, 7, 0, 0, 7, 0], [1, 1, 0, 0, 5, 5, 1, 0], [5, 5, 7, 7, 0, 0, 7, 0], [8, 8, 0, 0, 8, 8, 7, 0],
      [3, 3, 0, 0, 8, 8, 7, 0], [5, 0, 5, 0, 7, 7, 0, 0], [3, 3, 7, 7, 3, 3, 7, 0], [7, 7, 0, 0, 7, 7, 8, 7], [5, 5, 1, 1, 0, 0, 1, 0],
    ],
  };
  REPERTORIO_MODAL.balkanbeats = REPERTORIO_MODAL.balkan;
  // FLAMENCO (palos frigios: soleá, bulería, tangos, fandango, siguiriya…): la cadencia andaluza
  // (iv-bIII-bII-I) está en TODOS los períodos —es el idioma—; lo que cambia es lo que la rodea: a un
  // acorde por compás o por dos, el vaivén I-bII de las llamadas, la entrada por bVI, el remate bII-I.
  // La parte B es el CAMBIO de la copla al relativo mayor (bIII) antes de volver a caer por la andaluza.
  // EN SEMITONOS desde la tónica frigia y no en grados del modo: con la melodía en frigio mayor el
  // tercer grado sube, y la andaluza dejaría de serlo (su bIII es siempre el mismo acorde mayor).
  REPERTORIO_MODAL.flamenco = {
    enSemitonos: true,
    A: [
      [5, 3, 1, 0, 5, 3, 1, 0],
      [5, 5, 3, 3, 1, 1, 0, 0],
      [0, 1, 0, 1, 5, 3, 1, 0],
      [8, 8, 3, 3, 1, 1, 0, 0],
      [0, 0, 1, 0, 5, 3, 1, 0],
      [5, 3, 1, 0, 1, 1, 0, 0],
    ],
    B: [
      [3, 8, 3, 8, 5, 3, 1, 0],
      [10, 10, 3, 3, 5, 3, 1, 0],
      [8, 10, 3, 3, 5, 3, 1, 0],
      [3, 10, 3, 10, 5, 5, 1, 0],
    ],
  };

  /**
   * La progresión modal de esta canción para la parte 'A' o 'B', en semitonos desde la tónica
   * (entre −6 y +6, como la tabla NON_BAND_MODAL_PROG). `intervalosDelModo` son los siete de la
   * escala viva; con otra cosa (una pentatónica) devuelve null y el llamador usa su tabla.
   * A y B rotan con el nº de canción a ritmos distintos: dos canciones seguidas nunca comparten A,
   * y la pareja A·B tarda len(A)×len(B) canciones en repetirse.
   */
  function progresionModal(genero, parte, cancion, intervalosDelModo) {
    const repertorio = REPERTORIO_MODAL[String(genero || '').toLowerCase()];
    let patrones = repertorio && repertorio[parte];
    if (patrones && repertorio.soloDelModo) {
      if (!Array.isArray(intervalosDelModo)) return null;
      const delModo = new Set(intervalosDelModo.map((semitono) => ((Number(semitono) % 12) + 12) % 12));
      patrones = patrones.filter((patron) => patron.every((semitono) => delModo.has(semitono)));
    }
    if (!activa() || !Array.isArray(patrones) || !patrones.length) return null;
    if (!repertorio.enSemitonos && (!Array.isArray(intervalosDelModo) || intervalosDelModo.length !== 7)) return null;
    const numero = Math.abs(Math.round(Number(cancion) || 0));
    const fase = Math.floor(azarDe(genero, parte, 'fase-modal')() * patrones.length);
    const vuelta = parte === 'B' ? Math.floor(numero / ((repertorio.A || []).length || 1)) : 0;
    const patron = patrones[(fase + numero + vuelta) % patrones.length];
    if (repertorio.enSemitonos) return patron.slice();
    return patron.map((grado) => {
      const semitonos = ((Number(intervalosDelModo[grado]) % 12) + 12) % 12;
      return semitonos > 6 ? semitonos - 12 : semitonos;
    });
  }

  window.GramaticaArmonica = { variarGrados, variarSemitonos, progresionModal, ajustes };
})();
