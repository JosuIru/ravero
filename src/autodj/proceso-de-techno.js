/**
 * PROCESO DE TECHNO — una idea que no se repite nunca igual y siempre es la misma.
 * ============================================================================
 * (2026-09-16, piloto "que te deje con la boca abierta": sorpresa sin romper el idioma).
 * El techno correcto que ya hacíamos es un bucle que no cambia: acorde con cola cada uno
 * o dos compases. Lo que separa un tema que hipnotiza de uno que aburre no es añadir
 * cosas: es que el MISMO material se desplace delante del oyente. Es la técnica del minimalismo
 * americano (fase), del techno de Detroit y del de Birmingham (polimetría), y es mucho más vieja: la ISORRITMIA
 * del siglo XIV — una TALEA (patrón rítmico) y un COLOR (secuencia de alturas) de
 * longitudes distintas que giran uno contra otro.
 *
 *   · TALEA: ciclo de 5, 6 o 7 semicorcheas contra el compás de 16. Los golpes caen cada
 *     vez en otro sitio respecto al bombo; el ciclo vuelve a cuadrar con el tiempo fuerte
 *     cada 5, 3 o 7 compases. Ese reencuentro es el "clic" que el cuerpo nota sin contarlo.
 *   · COLOR: 3 o 4 alturas del acorde que avanzan un paso por golpe. Como el número de
 *     golpes de la talea no divide al color, cada vuelta de la talea arranca en otra nota:
 *     la melodía es emergente, nadie la escribió entera.
 *
 * PROCESO ADITIVO por fase (la forma la hace el material, no el apilado de capas):
 *   intro  → un golpe por ciclo y una sola altura: el esqueleto.
 *   groove → la talea entera, color de dos alturas.
 *   build  → color entero y crescendo por fase; el hueco de la talea se rellena de fantasmas.
 *   peak   → todo, y en cada REENCUENTRO del ciclo con el tiempo fuerte, el golpe dobla a
 *            la octava: la sorpresa está prometida desde el primer compás y llega sola.
 *            Y la fase está calculada para que un reencuentro caiga en el PRIMER golpe del peak.
 *   break/outro → sustractivo: el proceso se desmonta en orden inverso. En el break, además,
 *            el color se muda a la sexta menor sobre el pedal (ver raizDeLaRevelacion).
 *   Y el ESPACIO se abre con la forma: cada altura del color tiene su sitio en el estéreo.
 *
 * Determinista por canción y por compás ABSOLUTO (fase continua cruzando fronteras de
 * clip: si cada clip reiniciara la talea, la polimetría se reiniciaría con él y no habría
 * fase que oír). La cara warehouse sigue muda: ahí el vacío es la decisión.
 *
 * FUERA DE TECHNO (2026-11-17, el usuario eligió «hipnosis por proceso fuera de techno»). Medido con el arnés: en
 * minimal, psytrance y goa la pista `instrument` era una melodía pequeña de ElectronicMelodyGenerator que repetía el
 * mismo ritmo 20-40 compases —un bucle que no gira, y además «canción» donde el idioma pide máquina—. Ahí entra el
 * mismo proceso, en la misma pista y sin capa nueva (GENEROS_CON_PROCESO): minimal con taleas de dos golpes y más
 * flojo (su idioma es el hueco); psytrance y goa con la franja de techno. Cada género sortea su talea aparte. En acid
 * el proceso va en los ACENTOS de la 303 (src/autocomposer/acid-sequence.js): ahí la línea es la identidad.
 *
 * Knobs: window.PROCESO_TECHNO = false devuelve el acorde con cola de siempre.
 *        window.PROCESO_TECHNO_TALEA = 5|6|7 fija el ciclo para oírlo.
 *        window.PROCESO_TECHNO_ELEGIR = false quita el juez (sorteo plano entre todas las candidatas).
 *        window.PROCESO_TECHNO_B2 = false deja el color sin la b2 (raíz, quinta y octavas, como antes del 09-21).
 * Traza: generador 'ProcesoTechno'. Diagnóstico: window.ProcesoDeTechno.decisionDeLaCancion().
 */
