/**
 * EL ESTRIBILLO SUBE — el solista canta el estribillo más arriba que el verso (2026-10-09).
 * ============================================================================
 * Lo midió el lector `melodia` (scripts/eval/lectores/melodia.js): en pop la cumbre de las frases
 * del estribillo quedaba a ≤ 0 semitonos de la del verso en 5 de 8 canciones, y mirando las celdas
 * TODAS las pistas tocaban a la misma altura media en verso y estribillo (solista 71/71): la
 * sección solo se distinguía por densidad. Subir en el estribillo es la convención de canción que
 * el oído espera (la seña con la que se reconoce que "ya llega"), y el pliegue al atril no podía
 * darla: mueve por octavas y solo lo que se sale (un A/B que dejaba quieto lo que cabe no cambió
 * nada en pop).
 *
 * Qué hace, en los clips del solista que caen en el estribillo: cada nota sube a la SIGUIENTE nota
 * del acorde si ya era del acorde (raíz → 3ª → 5ª → raíz), y una tercera de la escala si era de
 * paso. Así la subida ronda 3-5 semitonos, el contorno se conserva y el apoyo en el acorde no se
 * pierde (una transposición diatónica en bloque convertía cada 5ª en 7ª). La nota que subiría por
 * encima del techo del atril se queda donde está: un estribillo chillón es peor que uno plano.
 * Va antes de RegistroNegociado para que el acompañamiento se aparte de la altura nueva.
 *
 * Pop primero (decisión del usuario, 10-09: probar a oído en un género); el 10-10, con el censo entero
 * delante y el «dale» del usuario, rock, metal, soul y funkrock. Sello por nota
 * (__estribilloSube) contra la re-aplicación en re-refresh.
 * Knob: window.ESTRIBILLO_SUBE = false. Diagnóstico: window.EstribilloSube.stats().
 */
