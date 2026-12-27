/**
 * EL COLCHÓN SE ABRE EN EL GRAVE — sin terceras por debajo de Do3 (2026-10-15).
 * ============================================================================
 * Censo de 12 electrónicos × 2 canciones (lector `barro-grave`): en 9 de 12 el pad toca dos notas
 * a 1-6 semitonos por debajo de Do3 entre el 27 y el 50 % de los compases. Ejemplos sacados del
 * arnés: synthwave Fa2-La2-Do3 (41-45-48), psytrance 62 de 96 compases así, la cama de techno con
 * Fa2 contra Fa#2 (45-46). Por debajo de Do3 una tercera no se oye como intervalo sino como batido:
 * masa en 90-120 Hz, justo la banda donde la tanda nocturna del 10-15 midió el barro de techno
 * (+4-6 dB sobre las referencias) y que se le achacaba al bajo.
 *
 * QUIÉN LO PROVOCA: nadie por separado. `TrancePad` escribe la tríada cerrada en 48-67 y el ATRIL
 * (registro-y-atril-data) la baja a su ventana de género —trance 45-58, goa y psy 43-55— para que
 * el pad viva DEBAJO del resto de capas. Las dos decisiones son buenas; juntas, la tríada cerrada
 * cae entera en el grave. La ventana no se toca (es de oído). Lo que se cambia es el VOICING dentro
 * de ella, que es lo que haría un arreglista: abajo raíz y quinta; la tercera, una octava arriba.
 * Fa2-La2-Do3 pasa a Fa2-Do3-La3: el mismo acorde, abierto, y el grave limpio.
 *
 * DÓNDE: en el punto único de salida (refresh-managed-clip-midi), DESPUÉS de RegistroNegociado (el
 * último que mueve alturas) y del cuerpo del colchón (que añade terceras), y ANTES de la sección que
 * vuelve (que memoriza el clip ya acabado).
 *
 * QUÉ: en las pistas de sostén de la familia electrónica, de grave a agudo, una nota por debajo de
 * Do3 que suena a la vez (≥ 4 pasos) que otra ya puesta a 3-6 semitonos se sube una octava; a 1-2
 * (una segunda: racimo, no acorde) se quita. Si al subirla cae en una altura que ya suena, también
 * se quita (sería un unísono: nivel, no música). La nota más
 * grave no se toca nunca: es la que ancla el acorde. La quinta y la octava en el grave son limpias.
 *
 * Y EN LA BANDA (2026-10-19, PLAN-DIEZ F2.10). El censo del boletín (12 géneros ×3) ya no marca barro en la
 * electrónica; lo que queda es de banda: el pad de pop con Sol2-Si2 (43-47) en el 35 % de los compases y el pad y
 * los keys de funk. Misma regla para todas las familias, y fuera de la electrónica también para los TECLADOS de
 * acompañamiento (keys, chords, órgano): la mano izquierda del piano y del Hammond abre el acorde igual. Las guitarras
 * no: el Sol abierto lleva su Si2 y es idioma del instrumento (se reconocen por el timbre de la pista).
 *
 * Knob: window.VOICING_ABIERTO_EN_EL_GRAVE = false. Diagnóstico: window.VoicingAbiertoEnElGrave.stats().
 */
