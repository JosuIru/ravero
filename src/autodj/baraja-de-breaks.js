/**
 * LA BARAJA DE BREAKS — cada canción saca un tipo de break (2026-10-24/25).
 * ============================================================================
 * El usuario: «¿pueden haber distintos tipos de break?» y «¿se podría hacer lo mismo para el resto de géneros?». Antes el
 * break de un género era siempre el mismo. Ahora cada canción saca UN tipo por su número (dos seguidas no repiten; ?n= suena
 * igual), y el de siempre es una carta más. Todo lo que decide qué suena en un break pregunta AQUÍ: el veto del plan de
 * capas (section-layer-plan), el descanso del arp y el stab (refresh-managed-clip-midi), las escenas (escenas-ab), el
 * disparo de cada nota (track-step-trigger), los platos y toms (schedule-note) y la máscara de batería (drum-phase-mask).
 *
 * Dos barajas:
 *   · la del club, las bandas y el techno: tablas de qué capas suenan y cuáles callan (house, trance, psytrance, techno,
 *     banda — las familias de géneros salen de EscenasAB.familiaDe; las bandas, de isBandGenre);
 *   · la de los duros (hard techno): seis tipos con sonido propio (abismo, máquinas, medio tiempo, grito, ácido, tribal),
 *     que tiran de los ayudantes de DurosQueRespiran (filtros, tiempo, gritos), de MaquinasRitmicas y de triggerTom.
 * Vivía repartida en escenas-ab.js y duros-que-respiran.js (el index.html del árbol principal estaba ocupado por otra
 * sesión); el 2026-10-25 se juntó aquí con los cuerpos movidos tal cual.
 *
 * Knobs: CLUB_BARAJA_DE_BREAKS · CLUB_BREAK_FORZAR · HARDTECHNO_BARAJA_DE_BREAKS · HARDTECHNO_BREAK_FORZAR.
 */
