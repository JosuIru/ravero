/**
 * CAPAS DEL ALMA — el color y la segunda voz del segundo género en la mezcla (2026-10-06)
 * ============================================================================
 * Con el reparto de papeles el alma ya canta (su voz, su timbre, su afinación, a su tiempo), pone su
 * mano (percusion-del-alma.js) y, si es modal, su bordón. Faltaban dos cosas que se oyen en cualquier
 * fusión real:
 *
 *   COLOR · el ACOMPAÑAMIENTO idiomático del alma en la armonía de la base: el comping de jazz sobre
 *           los stabs del techno, el montuno de la salsa en el rhodes del house, el skank del reggae
 *           en las teclas del rock. Cada familia ya tiene su escritor (comping-de-clip, guitarras-de-
 *           clip, flamenco-de-clip); aquí solo se decide QUIÉN lo escribe en QUÉ pista de la base:
 *           una sola pista de armonía (chords, si no keys, si no synth_stab, si no guitar_rhythm), con
 *           el timbre de la base. Entra desde 'escala'. Los modales de bordón ya tienen el suyo.
 *
 *   SEGUNDA VOZ · el ney del árabe, el segundo fiddle celta, el qanun: la voz que dobla y adorna al
 *           solista. La base no tiene pista donde cantara, así que el blueprint de la base GANA una
 *           pista `segunda_voz` mientras el alma canta (nivel 'voz' y la voz es del alma), que el
 *           enrutador trata como voz secundaria del alma (heterofonía / contrapunto) y el mapa de
 *           instrumentos viste con la 2ª voz del alma (ney → instrument → strings → keys de su tabla).
 *           Aparece con la siguiente siembra de la canción (los tracks nacen al sembrar).
 *
 * Knobs: window.COLOR_DEL_ALMA = false · window.SEGUNDA_VOZ_DEL_ALMA = false.
 */
