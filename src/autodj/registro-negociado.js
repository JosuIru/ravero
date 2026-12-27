/**
 * REGISTRO NEGOCIADO — que dos voces no se emborronen en la misma octava.
 * ============================================================================
 * El motor ya tiene negociación en el TIEMPO: el acompañamiento consulta los ataques del lead y
 * se aparta a los huecos (`apartarseDelProtagonista`, el diálogo lead↔rítmica). No tenía ninguna
 * en la ALTURA, y separar registros es lo primero que hace un arreglista: si el piano y la voz
 * viven en la misma octava, no compiten por el hueco rítmico, compiten por la misma banda del
 * espectro, y el resultado es esa masa turbia en la que no se distingue quién toca qué. Es una de
 * las causas del "todo suena a la vez" de la crítica género a género.
 *
 * LA REGLA DE ORQUESTACIÓN, QUE ES SIMPLE. El protagonista se queda donde está; el que se mueve
 * es el acompañante, y se mueve por OCTAVAS, que es lo único que se puede desplazar sin tocar la
 * armonía: la nota sigue siendo la misma nota. Si la tesitura del acompañante solapa la del lead
 * más de la mitad, baja una octava (o sube, si bajar lo mete en el territorio del bajo). Si no
 * cabe en ningún sitio, no se fuerza: se deja como está, porque un salto de octava mal puesto es
 * peor que un solape.
 *
 * QUIÉN SE APARTA. Solo el acompañamiento armónico —keys, chords, piano, guitarra rítmica,
 * strings, órgano, rhodes—, nunca el lead (es el protagonista), nunca el bajo (su registro ES su
 * función) y nunca la percusión. El arp y el pad tampoco: el arp suele estar arriba a propósito y
 * el pad ocupa ancho por diseño.
 *
 * LO QUE HIZO FALTA ANTES. El lead publicaba CUÁNDO ataca pero no DÓNDE vive; sin eso esto no se
 * puede decidir. Ahora publica su tesitura junto a los onsets, del mismo clip y caducando con él
 * (state.autoComposerLeadTesitura) — la lección de "que el motor publique lo que decidió".
 *
 * Knobs: window.REGISTRO_NEGOCIADO = false · REGISTRO_SOLAPE_MAX (0..1, def 0,5).
 * Diagnóstico: window.RegistroNegociado.estado().
 */
