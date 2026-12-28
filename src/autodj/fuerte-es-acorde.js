/**
 * FUERTE = ACORDE — la regla de oficio del acompañamiento y del bajo (tanda 1d del plan del
 * compositor, docs/PLAN-COMPOSITOR-DE-CANCION-2026-09-08.md).
 * ============================================================================
 * Medido el 09-08 con la vara ya corregida (nota del acorde con su calidad = dentro): el
 * montuno de salsa seguía con 33 notas "fuera de todo" —La sobre Fa menor—, el piano de soul
 * con 24 y su bajo con 21. Ni en la escala ni en el acorde: errores de verdad, y salen de
 * generadores distintos (montuno, piano a dos manos, bajo), así que arreglarlos uno a uno es
 * el bucle de siempre. Lo que hace un músico de sesión es más simple: en los tiempos fuertes
 * toca NOTA DEL ACORDE, siempre; las notas de paso van en los débiles y son de la escala.
 *
 * Aquí, en el punto único de salida de refreshAutoDjManagedClipMidi, para las pistas de
 * acompañamiento armónico y el bajo:
 *   · nota en tiempo fuerte (pasos 0 y 8 del compás) → la nota del acorde real más cercana
 *     (raíz, tercera según calidad forzada o apilado diatónico, quinta, séptima);
 *   · nota en tiempo débil que no está ni en el acorde ni en la escala → la nota de la
 *     escala más cercana (el cromatismo de paso legítimo, a semitono de la siguiente nota
 *     fuerte, se respeta).
 * Excluidos: jazz, gypsyswing, blues, bossanova (el cromatismo es su idioma), los modales/
 * microtonales (arabic, indian, maqam, flamenco), y los clips sellados por el tema.
 *
 * Knob: window.FUERTE_ES_ACORDE = false. Diagnóstico: window.FuerteEsAcorde.stats().
 *
 * EL SOLISTA SE REVISA AL FINAL Y POR LOS DOS LADOS (2026-10-17, ronda nocturna). La regla del solista corría
 * en `aplicar`, ANTES del período del solista, y el período reescribe la voz: de los 233 roces tenidos del
 * solista que midió el censo (62 géneros × 2 canciones), TODOS tenían una nota del acorde a un semitono y la
 * regla no llegó a verlos (cinematic, newage, acústico, country, synthwave, lofi, mixed). Además solo miraba
 * el semitono POR ENCIMA (la 4ª sobre la 3ª mayor): la 9ª tenida bajo la 3ª menor (Re largo sobre Do menor con
 * el pad en Mi♭) es la misma mordida por debajo. `aplicarSolista` corre al final de la cadena de acabado, solo
 * sobre solistas, y sube o baja al acorde según dónde esté la nota que muerde. Mismo
 */
