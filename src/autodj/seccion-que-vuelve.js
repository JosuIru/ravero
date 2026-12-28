/**
 * LA SECCIÓN QUE VUELVE, VUELVE — que una canción sea una canción (2026-09-22).
 * ============================================================================
 * Oído del usuario: "siento como que las canciones son A/B, como que se quedan en compases que se
 * repiten y varían pero no componen canciones complejas".
 *
 * MEDIDO antes de escribir nada (lector `tema` sobre el censo de 63 géneros): el motivo del solista
 * vuelve un 20 % de media, y en los géneros con estribillo el primer estribillo reaparece en el
 * siguiente un 8 % en pop, 3 % en bossanova, 9 % en grunge, 21 % en metal. O sea: cada estribillo se
 * COMPONE DE CERO. Hay variación de sobra y no hay memoria — que es exactamente lo que se oye.
 *
 * Lo que ya existía y por qué no basta: `frase-real-y-tema.js` reinserta la CABEZA del primer
 * estribillo (2 compases como mucho, o la mitad del clip) en los siguientes. Eso hace que vuelva un
 * MOTIVO; en un estribillo de 16 compases son justo ese 8-20 % que mide la vara. Aquí vuelve la
 * SECCIÓN entera: lo que el oyente reconoce como "esta parte ya la conozco".
 *
 * CÓMO: en el punto único donde termina de escribirse cada clip, se guardan sus notas por
 * (género · canción · sección · pista · compases). Cuando esa misma sección vuelve a aparecer, el
 * clip recupera esas notas en vez de componerse nuevo, con dos cuidados:
 *   · EL ÚLTIMO COMPÁS es el recién compuesto — la vuelta no es un clon, lleva su variación al
 *     final, que es donde un arreglista la pone (y donde vive la conducción a la sección siguiente).
 *   · TRANSPORTE: si la armonía de esta aparición no es la del original (viaje tonal, modulación),
 *     las notas vuelven trasladadas por la diferencia de TÓNICA (ver raizDelClip), por el camino más corto (±6).
 *
 * EN CLUB, SOLO EL DROP: en un género sin secciones de canción (fases macro) vuelve el pico/drop y el
 * resto sigue mutando — la identidad de la electrónica es esa mutación, no la reexposición.
 *
 * No toca percusión ni bajo: el bajo ya repite por patrón y la batería tiene su propio plan. Y no
 * guarda intro ni outro (aparecen una vez).
 *
 * Knob: window.SECCION_QUE_VUELVE = false. Diagnóstico: window.SeccionQueVuelve.stats().
 */
