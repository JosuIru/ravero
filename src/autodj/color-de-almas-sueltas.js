/**
 * EL COLOR DE LAS ALMAS QUE NO LO TENÍAN (2026-12-10, juez de mezclas: house + medieval / nativo / afrobeats al 5 %,
 * «no se oye»). Cuando una de estas almas entra en una base de club, el color del alma (capas-del-alma.js) escribe en
 * la pista de armonía de la base con el escritor de acompañamiento del alma. Quince almas lo tenían (skank, montuno,
 * oom-pah, rasgueo…); estas tres no: solo cantaban su melodía, y en house el lead solo entra en el pico. Aquí, uno
 * por alma, con la firma de los demás escritores de color (midiClip, contexto) → true si escribió.
 *   · afrobeats: la marimba en ostinato de semicorcheas entrelazadas (3+3+2), como las guitarras/marimbas del afropop.
 *   · medieval: el salterio en quintas abiertas que trotan (organum: raíz, quinta y octava, sin tercera).
 *   · nativeamerican: el coro en el latido del tambor (fuerte-débil), raíz y quinta, sin tercera.
 * Cada uno sigue la raíz de la progresión compás a compás. El instrumento lo pone la tabla del alma (su pista de
 * acompañamiento, capas-del-alma.js PISTA_DEL_COLOR_DEL_ALMA). Knob: window.COLOR_DEL_ALMA = false (todos los colores).
 */
