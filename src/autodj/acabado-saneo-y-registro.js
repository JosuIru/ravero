/**
 * ACABADO DEL CLIP (1/3) · SANEO Y REGISTRO — que lo escrito sea TOCABLE
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14. Cuerpo idéntico línea por
 * línea; lo comprueban `check:cuerposextraidos` y la huella.
 *
 * QUÉ ES LA PASADA DE ACABADO: cuando un generador termina de escribir un clip, el
 * envoltorio público de `refreshAutoDjManagedClipMidi` encadena una veintena de pases
 * sobre lo escrito. Ese es el PUNTO ÚNICO por donde pasan TODOS los escritores, y la
 * razón de que exista está en sus propios comentarios: cablear un post-pase en la cadena
 * de un generador concreto lo dejaba muerto para las demás rutas.
 *
 * ESTE ARCHIVO es la mitad higiénica: quitar solapes en una voz que debe ser única,
 * suavizar saltos de dinámica, apartarse del protagonista, sostener el colchón, rellenar
 * el clip hasta su duración real, quitar unísonos exactos, plegar las capas agudas que se
 * salen de su banda, repartir el registro por rol y las tres manos de guitarra
 * (digitación de seis cuerdas y cuatro trastes, barrido y bends).
 *
 * Los ayudantes llegan por `window.UtilesDeClipMidi`.
 */
