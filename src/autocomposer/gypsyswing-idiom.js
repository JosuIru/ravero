/**
 * IDIOMA GYPSY SWING / MANOUCHE — enclosures cromáticos sobre la línea del lead.
 * ============================================================================
 * Oído 07-23 "gypsyswing sin swing manouche": la melodía salía del OrchestralMelodyGenerator
 * (familia 'gypsy') SIN post-proceso → notas de escala sin los CROMATISMOS DE APROXIMACIÓN
 * (enclosures) que definen el fraseo manouche. El swing ternario ya lo pone
 * get-step-timing (gypsyswing ∈ swing de corchea); aquí va lo que falta: el ENCIERRO cromático.
 *
 * ENCLOSURE = antes de una nota FUERTE (chord tone en tiempo fuerte), tocar la(s) cromática(s)
 * de aproximación (un semitono por encima y/o por debajo) muy rápido → la nota "entra rodeada",
 * la seña inconfundible del bebop gitano. Las cromáticas son FUERA de escala A PROPÓSITO (son de
 * paso); resuelven en la nota principal, que sí está en la escala/acorde.
 *
 * Flag: window.GYPSYSWING_IDIOM (default ON; =false deja la línea recta).
 */
(function () {
  "use strict";

  const GENEROS = /^gypsyswing/;
  function hash100(seed, i) {
    let h = (Math.imul((Number(seed) || 0) ^ (i * 2654435761), 2246822519) >>> 0);
    h = (h ^ (h >>> 15)) >>> 0;
    return h % 100;
  }
  // Desplazamiento de adorno en FRACCIÓN DE PASO (ver music-utils.microShiftDePaso). El
  // respaldo son los valores fijos de antes, calibrados a ~130 BPM.
  function desplazamientoManouche(fraccionDePaso) {
    if (typeof window.microShiftDePaso === 'function') return window.microShiftDePaso(fraccionDePaso);
    return Number((0.115 * fraccionDePaso).toFixed(4));
  }

  const REGISTRO_SUELO = 36;
  const REGISTRO_TECHO = 96;
  // La cascada se construye SUBIENDO una octava sobre la nota base; si no cabe arriba, la
  // figura entera baja de octava en vez de aplastarse contra el techo nota a nota — el mismo
  // atasco que se cazó en la falseta flamenca (r272), aquí evitado de origen.
  function enRegistro(pitches) {
    let maximo = -Infinity;
    let minimo = Infinity;
    for (const pit of pitches) { if (pit > maximo) maximo = pit; if (pit < minimo) minimo = pit; }
    let desplazamiento = 0;
    while (maximo + desplazamiento > REGISTRO_TECHO && minimo + desplazamiento - 12 >= REGISTRO_SUELO) desplazamiento -= 12;
    return desplazamiento ? pitches.map((pit) => pit + desplazamiento) : pitches;
  }

  function mkNota(pitch, startStep, durationSteps, velocity) {
    const p = Math.max(36, Math.min(96, Math.round(pitch)));
    return (typeof window.createMidiNote === 'function')
      ? window.createMidiNote(p, startStep, Math.max(1, durationSteps), Math.max(1, Math.min(127, Math.round(velocity))))
      : { pitch: p, startStep, durationSteps: Math.max(1, durationSteps), velocity: Math.max(1, Math.min(127, Math.round(velocity))), selected: false };
  }

  function ornamentarManouche(notas, seed) {
    const factor = Math.max(0, Math.min(1, Number(window.GYPSYSWING_IDIOM_AMOUNT) || 1));
    const umbralEnclosureDoble = Math.round(45 * factor);   // encierro completo (arriba-abajo-nota)
    const umbralAproxSimple = Math.round(70 * factor);      // aproximación simple (un semitono)
    // 16 y no más: la cascada es un gesto LLAMATIVO. A 22 salía en el 55% de los clips y
    // lo llamativo repetido deja de serlo.
    const umbralCascada =Math.round(16 * factor);
    const salida = [];
    for (let i = 0; i < notas.length; i += 1) {
      const n = notas[i];
      const dur = Number(n.durationSteps) || 1;
      const ini = Number(n.startStep) || 0;
      const vel = Number(n.velocity) || 70;
      const p = Number(n.pitch) || 60;
      const h = hash100(seed, i);
      const enTiempoFuerte = (ini % 4) === 0;
      if (dur >= 3 && enTiempoFuerte && h < umbralEnclosureDoble) {
        // DOBLE ENCLOSURE a velocidad BEBOP (r188, misma cura que flamenco r187): las cromáticas
        // ocupaban pasos ENTEROS y la nota buena caía DOS pasos TARDE — rítmicamente al revés
        // (en bebop el encierro es un pickup que RESUELVE en el tiempo fuerte). Ahora la nota
        // buena cae EN el pulso con su duración íntegra y las cromáticas se apretujan ANTES:
        // en el paso previo con microShift tardío (≈95ms y ≈45ms antes del pulso).
        if (ini >= 1) {
          // FRACCIÓN DE PASO, no segundos (07-26): el comentario de arriba fija la intención
          // en "≈95 ms y ≈45 ms antes del pulso", que solo se cumple a ~130 BPM. En segundos
          // fijos, las dos cromáticas se juntaban o se separaban según lo rápida que fuera la
          // canción, y el doble enclosure perdía su forma. Aquí van como fracción del paso
          // previo: la primera pronto (17%), la segunda al 60% — el pickup que resuelve.
          const encAlta = mkNota(p + 1, ini - 1, 1, Math.round(vel * 0.5));
          encAlta.microShift = desplazamientoManouche(0.17);
          const encBaja = mkNota(p - 1, ini - 1, 1, Math.round(vel * 0.58));
          encBaja.microShift = desplazamientoManouche(0.60);
          salida.push(encAlta, encBaja, { ...n });
        } else {
          // Sin paso previo (arranque de clip): una sola cromática apretujada antes del pulso.
          const encUnica = mkNota(p - 1, ini, 1, Math.round(vel * 0.55));
          encUnica.microShift = desplazamientoManouche(-0.32);
          salida.push(encUnica, { ...n });
        }
      } else if (dur >= 4 && h >= umbralAproxSimple && h < umbralAproxSimple + umbralCascada) {
        // LA CASCADA (07-26, "gypsy suena fatal"): el manouche vivía SOLO de enclosures, y un
        // enclosure es un detalle de aproximación — no es lo que hace que una frase suene a
        // manouche. Lo que la hace sonar a manouche es la CARRERA: una cascada arpegiada
        // descendente a velocidad imposible, que arranca arriba y aterriza en la nota buena.
        // Es el mismo gesto que el picado flamenco (de ahí la forma de esta rama), pero por
        // ARPEGIO del acorde disminuido/menor, no por escala: la seña manouche es la caída por
        // terceras, no la escala corrida andaluza. Dos notas por paso vía microShift, igual
        // que el picado: a un paso por nota sonaría a ejercicio de academia, no a manouche.
        const cascadaMenor = [p + 12, p + 9, p + 6, p + 3, p];        // disminuido: la caída manouche
        const cascadaSexta = [p + 12, p + 9, p + 7, p + 4, p];        // arpegio de 6ª (el color manouche dulce)
        const figura = enRegistro((h % 2 === 0) ? cascadaMenor : cascadaSexta);
        for (let k = 0; k < figura.length; k += 1) {
          const esAterrizaje = (k === figura.length - 1);
          const velK = esAterrizaje ? Math.min(118, vel + 6) : Math.round(vel * (0.62 + 0.08 * k));
          // El aterrizaje cae EN el pulso siguiente (ceil), nunca encima de la nota anterior.
          const pasoNota = esAterrizaje ? ini + Math.ceil(k / 2) : ini + Math.floor(k / 2);
          const notaCascada = mkNota(figura[k], pasoNota, esAterrizaje ? 2 : 1, velK);
          if (k % 2 === 1 && !esAterrizaje) notaCascada.microShift = desplazamientoManouche(0.5);
          salida.push(notaCascada);
        }
        const pasosCascada = Math.ceil((figura.length - 1) / 2) + 1;
        const resto = dur - pasosCascada;
        if (resto > 0) salida.push({ ...n, startStep: ini + pasosCascada, durationSteps: resto });
      } else if (dur >= 2 && h < umbralAproxSimple) {
        // APROXIMACIÓN cromática ACCIACCATURA: la cromática se desliza ~40ms antes del pulso y
        // la nota buena cae EN el pulso, entera — el gesto manouche real, no la gracia lenta.
        const aprox = (h % 2 === 0) ? p + 1 : p - 1;
        const notaAprox = mkNota(aprox, ini, 1, Math.round(vel * 0.55));
        notaAprox.microShift = desplazamientoManouche(-0.32);
        salida.push(notaAprox, { ...n });
      } else {
        salida.push(n);
      }
    }
    return salida;
  }

  // LA NOTA DE PASO DEL BEBOP (2026-12-27, juez de caras: gypsy-bebop, 13-17 % de semitonos en tres canciones y su carta pide
  // 20). Los encierros de arriba necesitan notas largas y el bebop corre a corcheas: casi ninguna se adornaba. Lo que hace un
  // bebopero entre dos notas de la línea es llegar a la segunda por el semitono de al lado, desde donde viene. La nota de
  // antes cede su último paso; si no hay hueco o ya está a un semitono, la línea se queda como estaba.
  // Solo la cara que lo pide en su receta (`solistaCromatico: true`).
  const ACERCAMIENTOS_DE_CADA_CIEN = 70;
  function acercarPorSemitono(notas, seed) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (!receta || receta.solistaCromatico !== true) return notas;
    const linea = notas.slice().sort((a, b) => a.startStep - b.startStep);
    const pasosNuevos = [];
    for (let i = 0; i + 1 < linea.length; i += 1) {
      const actual = linea[i];
      const siguiente = linea[i + 1];
      const salto = siguiente.pitch - actual.pitch;
      const hueco = siguiente.startStep - actual.startStep;
      if (Math.abs(salto) < 2 || hueco < 2 || hueco > 6 || hash100(seed ^ 0x5bd1, i) >= ACERCAMIENTOS_DE_CADA_CIEN) continue;
      actual.durationSteps = Math.min(actual.durationSteps, hueco - 1);
      pasosNuevos.push(mkNota(siguiente.pitch - Math.sign(salto), siguiente.startStep - 1, 1, (Number(siguiente.velocity) || 70) * 0.72));
    }
    return linea.concat(pasosNuevos);
  }

  function applyGypsySwingIdiom(midiClip, opts) {
    const genre = String((opts && opts.genre) || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
    if (!GENEROS.test(genre)) return;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const seed = Number(opts && opts.seed) || 0;
    const notas = ornamentarManouche(acercarPorSemitono(midiClip.notes, seed), seed);
    if (!notas || !notas.length) return;

    // ── LO QUE EL MANOUCHE MAMA DE LA GUITARRA FLAMENCA (07-26) ────────────────────────
    // Las tres capas de plucked-string-expression.js no son flamencas: son propiedades de
    // una cuerda pulsada con los dedos, afinadas a oído en flamenco durante meses. El
    // manouche las necesita igual — y no tenerlas es buena parte de por qué sonaba plano.
    // Los parámetros SÍ son manouche: la pompe va más recta que la falseta (el arco menos
    // profundo), y el acento cae en 2 y 4, que es donde vive el swing, no en los pulsos
    // impares del compás flamenco.
    if (typeof window.aplicarLegatoDeCuerda === 'function') {
      window.aplicarLegatoDeCuerda(notas, { huecoMaximo: 2 });   // la pompe respira más que la falseta
    }
    if (typeof window.aplicarArcoDinamico === 'function') {
      window.aplicarArcoDinamico(notas, { seed, profundidad: 0.15, jitterDedos: 7 });
    }
    if (typeof window.aplicarAcentoDeCompas === 'function') {
      window.aplicarAcentoDeCompas(notas, {
        acentos: [4, 12],            // el 2 y el 4: el backbeat donde respira el swing
        pasosPorCompas: 16,
        refuerzo: 1.10,
        aligerado: 0.93,
      });
    }
    midiClip.notes = notas.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
  }

  window.applyGypsySwingIdiom = applyGypsySwingIdiom;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[GypsySwingIdiom] cargado');
})();
