/**
 * DEEJAY INSTRUMENTAL — el hueco del toaster, ocupado por quien puede.
 * ============================================================================
 * EL PROBLEMA, QUE YA VENÍA DE ANTES (el usuario, 2026-09-09: «raggamuffin me SIGUE sonando muy
 * pobre»; y en julio: «hay momentos que se queda casi vacío»). El plan de capas ya se revisó
 * entonces y su comentario contiene el diagnóstico correcto, que no se llegó a resolver:
 *
 *     «El instrumental de ragga ES escaso a propósito —los skanks reducidos a destellos
 *      rítmicos cortos que dejan sitio al deejay—, pero ese sitio lo ocupa una VOZ que aquí
 *      no existe. Sin toaster, la escasez idiomática se convierte en silencio a secas.»
 *
 * Aquello se arregló a medias: se dejó cantar al hook en el groove. Pero el hook canta MELODÍAS,
 * y un deejay no canta: rapea a media altura, repite la misma nota, empuja el contratiempo y
 * suelta la sílaba. Por eso el hueco seguía notándose aunque hubiera una capa sonando dentro.
 *
 * QUÉ HACE. Reescribe la voz principal del ragga con el fraseo de un toaster, sin añadir NI UNA
 * capa (nada nuevo que renderizar, coste de CPU cero — la queja es de contenido, no de densidad):
 *   · dos o tres alturas nada más, en registro medio: el deejay habla, no hace melodía;
 *   · notas CORTAS y muchas, silábicas, con la sílaba cayendo en el contratiempo, que es donde
 *     empuja el ragga;
 *   · la misma célula repetida con una variación al final de cada dos compases (la respuesta);
 *   · y una nota larga de remate al cierre de la frase: el "¡yes!" del final.
 *
 * Solo en raggamuffin y solo en la voz que ya tenía el sitio (melody/hook/lead): no ocupa el de
 * nadie más, y en el break se mantiene fuera porque ahí el vacío es idiomático (el corte
 * bass-and-drum del dub, que sí es el gesto).
 *
 * CADA CANCIÓN, SU FLOW (2026-12-27): la rejilla de sílabas era UNA (0-3-5-8-9-12-14) para todas; medido en seis canciones
 * seguidas, sonaba en las seis y en más de un tercio de sus compases. Ver flowDeLaCancion.
 *
 * Knob: window.DEEJAY_INSTRUMENTAL = false.
 * Diagnóstico: window.DeejayInstrumental.estado().
 */
