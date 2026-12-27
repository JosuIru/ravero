/**
 * EL SITIO DEL SOLISTA — que el acompañamiento no ataque encima de la melodía.
 * ============================================================================
 * MEDIDO (2026-09-09, eval:frases sobre reportes/qa-snap-0909, 63 géneros): la mediana de
 * onsets del acompañamiento que caen en el MISMO paso que una nota del lead es del 45 %, y
 * hay géneros al tope — synthwave 100 %, goa 100 %, funkrock 95 %, trance 89 %, hardrock 82 %,
 * grunge 81 %, afrobeats 80 %, metal 77 %. Al 100 % literalmente no hay un solo ataque del
 * solista sin alguien encima. La propia vara toma jazz (16 %) como referencia de lo sano.
 *
 * No es un problema de notas: las notas están bien elegidas. Es que nadie deja hueco. Una
 * banda de verdad se aparta cuando entra la voz — el piano contesta EN el hueco, no encima.
 * Aquí se implementa esa cortesía y nada más.
 *
 * QUÉ HACE. Al escribir un clip de acompañamiento melódico, mira el clip del solista de ese
 * mismo compás y RETRASA un paso los ataques que coinciden con los suyos. No borra nada: la
 * densidad se conserva, solo se desplaza el golpe para que caiga en la respuesta. Si el paso
 * de destino está ocupado o también lo pisa el solista, la nota se queda como estaba — antes
 * un acompañamiento pobre que uno agujereado.
 *
 * QUÉ NO TOCA, y por qué:
 *  · La percusión y el bajo. El groove y el fundamento no son "acompañamiento" en este
 *    sentido: si el bombo se aparta de la melodía, se acabó el género.
 *  · El paso 0 del compás. Atacar todos juntos en el "1" es música, no atropello — es lo que
 *    hace que un compás suene fundado. La vara lo cuenta como pisada; el oído no.
 *  · Los géneros donde el unísono ES el idioma (unísono de metales, riff doblado): lista
 *    UNISONO_ES_EL_IDIOMA.
 *  · Más de la mitad de las coincidencias de un compás (TOPE_POR_COMPAS). Apartarse SIEMPRE
 *    sería otra mecánica, igual de delatora que no apartarse nunca: la banda coincide a
 *    veces, y ese acento compartido es justo lo que da peso al que se conserva.
 *
 * Va en el punto único de post-pases de refresh-managed-clip-midi, y es BIDIRECCIONAL por la
 * misma razón que el saneo de roce de ingravidez: el orden en que se escriben lead y capa no
 * está garantizado, así que al escribir el solista se re-despeja lo que ya tenga escrito el
 * acompañamiento de su tramo. Perseguirlo ruta por ruta es el juego perdido de siempre.
 *
 * Knob: window.SITIO_DEL_SOLISTA = false (apagar) · SITIO_DEL_SOLISTA_TOPE (def 0.5).
 * Diagnóstico: window.SitioDelSolista.estado() — coincidencias vistas y apartadas por género.
 */
