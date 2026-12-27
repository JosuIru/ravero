/**
 * PERCUSIÓN Y TEXTURA DE GÉNERO · timbales, perc industrial, campana y boom bap
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, misma tanda que el bajo.
 * Cuerpo idéntico línea por línea, probado con `clip-midi-fingerprint`.
 *
 * POR QUÉ JUNTAS: son las cuatro voces que dan CARÁCTER por percusión en vez de por
 * melodía, cada una con su escritor propio porque heredar la línea genérica las haría
 * tocar una tonada — que es justo lo que no son. El timbal orquestal afinado a tónica y
 * dominante, la percusión metálica del industrial, la campana fúnebre del dark y el loop
 * de boom bap del hiphop.
 *
 * LOS AYUDANTES llegan por `window.UtilesDeClipMidi`.
 */
(function() {
  'use strict';

  // VIDA DE LA NOTA, SEMBRADA (2026-11-03, PLAN-DIEZ F5.2): la mano en la velocidad y el golpe que se suelta salen
  // de (pista, compás de la canción, paso), no del orden de las llamadas: la misma nota tiene la misma vida aunque
  // otra pista se escriba antes. Knob: AZAR_SEMBRADO = false → Math.random.
  const vidaDeLaNota = (...partes) => (window.Semillas ? window.Semillas.tiradaPorClave('percusion-de-genero', ...partes) : Math.random());

  /**
   * TIMBALES ORQUESTALES (2026-08-26) — orchestral tocaba el kit de rock del blueprint
   * base (centroide medido en 94 Hz: un bombo apagado). Un timbal NO toca melodía: va
   * AFINADO a dos notas —tónica y dominante— y su oficio es marcar el apoyo estructural,
   * reforzar la cadencia y crecer con redoble hacia el tutti. Por eso tiene escritor
   * propio en vez de heredar la línea melódica genérica, que le haría tocar una tonada.
   *
   * REGISTRO: el banco declara midi 36-59, pero de 48 a 59 es UNA sola muestra estirada
   * sobre una octava entera (`Timpani-High.wav`) — justo la patología de "suena estirado".
   * Nos quedamos en 36-47, donde hay cuatro muestras a tres semitonos cada una, que además
   * es el registro real del instrumento.
   */
  function generarTimbalesOrquestales(midiClip, contexto) {
    const { clip, trackId, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);

    const TIMBAL_GRAVE_MIN = 36;
    const TIMBAL_AGUDO_MAX = 47;
    const plegarAlRegistro = (midi) => {
      let nota = Math.round(midi);
      while (nota > TIMBAL_AGUDO_MAX) nota -= 12;
      while (nota < TIMBAL_GRAVE_MIN) nota += 12;
      return nota;
    };

    // Los dos parches: tónica y su dominante. Si la dominante por arriba se sale del
    // registro, se coge la de abajo (cuarta descendente) — que es como se afinan de verdad.
    const tonica = plegarAlRegistro(Number(state.autoComposerPhraseRoot) || 48);
    const dominanteArriba = tonica + 7;
    const dominante = dominanteArriba <= TIMBAL_AGUDO_MAX ? dominanteArriba : plegarAlRegistro(tonica - 5);

    const mkTimbal = (pitch, paso, duracion, velocidad) => (typeof createMidiNote === 'function'
      ? createMidiNote(pitch, paso, duracion, velocidad)
      : { pitch, startStep: paso, durationSteps: duracion, velocity: velocidad, selected: false });

    // Knob de oído: subir/bajar el peso del timbal sin tocar el código ni el fader.
    const escalaDeVelocidad = Math.max(0.2, Math.min(1.6, Number(window.ORCHESTRAL_TIMPANI_VEL) || 1));
    const vel = (base) => Math.max(1, Math.min(127, Math.round(base * escalaDeVelocidad)));

    const notasDeTimbal = [];
    for (let compas = 0; compas < genBars; compas += 1) {
      const inicioDelCompas = compas * SPB;
      const esUltimoCompas = compas === genBars - 1;
      // Frase de 4: el 1º lleva el apoyo fuerte, el 3º uno medio. Es el peso que da
      // un timbal en un tutti — no un pulso continuo, que sonaría a bombo de marcha.
      const posicionEnLaFrase = (compas + seed) % 4;

      notasDeTimbal.push(mkTimbal(tonica, inicioDelCompas, 4, vel(posicionEnLaFrase === 0 ? 104 : 84)));
      if (posicionEnLaFrase === 2) {
        notasDeTimbal.push(mkTimbal(dominante, inicioDelCompas + 8, 4, vel(78)));
      }

      // REDOBLE de cierre: el gesto que hace que el tutti llegue a algo. Semicorcheas en
      // crescendo sobre la dominante durante el último medio compás, resolviendo en la
      // tónica del compás siguiente (o del siguiente clip, que empieza en tónica).
      if (esUltimoCompas && genBars >= 2) {
        for (let paso = 8; paso < 16; paso += 1) {
          const avance = (paso - 8) / 7;
          notasDeTimbal.push(mkTimbal(dominante, inicioDelCompas + paso, 1, vel(46 + avance * 52)));
        }
      }
    }

    midiClip.notes = notasDeTimbal;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "TimbalesOrquestales", role: "perc" });
    return true;
  }

  // LA CHAPA DE CADA CANCIÓN (2026-10-31, «más variedad de graves, baterías, cencerros… ¿o es mi paranoia?»). No lo
  // era: el banco creció de 4 a 14 golpes repartidos entre las notas 24 y 96, pero la capa y la pista perc seguían
  // pidiendo 33-45, y solo sonaban cuatro; nueve no se oían nunca. Cada canción saca ahora su propio juego del banco.
  // Sirve la nota más baja de cada zona, la que suena a su altura grabada.
  // Las de 102-109 y los tics de 110-115 (31-10) salen de los golpes en crudo que nadie había usado, igualados en nivel.
  const MARTILLOS = [34, 44, 55];   // ihit-1, ihit-3, ihit-5: el martillo que gusta (11-04, ver sinChapaConCola)
  const TICS = [110, 111, 112, 113, 114, 115];                // cortos y agudos: el tic de máquina sobre el charles
  const CHAPAS_RESONANTES = [60, 66, 71, 76, 81, 86, 92];     // ~0,4-1 s: con cola, solo en golpes flojos
  const GONG = 33;
  const CENCERRO = 97;
  const CANCIONES_CON_CENCERRO = 2;   // una de cada dos (11-01, «estaba muy guapo»): es un color, y dejaría de serlo en todas
  let juegoGuardado = null;

  function barajaDeLaCancion(lista, semilla) {
    const baraja = lista.slice();
    let giro = semilla;
    for (let hueco = baraja.length - 1; hueco > 0; hueco -= 1) {
      giro = (giro * 31 + 17) % 1000003;
      const otro = giro % (hueco + 1);
      [baraja[hueco], baraja[otro]] = [baraja[otro], baraja[hueco]];
    }
    return baraja;
  }

  /** Las chapas de esta canción: la misma en todo el tema (identidad) y otra en el siguiente, según cara y canción. */
  function juegoDeChapa() {
    const estado = (typeof state !== 'undefined' && state) ? state : {};
    const cara = String((estado.autoComposerSongRecipe || {}).name || '');
    const clave = `${estado.autoComposerGenre}:${cara}:${Number(estado.autoComposerSongCounter) || 0}`;
    if (juegoGuardado && juegoGuardado.clave === clave) return juegoGuardado;
    let semilla = 7;
    for (const letra of clave) semilla = (semilla * 33 + letra.charCodeAt(0)) % 1000003;
    // LOS GOLPES FUERTES SON LOS QUE GUSTAN (11-04, el usuario: «hasta ayer sonaban siempre en industrial, y entre lo del gong y
    // lo de añadir más variedad nos los cargamos»). Desde el 11-01 cada canción sorteaba sus dos fuertes entre trece chapas, y
    // la mitad de las veces salían las de 102-109, que con el tope del banco en 60 sonaban como ihit-6. Los fuertes y la capa
    // son ahora ihit-1, ihit-3 e ihit-5 (las que eligió oyendo el banco): la canción solo baraja su orden. La variedad sigue en
    // los tics, el color y el cencerro.
    const secas = barajaDeLaCancion(MARTILLOS, semilla);
    const resonantes = barajaDeLaCancion(CHAPAS_RESONANTES, semilla + 1);
    const conCencerro = semilla % CANCIONES_CON_CENCERRO === 0;
    juegoGuardado = {
      clave,
      fuertes: secas.slice(0, 2),
      ghosts: [resonantes[0], conCencerro ? CENCERRO : resonantes[1]],
      // Sin GONG ni chapa con cola (11-01, el usuario: «suena un montón, incluso en industrial, es abusivo»).
      capa: secas.slice(0, 3),
      gong: GONG,   // un solo golpe al entrar en el pico: industrial-metal.js
      color: conCencerro ? CENCERRO : null,
      tics: barajaDeLaCancion(TICS, semilla + 2).slice(0, 2),
    };
    return juegoGuardado;
  }

  // LA PERC DE CHAPA NO NACE EN EL 60 (2026-11-01, quienSono: «el gong no para», también en techno). Sin escritor propio, el
  // relleno desde patrón usaba la nota base de `perc`, el 60 por defecto: en metal-perc es ihit-6, una chapa con cola, en cada
  // paso. Nace en la chapa seca de la canción y no sigue el acorde: es percusión, no armonía.
  function notaDeRelleno(trackId) {
    const esChapa = String(trackId || '').toLowerCase() === 'perc' && String(window.state?.channels?.perc?.instrument || '') === 'metal-perc';
    return esChapa ? juegoDeChapa().fuertes[0] : null;
  }
  // LA ÚLTIMA PUERTA (11-01, quienSono: ihit-6 cada 0,3-0,5 s tras arreglar los rellenos). Hay un camino de respaldo que dispara
  // desde el patrón con nota 60 y su `instrumentId` no siempre dice metal-perc: el banco real solo se sabe en el sampler. Con él en
  // la mano, ninguna chapa con cola de 60-92 sale como golpe de la pista. Las secas, los tics y el cencerro, sí.
  // …PERO EN LA MEZCLA ESE GOLPE ES EL MARTILLAZO (11-02, «al mezclar industrial no se oyen ni martillazos ni cencerros»). Con
  // industrial de segundo género la pista no tiene escritor y suena por ese mismo respaldo: lo que en industrial puro era un gong
  // sin descanso, encima de otro género es el martillo. Se queda, y uno de cada tres golpes es el cencerro.
  const GENEROS_DE_CHAPA = /^(industrial|hardtechno|gabber)$/;
  let golpesEnLaMezcla = 0;
  // …Y DA IGUAL DE QUÉ LADO ESTÉ (11-04, el usuario: «ayer al mezclar cualquier cosa con industrial siempre se oían sus chapas,
  // martillazos y campanadas, y se han perdido»). Su propia consola (quienSono) lo enseñaba: en la mezcla la pista perc solo
  // tocaba las chapas secas de la canción (ihit-1 en 34, ihit-4 en 50), ni martillo ni cencerro. Con industrial de BASE
  // —el relevo al pasar del 50 % lo pone delante— la pista la escribe su generador con las secas, y la regla de arriba solo
  // miraba al segundo género. Ahora, con industrial en la mezcla por cualquiera de los dos lados, el golpe fuerte de la canción
  // es el martillazo (la chapa de 60) y uno de cada tres el cencerro. Industrial solo sigue como estaba: sin gong que no para.
  // EL MARTILLO QUE GUSTA (11-04, el usuario oyó el banco golpe a golpe): «el que me gustaba era el 2, el 4 y el 6» =
  // ihit-1, ihit-3 e ihit-5, tres chapas secas; y «el primero me molesta, y se repite en el 8, 9, 10, 11 y 12» = el gong
  // y las chapas con cola de 66-86 (ihit-7 a ihit-11). El martillo se turna entre las tres que gustan; ninguna con cola.
  const martilloDe = (indice) => MARTILLOS[((Math.round(Number(indice) || 0) % MARTILLOS.length) + MARTILLOS.length) % MARTILLOS.length];
  function mezclaConChapa() {
    const estado = window.state || {};
    if (!(Number(estado.autoComposerGenreBlend) > 0)) return false;
    const alma = String(estado.autoComposerSecondaryGenre || '').toLowerCase();
    // EL PORCENTAJE SE RESPETA (2026-11-13, el usuario: «¿puede haber géneros que no tengan trabajado esto de la mezcla?»).
    // Con industrial de ALMA el martillazo y el cencerro entraban con cualquier mezcla > 0 —al 3 % como al 45 %—. Como el
    // resto de capas del alma (capas-del-alma, el dron árabe), esperan al nivel «color» del reparto (15 % de alma, 7,5 % del
    // deslizador). Con el duro de BASE la chapa es suya y suena siempre.
    const reparto = window.RepartoDePapeles && typeof window.RepartoDePapeles.actual === 'function' ? window.RepartoDePapeles.actual() : null;
    if (GENEROS_DE_CHAPA.test(alma) && reparto && reparto.activo && reparto.alma === alma && !window.RepartoDePapeles.almaLlegaA('color')) return false;
    if (GENEROS_DE_CHAPA.test(alma)) return true;
    return Boolean(alma && alma !== 'none') && GENEROS_DE_CHAPA.test(String(estado.autoComposerGenre || '').toLowerCase());
  }
  function sinChapaConCola(midi, trackId, banco, martilloEscrito) {
    if (banco !== 'metal-perc' || String(trackId || '').toLowerCase() !== 'perc') return midi;
    const conCola = Number(midi) >= 60 && Number(midi) <= 92;
    if (!mezclaConChapa()) return conCola ? juegoDeChapa().fuertes[0] : midi;
    const esGolpeFuerte = juegoDeChapa().fuertes.includes(Number(midi));
    if (martilloEscrito && MARTILLOS.includes(Number(midi))) return midi;
    if (!conCola && !esGolpeFuerte) return midi;   // tics, ghosts y el resto de colores se quedan como los escribió la pista
    golpesEnLaMezcla += 1;
    if (golpesEnLaMezcla % 3 === 0) return CENCERRO;
    return martilloDe(golpesEnLaMezcla);   // ni la de 60 ni las de cola (11-04): las tres secas que gustan
  }
  // EL MARTILLO SE OYE (11-04, el usuario: «sube el martillo un poco más en la mezcla»): en la mezcla con los duros, el
  // martillazo de la pista perc va +3,5 dB sobre su velocidad escrita. Knob MARTILLO_EN_MEZCLA_REALCE (1,5).
  function realceDelMartillo(midi, trackId, banco) {
    if (banco !== 'metal-perc' || String(trackId || '').toLowerCase() !== 'perc' || !MARTILLOS.includes(Number(midi)) || !mezclaConChapa()) return 1;
    const realce = Number(window.MARTILLO_EN_MEZCLA_REALCE);
    return Number.isFinite(realce) && realce > 0 ? realce : 1.5;
  }
  function rellenarConChapa(midiClip, { clip, pattern, trackId, traceComposition }) {
    const nota = notaDeRelleno(trackId);
    if (nota === null) return false;
    window.populateMidiClipFromPattern(midiClip, pattern, nota);
    window.RellenoDePatron?.rellenar(midiClip, clip, pattern, trackId);
    traceComposition({ generator: 'ChapaDeRelleno', role: 'perc' });
    return true;
  }

  function generarPercIndustrial(midiClip, contexto) {
    const { clip, trackId, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    // Las zonas del banco las elige la canción (juegoDeChapa).
    const { fuertes: GOLPES_FUERTES, color: GOLPE_DE_COLOR } = juegoDeChapa();
    const mkPerc = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    const percNotes = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const off = bar * SPB;
      // CUANTIZADO A LA REJILLA del kick 4×4 (feedback "cucharas desacompasadas"): la
      // firma anterior [0,5,10,13] + mutaciones a 3/6/8/15 caía OFF-GRID contra el kick.
      // Ahora golpes en negras [0,4,8,12] (anclados al beat) + un offbeat CONSISTENTE
      // por compás (semicorchea +2 sobre una negra fija según el seed), nunca a 3/5/6/15.
      const base = [0, 4, 8, 12];
      const offbeatBeat = [0, 4, 8, 12][(seed + bar) % 4];
      // INDUS-JUNGLE (11-01, quienSono: «el gong no para en ningún momento»): la fábrica en negras a 165 son 25 chapas en 7 s,
      // y sin el break que la tapaba queda desnuda. Sobre la pisada, dos golpes por compás entre el bombo y la caja.
      const sobreLaPisada = String((window.state?.autoComposerSongRecipe || {}).subgenre || '') === 'indusjungle';
      const steps = sobreLaPisada ? [4, 12] : base.slice();
      if (!sobreLaPisada) steps.push(offbeatBeat + 2); // offbeat regular (corchea), no síncopa caótica
      for (const s of steps) {
        const fuerte = s === 0 || s === 8;
        // El cencerro (11-01, «lo has quitado»): iba por el mismo camino que las chapas con cola y cayó con ellas.
        const tocaElColor = GOLPE_DE_COLOR && (seed + s) % 3 === 0;
        // EL MARTILLO VUELVE A INDUSTRIAL, EN EL 2 Y EL 4 (11-04, el usuario: «devuélvelo a industrial en el 2 y el 4»; «era de
        // las cosas que más carácter le daba»). Se fue el 11-01 con el «gong que no para»: el respaldo lo tocaba en CADA paso.
        // Aquí son dos golpes por compás, donde va la caja, y la nota lleva `martillo` para que la última puerta
        // (sinChapaConCola) la deje pasar. La pisada de indus-jungle no lo lleva (a 165 eran 25 chapas en 7 s).
        const esMartillo = !sobreLaPisada && (s === 4 || s === 12) && window.MARTILLO_EN_INDUSTRIAL !== false;
        const pitch = esMartillo ? martilloDe(bar * 2 + (s === 12 ? 1 : 0) + seed) : fuerte
          ? GOLPES_FUERTES[(seed + bar + s) % GOLPES_FUERTES.length]
          : (tocaElColor ? GOLPE_DE_COLOR : GOLPES_FUERTES[(bar + s) % GOLPES_FUERTES.length]);
        // Velocidad más baja (feedback "chillón"): 100-114 → 72-86 fuertes, ghosts más suaves.
        const vel = (fuerte || esMartillo ? 72 : 58) + Math.round(vidaDeLaNota('industrial-mano', (Number(clip && clip.startBar) || 0) + bar, s) * 14);
        const golpe = mkPerc(pitch, off + s, 1, vel);
        if (esMartillo) golpe.martillo = true;
        percNotes.push(golpe);
      }
      // Ghost metálico ocasional, también EN REJILLA (semicorchea de subdivisión par).
      if (!sobreLaPisada && vidaDeLaNota('industrial-ghost', (Number(clip && clip.startBar) || 0) + bar) < 0.35) {
        const ghostStep = [2, 6, 10, 14][(seed + bar) % 4];
        percNotes.push(mkPerc(GOLPES_FUERTES[bar % GOLPES_FUERTES.length], off + ghostStep, 1, 44 + Math.round(vidaDeLaNota('industrial-ghost-mano', (Number(clip && clip.startBar) || 0) + bar) * 12)));
      }
    }
    midiClip.notes = percNotes;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "IndustrialMetalPerc", role: "perc" });
    return true;
  }

  function generarCampanaFunebre(midiClip, contexto) {
    const { clip, trackId, trackLower, chordRootForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    // La campana vive GRAVE (D2-G3): por debajo del lead, por encima del sub.
    let raizCampana = chordRootForClip;
    while (raizCampana > 55) raizCampana -= 12;
    while (raizCampana < 38) raizCampana += 12;
    const mkCampana = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    const notasCampana = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const fase = (bar + (seed % 4)) % 4;
      if (fase === 2) continue; // el compás de silencio: la ausencia acecha
      const off = bar * SPB;
      notasCampana.push(mkCampana(raizCampana, off, 8, 66)); // el tañido (larga, decae sola)
      // La amenaza: tritono (+6) o segunda menor (+1) una octava arriba, tarde
      // en el compás (contesta al tañido cuando ya se apaga).
      const intervaloAmenaza = ((seed + bar) % 2) ? 6 : 1;
      if (fase !== 0) {
        notasCampana.push(mkCampana(raizCampana + 12 + intervaloAmenaza, off + 10, 4, 46));
      }
      // En la fase más cargada, la octava dobla el tañido a mitad de compás.
      if (fase === 3) notasCampana.push(mkCampana(raizCampana + 12, off + 6, 3, 40));
    }
    if (notasCampana.length >= 2) {
      midiClip.notes = notasCampana;
      midiClip.length = genBars * SPB;
      if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "DarkBell", role: trackLower });
      return true;
    }
    return false;
  }

  function generarLoopBoomBap(midiClip, contexto) {
    // EL FLIP DE 2 ACORDES (2026-08-05, lo cazó el guardián colchon-consume-progresion):
    // el loop repetía la MISMA armonía siempre mientras el bajo sí seguía la progresión
    // publicada (hiphop [3,0] — su media de bajo-contra-acordes). El boom-bap clásico
    // también alterna 2 acordes en el flip: la FIGURA sigue repitiéndose exacta (eso es
    // el sample), pero el acorde del bloque de 2 compases sigue a la canción.
    const { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    const plegarLoop = (n) => { let p = n; while (p > 62) p -= 12; while (p < 50) p += 12; return p; };
    const raizDeBloqueLoop = (bar) => plegarLoop(
      Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar]))
        ? Number(chordRootPerBarForClip[bar]) : (Number(chordRootForClip) || 50));
    const esMenorLoop = window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale);
    const acordeDesdeRaiz = (raiz) => {
      const dLoop = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, esMenorLoop ? 3 : 4, esMenorLoop ? 10 : 11);
      return window.UtilesDeClipMidi.sinRocesDeSemitono([raiz, raiz + dLoop.tercera, raiz + (dLoop.quinta || 7), raiz + dLoop.septima]);
    };
    const seedLoop = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    // La figura de 2 compases (por seed): golpe largo en el 1 + réplica(s) sincopada(s).
    const FIGURAS = [
      [{ p: 0, d: 12, v: 60 }, { p: 26, d: 5, v: 48 }],
      [{ p: 0, d: 10, v: 62 }, { p: 12, d: 3, v: 46 }, { p: 26, d: 5, v: 50 }],
      [{ p: 0, d: 14, v: 58 }, { p: 22, d: 6, v: 47 }],
    ];
    const figura = FIGURAS[seedLoop % FIGURAS.length];
    const mkLoop = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    // EL LOOP TAMBIÉN ESQUIVA A LA MELODÍA (2026-08-11). Con las notas ya EN escala
    // (arreglos de la tercera y la blue note), el roce restante de hiphop era entre dos
    // notas LEGALES: los acordes sosteniendo la b3 (la#) 40 pasos contra la 2 (la) de la
    // melodía — vecinas a semitono en sol dórico. El mismo remedio que el pad
    // (PAD_ESQUIVA_MELODIA): la voz del acorde que roza con la melodía de su compás
    // entra MUY floja. El acorde conserva la raíz y la figura (el "sample" sigue siendo
    // el mismo); solo se agacha la voz que molesta. Comparte knob con el pad.
    const clasesMelodiaLoop = new Map();
    if (typeof window.getClipsForTrack === 'function') {
      try {
        for (const pistaMel of ['melody', 'lead']) {
          for (const cMel of (window.getClipsForTrack(pistaMel) || [])) {
            const mcMel = (cMel && cMel.midiClipId && typeof getMidiClip === 'function') ? getMidiClip(cMel.midiClipId) : null;
            if (!mcMel || !Array.isArray(mcMel.notes)) continue;
            // sello para el re-esquive del mantenimiento (mismo mecanismo que el pad)
            const verMel = Number(mcMel.modifiedAt) || 0;
            if (verMel > (Number(midiClip.__esquiveDeLeadVersion) || 0)) midiClip.__esquiveDeLeadVersion = verMel;
            const barBaseMel = Math.round(Number(cMel.startBar) || 0);
            for (const nMel of mcMel.notes) {
              if (!nMel || !Number.isFinite(nMel.pitch)) continue;
              const barMel = barBaseMel + Math.floor((Number(nMel.startStep) || 0) / SPB);
              if (!clasesMelodiaLoop.has(barMel)) clasesMelodiaLoop.set(barMel, new Set());
              clasesMelodiaLoop.get(barMel).add((((Math.round(nMel.pitch) % 12) + 12) % 12));
            }
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "sin melodía a la vista"); }
    }
    midiClip.__esquivaMelodia = true;
      if (!Number.isFinite(Number(midiClip.__esquiveDeLeadVersion))) midiClip.__esquiveDeLeadVersion = 0;
    const barBaseLoop = Math.round(Number(clip.startBar) || 0);
    const rozaConMelodiaLoop = (pitch, barRel) => {
      const clases = clasesMelodiaLoop.get(barBaseLoop + barRel);
      if (!clases || !clases.size) return false;
      const clase = (((Math.round(pitch) % 12) + 12) % 12);
      return clases.has((clase + 1) % 12) || clases.has((clase + 11) % 12);
    };
    const notasLoop = [];
    for (let bar = 0; bar < genBars; bar += 2) {
      const off = bar * SPB;
      // La 9ª en la mitad de los loops… pero pasando por el MISMO filtro de roces que el resto del acorde
      // (2026-09-11, barrido de fichas: hiphop con La+Si♭ en el mismo golpe del loop). Se añadía DESPUÉS de
      // sinRocesDeSemitono, y sobre un acorde menor la novena queda a un semitono de la tercera de la octava
      // de arriba.
      // CADA GOLPE EN EL ACORDE DE SU COMPÁS (2026-10-27, espía de raíces en «cloud»): el bloque entero
      // tomaba la raíz del compás par, y con una progresión que alterna cada compás (I-IV: C F C F) todos
      // los bloques empezaban en C → Cmaj7 los 96 compases mientras el bajo iba a F en los impares (la
      // raíz declarada del clip decía F y el loop tocaba C E G B). El flip sigue siendo la MISMA figura;
      // la réplica sincopada del segundo compás suena sobre el acorde de ese compás, como en el sample
      // de dos acordes.
      const acordeDelCompas = (barDelGolpe) => ((seedLoop % 2) === 0
        ? window.UtilesDeClipMidi.sinRocesDeSemitono([...acordeDesdeRaiz(raizDeBloqueLoop(barDelGolpe)), acordeDesdeRaiz(raizDeBloqueLoop(barDelGolpe))[0] + 14])
        : acordeDesdeRaiz(raizDeBloqueLoop(barDelGolpe)));
      for (const golpe of figura) {
        const barDelGolpe = Math.min(genBars - 1, bar + Math.floor(golpe.p / SPB));
        const acordeLoop = acordeDelCompas(barDelGolpe);
        for (let voz = 0; voz < acordeLoop.length; voz += 1) {
          // la raíz nunca se agacha (es el ancla); las voces superiores sí
          const seAgacha = voz > 0 && rozaConMelodiaLoop(acordeLoop[voz], barDelGolpe);
          // EL COLOR QUE MUERDE A LA VOZ SE QUITA, NO SE AGACHA (2026-11-24, censo: jazzy y boom-bap con roce tenido acordes+voz
          // en el 15 % de los compases — la novena del m9 a novena menor bajo la voz en la tercera: Re4 contra Mi♭5 en Do m9).
          // Agachada al 35 % seguía sonando debajo. Un pianista que acompaña quita la novena (o la séptima) cuando la melodía
          // se sienta a medio tono de ella; la tercera y la quinta, que dicen qué acorde es, siguen agachándose.
          if (seAgacha && voz >= 3) continue;
          const velVoz = seAgacha ? Math.max(18, Math.round((golpe.v + voz) * 0.35)) : (golpe.v + voz);
          const nota = mkLoop(acordeLoop[voz], off + golpe.p, golpe.d, velVoz);
          // la pereza del MPC: las réplicas (no el downbeat) entran ~15ms tarde
          if (golpe.p !== 0) nota.microShift = 0.012 + (seedLoop % 3) * 0.004;
          notasLoop.push(nota);
        }
      }
    }
    if (notasLoop.length >= 4) {
      midiClip.notes = notasLoop;
      midiClip.length = genBars * SPB;
      if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "BoomBapLoop", role: "chords" });
      return true;
    }
    return false;
  }

  // LA PERCUSIÓN DE LA CARA (2026-11-08, caras de Asia oriental de asiandub). Como la campana de dark, la pista `strings`
  // deja el colchón y toca lo que la cara declara en `percusion`:
  //   · 'campana-de-templo' (koto-dub, tubular-bells): un tañido en la tónica al abrir cada frase de 8 y la quinta, más
  //     floja, a mitad. Muy espaciada: el silencio entre golpes (el ma) es parte del gesto.
  //   · 'woodblock' (pagoda, xilófono corto y agudo): el bangu de la ópera china, un golpe por tiempo con el 1 acentuado
  //     y el redoble que acelera al cerrar la frase de 4.
  // (El gong no: el usuario descartó los metales con cola el 11-04.)
  function percusionDeLaCara(midiClip, contexto) {
    const { clip, trackLower, traceComposition } = contexto;
    const receta = (window.state || {}).autoComposerSongRecipe || {};
    if (trackLower !== 'strings' || !/^(campana-de-templo|woodblock)$/.test(String(receta.percusion || ''))) return false;
    const SPB = window.STEPS || 16;
    const genBars = Math.min(Math.max(1, Math.round(Number(clip.durationBars) || 1)), 8);
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    const tonica = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    const enLaFranja = (clase, suelo) => { let altura = ((Math.round(clase) % 12) + 12) % 12; while (altura < suelo) altura += 12; return altura; };
    const golpe = (altura, paso, duracion, velocidad) => (typeof createMidiNote === 'function'
      ? createMidiNote(altura, paso, duracion, velocidad) : { pitch: altura, startStep: paso, durationSteps: duracion, velocity: velocidad, selected: false });
    const notas = [];
    for (let bar = 0; bar < genBars; bar += 1) {
      const compas = compasInicial + bar;
      const off = bar * SPB;
      if (receta.percusion === 'campana-de-templo') {
        const campana = enLaFranja(tonica, 64);   // 64-75: margen sobre el Do4 de las campanas cuando la sección baja el atril
        if (compas % 8 === 0) notas.push(golpe(campana, off, SPB, 72));
        else if (compas % 8 === 4) notas.push(golpe(enLaFranja(tonica + 7, 64), off + SPB / 2, SPB / 2, 44));
      } else {
        const madera = enLaFranja(tonica, 84);
        for (let tiempo = 0; tiempo < 4; tiempo += 1) notas.push(golpe(madera, off + tiempo * (SPB / 4), 1, tiempo === 0 ? 68 : 42));
        if (compas % 4 === 3) [3, 2, 1].forEach((antesDelFinal, indice) => notas.push(golpe(madera, off + SPB - antesDelFinal, 1, 48 + indice * 8)));
      }
    }
    if (!notas.length) { midiClip.notes = []; midiClip.length = genBars * SPB; midiClip.modifiedAt = Date.now(); return true; }   // el silencio también es suyo
    midiClip.notes = notas;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: receta.percusion === 'woodblock' ? 'WoodblockDeLaCara' : 'CampanaDeTemplo', role: trackLower });
    return true;
  }

  window.PercusionDeGenero = {
    percusionDeLaCara,
    generarTimbalesOrquestales,
    generarPercIndustrial,
    juegoDeChapa,
    notaDeRelleno,
    sinChapaConCola,
    realceDelMartillo,
    rellenarConChapa,
    generarCampanaFunebre,
    generarLoopBoomBap,
  };
})();