(function () {
  'use strict';

  const TALEAS = {
    // Patrones de golpes dentro de cada ciclo (posiciones en semicorcheas). Siempre con
    // golpe en 0 (el ancla que se oye girar) y con aire: nunca todos los pasos. Hay MÁS de los
    // que conviene: el juez (juzgarCandidata) descarta los que se salen de franja.
    5: [[0, 3], [0, 2], [0, 2, 3]],
    6: [[0, 3, 4], [0, 2, 5], [0, 4]],
    7: [[0, 3, 5], [0, 2, 4], [0, 4], [0, 2, 5]],
  };
  // CICLOS LARGOS PARA MINIMAL (2026-12-27): con la franja de su idioma solo cabían taleas de cinco y de seis, y el 94 % de
  // los compases de la voz llevaba un ritmo que ya sonaba en otra canción. De nueve a catorce caben más dibujos con los mismos
  // golpes por compás, y giran más despacio: el hueco sigue siendo el idioma.
  const TALEAS_LARGAS = {
    9: [[0, 4], [0, 5], [0, 2, 5], [0, 3, 7]],
    10: [[0, 3], [0, 6], [0, 3, 7], [0, 2, 7]],
    11: [[0, 4], [0, 3, 8], [0, 5, 7], [0, 2, 6]],
    12: [[0, 5], [0, 7, 10], [0, 3, 5], [0, 5, 7, 10]],
    14: [[0, 5, 9], [0, 3, 8], [0, 6, 10], [0, 4, 7, 11]],
  };
  const taleasDe = (genero) => (String(genero || '').toLowerCase() === 'minimal' ? { ...TALEAS, ...TALEAS_LARGAS } : TALEAS);

  // Los géneros que giran: la franja de golpes por compás que acepta el juez y la fuerza de sus golpes.
  const GENEROS_CON_PROCESO = {
    techno: { franja: [4.5, 8.5], fuerza: 1 },
    minimal: { franja: [3, 6.5], fuerza: 0.9 },
    psytrance: { franja: [4.5, 8.5], fuerza: 1 },
    goa: { franja: [4.5, 8.5], fuerza: 1 },
  };
  function configuracionDe(genero) {
    return GENEROS_CON_PROCESO[String(genero || 'techno').toLowerCase()] || null;
  }
  function tieneProceso(genero) {
    return window.PROCESO_TECHNO !== false && Boolean(configuracionDe(genero));
  }

  function hashEntero(primero, segundo) {
    let mezclado = ((Math.abs(Math.round(primero)) + 1) * 2654435761 + (Math.abs(Math.round(segundo)) + 3) * 40503) >>> 0;
    mezclado ^= mezclado >>> 13;
    mezclado = (mezclado * 1274126177) >>> 0;
    mezclado ^= mezclado >>> 16;
    return mezclado >>> 0;
  }

  function maximoComunDivisor(primero, segundo) { return segundo ? maximoComunDivisor(segundo, primero % segundo) : primero; }

  // COMPONER VARIAS Y QUEDARSE CON UNA (2026-09-16, docs/PLAN-COMPONER-VARIAS-Y-ELEGIR-2026-09-16.md).
  // Antes la talea salía de un hash a ciegas: podía tocar a 9,6 golpes por compás (un chorro, no
  // un patrón) o tardar más en volver a cuadrar que lo que dura el build (la deriva no llega a
  // oírse volver). Ahora se generan TODAS las combinaciones, el juez descarta las que se salen de
  // FRANJA y se sortea entre las que pasan con peso a favor de la sorpresa. Franjas y no un ideal:
  // un juez que busca "la mejor" compondría siempre la misma canción.
  function compasesDelBuild() {
    const leerFase = window.getAutoComposerPhaseAtBar;
    if (typeof leerFase !== 'function') return 8;
    const referencia = leerFase(0);
    const total = (referencia && referencia.totalBars > 0) ? Math.min(256, referencia.totalBars) : 64;
    const inicio = (referencia && Number(referencia.startBar)) || 0;
    let compases = 0;
    for (let compas = inicio; compas < inicio + total; compas += 1) {
      const fase = leerFase(compas);
      if (fase && fase.key === 'build') compases += 1;
      else if (compases > 0) break;
    }
    return compases || 8;
  }

  function juzgarCandidata(candidata, contexto) {
    const pasosPorCompas = 16;
    const golpesPorCompas = candidata.golpesDeTalea.length * pasosPorCompas / candidata.longitudDeTalea;
    const periodoDeReencuentro = candidata.longitudDeTalea / maximoComunDivisor(pasosPorCompas, candidata.longitudDeTalea);
    const motivos = [];
    const [minimoDeGolpes, maximoDeGolpes] = contexto.franja || GENEROS_CON_PROCESO.techno.franja;
    if (golpesPorCompas < minimoDeGolpes) motivos.push(`escaso ${golpesPorCompas.toFixed(1)}/compás`);
    if (golpesPorCompas > maximoDeGolpes) motivos.push(`chorro ${golpesPorCompas.toFixed(1)}/compás`);
    if (periodoDeReencuentro > contexto.compasesDelBuild) motivos.push(`vuelve cada ${periodoDeReencuentro} compases y el build dura ${contexto.compasesDelBuild}`);
    let sorpresa = { 7: 0.3, 5: 0.2, 6: 0.1, 9: 0.3, 10: 0.2, 11: 0.3, 12: 0.1, 14: 0.2 }[candidata.longitudDeTalea] || 0;   // cuanto más impar, más se oye girar
    if (contexto.anterior) {
      if (contexto.anterior.longitudDeTalea !== candidata.longitudDeTalea) sorpresa += 0.5;
      else if (String(contexto.anterior.golpesDeTalea) !== String(candidata.golpesDeTalea)) sorpresa += 0.2;
    } else {
      sorpresa += 0.35;
    }
    return { pasa: motivos.length === 0, sorpresa: Math.min(1, sorpresa), motivos };
  }

  function candidatasDelProceso(genero) {
    const taleas = taleasDe(genero);
    const taleaForzada = Number(window.PROCESO_TECHNO_TALEA);
    const candidatas = [];
    for (const longitud of Object.keys(taleas).map(Number)) {
      if (taleas[taleaForzada] && longitud !== taleaForzada) continue;
      for (const golpes of taleas[longitud]) {
        // Color de 4 si los golpes son 3, y de 3 si son 2 o 4: nunca divide, siempre desfasado.
        candidatas.push({ longitudDeTalea: longitud, golpesDeTalea: golpes, longitudDeColor: golpes.length === 3 ? 4 : 3 });
      }
    }
    return candidatas;
  }

  function elegirParaLaCancion(numeroDeCancion, profundidad, genero) {
    const candidatas = candidatasDelProceso(genero);
    // La canción anterior se calcula con la misma regla (sin su propia anterior): pura, sin estado.
    const anterior = profundidad > 0 ? elegirParaLaCancion(numeroDeCancion - 1, profundidad - 1, genero).elegida : null;
    const contexto = { compasesDelBuild: compasesDelBuild(), anterior, franja: (configuracionDe(genero) || GENEROS_CON_PROCESO.techno).franja };
    const informe = candidatas.map((candidata, indice) => Object.assign({ indice }, juzgarCandidata(candidata, contexto)));
    const juezActivo = window.PROCESO_TECHNO_ELEGIR !== false;
    let aptas = juezActivo ? informe.filter((juicio) => juicio.pasa) : informe;
    if (!aptas.length) aptas = informe;   // franjas imposibles para esta forma: mejor algo que nada
    const pesoTotal = aptas.reduce((suma, juicio) => suma + (juezActivo ? 0.2 + juicio.sorpresa : 1), 0);
    // Cada género tira su dardo: la canción n de minimal no trae la talea de la canción n de techno (que no cambia).
    const tiradaDelGenero = String(genero || 'techno') === 'techno' ? 11 : 11 + String(genero).split('').reduce((suma, letra) => suma + letra.charCodeAt(0), 0);
    let dardo = (hashEntero(numeroDeCancion * 7919, tiradaDelGenero) / 4294967296) * pesoTotal;
    let ganadora = aptas[aptas.length - 1];
    for (const juicio of aptas) {
      dardo -= juezActivo ? 0.2 + juicio.sorpresa : 1;
      if (dardo <= 0) { ganadora = juicio; break; }
    }
    return { elegida: candidatas[ganadora.indice], informe };
  }

  let cacheDeDecision = null;
  function decisionDeLaCancion(generoPedido) {
    const genero = configuracionDe(generoPedido) ? String(generoPedido).toLowerCase() : 'techno';
    const numeroDeCancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    const clave = `${genero}:${numeroDeCancion}:${window.PROCESO_TECHNO_TALEA}:${window.PROCESO_TECHNO_ELEGIR}:${compasesDelBuild()}`;
    if (cacheDeDecision && cacheDeDecision.clave === clave) return cacheDeDecision.decision;
    const { elegida, informe } = elegirParaLaCancion(numeroDeCancion, 1, genero);
    const decision = Object.assign({ semillaDeCancion: numeroDeCancion * 7919, informe }, elegida);
    cacheDeDecision = { clave, decision };
    return decision;
  }

  // Alturas del color sobre el acorde del compás: raíz, quinta, octava y la quinta en otra octava.
  function colorDelCompas(raizDelCompas, longitudDeColor, alturasActivas) {
    // Octava grave-media [43, 54]: por debajo del brillo y por encima del bajo. Con margen para el VIAJE
    // TONAL, que transpone después de componer (panel 09-16: +3 semitonos llevaban la octava a 76).
    const raiz = 43 + ((((Math.round(raizDelCompas) - 43) % 12) + 12) % 12);
    // SIN TERCERA NI SÉPTIMA (2026-09-16, el usuario: "parece house… las puñeteras arpas"). Con raíz,
    // quinta, séptima y tercera el proceso recorría un acorde menor con séptima: un ARPEGIO, y ese color es
    // deep house. El techno gira sobre el vacío: raíz, quinta y octavas. La armonía la da el pedal.
    const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, null, null);
    // SOBRE UN VAMP LA RAÍZ DE AQUÍ ES UN ANCLA (2026-12-26, juez de caras, minimal dub-techno: ROZA). linea-sobre-el-vamp.js
    // la pasea por la tercera, la quinta y la séptima del acorde. La «b2» de esas anclas es una tercera o una séptima mayor
    // que el frigio no tiene (ahí el color va sin ella), y la quinta justa sobre la tercera, en menor armónica, es una séptima
    // menor contra la sensible (psytrance fullon: 7-10 % de sus notas fuera): en su sitio, la tónica, que es del acorde.
    // Fuera del vamp, como estaba.
    const viva = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    const estado = window.state || {};
    const tonicaDeLaCancion = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    const sobreLaTonica = (altura) => (((altura - tonicaDeLaCancion) % 12) + 12) % 12;
    const esVamp = (estado.autoComposerSongRecipe || {}).esVamp === true;
    const cabeEnElVamp = (altura) => !esVamp || !viva || !Array.isArray(viva.semis) || viva.semis.includes(sobreLaTonica(altura));
    const quintaDelAcorde = acorde.quinta || 7;
    const quinta = cabeEnElVamp(raiz + quintaDelAcorde) ? quintaDelAcorde : (12 - sobreLaTonica(raiz)) || quintaDelAcorde;
    // LA b2 DEL PROCESO (2026-09-21, oído: "las melodías de techno me suenan melancólicas,
    // aplatanadas, no intrigantes, inquietantes, agresivas ni oscuras"). Sin tercera ni séptima
    // el color es un acorde de QUINTA: hueco, y sobre él el proceso solo puede hacer un vaivén.
    // Medido en el snapshot de techno (/tmp/snap-techno, pista `instrument`): los contornos son
    // literalmente 5↔b2 (tritono) y b7↔4 (quinta) machacados, con 7-12 % de movimiento por
    // grados — dos notas girando, sin línea. La b2 NO es una tercera ni una séptima: no vuelve
    // el arpegio de deep house que se expulsó arriba. Es el semitono del EBM, la nota que hace
    // AMENAZAR en vez de suspirar, y ya sonaba en techno de prestado (el bII del pedal) sin
    // estar en la escala declarada. Va en TERCER lugar a propósito: con `alturas` 2 (groove) el
    // proceso sigue siendo raíz+quinta como estaba, y la b2 entra donde el oído pide filo
    // (build y peak piden 4 alturas; el perfil por defecto, 3). Solo entra si la escala viva la
    // tiene: en menor natural o en pentatónica sería una nota fuera. Knob: window.PROCESO_TECHNO_B2 = false.
    const hayB2 = window.PROCESO_TECHNO_B2 !== false && cabeEnElVamp(raiz + 1)
      && !!(viva && Array.isArray(viva.escala) && viva.escala.includes('b2'));
    const color = hayB2
      ? [raiz, raiz + quinta, raiz + 1, raiz + 12]
      : [raiz, raiz + quinta, raiz + 12, raiz + quinta - 12 >= 36 ? raiz + quinta - 12 : raiz + 12 + quinta];
    return color.slice(0, Math.max(1, Math.min(longitudDeColor, alturasActivas)));
  }

  // Cuánto proceso deja sonar cada fase. `golpes` = cuántos golpes de la talea suenan;
  // `alturas` = cuántas notas del color; `fantasmas` = rellenar los huecos a media voz.
  function perfilDeFase(claveDeFase, progresoEnFase) {
    switch (claveDeFase) {
      case 'intro': return { anchura: 0.2, golpes: 1, alturas: 1, fantasmas: false, octavaEnReencuentro: false, velocidad: 70 };
      case 'groove': return { anchura: 0.6, golpes: 9, alturas: 2, fantasmas: false, octavaEnReencuentro: false, velocidad: 80 };
      case 'build': return { anchura: 0.6 + 0.4 * progresoEnFase, golpes: 9, alturas: 4, fantasmas: progresoEnFase > 0.5, octavaEnReencuentro: false, velocidad: 72 + Math.round(24 * progresoEnFase) };
      case 'peak': case 'drop': return { anchura: 1, golpes: 9, alturas: 4, fantasmas: true, octavaEnReencuentro: true, velocidad: 96 };
      case 'break': return { anchura: 1, golpes: 1, alturas: 4, fantasmas: false, octavaEnReencuentro: false, velocidad: 64 };
      case 'outro': return { anchura: 0.5, golpes: progresoEnFase < 0.5 ? 2 : 1, alturas: 2, fantasmas: false, octavaEnReencuentro: false, velocidad: 74 };
      default: return { anchura: 0.7, golpes: 9, alturas: 3, fantasmas: false, octavaEnReencuentro: false, velocidad: 82 };
    }
  }

  // EN LA INTRO Y EN EL BREAK EL TEMA CRECE (2026-12-28, «a veces se quedan un poco pobres»): un golpe por talea, la misma altura
  // y la misma fuerza de principio a fin. Ahora empieza igual y suma golpes, altura y fuerza hacia lo que viene. Solo techno:
  // minimal, psytrance y goa pasan su género en el contexto y conservan su perfil.
  function queCrece(claveDeFase, progresoEnFase, perfil) {
    if (claveDeFase === 'intro') return { ...perfil, golpes: 1 + Math.round(3 * progresoEnFase), alturas: progresoEnFase > 0.6 ? 2 : 1, velocidad: 74 + Math.round(12 * progresoEnFase), anchura: 0.2 + 0.4 * progresoEnFase };
    if (claveDeFase === 'break') return { ...perfil, golpes: 1 + Math.round(4 * progresoEnFase), velocidad: 64 + Math.round(18 * progresoEnFase) };
    return perfil;
  }

  // ESPACIO (2026-09-16, techno medido casi mono: correlación L/R 0,95, lado −16 dB bajo el
  // centro). Cada altura del color tiene su sitio fijo: como el color gira contra la talea,
  // la melodía emergente también gira en el ESPACIO. La raíz queda cerca del centro (ancla).
  const POSICIONES_DEL_COLOR = [-0.12, 0.5, -0.5, 0.3];
  function panDelColor(indiceDeColor, anchura) {
    return POSICIONES_DEL_COLOR[indiceDeColor % POSICIONES_DEL_COLOR.length] * anchura;
  }

  function faseDelCompas(compasAbsoluto) {
    const fase = (typeof window.getAutoComposerPhaseAtBar === 'function')
      ? window.getAutoComposerPhaseAtBar(compasAbsoluto) : null;
    if (!fase) return { clave: 'groove', progresoEnFase: 0.5 };
    // Progreso DENTRO de la fase: se busca su inicio hacia atrás (mismo reloj puro).
    let compasesDesdeElInicio = 0;
    while (compasesDesdeElInicio < 64) {
      const anterior = window.getAutoComposerPhaseAtBar(compasAbsoluto - compasesDesdeElInicio - 1);
      if (!anterior || anterior.key !== fase.key || compasAbsoluto - compasesDesdeElInicio - 1 < 0) break;
      compasesDesdeElInicio += 1;
    }
    return { clave: fase.key, progresoEnFase: Math.min(1, compasesDesdeElInicio / 16) };
  }

  // LA REVELACIÓN DEL BREAK (2026-09-16). El techno no tiene cadencias que torcer (por eso
  // transgresion.js lo excluye), pero sí tiene UN momento donde la emoción cabe: el break, cuando
  // se va el bombo. Ahí el proceso, que llevaba toda la canción girando sobre el acorde de la
  // tónica, se muda a la SEXTA MENOR (bVI) mientras el pedal sigue abajo: la tónica y la tercera
  // se quedan, y la sexta menor pesa sobre la quinta pidiendo volver. Es el giro del techno melódico
  // o de Kiasmos: una sola nota nueva y cambia la luz de todo. Los DOS últimos compases del break
  // vuelven al acorde de casa para que el drop llegue resuelto y no como un salto.
  // Solo si la escala viva tiene sexta menor (menor natural, frigio): en dórico sería una nota
  // fuera.
  function raizDeLaRevelacion(claveDeFase, compasAbsoluto, raizDelCompas) {
    if (claveDeFase !== 'break') return raizDelCompas;
    const fase = window.getAutoComposerPhaseAtBar;
    if (typeof fase !== 'function') return raizDelCompas;
    for (let adelante = 1; adelante <= 2; adelante += 1) {
      const siguiente = fase(compasAbsoluto + adelante);
      if (!siguiente || siguiente.key !== 'break') return raizDelCompas;
    }
    const grados = (typeof window.gradosArmonicosVivos === 'function')
      ? window.gradosArmonicosVivos('proceso-de-techno') : null;
    if (!Array.isArray(grados) || !grados.some((grado) => ((Number(grado) % 12) + 12) % 12 === 8)) return raizDelCompas;
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    return tonica + 8;
  }

  // EL CLIC CAE EN EL DROP (2026-09-16). La talea gira contra el compás y cada pocos compases
  // vuelve a cuadrar con el tiempo fuerte: ese reencuentro es la resolución del proceso. Sin
  // cuidarlo, cae donde toque — a veces en mitad del groove, donde nadie lo espera y se pierde.
  // Aquí se desplaza la fase de la talea para que un reencuentro caiga EXACTAMENTE en el primer
  // golpe del peak: todo el build el patrón se aleja del bombo, y en el drop, a la vez que
  // vuelve el bombo, el proceso encaja. La sorpresa no es un efecto añadido: es la resolución
  // de lo que llevaba sonando toda la canción. Como el desfase es constante, la talea sigue
  // continua en toda la canción; solo cambia DÓNDE está su cero.
  let cacheDelDesfase = null;
  function desfaseParaCaerEnElDrop(compasDeReferencia, pasosPorCompas, longitudDeTalea) {
    const leerFase = window.getAutoComposerPhaseAtBar;
    if (typeof leerFase !== 'function') return 0;
    const faseDeReferencia = leerFase(compasDeReferencia);
    if (!faseDeReferencia || !(faseDeReferencia.totalBars > 0)) return 0;
    const inicioDelCiclo = Math.max(0, Math.round(Number(faseDeReferencia.startBar) || 0));
    const vueltaDeCiclo = Math.floor(Math.max(0, compasDeReferencia - inicioDelCiclo) / faseDeReferencia.totalBars);
    const inicioDeEstaVuelta = inicioDelCiclo + vueltaDeCiclo * faseDeReferencia.totalBars;
    const clave = `${inicioDeEstaVuelta}:${faseDeReferencia.totalBars}:${longitudDeTalea}:${(window.state || {}).autoComposerSongCounter}`;
    if (cacheDelDesfase && cacheDelDesfase.clave === clave) return cacheDelDesfase.desfase;
    let compasDelDrop = -1;
    for (let compas = inicioDeEstaVuelta; compas < inicioDeEstaVuelta + faseDeReferencia.totalBars; compas += 1) {
      const fase = leerFase(compas);
      if (fase && (fase.key === 'peak' || fase.key === 'drop')) { compasDelDrop = compas; break; }
    }
    const desfase = compasDelDrop < 0 ? 0 : (compasDelDrop * pasosPorCompas) % longitudDeTalea;
    cacheDelDesfase = { clave, desfase };
    return desfase;
  }

  // EL TEMA SE ATASCA en el arranque de la canción partida (cancion-partida.js): sus dos primeras alturas, cada vez más
  // juntas y más agudas, repartidas a los dos lados.
  function notasDelAtasco(atasco, color, inicioDelCompas, anchura, crearNota) {
    const repetidas = [];
    for (let paso = 0, vuelta = 0; paso < atasco.hasta; paso += atasco.cada, vuelta += 1) {
      const altura = color[vuelta % Math.min(2, color.length)] + (atasco.octavaArriba ? 12 : 0);
      const repetida = crearNota(altura > 74 ? altura - 12 : altura, inicioDelCompas + paso, 1, atasco.fuerza);
      repetida.panEspacial = (vuelta % 2 ? 0.7 : -0.7) * anchura;
      repetidas.push(repetida);
    }
    return repetidas;
  }

  // La octava del reencuentro sale del lado CONTRARIO: el clic se abre en abanico.
  // Dentro de la ventana del instrumento (techo 66, con margen para el viaje tonal; panel 09-16: "se sale de su registro, máx 74"):
  // si la octava de arriba se pasa, dobla la de abajo — el abanico se abre igual.
  function octavaDelReencuentro(nota, velocidad, crearNota) {
    const octava = crearNota(nota.pitch + 12 <= 66 ? nota.pitch + 12 : nota.pitch - 12, nota.startStep, 2, Math.round(velocidad * 0.8));
    octava.panEspacial = -nota.panEspacial;
    return octava;
  }

  // El eco del tema estirado (cancion-partida.js): la misma nota una octava arriba si cabe en la ventana del instrumento, por el otro lado.
  function ecoDe(nota, { retraso, fuerza }, crearNota) {
    const eco = crearNota(nota.pitch + 12 <= 66 ? nota.pitch + 12 : nota.pitch, nota.startStep + retraso, 2, Math.max(1, Math.round(nota.velocity * fuerza)));
    eco.panEspacial = -nota.panEspacial || 0.4;
    return eco;
  }

  // Lo que la canción pide en este compás: el perfil de su fase, con lo que crece en la intro y el break y lo que deshace el corte.
  function perfilDelCompas(clave, progresoEnFase, compasAbsoluto, genero) {
    const deLaFase = perfilDeFase(clave, progresoEnFase);
    const perfil = genero ? deLaFase : queCrece(clave, progresoEnFase, deLaFase);
    return window.CancionPartida?.perfilDelTema?.(compasAbsoluto, perfil) || perfil;
  }

  // En compases de la CANCIÓN (2026-12-25): la talea gira contra toda la canción y con el compás local volvía a empezar en
  // cada ventana del arreglo, así que el clic ya no caía en el drop. `anclaCercaDe`, que acentúa el bajo, usa el mismo.
  function generarProceso(midiClip, contexto) {
    if (window.PROCESO_TECHNO === false) return false;
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    if (!Number.isFinite(chordRootForClip)) return false;
    const configuracion = configuracionDe(contexto.genero);
    if (!configuracion) return false;
    const pasosPorCompas = window.STEPS || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip && clip.durationBars) || 1)));
    const compasBase = window.UtilesDeClipMidi.compasMusicalDelClip(clip);
    const decision = decisionDeLaCancion(contexto.genero);
    const { longitudDeTalea, golpesDeTalea, longitudDeColor } = decision;
    const desfaseHaciaElDrop = desfaseParaCaerEnElDrop(compasBase, pasosPorCompas, longitudDeTalea);
    const notas = [];
    const crearNota = (altura, inicio, duracion, velocidad) => (typeof createMidiNote === 'function'
      ? createMidiNote(altura, inicio, duracion, velocidad)
      : { pitch: altura, startStep: inicio, durationSteps: duracion, velocity: velocidad, selected: false });

    for (let compas = 0; compas < compases; compas += 1) {
      const compasAbsoluto = compasBase + compas;
      const { clave, progresoEnFase } = faseDelCompas(compasAbsoluto);
      const perfil = perfilDelCompas(clave, progresoEnFase, compasAbsoluto, contexto.genero);
      const ecoTrasElCorte = window.CancionPartida?.ecoDelTema?.(compasAbsoluto);
      const raizDelCompas = (Array.isArray(chordRootPerBarForClip)
        && Number.isFinite(Number(chordRootPerBarForClip[compas])))
        ? Number(chordRootPerBarForClip[compas]) : chordRootForClip;
      const color = colorDelCompas(raizDeLaRevelacion(clave, compasAbsoluto, raizDelCompas),
        longitudDeColor, perfil.alturas);
      const atasco = window.CancionPartida?.atascoDelTema(compasAbsoluto);
      if (atasco) { notas.push(...notasDelAtasco(atasco, color, compas * pasosPorCompas, perfil.anchura, crearNota)); continue; }
      // LA MISMA FRASE, AL DOBLE DE LARGO tras el corte (cancion-partida.js): aumentación, el oído reconoce el tema.
      const estirado = window.CancionPartida?.enLaSegundaParte(compasAbsoluto) ? 2 : 1;
      for (let paso = 0; paso < pasosPorCompas; paso += estirado) {
        // Posición absoluta: la talea gira contra el compás de toda la canción, no del clip.
        const pasoAbsoluto = (compasAbsoluto * pasosPorCompas + paso) / estirado - desfaseHaciaElDrop;
        const posicionEnTalea = pasoAbsoluto % longitudDeTalea;
        const indiceDeGolpe = golpesDeTalea.indexOf(posicionEnTalea);
        const vueltaDeTalea = Math.floor(pasoAbsoluto / longitudDeTalea);
        const inicio = compas * pasosPorCompas + paso;
        if (indiceDeGolpe < 0 || indiceDeGolpe >= perfil.golpes) {
          // Fantasma: el paso justo después del ancla, a media voz y sin altura nueva.
          if (perfil.fantasmas && estirado === 1 && posicionEnTalea === 1 && (hashEntero(vueltaDeTalea, 5) % 3) !== 0) {
            const fantasma = crearNota(color[0] + 12 <= 66 ? color[0] + 12 : color[0], inicio, 1, Math.round(perfil.velocidad * configuracion.fuerza * 0.45));
            fantasma.panEspacial = (vueltaDeTalea % 2 ? 0.6 : -0.6) * perfil.anchura;
            notas.push(fantasma);
          }
          continue;
        }
        const golpesAnteriores = vueltaDeTalea * golpesDeTalea.length + indiceDeGolpe;
        // LA DERIVA (2026-11-18, juez en minimal túnel: «último material nuevo en el compás 76 y sigue hasta el 119»). La
        // talea contra el compás y el color contra la talea cierran un ciclo —unas decenas de compases— y a partir de ahí
        // el proceso se repetía idéntico hasta el final de la canción. Cada vez que el ciclo entero se cierra, el color se
        // corre un puesto: los mismos golpes en los mismos sitios, con otra altura en cada uno. El desfase de siempre,
        // un piso más arriba.
        const pasosDelCicloDeTalea = pasosPorCompas * longitudDeTalea / maximoComunDivisor(pasosPorCompas, longitudDeTalea);
        const golpesPorCicloDeTalea = (pasosDelCicloDeTalea / longitudDeTalea) * golpesDeTalea.length;
        const pasosDelCicloEntero = pasosDelCicloDeTalea * (color.length / maximoComunDivisor(color.length, golpesPorCicloDeTalea));
        const deriva = Math.floor(Math.max(0, pasoAbsoluto) / pasosDelCicloEntero);
        const altura = color[(golpesAnteriores + deriva) % color.length];
        const esAncla = indiceDeGolpe === 0;
        const esReencuentro = esAncla && paso === 0;
        // EL ANCLA MANDA, EL RESTO ACOMPAÑA (2026-11-04, «desaplanar»): con los golpes de relleno a 0,82 del ancla la
        // talea sonaba pareja y tapaba el hueco entre bombos. Según la ocasión: en el groove el relleno roza (0,6), en el
        // build va creciendo hasta 0,82 y en el pico se queda como estaba.
        const rellenoDelAncla = /^(peak|drop)$/.test(clave) ? 0.82
          : (clave === 'build' ? 0.6 + 0.22 * progresoEnFase : 0.6);
        const velocidad = Math.max(1, Math.min(127, Math.round(perfil.velocidad * configuracion.fuerza
          * (esAncla ? 1 : rellenoDelAncla) * (esReencuentro ? 1.12 : 1))));
        // Corto: lo que sostiene es la cola del preset, y así la fase se oye nítida.
        const notaDelColor = crearNota(altura, inicio, (esAncla ? 2 : 1) * (estirado === 2 ? 3 : 1), velocidad);
        notaDelColor.panEspacial = panDelColor((golpesAnteriores + deriva) % color.length, perfil.anchura);
        notas.push(notaDelColor);
        if (ecoTrasElCorte && inicio + ecoTrasElCorte.retraso < compases * pasosPorCompas) notas.push(ecoDe(notaDelColor, ecoTrasElCorte, crearNota));
        if (esReencuentro && perfil.octavaEnReencuentro) notas.push(octavaDelReencuentro(notaDelColor, velocidad, crearNota));
      }
    }
    if (notas.length < 2) return false;
    estadisticas.clips += 1;
    estadisticas.notas += notas.length;
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') {
      traceComposition({ generator: 'ProcesoTechno', role: `talea${longitudDeTalea}-color${longitudDeColor}` });
    }
    return true;
  }

  // EL BAJO ENGRANA (2026-09-16). ¿Cae un golpe FUERTE (ancla) del proceso a ±1 semicorchea de este
  // paso? Lo consulta el bajo de techno para acentuar el contratiempo que coincide con el ancla y
  // aligerar los demás: sin mover una sola posición del groove, el acento del bajo gira con el proceso
  // y la máquina entera queda trabada. Solo en build y peak: en el groove el bajo tiene que ser la
  // referencia fija contra la que se oye girar todo lo demás.
  function anclaCercaDe(compasDelBajo, paso) {
    if (window.PROCESO_TECHNO === false) return null;
    const compasAbsoluto = window.normalizarCompasAlRelojMusical?.(compasDelBajo) ?? compasDelBajo;
    const fase = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(compasAbsoluto) : null;
    if (!fase || !/^(build|peak|drop)$/.test(fase.key)) return null;
    const pasosPorCompas = window.STEPS || 16;
    const { longitudDeTalea } = decisionDeLaCancion();
    const desfase = desfaseParaCaerEnElDrop(compasAbsoluto, pasosPorCompas, longitudDeTalea);
    const pasoAbsoluto = compasAbsoluto * pasosPorCompas + paso - desfase;
    for (let distancia = -1; distancia <= 1; distancia += 1) {
      if ((((pasoAbsoluto + distancia) % longitudDeTalea) + longitudDeTalea) % longitudDeTalea === 0) return true;
    }
    return false;
  }

  // TECHNO A PEDAL (2026-09-23, el usuario: "parece que siempre tiene que haber alguna melodía moñas
  // por medio… busco más contundencia y disrupción", referente el techno de Birmingham, percusivo y SIN
  // NOTA). Medido con oido:sonda en industrial-push: pad, stab (acid-stab) y hasta el golpe industrial
  // tocaban 7 clases de altura por canción — la escala entera siguiendo la progresión = melodía y
  // acordes que cambian. Aquí toda voz tonal (menos el bajo) se clava a la TÓNICA de la canción: cada
  // nota cae a la tónica o a su quinta más cercana, en su misma octava; el RITMO no se toca (la talea
  // del proceso sigue girando) y la b2 se respeta (la disonancia frigia sobre el pedal es oscuridad, no
  // melodía). La cara `melodica` queda fuera: "alguna de vez en cuando aceptamos".
  const PISTAS_TONALES = /^(chords|pad|instrument|synth_stab|arp|lead|keys|texture|strings)$/;
  const CARAS_CON_MELODIA = /^(melodica)$/;
  const estadisticasPedal = { clips: 0, notasMovidas: 0 };
  function caraConMelodia() {
    let cara = '';
    try { cara = String((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe() || {}).name || ''); } catch (e) { window.RedDeFallos?.avisar(e, 'ProcesoDeTechno.caraConMelodia'); }
    return CARAS_CON_MELODIA.test(cara);
  }
  function clavarAPedal(clip) {
    if (!clip) return false;
    const estado = window.state || {};
    if (String(estado.autoComposerGenre || '').toLowerCase() !== 'techno') return false;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS_TONALES.test(pista)) return false;
    if (caraConMelodia()) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    const tonica = ((Math.round((Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0)) % 12) + 12) % 12;
    const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
    const permitidas = [tonica, (tonica + 7) % 12];
    const segundaMenor = (tonica + 1) % 12;
    let movidas = 0;
    for (const nota of midiClip.notes) {
      const altura = Math.round(Number(nota.pitch));
      if (!Number.isFinite(altura)) continue;
      const suClase = clase(altura);
      if (permitidas.includes(suClase) || suClase === segundaMenor) continue;
      let mejor = altura;
      let mejorDistancia = Infinity;
      for (let candidata = altura - 6; candidata <= altura + 6; candidata += 1) {
        if (!permitidas.includes(clase(candidata))) continue;
        const distancia = Math.abs(candidata - altura);
        // A igual distancia, hacia abajo: el pedal pesa, no chilla.
        if (distancia < mejorDistancia || (distancia === mejorDistancia && candidata < mejor)) { mejor = candidata; mejorDistancia = distancia; }
      }
      nota.pitch = mejor;
      movidas += 1;
    }
    if (!movidas) return false;
    // Dos voces del mismo golpe pueden haber caído en la misma altura: se deja una.
    const vistas = new Set();
    midiClip.notes = midiClip.notes.filter((nota) => {
      const clave = Math.round(Number(nota.startStep) || 0) + '|' + Math.round(Number(nota.pitch));
      if (vistas.has(clave)) return false;
      vistas.add(clave);
      return true;
    });
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    estadisticasPedal.clips += 1;
    estadisticasPedal.notasMovidas += movidas;
    const traza = clip.__compositionTrace || {};
    clip.__compositionTrace = Object.assign({}, traza, { technoAPedal: movidas });
    return true;
  }

  const estadisticas = { clips: 0, notas: 0 };
  window.ProcesoDeTechno = { generarProceso, tieneProceso, decisionDeLaCancion, anclaCercaDe, estadisticas, clavarAPedal, caraConMelodia, estadisticasPedal };
})();
