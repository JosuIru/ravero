/**
 * ELECTRÓNICA · LO QUE SOSTIENE — los pads de trance y líquido
 * ============================================================================
 * POR QUÉ APARTE de `electronica-que-pulsa.js`: un pad no decide cuándo golpear sino
 * cuánto durar, y eso le cambia todo — conduce voces (`voiceLeadTriadCerca` está aquí
 * porque solo la usan ellos), esquiva a quien canta en vez de acentuar, y su problema es
 * el roce sostenido, no el ataque.
 *
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14 (quinta tanda: antes salieron
 * ingravidez, flamenco, balcánica y el comping). No hay reescritura: el cuerpo es el mismo
 * línea por línea, y la huella de `clip-midi-fingerprint` lo prueba.
 *
 * LOS AYUDANTES COMPARTIDOS llegan por `window.UtilesDeClipMidi`, el namespace único que
 * ya usan las otras familias extraídas.
 */
(function() {
  'use strict';

  function voiceLeadTriadCerca(rootMidi, tercera, prevTones, regLow, regHigh, quinta) {
    // La QUINTA también entra por parámetro (2026-07-28). Iba clavada a 7 y era la última
    // vía por la que el pad se salía del modo: con la 3ª ya diatónica, en A frigio el
    // acorde sobre G salía G-Bb-D correcto, pero los grados con quinta DISMINUIDA seguían
    // sonando con quinta justa → una nota ajena a la escala en el acompañamiento mientras
    // la melodía iba bien. Es el mismo fallo que se corrigió en chordTonesFijo (r314); esta
    // rama —la del voice-leading, que es la que se usa cuando hay acorde por compás— se
    // quedó sin arreglar y por eso el acordeón de balcánica seguía con acento.
    const intervalos = [0, tercera, Number.isFinite(quinta) ? quinta : 7];
    const ref = (Array.isArray(prevTones) && prevTones.length)
      ? prevTones.slice().sort((a, b) => a - b)
      : null;
    const centro = ref ? ref[Math.floor(ref.length / 2)] : (regLow + regHigh) / 2;
    const tones = intervalos.map((intervalo) => {
      const pc = (((Math.round(rootMidi) + intervalo) % 12) + 12) % 12;
      let best = null;
      let bestDist = Infinity;
      for (let oct = Math.floor(regLow / 12) - 1; oct <= Math.ceil(regHigh / 12) + 1; oct += 1) {
        const cand = oct * 12 + pc;
        if (cand < regLow || cand > regHigh) continue;
        const dist = Math.abs(cand - centro);
        if (dist < bestDist) { best = cand; bestDist = dist; }
      }
      return best != null ? best : Math.max(regLow, Math.min(regHigh, Math.round(rootMidi) + intervalo));
    });
    return tones.sort((a, b) => a - b);
  }

  // EL COLCHÓN ALTO SE CONDUCE (2026-11-07, lector `paralelas`: las cuerdas de lofi, 3/3 canciones, el 75 % de sus
  // cambios de acorde en 5.ª paralela). Raíz + 5.ª (+ 8.ª) siempre en fundamental y pegadas a la raíz: cada vez que la
  // raíz se mueve, las dos voces se mueven igual, y eso son las quintas paralelas de libro, lo que más delata un teclado
  // apilando. Se queda el color (abierto, sin 3.ª: es lo que lo separa del pad medio), pero en cada compás se elige la
  // POSTURA —5.ª (raíz abajo) o 4.ª (la quinta debajo de la raíz)— y la octava, de modo que ningún par de voces vaya de
  // 5.ª/8.ª justa a la misma por movimiento directo, moviéndose lo menos posible y dentro de su atril.
  // Las posturas de un compás: 5.ª (raíz abajo) y 4.ª (quinta abajo), con la 8.ª encima si va abierto, con la raíz en
  // todas las octavas del registro útil (la base puede nacer dos octavas por encima del atril).
  function posturasDelAlto(base, quinta, abierto, plegar) {
    const posturas = [];
    const claseDeLaRaiz = ((Math.round(base) % 12) + 12) % 12;
    for (let raiz = claseDeLaRaiz + 36; raiz <= 96; raiz += 12) {
      posturas.push(plegar(abierto ? [raiz, raiz + quinta, raiz + 12] : [raiz, raiz + quinta]));
      posturas.push(plegar(abierto ? [raiz + quinta - 12, raiz, raiz + quinta] : [raiz + quinta - 12, raiz]));
    }
    const unicas = new Map(posturas.map((voces) => { const ordenadas = voces.slice().sort((a, b) => a - b); return [ordenadas.join(), ordenadas]; }));
    return [...unicas.values()];
  }
  function vaEnParalelo(antes, ahora) {
    const claseDe = (intervalo) => ((intervalo % 12) + 12) % 12;
    const justa = (intervalo) => claseDe(intervalo) === 7 || (claseDe(intervalo) === 0 && intervalo !== 0);
    for (let voz = 1; voz < Math.min(antes.length, ahora.length); voz += 1) {
      const intervaloAntes = antes[voz] - antes[voz - 1];
      const intervaloAhora = ahora[voz] - ahora[voz - 1];
      if (!justa(intervaloAntes) || !justa(intervaloAhora) || claseDe(intervaloAntes) !== claseDe(intervaloAhora)) continue;
      const mueveGrave = ahora[voz - 1] - antes[voz - 1];
      const mueveAguda = ahora[voz] - antes[voz];
      if ((mueveGrave || mueveAguda) && Math.sign(mueveGrave) === Math.sign(mueveAguda)) return true;
    }
    return false;
  }
  function colchonAltoConducido(base, quinta, abierto, anterior, plegar, atril) {
    const deSiempre = plegar(abierto ? [base, base + quinta, base + 12] : [base, base + quinta]).sort((a, b) => a - b);
    // Solo las posturas que caben en el atril (si lo hay): lo que se salga lo recolocaría el pliegue nota a nota. Sin
    // atril, a no más de una 5.ª de su registro, para que la conducción no lo arrastre hasta el pad medio. La 8.ª de
    // encima (abierto) abarca 12 semitonos y en un atril estrecho no siempre cabe: entonces va a dos voces.
    const caben = (margen) => (voces) => (Array.isArray(atril)
      ? voces[0] >= atril[0] - margen && voces[voces.length - 1] <= atril[1] + margen
      : Math.abs(voces[0] - deSiempre[0]) <= 7 + margen);
    const candidatasCon = (margen) => {
      const conTodas = posturasDelAlto(base, quinta, abierto, plegar).filter(caben(margen));
      return conTodas.length || !abierto ? conTodas : posturasDelAlto(base, quinta, false, plegar).filter(caben(margen));
    };
    const candidatas = candidatasCon(0);
    if (!candidatas.length) return deSiempre;
    const antes = Array.isArray(anterior) && anterior.length ? anterior.slice().sort((a, b) => a - b) : deSiempre;
    const clasesDe = (voces) => [...new Set(voces.map((p) => ((p % 12) + 12) % 12))].sort().join();
    const movimiento = (voces) => voces.reduce((suma, altura, voz) => suma + Math.abs(altura - antes[Math.min(voz, antes.length - 1)]), 0);
    // Con un atril que pisa el del solista (chillout: cuerdas 46-62 bajo un lead en 56-72), moverse lo menos posible
    // lo dejaba derivar hacia arriba, dentro de la franja del solista (SE-PISAN, 46 % de los compases, censo del 11-08).
    // Medio punto por semitono de distancia al tercio bajo del atril: la conducción manda, y a igualdad gana el grave.
    const anclaDelRegistro = Array.isArray(atril) ? atril[0] + (atril[1] - atril[0]) / 3 : null;
    const coste = (voces) => movimiento(voces) + (anclaDelRegistro === null ? 0 : 0.5 * Math.abs(voces.reduce((suma, altura) => suma + altura, 0) / voces.length - anclaDelRegistro));
    const masCercana = (lista) => lista.reduce((mejor, voces) => (coste(voces) < coste(mejor) ? voces : mejor), lista[0]);
    // Mismo acorde que el compás anterior (o sin compás anterior): nada que conducir, la postura más cercana.
    const hayCambio = antes !== deSiempre && clasesDe(antes) !== clasesDe(deSiempre);
    if (!hayCambio) return masCercana(candidatas);
    // Un atril estrecho (lofi: 55-66) no siempre deja una postura limpia (La♭ → Sol: la 5.ª baja en paralelo y las dos 4.as
    // se salen por un semitono): antes que la paralela, se acepta salirse hasta una 3.ª menor, que el pliegue tolera.
    for (const margen of [0, 3]) {
      const limpias = candidatasCon(margen).filter((voces) => !vaEnParalelo(antes, voces));
      if (limpias.length) return masCercana(limpias);
    }
    return masCercana(candidatas);
  }

  // Dónde vive el colchón alto: el atril de su capa cruzado con el banco, y cómo se pliega (en bloque) al techo del banco.
  function registroDelColchonAlto(trackId, trackLower, dentroDelColchon) {
    // …Y DENTRO DE LA TESITURA DEL INSTRUMENTO QUE LO TOCA (2026-09-15, el vigía del
    // usuario en classical, dos alarmas seguidas: "strings se sale de su registro (máx
    // MIDI 76, su ventana acaba en 64)"). Este colchón alto suma hasta DOS OCTAVAS sobre
    // la raíz del compás (+12 de base, +12 del registro rotado, +12 de la 8ª abierta) y
    // nada lo acotaba: con la tónica en 57 se plantaba en 81-93. En un pad de síntesis da
    // igual —no tiene tesitura—, pero desde que el colchón acordal lo tocan bancos REALES
    // (classical, orchestral, newage: sección de cuerda, chelo) esas notas están fuera de
    // lo muestreado y salen estiradas o plegadas por la red de emergencia.
    // Se pliega por OCTAVAS al techo de la ficha del banco, que conserva la nota del
    // acorde. Modular y no `while` a propósito: check:instrumentos cuenta los pliegues a
    // mano y bloquea si crecen. Sin ficha (los presets synth no la tienen) no se toca nada.
    const fichas = window.FichasDeInstrumento;
    // `_arpGenre` era una local del monolito que no viajó con la familia al trocearla:
    // aquí lanzaba ReferenceError dentro del try/catch y el pad se quedaba sin escribir
    // (lo cazó check:reads el 2026-09-16). Se lee el género igual que lo hacía el original.
    const generoDelPad = String(state.autoComposerGenre || '').toLowerCase();
    const bancoDeLaPista = (typeof window.getGenreTrackInstrument === 'function')
      ? window.getGenreTrackInstrument(generoDelPad, trackId) : null;
    const tesitura = (fichas && bancoDeLaPista && typeof fichas.tesituraDe === 'function')
      ? fichas.tesituraDe(bancoDeLaPista) : null;
    const techoDelBanco = tesitura && Number.isFinite(tesitura.aguda ?? tesitura.max) ? (tesitura.aguda ?? tesitura.max) : null;   // la ficha dice `aguda` (2026-11-07: leía `max` y no plegaba nunca)
    const dentroDeTesitura = (pitch) => {
      if (!Number.isFinite(techoDelBanco) || pitch <= techoDelBanco) return pitch;
      const octavasDeMas = Math.ceil((pitch - techoDelBanco) / 12);
      return pitch - (octavasDeMas * 12);
    };
    // La postura se pliega EN BLOQUE (toda a la vez, por la octava que pide su voz más aguda): plegando nota a nota, la
    // 4.ª elegida para no ir en paralelo volvía a ser la misma 5.ª al bajar solo su voz de arriba.
    // Y DENTRO DE SU ATRIL, que es donde el pliegue del embudo lo va a dejar (lofi: cuerdas en 53-66, y el colchón
    // nacía en 70-94). Si nace fuera, el pliegue lo baja entero y luego sube nota a nota lo que queda bajo el suelo
    // del banco: la 4.ª Mi♭-La♭ volvía como la 5.ª La♭-Mi♭.
    // Cruzado con el banco (el violín de lofi empieza en Sol3 y el atril en Fa3): una voz bajo el suelo del banco la
    // sube el pliegue con todo su compás, y la raíz acababa a semitono de la 7.ª de las keys. Solo si deja una octava.
    const atrilDelGenero = window.PartituraVertical?.repartoDe?.(generoDelPad, trackId, state.autoComposerMacroPhase)?.octava
      || ((window.UtilesDeClipMidi?.REGISTRO_POR_GENERO_Y_ATRIL || {})[generoDelPad] || {})[trackLower] || null;
    const cruceConElBanco = Array.isArray(atrilDelGenero) && tesitura && Number.isFinite(tesitura.grave) && Number.isFinite(tesitura.aguda)
      ? [Math.max(atrilDelGenero[0], tesitura.grave), Math.min(atrilDelGenero[1], tesitura.aguda)] : null;
    const atrilDelColchon = cruceConElBanco && cruceConElBanco[1] - cruceConElBanco[0] >= 11 ? cruceConElBanco : atrilDelGenero;
    // El banco y el techo del colchón, en bloque. El atril no se pliega aquí: las posturas se prueban en cinco octavas
    // y se filtran por él (colchonAltoConducido), y plegando al atril la 4.ª que se sale un semitono caía una octava.
    const plegarEnBloque = (voces) => {
      const aguda = Math.max(...voces);
      const techo = Math.min(88, dentroDeTesitura(aguda));
      const desplazamiento = aguda > techo ? -12 * Math.ceil((aguda - techo) / 12) : 0;
      return voces.map((altura) => dentroDelColchon(altura + desplazamiento));
    };
    return { atrilDelColchon, plegarEnBloque };
  }

  // CADA FAMILIA SOSTIENE A SU MANERA (2026-12-21, el usuario: «las melodías de acompañantes siempre son como
  // familiares en todos los géneros»). El escritor-común del barrido lo confirma: este colchón —tríada en bloque atacada
  // en el uno de cada compás— suena en 18 géneros, de trance a blues, country, medieval, hip-hop o reggaetón. La
  // armonía no cambia (misma conducción, mismo esquive); cambia CÓMO la toca cada idioma:
  //   organoQueEmpuja  blues/soul/gospel: el órgano entra una corchea ANTES del acorde nuevo (el «push») y lo deja.
  //   escalonado       country/world/celta/balcánica: las voces entran una tras otra, el lloro del steel o el fuelle.
  //   bordon           medieval: raíz y quinta, sin tercera, tenidas mientras la raíz no cambie.
  //   rodado           hiphop/lofi/chillout: el rhodes rueda el acorde de abajo arriba y entra en el 2.º tiempo
  //                    uno de cada dos compases.
  //   largo            trap/drill/asiandub/ambient/newage: solo se ataca cuando cambia la raíz; el resto, se deja.
  //   suspension       pop: en los compases abiertos la tercera llega tarde (sus4 que resuelve en el tiempo 3).
  //   respiraEnElTres  reggaeton/afrobeats/raggamuffin/dancehall: dos golpes, el uno y el «y» del 3 del dembow.
  // Lo electrónico de club conserva el tenido: ahí la nota larga sin gesto ES el idioma.
  const MANERAS_DEL_COLCHON = [
    [/^(blues|soul|gospel|funk|funkrock)$/, 'organoQueEmpuja'],
    [/^(country|world|celtic|balkan|balkanbeats|flamenco|gypsyswing)$/, 'escalonado'],
    [/^(medieval)$/, 'bordon'],
    [/^(hiphop|lofi|chillout|jazz)$/, 'rodado'],
    [/^(trap|drill|asiandub|ambient|newage)$/, 'largo'],
    [/^(pop|acustico)$/, 'suspension'],
    [/^(reggaeton|afrobeats|raggamuffin|dancehall)$/, 'respiraEnElTres'],
  ];
  function maneraDelColchon(genero) {
    if (window.MANERA_DEL_COLCHON === false) return 'tenido';
    const fila = MANERAS_DEL_COLCHON.find(([patron]) => patron.test(String(genero || '').toLowerCase()));
    return fila ? fila[1] : 'tenido';
  }
  // La cuarta del sus solo si es nota de la escala (sobre el IV de un mayor sería un tritono ajeno).
  function cuartaDiatonica(raiz) {
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || intervalos.length < 7) return null;
    const tonica = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
    const relativa = ((((raiz + 5) - tonica) % 12) + 12) % 12;
    return intervalos.some((grado) => ((Number(grado) % 12) + 12) % 12 === relativa) ? raiz + 5 : null;
  }

  // El acorde del compás, tocado a la manera de su familia (tabla de arriba). Sacado de generarPadTrance, que pasaba
  // de su tope: aquí solo se ESCRIBE el gesto; qué acorde es y cuánto esquiva lo decide quien llama.
  function tocarElAcordeASuManera(delCompas) {
    const { manera, chordTones, off, SPB, bar, abierto, velJitter, velocidadesDelAcorde, raizDelCompasColchon, cambiaLaRaiz, tercera, padNotes, mkPad, velEsquiva } = delCompas;
    if (manera === 'largo' && !cambiaLaRaiz && bar > 0) {
      // Misma raíz: el acorde que ya suena se alarga (sostenerElPadEnVezDeReatacar funde la misma altura).
      chordTones.forEach((altura, voz) => padNotes.push(mkPad(altura, off, SPB, velEsquiva(velocidadesDelAcorde[voz] - 6, altura))));
    } else if (manera === 'bordon') {
      // Raíz y quinta del acorde, sin tercera: lo grave que sostiene una zanfona o un órgano portativo.
      let raizGrave = raizDelCompasColchon;
      while (raizGrave > 57) raizGrave -= 12;
      while (raizGrave < 45) raizGrave += 12;
      const quintaDelBordon = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizGrave, tercera, 10)?.quinta ?? 7;
      padNotes.push(mkPad(raizGrave, off, SPB, velEsquiva(60 + velJitter, raizGrave)));
      padNotes.push(mkPad(raizGrave + quintaDelBordon, off, SPB, velEsquiva(50 + velJitter, raizGrave + quintaDelBordon)));
    } else if (manera === 'organoQueEmpuja' && cambiaLaRaiz && bar > 0) {
      // El push: entra una corchea antes del compás; la nota que suena del acorde anterior se corta ahí.
      const anticipo = Math.max(1, Math.round(SPB / 8));
      for (const nota of padNotes) {
        const finNota = (Number(nota.startStep) || 0) + (Number(nota.durationSteps) || 0);
        if (finNota > off - anticipo && (Number(nota.startStep) || 0) < off - anticipo) nota.durationSteps = Math.max(1, off - anticipo - nota.startStep);
      }
      chordTones.forEach((altura, voz) => padNotes.push(mkPad(altura, off - anticipo, SPB + anticipo, velEsquiva(velocidadesDelAcorde[voz] + 4, altura))));
    } else if (manera === 'escalonado') {
      const separacion = Math.max(1, Math.round(SPB / 8));
      chordTones.forEach((altura, voz) => padNotes.push(mkPad(altura, off + voz * separacion, SPB - voz * separacion, velEsquiva(velocidadesDelAcorde[voz], altura))));
    } else if (manera === 'rodado') {
      const entrada = (bar % 2 === 1) ? Math.round(SPB / 4) : 0;
      chordTones.forEach((altura, voz) => padNotes.push(mkPad(altura, off + entrada + voz, SPB - entrada - voz, velEsquiva(velocidadesDelAcorde[voz] - 4, altura))));
    } else if (manera === 'respiraEnElTres') {
      const segundo = Math.round(SPB * 0.625);
      chordTones.forEach((altura, voz) => {
        padNotes.push(mkPad(altura, off, Math.round(SPB / 2), velEsquiva(velocidadesDelAcorde[voz], altura)));
        padNotes.push(mkPad(altura, off + segundo, SPB - segundo, velEsquiva(velocidadesDelAcorde[voz] - 10, altura)));
      });
    } else if (manera === 'suspension' && abierto && cuartaDiatonica(chordTones.find((altura) => ((altura - raizDelCompasColchon) % 12 + 12) % 12 === 0) ?? -100) !== null) {
      const raizSonando = chordTones.find((altura) => ((altura - raizDelCompasColchon) % 12 + 12) % 12 === 0);
      const terceraSonando = chordTones.find((altura) => { const intervalo = ((altura - raizSonando) % 12 + 12) % 12; return intervalo === 3 || intervalo === 4; });
      const mitad = Math.round(SPB / 2);
      chordTones.forEach((altura, voz) => {
        if (altura !== terceraSonando) { padNotes.push(mkPad(altura, off, SPB, velEsquiva(velocidadesDelAcorde[voz], altura))); return; }
        const cuarta = altura - ((altura - raizSonando) % 12) + 5;   // la cuarta en la octava de la tercera
        padNotes.push(mkPad(cuarta, off, mitad, velEsquiva(velocidadesDelAcorde[voz], cuarta)));
        padNotes.push(mkPad(altura, off + mitad, SPB - mitad, velEsquiva(velocidadesDelAcorde[voz] - 4, altura)));
      });
    } else {
      padNotes.push(mkPad(chordTones[0], off, SPB, velEsquiva(velocidadesDelAcorde[0], chordTones[0])));
      padNotes.push(mkPad(chordTones[1], off, SPB, velEsquiva(velocidadesDelAcorde[1], chordTones[1])));
      padNotes.push(mkPad(chordTones[2], off, SPB, velEsquiva(velocidadesDelAcorde[2], chordTones[2])));
    }
  }

  function generarPadTrance(midiClip, contexto) {
    const { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    let padRoot = chordRootForClip;
    while (padRoot > 64) padRoot -= 12;
    while (padRoot < 52) padRoot += 12;
    const esMenorPad = window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale);
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    // EL COLCHÓN ESCRIBE EL CLIP ENTERO (2026-11-05, F2 tanda 7). Con el tope de 8 compases, rellenarClipHastaSuDuracion
    // copiaba los 8 primeros en los 8 siguientes de un clip de 16, y la armonía de la segunda mitad era la de la primera
    // (disco cósmica: Sol-Mi♭-Do-Re encima de La-Si♭-Re-Sol; FuerteEsAcorde movía 714 notas del pad). Un acorde por
    // compás no cuesta nada: se sigue la progresión hasta el final.
    const genBars = Math.min(clipBars, 64);
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    // SE PLIEGA, NO SE RECORTA (2026-11-06, F6): el colchón alto de strings suma hasta dos octavas sobre la raíz y, sin
    // ficha del banco que lo pliegue (los presets de síntesis de lofi), `Math.min(88, …)` dejaba cada nota de más en un
    // Mi6: un Mi sobre Fa menor, y FuerteEsAcorde lo movía después (lofi: 119 notas por canción). Por octavas, modular.
    const dentroDelColchon = (p) => (p > 88 ? p - 12 * Math.ceil((p - 88) / 12) : (p < 40 ? p + 12 * Math.ceil((40 - p) / 12) : p));
    const mkPad = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(dentroDelColchon(p), st, d, v)
      : { pitch: dentroDelColchon(p), startStep: st, durationSteps: d, velocity: v, selected: false });
    // strings ≠ pad: el auditor cazó ambos CLONADOS (mismo noteHash ×21 = capa
    // doblada que solo suma nivel sin aportar). El pad lleva la tríada en registro
    // medio; strings el colchón ALTO y abierto (8ª y 5ª+8ª, sin 3ª) — capas
    // complementarias en vez de dobladas.
    const esStringsAlto = trackLower === 'strings';
    // Variación POR CLIP para romper el clonado (el auditor cazaba ×21 pads con el
    // MISMO noteHash: dos clips en el mismo acorde salían idénticos). seed varía por
    // startBar, así que derivamos de él la INVERSIÓN de la tríada (fundamental/1ª/2ª)
    // y el REGISTRO; cada clip un voicing distinto, sin dejar de ser un pad sostenido.
    const tercera = esMenorPad ? 3 : 4;
    const inversion = (seed >>> 2) % 3; // 0 fundamental · 1 primera · 2 segunda
    // Sube una octava en ~la mitad de los clips, pero solo si no rozamos el techo
    // del banco (evita que el clamp a 88 vuelva a clonar voicings agudos).
    const registroPad = ((seed >>> 5) & 1) && padRoot <= 57 ? 12 : 0;
    // Tríada con inversión: subo una octava las voces más graves según `inversion`.
    // 3ª DIATÓNICA (auditoría 07-23): la 3ª por regex de escala chocaba sobre acordes no-tónica.
    //
    // Y LA 5ª TAMBIÉN (2026-07-28, "el acordeón de balcánica no está en el mismo idioma que
    // el resto"). La tercera ya se pedía diatónica pero la quinta iba clavada a 7, y en los
    // modos que tienen algún grado con quinta DISMINUIDA eso mete una nota fuera de la
    // escala. Medido en el snapshot de balkan (D frigio, raíz 50): el lead salía con
    // [0,2,3,5,7,9,10] —frigio exacto— y el pad con [0,4,5,7,9,10], donde ese 4 es un MI
    // natural. Viene del acorde sobre A: con quinta justa da A-C-E (menor), cuando en D
    // frigio el V grado es A-C-Eb (disminuido). Un semitono, pero es el que hace que el
    // acompañamiento suene en otro modo que la melodía.
    const acordeDelPad = window.UtilesDeClipMidi.acordeDiatonicoDesde(padRoot + registroPad, tercera, 10);
    const chordTonesFijo = [0, acordeDelPad.tercera, acordeDelPad.quinta ?? 7]
      .map((intervalo, idx) => padRoot + registroPad + intervalo + (idx < inversion ? 12 : 0))
      .sort((a, b) => a - b);
    // VOICE-LEADING (07-22): antes el colchón sostenía UN acorde por clip (chordRootForClip)
    // mientras la progresión cambiaba debajo → armonía desincronizada en clips largos. Ahora, si
    // hay acorde por compás, el pad lo SIGUE, voicando cada acorde por el mínimo movimiento desde
    // el anterior (se desliza suave).
    const voiceLeadOn = Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length > 0;
    // Arranque desde el voicing con que TERMINÓ el clip anterior de esta pista (voice-leading.js):
    // cada clip de 2 compases partía de la fundamental sorteada y la conducción interna se
    // reiniciaba — un salto cada dos compases.
    let prevTonesVL = (typeof window.ultimoVoicingDePista === 'function' && window.ultimoVoicingDePista(trackId, Number(clip.startBar) || 0)) || chordTonesFijo;
    // EL COLCHÓN ESQUIVA A LA MELODÍA (2026-08-09). El pad está bien armonizado —sigue
    // la progresión con voice-leading— y aun así el detector marca su roce con el lead
    // (synthwave: 7,3% de 2ª menor y 7,0% de 9ª). La razón es que nadie los presenta:
    // el pad elige sus notas sin saber qué canta la melodía encima, y cuando coinciden a
    // semitono el resultado es un roce sostenido, que es de lo más audible que hay.
    // No se puede arreglar por el otro lado —anclar el hook al acorde le quita la gracia,
    // probado y descartado— así que lo hace el colchón, que para eso es acompañamiento:
    // la voz del pad que roce con la melodía de su compás entra MUY floja. El acorde
    // conserva sus tres notas (no se vuelve a la diada) y el roce deja de oírse.
    const clasesDelLeadPorCompas = new Map();
    if (typeof window.getClipsForTrack === 'function') {
      try {
        // …Y TAMBIÉN A LA SEGUNDA VOZ (2026-08-11). El esquive solo miraba el clip 'lead',
        // y el detector de choque vertical seguía marcando en MEDIA los roces del pad con
        // instrument (synthwave 6,3 % instrument×pad) y con keys (rock guitar_rhythm×keys):
        // la melodía que roza no siempre vive en la pista llamada 'lead'. Ahora el colchón
        // esquiva a TODAS las voces cantantes. Mismo knob (PAD_ESQUIVA_MELODIA).
        // …Y AL SOLISTA DE GUITARRA, SIN MIRARSE A SÍ MISMO (2026-11-21, barrido nocturno: metal thrash, roce tenido
        // guitar_lead+keys en el 34 % de los compases —la bordadura en díadas Si/Re→Do/Mi♭ contra el acorde tenido—). En
        // metal el colchón ES `keys`: la lista no tenía guitar_lead y en cambio el pad se leía a sí mismo.
        const pistasMelodicasAEsquivar = ['lead', 'instrument', 'keys', 'melody', 'guitar_lead']
          .filter((pista) => pista !== String(trackId || '').toLowerCase());
        for (const pistaEsq of pistasMelodicasAEsquivar)
        for (const clipLead of (window.getClipsForTrack(pistaEsq) || [])) {
          {
            // Sello para el RE-ESQUIVE (2026-08-11): el pad suele escribirse ANTES de que
            // exista el clip del lead, así que este esquive veía un mapa vacío y no podía
            // esquivar nada (synthwave seguía rozando lead×pad tras ampliar la lista de
            // pistas). Se apunta la versión más nueva de las melodías vistas; el pase de
            // mantenimiento regenera el pad cuando esa versión cambie (mismo mecanismo que
            // el refresco de doblados caducados).
            const mcVer = (clipLead && clipLead.midiClipId && typeof getMidiClip === 'function') ? getMidiClip(clipLead.midiClipId) : null;
            const ver = Number(mcVer && mcVer.modifiedAt) || 0;
            if (ver > (Number(midiClip.__esquiveDeLeadVersion) || 0)) midiClip.__esquiveDeLeadVersion = ver;
          }
          const mcLead = (clipLead && clipLead.midiClipId && typeof getMidiClip === 'function')
            ? getMidiClip(clipLead.midiClipId) : null;
          if (!mcLead || !Array.isArray(mcLead.notes)) continue;
          const barBase = Math.round(Number(clipLead.startBar) || 0);
          for (const nLead of mcLead.notes) {
            if (!nLead || !Number.isFinite(nLead.pitch)) continue;
            const barLead = barBase + Math.floor((Number(nLead.startStep) || 0) / SPB);
            if (!clasesDelLeadPorCompas.has(barLead)) clasesDelLeadPorCompas.set(barLead, new Set());
            clasesDelLeadPorCompas.get(barLead).add((((Math.round(nLead.pitch) % 12) + 12) % 12));
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "sin lead a la vista: el pad va como siempre"); }
    }
    midiClip.__esquivaMelodia = true;
      if (!Number.isFinite(Number(midiClip.__esquiveDeLeadVersion))) midiClip.__esquiveDeLeadVersion = 0;
    const rozaConLaMelodia = (pitch, barAbsoluto) => {
      const clases = clasesDelLeadPorCompas.get(barAbsoluto);
      if (!clases || !clases.size) return false;
      const clase = (((Math.round(pitch) % 12) + 12) % 12);
      return clases.has((clase + 1) % 12) || clases.has((clase + 11) % 12);
    };
    // Las cuerdas, solo para decidir la séptima de color (abajo): no entran en el esquive por velocidad de la tríada, y el
    // propio colchón de cuerdas no se mira a sí mismo.
    // …y los ACORDES (2026-11-21, barrido nocturno: gospel marcha-victoria, pad con maj7 —Fa♯54 sobre Sol, Si59 sobre Do—
    // contra el piano que dobla la raíz un semitono arriba, Sol55 y Do60: roce tenido en el 18 % de los compases). Desde que
    // la marcha es mayor (11-20) su séptima de color es la mayor, y el piano no se miraba.
    const pistasQueNoRoza = ['strings', 'chords'].filter((pista) => pista !== String(trackId).toLowerCase());
    const rozaConLasCuerdas = window.UtilesDeClipMidi?.construirDetectorDeRoceConMelodia
      ? window.UtilesDeClipMidi.construirDetectorDeRoceConMelodia(pistasQueNoRoza) : () => false;
    if (esStringsAlto) midiClip.__colchonConducido = true; // la sección que vuelve no lo re-ancla (seccion-que-vuelve.js)
    let prevAltoStrings = esStringsAlto && typeof window.ultimoVoicingDePista === 'function'
      ? window.ultimoVoicingDePista(trackId, Number(clip.startBar) || 0) : null;
    const padNotes = [];
    const manera = esStringsAlto ? 'tenido' : maneraDelColchon(state.autoComposerGenre);
    let raizAnteriorDelColchon = null;
    for (let bar = 0; bar < genBars; bar += 1) {
      const off = bar * SPB;
      const abierto = ((seed >> 1) + bar) % 2 === 1;
      // Humanización mínima de velocidad: respira y, de paso, desempata el hash
      // entre clips que compartieran acorde+voicing.
      const velJitter = ((seed >> (bar % 7)) & 3) - 1; // -1..+2
      let chordTones = chordTonesFijo;
      if (voiceLeadOn && !esStringsAlto) {
        const rawRootBar = Number(chordRootPerBarForClip[bar]);
        const rootBar = Number.isFinite(rawRootBar) ? rawRootBar : padRoot;
        const acordeDelCompas = window.UtilesDeClipMidi.acordeDiatonicoDesde(rootBar, tercera, 10);
        chordTones = voiceLeadTriadCerca(rootBar, acordeDelCompas.tercera, prevTonesVL, 48, 67, acordeDelCompas.quinta);
        prevTonesVL = chordTones;
        if (typeof window.recordarVoicingDePista === 'function') window.recordarVoicingDePista(trackId, chordTones, (Number(clip.startBar) || 0) + bar);
      }
      if (esStringsAlto) {
        // Colchón ALTO y abierto (8ª + 5ª, sin 3ª), registro rotado por seed para
        // complementar al pad medio en vez de doblarlo.
        // …PERO SIGUIENDO EL ACORDE (2026-08-09). El voicing abierto es una decisión de
        // color; que además se quedara clavado en la raíz del compás 0 no lo era. La misma
        // condición que apaga el voice-leading (que es otra cosa: suavizar el salto entre
        // acordes) le estaba congelando la armonía: medido en edm, strings con UNA raíz en
        // 18 compases mientras el bajo recorría siete. Unas cuerdas que no cambian de
        // acorde cuando cambia el acorde no son un pedal, son un olvido.
        const rawRootStrings = Number(chordRootPerBarForClip[bar]);
        const raizDelCompas = (Number.isFinite(rawRootStrings))
          ? rawRootStrings : padRoot;
        const { atrilDelColchon, plegarEnBloque } = registroDelColchonAlto(trackId, trackLower, dentroDelColchon);
        const altoBase = raizDelCompas + 12 + registroPad + (inversion === 2 ? 12 : 0);
        const quintaDelCompas = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizDelCompas, tercera, 10)?.quinta ?? 7;
        const alto = colchonAltoConducido(altoBase, quintaDelCompas, abierto, prevAltoStrings, plegarEnBloque, atrilDelColchon);
        prevAltoStrings = alto;
        if (typeof window.recordarVoicingDePista === 'function') window.recordarVoicingDePista(trackId, alto, (Number(clip.startBar) || 0) + bar);
        const velocidadesDelAlto = [50, 42, 34];
        alto.forEach((altura, voz) => padNotes.push(mkPad(altura, off, SPB, velocidadesDelAlto[voz] + velJitter)));
      } else {
        // LA TERCERA ES EL COLOR, NO UN ADORNO (2026-08-09, oído: "acordes pobres…
        // reparte cuatro golpes por acorde separados entre sí"). La 3ª voz solo entraba
        // en los compases "abiertos" —uno de cada dos— para que el colchón respirara, y
        // el resultado medido es que el acorde suena a DIADA: 2,09 voces por golpe en
        // synthwave, 2,08 en trance, 2,00 en dark. Raíz + quinta sin tercera es un power
        // chord: no dice si el acorde es mayor o menor, que es justo lo que da color.
        // El colchón sigue respirando, pero por DINÁMICA (la tercera entra más floja en
        // los compases cerrados) en vez de por ausencia — que es como respira un pad de
        // verdad.
        // anterior.
        const barAbs = Math.round(Number(clip.startBar) || 0) + bar;
        const velEsquiva = (v, pitch) => (rozaConLaMelodia(pitch, barAbs) ? Math.max(8, Math.round(v * 0.28)) : v);
        const velocidadesDelAcorde = [62 + velJitter, 52 + velJitter, (abierto ? 44 : 32) + velJitter];
        const raizDelCompasColchon = Number.isFinite(Number(chordRootPerBarForClip?.[bar])) ? Number(chordRootPerBarForClip[bar]) : padRoot;
        const cambiaLaRaiz = raizAnteriorDelColchon === null || (raizDelCompasColchon - raizAnteriorDelColchon) % 12 !== 0;
        raizAnteriorDelColchon = raizDelCompasColchon;
        tocarElAcordeASuManera({ manera, chordTones, off, SPB, bar, abierto, velJitter, velocidadesDelAcorde, raizDelCompasColchon, cambiaLaRaiz, tercera, padNotes, mkPad, velEsquiva });
        // LA SÉPTIMA EN EL COLCHÓN DE LOS GÉNEROS QUE LA PIDEN (2026-10-29, vara de cartas: el pad de lofi era una
        // tríada en todos los compases). La lista y el intervalo son los del comping (ritmica-desde-patron): m7 sobre
        // menores, maj7/dom7 por grado, sexta en el mayor de house. Encima del voicing y la más floja: colorea.
        const generoDelColchon = String(state.autoComposerGenre || '').toLowerCase();
        if (window.ACORDE_CON_SEPTIMA !== false && window.RitmicaDesdePatron
            && typeof window.RitmicaDesdePatron.pideSeptima === 'function' && window.RitmicaDesdePatron.pideSeptima(generoDelColchon)) {
          const raizDelColchon = Number.isFinite(Number(chordRootPerBarForClip[bar])) ? Number(chordRootPerBarForClip[bar]) : padRoot;
          const acordeDelColchon = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizDelColchon, tercera, 10);
          if (Number.isFinite(Number(acordeDelColchon.septima))) {
            let septima = raizDelColchon + window.RitmicaDesdePatron.intervaloDeSeptima(generoDelColchon, acordeDelColchon.septima);
            const tope = Math.max(...chordTones);
            while (septima <= tope) septima += 12;
            while (septima - 12 > tope) septima -= 12;
            // LA SÉPTIMA QUE ROZA NO SE ESCRIBE (2026-11-07, roce tenido pad+strings de disco, las tres canciones medidas):
            // la maj7 encima del voicing (Sol♯ sobre La) quedaba una 2.ª menor bajo la raíz que cantan las cuerdas —el
            // mismo timbre de sección— y el esquive la dejaba a un tercio de fuerza, que se sigue oyendo. Es color, no
            // acorde: si roza con la voz que canta o con las cuerdas de su compás, el colchón va en tríada.
            const rozaLaSeptima = rozaConLaMelodia(septima, barAbs) || rozaConLasCuerdas(septima, barAbs);
            if (!rozaLaSeptima) padNotes.push(mkPad(septima, off, SPB, 30 + velJitter));
          }
        }
      }
    }
    // Arco de frase+macro compartido (dramaturgia F3): el colchón también sigue el
    // viaje de tensión de la canción (crescendo del pad hacia el clímax).
    midiClip.notes = (typeof window.applySharedPhraseArcToClipNotes === "function")
      ? window.applySharedPhraseArcToClipNotes((window.AcabadoSaneoYRegistro?.colocarEnSuCapa ? window.AcabadoSaneoYRegistro.colocarEnSuCapa(padNotes, trackId) : padNotes), {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: SPB, role: "pad" })
      : padNotes;
    midiClip.length = genBars * SPB;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: manera === 'tenido' ? "TrancePad" : `Colchon:${manera}`, role: "pad" });
    return true;
  }

  function generarPadLiquido(midiClip, contexto) {
    // POR COMPÁS (2026-08-05, lo cazó el guardián colchon-consume-progresion en su
    // primer disparo): el caller pasaba la progresión desde el 08-04 y el pad la
    // ignoraba — "pad con 1 raíz de las 4 declaradas" en breakbeat/dnb. El acorde
    // sigue respirando lento (uno cada 2 compases): ahora el del compás del bloque.
    const { clip, trackId, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const recetaLiquid = (typeof window.getActiveSongRecipe === 'function')
      ? window.getActiveSongRecipe() : state.autoComposerSongRecipe;
    if (recetaLiquid && recetaLiquid.name === 'liquid') {
      const SPB = window.STEPS || 16;
      const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
      const genBars = Math.min(clipBars, 8);
      const plegarLiquid = (n) => { let p = n; while (p > 62) p -= 12; while (p < 50) p += 12; return p; };
      const raizDeBloqueLiquid = (bar) => plegarLiquid(
        Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[bar]))
          ? Number(chordRootPerBarForClip[bar]) : (Number(chordRootForClip) || 50));
      const esMenorLiquid = window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale);
      const terceraLiquid = esMenorLiquid ? 3 : 4;
      const septimaLiquid = esMenorLiquid ? 10 : 11;
      const mkLiquid = (p, st, d, v) => (typeof createMidiNote === 'function'
        ? createMidiNote(p, st, d, v)
        : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
      const notasLiquid = [];
      const seedLiquid = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
      // EL COLCHÓN LÍQUIDO NO ESQUIVABA A LA MELODÍA (2026-08-30, cazado en la auditoría
      // nocturna con snapshots frescos): drum and bass daba la ÚNICA patología ALTA del
      // barrido — lead × pad con 9,1 % de 2ª menor y 22,6 % de 9ª menor, o sea casi una
      // cuarta parte de los pasos con dos voces rozando (compás 47: G4 contra F#3).
      //   La causa es que este generador es el único colchón del motor sin el esquive que
      // los demás sí tienen desde el 9 de agosto: `generarPadTrance` lo hace, la rítmica de
      // ClipNotes lo hace, y el pad líquido —que además apila m9, con lo que tiene MÁS
      // voces con las que chocar— no lo hacía. Un acorde extendido flotando sobre breaks es
      // precioso hasta que una de sus cinco notas cae a semitono de lo que canta el lead.
      //   Mismo remedio validado en los demás: la voz que roza entra MUY floja (el acorde
      // conserva sus cinco notas, no se empobrece) y el roce deja de oírse.
      // (knob retirado el 2026-10-17: maduro, inlineado).
      const esquivaLiquid = true;
      const rozaConLaMelodiaLiquid = esquivaLiquid
        ? window.UtilesDeClipMidi.construirDetectorDeRoceConMelodia(window.UtilesDeClipMidi.VOCES_CANTANTES)
        : () => false;
      if (esquivaLiquid) {
        // Sello para el re-esquive: el pad suele escribirse ANTES de que exista el clip del
        // lead, así que la primera pasada puede ver un mapa vacío. run-bar-maintenance
        // compara esta versión y regenera el pad cuando la melodía cambie.
        midiClip.__esquivaMelodia = true;
        midiClip.__esquiveDeLeadVersion = Number(rozaConLaMelodiaLiquid.versionMelodias) || 0;
      }
      // …NI AL REESE (2026-12-28, lector `roce`: drumandbass liquid, ROCE-TENIDO pad+reese en 13 de 81 compases, 12 de ellos
      // en el IV grado). El reese de liquid canta la raíz en la tercera octava (Re3) y el atril baja el colchón a esa misma
      // franja: la 7.ª mayor del acorde (Do♯3) quedaba un semitono justo debajo de la raíz del reese, de 4 a 16 pasos, a
      // 140 Hz, donde eso es batido y no color. El esquive de arriba solo miraba a quien canta. Mismo remedio y misma
      // fuerza: la voz del acorde que roza con lo que toca el reese en su compás entra muy floja. Detector aparte, sin
      // sello: el re-esquive de run-bar-maintenance compara el sello solo con las melodías, y con la versión del reese
      // dentro daría el colchón por caducado en cada pase.
      // Y LA 7.ª MAYOR, SIN ESPERAR AL CLIP DEL REESE: el colchón suele escribirse antes que él y sin sello no hay segunda
      // pasada (medido con solo el detector: 13 → 10 compases, los tres que cambiaron eran los que ya tenían el reese
      // escrito). El reese canta la raíz del compás, así que la voz a un semitono de ella —la 7.ª mayor— se sabe de
      // antemano: si la canción lleva reese, entra floja se haya escrito ya su clip o no.
      const rozaConElReeseLiquid = window.UtilesDeClipMidi.construirDetectorDeRoceConMelodia(['reese']);
      const cancionConReeseLiquid = typeof window.getClipsForTrack === 'function' && (window.getClipsForTrack('reese') || []).length > 0;
      const compasBaseLiquid = Math.round(Number(clip.startBar) || 0);
      // EL BLOQUE DE DOS SOLO SI LOS DOS COMPASES COMPARTEN ACORDE (2026-10-27, el mismo aliasing que el loop
      // boom-bap): con una progresión que cambia cada compás, el acorde del par se tenía también sobre el impar.
      // Si la raíz del segundo compás es otra, el colchón respira a uno por compás en ese bloque.
      const avanceLiquid = (bar) => (bar + 1 < genBars && raizDeBloqueLiquid(bar + 1) !== raizDeBloqueLiquid(bar)) ? 1 : 2;
      for (let bar = 0; bar < genBars; bar += avanceLiquid(bar)) {
        const off = bar * SPB;
        const durAcorde = Math.min(avanceLiquid(bar), genBars - bar) * SPB - 1;
        const raizLiquid = raizDeBloqueLiquid(bar);
        const dLiquid = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizLiquid, terceraLiquid, septimaLiquid);
        const acorde = [raizLiquid, raizLiquid + dLiquid.tercera, raizLiquid + 7, raizLiquid + dLiquid.septima];
        if (((seedLiquid + bar) % 3) !== 0) acorde.push(raizLiquid + 14); // la 9ª, casi siempre
        for (let v = 0; v < acorde.length; v += 1) {
          const velBase = 46 + v * 2;
          const septimaMayorBajoElReese = cancionConReeseLiquid && (((acorde[v] - raizLiquid) % 12) + 12) % 12 === 11;
          const roza = rozaConLaMelodiaLiquid(acorde[v], compasBaseLiquid + bar) || rozaConElReeseLiquid(acorde[v], compasBaseLiquid + bar) || septimaMayorBajoElReese;
          notasLiquid.push(mkLiquid(acorde[v], off, durAcorde,
            roza ? Math.max(8, Math.round(velBase * 0.28)) : velBase));
        }
      }
      if (notasLiquid.length >= 4) {
        midiClip.notes = notasLiquid;
        midiClip.length = genBars * SPB;
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "LiquidPad", role: "pad" });
        return true;
      }
    }
    return false;
  }

  // EL COLCHÓN QUE SE OYE YA NO COPIA LA MELODÍA (2026-10-07, huecos de idioma de la fase E4; movido aquí desde el
  // enrutador para no engordarlo). El mapa de escritores con la columna "suena" midió que en ~20 géneros el pad
  // AUDIBLE (−6/−9 dB, de 3 a 8 dB por debajo del solista) lo escribía ClipNotes, que no compone acordes: COPIA el
  // clip melódico transpuesto —las "dos armonías a la vez" que ya se arreglaron en cinematic el 08-18—. Aquí entra
  // el colchón acordal (tríada diatónica, conducción de voces, esquiva de la melodía); CÓMO suena por fase lo sigue
  // decidiendo ColchonPorExcepcion. En la familia groove (country, blues, raggamuffin, afrobeats) esa pista es el
  // ÓRGANO que el oído abrió el 09-18: sigue sonando, ahora con acordes. Solo pad/synth_pad: en country `strings` es
  // el violín solista. dark FUERA (roce chords+lead 21 → 30 % en las dos canciones medidas; tiene su propio colchón).
  // drumandbass, dubstep y breakbeat lo reciben en el enrutador, detrás de su pad líquido.
  // GYPSYSWING SIN PAD: su familia (jazz) dice "no existe el pad", pero el acordeón de esa pista se libraba del
  // filtro por su timbre y sonaba copiando la melodía. Knob de los dos: window.COLCHON_IDIOMATICO = false.
  const GENEROS_COLCHON_IDIOMATICO = /^(pop|country|blues|raggamuffin|afrobeats|trap|drill|hiphop|reggaeton|world|asiandub|balkanbeats|medieval|jungle|dnb)$/;
  function escribirColchonIdiomatico(midiClip, contexto) {
    const { trackLower, genero, chordRootForClip, traceComposition } = contexto;
    if (window.COLCHON_IDIOMATICO === false || !/^(pad|synth_pad)$/.test(trackLower)) return false;
    if (genero === 'gypsyswing') {
      midiClip.notes = [];
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: 'PadFueraDeIdioma', role: 'silence' });
      return true;
    }
    if (!GENEROS_COLCHON_IDIOMATICO.test(genero) || !Number.isFinite(chordRootForClip)) return false;
    return generarPadTrance(midiClip, contexto);
  }

  window.ElectronicaQueSostiene = {
    generarPadTrance,
    generarPadLiquido,
    escribirColchonIdiomatico,
  };
})();
