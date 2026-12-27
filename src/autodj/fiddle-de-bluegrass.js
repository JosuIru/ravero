/**
 * FIDDLE DE BLUEGRASS — la cara bluegrass toca TONADAS de fiddle y la banda sigue sus acordes (2026-10-11).
 * ============================================================================
 * El usuario comparó nuestros violines con «30 Different Fiddle Styles» («nos falta una barbaridad»). Medido
 * con la vara de interpretación de violín (render del solista, semilla 7): el fiddle de la cara bluegrass
 * tocaba frases de BALADA country (PhraseBank country-balada-cell) a 1,3 notas/s, con vibrato en el 67 % de
 * las notas largas; el vídeo da ~9 notas/s y vibrato en una de cada cuatro. Un breakdown (Wheel Hoss, Angeline
 * the Baker) es una TONADA rápida con sus propios acordes: es la banda la que sigue a la tonada, no al revés.
 *
 * Aquí, solo con la cara bluegrass de country:
 *   · el solista toca tonadas reales de old-time y bluegrass (src/autocomposer/tonadas-americanas.js,
 *     generado desde thesession.org): AABB entera, dos vueltas por tonada y la siguiente del set, como en
 *     un jam. Corchea = 2 pasos: la cara se cuenta a la blanca (tempoPropio), como el reel celta;
 *   · el acorde de cada compás lo dice la tonada (getBandChordOffsetForBar lo pregunta aquí, detrás de la
 *     alineación externa): bajo, guitarra y banjo tocan los cambios de la melodía;
 *   · el fiddle de bluegrass no vibra (ver trigger-one-shot, celticStringBank) y ENTRA DESLIZANDO en las
 *     notas largas de tiempo fuerte (un tono por debajo, la mitad de las veces): el gesto del estilo.
 * La voz que canta se aparta en esta cara (un breakdown no tiene cantante).
 *
 * ADORNOS (2026-10-11, misma comparación: el vídeo tiene un 64 % de notas cortas y nosotros un 3 %). Tres gestos
 * del arco de bluegrass, ninguno roba valor a la tonada:
 *   · EL SHUFFLE 3-3-2: el acento cae en la 1.ª, 4.ª y 7.ª corchea del compás (el empuje sincopado del arco
 *     de bluegrass), no plano en cada negra;
 *   · DESLIZAMIENTO CORTO desde abajo en la corchea del tiempo fuerte, un compás sí y otro no: una gracia de
 *     40 ms adelantada al pulso (el mecanismo de los cuts celtas y los mordentes del flamenco);
 *   · DOBLE CUERDA: la cuerda al aire del acorde (raíz o quinta) como toque corto en los dos pulsos fuertes —
 *     la de CeltaDeClip; en celta empeoraba porque chocaba con bombo y bajo, el bluegrass no lleva batería.
 * Knob: window.BLUEGRASS_ADORNOS = false.
 * EL BANJO RUEDA (2026-10-28): en la cara bluegrass el banjo toca rolls sobre el acorde de la tonada (ver rodarElBanjo).
 * Knob: window.BLUEGRASS_TONADA = false. Diagnóstico: window.FiddleDeBluegrass.stats().
 */
