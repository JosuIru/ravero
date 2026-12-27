/**
 * ACABADO DEL CLIP (3/3) · EL TEMA Y EL GANCHO — lo que hace que una canción SEA una
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, con sus dos hermanos.
 *
 * Los pases con memoria, los que miran más allá del clip: qué pista lleva el tema y cómo
 * se inyecta en ella, el gancho que vuelve por sección, el redoble antes del drop y el
 * acorde final de banda —los dos con tregua propia, porque se los borraba la frescura—.
 * Aquí viven también `portadoraCache` y `ganchoPorSeccion`, que son estado entre clips:
 * por eso este archivo no es una colección de filtros como los otros dos.
 */
(function() {
  'use strict';

  // TECHO DE REGISTRO DEL STAB, EN EL PUNTO ÚNICO (2026-08-10). El plegado que puse en la
  // ruta de variación por canción arregló ESA ruta (el industrial-stab de gabber bajó de MIDI
  // medio 67 a 47) y dejó escapes: seguían saliendo notas a 76 y 83 porque el stab se escribe
  // desde MÁS DE UNA ruta y solo una pasaba por allí. En vez de perseguirlas una a una —el
  // juego que esta base ya ha perdido varias veces— el techo se aplica aquí, en el wrapper por
  // el que pasan TODOS los clips generados, venga la nota de donde venga.
  // Pliega por octavas (no clampea: clampear amontona notas en el mismo pitch y aplana la
  // línea). Knobs: window.STAB_REGISTER_FOLD = false para desactivar, STAB_REGISTER_CEILING.
  // STUTTER PRE-DROP (2026-08-11, "¿algún efecto que no hayamos añadido para los
  // electrónicos?"). La puntuación icónica que faltaba: en el ÚLTIMO compás antes del
  // peak/drop, la nota final del lead se RETRIGGEREA acelerando (corcheas → semicorcheas
  // → fusas) — el redoble de sinte que anuncia el aterrizaje. Solo géneros electrónicos,
  // solo pistas de voz (lead/melody), solo cuando el compás siguiente al clip ES un
  // peak/drop según el reloj canónico de fases. Determinista por canción (mismo tema,
  // mismo redoble; el próximo, otro perfil). La duración total del compás no cambia:
  // se reescribe el último medio compás, el downbeat del drop no se toca.
  // (PREDROP_STUTTER: knob retirado el 2026-10-13.)
  function aplicarStutterPreDrop(clip, compasObjetivoAbs) {
    const pistaStut = String((clip && clip.trackId) || "").toLowerCase();
    if (!/^(lead|melody)$/.test(pistaStut)) return;
    if (typeof window.isElectronicGenre !== "function" || !window.isElectronicGenre(state.autoComposerGenre)) return;
    if (typeof window.getAutoComposerPhaseAtBar !== "function") return;
    const midiClip = (clip && clip.midiClipId && typeof getMidiClip === "function") ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    // UNA SOLA VEZ POR FRONTERA (2026-08-17): el sello __stutterEnCompas se escribía al
    // final y no lo leía NADIE, así que la garantía que anuncia el comentario de
    // run-bar-maintenance no existía — cada tick de mantenimiento volvía a borrar el
    // medio compás y a reescribir el redoble, tocando modifiedAt cada vez.
    if (Number.isFinite(Number(compasObjetivoAbs))
        && Number(midiClip.__stutterEnCompas) === Math.round(Number(compasObjetivoAbs))) return;
    const SPB_ST = window.STEPS || 16;
    const clipBarsSt = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const startBarSt = Math.round(Number(clip.startBar) || 0);
    // La frontera al peak/drop se busca DENTRO del clip, compás a compás — exigir que
    // cayera justo en su último compás casi nunca se cumplía (5 de 738 clips): las
    // fronteras de fase y los bordes de clip van a relojes distintos (la lección de
    // "dos relojes"), así que el redoble se escribe en CUALQUIER compás del clip cuyo
    // siguiente sea peak/drop y él no.
    let compasPreDrop = -1;
    // MODO JUST-IN-TIME (mantenimiento): el llamante ya sabe el compás pre-drop según el
    // reloj VIVO — no se re-consulta la fase (en escritura ese reloj mentía: 5 de 832).
    if (Number.isFinite(Number(compasObjetivoAbs))) {
      const rel = Math.round(Number(compasObjetivoAbs)) - startBarSt;
      if (rel < 0 || rel >= clipBarsSt) return;
      // PRESENCIA, no sello (2026-08-11): la regeneración de frescura reescribe las notas
      // del lead cada pocos compases y BORRABA el redoble — pero el sello sobrevivía en el
      // midiClip y bloqueaba reponerlo (escrito 6 veces, sonando 0). Se comprueba si el
      // redoble SIGUE AHÍ: ≥4 notas de la misma clase en la 2ª mitad del compás objetivo.
      {
        const iniPre = (Math.round(Number(compasObjetivoAbs)) - startBarSt) * SPB_ST + SPB_ST / 2;
        const enRoll = midiClip.notes.filter((n) => {
          const st = Number(n.startStep) || 0;
          return st >= iniPre && st < iniPre + SPB_ST / 2;
        });
        const clasesRoll = new Set(enRoll.map((n) => ((Math.round(n.pitch) % 12) + 12) % 12));
        if (enRoll.length >= 4 && clasesRoll.size <= 1) return;
      }
      compasPreDrop = rel;
    } else
    for (let barRel = 0; barRel < clipBarsSt; barRel += 1) {
      const fAqui = window.getAutoComposerPhaseAtBar(startBarSt + barRel);
      const fSig = window.getAutoComposerPhaseAtBar(startBarSt + barRel + 1);
      const cAqui = String((fAqui && (fAqui.key || fAqui)) || "");
      const cSig = String((fSig && (fSig.key || fSig)) || "");
      if (/^(peak|drop)$/.test(cSig) && !/^(peak|drop)$/.test(cAqui)) { compasPreDrop = barRel; break; }
    }
    if (compasPreDrop < 0) return;

    // la última nota del clip = la que se redobla
    const inicioUltimoCompas = compasPreDrop * SPB_ST;
    let notaFinal = null;
    for (const n of midiClip.notes) {
      if (!n || !Number.isFinite(n.pitch)) continue;
      if ((Number(n.startStep) || 0) >= inicioUltimoCompas + SPB_ST) continue;   // solo hasta el pre-drop
      if (!notaFinal || (Number(n.startStep) || 0) > (Number(notaFinal.startStep) || 0)) notaFinal = n;
    }
    if (!notaFinal) return;
    // reescribir el último MEDIO compás: fuera lo que hubiera ahí, entra el redoble
    const inicioRoll = inicioUltimoCompas + SPB_ST / 2;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('redoble-predrop', 'refresh', compasObjetivoAbs); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    midiClip.notes = midiClip.notes.filter((n) => { const st = Number(n.startStep) || 0; return st < inicioRoll || st >= inicioUltimoCompas + SPB_ST; });
    const seedSt = Math.imul((Math.abs(Number(state.autoComposerSongCounter) || 0) + 5), 2654435761) >>> 0;
    // perfil del redoble por canción: [pasos entre golpes] acelerando hacia el drop
    // Los perfiles SUMAN 8 (el medio compás disponible): con saltos de 4 solo cabían
    // 2-3 golpes y aquello era un fill tímido, no un redoble (medido en reproducción).
    const PERFILES_ROLL = [
      [2, 2, 1, 1, 1, 1],      // clásico: dos semicorcheas y metralla de fusas
      [4, 2, 1, 1],            // contenido: corchea, semi, dos fusas
      [2, 1, 1, 1, 1, 1, 1],   // ansioso: acelera ya desde el segundo golpe
    ];
    const perfilRoll = PERFILES_ROLL[seedSt % PERFILES_ROLL.length];
    let pasoRoll = inicioRoll;
    const finCompas = inicioUltimoCompas + SPB_ST;
    let golpe = 0;
    const mkStut = (p, st, d, v) => (typeof createMidiNote === "function"
      ? createMidiNote(p, st, d, v)
      : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    // LA SUBIDA DE OCTAVA TIENE QUE CABER (2026-10-15): si la nota redoblada + 12 pasa del techo del sinte, al
    // sonar direccion-seria la devuelve abajo y la subida no se oye. Entonces el redoble arranca una octava abajo
    // y SUBE a la nota original al final: el mismo gesto, dentro del registro. Knob: FRASE_BAJO_EL_TECHO = false.
    const subeOctava = ((seedSt >> 4) & 1) === 1;
    const canalDelLead = window.state && window.state.channels && window.state.channels[clip.trackId];
    const techoDelLead = window.FRASE_BAJO_EL_TECHO === false ? Infinity
      : (window.DireccionSeria?.techoDeLaVoz?.(canalDelLead && canalDelLead.instrument, pistaStut) ?? Infinity);
    const alturaRedoblada = Number(notaFinal.pitch);
    const subeDesdeAbajo = subeOctava && alturaRedoblada + 12 > techoDelLead && alturaRedoblada - 12 >= 48;
    for (const salto of perfilRoll) {
      if (pasoRoll >= finCompas) break;
      // la velocity CRECE hacia el drop (el redoble empuja) y la octava sube al final
      const progreso = (pasoRoll - inicioRoll) / (SPB_ST / 2);
      const vel = Math.round(70 + progreso * 45);
      const alFinal = progreso > 0.75;
      const altura = subeDesdeAbajo ? (alFinal ? alturaRedoblada : alturaRedoblada - 12)
        : alturaRedoblada + ((alFinal && subeOctava && alturaRedoblada + 12 <= techoDelLead) ? 12 : 0);
      midiClip.notes.push(mkStut(altura, pasoRoll, Math.max(1, Math.min(salto, finCompas - pasoRoll)), Math.min(120, vel)));
      pasoRoll += salto;
      golpe += 1;
    }
    if (golpe) {
      midiClip.modifiedAt = Date.now();
      if (Number.isFinite(Number(compasObjetivoAbs))) midiClip.__stutterEnCompas = Math.round(Number(compasObjetivoAbs));
    }
  }

  // FINAL DE VERDAD PARA BANDA (2026-08-11). Las canciones de banda CESABAN: la última
  // nota era una más y el tema siguiente empezaba encima. Un final real es el gesto más
  // barato armónicamente hablando: en el último compás, la banda CONGELA el acorde del
  // downbeat — las notas que arrancan en el primer tiempo se ALARGAN hasta el final del
  // compás y todo lo que venía después se calla. Sin matemática nueva: la armonía ya
  // estaba escrita, solo se sostiene. El plato lo pone run-bar en el mismo downbeat.
  function aplicarFinalDeBanda(clip, barFinalAbs) {
    // RESPETO AL TEMA (2026-09-07): el clip sellado por el motor de tema (exposición, retorno
    // literal…) no se toca — mismo trato que ThemeReprise. Ver __songThemeProtegido en song-theme.js.
    { const __mcTema = (window.midiClips && clip && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
      if (__mcTema && __mcTema.__songThemeProtegido) return; }
    const midiClip = (clip && clip.midiClipId && typeof getMidiClip === "function") ? getMidiClip(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const SPB_FIN = window.STEPS || 16;
    const startBarFin = Math.round(Number(clip.startBar) || 0);
    const rel = Math.round(Number(barFinalAbs)) - startBarFin;
    const clipBarsFin = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    if (rel < 0 || rel >= clipBarsFin) return;
    const ini = rel * SPB_FIN;
    const fin = ini + SPB_FIN;
    // ¿ya está hecho? (idempotente: una tenida que llega al final del compás)
    const yaTenidas = midiClip.notes.some((n) => (Number(n.startStep) || 0) >= ini
      && (Number(n.startStep) || 0) < ini + 4
      && ((Number(n.startStep) || 0) + (Number(n.durationSteps) || 1)) >= fin);
    const tardias = midiClip.notes.filter((n) => (Number(n.startStep) || 0) >= ini + 4 && (Number(n.startStep) || 0) < fin);
    if (yaTenidas && !tardias.length) return;
    let toco = false;
    midiClip.notes = midiClip.notes.filter((n) => {
      const st = Number(n.startStep) || 0;
      if (st >= ini + 4 && st < fin) { toco = true; return false; }   // fuera lo posterior al downbeat
      return true;
    });
    for (const n of midiClip.notes) {
      const st = Number(n.startStep) || 0;
      if (st >= ini && st < ini + 4) {
        const nuevaDur = fin - st;
        if ((Number(n.durationSteps) || 1) < nuevaDur) { n.durationSteps = nuevaDur; toco = true; }
      }
    }
    if (toco) midiClip.modifiedAt = Date.now();
  }

  // ── EL TEMA TAMBIÉN EN LOS GÉNEROS QUE NO TIENEN LEAD (2026-08-25) ────────────────
  // El motor de tema (song-theme.js) hace lo que separa "correcto" de "memorable": una
  // frase se expone, vuelve fragmentada en el build, aumentada en el peak, en eco dentro
  // del break y de recuerdo en el outro. Está completo… y se engancha DENTRO de la rama
  // del `lead` de esta misma función. Ocho familias no tienen track lead en su blueprint
  // —techno, minimal, hardtechno, industrial, gabber, acid, jungle y ambient/lofi/
  // chillout— así que nunca llegaban ahí: medido con __songThemeStats, celtic hacía 227
  // llamadas y techno UNA. Media catálogo sin nada que recordar, no por decisión
  // artística sino por dónde estaba puesto el gancho.
  //
  // La voz portadora no tiene por qué ser un lead: en techno el gancho es el STAB, en
  // acid la línea del 303 (`arp`), en hardtechno el propio BAJO y en jungle los acordes.
  // Se elige la primera pista del blueprint del género según esa prelación idiomática.
  // Quedan fuera a propósito `texture` e `instrument` cuando hacen de cama (drone sin
  // figura: meterle un tema sería negar su función) y `perc`.
  //
  // El motor trae sus propios gates —presupuesto anti-machaque por fase, nunca en dos
  // compases seguidos, snap a la escala viva— y se ancla al registro del material que ya
  // hay en el clip, así que un stab sigue sonando a stab y el bajo no se va arriba.
  // `melody` PRIMERA (revisión 2026-09-01): es la topline cantable — donde existe, el
  // tema sale de ella y no del arp (trap/hiphop capturaban del arpegio). Es el MISMO
  // track que observa la rama del lead con modelo, y eso es deliberado: si el modelo
  // escribió, los guardas de la inyección (no-consecutivos, presupuesto por sección)
  // impiden el doblado sobre el mismo clip; si el modelo arranca en frío (n-gram sin
  // servir), este enganche es la única vía de tema del género. Excluir el track aquí
  // —lo que se probó primero— dejaba a trap/drill/afrobeats sin tema con modelo frío.
  // Después, por CONTORNO: el arp de acid es la 303, el stab de industrial/gabber es el
  // gancho. `chords` va ANTES que el bajo (2026-09-01, medido con
  // tema-clips-lead-headless techno 150): con bass_synth de portadora la captura rechazó
  // 133/133 ventanas — el cuatro-al-suelo del grave es un metrónomo sin síncopa y no
  // pasa ni la dignidad melódica ni la rítmica. El gancho de club vive en DÓNDE cae el
  // stab/acorde (la voz superior, vía vozSuperiorSiEsPolifonico), no en la frase grave.
  const PRELACION_PORTADORA = ['melody', 'arp', 'synth_stab', 'keys', 'chords', 'bass_synth'];

  let portadoraCache = { genero: null, pista: null };

  function pistaPortadoraDelTema() {
    const genero = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
    if (!genero) return null;
    if (portadoraCache.genero === genero) return portadoraCache.pista;
    let pista = null;
    try {
      const blueprint = (typeof window.getAutoDjComposerTrackBlueprints === 'function')
        ? window.getAutoDjComposerTrackBlueprints(genero) : null;
      if (Array.isArray(blueprint) && blueprint.length) {
        const ids = new Set(blueprint.map((e) => String((e && e.id) || '').toLowerCase()));
        // Si el género tiene `lead`/`guitar_lead`, la rama del lead se encarga. `melody`
        // NO se excluye: queda cubierta por la prelación (primera) como red del modelo
        // frío — ver el comentario de PRELACION_PORTADORA.
        if (!ids.has('lead') && !ids.has('guitar_lead')) {
          pista = PRELACION_PORTADORA.find((id) => ids.has(id)) || null;
        }
      }
    } catch (_e) { pista = null; }
    portadoraCache = { genero, pista };
    return pista;
  }

  // Devuelve la voz superior (nota más aguda por ataque) si el clip es polifónico; el
  // mismo array si ya era una línea. Sin mutar nada: es una VISTA para la captura.
  function vozSuperiorSiEsPolifonico(notas) {
    if (!Array.isArray(notas) || notas.length < 4) return notas;
    const porAtaque = new Map();
    for (const n of notas) {
      if (!n || !Number.isFinite(Number(n.pitch))) continue;
      const paso = Math.round(Number(n.startStep) || 0);
      const previa = porAtaque.get(paso);
      if (!previa || Number(n.pitch) > Number(previa.pitch)) porAtaque.set(paso, n);
    }
    if (porAtaque.size === notas.length) return notas;   // monofónico: nada que extraer
    return [...porAtaque.values()].sort((a, b) => Number(a.startStep) - Number(b.startStep));
  }

  function aplicarTemaEnPortadora(clip) {
    if (!clip || typeof window.observeSongThemeLeadClip !== 'function') return;
    const pista = pistaPortadoraDelTema();
    if (!pista || String(clip.trackId || '').toLowerCase() !== pista) return;
    const midiClip = window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    // Una reprise no se re-observa: sus notas YA SON el tema volviendo (mismo motivo que
    // en la rama del lead — observarla lo re-capturaría sobre sí mismo).
    if (/ThemeReprise/.test(String(midiClip.__compositionTrace?.generator || ''))) return;
    const meta = {
      startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
      durationBars: Math.max(1, Math.round(Number(clip.durationBars) || 1)),
      // La raíz por compás viajaba solo por el enganche estático retirado; sin ella la
      // reprise pierde la transposición al acorde del compás destino.
      chordRootPerBar: midiClip.__chordRootPerBar,
    };
    // LA VOZ DE ARRIBA ES LA MELODÍA (2026-08-25, medido con
    // scripts/eval/tema-clips-lead-headless.js techno 150: 334 llamadas al motor —el
    // enganche funcionaba— pero `sinTema: 211` e `hist: []`, o sea que la CAPTURA
    // rechazaba todo el material). El motivo: las portadoras de techno y jungle son
    // `chords`, y un clip de acordes es POLIFÓNICO — 45 notas en dos compases. El filtro
    // de dignidad pide una línea de 4-8 notas con contorno, y con las tríadas apiladas ve
    // saltos de 3ª y 5ª donde no hay melodía ninguna.
    // Lo que el oído sigue en una secuencia de acordes es la voz SUPERIOR: la nota más
    // aguda de cada ataque. Se le ofrece esa vista al observador —solo para CAPTURAR, la
    // inyección sigue operando sobre el clip real— y así el tema sale de la línea que
    // realmente se percibe. Si esa voz tampoco tiene contorno digno, el filtro la rechaza
    // igual y el género se queda sin tema: eso es correcto, no un fallo.
    const notasParaCaptura = vozSuperiorSiEsPolifonico(midiClip.notes);
    window.observeSongThemeLeadClip(notasParaCaptura, meta);
    if (typeof window.applySongThemeAudible === 'function'
        && window.applySongThemeAudible(midiClip, meta)) {
      if (typeof normalizeMidiClipNotePositionsInClip === 'function') {
        normalizeMidiClipNotePositionsInClip(midiClip);
      }
      midiClip.modifiedAt = Date.now();
    }
  }

  // EL GANCHO QUE VUELVE (2026-09-04) se podó el 2026-10-13: opt-in desde el mismo 09-04 («repite un par de frases y
  // cambia»: la figura volvía cada compás) y nadie lo encendió en 40 días. La memoria del solista la ponen hoy el tema
  // (ThemeReprise, PartituraDeCancion) y PeriodoDelSolista. Está en la historia de git si se quiere retomar.

  window.AcabadoTemaYGancho = {
    aplicarStutterPreDrop,
    aplicarFinalDeBanda,
    pistaPortadoraDelTema,
    vozSuperiorSiEsPolifonico,
    aplicarTemaEnPortadora,
  };
})();