(function () {
  'use strict';

  // Pop desde el 10-09; metal, soul y funkrock desde el 10-10 (censo del lector `melodia`, 63 géneros ×
  // 4 canciones: CUMBRE-PLANA en metal 4/4, soul 2/4, funkrock 2/4; A/B pareado ×4: metal 0 → +1,5/+3 st
  // en las cuatro, funkrock +3/+4, soul mejor en 3 de 4). ROCK NO: su verso ya roza el techo del atril
  // [55,74], el A/B dejó la acusación igual (2/4) y sumó un roce tenido guitarra×teclas del 32 %.
  // + BOSSA (2026-11-26, juez de caras: CUMBRE-PLANA en seis de sus siete caras; su voz la escribe el generador de jazz
  // y ni el pliegue al atril ni la ventana del compositor la mueven: casi todas sus notas siguen la línea por grados).
  // Medido con el juez: moderna y tropicalia dejan de estar planas; classic y violão, con los peldaños de abajo. Probado y
  // descartado: subir por terceras de escala (igual), BAJAR el verso una tercera (peor: vuelven planas moderna y
  // tropicalia) y bajar la ventana del atril en el verso (no mueve nada). Queda slow-bossa: su flauta canta el verso a
  // 72-79, por encima del atril, y el techo de la ventana efectiva la dejaba peor.
  // + HARDROCK (2026-12-03, juez de caras: CUMBRE-PLANA en hammond-setentas). Su guitarra solista la escribe el
  // generador pentatónico, no la voz que canta, y nadie le colocaba el estribillo sobre el verso. Medido en 8 canciones,
  // con y sin: con un peldaño CUMBRE-PLANA 2 → 1 y desaparece un ROCE-TENIDO de las dos guitarras; con dos peldaños
  // (PELDANOS_POR_GENERO) 2 → 0, sin roces nuevos. Las dos SALTARINA de hardrock ya estaban y siguen.
  const GENEROS = /^(pop|metal|soul|funkrock|bossanova|hardrock|funk)$/;
  const SOLISTAS = /^(lead|melody|guitar_lead)$/;
  // «prechorus» contiene «chorus»: sin el ancla, el pre-estribillo subía también.
  // LA VOZ QUE LA CARA NOMBRA (2026-12-25): en bossa moderna canta el vibráfono de `instrument`, que no está en la lista, y su
  // estribillo quedaba 2 st bajo el verso. Sube ENTERO, como el riff, para no romper la línea por grados. La flauta de slow-bossa
  // (`guitar_lead`) sigue con la octava y los peldaños de bossa: en bloque, su canción 4 se quedaba 1 st bajo el verso.
  const esVozFueraDeLaLista = (pista) => !SOLISTAS.test(String(pista || '').toLowerCase()) && Boolean(window.OrchestralMelodyGenerator?.laCaraLaCantaPorGrados?.(pista));
  const ES_ESTRIBILLO = /^(chorus|hook|estribillo)/i;
  const MARGEN_SOBRE_EL_ATRIL = 2;
  // EN BOSSA EL ESTRIBILLO SUBE HASTA TRES PELDAÑOS (2026-11-26, juez: classic, slow y violão CUMBRE-PLANA). Su voz la
  // escribe el generador de jazz siguiendo la línea por grados, y el estribillo llega donde acabó el verso: medido en
  // classic, estribillos a 53-62 bajo un verso de 67-74. Un peldaño (raíz → 3ª) lo dejaba a 57-65, todavía debajo. Aquí el
  // clip entero sube el MAYOR número de peldaños (3, 2 o 1) con el que su cumbre cabe bajo el techo del atril: cada nota
  // sigue siendo del acorde si lo era, y el estribillo se coloca arriba sin salirse del saxo.
  const PELDANOS_POR_GENERO = { bossanova: 3, hardrock: 2 };
  // La octava justa y el techo sobre la cumbre del verso son SOLO de bossa (repaso del 12-03): al dar dos peldaños a
  // hardrock se le aplicaban también por estar en la tabla de arriba, y su estribillo podía subir una OCTAVA entera (76
  // donde con dos peldaños llega a 71). Medido en 8 canciones: con solo los peldaños el juez sale igual de limpio.
  const SUBE_LA_OCTAVA = /^bossanova$/;
  // …Y SU TECHO NO QUEDA BAJO EL VERSO (2026-11-26, juez: slow-bossa CUMBRE-PLANA). El techo es el del atril del saxo
  // (74 + 2), pero slow-bossa pone una flauta en esa pista y su período canta el verso a 79 (la variación A' sobre el IV
  // sube una cuarta): el estribillo topaba a 76, bajo el verso que ya había sonado. En bossa el techo llega hasta un
  // tono y medio sobre la cumbre del verso de ESTA canción, sin salir nunca del banco (el saxo para en 80).
  const SOBRE_LA_CUMBRE_DEL_VERSO = 3;
  const cumbreDelVersoPorCancion = new Map();
  const contadores = { clips: 0, notas: 0, topadasPorElTecho: 0, sinAcordes: 0, cantados: 0 };

  const claseDeAltura = (altura) => ((Math.round(altura) % 12) + 12) % 12;

  function seccionDelCompas(compas) {
    const contexto = typeof window.getArrangementContextForStep === 'function'
      ? window.getArrangementContextForStep(Math.max(0, compas) * (window.STEPS || 16)) : null;
    return String((contexto && ((contexto.section && contexto.section.name) || contexto.sectionName))
      || (window.state || {}).autoComposerBandSection || '');
  }

  // La siguiente altura por encima cuya clase está en el conjunto.
  function siguienteArriba(altura, clases) {
    for (let salto = 1; salto <= 12; salto += 1) if (clases.has(claseDeAltura(altura + salto))) return altura + salto;
    return altura;
  }
  // Dos notas de la escala por encima (una tercera diatónica).
  function terceraArriba(altura, clasesDeEscala) {
    return siguienteArriba(siguienteArriba(altura, clasesDeEscala), clasesDeEscala);
  }

  // Las notas del estribillo (las que sube un peldaño, topadas incluidas) una octava arriba, si todas caben bajo el techo.
  function subidaEnOctava(notas, deUnPeldano, techo) {
    const delEstribillo = notas.filter((nota) => deUnPeldano.has(nota));
    if (!delEstribillo.length || deUnPeldano.topadas) return null;
    if (delEstribillo.some((nota) => Math.round(Number(nota.pitch)) + 12 > techo)) return null;
    return new Map(delEstribillo.map((nota) => [nota, Math.round(Number(nota.pitch)) + 12]));
  }

  // CON VARIOS PELDAÑOS, LA NOTA DE PASO SIGUE A SU VECINA (2026-11-26, juez: slow-bossa SALTARINA, 48 → 42 % de paso con
  // la subida de tres peldaños). Tres peldaños llevan la nota del acorde a su octava (raíz → 3ª → 5ª → raíz), pero la de
  // paso sube tres terceras de escala (9-11 st): el paso entre las dos se volvía salto. Aquí la nota de paso sube lo mismo
  // que la nota del acorde más cercana en el tiempo y se cuadra a la escala: el contorno del verso, una octava arriba.
  function notasDePasoConSuVecina(candidatas, clasesDeEscala) {
    const delAcorde = candidatas.filter((candidata) => candidata.delAcorde);
    if (!delAcorde.length) return;
    for (const candidata of candidatas) {
      if (candidata.delAcorde) continue;
      const paso = Number(candidata.nota.startStep) || 0;
      const vecina = delAcorde.reduce((mejor, otra) => (Math.abs((Number(otra.nota.startStep) || 0) - paso) < Math.abs((Number(mejor.nota.startStep) || 0) - paso) ? otra : mejor), delAcorde[0]);
      const destino = Math.round(Number(candidata.nota.pitch)) + vecina.subida - Math.round(Number(vecina.nota.pitch));
      candidata.subida = [0, 1, -1].map((ajuste) => destino + ajuste).find((altura) => clasesDeEscala.has(claseDeAltura(altura))) ?? candidata.subida;
    }
  }

  // EL RIFF SUBE ENTERO (2026-12-03, juez: hardrock SALTARINA en 2 de 8 canciones). El riff de hardrock va por grados de
  // la pentatónica (1 ♭3 4 5), y subir cada nota por su cuenta a la siguiente del acorde lo deshacía: medido en
  // medio-tiempo-pesado, el verso canta 0-0-3-5 y su estribillo salía 3-3-7-8-12, con un 41 % de pasos y terceras mayores
  // donde había grados. Una banda toca el mismo riff una cuarta o una quinta más arriba: aquí todas las notas del
  // estribillo suben LO MISMO, lo que más notas deje en la escala (y en el acorde las que ya lo eran), y la que queda
  // fuera se cuadra a un semitono. Los intervalos del riff se conservan. Si ninguna subida cabe bajo el techo, peldaños.
  // + FUNK (mismo día): su guitarra solista contesta a la voz con celdas de vamp y el estribillo le quedaba 2,5 st BAJO el
  // verso en una cara soul; con la subida en bloque el juez sale limpio de eso en 8 canciones, sin defectos nuevos. La voz
  // de funk la escribe VozQueCanta y esto no la toca.
  const SUBE_EN_BLOQUE = /^(hardrock|funk)$/;
  const SUBIDAS_EN_BLOQUE = [5, 7, 4, 3];
  function subidaEnBloque(candidatas, clasesDeEscala, techo) {
    if (!candidatas.length) return null;
    let mejor = null;
    for (const semitonos of SUBIDAS_EN_BLOQUE) {
      if (candidatas.some((candidata) => Math.round(Number(candidata.nota.pitch)) + semitonos > techo)) continue;
      let encaje = 0;
      for (const candidata of candidatas) {
        const clase = claseDeAltura(Number(candidata.nota.pitch) + semitonos);
        if (clasesDeEscala.has(clase)) encaje += 1;
        if (candidata.delAcorde && candidata.acorde.has(clase)) encaje += 0.5;
      }
      if (!mejor || encaje > mejor.encaje) mejor = { semitonos, encaje };
    }
    if (!mejor) return null;
    const nuevas = new Map();
    for (const candidata of candidatas) {
      const destino = Math.round(Number(candidata.nota.pitch)) + mejor.semitonos;
      const cuadrada = [0, -1, 1].map((ajuste) => destino + ajuste).find((altura) => clasesDeEscala.has(claseDeAltura(altura)) && altura <= techo);
      nuevas.set(candidata.nota, cuadrada ?? destino);
    }
    return nuevas;
  }

  // Apunta la cumbre que el verso ya cantó en esta pista y devuelve el techo del estribillo (ver SOBRE_LA_CUMBRE_DEL_VERSO).
  function techoDelEstribillo(clip, midiClip, genero, atril, compasInicial, pasosPorCompas) {
    const techoDelAtril = Array.isArray(atril) ? atril[1] + MARGEN_SOBRE_EL_ATRIL : Infinity;
    if (!SUBE_LA_OCTAVA.test(genero) || !Array.isArray(atril)) return techoDelAtril;
    const clave = Math.round(Number((window.state || {}).autoComposerSongCounter) || 0) + '|' + String(clip.trackId);
    let cumbre = cumbreDelVersoPorCancion.get(clave) || 0;
    for (const nota of midiClip.notes) {
      const compas = compasInicial + Math.floor(Math.max(0, Number(nota && nota.startStep) || 0) / pasosPorCompas);
      if (/^verse|^verso/i.test(seccionDelCompas(compas))) cumbre = Math.max(cumbre, Math.round(Number(nota.pitch)) || 0);
    }
    if (cumbreDelVersoPorCancion.size > 40) cumbreDelVersoPorCancion.clear();
    cumbreDelVersoPorCancion.set(clave, cumbre);
    const utiles = window.UtilesDeClipMidi || {};
    const banco = typeof utiles.bancoEfectivoDePista === 'function' ? utiles.bancoEfectivoDePista(clip.trackId) : null;
    const ventanaDelBanco = banco && typeof utiles.ventanaRegistroDeBanco === 'function' ? utiles.ventanaRegistroDeBanco(banco) : null;
    if (!Array.isArray(ventanaDelBanco)) return techoDelAtril;
    return Math.max(techoDelAtril, Math.min(ventanaDelBanco[1], cumbre + SOBRE_LA_CUMBRE_DEL_VERSO));
  }

  // Qué subida se queda el clip: la octava justa (bossa), el riff entero (hardrock, funk) o los peldaños que quepan.
  function subidaElegida(genero, midiClip, subidasDelClip, techo, subeEntera) {
    let nuevas = subidasDelClip(1);
    // Primero, la octava justa (2026-11-26, slow-bossa SALTARINA): el estribillo de bossa llega escrito una octava bajo el
    // verso, y subirlo entero conserva cada intervalo y cada nota del acorde; los peldaños, que con la 7ª en el acorde suben
    // cada nota una cantidad distinta, quedan para cuando la octava no cabe bajo el techo.
    const enOctava = SUBE_LA_OCTAVA.test(genero) ? subidaEnOctava(midiClip.notes, subidasDelClip(1), techo) : null;
    const delRiffEntero = SUBE_EN_BLOQUE.test(genero) || subeEntera ? subidasDelClip(1, true) : null;
    if (enOctava) nuevas = enOctava;
    else if (delRiffEntero) nuevas = delRiffEntero;
    else for (let peldanos = PELDANOS_POR_GENERO[genero] || 1; peldanos > 1; peldanos -= 1) {
      const candidatas = subidasDelClip(peldanos);
      if (candidatas.size && !candidatas.topadas) { nuevas = candidatas; break; }
    }
    return nuevas;
  }

  function aplicar(clip) {
    if (window.ESTRIBILLO_SUBE === false || !clip) return;
    if (!SOLISTAS.test(String(clip.trackId || '').toLowerCase()) && !esVozFueraDeLaLista(clip.trackId)) return;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (!GENEROS.test(genero)) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    if (midiClip.__songThemeProtegido) return;
    // LA VOZ QUE CANTA YA VIENE EN SU REGISTRO (2026-10-16, PLAN-DIEZ F3.6). VozQueCanta compone el estribillo
    // con su tema y su altura; subirle nota a nota al siguiente tono del acorde deformaba el contorno y dejaba
    // la cadencia en la 3ª (auditoría: 9-10,5 st sobre el verso en pop/soul; lo habitual, 3-7). Las notas
    // cantadas llevan __vozQueCanta; si el clip las tiene, esto no toca nada. Knob: ESTRIBILLO_RESPETA_LA_VOZ.
    if (window.ESTRIBILLO_RESPETA_LA_VOZ !== false && midiClip.notes.some((nota) => nota && nota.__vozQueCanta)) { contadores.cantados += 1; return; }
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    const escala = window.FuerteEsAcorde && typeof window.FuerteEsAcorde.escalaViva === 'function'
      ? window.FuerteEsAcorde.escalaViva() : null;
    if (!raices || !raices.length || !escala) { contadores.sinAcordes += 1; return; }
    const pasosPorCompas = window.STEPS || 16;
    const compasInicial = Math.round(Number(clip.startBar) || 0);
    const atril = (((window.UtilesDeClipMidi || {}).REGISTRO_POR_GENERO_Y_ATRIL || {})[genero] || {})[String(clip.trackId).toLowerCase()];
    const techo = techoDelEstribillo(clip, midiClip, genero, atril, compasInicial, pasosPorCompas);

    const subirUnPeldano = (altura, acorde) => (acorde.has(claseDeAltura(altura)) ? siguienteArriba(altura, acorde) : terceraArriba(altura, escala.pcs));
    const subidasDelClip = (peldanos, enBloque = false) => {
      const nuevas = new Map();
      const candidatas = [];
      for (const nota of midiClip.notes) {
        if (!nota || nota.__estribilloSube || !Number.isFinite(Number(nota.pitch))) continue;
        const compasDelClip = Math.floor(Math.max(0, Number(nota.startStep) || 0) / pasosPorCompas);
        if (!ES_ESTRIBILLO.test(seccionDelCompas(compasInicial + compasDelClip))) continue;
        const raiz = Number(raices[Math.min(compasDelClip, raices.length - 1)]);
        if (!Number.isFinite(raiz)) continue;
        const acorde = window.FuerteEsAcorde.acordeReal(raiz, escala);
        let subida = Math.round(Number(nota.pitch));
        for (let peldano = 0; peldano < peldanos; peldano += 1) subida = subirUnPeldano(subida, acorde);
        candidatas.push({ nota, subida, acorde, delAcorde: acorde.has(claseDeAltura(Number(nota.pitch))) });
      }
      if (enBloque) return subidaEnBloque(candidatas, escala.pcs, techo);
      if (peldanos > 1) notasDePasoConSuVecina(candidatas, escala.pcs);
      for (const { nota, subida } of candidatas) {
        // La nota que se saldría del techo del atril se queda donde está: sube lo de abajo y la cumbre
        // queda topada. Descartar el clip entero (primera versión) dejaba sin subir el estribillo de las
        // caras cuyo verso ya roza el techo (pop «nocturno»: verso hasta 84 con atril [64,82]).
        if (subida > techo) { nuevas.topadas = (nuevas.topadas || 0) + 1; continue; }
        nuevas.set(nota, subida);
      }
      return nuevas;
    };
    const nuevas = subidaElegida(genero, midiClip, subidasDelClip, techo, esVozFueraDeLaLista(clip.trackId));
    contadores.topadasPorElTecho += nuevas.topadas || 0;
    if (!nuevas.size) return;
    for (const [nota, altura] of nuevas) { nota.pitch = altura; nota.__estribilloSube = true; }
    contadores.clips += 1;
    contadores.notas += nuevas.size;
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora: el motor no toca el reloj (check:motorpuro)
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { estribilloSube: true });
  }

  function stats() { return Object.assign({ activo: window.ESTRIBILLO_SUBE !== false }, contadores); }

  window.EstribilloSube = { aplicar, stats };
})();
