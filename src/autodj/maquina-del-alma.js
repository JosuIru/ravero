/**
 * LA MÁQUINA DEL ALMA — lo electrónico, audible, cuando una banda se mezcla con un club (2026-10-11)
 * ============================================================================
 * El usuario: «cuando mezclo bandas con electrónicos la mezcla se podía hacer mucho mejor… lo eléctrico
 * no se nota mucho cuando estás al 50 %». MEDIDO (Chrome headless, 48 compases, rock + techno y funk +
 * house al 50 %): TODAS las pistas las escribía la banda. Es diseño del reparto —con base cálida y alma de
 * máquina la voz se queda en la banda («una guitarra tocando líneas de techno es un disfraz»)— pero lo
 * que la máquina ponía a cambio era sub bajo el bajo, bombeo en el órgano y un bombo de worklet: tres
 * cosas que se notan en un analizador y apenas en el oído. Al 50 % no había NI UNA nota de sinte.
 *
 * En la fusión real (big beat psicodélico, nu-disco, el rock de club) la máquina se reconoce por su
 * SECUENCIA: el stab hipnótico del techno, el stab a contratiempo del house, el arpegio que rueda del
 * trance. Eso es lo que entra aquí, en una pista propia que la base gana mientras dura la mezcla:
 *
 *   · DÓNDE: pista `maquina` (el patrón de `segunda_voz` y `guitarra_metal`: la añade el envoltorio del
 *     blueprint, la declara el mapa, la siembra fuera del tope y este escritor decide qué suena).
 *   · QUÉ: el escritor de firma del alma (ElectronicaQuePulsa) sobre la raíz de cada compás —la misma
 *     armonía que toca la banda— con el sinte del alma (su synth_stab / arp / chords de la tabla).
 *   · CUÁNDO: desde 'escala' (≥ 30 % de alma). Calla en break y outro (respira como las capas de fusión).
 *   · BOMBEA con el bombo de la máquina (percusion-del-alma.js): es el gesto que hace club un acorde.
 *
 * Knob: window.MAQUINA_DEL_ALMA = false. Namespace único: window.MaquinaDelAlma.
 */
