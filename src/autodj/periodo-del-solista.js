/**
 * PERÍODO DEL SOLISTA — la clase avanzada de composición que faltaba (2026-09-08).
 * ============================================================================
 * Diagnóstico (docs/CRITICA-GENERO-A-GENERO-2026-09-08.md, defecto 1): el solista inventa
 * frase nueva cada compás (repetición del lead 0,00 en synthwave) y nunca descansa (cierres
 * en reposo 0 en dnb, edm, psytrance, reggaeton, trap y drill). Es exactamente lo que el
 * usuario llama "organillo": una línea que se pasea sin parar. Y la cura anterior —el gancho
 * de sección, que fotocopiaba la primera figura en todos los clips— sonó a BUCLE ("no va a
 * ningún sitio, repite un par de frases y cambia"), porque los clips del motor son de 1-2
 * compases y la figura volvía CADA compás.
 *
 * Lo que hace un compositor con una frase de 4 compases (y Beethoven, y el pop de radio, y el
 * house de Chicago): PREGUNTA · PREGUNTA VARIADA · CONTRASTE · REPOSO.
 *   compás 0  A   el motivo, tal como el generador lo compuso la primera vez (memoria por
 *                 CANCIÓN, no por sección: es el mismo motivo el que vuelve en el estribillo)
 *   compás 1  A'  el motivo con la misma rítmica y el FINAL cambiado (la nota final sube o
 *                 baja un grado de escala hacia otra nota del acorde): se reconoce sin repetir
 *   compás 2  B   material del generador tal como venga: el contraste
 *   compás 3  ·   el generador se calla en la segunda mitad y su última nota se alarga y
 *                 aterriza en una nota del acorde: la coma. Al final del período de 8, en la raíz.
 * El motivo se re-ancla al acorde de cada compás (altura relativa a la raíz, cuadrada a la
 * escala), así sigue la armonía. Dos de cada cuatro compases salen de la memoria; los otros
 * dos son del generador. Eso es repetición con variación, no bucle.
 *
 * Dónde: post-proceso en el punto único de salida de refreshAutoDjManagedClipMidi, sin tocar
 * ningún generador: el idioma lo pone quien compuso el motivo. La posición en el período la
 * da el COMPÁS MUSICAL (startBar + ciclo × longitud de ventana), no el índice dentro del clip,
 * así funciona igual con clips de 1, 2 o 4 compases.
 *
 * Qué NO toca: jazz, blues, gypsyswing y flamenco (el solo es material nuevo por definición),
 * secciones de solo, clips con cita del tema (song-theme los sella), bancos de frase (ya
 * repiten una frase por canción) y los géneros hipnóticos sin solista (no llegan aquí: no
 * tienen pista de las que cantan).
 *
 * Knobs: window.PERIODO_DEL_SOLISTA = false (apaga) · window.PERIODO_REPOSO = false (sin la
 * coma del compás 3) · window.PERIODO_VARIACION = false (A' sale igual que A).
 * Diagnóstico: window.PeriodoDelSolista.stats().
 */
