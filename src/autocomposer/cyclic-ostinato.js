/**
 * AUTO-COMPOSER — Ostinato CÍCLICO para lamelófonos/cítaras (CYCLIC_OSTINATO)
 *
 * Idiomatismo nivel 2: la kalimba (mbira) y el đàn tranh no tocan melodías
 * through-composed — su idioma son CÉLULAS cortas que se repiten en ciclo,
 * hipnóticas, siguiendo la armonía. El generador les daba una frase lineal de
 * synth. Este pase toma la célula del compás más cantable de la frase generada (el
 * material sigue siendo del modelo — no inventamos notas) y la TESELA en los
 * compases siguientes transportada al acorde de cada compás (chordRootPerBar).
 *
 * Variación anti-hipnosis-total: cada 4º compás la célula muta de forma
 * DETERMINISTA (la última nota sube a la octava) — el ciclo respira sin dejar
 * de ser ciclo, como las variaciones kushaura/kutsinhira de la mbira.
 *
 * Nota deliberada: applyMotifDevelopment considera el tileado un DEFECTO para
 * la ruta n-gram genérica ("atascado en 4 notas") — para estos instrumentos es
 * exactamente EL IDIOMA. Por eso es opt-in por banco, no un default global.
 *
 */
(function() {
  'use strict';

  const CYCLIC_BANK_REGEX = /(kalimba|dantranh)/;

  // LA CÉLULA POBRE SE RELLENA A CORCHEAS (2026-11-26, juez de caras: chillout horizonte-chill, «ostinato de kalimba en
  // semicorcheas/corcheas», medido 3 notas por compás). La célula sale del primer compás de la frase del modelo, y una
  // frase cantada trae 3-4 notas: teselada, la kalimba tocaba MENOS que la frase original. La mano de la mbira no deja
  // huecos de negra: cada nota se vuelve a pulsar una corchea después si su hueco lo permite (más suave, la otra mano).
  // Solo repite alturas del propio modelo: no inventa notas ni añade saltos.
  const ATAQUES_MINIMOS_DE_LA_CELULA = 6;
  function rellenarCelulaPobre(cell, stepsPerBar) {
    if (cell.length >= ATAQUES_MINIMOS_DE_LA_CELULA) return;
    const ocupado = (paso) => cell.some((note) => Math.abs(Number(note.startStep) - paso) <= 1);
    const pulsos = [];
    for (let paso = 0; paso < stepsPerBar; paso += 2) {
      if (ocupado(paso)) continue;
      const anterior = cell.filter((note) => Number(note.startStep) < paso).pop();
      if (!anterior) continue;
      pulsos.push({ ...anterior, startStep: paso, durationSteps: 2, velocity: Math.max(1, Math.round((Number(anterior.velocity) || 80) * 0.82)) });
    }
    cell.forEach((note) => { note.durationSteps = Math.min(Number(note.durationSteps) || 2, 2); });
    cell.push(...pulsos);
    cell.sort((a, b) => Number(a.startStep) - Number(b.startStep));
  }

  // LA CÉLULA ES EL COMPÁS MÁS CANTABLE DE LA FRASE (2026-11-26, juez: world afro-oeste y asia-cuerda SALTARINA en cuanto el
  // ciclo empezó a sonar de verdad). El primer compás de la frase del modelo en world sale a saltos de 4.ª y 5.ª
  // (69 62 67 64 71 64 62) y teselado ocupa la canción entera. Se elige, entre los compases de la frase con al menos 3
  // notas, el que más se mueve por grado conjunto (sin contar las repetidas); a igualdad, el primero.
  function proporcionDePaso(notasDelCompas) {
    const alturas = notasDelCompas.map((note) => Math.round(Number(note.pitch) || 0));
    let movimientos = 0;
    let pasos = 0;
    for (let indice = 1; indice < alturas.length; indice += 1) {
      const salto = Math.abs(alturas[indice] - alturas[indice - 1]);
      if (salto === 0) continue;
      movimientos += 1;
      if (salto <= 2) pasos += 1;
    }
    return movimientos ? pasos / movimientos : 0;
  }

  function compasMasCantable(notes, stepsPerBar, totalBars) {
    let mejor = null;
    for (let bar = 0; bar < totalBars; bar += 1) {
      const delCompas = notes
        .filter((note) => note && Number.isFinite(Number(note.startStep)) && Math.floor(Number(note.startStep) / stepsPerBar) === bar)
        .sort((a, b) => Number(a.startStep) - Number(b.startStep));
      if (delCompas.length < 3) continue;
      const proporcion = proporcionDePaso(delCompas);
      if (!mejor || proporcion > mejor.proporcion) mejor = { bar, proporcion, delCompas };
    }
    return mejor;
  }

  // TRANSPORTE POR GRADOS, NO POR SEMITONOS (2026-11-26, mismo juez): la célula se movía al acorde de cada compás sumando
  // la distancia entre raíces, y una raíz a 6 semitonos sacaba la célula entera de la escala (en re: 68 73 77 70 75).
  // Ahora se cuentan grados de la escala viva: la célula sobre el IV es la misma figura en el IV de la tonalidad.
  function escalaDeLaCancion() {
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || !intervalos.length) return null;
    const clases = new Set(intervalos.map((intervalo) => (((tonica + Number(intervalo)) % 12) + 12) % 12));
    const alturas = [];
    for (let altura = 24; altura <= 108; altura += 1) if (clases.has(altura % 12)) alturas.push(altura);
    return { alturas, gradosPorOctava: clases.size };
  }

  function indiceDelGrado(escala, altura) {
    let mejor = 0;
    for (let indice = 1; indice < escala.alturas.length; indice += 1) {
      if (Math.abs(escala.alturas[indice] - altura) < Math.abs(escala.alturas[mejor] - altura)) mejor = indice;
    }
    return mejor;
  }

  function applyCyclicOstinato(notes, options = {}) {
    const bankId = String(options.bankId || '').toLowerCase();
    if (!CYCLIC_BANK_REGEX.test(bankId)) return null;
    if (!Array.isArray(notes) || notes.length < 3) return null;
    const stepsPerBar = Math.max(4, Math.round(Number(options.stepsPerBar) || 16));
    const totalBars = Math.max(1, Math.round(Number(options.bars) || 1));
    if (totalBars < 2) return null; // con 1 compás no hay nada que teselar
    const chordRootPerBar = Array.isArray(options.chordRootPerBar) ? options.chordRootPerBar : null;

    const elegido = compasMasCantable(notes, stepsPerBar, totalBars);
    if (!elegido) return null; // célula demasiado pobre para sostener un ciclo
    const cell = elegido.delCompas.map((note) => ({ ...note, startStep: Number(note.startStep) - elegido.bar * stepsPerBar }));
    rellenarCelulaPobre(cell, stepsPerBar);

    const rootOfBar = (bar) => {
      if (!chordRootPerBar || !chordRootPerBar.length) return 0;
      return Number(chordRootPerBar[bar % chordRootPerBar.length]) || 0;
    };
    const baseRoot = rootOfBar(elegido.bar);
    const escala = escalaDeLaCancion();
    const transportar = (altura, bar) => {
      if (!escala) {
        // Sin escala viva: transposición mínima hacia el acorde del compás (±6 st máx: mantiene registro).
        let shift = rootOfBar(bar) - baseRoot;
        while (shift > 6) shift -= 12;
        while (shift < -6) shift += 12;
        return altura + shift;
      }
      const mitad = Math.floor(escala.gradosPorOctava / 2);
      let grados = indiceDelGrado(escala, rootOfBar(bar)) - indiceDelGrado(escala, baseRoot);
      while (grados > mitad) grados -= escala.gradosPorOctava;
      while (grados < -mitad) grados += escala.gradosPorOctava;
      const destino = Math.max(0, Math.min(escala.alturas.length - 1, indiceDelGrado(escala, altura) + grados));
      return escala.alturas[destino];
    };
    const tiled = [];
    for (let bar = 0; bar < totalBars; bar += 1) {
      const octaveVariation = (bar % 4) === 3; // cada 4º compás: la célula respira
      cell.forEach((note, idx) => {
        const isLastOfCell = idx === cell.length - 1;
        const lift = (octaveVariation && isLastOfCell) ? 12 : 0;
        tiled.push({
          ...note,
          startStep: Number(note.startStep) + bar * stepsPerBar,
          pitch: Math.max(36, Math.min(96, transportar(Math.round(Number(note.pitch) || 60), bar) + lift)),
        });
      });
    }
    return tiled;
  }

  window.applyCyclicOstinato = applyCyclicOstinato;
  console.log('[AutoComposer.CyclicOstinato] Modulo cargado');
})();