(function () {
  'use strict';

  const TECHO_DEL_GRAVE = 48;     // do3: el mismo umbral que el lector barro-grave
  const INTERVALO_MAXIMO = 6;     // hasta el tritono; la quinta justa ya es limpia
  const PASOS_TENIDOS = 4;
  const PISTAS_DE_SOSTEN = /^(pad|synth_pad|texture|cama)$/;
  const PISTAS_DE_TECLADO = /^(keys|chords|organ)$/;
  const TIMBRE_DE_CUERDA_PULSADA = /guitar|banjo|mandolin|bouzouki|ukulele|cavaquinho|cuatro|tres|oud|laud|sitar|harp|arpa|violao|charango/;
  const contadores = { clips: 0, subidas: 0, quitadas: 0 };

  function solape(notaA, notaB) {
    const inicioA = Number(notaA.startStep) || 0;
    const inicioB = Number(notaB.startStep) || 0;
    const finA = inicioA + Math.max(1, Number(notaA.durationSteps) || 1);
    const finB = inicioB + Math.max(1, Number(notaB.durationSteps) || 1);
    return Math.min(finA, finB) - Math.max(inicioA, inicioB);
  }

  // El intervalo MÁS ESTRECHO con una voz ya puesta en el grave (0 = ninguno que embarre).
  function rozaEnElGrave(altura, nota, puestas) {
    if (altura >= TECHO_DEL_GRAVE) return 0;
    let masEstrecho = 0;
    for (const otra of puestas) {
      const alturaOtra = Math.round(Number(otra.pitch));
      const intervalo = Math.abs(altura - alturaOtra);
      if (alturaOtra < TECHO_DEL_GRAVE && intervalo >= 1 && intervalo <= INTERVALO_MAXIMO
          && solape(nota, otra) >= PASOS_TENIDOS && (!masEstrecho || intervalo < masEstrecho)) masEstrecho = intervalo;
    }
    return masEstrecho;
  }

  function timbreDe(genero, pista) {
    try { return String((typeof window.getGenreTrackInstrument === 'function' && window.getGenreTrackInstrument(genero, pista)) || '').toLowerCase(); } catch (e) { window.RedDeFallos?.avisar(e, 'VoicingAbiertoEnElGrave.timbreDe'); return ''; }
  }

  function aplicar(clip) {
    if (window.VOICING_ABIERTO_EN_EL_GRAVE === false || !clip) return false;
    const pista = String(clip.trackId || '').toLowerCase();
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const familia = typeof window.getGenreFamily === 'function' ? String(window.getGenreFamily(genero) || '') : '';
    const esTecladoDeBanda = familia !== 'electronic' && PISTAS_DE_TECLADO.test(pista) && !TIMBRE_DE_CUERDA_PULSADA.test(timbreDe(genero, pista));
    if (!PISTAS_DE_SOSTEN.test(pista) && !esTecladoDeBanda) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return false;

    const { notas, cambios } = abrirEnElGrave(midiClip.notes);
    if (!cambios) return false;
    midiClip.notes = notas;
    contadores.clips += 1;
    return true;
  }

  /** La regla, sobre una lista de notas: la usan aplicar (al final de la cadena) y el ESCRITOR del colchón (TrancePad),
   *  que abre su acorde al escribirlo, después de colocarlo en su capa (2026-11-05, F3: el pad nacía cerrado y esta
   *  pasada lo abría luego: drum and bass 180, lofi 145, trance 112 alturas por canción). Devuelve las notas (sin las
   *  quitadas) y cuántas cambió; las subidas se mueven en el sitio. */
  function abrirEnElGrave(notasDeEntrada) {
    if (window.VOICING_ABIERTO_EN_EL_GRAVE === false || !Array.isArray(notasDeEntrada) || notasDeEntrada.length < 2) return { notas: notasDeEntrada, cambios: 0 };
    const deGraveAAgudo = notasDeEntrada.slice().sort((a, b) => Number(a.pitch) - Number(b.pitch));
    const puestas = [];
    const quitadas = new Set();
    let cambios = 0;
    for (const nota of deGraveAAgudo) {
      const altura = Math.round(Number(nota.pitch));
      if (!Number.isFinite(altura)) { puestas.push(nota); continue; }
      const intervalo = rozaEnElGrave(altura, nota, puestas);
      if (!intervalo) { puestas.push(nota); continue; }
      const arriba = altura + 12;
      const yaSuena = notasDeEntrada.some((otra) => otra !== nota && !quitadas.has(otra)
        && Math.round(Number(otra.pitch)) === arriba && solape(nota, otra) >= PASOS_TENIDOS);
      // Una SEGUNDA en el grave no es una voz del acorde sino un racimo (la cama de techno: Fa2
      // contra Fa#2). Subida una octava cae en la franja de los acordes y roza con ellos (medido:
      // 57 contra 58 en techno, ROCE-TENIDO nuevo); se quita. Terceras y cuartas sí suben.
      if (yaSuena || intervalo <= 2) {
        quitadas.add(nota);
        contadores.quitadas += 1;
      } else {
        nota.pitch = arriba;
        puestas.push(nota);
        contadores.subidas += 1;
      }
      cambios += 1;
    }
    return { notas: quitadas.size ? notasDeEntrada.filter((nota) => !quitadas.has(nota)) : notasDeEntrada, cambios };
  }

  window.VoicingAbiertoEnElGrave = {
    aplicar,
    // EL COLCHÓN SE COLOCA YA ABIERTO (2026-11-05, F3): la misma regla, llamada desde el pliegue al atril del embudo justo
    // después de bajar el golpe a su ventana —que es cuando la tercera cae bajo Do3—. La llamada del final de la cadena
    // (`aplicar`) queda como comprobación y no encuentra nada. Nombre propio para que la vara cuente las dos por separado.
    abrirAlColocar: (clip) => aplicar(clip),
    abrirEnElGrave,
    stats: () => Object.assign({}, contadores),
  };
})();
