/**
 * EL SOLO ESCUCHA AL RIFF — la regla de las notas largas del solo de metal y hard rock contra lo que toca la rítmica
 * (2026-12-16). Sale de fuerte-es-acorde.js (pasaba de su tope) y cuelga de window.FuerteEsAcorde, sin global nuevo:
 * FuerteEsAcorde.aplicar la llama en la revisión de tenidas, refresh-managed-clip-midi tras restaurar la foto del solista y
 * run-bar-maintenance cuando la rítmica (o el solo) se ha reescrito después. El porqué, en el comentario de abajo.
 */
(function () {
  'use strict';

  const PASOS_DE_NOTA_TENIDA = 4;
  const contadores = { cortadas: 0, posadas: 0 };
  function pc(altura) { return ((Math.round(altura) % 12) + 12) % 12; }
  function pasosPorCompas() { return window.STEPS || 16; }

  // EL SOLO ESCUCHA AL RIFF, NO A LA PROGRESIÓN (2026-12-16, el usuario: «metal y hard rock, a veces parece que llegan a
  // desentonar entre guitarras»). El riff de la rítmica sube medio tono a mitad de compás —Mi→Fa, Do→Do♯, Re→Re♯: el ♭II
  // de los riffs pesados— y el solo se escribe contra el acorde del compás, que no se entera. Espiado en hardrock
  // medio-tiempo-pesado: Si de 5 pasos contra el Re♯-La♯ de la rítmica, La de 7 contra Do♯-Sol♯; solo×rítmica con un 41 %
  // de los pasos en 2.ª, tritono o 7.ª. Con las dos guitarras saturadas eso no suena a tensión: suena desafinado. Aquí,
  // la nota larga del solo (≥ 4 pasos) que muerde a semitono una nota que la rítmica toca A LA VEZ: si el roce empieza
  // después, la nota se corta ahí (el solista suelta antes del cambio); si empieza con ella, se posa en la nota del
  // power chord más cercana que no muerda. Solo metal y hard rock, solo guitar_lead.
  const GENEROS_DE_SOLO_SOBRE_RIFF = /^(metal|hardrock)$/;
  function posarElSoloSobreElRiff(clip, midiClip, pista, genero) {
    if (pista !== 'guitar_lead' || !GENEROS_DE_SOLO_SOBRE_RIFF.test(genero)) return;
    const spb = pasosPorCompas();
    const riff = window.GuitarrasDeClip?.notasDeLaRitmicaCompasACompas?.(clip, Math.round(Number(clip.startBar) || 0), spb);
    midiClip.__riffEscuchado = versionDelRiffBajo(clip);
    if (!riff || !riff.length) return;
    const tramos = riff.map((nota) => {
      const desde = Math.round(Number(nota.startStep) || 0);
      return { desde, hasta: desde + Math.max(1, Math.round(Number(nota.durationSteps ?? nota.duration) || 1)), clase: pc(nota.pitch) };
    });
    const muerde = (claseA, claseB) => { const distancia = Math.abs(claseA - claseB); return distancia === 1 || distancia === 11; };
    // Primer paso en que la rítmica toca algo a semitono de `altura` dentro de [desde, hasta), o null.
    const primerRoce = (altura, desde, hasta) => {
      let primero = null;
      for (const tramo of tramos) {
        if (tramo.hasta <= desde || tramo.desde >= hasta || !muerde(pc(altura), tramo.clase)) continue;
        const empieza = Math.max(desde, tramo.desde);
        if (primero === null || empieza < primero) primero = empieza;
      }
      return primero;
    };
    let movidas = 0;
    for (const nota of midiClip.notes) {
      const altura = Math.round(Number(nota && nota.pitch));
      const duracion = Math.round(Number(nota && (nota.durationSteps ?? nota.duration)) || 1);
      if (!Number.isFinite(altura) || duracion < PASOS_DE_NOTA_TENIDA) continue;
      const desde = Math.round(Number(nota.startStep) || 0);
      const hasta = desde + duracion;
      const roce = primerRoce(altura, desde, hasta);
      if (roce === null) continue;
      if (roce >= desde + 2) { fijarDuracion(nota, roce - desde); movidas += 1; contadores.cortadas += 1; continue; }
      // El roce empieza con la nota: a la nota del power chord que suena en su arranque, la más cercana que no muerda.
      const clasesDelArranque = new Set(tramos.filter((tramo) => tramo.desde <= desde + 1 && tramo.hasta > desde).map((tramo) => tramo.clase));
      let destino = null;
      for (const distancia of [1, 2, 3, 4]) {
        for (const candidata of [altura - distancia, altura + distancia]) {
          if (destino === null && clasesDelArranque.has(pc(candidata)) && primerRoce(candidata, desde, desde + 2) === null) destino = candidata;
        }
      }
      if (destino === null) continue;
      nota.pitch = destino;
      const roceDespues = primerRoce(destino, desde, hasta);
      if (roceDespues !== null) fijarDuracion(nota, Math.max(2, roceDespues - desde));
      contadores.posadas += 1;
      movidas += 1;
    }
    if (movidas) midiClip.modifiedAt = Date.now();
    // La foto que el final de la cadena restaura (SolistaDeMetal) lleva ya la nota posada: si no, la restauración la deshacía.
    if (movidas && Array.isArray(midiClip.__notasDelRiffDeBanda)) midiClip.__notasDelRiffDeBanda = midiClip.notes.map((nota) => ({ ...nota }));
    midiClip.__soloEscuchado = Number(midiClip.modifiedAt) || 0;
  }
  // LA RÍTMICA SE REESCRIBE DESPUÉS (medido en thrash: el riff del compás 24 se reescribió 2 min después de la última
  // revisión del solo, y el roce volvió). El solo guarda la versión del riff que escuchó y la suya; el mantenimiento de cada compás
  // (run-bar-maintenance) le pregunta a `riffCambiadoBajo` y, si la rítmica es más nueva, lo vuelve a posar con `escucharAlRiff`.
  function versionDelRiffBajo(clip) {
    const desde = Number(clip.startBar) || 0;
    const hasta = desde + Math.max(1, Math.round(Number(clip.durationBars) || 1));
    let version = 0;
    for (const otro of (typeof window.getClipsForTrack === 'function' ? (window.getClipsForTrack('guitar_rhythm') || []) : [])) {
      const otroDesde = Number(otro.startBar) || 0;
      if (otroDesde >= hasta || otroDesde + Math.max(1, Math.round(Number(otro.durationBars) || 1)) <= desde) continue;
      const midiOtro = otro.midiClipId && window.midiClips ? window.midiClips[otro.midiClipId] : null;
      version = Math.max(version, Number(midiOtro && midiOtro.modifiedAt) || 0);
    }
    return version;
  }
  function riffCambiadoBajo(clip) {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (!clip || String(clip.trackId || '').toLowerCase() !== 'guitar_lead' || !GENEROS_DE_SOLO_SOBRE_RIFF.test(genero)) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    const version = versionDelRiffBajo(clip);
    // …o el propio solo, reescrito por un camino que no pasa por revisarTenidas (power: SolistaDeMetal).
    return version > 0 && (version !== (Number(midiClip.__riffEscuchado) || 0) || (Number(midiClip.modifiedAt) || 0) !== (Number(midiClip.__soloEscuchado) || 0));
  }
  function escucharAlRiff(clip) {
    const midiClip = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes)) return;
    posarElSoloSobreElRiff(clip, midiClip, String(clip.trackId || '').toLowerCase(), String((window.state || {}).autoComposerGenre || '').toLowerCase());
  }
  function fijarDuracion(nota, pasos) {
    if (nota.durationSteps !== undefined) nota.durationSteps = pasos;
    if (nota.duration !== undefined) nota.duration = pasos;
    if (nota.durationSteps === undefined && nota.duration === undefined) nota.durationSteps = pasos;
  }

  function stats() { return { ...contadores }; }

  if (window.FuerteEsAcorde) Object.assign(window.FuerteEsAcorde, { posarElSoloSobreElRiff, riffCambiadoBajo, escucharAlRiff, statsDelSoloSobreElRiff: stats });
})();
