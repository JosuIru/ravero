/**
 * ACABADO DEL CLIP (2/3) · FRASEO Y DINÁMICA — que lo tocable SUENE A MÚSICA
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, con su hermano de saneo.
 *
 * Si el primer archivo hace que lo escrito se pueda tocar, este hace que se pueda
 * escuchar: el aire al final de la frase, el turno con el arpegio, la suspensión que
 * resuelve, el pad que se sostiene en vez de reatacar, la respiración de la orquesta, la
 * dinámica de cada sección, la cadencia del período, los anticipos, la llamada y
 * respuesta del invitado, y el fraseo a la salida —que va aparte porque tiene que
 * alcanzar TAMBIÉN a las rutas que retornan antes de los pases finales.
 */
(function() {
  'use strict';

  // EL AIRE DE FIN DE FRASE, PARA TODOS (2026-08-12, radiografía: hiphop/rock/techno con
  // CERO compases con un silencio ≥ una negra en el lead; jazz 15%, salsa 20% — y la
  // dramaturgia lo confirma: respira 0,36-0,52). El mismo gesto que curó a los vientos
  // ("no parecen profesionales") y al fiddler celta, pero cada uno lo tenía resuelto solo
  // en su idiom: la frase musical necesita la coma. Aquí, en el punto único, para la voz
  // principal de cualquier género: al cierre de cada frase de 4 compases se calla la cola
  // del compás y las notas que llegaban hasta ahí se recortan — el hueco ES la respiración.
  // Dosis por familia: los géneros de fraseo largo (jazz, salsa, blues, soul…) respiran
  // desde el paso 11 (una negra larga); el resto desde el 12 (una negra).
  // EXCLUIDOS con motivo: celta (ya tiene su aire de fiddler), dark (regla: nunca tocar
  // ATAQUES — su ostinato es la narrativa), palimpsesto (el corpus manda), y los
  // hipnóticos (hardtechno/gabber/hardcore/industrial/minimal: el machaque sin pausa es
  // su identidad, la misma lista declarada en VOZ_DE_MOTIVO_POR_GENERO).
  const AIRE_EXCLUIDOS = /^(celtic|celta|dark|palimpsesto|hardtechno|gabber|hardcore|industrial|minimal)/;

  const AIRE_FRASEO_LARGO = /(jazz|salsa|blues|soul|funk|bossanova|reggae|swing|gospel)/;

  // EL COMPÁS QUE LA VOZ SE CALLA (2026-12-01, perfil contra 874 canciones de pop: la voz real deja en silencio el 12 % de
  // sus compases —el 90 % de las canciones, al menos el 5 %— y la de Ravero el 6 %, con 21 de 49 canciones sin llegar al
  // 5 %: canta todos los compases y la coma de una negra no llega a dejar ninguno libre). En los géneros de canción, el
  // compás que cierra cada período de ocho se queda para la banda: la última nota del anterior es el final de la frase y
  // la voz vuelve a entrar con el período siguiente. Uno de cada ocho es justo ese 12 %. Se cuenta dentro de la sección
  // cuando el arreglo la da (la estrofa que vuelve trae su silencio en el mismo sitio); si no, por compás absoluto.
  const GENEROS_DONDE_LA_VOZ_CALLA_UN_COMPAS = /^(pop|rock|soul|funk|funkrock|hiphop|raggamuffin|reggae|ska|latin|salsa|country|gospel|rnb|blues|disco|bossanova|acustico|grunge|punk|hardrock)$/;
  function esElCompasQueLaVozCalla(genero, compasAbsoluto, pasosPorCompas) {
    if (!GENEROS_DONDE_LA_VOZ_CALLA_UN_COMPAS.test(genero)) return false;
    let compasEnLaSeccion = compasAbsoluto;
    if (typeof window.getArrangementContextForStep === 'function') {
      try {
        const contexto = window.getArrangementContextForStep(compasAbsoluto * pasosPorCompas);
        const dentro = Number(contexto && contexto.barInSection);
        const quedan = Number(contexto && contexto.barsLeftInSection);
        if (/solo/i.test(String(contexto?.section?.name || ''))) return false;   // el solo no es una voz que respira por períodos
        if (Number.isFinite(dentro) && Number.isFinite(quedan) && dentro + quedan >= 8) compasEnLaSeccion = Math.round(dentro);
      } catch (e) { compasEnLaSeccion = compasAbsoluto; }
    }
    return compasEnLaSeccion % 8 === 7;
  }
  // VA A LA SALIDA DEL EMBUDO, como el reposo del pasaje instrumental: escrito dentro (en el aire de fin de frase) no
  // quedaba ni un compás libre, porque las pasadas que reescriben la voz entera (VozQueCanta, el período, la sección que
  // vuelve) la volvían a llenar. Solo la voz principal del género, y nunca el clip que lleva el tema de la canción.
  // El final de la frase es una sola pasada: primero se abre el aire y después la última nota se deja sonar hacia él.
  function callarElCompasDelPeriodo(clip) {
    const callado = abrirElAireDelPeriodo(clip);
    dejarSonarElFinalDeLaFrase(clip);
    return callado;
  }
  function abrirElAireDelPeriodo(clip) {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (!clip || !GENEROS_DONDE_LA_VOZ_CALLA_UN_COMPAS.test(genero)) return 0;
    // La canción que ya tiene su pasaje instrumental descansa ahí: con las dos cosas la voz callaba el 25 % (soul; real p90 20 %).
    if (window.PasajeInstrumental?.plan?.()) return 0;
    const pista = String(clip.trackId || '').toLowerCase();
    if (pista !== String(window.RepartoDePapeles?.pistaDeVozDe?.(genero) || '').toLowerCase()) return 0;
    const midiDeLaVoz = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiDeLaVoz || !Array.isArray(midiDeLaVoz.notes) || !midiDeLaVoz.notes.length || midiDeLaVoz.__songThemeProtegido) return 0;
    const pasosPorCompas = Number(window.STEPS);
    if (!(pasosPorCompas > 0)) return 0;
    const compasBase = Math.round(Number(clip.startBar) || 0);
    const quedan = midiDeLaVoz.notes.filter((nota) => !esElCompasQueLaVozCalla(genero, compasBase + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas), pasosPorCompas));
    const calladas = midiDeLaVoz.notes.length - quedan.length;
    if (calladas) {
      posarLaFraseAntesDelSilencio(quedan, midiDeLaVoz.notes, pasosPorCompas);
      midiDeLaVoz.notes = quedan; midiDeLaVoz.modifiedAt = Date.now();
    }
    return calladas;
  }
  // LA FRASE ATERRIZA ANTES DE CALLAR (2026-12-01, juez nocturno: FRASE-SIN-REPOSO en punk post-punk tras el compás callado,
  // 32 % de frases acabadas en nota larga). El compás que se calla era muchas veces donde la frase se posaba; al quitarlo,
  // la voz se cortaba en la última nota corta del compás anterior. Esa última nota se alarga hasta un tiempo dentro del
  // compás callado: la voz termina de decir y luego deja el sitio a la banda. No añade ataques: el compás sigue libre.
  function posarLaFraseAntesDelSilencio(notasQueQuedan, notasDeAntes, pasosPorCompas) {
    const compasDe = (nota) => Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
    const compasesQueSuenan = new Set(notasQueQuedan.map(compasDe));
    const compasesCallados = new Set(notasDeAntes.map(compasDe).filter((compas) => !compasesQueSuenan.has(compas)));
    for (const compasCallado of compasesCallados) {
      const delCompasAnterior = notasQueQuedan.filter((nota) => compasDe(nota) === compasCallado - 1);
      if (!delCompasAnterior.length) continue;
      const ultima = delCompasAnterior.reduce((una, otra) => ((Number(otra.startStep) || 0) > (Number(una.startStep) || 0) ? otra : una));
      const finDelReposo = compasCallado * pasosPorCompas + pasosPorCompas / 4;
      const duracionPosada = finDelReposo - (Number(ultima.startStep) || 0);
      if (duracionPosada > (Number(ultima.durationSteps) || 1)) ultima.durationSteps = duracionPosada;
    }
  }

  // LA ÚLTIMA NOTA DE LA FRASE SUENA HASTA QUE CALLA (2026-12-26, juez: FRASE-SIN-REPOSO en blues delta y jump-blues, swing
  // manouche, early-rave y pastoral, 21-34 % de frases acabadas en nota larga). La frase terminaba y venía el silencio, pero
  // la última nota se soltaba igual de corta que las de paso: medio compás vacío detrás de una semicorchea. Quien canta o
  // sopla la deja sonar. Se alarga dentro del silencio que ya había, sin cruzar la barra (allí puede cambiar el acorde) y
  // dejando una negra callada antes de la frase siguiente: ni un ataque más ni una respiración menos.
  const GENEROS_QUE_DEJAN_SONAR_EL_FINAL = /^(blues|gypsyswing|classical|hardcore|newage)$/;
  const REPOSO_LARGO = 8;   // una blanca basta para posarse; más sería una nota tenida
  function dejarSonarElFinalDeLaFrase(clip) {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (!clip || !GENEROS_QUE_DEJAN_SONAR_EL_FINAL.test(genero)) return 0;
    if (String(clip.trackId || '').toLowerCase() !== String(window.RepartoDePapeles?.pistaDeVozDe?.(genero) || '').toLowerCase()) return 0;
    const midiDeLaVoz = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiDeLaVoz || !Array.isArray(midiDeLaVoz.notes) || midiDeLaVoz.notes.length < 4) return 0;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const negra = pasosPorCompas / 4;
    const inicioDe = (nota) => Number(nota.startStep) || 0;
    const ataques = [...new Set(midiDeLaVoz.notes.map(inicioDe))].sort((una, otra) => una - otra);
    const finDelClip = Number(midiDeLaVoz.length) || (Math.max(1, Math.round(Number(clip.durationBars) || 1)) * pasosPorCompas);
    let alargadas = 0;
    for (const nota of midiDeLaVoz.notes) {
      const dura = Number(nota.durationSteps) || 1;
      if (dura >= negra) continue;
      const siguiente = ataques.find((ataque) => ataque > inicioDe(nota));
      const entrada = siguiente === undefined ? finDelClip : siguiente;   // el clip que viene puede entrar en su primer paso
      if (entrada - inicioDe(nota) - dura < negra) continue;   // sin silencio detrás no es final de frase
      const barra = (Math.floor(inicioDe(nota) / pasosPorCompas) + 1) * pasosPorCompas;
      const posada = Math.min(REPOSO_LARGO, barra - inicioDe(nota), entrada - negra - inicioDe(nota));
      if (posada > dura) { nota.durationSteps = posada; alargadas += 1; }
    }
    if (alargadas) midiDeLaVoz.modifiedAt = Date.now();
    return alargadas;
  }

  // …Y ANTES DE LA COMA (2026-12-25, juez de caras: FRASE-SIN-REPOSO en la canción 2 de afropop, azonto y amapiano). La célula
  // del amapiano (Sol-La-Sol-Fa-Mi) aterriza en el cuarto tiempo, justo donde empieza el aire: el corte se llevaba la nota de
  // llegada y la frase acababa en una corchea de paso. La frase cierra antes: se sueltan las últimas corcheas hasta que la
  // que queda tiene una negra por delante, y esa se sostiene hasta la coma. Nunca deja menos de dos notas en el compás.
  const GENEROS_QUE_ATERRIZAN_ANTES_DEL_AIRE = /^afrobeats$/;
  function aterrizarAntesDelAire(notasDeAntes, notasConAire, pasosPorCompas, corteEnElCompas) {
    const compasDe = (nota) => Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
    const compasesCortados = new Set(notasDeAntes.filter((nota) => !notasConAire.includes(nota)).map(compasDe));
    for (const compas of compasesCortados) {
      const corte = compas * pasosPorCompas + corteEnElCompas;
      const delCompas = notasConAire.filter((nota) => compasDe(nota) === compas).sort((una, otra) => Number(una.startStep) - Number(otra.startStep));
      while (delCompas.length > 2 && corte - Number(delCompas[delCompas.length - 1].startStep) < pasosPorCompas / 4) notasConAire.splice(notasConAire.indexOf(delCompas.pop()), 1);
      const llegada = delCompas[delCompas.length - 1];
      if (llegada) llegada.durationSteps = Math.max(Number(llegada.durationSteps) || 1, corte - Number(llegada.startStep));
    }
  }

  function aplicarAireDeFinDeFrase(clip) {
    // RESPETO AL TEMA (2026-09-07, sonda con pila de llamadas): este paso reescribía las notas de
    // los clips que llevan una cita del tema. El clip sellado por song-theme no se toca.
    { const __mcTema = (window.midiClips && clip && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
      if (__mcTema && __mcTema.__songThemeProtegido) return;
      // …NI LA SECUENCIA DE LA 303 (2026-11-24), por la misma razón que aplicarFraseoAlSalir (10-28): es un
      // secuenciador, no una voz que respira. Y aquí más: este corte cambiaba la lista, el sello de la 303 dejaba de
      // coincidir y el arco del solista entraba detrás —medido en psytrance full-on, el riff a semicorcheas caía de 12
      // a 7 golpes en el pico con notas tendidas de 6-10 pasos—; la protección del 10-28 no actuaba nunca.
      if (__mcTema && __mcTema.__patronDe303 && __mcTema.__patronDe303 === __mcTema.notes) return; }
    if (!clip || !/^(lead|melody|instrument|guitar_lead)$/.test(String(clip.trackId || "").toLowerCase())) return;
    const generoAire = String(window.state?.autoComposerGenre || "").toLowerCase();
    if (AIRE_EXCLUIDOS.test(generoAire)) return;
    const midiClipAire = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClipAire || !Array.isArray(midiClipAire.notes) || midiClipAire.notes.length < 4) return;
    const pasosPorCompasAire = window.STEPS || 16;
    const corteEnElCompas = AIRE_FRASEO_LARGO.test(generoAire) ? 11 : 12;
    const barBase = Math.round(Number(clip.startBar) || 0);
    // cuántas notas ARRANCAN en cada compás: un compás ya escaso no se vacía más
    const notasPorCompas = {};
    for (const n of midiClipAire.notes) {
      const b = Math.floor((Number(n.startStep) || 0) / pasosPorCompasAire);
      notasPorCompas[b] = (notasPorCompas[b] || 0) + 1;
    }
    const conAire = [];
    for (const n of midiClipAire.notes) {
      const paso = Number(n.startStep) || 0;
      const barRel = Math.floor(paso / pasosPorCompasAire);
      const esFinDeFrase = ((barBase + barRel) % 4 === 3) && (notasPorCompas[barRel] || 0) >= 3;
      if (!esFinDeFrase) { conAire.push(n); continue; }
      const corteAbs = barRel * pasosPorCompasAire + corteEnElCompas;
      if (paso >= corteAbs) continue;   // la coma: aquí la voz calla
      const durAire = Number(n.durationSteps) || 1;
      if (paso + durAire > corteAbs) n.durationSteps = Math.max(1, corteAbs - paso);
      conAire.push(n);
    }
    if (GENEROS_QUE_ATERRIZAN_ANTES_DEL_AIRE.test(generoAire)) aterrizarAntesDelAire(midiClipAire.notes, conAire, pasosPorCompasAire, corteEnElCompas);
    if (conAire.length >= 4) midiClipAire.notes = conAire;
  }

  // RESPIRACIÓN ORQUESTAL (2026-08-23, "composición, belleza y arte"): en clásica/orquestal
  // el colchón (keys/strings/pad/chords/winds/brass) nunca callaba — 126 notas de keys en
  // 24 s, todas de 0,6 s, sin una sola cadencia. Una frase clásica se oye porque al final
  // de cada periodo de 8 compases el acompañamiento CIERRA: la última negra del compás 8
  // queda en silencio (la coma de la cadencia) y el primer compás del periodo siguiente
  // entra más suave (el acompañamiento cede al solista la entrada de la frase nueva).
  // El lead no se toca (tiene su aire propio, aplicarAireDeFinDeFrase). Knob:
  // RESPIRACION_ORQUESTAL (inlineado el 2026-10-16: siempre activo) = false.
  // EL COLCHÓN ELECTRÓNICO TAMPOCO RESPIRABA (2026-08-30, el usuario: "el pad sonando todo
  // el rato en todas las canciones y siempre igual aplana todo en edm pero en synthwave
  // también"). Esta función —escrita para la orquesta y probada allí— hace exactamente lo
  // que le faltaba al pad de la electrónica, y su regex de géneros dejaba fuera a todos.
  // Un pad que nunca cierra deja de oírse como un instrumento y pasa a ser el fondo gris
  // sobre el que ya nada destaca; con la coma al final de cada periodo de 8 compases, el
  // colchón vuelve a tener frases, y lo que entra después se oye ENTRAR.
  // Siempre activo en los electrónicos (inlineado el 2026-10-17: el knob de A/B maduró sin veredicto en contra).
  const GENEROS_CON_RESPIRACION_ORQUESTAL = /^(classical|orchestral|cinematic|medieval)$/;

  const GENEROS_CON_COLCHON_QUE_RESPIRA = /^(edm|synthwave|house|deephouse|techhouse|trance|dark|drumandbass|dubstep|breakbeat|chillout|lofi|ambient)$/;

  // EL PAD SOSTIENE EN VEZ DE REATACAR (2026-08-30).
  // El usuario, con el volcado de `quienSono()` delante: siete ataques del pad en doce
  // segundos alternando exactamente dos voicings (45-53-50 / 46-55-51). O sea, el pad
  // reatacaba el MISMO acorde cada compás. Un pad no se toca así: se pone y se deja: la
  // nota dura dos o cuatro compases y solo se vuelve a atacar cuando cambia la armonía.
  // Reatacar cada compás convierte el colchón en un pulso más, y es la mitad de lo que se
  // oye como "siempre igual" (la otra mitad era que no callaba nunca).
  //
  // Se funden las notas del MISMO pitch que se encadenan: si la siguiente entra donde
  // acababa la anterior (o casi), se alarga la primera y se borra la repetición. Cuando la
  // armonía cambia, el pitch cambia y no hay fusión — el ataque se conserva, que es
  // justo donde SÍ debe oírse.
  //
  // FUERA dark e industrial a propósito: allí el ostinato del darkpad es el motor
  // narrativo del género, y fundirlo ya se probó una vez (PAD_COMPING_SOSTENIDO v1) con el
  // resultado de "dark perdió la narrativa". La lección está aprendida y no se repite.
  //
  // Es idempotente: tras fundir no quedan dos notas encadenadas del mismo pitch, así que
  // volver a pasar por aquí no cambia nada (el punto único re-refresca el mismo clip
  // muchas veces — ver [[variacion-de-clip-no-idempotente]]).
  // Knobs: window.PAD_SOSTENIDO = false lo apaga;
  //        window.PAD_SOSTENIDO_MAX_COMPASES (def 4) el techo de cuánto puede durar.
  // LA GUITARRA TOCA EN LOS HUECOS DEL TECLADO, NO ENCIMA.
  // ============================================================================
  // Medido en el `quienSono()` que mandó el usuario (2026-08-30, fusion): la guitarra
  // rítmica y el arp atacaban EXACTAMENTE en los mismos instantes —0.1, 0.6, 1.1, 1.7,
  // 2.2, 2.7, 3.7, 4.2, 4.7, 5.2, 5.7, 6.3, 6.8— sin una sola excepción en trece golpes.
  // Dos capas con el mismo ritmo no se perciben como dos instrumentos: se suman en una
  // masa. Es la mitad de lo que se oye como "mejunge" (la otra mitad era el registro, ya
  // repartido por atriles).
  //
  // Lo que hace un guitarrista de verdad cuando el teclado está tocando un arpegio es
  // meterse en los HUECOS: si el arp ocupa el pulso, la guitarra entra en el "y". Aquí se
  // aplica esa regla — el ataque que coincide con el arp se corre medio tiempo si hay
  // sitio, y si no lo hay, se calla y deja el hueco. No se inventa ninguna nota: solo se
  // mueve o se quita lo que ya había.
  //
  // RED DE SEGURIDAD: si la operación se llevara por delante más de la mitad de los golpes
  // de la guitarra, no se toca nada. Una rítmica descosida es peor que un unísono, y este
  // reparto solo tiene sentido mientras las dos capas sigan sonando a algo.
  function alternarRitmicaConElArp(clip) {
    if (!clip || String(clip.trackId || '').toLowerCase() !== 'guitar_rhythm') return;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    // Solo donde conviven guitarra y arp de verdad. En los géneros de banda pura no hay
    // arp, y en el funk el chank y el clavinet ya se reparten por idioma.
    if (!/^(fusion|jungle|raggamuffin)$/.test(genero)) return;
    const midiClip = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    if (typeof window.getActiveArrangementClipForTrack !== 'function') return;

    const compasDelClip = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const clipArp = window.getActiveArrangementClipForTrack('arp', compasDelClip * (window.STEPS || 16));
    const midiArp = clipArp && window.midiClips ? window.midiClips[clipArp.midiClipId] : null;
    if (!midiArp || !Array.isArray(midiArp.notes) || !midiArp.notes.length) return;

    const pasosPorCompas = window.STEPS || 16;
    // El arp puede empezar en otro compás que la guitarra: se comparan posiciones
    // ABSOLUTAS y luego se traduce, o el reparto saldría desplazado y sería peor que nada.
    const desfase = (Math.round(Number(clipArp.startBar) || 0) - compasDelClip) * pasosPorCompas;
    const ocupadosPorElArp = new Set(midiArp.notes.map((n) => (Number(n.startStep) || 0) + desfase));
    const ocupadosPorLaGuitarra = new Set(midiClip.notes.map((n) => Number(n.startStep) || 0));

    const supervivientes = [];
    let movidas = 0;
    let calladas = 0;
    for (const nota of midiClip.notes) {
      const paso = Number(nota.startStep) || 0;
      if (!ocupadosPorElArp.has(paso)) { supervivientes.push(nota); continue; }
      const contratiempo = paso + 1;
      const cabeEnElCompas = Math.floor(contratiempo / pasosPorCompas) === Math.floor(paso / pasosPorCompas);
      if (cabeEnElCompas && !ocupadosPorElArp.has(contratiempo) && !ocupadosPorLaGuitarra.has(contratiempo)) {
        nota.startStep = contratiempo;
        nota.durationSteps = Math.max(1, (Number(nota.durationSteps) || 1) - 1);
        ocupadosPorLaGuitarra.add(contratiempo);
        supervivientes.push(nota);
        movidas += 1;
      } else {
        calladas += 1;   // sin sitio: el hueco es preferible al unísono
      }
    }
    if (!movidas && !calladas) return;
    if (supervivientes.length < Math.ceil(midiClip.notes.length / 2)) return;   // red de seguridad
    midiClip.notes = supervivientes;
    midiClip.__ritmicaEnLosHuecos = { movidas, calladas };
  }

  // LOS METALES ESPERAN A LA TERCERA (2026-12-16, barrido: gospel balada-hammond, ROCE-TENIDO brass+pad en el 23 % de los
  // compases). El colchón hace el retardo 4-3 (Fa→Mi sobre Do) y la sección de metales, que no pasa por aquí, tocaba el Mi
  // desde el primer tiempo: Fa contra Mi siete pasos, cada final de frase. Los metales no suspenden (sus golpes de 7 pasos
  // no caben en el gesto, y si el colchón no suspendiera ese compás una cuarta suya chocaría con su tercera): se CALLAN la
  // tercera hasta la mitad, donde llega la resolución. Si el colchón no suspendió, falta media tercera en los metales,
  // que el colchón ya lleva. Nunca se quedan mudos: si la tercera es lo único que suena en el uno, se deja.
  function metalesQueEsperanLaTercera(notasDelCompas, raiz, inicioDelCompas, pasosPorCompas) {
    const mitad = inicioDelCompas + Math.floor(pasosPorCompas / 2);
    const esTercera = (nota) => [3, 4].includes(((Math.round(Number(nota.pitch) || 0) - raiz) % 12 + 12) % 12);
    const enElUno = notasDelCompas.filter((nota) => (Number(nota.startStep) || 0) < mitad && (Number(nota.startStep) || 0) + (Number(nota.durationSteps) || 0) > inicioDelCompas);
    const terceras = enElUno.filter(esTercera);
    if (!terceras.length || terceras.length === enElUno.length) return null;
    const salida = [];
    for (const nota of notasDelCompas) {
      if (!terceras.includes(nota)) { salida.push(nota); continue; }
      const fin = (Number(nota.startStep) || 0) + (Number(nota.durationSteps) || 0);
      if (fin - mitad >= 2) salida.push({ ...nota, startStep: mitad, durationSteps: fin - mitad });
    }
    return salida;
  }

  function resolverLaSuspensionDelClip(clip) {
    if (window.SUSPENSION_4_3 === false) return;
    if (typeof window.retrasarLaTercera !== 'function'
      || typeof window.esteCompasSuspende !== 'function') return;
    const pista = String((clip && clip.trackId) || '').toLowerCase();
    const esLaSeccionDeMetales = pista === 'brass';
    if (!esLaSeccionDeMetales && !/^(chords|keys|strings|pad|synth_pad)$/.test(pista)) return;
    const midiClip = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    // Sin las raíces por compás no hay forma de saber cuál es la tercera: se deja como está
    // antes que adivinar (una "tercera" mal identificada mete una nota fuera del acorde).
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return;
    const pasosPorCompas = window.STEPS || 16;
    const totalBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const startBar = Number(clip.startBar) || 0;
    const cancion = Number(window.state?.autoComposerSongCounter) || 0;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();

    let salida = midiClip.notes.slice();
    let tocados = 0;
    for (let bar = 0; bar < totalBars; bar += 1) {
      if (!window.esteCompasSuspende(startBar + bar, genero, cancion)) continue;
      const raiz = Number(raices[Math.min(raices.length - 1, bar)]);
      if (!Number.isFinite(raiz)) continue;
      const desde = bar * pasosPorCompas;
      const hasta = desde + pasosPorCompas;
      const delCompas = salida.filter((nota) => {
        const p = Number(nota.startStep) || 0;
        return p >= desde && p < hasta;
      });
      if (!delCompas.length) continue;
      const nuevas = esLaSeccionDeMetales
        ? metalesQueEsperanLaTercera(delCompas, raiz, desde, pasosPorCompas)
        : window.retrasarLaTercera(delCompas, raiz, { pasosPorCompas, inicioDelCompas: desde });
      if (!nuevas) continue;
      salida = salida.filter((nota) => !delCompas.includes(nota)).concat(nuevas);
      tocados += 1;
    }
    if (!tocados) return;
    salida.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    midiClip.notes = salida;
  }

  function sostenerElPadEnVezDeReatacar(clip) {
    if (window.PAD_SOSTENIDO === false) return;
    const pistaColchon = String(clip && clip.trackId || "").toLowerCase();
    // `chords`, `keys` y `strings` entran también (2026-08-30, segunda vuelta), pero con
    // una condición que el pad no necesita: SOLO se funden notas que YA son largas (media
    // parte del compás o más). Esas pistas sirven a dos cosas distintas — el colchón de
    // acordes tenidos, que es lo que aquí se quiere unir, y el COMPING rítmico de house o
    // el chank del funk, que son golpes cortos y repetidos a propósito. Fundir un comping
    // sería destruir el género, exactamente el error que ya se cometió una vez con el
    // ostinato de dark.
    // +reese (2026-08-30): mismo caso que el pad, señalado por el usuario en dnb. Entra con
    // la condición de notas largas: un reese que rueda en semicorcheas es el idioma del
    // género y no se toca; el que sostiene la misma nota compás tras compás, sí.
    if (!clip || !/^(pad|synth_pad|chords|keys|strings|reese)$/.test(pistaColchon)) return;
    const soloNotasLargas = !/^(pad|synth_pad)$/.test(pistaColchon);
    const genero = String(window.state?.autoComposerGenre || "").toLowerCase();
    if (/^(dark|industrial)$/.test(genero)) return;
    const midiClip = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    const pasosPorCompas = window.STEPS || 16;
    const techo = pasosPorCompas * Math.max(1, Math.min(8,
      Number.isFinite(Number(window.PAD_SOSTENIDO_MAX_COMPASES)) ? Number(window.PAD_SOSTENIDO_MAX_COMPASES) : 4));
    // Hueco tolerado entre una nota y la siguiente para considerarlas encadenadas: un
    // paso. Más que eso ya es un silencio escrito a propósito y se respeta.
    const HUECO = 1;
    const porPitch = new Map();
    for (const nota of midiClip.notes) {
      const pitch = Math.round(Number(nota.pitch) || 0);
      if (!porPitch.has(pitch)) porPitch.set(pitch, []);
      porPitch.get(pitch).push(nota);
    }
    const borradas = new Set();
    let fusiones = 0;
    for (const grupo of porPitch.values()) {
      grupo.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      let actual = null;
      for (const nota of grupo) {
        if (!actual) { actual = nota; continue; }
        const finActual = (Number(actual.startStep) || 0) + (Number(actual.durationSteps) || 1);
        const inicio = Number(nota.startStep) || 0;
        const finNota = inicio + (Number(nota.durationSteps) || 1);
        const encadenada = inicio - finActual <= HUECO && inicio >= finActual - 1;
        const cabeEnElTecho = (finNota - (Number(actual.startStep) || 0)) <= techo;
        const bastanteLargas = !soloNotasLargas
          || ((Number(actual.durationSteps) || 1) >= pasosPorCompas / 2
            && (Number(nota.durationSteps) || 1) >= pasosPorCompas / 2);
        if (encadenada && cabeEnElTecho && bastanteLargas) {
          actual.durationSteps = Math.max(1, finNota - (Number(actual.startStep) || 0));
          borradas.add(nota);
          fusiones += 1;
        } else {
          actual = nota;
        }
      }
    }
    if (!fusiones) return;
    midiClip.notes = midiClip.notes.filter((n) => !borradas.has(n));
    midiClip.__padSostenido = (Number(midiClip.__padSostenido) || 0) + fusiones;   // sello para el diagnóstico
  }

  function aplicarRespiracionOrquestal(clip) {
    if (!clip || !/^(keys|strings|pad|synth_pad|chords|winds|brass)$/.test(String(clip.trackId || "").toLowerCase())) return;
    const genero = String(window.state?.autoComposerGenre || "").toLowerCase();
    const esOrquesta = GENEROS_CON_RESPIRACION_ORQUESTAL.test(genero);
    const esColchonElectronico = GENEROS_CON_COLCHON_QUE_RESPIRA.test(genero);
    if (!esOrquesta && !esColchonElectronico) return;
    const midiClip = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    const pasosPorCompas = window.STEPS || 16;
    const barBase = Math.round(Number(clip.startBar) || 0);
    const corte = Math.round(pasosPorCompas * 0.75);   // la última negra calla
    const conRespiracion = [];
    for (const n of midiClip.notes) {
      const paso = Number(n.startStep) || 0;
      const barRel = Math.floor(paso / pasosPorCompas);
      const posEnPeriodo = (barBase + barRel) % 8;
      if (posEnPeriodo === 7) {
        const corteAbs = barRel * pasosPorCompas + corte;
        if (paso >= corteAbs) continue;
        const dur = Number(n.durationSteps) || 1;
        if (paso + dur > corteAbs) n.durationSteps = Math.max(1, corteAbs - paso);
      } else if (posEnPeriodo === 0 && n.__respirada !== true) {
        // Sello POR NOTA, no por clip: el punto único re-refresca el mismo clip muchas veces
        // y un ×0,8 acumulado hundiría la velocity a nada ([[variacion-de-clip-no-idempotente]]).
        n.velocity = Math.max(1, Math.round((Number(n.velocity) || 80) * 0.8));
        n.__respirada = true;
      }
      conRespiracion.push(n);
    }
    if (conRespiracion.length >= 2) {
      midiClip.notes = conRespiracion;
      midiClip.__respiracionOrquestal = true;   // sello: lo lee el snapshot
    }
  }

  // DINÁMICA DE SECCIÓN CONJUNTA (2026-08-23, "que el tutti empuje"). Medido en classical con
  // scripts/eval/densidad-por-fase-headless.js: el acompañamiento ESCRITO es plano por fase —
  // keys 7,5-8 notas/compás y velocity 56-62 en intro, groove, peak y break por igual; strings
  // 44-54; solo el lead cambia. El multiplicador de fase del disparo (×0,76-1,24) mueve la
  // ganancia de todo a la vez, pero un crescendo orquestal es OTRA COSA: más notas, más cortas y
  // más fuertes en el clímax; menos, más largas y más suaves en el valle. Aquí, por compás de
  // DESTINO (los clips se escriben por adelantado):
  //   intro/break/outro → solo los tiempos fuertes (1 y 3), alargados hasta el siguiente, ×0,85;
  //   build             → velocity en rampa ×0,95→×1,10 a lo largo de la fase;
  //   peak/final        → cada nota ≥ negra se divide en dos (el ritmo se dobla), ×1,12.
  // Solo acompañamiento de géneros de forma (orquestales y bandas); lead y bajo no se tocan; el
  // gobernador de densidad sigue decidiendo QUÉ voces entran — esto decide CÓMO toca cada una.
  // Sello por nota (__dinamicaSeccion) contra la re-aplicación en re-refresh.
  // EL COLCHÓN TENIDO DE LA CARA NO SE PARTE EN EL PICO (2026-11-26, juez: philly «cuerdas lujosas», notas ≥8 pasos en el
  // 49 %): la cara que declara `cuerdasTenidas` pide la cuerda larga, y aplicarDinamicaDeSeccion partía cada tenida del
  // estribillo en dos negras, como hace con el acompañamiento que empuja. Se trata como el pad que se sostiene.
  function esColchonTenidoDeLaCara(midiClip) {
    return String(((midiClip && midiClip.__compositionTrace) || {}).generator || '') === 'ColchonTenido';
  }

  // …NI EL DRONE DE LA CARA (2026-12-06, juez de caras, dark:ritual: «drone grave sostenido como cama», notas de 16 pasos
  // o más, y en el pico el pad se partía en dos golpes por compás). En dark e industrial el pad pulsa en el pico a
  // propósito; la cara cuya cama es un drone lo declara con `droneTenido` y su pad no se parte.
  function esDroneTenidoDeLaCara(clip) {
    const pista = String((clip && clip.trackId) || '').toLowerCase();
    const receta = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    // El teclado que es atmósfera, igual (2026-12-26, black metal): el órgano se escribía de compás entero y en el pico,
    // que es donde hace de muro bajo el trémolo, salía partido en dos golpes.
    if (pista === 'keys') return !!(receta && receta.tecladoSostenido === true);
    if (!/^(pad|synth_pad)$/.test(pista)) return false;
    return !!(receta && receta.droneTenido === true);
  }

  function aplicarDinamicaDeSeccion(clip) {
    if (!clip || !/^(keys|strings|pad|synth_pad|chords|winds|brass|guitar_rhythm|guitar_rhythm2|organ)$/.test(String(clip.trackId || "").toLowerCase())) return;
    const genero = String(window.state?.autoComposerGenre || "").toLowerCase();
    // LA ELECTRÓNICA TAMPOCO TENÍA DINÁMICA DE SECCIÓN (2026-08-30, el usuario: "puede que
    // siga un poco plano y como que les falta algo a las composiciones"). Esta función es
    // justo lo que se echa en falta —el acompañamiento CRECE en el build, PEGA en el drop
    // y se recoge en el valle— y su gate dejaba fuera a todos los electrónicos: solo corría
    // en clásica y en los géneros de banda. Es el tercer sitio hoy donde una pieza bien
    // hecha se quedó sin poblar (el colchón que respira y el plan de capas fueron los
    // otros): el trabajo estaba hecho y no llegaba a la mitad del catálogo.
    const esElectronicaConForma = (typeof window.isElectronicGenre === "function") && window.isElectronicGenre(genero);
    const esForma = /^(classical|orchestral|cinematic|medieval)$/.test(genero)
      || (typeof window.isBandGenre === "function" && window.isBandGenre(genero))
      || esElectronicaConForma;
    if (!esForma) return;
    const midiClip = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    // EL SOLO QUE PIDE EL OYENTE NO ES ACOMPAÑAMIENTO (2026-11-18, dirigir-la-banda.js): con la palabra, teclas o metales
    // tocan melodía, y el valle de la intro —solo los tiempos fuertes, tenidos— dejaba el solo en dos notas por clip
    // (medido en los metales de funk: de 10 notas, 2).
    if (midiClip.__soloPrestado === true) return;
    if (midiClip.notes.some((n) => n && n.__dinamicaSeccion === true)) return;   // ya tratado
    const pasosPorCompas = window.STEPS || 16;
    const barBase = Math.round(Number(clip.startBar) || 0);
    const durationBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const faseDe = (bar) => {
      if (typeof window.getAutoComposerPhaseAtBar === "function") {
        const f = window.getAutoComposerPhaseAtBar(bar);
        if (f && f.key) return { key: String(f.key).toLowerCase(), start: Number(f.start), end: Number(f.end) };
      }
      return { key: String(window.state?.autoComposerMacroPhase || "").toLowerCase(), start: NaN, end: NaN };
    };
    const resultado = [];
    let tocado = false;
    for (let barRel = 0; barRel < durationBars; barRel += 1) {
      const desde = barRel * pasosPorCompas;
      const hasta = desde + pasosPorCompas;
      const notasCompas = midiClip.notes.filter((n) => Number(n.startStep) >= desde && Number(n.startStep) < hasta);
      const fase = faseDe(barBase + barRel);
      const marcar = (n) => { n.__dinamicaSeccion = true; return n; };
      if (/^(intro|break|breakdown|outro)$/.test(fase.key) && notasCompas.length > 2) {
        // Valle: los tiempos fuertes, sostenidos hasta el siguiente tiempo fuerte.
        const fuertes = notasCompas.filter((n) => (Number(n.startStep) - desde) % Math.round(pasosPorCompas / 2) === 0);
        if (fuertes.length) {
          const medio = Math.round(pasosPorCompas / 2);
          for (const n of fuertes) {
            const pos = Number(n.startStep) - desde;
            n.durationSteps = Math.max(Number(n.durationSteps) || 1, (pos < medio ? medio : pasosPorCompas) - pos);
            n.velocity = Math.max(1, Math.round((Number(n.velocity) || 80) * 0.85));
            resultado.push(marcar(n));
          }
          tocado = true;
          continue;
        }
      } else if (fase.key === "build" && Number.isFinite(fase.start) && Number.isFinite(fase.end)) {
        const total = Math.max(1, Number(window.state?.autoComposerEffectiveCycleBars) || 1);
        const progreso = ((barBase + barRel) % total) / total;
        const enFase = Math.max(0, Math.min(1, (progreso - fase.start) / Math.max(1e-6, fase.end - fase.start)));
        const mul = 0.95 + enFase * 0.15;
        for (const n of notasCompas) { n.velocity = Math.max(1, Math.min(127, Math.round((Number(n.velocity) || 80) * mul))); resultado.push(marcar(n)); }
        tocado = true;
        continue;
      } else if (/^(peak|drop|chorus|final)$/.test(fase.key)) {
        const negra = Math.round(pasosPorCompas / 4);
        // …SALVO EL ACORDE QUE CANTA EN ONDA (2026-10-11): con `fraseo: 'onda'` los acordes de la cara se TIENEN a
        // propósito (AcordesSostenidos); partirlos en el pico deshacía la onda justo en el drop. Pegan igual (×1,12),
        // pero sin doblar el ritmo. Knob: window.FRASEO_EN_ONDA = false.
        const recetaDelPico = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
        // `acordesTenidos` (2026-12-05, dubby): la cara tiene los acordes sin pedir el fraseo en onda del solista — en el
        // dub-house el acorde largo es el fondo y el golpe lo da el stab con su eco, no cuatro acordes por compás.
        const tenidoEnOnda = recetaDelPico && String(clip.trackId || '').toLowerCase() === 'chords'
          && ((window.FRASEO_EN_ONDA !== false && recetaDelPico.fraseo === 'onda') || recetaDelPico.acordesTenidos === true);
        // …NI EL PAD QUE SE SOSTIENE (2026-10-13, `cadena:enmarcha` en las insignias): sostenerElPadEnVezDeReatacar
        // vuelve a fundir las dos mitades (1.166 notas por canción en house): partirlo era trabajo que no sonaba nunca.
        const padQueSeSostiene = (window.PAD_SOSTENIDO !== false && !/^(dark|industrial)$/.test(genero)
          && /^(pad|synth_pad)$/.test(String(clip.trackId || '').toLowerCase())) || esColchonTenidoDeLaCara(midiClip) || esDroneTenidoDeLaCara(clip);
        // …NI MÁS ALLÁ DEL TOPE DE SU PAPEL (2026-11-05, F3): doblar el ritmo añadía golpes que el director de frase
        // (aplicarDirectorDeFrasePorPapel, 20 pasadas después) volvía a quitar —punk keys: 1.272 notas escritas y
        // borradas por canción—. Se dobla mientras el compás quepa en los golpes que su papel deja; un acorde (varias
        // notas en el mismo paso) se dobla entero o no se dobla.
        const golpesMaximos = window.AcabadoSaneoYRegistro?.golpesMaximosDelClip?.(clip) ?? 99;
        const golpesDelCompas = new Set(notasCompas.map((n) => Math.round(Number(n.startStep))));
        const repeticionPorPaso = new Map();
        for (const n of notasCompas) {
          const dur = Number(n.durationSteps) || 1;
          n.velocity = Math.max(1, Math.min(127, Math.round((Number(n.velocity) || 80) * 1.12)));
          const sePartiria = !tenidoEnOnda && !padQueSeSostiene && dur >= negra && dur >= 2;
          const pasoDeLaRepeticion = Math.round(Number(n.startStep)) + Math.floor(dur / 2);
          if (sePartiria && !repeticionPorPaso.has(pasoDeLaRepeticion)) {
            const cabe = golpesDelCompas.has(pasoDeLaRepeticion) || golpesDelCompas.size < golpesMaximos;
            repeticionPorPaso.set(pasoDeLaRepeticion, cabe);
            if (cabe) golpesDelCompas.add(pasoDeLaRepeticion);
          }
          if (sePartiria && repeticionPorPaso.get(pasoDeLaRepeticion)) {
            const mitad = Math.floor(dur / 2);
            n.durationSteps = mitad;
            const repeticion = Object.assign({}, n, { startStep: Number(n.startStep) + mitad, durationSteps: dur - mitad,
              velocity: Math.max(1, Math.round(n.velocity * 0.92)) });
            resultado.push(marcar(n), marcar(repeticion));
          } else {
            resultado.push(marcar(n));
          }
        }
        tocado = true;
        continue;
      }
      for (const n of notasCompas) resultado.push(n);
    }
    if (!tocado) return;
    // Notas fuera de los compases del clip (no debería haber): se conservan tal cual.
    const dentro = new Set(resultado);
    for (const n of midiClip.notes) if (!dentro.has(n) && Number(n.startStep) >= durationBars * pasosPorCompas) resultado.push(n);
    midiClip.notes = resultado;
    midiClip.__dinamicaSeccion = true;   // sello: lo lee el snapshot
  }

  // CADENCIA DE PERIODO DEL SOLISTA (2026-08-23, "frase pregunta-respuesta en bandas"). El
  // antecedente-consecuente de band-composer vive a escala de MEDIO COMPÁS (8 pasos); a escala
  // de frase el solista de rock/blues/jazz no cerraba nunca: cada compás era material y el
  // oyente no sabía dónde acababa la frase. Una frase de banda es un periodo de 8: la
  // pregunta cierra en el compás 4 sobre la 5ª (semicadencia, queda abierta) y la respuesta
  // en el 8 sobre la RAÍZ del acorde, con la última nota larga hasta el fin del compás. Solo
  // se mueve la ÚLTIMA nota del compás (por la octava más cercana) y se alarga: la melodía
  // es la misma, cambia cómo termina. Bandas y géneros de forma; el blues cierra igual (la
  // tónica es su casa). Sello por nota. (CADENCIA_DE_PERIODO: knob retirado el 2026-10-13.)
  function aplicarCadenciaDePeriodo(clip) {
    // RESPETO AL TEMA (2026-09-07, sonda con pila de llamadas): este paso reescribía las notas de
    // los clips que llevan una cita del tema. El clip sellado por song-theme no se toca.
    { const __mcTema = (window.midiClips && clip && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
      if (__mcTema && __mcTema.__songThemeProtegido) return; }
    if (!clip || !/^(lead|melody|guitar_lead|instrument)$/.test(String(clip.trackId || "").toLowerCase())) return;
    const genero = String(window.state?.autoComposerGenre || "").toLowerCase();
    const esForma = /^(classical|orchestral|cinematic|medieval|jazz|blues|bossanova|salsa|latin|gypsyswing|acustico|celtic|balkan)$/.test(genero)
      || (typeof window.isBandGenre === "function" && window.isBandGenre(genero));
    if (!esForma) return;
    const midiClip = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 3) return;
    // La tonada real celta cierra donde la escribieron (gavotte 11-16: cambiaba La→Sol al final de frase).
    if (window.CeltaDeClip?.esTonadaIntacta(midiClip)) return;
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return;
    const pasosPorCompas = window.STEPS || 16;
    const barBase = Math.round(Number(clip.startBar) || 0);
    const durationBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    let tocado = false;
    for (let barRel = 0; barRel < durationBars; barRel += 1) {
      const pos = (barBase + barRel) % 8;
      if (pos !== 3 && pos !== 7) continue;
      const desde = barRel * pasosPorCompas;
      const hasta = desde + pasosPorCompas;
      const notasCompas = midiClip.notes.filter((n) => Number(n.startStep) >= desde && Number(n.startStep) < hasta);
      if (notasCompas.length < 2) continue;
      const ultima = notasCompas.reduce((a, b) => (Number(b.startStep) > Number(a.startStep) ? b : a));
      if (ultima.__cadencia === true) continue;
      // UN ACORDE NO HACE CADENCIA DE LÍNEA (2026-10-27, espiado en celtic): CeltaStrum escribe díadas en `instrument`
      // (65+72 en el mismo paso); esto cogía UNA de las dos voces, la llevaba a la raíz y la alargaba al fin del compás,
      // clavada sobre la otra voz en la misma altura y el mismo paso: un doble ataque en cada compás 4 y 8. Si el último
      // ataque es polifónico, la pasada no es para él.
      if (notasCompas.some((n) => n !== ultima && Number(n.startStep) === Number(ultima.startStep))) continue;
      const raiz = Number(raices[Math.min(raices.length - 1, barRel)]);
      if (!Number.isFinite(raiz)) continue;
      const objetivoClase = ((pos === 7 ? raiz : raiz + 7) % 12 + 12) % 12;
      // A la octava más cercana del pitch actual (nunca un salto de registro).
      const actual = Number(ultima.pitch) || 60;
      let candidato = actual - ((actual - objetivoClase) % 12 + 12) % 12;
      if (actual - candidato > 6) candidato += 12;
      ultima.pitch = Math.max(24, Math.min(108, candidato));
      const inicio = Number(ultima.startStep) || 0;
      ultima.durationSteps = Math.max(Number(ultima.durationSteps) || 1, hasta - inicio);
      // La anterior que seguía sonando por debajo se recorta en el ataque de la cadencia: una línea es monofónica, y tras
      // cuadrar la última al grado objetivo las dos podían quedar en la MISMA altura solapadas (espiado en orchestral:
      // 18:74x5 + 21:74x11, 2026-10-27).
      for (const n of notasCompas) {
        const ini = Number(n.startStep) || 0;
        if (n === ultima || ini >= inicio) continue;
        const dur = Math.max(1, Number(n.durationSteps) || 1);
        if (ini + dur > inicio) n.durationSteps = Math.max(1, inicio - ini);
      }
      if (pos === 7) ultima.velocity = Math.max(1, Math.min(127, Math.round((Number(ultima.velocity) || 90) * 1.05)));
      ultima.__cadencia = true;
      tocado = true;
    }
    if (tocado) midiClip.__cadenciaDePeriodo = true;   // sello: lo lee el snapshot
  }

  // ── EL PASE DE FRASEO LLEGA A TODAS LAS RUTAS (2026-08-28) ─────────────────────────
  // Descubierto persiguiendo "aún falta fluidez en fusión": los pases que hacen que una
  // línea suene TOCADA —respiración de frase, ligado/articulación y notas de paso— viven
  // en applySharedPhraseArcToClipNotes, y de las rutas de escritura del lead solo algunas
  // lo llaman. La del generador electrónico NO: el propio archivo lo tiene escrito unas
  // miles de líneas más arriba ("su melodía la escribe ElectronicMelodyGenerator, que
  // retorna antes"). O sea que en TODA la electrónica —fusión incluida— el lead salía sin
  // respirar, sin ligar y sin notas de paso, por muy bien afinados que estuvieran esos
  // tres pases. Se arreglaban cosas que a ese lead nunca le llegaban.
  //
  // En vez de perseguir cada `return` de un archivo de doce mil líneas, el pase se aplica
  // AQUÍ, en el punto por el que salen todas: si el clip es de una voz principal y tiene
  // notas, se le pasa el arco al terminar. Es idempotente en la práctica —el ligado y la
  // respiración recortan sobre lo ya recortado, y las notas de paso solo rellenan
  // terceras, que las propias notas de paso convierten en segundas—, así que las rutas
  // que ya lo llamaban no salen perjudicadas por recibirlo dos veces.
  // ANTICIPOS DE FRASE (2026-09-08, vara del fraseo: 0-2 % de anticipos en TODO el motor). Lo que
  // separa un fraseo de 1985 de uno de hoy es la nota que entra en la "y de 4" del compás anterior.
  // Aquí, a la salida, en la electrónica y el pop: (a) LEAD/INSTRUMENT: la primera nota de una
  // frase (arranca en el 1 tras un hueco ≥ 2 pasos) se adelanta 2 pasos, una de cada tres frases
  // (determinista por compás); (b) BAJO: la nota del 1 se adelanta 2 pasos cuando el acorde CAMBIA
  // respecto al compás anterior (el empujón de bajo del house), y si no hay tabla de acordes, una
  // de cada cuatro. Nunca en el primer compás del clip (no hay compás anterior donde entrar) ni si
  // el hueco de 2 pasos no está libre. La duración crece lo que se adelanta: la nota llega al 1.
  // Knob: ANTICIPOS_DE_FRASE (inlineado el 2026-10-16: siempre activo) = false · dosis: ANTICIPOS_DOSIS (def 3 = 1 de cada 3).
  // LA ÚLTIMA NOTA DE LA FRASE SE SOSTIENE (2026-09-23). El usuario, oyendo house en vivo, imitó lo
  // que sonaba: "pipi piribipiribi pipi pipi". Medido después en el catálogo, el % de notas del
  // solista que duran una negra o más: mediana 24 %, pero raggamuffin 2 · techno 2 · acid 2 · salsa 4
  // · metal 5 · celta 7 · deephouse 9, con el 82-97 % de sus notas de dos pasos o menos. En el 303 o
  // en el proceso de techno esa ametralladora ES el idioma; en un saxo de salsa, una guitarra de
  // metal o un violín celta, no: nadie toca así.
  // Aquí no se añade ninguna nota: la última antes de un silencio se ALARGA hasta llenarlo (tope una
  // blanca). Una de cada dos frases, determinista por compás, para que siga habiendo notas cortas.
  // Fuera los géneros de motor continuo. Knob: window.NOTA_FINAL_SE_SOSTIENE = false.
  // No es la lista de familias del máster ni la de trigger-one-shot (check:gemelas): aquí la pregunta
  // es "¿su melodía vive de la ametralladora de notas cortas?", y breakbeat/jungle/goa dicen que sí.
  const SIN_COLA_ES_SU_IDIOMA = /^(acid|psytrance|goa|techno|hardtechno|minimal|gabber|hardcore|industrial|dark|drumandbass|dnb|jungle|breakbeat|dubstep)$/;
  // `ney` (2026-09-23, check:gemelas contra rubato-narrativo): arabic canta con "lead" y "ney", y el
  // ney se quedaba sin su final de frase sostenido — justo el instrumento que más respira.
  const PISTAS_QUE_FRASEAN = /^(lead|melody|guitar_lead|instrument|flute|winds|brass|keys|strings|ney)$/;
  function sostenerFinalesDeFrase(clip) {
    if (window.NOTA_FINAL_SE_SOSTIENE === false || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS_QUE_FRASEAN.test(pista)) return;
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    if (SIN_COLA_ES_SU_IDIOMA.test(genero)) return;
    const midiClip = clip.midiClipId && typeof getMidiClip === 'function' ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    if (midiClip.__songThemeProtegido) return;
    const SPB = window.STEPS || 16;
    const largoDelClip = Math.max(SPB, Math.round(Number(midiClip.length) || SPB));
    const ordenadas = midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const finDe = (n) => Math.round(Number(n.startStep) || 0) + Math.max(1, Math.round(Number(n.durationSteps ?? n.duration) || 1));
    let tocadas = 0;
    for (let i = 0; i < ordenadas.length; i += 1) {
      const nota = ordenadas[i];
      const fin = finDe(nota);
      const siguiente = ordenadas[i + 1];
      const hueco = (siguiente ? Math.round(Number(siguiente.startStep) || 0) : largoDelClip) - fin;
      if (hueco < 2) continue;                                   // no es final de frase: viene otra nota pegada
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps ?? nota.duration) || 1));
      if (duracion >= 4) continue;                               // ya se sostiene
      const compas = Math.floor((Math.round(Number(nota.startStep) || 0)) / SPB);
      if ((Math.round(Number(clip.startBar) || 0) + compas) % 2 !== 0) continue;   // una de cada dos
      const nueva = Math.min(8, duracion + hueco);               // llena el silencio, tope una blanca
      if (nueva <= duracion) continue;
      if (nota.durationSteps !== undefined) nota.durationSteps = nueva;
      if (nota.duration !== undefined) nota.duration = nueva;
      tocadas += 1;
    }
    if (tocadas) midiClip.modifiedAt = Date.now();
  }

  // EL ACENTO DEL COMPÁS (2026-09-23, "que parezca un compositor virtuoso y no nervioso"). La vara
  // del fraseo mide el `acento` como la relación entre la velocity de los tiempos fuertes y la de los
  // débiles, y en el catálogo salía 1,00 en pista tras pista: todas las notas igual de fuertes. Eso
  // es lo que hace que un arreglo correcto suene a secuenciador — un intérprete apoya el 1, deja
  // respirar la "y", y en el backbeat de la banda marca 2 y 4.
  // Solo toca velocity, con un techo de ±8 %, y NO actúa si la pista ya tiene acento propio (más de
  // un 6 % de diferencia): lo que está tocado no se pisa.
  // No es la familia 'club' de partitura-de-cancion (check:gemelas): allí dark va a 'machaque' por su
  // forma; aquí la pregunta es métrica —rejilla de caja de ritmos, acento en el pulso— y dark también.
  const ACENTO_POR_FAMILIA_CLUB = /^(house|deephouse|techhouse|techno|trance|edm|psytrance|goa|acid|minimal|dark|hardtechno|dubstep|drumandbass|jungle|breakbeat|synthwave|fusion)$/;
  function aplicarAcentoMetrico(clip) {
    if (!clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!/^(chords|keys|guitar_rhythm|strings|brass|synth_stab|arp|piano|organ|lead|melody|instrument|guitar_lead)$/.test(pista)) return;
    const midiClip = clip.midiClipId && typeof getMidiClip === 'function' ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 4) return;
    if (midiClip.__songThemeProtegido) return;
    const SPB = window.STEPS || 16;
    const posicion = (nota) => ((Math.round(Number(nota.startStep) || 0) % SPB) + SPB) % SPB;
    const vel = (nota) => Number(nota.velocity) || 90;
    const fuertes = midiClip.notes.filter((n) => posicion(n) % 4 === 0);
    const debiles = midiClip.notes.filter((n) => posicion(n) % 4 !== 0);
    if (!fuertes.length || !debiles.length) return;
    const media = (lista) => lista.reduce((a, n) => a + vel(n), 0) / lista.length;
    const acentoActual = media(fuertes) / Math.max(1, media(debiles));
    if (acentoActual > 1.06) return;   // ya lo toca alguien con criterio
    // En la banda el peso está en 2 y 4 (el backbeat); en el club, en el 1 y en la "y" del contratiempo.
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const esClub = ACENTO_POR_FAMILIA_CLUB.test(genero);
    for (const nota of midiClip.notes) {
      const p = posicion(nota);
      let mul = 0.96;
      if (p === 0) mul = 1.08;
      else if (p === 8) mul = esClub ? 1.02 : 1.06;
      else if (p === 4 || p === 12) mul = esClub ? 0.98 : 1.04;
      else if (p % 2 === 1) mul = esClub ? 1.01 : 0.94;   // en club la "y" tiene su punch
      nota.velocity = multiplicarLaFuerza(vel(nota), mul, pista, 18);   // en el solista de club, con la rodilla del techo
    }
    midiClip.modifiedAt = Date.now();
  }

  function aplicarAnticiposDeFrase(clip) {
    if (!clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    const esLead = /^(lead|instrument|melody|guitar_lead)$/.test(pista);
    const esBajo = /^(bass|bass_synth)$/.test(pista);
    if (!esLead && !esBajo) return;
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const esElectronico = typeof window.isElectronicGenre === 'function' ? window.isElectronicGenre(genero) : false;
    // LA BANDA TAMBIÉN SE ADELANTA (2026-09-22). El pase nació para la electrónica y el pop, y medido
    // hoy en el catálogo la mediana de anticipos es 4,7 % pero metal, salsa, bossanova, indian y
    // reggaeton están a 0-1 %: no les llegaba. Se añaden los géneros de banda cuya anacrusa es de
    // manual (el riff que entra antes del 1). NO entran los de fraseo idiomático escrito —flamenco,
    // celta, árabe, indio, balcánico, gypsy, bossanova—: ahí la entrada la manda su idioma y este
    // pase la pisaría.
    const ESTILOS_CON_ANTICIPO = /^(pop|synthwave|funk|soul|rnb|hiphop|lofi|rock|hardrock|metal|punk|grunge|funkrock|ska|reggae|blues|country|salsa|latin|afrobeats|reggaeton)$/;
    if (!esElectronico && !ESTILOS_CON_ANTICIPO.test(genero)) return;
    // EL BAJO DE COUNTRY CAE EN EL UNO (2026-12-17, juez: honky-tonk, boom-chick en 0 y 8 en el 73 % y no el 80 %). Su
    // two-beat es raíz en el 1 y quinta en el 3; este pase adelantaba la raíz a la «y» del 4 en cada cambio de acorde y
    // el estribillo y el solo se quedaban sin el uno. La melodía de country sí se adelanta.
    if (esBajo && genero === 'country') return;
    const midiClip = clip.midiClipId && typeof getMidiClip === 'function' ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 3) return;
    if (/Reprise|plan-rest/.test(String(midiClip.__compositionTrace?.generator || ''))) return;
    const SPB = window.STEPS || 16;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const startBar = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const dosis = Math.max(2, Math.round(Number(window.ANTICIPOS_DOSIS) || 3));
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    const notas = midiClip.notes;
    const ocupado = (desde, hasta) => notas.some((n) => { const ini = Math.round(Number(n.startStep) || 0); const fin = ini + Math.max(1, Math.round(Number(n.durationSteps ?? n.duration) || 1)); return ini < hasta && fin > desde; });
    let cambios = 0;
    for (let b = 1; b < compases; b += 1) {
      const paso1 = b * SPB;
      const enElUno = notas.filter((n) => Math.round(Number(n.startStep) || 0) === paso1);
      if (!enElUno.length) continue;
      if (ocupado(paso1 - 2, paso1)) continue;   // la "y de 4" ya está ocupada
      let toca = false;
      if (esBajo) {
        const cambiaAcorde = raices && Number.isFinite(Number(raices[b])) && Number.isFinite(Number(raices[b - 1])) && Number(raices[b]) !== Number(raices[b - 1]);
        toca = raices ? cambiaAcorde : ((startBar + b) % 4 === 0);
      } else {
        const huecoAntes = !ocupado(paso1 - 4, paso1);   // arranque de frase: nada en el último tiempo del compás anterior
        toca = huecoAntes && ((startBar + b) % dosis === 0);
      }
      if (!toca) continue;
      for (const n of enElUno) {
        n.startStep = paso1 - 2;
        const dur = Math.max(1, Math.round(Number(n.durationSteps ?? n.duration) || 1)) + 2;
        if (n.durationSteps !== undefined) n.durationSteps = dur;
        if (n.duration !== undefined) n.duration = dur;
        n.__anticipo = true;
      }
      cambios += 1;
    }
    if (cambios) {
      midiClip.modifiedAt = Date.now();
      window.__anticiposStats = (window.__anticiposStats || 0) + cambios;
    }
  }

  // LLAMADA Y RESPUESTA CON LA VOZ INVITADA (2026-09-08, pieza 5 del espectáculo). En el segundo
  // pico el plan trae un invitado (guitarra en synthwave, sax en house…) que hasta hoy tocaba
  // ENCIMA del lead. Dos solistas a la vez no es un diálogo. Dentro de la ventana del invitado, la
  // frase de 4 compases se reparte: el lead canta los tres primeros y CALLA en el cuarto (deja la
  // primera nota, como quien lanza la pregunta); el invitado calla en los tres primeros y RESPONDE
  // en el cuarto.
  function aplicarLlamadaRespuestaInvitado(clip) {
    if (!clip || !window.PlanDeCancion) return;
    const plan = window.PlanDeCancion.actual();
    const v = plan && plan.vozInvitada;
    if (!v || !Number.isFinite(v.desde) || !Number.isFinite(v.hasta)) return;
    const pista = String(clip.trackId || '').toLowerCase();
    const esLead = /^(lead|melody)$/.test(pista);
    const esInvitado = pista === String(v.track || '').toLowerCase();
    if (!esLead && !esInvitado) return;
    const midiClip = clip.midiClipId && typeof getMidiClip === 'function' ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const SPB = window.STEPS || 16;
    const startMusical = typeof window.normalizarCompasAlRelojMusical === 'function'
      ? window.normalizarCompasAlRelojMusical(Math.round(Number(clip.startBar) || 0)) : Math.round(Number(clip.startBar) || 0);
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const inicioPlan = Number(plan.inicio) || 0;
    let cambios = 0;
    const vivas = [];
    for (const n of midiClip.notes) {
      const local = Math.floor(Math.max(0, Math.round(Number(n.startStep) || 0)) / SPB);
      const barAbs = startMusical + Math.min(compases - 1, local);
      const enVentana = barAbs >= v.desde && barAbs <= v.hasta;
      if (!enVentana) { vivas.push(n); continue; }
      const cuartoCompas = (((barAbs - inicioPlan) % 4) + 4) % 4 === 3;
      if (esLead) {
        // pregunta: en el 4.º compás solo queda la primera nota
        if (!cuartoCompas) { vivas.push(n); continue; }
        const primeraDelCompas = !midiClip.notes.some((m) => m !== n && Math.floor(Math.round(Number(m.startStep) || 0) / SPB) === local && Number(m.startStep) < Number(n.startStep));
        if (primeraDelCompas) vivas.push(n); else cambios += 1;
      } else {
        // respuesta: el invitado solo habla en el 4.º compás
        if (cuartoCompas) vivas.push(n); else cambios += 1;
      }
    }
    if (cambios && vivas.length) {
      midiClip.notes = vivas;
      midiClip.modifiedAt = Date.now();
      try { window.TrazaDeGestos && window.TrazaDeGestos.marcar(esLead ? 'llamada-lead' : 'respuesta-invitado', 'refresh', startMusical); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    }
  }

  function aplicarFraseoAlSalir(clip) {
    // RESPETO AL TEMA (2026-09-07, sonda con pila de llamadas): este paso reescribía las notas de
    // los clips que llevan una cita del tema. El clip sellado por song-theme no se toca.
    { const __mcTema = (window.midiClips && clip && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
      if (__mcTema && __mcTema.__songThemeProtegido) return;
      // …NI LA SECUENCIA DE LA 303 (2026-10-28): cuando la 303 hace de lead (goa forest), el arco del solista le
      // reescribía la velocity por posición métrica —borrando la fila de acentos del patrón, que es lo que abre su
      // filtro (acento-303.js)— y le metía notas de paso y respiraciones: cantar encima de un secuenciador.
      if (__mcTema && __mcTema.__patronDe303 && __mcTema.__patronDe303 === __mcTema.notes) return; }
    // ACTIVO POR DEFECTO — y el comentario decía lo contrario (corregido 2026-08-31).
    // Aquí ponía "Opt-in (2026-08-29)… demasiado ancho para dejarlo encendido sin una
    // escucha tranquila", pero el código es `if (FRASEO_EN_TODAS_LAS_RUTAS === false) return`,
    // o sea OPT-OUT, y nadie pone ese flag a false en ningún punto del repo: lleva encendido
    // desde que se escribió. Un comentario que afirma lo contrario que su código es peor que
    // no tener comentario — manda a buscar un interruptor que no existe.
    //   Lo que hace el pase: llevar respiración, ligado y notas de paso a las rutas de
    // escritura del lead que no las recibían (la del generador electrónico retorna antes).
    if (typeof window.applySharedPhraseArcToClipNotes !== "function") return;
    const trackId = String(clip?.trackId || "").toLowerCase();
    // …Y LA BANDA RESPIRA CON ÉL (2026-09-23, petición del usuario: "que parezca más un compositor
    // virtuoso que nervioso"). El arco de frase —preparación · desarrollo · clímax · cadencia— solo
    // llegaba al SOLISTA, así que el acompañamiento tocaba plano mientras la melodía respiraba: eso
    // se oye como notas correctas sin intención. Para los papeles que no son lead, el arco solo
    // modula la VELOCITY (±7 %, el propio módulo lo acota) y no toca ni una nota: la banda empuja y
    // suelta junta, que es lo que hace un grupo de verdad.
    const esSolista = /(lead|solo|melody|^instrument$)/.test(trackId);
    const esAcompanamiento = /^(chords|keys|guitar_rhythm|strings|brass|synth_stab|arp|pad|winds|flute|organ)$/.test(trackId)
      && true;
    if (!esSolista && !esAcompanamiento) return;
    const midiClip = clip?.midiClipId && typeof getMidiClip === "function" ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    // TONADA REAL: el arco como al acompañamiento, solo dinámica (2026-11-16). Con el papel de solista el
    // arco recortaba la cola de cada frase de 4 compases —en gavotte "D C# B A G F#" quedaba en "D C# B"
    // tendida—: es el "entre frases se rompe la melodía" que se oía.
    const tonadaIntacta = Boolean(window.CeltaDeClip?.esTonadaIntacta(midiClip));
    try {
      midiClip.notes = window.applySharedPhraseArcToClipNotes(midiClip.notes, {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: window.STEPS || 16,
        role: (esSolista && !tonadaIntacta) ? "lead" : "acompanamiento",
      });
      midiClip.modifiedAt = Date.now();
    } catch (_e) { window.RedDeFallos?.avisar(_e, "el fraseo nunca puede tumbar la escritura del clip"); }
  }

  // EL TECHO DE LA FUERZA DEL SOLISTA TIENE UN DUEÑO (2026-12-18). Medido con la cadena en marcha (72 géneros): 22
  // pasadas cambian la fuerza de las notas, cada una multiplicando un poco y cortando en 127 por su cuenta. Al solista de
  // la electrónica y lo urbano lo llevan al techo el arco de frase (×1,17 en el clímax), el acento métrico, el director
  // por papel y la escucha del conjunto (tech house: 76 notas de 657 llegan del escritor a 120 o más, y esas cuatro
  // suben otras ~2.500 veces una nota ahí). Cortadas en 127 se empatan: la cumbre y la nota de paso suenan igual de
  // fuertes, y devolverDinamicaAlSolista tenía que borrar la fuerza y rehacerla desde cero (en 20 géneros, 81 clips en
  // tech house). Ahora esas pasadas suben con RODILLA: hasta 98 multiplican igual que antes; por encima cada empujón
  // cuenta menos y nunca pasa de 119, así que la nota más empujada sigue por encima de la menos empujada. La intención
  // de todas sobrevive y la última palabra sobre el techo la tiene esta función.
  const RODILLA_DE_LA_FUERZA = 98;
  const TECHO_DE_LA_FUERZA = 119;   // por debajo de los 120 de la cumbre que ponía devolverDinamicaAlSolista: la red no salta
  const PISTAS_DEL_SOLISTA = /^(lead|melody|instrument)$/;
  function laRodillaRige(pista) {
    if (!PISTAS_DEL_SOLISTA.test(String(pista || '').toLowerCase())) return false;
    const familia = window.GENRE_TAXONOMY?.familyOf?.(String(window.state?.autoComposerGenre || '').toLowerCase());
    return familia === 'electronic' || familia === 'urban';
  }
  function fuerzaConRodilla(fuerzaCruda) {
    if (fuerzaCruda <= RODILLA_DE_LA_FUERZA) return fuerzaCruda;
    const recorrido = TECHO_DE_LA_FUERZA - RODILLA_DE_LA_FUERZA;
    return RODILLA_DE_LA_FUERZA + recorrido * (1 - Math.exp(-(fuerzaCruda - RODILLA_DE_LA_FUERZA) / recorrido));
  }
  // La inversa: una nota que YA está por encima de la rodilla se lee como lo que valía antes de doblarse. Sin esto, un
  // empujón de ×1,01 a una nota en 116 la dejaba en 113 (la rodilla se aplicaba otra vez sobre lo ya doblado); con esto,
  // dos empujones seguidos valen lo mismo que uno con su producto, en cualquier orden.
  const ROZANDO_EL_TECHO = TECHO_DE_LA_FUERZA - 0.5;
  function fuerzaSinRodilla(fuerza) {
    if (fuerza <= RODILLA_DE_LA_FUERZA) return fuerza;
    const recorrido = TECHO_DE_LA_FUERZA - RODILLA_DE_LA_FUERZA;
    return RODILLA_DE_LA_FUERZA - recorrido * Math.log(1 - (Math.min(fuerza, ROZANDO_EL_TECHO) - RODILLA_DE_LA_FUERZA) / recorrido);
  }
  /** La fuerza de una nota multiplicada por `factor`, con el techo que toca a su pista (rodilla en el solista de la
   *  electrónica y lo urbano; en el resto, el corte de siempre entre `suelo` y `techo`). */
  function multiplicarLaFuerza(fuerza, factor, pista, suelo = 1, techo = 127) {
    const actual = Number(fuerza) || 80;
    if (laRodillaRige(pista)) return Math.max(suelo, Math.round(fuerzaConRodilla(fuerzaSinRodilla(actual) * factor)));
    return Math.max(suelo, Math.min(techo, Math.round(actual * factor)));
  }

  // EL SOLISTA SATURADO RECUPERA SU ARCO (2026-10-11, render de house peak: el solista del drop salía con velocity
  // 126-127 en casi todas las notas). La melodía nace con dinámica (symbolic-composer: acentos ~116, fantasmas ~62),
  // pero varias pasadas la multiplican (acento métrico, dinámica de sección, variación) y en el pico se apilan contra
  // el techo: 127 en todo no es «fuerte», es plano — y además elige siempre la capa ff del sampler. Como la guarda del
  // bajo de reserva: solo si llega SATURADO (≥ 60 % de las notas ≥ 120) se le devuelve un arco de frase — cabeza del
  // compás fuerte, tiempos interiores medios, contratiempos suaves, la CUMBRE de la frase arriba y la última nota que
  // se posa. Si trae dinámica real, no se toca. Knob: window.SOLISTA_SIN_SATURAR = false.
  function devolverDinamicaAlSolista(clip) {
    if (window.SOLISTA_SIN_SATURAR === false || !clip) return;
    if (!/^(lead|melody|instrument)$/.test(String(clip.trackId || '').toLowerCase())) return;
    const midiClip = window.midiClips && window.midiClips[clip.midiClipId];
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 4) return;
    const notas = midiClip.notes.filter((nota) => nota && Number.isFinite(Number(nota.velocity)));
    // TODAS las notas del solista pasan por la rodilla, también las que ninguna pasada empujó (revisión cruzada 12-18):
    // una nota que llegaba del escritor en 127 y nadie tocaba se quedaba en 127, por encima de la cumbre empujada y
    // doblada a 119 — el contraste al revés. Con factor 1 lo que ya está bajo la rodilla no cambia.
    if (laRodillaRige(clip.trackId)) for (const nota of notas) nota.velocity = multiplicarLaFuerza(nota.velocity, 1, clip.trackId);
    const saturadas = notas.filter((nota) => Number(nota.velocity) >= 120).length;
    if (saturadas < notas.length * 0.6) return;
    const pasosPorCompas = window.STEPS || 16;
    const ordenadas = notas.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const cumbre = ordenadas.reduce((alta, nota) => (Number(nota.pitch) > Number(alta.pitch) ? nota : alta), ordenadas[0]);
    ordenadas.forEach((nota, indice) => {
      const posicion = ((Math.round(Number(nota.startStep) || 0) % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
      let velocidad = posicion === 0 ? 112 : (posicion % 4 === 0 ? 102 : (posicion % 2 === 0 ? 94 : 86));
      if (nota === cumbre) velocidad = 120;
      if (indice === ordenadas.length - 1) velocidad = Math.min(velocidad, 96);
      velocidad += ((indice * 7) % 9) - 4;   // ±4 determinista: que no suene clavado
      nota.velocity = Math.max(40, Math.min(124, velocidad));
    });
    midiClip.modifiedAt = Date.now();
  }

  window.AcabadoFraseoYDinamica = {
    aplicarAireDeFinDeFrase,
    callarElCompasDelPeriodo,
    alternarRitmicaConElArp,
    resolverLaSuspensionDelClip,
    sostenerElPadEnVezDeReatacar,
    aplicarRespiracionOrquestal,
    aplicarDinamicaDeSeccion,
    aplicarCadenciaDePeriodo,
    aplicarAnticiposDeFrase,
    sostenerFinalesDeFrase,
    aplicarAcentoMetrico,
    aplicarLlamadaRespuestaInvitado,
    aplicarFraseoAlSalir,
    devolverDinamicaAlSolista,
    multiplicarLaFuerza,
    laRodillaRige,
  };
})();