(function () {
  'use strict';

  // + house (2026-12-07, juez de caras: SALTARINA en classic, jackin y dark; su frase del banco va a negras en el pico y con las
  // cuatro cuadradas quedaba en arpegio, lo mismo que la de trance. Medido: dark 35 → 38 % de paso solo con esto; sin aviso junto
  // con la variación local de un grado de frase-real-y-tema.js).
  const GENEROS_DE_TOPLINE_QUE_CAMINA = /^(trance|house)$/;
  const PISTAS = /^(chords|keys|guitar_rhythm|guitar_rhythm2|pad|synth_pad|strings|brass|organ|arp|synth_stab|bass|bass_synth)$/;
  // EL SOLISTA NO SE QUEDA EN LA NOTA A EVITAR (2026-09-22, "no tiene que provocar disonancias feas
  // por error; bonitas y cuidadas, sí"). El solista queda FUERA de la regla de arriba a propósito: una
  // apoyatura en el tiempo fuerte es expresión. Lo que no es expresión es la nota que cae un
  // semitono ENCIMA de una nota del acorde y se QUEDA ahí: la cuarta sobre un acorde mayor con su
  // tercera sonando. Medido con el lector `roce` en el censo de 63 géneros: newage (lead Do tenido
  // 8 pasos contra el Si del piano sobre Sol mayor) en 2 de 3 canciones, 21-44 % de los compases.
  // Solo se toca eso —nota de ≥ 4 pasos a un semitono sobre nota del acorde— y baja a esa nota.
  const SOLISTAS = /^(lead|melody|instrument|guitar_lead|flute|fiddle|violin|sax|trumpet)$/;
  const GENEROS_A_MEDIO_TIEMPO = /^drill$/;
  const PASOS_DE_NOTA_TENIDA = 4;
  const GENEROS_EXENTOS = /^(jazz|gypsyswing|blues|bossanova|arabic|indian|flamenco|medieval|nativeamerican|asiandub|balkan|balkanbeats)$/;
  // RETIRO 1 DE LA PARTITURA VERTICAL (2026-11-05, F2.4): donde los escritores ya escriben contra el acorde, la pasada
  // principal SOLO COMPRUEBA: cuenta lo que movería y lo anota en RedDeFallos, pero no toca. Entra un género cuando
  // cadena:enmarcha mide ≤ ~50 notas movidas por canción y el censo (roce, afinacion, una-armonia) sale igual con ella
  // comprobando: metal 51, techno 37, trance 40, synthwave 16, edm 28, hiphop 1, drum and bass 48 (censo × 2: iguales o
  // mejor). Punk y house entraron después (misma noche), cuando se arregló lo que la pasada tapaba: la cara dirge de punk
  // tocaba su lamento menor sobre la escala mixolidia (ahora `scale: 'minor'`), y la 9.ª del stab de house caía fuera
  // de la escala viva o a medio tono de la 3.ª menor de chords (ahora no se escribe ahí). Rock entró el 11-06 (276 → 60
  // tras posar la voz secundaria al escribirse y arreglar el doble de la segunda guitarra; censo × 3 idéntico). Newage,
  // classical y orchestral, el mismo día (11, 21 y 29 tras posar la ruta genérica y el giro de la línea en el borde del
  // atril; censo × 3 igual o mejor: una SALTARINA menos en orchestral). Latin y disco, también el 11-06 (9 y 32 tras posar
  // el acompañamiento que vuelve y la ruta genérica; censo × 3 idéntico).
  // Lo que anote es un escritor al que arreglar, no algo que tapar. aplicarSolista y revisarTenidas siguen igual.
  const GENEROS_QUE_YA_ESCRIBEN_BIEN = /^(punk|house|metal|techno|trance|synthwave|edm|hiphop|drumandbass|rock|newage|classical|orchestral|latin|disco)$/;
  // RETIRO 5 (2026-11-05, F4): la regla del solista (aplicarSolista) y la de las tenidas (revisarTenidas) SOLO COMPRUEBAN
  // donde la voz ya se escribe contra el acorde —el período (F4 t1), la frase del banco con su duración final (t2), la
  // voz que canta (F2 t5)—. Medido en 26 géneros (cadena:enmarcha, 1 × 64): aplicarSolista ≤ 2 notas por canción en
  // estos; revisarTenidas 0 en los suyos (synthwave, newage, lofi, drum and bass, disco y classical aún posan alguna).
  // Segunda tanda (misma noche, 2 canciones): funk, country y gospel a 0 tras F4 t1-t2; classical y metal 1-3 notas. Fuera:
  // techno, cuyo motivo de ProcesoTechno se clava a pedal disonante a propósito (7-9 por canción).
  const GENEROS_CON_SOLISTA_YA_ESCRITO = /^(pop|soul|newage|lofi|disco|trance|edm|house|synthwave|drumandbass|punk|hiphop|reggae|ska|salsa|celtic|arabic|rock|rnb|funk|country|gospel|classical|metal)$/;
  const GENEROS_CON_TENIDAS_YA_POSADAS = /^(pop|soul|trance|edm|house|punk|hiphop|reggae|ska|salsa|celtic|arabic|rock|rnb|funk|country|gospel|metal)$/;
  function soloCompruebaElSolista(modo, genero) {
    return (modo === 'solista' && GENEROS_CON_SOLISTA_YA_ESCRITO.test(genero))
      || (modo === 'tenidas' && GENEROS_CON_TENIDAS_YA_POSADAS.test(genero));
  }
  const contadores = { comprobadosSinMover: 0, notasQueMoveria: 0, clips: 0, notasFuertesMovidas: 0, notasDebilesMovidas: 0, saltados: 0, avoidDelSolista: 0, fuertesDelSolista: 0, powerChordsRespetados: 0, temasComprobados: 0, temaFueraDelAcorde: 0 };

  function pc(x) { return ((Math.round(x) % 12) + 12) % 12; }

  function escalaViva() {
    const st = window.state || {};
    const tonica = (Number(st.autoComposerPhraseRoot) || 48) + (Number(st.autoComposerKeyShift) || 0);
    let grados = (typeof window.gradosArmonicosVivos === 'function') ? window.gradosArmonicosVivos('fuerteEsAcorde') : null;
    if (!Array.isArray(grados) || grados.length < 5) {
      grados = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    }
    if (!Array.isArray(grados) || !grados.length) return null;
    let pcs = [...new Set(grados.map((g) => pc(Number(g) + tonica)))];
    // Escala corta (pentatónica/blues): la armonía se juzga en la madre de siete.
    if (pcs.length < 7 && typeof window.gradosParaJuzgarAfinacion === 'function') {
      const madre = window.gradosParaJuzgarAfinacion('fuerteEsAcorde');
      if (Array.isArray(madre) && madre.length >= 7) pcs = [...new Set(madre.map((g) => pc(Number(g) + tonica)))];
    }
    return { tonica, pcs: new Set(pcs) };
  }

  // LA NOTA DE PASO DEL BAJO QUE CAMINA (2026-11-05, F2). En el tiempo 3 el bajista que camina pasa por la 6.ª o la 2.ª
  // camino del acorde siguiente: el «1-3-5-6» del ska y el rocksteady, el bajo de country que sube al IV. La regla del
  // tiempo fuerte se lo plegaba al acorde (ska: 9→7 y 9→10 en el 3, 429 por canción) y el bajo dejaba de caminar. Vale
  // si es nota de la escala, corta (una negra como mucho) y la línea sigue POR GRADO en el tiempo siguiente. En el 1
  // manda el acorde siempre; la que no resuelve así se sigue posando. La «siguiente» es la siguiente ALTURA distinta: la nota
  // muerta del bajista (insertarDeadNotes) repite la anterior y no es destino.
  // …Y EN LOS GÉNEROS DONDE EL BAJO CAMINA, CAMINA (2026-11-07, decisión del usuario: «que el bajo camine, como el
  // walking»). En ska, soul y country la regla de arriba se quedaba corta: el «1-3-5-6» del ska pone la 6.ª en el 3 y SALTA
  // a la raíz siguiente (rocksteady: 448 notas por canción plegadas a la 5.ª o a la 7.ª), y el walking de western swing
  // pasa por la escala en todos los tiempos. Ahí, como en el jazz, el acorde manda en el 1; el resto de la línea puede
  // pasar por donde quiera, cromatismo y blue notes incluidos (el jazz está exento entero). La 5.ª justa que el bajo
  // ponía sobre el acorde disminuido no era un gesto del walking sino un fallo sistemático (80 por canción en soul): la
  // arregla el escritor (BajoOrigenYModo.sellar, la quinta diatónica en estos géneros).
  const GENEROS_DONDE_EL_BAJO_CAMINA = /^(ska|soul|country)$/;
  function bajoQueCaminaLibre(pista, paso, spb, genero) {
    return pista === 'bass' && paso % spb !== 0 && GENEROS_DONDE_EL_BAJO_CAMINA.test(genero);
  }
  function esPasoDelBajoQueCamina(pista, nota, pitch, paso, spb, escala, siguiente) {
    if (pista !== 'bass' || paso % spb !== spb / 2 || !siguiente || !escala.pcs.has(pc(pitch))) return false;
    if ((Number(nota.durationSteps ?? nota.duration) || 1) > spb / 4) return false;
    // Sigue caminando por grado: a una nota del acorde que viene o a la aproximación que lleva a él (la cadena
    // 6.ª → aproximación → raíz nueva es el walking de siempre; ska: el 1-5-6 y la llegada al acorde siguiente).
    const salto = Math.abs(Math.round(Number(siguiente.pitch)) - pitch);
    return salto >= 1 && salto <= 2 && (Number(siguiente.startStep) || 0) - paso <= spb / 4;
  }

  // EL MISMO ACORDE QUE APILAN LOS ESCRITORES (2026-11-05, F2): ver acordeReal. null si no hay con qué apilarlo.
    // EL MISMO ACORDE QUE APILAN LOS ESCRITORES (2026-11-05, F2). Aquí se apilaba la escala por cuenta propia, y los
    // escritores apilan con acordeDiatonicoDesde, que además consulta el PRÉSTAMO MODAL (terceraPrestada), el V
    // dominante, la escala madre y la blue note. Dos verdades: en salsa y funk mixolidios el V prestado con 3ª mayor lo
    // escribían montuno, chank, moña y metales, y esta regla lo «corregía» a v menor (1.700 notas en dos canciones).
    // Y el color que el comping del idioma pone encima (la 6.ª del house, la 7.ª que pide su lista: intervaloDeSeptima)
    // también es del acorde: la regla convertía la 6.ª del house en 5.ª. Una fuente para los dos.
  const GENEROS_DE_NOVENA = /^(hiphop|lofi)$/;
  function acordeDeLosEscritores(raiz, escala, conColorDelIdioma) {
    const utiles = window.UtilesDeClipMidi;
    if (!utiles || typeof utiles.acordeDiatonicoDesde !== 'function') return null;
    const r = pc(raiz);
    const tonicaPc = pc(escala.tonica);
    const terceraMenorEnLaEscala = escala.pcs.has(pc(tonicaPc + 3)) && !escala.pcs.has(pc(tonicaPc + 4));
    const apilado = utiles.acordeDiatonicoDesde(raiz, terceraMenorEnLaEscala ? 3 : 4, 10) || {};
    if ([apilado.tercera, apilado.septima].every((intervalo) => Number.isFinite(Number(intervalo)))) {
      const quinta = Number.isFinite(Number(apilado.quinta)) ? Number(apilado.quinta) : 7;
      const notasDelAcorde = new Set([r, pc(r + Number(apilado.tercera)), pc(r + quinta), pc(r + Number(apilado.septima))]);
      const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
      const ritmica = window.RitmicaDesdePatron;
      // Solo para el ACOMPAÑAMIENTO: es el color que toca el comping, no una nota en la que deba posarse la melodía; el
      // solista se juzga contra la tríada con su 7.ª diatónica, como antes.
      if (conColorDelIdioma && window.ACORDE_CON_SEPTIMA !== false && ritmica && typeof ritmica.pideSeptima === 'function' && ritmica.pideSeptima(genero)
          && typeof ritmica.intervaloDeSeptima === 'function') {
        const colorDelIdioma = Number(ritmica.intervaloDeSeptima(genero, Number(apilado.septima)));
        if (Number.isFinite(colorDelIdioma)) notasDelAcorde.add(pc(r + colorDelIdioma));
      }
      // LA 9.ª DEL BOOM-BAP Y EL LOFI (2026-11-05): el m9 es la firma del género —el bucle y el arpegio la escriben a
      // propósito— y la regla la plegaba a la raíz en el 1 y el 3 (hiphop: ~630 por canción). Solo la 9.ª MAYOR y solo
      // si es de la escala: la ♭9 sigue siendo roce.
      if (conColorDelIdioma && GENEROS_DE_NOVENA.test(genero) && escala.pcs.has(pc(r + 2))) notasDelAcorde.add(pc(r + 2));
      return notasDelAcorde;
    }
    return null;
  }

  // Notas del acorde real del compás: raíz + tercera/quinta/séptima según calidad forzada o
  // apilado diatónico sobre la escala viva (dos grados de escala por encima).
  function acordeReal(raiz, escala, conColorDelIdioma) {
    const r = pc(raiz);
    const calidad = (typeof window.calidadForzadaDeAcorde === 'function') ? window.calidadForzadaDeAcorde(raiz) : null;
    if (calidad === 'dom7') return new Set([r, pc(r + 4), pc(r + 7), pc(r + 10)]);
    if (calidad === 'maj7') return new Set([r, pc(r + 4), pc(r + 7), pc(r + 11)]);
    if (calidad === 'min7') return new Set([r, pc(r + 3), pc(r + 7), pc(r + 10)]);
    const deLosEscritores = acordeDeLosEscritores(raiz, escala, conColorDelIdioma);
    if (deLosEscritores) return deLosEscritores;
    const grados = Array.from(escala.pcs).sort((a, b) => a - b);
    // El V de un menor funcional lleva sensible (F4.2): la MISMA regla que apila los acordes, o la voz se cuadra al
    // 7.º natural contra la 3ª mayor del acorde (oído 10-17 en soul: «alguna nota suelta chirría»).
    if (window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.vDominanteEnMenor === 'function' && window.UtilesDeClipMidi.vDominanteEnMenor(r, grados)) {
      return new Set([r, pc(r + 4), pc(r + 7), pc(r + 10)]);
    }
    const i = grados.indexOf(r);
    if (i < 0) {
      // Raíz fuera de la escala (préstamo): tríada por semitonos según lo que la escala tenga.
      const tercera = escala.pcs.has(pc(r + 3)) && !escala.pcs.has(pc(r + 4)) ? 3 : 4;
      return new Set([r, pc(r + tercera), pc(r + 7)]);
    }
    const g = (k) => grados[(i + k) % grados.length];
    return new Set([r, g(2), g(4), g(6)]);
  }

  function masCercana(pitch, conjunto) {
    let mejor = pitch; let d = 99;
    for (let delta = -6; delta <= 6; delta += 1) {
      const cand = pitch + delta;
      if (conjunto.has(pc(cand)) && Math.abs(delta) < d) { d = Math.abs(delta); mejor = cand; }
    }
    return mejor;
  }

  // La nota del solista: la tenida a un semitono del acorde se posa en él; y (salvo en las revisiones de solo tenidas
  // y en los géneros de parte libre) la de la parte que no resuelve por paso, también. Devuelve si la ha movido.
  function cuadrarNotaDelSolista(contexto) {
    const destino = adondeVaLaNotaDelSolista(contexto);
    if (!destino) return false;
    contexto.nota.pitch = destino.altura;
    contadores[destino.porTenida ? 'avoidDelSolista' : 'fuertesDelSolista'] += 1;
    return true;
  }

  // EN LA LÍNEA DE BLANCAS, LA TENIDA QUE MUERDE SE VA POR EL OTRO LADO (2026-12-04, espiado en clásica «oscuro»: el tema
  // «La Si | La Si» salía «La Do | La Si | La Do»). El Si tenido bajo el Do del acorde muerde y hay que quitarlo, pero
  // subirlo al Do cambiaba el paso por una tercera en dos de cada tres compases del tema. Si a la nota se llegó por grado
  // y posarla en el acorde deja un salto, se prueba el grado vecino de la nota anterior por el lado contrario (La Sol):
  // la línea sigue caminando y ya no muerde. Si esa también muerde, la regla de siempre.
  function vecinaQueNoMuerde({ pitch, destino, anterior, acorde, escala }) {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (!anterior || !escala || !window.OrchestralMelodyGenerator?.lineaDeBlancasQueCamina?.(genero)) return null;
    const alturaAnterior = Math.round(Number(anterior.pitch));
    const comoLlegaba = pitch - alturaAnterior;
    if (comoLlegaba === 0 || Math.abs(comoLlegaba) > 2 || Math.abs(destino - alturaAnterior) <= 2) return null;
    for (const distancia of [1, 2]) {
      const candidata = alturaAnterior - Math.sign(comoLlegaba) * distancia;
      if (!escala.pcs.has(pc(candidata))) continue;
      const muerde = !acorde.has(pc(candidata)) && (acorde.has(pc(candidata - 1)) || acorde.has(pc(candidata + 1)));
      if (!muerde) return candidata;
    }
    return null;
  }

  // LA REGLA, SEPARADA DE QUIEN LA APLICA (2026-11-03, PLAN-DIEZ F3.3: componer con la progresión delante). Hasta hoy
  // solo existía como corrección: el tema se escribía en grados sin mirar el acorde y aquí se le movían las notas. Ahora
  // la MISMA regla la consulta el tema al escribirse (PartituraDeCancion.notasDelCompas, con el acorde del compás) para
  // elegir sus notas fuertes, y esta pasada, sobre lo que el tema ya escribió así, solo comprueba. Una sola regla para
  // las dos cosas: si el tema la cumple, la comprobación no encuentra nada que mover. Pura: devuelve adónde iría la
  // nota ({ altura, porTenida }) o null si vale como está.
  function adondeVaLaNotaDelSolista({ nota, pitch, paso, acorde, enAcorde, anterior, siguiente, raices, escala, spb, modo, parteLibre }) {
    // EN EL AIRE A LA MITAD, LA NEGRA ES LA CORCHEA DE LA TONADA (2026-11-30): con cada valor al doble, las notas de paso de
    // la tonada real (el Fa♯ entre Sol y Mi) duran 4 pasos y esta regla las posaba en el acorde: la línea quedaba en
    // arpegio (paso 31 → 4 %). Ahí tenida es la que dura una blanca.
    // …Y EN DRILL, IGUAL (2026-12-25, juez de caras: ny-drill SALTARINA en las cuatro canciones). Su compás se escribe a 146 pero
    // se siente a 73 (la caja en el 3): cuatro pasos son 0,4 s, la corchea del oyente, y el riff va entero en esos valores.
    // Con la regla de siempre cada nota de paso era una tenida que se posaba: Do-Re-Mi♭-Re-Do salía Do-Mi♭-Mi♭-Mi♭-Do
    // (espiado: 99 → 3 % de paso) y el Si♭-La-Sol-Fa-Mi♭ perdía su primer grado en cada vuelta. Tenida es la blanca.
    const generoDelSolista = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const aMedioTiempo = GENEROS_A_MEDIO_TIEMPO.test(generoDelSolista) || (parteLibre && window.CeltaDeClip?.elAireVaALaMitad?.());
    const pasosDeTenida = aMedioTiempo ? 2 * PASOS_DE_NOTA_TENIDA : PASOS_DE_NOTA_TENIDA;
    const tenida = Math.round(Number(nota.durationSteps ?? nota.duration) || 1) >= pasosDeTenida;
    // Tenida en CUALQUIER paso: en newage las notas largas del lead arrancan en el 7 y el 12.
    if (tenida && !enAcorde) {
      // Por encima de la nota del acorde baja a ella; por debajo (la 9ª bajo la 3ª menor) sube a ella.
      const alAcordeVecino = acorde.has(pc(pitch - 1)) ? pitch - 1 : (acorde.has(pc(pitch + 1)) ? pitch + 1 : null);
      if (alAcordeVecino !== null) return { altura: vecinaQueNoMuerde({ pitch, destino: alAcordeVecino, anterior, acorde, escala }) ?? alAcordeVecino, porTenida: true };
    }
    if (modo === 'tenidas') return null;
    // …Y LA NOTA DE LA PARTE QUE NO RESUELVE (2026-10-17, censo de la madrugada: drum and bass 38-48 % de las notas
    // en la parte ajenas al acorde y sin resolver). Los licks del banco de frases están escritos en la TONALIDAD y no
    // se transponen con el acorde: el stab del dnb (Fa-Mi♭-Do sobre Fa menor) cae con su Fa en el 1 sobre el Mi♭ y
    // con su Do sobre el Si♭m del pad, a un tono, cortos — la regla del semitono tenido no los ve. La misma regla que
    // la voz (VOZ_FUERTE_RESUELVE): en la parte, fuera del acorde, vale si la siguiente llega por paso a una nota
    // del acorde (la apoyatura); si salta, al acorde. Knob: window.SOLISTA_FUERTE_RESUELVE = false.
    // Parte libre: la tonada irlandesa transcrita (CelticTuneReal) es música real y en celta las otras voces la
    // DOBLAN (cuadrar una rompería el unísono; paso celta 48 → 45 % si se le aplicaba); y en las bandas el acorde
    // lleva dominantes secundarias y sextas que acordeReal (deducido de la escala) no ve, así que cuadrar a él creaba
    // roces nuevos (western swing 12 → 19 %) — su solista ya lo cuadra la voz.
    // En clásica y orquestal, la nota de las partes 2 y 4 también es de paso: cuadrar las cuatro negras volvía arpegio la
    // línea que camina (47 → 36 % de paso en los clips que tocaba). Manda el acorde en el 1 y el 3.
    // …Y LA TOPLINE DE TRANCE (2026-11-16, «arregla» la línea saltarina): la misma lección que la clásica. Con las cuatro negras
    // cuadradas, la frase del banco que baja por grados (Si-Do-Si-La-Sol-La-Si-Sol) salía Si-Do-Si-Sol-Sol-Sol-Si-Sol: los La de
    // paso, en la parte, se posaban en el Sol del acorde y la línea quedaba en arpegio (espiado en la cara campana; el lector
    // `melodia` la daba SALTARINA en las 10 caras, paso 9-40 % frente al 54 % escrito). En trance manda el acorde en el 1 y el 3.
    // En el medio tiempo del drill el 1 y el 3 escritos son sus dos partes: también ahí manda el acorde solo en ellos.
    const cantaPorGrados = GENEROS_A_MEDIO_TIEMPO.test(generoDelSolista) || window.OrchestralMelodyGenerator?.cantaPorGrados?.(generoDelSolista) || GENEROS_DE_TOPLINE_QUE_CAMINA.test(generoDelSolista);
    // …y en la línea de blancas que camina (adagio, nocturno), solo en el 1: ver OrchestralMelodyGenerator.lineaDeBlancasQueCamina.
    const parteQueSeCuadra = cantaPorGrados ? (window.OrchestralMelodyGenerator?.lineaDeBlancasQueCamina?.(generoDelSolista) ? spb : spb / 2) : 4;
    if (parteLibre || enAcorde || window.SOLISTA_FUERTE_RESUELVE === false || paso % parteQueSeCuadra !== 0) return null;
    if (siguiente) {
      const alturaSiguiente = Math.round(Number(siguiente.pitch));
      const compasSiguiente = Math.floor(Math.max(0, Math.round(Number(siguiente.startStep) || 0)) / spb);
      const raizSiguiente = Number(raices[Math.min(compasSiguiente, raices.length - 1)]);
      const acordeSiguiente = Number.isFinite(raizSiguiente) ? acordeReal(raizSiguiente, escala) : acorde;
      if (alturaSiguiente !== pitch && Math.abs(alturaSiguiente - pitch) <= 2 && acordeSiguiente.has(pc(alturaSiguiente))) return null;
    }
    if (window.OrchestralMelodyGenerator?.esApoyaturaDeLaLinea?.(generoDelSolista, pitch, [anterior, siguiente], (clase) => acorde.has(clase))) return null;
    const alAcorde = masCercana(pitch, acorde);
    // NO SE CAMBIA UN PASO POR UNA NOTA REPETIDA (2026-10-18, clásica épica: el motivo Do-Re-Fa sobre Fa salía Do-Do-Fa,
    // nota repetida y salto de 4ª, en el A' de cada frase de la canción). Si a la nota se llegó por grado en un tiempo
    // débil (2 o 4) y la nota del acorde más cercana es justo la anterior, posarla solo cambia un paso por un unísono y
    // deja el salto donde estaba: se queda como nota de paso. Knob: window.SOLISTA_PASO_NO_SE_REPITE = false.
    if (window.SOLISTA_PASO_NO_SE_REPITE !== false && anterior && paso % (spb / 2) !== 0) {
      const alturaAnterior = Math.round(Number(anterior.pitch));
      if (alAcorde === alturaAnterior && Math.abs(pitch - alturaAnterior) <= 2) return null;
    }
    return { altura: alAcorde, porTenida: false };
  }

  // EL POWER CHORD QUE SE DESPLAZA ES EL RIFF (2026-10-24, F3; sonda en rock tras trasladar el riff por grados): lo que
  // seguía corrigiéndose en la rítmica eran power chords del riff sobre el 2º o el 6º grado —la raíz y su quinta en el
  // mismo golpe—, y aquí se movía CADA voz por su lado (raíz al 1 o al ♭3, quinta a la ♭7): el power chord se rompía en
  // una díada de 7ª. En rock el power chord que recorre la escala ES la armonía del momento (los riffs de hard rock y de
  // heavy de los 70): en la rítmica de la familia rock, la díada de quinta del riff se respeta entera. Knob: POWER_CHORD_ES_RIFF = false.
  function esPowerChordDelRiff(pista, genero, nota, notas) {
    if (window.POWER_CHORD_ES_RIFF === false || !/^guitar_rhythm2?$/.test(pista) || !(window.RitmicaDesdePatron && window.RitmicaDesdePatron.esGuitarraElectricaDeBanda(genero))) return false;
    const altura = Math.round(Number(nota.pitch));
    const paso = Math.round(Number(nota.startStep) || 0);
    return notas.some((otra) => otra !== nota && Math.round(Number(otra.startStep) || 0) === paso
      && [5, 7].includes(Math.abs(Math.round(Number(otra.pitch)) - altura)));
  }

  // En asiandub el violín (strings) es una LÍNEA (OrchestralMelodyGenerator, voz secundaria), no un colchón: sus notas
  // largas a semitono del pad se posan como las del solista (ver posaLaTenidaDelExento, 2026-10-25).
  // En balkan el metal de las secciones fuertes canta la MISMA frase que el clarinete y el acordeón (PeriodoDelSolista la escribe
  // en `brass`), pero solo a ellos se les posaba la nota larga: ellos acababan en La y el trombón se quedaba en el Sol♯
  // (2026-12-26, barrido nocturno, pravo-horo: semitono tenido brass+instrument en el 18 % de los compases).
  const VOCES_QUE_CANTAN_LA_LINEA = { asiandub: 'strings', medieval: 'strings', balkan: 'brass' };
  function cuentaComoSolista(pista) {
    return SOLISTAS.test(pista) || VOCES_QUE_CANTAN_LA_LINEA[String((window.state || {}).autoComposerGenre || '').toLowerCase()] === pista;
  }

  // SOBRE UN VAMP, LA SENSIBLE NO SE SOSTIENE (2026-12-26, dubstep riddim). La línea viaja por anclas (linea-sobre-el-vamp.js) y
  // se juzgaba contra el acorde del ancla: con la línea en La, el Fa tenido era «la quinta» y mordía el Fa♯ que el colchón
  // no suelta. Aquí el acorde es el del ancla MÁS la raíz que suena, sin la nota que queda un semitono por debajo de ella.
  function acordeConElVampDebajo(acorde, midiClip, compas) {
    const raicesDelVamp = Array.isArray(midiClip.__raicesDelVamp) ? midiClip.__raicesDelVamp : [];
    const raizQueSuena = raicesDelVamp.length ? Number(raicesDelVamp[Math.min(compas, raicesDelVamp.length - 1)]) : NaN;
    if (!Number.isFinite(raizQueSuena)) return;
    acorde.add(pc(raizQueSuena));
    acorde.delete(pc(raizQueSuena + 11));
  }

  // BALKAN SÍ POSA LA NOTA LARGA (2026-10-19, «el clarinete suena raro, a veces desafina»). Balkan sigue exento de la
  // regla de la parte: la b2 y la 2ª aumentada cortas en el tiempo fuerte SON el hijaz. Lo que chirriaba era otra
  // cosa: medido en el censo, 8 / 27 / 12 notas por canción del clarinete TENIDAS (≥ 4 pasos) a un semitono del
  // acorde del oom-pah — la 4ª sobre la 3ª, la 6ª sobre la 5ª, la b2 contra la raíz del bajo —, en racenica el 23 %
  // de sus notas en la parte. Esa sí se posa, y contra la TRÍADA: la 7ª que apila la escala es en hijaz la 7ª mayor
  // (Do# sobre Re), que el oom-pah no toca y que muerde la raíz del bajo. Knob: window.BALKAN_TENIDA_AL_ACORDE = false.
  // ASIANDUB TAMBIÉN (2026-10-25, el usuario: «asiandub suena fatal y desafinado, por lo menos la cara templo»). Mismo
  // caso: la b2 corta es su idioma, pero el lector `roce` cazaba en 5 de 12 canciones el violín (strings) tenido a
  // semitono del pad en el 16 % de los compases (La♭ largo contra el Sol del acorde), y el dan tranh igual en templo.
  // MEDIEVAL TAMBIÉN (2026-12-03, lector `roce`: ars-nova, organum y trovador con la viola o la voz tenidas a semitono del
  // colchón en el 15-21 % de los compases). Sus voces se cantan sobre el bordón de la tónica mientras el colchón baja al
  // ♭VII: el La largo de la viola contra el Si♭ del acorde. El modo corto sigue libre; la nota larga se posa.
  function posaLaTenidaDelExento(modo, genero) {
    return modo === 'tenidas' && ((genero === 'balkan' && window.BALKAN_TENIDA_AL_ACORDE !== false) || genero === 'asiandub' || genero === 'medieval');
  }

  // EL TEMA ESCRITO CONTRA EL ACORDE SOLO SE COMPRUEBA (2026-11-03, PLAN-DIEZ F3.3). PeriodoDelSolista expone el tema de
  // la partitura eligiendo sus notas fuertes con esta misma regla (juzgarNotasDelTema), y marca el clip. Sobre él, la
  // regla del solista ya no mueve: cuenta lo que movería y lo anota en RedDeFallos. Si anota algo, alguien tocó la
  // altura del tema entre el período y aquí (una pasada de fraseo, la sección que vuelve) o el tema no encontró nota
  // del acorde cerca: las dos cosas son para mirarlas, no para taparlas. revisarTenidas, al final, sigue posando.
  function soloSeComprueba(clip, midiClip, modo) {
    return modo === 'solista' && midiClip.__escritoContraElAcorde === true
      && /^TemaEscrito/.test(String((clip.__compositionTrace || {}).generator || ''));
  }
  function apuntarSiNoCumple(pendientes, contexto, compas) {
    const destino = adondeVaLaNotaDelSolista(contexto);
    if (destino) pendientes.push({ nota: contexto.nota, altura: destino.altura, compas, desde: contexto.pitch });
  }
  function anotarLaComprobacion(pendientes, pista, genero) {
    contadores.temasComprobados += 1;
    if (!pendientes.length) return;
    contadores.temaFueraDelAcorde += pendientes.length;
    const ejemplo = pendientes[0];
    window.RedDeFallos?.anotar(new Error(`${pendientes.length} nota(s) del tema fuera del acorde en ${pista} (${genero}), p. ej. ${ejemplo.desde} → ${ejemplo.altura} en el compás ${ejemplo.compas} del clip`), 'FuerteEsAcorde.comprobar');
  }

  // LA SÉPTIMA MAYOR NO SE SOSTIENE SOBRE UNA TRÍADA (2026-12-03, lector `roce`: country outlaw, semitono tenido en el
  // 17 % de los compases de la segunda voz con el colchón). El acorde real lleva su séptima diatónica, así que la 3ª de
  // la tonalidad cantada sobre el IV (Re♯ sobre Mi mayor) cuenta como nota del acorde y ninguna regla la mira; pero el
  // colchón de country toca la TRÍADA, con la raíz un semitono encima de esa nota: Re♯ de seis pasos contra Mi. Donde el
  // acompañamiento es de tríadas, la séptima mayor tenida sube a la raíz, que es la única nota del acorde que se conoce
  // seguro (por eso corre también en las bandas, donde la revisión de tenidas no entra). El acorde maj7 pedido por la
  // progresión se respeta. Solo country: es donde se midió.
  const GENEROS_DE_TRIADA = /^country$/;
  // …Y LAS CARAS DE SINTE SUCIO SOBRE TRÍADAS (2026-12-28, el usuario en indus-jungle: «en algún cambio de frase parece que
  // desafina un poquitín»). Medido en dos canciones: al entrar el VI (Mi♭ en Sol menor) el hoover se quedaba dos compases
  // repitiendo Re, un semitono bajo la raíz que tienen bajo y colchón, tres veces por canción; y los metales sostenían La contra el
  // Si♭ de la tríada. En un piano esa séptima es color; en un hoover saturado se oye desafinada. Aquí cuentan las tres
  // notas de la tríada, por arriba y por abajo, y desde dos pasos: el motivo repite notas cortas y el roce dura lo mismo.
  const CARAS_DE_SINTE_SOBRE_TRIADAS = /^indusjungle$/;
  const PASOS_DE_NOTA_CORTA_QUE_ROZA = 2;
  function esCaraDeSinteSobreTriadas(genero) {
    return genero === 'fusion' && CARAS_DE_SINTE_SOBRE_TRIADAS.test(String((window.state || {}).autoComposerSongRecipe?.subgenre || ''));
  }
  // La nota corta que sigue por grado a otra altura es de paso y se queda.
  function posarEnLaTriada(midiClip) {
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    const escala = escalaViva();
    if (!raices || !raices.length || !escala) return;
    const spb = pasosPorCompas();
    const pasoDe = (nota) => Math.max(0, Math.round(Number(nota.startStep) || 0));
    const linea = midiClip.notes.filter((nota) => nota && Number.isFinite(Number(nota.pitch))).sort((una, otra) => pasoDe(una) - pasoDe(otra));
    linea.forEach((nota, orden) => {
      const duracion = Math.round(Number(nota.durationSteps ?? nota.duration) || 1);
      const raiz = Number(raices[Math.min(Math.floor(pasoDe(nota) / spb), raices.length - 1)]);
      if (duracion < PASOS_DE_NOTA_CORTA_QUE_ROZA || !Number.isFinite(raiz)) return;
      const altura = Math.round(Number(nota.pitch));
      const siguiente = linea[orden + 1];
      const distancia = siguiente ? Math.abs(Math.round(Number(siguiente.pitch)) - altura) : 0;
      if (duracion < PASOS_DE_NOTA_TENIDA && distancia >= 1 && distancia <= 2) return;
      const tercera = escala.pcs.has(pc(raiz + 3)) ? 3 : 4;
      const quinta = escala.pcs.has(pc(raiz + 7)) ? 7 : 6;
      const triada = new Set([pc(raiz), pc(raiz + tercera), pc(raiz + quinta)]);
      if (triada.has(pc(altura))) return;
      const haciaElAcorde = triada.has(pc(altura + 1)) ? 1 : (triada.has(pc(altura - 1)) ? -1 : 0);
      if (!haciaElAcorde) return;
      nota.pitch = altura + haciaElAcorde;
      contadores.posadasEnLaTriada = (contadores.posadasEnLaTriada || 0) + 1;
    });
  }
  function posarSeptimasMayoresTenidas(midiClip, genero) {
    if (esCaraDeSinteSobreTriadas(genero)) { posarEnLaTriada(midiClip); return; }
    if (!GENEROS_DE_TRIADA.test(genero)) return;
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return;
    const spb = pasosPorCompas();
    // Solo la LÍNEA: en western swing esta pista la toca el piano a acordes, y la séptima mayor de su voicing es suya.
    const notasPorPaso = new Map();
    for (const nota of midiClip.notes) notasPorPaso.set(Math.round(Number(nota && nota.startStep) || 0), (notasPorPaso.get(Math.round(Number(nota && nota.startStep) || 0)) || 0) + 1);
    for (const nota of midiClip.notes) {
      const altura = Math.round(Number(nota && nota.pitch));
      if (!Number.isFinite(altura) || Math.round(Number(nota.durationSteps ?? nota.duration) || 1) < PASOS_DE_NOTA_TENIDA) continue;
      if (notasPorPaso.get(Math.round(Number(nota.startStep) || 0)) > 1) continue;
      // La sensible que resuelve es un adorno, no un roce: si la nota siguiente ya es la raíz, se queda (la «caída
      // ligada» de country, Sol-Fa♯-Fa♯-Sol, salía Sol-Fa♯-Sol-Sol).
      const finDeLaNota = Math.round(Number(nota.startStep) || 0) + Math.round(Number(nota.durationSteps ?? nota.duration) || 1);
      if (midiClip.notes.some((otra) => Math.round(Number(otra.pitch)) === altura + 1 && Math.abs(Math.round(Number(otra.startStep) || 0) - finDeLaNota) <= 2)) continue;
      const compas = Math.floor(Math.max(0, Math.round(Number(nota.startStep) || 0)) / spb);
      const raiz = Number(raices[Math.min(compas, raices.length - 1)]);
      if (!Number.isFinite(raiz) || pc(altura + 1) !== pc(raiz)) continue;
      if (typeof window.calidadForzadaDeAcorde === 'function' && window.calidadForzadaDeAcorde(raiz) === 'maj7') continue;
      nota.pitch = altura + 1;
      contadores.septimasMayoresALaRaiz = (contadores.septimasMayoresALaRaiz || 0) + 1;
    }
  }

  // EL RIFF DE LA RÍTMICA SE ESCRIBE BIEN A LA PRIMERA (2026-11-05, F2 de la partitura vertical). ChugPattern escribe la
  // raíz de la PROGRESIÓN más los grados del riff de la sección (riffPorGrados) y, sin riff, la respuesta al pedal de
  // metal: todo es material compuesto sobre el acorde registrado, igual que el tema. Aquí se le movían las notas de
  // paso del riff una a una (la ♭7 de rock a 6ª, la 2ª a 3ª en el tiempo fuerte: 322 por canción en rock powerpop),
  // y el riff que se oía no era el que se escribió. Ya no se toca.
  // …Y EL RIFF DE LA CANCIÓN (GuitarraDelRiff, riff-de-bajo-de-cancion): la guitarra dobla el riff del bajo y el bajo
  // firma sus notas (__delRiff); corregir una y no la otra rompía el unísono.
  // …Y SU DOBLE (SegundaGuitarraDobla, 2026-11-06): la segunda guitarra copia la punta del riff de la rítmica al
  // unísono; corregir la copia y no el original era el mismo unísono roto (rock: 66 notas por canción).
  function esRiffQueSeRespeta(clip, pista) {
    const generador = String((clip.__compositionTrace || {}).generator || '');
    return (/^guitar_rhythm2?$/.test(pista) && generador === 'ChugPattern') || /^(GuitarraDelRiff|SegundaGuitarraDobla)/.test(generador);
  }

  // Notas que son composición y no se corrigen: el pedal del bajo (bass-line-generator), el riff de la canción en el
  // bajo, y LA APROXIMACIÓN DEL BAJO, que es expresión (2026-11-05, F2): el 09-04 el usuario oyó el A/B y prefirió el
  // cromatismo de paso del bajo («las diatónicas lo aplanan»). El bajo la firma (`__origen: 'aprox'`,
  // BajoOrigenYModo.sellar: a semitono de la raíz o de la siguiente); fuera de los tiempos fuertes se le quitaba
  // igualmente cuando la nota de llegada caía en otra octava (orchestral: 6→5 en el 4, 44 por canción).
  function notaQueSeRespeta(nota, paso) {
    if (nota.__enPedal) { contadores.notasDePedalRespetadas = (contadores.notasDePedalRespetadas || 0) + 1; return true; }
    if (nota.__delRiff) { contadores.notasDelRiffRespetadas = (contadores.notasDelRiffRespetadas || 0) + 1; return true; }
    if (nota.__origen === 'aprox' && (paso % Math.floor((window.STEPS || 16) / 2)) !== 0) { contadores.aproximacionesRespetadas = (contadores.aproximacionesRespetadas || 0) + 1; return true; }
    return false;
  }

  // Retiro 1: lo que la pasada movería en un género que ya escribe bien, contado y anotado con el generador culpable.
  function anotarLoQueMoveria(pendientes, clip, pista, genero) {
    contadores.comprobadosSinMover += 1;
    contadores.notasQueMoveria += pendientes.length;
    if (!pendientes.length) return;
    const ejemplo = pendientes[0];
    window.RedDeFallos?.anotar(new Error(`${pendientes.length} nota(s) fuera del acorde en ${pista} (${genero}), p. ej. ${ejemplo.desde} → ${ejemplo.altura} en el compás ${ejemplo.compas} del clip; generador ${String((clip.__compositionTrace || {}).generator || '?')}`), 'FuerteEsAcorde.soloComprueba');
  }

  // `mirar` (para juzgarNotasDelTema): las notas y las raíces vienen de fuera, no se mueve nada y se devuelve adónde iría
  // cada nota que no cumple ([{ nota, altura }]).
  function aplicar(clip, modo, mirar) {
    const soloSolista = modo === 'solista' || modo === 'tenidas';
    if (window.FUERTE_ES_ACORDE === false || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    const esSolista = cuentaComoSolista(pista);
    // La fanfarria de estas caras no cuenta como solista, pero sostiene igual que él contra el colchón.
    if (modo === 'tenidas' && pista === 'brass' && !mirar && esCaraDeSinteSobreTriadas(String((window.state || {}).autoComposerGenre || '').toLowerCase())) {
      const clipDeMetales = window.midiClips?.[clip.midiClipId];
      if (Array.isArray(clipDeMetales?.notes)) posarSeptimasMayoresTenidas(clipDeMetales, 'fusion');
      return;
    }
    if (soloSolista && !esSolista) return;
    if (!PISTAS.test(pista) && !esSolista) return;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const tenidaBalcanica = posaLaTenidaDelExento(modo, genero);
    if (GENEROS_EXENTOS.test(genero) && !tenidaBalcanica) return;
    const midiClip = mirar ? { notes: mirar.notas, __chordRootPerBar: mirar.raices } : (clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null);
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const soloCuenta = !mirar && !modo && GENEROS_QUE_YA_ESCRIBEN_BIEN.test(genero);
    const soloComprueba = !mirar && (soloCuenta || soloSeComprueba(clip, midiClip, modo) || soloCompruebaElSolista(modo, genero));
    const pendientes = [];
    // EL TEMA SELLADO TAMPOCO SE QUEDA EN EL SEMITONO (2026-10-17, drum and bass): el sello protege la cita del tema de
    // quien la reescribiría, y por eso esta regla se lo saltaba entero. Pero el tema en escala de blues trae su 5ª
    // disminuida y, cantado por el instrumento sobre el IV y alargado por las pasadas de fraseo (Si de 2 pasos → 6-10),
    // muerde a semitono el Si♭ del pad. La revisión de TENIDAS del final (ver revisarTenidas) mira también el clip
    // sellado: solo posa en el acorde la nota larga a un semitono de él; lo demás del tema no se toca.
    const selladoPorElTema = !!midiClip.__songThemeProtegido;
    const esTonadaReal = genero === 'celtic' || /CelticTuneReal/.test(String((clip.__compositionTrace || {}).generator || ''));
    if (esTonadaReal && modo === 'tenidas') return;
    const esDeBanda = typeof window.isBandGenre === 'function' && window.isBandGenre(genero);
    if (modo === 'tenidas' && !mirar) posarSeptimasMayoresTenidas(midiClip, genero);
    if (modo === 'tenidas' && !mirar) window.FuerteEsAcorde.posarElSoloSobreElRiff?.(clip, midiClip, pista, genero);   // solo-sobre-el-riff.js
    if (esDeBanda && modo === 'tenidas') return;   // western swing 12 → 19 %: ver cuadrarNotaDelSolista
    if (selladoPorElTema && modo !== 'tenidas') return;
    if (!mirar && esRiffQueSeRespeta(clip, pista)) { contadores.riffsRespetados = (contadores.riffsRespetados || 0) + 1; return; }
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) { contadores.saltados += 1; return; }
    const escala = escalaViva();
    if (!escala) { contadores.saltados += 1; return; }
    const spb = pasosPorCompas();
    const fuertes = new Set([0, Math.floor(spb / 2)]);
    const acordes = new Map();
    let tocado = false;
    const ordenadas = midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    for (let k = 0; k < ordenadas.length; k += 1) {
      const n = ordenadas[k];
      const pitch = Math.round(Number(n.pitch));
      if (!Number.isFinite(pitch) || n.__grito) continue;   // el grito de dark muerde a propósito (MiedoDeDark)
      const paso = Math.max(0, Math.round(Number(n.startStep) || 0));
      if (notaQueSeRespeta(n, paso)) continue;
      if (bajoQueCaminaLibre(pista, paso, spb, genero)) { contadores.pasosDelBajoRespetados = (contadores.pasosDelBajoRespetados || 0) + 1; continue; }
      const bar = Math.floor(paso / spb);
      const raiz = Number(raices[Math.min(bar, raices.length - 1)]);
      if (!Number.isFinite(raiz)) continue;
      if (!acordes.has(bar)) {
        const acordeDelCompas = acordeReal(raiz, escala, !soloSolista && !esSolista);
        if (tenidaBalcanica) { acordeDelCompas.delete(pc(raiz + 10)); acordeDelCompas.delete(pc(raiz + 11)); }
        if (modo === 'tenidas') acordeConElVampDebajo(acordeDelCompas, midiClip, bar);
        acordes.set(bar, acordeDelCompas);
      }
      const acorde = acordes.get(bar);
      const enAcorde = acorde.has(pc(pitch));
      if (esSolista) {
        const contexto = { nota: n, pitch, paso, acorde, enAcorde, anterior: ordenadas[k - 1], siguiente: ordenadas[k + 1], raices, escala, spb, modo, parteLibre: esTonadaReal || esDeBanda };
        if (mirar || soloComprueba) apuntarSiNoCumple(pendientes, contexto, bar);
        else if (cuadrarNotaDelSolista(contexto)) tocado = true;
        continue;
      }
      if (fuertes.has(paso % spb)) {
        if (!enAcorde && esPowerChordDelRiff(pista, genero, n, ordenadas)) { contadores.powerChordsRespetados += 1; continue; }
        if (!enAcorde && esPasoDelBajoQueCamina(pista, n, pitch, paso, spb, escala, ordenadas.slice(k + 1).find((otra) => Math.round(Number(otra.pitch)) !== pitch))) { contadores.pasosDelBajoRespetados = (contadores.pasosDelBajoRespetados || 0) + 1; continue; }
        if (!enAcorde && soloCuenta) { pendientes.push({ nota: n, altura: masCercana(pitch, acorde), compas: bar, desde: pitch }); continue; }
        if (!enAcorde) { n.pitch = masCercana(pitch, acorde); contadores.notasFuertesMovidas += 1; tocado = true; }
        continue;
      }
      if (enAcorde || escala.pcs.has(pc(pitch))) continue;
      // Cromatismo de paso legítimo: a semitono de la siguiente nota, que sí es del acorde.
      const siguiente = ordenadas[k + 1];
      if (siguiente && Math.abs(Math.round(Number(siguiente.pitch)) - pitch) === 1
          && acorde.has(pc(Number(siguiente.pitch)))) continue;
      if (soloCuenta) { pendientes.push({ nota: n, altura: masCercana(pitch, escala.pcs), compas: bar, desde: pitch }); continue; }
      n.pitch = masCercana(pitch, escala.pcs);
      contadores.notasDebilesMovidas += 1; tocado = true;
    }
    if (mirar) return pendientes;
    if (soloCuenta) { anotarLoQueMoveria(pendientes, clip, pista, genero); return; }
    if (soloComprueba) { anotarLaComprobacion(pendientes, pista, genero); return; }
    if (!tocado) return;
    contadores.clips += 1;
    midiClip.modifiedAt = Date.now();
    const traza = clip.__compositionTrace || {};
    clip.__compositionTrace = Object.assign({}, traza, { fuerteEsAcorde: true });
  }

  /** EL TEMA PREGUNTA ANTES DE ESCRIBIR (2026-11-03, PLAN-DIEZ F3.3). `notas` son las del compás que va a escribir el
   *  tema ({ startStep, pitch, durationSteps }, pasos desde el inicio del compás; puede llevar detrás la primera del
   *  compás siguiente, en el paso 16+), `raices` las del compás y el siguiente. Devuelve las que la regla del solista
   *  movería, con adónde: [{ nota, altura }]. Mismas exenciones por género que la pasada (bandas, celta, modales). */
  function juzgarNotasDelTema(pista, notas, raices) {
    if (!Array.isArray(notas) || !notas.length || !Array.isArray(raices) || !raices.length) return [];
    return aplicar({ trackId: pista || 'lead', __compositionTrace: {} }, 'solista', { notas, raices }) || [];
  }

  /** EL ACOMPAÑAMIENTO PREGUNTA ANTES DE ESCRIBIR (2026-11-05, F2): la misma regla que `aplicar` usa con las pistas que no
   *  son solistas —en el 1 y el 3, nota del acorde (la más cercana)—, para el escritor que la quiera cumplir al escribir
   *  (SymbolicComposer: la contramelodía de cuerdas de soul, 314 notas por canción corregidas después). Mismas
   *  exenciones de pista y de género. Devuelve la altura a escribir (la misma si ya cumple o no le toca). */
  function alturaDelFuerteDeAcompanamiento(pista, altura, raiz) {
    const pistaEnMinusculas = String(pista || '').toLowerCase();
    if (window.FUERTE_ES_ACORDE === false || !PISTAS.test(pistaEnMinusculas) || cuentaComoSolista(pistaEnMinusculas)) return altura;
    if (GENEROS_EXENTOS.test(String((window.state || {}).autoComposerGenre || '').toLowerCase())) return altura;
    if (!Number.isFinite(Number(altura)) || !Number.isFinite(Number(raiz))) return altura;
    const escala = escalaViva();
    if (!escala) return altura;
    const acorde = acordeReal(Number(raiz), escala, true);
    return acorde.has(pc(altura)) ? altura : masCercana(Math.round(altura), acorde);
  }

  function pasosPorCompas() { return window.STEPS || 16; }

  /** EL ESCRITOR SE POSA EN EL ACORDE CON ESTA MISMA REGLA (2026-11-06, PLAN-PARTITURA-VERTICAL F6): lo que `aplicar`
   *  haría después, consultado por quien escribe, con las notas en su sitio final. La pista solista (instrument,
   *  guitar_lead…) con la regla del solista (FraseRealYTema.posarLaFraseEnElAcorde, la de la frase del banco y del
   *  período); el acompañamiento, con la regla entera de la pasada. El riff respetado no se toca. Lo usan la voz
   *  secundaria, la ruta genérica, el giro de la línea en el borde del atril y la vuelta de la sección (esta, solo el
   *  acompañamiento y solo donde la pasada corrige: `soloAcompanamiento`, `soloDondeLaPasadaCorrige`). Lo que aún corrige `aplicar` en el solista de banda tras esto es sobre todo la DURACIÓN: las pasadas de
   *  fraseo alargan la nota después de escribirla (country: 55 notas posadas, intactas de altura y paso, movidas por
   *  la regla de la tenida). */
  function posarAlEscribir(midiClip, pista, raicesPorCompas, opciones = {}) {
    const pistaEnMinusculas = String(pista || '').toLowerCase();
    if (window.FUERTE_ES_ACORDE === false || !midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    if (!Array.isArray(raicesPorCompas) || !raicesPorCompas.length) return;
    if (opciones.clip && esRiffQueSeRespeta(opciones.clip, pistaEnMinusculas)) return;
    if (midiClip.__songThemeProtegido) return;   // la cita del tema la protege su sello, como en la pasada
    // `soloEstas`: la regla se consulta con la línea entera de contexto (la nota de paso mira a la siguiente), pero solo
    // se aplica a esas notas (el giro de la línea en el borde del atril, plegarLineaEnteraSiEsMonofonica).
    if (opciones.soloEstas instanceof Set) {
      const copias = midiClip.notes.map((nota) => ({ ...nota }));
      posarAlEscribir({ notes: copias }, pistaEnMinusculas, raicesPorCompas);
      midiClip.notes.forEach((nota, indice) => { if (opciones.soloEstas.has(nota)) nota.pitch = copias[indice].pitch; });
      return;
    }
    if (opciones.soloDondeLaPasadaCorrige && GENEROS_QUE_YA_ESCRIBEN_BIEN.test(String((window.state || {}).autoComposerGenre || '').toLowerCase())) return;
    if (cuentaComoSolista(pistaEnMinusculas)) {
      if (opciones.soloAcompanamiento) return;
      window.FraseRealYTema?.posarLaFraseEnElAcorde?.(midiClip, pistaEnMinusculas, raicesPorCompas);
      return;
    }
    // El acompañamiento, con la regla entera de `aplicar` (fuerte al acorde, débil fuera de escala a la escala salvo el
    // cromatismo de paso, power chord del riff, paso del bajo que camina), aplicada directamente sobre estas notas.
    aplicar({ trackId: pistaEnMinusculas, __compositionTrace: {} }, undefined, { notas: midiClip.notes, raices: raicesPorCompas });
  }

  function stats() { return Object.assign({ activo: window.FUERTE_ES_ACORDE !== false }, contadores); }

  /** Solo la regla del solista: para el final de la cadena de acabado, cuando el período ya ha escrito la voz. */
  function aplicarSolista(clip) { aplicar(clip, 'solista'); }

  /** Lo último de la cadena: las pasadas de fraseo alargan notas DESPUÉS de aplicarSolista (dnb: un Si de dos pasos
   *  sobre La♭ acaba en seis), y la sección que vuelve trae notas de otra vuelta. Solo la regla de la nota tenida a
   *  un semitono, también sobre el clip sellado por el tema. Knob: window.SOLISTA_TENIDA_AL_FINAL = false. */
  function revisarTenidas(clip) { if (window.SOLISTA_TENIDA_AL_FINAL !== false) aplicar(clip, 'tenidas'); }

  window.FuerteEsAcorde = { aplicar, aplicarSolista, revisarTenidas, juzgarNotasDelTema, alturaDelFuerteDeAcompanamiento, posarAlEscribir, acordeReal, escalaViva, cuentaComoSolista, stats };
})();
