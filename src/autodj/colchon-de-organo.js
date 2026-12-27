/**
 * COLCHÓN DE ÓRGANO — el órgano sinfónico SOSTIENE el acorde, no dobla la melodía (2026-10-07)
 * ============================================================================
 * El usuario: «en clásica se oye mucho el órgano pero no el piano clásico». Medido: la pista
 * `organ` de classical/orchestral (el órgano sinfónico que entró el 2026-08-23 como «colchón
 * sostenido que no compite con la cuerda») NO tenía escritor: caía a ClipNotes, la copia
 * transpuesta de la melodía. Un órgano de tubos doblando al violín nota a nota, a 0,52 de
 * fader y con notas largas, es lo que más se oye de la orquesta; el piano, con sus bloques
 * cortos a 0,49, queda detrás.
 *
 * Aquí el órgano hace lo que se le pidió: tónica, tercera y quinta del acorde del compás,
 * TENIDAS (una sola nota por cambio de raíz, como el bordón del maqam: re-atacar cada compás
 * sería un pulso, no un colchón), registro medio-grave (48-64, debajo de la cuerda y del
 * solista) y velocidad contenida que baja en intro, break y outro.
 */
(function () {
  'use strict';

  const GENEROS = /^(classical|orchestral)$/;

  function escribir(midiClip, contexto) {
    if (!midiClip || !contexto) return false;
    const { clip, genero, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    if (!GENEROS.test(String(genero || '')) || String(trackLower || '') !== 'organ' || !Number.isFinite(chordRootForClip)) return false;
    const utiles = window.UtilesDeClipMidi;
    if (!utiles || typeof utiles.acordeDiatonicoDesde !== 'function') return false;
    const pasosPorCompas = window.STEPS || 16;
    const compases = window.BucleDeClip.compasesAEscribir(Math.round(Number(clip && clip.durationBars) || 1), chordRootPerBarForClip);
    const fase = String((window.state || {}).autoComposerMacroPhase || '').toLowerCase();
    const velocidad = /intro|break|outro|final/.test(fase) ? 34 : 44;
    const raizDe = (compas) => {
      const porCompas = Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
        ? Number(chordRootPerBarForClip[compas % chordRootPerBarForClip.length]) : NaN;
      const raiz = Number.isFinite(porCompas) ? porCompas : Number(chordRootForClip);
      // La misma clase de nota, colocada en la octava 48-59 (registro fijo del colchón, debajo de la cuerda).
      return 48 + ((((Math.round(raiz) - 48) % 12) + 12) % 12);
    };
    const crear = (pitch, inicio, duracion, vel) => (typeof window.createMidiNote === 'function'
      ? window.createMidiNote(pitch, inicio, duracion, vel)
      : { pitch, startStep: inicio, durationSteps: duracion, velocity: vel, selected: false });
    const notas = [];
    let raizPrevia = null;
    // EL COLCHÓN CONDUCE (2026-10-24, lector `conduccion`: el órgano de orquesta trasladaba el bloque entero en el
    // 53 % de los cambios, 5,3 semitonos por voz). Un colchón sostiene las voces: cada acorde en la inversión que
    // menos se mueve desde el anterior, dentro del mismo registro (sin anterior, cerca del centro). Knob: MANO_CERCA_DEL_CENTRO.
    let vocesPrevias = null;
    for (let compas = 0; compas < compases; compas += 1) {
      const raiz = raizDe(compas);
      if (raizPrevia === raiz && notas.length) {
        for (const nota of notas.slice(-3)) nota.durationSteps += pasosPorCompas;
        continue;
      }
      raizPrevia = raiz;
      const acorde = utiles.acordeDiatonicoDesde(raiz, 3, 10) || { tercera: 4, quinta: 7 };
      const fundamental = [raiz, raiz + (Number(acorde.tercera) || 4), raiz + (Number(acorde.quinta) || 7)];
      const conducidas = (window.MANO_CERCA_DEL_CENTRO !== false && typeof utiles.conducirVocesDelAcorde === 'function')
        ? utiles.conducirVocesDelAcorde(vocesPrevias, fundamental, { min: 48, max: 67 }) : null;
      const voces = (Array.isArray(conducidas) && conducidas.length === 3) ? conducidas : fundamental;
      vocesPrevias = voces;
      notas.push(crear(voces[0], compas * pasosPorCompas, pasosPorCompas, velocidad));
      notas.push(crear(voces[1], compas * pasosPorCompas, pasosPorCompas, velocidad - 6));
      notas.push(crear(voces[2], compas * pasosPorCompas, pasosPorCompas, velocidad - 4));
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    if (typeof traceComposition === 'function') traceComposition({ generator: 'ColchonDeOrgano', role: 'pad' });
    return true;
  }

  window.ColchonDeOrgano = { escribir };
})();