(function () {
  'use strict';

  const PISTAS = /^(lead|melody|keys|chords|guitar_lead|guitar_rhythm|brass|strings|synth_stab|arp|instrument|flute|winds|organ)$/;
  const SECCIONES_QUE_NO_VUELVEN = /intro|outro/i;
  const contadores = { guardadas: 0, devueltas: 0, transportadas: 0, sinSeccion: 0, faseQueMuta: 0, sinPosicion: 0, figuraReanclada: 0, bajoElTecho: 0, colaRecolocada: 0, compasesEnOtroAcorde: 0 };
  const memoria = new Map();

  function pasosPorCompas() { return window.STEPS || 16; }

  // La sección de ESTE clip: la del arreglo si la hay (Verse 2, Chorus…), y si no la fase macro.
  // Se normaliza quitando el número de aparición: "Chorus 2" y "Chorus" son la misma sección.
  function seccionDelClip(clip) {
    const traza = clip.__compositionTrace || {};
    let nombre = String(traza.section || '');
    let origen = nombre ? 'seccion' : '';
    if (!nombre && typeof window.getArrangementContextForStep === 'function') {
      try {
        const contexto = window.getArrangementContextForStep(Math.round(Number(clip.startBar) || 0) * pasosPorCompas());
        nombre = String(contexto?.section?.name || '');
        if (nombre) origen = 'seccion';
      } catch (e) { nombre = ''; }
    }
    if (!nombre) { nombre = String((window.state || {}).autoComposerMacroPhase || ''); origen = 'fase'; }
    return { nombre: nombre.toLowerCase().replace(/[\s_-]*\d+$/, '').trim(), origen };
  }

  // DÓNDE CAE EL CLIP DENTRO DE SU SECCIÓN (2026-09-29, censo de deephouse: chords+pad con semitono
  // tenido un compás entero, 51 contra 50). La clave no llevaba la posición, y una sección se escribe
  // en clips de 2 compases: TODOS los clips de un verso compartían clave, así que el primero se
  // guardaba y los siguientes del MISMO verso se machacaban con él, fuera cual fuera su acorde.
  // Espiado: el clip del compás 18 (Re menor, bien escrito) volvía con el Do menor del compás 16
  // mientras el pad tocaba Re menor. El verso perdía su progresión y la vuelta no era de sección:
  // era un bucle del primer clip. Sin posición conocida no se devuelve nada (mejor no repetir que
  // repetir lo que no toca).
  function compasDentroDeLaSeccion(clip, origen) {
    const inicioDelClip = Math.round(Number(clip.startBar) || 0);
    if (origen === 'seccion' && typeof window.getArrangementContextForStep === 'function') {
      try {
        const contexto = window.getArrangementContextForStep(inicioDelClip * pasosPorCompas());
        const compas = Number(contexto && contexto.barInSection);
        if (Number.isFinite(compas) && compas >= 0) return Math.round(compas);
      } catch (e) { return null; }
      return null;
    }
    // La fase cuenta en el reloj MUSICAL (apply-macro-structure.js) y el clip en el de
    // REPRODUCCIÓN: pasada la primera vuelta del arreglo el clip quedaba «antes» de su fase y la
    // sección dejaba de volver. Con los relojes juntos (arnés, Node) no cambia nada (2026-10-01).
    const inicioDelClipEnRelojMusical = typeof window.normalizarCompasAlRelojMusical === 'function'
      ? window.normalizarCompasAlRelojMusical(inicioDelClip) : inicioDelClip;
    const inicioDeLaFase = Number((window.state || {}).autoComposerMacroPhaseSinceBar);
    if (!Number.isFinite(inicioDeLaFase) || inicioDelClipEnRelojMusical < inicioDeLaFase) return null;
    return inicioDelClipEnRelojMusical - Math.round(inicioDeLaFase);
  }

  function claveDe(clip, seccion, compases, posicion) {
    const estado = window.state || {};
    return [String(estado.autoComposerGenre || ''), String(estado.autoComposerSongCounter || 0),
      seccion, String(clip.trackId || '').toLowerCase(), compases, posicion].join('|');
  }

  // LA TÓNICA, NO EL PRIMER ACORDE (2026-09-24, panel del usuario en trance: lead "PEOR 16 % fuera").
  // La referencia del transporte era la raíz del PRIMER compás del clip: si la primera vez la sección
  // empezaba en el i (sol) y ahora el clip empieza en el iv (do), la melodía entera volvía +5 st — en
  // otra tonalidad, sin que la canción hubiera modulado. Espiado en directo: las únicas escrituras del
  // lead con notas fuera de la escala viva venían de aquí (grado b2, que no existe ni en el menor natural
  // ni en el armónico), y caían justo en las secciones que vuelven: el segundo drop. El traslado es para
  // cuando cambia la TONALIDAD (viaje tonal, modulación), y eso lo dice el sello de tónica con que el
  // motor escribió el clip (__genRoot), no su primer acorde.
  function raizDelClip(clip, midiClip) {
    const tonica = Number(clip && clip.__genRoot);
      if (Number.isFinite(tonica)) return ((Math.round(tonica) % 12) + 12) % 12;
      const estado = window.state || {};
      const viva = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
      return ((Math.round(viva) % 12) + 12) % 12;
  }

  // EL ACOMPAÑAMIENTO MANTIENE SU FIGURA EN LA SECCIÓN, Y LA ARMONÍA LA MUEVE (2026-09-29).
  // Al poner la posición en la clave (arriba) se destapó que aquel bucle accidental, además de pegar
  // acordes equivocados, hacía algo que SÍ sonaba bien: el montuno, el skank o la figura de cuerdas
  // seguían siendo LA MISMA en todo el verso. Sin él, medido sobre el censo, el ritmo del compás
  // coincide con el de hace 1-8 compases mucho menos (salsa keys 52 % → 25 %, soul strings 50 → 12,
  // country strings 52 → 17): cada clip de 2 compases estrenaba figura. Un acompañante no hace eso:
  // mantiene su figura y la lleva al acorde de cada compás. Aquí, el primer clip de cada sección deja
  // su figura (altura relativa a la raíz de su compás) y los siguientes de esa sección la repiten
  // re-anclada a SUS raíces y cuadrada con la escala viva, como el gancho de acabado-tema-y-gancho.
  // El último compás de cada clip se queda como venga (la variación y la conducción al siguiente).
  // Solo el acompañamiento: el solista y las melodías no se repiten así (un solo improvisado que
  // vuelve cada dos compases es un bucle, no un riff).
  const PISTAS_DE_ACOMPANAMIENTO = /^(keys|chords|guitar_rhythm|strings|synth_stab|arp|organ)$/;
  const figuras = new Map();

  function raicesDelClip(midiClip) {
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar.map(Number) : null;
    return raices && raices.length && raices.every(Number.isFinite) ? raices : null;
  }

  // EL ÚLTIMO COMPÁS EN LA OCTAVA DE LA VUELTA (2026-10-20, PLAN-DIEZ F6.2; vara de octava partida en el scratchpad de la
  // sesión 9efe5cb1). El cuerpo vuelve en la octava de la PRIMERA vez y el último compás se queda como lo dejó la cadena
  // ESTA vez, y entre una y otra las pasadas de registro (registro negociado, reparto por rol, atril por sección) pueden
  // haber elegido octavas distintas: medido en 7 géneros de banda × 3 canciones, el 24 % de los clips de acompañamiento
  // saltaba ≥10 semitonos en su último compás (3,6 % sin esta pasada). Lo recién compuesto sigue siendo la variación,
  // solo que en la octava del cuerpo: se traslada por octavas hasta la mediana más cercana. Knob: window.COLA_EN_LA_OCTAVA_DE_LA_VUELTA = false.
  function colaEnLaOctavaDelCuerpo(cola, cuerpo, pista) {
    if (window.COLA_EN_LA_OCTAVA_DE_LA_VUELTA === false || !cola.length || !cuerpo.length) return cola;
    const mediana = (notas) => { const alturas = notas.map((nota) => Number(nota.pitch)).filter(Number.isFinite).sort((a, b) => a - b); return alturas[Math.floor((alturas.length - 1) / 2)]; };
    const traslado = 12 * Math.round((mediana(cuerpo) - mediana(cola)) / 12);
    if (!traslado) return cola;
    const alturasDeLaCola = cola.map((nota) => Number(nota.pitch) + traslado);
    if (Math.min(...alturasDeLaCola) < 28 || Math.max(...alturasDeLaCola) > 96) return cola;
    // NI FUERA DEL ATRIL (2026-10-27, espiado en funkrock): el piano a dos manos del compás recién compuesto (41-72) bajaba
    // entero −12 para acercar su mediana a la del cuerpo y la mano izquierda acababa en 29, bajo el bajo (28-49). Mismo
    // margen que enLaOctavaDelAtril: una quinta por fuera de la ventana efectiva, no más.
    const ventanaDeHoy = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[String(pista || '').toLowerCase()];
    if (Array.isArray(ventanaDeHoy) && Number.isFinite(Number(ventanaDeHoy[0])) && Number.isFinite(Number(ventanaDeHoy[1]))
        && (Math.min(...alturasDeLaCola) < Number(ventanaDeHoy[0]) - 7 || Math.max(...alturasDeLaCola) > Number(ventanaDeHoy[1]) + 7)) return cola;
    contadores.colaRecolocada += 1;
    return cola.map((nota) => ({ ...nota, pitch: Number(nota.pitch) + traslado }));
  }

  // LA FIGURA QUE VUELVE SE CUADRA CONTRA EL ACORDE, NO SOLO CONTRA LA ESCALA (2026-11-05, trance anthem: tras modular de
  // Sol menor a Mi menor armónica, el arpegio Sol-Si♭-Re de la primera vez volvía como Sol-Si-Re♯ —tríada AUMENTADA— porque
  // el cuadre a la escala viva subía el Re, que no está en Mi armónica, al Re♯: 18 compases·pista en una canción). Una
  // nota que es del acorde de destino se queda; si no lo es pero está en la escala, también; si no está en ninguno, va a
  // la nota del acorde más cercana (la calidad del acorde la da acordeDiatonicoDesde, la de todos los escritores).
  function cuadrarEnElAcorde(altura, raizDestino, cuadrarALaEscala, clasesDeLaEscala) {
    const clase = (valor) => ((Math.round(valor) % 12) + 12) % 12;
    const acordeDesde = window.UtilesDeClipMidi && window.UtilesDeClipMidi.acordeDiatonicoDesde;
    if (!Number.isFinite(Number(raizDestino)) || typeof acordeDesde !== 'function') return cuadrarALaEscala(altura);
    const calidad = acordeDesde(Number(raizDestino), null, null) || {};
    const delAcorde = new Set([0, calidad.tercera, calidad.quinta].filter(Number.isFinite).map((intervalo) => clase(Number(raizDestino) + intervalo)));
    if (delAcorde.has(clase(altura)) || (clasesDeLaEscala && clasesDeLaEscala.has(clase(altura)))) return altura;
    for (const distancia of [1, 2]) for (const sentido of [-1, 1]) {
      if (delAcorde.has(clase(altura + sentido * distancia))) return altura + sentido * distancia;
    }
    return cuadrarALaEscala(altura);
  }
  function clasesDeLaEscalaViva(tonica, intervalos) {
    return Array.isArray(intervalos) && intervalos.length ? new Set(intervalos.map((intervalo) => ((Math.round(tonica + intervalo) % 12) + 12) % 12)) : null;
  }

  // LO QUE VUELVE TAMBIÉN ESQUIVA A QUIEN CANTA (2026-12-28, lector roce: deep house «soulful», chords+lead con semitono
  // tenido en 9 de 50 compases). El escritor de los acordes tenidos ya cede a la melodía, pero su esquive se perdía AQUÍ:
  // espiado con una trampa en las notas del clip, escribía Fa3-Si♭3-Re4-Sol4 sobre Si♭ (nada que roce) y esta pasada lo
  // cambiaba por la figura de la sección —el Rem7 del primer clip, Fa3-La3-Re4-Do5— re-anclada a Si♭: su 7.ª (Do5) baja
  // a La♭4, que no es del acorde ni de la escala, y cuadrarEnElAcorde la lleva a la nota del acorde más cercana, el Si♭4,
  // doblado justo encima del La4 que el gancho deja cinco pasos (Do5-La4-Si♭4). Por eso callar la voz en el escritor no
  // cambiaba una nota: la voz doblada nacía después. La figura y la vuelta copian notas de OTRO compás, escritas contra
  // otra melodía o contra ninguna; si el clip es de un escritor que esquiva con esa regla (lleva su sello y sigue siendo
  // suyo: los acordes y teclas de RitmicasDeGenero y el stab de house), lo que vuelve pasa por la misma regla con lo que
  // se canta AHORA en sus compases (RitmicasDeGenero.esquivarAQuienCanta). Los demás escritores con sello (colchones,
  // rítmica de banda) esquivan entrando flojos y aquí no se tocan: no está medido en sus géneros.
  // Sin ancla: el período del solista envuelve el nombre («PeriodoDelSolista(AcordesSostenidos)», espiado en soulful: con
  // el ancla volvían los 9 compases de roce).
  const ESCRITORES_QUE_CALLAN_LA_VOZ_QUE_MUERDE = /(AcordesSostenidos|AcompAcoplado|FusionAcoplado|HouseStab)/;
  function sinMorderAQuienCanta(notas, clip, midiClip) {
    const esquivar = window.RitmicasDeGenero && window.RitmicasDeGenero.esquivarAQuienCanta;
    const escritorDelClip = String((clip.__compositionTrace || {}).generator || '');
    if (midiClip.__esquivaMelodia !== true || !ESCRITORES_QUE_CALLAN_LA_VOZ_QUE_MUERDE.test(escritorDelClip) || typeof esquivar !== 'function') return notas;
    const esquive = esquivar(notas, { trackId: clip.trackId, compasInicial: Math.round(Number(clip.startBar) || 0), pasosPorCompas: pasosPorCompas() });
    contadores.vocesQueMuerden = (contadores.vocesQueMuerden || 0) + esquive.calladas;
    return esquive.notas;
  }

  function aplicarFiguraDeLaSeccion(clip, midiClip, seccion, compases, posicion) {
    const pista = String(clip.trackId || '').toLowerCase();
    // EL LEAD DE LA ELECTRÓNICA ES UN RIFF, NO UN SOLO (2026-09-29, el usuario sobre dark: "en su día
    // tenía una dramaturgia más elaborada… ahora se me quedan un poco descompuestas"). Medido en 5
    // canciones: la figura del lead volvía exacta a 2/4/8 compases el 55 % de las veces esta mañana y
    // el 29 % tras quitar el bucle accidental (8495ddf1), que también le daba memoria al lead. En la
    // electrónica el lead es el gancho que vuelve; en jazz, blues o flamenco improvisa, y ahí no se toca.
    // `instrument` NO: en techno es el proceso isorrítmico (talea/color polimétricos, 09-16), que no
    // repite por compás a propósito — medido, pasaba de 0 % a 30 % de repetición con él dentro.
    const leadDeElectronica = (/^(lead|melody)$/.test(pista))
      && typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(String((window.state || {}).autoComposerGenre || ''));
    // SOLO EN DARK (2026-10-18, boletín: house «saltarina» en las tres canciones, 25 % de paso). La figura nació por dark
    // («descompuestas»), donde el lead es un ostinato que tiene que volver idéntico. En el resto de la electrónica el lead
    // sale del banco de frases escrito en la TONALIDAD, y re-anclarlo a la raíz de cada compás (y cuadrarlo a la escala)
    // le partía el dibujo: espiado en house 1, el gancho 76-81-76-74-72-74-72-69 volvía como La-Re-La-Re a cuartas.
    // Medido en 8 electrónicos × 3 canciones sin ella: paso 28,5 → 32,3 % (house 25 → 34, dnb 26 → 42), sin resolver
    // 12,4 → 11,5 %, roces sin resolver 8 → 5, y la memoria no se pierde (sin motivo 3 → 2, tema citado 39 → 40): el
    // gancho ya vuelve por su cuenta. Dark la conserva (sin ella su paso caía 16 → 10). Trasladarla por grados de la
    // escala o dejarla fija en la tonalidad se probó y salió peor. Knob: window.FIGURA_DEL_LEAD_SOLO_EN_DARK = false.
    const generoDeLaFigura = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const leadQueGuardaFigura = leadDeElectronica && (window.FIGURA_DEL_LEAD_SOLO_EN_DARK === false || generoDeLaFigura === 'dark');
    if (!PISTAS_DE_ACOMPANAMIENTO.test(pista) && !leadQueGuardaFigura) return false;
    // EL TEMA DEL CLUB YA TRAE SU MEMORIA (2026-10-13, docs/PLAN-CLUB-VIVO-2026-10-13.md). En el break y el
    // drop del club el lead canta el período de la partitura (PeriodoDelSolista, `historiaDelClub`): A A' B ·
    // A A'' B' cadencia. Re-anclarle la figura del primer clip en cada clip de dos compases lo partía en
    // «figura · compás del tema · figura…» — espiado en house: el drop salía con 86-93 en vez del tema en
    // 74-81. Aquí vuelve el período, no la figura. La vuelta del segundo drop (más abajo) sigue intacta.
    if (leadDeElectronica && (clip.__compositionTrace || {}).historiaDelClub) return false;
    const raicesAhora = raicesDelClip(midiClip);
    if (!raicesAhora) return false;
    const claveFigura = claveDe(clip, seccion, compases, 'figura');
    const figura = figuras.get(claveFigura);
    if (!figura) {
      if (figuras.size > 400) figuras.clear();   // sin fugas entre sesiones
      figuras.set(claveFigura, { notas: midiClip.notes.map((nota) => ({ ...nota })), raices: raicesAhora, posicion });
      return false;
    }
    if (figura.posicion === posicion) return false;
    const pasos = pasosPorCompas();
    // Del clip fuente se usa todo menos su último compás, que era su propia variación.
    const compasesDeFigura = Math.max(1, compases > 1 ? compases - 1 : 1);
    const pasosDelUltimo = (compases - 1) * pasos;
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const cuadrar = (altura) => (intervalos && typeof window.quantizeToGenreScale === 'function'
      ? window.quantizeToGenreScale(altura, tonica, intervalos) : altura);
    const nuevas = [];
    const yaPuestas = new Set();
    // LA COLA VACÍA ES UN ACORDE TENIDO, NO UN SILENCIO (2026-10-27, censo AUSENCIAS en house: chords «sin notas» en los
    // compases impares de todo el groove, 29 compases desnudos → 17 con el sostén apagado, 10 → 0 con esta pasada apagada).
    // sostenerElPadEnVezDeReatacar ya había fundido el acorde del segundo compás dentro del primero (una nota de 32 pasos),
    // así que el último compás del clip no tiene ataques propios; aquí la figura se recortaba al compás y la «cola» que
    // debía llenar el último venía vacía: medio clip mudo, y en la electrónica el colchón ligado suena lo que dura la
    // nota. Si el clip actual no tiene nada escrito en su último compás, lo que sostenía puede seguir sosteniendo hasta
    // el final del clip (la cola solo está vacía cuando el acorde era el mismo: dos voicings distintos no se funden).
    const colaVacia = !midiClip.notes.some((nota) => (Number(nota.startStep) || 0) >= pasosDelUltimo);
    for (let compas = 0; compas < (compases > 1 ? compases - 1 : compases); compas += 1) {
      const compasFuente = compas % compasesDeFigura;
      const raizFuente = figura.raices[Math.min(compasFuente, figura.raices.length - 1)];
      const raizDestino = raicesAhora[Math.min(compas, raicesAhora.length - 1)];
      const traslado = ((Math.round(raizDestino - raizFuente) % 12) + 18) % 12 - 6;   // camino más corto
      for (const nota of figura.notas) {
        const paso = Number(nota.startStep) || 0;
        if (Math.floor(paso / pasos) !== compasFuente) continue;
        const altura = cuadrarEnElAcorde(Math.round(Number(nota.pitch) + traslado), raizDestino, cuadrar, clasesDeLaEscalaViva(tonica, intervalos));
        const inicio = compas * pasos + (paso % pasos);
        const huella = inicio + ':' + altura;
        if (yaPuestas.has(huella)) continue;   // dos voces que el cuadre junta en la misma altura
        yaPuestas.add(huella);
        // La duración no cruza al compás siguiente: allí puede haber otro acorde. Salvo hacia una cola vacía (arriba).
        const tope = (colaVacia && compas === compases - 2) ? compases * pasos : (compas + 1) * pasos;
        const duracion = Math.max(1, Math.min(Number(nota.durationSteps) || 1, tope - inicio));
        nuevas.push({ ...nota, pitch: altura, startStep: inicio, durationSteps: duracion });
      }
    }
    // …Y EN EL TIEMPO FUERTE, NOTA DEL ACORDE (2026-11-06, F6): cuadrarEnElAcorde deja la nota de la escala aunque no
    // sea del acorde (el Do sobre Sol en el 1), y FuerteEsAcorde.aplicar la movía después (cuerdas: decenas por
    // canción en latin y salsa). Al acompañamiento, la regla entera de la pasada; al lead que guarda figura, no.
    window.FuerteEsAcorde?.posarAlEscribir?.({ notes: nuevas }, pista, raicesAhora, { clip, soloAcompanamiento: true, soloDondeLaPasadaCorrige: true });
    if (nuevas.length < 2) return false;
    dentroDelAmbitoOriginal(nuevas, figura.notas);
    enLaOctavaDelAtril(nuevas, pista);
    const figuraEnElBanco = sobreElSueloDelBanco(nuevas, pista);   // la figura re-anclada tampoco baja del instrumento (12-28)
    const cola = compases > 1 ? colaEnLaOctavaDelCuerpo(midiClip.notes.filter((nota) => Number(nota.startStep) >= pasosDelUltimo), figuraEnElBanco, pista) : [];
    midiClip.notes = sinMorderAQuienCanta(figuraEnElBanco, clip, midiClip).concat(cola).sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    contadores.figuraReanclada += 1;
    const traza = clip.__compositionTrace || {};
    clip.__compositionTrace = Object.assign({}, traza, { figuraDeSeccion: seccion });
    return true;
  }

  // LA VUELTA NO SE SALE DEL TECHO DEL SINTE (2026-10-14). En house el segundo drop vuelve trasladado por el viaje
  // tonal (hasta +6) y el lead acababa en 85-97: medido con un espía por pasada, esta era la que dejaba las notas del
  // lead por encima de 84 en las cuatro canciones que aún se pasaban. Al sonar, direccion-seria baja cada nota de
  // síntesis >84 una octava, nota a nota: la frase del clímax saltaba de octava a mitad. Si la frase trasladada pasa
  // del techo, vuelve por el otro lado (traslado −12: misma tonalidad, una octava abajo), ENTERA. Solo voces sin
  // ventana de banco (los sintes); un banco muestreado tiene su propio registro. Knob: VUELTA_BAJO_EL_TECHO = false.
  function trasladoBajoElTecho(notas, traslado, pista) {
    if (window.VUELTA_BAJO_EL_TECHO === false || !notas.length) return traslado;
    const techo = window.DireccionSeria?.techoDelSinte?.() ?? Infinity;
    if (!Number.isFinite(techo)) return traslado;
    const utiles = window.UtilesDeClipMidi || {};
    const banco = typeof utiles.bancoEfectivoDePista === 'function' ? utiles.bancoEfectivoDePista(pista) : null;
    if (banco && typeof utiles.ventanaRegistroDeBanco === 'function' && utiles.ventanaRegistroDeBanco(banco)) return traslado;
    const alturas = notas.map((nota) => Number(nota.pitch)).filter(Number.isFinite);
    if (!alturas.length || Math.max(...alturas) + traslado <= techo) return traslado;
    contadores.bajoElTecho += 1;
    return traslado - 12;
  }

  // EN LA OCTAVA DEL ATRIL DE HOY (2026-10-26, censo BARRO-GRAVE en asiandub tabla-step: el cello de la 2.ª voz a 41-56
  // con su ventana de atril en 52-66, el pad de dub y el sub debajo). Tanto la figura de la sección como la vuelta copian
  // notas memorizadas en OTRO momento (otra sección, otra ventana) y las reanclan por la raíz, sin mirar el registro:
  // deshacían el pliegue por atril que ya había pasado (medido: con SECCION_QUE_VUELVE=false la cuerda salía en 51-80;
  // con él, en 41-68, y el sondeo del pliegue veía el clip en 53-61 y al final de la cadena en 49-56). El bloque ENTERO
  // se lleva a la octava que más notas deja dentro de la ventana efectiva publicada para la pista: misma tonalidad,
  // mismo contorno, y el atril sigue siendo el último dueño del registro. Devuelve el traslado aplicado.
  // EL TRASLADO NO SACA NINGUNA NOTA DEL ÁMBITO DEL BLOQUE ORIGINAL (2026-10-27, espiado en soul y funkrock): el camino
  // corto por raíz (±6) mueve el bloque entero hasta un tritono, y la mano izquierda del piano (38-50) acababa en 32,
  // bajo el bajo. La nota que se sale del ámbito que tenía el bloque guardado (con una quinta de margen) vuelve por la
  // otra octava: misma clase, mismo acorde, cada mano en su sitio.
  function dentroDelAmbitoOriginal(notas, original) {
    const alturas = original.map((nota) => Number(nota.pitch)).filter(Number.isFinite);
    if (!alturas.length) return notas;
    const suelo = Math.min(...alturas) - 5;
    const techo = Math.max(...alturas) + 5;
    for (const nota of notas) {
      const altura = Number(nota.pitch);
      if (!Number.isFinite(altura)) continue;
      if (altura < suelo && altura + 12 <= techo) nota.pitch = altura + 12;
      else if (altura > techo && altura - 12 >= suelo) nota.pitch = altura - 12;
    }
    return notas;
  }
  function enLaOctavaDelAtril(notas, pista) {
    const ventanaDeHoy = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[String(pista || '').toLowerCase()];
    if (!Array.isArray(ventanaDeHoy) || !Number.isFinite(Number(ventanaDeHoy[0])) || !Number.isFinite(Number(ventanaDeHoy[1]))) return 0;
    const [sueloDeHoy, techoDeHoy] = ventanaDeHoy.map(Number);
    const alturas = notas.map((nota) => Number(nota.pitch)).filter(Number.isFinite);
    if (!alturas.length) return 0;
    // SIN SACAR UNA MANO DEL ATRIL (2026-10-27, espiado en funkrock): el piano a dos manos abarca 41-72 con la ventana
    // en 48-63; la octava «con más notas dentro» era −12 (cuatro dentro en vez de tres) y mandaba la mano izquierda a
    // 29, por debajo del bajo (28-49). Una octava que deja la nota más grave a más de una quinta bajo el suelo, o la más
    // aguda a más de una quinta sobre el techo, no se considera: mejor el bloque donde lo dejó su generador.
    // EL ESTRIBILLO QUE SUBIÓ NO SE DEVUELVE AL ATRIL (2026-11-26, juez: slow-bossa CUMBRE-PLANA). EstribilloSube coloca
    // el estribillo POR ENCIMA del verso a propósito, y la vuelta lo guarda ya subido (sello __estribilloSube). Aquí la
    // octava «con más notas dentro» lo bajaba otra vez a la ventana del verso: el segundo estribillo de slow-bossa se
    // escribía a 76-81 y sonaba a 62-69, bajo un verso de 79. Esa altura es la del estribillo: se queda.
    if (notas.filter((nota) => nota && nota.__estribilloSube).length * 2 > notas.length) { contadores.estribillosQueSubieron = (contadores.estribillosQueSubieron || 0) + 1; return 0; }
    const masGrave = Math.min(...alturas);
    const masAguda = Math.max(...alturas);
    let mejorOctava = 0; let mejorDentro = -1;
    for (const octava of [0, 12, -12, 24, -24]) {
      if (octava && (masGrave + octava < sueloDeHoy - 7 || masAguda + octava > techoDeHoy + 7)) continue;
      const dentro = alturas.filter((altura) => altura + octava >= sueloDeHoy && altura + octava <= techoDeHoy).length;
      if (dentro > mejorDentro) { mejorDentro = dentro; mejorOctava = octava; }
    }
    if (mejorOctava) for (const nota of notas) if (Number.isFinite(Number(nota.pitch))) nota.pitch = Number(nota.pitch) + mejorOctava;
    return mejorOctava;
  }

  // LO QUE VUELVE NO BAJA DEL INSTRUMENTO QUE LO TOCA (2026-12-28, censo de 6 canciones, lector registro-del-banco: en
  // salsa chachachá 18/578 notas de `strings` a 49-52 bajo el violín de la charanga, que empieza en Sol3 (55); mambo 4/438;
  // en jungle raggajungle 8 de sus 12/1072). CuerpoDelColchon ya escribe y guarda la primera vez dentro del banco
  // (sueloDelCuerpoEn), pero la figura de la sección y la vuelta llevan ese bloque al acorde de AHORA por el camino más
  // corto (hasta un tritono abajo) y solo miran el ámbito del bloque guardado, con una quinta de margen. Espiado en
  // chachachá: el clip del compás 28 entraba aquí a 56-66 y salía a 52-66, con el Mi3 a solas en dos golpes, y el 37
  // entero a 49-54; el sampler subía después cada nota suelta una octava y partía la frase. Mismo suelo que el cuerpo (el
  // grave muestreado del banco): el compás en que la voz de arriba queda bajo el banco sube ENTERO una octava (la frase
  // no se parte), y la voz de relleno que no cabe sube una octava si queda por debajo de la de arriba; si no, ese golpe
  // suena con una voz menos. Se respetan los 2 st que el sampler estira sin plegar. Solo el acompañamiento (el solista
  // tiene su atril). Medido después: chachachá 0/554, mambo 0/387, raggajungle 4/1056 (los 4, en el compás recién
  // compuesto del clip, que no pasa por aquí).
  const SEMITONOS_QUE_EL_BANCO_ESTIRA = 2;
  function sobreElSueloDelBanco(vueltas, pista) {
    if (!PISTAS_DE_ACOMPANAMIENTO.test(pista)) return vueltas;
    const graveDelBanco = Number(window.CuerpoDelColchon?.graveDelBancoEn?.(pista));
    if (!Number.isFinite(graveDelBanco)) return vueltas;
    const suelo = graveDelBanco - SEMITONOS_QUE_EL_BANCO_ESTIRA;
    const alturaDe = (nota) => Math.round(Number(nota.pitch));
    if (!vueltas.some((nota) => alturaDe(nota) < suelo)) return vueltas;
    const pasoDe = (nota) => Math.round(Number(nota.startStep) || 0);
    const cimaDelGolpe = () => {
      const cimas = new Map();
      for (const nota of vueltas) if (Number.isFinite(alturaDe(nota))) cimas.set(pasoDe(nota), Math.max(cimas.get(pasoDe(nota)) ?? -Infinity, alturaDe(nota)));
      return cimas;
    };
    const compasesBajoElBanco = new Set();
    for (const [paso, cima] of cimaDelGolpe()) if (cima < suelo) compasesBajoElBanco.add(Math.floor(paso / pasosPorCompas()));
    for (const nota of vueltas) if (compasesBajoElBanco.has(Math.floor(pasoDe(nota) / pasosPorCompas()))) nota.pitch = alturaDe(nota) + 12;
    const cimas = cimaDelGolpe();
    const ocupadas = new Set(vueltas.map((nota) => `${pasoDe(nota)}:${alturaDe(nota)}`));
    const dentro = vueltas.filter((nota) => {
      if (!(alturaDe(nota) < suelo)) return true;
      const octavaArriba = alturaDe(nota) + 12;
      if (octavaArriba >= cimas.get(pasoDe(nota)) || ocupadas.has(`${pasoDe(nota)}:${octavaArriba}`)) return false;
      ocupadas.add(`${pasoDe(nota)}:${octavaArriba}`);
      nota.pitch = octavaArriba;
      return true;
    });
    contadores.sobreElSueloDelBanco = (contadores.sobreElSueloDelBanco || 0) + 1;
    return dentro;
  }

  const PISTAS_DE_SOLISTA = /^(lead|melody|guitar_lead)$/;
  /** ¿Es el clip que cierra su sección? Sin arreglo que lo diga (fases de club) se trata como cierre: su último compás sigue siendo nuevo. */
  function cierraLaSeccion(clip, origen, compases) {
    if (origen !== 'seccion' || typeof window.getArrangementContextForStep !== 'function') return true;
    try {
      const contexto = window.getArrangementContextForStep(Math.round(Number(clip.startBar) || 0) * pasosPorCompas());
      const quedan = Number(contexto && contexto.barsLeftInSection);
      return !Number.isFinite(quedan) || quedan <= compases;
    } catch (e) { return true; }
  }

  // LA ANTICIPACIÓN ES DE ESTA VUELTA (2026-11-03, montuno de salsa): la nota que adelanta el acorde siguiente depende
  // de lo que viene DESPUÉS, no de la sección; la memorizada adelantaba el acorde de la primera vez. Cada golpe
  // anticipado de la vuelta toma la clase de altura del recién compuesto en ese mismo paso, en su octava.
  function anticiparComoAhora(vueltas, midiClip) {
    const anticipadasAhora = new Map();
    for (const nota of midiClip.notes) if (nota.__anticipaElAcorde) anticipadasAhora.set(Math.round(Number(nota.startStep)), Math.round(Number(nota.pitch)));
    for (const nota of vueltas) {
      const ahora = anticipadasAhora.get(Math.round(Number(nota.startStep)));
      if (!Number.isFinite(ahora)) continue;
      const salto = ((((ahora - Math.round(Number(nota.pitch))) % 12) + 18) % 12) - 6;
      nota.pitch = Math.round(Number(nota.pitch)) + salto;
      nota.__anticipaElAcorde = true;
    }
  }

  function guardarEnMemoria(clave, midiClip, raiz, provisional, compasDeOrigen) {
    memoria.set(clave, { notas: midiClip.notes.map((nota) => ({ ...nota })), raiz, raices: raicesDelClip(midiClip), provisional, compasDeOrigen });
  }

  // EL TEMA TAMBIÉN ES DE LA SECCIÓN (2026-11-30, perfil contra 874 canciones de pop: sus frases vuelven exactas en el
  // 76 %; en Ravero, 33 %, y en raggamuffin, disco o blues, 0). Espiado en raggamuffin: los clips donde cae el tema de
  // la canción salían de aquí sin guardarse, así que su posición no tenía memoria; en la segunda estrofa, donde el
  // tema cae en otros compases, esa posición se componía de cero. Ahora el clip del tema deja sus notas en la memoria
  // (sin tocarlo) y la vuelta de la sección las encuentra; si es el clip de AHORA el que lleva el tema, se queda como está.
  function recordarElTema(clave, guardado, midiClip, raiz, compasDeEsteClip) {
    if (!guardado || guardado.compasDeOrigen === compasDeEsteClip) {
      guardarEnMemoria(clave, midiClip, raiz, false, compasDeEsteClip);
      if (!guardado) contadores.guardadas += 1;
    }
    return false;
  }

  // EL SOLISTA QUE SE REFRESCA VUELVE A SU PRIMERA VERSIÓN, COMO EL RESTO (2026-12-01). El 11-30 se probó que el solista
  // renovara su memoria al pasar otra vez por su propio compás (el estribillo de pop subía en un refresco posterior y la
  // primera versión lo aplanaba). Era por la voz cantada, que ya no pasa por aquí; en los demás, renovar la memoria en
  // cada refresco dejaba el clip a merced de lo que trajera cada pasada: juez nocturno, línea saltarina en cinematic
  // y cola reciclada en asiandub oan. Retirado: pop, metal, bossa y rock siguen con su estribillo arriba.

  // LA ÚLTIMA VEZ, CADA FRASE CIERRA DISTINTO (2026-12-01, juez nocturno: tres caras con el final reciclado tras la vuelta
  // entera de la voz). Espiado en jazz balada y funk pfunk: la forma es estrofa · solo · estrofa, o estribillo · … ·
  // estribillo, y la segunda aparición es también el final de la canción: 16-32 compases de solista sin una figura nueva
  // hasta el outro. La aparición que cierra la canción (y cualquiera desde la tercera) conserva la cabeza de cada frase
  // de cuatro compases —se reconoce— y estrena su último compás, que es donde un cantante adorna cuando ya la ha cantado.
  // Medido contra el pop real en 12 canciones: las frases que vuelven exactas siguen en el 67 % de mediana. Probado y
  // descartado: estrenar uno de cada dos compases desde la tercera vez (rnb caía del 35 al 12 % de frases exactas).
  const COMPASES_POR_FRASE = 4;
  function cierraFraseDeUnaVueltaTardia(clip, origen, compases) {
    if (origen !== 'seccion' || typeof window.getArrangementContextForStep !== 'function') return false;
    try {
      const contexto = window.getArrangementContextForStep(Math.round(Number(clip.startBar) || 0) * pasosPorCompas());
      const secciones = (contexto && contexto.plan && contexto.plan.sections) || [];
      const sinNumero = (nombre) => String(nombre || '').toLowerCase().replace(/[\s_-]*\d+$/, '').trim();
      const nombreDeEsta = sinNumero(contexto.section && contexto.section.name);
      const esLaMisma = (seccion) => sinNumero(seccion && seccion.name) === nombreDeEsta;
      const esTerceraOMas = secciones.slice(0, Number(contexto.sectionIndex)).filter(esLaMisma).length >= 2;
      const vuelveMasTarde = secciones.slice(Number(contexto.sectionIndex) + 1).some(esLaMisma);
      return (esTerceraOMas || !vuelveMasTarde) && (Math.round(Number(contexto.barInSection)) + compases) % COMPASES_POR_FRASE === 0;
    } catch (e) { return false; }
  }

  // Cuántos compases del clip vuelven de la memoria (el resto es lo recién compuesto: la variación del final).
  // …EN EL SOLISTA, SOLO AL FINAL DE LA SECCIÓN (2026-11-30, mismo perfil). La sección se escribe en clips de dos compases,
  // así que «el último compás, nuevo» era uno de cada dos: la estrofa que volvía traía media melodía estrenada y ninguna
  // frase entera llegaba a repetirse. Un cantante repite la estrofa y varía el final; la voz vuelve entera salvo en el
  // clip que cierra la sección. El acompañamiento sigue como estaba (su último compás conduce al acorde siguiente).
  function compasesQueVuelven(clip, pista, origen, compases) {
    return PISTAS_DE_SOLISTA.test(pista) && !cierraLaSeccion(clip, origen, compases) && !cierraFraseDeUnaVueltaTardia(clip, origen, compases) ? compases : compases - 1;
  }

  function recordarODevolver(clip) {
    if (window.SECCION_QUE_VUELVE === false || !clip) return false;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS.test(pista)) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    // EL CLIP QUE LLEVA EL TEMA NO SE TOCA, PERO SE RECUERDA (2026-11-30, ver más abajo «EL TEMA TAMBIÉN ES DE LA SECCIÓN»).
    const llevaElTema = Boolean(midiClip.__songThemeProtegido);
    if (midiClip.__soloPrestado === true) return false;   // el solo que pide el oyente ni vuelve ni se recuerda (ver dirigir-la-banda.js, «EL SOLO PRESTADO»)
    // La tonada real ya vuelve sola (AABB por compás absoluto): "devolver" la sección pegaba un compás de
    // OTRA vuelta de la tonada delante del de ahora y partía la frase (gavotte, 11-16).
    if (window.CeltaDeClip?.esTonadaIntacta(midiClip)) return false;
    // El cierre del bajo en la última vuelta (12-25, cierre-de-la-ultima-vuelta.js) está para no repetir la primera: en
    // banjo-reel el segundo contrabajo va en `strings`, y aquí volvía a tocar el compás del primer pico.
    if (midiClip.notes.some((nota) => nota && nota.__delCierre)) return false;
    // LA VOZ QUE CANTA YA TRAE SU VUELTA (2026-12-01, juez nocturno: CUMBRE-PLANA en funk pfunk, classic-funk y rock indie).
    // VozQueCanta compone ella misma la forma: el tema vuelve por construcción, el verso queda bajo el estribillo y el
    // último estribillo se adorna con su giro. Devolverle la primera aparición le pisaba ese adorno y esas alturas (dos
    // dueños de la misma repetición). Medido: el juez limpia las tres caras; contra el pop real las frases exactas pasan
    // del 67 al 58 % de mediana en 12 canciones, con una sola fuera de la franja (antes dos). Probado y descartado:
    // devolverle todo menos el último compás de cada clip, como antes del 11-30 (56 %, rnb al 12 %).
    if (PISTAS_DE_SOLISTA.test(pista) && midiClip.notes.some((nota) => nota && nota.__vozQueCanta)) { contadores.vocesQueCantan = (contadores.vocesQueCantan || 0) + 1; return false; }
    // EL COLCHÓN CONDUCIDO NO VUELVE (2026-11-07, lector `paralelas`, cuerdas de lofi): el colchón alto de TrancePad es una
    // nota tenida por compás, así que no tiene figura que recordar; lo que tiene es su conducción, elegida compás a compás
    // contra el anterior para no caer en quintas paralelas. Devolver la primera vez moviendo cada compás a su acorde de
    // ahora la deshacía (lofi: 61-77 compases de cuerdas por canción). Se queda como se escribió.
    if (midiClip.__colchonConducido) { contadores.colchonesConducidos = (contadores.colchonesConducidos || 0) + 1; return false; }
    // EL ACORDE QUE SE RECORTÓ A PROPÓSITO NI VUELVE NI SE RE-ANCLA (2026-12-16; la misma regla que CuerpoDelColchon desde el
    // 11-20). El escritor calla la voz que roza a quien canta o al riff de banda, y aquí la primera vez de la
    // sección —escrita cuando aún no cantaba nadie— volvía a ponerla en todos los compases menos el último. Espiado en
    // deep house «sótano»: el Re callado bajo el Mi♭ del gancho reaparecía en el compás 24 y siguientes (roce tenido
    // en el 23 % de los compases). La marca solo vale mientras el clip siga siendo de su escritor.
    if (midiClip.__acordeRecortadoPorRoce === true && /(HammondSostiene|AcompAcoplado|FusionAcoplado|AcordesSostenidos)/.test(String((clip.__compositionTrace || {}).generator || ''))) { contadores.acordesRecortados = (contadores.acordesRecortados || 0) + 1; return false; }
    // LA CANCIÓN QUE SE PARTE EN DOS NO VUELVE ATRÁS (2026-12-22, cancion-partida.js): devolver el primer pico al segundo
    // deshacía el tema estirado, medido en 1 de cada 2 clips.
    if (window.CancionPartida?.enLaSegundaParte(Math.round(Number(clip.startBar) || 0))) { contadores.trasElCorte = (contadores.trasElCorte || 0) + 1; return false; }
    const { nombre: seccion, origen } = seccionDelClip(clip);
    if (!seccion || SECCIONES_QUE_NO_VUELVEN.test(seccion)) { contadores.sinSeccion += 1; return false; }
    // EN LOS ELECTRÓNICOS VUELVE EL DROP, NO EL GROOVE (2026-09-22). Un género sin secciones de
    // canción va por FASES, y ahí la identidad es la mutación gradual del material —la forma escrita
    // en el material que el usuario aprobó el 09-16—: devolver el groove entero la mataría. Lo que sí
    // pide el idioma de club es que el segundo drop sea EL drop.
    if ((origen === 'fase') && !/peak|drop|final|chorus|hook/.test(seccion)) {
      contadores.faseQueMuta += 1;
      return false;
    }
    const compases = Math.max(1, Math.round(Number(clip.durationBars)
      || (Number(midiClip.length) / pasosPorCompas()) || 1));
    const posicion = compasDentroDeLaSeccion(clip, origen);
    if (posicion === null) { contadores.sinPosicion += 1; return false; }
    const clave = claveDe(clip, seccion, compases, posicion);
    const guardado = memoria.get(clave);
    const raizAhora = raizDelClip(clip, midiClip);
    const compasDeEsteClip = Math.round(Number(clip.startBar) || 0);

    // LA COPIA GENÉRICA NO ES LA FIGURA DE LA SECCIÓN SI LUEGO LLEGA UNA FRASE COMPUESTA (2026-11-18). Uno de cada diez
    // clips del solista no lo escribe su generador sino la copia del búfer de melodía (ClipNotes), y ese búfer envejece:
    // lo que se copia depende del instante. Si ese clip llegaba el primero, su copia quedaba como figura de la sección y
    // volvía en todas las vueltas. Medido en blues (misma canción, dos grabaciones): el clip de los compases 10-11 se
    // copiaba cuando sonaba el compás 0 en una y el 2 en la otra, la figura guardada salía una quinta más abajo y
    // cambiaba la misma posición de todas las vueltas (10-11, 22-23, 46-47, 82-83). La copia se guarda como provisional;
    // el primer clip de esa posición que traiga una frase compuesta pasa a ser la referencia. Las pistas que solo tienen
    // la copia genérica siguen volviendo a ella, como antes.
    const esCopiaGenerica = String((clip.__compositionTrace || {}).generator || '') === 'ClipNotes';
    const sustituyeALaCopia = Boolean(guardado) && guardado.provisional === true && !esCopiaGenerica;
    if (llevaElTema) return recordarElTema(clave, guardado, midiClip, raizAhora, compasDeEsteClip);
    if (!guardado || sustituyeALaCopia) {
      const reanclado = aplicarFiguraDeLaSeccion(clip, midiClip, seccion, compases, posicion);
      guardarEnMemoria(clave, midiClip, raizAhora, esCopiaGenerica, compasDeEsteClip);
      contadores.guardadas += 1;
      // Un pico único y largo no vuelve sobre sí mismo, pero su escritor sí: la vuelta de tuerca también la primera vez, ya guardada sin ella.
      if (window.SeccionQueVuelve.ultimaVuelta?.aplicar(midiClip.notes, clip, pista)) { window.UtilesDeClipMidi?.marcarClipModificado(midiClip); return true; }
      if (sustituyeALaCopia) contadores.copiasSustituidas = (contadores.copiasSustituidas || 0) + 1;
      return reanclado;
    }

    // LA VUELTA: las notas de la primera vez, menos el último compás, que es el recién compuesto.
    return devolverLaPrimeraVez({ clip, midiClip, guardado, raizAhora, pista, origen, compases, seccion });
  }

  // La vuelta de la sección (sacada de recordarODevolver el 2026-12-18, que pasaba de su tope de tamaño).
  function devolverLaPrimeraVez({ clip, midiClip, guardado, raizAhora, pista, origen, compases, seccion }) {
    const pasosDelUltimo = compasesQueVuelven(clip, pista, origen, compases) * pasosPorCompas();
    let traslado = 0;
    if (Number.isFinite(Number(guardado.raiz)) && Number.isFinite(Number(raizAhora)) && guardado.raiz !== raizAhora) {
      traslado = ((raizAhora - guardado.raiz + 18) % 12) - 6;   // camino más corto, ±6
      contadores.transportadas += 1;
    }
    const queVuelven = guardado.notas.filter((nota) => Number(nota.startStep) < pasosDelUltimo);
    traslado = trasladoBajoElTecho(queVuelven, traslado, clip.trackId);
    const vueltasSinSuelo = vueltaEnLosAcordesDeAhora(queVuelven, traslado, midiClip, clip, pista, guardado.raices);
    if (!vueltasSinSuelo.length) return false;
    anticiparComoAhora(vueltasSinSuelo, midiClip);
    dentroDelAmbitoOriginal(vueltasSinSuelo, guardado.notas);
    traslado += enLaOctavaDelAtril(vueltasSinSuelo, pista);
    const vueltas = sobreElSueloDelBanco(vueltasSinSuelo, pista);   // después de todo lo que traslada: es el banco quien tiene la última palabra
    const vueltaDeTuerca = window.SeccionQueVuelve.ultimaVuelta?.aplicar(vueltas, clip, pista) || null;   // ultima-vuelta-del-acompanamiento.js
    const cola = colaEnLaOctavaDelCuerpo(midiClip.notes.filter((nota) => Number(nota.startStep) >= pasosDelUltimo), vueltas, pista);
    midiClip.notes = sinMorderAQuienCanta(vueltas, clip, midiClip).concat(cola);
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    contadores.devueltas += 1;
    const traza = clip.__compositionTrace || {};
    clip.__compositionTrace = Object.assign({}, traza, { seccionQueVuelve: seccion, trasladoDeVuelta: traslado, ...(vueltaDeTuerca ? { vueltaDeTuerca } : {}) });
    return true;
  }

  // Las notas de la primera vez, transportadas por la raíz del clip y puestas sobre los acordes de esta vuelta.
  function vueltaEnLosAcordesDeAhora(queVuelven, traslado, midiClip, clip, pista, raicesDeLaPrimeraVez) {
    // …Y LA VUELTA LITERAL TAMBIÉN, con las raíces de AHORA: transportada por la raíz del clip, una figura de Sol menor
    // vuelve sobre Sol mayor tras la modulación con su Si♭ contra el Si del acorde.
    const estadoDeLaVuelta = window.state || {};
    const tonicaDeLaVuelta = (Number(estadoDeLaVuelta.autoComposerPhraseRoot) || 48) + (Number(estadoDeLaVuelta.autoComposerKeyShift) || 0);
    const intervalosDeLaVuelta = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const cuadrarLaVuelta = (altura) => (intervalosDeLaVuelta && typeof window.quantizeToGenreScale === 'function'
      ? window.quantizeToGenreScale(altura, tonicaDeLaVuelta, intervalosDeLaVuelta) : altura);
    const clasesDeLaVuelta = clasesDeLaEscalaViva(tonicaDeLaVuelta, intervalosDeLaVuelta);
    // Solo en la armonía funcional de la electrónica, donde la canción modula (el viaje tonal del club): en banda la
    // vuelta literal guarda aproximaciones cromáticas y blue notes que son expresión, no notas fuera de sitio.
    const cuadraLaVuelta = /^(trance|edm|goa|psytrance|dark|industrial|hardtechno|house|deephouse|techhouse|synthwave|mixed)$/.test(String(estadoDeLaVuelta.autoComposerGenre || '').toLowerCase());
    const raicesDeAhora = cuadraLaVuelta ? raicesDelClip(midiClip) : null;
    // EL COMPÁS QUE VUELVE SOBRE OTRO ACORDE SE LLEVA A ESE ACORDE (2026-11-07, roce tenido pad+strings de disco en las tres
    // canciones medidas). La vuelta se transporta por la TÓNICA y supone que, en la misma posición de la sección, suenan los
    // mismos acordes; cuando la progresión de esta aparición es otra, las cuerdas de philadelphia volvían en el compás 38
    // con el La mayor del compás 14 sobre el Mi7 que el pad (recién escrito) tocaba a fuerte: 9.ª menor tenida contra el
    // La del pad. Como la figura de la sección (aplicarFiguraDeLaSeccion): el acompañamiento lleva su figura al acorde de
    // cada compás, por el camino más corto y cuadrada en el acorde. El solista no: su línea no es una figura.
    const raicesDeLaVuelta = PISTAS_DE_ACOMPANAMIENTO.test(pista) && Array.isArray(raicesDeLaPrimeraVez) ? raicesDelClip(midiClip) : null;
    const compasesMovidos = new Set();
    const vueltas = queVuelven.map((nota) => {
      const compas = Math.floor((Number(nota.startStep) || 0) / pasosPorCompas());
      const raizAntes = raicesDeLaVuelta ? Number(raicesDeLaPrimeraVez[Math.min(compas, raicesDeLaPrimeraVez.length - 1)]) : NaN;
      const raizLuego = raicesDeLaVuelta ? Number(raicesDeLaVuelta[Math.min(compas, raicesDeLaVuelta.length - 1)]) : NaN;
      const otroAcorde = Number.isFinite(raizAntes) && Number.isFinite(raizLuego) ? (((Math.round(raizLuego - raizAntes - traslado) % 12) + 18) % 12) - 6 : 0;
      if (otroAcorde) {
        compasesMovidos.add(compas);
        return { ...nota, pitch: cuadrarEnElAcorde(Math.round(Number(nota.pitch) + traslado + otroAcorde), raizLuego, cuadrarLaVuelta, clasesDeLaVuelta) };
      }
      const transportada = Math.round(Number(nota.pitch) + traslado);
      const raizDelCompas = Array.isArray(raicesDeAhora) && raicesDeAhora.length ? raicesDeAhora[Math.min(compas, raicesDeAhora.length - 1)] : NaN;
      return { ...nota, pitch: Number.isFinite(Number(raizDelCompas)) ? cuadrarEnElAcorde(transportada, raizDelCompas, cuadrarLaVuelta, clasesDeLaVuelta) : transportada };
    });
    // EL ACOMPAÑAMIENTO QUE VUELVE SE POSA EN LOS ACORDES DE ESTA VUELTA (2026-11-06, F6): transportada solo por la raíz
    // del clip, la figura de la primera vez cae sobre otros acordes y FuerteEsAcorde.aplicar la corregía en el refresco
    // siguiente (strings de latin 60, salsa 46 notas por canción): sonaba una u otra según se refrescara. La
    // misma regla, ahora, antes de las anticipaciones (que ganan); el solista no (sus blue notes de banda son expresión).
    contadores.compasesEnOtroAcorde += compasesMovidos.size;
    if (!cuadraLaVuelta) window.FuerteEsAcorde?.posarAlEscribir?.({ notes: vueltas }, pista, raicesDelClip(midiClip), { clip, soloAcompanamiento: true, soloDondeLaPasadaCorrige: true });
    return vueltas;
  }

  function reiniciar() { memoria.clear(); figuras.clear(); }

  function stats() {
    return Object.assign({ activo: window.SECCION_QUE_VUELVE !== false, enMemoria: memoria.size }, contadores);
  }

  window.SeccionQueVuelve = { recordarODevolver, reiniciar, stats };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] SeccionQueVuelve cargado');
})();