(function () {
  'use strict';

  const PASOS_POR_COMPAS = () => Number(window.STEPS) || 4 * 4;   // cuatro tiempos de cuatro semicorcheas

  function compasesDelClip(midiClip, contexto) {
    const clip = contexto.clip;
    const compases = Math.max(1, Math.round(Number(clip && clip.durationBars) || (Number(midiClip.length) / PASOS_POR_COMPAS()) || 1));
    return (window.BucleDeClip && typeof window.BucleDeClip.compasesAEscribir === 'function')
      ? window.BucleDeClip.compasesAEscribir(compases, contexto.chordRootPerBarForClip) : compases;
  }

  // Raíz del compás plegada a un registro [suelo, suelo + 12).
  function raizDelCompas(contexto, compas, suelo) {
    const porCompas = contexto.chordRootPerBarForClip;
    let raiz = Array.isArray(porCompas) && Number.isFinite(Number(porCompas[compas])) ? Number(porCompas[compas]) : Number(contexto.chordRootForClip);
    if (!Number.isFinite(raiz)) raiz = suelo;
    while (raiz >= suelo + 12) raiz -= 12;
    while (raiz < suelo) raiz += 12;
    return raiz;
  }

  // La quinta del GRADO (disminuida donde la escala la da: no meter notas fuera del modo).
  function quintaDe(raiz) {
    const utiles = window.UtilesDeClipMidi;
    const quinta = utiles && typeof utiles.acordeDiatonicoDesde === 'function' ? Number(utiles.acordeDiatonicoDesde(raiz, 3, 10).quinta) : 7;
    return quinta === 6 || quinta === 8 ? quinta : 7;
  }
  function terceraDe(raiz) {
    const utiles = window.UtilesDeClipMidi;
    const tercera = utiles && typeof utiles.acordeDiatonicoDesde === 'function' ? Number(utiles.acordeDiatonicoDesde(raiz, 3, 10).tercera) : 3;
    return tercera === 4 ? 4 : 3;
  }

  // Azar estable por clip (idempotente: el mismo clip regenerado da lo mismo), como la mano del skank.
  function azarDelClip(contexto, pista) {
    const utiles = window.UtilesDeClipMidi;
    const semilla = utiles && typeof utiles.semillaEstableDeVariante === 'function' ? utiles.semillaEstableDeVariante(contexto.clip, pista) : 0;
    return (compas, paso) => {
      let valor = (semilla + compas * 8191 + paso * 131) >>> 0;
      valor ^= valor >>> 13; valor = Math.imul(valor, 16777619) >>> 0; valor ^= valor >>> 16;
      return (valor >>> 0) / 4294967295;
    };
  }

  function cerrar(midiClip, contexto, notas, compases, generador, rol) {
    if (!notas.length) return false;
    midiClip.notes = notas.map((nota) => (typeof createMidiNote === 'function'
      ? createMidiNote(nota.pitch, nota.startStep, nota.durationSteps, nota.velocity)
      : { ...nota, selected: false }));
    // La figura es el color: el tope de ataques del acompañamiento la dejaría en cuatro golpes sueltos.
    midiClip.__figuraQueNoSeRalea = true;
    midiClip.length = compases * PASOS_POR_COMPAS();
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    if (typeof contexto.traceComposition === 'function') contexto.traceComposition({ generator: generador, role: rol });
    return true;
  }

  // AFROBEATS: ostinato de marimba en semicorcheas 3+3+2 (0, 3, 6 · 8, 11, 14) con notas de paso en medio, sobre
  // quinta, octava y tercera de arriba. El acento cae en el 3+3+2; las de en medio, flojas (la mano que rellena).
  const OSTINATO_AFRO = [
    { paso: 0, grado: 'raiz', fuerte: true }, { paso: 2, grado: 'quinta' }, { paso: 3, grado: 'octava', fuerte: true },
    { paso: 5, grado: 'quinta' }, { paso: 6, grado: 'tercera', fuerte: true }, { paso: 8, grado: 'quinta', fuerte: true },
    { paso: 10, grado: 'octava' }, { paso: 11, grado: 'tercera', fuerte: true }, { paso: 13, grado: 'quinta' },
    { paso: 14, grado: 'octava', fuerte: true },
  ];
  function generarMarimbaAfro(midiClip, contexto) {
    const compases = compasesDelClip(midiClip, contexto);
    const azar = azarDelClip(contexto, 'color-afro');
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const raiz = raizDelCompas(contexto, compas, 60);
      const alturas = { raiz, quinta: raiz + quintaDe(raiz), octava: raiz + 12, tercera: raiz + 12 + terceraDe(raiz) };
      for (const golpe of OSTINATO_AFRO) {
        // Cada cuatro compases el último se abre: la mano deja dos huecos para respirar.
        if (compas % 4 === 3 && !golpe.fuerte && azar(compas, golpe.paso) < 0.6) continue;
        const velocidad = Math.round((golpe.fuerte ? 92 : 64) + (azar(compas, golpe.paso + 32) - 0.5) * 12);
        notas.push({ pitch: alturas[golpe.grado], startStep: compas * PASOS_POR_COMPAS() + golpe.paso, durationSteps: 1, velocity: velocidad });
      }
    }
    return cerrar(midiClip, contexto, notas, compases, 'ColorAfroMarimba', 'ostinato');
  }

  // MEDIEVAL: el salterio trota en quintas abiertas — la díada raíz+quinta en el tiempo, la octava y la quinta sueltas
  // en medio (largo-corto, el paso del saltarello metido en el 4/4 de la base).
  function generarSalterioMedieval(midiClip, contexto) {
    const compases = compasesDelClip(midiClip, contexto);
    const azar = azarDelClip(contexto, 'color-medieval');
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const raiz = raizDelCompas(contexto, compas, 57);
      const quinta = raiz + quintaDe(raiz);
      const inicio = compas * PASOS_POR_COMPAS();
      for (const tiempo of [0, 8]) {
        const brillo = Math.round((azar(compas, tiempo) - 0.5) * 10);
        notas.push({ pitch: raiz, startStep: inicio + tiempo, durationSteps: 6, velocity: 86 + brillo });
        notas.push({ pitch: quinta, startStep: inicio + tiempo, durationSteps: 6, velocity: 80 + brillo });
        notas.push({ pitch: raiz + 12, startStep: inicio + tiempo + 4, durationSteps: 2, velocity: 70 + brillo });
        notas.push({ pitch: quinta, startStep: inicio + tiempo + 6, durationSteps: 2, velocity: 64 + brillo });
      }
    }
    return cerrar(midiClip, contexto, notas, compases, 'ColorSalterioMedieval', 'bordon');
  }

  // NATIVO AMERICANO: el coro en el latido del tambor — fuerte y débil (0-3, 8-11), raíz y quinta sin tercera, en
  // el registro grave del coro para no pisar su segunda voz (que canta arriba).
  function generarLatidoNativo(midiClip, contexto) {
    const compases = compasesDelClip(midiClip, contexto);
    const azar = azarDelClip(contexto, 'color-nativo');
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const raiz = raizDelCompas(contexto, compas, 50);
      const quinta = raiz + quintaDe(raiz);
      const inicio = compas * PASOS_POR_COMPAS();
      for (const [paso, fuerte] of [[0, true], [3, false], [8, true], [11, false]]) {
        const velocidad = Math.round((fuerte ? 90 : 62) + (azar(compas, paso) - 0.5) * 8);
        notas.push({ pitch: raiz, startStep: inicio + paso, durationSteps: fuerte ? 3 : 2, velocity: velocidad });
        notas.push({ pitch: quinta, startStep: inicio + paso, durationSteps: fuerte ? 3 : 2, velocity: velocidad - 8 });
      }
    }
    return cerrar(midiClip, contexto, notas, compases, 'ColorLatidoNativo', 'latido');
  }

  // Los apaga el knob de todos los colores (window.COLOR_DEL_ALMA = false, capas-del-alma.js).
  const activo = (escritor) => (midiClip, contexto) => escritor(midiClip, contexto || {});
  window.ColorDeAlmasSueltas = {
    escritores: {
      afrobeats: activo(generarMarimbaAfro),
      medieval: activo(generarSalterioMedieval),
      nativeamerican: activo(generarLatidoNativo),
    },
    // La pista de acompañamiento de cada alma en SU tabla de instrumentos (de ahí sale el instrumento del color).
    pistas: { afrobeats: 'pad', medieval: 'chords', nativeamerican: 'instrument' },
  };
})();