(function () {
  'use strict';

  // NOMBRE INVERTIDO (2026-09-09, oído del usuario en bossanova: "hay instrumentos que tapan
  // a otros"). Aquí ponía `rhythm_guitar` y la pista del motor se llama `guitar_rhythm` —159
  // clips en el catálogo—, así que la guitarra rítmica NO negoció su registro ni una sola vez
  // desde que existe este módulo. En bossanova se veía crudo: keys y guitar_lead compartían
  // MIDI 50-72 con el 82 % y el 100 % de sus notas dentro.
  //
  // `instrument` entra por lo mismo: es la SEGUNDA VOZ melódica de medio catálogo (196 clips;
  // la flauta de la bossa) y no era ni protagonista ni acompañante, así que nadie la apartaba
  // de nadie. Medido en la misma canción: instrument y strings compartían MIDI 71-81 con el
  // 81 % y el 100 % de sus notas. Cuando ella misma es la voz principal no pasa nada: el
  // guardián de abajo compara contra la tesitura PUBLICADA del lead, y si la publicó ella, el
  // solape consigo misma no dispara ningún salto.
  const ACOMPANANTES = /^(keys|chords|piano|guitar|guitar_rhythm|rhythm_guitar|strings|organ|rhodes|comp|instrument)$/;
  const SUELO_ACOMPANAMIENTO = 48;   // por debajo de Do2 se mete en el terreno del bajo
  const TECHO_ACOMPANAMIENTO = 88;
  const contadores = { bajadas: 0, subidas: 0, sinSitio: 0, vocesAprendidas: 0, comprobadas: 0 };

  function solape(a, b) {
    const desde = Math.max(a.min, b.min);
    const hasta = Math.min(a.max, b.max);
    if (hasta <= desde) return 0;
    const anchoPropio = Math.max(1, a.max - a.min);
    return (hasta - desde) / anchoPropio;
  }

  // …PERO NO EN LA ELECTRÓNICA (2026-09-11, el usuario: "más saturadas y con menos emoción"). En club
  // y machaque `instrument` es la contramelodía AGUDA, por encima del lead, y el centro ya lo llenan
  // pad, acordes y stab. Sonda de exportación con la misma semilla, house en el clímax: en HEAD vivía
  // en MIDI 70-79 (mediana 75); con `instrument` negociando bajó a 55-67 (mediana 62), justo encima
  // del colchón. El salto mira solo al lead, no a quién hay en la octava de destino. La familia la
  // decide la partitura, que ya clasifica los géneros; no se copia otra lista.
  // Sin knob propio: REGISTRO_NEGOCIADO = false ya apaga el módulo entero.
  function instrumentEsContramelodiaDeClub(pista) {
    if (pista !== 'instrument') return false;
    const familiaDe = window.PartituraDeCancion && window.PartituraDeCancion.familiaDe;
    if (typeof familiaDe !== 'function') return false;
    const familia = familiaDe((window.state || {}).autoComposerGenre);
    return familia === 'club' || familia === 'machaque';
  }

  // EL CUADRO FLAMENCO SE REPARTE POR TURNOS, NO POR OCTAVAS (2026-09-15). Aquí la regla de
  // orquestación no aplica: la falseta ocupa MIDI 45-71 ella sola —casi las dos octavas útiles—,
  // así que el piano solapa mirando donde mire y, como bajar lo metería en el terreno del bajo,
  // el plan B lo SUBÍA: medido, el acompañamiento acababa en 48-84, por encima del solista, que
  // es peor que el solape que venía a resolver. El piano de cuadro ya negocia en el TIEMPO —cede
  // el voicing en cuanto la falseta ataca, ver generarPianoFlamenco— y su registro lo fija el
  // propio generador. Mismo criterio que la contramelodía de club de aquí al lado.
  function pianoFlamencoRepartePorTurnos(pista) {
    if (pista !== 'keys' && pista !== 'strings') return false;
    return String((window.state || {}).autoComposerGenre || '').toLowerCase() === 'flamenco';
  }

  // LA VOZ SE APRENDE AQUÍ, AL FINAL DE LA CADENA (2026-10-13, vara `cadena-en-marcha`: «¿se aplican todas las ideas en su
  // turno y sin pisarse?»). La tesitura la publicaba SOLO LeadConModelo, una de las rutas del solista, y antes de las
  // pasadas que reescriben la voz. Medido: en country no se publicaba nunca (el solista sale del banco de frases y de la
  // voz que canta) y este módulo no actuaba ni una vez; en pop se publicaba `null` cuando la voz descansaba o hacía riff
  // y desde ahí dejaba de negociar. Y en esos géneros el reparto por rol (repartirRegistroPorRol, retirado el 2026-12-18) empujaba el acompañamiento
  // a su franja fija sin mirar al solista, a veces DENTRO de su octava, sin nadie que lo corrija; donde sí había tesitura,
  // este módulo deshacía ese empujón (medido: 1.913 notas devueltas a su altura en jazz, reggae, rock y soul).
  // Ahora, donde nadie la ha publicado, la aprende aquí del clip DEFINITIVO de la voz (después de la voz que canta, el
  // fiddle, el estribillo que sube), y un clip vacío —la voz descansa— no la borra: la voz no se ha ido, está callada.
  // Caduca al cambiar de canción (reroll).
  // LA VOZ ES UN PAPEL, NO UNA PISTA: en jazz no existe la pista `lead` (el solista va en guitar_lead y, en los turnos del
  // combo, en keys), en rock canta guitar_lead, en reggae la trompeta de keys. Es voz el clip que su generador compuso
  // con papel de solista (traza `role` lead/lead-riff) o la pista de motivo del género; así la tesitura sigue a quien
  // tiene el solo, y el teclado que hace su turno de solo no se aparta como si acompañara.
  // Knob: window.REGISTRO_APRENDE_LA_VOZ = false (solo la publicación de LeadConModelo, como antes).
  function esLaVoz(clip, midiClip, pista) {
    const traza = (midiClip && midiClip.__compositionTrace) || clip.__compositionTrace || {};
    if (/^lead(-riff)?$/.test(String(traza.role || '').toLowerCase())) return true;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    return String((window.VOZ_DE_MOTIVO_POR_GENERO || {})[genero] || '').toLowerCase() === pista;
  }

  function aprenderLaVoz(clip, pista) {
    if (window.REGISTRO_APRENDE_LA_VOZ === false) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!esLaVoz(clip, midiClip, pista)) return false;
    const alturas = midiClip && Array.isArray(midiClip.notes)
      ? midiClip.notes.map((nota) => Math.round(Number(nota && nota.pitch))).filter((altura) => Number.isFinite(altura)) : [];
    // SOLO RELLENA EL HUECO: si la tesitura la publicó LeadConModelo (rock, jazz, reggae, soul) se respeta. Medido A/B
    // (2026-10-13, misma canción): sustituirla por la de cualquier clip con papel de solista EMPEORABA donde ya había una,
    // porque esos géneros tienen varias voces de solista a la vez y la tesitura saltaba de una a otra (reggae, rítmica
    // dentro del ámbito de la voz 35 → 50 %; rock, segundo atril 35 → 41 %). Donde no había (country) mejora: cuerdas
    // 38 → 9 %, segundo atril 35 → 28 %. La propia se marca para poder renovarla.
    const actual = window.state.autoComposerLeadTesitura;
    if (alturas.length >= 2 && (!actual || actual.deLaCadena)) {
      window.state.autoComposerLeadTesitura = { min: Math.min(...alturas), max: Math.max(...alturas), deLaCadena: true };
      contadores.vocesAprendidas += 1;
    }
    return true;   // la voz no se aparta de sí misma
  }

  // EL CRITERIO, PARA QUIEN DECIDE LA OCTAVA (2026-10-13, «ataca los dos dueños del registro»). La vara `cadena-en-marcha`
  // midió dos dueños de la octava del acompañamiento deshaciéndose: repartirRegistroPorRol (retirado el 2026-12-18; acabado-saneo-y-registro,
  // pasada 24) lo llevaba a la franja de su papel sin mirar a la voz, y este módulo (pasada 48) lo devolvía a donde estaba
  // porque esa franja caía en la octava del solista — 1.913 notas en jazz, reggae, rock y soul. Ahora el reparto pregunta
  // aquí ANTES de mover y elige UNA octava con los dos criterios (y la tesitura del instrumento); lo que el reparto no
  // cubre (géneros sin franjas, pistas sin papel) lo sigue negociando `aplicar`, que sobre lo ya repartido no encuentra
  // nada que corregir. Devuelve null si esta pista no negocia (no es acompañante, es la voz, o no se sabe dónde canta).
  function criterioDeLaVoz(clip) {
    if (window.REGISTRO_NEGOCIADO === false || !clip) return null;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!ACOMPANANTES.test(pista)) return null;
    // LA VOZ DEL GÉNERO NO SE APARTA (2026-10-07, oído del usuario: ska "el que peor me suena, en conjunto,
    // sobre todo en la radio"). En ska y reggae `keys` no es un teclado: es la TROMPETA, la voz principal, y
    // así lo declara VOZ_DE_MOTIVO_POR_GENERO. Este módulo la tomaba por acompañamiento y la bajaba una octava:
    // medido, el 73 % de sus notas por debajo de Do4 (mediana Fa#3, notas hasta Do2: por debajo del rango de
    // una trompeta y en su zona sin brillo); con este módulo apagado, el 28 %. La voz del género manda como el
    // lead. Knob: window.REGISTRO_RESPETA_LA_VOZ_DEL_GENERO = false.
    if (window.REGISTRO_RESPETA_LA_VOZ_DEL_GENERO !== false) {
      const generoActual = String((window.state || {}).autoComposerGenre || '').toLowerCase();
      if (String((window.VOZ_DE_MOTIVO_POR_GENERO || {})[generoActual] || '').toLowerCase() === pista) return null;
    }
    if (instrumentEsContramelodiaDeClub(pista)) return null;
    if (pianoFlamencoRepartePorTurnos(pista)) return null;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (window.REGISTRO_APRENDE_LA_VOZ !== false && esLaVoz(clip, midiClip, pista)) return null;
    const lead = (window.state || {}).autoComposerLeadTesitura;
    if (!lead || !Number.isFinite(Number(lead.min))) return null;
    const maxSolape = Number.isFinite(Number(window.REGISTRO_SOLAPE_MAX))
      ? Math.max(0, Math.min(1, Number(window.REGISTRO_SOLAPE_MAX))) : 0.5;
    return { tesitura: { min: Number(lead.min), max: Number(lead.max) }, maxSolape, suelo: SUELO_ACOMPANAMIENTO, techo: TECHO_ACOMPANAMIENTO, solape };
  }

  // DONDE HAY REPARTO VERTICAL, ESTO COMPRUEBA (2026-11-03, PLAN-DIEZ F6.2). La octava del acompañante ya la decidió la
  // partitura vertical antes de escribir (atril separado del atril del solista) y el pliegue la aplicó al nacer el clip;
  // moverla aquí, contra la tesitura que el solista acabó tocando en este clip, era el segundo dueño. Se cuenta y se
  // anota lo que se habría movido, para ver si el reparto se queda corto, pero la nota no se toca.
  function soloComprueba(pista, propia, lead, desplazamiento) {
    const estado = window.state || {};
    if (!window.PartituraVertical?.repartoDe(estado.autoComposerGenre, pista, estado.autoComposerMacroPhase)) return false;
    contadores.comprobadas += 1;
    window.RedDeFallos?.anotar(`${pista} ${propia.min}-${propia.max} dentro de la voz ${lead.min}-${lead.max}: habría ido ${desplazamiento > 0 ? '+' : ''}${desplazamiento}`, 'RegistroNegociado.comprueba');
    return true;
  }

  function aplicar(clip) {
    if (window.REGISTRO_NEGOCIADO === false || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (aprenderLaVoz(clip, pista)) return;
    const criterio = criterioDeLaVoz(clip);
    if (!criterio) return;
    const lead = criterio.tesitura;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;

    const alturas = midiClip.notes.map((n) => Math.round(Number(n && n.pitch))).filter((p) => Number.isFinite(p));
    if (!alturas.length) return;
    const propia = { min: Math.min(...alturas), max: Math.max(...alturas) };
    if (solape(propia, lead) <= criterio.maxSolape) return;

    // Bajar una octava es lo normal (el acompañamiento sostiene por debajo de la voz); subir es
    // el plan B cuando abajo ya está el bajo.
    // NO POR DEBAJO DE SU ATRIL (2026-10-26, censo BARRO-GRAVE en asiandub tabla-step y bhangra-dub): el pliegue por
    // atril ya había dejado la cuerda en 52-66 y esta bajada la mandaba a 40-54, dos octavas bajo el erhu y encima del
    // pad de dub y del sub (medido: saz a 41-43 con el lead en 65-70). El atril es el último dueño del registro; la
    // negociación elige octava DENTRO de él, no lo deshace. Si no cabe abajo sin salirse, se intenta arriba o se deja.
    const ventanaDelAtril = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[pista];
    const sueloDeLaVoz = Math.max(SUELO_ACOMPANAMIENTO, Array.isArray(ventanaDelAtril) && Number.isFinite(Number(ventanaDelAtril[0])) ? Number(ventanaDelAtril[0]) : SUELO_ACOMPANAMIENTO);
    const cabeAbajo = propia.min - 12 >= sueloDeLaVoz;
    // NI POR ENCIMA DE SU ATRIL (2026-10-27, espiado en rock): el piano a dos manos (40-68, atril de keys 59-71) subía
    // entero a 52-83 porque el único techo era el absoluto (88): mano izquierda sin suelo y la derecha tintineando sobre
    // la voz. El mismo criterio que el suelo: el atril es el último dueño del registro, con una quinta de margen para la
    // voz de arriba.
    // En sueño, además, Mi5 (2026-12-17, crítica de sueño): apartarse del solista subía el colchón hasta Re6.
    const techoDeSueno = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode())
      ? (Number.isFinite(Number(window.SUENO_PITCH_CEIL)) ? Number(window.SUENO_PITCH_CEIL) : 76) : Infinity;
    const techoDeLaVoz = Math.min(TECHO_ACOMPANAMIENTO, techoDeSueno, Array.isArray(ventanaDelAtril) && Number.isFinite(Number(ventanaDelAtril[1])) ? Number(ventanaDelAtril[1]) + 7 : TECHO_ACOMPANAMIENTO);
    const cabeArriba = propia.max + 12 <= techoDeLaVoz;
    let desplazamiento = 0;
    if (cabeAbajo) desplazamiento = -12;
    else if (cabeArriba) desplazamiento = 12;
    else { contadores.sinSitio += 1; return; }

    // ¿De verdad mejora? Si tras el salto solapa igual o más, no se toca: mejor un solape conocido
    // que un acompañamiento en una octava rara.
    const despues = { min: propia.min + desplazamiento, max: propia.max + desplazamiento };
    if (solape(despues, lead) >= solape(propia, lead)) { contadores.sinSitio += 1; return; }

    if (soloComprueba(pista, propia, lead, desplazamiento)) return;

    for (const nota of midiClip.notes) {
      if (!nota || !Number.isFinite(Number(nota.pitch))) continue;
      nota.pitch = Math.round(Number(nota.pitch)) + desplazamiento;
    }
    if (desplazamiento < 0) contadores.bajadas += 1; else contadores.subidas += 1;
    midiClip.modifiedAt = Date.now();
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('registro:' + (desplazamiento < 0 ? 'baja' : 'sube'), 'registro-negociado', pista); }
    catch (e) { window.RedDeFallos?.avisar(e, 'RegistroNegociado.traza'); }
  }

  function estado() {
    const st = window.state || {};
    return Object.assign({
      activo: window.REGISTRO_NEGOCIADO !== false,
      tesituraDelLead: st.autoComposerLeadTesitura || null,
    }, contadores);
  }

  window.RegistroNegociado = { aplicar, criterioDeLaVoz, estado, ACOMPANANTES };
})();
