/**
 * LA MOÑA — los metales de la salsa dejan de tocar material prestado
 * ============================================================================
 * EL HUECO, medido con `npm run audita salsa`: la pista `brass` la escribía ClipNotes —la
 * ruta genérica— con 100 notas, mientras `guitar_lead` sí recibía idioma (MamboStaccato,
 * 48 notas). O sea: el puñetazo del mambo se aplicaba a la guitarra y los METALES, que son
 * media salsa, tocaban material prestado. Mismo patrón que el colchón de las bandas: la
 * maquinaria existía y se aplicaba a la pista de al lado.
 *
 * QUÉ ES UNA MOÑA, y por qué se escribe así y no de otra manera:
 *
 *  · ES UN RIFF, NO UNA MELODÍA. La sección de metales repite una figura corta una y otra
 *    vez mientras el coro y el piano hacen lo suyo. Por eso aquí se compone UNA figura de
 *    dos compases —el ciclo entero de la clave— y se repite tal cual. Esa repetición es la
 *    que hace que una salsa se te quede: es el gancho, no un defecto de variedad.
 *
 *  · CAE EN LA CLAVE. La clave son es un ciclo de DOS compases con dirección (3-2 o 2-3), y
 *    toda la música respira con ella. La figura se ancla a `getClaveStepsAtBar`, que ya
 *    gobierna el montuno y los acentos del lead — así los metales entran con la casa y no
 *    contra ella. Poner los golpes "a ojo" en 1 y 3 es lo que hace que una salsa suene a
 *    banda de instituto.
 *
 *  · VA EN BLOQUE. Los metales de salsa no tocan al unísono ni en armonía libre: van en
 *    bloque cerrado, y la voz de abajo sigue a la de arriba a una tercera DIATÓNICA (de la
 *    escala, no fija). Dos trompetas en terceras es el sonido; en quintas sería otra cosa.
 *
 *  · STACCATO Y ACENTUADO. La duración es de uno o dos pasos: el puñetazo, no la nota
 *    tenida. Es la misma corrección que MamboStaccato hizo de oído en la otra pista
 *    ("las trompetas suenan lánguidas/sin ganas"), aplicada aquí desde el origen.
 *
 *  · Y RESPIRA. La figura no suena en los cuatro compases: descansa en el segundo del ciclo
 *    de cuatro. Unos metales continuos dejan de ser puntuación y se vuelven pared — es lo
 *    que el plan de secciones ya dice del funk y del ska con sus propias palabras.
 *
 * Knob: window.SALSA_BRASS_MONA = false → vuelve a la ruta genérica.
 */
