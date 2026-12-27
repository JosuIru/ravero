/**
 * SOLISTA INSTRUMENTAL — el lead deja de hacer de cantante.
 * ============================================================================
 * EL DIAGNÓSTICO (el usuario, 2026-09-24): «me pongo una canción de house en YouTube y otra en
 * Ravero y me siguen pareciendo de todo a 100». Convencían techno, celta, chillout y cinematic,
 * que en el mundo real son música INSTRUMENTAL. Los que no convencían son música de VOZ. En
 * house, el sitio de la diva lo ocupaba un pluck o un piano cantando sin parar (medido con el
 * arnés en el peak: ocupa el 77-92 % de cada compás, con 5-10 notas por compás). El banco de
 * frases de house lo dice en sus nombres (house-vocal-hook, house-diva-rise, house-diva-llamada)
 * y ninguna de sus nueve frases tiene un silencio. Y el `hueco` del generador electrónico solo lo
 * lee la familia driving del techno. Una melodía de cantante tocada por un sinte es karaoke MIDI:
 * suena a hilo musical aunque cada nota esté bien.
 *
 * QUÉ HACE. No compone nada nuevo: parte lo que ya escribió cualquiera de las dos rutas (banco
 * o ElectronicMelodyGenerator) para que suene a un instrumento de house, que llama y deja
 * contestar al groove:
 *   · FORMA DE 4 COMPASES, por compás musical absoluto: el 1 y el 3 llaman enteros, el 2 calla
 *     su segunda mitad y el 4 solo da el primer tiempo. El hueco es para el bombo, los acordes y
 *     el bajo, que en house son los protagonistas;
 *   · STAB: dentro del riff, ninguna nota pasa de una corchea. Es el piano o el pluck del house,
 *     que pica en vez de ligar;
 *   · la ÚLTIMA nota antes de cada silencio se sostiene hasta él (tope una blanca). Esto es a
 *     propósito: el 09-23 el usuario imitó el lead de house como «pipi piribipiribi», o sea,
 *     todo corto y sin final. La frase tiene que acabar en algo.
 *
 * Va casi al final de la cadena del envoltorio (refresh-managed-clip-midi), antes de la sección
 * que vuelve y del rubato: si fuera antes, el período, el gancho o el cierre de frase volverían
 * a rellenar el hueco. NO respeta el sello del tema (__songThemeProtegido), también a propósito:
 * el tema es justo lo que más cantaba, y la llamada del 1 y del 3 lo conserva reconocible.
 *
 * Desde el mismo día hay un segundo papel, la RESPUESTA, que toca justo en los huecos de la
 * llamada (funk: la guitarra solista contesta al lead). Ver REPARTO_POR_GENERO.
 *
 * Knob: window.SOLISTA_INSTRUMENTAL = false. Diagnóstico: window.SolistaInstrumental.estado().
 */