(function () {
  'use strict';

  // Misma lista que el gancho de sección (voces que CANTAN; el acompañamiento repite solo).
  const PISTAS_QUE_CANTAN = /^(lead|melody|instrument|guitar_lead|flute|winds|brass)$/;
  const GENEROS_DE_IMPROVISACION = /^(jazz|blues|gypsyswing|flamenco)$/;
  // + LAS VOCES QUE DOBLAN (2026-09-11, barrido nocturno de fichas, celtic "alala"): CeltaUnison y las
  // heterofonías copian la tonada de OTRA pista nota a nota. Con período propio, la flauta capturaba su
  // motivo por su cuenta, se apartaba del violín al que dobla y el re-anclado a la escala dejaba dos voces
  // del mismo golpe a un semitono (racimo 76+77 en la ficha). Quien dobla sigue a quien canta; su período
  // ya lo lleva la voz original.
  // + EL PROCESO DE TECHNO (2026-09-16, cazado con la sonda: 34 notas del proceso sonando y solo 22 con
  // su paneo). La isorritmia ES su memoria: la talea y el color giran por compás absoluto y el drop cae
  // en un reencuentro calculado. El período lo sobrescribía con el tema escrito o con A·A'·B·reposo, y
  // el clip dejaba de ser proceso: perdía la fase, la revelación y el estéreo por nota.
  // + LA SEGUNDA VOZ CELTA (2026-11-16): su motivo ya se desarrolla por compás absoluto contra la tonada.
  // + LA 303 DE LEAD (2026-11-24): su frase muta un paso por bloque y VUELVE a la original en el drop (forma-del-material.js):
  // ese reencuentro es su memoria. Aquí se le escribía encima el tema de la partitura en el drop y el pico (medido en
  // psytrance full-on: el riff a semicorcheas pasaba a 7 golpes con tenidas de 6-10 pasos, 100 de sus 168 compases).
  // + EL TUMBI (2026-12-26): el gancho de un compás de bhangra; en el pico el tema largo de la partitura le quitaba la insistencia.
  const GENERADORES_CON_MEMORIA_PROPIA = /PhraseBank|ThemeReprise|GanchoDeSeccion|PeriodoDelSolista|TemaEscrito|Unison|SegundaVoz|Heterophony|ProcesoTechno|AcidLine303|SecuenciaDeLead|RiffDeTumbi/;
  // EL DOBLE DEL SOLISTA EN EL MAQAM (2026-12-08, barrido: árabe shaabi, qanun contra laúd a semitono tenido en 12 de 45
  // compases). El qanun es SecondaryDoublesLead: copia al laúd una tercera arriba. Con período propio, su reposo del compás 4
  // dejaba la nota quieta mientras el laúd subía (71 tenida contra 72 medio compás). Es la regla de arriba: quien dobla sigue
  // a quien canta. Solo en árabe: en indio la misma regla dejaba la flauta que dobla sin aclarar en la parte tranquila
  // (procesión, valle 61 %, SIN-RESPIRO), y allí no había choque que arreglar.
  const DOBLE_QUE_SIGUE_AL_SOLISTA = { generador: /SecondaryDoublesLead/, generos: /^arabic$/ };

  const motivoPorCancion = new Map();   // clave cancion|pista → { fig, compases }
  const contadores = { clips: 0, capturas: 0, exposiciones: 0, variaciones: 0, reposos: 0, cadencias: 0, saltados: 0, clubPresenta: 0, clubEntrega: 0 };

  // EL PERÍODO EMPIEZA CON LA SECCIÓN (2026-10-06, revisión de compositores). La posición en el
  // período de ocho era el compás ABSOLUTO % 8, pero las fases solo se cuadran a frases de cuatro
  // (FASE_FRASE_BARS): un estribillo que entra en el compás 52 empezaba el tema por su compás 5 —la
  // secuencia— y la cadencia caía a mitad de la sección. Ahora se cuenta desde la entrada de la fase
  // que suena. Knob: window.PERIODO_DESDE_SECCION = false (vuelve al compás absoluto).
  function posicionEnElPeriodo(compasAbsoluto) {
    const desdeLaEntrada = compasesDesdeLaEntrada(compasAbsoluto);
    return desdeLaEntrada === null ? ((compasAbsoluto % 8) + 8) % 8 : desdeLaEntrada % 8;
  }

  // Compases que lleva sonando la fase de `compasAbsoluto` (0 = el de su entrada); null si no se sabe.
  function compasesDesdeLaEntrada(compasAbsoluto) {
    const leerFase = window.getAutoComposerPhaseAtBar;
    if (window.PERIODO_DESDE_SECCION === false || typeof leerFase !== 'function') return null;
    try {
      const fase = leerFase(compasAbsoluto);
      if (!fase || !fase.key) return null;
      let desdeLaEntrada = 0;
      while (desdeLaEntrada < 64 && compasAbsoluto - desdeLaEntrada - 1 >= 0) {
        const anterior = leerFase(compasAbsoluto - desdeLaEntrada - 1);
        if (!anterior || anterior.key !== fase.key) break;
        desdeLaEntrada += 1;
      }
      return desdeLaEntrada;
    } catch (e) { window.RedDeFallos?.avisar(e, 'PeriodoDelSolista.posicionEnElPeriodo'); return null; }
  }

  // ══ EL TEMA CUENTA LA CANCIÓN EN EL CLUB (2026-10-13, docs/PLAN-CLUB-VIVO-2026-10-13.md) ══════════
  // El usuario: «los electrónicos son casi excesivamente correctos… pueden acabar aburriendo». Medido: el lead
  // era un lick del banco en bucle (78 de 96 compases), el tema de ocho de la partitura no sonaba NUNCA sobre
  // el banco y del drop solo el 0-13 % se había oído antes. Lo que hace el trance: el riff sostiene groove y
  // subida, el BREAK presenta el tema desnudo, el DROP lo entrega y su segunda vuelta empuja (pulso, ápice).
  // HOUSE NO: su lead descansa en el break y en el drop el período aplanaba un riff vivo (ámbito 14,5 → 4 st).
  // Knob: window.CLUB_CUENTA_EL_TEMA = false (vuelve lo de antes).
  const GENEROS_CLUB_CON_HISTORIA = /^(trance|edm)$/;

  // 'riff' en groove/build/intro (el tema escrito no entra), 'presenta' en el break, 'entrega' en el drop.
  function historiaDelClub(genero, fase) {
    if (window.CLUB_CUENTA_EL_TEMA === false || !GENEROS_CLUB_CON_HISTORIA.test(genero)) return null;
    if (/^(break|breakdown)$/.test(fase)) return 'presenta';
    if (/^(peak|final|drop)$/.test(fase)) return 'entrega';
    return 'riff';
  }

  // EL TEMA DE ÓRBITA EN SU OCTAVA (2026-10-15, «nuestra apuesta personal… están muy sosos»). La voz fantasma de
  // órbita compone cada clip con un arco de registro de ±1 octava, y el tema escrito tomaba su octava de la mediana
  // de CADA clip: medido en una canción, el mismo tema en 68-72, en 79-84 y en 55-65 en tres clips seguidos. Un tema
  // que cambia de octava cada dos compases no se reconoce como el mismo, y el gancho que vuelve es justo lo que
  // le faltaba a órbita (el tema citado en el pico, 0-1 %). Lleva su octava por canción, como el del club, en la
  // franja alta donde el fantasma ya canta en el clímax. Knob: window.ORBITA_TEMA_EN_SU_OCTAVA = false.
  const ATRIL_DEL_TEMA_DE_ORBITA = [62, 84];
  function esElTemaDeOrbita(genero, pista) {
    return window.ORBITA_TEMA_EN_SU_OCTAVA !== false && genero === 'ingravidez' && pista === 'lead'
      && typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode();
  }

  // EL TEMA ES EL ÚNICO DUEÑO DEL PICO DE FUSIÓN (2026-10-15, «nuestra apuesta… muy sosos»). Medido en breaks-psicodelicos:
  // en el pico el tema escrito se citaba un 0 % (control 6 %) porque tenía DOS dueños — la cita sellada de
  // SongTheme (un motivo capturado del propio lead, protegida: este pase la respetaba) en la mitad de los clips y
  // el tema escrito en la otra mitad, cada uno en la octava de su clip (58-70 junto a 64-76). Dos melodías que se
  // turnan cada dos compases no son un tema. Lo mismo que el club el 10-13: en el pico y el final de fusión canta
  // el tema escrito también sobre la cita y sobre la frase del banco, en su octava por canción, con la marca que
  // le quita el registro de sección y a VozQueCanta. El groove queda para el material del generador.
  // Knob: window.FUSION_TEMA_EN_EL_PICO = false.
  // + PUNK (2026-12-25, juez: guitarra solista SALTARINA en cuatro caras). El mismo cuadro: en el estribillo se turnaban cada
  // dos compases el tema escrito, la cita de un lick capturado del generador («Mi La Mi Re Si Mi Sol Mi») y, en una canción
  // de cada cuatro, la frase del banco, que es un riff de rítmica. El estribillo de punk es UNA frase que corea la sala.
  const GENEROS_CON_UN_SOLO_TEMA_EN_EL_PICO = /^(fusion|punk)$/;
  function esElTemaDelPico(genero, fase, esVozDelTema) {
    return window.FUSION_TEMA_EN_EL_PICO !== false && GENEROS_CON_UN_SOLO_TEMA_EN_EL_PICO.test(genero) && esVozDelTema
      && /^(peak|final|drop|chorus)$/.test(fase);
  }

  // El atril de la pista en este género: [suelo, techo] (la octava del ápice no se sale de él), o null.
  function atrilDe(genero, pista) {
    if (esElTemaDeOrbita(genero, pista)) return ATRIL_DEL_TEMA_DE_ORBITA.slice();
    const franja = window.REGISTRO_POR_GENERO_Y_ATRIL?.[genero]?.[pista];
    if (!(Array.isArray(franja) && Number.isFinite(franja[0]) && Number.isFinite(franja[1]))) return null;
    // El sitio del lead en ESTA canción, el mismo que lee el pliegue al atril (un dueño: PartituraVertical).
    const desplazamiento = window.PartituraVertical?.registroDelLeadDeLaCancion?.(genero, pista) || 0;
    return [franja[0] + desplazamiento, Math.min(86, franja[1] + desplazamiento)];
  }

  // LA LÍNEA QUE CAMINA TAMBIÉN CANTA EL TEMA EN SU OCTAVA (2026-12-04, medieval cantiga: 73-77 en una vuelta del clímax
  // y 61-67 en la siguiente). Fuera del club el centro era la mediana de lo que el generador hubiera dejado en ESE clip,
  // así que el mismo tema cambiaba de octava de un clip a otro. Clásica, orquestal y medieval (y la cara que lo pida).
  function esLineaQueCamina(genero, pista) {
    return Boolean(window.OrchestralMelodyGenerator?.esPistaQueCamina?.(genero, pista));
  }

  // EL TEMA EN SU OCTAVA, LA MISMA EN EL BREAK Y EN EL DROP. Con la mediana de cada clip el break subía a 95;
  // con el registro por sección (break −3) el tema no cabía y el pliegue lo doblaba clip a clip (62-72 junto
  // a 76-86). El tema se reconoce por oírlo en el mismo sitio: octava que deja el PERÍODO ENTERO en el atril, y
  // el clip marcado (__temaDelClub) no recibe desplazamiento de sección (AcabadoSaneoYRegistro.faseDeRegistro).
  function centroDelTema(enSuOctava, atril, notasDelClip, intervalos) {
    if (!enSuOctava || !atril) {
      const alturas = notasDelClip.map((n) => Math.round(Number(n.pitch))).filter(Number.isFinite).sort((a, b) => a - b);
      return alturas.length ? alturas[Math.floor(alturas.length / 2)] : 72;
    }
    // Un tema de 15 st rara vez cabe en 17 solo cambiando de octava: se elige la que menos se sale, y pasarse
    // por ARRIBA cuesta el doble (un supersaw en sol6 chirría; en mi4 es cálido). Empate → la de abajo.
    const [suelo, techo] = atril;
    const centroDelAtril = Math.round((suelo + techo) / 2) - 2;
    let mejorCentro = centroDelAtril;
    let menorCoste = Infinity;
    for (const centro of [centroDelAtril - 12, centroDelAtril, centroDelAtril + 12]) {
      const alturas = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((posicion) => (window.PartituraDeCancion.notasDelCompas(posicion, centro, intervalos) || []).map((x) => x.pitch));
      if (!alturas.length) continue;
      const coste = 2 * Math.max(0, Math.max(...alturas) - techo) + Math.max(0, suelo - Math.min(...alturas));
      if (coste < menorCoste) { menorCoste = coste; mejorCentro = centro; }
    }
    return mejorCentro;
  }

  // Un compás del tema contado según su momento. `vuelta` = qué pasada del período de ocho es (0, 1…).
  function contarElCompas(notasDelCompas, historia, vuelta, posicion, techo, spb) {
    const ordenadas = notasDelCompas.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    if (historia === 'presenta') {
      // Desnudo: cada nota se sostiene hasta la siguiente (la última, hasta el final del compás), suave.
      return ordenadas.map((actual, indice) => {
        const inicio = Number(actual.startStep);
        const fin = indice + 1 < ordenadas.length ? Number(ordenadas[indice + 1].startStep) : (Math.floor(inicio / spb) + 1) * spb;
        return nota(Math.round(Number(actual.pitch)), inicio, Math.max(1, fin - inicio), Number(actual.velocity) >= 100 ? 80 : 70);
      });
    }
    if (historia !== 'entrega' || vuelta % 2 === 0) return ordenadas;
    // Segunda vuelta del drop: el ápice (compás 6) sube a la octava si cabe y lo largo pulsa en corcheas (el gate).
    const salida = [];
    const indiceDelApice = posicion === 5 ? ordenadas.length - 1 : -1;
    ordenadas.forEach((actual, indice) => {
      const altura = Math.round(Number(actual.pitch));
      const alturaContada = indice === indiceDelApice && altura + 12 <= techo ? altura + 12 : altura;
      const inicio = Number(actual.startStep);
      const duracion = Math.max(1, Math.round(Number(actual.durationSteps) || 1));
      if (duracion < 8) { salida.push(nota(alturaContada, inicio, duracion, Number(actual.velocity) || 90)); return; }
      for (let pulso = 0; pulso < duracion; pulso += 2) {
        salida.push(nota(alturaContada, inicio + pulso, 2, pulso % 4 === 0 ? 104 : 86));
      }
    });
    return salida;
  }

  const compasMusical = (clip) => window.UtilesDeClipMidi.compasMusicalDelClip(clip);

  function nota(pitch, startStep, dur, vel) {
    return (typeof window.createMidiNote === 'function')
      ? window.createMidiNote(pitch, startStep, dur, vel)
      : { pitch, startStep, durationSteps: dur, velocity: vel, selected: false };
  }

  // Motivo = UN compás del clip: el primero que tenga entre 3 y 12 notas (un compás vacío o
  // una metralleta no son un motivo que merezca volver). Alturas relativas a la raíz.
  // Clásica y orquestal son más exigentes (`exigeQueCamine`): sin un compás de 4+ notas que camine no hay motivo todavía,
  // y el clip siguiente lo intenta. Espiado en clásica pastoral: se quedó con Fa#-Do#-Mi, tres notas y una cuarta, y esa
  // figura salió en A y A' de cada frase hasta el clímax; ningún arreglo de la línea podía con ella.
  function capturarMotivo(notas, raices, spb, exigeQueCamine, esc) {
    const porCompas = new Map();
    for (const n of notas) {
      const bar = Math.floor((Number(n.startStep) || 0) / spb);
      if (!porCompas.has(bar)) porCompas.set(bar, []);
      porCompas.get(bar).push(n);
    }
    // EL MOTIVO QUE VUELVE TIENE QUE CANTAR (2026-10-18, boletín: clásica «saltarina» 3/3). Se capturaba el PRIMER
    // compás válido, y el motivo se expone en A y A' de cada frase de la canción: si ese compás era una fanfarria
    // (espiado en clásica 1: Do+Sol y Mi, el acorde de Do), media canción iba por cuartas y terceras aunque el
    // generador caminara por grados en los demás. Entre los compases válidos del clip se elige el primero cuya voz de
    // arriba vaya por paso en la mitad de sus intervalos, y si ninguno llega, el que más camine.
    // Knob: window.MOTIVO_QUE_CAMINA = false (el primero, como antes).
    const eligeElQueCamina = window.MOTIVO_QUE_CAMINA !== false;
    let elegido = null;
    let mejorPaso = -1;
    for (const [bar, lista] of porCompas) {
      if (lista.length < (exigeQueCamine ? 4 : 3) || lista.length > 12) continue;
      // UNA NOTA REPETIDA NO ES UN MOTIVO (2026-09-11, el usuario: electrónicos "con menos emoción").
      // Sonda de exportación, house en el clímax con la misma semilla: el motivo capturado era 72 ×6 y
      // un 75, y el período lo volvía a exponer en A y A' de cada frase — la melodía pasaba de ámbito
      // 5,7 a 2,9 y la repetición de 0 % a 56 %; con el período apagado, 6,5 y 0 %. Un compás de una o
      // dos alturas es un pulso rítmico, no una frase que merezca volver: se busca el siguiente.
      if (new Set(lista.map((n) => Math.round(Number(n.pitch)))).size < 3) continue;
      // …NI LA LÍNEA CROMÁTICA QUE LA ESCALA APLASTA (2026-12-25, chillout balearic 1): Do-Si♭-La-La♭ camina por semitonos,
      // pero el motivo se expone por la escala y en Do mayor quedaba Do-La-La-La, una tercera y dos repetidas, en A y A'
      // de todo el groove. En la línea por grados se cuentan las alturas que quedarán al exponerla.
      if (exigeQueCamine && new Set(lista.map((n) => cuadrar(Math.round(Number(n.pitch)), esc))).size < 3) continue;
      const raiz = Number(raices[Math.min(bar, raices.length - 1)]);
      if (!Number.isFinite(raiz)) continue;
      if (!eligeElQueCamina) { elegido = { bar, lista, raiz }; break; }
      const paso = proporcionDePaso(lista);
      if (paso > mejorPaso) { mejorPaso = paso; elegido = { bar, lista, raiz }; }
      if (paso >= (exigeQueCamine ? PASO_DEL_MOTIVO_EXIGENTE : PASO_DEL_MOTIVO_QUE_CANTA)) break;
    }
    if (!elegido || (exigeQueCamine && mejorPaso < PASO_DEL_MOTIVO_EXIGENTE)) return null;
    const fig = elegido.lista
      .map((n) => ({ paso: (Number(n.startStep) || 0) % spb, rel: Math.round(Number(n.pitch)) - Math.round(elegido.raiz), dur: Math.max(1, Math.round(Number(n.durationSteps) || 1)), vel: Math.round(Number(n.velocity) || 90) }))
      .sort((a, b) => a.paso - b.paso);
    // La raíz del compás capturado se guarda: `rel` es la altura contada desde ella, y sin ella no se sabe qué grados eran.
    return { fig, raizDeCaptura: Math.round(elegido.raiz) };
  }

  // Qué parte de los intervalos de la voz de arriba del compás son de paso (1-2 semitonos).
  const PASO_DEL_MOTIVO_QUE_CANTA = 0.5;
  const PASO_DEL_MOTIVO_EXIGENTE = 0.66;
  function proporcionDePaso(lista) {
    const arriba = new Map();
    for (const n of lista) {
      const paso = Math.round(Number(n.startStep) || 0);
      const altura = Math.round(Number(n.pitch));
      if (!arriba.has(paso) || altura > arriba.get(paso)) arriba.set(paso, altura);
    }
    const alturas = [...arriba.entries()].sort((a, b) => a[0] - b[0]).map((par) => par[1]);
    let pasos = 0;
    for (let k = 1; k < alturas.length; k += 1) {
      const salto = Math.abs(alturas[k] - alturas[k - 1]);
      if (salto >= 1 && salto <= 2) pasos += 1;
    }
    return alturas.length > 1 ? pasos / (alturas.length - 1) : 0;
  }

  function escala() {
    const tonica = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    const intervalos = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    return { tonica, intervalos: Array.isArray(intervalos) && intervalos.length ? intervalos : null };
  }

  function cuadrar(alt, esc) {
    const acotada = Math.max(24, Math.min(100, Math.round(alt)));
    if (esc.intervalos && typeof window.quantizeToGenreScale === 'function') {
      return window.quantizeToGenreScale(acotada, esc.tonica, esc.intervalos);
    }
    return acotada;
  }

  // Nota del acorde más cercana: raíz, tercera (la que esté en la escala) o quinta.
  function notaDelAcordeCercana(alt, raiz, esc, soloRaiz) {
    const candidatos = [];
    for (let oct = -24; oct <= 24; oct += 12) {
      candidatos.push(raiz + oct);
      if (!soloRaiz) {
        candidatos.push(cuadrar(raiz + 3 + oct, esc), cuadrar(raiz + 4 + oct, esc), raiz + 7 + oct);
      }
    }
    let mejor = candidatos[0];
    for (const c of candidatos) if (Math.abs(c - alt) < Math.abs(mejor - alt)) mejor = c;
    return Math.max(24, Math.min(100, mejor));
  }

  // Cuántas veces se ha colocado ya cada frase del banco en esta canción (clave: canción|pista|frase).
  const vecesDeLaFrase = new Map();
  function variarFraseRepetida(clip, midiClip, traza) {
    if (midiClip.__melodiaConSuForma) return;   // ya trae su A A' B A' escrito (melodia-sobre-los-cambios.js)
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return;
    const esc = escala();
    if (!esc) return;
    const clave = [String(state.autoComposerSongCounter || 0), String(clip.trackId || ''),
      String(traza.generator || '')].join('|');
    // Las de canciones anteriores ya no se consultan: se olvidan (02-10, crecía toda la sesión).
    const cancion = String(state.autoComposerSongCounter || 0);
    if (vecesDeLaFrase.cancion !== cancion) { vecesDeLaFrase.clear(); vecesDeLaFrase.cancion = cancion; }
    const veces = (vecesDeLaFrase.get(clave) || 0) + 1;
    vecesDeLaFrase.set(clave, veces);
    if (veces < 2) return;                 // la primera vez, literal: es la exposición
    if (veces % 2 === 1) return;           // una de cada dos vueltas se queda igual (el hook manda)
    const ordenadas = midiClip.notes.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const ultima = ordenadas[ordenadas.length - 1];
    const anterior = ordenadas[ordenadas.length - 2] || ultima;
    if (!ultima) return;
    const spb = window.STEPS || 16;
    const bar = Math.floor(Number(ultima.startStep) / spb);
    const raiz = Number(raices[Math.min(bar, raices.length - 1)]);
    if (!Number.isFinite(raiz)) return;
    const alt = Math.round(Number(ultima.pitch));
    const direccion = alt >= Math.round(Number(anterior.pitch)) ? 1 : -1;
    const objetivo = notaDelAcordeCercana(alt + direccion * 3, raiz, esc, false);
    const nueva = (objetivo !== alt) ? objetivo : cuadrar(alt + direccion * 2, esc);
    if (nueva === alt) return;
    ultima.pitch = Math.max(24, Math.min(100, nueva));
    midiClip.modifiedAt = Date.now();
    contadores.variaciones += 1;
    clip.__compositionTrace = Object.assign({}, traza, { fraseVariada: veces });
  }

  // EL MOTIVO LLEGA POR GRADOS DESDE LO QUE SONABA (2026-11-01, clásica y orquestal SALTARINA: en la frontera de compás,
  // solo 20-26 % de paso y 34-44 % de saltos). Re-anclado a la raíz de cada compás, el motivo se traslada lo que se mueva
  // el bajo: una quinta entre A y A', y la línea salta aunque por dentro camine. Un melodista lleva el motivo por la
  // escala: de las notas del acorde, cabeza del motivo en la que quede a un paso de la nota anterior (o lo más cerca) y
  // el resto del motivo por los mismos grados, que es una secuencia tonal: mismo contorno, el pie en el acorde.
  const COSTE_DE_REPETIR_LA_ENTRADA = 3;   // repetir la nota no es caminar, pero es mejor que una cuarta
  function escaleraDe(esc) {
    const clases = new Set(esc.intervalos.map((intervalo) => (((esc.tonica + intervalo) % 12) + 12) % 12));
    const peldanos = [];
    for (let altura = 24; altura <= 108; altura += 1) if (clases.has(altura % 12)) peldanos.push(altura);
    return peldanos;
  }
  function cabezaJuntoAlaPrevia(alturaPrevia, raiz, esc) {
    const candidatas = [];
    for (let octava = -36; octava <= 60; octava += 12) {
      for (const intervalo of [0, 3, 4, 7]) {
        const altura = raiz + intervalo + octava;
        if (cuadrar(altura, esc) === altura) candidatas.push(altura);
      }
    }
    const coste = (altura) => (altura === alturaPrevia ? COSTE_DE_REPETIR_LA_ENTRADA : Math.abs(altura - alturaPrevia));
    return candidatas.reduce((mejor, altura) => (coste(altura) < coste(mejor) ? altura : mejor), candidatas[0]);
  }
  // LOS GRADOS DEL MOTIVO SE CUENTAN DONDE SE CAPTURÓ (2026-12-25, juez de caras: canto llano 52 % de paso con carta ≥70 %;
  // espiado capa a capa, este traslado era la que más paso quitaba: −51 de paso, +37 saltos y +20 repetidas en 16 clips).
  // `rel` es la altura sobre la raíz del compás capturado, y los grados se contaban poniendo el motivo sobre un Do fijo
  // (60 + rel) y cuadrándolo a la escala: bien solo si aquella raíz era Do. Capturado sobre Re en Fa mixolidio, el motivo
  // Sol-La-Si♭-Do-Si♭ (todo grados) se leía Fa-Sol-La♭-Si♭-La♭, el La♭ se cuadraba al Sol y salía Si♭-Do-Do-Mi♭-Do: una
  // repetida y dos terceras en cada exposición de A y A'. Con la raíz de la captura, un grado es un grado.
  /** El grado de la escala contiguo a `altura` hacia arriba (sentido 1) o hacia abajo (−1); null si no lo hay. */
  function gradoVecino(altura, sentido, esc) {
    const peldanos = escaleraDe(esc);
    const lugar = peldanos.indexOf(cuadrar(altura, esc));
    const vecino = lugar < 0 ? undefined : peldanos[lugar + sentido];
    return Number.isFinite(vecino) ? vecino : null;
  }
  function motivoPorLaEscala(fig, cabeza, esc, raizDeCaptura) {
    const origen = Number.isFinite(raizDeCaptura) ? raizDeCaptura : 60;
    const peldanos = escaleraDe(esc);
    const peldanoDe = (altura) => {
      let indice = 0;
      while (indice < peldanos.length - 1 && peldanos[indice + 1] <= altura) indice += 1;
      return indice;
    };
    const anclaDelMotivo = peldanoDe(cuadrar(origen + fig[0].rel, esc));
    const peldanoDeCabeza = peldanoDe(cabeza);
    return fig.map((golpe) => {
      const grados = peldanoDe(cuadrar(origen + golpe.rel, esc)) - anclaDelMotivo;
      return peldanos[Math.max(0, Math.min(peldanos.length - 1, peldanoDeCabeza + grados))];
    });
  }

  // La altura con la que acaba el clip anterior de la pista (lo que el oído trae al entrar en este), o null.
  function alturaConQueLlegaLaPista(trackId, compas) {
    const clips = typeof window.getClipsForTrack === 'function' ? (window.getClipsForTrack(trackId) || []) : [];
    const previo = clips.find((candidato) => candidato && Math.round(Number(candidato.startBar) + Number(candidato.durationBars)) === Math.round(Number(compas)));
    const midiPrevio = previo && previo.midiClipId && window.midiClips ? window.midiClips[previo.midiClipId] : null;
    const notas = midiPrevio && Array.isArray(midiPrevio.notes) ? midiPrevio.notes : [];
    if (!notas.length) return null;
    const ultima = notas.reduce((tardia, candidata) => (Number(candidata.startStep) >= Number(tardia.startStep) ? candidata : tardia), notas[0]);
    const altura = Math.round(Number(ultima.pitch));
    return Number.isFinite(altura) ? altura : null;
  }

  // El compás que no re-escribe el motivo (el contraste, la coma) sigue en la octava de lo que sonaba.
  function enLaOctavaDeLaEntrada(notasDelCompas, alturaPrevia) {
    if (!Number.isFinite(alturaPrevia) || !notasDelCompas.length) return notasDelCompas;
    const primera = notasDelCompas.reduce((temprana, n) => (Number(n.startStep) < Number(temprana.startStep) ? n : temprana), notasDelCompas[0]);
    const traslado = 12 * Math.round((alturaPrevia - Math.round(Number(primera.pitch))) / 12);
    if (traslado) for (const n of notasDelCompas) n.pitch = Math.round(Number(n.pitch)) + traslado;
    return notasDelCompas;
  }

  // Escribe el motivo en un compás del clip, re-anclado a su raíz. Si `variar`, la última
  // nota se mueve un grado de escala hacia otra nota del acorde (la variación de A').
  function exponerMotivo(motivo, bar, raiz, esc, variar, spb, alturaPrevia) {
    const salida = [];
    const fig = motivo.fig;
    const porLaEscala = Number.isFinite(alturaPrevia) && esc.intervalos
      ? motivoPorLaEscala(fig, cabezaJuntoAlaPrevia(alturaPrevia, raiz, esc), esc, motivo.raizDeCaptura) : null;
    const alturaDelGolpe = (indice) => (porLaEscala ? porLaEscala[indice] : cuadrar(raiz + fig[indice].rel, esc));
    for (let i = 0; i < fig.length; i += 1) {
      const g = fig[i];
      let alt = alturaDelGolpe(i);
      if (variar && i === fig.length - 1) {
        // Sube o baja según la dirección que traía el motivo, hacia una nota del acorde
        // distinta de la que ya tenía: el final cambia, el resto se reconoce.
        const anterior = fig.length > 1 ? alturaDelGolpe(i - 1) : alt;
        const direccion = alt >= anterior ? 1 : -1;
        // EN LA LÍNEA QUE CAMINA, A' CAMBIA EL FINAL SIN SALTAR (2026-12-25, canto llano bajo carta; espiado en la canción 3:
        // el motivo «La Sol La Do» salía en A' «Si♭ La Si♭ Fa», una quinta al final de cada A', y ese Fa arrastraba una
        // octava arriba la B y la A siguientes —la voz acababa en 89-96—). Tres semitonos más allá en el sentido del
        // final solo podían agrandar el intervalo. En la línea por grados el final de A' es el OTRO vecino de la nota
        // anterior: si el motivo acababa por grado, el último paso se da hacia el otro lado; si acababa de salto, el
        // salto se queda en un paso en su mismo sentido. Cambia el final, se reconoce el resto y la frase sigue andando.
        const acabaPorGrado = alt !== anterior && Math.abs(alt - anterior) <= 2;
        const finalQueCamina = porLaEscala ? gradoVecino(anterior, acabaPorGrado ? -direccion : direccion, esc) : null;
        const objetivo = notaDelAcordeCercana(alt + direccion * 3, raiz, esc, false);
        if (finalQueCamina !== null) alt = finalQueCamina;
        else if (objetivo !== alt) alt = objetivo;
        else alt = cuadrar(alt + direccion * 2, esc);
      }
      // El motivo no cruza su compás (2026-10-27, espiado en newage: la nota del paso 15 con duración 4 seguía sonando
      // bajo el arranque de A' en el compás siguiente, en la MISMA altura; la captura guarda `paso % spb` pero la
      // duración cruda).
      salida.push(nota(alt, bar * spb + g.paso, Math.max(1, Math.min(g.dur, spb - g.paso)), g.vel));
    }
    return sinSemitonoEnElMismoGolpe(salida);
  }

  // DOS NOTAS DEL MOTIVO EN EL MISMO GOLPE (2026-09-11, barrido de fichas: racimo 78+79 en la flauta de
  // medieval y 62+63 en el lead de orbita, los dos en salidas de PeriodoDelSolista). Un motivo con una díada
  // se re-ancla nota a nota: cada una se cuadra a la escala por su cuenta y dos voces a un tono pueden quedar
  // a un semitono. Un solista con díada a semitono no canta, muerde: se queda la nota más aguda del golpe.
  function sinSemitonoEnElMismoGolpe(notas) {
    const porPaso = new Map();
    for (const n of notas) {
      const paso = Math.round(Number(n.startStep) || 0);
      if (!porPaso.has(paso)) porPaso.set(paso, []);
      porPaso.get(paso).push(n);
    }
    const descartadas = new Set();
    for (const grupo of porPaso.values()) {
      if (grupo.length < 2) continue;
      grupo.sort((a, b) => Number(b.pitch) - Number(a.pitch));
      for (let i = 1; i < grupo.length; i += 1) {
        const muerde = grupo.slice(0, i).some((arriba) => !descartadas.has(arriba)
          && Math.abs(Math.round(Number(arriba.pitch)) - Math.round(Number(grupo[i].pitch))) === 1);
        if (muerde) descartadas.add(grupo[i]);
      }
    }
    return descartadas.size ? notas.filter((n) => !descartadas.has(n)) : notas;
  }

  // El compás de reposo: se conservan las notas de la primera mitad; la última se alarga
  // hasta el final del compás y aterriza en una nota del acorde (raíz si cierra el período).
  // LA ÚLTIMA ES LA QUE ACABA ÚLTIMA, NO LA DE ATAQUE MÁS TARDÍO (2026-10-27, espiado en hiphop). El 808 escribe
  // una fantasma de un paso DENTRO del boom largo (0:36x9 + 3:36x1); por orden de ataque la fantasma era «la última»
  // y se alargaba hasta el límite, apilada sobre el boom en la misma altura (19:41x1 → 19:41x9 sobre 16:41x10): dos
  // subgraves sumándose en fase y el «último tiempo libre» ocupado por el boom. Se alarga la nota que acaba última y
  // las demás se recortan en el límite, que es lo que la coma prometía.
  // NO CAE SIEMPRE EN LO MISMO (2026-11-02, trance: «cae muchas veces a lo mismo»). Forzar la última nota al acorde más cercano la dejaba
  // en la quinta 15 de 48 veces, y el fin de período siempre en la raíz. En trance el cierre rota entre las notas de color del acorde;
  // la raíz sigue cerrando, una de cada dos veces. Fuera de trance, lo de siempre.
  const COLORES_DEL_CIERRE = [7, 3, 2, 10, 5];
  function cierreConColor(alt, bar, raiz, esc, soloRaiz) {
    if (String(state.autoComposerGenre || '').toLowerCase() !== 'trance') return notaDelAcordeCercana(alt, raiz, esc, soloRaiz);
    const giro = bar + (Number(state.autoComposerSongCounter) || 0) * 3;
    if (soloRaiz && giro % 2 === 0) return notaDelAcordeCercana(alt, raiz, esc, true);
    const objetivo = cuadrar(raiz + COLORES_DEL_CIERRE[((giro % 5) + 5) % 5], esc);
    const octavas = Math.round((alt - objetivo) / 12);
    return objetivo + octavas * 12;
  }
  function alargarLaQueAcabaUltima(vivas, bar, raiz, esc, soloRaiz, limite, spb) {
    let indiceUltima = 0;
    let finMasTardio = -Infinity;
    vivas.forEach((n, indice) => {
      const fin = ((Number(n.startStep) || 0) % spb) + Math.max(1, Number(n.durationSteps) || 1);
      if (fin >= finMasTardio) { finMasTardio = fin; indiceUltima = indice; }
    });
    // La anterior que seguía sonando por debajo de la alargada se recorta en su ataque (una línea es monofónica: espiado
    // en asiandub y newage, tras cuadrar la alargada al acorde las dos quedaban en la MISMA altura, solapadas 2-3 pasos).
    const ataqueUltima = (Number(vivas[indiceUltima].startStep) || 0) % spb;
    return vivas.map((n, indice) => {
      const pasoLocal = (Number(n.startStep) || 0) % spb;
      if (indice === indiceUltima) {
        const alt = cierreConColor(Math.round(Number(n.pitch)), bar, raiz, esc, soloRaiz);
        return nota(alt, bar * spb + pasoLocal, Math.max(2, limite - pasoLocal), Math.round(Number(n.velocity) || 90));
      }
      const duracion = Math.max(1, Number(n.durationSteps) || 1);
      const tope = pasoLocal < ataqueUltima ? Math.min(limite, ataqueUltima) : limite;
      if (pasoLocal + duracion <= tope) return n;
      return nota(Math.round(Number(n.pitch)), bar * spb + pasoLocal, Math.max(1, tope - pasoLocal), Math.round(Number(n.velocity) || 90));
    });
  }
  function reposar(notasDelCompas, bar, raiz, esc, cierraPeriodo, spb) {
    const mitad = spb / 2;
    const vivas = notasDelCompas.filter((n) => ((Number(n.startStep) || 0) % spb) < mitad)
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (!vivas.length) {
      // El generador no dejó nada en la primera mitad: una sola nota larga del acorde.
      return [nota(notaDelAcordeCercana(raiz + 12, raiz, esc, cierraPeriodo), bar * spb, spb, 84)];
    }
    // La nota que acaba última llena el compás; aquí el límite es el fin del compás, así que nada se recorta.
    return alargarLaQueAcabaUltima(vivas, bar, raiz, esc, cierraPeriodo, spb, spb);
  }

  // LA FASE DEL CLIP, NO LA DEL RELOJ VIVO (2026-10-11, lector `tema-citado` en house: el tema escrito se citaba el
  // 0 % en el pico, 3 de 3 canciones). Los clips se escriben POR ADELANTADO: cuando se escribía el clip del drop, la
  // fase viva aún era build o groove, así que el tema nunca llegaba al pico — los «momentos más grandes» que el
  // usuario echaba en falta. Mismo remedio que aplicarDinamicaDeSeccion: la fase del compás de DESTINO.
  // Knob: window.TEMA_EN_LA_FASE_DEL_CLIP = false (la fase viva, lo de antes).
  function faseDelClip(clip) {
    let fase = String(state.autoComposerMacroPhase || '').toLowerCase();
    if (window.TEMA_EN_LA_FASE_DEL_CLIP !== false && typeof window.getAutoComposerPhaseAtBar === 'function') {
      try {
        const faseDeDestino = window.getAutoComposerPhaseAtBar(Math.round(Number(clip.startBar) || 0));
        if (faseDeDestino && faseDeDestino.key) fase = String(faseDeDestino.key).toLowerCase();
      } catch (e) { window.RedDeFallos?.avisar(e, 'PeriodoDelSolista.faseDelClip'); }
    }
    return fase;
  }

  // EL TEMA VA A QUIEN EL DIRECTOR NOMBRA (2026-09-09, movimiento 6 del informe: "el director
  // planifica material, no solo volúmenes"). Hasta aquí el tema sonaba siempre en lead/melody/
  // guitar_lead por nombre de pista; si la partitura dice que en el clímax de este género manda
  // el metal o el órgano, el tema tiene que ir ahí. El papel manda; los nombres son el respaldo
  // para los géneros sin partitura.
  function esLaVozDelTema(genero, fase, pista) {
    let esVozDelTema = /^(lead|melody|guitar_lead)$/.test(pista);
    if (typeof window.DirectorMusical?.papelDe === 'function') {
      try {
        const papelAqui = String(window.DirectorMusical.papelDe(genero, fase, pista) || '').toLowerCase();
        if (papelAqui) esVozDelTema = papelAqui === 'protagonista';
      } catch (e) { window.RedDeFallos?.avisar(e, 'PeriodoDelSolista.papel'); }
    }
    return esVozDelTema;
  }

  // LA SEÑAL QUE SE PIERDE (2026-10-15, la anomalía de órbita dentro de cada canción). La anomalía existía solo a
  // escala de misión (una canción de cada cuatro, kick roto y sonar acelerado) y el oyente de una canción no la oía
  // nunca. En el break —sin lead, solo colchón y cuerdas— la nave pierde la señal: el lead calla seis compases y en
  // los dos últimos llega la CABEZA DEL TEMA como una transmisión rota, en su octava: una nota de cada tres se cae,
  // lo que queda sale cortado y cada vez más débil, y la última se hunde una octava, débil y sostenida (se probó a
  // medio tono fuera de la escala y una pasada posterior la devolvía a ella: medido, 74 en do menor). Justo antes
  // de la subida: el tema que vuelve en el final suena entonces a señal recuperada. El plan deja pasar al lead
  // en ese break (section-layer-plan.js, conLaSenalPerdida). Knob: window.ORBITA_SENAL_PERDIDA = false.
  function senalPerdida(clip, midiClip, genero, pista) {
    if (window.ORBITA_SENAL_PERDIDA === false || !esElTemaDeOrbita(genero, pista)) return false;
    if (!/^(break|breakdown)$/.test(faseDelClip(clip))) return false;
    const spb = window.STEPS || 16;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const inicio = Math.round(Number(clip.startBar) || 0);
    const leerFase = window.getAutoComposerPhaseAtBar;
    const faseDe = (compas) => String(((typeof leerFase === 'function' && leerFase(compas)) || {}).key || '').toLowerCase();
    const esc = escala();
    const centro = centroDelTema(true, ATRIL_DEL_TEMA_DE_ORBITA, midiClip.notes, esc.intervalos);
    const notas = [];
    for (let bar = 0; bar < compases; bar += 1) {
      // Cuántos compases quedan de break después de este (0 = el último).
      let quedan = 0;
      while (quedan < 32 && /^(break|breakdown)$/.test(faseDe(inicio + bar + quedan + 1))) quedan += 1;
      if (quedan > 1) continue;                       // silencio de radio
      const posicion = quedan === 1 ? 0 : 1;          // compás 1 y 2 del tema
      const delTema = window.PartituraDeCancion && typeof window.PartituraDeCancion.notasDelCompas === 'function'
        ? (window.PartituraDeCancion.notasDelCompas(posicion, centro, esc.intervalos) || []) : [];
      const supervivientes = delTema.filter((x, indice) => indice % 3 !== 1);
      supervivientes.forEach((x, indice) => {
        const ultima = posicion === 1 && indice === supervivientes.length - 1;
        const altura = cuadrar(x.pitch, esc) - (ultima ? 12 : 0);
        const duracion = ultima ? Math.max(4, spb - x.paso) : Math.max(1, Math.floor(Math.min(spb - x.paso, x.dur) / 2));
        const debilita = 1 - 0.12 * (posicion * supervivientes.length + indice) / Math.max(1, supervivientes.length);
        notas.push(nota(altura, bar * spb + x.paso, duracion, Math.max(30, Math.round((ultima ? 48 : 64) * debilita))));
      });
    }
    midiClip.notes = notas;
    midiClip.modifiedAt = Date.now();
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { generator: notas.length ? 'SenalPerdida' : 'SenalPerdida:silencio' });
    midiClip.__temaDelClub = 'orbita';   // su octava es la del tema: que el pliegue no la mueva
    return true;
  }

  // La marca cae solo con material nuevo (en un TemaEscrito re-refrescado la necesitan el pliegue y VozQueCanta). Igual la
  // de «escrito contra el acorde»: si el clip trae otro material, FuerteEsAcorde vuelve a cuadrarlo.
  function olvidarLasMarcasDelTema(clip, midiClip) {
    if (/TemaEscrito/.test(String((clip.__compositionTrace || {}).generator || ''))) return;
    delete midiClip.__temaDelClub;
    delete midiClip.__escritoContraElAcorde;
  }

  // EL TEMA SE ESCRIBE CONTRA EL ACORDE DEL COMPÁS (2026-11-03, PLAN-DIEZ F3.3): la partitura recibe el acorde de este
  // compás y del siguiente y elige ella sus notas fuertes (antes se cuadraban aquí a la más cercana y luego otra vez en
  // FuerteEsAcorde). En el break que presenta el tema, cada nota se sostiene hasta la siguiente (contarElCompas): la
  // partitura juzga con esa duración. Ver PartituraDeCancion.escribirContraElAcorde.
  function contraElAcordeDelCompas(raices, compas, pista, historia, esc) {
    const raiz = Number(raices[Math.min(compas, raices.length - 1)]);
    if (!Number.isFinite(raiz)) return null;
    const raizSiguiente = Number(raices[Math.min(compas + 1, raices.length - 1)]);
    return { raiz, raizSiguiente, pista, legato: historia === 'presenta', cuadrar: (altura) => cuadrar(altura, esc) };
  }

  // La frase del banco que se repite: se varía y se vuelve a posar. Sacado de aplicar (pasaba de su tope de tamaño).
  function variarYPosarLaFraseDelBanco(clip, midiClip, traza, pista) {
    variarFraseRepetida(clip, midiClip, traza);
    // LA FRASE DEL BANCO, POSADA CON LAS DURACIONES QUE VA A SONAR (2026-11-05, F4): se posó en el acorde al escribirse,
    // pero el fraseo (aplicarFraseoAlSalir, aplicarAireDeFinDeFrase) le cambia después las duraciones, y una corta que
    // pasa a tenida se juzga distinto (la tenida a semitono del acorde). FuerteEsAcorde.aplicarSolista la corregía
    // (trance 200, edm 204 notas por canción). Aquí, ya con su duración final, la misma regla otra vez.
    window.FraseRealYTema?.posarLaFraseEnElAcorde?.(midiClip, pista, midiClip.__chordRootPerBar);
    window.AcabadoSaneoYRegistro?.responderConLaColaDeLaFrase?.(clip, midiClip);   // la variación, dentro del tope (abajo)
  }

  // EL CICLO DE LA KALIMBA NO ES UN PERÍODO (2026-11-26, juez: chillout horizonte-chill, kalimba a 5 ataques con el ostinato
  // escribiendo 8). applyCyclicOstinato tesela su célula en lead-con-modelo (que deja `__cicloDeLamelofono`) y aquí se le
  // exponía encima el motivo A/A' con reposo, o el tema entero: medido, 3 de cada 4 notas del ciclo desaparecían. Su
  // idioma es la célula que gira, como la 303 de bucle (GENERADORES_CON_MEMORIA_PROPIA).
  function aplicar(clip) {
    if (window.PERIODO_DEL_SOLISTA === false || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS_QUE_CANTAN.test(pista)) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes)) return;
    olvidarLasMarcasDelTema(clip, midiClip);
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    if (senalPerdida(clip, midiClip, genero, pista) || midiClip.__cicloDeLamelofono) return;   // el ciclo de la kalimba: arriba
    if (midiClip.notes.length < 3) return;
    if (GENEROS_DE_IMPROVISACION.test(genero)) return;
    // EL MOTIVO DE MINIMAL YA ES SU PERÍODO (2026-11-01): ciclo de cuatro con cierre, y cambia por etapas. Hasta hoy la
    // voz escribía una nota por compás y este pase se saltaba por el mínimo de tres notas; con figura de verdad entraba
    // y metía en el pico la frase larga y aguda de la partitura, que es lo contrario de un motivo sobrio.
    if (window.ElectronicMelodyGenerator?.escribeMotivoDeMinimal(genero, pista)) return;
    const traza = clip.__compositionTrace || {};
    if (/solo/i.test(String(traza.section || ''))) return;
    // LA FRASE ESCRITA NO SE REESCRIBE… PERO TAMPOCO SE FOTOCOPIA (2026-09-22, oído: "el house no me
    // suena bonito"). El banco de frases está excluido de este pase porque su frase ES la idea y
    // rehacerla sería perderla. Pero medido en house: 216 notas del lead en 56 compases y SIEMPRE las
    // mismas dos celdas (3 notas + 2 notas), con 168 de 216 notas de la misma duración. Un hook de
    // club se repite, sí, pero el que lo toca cambia el final cada dos vueltas. Aquí se hace solo eso:
    // a partir de la segunda colocación de la MISMA frase, su última nota se mueve a otra nota del
    // acorde —la misma variación de A' de este módulo— y nada más.
    const generador = String(traza.generator || '');
    const faseTema = faseDelClip(clip);
    const esVozDelTema = esLaVozDelTema(genero, faseTema, pista);
    const historia = historiaDelClub(genero, faseTema);
    // En el club, el break y el drop del banco también cantan el tema (ver historiaDelClub).
    const temaDelPico = esElTemaDelPico(genero, faseTema, esVozDelTema);
    const temaSobreElBanco = esVozDelTema && (historia === 'presenta' || historia === 'entrega' || temaDelPico)
      && /PhraseBank/.test(generador) && !/TemaEscrito/.test(generador);
    // LA SECCIÓN DE METALES NO ES UN SOLISTA (2026-10-19, PLAN-DIEZ F6.3). `brass` está en PISTAS_QUE_CANTAN, así que
    // los golpes de SeccionDeMetales (stabs en bloque, a contratiempo) pasaban por aquí: se capturaba su motivo, se
    // exponía como A y A' y la última nota se alargaba «en reposo». Bisección en funk #1: la sección escribe [3,10] y
    // sale [0,2,4,6,8], una línea; y el shout del estribillo final que compone la sección no llegaba a sonar
    // (funk.brass en COLA-RECICLADA 2/3). Quien toca golpes de sección no frasea como un cantante.
    // Knob: window.PERIODO_RESPETA_LA_SECCION = false.
    if (window.PERIODO_RESPETA_LA_SECCION !== false && /^SeccionDeMetales/.test(generador)) return;
    if (DOBLE_QUE_SIGUE_AL_SOLISTA.generador.test(generador) && DOBLE_QUE_SIGUE_AL_SOLISTA.generos.test(genero)) return;
    if (GENERADORES_CON_MEMORIA_PROPIA.test(generador) && !temaSobreElBanco) {
      if (/PhraseBank/.test(generador) && !/TemaEscrito/.test(generador)) variarYPosarLaFraseDelBanco(clip, midiClip, traza, pista);
      return;
    }
    // LA TONADA IRLANDESA YA ES UN PERÍODO (2026-09-11, usuario en celta: "intentamos que sonara como en las
    // canciones irlandesas pero no lo hemos conseguido"). CelticTuneReal toca tonadas transcritas (Cooley's, The
    // Silver Spear, Star of the County Down) con su AABB, sus frases y su cadencia. Este pase no la reconocía:
    // capturaba un compás como motivo y lo re-exponía en A y A' sobre la raíz de cada compás, y en el estribillo
    // TemaEscrito la cambiaba por el tema genérico de la partitura. Las fichas lo enseñaban: 'PeriodoDelSolista(
    // CelticTuneReal:…)' y 'TemaEscrito(CelticTuneReal:…)' en casi todos los clips del lead. La tonada que se
    // escogió por auténtica sonaba reescrita.
    if (/CelticTuneReal/.test(String(traza.generator || ''))) return;
    // Break y drop del club: la cita sellada se canta con el período (mismo tema; sin marca la reescribían otros).
    if (midiClip.__songThemeProtegido && !(esVozDelTema && (historia === 'presenta' || historia === 'entrega')) && !temaDelPico) return;
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return;
    const spb = window.STEPS || 16;
    contadores.clips += 1;

    // EL TEMA ESCRITO MANDA (2026-09-09, tanda 1b): si la partitura de la canción tiene tema, el
    // solista lo expone en sus ocho posiciones (A A' B semicadencia · A A'' B' cadencia) en vez de
    // memorizar lo primero que salió del generador. Tiempos fuertes cuadrados al acorde del compás,
    // el resto a la escala. Knob: PARTITURA_TEMA=false vuelve a la captura.
    // Solo la VOZ PRINCIPAL (lead/melody/guitar_lead) y solo en el ESTRIBILLO (build/peak/final):
    // el verso queda para el material del generador con su período (contraste verso/estribillo);
    // si el tema sonara en todas las secciones y en todas las voces sería el bucle del gancho.
    // En el club manda la historia: break (presenta) y drop (entrega), no el build (ver historiaDelClub).
    const temaAqui = esVozDelTema && (historia
      ? historia !== 'riff'
      : /^(build|peak|final|drop|chorus)$/.test(faseTema));
    if (temaAqui && window.PARTITURA_TEMA !== false && window.PartituraDeCancion && typeof window.PartituraDeCancion.notasDelCompas === 'function') {
      const escT = escala();
      const compasesT = Math.max(1, Math.round(Number(clip.durationBars) || 1));
      const inicioT = compasMusical(clip);
      const atril = atrilDe(genero, pista);
      const temaDeOrbita = esElTemaDeOrbita(genero, pista);
      // El pico de fusión no puede sonar MÁS GRAVE que el verso: con el atril del lead ([62,76], 14 st) un tema de 14 st
      // caía en 58-72, por debajo del groove (64-74). En el pico gana ocho semitonos de techo y el tema sube.
      const atrilDelTema = temaDelPico && genero === 'fusion' && atril ? [atril[0], Math.min(86, atril[1] + 8)] : atril;
      const centro = centroDelTema(Boolean(historia) || temaDeOrbita || temaDelPico || esLineaQueCamina(genero, pista), atrilDelTema, midiClip.notes, escT.intervalos);
      const techo = atrilDelTema ? atrilDelTema[1] : 86;
      const nuevasT = [];
      for (let bar = 0; bar < compasesT; bar += 1) {
        const raiz = Number(raices[Math.min(bar, raices.length - 1)]);
        const posicion = posicionEnElPeriodo(inicioT + bar);
        // La subida anticipa el tema sin su apuesta (el salto de octava se estrena en el estribillo; en pop, además, el
        // adorno de la subida lo convertía en arpegios de dos octavas).
        const delTema = window.PartituraDeCancion.notasDelCompas(posicion, centro, escT.intervalos, contraElAcordeDelCompas(raices, bar, pista, historia, escT), faseTema === 'build');
        if (!Array.isArray(delTema) || !delTema.length || !Number.isFinite(raiz)) {
          nuevasT.push(...midiClip.notes.filter((n) => Math.floor((Number(n.startStep) || 0) / spb) === bar));
          continue;
        }
        // La cara de voz escasa (`vozEnSusApoyos`, 2026-12-26, ingravidez nocturno) expone el tema en sus dos apoyos, tenidos.
        const vozEscasa = state.autoComposerSongRecipe?.vozEnSusApoyos === true;
        const temaQueCanta = vozEscasa
          ? [0, 1].map((mitad) => delTema.find((x) => Math.floor(x.paso / (spb / 2)) === mitad)).filter(Boolean).map((x, orden, apoyos) => ({ ...x, dur: (apoyos[orden + 1] ? apoyos[orden + 1].paso : spb) - x.paso }))
          : delTema;
        const delCompas = temaQueCanta.map((x) => {
          const fuerte = x.paso === 0 || x.paso === spb / 2;
          return nota(x.pitch, bar * spb + x.paso, Math.max(1, Math.min(spb - x.paso, x.dur)), fuerte ? 100 : 86);
        });
        const desdeLaEntrada = historia ? compasesDesdeLaEntrada(inicioT + bar) : null;
        const vuelta = desdeLaEntrada === null ? 0 : Math.floor(desdeLaEntrada / 8);
        nuevasT.push(...(historia ? contarElCompas(delCompas, historia, vuelta, posicion, techo, spb) : delCompas));
      }
      if (nuevasT.length >= 2) {
        midiClip.notes = nuevasT.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
        midiClip.modifiedAt = Date.now();
        if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
        clip.__compositionTrace = Object.assign({}, traza, { generator: 'TemaEscrito(' + String(traza.generator || '?') + ')' }, historia ? { historiaDelClub: historia } : {});
        midiClip.__escritoContraElAcorde = true;   // FuerteEsAcorde.aplicarSolista solo lo comprueba
        contadores.exposiciones += 1;
        if (historia) contadores[historia === 'presenta' ? 'clubPresenta' : 'clubEntrega'] += 1;
        if (historia) midiClip.__temaDelClub = historia;   // el pliegue no le aplica el registro de sección (centroDelTema)
        else if (temaDeOrbita) midiClip.__temaDelClub = 'orbita';   // la misma marca: tema con octava propia, un solo dueño
        else if (temaDelPico) midiClip.__temaDelClub = 'pico';
        return;
      }
    }
    // La frase del banco o la cita sellada que no pudieron cantar el tema se quedan como estaban (sin motivo capturado).
    if (temaSobreElBanco || midiClip.__songThemeProtegido) return;

    const cancion = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
    const clave = cancion + '|' + pista;
    let motivo = motivoPorCancion.get(clave);
    if (!motivo) {
      const exigeQueCamine = Boolean(window.OrchestralMelodyGenerator?.cantaPorGrados?.(genero)) || esLineaQueCamina(genero, pista);
      motivo = capturarMotivo(midiClip.notes, raices, spb, exigeQueCamine, escala());
      if (!motivo) { contadores.saltados += 1; return; }
      if (motivoPorCancion.size > 40) motivoPorCancion.clear();
      motivoPorCancion.set(clave, motivo);
      contadores.capturas += 1;
      // El clip que da el motivo se deja como está: es la primera exposición.
      return;
    }

    const esc = escala();
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const inicioMusical = compasMusical(clip);
    const nuevas = [];
    let tocado = false;
    const caminaPorLaEscala = esLineaQueCamina(genero, pista);
    // Lo que sonaba justo antes de cada compás: lo último ya colocado aquí o, en el primero, el final del clip anterior.
    const alturaDeEntrada = () => {
      if (!caminaPorLaEscala) return null;
      if (nuevas.length) return Math.round(Number(nuevas.reduce((tardia, n) => (Number(n.startStep) >= Number(tardia.startStep) ? n : tardia), nuevas[0]).pitch));
      return alturaConQueLlegaLaPista(clip.trackId, clip.startBar);
    };
    for (let bar = 0; bar < compases; bar += 1) {
      const raiz = Number(raices[Math.min(bar, raices.length - 1)]);
      const delCompas = midiClip.notes.filter((n) => Math.floor((Number(n.startStep) || 0) / spb) === bar);
      if (!Number.isFinite(raiz)) { nuevas.push(...delCompas); continue; }
      const posicion = ((inicioMusical + bar) % 4 + 4) % 4;          // 0 A · 1 A' · 2 B · 3 reposo
      const cierraPeriodo = posicionEnElPeriodo(inicioMusical + bar) === 7;
      if (posicion === 0) {
        nuevas.push(...exponerMotivo(motivo, bar, raiz, esc, false, spb, alturaDeEntrada())); contadores.exposiciones += 1; tocado = true;
      } else if (posicion === 1) {
        nuevas.push(...exponerMotivo(motivo, bar, raiz, esc, window.PERIODO_VARIACION !== false, spb, alturaDeEntrada())); contadores.variaciones += 1; tocado = true;
      } else if (posicion === 3 && window.PERIODO_REPOSO !== false) {
        nuevas.push(...enLaOctavaDeLaEntrada(reposar(delCompas, bar, raiz, esc, cierraPeriodo, spb), alturaDeEntrada()));
        if (cierraPeriodo) contadores.cadencias += 1; else contadores.reposos += 1;
        tocado = true;
      } else {
        nuevas.push(...enLaOctavaDeLaEntrada(delCompas, alturaDeEntrada()));   // B: el contraste del generador, tal como venga
      }
    }
    if (!tocado || nuevas.length < 2) return;
    midiClip.notes = nuevas.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    // EL PERÍODO SE ESCRIBE CONTRA EL ACORDE (2026-11-05, F4): el motivo expuesto, su variación, el reposo y el B «tal como
    // venga» del generador salían en la escala, y FuerteEsAcorde.aplicarSolista los corregía después (pop 73, soul 68,
    // newage 133, lofi 66, disco 108 notas por canción). La misma regla del solista, consultada aquí compás a compás con
    // el acorde siguiente delante (FraseRealYTema.posarLaFraseEnElAcorde, la de la frase del banco): la pasada comprueba.
    window.FraseRealYTema?.posarLaFraseEnElAcorde?.(midiClip, pista, raices);
    // …Y SI LA VOZ RESPONDE, CONTESTA CON LA COLA DE SU FRASE (2026-11-06, F3 extendida): el escritor ya la dejaba dentro
    // del tope de su papel (3 golpes por compás), pero el período la reescribe entera y el director de frase volvía a
    // ralearla nota a nota (funk lead 199, drum and bass instrument 144, árabe lead 130, orchestral 113 por canción).
    window.AcabadoSaneoYRegistro?.responderConLaColaDeLaFrase?.(clip, midiClip);
    window.applyWindPhrasingToClipNotes?.trasElPeriodo?.(clip, midiClip, spb, pista);   // el que sopla en raga sigue respirando (wind-phrasing.js)
    midiClip.modifiedAt = Date.now();
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    clip.__compositionTrace = Object.assign({}, traza, { generator: 'PeriodoDelSolista(' + String(traza.generator || '?') + ')' });
  }

  // ══ EL ACOMPAÑAMIENTO TAMBIÉN RESPIRA (misma noche) ═══════════════════════════════════
  // El bajo y el arpegiador repiten (rep 0,4) pero no descansan nunca. Criterio de productor:
  //  · En club 4×4 el bajo ES el motor y no para (tech house, techno de Detroit): ahí no se toca.
  //    En banda, pop, urbano lento y acústicos, el bajista deja libre el último tiempo del
  //    período de 8 y aterriza en la raíz: la coma del turnaround (country y soul).
  //  · El arpegiador calla la segunda mitad del cuarto compás y sostiene la última nota,
  //    salvo en los hipnóticos (techno, minimal, trance, psy, goa, acid, la familia dura),
  //    donde la continuidad del arp es el idioma.
  const GENEROS_HIPNOTICOS = /^(techno|hardtechno|minimal|gabber|hardcore|industrial|acid|trance|psytrance|goa|dark|deephouse|techhouse|house|edm|drumandbass|jungle|dubstep|breakbeat|ingravidez|orbita|palimpsesto|ambient)$/;
  const contadoresAcomp = { arpRespira: 0, bajoCadencia: 0 };

  // EL ACOMPAÑAMIENTO ARMÓNICO MUTA CADA 8 (2026-09-09, fusión: keys 0,88 y chords 0,94 de repetición
  // = se plantan toda la canción). En club/edm/fusión, chords/keys/synth_stab respiran en el compás 4
  // (segunda mitad callada) y en el 8 cambian de inversión (la nota grave sube una octava) además de
  // respirar: el mismo acorde, otra cara. Hipnóticos excluidos (su bucle es el idioma). Knob:
  // PERIODO_ACOMPANAMIENTO=false apaga todo el bloque.
  //   HIPHOP FUERA (2026-11-05, auditoría): su acompañamiento es el BoomBapLoop, el «sample» que se repite
  // exacto — callar medio compás 4 e invertir el acorde en el 8 lo convertía en acompañamiento que respira, y el
  // loop dejaba de ser loop. Como el arp del techno, su repetición es el idioma.
  const GENEROS_ACORDES_QUE_MUTAN = /^(house|deephouse|techhouse|trance|psytrance|goa|edm|synthwave|drumandbass|dubstep|breakbeat|fusion|trap|reggaeton|drill|pop|rnb|afrobeats)$/;

  function aplicarAcompanamiento(clip) {
    if ((window.PERIODO_DEL_SOLISTA === false) || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    const esArp = pista === 'arp';
    const esBajo = /^bass$/.test(pista);   // solo el bajo principal; bass_synth/sub/808 son de club
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const esAcorde = /^(chords|keys|synth_stab)$/.test(pista) && GENEROS_ACORDES_QUE_MUTAN.test(genero);
    if (!esArp && !esBajo && !esAcorde) return;
    if (GENEROS_DE_IMPROVISACION.test(genero)) return;
    if (!esAcorde && GENEROS_HIPNOTICOS.test(genero)) return;
    if (esBajo && typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genero)) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    if (midiClip.__songThemeProtegido) return;
    const traza = clip.__compositionTrace || {};
    if (/solo/i.test(String(traza.section || ''))) return;
    if (/PeriodoDelSolista/.test(String(traza.generator || ''))) return;
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return;
    const spb = window.STEPS || 16;
    const esc = escala();
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const inicioMusical = compasMusical(clip);
    const nuevas = [];
    let tocado = false;
    for (let bar = 0; bar < compases; bar += 1) {
      const delCompas = midiClip.notes.filter((n) => Math.floor((Number(n.startStep) || 0) / spb) === bar)
        .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      const raiz = Number(raices[Math.min(bar, raices.length - 1)]);
      const posicion = ((inicioMusical + bar) % 4 + 4) % 4;
      const cierraPeriodo = posicionEnElPeriodo(inicioMusical + bar) === 7;
      if (!Number.isFinite(raiz) || !delCompas.length) { nuevas.push(...delCompas); continue; }
      if (esArp && posicion === 3) {
        nuevas.push(...reposar(delCompas, bar, raiz, esc, cierraPeriodo, spb));
        contadoresAcomp.arpRespira += 1; tocado = true;
      } else if (esAcorde && cierraPeriodo) {
        // Compás 8: otra inversión (la nota más grave de cada golpe sube una octava) y respiración.
        // CÓDIGO MUERTO HASTA EL 2026-09-11 (barrido de fichas): la condición era `posicion === 7`, pero
        // `posicion` va de 0 a 3 y además el compás 8 caía antes en la rama del compás 4. La inversión no
        // había sonado nunca. Y tal cual estaba escrita, subir la grave una octava sobre un acorde con 7ª mayor
        // la dejaba a un SEMITONO de la séptima (Si♭+La+Si♭): si la nota subida muerde a otra voz del golpe,
        // se queda donde estaba.
        const mitad = spb / 2;
        const porGolpe = new Map();
        for (const n of delCompas) { const k = Number(n.startStep) || 0; if (!porGolpe.has(k)) porGolpe.set(k, []); porGolpe.get(k).push(n); }
        for (const [k, golpe] of porGolpe) {
          if ((k % spb) >= mitad) continue;
          const alturas = golpe.map((n) => Math.round(Number(n.pitch))).filter(Number.isFinite);
          const grave = Math.min(...alturas);
          const subidaMuerde = alturas.some((otra) => otra !== grave && Math.abs(otra - (grave + 12)) === 1);
          for (const n of golpe) {
            const p = Math.round(Number(n.pitch));
            const nuevaAltura = (p === grave && alturas.length > 1 && p + 12 <= 96 && !subidaMuerde) ? p + 12 : p;
            nuevas.push(nota(nuevaAltura, Number(n.startStep) || 0, Math.max(1, Number(n.durationSteps) || 1), Math.round(Number(n.velocity) || 90)));
          }
        }
        contadoresAcomp.acordeInvierte = (contadoresAcomp.acordeInvierte || 0) + 1; tocado = true;
      } else if (esAcorde && posicion === 3) {
        // Compás 4: el acorde respira (segunda mitad callada, la última nota alargada).
        const mitad = spb / 2;
        const vivas = delCompas.filter((n) => ((Number(n.startStep) || 0) % spb) < mitad);
        nuevas.push(...(vivas.length ? vivas : delCompas));
        contadoresAcomp.acordeRespira = (contadoresAcomp.acordeRespira || 0) + 1; tocado = vivas.length > 0 || tocado;
      } else if (esBajo && cierraPeriodo && !delCompas.some((n) => n.__delRemate)) {   // 12-25: con remate propio (conRemateDeFrase) la cadencia ya está escrita; esta le borraba el último tiempo
        // Último tiempo libre; la última nota que queda se alarga hasta él y va a la raíz.
        const limite = spb * 3 / 4;
        const vivas = delCompas.filter((n) => ((Number(n.startStep) || 0) % spb) < limite);
        // La que acaba última aterriza en la raíz y llena hasta el límite; las demás se recortan ahí (ver alargarLaQueAcabaUltima).
        nuevas.push(...(vivas.length ? alargarLaQueAcabaUltima(vivas, bar, raiz, esc, true, limite, spb) : delCompas));
        contadoresAcomp.bajoCadencia += 1; tocado = true;
      } else {
        nuevas.push(...delCompas);
      }
    }
    if (!tocado || nuevas.length < 2) return;
    midiClip.notes = nuevas.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    midiClip.modifiedAt = Date.now();
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    clip.__compositionTrace = Object.assign({}, traza, { generator: 'PeriodoDelSolista(' + String(traza.generator || '?') + ')' });
  }

  function stats() {
    return Object.assign({ activo: window.PERIODO_DEL_SOLISTA !== false, motivosVivos: motivoPorCancion.size }, contadores, contadoresAcomp);
  }

  // `posicionEnElPeriodo`: gancho-rearmonizado.js necesita saber qué compás del período (A, A', B…) suena en cada compás.
  window.PeriodoDelSolista = { aplicar, aplicarAcompanamiento, alturaConQueLlegaLaPista, stats, posicionEnElPeriodo };
})();