(function () {
  'use strict';

  const duros = () => window.DurosQueRespiran;

  // ── LA BARAJA DE BREAKS DEL CLUB (2026-10-24, el usuario: «¿pueden haber distintos tipos de break?… ¿para el resto de
  // géneros?»). Medido con el arnés: el break de club era siempre el mismo —el plan de capas quitaba lo suyo y el filtro
  // viajaba— en todas las canciones de un género. Ahora cada canción saca un tipo (por su número: dos seguidas no repiten,
  // ?n= suena igual). El break de siempre sigue siendo una carta más. Cada tipo dice qué capas melódicas SUENAN en el break
  // y cuáles NO; lo que no nombra lo decide el plan de capas como siempre. UNA autoridad para los tres que deciden el break
  // (el descanso del arp y el stab, el veto del plan de capas y las escenas): todos preguntan a capaSuenaEnElBreak.
  // Knobs: CLUB_BARAJA_DE_BREAKS = false (el de siempre) · CLUB_BREAK_FORZAR = 'acordes-solos'… (para oír uno).
  const BREAKS_DE_CLUB = {
    house: {
      'de-siempre': null,
      'acordes-solos': { suenan: ['chords', 'keys'], callan: ['pad', 'lead', 'arp', 'synth_stab', 'instrument'] },   // el piano o los acordes desnudos
      // El bajo con su filtro, sobre el colchón (2026-12-28, «los breaks a veces se quedan pobres»; medido en house: 16
      // compases de bajo y charles sin nada más). El colchón no le quita el sitio al bajo y sostiene el break largo.
      'bajo-solo': { suenan: ['pad'], callan: ['chords', 'keys', 'lead', 'arp', 'synth_stab', 'instrument'] },
    },
    trance: {
      'de-siempre': null,
      'melodia-desnuda': { suenan: ['lead', 'pad'], callan: ['arp', 'synth_stab', 'instrument', 'chords'] },   // el clásico: la melodía sobre el pad
      'arpegio-solo': { suenan: ['arp', 'pad'], callan: ['lead', 'synth_stab', 'instrument', 'chords'] },
    },
    // TECHNO Y MINIMAL (2026-10-24, tercer paso): sus breaks eran siempre bajo y textura filtrados con el charles y el bombo
    // volviendo a mitad. `bateria` dice qué batería suena: 'toda' = la máscara de siempre, 'nada' = ninguna.
    techno: {
      'de-siempre': null,
      // La cama se queda debajo (2026-12-28, «los breaks a veces se quedan pobres»; medido: la máscara del break deja solo
      // el charles y medio break después el bombo, así que «solo percusión» eran ocho compases de charles sin una voz).
      // `sin-bombo`: caja, palmada y percusión tocan su patrón entero; el bombo sigue siendo de la máscara (fuera, y vuelve).
      'solo-percusion': { suenan: ['texture'], callan: ['bass_synth', 'bass_mid', 'pad', 'chords', 'instrument', 'synth_stab', 'lead', 'arp'], bateria: 'sin-bombo' },
      'stab-desnudo': { suenan: ['chords', 'instrument', 'synth_stab'], callan: ['bass_synth', 'bass_mid', 'texture', 'pad', 'lead', 'arp'], bateria: 'nada' },
      'filtro-al-rumble': { suenan: ['bass_synth', 'bass_mid'], callan: ['texture', 'pad', 'chords', 'instrument', 'synth_stab', 'lead', 'arp'], bateria: 'nada' },
    },
    // LAS BANDAS (2026-10-24, cuarto paso): su puente pasa por la fase break (un «Bridge» es un respiro) y su repertorio de
    // puentes (band-composer.js) solo cambiaba la batería. El de siempre sigue con ese repertorio.
    banda: {
      'de-siempre': null,
      'solo-de-bateria': { suenan: [], callan: ['bass', 'guitar_rhythm', 'guitar_rhythm2', 'guitar_lead', 'lead', 'melody', 'keys', 'organ', 'chords', 'strings', 'brass', 'pad', 'synth_pad', 'instrument'], bateria: 'toda' },
      'solista-a-capela': { suenan: ['lead', 'guitar_lead', 'melody'], callan: ['bass', 'guitar_rhythm', 'guitar_rhythm2', 'keys', 'organ', 'chords', 'strings', 'brass', 'pad', 'synth_pad', 'instrument'], bateria: 'nada' },
    },
    psytrance: {
      'de-siempre': null,
      '303-sola': { suenan: ['lead'], callan: ['pad', 'arp', 'synth_stab', 'instrument', 'chords'] },   // el ácido solo, sin nada
      'espacio': { suenan: ['pad', 'instrument'], callan: ['lead', 'arp', 'synth_stab'] },             // la atmósfera sin el ácido
    },
  };

  const familiaDelBreak = (genero) => window.EscenasAB?.familiaDe?.(genero)
    || (typeof window.isBandGenre === 'function' && window.isBandGenre(genero) ? 'banda' : genero);

  function tipoDeBreakDeClub(genero) {
    const familia = BREAKS_DE_CLUB[familiaDelBreak(genero)];
    if (!familia || window.CLUB_BARAJA_DE_BREAKS === false) return null;
    // EL METAL NO PARA PARA UN SOLO DE BATERÍA (2026-11-12, el usuario: «hay veces que hay como solos de batería en los
    // break»): su break es el breakdown (mazo de metal) o el riff que arranca solo; la batería sola cortaba el tema.
    // NI EL REGGAE (2026-12-28, medido: 7-11 golpes por compás sin crecer, un ritmo al que le falta la banda y no un solo): su
    // respiro es el del dub, bajo y batería, que es lo que toca en «solista a capela» (QUIEN_SE_QUEDA_SOLO).
    const tipos = Object.keys(familia).filter((tipo) => !(tipo === 'solo-de-bateria' && /^(metal|reggae)$/.test(String(genero || '').toLowerCase())));
    const forzado = String(window.CLUB_BREAK_FORZAR || '');
    if (tipos.includes(forzado)) return forzado;
    return tipos[Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0)) % tipos.length];
  }

  // QUIÉN SE QUEDA SOLO DONDE NADIE CANTA EL PUENTE (2026-12-17, medido): en estos géneros la voz calla en el puente
  // (voz-que-canta.js), así que «solista a capela» mandaba callar a la banda y no dejaba a nadie: 4-8 compases mudos en una de
  // cada tres canciones. En hard rock y punk se queda el riff (la guitarra rítmica sin bajo ni batería); en reggae y ska, el
  // respiro del dub: bajo y batería.
  const QUIEN_SE_QUEDA_SOLO = {
    hardrock: { suenan: ['guitar_rhythm'], bateria: 'nada' }, punk: { suenan: ['guitar_rhythm'], bateria: 'nada' },
    reggae: { suenan: ['bass'], bateria: 'toda' }, ska: { suenan: ['bass'], bateria: 'toda' },
  };
  // EL SOLISTA A CAPELA NO SE QUEDA EN EL VACÍO (2026-12-28, el usuario: «los breaks a veces se quedan un poco pobres»).
  // Medido: en soul, funk y country el solista tocaba solo la frase que tenía escrita para ir acompañado, 1-6 notas por
  // compás con sus huecos al aire. Debajo se queda UNA capa del género, un acorde por compás dejado sonar: las cuerdas en
  // soul, el órgano en funk (su pista pad) y la guitarra al aire en country. Bossanova y los demás llenan solos.
  const CAPA_TENIDA_A_CAPELA = { soul: 'strings', funk: 'pad', country: 'chords' };
  const FUERZA_DE_LA_CAPA_TENIDA = 58;
  const MAXIMO_DE_VOCES_TENIDAS = 4;
  const PASO_DEL_REMATE = 8;
  const pasosDelCompas = () => window.STEPS || 16;
  /** La pista que se queda tenida bajo el solista en el break de esta canción, o null. */
  function capaTenidaDelBreak(genero) {
    const clave = String(genero || '').toLowerCase();
    return CAPA_TENIDA_A_CAPELA[clave] && tipoDeBreakDeClub(clave) === 'solista-a-capela' ? CAPA_TENIDA_A_CAPELA[clave] : null;
  }
  const faseEn = (compas) => String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '').toLowerCase();
  /** De lo que la capa tuviera escrito en cada compás del break, un solo acorde que dura el compás. */
  function tenderLaCapa(clip, clipMidi) {
    const pasosPorCompas = pasosDelCompas();
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const acordes = new Map();
    const deFuera = clipMidi.notes.filter((nota) => {
      const compas = Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      if (faseEn(compasDeInicio + compas) !== 'break') return true;
      if (!acordes.has(compas)) acordes.set(compas, new Map());
      const altura = Math.round(Number(nota.pitch));
      if (!acordes.get(compas).has(altura)) acordes.get(compas).set(altura, nota);
      return false;
    });
    if (!acordes.size) return;
    const tenidas = [];
    for (const [compas, porAltura] of acordes) {
      const alturas = [...porAltura.keys()].sort((grave, aguda) => grave - aguda).slice(0, MAXIMO_DE_VOCES_TENIDAS);
      for (const altura of alturas) {
        tenidas.push({ ...porAltura.get(altura), startStep: compas * pasosPorCompas, durationSteps: pasosPorCompas - 1, velocity: FUERZA_DE_LA_CAPA_TENIDA });
      }
    }
    clipMidi.notes = [...deFuera, ...tenidas].sort((una, otra) => una.startStep - otra.startStep);
    clipMidi.modifiedAt = (Number(clipMidi.modifiedAt) || 0) + 1;   // cambia aunque salgan las mismas notas; sin mirar el reloj
  }
  /**
   * EL REMATE QUE DEVUELVE A LA BANDA (12-28): el último compás a capela se quedaba casi vacío justo antes de la vuelta. En su
   * segunda mitad entra el batería con el remate de SoloDeBateria. ¿Es este compás el que lo lleva?
   */
  function compasDelRemate(genero, compas) {
    const clave = String(genero || '').toLowerCase();
    if (familiaDelBreak(clave) !== 'banda' || tipoDeBreakDeClub(clave) !== 'solista-a-capela') return false;
    if (window.state?.autoComposerSongDrumVariant === 'sin-bateria' || reglaDelBreakDeClub(clave)?.bateria !== 'nada') return false;
    return faseEn(compas) === 'break' && faseEn(compas + 1) !== 'break';
  }
  /** El patrón de batería de ese compás: callado la primera mitad, el remate en la segunda. */
  function patronDelRemate(genero, compas) {
    if (!window.SoloDeBateria || !compasDelRemate(genero, compas)) return null;
    const patron = window.SoloDeBateria.compas({ genero, cancion: Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0)), compasEnElSolo: 3, largo: 4 });
    for (const pieza of ['kick', 'snare', 'hihat']) patron[pieza] = patron[pieza].map((golpe, paso) => (paso < PASO_DEL_REMATE ? 0 : golpe));
    patron.tom = patron.tom.map((tipo, paso) => (paso < PASO_DEL_REMATE ? null : tipo));
    return patron;
  }

  // EL PARÓN ES DEL INVITADO (2026-12-25, el usuario con techno + clásica al 50 %: «se queda como que es un género con un
  // poco del otro… tendría que ser los dos por igual»). Medido con el arnés: la base tenía bombo, sub y medio en 120 de 132
  // compases y la orquesta no sonaba sola ni uno; el parón sacaba la carta de la canción (solo percusión: ni una nota de
  // orquesta en 8 compases). En una mezcla de verdad el parón es el turno del otro: calla la máquina entera y se queda la
  // orquesta —su solista, su segunda voz y su cuerda— hasta que la subida devuelve el bombo. De momento, solo la orquesta
  // sobre la familia del techno, que es la pareja que el usuario va a oír; las demás siguen con su carta.
  const INVITADOS_DE_ORQUESTA = /^(classical|orchestral|cinematic)$/;
  function turnoDelInvitadoEnElBreak(genero) {
    const reparto = window.RepartoDePapeles;
    const papeles = reparto && typeof reparto.actual === 'function' ? reparto.actual() : null;
    if (!papeles || !papeles.activo || papeles.jam || papeles.base !== genero || !INVITADOS_DE_ORQUESTA.test(papeles.alma)) return null;
    if (familiaDelBreak(genero) !== 'techno' || !reparto.almaLlegaA('voz')) return null;
    const pistasDelInvitado = [reparto.pistaDeVozDe(genero), 'segunda_voz', window.CapasDelAlma?.pistaDeColorDe?.(genero)].filter(Boolean);
    // Lleva `bass`, que el reparto de techno de arriba no: la mezcla puede traer el bajo de banda del invitado.
    const pistasDeLaBase = ['bass_synth', 'bass_mid', 'bass', 'texture', 'pad', 'chords', 'instrument', 'synth_stab', 'lead', 'arp'];
    return { suenan: pistasDelInvitado, callan: pistasDeLaBase.filter((pista) => !pistasDelInvitado.includes(pista)), bateria: 'nada' };
  }
  function reglaDelBreakDeClub(genero) {
    const delInvitado = turnoDelInvitadoEnElBreak(String(genero || '').toLowerCase());
    if (delInvitado) return delInvitado;
    // El corte de la canción que se parte en dos no saca carta: lo que suena en él lo dice ella (cancion-partida.js).
    const delCorte = window.CancionPartida?.reglaDelCorte?.(String(genero || '').toLowerCase());
    if (delCorte) return delCorte;
    const tipo = tipoDeBreakDeClub(genero);
    const regla = tipo && BREAKS_DE_CLUB[familiaDelBreak(genero)][tipo];
    const capaTenida = capaTenidaDelBreak(genero);
    if (regla && capaTenida) return { ...regla, suenan: [...regla.suenan, capaTenida] };
    return regla && tipo === 'solista-a-capela' && QUIEN_SE_QUEDA_SOLO[genero] ? { ...regla, ...QUIEN_SE_QUEDA_SOLO[genero] } : regla;
  }

  // ¿La carta de esta canción nombra a esta capa entre las que suenan en todo el break?
  const laCartaLaPide = (genero, pista) => Boolean(reglaDelBreakDeClub(String(genero || '').toLowerCase())?.suenan.includes(String(pista || '').toLowerCase()));

  // true = suena en el break, false = calla, null = no es asunto de la baraja (decide el plan de capas).
  function capaSuenaEnElBreak(genero, pista) {
    const generoDelBreak = String(genero || '').toLowerCase();
    const regla = reglaDelBreakDeClub(generoDelBreak);
    if (!regla) return capaSuenaEnElBreakDeLosDuros(generoDelBreak, pista);   // los duros llevan su baraja (abajo)
    const capa = String(pista || '').toLowerCase();
    if (window.VocesQueAsoman?.asomaEn?.(generoDelBreak, 'break', capa)) return true;   // vuelve a mitad del parón; el compás lo dice ella
    if (regla.suenan.includes(capa)) return true;
    if (regla.callan.includes(capa)) return false;
    return null;
  }

  // La batería del break, para drumPhaseGate: false = calla, null = la máscara de siempre.
  function pasoDelBreakDeClub(pista, paso, pasoAbsoluto) {
    if (String(window.state?.autoComposerMacroPhase || '').toLowerCase() !== 'break') return null;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const regla = reglaDelBreakDeClub(genero);
    if (regla && regla.bateria === 'nada' && Number(paso) >= PASO_DEL_REMATE && /^(kick|snare|hihat|hat|tom)/.test(String(pista || '').toLowerCase())) {
      const pasoDeLaCancion = Number.isFinite(Number(pasoAbsoluto ?? NaN)) ? Number(pasoAbsoluto) : Number(window.state?.playbackStepCounter) || 0;
      if (compasDelRemate(genero, Math.floor(pasoDeLaCancion / pasosDelCompas()))) return true;
    }
    if (regla && regla.bateria === 'sin-bombo' && /^(snare|clap|hihat|hat|perc|ride|tom|shaker|rim)/.test(String(pista || '').toLowerCase())) return true;
    return regla && regla.bateria === 'nada' && /^(kick|snare|clap|hihat|hat|perc|ride|crash|tom|shaker|rim)/.test(String(pista || '').toLowerCase()) ? false : null;
  }

  function aplicarBreakDeClub(clip, clipMidi, genero, pista) {
    if (capaTenidaDelBreak(genero) === pista) { tenderLaCapa(clip, clipMidi); return; }
    if (capaSuenaEnElBreak(genero, pista) !== false || typeof window.getAutoComposerPhaseAtBar !== 'function') return;
    const pasosPorCompas = pasosDelCompas();
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    clipMidi.notes = clipMidi.notes.filter((nota) => String(window.getAutoComposerPhaseAtBar(
      compasDeInicio + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas))?.key || '').toLowerCase() !== 'break');
  }

  // ── LA BARAJA DE BREAKS DEL HARD TECHNO (2026-10-24, el usuario: «¿pueden haber distintos tipos de break?») ──────────
  // Cada canción saca UN tipo de break (por su número: dos seguidas nunca repiten, y ?n= suena igual). Lo que suena en el
  // break deja de ser siempre lo mismo (bombo fuera, bajo filtrado, charles y stab):
  //   · abismo        sin batería; un dron grave que respira (con una voz en los medios) y el stab tras un filtro que se cierra.
  //   · maquinas      sin batería; la prensa, el motor o el robot de MaquinasRitmicas tocan el break, secos y cerca.
  //   · medio-tiempo  el bombo no se va del todo: en el 1 y el 3, y nada más de batería. El break que no lo vacía todo.
  //   · grito         sin batería; los gritos del pico rebotando en el vacío, cada medio break.
  //   · acido         la 303 sola (la pista que la lleve en esta cara: instrument en acid-hard, bass_synth en hipnótico), con
  //                   el filtro abriéndose de 600 Hz al drop; todo lo demás calla. Sin 303 en la canción, abismo.
  //   · tribal        sin batería ni capas, salvo el bajo y la textura: redobles de toms (grave, medio, agudo) que se van
  //                   apretando hacia el drop.
  // Knobs: HARDTECHNO_BARAJA_DE_BREAKS = false (el break de siempre) · HARDTECHNO_BREAK_FORZAR = 'abismo'… (para oírlo).
  const TIPOS_DE_BREAK = ['abismo', 'maquinas', 'medio-tiempo', 'grito', 'acido', 'tribal'];
  const PIEZAS_DE_BATERIA = /^(kick|snare|clap|hihat|hat|perc|ride|crash|tom|shaker|rim)/;
  const breakDeLaBaraja = { tipo: null, compasDeEntrada: null, nodos: [], filtroDelStab: false };

  // La pista que lleva la 303 en esta canción (la cara la pone en una u otra), o null.
  function pistaDelAcido() {
    const canales = (window.state || {}).channels || {};
    return ['instrument', 'bass_synth', 'lead', 'acid'].find((pista) => String(canales[pista]?.instrument || '').toLowerCase() === 'acid') || null;
  }

  function tipoDeBreak() {
    const state = window.state || {};
    if (window.HARDTECHNO_BARAJA_DE_BREAKS === false || String(state.autoComposerGenre || '').toLowerCase() !== 'hardtechno') return null;
    const forzado = String(window.HARDTECHNO_BREAK_FORZAR || '');
    const tipo = TIPOS_DE_BREAK.includes(forzado) ? forzado
      : TIPOS_DE_BREAK[Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0)) % TIPOS_DE_BREAK.length];
    return tipo === 'acido' && !pistaDelAcido() ? 'abismo' : tipo;
  }

  // Las capas melódicas del break de los duros (capaSuenaEnElBreak, la del club, delega aquí): true/false/null.
  function capaSuenaEnElBreakDeLosDuros(genero, pista) {
    if (String(genero || '').toLowerCase() !== 'hardtechno') return null;
    const tipo = tipoDeBreak(); const capa = String(pista || '').toLowerCase();
    if (tipo === 'acido') return capa === pistaDelAcido();
    if (tipo === 'tribal') return /^(bass|texture)$/.test(capa) ? null : false;
    return null;
  }

  // drumPhaseGate pregunta aquí antes que a la máscara por fase: true/false = este tipo decide, null = no es asunto suyo.
  function pasoDelBreak(pista, paso) {
    if (String((window.state || {}).autoComposerMacroPhase || '').toLowerCase() !== 'break') return null;
    const tipo = tipoDeBreak();
    if (!tipo || !PIEZAS_DE_BATERIA.test(String(pista || '').toLowerCase())) return null;
    if (tipo === 'medio-tiempo' && /^kick/.test(String(pista).toLowerCase())) return (Math.round(Number(paso) || 0) % 16) % 8 === 0;
    return false;
  }

  function compasesDelBreak(compasAbsoluto) {
    let fin = compasAbsoluto + 1;
    while (fin - compasAbsoluto < 32 && String(window.getAutoComposerPhaseAtBar(fin)?.key || '').toLowerCase() === 'break') fin += 1;
    return fin - compasAbsoluto;
  }

  // El dron del abismo: dos sierras graves desafinadas tras un paso bajo que respira, y en los cuatro últimos compases
  // un ruido que sube por un paso banda hacia el drop. Una sola vez por break, con su duración ya escrita.
  function dronDelAbismo(compasAbsoluto) {
    const ctx = window.audioCtx;
    const salida = ctx && typeof window.busDelContexto === 'function' ? window.busDelContexto(ctx, window.musicBus, window.masterBus) : null;
    if (!ctx || !salida) return;
    const state = window.state || {};
    const compas = duros().duracionDelCompas(); const inicio = duros().instanteDelCompas(ctx, compasAbsoluto);
    const largo = compasesDelBreak(compasAbsoluto) * compas; const fin = inicio + largo;
    const tonica = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    const hercios = 440 * Math.pow(2, (((tonica % 12) + 12) % 12 + 36 - 69) / 12);   // la tónica en la octava 2
    const nodos = breakDeLaBaraja.nodos;
    const paso = ctx.createBiquadFilter(); paso.type = 'lowpass'; paso.frequency.value = 600; paso.Q.value = 4;
    const respira = ctx.createOscillator(); respira.frequency.value = 0.12;
    const cuanto = ctx.createGain(); cuanto.gain.value = 250; respira.connect(cuanto); cuanto.connect(paso.frequency);
    const volumen = ctx.createGain(); volumen.gain.setValueAtTime(0.0001, inicio);
    volumen.gain.linearRampToValueAtTime(NIVEL_DEL_DRON, inicio + compas); volumen.gain.setValueAtTime(NIVEL_DEL_DRON, fin - compas);
    volumen.gain.linearRampToValueAtTime(0.0001, fin);
    paso.connect(volumen); volumen.connect(salida);
    // Dos sierras en la tónica y una tercera una octava y una quinta arriba, más baja: la que pone los medios (medido: con
    // solo las graves el break quedaba a −14,5 dB del total y sin nada sobre 500 Hz; el de la referencia vive en 500 Hz-2 kHz).
    for (const [multiplo, desafine, peso] of [[1, -7, 1], [1, 7, 1], [3, 4, 0.4]]) {
      const sierra = ctx.createOscillator(); sierra.type = 'sawtooth'; sierra.frequency.value = hercios * multiplo; sierra.detune.value = desafine;
      const nivelDeLaSierra = ctx.createGain(); nivelDeLaSierra.gain.value = peso;
      sierra.connect(nivelDeLaSierra); nivelDeLaSierra.connect(paso); sierra.start(inicio); sierra.stop(fin + 0.1); nodos.push(sierra);
    }
    respira.start(inicio); respira.stop(fin + 0.1);
    const subida = Math.min(largo, 4 * compas);
    const ruido = ctx.createBufferSource(); ruido.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const muestras = ruido.buffer.getChannelData(0); let semilla = 22695477;   // ruido determinista (check:azar)
    for (let i = 0; i < muestras.length; i += 1) { semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0; muestras[i] = semilla / 2147483648 - 1; }
    ruido.loop = true;
    const banda = ctx.createBiquadFilter(); banda.type = 'bandpass'; banda.Q.value = 2; banda.frequency.setValueAtTime(300, fin - subida);
    banda.frequency.exponentialRampToValueAtTime(3200, fin);
    const nivelDelRuido = ctx.createGain(); nivelDelRuido.gain.setValueAtTime(0.0001, fin - subida);
    nivelDelRuido.gain.exponentialRampToValueAtTime(NIVEL_DEL_DRON * 0.6, fin - 0.02); nivelDelRuido.gain.linearRampToValueAtTime(0, fin);
    ruido.connect(banda); banda.connect(nivelDelRuido); nivelDelRuido.connect(salida);
    ruido.start(fin - subida); ruido.stop(fin + 0.05);
    nodos.push(respira, ruido);
  }
  const NIVEL_DEL_DRON = 0.9;

  // La 303 sola se abre: de 600 Hz al principio del break a 12 kHz en el drop.
  function abrirElAcido(compasAbsoluto) {
    const pista = pistaDelAcido(); const canal = pista && duros().canalMelodico(pista);
    const frecuencia = canal && canal.filter && canal.filter.frequency;
    if (!frecuencia || !window.audioCtx) return;
    const ahora = window.audioCtx.currentTime;
    frecuencia.cancelScheduledValues(ahora); frecuencia.setValueAtTime(600, ahora);   // a 350 el break quedaba a −18,6 dB, casi un agujero
    frecuencia.exponentialRampToValueAtTime(12000, ahora + compasesDelBreak(compasAbsoluto) * duros().duracionDelCompas());
    breakDeLaBaraja.filtroDelAcido = pista;
  }

  // Los toms del tribal: en la primera mitad del break, negras con el grave; luego corcheas, y la última frase semicorcheas
  // que suben de grave a agudo. Directos al canal de la caja (como los toms de banda).
  const TOMS_POR_ALTURA = ['low', 'mid', 'high'];
  function redobleTribal(compasAbsoluto, dentro) {
    const ctx = window.audioCtx;
    if (!ctx || typeof window.triggerTom !== 'function') return;
    const total = compasesDelBreak(compasAbsoluto - dentro);
    const paso = duros().duracionDelCompas() / 16; const inicio = duros().instanteDelCompas(ctx, compasAbsoluto);
    const cada = dentro < total / 2 ? 4 : (dentro < total - 2 ? 2 : 1);
    const destino = (window.channels && window.channels.snare && window.channels.snare.input) || window.masterBus || ctx.destination;
    for (let pasoDelCompas = 0; pasoDelCompas < 16; pasoDelCompas += cada) {
      const altura = cada === 1 ? TOMS_POR_ALTURA[Math.min(2, Math.floor(pasoDelCompas / 6))] : (pasoDelCompas % 8 === 0 ? 'low' : 'mid');
      window.triggerTom(ctx, destino, inicio + pasoDelCompas * paso, pasoDelCompas % 4 === 0 ? 0.95 : 0.7, altura);
    }
  }

  // Una vez por compás, desde aplicarCompas: lo que cada tipo hace al entrar en el break y dentro de él.
  function breakDelCompas(compasAbsoluto, clave) {
    const tipo = clave === 'break' ? tipoDeBreak() : null;
    if (!tipo) {
      if (breakDeLaBaraja.filtroDelStab) { duros().llevarFiltro('instrument', 20000, 0.05); breakDeLaBaraja.filtroDelStab = false; }
      if (breakDeLaBaraja.filtroDelAcido) { duros().llevarFiltro(breakDeLaBaraja.filtroDelAcido, 20000, 0.05); breakDeLaBaraja.filtroDelAcido = null; }
      breakDeLaBaraja.tipo = null; breakDeLaBaraja.compasDeEntrada = null; breakDeLaBaraja.nodos = [];
      return;
    }
    const entrando = breakDeLaBaraja.compasDeEntrada === null;
    if (entrando) { breakDeLaBaraja.compasDeEntrada = compasAbsoluto; breakDeLaBaraja.tipo = tipo; }
    const dentro = compasAbsoluto - breakDeLaBaraja.compasDeEntrada;
    try {
      if (tipo === 'abismo' && entrando) {
        dronDelAbismo(compasAbsoluto);
        duros().llevarFiltro('instrument', 1200, compasesDelBreak(compasAbsoluto) * duros().duracionDelCompas());
        breakDeLaBaraja.filtroDelStab = true;
      }
      if (tipo === 'grito' && dentro % 8 === 0) duros().sonarGrito(duros().GRITOS[(dentro / 8) % duros().GRITOS.length], compasAbsoluto);
      if (tipo === 'acido' && entrando) abrirElAcido(compasAbsoluto);
      if (tipo === 'tribal') redobleTribal(compasAbsoluto, dentro);
    } catch (error) { window.RedDeFallos?.avisar(error, 'duros-que-respiran: break de la baraja'); }
  }

  window.BarajaDeBreaks = {
    laCartaLaPide,
    tipoDeBreakDeClub, capaSuenaEnElBreak, pasoDelBreakDeClub, aplicarBreakDeClub,
    capaTenidaDelBreak, patronDelRemate,
    tipoDeBreak, pasoDelBreak, breakDelCompas, breakDeLaBaraja,
  };
})();
