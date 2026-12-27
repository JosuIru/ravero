/**
 * IDIOMAS CRUZADOS — la técnica de un instrumento aplicada a otro (horizonte 2 del informe
 * "Sala de escucha", docs/informe-caras-2026-09-09.html).
 * ============================================================================
 * LA VENTAJA QUE YA TENÍAMOS Y NO USÁBAMOS. El motor guarda la TÉCNICA separada del TIMBRE: el
 * meend del sitar, el enclosure cromático manouche, el roll del whistle celta y el portamento
 * del maqam son funciones que reescriben notas, no sonidos. Cada una vive detrás de una puerta
 * por género — `if (!GENEROS.test(genre)) return` — y todas aceptan el género como parámetro.
 * O sea: se pueden invocar desde otro sitio. Eso permite tocar lo que ningún músico humano puede,
 * porque nadie estudia sitar y supersaw a la vez: un lead de synthwave que rodea sus notas como
 * manouche, un 808 de trap que se desliza como un oud.
 *
 * CÓMO NO CONVERTIRLO EN UN CHISTE. Un cruce mal puesto suena a feria, que es justo lo contrario
 * de la dirección del proyecto. Tres frenos:
 *   1. Los cruces son CURADOS, no sorteados: cada uno está elegido porque la técnica y la familia
 *      comparten algo real (el cromatismo manouche y el stab de club son los dos ataque y
 *      resolución; el meend y el 808 con glide son el mismo gesto con distinto instrumento).
 *   2. UNA canción de cada cuatro, y determinista: la misma canción trae siempre el mismo cruce.
 *   3. Solo en la voz principal y solo en el CLÍMAX: es un momento, no un color permanente.
 * Cada cruce deja marca en TrazaDeGestos ('cruce:<técnica>'), así se puede ver qué pasó.
 *
 * Knobs: window.IDIOMAS_CRUZADOS = false · IDIOMAS_CRUZADOS_PROB (0..1, def 0,25).
 * Diagnóstico: window.IdiomasCruzados.estado().
 */