(function () {
  'use strict';

  const ID_DE_LA_PISTA = 'maquina';
  const SECCIONES_EN_SILENCIO = /^(break|outro)$/;
  // La sección en el vocabulario de las capas de fusión (intro/groove/build/break/peak/outro): la banda
  // llama a las suyas «verse», «chorus», «bridge»…
  function seccionNormalizada(seccion) {
    return (typeof window.normalizeSectionLayerPlanSection === 'function')
      ? String(window.normalizeSectionLayerPlanSection(seccion) || '') : String(seccion || '').toLowerCase();
  }

  function normalizar(genero) { return String(genero || '').toLowerCase().replace(/\s+/g, ''); }
  function esDeMaquina(genero) {
    return !!(window.EdmEngine && typeof window.EdmEngine.isEdmGenre === 'function' && window.EdmEngine.isEdmGenre(normalizar(genero)));
  }

  /** ¿Pone la máquina su secuencia sobre ESTA base? Base de banda (no de máquina), alma de máquina, ≥ 'escala'. */
  function activaSobre(generoDeLaBase) {
    if (window.MAQUINA_DEL_ALMA === false || !window.RepartoDePapeles) return false;
    const reparto = window.RepartoDePapeles.actual();
    if (!reparto.activo || reparto.base !== normalizar(generoDeLaBase)) return false;
    return esDeMaquina(reparto.alma) && !esDeMaquina(reparto.base) && window.RepartoDePapeles.almaLlegaA('escala');
  }

  // La firma de cada familia de máquina: quién escribe y en qué pista de SU tabla está el timbre.
  // gabber y hardcore (12-15): caían en el arpegio de reserva; su máquina es el golpe duro, como el resto de la nave.
  const STAB_HIPNOTICO = /^(techno|hardtechno|industrial|minimal|dark|ebm|gabber|hardcore)$/;
  const STAB_DE_HOUSE = /^(house|deephouse|techhouse|disco|nudisco|garage|ukgarage)$/;
  function firmaDe(alma) {
    const pulsa = window.ElectronicaQuePulsa || {};
    if (STAB_HIPNOTICO.test(alma)) return { escritor: pulsa.generarStabHipnotico, pistasDeTimbre: ['synth_stab', 'chords', 'instrument'] };
    if (STAB_DE_HOUSE.test(alma)) return { escritor: pulsa.generarStabHouse, pistasDeTimbre: ['synth_stab', 'chords', 'arp'] };
    // EL ACID SE RECONOCE POR SU 303 (2026-12-09, el usuario: «cuando mezclo disco con banda hay melodías que siempre
    // suenan igual… por ejemplo en el arp acid»). Caía con el resto en el arpegio de trance —el mismo dibujo que con
    // goa, edm, synthwave o dnb de alma—, solo que tocado con el timbre de la 303. Su firma es la línea que muta por
    // bloques con resbalones y acentos (la que escribe su pista arp sola), y es la que entra ahora.
    if (alma === 'acid' && typeof pulsa.generarLinea303 === 'function') return { escritor: pulsa.generarLinea303, pistasDeTimbre: ['arp', 'instrument', 'synth_stab'] };
    // DNB Y BREAKBEAT NO ARPEGIAN (2026-12-09): solos no tienen pista arp y no hay cara suya en la tabla de arpegios; caían al
    // de reserva, el mismo que cualquier otra alma. Lo que los hace reconocibles es su lead: el stab del banco de dnb y la
    // melodía electrónica con el perfil de breakbeat (no tiene banco).
    if (alma === 'drumandbass' || alma === 'dnb') return { escritor: escribirFraseDelBanco('drumandbass'), pistasDeTimbre: ['lead', 'synth_stab', 'instrument'] };
    if (alma === 'breakbeat') return { escritor: escribirConElModelo('breakbeat'), pistasDeTimbre: ['lead', 'instrument', 'synth_stab'] };
    // LAS ALMAS SIN FIRMA (2026-12-15, el usuario: «al mezclar dub con fusión ha saltado el pluck en máquina con melodía
    // genérica, que se escucha muchas veces al mezclar géneros de club con géneros de banda»). Once almas «de máquina»
    // (EdmEngine) no tenían fila aquí y caían en el arpegio de reserva —el mismo dibujo para todas— con el timbre de
    // reserva o el `arp` de su tabla (fusión: pluck). Cada una toca ahora lo suyo: las urbanas y dubstep, su banco de
    // frases; jungle, el de drum and bass (el suyo solo existe en raggajungle); asiandub, su modelo. Fusión no llega
    // aquí: toca la firma de la BASE de su cara (generoDeLaFirma).
    if (ALMAS_CON_BANCO.test(alma)) return { escritor: escribirFraseDelBanco(alma), pistasDeTimbre: ['lead', 'synth_stab', 'instrument'] };
    if (alma === 'jungle') return { escritor: escribirFraseDelBanco('drumandbass'), pistasDeTimbre: ['synth_stab', 'lead'] };
    if (alma === 'asiandub') return { escritor: escribirConElModelo('asiandub'), pistasDeTimbre: ['lead', 'instrument'] };
    // El resto (trance, goa, psy, edm, synthwave, breakbeat, dnb…): el arpegio que rueda, con el carácter de una cara del alma.
    return { escritor: pulsa.generarArpTrance, pistasDeTimbre: ['arp', 'synth_stab', 'instrument'], caras: CARAS_DEL_ARPEGIO[alma] || null };
  }
  const ALMAS_CON_BANCO = /^(trap|drill|hiphop|reggaeton|dubstep|fusion)$/;
  /** Con quién firma la máquina. Fusión no es una máquina: es un cruce, y cada cara declara su base (breakbeat, dark,
   *  synthwave, drum and bass, industrial…). Si la base de la cara de esta canción es de máquina, firma ella; si es de
   *  banda (funk, metal), queda el banco de frases de fusión. */
  function generoDeLaFirma(alma) {
    if (alma !== 'fusion') return alma;
    const base = normalizar((recetaDelAlmaParaLaCancion('fusion') || {}).base);
    return base && esDeMaquina(base) ? base : alma;
  }
  // CADA ALMA ARPEGIA COMO UNA DE SUS CARAS (2026-12-09, mismo informe: «con techno y metal también pasaba»). El arpegio lee
  // su carácter (paso, registro, huecos, espiral) de la cara que suena; sobre una banda la cara es la de la banda y todas las
  // almas caían al arpegio de reserva: el mismo para trance, goa, psy, synthwave y edm. Cada canción toma una cara del alma
  // por su número (determinista: la misma canción, el mismo arpegio). Nombres de ARP_POR_RECETA (electronica-que-pulsa.js);
  // breakbeat y dnb no tienen filas ahí y siguen con el de reserva.
  const CARAS_DEL_ARPEGIO = {
    trance: ['uplifting', 'anthem', 'progressive', 'campana', 'vocal', 'tech-trance', 'dream', 'hard-trance', 'balearic', 'hands-up'],
    goa: ['oldschool', 'melodic', 'forest', 'night'],
    psytrance: ['full-on', 'twilight', 'darkpsy', 'forest', 'night', 'morning'],
    synthwave: ['outrun', 'neon-noir', 'vhs-ballad', 'arcade-chase', 'retro-anthem', 'night-drive', 'darksynth', 'carpenter', 'italo-disco', 'pursuit-theme'],
    edm: ['big-room', 'future', 'festival', 'electro', 'melodico', 'bounce', 'rave', 'future-bass'],
  };
  function escribirFraseDelBanco(genero) {
    return (midiClip, contexto) => Boolean(window.FraseRealYTema && window.FraseRealYTema.generarFraseRealDeBanco(midiClip,
      { ...contexto, trackLower: ID_DE_LA_PISTA, genreForLead: genero, isLeadForModel: true, keyShiftForClip: 0, bandLeadSectionMode: null, siempreDelBanco: true }));
  }
  function escribirConElModelo(genero) {
    return (midiClip, contexto) => {
      const compositor = window.SymbolicComposer;
      if (!compositor || typeof compositor.generateMelodyForClip !== 'function') return false;
      const estado = window.state || {};
      const melodia = compositor.generateMelodyForClip(contexto.clip, {
        keyRootMidi: (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0),
        chordRootMidi: contexto.chordRootForClip, chordRootMidiPerBar: contexto.chordRootPerBarForClip,
        genre: genero, section: contexto.sectionForClip, scaleName: estado.autoComposerScale,
      });
      if (!melodia || !Array.isArray(melodia.notes) || !melodia.notes.length) return false;
      midiClip.notes = melodia.notes;
      if (typeof contexto.traceComposition === 'function') contexto.traceComposition({ generator: 'MaquinaConElModelo:' + genero, role: 'maquina' });
      return true;
    };
  }
  // LA CARA DEL INVITADO PARA LOS STABS (2026-12-09, medido sobre metal canción 1: house, deep y tech house de alma tocaban
  // las MISMAS notas; minimal y dark también, hard techno e industrial al 98 %). Los stabs leen de la receta activa —la de la
  // banda— su golpe, su patrón y la semilla de su variación. Cada canción toma una cara del alma por su número.
  function recetaDelAlmaParaLaCancion(alma) {
    const recetas = window.RecetasYPaletas;
    if (!recetas || !recetas.GENRE_RECIPE_FAMILY || !recetas.RECIPE_FAMILIES) return null;
    const familia = recetas.RECIPE_FAMILIES[recetas.GENRE_RECIPE_FAMILY[alma]];
    if (!Array.isArray(familia) || !familia.length) return null;
    const propias = familia.filter((receta) => receta && (!receta.genre || String(receta.genre).toLowerCase() === alma));
    const lista = propias.length ? propias : familia;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    return lista[(cancion * 5 + 2) % lista.length] || null;
  }
  function caraDeLaCancion(caras) {
    if (!Array.isArray(caras) || !caras.length) return null;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    return caras[(cancion * 7 + 3) % caras.length];
  }

  /** El sinte del alma para la pista `maquina`, o null si la máquina no toca aquí. */
  function instrumentoDe(generoDeLaBase) {
    if (!activaSobre(generoDeLaBase)) return null;
    const alma = generoDeLaFirma(normalizar(window.RepartoDePapeles.actual().alma));
    const tabla = (window.GENRE_TRACK_INSTRUMENTS || {})[alma] || {};
    for (const pista of firmaDe(alma).pistasDeTimbre) {
      if (typeof tabla[pista] === 'string' && tabla[pista] && tabla[pista] !== 'none') return tabla[pista];
    }
    return 'pluck';
  }

  // EL SINTE DEL ALMA, A LA ALTURA DE LA BANDA (2026-10-11). La ruta de síntesis suena 12-14 dB por debajo de la
  // de muestras (SYNTH_ROUTE_PARITY_DB en trigger-one-shot) y en los electrónicos lo compensan los parches de
  // MIX_CONVERGE_DB de CADA género. Pero esa corrección se busca con el género vivo —la banda—, así que el sinte
  // del alma llegaba sin ella. MEDIDO en vivo al 50 % con el fader a 0,78 (RMS de 15 s en fase groove, contra
  // keys −21 y bajo −19 dB): wt-stab-synthwave −31,5 · pluck −28,2 · fm-epiano −13,4 (el stab de house a cuatro
  // voces, denso). Objetivo: a la altura del órgano/teclas de la banda, ni enterrada ni encima. Con estas
  // compensaciones: pluck −21,1 y fm-epiano −22,9; el stab hipnótico baila ±2,5 dB entre canciones (su patrón
  // va del contratiempo escaso a las corcheas), así que se apunta un poco por arriba (+9 dio −23,3 y −28).
  const COMPENSACION_DB_POR_SINTE = { 'wt-stab-synthwave': 11, pluck: 6, 'fm-epiano': -8 };
  const COMPENSACION_DB_POR_DEFECTO = 6;
  /** dB que la pista `maquina` suma en la convergencia de mezcla (getMixConvergeMul). */
  function compensacionDb() {
    const sinte = instrumentoDe((window.state || {}).autoComposerGenre);
    if (!sinte) return 0;
    const porSinte = COMPENSACION_DB_POR_SINTE[sinte];
    return Number.isFinite(porSinte) ? porSinte : COMPENSACION_DB_POR_DEFECTO;
  }

  // CLUB CON CLUB (2026-12-27, revisión de las mezclas). Sobre una base de club el invitado de club solo cantaba: de las
  // almas de máquina, solo techno y hard techno tenían acompañamiento propio. Su firma —el stab, el arpegio, la 303— va a la
  // pista de armonía de la base por la vía del color (capas-del-alma.js): la SUSTITUYE, no suma otra capa a una mezcla que ya
  // va llena. Fuera quedan las almas cuya firma es una frase (drum and bass, trap…): serían dos melodías con la voz; y las
  // parejas que firman igual (trance + goa), donde el invitado no diría nada nuevo.
  const ALMAS_QUE_ACOMPANAN_AL_CLUB = /^(house|deephouse|techhouse|industrial|minimal|dark|gabber|hardcore|acid|trance|goa|psytrance|edm|synthwave)$/;
  function firmaSobreClub(base, alma) {
    if (window.MAQUINA_DEL_ALMA === false || !ALMAS_QUE_ACOMPANAN_AL_CLUB.test(alma) || !esDeMaquina(base)) return null;
    const firma = firmaDe(alma);
    return typeof firma.escritor === 'function' && firma.escritor !== firmaDe(base).escritor ? firma : null;
  }
  /** El escritor de color de esta pareja de club, con la firma de los demás escritores de color, o null. */
  function escritorSobreClub(base, alma) {
    const firma = firmaSobreClub(base, alma);
    if (!firma) return null;
    return (midiClip, contexto) => {
      const escrito = !!firma.escritor(midiClip, { ...contexto, caraDelArp: caraDeLaCancion(firma.caras),
        recetaDelAlma: recetaDelAlmaParaLaCancion(alma), generoDelAlma: alma });
      // El arpegio y la 303 son su insistencia: el tope de ataques del acompañamiento los dejaría en golpes sueltos.
      if (escrito) midiClip.__figuraQueNoSeRalea = true;
      return escrito;
    };
  }
  /** El sinte con el que suena ese color: el de la firma en la tabla del alma. */
  function instrumentoSobreClub(base, alma) {
    return timbreEnLaTabla(firmaSobreClub(base, alma), alma);
  }
  function timbreEnLaTabla(firma, alma) {
    const tabla = (window.GENRE_TRACK_INSTRUMENTS || {})[alma] || {};
    const pista = firma && firma.pistasDeTimbre.find((candidata) => typeof tabla[candidata] === 'string' && tabla[candidata] && tabla[candidata] !== 'none');
    return pista ? tabla[pista] : null;
  }
  /** El timbre de la firma de una máquina, sin mirar el reparto: para precargarlo con el invitado. El golpe de hardcore es un
   *  piano de MUESTRAS y nadie lo pedía: sobre house sus acordes caían al `pad` de la base, a 16 dB de la batería (2026-12-27). */
  function timbreDeLaFirma(alma) {
    const firmante = generoDeLaFirma(normalizar(alma));
    return esDeMaquina(firmante) ? timbreEnLaTabla(firmaDe(firmante), firmante) : null;
  }

  /** Envoltorio del blueprint: la base gana la pista mientras la máquina toca. */
  function conPista(pistas, generoDeLaBase) {
    if (!Array.isArray(pistas) || !activaSobre(generoDeLaBase)) return pistas;
    if (pistas.some((pista) => String((pista && pista.id) || '').toLowerCase() === ID_DE_LA_PISTA)) return pistas;
    return pistas.concat([{ id: ID_DE_LA_PISTA, name: 'Máquina (mezcla)', type: 'synth' }]);
  }

  function callar(midiClip, traceComposition, motivo) {
    midiClip.notes = [];
    if (typeof traceComposition === 'function') traceComposition({ generator: 'MaquinaDelAlmaCalla', role: 'silencio', motivo });
    return true;
  }

  /** Escribe el clip de la pista. true = atendido (con notas o en silencio). */
  function escribirClip(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition } = contexto || {};
    if (!midiClip || !clip) return false;
    const generoDeLaBase = normalizar((window.state || {}).autoComposerGenre);
    if (!activaSobre(generoDeLaBase)) return callar(midiClip, traceComposition, 'sin mezcla con máquina');
    if (SECCIONES_EN_SILENCIO.test(seccionNormalizada(sectionForClip))) return callar(midiClip, traceComposition, 'respira en ' + sectionForClip);
    if (!Number.isFinite(Number(chordRootForClip))) return callar(midiClip, traceComposition, 'sin raíz');
    const alma = generoDeLaFirma(normalizar(window.RepartoDePapeles.actual().alma));
    const { escritor, caras } = firmaDe(alma);
    if (typeof escritor !== 'function') return callar(midiClip, traceComposition, 'sin escritor');
    let escrito = false;
    try {
      escrito = !!escritor(midiClip, { clip, trackId: ID_DE_LA_PISTA, chordRootForClip, chordRootPerBarForClip, sectionForClip, traceComposition, caraDelArp: caraDeLaCancion(caras),
        recetaDelAlma: recetaDelAlmaParaLaCancion(alma), generoDelAlma: alma });
    } catch (error) { window.RedDeFallos?.avisar(error, 'máquina del alma: escritor de ' + alma); }
    if (!escrito) return callar(midiClip, traceComposition, 'el escritor no escribió');
    if (midiClip.__compositionTrace) midiClip.__compositionTrace.colorDelAlma = alma;
    return true;
  }

  // EL BOMBEO DE LA MÁQUINA: el bombo del alma (percusion-del-alma.js) hunde la pista `maquina` en cada
  // golpe. El bombeo de la fusión (schedule-note) sigue al bombo de la BASE, que en una banda no es 4x4.
  const PROFUNDIDAD_DEL_BOMBEO = 0.6;
  function bombear(time) {
    // El canal de una pista melódica vive en canalesMelodicosActivos (trigger-one-shot), no en window.channels.
    const canalesMelodicos = (typeof window.canalesMelodicosActivos === 'function') ? window.canalesMelodicosActivos() : {};
    const canal = canalesMelodicos[ID_DE_LA_PISTA] || (window.channels && window.channels[ID_DE_LA_PISTA]);
    if (!canal || !canal.sidechainGain || typeof window.pumpSidechain !== 'function') return;
    const bpm = Math.max(40, Number((window.state || {}).bpm) || 120);
    window.pumpSidechain(canal.sidechainGain, time, PROFUNDIDAD_DEL_BOMBEO, 60 / bpm / 4);
  }

  window.MaquinaDelAlma = { ID_DE_LA_PISTA, activaSobre, conPista, instrumentoDe, compensacionDb, escribirClip, bombear, escritorSobreClub, instrumentoSobreClub, timbreDeLaFirma };
})();