(function () {
  'use strict';

  const GENEROS = /^(salsa|latin|mambo|guaguanco|songo|timba)$/;
  const REGISTRO_MIN = 58;    // trompeta cómoda: ni sótano ni agudo de circo
  const REGISTRO_MAX = 81;

  function terceraDiatonicaAbajo(altura, terceraDelAcorde) {
    try {
      const estado = window.state || {};
      const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
      const grados = (typeof window.gradosParaJuzgarAfinacion === 'function') ? window.gradosParaJuzgarAfinacion('mona') : null;
      const clases = new Set((Array.isArray(grados) ? grados : []).map((x) => (((Number(x) % 12) + 12) % 12)));
      if (clases.size) {
        const enEscala = (nota) => clases.has((((nota - tonica) % 12) + 12) % 12);
        const menor = enEscala(altura - 3);
        const mayor = enEscala(altura - 4);
        if (menor !== mayor) return menor ? 3 : 4;
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'mona: tercera diatónica abajo'); }
    return terceraDelAcorde === 3 ? 4 : 3;
  }

  function plegar(altura) {
    let nota = Math.round(altura);
    while (nota > REGISTRO_MAX) nota -= 12;
    while (nota < REGISTRO_MIN) nota += 12;
    return nota;
  }

  /** Semilla estable por canción: la moña es LA MISMA toda la canción, como en un disco. */
  function semillaDeLaCancion() {
    const estado = window.state || {};
    // autoComposerSongCounter, con -er: el campo sin sufijo no lo escribe nadie y la moña
    // salía idéntica en todas las canciones, que es justo lo contrario de lo que dice el
    // comentario de arriba (2026-09-05).
    const cancion = Number(estado.autoComposerSongCounter) || 0;
    const tonica = Number(estado.autoComposerPhraseRoot) || 48;
    return ((cancion * 73856093) ^ (tonica * 19349663)) >>> 0;
  }

  /** Golpes de la clave en ese compás; si no hay rejilla, el esqueleto del son. */
  function golpesDeClave(compasAbsoluto) {
    try {
      if (typeof window.getClaveStepsAtBar === 'function') {
        const pasos = window.getClaveStepsAtBar(compasAbsoluto);
        if (Array.isArray(pasos) && pasos.length) return pasos;
      }
    } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'moña: leer la clave');
    }
    return (compasAbsoluto % 2 === 0) ? [0, 6, 12] : [4, 8];
  }

  function generarMetalesDeSalsa(midiClip, contexto) {
    if (window.SALSA_BRASS_MONA === false) return false;
    const { clip, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
      acordeDiatonicoDesde } = contexto || {};
    if (!midiClip || !clip) return false;
    if (!/^(brass|horns|trumpet|sax|trombone)/.test(String(trackLower || ''))) return false;

    const estado = window.state || {};
    if (!GENEROS.test(String(estado.autoComposerGenre || '').toLowerCase())) return false;
    if (typeof acordeDiatonicoDesde !== 'function') return false;

    const pasosPorCompas = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const semilla = semillaDeLaCancion();
    const notas = [];

    for (let compas = 0; compas < compases; compas += 1) {
      const compasAbsoluto = compasInicial + compas;
      // RESPIRA: en el ciclo de cuatro compases, el segundo lo deja libre. Sin esto los
      // metales dejan de puntuar y se vuelven pared.
      if (compasAbsoluto % 4 === 1) continue;

      // RAÍCES BASURA (medido a la primera: 31 de 92 notas fuera de escala, con la ficha
      // diciendo `raizCompas0` y `raizCompas2`). El array por compás trae ceros donde no hay
      // acorde publicado, y `Number.isFinite(0)` es true: la moña se construía sobre Do -1 y
      // salía cualquier cosa. Una raíz de acorde por debajo de 24 no existe en este motor;
      // cuando aparece, manda la raíz del clip.
      const RAIZ_MINIMA = 24;
      const porCompas = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length)
        ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)])
        : NaN;
      const raizCruda = (Number.isFinite(porCompas) && porCompas >= RAIZ_MINIMA)
        ? porCompas : Number(chordRootForClip);
      if (!Number.isFinite(raizCruda) || raizCruda < RAIZ_MINIMA) continue;

      const calidad = acordeDiatonicoDesde(raizCruda, null, null) || {};
      const tercera = Number.isFinite(Number(calidad.tercera)) ? Number(calidad.tercera) : 4;
      const quinta = Number.isFinite(Number(calidad.quinta)) ? Number(calidad.quinta) : 7;
      // Notas del acorde entre las que se mueve la figura: raíz, tercera y quinta. La moña
      // no es una melodía que pasee por la escala, es un dibujo sobre el acorde.
      const grados = [0, tercera, quinta, 12];

      const golpes = golpesDeClave(compasAbsoluto);
      const base = compas * pasosPorCompas;
      golpes.forEach((paso, indice) => {
        // La figura se elige con la semilla de la CANCIÓN y el índice del golpe: misma moña
        // en todos los compases, que es de lo que se trata.
        const grado = grados[(semilla + indice * 7 + (compasAbsoluto % 2) * 3) % grados.length];
        const arriba = plegar(raizCruda + grado + 12);
        // Bloque cerrado: la segunda voz a una tercera DIATÓNICA por debajo.
        // SEGUNDA VOZ DIATÓNICA (2026-09-07, ficha: 46-53 % fuera en La menor pentatónica).
        // "Una tercera por debajo según la calidad" ponía Do# bajo el Mi del acorde de
        // dominante (E7 en La menor): la tercera de abajo la decide la ESCALA MADRE, no el
        // acorde. Si ninguna de las dos está en la escala, manda la calidad, como antes.
        const abajo = plegar(arriba - terceraDiatonicaAbajo(arriba, tercera));
        const acento = indice === 0 ? 96 : 80;
        const duracion = indice === 0 ? 2 : 1;   // staccato: el puñetazo, no la nota tenida
        const mk = (altura, velocidad) => (typeof window.createMidiNote === 'function'
          ? window.createMidiNote(altura, base + paso, duracion, velocidad)
          : { pitch: altura, startStep: base + paso, durationSteps: duracion, velocity: velocidad, selected: false });
        notas.push(mk(arriba, acento));
        notas.push(mk(abajo, Math.max(60, acento - 12)));
      });
    }

    // UN CLIP QUE RESPIRA NO ES UN CLIP FALLIDO (2026-09-06). Devolver `false` deja que la
    // ruta genérica escriba encima, y en el informe del usuario se veía el resultado: el
    // brass de salsa alternaba `MonaDeSalsa` con `PatternFallback`, y era el fallback el que
    // iba al 23-25 % de notas fuera y en bucle (rep 0,95). O sea: la moña decidía callar —los
    // metales PUNTÚAN, no tocan siempre— y otro llenaba el hueco con material genérico que
    // además desafina.
    // Si el clip entero cayó en compases de respiro, eso es un silencio DELIBERADO y se
    // firma como tal: clip vacío, pero devolviendo true para que nadie lo pise.
    if (!notas.length) {
      const todoRespira = Array.from({ length: compases }, (_, i) => (compasInicial + i) % 4 === 1).every(Boolean);
      if (todoRespira) {
        midiClip.notes = [];
        midiClip.length = compases * pasosPorCompas;
        midiClip.modifiedAt = Date.now();
        if (typeof traceComposition === 'function') traceComposition({ generator: 'MonaDeSalsa', role: 'metales-callan' });
        return true;
      }
    }
    if (notas.length < 4) return false;
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') {
      window.normalizeMidiClipNotePositionsInClip(midiClip);
    }
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') traceComposition({ generator: 'MonaDeSalsa', role: 'metales' });
    return true;
  }

  window.generarMetalesDeSalsa = generarMetalesDeSalsa;
})();