(function () {
  'use strict';

  const ID_SEGUNDA_VOZ = 'segunda_voz';
  const PISTAS_DE_ARMONIA = ['chords', 'keys', 'synth_stab', 'guitar_rhythm'];

  function normalizar(genero) { return String(genero || '').toLowerCase().replace(/\s+/g, ''); }

  // El escritor de acompañamiento de cada familia. Se resuelve en el momento (los namespaces cargan
  // antes, pero así no hay orden de carga que respetar).
  function escritorDeColorDe(alma) {
    const comping = window.CompingDeClip || {};
    const guitarras = window.GuitarrasDeClip || {};
    const flamenco = window.FlamencoDeClip || {};
    const tabla = {
      jazz: comping.generarCompingJazz, bossanova: comping.generarBatidaBossa,
      salsa: comping.generarMontuno, latin: comping.generarMontuno,
      classical: comping.generarAcompClasico, orchestral: comping.generarAcompClasico, cinematic: comping.generarAcompClasico,
      gypsyswing: comping.generarCompingJazzGuitarra,
      reggae: guitarras.generarSkank, ska: guitarras.generarSkank,
      funk: guitarras.generarChankFunk, funkrock: guitarras.generarChankFunk,
      acustico: guitarras.generarFingerpickingAcustico, country: guitarras.generarFingerpickingAcustico,
      // `generarRasgueo`: así lo exporta FlamencoDeClip. Aquí ponía `generarRasgueoFlamenco` (el nombre
      // interno) y el color del flamenco no se escribió NUNCA desde el 10-06 (medido 10-08 en vivo,
      // techno + flamenco: chords solo con TechnoChordTail).
      flamenco: flamenco.generarRasgueo,
      // LOS QUE NO TENÍAN COLOR (2026-11-13, juez de mezclas: al 35 % celta, balcánica y techno no escribían nada en la
      // armonía de la base —solo su melodía, que en una base sin sitio desaparecía—). Sus escritores de acompañamiento ya
      // existían con la misma firma: el oom-pah del acordeón, el conjunto celta y el stab hipnótico.
      balkan: (window.BalkanDeClip || {}).generarAcordes, balkanbeats: (window.BalkanDeClip || {}).generarAcordes,
      // El conjunto celta rasguea solo si la pista es de guitarra, acordeón o bouzouki; en la pista de armonía de otra base
      // (chords, keys) escribía el bordón —que en la danza calla—: el color pide el RASGUEO (CeltaStrum).
      celtic: window.CeltaDeClip && typeof window.CeltaDeClip.generarConjunto === 'function'
        ? (midiClip, contexto) => window.CeltaDeClip.generarConjunto(midiClip, { ...contexto, trackLower: 'guitar_rhythm', assignedInstrument: String(contexto.assignedInstrument || '') })
        : null,
      techno: (window.ElectronicaQuePulsa || {}).generarStabHipnotico, hardtechno: (window.ElectronicaQuePulsa || {}).generarStabHipnotico,
      ...((window.ColorDeAlmasSueltas || {}).escritores || {}),   // afrobeats, medieval, nativo (12-10)
    };
    const escritor = tabla[alma];
    return (typeof escritor === 'function') ? escritor : null;
  }

  // El escritor del color para ESTA pareja: el de la tabla o, entre dos géneros de club, la firma del invitado (maquina-del-alma.js).
  function escritorDeColorSobre(base, alma) {
    return escritorDeColorDe(alma) || window.MaquinaDelAlma?.escritorSobreClub?.(base, alma) || null;
  }

  function pistasDe(genero) {
    try {
      const lista = (typeof window.getAutoDjComposerTrackBlueprints === 'function') ? window.getAutoDjComposerTrackBlueprints(genero) : [];
      return new Set((lista || []).map((pista) => String((pista && pista.id) || '').toLowerCase()));
    } catch (e) { return new Set(); }
  }

  // La ÚNICA pista de armonía de la base que lleva el color del alma.
  function pistaDeColorDe(generoDeLaBase) {
    const ids = pistasDe(generoDeLaBase);
    return PISTAS_DE_ARMONIA.find((id) => ids.has(id)) || null;
  }

  // El color entra con la escala del alma… y en la jam, también en la despedida del que se va (etapa «base»: la escala
  // ya es de la base nueva y el saliente solo conserva la capa, JamSession.papeles).
  function colorDelAlmaEnLaArmonia() {
    const reparto = window.RepartoDePapeles;
    if (reparto.almaLlegaA('escala')) return true;
    const jam = reparto.actual().jam;
    return !!(jam && jam.etapa === 'base' && jam.capa === jam.alma);
  }

  function escribirColorDelAlmaEnLaArmonia(midiClip, trackLower, contexto) {
    if (window.COLOR_DEL_ALMA === false || !window.RepartoDePapeles || !colorDelAlmaEnLaArmonia()) return false;
    const reparto = window.RepartoDePapeles.actual();
    const alma = window.RepartoDePapeles.generoDe('capa');
    if (!alma || alma !== reparto.alma || alma === reparto.base) return false;
    if (String(trackLower || '') !== pistaDeColorDe(reparto.base)) return false;
    const escritor = escritorDeColorSobre(reparto.base, alma);
    if (!escritor) return false;
    const escrito = !!escritor(midiClip, contexto);
    if (escrito && midiClip && midiClip.__compositionTrace) midiClip.__compositionTrace.colorDelAlma = alma;
    return escrito;
  }

  // EL RASGUEO SUENA A GUITARRA (2026-10-08, «apenas se oyen las guitarras» en techno + flamenco). El color
  // va con el timbre de la base, y para un comping de teclado eso funciona (el montuno en el rhodes del
  // house). Pero un rasgueo flamenco en el stab FM del techno no es un rasgueo: es un stab con otro ritmo, y
  // la guitarra del alma no se oye en ningún sitio. Las almas de esta lista llevan al color SU guitarra.
  // null = el timbre de la base, como siempre. Knob: window.COLOR_DEL_ALMA_CON_SU_GUITARRA = false.
  // TODOS LOS DEL MUNDO CON SU INSTRUMENTO (2026-12-10, el usuario: «¿y techno con bandas del mundo?»). Juez de mezclas
  // techno + 15 almas: el oom-pah, el rasgueo celta, el skank, el montuno, la batida y la pompe sonaban en el stab del
  // techno —el mismo fallo que el rock sin banda del alma—. Cada alma lleva al color el instrumento de SU pista de
  // acompañamiento (su tabla de instrumentos): acordeón, guitarra del skank, piano del montuno, guitarra de la batida…
  const PISTA_DEL_COLOR_DEL_ALMA = {
    flamenco: 'guitar_rhythm', celtic: 'chords', balkan: 'chords', balkanbeats: 'chords',
    reggae: 'guitar_rhythm', ska: 'guitar_rhythm', salsa: 'keys', latin: 'keys', bossanova: 'guitar_rhythm',
    gypsyswing: 'guitar_rhythm', funk: 'guitar_rhythm', funkrock: 'guitar_rhythm', jazz: 'keys',
    country: 'chords', acustico: 'guitar_rhythm', ...((window.ColorDeAlmasSueltas || {}).pistas || {}),
    // LA ORQUESTA CON SU CUERDA (2026-12-25, el usuario: «techno con clásica al 50 % se queda en un género con un poco del
    // otro»). Medido: el Alberti y los bloques de la clásica (~700 notas por canción) los tocaba el stab duro del techno;
    // de orquesta solo sonaban el violín solista y una flauta 38 compases de 132. Con la sección de cuerda en el
    // acompañamiento la orquesta ocupa su mitad: el techno conserva bombo, sub, medio, pad y textura.
    classical: 'chords', orchestral: 'chords', cinematic: 'chords',
  };
  /** El instrumento de la pista de acompañamiento del alma en su tabla (sin mirar el reparto): para precargarlo. */
  function instrumentoPropioDelColor(alma) {
    const pistaDelAlma = PISTA_DEL_COLOR_DEL_ALMA[normalizar(alma)];
    const instrumento = pistaDelAlma && ((window.GENRE_TRACK_INSTRUMENTS || {})[normalizar(alma)] || {})[pistaDelAlma];
    return (typeof instrumento === 'string' && instrumento && instrumento !== 'none') ? instrumento : null;
  }
  function instrumentoDelColorDe(generoDeLaBase, trackLower) {
    if (window.COLOR_DEL_ALMA_CON_SU_GUITARRA === false || window.COLOR_DEL_ALMA === false || !window.RepartoDePapeles) return null;
    if (!colorDelAlmaEnLaArmonia()) return null;
    const reparto = window.RepartoDePapeles.actual();
    if (reparto.base !== normalizar(generoDeLaBase) || String(trackLower || '') !== pistaDeColorDe(reparto.base)) return null;
    const instrumento = escritorDeColorDe(reparto.alma) ? instrumentoPropioDelColor(reparto.alma)
      : (window.MaquinaDelAlma?.instrumentoSobreClub?.(reparto.base, reparto.alma) || null);
    return instrumento ? guitarraDelAlmaSobreLaElectronica(instrumento) : null;
  }

  // LA NYLON DEL ALMA, DE ACERO SOBRE LA ELECTRÓNICA (2026-10-08, el usuario oyendo techno + flamenco: «pobre»).
  // Las tres nylon de la casa (guitar-flamenca/spanish/classical) son LA MISMA grabación (FreePats Spanish
  // Classical 2019, una capa) y es oscura de origen: en su Mi3 la presencia cae 31 dB bajo los medios (la
  // Karoryfer de acero en ff, +0,3). Ninguna EQ le da el ataque, y se buscó otra nylon libre: la de FreePats
  // 2008 es la misma, la de musical-artifacts tiene licencia «gray» (fuera) y en Freesound solo hay cuerdas al
  // aire. Sobre una base electrónica el alma toca con la acústica de acero (Karoryfer CC0, 4 capas), que corta;
  // el flamenco solo sigue con su nylon. Mientras el acero no está cacheado, la nylon (y se pide el banco).
  // Knob: window.GUITARRA_DEL_ALMA_DE_ACERO = false.
  const NYLON_DE_LA_CASA = /^(guitar-flamenca|guitar-spanish|guitar-classical)$/;
  const ACERO = 'guitar-acoustic-steel';
  let aceroPedido = false;
  function guitarraDelAlmaSobreLaElectronica(instrumento) {
    if (window.GUITARRA_DEL_ALMA_DE_ACERO === false || !NYLON_DE_LA_CASA.test(String(instrumento || '')) || !window.RepartoDePapeles) return instrumento;
    const reparto = window.RepartoDePapeles.actual();
    if (!reparto.activo || typeof window.getGenreFamily !== 'function' || window.getGenreFamily(reparto.base) !== 'electronic') return instrumento;
    if (typeof window.isBankCached === 'function' && window.isBankCached(ACERO)) return ACERO;
    if (!aceroPedido && typeof window.preloadInstrumentBanks === 'function') {
      aceroPedido = true;
      try { const promesa = window.preloadInstrumentBanks([ACERO]); if (promesa && typeof promesa.finally === 'function') promesa.finally(() => { aceroPedido = false; }); } catch (e) { aceroPedido = false; window.RedDeFallos?.avisar(e, 'guitarra del alma: precarga del acero'); }
    }
    return instrumento;
  }

  // ¿Cantan dos voces del alma? Solo si la voz es del alma y hay mezcla de verdad.
  function elAlmaPoneSegundaVoz(generoDeLaBase) {
    if (window.SEGUNDA_VOZ_DEL_ALMA === false || !window.RepartoDePapeles) return false;
    // En la jam el que entra es UN solista que toma el turno, no una voz que trae su segunda (jam-session.js).
    if (window.JamSession && window.JamSession.dirige()) return false;
    const reparto = window.RepartoDePapeles.actual();
    if (!reparto.activo || reparto.base !== normalizar(generoDeLaBase)) return false;
    return window.RepartoDePapeles.almaLlegaA('voz') && window.RepartoDePapeles.generoDe('lead') === reparto.alma;
  }

  function conSegundaVoz(pistas, generoDeLaBase) {
    if (!Array.isArray(pistas) || !elAlmaPoneSegundaVoz(generoDeLaBase)) return pistas;
    if (pistas.some((pista) => String((pista && pista.id) || '').toLowerCase() === ID_SEGUNDA_VOZ)) return pistas;
    return pistas.concat([{ id: ID_SEGUNDA_VOZ, name: 'Segunda voz (mezcla)', type: 'guitar' }]);
  }

  // LA SEGUNDA VOZ DE LA CARA DEL ALMA (2026-12-10). Afrobeats no declara en su tabla ninguna pista de segunda voz y Asia
  // ni tiene tabla (se resuelve por la de world): las dos caían al `lead` genérico de sinte. Sus CARAS sí la traen: la
  // guitarra limpia de highlife, la marimba, la kalimba del arpegio; la flauta, el dan tranh, el saron o el gangsa de la
  // pista instrument. Se toma la cara de la canción (misma cuenta que los stabs de la máquina del alma) y, si esa no
  // declara, la siguiente de la familia. Nunca el timbre del propio solista de la cara ni los nombres genéricos de sinte.
  const PISTAS_DE_SEGUNDA_EN_LA_CARA = ['instrument', 'arp', 'melody'];
  const GENERICOS_DE_SINTE = new Set(['lead', 'pad', 'pluck']);
  // Asia es un género virtual sobre world sin entrada en GENRE_RECIPE_FAMILY: sus caras son asiaFamily (reroll-song-variation).
  function carasDelAlma(alma) {
    const recetas = window.RecetasYPaletas || {};
    const familias = recetas.RECIPE_FAMILIES || {};
    return (alma === 'asia' ? familias.asiaFamily : familias[(recetas.GENRE_RECIPE_FAMILY || {})[alma]]) || null;
  }
  // LA ESCALA DE LA CARA DEL ALMA (2026-12-10, juez de mezclas house/trance + asia: «minorPentatonic→minorPentatonic»).
  // Asia no tiene perfil de melodía: sus escalas (japonesa, yo, pentatónica…) las fija cada cara, y como invitada sobre
  // el club la canción se quedaba con la escala de la base. La cara de la canción (misma cuenta que su segunda voz) la
  // presta. Las del gamelan (pelog, selisir) no: van por ranuras de un banco afinado y una tónica fija que el club no tiene.
  const ESCALAS_DE_RANURAS = /^(pelog|selisir|slendro)$/;
  function escalaDeLaCaraDelAlma(alma) {
    const familia = carasDelAlma(normalizar(alma));
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    for (let salto = 0; Array.isArray(familia) && salto < familia.length; salto += 1) {
      const escala = (familia[(cancion * 5 + 2 + salto) % familia.length] || {}).scale;
      if (typeof escala === 'string' && escala && !ESCALAS_DE_RANURAS.test(escala)) return escala;
    }
    return null;
  }
  function segundaVozDeLaCara(alma) {
    const familia = carasDelAlma(alma);
    if (!Array.isArray(familia) || !familia.length) return null;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const primera = (cancion * 5 + 2) % familia.length;
    for (let salto = 0; salto < familia.length; salto += 1) {
      const cara = familia[(primera + salto) % familia.length] || {};
      const bancos = cara.bancos || {};
      const delSolista = new Set([cara.lead, bancos.lead].filter(Boolean));
      for (const pista of PISTAS_DE_SEGUNDA_EN_LA_CARA) {
        const banco = bancos[pista];
        if (typeof banco === 'string' && banco && !delSolista.has(banco) && !GENERICOS_DE_SINTE.has(banco)) return banco;
      }
    }
    return null;
  }
  // Todas las que pueden salir (una por cara), para precargarlas con el invitado: la cara cambia por canción.
  function segundasVocesDeLasCaras(alma) {
    if (segundaVozDeLaTabla(alma)) return [];   // la tabla manda: nada que precargar de más
    const familia = carasDelAlma(normalizar(alma));
    const todas = new Set();
    for (const cara of (Array.isArray(familia) ? familia : [])) {
      const bancos = (cara && cara.bancos) || {};
      const delSolista = new Set([cara && cara.lead, bancos.lead].filter(Boolean));
      const banco = PISTAS_DE_SEGUNDA_EN_LA_CARA.map((pista) => bancos[pista])
        .find((candidato) => typeof candidato === 'string' && candidato && !delSolista.has(candidato) && !GENERICOS_DE_SINTE.has(candidato));
      if (banco) todas.add(banco);
    }
    return [...todas];
  }

  // Lo que el invitado necesita cargado para sus capas (genre-blend.js lo precarga con él): la segunda voz, las de sus
  // caras (afrobeats, Asia: cambian por canción) y el instrumento propio de su color. Sin precarga, el color seguía en el
  // stab de la base y la segunda voz caía a síntesis.
  // Entre las máquinas, además, el timbre de su firma (maquina-del-alma.js): el piano de hardcore.
  function bancosParaPrecargar(alma) {
    // Y el sinte de la firma entre dos clubs, en los dos sentidos del deslizador (2026-12-27): el stab de hardcore es un banco
    // real y, sin precargarlo, en su sitio sonaba el colchón de la base, a 16 dB de la batería.
    const generoPrincipal = normalizar((window.state || {}).autoComposerGenre);
    const sinteEntreClubs = (base, invitado) => window.MaquinaDelAlma?.instrumentoSobreClub?.(base, invitado) || null;
    return [instrumentoDeSegundaVoz(alma), ...segundasVocesDeLasCaras(alma), instrumentoPropioDelColor(alma),
      sinteEntreClubs(generoPrincipal, normalizar(alma)), sinteEntreClubs(normalizar(alma), generoPrincipal),
      window.MaquinaDelAlma?.timbreDeLaFirma?.(alma)]
      .filter((banco, indice, lista) => typeof banco === 'string' && banco && lista.indexOf(banco) === indice);
  }

  function instrumentoDeSegundaVoz(alma) {
    return segundaVozDeLaTabla(alma) || segundaVozDeLaCara(normalizar(alma));
  }
  // La 2ª voz del alma según SU tabla de instrumentos: ney → instrument → strings → keys → guitar_rhythm.
  // guitar_rhythm al final (2026-10-08, «apenas se oyen las guitarras» en techno + flamenco): el flamenco no
  // declara ninguna de las cuatro primeras, la segunda voz salía con instrumento null y DOBLABA EN SILENCIO
  // (−inf en su canal). Su segunda voz natural es la otra guitarra del cuadro.
  function segundaVozDeLaTabla(alma) {
    const tabla = (window.GENRE_TRACK_INSTRUMENTS || {})[normalizar(alma)] || null;
    if (!tabla) return null;
    // + flute tras el ney (11-04, el usuario: «hay instrumentos como las flautas que apenas se escuchan» en la mezcla; medido
    // en techno + celta, tres canciones: la segunda voz del celta era el banjo y la flauta no sonaba nunca). Celta, medieval
    // e indio declaran su flauta: es la segunda voz que se reconoce de esos mundos.
    for (const pista of ['ney', 'flute', 'instrument', 'strings', 'keys', 'guitar_rhythm']) {
      if (typeof tabla[pista] === 'string' && tabla[pista] && tabla[pista] !== 'none') return tabla[pista];
    }
    return null;
  }

  // ── LA SEGUNDA VOZ EN EL ENRUTADOR ──────────────────────────────────────────────────────────
  // DOBLA la pista de voz de la base: heterofonía si el alma es modal, doblaje/contrapunto si no
  // (ruta secundaria del enrutador). Si la voz aún no tiene clip en estos compases, ESPERA en
  // silencio; y si la ruta secundaria no llegó a doblar (cayó al n-gram), también calla: sin esto
  // salía OTRO solista (medido: 280 notas de segunda voz contra 130 de la voz).
  function vozDeLaBaseConNotasEn(clip) {
    const pistaDeVoz = window.RepartoDePapeles.pistaDeVozDe((window.state || {}).autoComposerGenre);
    const compas = Math.round(Number(clip.startBar) || 0);
    const clips = (typeof window.getClipsForTrack === 'function') ? (window.getClipsForTrack(pistaDeVoz) || []) : [];
    return clips.some((c) => {
      const inicio = Math.round(Number(c.startBar) || 0); const largo = Math.max(1, Math.round(Number(c.durationBars) || 1));
      const mc = c.midiClipId != null && window.midiClips ? window.midiClips[c.midiClipId] : null;
      return compas >= inicio && compas < inicio + largo && mc && Array.isArray(mc.notes) && mc.notes.length >= 3;
    });
  }
  function callarSegundaVoz(midiClip, traceComposition, motivo) {
    midiClip.notes = [];   // sin sello de reloj: el compositor no mira el reloj (check:motorpuro); un clip vacío no necesita frescura
    // Silencio FIRMADO (12-10): sin la firma, la siembra y la salud del arreglo recomponían cada clip callado de la segunda
    // voz en cada compás —38 veces cada uno en 24 compases de techno + balcánica— para volver a sacar el mismo silencio.
    // La ESPERA (la voz de la base aún no tiene notas ahí) firma con condición: en cuanto la voz llega, el clip se recompone
    // (silencioVigente). Con la firma incondicional la segunda voz se quedaba muda donde la voz entraba después.
    midiClip.__silencioFirmado = motivo === 'espera' ? 'espera' : true;
    if (typeof traceComposition === 'function') traceComposition({ generator: 'SegundaVozEspera', role: 'secondary-lead' });
    return true;
  }
  /** Antes de la ruta secundaria. true = ya atendida (espera o heterofonía); false = que siga la ruta secundaria. */
  function abrirSegundaVoz(midiClip, contexto) {
    if (!window.RepartoDePapeles) return false;
    const { clip, traceComposition } = contexto;
    if (!vozDeLaBaseConNotasEn(clip)) return callarSegundaVoz(midiClip, traceComposition, 'espera');
    const generoDeLaVoz = String(window.RepartoDePapeles.generoDe('lead') || '');
    const heterofonia = window.IdiomasDeMundo && window.IdiomasDeMundo.generarHeterofoniaNey;
    if (/^(arabic|indian)$/.test(generoDeLaVoz) && typeof heterofonia === 'function'
        && heterofonia(midiClip, { clip, traceComposition, pistaDeLead: window.RepartoDePapeles.pistaDeVozDe((window.state || {}).autoComposerGenre) })) return true;
    delete midiClip.__dobladoDeClip;   // la ruta secundaria lo sella si DOBLA; si no, cerrarSegundaVoz calla
    return false;
  }
  /** Tras la ruta secundaria: si no dobló, calla. */
  function cerrarSegundaVoz(midiClip, traceComposition) {
    if (midiClip && !midiClip.__dobladoDeClip) callarSegundaVoz(midiClip, traceComposition);
    return true;
  }

  /** ¿Sigue valiendo el silencio firmado de este clip? La siembra y la salud del arreglo no recomponen un silencio vigente. */
  function silencioVigente(clip, midiClip) {
    if (!midiClip || (Array.isArray(midiClip.notes) && midiClip.notes.length > 0)) return false;
    if (midiClip.__silencioFirmado === true) return true;
    // El de la banda del alma (su sección y su invitado) lo juzga ella.
    if (midiClip.__silencioFirmado === 'banda') {
      const banda = window.MaquinaDelAlma && window.MaquinaDelAlma.banda;
      return !!(banda && typeof banda.silencioVigente === 'function' && banda.silencioVigente(clip, midiClip));
    }
    if (midiClip.__silencioFirmado !== 'espera' || !window.RepartoDePapeles) return false;
    try { return !vozDeLaBaseConNotasEn(clip); } catch (e) { return false; }
  }

  window.CapasDelAlma = {
    abrirSegundaVoz, cerrarSegundaVoz, ID_SEGUNDA_VOZ, escribirColorDelAlmaEnLaArmonia, pistaDeColorDe, elAlmaPoneSegundaVoz, conSegundaVoz, instrumentoDeSegundaVoz, segundasVocesDeLasCaras, bancosParaPrecargar, silencioVigente, escalaDeLaCaraDelAlma, escritorDeColorDe, instrumentoDelColorDe, instrumentoPropioDelColor, guitarraDelAlmaSobreLaElectronica };
})();