(function() {
  'use strict';

  function recortarSolapesDeVozUnica(clip) {
    const trackId = String(clip && clip.trackId || '').toLowerCase();
    if (!/^(lead|instrument|melody|guitar_lead|flute|winds)$/.test(trackId)) return;
    const midiClip = clip.midiClipId && typeof window.getMidiClip === 'function'
      ? window.getMidiClip(clip.midiClipId) : null;
    const notas = midiClip && Array.isArray(midiClip.notes) ? midiClip.notes : null;
    if (!notas || notas.length < 2) return;
    const ataques = new Set();
    for (const n of notas) {
      const paso = Math.round(Number(n.startStep) || 0);
      if (ataques.has(paso)) return;          // hay acorde: no es voz única
      ataques.add(paso);
    }
    const orden = [...notas].sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    for (let i = 0; i < orden.length - 1; i += 1) {
      const inicio = Math.round(Number(orden[i].startStep) || 0);
      const dur = Math.max(1, Math.round(Number(orden[i].durationSteps) || 1));
      const siguiente = Math.round(Number(orden[i + 1].startStep) || 0);
      // DEJAR RESPIRAR EL LEGATO (2026-08-10, oído: "algo está cortando las notas de
      // instrumentos en celta y otros géneros de banda", y antes "el acordeón lo intenta pero
      // le falta estirar un poco algunas notas, coger aire… ahora son todo como notas cortas").
      // Aquí se recortaba la nota hasta el ataque de la siguiente, sin holgura — y el
      // compositor ALARGA a propósito las notas de ≥2 pasos un paso extra para ligarlas
      // (symbolic-composer: "las notas sostenidas se alargan 1 step y solapan ligeramente la
      // siguiente → línea LIGADA y fluida, no picada"). O sea que una capa ponía el legato y
      // esta se lo quitaba entero, dejando cada nota pegada a la siguiente y ninguna ligada.
      // El recorte sigue haciendo falta —dos notas MUY solapadas en una voz monofónica suenan
      // a dos instrumentos— pero un paso de solape es justo lo que hace el legato de un
      // acordeón, una flauta o un violín. Se tolera ese paso; lo que pase de ahí se recorta.
      // Knob MONO_TRIM_HOLGURA (en pasos; 0 restaura el recorte a hueso).
      const holguraLegato = Number.isFinite(Number(window.MONO_TRIM_HOLGURA))
        ? Math.max(0, Math.min(4, Number(window.MONO_TRIM_HOLGURA))) : 1;
      if (inicio + dur > siguiente + holguraLegato) {
        orden[i].durationSteps = Math.max(1, siguiente + holguraLegato - inicio);
      }
    }
  }

  function suavizarDinamicaDeFrase(clip) {
    const trackId = String(clip && clip.trackId || '').toLowerCase();
    if (!/^(lead|instrument|melody|guitar_lead|flute|winds|brass)$/.test(trackId)) return;
    const midiClip = clip.midiClipId && typeof window.getMidiClip === 'function'
      ? window.getMidiClip(clip.midiClipId) : null;
    const notas = midiClip && Array.isArray(midiClip.notes) ? midiClip.notes : null;
    if (!notas || notas.length < 3) return;
    const SALTO_MAXIMO = Math.max(6, Math.min(48, Number(window.MELODY_VELOCITY_MAX_JUMP) || 22));
    const orden = [...notas].sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    let previa = Number(orden[0].velocity) || 90;
    for (let i = 1; i < orden.length; i += 1) {
      const actual = Number(orden[i].velocity) || 90;
      const salto = actual - previa;
      const limitada = Math.abs(salto) <= SALTO_MAXIMO
        ? actual
        : previa + Math.sign(salto) * SALTO_MAXIMO;
      orden[i].velocity = Math.max(18, Math.min(127, Math.round(limitada)));
      previa = orden[i].velocity;
    }
  }

  // RESPONDER ES TOCAR EN LOS HUECOS DEL OTRO (2026-09-09, movimiento 6 del informe). El papel
  // 'responde' solo puntuaba a favor de los pasos tardíos del compás: una preferencia ciega. Los
  // ataques REALES del protagonista ya se publican y los usa la guitarra rítmica (leadAtacaEnPaso,
  // el punto único del diálogo); si la voz que responde cae encima de uno, se aparta medio tiempo,
  // y si tampoco cabe ahí, se retira de volumen. Eso es contestar, no acompañar.
  function apartarseDelProtagonista(papel, nota, clip, SPB) {
    if (papel !== "responde") return;
    if (typeof window.UtilesDeClipMidi.leadAtacaEnPaso !== "function" || !nota) return;
    try {
      const pasoEnClip = Math.round(Number(nota.startStep) || 0);
      if (!window.UtilesDeClipMidi.leadAtacaEnPaso(clip, pasoEnClip, SPB)) return;
      const desplazado = pasoEnClip + 2;
      if (!window.UtilesDeClipMidi.leadAtacaEnPaso(clip, desplazado, SPB) && desplazado % SPB !== 0) {
        nota.startStep = desplazado;
        nota.durationSteps = Math.max(1, (Number(nota.durationSteps) || 1) - 1);
      } else {
        nota.velocity = Math.max(14, Math.round((Number(nota.velocity) || 80) * 0.6));
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'papel responde: huecos'); }
  }

  // UN COLCHÓN SOSTIENE (2026-09-09, movimiento 6). 'colchon' adelgazaba a tres notas por compás
  // pero las dejaba cortas, así que sonaba a acompañamiento ralo en vez de a colchón. Las
  // supervivientes se alargan hasta la siguiente (o hasta el fin del compás): mismas notas, otra
  // función.
  function sostenerElColchon(papel, salida, barLocal, SPB, clip, midiClip) {
    if (papel !== "colchon" && papel !== "colchón") return;
    // LA RESPIRACIÓN DEL PERÍODO SE RESPETA (2026-10-27, cadena:enmarcha en 63 géneros: 214 duraciones que
    // aplicarRespiracionOrquestal había recortado —la última negra del compás 7 de cada 8 calla— y este alargue
    // devolvía al fin del compás en house, edm, trance, dnb, dubstep, synthwave, clásica y orquestal). La respiración
    // corre antes (pasada 23) y deja su sello en el clip; aquí, en ese compás, el colchón se sostiene hasta el corte y
    // no más allá: el aire del final de frase es lo único que esta pasada no debe rellenar.
    const compasAbsoluto = Math.round(Number(clip && clip.startBar) || 0) + barLocal;
    const respira = Boolean(midiClip && midiClip.__respiracionOrquestal) && compasAbsoluto % 8 === 7;
    const delCompas = salida
      .filter((n) => Math.floor((Number(n.startStep) || 0) / SPB) === barLocal)
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    // EL ACORDE NO ES UNA LÍNEA (2026-09-23, cazado espiando el pad de acid: `0/39/1 0/41/1 0/48/16`).
    // "Hasta la siguiente" se leía como la siguiente NOTA de la lista, y en un acorde las voces empiezan
    // en el MISMO paso: la siguiente de la grave empieza donde ella, y quedaba en max(1, 0) = 1 paso. En
    // todo el catálogo, de cada acorde de colchón solo se sostenía la voz de arriba; las demás eran un
    // chasquido. Y el tope de un compás deshacía la ligadura que el pad ya traía (sostenerElPadEnVez…).
    // Ahora las voces de un mismo ataque comparten final —el siguiente ataque DISTINTO o el fin del
    // compás— y esto solo ALARGA, como dice su cabecera: una nota que ya sonaba más, se queda.
    const finCompas = respira ? barLocal * SPB + Math.round(SPB * 0.75) : (barLocal + 1) * SPB;
    const ataques = [...new Set(delCompas.map((n) => Math.round(Number(n.startStep) || 0)))].sort((a, b) => a - b);
    for (const nota of delCompas) {
      const inicio = Math.round(Number(nota.startStep) || 0);
      const siguienteAtaque = ataques.find((paso) => paso > inicio);
      const hasta = Number.isFinite(siguienteAtaque) ? siguienteAtaque : finCompas;
      nota.durationSteps = Math.max(Math.round(Number(nota.durationSteps) || 1), Math.max(1, hasta - inicio));
    }
  }

  // EL RALEO CONSERVA LA FIGURA (2026-10-01, lector `riff` + espía de pila). El director de frase
  // topa las notas por compás del que acompaña y elegía CUÁLES quedaban compás a compás, puntuando
  // por velocity —que los generadores humanizan con azar— y con un sorteo por compás. En una
  // melodía eso está bien; en un acompañamiento rítmico deshace lo único que tiene, que es la
  // figura: el montuno de salsa salía con 26 ritmos distintos en 96 compases (su generador escribe
  // las ocho corcheas), el skank perdía golpes al azar y los acordes quedaban a medias porque el
  // tope contaba NOTAS (un rasgueo de tres voces gastaba tres).
  // Para los clips de papel rítmico (traza role 'rhythm') el tope cuenta ATAQUES y se decide UNA
  // vez por canción, pista, papel y fase: los pasos que más pesan en el primer clip que llega son
  // la figura de esa sección, y todos sus compases la tocan igual. Al cambiar de fase cambia el
  // papel o la figura — la sección se oye en el acompañamiento. Knob RALEO_CONSERVA_LA_FIGURA
  // (en window; a false vuelve al raleo por compás).
  const figurasDeRaleoPorSeccion = new Map();
  function figuraDeRaleo(clave, notas, pasosPorCompas, maximoDeAtaques, papel) {
    if (figurasDeRaleoPorSeccion.has(clave)) return figurasDeRaleoPorSeccion.get(clave);
    const porPaso = new Map();
    const compasesVistos = new Set();
    for (const nota of notas) {
      const pasoAbsoluto = Math.round(Number(nota.startStep) || 0);
      const pasoLocal = ((pasoAbsoluto % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
      const compasLocal = Math.floor(Math.max(0, pasoAbsoluto) / pasosPorCompas);
      compasesVistos.add(compasLocal);
      const ficha = porPaso.get(pasoLocal) || { compases: new Set(), velocidadMaxima: 0, duracionMaxima: 0, anticipa: false };
      ficha.compases.add(compasLocal);
      if (nota.__anticipaElAcorde) ficha.anticipa = true;
      ficha.velocidadMaxima = Math.max(ficha.velocidadMaxima, Math.round(Number(nota.velocity) || 80));
      ficha.duracionMaxima = Math.max(ficha.duracionMaxima, Math.round(Number(nota.durationSteps) || 1));
      porPaso.set(pasoLocal, ficha);
    }
    const totalDeCompases = Math.max(1, compasesVistos.size);
    const candidatos = [...porPaso.entries()].map(([pasoLocal, ficha]) => {
      let puntos = ficha.velocidadMaxima;
      if (pasoLocal % 4 === 0) puntos += 24;
      if (ficha.duracionMaxima >= 2) puntos += 16;
      if (papel === "responde") puntos += pasoLocal >= pasosPorCompas / 2 ? 20 : (pasoLocal < 6 ? -30 : 0);
      if ((papel === "colchon" || papel === "colchón") && pasoLocal === 0) puntos += 14;
      // Un paso que solo aparece en algún compás suelto es un adorno, no la figura… salvo la ANTICIPACIÓN (2026-11-03,
      // montuno de salsa): sale justo en los compases donde cambia el acorde, y es la que lleva el acorde nuevo.
      if (ficha.anticipa) return { pasoLocal, puntos: puntos + 40 };
      return { pasoLocal, puntos: puntos * (ficha.compases.size / totalDeCompases) };
    }).sort((a, b) => (b.puntos - a.puntos) || (a.pasoLocal - b.pasoLocal));
    const figura = new Set(candidatos.slice(0, Math.max(1, maximoDeAtaques)).map((candidato) => candidato.pasoLocal));
    if (figurasDeRaleoPorSeccion.size > 400) figurasDeRaleoPorSeccion.clear();
    figurasDeRaleoPorSeccion.set(clave, figura);
    return figura;
  }

    // EL TOPE ES DE GOLPES, NO DE VOCES (2026-10-18, PLAN-DIEZ F1.6: «synth_stab de house a negra
    // aunque HouseStab escribe a contratiempo»). El tope nació para el arp de una voz, donde nota y
    // golpe son lo mismo. En un acorde no: el stab de house escribe [0,3,7,10,12] con 4-5 voces por
    // golpe, «acompaña» lo topaba a 5 NOTAS = un solo acorde (el del 1, que puntúa +24) y «responde»
    // a 3 = medio acorde en el 12. Espiado con la cadena de acabado envuelta: sale de aquí [0], y
    // SeccionQueVuelve memorizaba ese ritmo roto y lo devolvía en cada sección. Ahora se eligen los
    // GOLPES con mejor nota y se queda el acorde entero de cada uno; con una voz por golpe, idéntico.
    // Knob: window.RALEO_POR_GOLPE = false.
  function elegirPorGolpes(puntuadas, maxPorCompas) {
    const golpesDelCompas = new Map();
    for (const entrada of puntuadas) {
      const paso = Math.round(Number(entrada.nota.startStep) || 0);
      const golpe = golpesDelCompas.get(paso);
      if (golpe) { golpe.entradas.push(entrada); golpe.score = Math.max(golpe.score, entrada.score); }
      else golpesDelCompas.set(paso, { paso, score: entrada.score, entradas: [entrada] });
    }
    const hayAcordes = golpesDelCompas.size < puntuadas.length;
    if (window.RALEO_POR_GOLPE !== false && hayAcordes) {
      if (maxPorCompas < 99 && golpesDelCompas.size > maxPorCompas) {
        return [...golpesDelCompas.values()]
          .sort((a, b) => b.score - a.score)
          .slice(0, maxPorCompas)
          .sort((a, b) => a.paso - b.paso)
          .flatMap((golpe) => golpe.entradas);
      }
      return puntuadas;
    }
    if (maxPorCompas < 99 && puntuadas.length > maxPorCompas) {
      return puntuadas
        .slice()
        .sort((a, b) => b.score - a.score)
        .slice(0, maxPorCompas)
        .sort((a, b) => (Number(a.nota.startStep) || 0) - (Number(b.nota.startStep) || 0));
    }
    return puntuadas;
  }

  // EL TOPE DEL PAPEL, CONSULTABLE AL ESCRIBIR (2026-11-05, F3 retiro 4; el usuario eligió «escribir ya dentro del tope»).
  // Los golpes por compás que el director deja a cada papel: el escritor que los pregunta elige su FIGURA dentro del tope
  // (el piano de punk: negras con empuje en vez de corcheas recortadas por puntuación) y esta pasada ya no tiene nada que
  // quitar. Una sola cuenta para los dos.
  function faseDelClip(clip) {
    const startBar = window.UtilesDeClipMidi.compasMusicalDelClip(clip);
    return (typeof window.getAutoComposerPhaseAtBar === "function")
      ? String(window.getAutoComposerPhaseAtBar(startBar)?.key || window.state?.autoComposerMacroPhase || "")
      : String(window.state?.autoComposerMacroPhase || "");
  }
  function papelDelClip(clip, trackId) {
    // EL SOLO PRESTADO ES PROTAGONISTA (2026-11-21): el del pasaje instrumental se escribe por delante del compás que
    // suena, así que el director (que pregunta por el presente) no lo sabe; la marca del clip sí.
    if (clip && window.PasajeInstrumental?.soleaElClip?.(String(trackId || clip.trackId || "").toLowerCase(), clip.startBar, clip.durationBars)) return "protagonista";
    if (typeof window.DirectorMusical?.papelDe !== "function") return "";
    const genre = String(window.state?.autoComposerGenre || "").toLowerCase();
    return String(window.DirectorMusical.papelDe(genre, faseDelClip(clip), String(trackId || clip.trackId || "").toLowerCase()) || "").toLowerCase();
  }
  // LO QUE NO SE RALEA: el riff de la canción (la guitarra dobla al bajo, que está exento) y LOS OSTINATOS DE IDIOMA
  // (2026-11-05, F3; decisión del usuario: «exentos los ostinatos»). El montuno de salsa, el chug de rock, el arpegio de
  // trance/edm y el skank de ska son la figura que define el género: con el tope de `acompana` (5) o `colchon` (3) el
  // arpegio de edm pasaba de 16 semicorcheas a 5 golpes y el montuno perdía su vaivén. Solo en pistas de acompañamiento:
  // si el mismo escritor toca la voz (el MamboStaccato de la guitarra solista de salsa), el tope de su papel sigue.
  // …Y EL BAJO ALBERTI (2026-11-06): la figura de ocho corcheas del teclado clásico (raíz-quinta-tercera-quinta) quedaba
  // en 5 golpes con el tope de `acompana` (classical pastoral: 618 notas por canción) y dejaba de ser un Alberti.
  // …Y EL JANGLE DEL POP INDIE (2026-11-08, misma decisión: la mano que va y vuelve en corcheas ES la cara).
  // …Y EL BOOGIE DEL BLUES (2026-11-19, misma decisión: el dum-da de la rítmica es la métrica del género; recortado a 5
  // golpes salía x.x.x...x...x... en todas las caras y el shuffle se quedaba sin tresillo).
  // …Y EL CHUCKING DE DISCO-FUNK (2026-11-20, guitarras-de-clip: generarChucking): las semicorcheas apagadas son el pulso.
  // …Y EL RIFF DEL CLAVINET DE FUNK (2026-12-26, guitarras-de-clip: generarRiffDeClavinet): una línea de una sola nota a
  // semicorcheas; con cinco golpes deja de ser un riff. Son nueve notas por compás donde el chank ponía quince.
  const OSTINATOS_DE_IDIOMA = /^(MontunoPattern|ChugPattern|TranceArp|MamboStaccato|AlbertiClasico|PopJangle|BluesBoogiePattern|FunkChucking|ClavinetRiff)/;
  const VOCES_QUE_CANTAN_EL_TEMA = /^(lead|melody|guitar_lead|vocal|flute|fiddle|violin|sax|trumpet|ney)$/;
  // LÍNEAS QUE SE TOCAN ENTERAS AUNQUE LAS LLEVE UNA VOZ QUE CANTA (2026-11-06, decisión del usuario): la 303 que rueda en
  // goa (semicorcheas: con papel acompaña quedaba en 5 golpes sueltos, 1.890 notas quitadas por canción, «sonidillos»)
  // acompaña entera y más suave (ver suavizarLaLineaQueRueda); la flauta celta que dobla la tonada al unísono la toca
  // entera con el violín, como en una sesión irlandesa (con papel responde le quedaban 3 golpes: 152 notas).
  // El pedal hipnótico de goa (goa-hypno-pedal, semicorcheas sobre una nota: 14 golpes por compás) es la misma línea que
  // rueda y tiene la misma decisión (2026-11-06; cara night: 2.150 notas quitadas por canción).
  const LINEAS_QUE_RUEDAN_EN_GOA = /^PhraseBank:goa-(rolling-303|hypno-pedal)/;
  // LA 303 Y EL LEAD QUE MUTA (2026-11-07, la misma decisión): la línea acid (AcidLine303, y SecuenciaDeLead, su variante
  // sin resbalón) escribe 10 golpes por compás en el arp de acid y el tope de `acompana` la dejaba en 5 —2.010-3.170 notas
  // quitadas por canción, la firma del género a medias—; en psytrance fullon lleva el lead (566). El lead que muta del
  // banco (psy-morphing-lead, goa-morph-lead: semicorcheas que cambian una nota cada vuelta) quedaba en 5 golpes sueltos
  // (psy progressive: 1.736 notas). Enteras; la dinámica del papel se sigue aplicando (el suavizado extra es solo de goa).
  const LINEAS_QUE_SE_TOCAN_ENTERAS = /^(PhraseBank:goa-rolling-303|PhraseBank:goa-hypno-pedal|CeltaUnison|AcidLine303|SecuenciaDeLead|PhraseBank:(psy-morphing|goa-morph)-lead)/;
  // …Y EL RIFF DE STAB QUE ES LA CARA (2026-11-17, gabber rotterdam; el usuario: «abre la excepción para que dé los cuatro
  // contratiempos»). Su carta pide un stab de 4-8 golpes a contratiempo —lo que la separa de martillo— y con el tope de
  // `responde` (3) se quedaba en 6, 10 y 14. La cara lo declara con `riffDeStab`; solo vale para su pista de stab.
  function esElRiffDeStabDeLaCara(clip) {
    if (String((clip && clip.trackId) || "").toLowerCase() !== "synth_stab") return false;
    const receta = typeof window.getActiveSongRecipe === "function" ? window.getActiveSongRecipe() : null;
    return Boolean(receta && receta.riffDeStab === true);
  }
  function figuraQueNoSeRalea(clip, midiClip) {
    if (esElRiffDeStabDeLaCara(clip)) return true;
    if (midiClip && midiClip.__figuraQueNoSeRalea === true) return true;   // lo declara el escritor del clip (estribillo de ska-punk, guitarras-de-clip.js)
    const generador = String((((midiClip && midiClip.__compositionTrace) || clip.__compositionTrace || {}).generator) || "");
    if (/^GuitarraDelRiff/.test(generador) || LINEAS_QUE_SE_TOCAN_ENTERAS.test(generador)) return true;
    return OSTINATOS_DE_IDIOMA.test(generador) && !VOCES_QUE_CANTAN_EL_TEMA.test(String(clip.trackId || "").toLowerCase());
  }
  function golpesPorCompasDelPapel(papel) {
    return papel === "responde" ? 3
      : (papel === "acompana" || papel === "acompaña" ? 5
      : (papel === "colchon" || papel === "colchón" ? 3 : 99));
  }
  /** Golpes por compás que el director dejará a este clip (99 = sin tope). Para el escritor que quiera cumplirlo. */
  function golpesMaximosDelClip(clip) {
    if (!clip) return 99;
    const trackId = String(clip.trackId || "").toLowerCase();
    if (!trackId || /(kick|snare|hihat|clap|tom|drum|perc|bass|sub|808)/.test(trackId)) return 99;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (figuraQueNoSeRalea(clip, midiClip)) return 99;
    const papel = papelDelClip(clip, trackId);
    if (!papel || papel === "descansa") return 99;
    return golpesPorCompasDelPapel(papel);
  }

  /** LA VOZ QUE RESPONDE CONTESTA CON LA COLA DE SU FRASE (2026-11-05, F3 retiro 4). Con papel `responde` el director deja
   *  3 golpes por compás y elegía notas sueltas por puntuación: la melodía salía agujereada (lead de trance 1.473 notas
   *  por canción, funk 507, soul 383). Un músico que contesta toca el FINAL de la frase, seguido: aquí se quedan los
   *  últimos golpes de cada compás, hasta el tope, con su duración. La llaman los escritores de la voz al escribir
   *  (LeadConModelo, la frase del banco); el director ya no encuentra nada que quitar. */
  function responderConLaColaDeLaFrase(clip, midiClip) {
    if (!clip || !midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const trackId = String(clip.trackId || "").toLowerCase();
    if (papelDelClip(clip, trackId) !== "responde") return;
    const golpesMaximos = golpesMaximosDelClip(clip);
    const pasosPorCompas = window.STEPS || 16;
    const pasosPorCompasDeCadaCompas = new Map();
    for (const nota of midiClip.notes) {
      const paso = Math.round(Number(nota.startStep) || 0);
      const compas = Math.floor(paso / pasosPorCompas);
      if (!pasosPorCompasDeCadaCompas.has(compas)) pasosPorCompasDeCadaCompas.set(compas, new Set());
      pasosPorCompasDeCadaCompas.get(compas).add(paso);
    }
    const pasosQueSeQuedan = new Set();
    for (const pasos of pasosPorCompasDeCadaCompas.values()) {
      for (const paso of [...pasos].sort((a, b) => a - b).slice(-golpesMaximos)) pasosQueSeQuedan.add(paso);
    }
    if (pasosQueSeQuedan.size === new Set(midiClip.notes.map((nota) => Math.round(Number(nota.startStep) || 0))).size) return;
    midiClip.notes = midiClip.notes.filter((nota) => pasosQueSeQuedan.has(Math.round(Number(nota.startStep) || 0)));
  }

  /** EL COLCHÓN LIGA LAS NOTAS DE PASO (2026-11-07, F3 retiro 4). Las cuerdas de soul las escribe el compositor simbólico
   *  con la frase pentatónica de la voz (3-4 notas por compás) y el director, con el tope de `colchon` (3), borraba una
   *  por compás (philly: 143 notas por canción): quedaba un hueco donde la cuerda había estado. Una sección que acompaña
   *  y se pasa de notas no deja huecos: liga la nota de paso a la anterior y la frase sigue en legato. Recibe el compás
   *  del escritor (grados y duraciones contiguos, que suman el compás) y devuelve uno dentro del tope con la misma suma.
   *  Para `responde` no hace nada: esa voz contesta con la cola de su frase (responderConLaColaDeLaFrase). */
  function ligarLaFraseDentroDelTope(clip, grados, duraciones) {
    if (!Array.isArray(grados) || !Array.isArray(duraciones) || grados.length !== duraciones.length) return null;
    const trackId = String(clip?.trackId || "").toLowerCase();
    if (!clip || papelDelClip(clip, trackId) === "responde") return null;
    const golpesMaximos = golpesMaximosDelClip(clip);
    if (grados.length <= golpesMaximos) return null;
    const gradosLigados = grados.slice();
    const duracionesLigadas = duraciones.slice();
    while (gradosLigados.length > golpesMaximos) {
      let inicio = 0;
      const inicios = duracionesLigadas.map((duracion) => { const suyo = inicio; inicio += Number(duracion) || 0; return suyo; });
      // La primera nota del compás se queda siempre; de las demás se liga primero la más corta a contratiempo (la de paso).
      const candidatas = inicios.map((paso, indice) => ({ indice, paso, duracion: Number(duracionesLigadas[indice]) || 0 })).slice(1);
      const debiles = candidatas.filter((candidata) => candidata.paso % 4 !== 0);
      const ligada = (debiles.length ? debiles : candidatas).sort((a, b) => (a.duracion - b.duracion) || (b.indice - a.indice))[0];
      duracionesLigadas[ligada.indice - 1] += duracionesLigadas[ligada.indice];
      gradosLigados.splice(ligada.indice, 1);
      duracionesLigadas.splice(ligada.indice, 1);
    }
    return { grados: gradosLigados, duraciones: duracionesLigadas };
  }

  const GENEROS_QUE_YA_ESCRIBEN_DENTRO_DEL_TOPE = /^(punk|metal|techno|hiphop|newage|lofi|ambient|gospel|rnb|disco|house|rock|edm|trance|pop|country)$/;
  const contadoresDelTope = { clipsComprobados: 0, golpesQueQuitaria: 0 };
  function anotarLoQueQuitariaElTope(clip, midiClip, notas, tope, pasosPorCompas, generador) {
    contadoresDelTope.clipsComprobados += 1;
    const golpesPorCompas = new Map();
    for (const nota of notas) {
      const compas = Math.floor(Math.max(0, Number(nota.startStep) || 0) / pasosPorCompas);
      if (!golpesPorCompas.has(compas)) golpesPorCompas.set(compas, new Set());
      golpesPorCompas.get(compas).add(Math.round(Number(nota.startStep) || 0));
    }
    let sobran = 0;
    for (const golpes of golpesPorCompas.values()) sobran += Math.max(0, golpes.size - tope);
    if (!sobran) return;
    contadoresDelTope.golpesQueQuitaria += sobran;
    window.RedDeFallos?.anotar(new Error(`${sobran} golpe(s) por encima del tope ${tope} en ${clip.trackId} (${generador || '?'})`), 'DirectorDeFrase.soloComprueba');
  }

  // El protagonista sube con la rodilla del techo en el solista de club (AcabadoFraseoYDinamica.multiplicarLaFuerza,
  // 2026-12-18); el resto de papeles, el corte de siempre.
  function fuerzaDelPapel(fuerza, factorDelPapel, pista) {
    if (window.AcabadoFraseoYDinamica?.multiplicarLaFuerza) return window.AcabadoFraseoYDinamica.multiplicarLaFuerza(fuerza, factorDelPapel, pista, 16, 126);
    return Math.max(16, Math.min(126, Math.round((Number(fuerza) || 80) * factorDelPapel)));
  }
  function aplicarDirectorDeFrasePorPapel(clip) {
    // RESPETO AL TEMA (2026-09-07, sonda con pila de llamadas): este paso reescribía las notas de
    // los clips que llevan una cita del tema. El clip sellado por song-theme no se toca.
    { const __mcTema = (window.midiClips && clip && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
      if (__mcTema && __mcTema.__songThemeProtegido) return; }
    if (!clip || !window.esClipReescribiblePorElMotor(clip)) return;
    const trackId = String(clip.trackId || "").toLowerCase();
    if (!trackId || /(kick|snare|hihat|clap|tom|drum|perc|bass|sub|808)/.test(trackId)) return;
    if (typeof window.DirectorMusical?.papelDe !== "function") return;
    const midiClip = clip.midiClipId && typeof window.getMidiClip === "function"
      ? window.getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    // La segunda voz de la tonada celta tiene sus papeles escritos (respuesta, segunda, unísono): el raleo
    // por papel le quitaba la nota del pulso y dejaba la segunda empezando a destiempo (11-16).
    if (window.CeltaDeClip?.esTonadaIntacta(midiClip)) return;

    const genre = String(window.state?.autoComposerGenre || "").toLowerCase();
    const startBar = window.UtilesDeClipMidi.compasMusicalDelClip(clip);
    const papel = papelDelClip(clip, trackId);
    if (!papel) return;
    const fase = faseDelClip(clip);

    const SPB = window.STEPS || 16;
    const notas = midiClip.notes
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (!notas.length) return;

    // El silencio real de `descansa` lo aplica la orquestación de volumen/section-gate.
    // Esta capa común no vacía clips: el auditor y el regenerador tratan un clip melódico
    // vacío como fallo de cobertura, no como decisión expresiva.
    if (papel === "descansa") return;

    // PAPEL "MOTOR" (2026-09-08, synthwave de referencia): el ostinato que no para. 'acompana'
    // topaba el arp a 5 notas por compás (se quedaba en los acentos: un pedal de negras) justo
    // en el verso y el clímax, donde la partitura dice "el arp motorik nunca cede". El motor no
    // tiene tope de notas; solo baja un punto de velocity para quedar bajo la voz.
    // EL RIFF DE LA CANCIÓN NO SE RALEA (2026-11-05, F3): la guitarra que dobla el riff del bajo (GuitarraDelRiff) traía
    // 8-12 golpes por compás y el tope de `acompana` la dejaba en 5, mientras el bajo —exento— tocaba el riff entero: el
    // unísono se rompía (metal thrash: 2.391 notas por canción quitadas; punk 751). La densidad del riff es su identidad;
    // la dinámica del papel (factorVel) y el apartarse del protagonista se siguen aplicando.
    const generadorDelClip = String(((midiClip.__compositionTrace || clip.__compositionTrace || {}).generator) || "");
    const esElRiffDeLaCancion = figuraQueNoSeRalea(clip, midiClip);
    // LA VOZ QUE DOBLA AL LEAD NO SE APARTA DE ÉL (2026-11-06, el usuario: «la flauta parece que va a lo suyo»). Con el
    // papel 'responde', cada nota que cae en un ataque del lead se corre dos pasos para contestar en sus huecos; la flauta
    // celta (CeltaUnison) toca justo esos ataques porque DOBLA la tonada, y acababa una corchea por detrás del acordeón en
    // media canción (zortziko: 46 % de los golpes del lead doblados). Dobla: no contesta.
    const papelAlApartarse = /^CeltaUnison/.test(generadorDelClip) ? null : papel;
    const topeDelPapel = esElRiffDeLaCancion ? 99 : golpesPorCompasDelPapel(papel);
    // RETIRO 4: DONDE LOS ESCRITORES YA ESCRIBEN DENTRO DEL TOPE, ESTO SOLO COMPRUEBA (2026-11-05, F3). Sonda del tope en
    // 26 géneros tras las tandas 3-5: no quita nada en punk, metal, techno, hiphop, newage, lofi, ambient, gospel, rnb y
    // disco; tras la tanda 8 (ostinatos enteros, stab y rasgueo dentro del tope) también house, rock, edm y trance; el 11-06, pop y country (0 notas en 3 canciones tras la nota de paso dentro del tope). Ahí la dinámica del papel (fuerza, apartarse del protagonista, el colchón que sostiene) se sigue aplicando,
    // pero no se borra: se cuenta y se anota en RedDeFallos con el generador, para que el escritor lo arregle.
    const soloCompruebaElTope = GENEROS_QUE_YA_ESCRIBEN_DENTRO_DEL_TOPE.test(genre) && topeDelPapel < 99;
    if (soloCompruebaElTope) anotarLoQueQuitariaElTope(clip, midiClip, notas, topeDelPapel, SPB, generadorDelClip);
    const maxPorCompas = soloCompruebaElTope ? 99 : topeDelPapel;
    // La línea que rueda entera mientras acompaña va un escalón más abajo que el resto del acompañamiento: segundo plano.
    const suavizarLaLineaQueRueda = LINEAS_QUE_RUEDAN_EN_GOA.test(generadorDelClip)
      && /^(acompana|acompaña|colchon|colchón|responde)$/.test(papel) ? 0.8 : 1;
    const factorVel = suavizarLaLineaQueRueda * (papel === "protagonista" ? 1.04
      : (papel === "responde" ? 0.92
      : (papel === "acompana" || papel === "acompaña" ? 0.88
      : (papel === "colchon" || papel === "colchón" ? 0.78
      : (papel === "motor" ? 0.9 : 1)))));

    const grupos = new Map();
    for (const nota of notas) {
      const bar = Math.floor(Math.max(0, Number(nota.startStep) || 0) / SPB);
      if (!grupos.has(bar)) grupos.set(bar, []);
      grupos.get(bar).push(nota);
    }

    const esFiguraRitmica = window.RALEO_CONSERVA_LA_FIGURA !== false && maxPorCompas < 99
      && String((midiClip.__compositionTrace && midiClip.__compositionTrace.role) || "") === "rhythm";
    const figuraDeLaSeccion = esFiguraRitmica
      ? figuraDeRaleo([Number(window.state?.autoComposerSongCounter) || 0, genre, trackId, papel, fase].join("|"), notas, SPB, maxPorCompas, papel)
      : null;

    const salida = [];
    for (const [barLocal, grupo] of grupos.entries()) {
      const absBar = startBar + barLocal;
      if (figuraDeLaSeccion) {
        const pasoLocalDe = (nota) => (((Math.round(Number(nota.startStep) || 0)) % SPB) + SPB) % SPB;
        const pasosDelCompas = [...new Set(grupo.map(pasoLocalDe))];
        const pasosElegidos = new Set(pasosDelCompas.filter((pasoLocal) => figuraDeLaSeccion.has(pasoLocal)));
        // El generador trae VARIANTES de su patrón (el skank alterna el golpe del 3 con su
        // anticipo): si la figura de la sección deja el compás por debajo del tope, se completa
        // con los pasos de ESTE compás, por posición y sin azar — sale la variante, entera.
        const tope = Math.min(maxPorCompas, pasosDelCompas.length);
        if (pasosElegidos.size < tope) {
          const puntosDePosicion = (pasoLocal) => (pasoLocal % 4 === 0 ? 24 : 0)
            + (papel === "responde" ? (pasoLocal >= SPB / 2 ? 20 : (pasoLocal < 6 ? -30 : 0)) : 0)
            + ((papel === "colchon" || papel === "colchón") && pasoLocal === 0 ? 14 : 0);
          const restantes = pasosDelCompas.filter((pasoLocal) => !pasosElegidos.has(pasoLocal))
            .sort((a, b) => (puntosDePosicion(b) - puntosDePosicion(a)) || (a - b));
          for (const pasoLocal of restantes) { if (pasosElegidos.size >= tope) break; pasosElegidos.add(pasoLocal); }
        }
        const deLaFigura = grupo.filter((nota) => pasosElegidos.has(pasoLocalDe(nota)));
        if (deLaFigura.length) {
          for (const nota of deLaFigura) {
            nota.velocity = fuerzaDelPapel(nota.velocity, factorVel, trackId);
            apartarseDelProtagonista(papelAlApartarse, nota, clip, SPB);
            salida.push(nota);
          }
          sostenerElColchon(papel, salida, barLocal, SPB, clip, midiClip);
          continue;
        }
        // Compás sin ningún paso de la figura (otra variante del patrón): raleo de siempre.
      }
      const rolFrase = typeof window.getSharedPhraseArc === "function"
        ? String(window.getSharedPhraseArc(absBar)?.role || "")
        : "";
      const puntuadas = grupo.map((nota, idx) => {
        const step = Math.round(Number(nota.startStep) || 0);
        const local = ((step % SPB) + SPB) % SPB;
        const dur = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
        const vel = Math.round(Number(nota.velocity) || 80);
        let score = vel;
        if (local % 4 === 0) score += 24;
        if (dur >= 2) score += 16;
        if (rolFrase === "cadence" && local >= SPB - 4) score += 18;
        if (papel === "responde") {
          if (local < 6 && rolFrase !== "cadence") score -= 30;
          if (local >= 8 || rolFrase === "cadence") score += 20;
        }
        if (papel === "colchon" || papel === "colchón") {
          if (dur < 2 && local % 4 !== 0) score -= 28;
          if (local === 0) score += 14;
        }
        score += (((absBar + 1) * 31 + (idx + 7) * 17 + trackId.length * 13) % 9) - 4;
        return { nota, score, local };
      });
      const elegidas = elegirPorGolpes(puntuadas, maxPorCompas);
      for (const entry of elegidas) {
        const nota = entry.nota;
        nota.velocity = fuerzaDelPapel(nota.velocity, factorVel, trackId);
        if ((papel === "responde") && entry.local < 6 && rolFrase !== "cadence") {
          nota.velocity = Math.max(16, Math.round(nota.velocity * 0.78));
        }
        apartarseDelProtagonista(papelAlApartarse, nota, clip, SPB);
        salida.push(nota);
      }
      sostenerElColchon(papel, salida, barLocal, SPB, clip, midiClip);
    }

    if (salida.length && salida.length !== midiClip.notes.length) {
      midiClip.notes = salida.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      midiClip.modifiedAt = Date.now();
    } else if (salida.length) {
      midiClip.modifiedAt = Date.now();
    }
  }

  // MEDIO CLIP MUDO (2026-08-09, oído: "hay canciones con muchos espacios al inicio y como
  // que te cortan el baile"). Varios generadores topan en 8 compases (`genBars =
  // Math.min(clipBars, 8)`) y declaran `midiClip.length = genBars * SPB`. Cuando el clip dura
  // MÁS que eso —los de intro duran 16— la segunda mitad se queda sin una sola nota. Y no se
  // recupera al reproducir: para clips del AutoDJ, track-step-trigger toma a propósito el
  // MÁXIMO entre la longitud del midi y la duración del clip, así que NO cicla (aquel fix
  // evitaba que un bajo esparso se volviera un reloj machacón de un compás).
  //
  // Medido en edm: los clips de bass y pad de la intro duran 16 compases con midi de 8. Se
  // arregla en la ESCRITURA, repitiendo el bloque generado hasta cubrir el clip, que es lo
  // que hace un secuenciador; tocar el reproductor devolvería el bug del bajo esparso.
  //
  // OJO CON EL TAMAÑO DEL EFECTO (corregido el mismo día, midiendo en vivo): esto NO era el
  // "silencio de 8 compases" que parecía. Aquel dato salía de leer el arreglo al FINAL de la
  // sesión, cuando la poda ya ha borrado lo que queda a la espalda del playhead — artefacto,
  // no silencio. Muestreando cada compás en el instante en que el playhead lo pisa, no hay
  // ningún compás mudo ni con esto ni sin esto. Lo que sí aporta, medido con el knob: los
  // compases finales del clip de intro pasan de 2-3 notas a 9-10. Es una mejora pequeña y
  // real, y el arreglo se sostiene por construcción —un clip de 16 compases con notas solo
  // en 8 es un fallo—, pero no vende un silencio que no existía.
  //
  // Dos cautelas: solo si el generador declaró haber escrito MENOS de lo que dura el clip
  // (si quisiera silencio al final, habría declarado la duración completa), y solo si escribió
  // al menos 4 compases — repetir un bloque de uno o dos sí sonaría a bucle machacón, que es
  // justo lo que el fix del reproductor evitaba.
  function rellenarClipHastaSuDuracion(clip) {
    const pasosPorCompas = window.STEPS || 16;
    const midiClip = (clip && clip.midiClipId && typeof getMidiClip === "function")
      ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const pasosDelClip = Math.max(1, Math.round(Number(clip.durationBars) || 1)) * pasosPorCompas;
    let ultimoPasoConNota = 0;
    for (const nota of midiClip.notes) ultimoPasoConNota = Math.max(ultimoPasoConNota, Math.round(Number(nota.startStep) || 0));
    const pasosEscritos = Math.max(Math.round(Number(midiClip.length) || 0), ultimoPasoConNota + 1);
    if (pasosEscritos >= pasosDelClip) return;                 // ya llega al final
    if (pasosEscritos < pasosPorCompas * 4) return;            // bloque demasiado corto para repetirlo
    const original = midiClip.notes.slice();
    const copias = [];
    // LA COPIA SIGUE A LA PROGRESIÓN (2026-11-05, F2 tanda 7). El bloque repetido traía la armonía de los compases de los
    // que se copia: si la progresión de la segunda mitad es otra, cada nota sonaba sobre el acorde equivocado y
    // FuerteEsAcorde la movía a la nota más cercana. Con raíz registrada por compás, la copia se transporta lo que
    // cambia la raíz entre el compás de origen y el de destino (al semitono más corto: −6…+5). Sin raíz, como antes.
    // Nunca en la batería ni en los efectos: ahí la altura MIDI es el instrumento (36 = bombo), no una nota.
    const pistaSinAltura = /(kick|snare|hihat|hat|clap|tom|perc|cymbal|ride|crash|drum|909|shaker|cowbell|conga|bongo|fx|riser|noise|vinyl)/i
      .test(String(clip.trackId || ''));
    const raices = !pistaSinAltura && Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    const raizDelCompas = (compas) => (raices && raices.length ? Number(raices[Math.min(compas, raices.length - 1)]) : NaN);
    const transporteEntre = (compasOrigen, compasDestino) => {
      const origen = raizDelCompas(compasOrigen); const destino = raizDelCompas(compasDestino);
      if (!Number.isFinite(origen) || !Number.isFinite(destino)) return 0;
      const salto = ((((Math.round(destino) - Math.round(origen)) % 12) + 12) % 12);
      return salto > 5 ? salto - 12 : salto;
    };
    for (let desplazamiento = pasosEscritos; desplazamiento < pasosDelClip; desplazamiento += pasosEscritos) {
      for (const nota of original) {
        const inicio = (Number(nota.startStep) || 0) + desplazamiento;
        if (inicio >= pasosDelClip) continue;
        const transporte = transporteEntre(Math.floor((Number(nota.startStep) || 0) / pasosPorCompas), Math.floor(inicio / pasosPorCompas));
        copias.push({ ...nota, startStep: inicio, pitch: Number.isFinite(Number(nota.pitch)) ? Number(nota.pitch) + transporte : nota.pitch });
      }
    }
    if (!copias.length) return;
    midiClip.notes = original.concat(copias);
    midiClip.length = pasosDelClip;
    midiClip.modifiedAt = Date.now();
  }

  // LA VENTANA DE CADA CAPA, UNA SOLA VEZ (2026-11-05, F2). Lo que decide el suelo y el techo de los stabs, arps, pads de
  // club, muros de sierras, bajos de preset y atriles de orquesta vivía solo dentro del pliegue, y los escritores
  // escribían en su propia ventana (el stab acoplado en 60-79 con techo 72, el pad de trance en 48-67 con techo 59): el
  // pliegue bajaba después acordes enteros una octava —19.196 notas en una canción de trance— y rompía la conducción
  // que el escritor había cuidado. Ahora la ventana se calcula aquí y la leen los dos: el escritor para escribir dentro
  // y el pliegue para comprobar. Devuelve { suelo, techo } o null si la pista no tiene ventana de capa aguda.
  function ventanaDeCapaAguda(trackId) {
    const pistaDelClip = String(trackId || "").toLowerCase();
    // EL MURO DE SIERRAS DE EDM TAMPOCO PUEDE VIVIR ARRIBA (2026-08-10). `strings` en edm
    // es, a propósito, un muro de sierras SOSTENIDO de big-room: notas larguísimas de
    // acorde, sin melodía — eso es correcto y no se toca. Lo que no es correcto es DÓNDE:
    // medido con TrazaNota, el muro toca a MIDI medio 74 y el lead de edm a 73, o sea que
    // el acompañamiento y la voz principal ocupan el MISMO registro y se pisan. Un muro
    // big-room sostiene por DEBAJO del lead; ahí arriba compite con él y suena "por su
    // cuenta". Solo aplica al muro de sierras de verdad (pista strings CON preset
    // supersaw): las strings de celta o la campana de dark no tienen nada que ver aquí.
    const instrumentoDelCanal = String(
      (window.state && window.state.channels && window.state.channels[trackId]
        && window.state.channels[trackId].instrument) || "").toLowerCase();
    const esMuroDeSierras = /strings/.test(pistaDelClip) && /supersaw/.test(instrumentoDelCanal);
    // UN BAJO NO PUEDE RECORRER SIETE OCTAVAS (2026-08-11). El usuario pegó un quienSono() de
    // breakbeat donde el `reese` disparaba en casi cada paso con notas de MIDI 57 a 72 — la
    // octava del LEAD, con timbre de bajo saturado. Trazado: 623 notas en 70 s recorriendo
    // MIDI 0..86, siete octavas largas, incluido un MIDI 0 que son 8 Hz de infrasonido. Eso
    // no es una línea de bajo ni una melodía: es una masa tonal densa que tapa la mezcla, y
    // es lo que se oye como "mucho ruido" y como "parece reese haciendo solos" (queja que
    // este proyecto arrastra desde hace semanas y que se había perseguido siempre por el lado
    // del NIVEL — su amp ya se bajó dos veces— cuando el problema era el REGISTRO).
    // Se pliega al registro donde vive un bajo. Knob: window.BASS_REGISTER_CEILING.
    const esPresetDeBajo = /(reese|infernalbass|wobble|^sub$)/.test(instrumentoDelCanal)
      || /^reese$/.test(pistaDelClip);
    // REPARTO DE OCTAVAS: EL PAD ES CIMIENTO, NO COMPETENCIA (2026-08-11). El detector
    // medios-amontonados cazó en edm (21 %) y synthwave (15 %) a 3-4 voces melódicas en la
    // MISMA octava con notas distintas — medido el reparto en edm: chords en la 4-5, pad en
    // la 4-5, strings en la 5 y el lead entrando por la 5. Todo el mundo en dos octavas =
    // turbidez de arreglo (nada se distingue, "masa"). El remedio de arreglista es repartir:
    // el pad baja a su banda de cimiento (techo 59 = si3: la octava 4 ENTERA, sin
    // pisar el do5 donde arranca la del lead — con 62 el borde 60-62 seguía contando
    // como la octava del lead para el detector, comprobado) y deja la octava 5 para
    // strings/lead y la 4 para los acordes. Solo pads sintéticos de género ELECTRÓNICO —
    // los colchones de banda/mundo tienen su propio reparto y no se tocan. El pad de dark
    // ya vive mayormente bajo 62: apenas le cambia nada (verificado tras la regresión de
    // ayer, que ahí no se juega). Knob: window.PAD_REGISTER_CEILING.
    const esPadColchonElectronico = pistaDelClip === 'pad'
      && /(darkpad|^pad$)/.test(instrumentoDelCanal)
      && typeof window.isElectronicGenre === 'function'
      && window.isElectronicGenre(state.autoComposerGenre)
      // dark FUERA (2026-08-12): su amontonamiento ya estaba limpio SIN el plegado, y el
      // techo 59 le cortaba la octava alta a la atmósfera (pad medido 45..59 cuando su
      // registro de diseño llega a 65-69) — parte del "se ha perdido la narrativa".
      && !/^dark$/.test(String(state.autoComposerGenre || '').toLowerCase());
    // TESITURAS DE ORQUESTA (2026-08-12, "hasta en orquesta hay bugs" — medido: el 26 %
    // del tiempo hasta CINCO voces en la misma octava, keys+lead+winds+instrument).
    // Una orquesta ES el género del reparto por atriles: cada sección tiene su tesitura
    // y el arreglo respira porque no se pisan. Bandas de plegado por pista (el lead no
    // se toca: el solista manda):
    const TESITURAS_ORQUESTA = {
      instrument: [48, 64],   // 2ª voz: registro de viola
      keys: [50, 67],         // piano de conjunto: centro
      strings: [52, 76],      // cuerdas: amplio pero sin invadir el piccolo
      winds: [62, 81],        // maderas: SU octava, por encima del tutti (techo 84→81, oído 08-23: chillaba)
      brass: [50, 70],        // metales: medio-grave noble
    };
    // …SALVO QUE EL GÉNERO TENGA ATRIL PARA ESA PISTA (2026-10-20, PLAN-DIEZ F6.1: un solo reparto de octavas).
    // La ruta ya colocó la pista en su atril (aplicarPliegueRegistroLead) y estas bandas lo contradecían: en cinematic
    // el atril sube el teclado a 66-84 sobre el tema grave (42-62) y aquí se volvía a bajar a ≤67, encima del tema; en
    // orchestral/classical cuerdas y metales tenían franjas cruzadas. Dos dueños de la misma octava: manda el atril,
    // como hacía repartirRegistroPorRol (retirado el 12-18); estas bandas quedan para la pista sin atril (instrument). Medido (vara
    // cadena-en-marcha, 1 canción, 64 compases): alturas movidas por esta pasada orchestral 1.239 → 286 y cinematic
    // 1.993 → 312, con las mismas alturas al sonar (p10/p50/p90 por pista idénticos en 3 canciones × 3 géneros): lo que
    // plegaba aquí lo devolvía el atril aguas abajo. Limpieza sin oído: no lleva knob.
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const atrilesDelGenero = (window.UtilesDeClipMidi && window.UtilesDeClipMidi.REGISTRO_POR_GENERO_Y_ATRIL || {})[genero] || {};
    const loColocaElAtril = Array.isArray(atrilesDelGenero[pistaDelClip]);
    const esAtrilOrquesta = /^(classical|orchestral|cinematic)$/.test(genero)
      && Object.prototype.hasOwnProperty.call(TESITURAS_ORQUESTA, pistaDelClip) && !loColocaElAtril;
    if (!/(stab|arp)/.test(pistaDelClip) && !esMuroDeSierras && !esPresetDeBajo && !esPadColchonElectronico && !esAtrilOrquesta) return null;
    // TECHO DISTINTO PARA STAB Y PARA ARP. El stab es acompañamiento rítmico y su sitio es
    // el registro medio (las ventanas de su generador llegan a 65); un arp de trance/goa, en
    // cambio, brilla arriba por definición y bajarlo al mismo techo le quitaría el género.
    // Solo se le pone un tope de chillido.
    // También por PRESET (2026-08-12, "los agudos hacen ruido en techno"): el arp de
    // techno vive en la pista `instrument` (preset electro-arp) y el plegado por nombre
    // de pista no lo veía — llegaba a MIDI 85, cuya sierra genera armónicos más allá de
    // Nyquist que se doblan como ALIASING: ese es el "ruido" de los agudos.
    const esArpeggio = (/arp/.test(pistaDelClip) || /arp/.test(instrumentoDelCanal)) && !/stab/.test(pistaDelClip);
    const bandaAtril = esAtrilOrquesta ? TESITURAS_ORQUESTA[pistaDelClip] : null;
    const techoStab = bandaAtril ? bandaAtril[1]
      : esPadColchonElectronico
      ? (Number.isFinite(Number(window.PAD_REGISTER_CEILING)) ? Number(window.PAD_REGISTER_CEILING) : 59)
      : esPresetDeBajo
      ? (Number.isFinite(Number(window.BASS_REGISTER_CEILING)) ? Number(window.BASS_REGISTER_CEILING) : 55)
      : esMuroDeSierras
      ? (Number.isFinite(Number(window.SAW_WALL_REGISTER_CEILING)) ? Number(window.SAW_WALL_REGISTER_CEILING) : 69)
      : esArpeggio
      ? (Number.isFinite(Number(window.ARP_REGISTER_CEILING)) ? Number(window.ARP_REGISTER_CEILING) : 81)
      : (Number.isFinite(Number(window.STAB_REGISTER_CEILING)) ? Number(window.STAB_REGISTER_CEILING) : 72);
    // El suelo de 40 (mi2) vale para stabs y arps, pero un bajo baja bastante más: 28 es
    // mi1, el fondo razonable de un reese. Y de paso rescata las notas rotas: un MIDI 0
    // sube a 36 plegando, en vez de quedarse en 8 Hz retumbando sin nota.
    const sueloStab = bandaAtril ? bandaAtril[0] : (esPresetDeBajo ? 28 : (esPadColchonElectronico ? 45 : 40));
    return { suelo: sueloStab, techo: techoStab };
  }

  // UNA REGLA, DOS USOS (2026-11-05, F2): el escritor de la capa la aplica al escribir (colocarEnSuCapa) y el pliegue la
  // comprueba después. Devuelve cuántas notas ha movido; mueve los golpes enteros, como siempre.
  function colocarGolpesEnLaVentana(notas, ventana) {
    if (!Array.isArray(notas) || !ventana) return 0;
    const sueloStab = ventana.suelo;
    const techoStab = ventana.techo;
    let notasPlegadas = 0;
    const golpesDelClip = new Map();
    for (const nota of notas) {
      if (!nota || !Number.isFinite(Number(nota.pitch))) continue;
      const paso = Math.round(Number(nota.startStep) || 0);
      if (!golpesDelClip.has(paso)) golpesDelClip.set(paso, []);
      golpesDelClip.get(paso).push(nota);
    }
    for (const voces of golpesDelClip.values()) {
      const masAguda = Math.max(...voces.map((nota) => Number(nota.pitch)));
      const masGrave = Math.min(...voces.map((nota) => Number(nota.pitch)));
      let desplazamiento = 0;
      // El techo manda sobre el suelo: si el acorde es tan ancho que no cabe entre los dos,
      // se prefiere que no chille a que no retumbe.
      while (masAguda + desplazamiento > techoStab) desplazamiento -= 12;
      while (masGrave + desplazamiento < sueloStab && masAguda + desplazamiento + 12 <= techoStab) desplazamiento += 12;
      // …pero un semitono de techo no vale una octava de suelo (2026-10-01): el golpe que no
      // cabe se queda en la octava que MENOS se sale. Mismo fallo y mismo knob que en
      // aplicarPliegueRegistroLead, donde está contado entero (el pad de lofi en 36-39-43).
      if (window.PLIEGUE_MENOR_DESBORDE !== false && masGrave + desplazamiento < sueloStab) {
        const faltaPorAbajo = sueloStab - (masGrave + desplazamiento);
        const sobraPorArriba = masAguda + desplazamiento + 12 - techoStab;
        if (sobraPorArriba < faltaPorAbajo) desplazamiento += 12;
      }
      if (!desplazamiento) continue;
      for (const nota of voces) { nota.pitch = Number(nota.pitch) + desplazamiento; notasPlegadas += 1; }
    }
    return notasPlegadas;
  }

  // Para los escritores de stab, arp, pad de club…: sus notas, ya en la octava de su capa. Devuelve las mismas notas.
  function colocarEnSuCapa(notas, trackId) {
    const ventana = ventanaDeCapaAguda(trackId);
    if (ventana) colocarGolpesEnLaVentana(notas, ventana);
    return notas;
  }

  function plegarRegistroDeCapasAgudas(clip) {
    const ventana = ventanaDeCapaAguda(clip && clip.trackId);
    if (!ventana) return;
    const midiClip = (clip && clip.midiClipId && typeof getMidiClip === "function")
      ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const techoStab = ventana.techo;
    const sueloStab = ventana.suelo;
    // SE PLIEGA EL GOLPE ENTERO, NO CADA VOZ (2026-09-05). Plegar nota a nota vale para una
    // línea —cada nota se juzga sola—, pero por aquí pasan también pistas de ACORDE: con
    // techo 72, el acorde [60,63,67,70,74] perdía la novena y la devolvía en 62, pegada a la
    // raíz y a semitono de la tercera. Ése era el golpe [60,62,63,67,70] de los "racimos" del
    // stab que el usuario venía viendo en el panel (rac 23 en house). Es el MISMO fallo que
    // el plegado de la ruta de variación por canción, arreglado el mismo día: el stab se
    // pliega desde dos sitios y había que arreglar los dos — como avisa el comentario de
    // 2026-08-10 unas líneas más arriba, esta pista se escribe desde más de una ruta.
    // Un acorde es una unidad: si su voz más aguda no cabe, baja el acorde COMPLETO una
    // octava y las distancias se conservan. Con una sola nota en el golpe, idéntico a antes.
    const notasPlegadas = colocarGolpesEnLaVentana(midiClip.notes, { suelo: sueloStab, techo: techoStab });
    if (notasPlegadas) midiClip.modifiedAt = Date.now();
  }

  function doblarCuerdasSiEsSolistaDeGuitarra(clip) {
    if (!clip || !clip.midiClipId || typeof window.aplicarBendsDeGuitarra !== 'function') return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!/^(lead|guitar_lead|melody|solo|instrument)$/.test(pista)) return;
    const banco = String((typeof window.UtilesDeClipMidi.bancoEfectivoDePista === 'function' && window.UtilesDeClipMidi.bancoEfectivoDePista(clip.trackId)) || '').toLowerCase();
    if (!/guitar/.test(banco)) return;
    const mc = (typeof getMidiClip === 'function') ? getMidiClip(clip.midiClipId) : null;
    if (!mc || !Array.isArray(mc.notes) || mc.notes.length < 2) return;
    const gestos = window.aplicarBendsDeGuitarra(mc.notes, {
      genero: String(state.autoComposerGenre || '').toLowerCase(),
      tonica: Number(state.autoComposerPhraseRoot) + (Number(state.autoComposerKeyShift) || 0),
      seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
    });
    if (gestos) mc.__bends = gestos;
  }

  function digitarSiEsGuitarra(clip) {
    if (!clip || !clip.midiClipId || typeof window.hacerClipDigitableEnGuitarra !== 'function') return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (/lead|melody|solo|bass|drum|kick|snare|hat|perc/.test(pista)) return;
    const banco = String((typeof window.UtilesDeClipMidi.bancoEfectivoDePista === 'function' && window.UtilesDeClipMidi.bancoEfectivoDePista(clip.trackId)) || '').toLowerCase();
    if (!/guitar/.test(banco) || /bass/.test(banco)) return;   // seis cuerdas: el bajo no entra
    const mc = (typeof getMidiClip === 'function') ? getMidiClip(clip.midiClipId) : null;
    if (!mc || !Array.isArray(mc.notes) || mc.notes.length < 2) return;
    const r = window.hacerClipDigitableEnGuitarra(mc.notes);
    if (r && Array.isArray(r.notas)) {
      mc.notes = r.notas;
      mc.__digitados = { reparados: r.reparados, imposibles: r.imposibles };   // lo lee el snapshot
    }
  }

  // (REPARTO DE REGISTROS POR ROL —repartirRegistroPorRol, sus franjas por papel y la elección de octava— se retiró el
  // 2026-12-18: desde el 10-13 cedía ante el atril, y hoy toda pista que suena en banda y orquesta tiene atril; la
  // cadena en marcha no la vio actuar en ningún género. La octava del acompañamiento la ponen el pliegue al atril y el
  // registro negociado. Está en la historia de git.)

  function barrerCuerdasSiEsGuitarra(clip) {
    if (!clip || !clip.midiClipId || typeof window.aplicarBarridoDeCuerdas !== 'function') return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (/lead|melody|solo|bass|drum|kick|snare|hat|perc/.test(pista)) return;
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    if (/^(flamenco|gypsyswing)$/.test(genero)) return;   // barren con su propio perfil
    const banco = String((typeof window.UtilesDeClipMidi.bancoEfectivoDePista === 'function' && window.UtilesDeClipMidi.bancoEfectivoDePista(clip.trackId)) || '').toLowerCase();
    if (!/guitar|ukulele|banjo|oud|saz|bouzouki|charango|cuatro/.test(banco)) return;
    const mc = (typeof getMidiClip === 'function') ? getMidiClip(clip.midiClipId) : null;
    if (!mc || !Array.isArray(mc.notes) || mc.notes.length < 2) return;
    const golpes = window.aplicarBarridoDeCuerdas(mc.notes, {
      genero,
      stepsPerBar: window.STEPS || 16,
      startBar: Number(clip.startBar) || 0,
      seccion: (typeof getArrangementForStep === 'function' && getArrangementForStep(state.playbackStepCounter)?.name) || 'loop',
    });
    if (golpes) mc.__rasgueado = golpes;   // sello: lo lee el snapshot para verificar
  }

  // DOS NOTAS IDÉNTICAS EN EL MISMO INSTANTE NO SON MÚSICA, SON NIVEL.
  // ============================================================================
  // (2026-08-30, del `quienSono()` del usuario en fusion: el brass disparaba
  // `trombone_55` TRES veces en el mismo instante, repetido cada 0,2 s. Tres copias del
  // mismo sample a la vez suman unos 9 dB y suenan a bocinazo, no a sección.)
  //
  // No pude reproducirlo en snapshot —el clip de brass que capturé estaba limpio, 12 notas
  // sin una sola duplicada— así que la causa exacta sigue sin adjudicar: puede venir de un
  // doblaje en el disparo y no de la escritura. Pero la salvaguarda vale igual y es barata:
  // un unísono exacto no aporta NADA musicalmente (ni timbre, ni armonía, ni ritmo), solo
  // volumen, y cuando aparece siempre es un accidente. Un doblaje de verdad —la sección de
  // metal, la segunda guitarra— va a la octava o con detune, y esos no son idénticos, así
  // que no los toca.
  //
  // Ojo con lo que NO se deduplica: dos notas del mismo pitch en pasos DISTINTOS (eso es un
  // ritmo) y dos notas distintas en el mismo paso (eso es un acorde). Solo cae el par
  // exacto (mismo pitch, mismo paso), y se conserva la de mayor velocity.
  function quitarUnisonosExactos(clip) {
    const midiClip = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    const mejorPorPosicion = new Map();
    let duplicadas = 0;
    for (const nota of midiClip.notes) {
      const clave = Math.round(Number(nota.startStep) || 0) + ':' + Math.round(Number(nota.pitch) || 0);
      const previa = mejorPorPosicion.get(clave);
      if (!previa) { mejorPorPosicion.set(clave, nota); continue; }
      duplicadas += 1;
      // Se queda la más fuerte y, a igualdad, la más larga: es la que de verdad se oía.
      const vNueva = Number(nota.velocity) || 0;
      const vPrevia = Number(previa.velocity) || 0;
      if (vNueva > vPrevia
        || (vNueva === vPrevia && (Number(nota.durationSteps) || 1) > (Number(previa.durationSteps) || 1))) {
        mejorPorPosicion.set(clave, nota);
      }
    }
    if (!duplicadas) return;
    midiClip.notes = [...mejorPorPosicion.values()];
    midiClip.__unisonosQuitados = (Number(midiClip.__unisonosQuitados) || 0) + duplicadas;
  }

  // EL REGISTRO DE LA SECCIÓN DONDE SUENA EL CLIP, NO DE LA QUE SUENA AL ESCRIBIRLO (2026-10-13,
  // docs/PLAN-CLUB-VIVO-2026-10-13.md). El contraste de registro por sección (verso grave, drop agudo:
  // OFFSET_REGISTRO_SECCION en el pliegue del atril) leía la fase VIVA, pero los clips se escriben por
  // adelantado: un clip del break recibía la ventana de otra sección. Espiado en trance: el break que
  // presenta el tema salía con el segundo compás de cada clip una octava arriba (87-95) y el primero en su
  // sitio (70-82), porque SeccionQueVuelve le devolvía solo el primero. Con REGISTRO_POR_SECCION apagado
  // quedaba entero en 70-87. Es el mismo remedio que ya tienen el tema (TEMA_EN_LA_FASE_DEL_CLIP) y la
  // dinámica de sección. Devuelve la fase del compás o null (y entonces manda la viva, como antes).
  // OPT-IN HASTA OÍRLO: fuera del club mueve mucho (medido con y sin, una canción: pop chords 36/96 compases
  // de octava, rock guitar_rhythm 47/96, synthwave lead 45/76, techno chords 33/60). Es un arreglo de todo el
  // catálogo y se oye en su propia tanda. Knob: window.REGISTRO_EN_LA_FASE_DEL_CLIP = true.
  // EL TEMA DEL CLUB LLEVA SU OCTAVA (siempre): el clip marcado por PeriodoDelSolista (__temaDelClub)
  // responde 'loop', la sección sin desplazamiento (OFFSET_REGISTRO_SECCION.loop = 0): el tema suena en el
  // mismo sitio en el break y en el drop, que es lo que lo hace reconocible.
  function faseDeRegistro(compasDelClip, midiClip) {
    if (midiClip && midiClip.__temaDelClub) return 'loop';
    if (window.REGISTRO_EN_LA_FASE_DEL_CLIP !== true || !Number.isFinite(Number(compasDelClip))) return null;
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return null;
    try {
      const fase = window.getAutoComposerPhaseAtBar(Math.round(Number(compasDelClip)));
      return fase && fase.key ? String(fase.key) : null;
    } catch (e) { window.RedDeFallos?.avisar(e, 'AcabadoSaneoYRegistro.faseDeRegistro'); return null; }
  }

  window.AcabadoSaneoYRegistro = {
    faseDeRegistro,
    recortarSolapesDeVozUnica,
    suavizarDinamicaDeFrase,
    apartarseDelProtagonista,
    sostenerElColchon,
    aplicarDirectorDeFrasePorPapel,
    rellenarClipHastaSuDuracion,
    golpesMaximosDelClip,
    figuraQueNoSeRalea,   // el riff y los ostinatos de idioma: tampoco los aclara EnsembleListening
    estadoDelTope: () => Object.assign({}, contadoresDelTope),
    responderConLaColaDeLaFrase,
    ligarLaFraseDentroDelTope,
    plegarRegistroDeCapasAgudas,
    ventanaDeCapaAguda,
    colocarEnSuCapa,
    doblarCuerdasSiEsSolistaDeGuitarra,
    digitarSiEsGuitarra,
    barrerCuerdasSiEsGuitarra,
    quitarUnisonosExactos,
  };
})();
