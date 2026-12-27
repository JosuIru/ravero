/**
 * QUIEN ACOMPAÑA CEDE ANTE EL TEMA — la nota tenida del acompañamiento que muerde a semitono la melodía se aparta (2026-12-23).
 * Cuelga de window.MelodicoSecundario, sin global nuevo: la llama conducirLaSegundaVoz al final de la cadena, tras la
 * sección que vuelve. Otro género con el mismo roce se añade a QUIEN_CEDE_ANTE_EL_TEMA.
 */
(function () {
  'use strict';

  // QUIEN ACOMPAÑA CEDE ANTE EL TEMA (2026-12-23, censo ROCE-TENIDO). Dos voces correctas contra el acorde pueden morderse:
  //   · edm festival (9 de 55 compases): el tema se queda en la cuarta (Sol sobre Re) y la segunda voz sostiene la tercera
  //     (Fa♯). La nota larga va a la nota del acorde más cercana que no roza.
  //   · hiphop cloud (12 de 42): el loop sostiene la séptima (Si) bajo el Do largo de la melodía. BoomBapLoop ya la quita, pero
  //     SeccionQueVuelve repone la primera vuelta, escrita antes de que hubiera melodía. Aquí se va solo esa nota de color; la
  //     que dice qué acorde es se agacha. Probado y descartado: que el loop no vuelva (adelgazaba acordes que no chocaban).
  // Solo cuenta el roce que se QUEDA (una negra o más). Se mira al escribir cualquiera de las dos pistas: el tema puede
  // llegar después. Va tras la sección que vuelve, así que la memoria de la sección guarda el acorde entero.
  const PASOS_DE_ROCE_TENIDO = 4;
  const QUIEN_CEDE_ANTE_EL_TEMA = {
    edm: { tema: 'lead', acompana: 'instrument', generador: /./, papel: /^secondary-pad/, ceder: moverALaNotaLibre },
    hiphop: { tema: 'melody', acompana: 'chords', generador: /BoomBapLoop/, papel: /./, ceder: quitarElColor },
  };
  const claseDe = (altura) => ((Math.round(altura) % 12) + 12) % 12;
  const pasosDelCompas = () => Number(window.STEPS);
  const midiDelClip = (clip) => (clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null);
  const compasesDelClip = (clip) => {
    const desde = Math.round(Number(clip.startBar) || 0);
    return { desde, hasta: desde + Math.max(1, Math.round(Number(clip.durationBars) || 1)) };
  };
  const clipsQueSolapan = (pista, clip) => {
    const { desde, hasta } = compasesDelClip(clip);
    return (typeof window.getClipsForTrack === 'function' ? (window.getClipsForTrack(pista) || []) : [])
      .filter((otro) => compasesDelClip(otro).desde < hasta && compasesDelClip(otro).hasta > desde);
  };
  const muerdeASemitono = (alturaA, alturaB) => [1, 13].includes(Math.abs(Math.round(alturaA) - Math.round(alturaB)));

  function cederAnteElTema(clip) {
    const reparto = QUIEN_CEDE_ANTE_EL_TEMA[String((window.state || {}).autoComposerGenre || '').toLowerCase()];
    if (!clip || !reparto) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (pista === reparto.tema) clipsQueSolapan(reparto.acompana, clip).forEach((clipQueAcompana) => apartarDelTema(clipQueAcompana, reparto));
    else if (pista === reparto.acompana) apartarDelTema(clip, reparto);
  }

  function apartarDelTema(clip, reparto) {
    const traza = clip.__compositionTrace || {};
    const midiClip = midiDelClip(clip);
    const raices = midiClip && Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : [];
    if (!raices.length || !Array.isArray(midiClip.notes) || !reparto.papel.test(String(traza.role || '')) || !reparto.generador.test(String(traza.generator || ''))) return;
    const tema = notasDelTemaBajo(clip, reparto.tema);
    const quitadas = new Set();
    let apartadas = 0;
    for (const nota of midiClip.notes) {
      const solape = (delTema) => Math.min(Number(nota.startStep) + Number(nota.durationSteps), delTema.hasta) - Math.max(Number(nota.startStep), delTema.desde);
      const aLaVez = tema.filter((delTema) => solape(delTema) >= 1);
      if (!aLaVez.some((delTema) => solape(delTema) >= PASOS_DE_ROCE_TENIDO && muerdeASemitono(delTema.altura, nota.pitch))) continue;
      const raiz = Number(raices[Math.max(0, Math.min(raices.length - 1, Math.floor(Number(nota.startStep) / pasosDelCompas())))]);
      if (!Number.isFinite(raiz)) continue;
      const calidad = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, 3, 10);
      const clasesDelAcorde = new Set([0, calidad.tercera, calidad.quinta].map((intervalo) => claseDe(raiz + intervalo)));
      if (reparto.ceder(nota, aLaVez, clasesDelAcorde, quitadas)) apartadas += 1;
    }
    if (quitadas.size) midiClip.notes = midiClip.notes.filter((nota) => !quitadas.has(nota));
    if (apartadas) window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
  }

  // Las notas del tema que suenan sobre el clip, en los pasos del clip.
  function notasDelTemaBajo(clip, pistaDelTema) {
    return clipsQueSolapan(pistaDelTema, clip).flatMap((clipDelTema) => {
      const desfase = (compasesDelClip(clipDelTema).desde - compasesDelClip(clip).desde) * pasosDelCompas();
      return ((midiDelClip(clipDelTema) || {}).notes || []).map((nota) => {
        const desde = Number(nota.startStep) + desfase;
        return { altura: Math.round(Number(nota.pitch)), desde, hasta: desde + Number(nota.durationSteps) };
      });
    });
  }

  // Sin segundas: ni la menor que se quita ni la mayor, que contra el tema tenido también ensucia.
  function moverALaNotaLibre(nota, aLaVez, clasesDelAcorde) {
    const altura = Math.round(Number(nota.pitch));
    const libre = (candidata) => clasesDelAcorde.has(claseDe(candidata))
      && aLaVez.every((delTema) => ![1, 2, 13].includes(Math.abs(delTema.altura - candidata)));
    const destino = [1, 2, 3, 4, 5, 6, 7].flatMap((distancia) => [altura - distancia, altura + distancia]).find(libre);
    if (!Number.isFinite(destino)) return false;
    nota.pitch = destino;
    return true;
  }

  const INTENSIDAD_DE_QUIEN_CEDE = 22;
  function quitarElColor(nota, aLaVez, clasesDelAcorde, quitadas) {
    if (!clasesDelAcorde.has(claseDe(nota.pitch))) { quitadas.add(nota); return true; }
    if (Number(nota.velocity) <= INTENSIDAD_DE_QUIEN_CEDE) return false;
    nota.velocity = INTENSIDAD_DE_QUIEN_CEDE;
    return true;
  }

  if (window.MelodicoSecundario) Object.assign(window.MelodicoSecundario, { cederAnteElTema });
})();