(function () {
  'use strict';

  // Empezó en house (el usuario, 2026-09-24: «1 y 3 como dices»; tras el A/B: «dale»). Se amplió
  // SOLO a los géneros cuya pista `lead` es claramente el sustituto del cantante. Medido con el
  // lector `tema`, la ocupación NO separa cantante de solista legítimo (el saxo de jazz ocupa el
  // 75-78 % y la guitarra de rock el 92-95 %, igual que el pluck de deep house): lo que decide es el
  // PAPEL. Y en la familia groove (funk, soul, rnb, gospel, reggae) el papel de la voz lo reparten
  // órgano, cuerdas, guitarra o keys según la canción, así que la regla de house partiría el colchón
  // o el comping: allí cada género entra con su propio reparto, mirado compás a compás.
  //
  // QUIÉN LLAMA Y QUIÉN RESPONDE, por género y pista. En funk (2026-09-24) el problema no era un
  // lead que cantaba sino TRES voces a la vez: en el estribillo la guitarra solista repetía la
  // misma línea de semicorcheas en casi todos los compases, encima del lead y de los metales. Lo
  // que hace una banda de funk instrumental (la de Nueva Orleans, la de los 70) es preguntar y responder: el lead
  // llama y la guitarra contesta en su hueco. Los metales ya tocan el riff con aire
  // (X--XX-X-X---X---) y no se tocan: son el gancho.
  const REPARTO_POR_GENERO = {
    house: { lead: 'llamada', melody: 'llamada' },
    deephouse: { lead: 'llamada', melody: 'llamada' },
    pop: { lead: 'llamada', melody: 'llamada' },
    funk: { lead: 'llamada', melody: 'llamada', guitar_lead: 'respuesta' },
    // soul: canta `guitar_lead` (epiano u órgano), en el verso sin un hueco. Las strings NO: en unas
    // canciones son melodía y en otras colchón, y quitar colchón en las bandas ya costó la queja de
    // «suenan vacías» (09-18).
    soul: { lead: 'llamada', guitar_lead: 'llamada' },
    // reggae: keys y guitar_lead sacaban las MISMAS frases del banco (reggae-rise, reggae-melodica),
    // solapadas, con la guitarra en línea continua todo el estribillo. Como en funk: una llama y la
    // otra contesta. Los metales (HornsDeReggae) ya tienen su idioma.
    reggae: { keys: 'llamada', guitar_lead: 'respuesta' },
    // gospel: el coro sampleado (strings = voz-coro) cantaba la melodía, 8-10 notas por compás. Forma
    // de frase sí, pero LIGADA: un coro picado en corcheas es un «ah-ah-ah».
    gospel: { strings: 'llamada-ligada' },
    // rnb se queda fuera a propósito: su melodía de cuerdas solo sale en el estribillo, ya respira, y
    // los protagonistas son los acordes de rhodes.
  };
  // Ventana [desde, hasta) en pasos que cada papel toca en cada compás de la frase de 4; null =
  // calla el compás entero. La llamada toca los compases 1 y 3 enteros, el 2 hasta la mitad y del
  // 4 solo el primer tiempo; la respuesta entra exactamente en esos huecos, así que las dos voces
  // encajan sin pisarse.
  const VENTANAS_POR_PAPEL = {
    llamada: [[0, 16], [0, 8], [0, 16], [0, 4]],
    'llamada-ligada': [[0, 16], [0, 8], [0, 16], [0, 4]],
    respuesta: [null, [8, 16], null, [4, 16]],
  };
  // Los papeles que NO se acortan a stab: el coro y los arcos respiran con la frase, pero no pican.
  const PAPELES_LIGADOS = new Set(['llamada-ligada']);
  const DURACION_MAXIMA_DEL_STAB = 2;       // una corchea: pica, no liga
  const DURACION_MAXIMA_DEL_REMATE = 8;     // una blanca: la frase acaba, no se alarga sin fin
  const contadores = { clips: 0, notasAntes: 0, notasDespues: 0 };

  function compasMusical(compasAbsoluto) {
    return typeof window.normalizarCompasAlRelojMusical === 'function'
      ? window.normalizarCompasAlRelojMusical(compasAbsoluto) : compasAbsoluto;
  }

  function aplicar(clip) {
    if (window.SOLISTA_INSTRUMENTAL === false || !clip) return;
    const genero = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
    const pista = String(clip.trackId || '').toLowerCase();
    const papel = (REPARTO_POR_GENERO[genero] || {})[pista];
    const ventanas = papel ? VENTANAS_POR_PAPEL[papel] : null;
    if (!ventanas) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;

    const pasosPorCompas = Math.max(8, Math.round(Number(window.STEPS) || 16));
    const compasDeInicio = compasMusical(Math.max(0, Math.round(Number(clip.startBar) || 0)));
    const inicioDe = (nota) => Math.max(0, Math.round(Number(nota.startStep) || 0));
    const duracionDe = (nota) => Math.max(1, Math.round(Number(nota.durationSteps ?? nota.duration) || 1));
    const ventanaDe = (paso) => {
      const compasDelClip = Math.floor(paso / pasosPorCompas);
      const ventana = ventanas[(((compasDeInicio + compasDelClip) % 4) + 4) % 4];
      return ventana ? [compasDelClip * pasosPorCompas + ventana[0], compasDelClip * pasosPorCompas + ventana[1]] : null;
    };

    // LO QUE CANTA LA VOZ NO SE PARTE (2026-10-10, «melodías cortas»): en country y soul el solista
    // canta el período de la partitura (voz-que-canta.js), que ya respira en sus compases 4 y 8 y deja
    // ahí contestar al lick. Partirlo en llamada 1-3 y picarlo a corcheas lo devolvía a frases de
    // 1,3 compases (medido en soul). Esas notas pasan tal cual; el resto del clip, como siempre.
    const cantada = (nota) => nota && nota.__vozQueCanta === true;
    // 1) El silencio: fuera las notas que arrancan fuera de la ventana de su papel.
    const vivas = midiClip.notes
      .filter((nota) => {
        if (cantada(nota)) return true;
        const ventana = ventanaDe(inicioDe(nota));
        return ventana && inicioDe(nota) >= ventana[0] && inicioDe(nota) < ventana[1];
      })
      .sort((a, b) => inicioDe(a) - inicioDe(b));
    // La LLAMADA nunca se queda sin notas: quedarse sin lead no es tocar como instrumento, es
    // desaparecer. La RESPUESTA sí: un clip corto que cae entero en un compás de llamada tiene que
    // callar. Con la guarda común se devolvía intacto y la guitarra seguía tocando encima.
    if (papel !== 'respuesta' && vivas.length < 2) return;

    // 2) La articulación: stab dentro del riff y remate sostenido antes de cada silencio.
    for (let indice = 0; indice < vivas.length; indice += 1) {
      const nota = vivas[indice];
      if (cantada(nota)) continue;
      const inicio = inicioDe(nota);
      const limiteDelCompas = ventanaDe(inicio)[1];
      const siguiente = vivas[indice + 1];
      const inicioSiguiente = siguiente ? Math.min(inicioDe(siguiente), limiteDelCompas) : limiteDelCompas;
      const espacioLibre = Math.max(1, inicioSiguiente - inicio);
      const esRemate = !siguiente || inicioDe(siguiente) >= limiteDelCompas
        || inicioDe(siguiente) - inicio > DURACION_MAXIMA_DEL_STAB * 2;
      const nueva = esRemate
        ? Math.min(DURACION_MAXIMA_DEL_REMATE, espacioLibre, Math.max(duracionDe(nota), espacioLibre))
        : Math.min(duracionDe(nota), PAPELES_LIGADOS.has(papel) ? espacioLibre : DURACION_MAXIMA_DEL_STAB, espacioLibre);
      if (nota.durationSteps !== undefined || nota.duration === undefined) nota.durationSteps = nueva;
      if (nota.duration !== undefined) nota.duration = nueva;
    }

    contadores.clips += 1;
    contadores.notasAntes += midiClip.notes.length;
    contadores.notasDespues += vivas.length;
    midiClip.notes = vivas;
    // Versión, no hora: modifiedAt solo se compara por igualdad (cachés de notas, dobladores), y el
    // motor no toca el reloj (check:motorpuro).
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('solista-instrumental', 'solista-instrumental', compasDeInicio); }
    catch (e) { window.RedDeFallos?.avisar(e, 'SolistaInstrumental.traza'); }
  }

  function estado() {
    const genero = String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
    return Object.assign({
      activo: window.SOLISTA_INSTRUMENTAL !== false,
      genero,
      aplicaAqui: Boolean(REPARTO_POR_GENERO[genero]),
    }, contadores);
  }

  window.SolistaInstrumental = { aplicar, estado };
})();