(function () {
  'use strict';

  // familia del colchón → { tecnica, generoDueño, por qué }. Solo cruces con parentesco real.
  const CRUCES = {
    // El enclosure manouche rodea la nota de destino por arriba y por abajo antes de llegar: es
    // ataque y resolución, lo mismo que hace un stab de club. Sobre un pluck suena a bebop, no a
    // gitano — y esa es la gracia.
    club: { tecnica: 'manouche', dueno: 'gypsyswing' },
    trance: { tecnica: 'manouche', dueno: 'gypsyswing' },
    // El meend (deslizamiento entre notas) es el mismo gesto que el glide del 808 que el urbano ya
    // usa en el bajo. Llevarlo a la voz principal le da el cante que le falta al hook.
    urbano: { tecnica: 'meend', dueno: 'arabic' },
    // El roll celta (nota de adorno rapidísima antes del tiempo) sobre una guitarra de banda es lo
    // que hace un guitarrista folk-rock. Parentesco directo.
    rock: { tecnica: 'roll-celta', dueno: 'celtic' },
    pop: { tecnica: 'roll-celta', dueno: 'celtic' },
    // El groove también viene del cromatismo: el enclosure sobre un metal de soul es un giro bebop.
    groove: { tecnica: 'manouche', dueno: 'gypsyswing' },
  };

  const PISTAS_PRINCIPALES = /^(lead|melody|guitar_lead|instrument|brass)$/;
  const contadores = { cruces: 0, porTecnica: {} };
  let hechoEnCancion = { cancion: null, hecho: false };

  function hash(texto) {
    let h = 0;
    const t = String(texto || '');
    for (let i = 0; i < t.length; i += 1) h = (Math.imul(h, 31) + t.charCodeAt(i)) >>> 0;
    return h;
  }

  /** El cruce que le toca a esta canción, o null si no le toca ninguno. */
  // ¿Tiene este género un cruce posible? (lo pregunta el plan de canción antes de repartirle la idea `cruce`).
  function cruceDelGenero(genero) {
    if (window.IDIOMAS_CRUZADOS === false) return null;
    const familia = (window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.familiaDe === 'function')
      ? window.ColchonPorExcepcion.familiaDe(genero) : null;
    const cruce = familia && CRUCES[familia];
    if (!cruce) return null;
    // Los géneros dueños de la técnica no se cruzan consigo mismos.
    if (String(genero || '').toLowerCase() === cruce.dueno) return null;
    return cruce;
  }

  function cruceDeLaCancion(genero, cancion) {
    const cruce = cruceDelGenero(genero);
    if (!cruce) return null;
    // LA CARTA DE LA CANCIÓN (2026-10-15): donde el plan reparte la idea del cuerpo, el cruce es SU idea (siempre)
    // o no suena. Sin carta, el dado de siempre.
    const ideaDelCuerpo = window.PlanDeCancion?.actual?.()?.ideaDelCuerpo || null;
    if (ideaDelCuerpo) return ideaDelCuerpo === 'cruce' ? cruce : null;
    const prob = Number.isFinite(Number(window.IDIOMAS_CRUZADOS_PROB))
      ? Math.max(0, Math.min(1, Number(window.IDIOMAS_CRUZADOS_PROB))) : 0.25;
    const dado = (hash(String(genero) + '|' + cancion) % 1000) / 1000;
    return dado < prob ? cruce : null;
  }

  function aplicar(clip) {
    if (window.IDIOMAS_CRUZADOS === false || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS_PRINCIPALES.test(pista)) return;
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const cancion = Math.abs(Math.round(Number(st.autoComposerSongCounter) || 0));
    // Solo en el clímax: es un momento, no un color permanente.
    const fase = String(st.autoComposerMacroPhase || '').toLowerCase();
    if (!/^(peak|final|drop|chorus)$/.test(fase)) return;
    // …Y solo si ahí la voz principal ES la protagonista (2026-11-07, F3 retiro 4): en el final de funk el lead tiene papel
    // `responde` (contesta en los huecos, con la cola de su frase y 3 golpes por compás) y el rodeo manouche le volvía a
    // meter notas que el director de frase quitaba después (disco-funk: 16 por canción). Una voz que contesta no se luce.
    const compasDelCruce = Math.round(Number(clip.startBar) || 0);
    const faseDelCompas = typeof window.getAutoComposerPhaseAtBar === 'function' ? String(window.getAutoComposerPhaseAtBar(compasDelCruce)?.key || fase) : fase;
    const papelDeLaVoz = String(window.DirectorMusical?.papelDe?.(genero, faseDelCompas, pista) || '').toLowerCase();
    if (/^(responde|acompana|acompaña|colchon|colchón|descansa)$/.test(papelDeLaVoz)) return;
    const cruce = cruceDeLaCancion(genero, cancion);
    if (!cruce) return;
    // Con carta de canción (I3, 2026-10-15): solo en el pico de su idea, no en todos los clímax (en todos dejaba de
    // ser un momento, y en el primero pisaba la carta de llegada).
    const picoDeLaIdea = window.PlanDeCancion?.actual?.()?.ideaPico || null;
    if (picoDeLaIdea) {
      const compasDelClip = typeof window.normalizarCompasAlRelojMusical === 'function'
        ? window.normalizarCompasAlRelojMusical(Math.round(Number(clip.startBar) || 0)) : Math.round(Number(clip.startBar) || 0);
      // Basta con que el clip TOQUE el pico (en urbano los clips son largos y empiezan antes: con «empieza dentro»
      // el cruce no entraba nunca — IDEA-MUDA en hiphop y reggaeton, I6).
      const ultimoCompasDelClip = compasDelClip + Math.max(1, Math.round(Number(clip.durationBars) || 1)) - 1;
      if (ultimoCompasDelClip < picoDeLaIdea.desde || compasDelClip > picoDeLaIdea.hasta) return;
    }
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 3) return;
    if (midiClip.__songThemeProtegido) return;
    if (midiClip.__idiomaCruzado) return;   // una vez por clip

    const semilla = cancion * 31 + hash(pista);
    let hecho = false;
    try {
      if (cruce.tecnica === 'manouche' && typeof window.applyGypsySwingIdiom === 'function') {
        window.applyGypsySwingIdiom(midiClip, { genre: cruce.dueno, seed: semilla });
        hecho = true;
      } else if (cruce.tecnica === 'meend' && typeof window.applyMaqamIdiom === 'function') {
        hecho = window.applyMaqamIdiom(midiClip, { genre: cruce.dueno, seed: semilla, stepsPerBar: window.STEPS || 16 }) !== false;
      } else if (cruce.tecnica === 'roll-celta' && typeof window.applyCeltaIdiom === 'function') {
        // soloOrnamentos: el cruce adorna el lead del género; sin él, applyCeltaIdiom escribía un reel encima.
        window.applyCeltaIdiom(midiClip, { genre: cruce.dueno, seed: semilla, stepsPerBar: window.STEPS || 16, barIndex: Math.round(Number(clip.startBar) || 0), soloOrnamentos: true });
        hecho = true;
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'IdiomasCruzados.' + cruce.tecnica); return; }
    if (!hecho) return;
    midiClip.__idiomaCruzado = cruce.tecnica;
    midiClip.modifiedAt = Date.now();
    if (hechoEnCancion.cancion !== cancion) { hechoEnCancion = { cancion, hecho: true }; }
    contadores.cruces += 1;
    contadores.porTecnica[cruce.tecnica] = (contadores.porTecnica[cruce.tecnica] || 0) + 1;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('cruce:' + cruce.tecnica, 'idiomas-cruzados', { pista, compas: typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(Math.round(Number(clip.startBar) || 0)) : Math.round(Number(clip.startBar) || 0) }); }
    catch (e) { window.RedDeFallos?.avisar(e, 'IdiomasCruzados.traza'); }
  }

  function estado() {
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const cancion = Math.abs(Math.round(Number(st.autoComposerSongCounter) || 0));
    return Object.assign({
      activo: window.IDIOMAS_CRUZADOS !== false,
      genero,
      cruceDeEstaCancion: cruceDeLaCancion(genero, cancion),
    }, contadores);
  }

  window.IdiomasCruzados = { aplicar, cruceDeLaCancion, puedeCruzar: (genero) => Boolean(cruceDelGenero(genero)), estado, CRUCES };
})();