(function () {
  'use strict';

  // QUIÉN ACOMPAÑA, SIN LISTA PROPIA (2026-09-09, la cazó check:gemelas al minuto de
  // escribirla): ya lo decide ancla-de-continuidad, que usa la misma noción para elegir el
  // hilo entre secciones. Se consume la suya y no se copia; el respaldo solo cubre el orden
  // de carga.
  const CAPAS_QUE_ACOMPANAN = (window.AnclaDeContinuidad && Array.isArray(window.AnclaDeContinuidad.CAPAS_DE_ACOMPANAMIENTO))
    ? window.AnclaDeContinuidad.CAPAS_DE_ACOMPANAMIENTO
    : ['guitar_rhythm', 'chords', 'keys', 'pad', 'synth_pad', 'arp', 'synth_stab', 'strings', 'texture', 'organ'];
  const esAcompanamiento = (pista) => CAPAS_QUE_ACOMPANAN.indexOf(pista) >= 0;
  // Generadores cuyo golpe en la negra es el pulso de la canción (ver despejar).
  const GENERADORES_QUE_SON_EL_PULSO = new Set(['LaPompePattern']);
  // FIGURAS QUE SON EL GROOVE (2026-10-01, espía de pila sobre el tres de salsa: 37 ritmos
  // distintos en 96 compases, los golpes del guajeo cayendo en 5, 7, 9, 11, 13). El montuno, el
  // skank, el oom-pah y el rasgueo viven en el contratiempo: la excepción de la pompe (solo las
  // negras) no los protege, y retrasar una semicorchea un golpe sí y otro no —según por dónde
  // cante el solista ese compás— deshace la figura y la descuadra de la clave. Una sección
  // rítmica no se aparta en el tiempo cuando entra la voz: BAJA. Estos generadores no se mueven;
  // sus golpes que coinciden con el solista ceden volumen, con el mismo tope que el desplazamiento.
  // EL CHANK Y LOS RASGUEOS TAMBIÉN SON EL GROOVE (2026-10-20, espía sobre funk: el chank se escribe
  // fijo en 0,2,3,6,8,10,11,14 y sonaba con el 6 en el 7, el 8 en el 9 y el 14 en el 15, distinto en
  // cada compás — este pase lo corría una semicorchea según por dónde cantara el solista). Lo mismo
  // vale para el rasgueo de pop, el strum de country, la batida de bossa y el fingerpicking: la
  // figura de la mano derecha es el pulso de la canción, y una semicorchea de más es «el motor».
  const GENERADORES_DE_FIGURA_CLAVADA = new Set(['MontunoPattern', 'SkankPattern', 'BalkanOomPah', 'RasgueoFlamenco',
    'FunkChank', 'PopRasgueo', 'PopJangle', 'CountryStrum', 'BossaBatida', 'FingerpickingAcustico']);
  const CESION_DE_VOLUMEN_AL_SOLISTA = 0.85;

  // QUIÉN ES SOLISTA: `isAutoDjSoloTrackId` (track-predicates.js), la respuesta única del
  // motor — melódica, no capa de acompañamiento, y no en el sótano. La primera versión miraba
  // /^(lead|melody|guitar_lead|instrument)$/ y dejaba fuera a media mesa: en los snapshots de
  // 63 géneros hay `brass` con notas en 13 géneros (en SKA los metales SON la melodía),
  // `flute` en 3, `winds` en 3 y `ney` en 1, todos sin recibir el pase.
  function esSolista(pista, notas) {
    return (typeof window.isAutoDjSoloTrackId === 'function')
      ? Boolean(window.isAutoDjSoloTrackId(pista, notas))
      : /^(lead|melody|guitar_lead|instrument)$/.test(pista);
  }

  // El unísono es la firma, no un defecto: aquí apartarse estropearía el género.
  // + TRANCE (2026-09-11, el usuario oye los electrónicos "más saturados y con menos emoción"). Sonda de
  // exportación compás a compás: en trance este pase apartaba el 48 % de las coincidencias con el lead
  // (96 de 200) y los ataques compartidos bajaban del 18 % al 11 %, sin ganar aire. En trance el stab y el
  // supersaw golpean con la melodía a propósito: apartarlos le quita pegada. En house (14 %) y synthwave (0)
  // apenas actúa, así que se quedan. Una canción medida: pendiente de oír.
  const UNISONO_ES_EL_IDIOMA = new Set(['metal', 'hardcore', 'gabber', 'punk', 'medieval', 'nativeamerican', 'trance']);

  const stats = { vistas: 0, apartadas: 0, porGenero: {} };

  function generoActual() {
    return String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
  }

  function nombreDePista(clip) {
    return String((clip && clip.trackId) || '').toLowerCase();
  }

  function midiClipDe(clip) {
    return (window.midiClips && clip && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
  }

  /** Los nombres de pista que existen ahora mismo en el arreglo. */
  function pistasDelArreglo() {
    const clips = (window.state && window.state.arrangement && window.state.arrangement.clips)
      || (window.arrangementState && window.arrangementState.clips) || [];
    const nombres = new Set();
    for (const c of clips) {
      const id = String((c && c.trackId) || '').toLowerCase();
      if (id) nombres.add(id);
    }
    return Array.from(nombres);
  }

  /** El clip de la otra voz que ocupa el mismo compás del arreglo. */
  function clipHermanoEnElMismoCompas(clip, buscaSolista) {
    if (typeof window.getClipsForTrack !== 'function') return null;
    const compas = Math.round(Number(clip.startBar) || 0);
    // Al buscar solista se recorren las pistas que de verdad hay en el arreglo, no una
    // lista de nombres: es lo que deja entrar a brass, flute, winds o ney.
    const candidatas = buscaSolista
      ? pistasDelArreglo().filter((p) => esSolista(p))
      : CAPAS_QUE_ACOMPANAN;
    for (const nombre of candidatas) {
      const encontrado = (window.getClipsForTrack(nombre) || [])
        .find((c) => Math.round(Number(c.startBar) || 0) === compas);
      if (encontrado) {
        const midi = midiClipDe(encontrado);
        if (midi && Array.isArray(midi.notes) && midi.notes.length) return midi;
      }
    }
    return null;
  }

  // Los golpes de una figura clavada que coinciden con el solista bajan de volumen, una sola vez
  // por nota (el pase corre en los dos sentidos). Devuelve cuántas notas cedieron.
  function cederVolumenAlSolista(ataquesQueCoinciden) {
    let cedidas = 0;
    for (const notasDelAtaque of ataquesQueCoinciden) {
      for (const nota of notasDelAtaque) {
        if (nota.__cedeAlSolista === true) continue;
        nota.velocity = Math.max(1, Math.round((Number(nota.velocity) || 80) * CESION_DE_VOLUMEN_AL_SOLISTA));
        nota.__cedeAlSolista = true;
        cedidas += 1;
      }
    }
    return cedidas;
  }

  /**
   * Aparta los ataques del acompañamiento que caen sobre los del solista.
   * Devuelve cuántos movió (0 si no había nada que hacer).
   */
  function despejar(midiAcompanamiento, midiSolista) {
    if (!midiAcompanamiento || !Array.isArray(midiAcompanamiento.notes)) return 0;
    if (!midiSolista || !Array.isArray(midiSolista.notes)) return 0;
    // La segunda voz de la tonada celta ya se escribe CONTRA el violín (unísono de sesión, segunda en notas
    // largas, respuestas en sus huecos): retrasarle un paso sus ataques rompía el unísono y movía la segunda
    // fuera del pulso (11-16).
    if (window.CeltaDeClip?.esTonadaIntacta(midiAcompanamiento)) return 0;
    // EL RIFF DE BANDA NO SE APARTA (2026-11-03, riffs-de-rock.js). Es la canción, no un acompañamiento: guitarra, bajo y
    // bombo lo tocan a la vez y cada vuelta tiene que ser la misma. Este pase corre también DESPUÉS de la cadena (cuando
    // se escribe el solista), así que la foto del final de refresh-managed-clip-midi no lo protegía. Medido en grunge
    // himno-sucio: las corcheas de la célula caían a la semicorchea siguiente en uno de cada dos compases (2,4,6 → 3,5,7).
    if (Array.isArray(midiAcompanamiento.__notasDelRiffDeBanda)) return 0;

    const largoDelClip = Number(midiAcompanamiento.length) || 32;
    const pasosDelSolista = new Set(
      midiSolista.notes.map((nota) => Math.round(Number(nota.startStep) || 0)),
    );
    if (pasosDelSolista.size === 0) return 0;

    const pasosOcupados = new Set(
      midiAcompanamiento.notes.map((nota) => Math.round(Number(nota.startStep) || 0)),
    );

    // POR ATAQUES, NO POR NOTAS (2026-09-29, «la pompe de gypsyswing no suena a manouche»). Un
    // ataque de acompañamiento es un ACORDE: todas las notas que empiezan en el mismo paso. Antes
    // se movía nota a nota, y tras mover la primera su destino quedaba «ocupado», así que el resto
    // del acorde ya no podía seguirla: cada acorde apartado se PARTÍA en una nota suelta un paso
    // tarde y el resto en su sitio (censo de gypsyswing: 209 golpes de pompe de una sola nota; tras
    // el cambio, 3). Ahora el acorde entero se aparta junto, o no se aparta.
    const porAtaques = true;
    // EL ACOMPAÑAMIENTO QUE ES EL PULSO NO SE APARTA (2026-09-29). La pompe es la batería de la
    // manouche: su golpe en cada negra ES el tiempo, y retrasarlo una semicorchea no deja sitio al
    // solista, le quita el suelo (censo: 270 de 897 golpes fuertes fuera del pulso). Sus golpes en
    // la negra se quedan; lo que cae entre medias (el upstroke) sí puede apartarse.
    const generador = String((midiAcompanamiento.__compositionTrace || {}).generator || '');
    const pulsoIntocable = GENERADORES_QUE_SON_EL_PULSO.has(generador);
    const ataques = new Map(); // paso → notas que empiezan ahí
    for (const nota of midiAcompanamiento.notes) {
      const paso = Math.round(Number(nota.startStep) || 0);
      if (paso % 16 === 0 || !pasosDelSolista.has(paso)) continue;
      if (pulsoIntocable && paso % 4 === 0) continue;
      if (!ataques.has(paso)) ataques.set(paso, []);
      ataques.get(paso).push(nota);
    }
    const coincidencias = porAtaques
      ? [...ataques.values()]
      : [...ataques.values()].flat().map((nota) => [nota]);
    if (coincidencias.length === 0) return 0;

    stats.vistas += coincidencias.length;

    const topeConfigurado = Number(window.SITIO_DEL_SOLISTA_TOPE);
    const proporcionTope = Number.isFinite(topeConfigurado) ? topeConfigurado : 0.5;
    const tope = Math.floor(coincidencias.length * Math.max(0, Math.min(1, proporcionTope)));
    if (tope <= 0) return 0;

    if (GENERADORES_DE_FIGURA_CLAVADA.has(generador)) {
      return cederVolumenAlSolista(coincidencias.slice(0, tope));
    }

    let apartadas = 0;
    let ataquesApartados = 0;
    for (const notasDelAtaque of coincidencias) {
      if (ataquesApartados >= tope) break;
      const paso = Math.round(Number(notasDelAtaque[0].startStep) || 0);
      const destino = paso + 1;
      // El destino tiene que estar libre en las DOS voces: si allí también canta el
      // solista, moverla es cambiar de sitio el atropello, no quitarlo.
      if (destino >= largoDelClip) continue;
      if (pasosOcupados.has(destino) || pasosDelSolista.has(destino)) continue;

      for (const nota of notasDelAtaque) {
        nota.startStep = destino;
        // La nota se acorta un paso en vez de invadir a la siguiente: el hueco lo paga
        // quien se aparta, no el compás entero.
        const duracion = Math.round(Number(nota.durationSteps) || 1);
        nota.durationSteps = Math.max(1, duracion - 1);
        apartadas += 1;
      }
      // El paso de origen solo queda libre si se ha ido TODO lo que empezaba en él.
      const quedaAlgo = midiAcompanamiento.notes.some((nota) => Math.round(Number(nota.startStep) || 0) === paso);
      if (!quedaAlgo) pasosOcupados.delete(paso);
      pasosOcupados.add(destino);
      ataquesApartados += 1;
    }

    if (apartadas > 0) {
      const genero = generoActual();
      stats.apartadas += apartadas;
      stats.porGenero[genero] = (stats.porGenero[genero] || 0) + apartadas;
      midiAcompanamiento.notes.sort(
        (a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0),
      );
      midiAcompanamiento.__sitioDelSolista = true;
    }
    return apartadas;
  }

  /**
   * Punto de entrada desde el post-pase único. Funciona en los dos sentidos: si el clip que
   * se acaba de escribir es acompañamiento, se aparta él; si es el solista, se re-despeja el
   * acompañamiento que ya estuviera escrito en su compás.
   */
  function hacerSitio(clip) {
    if (window.SITIO_DEL_SOLISTA === false) return 0;
    if (!clip) return 0;
    if (UNISONO_ES_EL_IDIOMA.has(generoActual())) return 0;

    const pista = nombreDePista(clip);
    if (esAcompanamiento(pista)) {
      return despejar(midiClipDe(clip), clipHermanoEnElMismoCompas(clip, true));
    }
    if (esSolista(pista, (midiClipDe(clip) || {}).notes)) {
      return despejar(clipHermanoEnElMismoCompas(clip, false), midiClipDe(clip));
    }
    return 0;
  }

  window.SitioDelSolista = {
    hacerSitio,
    estado() {
      return {
        coincidenciasVistas: stats.vistas,
        apartadas: stats.apartadas,
        porGenero: { ...stats.porGenero },
      };
    },
  };
})();