(function () {
  'use strict';

  const PASOS_POR_CORCHEA = 2;
  const VUELTAS_POR_TONADA = 2;
  const FIDDLE_GRAVE = 55;        // Sol3: la cuerda más grave
  const FIDDLE_AGUDO = 88;        // Mi6: más arriba chilla
  const TONICA_GRAVE = 54;
  const TONICA_AGUDA = 66;
  const PASOS_DE_NOTA_LARGA = 4;
  const CORCHEAS_DEL_SHUFFLE = new Set([0, 3, 6]);
  const MS_DE_LA_GRACIA = 40;
  const contadores = { clips: 0, notas: 0, deslizadas: 0, gracias: 0, doblesCuerdas: 0, golpesDeShuffle: 0, notasDePaso: 0, acordesDados: 0, clipsDeAcordeon: 0, compasesDeRoll: 0 };

  function tonadas() {
    const banco = window.TonadasAmericanas;
    return banco && Array.isArray(banco.lista) ? banco.lista : [];
  }

  function activo() {
    if (window.BLUEGRASS_TONADA === false || !tonadas().length) return false;
    const estado = window.state || {};
    if (String(estado.autoComposerGenre || '').toLowerCase() !== 'country') return false;
    // Cajún desde el 2026-10-13: mismo motor de tonadas (el fiddle de Luisiana también toca tonadas de baile, con
    // dobles cuerdas y deslizamientos), con el acordeón de la cara a su lado.
    return /^(bluegrass|cajun)$/.test(caraDeLaCancion());
  }

  function caraDeLaCancion() {
    const receta = window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.recetaVivaDeCancion === 'function'
      ? window.UtilesDeClipMidi.recetaVivaDeCancion() : null;
    return String((receta && receta.name) || '').toLowerCase();
  }

  // EL ACORDEÓN TOCA LA TONADA (2026-10-13, «en cajún se pegan con los acordeones»). La pista `instrument` de la cara
  // cajún tocaba una melodía pentatónica propia —tres notas largas por compás, a contratiempo— en el registro del
  // violín, encima de la tonada: dos melodías que no se conocen. En una banda de Luisiana el acordeón y el fiddle
  // tocan la MISMA tonada a la vez; el fiddle la adorna y el acordeón la marca con el fuelle en cada negra.
  // Knob: window.CAJUN_ACORDEON_EN_LA_TONADA = false.
  function acordeonEnLaTonada(clip) {
    return String(clip.trackId || '').toLowerCase() === 'instrument' && window.CAJUN_ACORDEON_EN_LA_TONADA !== false
      && caraDeLaCancion() === 'cajun';
  }

  // El set de la canción: arranca en una tonada por número de canción y avanza una cada VUELTAS_POR_TONADA
  // vueltas. Determinista por compás absoluto: el solista y la banda calculan la misma tonada y el mismo compás.
  // EL SET NO VUELVE A EMPEZAR CON LA VENTANA (2026-12-25, juez de caras: COLA-RECICLADA en fiddle, acordeón y banjo de
  // bluegrass y cajún). Quien pregunta trae el compás del CLIP, que vive en el reloj de reproducción, y ese reloj da
  // la vuelta con la ventana del arreglo: medido en las canciones 1 de las dos caras, en el compás 111 el fiddle
  // callaba un compás y desde el 112 volvía a la PRIMERA tonada del set por su segundo compás —la tercera tonada no
  // llegaba a sonar nunca y los últimos 40-60 compases repetían lo ya oído—. El compás se lleva al reloj musical,
  // que no vuelve (lo mismo que el medley celta, celta-idiom.js): el set sigue por donde iba.
  function tonadaEnCompas(compasDelClip) {
    const lista = tonadas();
    const cancion = Math.max(0, Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const compasAbsoluto = typeof window.normalizarCompasAlRelojMusical === 'function'
      ? window.normalizarCompasAlRelojMusical(compasDelClip) : compasDelClip;
    let compas = Math.max(0, Math.round(Number(compasAbsoluto) || 0));
    let indice = cancion % lista.length;
    for (let vueltas = 0; vueltas < 400; vueltas += 1) {
      const tonada = lista[indice % lista.length];
      const largo = tonada.compases * VUELTAS_POR_TONADA;
      if (compas < largo) return { tonada, compasEnTonada: compas % tonada.compases, indice: indice % lista.length };
      compas -= largo;
      indice += 1;
    }
    return null;
  }

  /** Acorde del compás (semitonos desde la tónica) que dicta la tonada, o null si la cara no es bluegrass. */
  function acordeEn(genero, compasAbsoluto) {
    if (String(genero || '').toLowerCase() !== 'country' || !activo()) return null;
    const posicion = tonadaEnCompas(compasAbsoluto);
    if (!posicion) return null;
    const acorde = posicion.tonada.acordes[posicion.compasEnTonada];
    if (!Number.isFinite(acorde)) return null;
    contadores.acordesDados += 1;
    return acorde;
  }

  function claseDeAltura(altura) { return ((Math.round(altura) % 12) + 12) % 12; }

  // NOTAS DE PASO (2026-10-13). El fiddle real va a un 64-77 % de notas cortas y el nuestro a un 44 %: esas
  // cortas son carreras MELÓDICAS que el ABC de thesession no escribe. Partir la corchea en dos golpes a la MISMA
  // altura no sirve (se oye y se mide como una nota sola, probado y revertido el mismo día); lo que hace el
  // fiddler es rellenar el salto de tercera con la nota de la escala que queda en medio, en dos semicorcheas.
  // El 31 % de los pares de corcheas de las tonadas saltan una tercera. Se respetan los pulsos 0 y 8: ahí van
  // la apoyatura y la doble cuerda, que necesitan la corchea entera.
  // Knob: window.BLUEGRASS_NOTAS_DE_PASO = false.
  function rellenarTercerasConNotasDePaso(notas, escalaMayor) {
    const melodia = notas.filter((nota) => !nota.graceMs).sort((primera, segunda) => primera.startStep - segunda.startStep);
    const notasDePaso = [];
    for (let indice = 0; indice + 1 < melodia.length; indice += 1) {
      const actual = melodia[indice];
      const siguiente = melodia[indice + 1];
      if (actual.durationSteps !== PASOS_POR_CORCHEA || actual.startStep % 8 === 0) continue;
      if (siguiente.startStep !== actual.startStep + PASOS_POR_CORCHEA) continue;
      const salto = siguiente.pitch - actual.pitch;
      if (Math.abs(salto) !== 3 && Math.abs(salto) !== 4) continue;
      const direccion = Math.sign(salto);
      // La de la escala más cercana al centro del salto (en una tercera mayor, el tono; en una menor, la que haya).
      let alturaDePaso = null;
      for (const distancia of [2, 1, 3]) {
        if (distancia >= Math.abs(salto)) continue;
        if (escalaMayor.has(claseDeAltura(actual.pitch + direccion * distancia))) { alturaDePaso = actual.pitch + direccion * distancia; break; }
      }
      if (alturaDePaso === null) continue;
      actual.durationSteps = 1;
      const inicioDePaso = actual.startStep + 1;
      const fuerzaDePaso = Math.round((Number(actual.velocity) || 84) * 0.85);
      const notaDePaso = typeof window.createMidiNote === 'function'
        ? window.createMidiNote(alturaDePaso, inicioDePaso, 1, fuerzaDePaso)
        : { pitch: alturaDePaso, startStep: inicioDePaso, durationSteps: 1, velocity: fuerzaDePaso, selected: false };
      notaDePaso.__vozQueCanta = true;
      notaDePaso.__fiddleDeBluegrass = true;
      notasDePaso.push(notaDePaso);
    }
    contadores.notasDePaso += notasDePaso.length;
    return notas.concat(notasDePaso);
  }

  // EL BANJO RUEDA (2026-10-28). Medido con el arnés: el banjo de la cara bluegrass tocaba la figura genérica de
  // `instrument` (6 notas sueltas por compás en 0-3-6-7-11-12, la misma que el piano del honky-tonk). Un banjo de
  // bluegrass no acompaña así: RUEDA. Tres dedos sobre las cuerdas del acorde en corcheas seguidas —ocho por
  // compás, sin hueco— con el acento 3+3+2 (el mismo empuje que el arco del fiddle) y la quinta cuerda, la
  // corta, de bordón agudo en la tónica: suena en todos los acordes, y es esa nota fija arriba la que hace que
  // un roll suene a banjo y no a arpegio. La idea viene de los instrumentos de punteo que eligen solos el
  // patrón; los patrones son nuestros y cambian cada dos compases (la mano no repite un roll toda la canción).
  // Voces: B bajo (la raíz), M medio (la tercera), A alto (la quinta, arriba), D el bordón.
  const ROLLS_DE_BANJO = [
    ['B', 'M', 'A', 'D', 'M', 'A', 'D', 'A'],   // hacia delante
    ['B', 'M', 'A', 'D', 'A', 'M', 'B', 'A'],   // delante y atrás
    ['B', 'A', 'M', 'A', 'D', 'A', 'M', 'A'],   // pulgar que alterna
    ['A', 'M', 'B', 'A', 'M', 'B', 'D', 'A'],   // hacia atrás
  ];
  const ACORDES_MENORES = new Set([2, 4, 9]);   // ii, iii y vi de la tonada mayor
  function colocar(altura, desde, hasta) { let nota = altura; while (nota < desde) nota += 12; while (nota > hasta) nota -= 12; return nota; }
  function banjoQueRueda(clip) {
    if (String(clip.trackId || '').toLowerCase() !== 'instrument') return false;
    if (caraDeLaCancion() !== 'bluegrass') return false;
    const receta = window.UtilesDeClipMidi?.recetaVivaDeCancion?.();
    return /banjo/.test(String((receta && receta.bancos && receta.bancos.instrument) || ''));
  }
  function rodarElBanjo(midiClip, compasInicial, compases, tonica, pasosPorCompas) {
    const bordon = colocar(tonica, 67, 78);
    const notas = [];
    for (let compasDelClip = 0; compasDelClip < compases; compasDelClip += 1) {
      const compasAbsoluto = compasInicial + compasDelClip;
      const posicion = tonadaEnCompas(compasAbsoluto);
      const acorde = posicion ? posicion.tonada.acordes[posicion.compasEnTonada] : 0;
      const raiz = colocar(tonica + (Number.isFinite(acorde) ? acorde : 0), 60, 66);
      const alturas = { B: raiz, M: raiz + (ACORDES_MENORES.has(((acorde % 12) + 12) % 12) ? 3 : 4), A: colocar(raiz + 7, raiz + 5, 76), D: bordon };
      const roll = ROLLS_DE_BANJO[(Math.floor(compasAbsoluto / 2) * 5 + 1) % ROLLS_DE_BANJO.length];
      // LA CUERDA SIGUE SONANDO (2026-10-28, oído: «en bluegrass suenan un poco cortados»). Con dos pasos por nota
      // el banjo caía al final genérico de 50-120 ms: un staccato nota a nota. Una cuerda pulsada suena hasta que
      // el dedo vuelve a ELLA, así que cada nota dura hasta la siguiente de su misma voz (techo: media nota; el
      // bordón, que se pulsa menos, resuena por debajo de todo el roll).
      roll.forEach((voz, corchea) => {
        const fuerza = voz === 'D' ? 70 : (corchea === 0 || corchea === 3 || corchea === 6 ? 100 : 78);
        const paso = compasDelClip * pasosPorCompas + corchea * PASOS_POR_CORCHEA;
        let hastaLaMisma = 1;
        while (hastaLaMisma < roll.length && roll[(corchea + hastaLaMisma) % roll.length] !== voz) hastaLaMisma += 1;
        const duracion = Math.min(8, hastaLaMisma * PASOS_POR_CORCHEA);
        notas.push(typeof window.createMidiNote === 'function'
          ? window.createMidiNote(alturas[voz], paso, duracion, fuerza)
          : { pitch: alturas[voz], startStep: paso, durationSteps: duracion, velocity: fuerza, selected: false });
      });
    }
    midiClip.notes = notas;
    delete midiClip.__intentionalRest;
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;
    contadores.compasesDeRoll += compases;
    return notas.length;
  }

  function aplicar(clip) {
    if (!clip || !activo()) return;
    if (banjoQueRueda(clip)) {
      const midiDelBanjo = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      if (!midiDelBanjo || !(Array.isArray(midiDelBanjo.notes) && midiDelBanjo.notes.length)) return;   // si la sección lo calla, calla
      const estadoDelBanjo = window.state || {};
      const pasos = window.STEPS || 16;
      const tonicaDelBanjo = (Number(estadoDelBanjo.autoComposerPhraseRoot) || 62) + (Number(estadoDelBanjo.autoComposerKeyShift) || 0);
      rodarElBanjo(midiDelBanjo, Math.max(0, Math.round(Number(clip.startBar) || 0)),
        Math.max(1, Math.round(Number(clip.durationBars) || (Number(midiDelBanjo.length) / pasos) || 1)), tonicaDelBanjo, pasos);
      clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { generator: 'BanjoQueRueda', role: 'instrument' });
      return;
    }
    const esAcordeon = acordeonEnLaTonada(clip);
    if (String(clip.trackId || '').toLowerCase() !== 'lead' && !esAcordeon) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip) return;
    const estado = window.state || {};
    const pasosPorCompas = window.STEPS || 16;
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || (Number(midiClip.length) / pasosPorCompas) || 1));
    let tonica = (Number(estado.autoComposerPhraseRoot) || 62) + (Number(estado.autoComposerKeyShift) || 0);
    while (tonica > TONICA_AGUDA) tonica -= 12;
    while (tonica < TONICA_GRAVE) tonica += 12;
    const escalaMayor = new Set([0, 2, 4, 5, 7, 9, 11].map((intervalo) => claseDeAltura(tonica + intervalo)));
    const notas = [];
    for (let compasDelClip = 0; compasDelClip < compases; compasDelClip += 1) {
      const posicion = tonadaEnCompas(compasInicial + compasDelClip);
      if (!posicion) continue;
      // Las notas de la vuelta que caen en este compás de la tonada (la vuelta va en corcheas desde el compás 0).
      const desdeCorchea = posicion.compasEnTonada * posicion.tonada.corcheasPorCompas;
      const hastaCorchea = desdeCorchea + posicion.tonada.corcheasPorCompas;
      let corchea = 0;
      for (const [semitonos, corcheas] of posicion.tonada.vuelta) {
        const inicio = corchea;
        corchea += corcheas;
        if (inicio < desdeCorchea - 1e-6 || inicio >= hastaCorchea - 1e-6 || semitonos === null) continue;
        const pasoEnCompas = Math.round((inicio - desdeCorchea) * PASOS_POR_CORCHEA);
        const duracion = Math.max(1, Math.round(Math.min(corcheas, hastaCorchea - inicio) * PASOS_POR_CORCHEA));
        let altura = tonica + semitonos;
        while (altura > FIDDLE_AGUDO) altura -= 12;
        while (altura < FIDDLE_GRAVE) altura += 12;
        // El empuje del arco: con adornos, el shuffle 3-3-2; sin ellos, el pulso de cada negra.
        const conAdornos = window.BLUEGRASS_ADORNOS !== false && !esAcordeon;
        const corcheaEnCompas = Math.round(pasoEnCompas / PASOS_POR_CORCHEA);
        const velocidad = conAdornos
          ? (pasoEnCompas % PASOS_POR_CORCHEA === 0 && CORCHEAS_DEL_SHUFFLE.has(corcheaEnCompas) ? 104 : 80)
          : (pasoEnCompas % 4 === 0 ? 100 : 84);
        const nota = typeof window.createMidiNote === 'function'
          ? window.createMidiNote(altura, compasDelClip * pasosPorCompas + pasoEnCompas, duracion, velocidad)
          : { pitch: altura, startStep: compasDelClip * pasosPorCompas + pasoEnCompas, durationSteps: duracion, velocity: velocidad, selected: false };
        // ENTRA DESLIZANDO en la nota larga, seis de cada diez (determinista por posición): un tono por debajo si esa
        // nota es de la escala, si no un semitono. Antes solo la mitad de las del tiempo fuerte: el fiddle del vídeo
        // («30 Different Fiddle Styles», tramo grabado en directo) entra deslizando en la mitad de sus notas largas.
        if (!esAcordeon && duracion >= PASOS_DE_NOTA_LARGA && ((compasInicial + compasDelClip) * 7 + pasoEnCompas) % 10 < 6) {
          // RELATIVO (`bendDesde`): un pliegue de registro posterior dejaría rancio un `slideFromMidi` absoluto.
          nota.bendDesde = escalaMayor.has(claseDeAltura(altura - 2)) ? -2 : -1;
          contadores.deslizadas += 1;
        }
        // Deslizamiento corto: la corchea del tiempo fuerte (pasos 0 y 8), un compás sí y otro no, sin nota larga
        // (esa ya entra deslizando entera).
        if (conAdornos && duracion < PASOS_DE_NOTA_LARGA && pasoEnCompas % 8 === 0 && (compasInicial + compasDelClip) % 2 === 1) {
          const desde = escalaMayor.has(claseDeAltura(altura - 2)) ? altura - 2 : altura - 1;
          const gracia = typeof window.createMidiNote === 'function'
            ? window.createMidiNote(desde, compasDelClip * pasosPorCompas + pasoEnCompas, 1, Math.round(velocidad * 0.45))
            : { pitch: desde, startStep: compasDelClip * pasosPorCompas + pasoEnCompas, durationSteps: 1, velocity: Math.round(velocidad * 0.45), selected: false };
          gracia.graceMs = MS_DE_LA_GRACIA;
          gracia.microShift = typeof window.microShiftDePaso === 'function' ? window.microShiftDePaso(-0.22) : -0.035;
          gracia.__vozQueCanta = true;
          gracia.__fiddleDeBluegrass = true;
          notas.push(gracia);
          contadores.gracias += 1;
        }
        nota.__vozQueCanta = true;   // que el solista instrumental no la trocee en llamada/respuesta
        nota.__fiddleDeBluegrass = true;
        notas.push(nota);
        // EL SHUFFLE DEL ARCO (2026-10-11). El old-time del vídeo va a ~10 notas/s y el nuestro a 6,8 a la misma
        // velocidad de tonada: el fiddler no SOSTIENE la nota larga, la parte en golpes de arco de corchea sobre la
        // misma altura (el «Nashville shuffle»). Primer golpe con su acento y su deslizamiento; los siguientes,
        // alternando más flojo y algo más fuerte. Knob: window.BLUEGRASS_SHUFFLE = false.
        // El acordeón cajún hace lo mismo con el FUELLE: la nota larga se bombea en corcheas, no se sostiene.
        if ((conAdornos || esAcordeon) && window.BLUEGRASS_SHUFFLE !== false && duracion >= PASOS_DE_NOTA_LARGA) {
          nota.durationSteps = PASOS_POR_CORCHEA;
          for (let desplazamiento = PASOS_POR_CORCHEA, golpe = 1; desplazamiento < duracion; desplazamiento += PASOS_POR_CORCHEA, golpe += 1) {
            const inicioDelGolpe = compasDelClip * pasosPorCompas + pasoEnCompas + desplazamiento;
            const largoDelGolpe = Math.min(PASOS_POR_CORCHEA, duracion - desplazamiento);
            const fuerzaDelGolpe = golpe % 2 === 1 ? 78 : 90;
            const repetida = typeof window.createMidiNote === 'function'
              ? window.createMidiNote(altura, inicioDelGolpe, largoDelGolpe, fuerzaDelGolpe)
              : { pitch: altura, startStep: inicioDelGolpe, durationSteps: largoDelGolpe, velocity: fuerzaDelGolpe, selected: false };
            repetida.__vozQueCanta = true;
            repetida.__fiddleDeBluegrass = true;
            notas.push(repetida);
            if (!esAcordeon) contadores.golpesDeShuffle += 1;
          }
        }
      }
    }
    if (notas.length < 4) return;
    // Las notas de paso son del fiddler: el acordeón de cajún marca la tonada con el fuelle, sin carreras.
    // …Y SOLO SI LA SEMICORCHEA LLEGA A SONAR (2026-11-10, el usuario: «suena tan rápido que las notas salen mal»). La nota
    // de paso dura un paso: a 247 BPM son 60 ms. Medido en el bounce del fiddle solo: de 12,3 notas escritas por segundo
    // se asentaban en su altura 7,2; las de paso eran un borrón entre dos corcheas. Por debajo de 85 ms no se escriben.
    const msDelPaso = 60000 / Math.max(40, Number((window.state || {}).bpm) || 120) / 4;
    const conNotasDePaso = !esAcordeon && window.BLUEGRASS_ADORNOS !== false && window.BLUEGRASS_NOTAS_DE_PASO !== false && msDelPaso >= 85;
    midiClip.notes = conNotasDePaso ? rellenarTercerasConNotasDePaso(notas, escalaMayor) : notas;
    // Doble cuerda: la cuerda al aire del ACORDE de la tonada en cada compás.
    if (!esAcordeon && window.BLUEGRASS_ADORNOS !== false && window.CeltaDeClip && typeof window.CeltaDeClip.aplicarDoblesCuerdasFiddle === 'function') {
      const antes = midiClip.notes.length;
      window.CeltaDeClip.aplicarDoblesCuerdasFiddle(midiClip, (compasDelClip) => {
        const posicion = tonadaEnCompas(compasInicial + compasDelClip);
        const acorde = posicion ? posicion.tonada.acordes[posicion.compasEnTonada] : 0;
        return tonica + (Number.isFinite(acorde) ? acorde : 0);
      });
      for (const nota of midiClip.notes) { nota.__vozQueCanta = true; nota.__fiddleDeBluegrass = true; }
      contadores.doblesCuerdas += midiClip.notes.length - antes;
    }
    delete midiClip.__intentionalRest;
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    if (esAcordeon) contadores.clipsDeAcordeon += 1;
    else { contadores.clips += 1; contadores.notas += notas.length; }
    const posicionInicial = tonadaEnCompas(compasInicial);
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, {
      generator: (esAcordeon ? 'AcordeonDeCajun:' : 'FiddleDeBluegrass:') + (posicionInicial ? posicionInicial.tonada.nombre : '?'),
      role: esAcordeon ? 'instrument' : 'lead', fiddleDeBluegrass: true,
    });
  }

  function stats() { return Object.assign({ activo: activo(), tonadas: tonadas().length }, contadores); }

  window.FiddleDeBluegrass = { activo, acordeEn, tonadaEnCompas, aplicar, stats };
})();