(function () {
  'use strict';

  const GENEROS = /^(raggamuffin|dancehall|ragga)$/;
  const VOCES = /^(melody|hook|lead)$/;
  const contadores = { clips: 0, notas: 0 };

  function hash(texto) {
    let h = 0;
    const t = String(texto || '');
    for (let i = 0; i < t.length; i += 1) h = (Math.imul(h, 31) + t.charCodeAt(i)) >>> 0;
    return h;
  }

  function enLaEscalaViva() {
    const estado = window.state || {};
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (!Array.isArray(intervalos) || !intervalos.length || !Number.isFinite(tonica)) return () => true;
    const clases = new Set(intervalos.map((intervalo) => (((tonica + intervalo) % 12) + 12) % 12));
    return (altura) => clases.has(((altura % 12) + 12) % 12);
  }

  // Medio compás de arranque (cae en el uno) y tres remates: la llamada, la respuesta —misma cabeza, otra cola— y, en el
  // estribillo, otra cabeza. Semicorcheas; cada mitad lleva al menos una sílaba fuera del pulso, que es donde empuja el ragga.
  const CABEZAS = [[0, 3, 5], [0, 2, 3, 6], [0, 1, 3, 5], [0, 3, 6], [0, 2, 5, 7], [0, 1, 2, 5], [0, 3, 4, 6], [0, 2, 3, 5, 6], [0, 1, 3, 6, 7], [0, 3, 5, 6]];
  const COLAS = [[8, 9, 12, 14], [8, 11, 12, 14], [9, 10, 13], [8, 10, 11, 14], [8, 11, 13], [9, 12, 13, 14], [8, 9, 11, 14], [10, 11, 12, 14], [8, 10, 13], [9, 11, 12], [8, 9, 10, 13]];
  function flowDeLaCancion(genero, cancion, enElEstribillo) {
    const azar = window.Semillas ? window.Semillas.azar('flow-del-deejay', genero, cancion) : () => 0;
    const baraja = (lista) => { const resto = lista.slice(); return () => resto.splice(Math.floor(azar() * resto.length) % resto.length, 1)[0]; };
    const cabeza = baraja(CABEZAS);
    const cola = baraja(COLAS);
    const estrofa = { cabeza: cabeza(), llamada: cola(), respuesta: cola() };
    const estribillo = { cabeza: cabeza(), llamada: cola(), respuesta: estrofa.respuesta };
    const flow = enElEstribillo ? estribillo : estrofa;
    return [flow.cabeza.concat(flow.llamada), flow.cabeza.concat(flow.respuesta)];
  }

  function aplicar(clip) {
    if (window.DEEJAY_INSTRUMENTAL === false || !clip) return;
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    if (!GENEROS.test(genero)) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!VOCES.test(pista)) return;
    // En el break manda el silencio: el corte bass-and-drum es EL gesto del dub, no un bache.
    const fase = String(st.autoComposerMacroPhase || '').toLowerCase();
    if (/break|intro|outro/.test(fase)) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    if (midiClip.__songThemeProtegido) return;   // si el tema manda aquí, no se pisa

    const spb = Math.max(8, Math.round(Number(window.STEPS) || 16));
    const compases = Math.max(1, Math.round((Number(clip.durationBars) || 1)));
    const cancion = Number(st.autoComposerSongCounter) || 0;
    // La fase del CLIP: los clips se escriben por delante de lo que suena.
    const faseDelClip = String(window.getAutoComposerPhaseAtBar?.(Math.round(Number(clip.startBar) || 0))?.key || fase);
    const flow = flowDeLaCancion(genero, cancion, /^(peak|drop|final)$/.test(faseDelClip));

    // Las alturas salen de lo que ya había escrito (respeta armonía y escala vivas): la nota más
    // grave de la voz como eje —el deejay habla abajo— y un vecino por encima para la respuesta.
    // Una nota de paso cromática vale de paso, no de eje: el deejay la recitaba catorce veces (2026-12-26, juez de caras:
    // ROZA en gunman, el Fa♯ contra Sol menor). El eje y la respuesta salen de las notas que están en la escala.
    const escritas = midiClip.notes.map((n) => Math.round(Number(n.pitch)))
      .filter((p) => Number.isFinite(p)).sort((a, b) => a - b);
    const deLaEscala = escritas.filter(enLaEscalaViva());
    const alturas = deLaEscala.length ? deLaEscala : escritas;
    if (!alturas.length) return;
    const eje = alturas[Math.floor(alturas.length * 0.3)];
    const arriba = alturas.find((p) => p > eje) || [eje + 2, eje + 3, eje + 1].find(enLaEscalaViva()) || (eje + 3);

    const semilla = hash(pista + '|' + genero + '|' + Math.round(Number(clip.startBar) || 0) + '|' + cancion);
    const nuevas = [];
    for (let bar = 0; bar < compases; bar += 1) {
      const desde = bar * spb;
      const esRespuesta = bar % 2 === 1;   // la segunda frase contesta
      const pasos = flow[bar % 2].filter((paso) => paso < spb);
      pasos.forEach((paso, i) => {
        const ultima = i === pasos.length - 1;
        // Casi todo en el eje: la repetición ES el fraseo. La variación llega al final.
        const subeAqui = ultima && esRespuesta;
        const pitch = subeAqui ? arriba : ((hash(semilla + bar * 31 + i) % 5 === 0) ? arriba : eje);
        const dur = ultima ? Math.max(2, spb - paso) : 1;   // remate largo, sílabas cortas
        const acento = (paso % 2 === 1) ? 96 : 76;          // el contratiempo empuja
        nuevas.push(typeof window.createMidiNote === 'function'
          ? window.createMidiNote(pitch, desde + paso, dur, acento)
          : { pitch, startStep: desde + paso, durationSteps: dur, velocity: acento, selected: false });
      });
    }
    if (!nuevas.length) return;
    midiClip.notes = nuevas;
    midiClip.modifiedAt = Date.now();
    contadores.clips += 1;
    contadores.notas += nuevas.length;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('deejay', 'deejay-instrumental', pista); }
    catch (e) { window.RedDeFallos?.avisar(e, 'DeejayInstrumental.traza'); }
  }

  function estado() {
    const st = window.state || {};
    return Object.assign({
      activo: window.DEEJAY_INSTRUMENTAL !== false,
      genero: String(st.autoComposerGenre || ''),
      aplicaAqui: GENEROS.test(String(st.autoComposerGenre || '').toLowerCase()),
    }, contadores);
  }

  window.DeejayInstrumental = { aplicar, estado };
})();
