/**
 * EL SOLISTA (2/2) · la frase real del banco y el tema que vuelve
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, con `lead-con-modelo.js`.
 * Cuerpo idéntico línea por línea.
 *
 * LAS TRES MANERAS que tiene el solista de no ser una sucesión de notas plausibles:
 * tocar una FRASE REAL de un banco (material humano, con su forma), recibir el TEMA de la
 * canción cuando le toca enunciarlo, y desplegar su REPRISE cuando vuelve. Las tres las
 * usa `generarLeadConModelo` y nadie más — viven aparte por tamaño, no por parentesco.
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('frase-real-y-tema') : Math.random());

  // LA CABEZA DEL TEMA VUELVE EN LA OCTAVA DE LO QUE LA SIGUE (2026-12-04, espiado en orquestal nocturno, compás 40: el
  // generador escribía «Mi Fa♯ Sol♯ | Si Do♯», la cabeza guardada entraba una séptima más arriba —«Re Mi Fa♯ | Si Do♯»
  // en 74-78— y, como ya no había una octava que metiera el clip entero en la viola, el pliegue giraba nota a nota contra
  // el techo: 74 71 71). La cabeza se captura ANTES del pliegue, tal como salió del generador, y el resto del clip nuevo
  // nace donde el generador ande ahora. Se traslada por octavas enteras hasta quedar junto a la primera nota del resto.
  // Solo en la línea que camina por grados (clásica, orquestal, medieval y la cara que lo pida).
  function cabezaJuntoAlResto(cabeza, resto, pista) {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (String(pista || '') !== 'lead' || !window.OrchestralMelodyGenerator?.cantaPorGrados?.(genero) || !cabeza.length || !resto.length) return cabeza;
    const porInicio = (notas) => notas.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const ultimaDeLaCabeza = Number(porInicio(cabeza)[cabeza.length - 1].pitch);
    const primeraDelResto = Number(porInicio(resto)[0].pitch);
    if (!Number.isFinite(ultimaDeLaCabeza) || !Number.isFinite(primeraDelResto)) return cabeza;
    const octavas = 12 * Math.round((primeraDelResto - ultimaDeLaCabeza) / 12);
    if (octavas) for (const nota of cabeza) if (Number.isFinite(Number(nota.pitch))) nota.pitch = Number(nota.pitch) + octavas;
    return cabeza;
  }

  function aplicarTemaDeCancionAlLead(midiClip, contexto) {
    const { clip, trackId, genreForLead, sectionForClip } = contexto;
    // Estadísticas de diagnóstico (medido 2026-07-10: el slot de tema estaba VACÍO
    // durante estribillos enteros de drill/trap y el de verso no se llenó jamás —
    // "las canciones no son memorables" = la captura casi nunca disparaba). Contar
    // POR QUÉ no captura es la única forma de ver la salud de esta capa en vivo.
    const stats = window.__songThemeLiteralStats || (window.__songThemeLiteralStats = {
      llamadas: 0, seccionNoTema: 0, cabezaCorta: 0, capturas: 0, reinserciones: 0, porSeccion: {},
    });
    stats.llamadas += 1;
    // Normaliza al MISMO vocabulario canónico que usa el reloj unificado (fase 3):
    // algunos planes nombran secciones hook/groove/theme/loop/variation, que la
    // fase 3 trata como chorus/verse. Sin este mapeo, el tema NO se capturaría ni
    // reinsertaría en esas secciones (incoherencia silenciosa entre fase 3 y 4).
    // peak/final: el clímax de los géneros macro-electrónicos ES su estribillo —
    // sin esta entrada, cualquier ruta que caiga al fallback de fase macro
    // (sin plan de arrangement) se quedaba sin tema recurrente.
    const seccionRaw = String(sectionForClip || "").toLowerCase();
    const seccionTema = ({ hook: "chorus", drop: "chorus", peak: "chorus", final: "chorus",
      groove: "verse", theme: "verse", loop: "verse", variation: "verse" })[seccionRaw] || seccionRaw;
    stats.porSeccion[seccionTema] = (stats.porSeccion[seccionTema] || 0) + 1;
    const esEstribillo = seccionTema === "chorus" || seccionTema === "drop";
    // VERSO: simétrico al estribillo. El primer VERSE de la canción deja su tema y
    // los versos siguientes lo reinsertan → verso y estribillo tienen CADA UNO un
    // motivo recurrente (distintos entre sí = reconocibles), no solo el estribillo.
    // Reusa la misma lógica de cabeza/resto.
    const esVerso = (seccionTema === "verse" || seccionTema === "verso");
    if (esEstribillo || esVerso) {
      const stepsPorCompas = window.STEPS || 16;
      // EL TEMA ES LA CABEZA, NO EL CLIP ENTERO (2026-08-05, oído en drill: "las frases no
      // se responden"). El límite fijo de 2 compases asumía clips más largos: en drill los
      // clips gestionados miden EXACTAMENTE 2 compases, así que el tema sustituía el clip
      // completo y la pregunta-respuesta que el generador acababa de escribir se tiraba a
      // la basura (medido: 6 clips de melodía → 3 contenidos únicos, dos frases alternando
      // A-B-A-B-A; breakbeat, con clips más largos, da 9 de 9). La cabeza es como mucho la
      // MITAD del clip: así el tema se reconoce y la respuesta del generador sobrevive.
      const compasesDelClip = Math.max(1, Math.round(Number(clip.durationBars) || 2));
      const limiteTema = Math.min(stepsPorCompas * 2, Math.max(stepsPorCompas, Math.floor(compasesDelClip / 2) * stepsPorCompas));
      // Slot de tema según la sección: estribillo y verso NO comparten motivo.
      const claveTema = esEstribillo ? "autoComposerSongTheme" : "autoComposerVerseTheme";
      const temaActual = state[claveTema];
      if (!temaActual || !Array.isArray(temaActual.notes) || !temaActual.notes.length) {
        const cabeza = (midiClip.notes || []).filter((n) => n && Number(n.startStep) < limiteTema);
        // Umbral 4→3: los hooks urbanos (trap/drill) son ralos A PROPÓSITO — con 4
        // el tema no se capturaba nunca en esos géneros (slot vacío toda la canción,
        // medido en vivo) y sin tema no hay nada que vuelva. 3 notas ya son un motivo.
        if (cabeza.length >= 3) {
          state[claveTema] = { notes: cabeza.map((n) => ({ ...n })) };
          state["__reinserts_" + claveTema] = 0;   // canción nueva → contador de repeticiones a cero
          stats.capturas += 1;
        } else {
          stats.cabezaCorta += 1;
        }
      } else {
        const resto = (midiClip.notes || []).filter((n) => n && Number(n.startStep) >= limiteTema);
        midiClip.notes = cabezaJuntoAlResto(temaActual.notes.map((n) => ({ ...n })), resto, trackId).concat(resto);
        stats.reinserciones += 1;
        // VARIACIÓN EN LA REPETICIÓN (Fase 3, auditoría 07-23): un compositor NUNCA repite el
        // estribillo clavado. 1ª repetición literal (reconocimiento), 2ª+ con ornamento
        // determinista suave, y en el CLÍMAX (peak/final del reloj canónico) la cabeza se
        // ILUMINA una octava + pega más fuerte (el último estribillo elevado de manual).
        // Flamenco excluido del lift (regresión r149-r151: la falseta fuera del registro).
        const claveCuenta = "__reinserts_" + claveTema;
          state[claveCuenta] = (Number(state[claveCuenta]) || 0) + 1;
          const faseRep = (typeof window.getAutoComposerPhaseAtBar === "function")
            ? (window.getAutoComposerPhaseAtBar(Math.round(Number(clip.startBar) || 0))?.key || "") : "";
          // KNOB PARA EL OÍDO (2026-09-05): el usuario oyó "de repente el supersaw suena super
          // agudo, desagradable y muy alto de volumen". Este realce hace LAS DOS COSAS a la
          // vez —una octava arriba y +8 de velocity— y el lead está excluido del plegado de
          // registro, así que nada lo devuelve abajo: puede llegar a MIDI 86 (re6). Es un
          // sospechoso, no un culpable: con `window.LEAD_CLIMAX_OCTAVE = false` se apaga sólo
          // la octava (la dinámica se queda) y se compara a oído. Si el chillido desaparece,
          // era esto.
          const subeOctavaEnClimax = true;
          const esClimaxRep = /^(peak|final)$/.test(faseRep) && esEstribillo && genreForLead !== "flamenco";
          if (esClimaxRep) {
            // Desde el valor BASE, no desde el actual: este bloque también corre en cada
            // repetición del tema, y sumando +12 y +8 sobre el resultado anterior el lead
            // trepaba hasta los topes (86 / 124) y se quedaba clavado ahí. El realce del
            // clímax es una octava y un empujón de dinámica, no una escalera sin fin.
            const notasDelTemaRep = midiClip.notes.filter((notaRep) => Number(notaRep.startStep) < limiteTema);
            for (const notaRep of notasDelTemaRep) {
              if (!Number.isFinite(notaRep.pitchBaseClimax)) notaRep.pitchBaseClimax = Number(notaRep.pitch) || 60;
              if (!Number.isFinite(notaRep.velocityBaseClimax)) notaRep.velocityBaseClimax = Number(notaRep.velocity) || 90;
            }
            // LA OCTAVA DEL CLÍMAX RESPETA LA VENTANA DEL GÉNERO (2026-09-06). El tope
            // 86 es global y no sabe nada del arreglo: en synthwave el lead tiene
            // declarado [58,71] y el realce lo dejaba en 74-75, cuatro semitonos fuera
            // de su franja y encima del arp. Lo cazó la alarma de registro del panel en
            // un informe del usuario, en fase peak — que es justo cuando este bloque
            // corre. Si la octava no cabe en la ventana declarada, no se sube: el realce
            // se queda en el empujón de dinámica, que también es un clímax.
            let techoDelClimax = 86;
            try {
              const tabla = window.REGISTRO_POR_GENERO_Y_ATRIL;
              const franja = tabla && tabla[String(state.autoComposerGenre || '').toLowerCase()]
                && tabla[String(state.autoComposerGenre || '').toLowerCase()][String(trackId || '')];
              if (Array.isArray(franja) && Number.isFinite(franja[1])) techoDelClimax = Math.min(86, franja[1]);
            } catch (e) { window.RedDeFallos?.avisar(e, 'clímax: leer la ventana de registro'); }
            // LA OCTAVA SUBE LA FRASE ENTERA O NO SUBE (2026-12-08, juez: balkan SALTARINA en 5 de 7 caras, el pico con el
            // 50 % de saltos grandes). El techo se miraba nota a nota: en gankino el tema Re-Mi-Fa (74-76-77) con techo 86
            // subía el Re a 86 y dejaba el Mi y el Fa abajo, y la frase por grados se volvía un salto de novena. Si una
            // sola nota no cabe, la frase se queda en su octava y el realce es solo la dinámica.
            const cabeLaFraseEntera = notasDelTemaRep.every((notaRep) => notaRep.pitchBaseClimax + 12 <= techoDelClimax);
            for (const notaRep of notasDelTemaRep) {
                if (subeOctavaEnClimax && cabeLaFraseEntera) {
                  notaRep.pitch = notaRep.pitchBaseClimax + 12;
                  // Se deja constancia de que el realce ACTUÓ, para que el panel pueda
                  // decirlo: es un gesto que sólo ocurre en peak/final y sólo en el
                  // estribillo, así que a ciegas se puede escuchar diez minutos sin que
                  // salte. Sin esto, pedirle al usuario "escucha si chilla en el clímax"
                  // es pedirle que adivine cuándo mirar.
                  try {
                    window.__REALCE_CLIMAX = {
                      pista: String(trackId || '?'),
                      compas: Math.round(Number(clip.startBar) || 0),
                      de: notaRep.pitchBaseClimax,
                      a: notaRep.pitch,
                      cuando: Date.now(),
                    };
                  } catch (e) { window.RedDeFallos?.avisar(e, 'traza del realce de clímax'); }
                }
                notaRep.velocity = Math.min(124, Math.round(notaRep.velocityBaseClimax + 8));
            }
          } else if (state[claveCuenta] >= 2 && typeof window.UtilesDeClipMidi.applyDeterministicClipVariation === "function") {
            window.UtilesDeClipMidi.applyDeterministicClipVariation(midiClip, clip, trackId, "lead");
          }
        if (genreForLead === "hardrock") {
          window.UtilesDeClipMidi.applyDeterministicClipVariation(midiClip, clip, trackId, "lead");
        }
      }
    } else {
      stats.seccionNoTema += 1;
    }
    return false;
  }

  // LA VARIACIÓN DEL BANCO SUSTITUYE POR GRADO Y SIN PISAR A LAS VECINAS (2026-10-19, PLAN-DIEZ F3.5 SALTARINA): el ±1/±2 plegado caía
  // a menudo sobre la nota de al lado (hiphop-boom-cell 0-3-5-3-0 → 0-3-3-3-0: paso 50 → 0 %). Ahora va
  // al grado vecino de la escala en ese sentido; si repetiría la nota de antes o la de después, al del otro
  // sentido; si las dos repiten, la frase se queda sin sustitución. Simulado sobre el banco entero (5
  // escalas × 10 canciones): paso 41 → 45 %; reggaeton 37 → 58, gospel 25 → 49, rnb 49 → 66.
  // Knob: window.VARIACION_DEL_BANCO_POR_GRADO = false.
  function sustituirGradoSinPisarVecinas(secuencia, indice, sentidoPreferido, plegadaRelativa) {
    const actual = plegadaRelativa(secuencia[indice].semis);
    const vecinas = [plegadaRelativa(secuencia[indice - 1].semis), plegadaRelativa(secuencia[indice + 1].semis)];
    const gradoVecino = (sentido) => {
      for (let distancia = 1; distancia <= 4; distancia += 1) if (plegadaRelativa(actual + sentido * distancia) === actual + sentido * distancia) return actual + sentido * distancia;
      return null;
    };
    for (const sentido of [sentidoPreferido, -sentidoPreferido]) {
      const candidato = gradoVecino(sentido);
      if (candidato !== null && !vecinas.includes(candidato)) { secuencia[indice].semis = candidato; return; }
    }
  }

  // LA VARIACIÓN NO PARTE LO QUE ANDA (2026-12-25, juez de caras: SALTARINA en afrobeats y drill). Ni la sustitución de arriba
  // ni la nota que se mueve en cada clip miraban si la línea iba por grados: 0-2-0-7 pasaba a 0-4-0-7 (del 67 al 22 % de paso en
  // afropop, del 57 al 5 % en highlife), y la nota del clip, movida una cuarta, bajaba el riff de drill del 89 al 54 %. Aquí se
  // mueve UN grado y solo si la línea anda igual o más, sin repetir ni saltar más que antes. Devuelve todos los movimientos que
  // valen y quien llama sortea. Solo donde está medido; los demás bancos comparten el código y siguen como estaban.
  // reggaeton (2026-12-27): el mismo fallo en romantico y perreo; la frase por grados del saxo salía al 20-42 % de paso.
  const GENEROS_CUYA_VARIACION_ANDA = /^(afrobeats|drill|reggaeton)$/;
  function movimientosQueAndan(alturas, candidatas, estaEnLaEscala) {
    const cuantosPasos = (saltos) => saltos.filter((salto) => salto > 0 && salto <= 2).length;
    const movimientos = [];
    for (const indice of candidatas) {
      const saltosCon = (altura) => [indice - 1, indice + 1].filter((vecina) => vecina >= 0 && vecina < alturas.length).map((vecina) => Math.abs(altura - alturas[vecina]));
      const antes = saltosCon(alturas[indice]);
      for (const sentido of [1, -1]) {
        for (let distancia = 1; distancia <= 3; distancia += 1) {   // 3: el hueco de la menor armónica y la pentatónica
          const altura = alturas[indice] + sentido * distancia;
          if (!estaEnLaEscala(altura)) continue;
          const despues = saltosCon(altura);
          if (!despues.includes(0) && cuantosPasos(despues) >= cuantosPasos(antes) && Math.max(...despues) <= Math.max(4, ...antes)) movimientos.push({ indice, altura });
          break;
        }
      }
    }
    return movimientos;
  }
  // La sustitución de la canción. Primero la frase en la escala, entera (variada cruda, el 0-1-3-1-0 frigio salía 0-0-2-0-0);
  // y nunca la cima, que es por lo que se reconoce la célula (0-2-4-7-4 sin su 7 era una escala de cinco notas).
  function sustituirGradoAndando(seq, interiores, tonica, bitsVar, plegar) {
    const linea = plegarGuardandoElPaso(seq.map((nota) => tonica + nota.semis), plegar);
    seq.forEach((nota, indice) => { nota.semis = linea[indice] - tonica; });
    const movimientos = movimientosQueAndan(linea, interiores.filter((indice) => linea[indice] < Math.max(...linea)), (altura) => plegar(altura) === altura);
    const elegido = movimientos[(Math.imul(bitsVar, 4) >>> 20) % movimientos.length];
    if (elegido) seq[elegido.indice].semis = elegido.altura - tonica;
  }
  // LA NOTA DE PASO, la otra variación del melodista (solo con la de un grado, amapiano #4 no estrenaba nada en 24 compases):
  // entre dos notas pegadas a tercera o cuarta, la primera cede su segunda mitad a la nota de la escala que hay en medio.
  function notasDePasoQueCaben(notasEnOrden, estaEnLaEscala) {
    const rellenos = [];
    for (let indice = 0; indice + 1 < notasEnOrden.length; indice += 1) {
      const [nota, siguiente] = [notasEnOrden[indice], notasEnOrden[indice + 1]];
      const duracion = Math.round(Number(nota.durationSteps) || 1);
      const intervalo = Number(siguiente.pitch) - Number(nota.pitch);
      if (duracion < 2 || duracion > 4 || Number(nota.startStep) + duracion !== Number(siguiente.startStep) || Math.abs(intervalo) < 3 || Math.abs(intervalo) > 5) continue;
      const altura = [2, 1].map((distancia) => Number(siguiente.pitch) - Math.sign(intervalo) * distancia).find(estaEnLaEscala);
      if (altura !== undefined && altura !== Number(nota.pitch)) rellenos.push({ indice, altura, esDePaso: true });
    }
    return rellenos;
  }
  function variarElClipAndando(midiClip, candidatas, semilla, estaEnLaEscala) {
    const enOrden = midiClip.notes.filter((nota) => nota && Number.isFinite(nota.pitch)).sort((una, otra) => (Number(una.startStep) || 0) - (Number(otra.startStep) || 0));
    const variaciones = movimientosQueAndan(enOrden.map((nota) => Number(nota.pitch)), candidatas.map((nota) => enOrden.indexOf(nota)), estaEnLaEscala)
      .concat(notasDePasoQueCaben(enOrden, estaEnLaEscala));
    const elegida = variaciones[semilla % variaciones.length];
    if (!elegida) return;
    const nota = enOrden[elegida.indice];
    if (!elegida.esDePaso) { nota.pitch = elegida.altura; return; }
    const [duracion, mitad] = [Math.round(Number(nota.durationSteps)), Math.ceil(Math.round(Number(nota.durationSteps)) / 2)];
    nota.durationSteps = mitad;
    midiClip.notes.push({ ...nota, id: `${nota.id || 'nota'}_paso`, pitch: elegida.altura, startStep: Number(nota.startStep) + mitad,
      durationSteps: duracion - mitad, velocity: Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.82)) });
    midiClip.notes.sort((una, otra) => (Number(una.startStep) || 0) - (Number(otra.startStep) || 0));
  }

  // EL PLIEGUE GUARDA EL PASO (2026-10-19, PLAN-DIEZ F3.5 SALTARINA). Nota a nota, la que caía fuera de la escala
  // iba a la vecina más cercana y, en empate (un semitono a cada lado), a la de abajo: en dórico el La♭ del gancho
  // de neón (Sol-La♭-Si♭) caía en el Sol de antes y el paso se volvía nota repetida + salto (synthwave-neon-hook
  // 80 → 36 % de paso; trance-anthem-hook 57 → 33 %). Ahora, de las dos vecinas de la escala, la que no repite la
  // nota de antes ni la de después (si la de después ya está en la escala; si no, aún se va a plegar); si sirven las
  // dos, la que queda más cerca de las dos (12-10-8 en menor melódica baja 12-11-9, no 12-9-7); en empate la de
  // siempre; si ninguna sirve, la de siempre. La nota repetida en el banco sigue repetida. Dórico y menor melódica
  // vuelven al paso del banco; la menor armónica no cambia (su segunda aumentada es del modo).
  // Knob: window.PLIEGUE_GUARDA_EL_PASO = false.
  function plegarGuardandoElPaso(alturasCrudas, plegarFraseAEscala) {
    const alturasPlegadas = [];
    alturasCrudas.forEach((cruda, indice) => {
      const deSiempre = plegarFraseAEscala(cruda);
      const crudaPrevia = indice > 0 ? alturasCrudas[indice - 1] : null;
      if (deSiempre === cruda || window.PLIEGUE_GUARDA_EL_PASO === false) { alturasPlegadas.push(deSiempre); return; }
      if (crudaPrevia === cruda) { alturasPlegadas.push(alturasPlegadas[indice - 1]); return; }
      const vecina = (sentido) => {
        for (let distancia = 1; distancia <= 3; distancia += 1) if (plegarFraseAEscala(cruda + sentido * distancia) === cruda + sentido * distancia) return cruda + sentido * distancia;
        return deSiempre;
      };
      const previa = indice > 0 ? alturasPlegadas[indice - 1] : null;
      const crudaSiguiente = indice + 1 < alturasCrudas.length ? alturasCrudas[indice + 1] : null;
      const siguiente = crudaSiguiente !== null && plegarFraseAEscala(crudaSiguiente) === crudaSiguiente ? crudaSiguiente : null;
      const validas = [vecina(-1), vecina(1)].filter((altura) => altura !== previa && altura !== siguiente);
      const distancia = (altura) => Math.abs(altura - previa) + (siguiente !== null ? Math.abs(altura - siguiente) : 0);
      if (validas.length === 1) alturasPlegadas.push(validas[0]);
      else if (validas.length === 2 && previa !== null && distancia(validas[0]) !== distancia(validas[1])) {
        alturasPlegadas.push(distancia(validas[0]) < distancia(validas[1]) ? validas[0] : validas[1]);
      } else alturasPlegadas.push(deSiempre);
    });
    return alturasPlegadas;
  }

  // La respuesta del hook una quinta arriba. Subir 7 semitonos saca notas de los modos sin quinta justa sobre cada grado (en
  // frigio, la quinta sube a la segunda natural), y plegar nota a nota puede aplastar un paso o darle la vuelta. Cada nota se
  // pliega y, si el pliegue cambia el sentido respecto a la anterior, se busca la nota de la escala más cercana que lo conserve.
  function responderALaQuinta(alturas, plegarFraseAEscala) {
    const respuesta = [];
    alturas.forEach((altura, indice) => {
      let plegada = plegarFraseAEscala(altura + 7);
      if (indice > 0) {
        const previa = respuesta[indice - 1];
        const sentido = Math.sign(altura - alturas[indice - 1]);
        if (sentido === 0) plegada = previa;
        else if (Math.sign(plegada - previa) !== sentido) {
          for (let distancia = 1; distancia <= 4; distancia += 1) {   // hasta 4: el hueco de la pentatónica
            const candidata = previa + sentido * distancia;
            if (plegarFraseAEscala(candidata) === candidata) { plegada = candidata; break; }
          }
        }
      }
      respuesta.push(plegada);
    });
    return respuesta;
  }

  // FRASE COMPUESTA REAL de PhraseBank (blues/rock/funk…): generaliza el enfoque de celta
  // (frase idiomática ENTERA en vez de n-gram) a más géneros. Igual que la tonada celta: se
  // despliega TESELADA por posición absoluta del clip (clip.startBar) sobre TODA la canción,
  // transponiendo los semitonos (relativos a tónica) a la tónica de la canción. La escala de
  // la frase funciona sobre toda la progresión del género (pentatónica sobre blues I-IV-V) →
  // no choca al cambiar el acorde. Marca __phraseReal para que los idioms no la regeneren.

  // LA BANDA INVITADA CANTA CON SUS FRASES (2026-12-09, el usuario: «cuando mezclo disco con banda hay melodías que
  // siempre suenan igual… con techno y metal también»). En una mezcla, la voz que la banda presta a la base de club
  // caía el 60 % de las canciones en el generador adaptativo, que es el MISMO para rock, metal, funk, blues, soul,
  // punk, reggae, country… (un perfil por género): medido acid+rock 2 de 3 canciones y house+funk 3 de 3. Para una
  // banda sola ese generador es la variedad; de invitada, lo que la hace reconocible es su idioma: siempre su banco.
  function esLaBandaInvitada(genero) {
    return genero !== String(state.autoComposerGenre || '').toLowerCase()
      && genero === String(state.autoComposerSecondaryGenre || '').toLowerCase();
  }
  function generarFraseRealDeBanco(midiClip, contexto) {
    const { clip, trackLower, keyShiftForClip, genreForLead, isLeadForModel, bandLeadSectionMode, traceComposition } = contexto;
    if (window.PHRASE_BANK === false || !window.PhraseBank) return false;
    if (!isLeadForModel && !/(lead|solo|melody)/.test(String(trackLower || ''))) return false;
    const genero = String(genreForLead || state.autoComposerGenre || '').toLowerCase();
    if (!window.PhraseBank.hasPhrases(genero)) return false;
    // FLAMENCO: las falsetas del banco son FRIGIAS → solo en palos frigios (soleá/bulería/
    // tangos…). En alegrías/rumba (modo MAYOR) la falseta frigia chocaría → dejar el generador.
    if (genero === 'flamenco' && !/phrygian|frig/.test(String(state.autoComposerScale || '').toLowerCase())) return false;
    // FLAMENCO: el generador RICO (FlamencoFalsetaGenerator: desarrollo motívico, picado, tercera
    // picante, reloj de frase multi-compás) debe CONDUCIR — el banco de 4 falsetas fijas teseladas
    // toda la canción se "atascaba, repetitiva, sin estilo" (oído 07-23). El banco entra solo
    // OCASIONALMENTE como gancho reconocible (prob por canción); el resto lo lleva el generador rico
    // (return false → cae al SymbolicComposer). Knob: window.FLAMENCO_BANK_CHANCE (def 0.15).
    if (genero === 'flamenco') {
      // 0.3→0.15 (oído 07-23 "repetitivo"): las 4 falsetas fijas teseladas se reconocen enseguida
      // — el generador rico (que desarrolla) conduce ahora el 85% de las canciones.
      const chanceBanco = Number.isFinite(Number(window.FLAMENCO_BANK_CHANCE)) ? Number(window.FLAMENCO_BANK_CHANCE) : 0.15;
      const seedCancion = (Math.abs(Number(state.autoComposerSongCounter) || 0) * 2654435761 >>> 0) % 1000 / 1000;
      if (seedCancion > chanceBanco) return false;   // → generador rico de falsetas
    }
    // HÍBRIDO GENERALIZADO (07-23, "las mismas frases se repiten"): el patrón flamenco (r153)
    // extendido a los géneros de BANDA que tienen generador ADAPTATIVO detrás (Pentatonic para
    // blues/rock/funk/soul/metal…, JazzMelody para jazz/salsa/latin/bossa/ska, PopMelody para pop):
    // el banco de frases fijas entra solo en PARTE de las canciones (gancho reconocible, def 40%);
    // el resto conduce el generador adaptativo (desarrollo, call-response, variación por acorde) →
    // originalidad sin perder el gancho. Los ELECTRÓNICOS quedan 100% banco (el riff repetido ES
    // idiomático en dance). Knob: window.PHRASE_BANK_HYBRID_CHANCE (def 0.4; =1 para banco siempre).
    // DIVERGE A PROPÓSITO de BAND_GENRES y AUTO_COMPOSER_REAL_BAND_GENRES, sus listas
    // gemelas (lo avisó check:gemelas al añadir fusion, y el aviso es correcto): esas dos
    // dicen "esto se toca con una banda REAL" y fusion no lo es —es electro-funk, con su
    // propio blueprint mixto—. Esta lista dice otra cosa: "detrás de este género hay un
    // generador adaptativo al que merece la pena cederle parte de las canciones". Desde
    // hoy fusion cumple lo segundo (Pentatonic con perfil propio) sin cumplir lo primero.
    // raggamuffin añadido 2026-09-02 ("el lead va a su rollo y es repetitivo"): era 100 %
    // PhraseBank —una frase por canción teselada de cabo a rabo— y su perfil pentatónico
    // (pentatonic-melody.js) era código muerto porque el banco interceptaba antes.
    const GENEROS_CON_GENERADOR_RICO = /^(blues|funk|funkrock|reggae|rock|hardrock|punk|grunge|metal|soul|jazz|bossanova|salsa|latin|ska|pop|fusion|raggamuffin)$/;
    // EL SOLO QUE PIDE EL OYENTE LO LLEVA EL GENERADOR (2026-11-18, dirigir-la-banda.js): con la palabra, teclas y metales
    // de funk tocaban la frase del banco —de 2 a 5 golpes por compás, un acompañamiento más— en vez de solear. Donde hay
    // generador adaptativo detrás, el solo prestado es suyo: desarrolla, contesta y sigue el acorde.
    if (contexto.soloPrestadoPorElOyente === true && GENEROS_CON_GENERADOR_RICO.test(genero)) return false;
    if (GENEROS_CON_GENERADOR_RICO.test(genero)) {
      // REGGAE Y SKA VIVEN DEL BANCO (2026-09-06, oído: "las trompetas de reggae suenan a
      // funeral, el reggae entero sin ganas"; ficha de nyabinghi: la trompeta con el generador
      // pentatónico hacía 99 notas en 45 s con repetición 0,31 — melodía continua sin motivo,
      // sobre dos acordes a 70 BPM). El banco de frases de reggae (respuesta-alta, one-drop,
      // skank-melódico, melódica, línea-vocal) SÍ tiene idioma y hueco, pero solo salía en el
      // 40 % de las canciones. Para estos dos géneros el sorteo pasa al 80 %; el generador
      // rico sigue existiendo para la variedad. Knob: PHRASE_BANK_HYBRID_CHANCE_REGGAE.
      const chanceBase = Number.isFinite(Number(window.PHRASE_BANK_HYBRID_CHANCE)) ? Number(window.PHRASE_BANK_HYBRID_CHANCE) : 0.4;
      const chanceHibrido = /^(reggae|ska)$/.test(genero)
        ? (Number.isFinite(Number(window.PHRASE_BANK_HYBRID_CHANCE_REGGAE)) ? Number(window.PHRASE_BANK_HYBRID_CHANCE_REGGAE) : 0.8)
        : chanceBase;
      const esLaVozDelAlma = esLaBandaInvitada(genero);
      const seedHibrido = ((Math.abs(Number(state.autoComposerSongCounter) || 0) + 7) * 2654435761 >>> 0) % 1000 / 1000;
      if (!esLaVozDelAlma && seedHibrido > chanceHibrido) return false;   // → generador adaptativo (Pentatonic/Jazz/Pop)
    }
    // LOS ELECTRÓNICOS TAMBIÉN (2026-08-30, el usuario: "en lo electrónico también hay
    // fraseo y suena simple muchas veces"). Quedaban al 100 % banco con el argumento de que
    // "el riff repetido ES idiomático en dance". Y lo es DENTRO de una canción — pero
    // `pickPhrase` es `songCounter % lista.length` sobre listas de 4-5 frases, así que
    // TODAS las canciones de house del catálogo se reparten cinco melodías en orden fijo,
    // repitiéndose cada cinco. Eso ya no es el idioma del género: es un catálogo corto.
    //   Detrás tienen generador de sobra —ElectronicMelodyGenerator para house/trance/edm/
    // synthwave/dark/dnb/dubstep/deephouse, AcidSequenceGenerator para psytrance/goa—, y
    // desde hoy con célula rítmica que se enuncia y vuelve (electronic-melody.js), que es
    // justo lo que le faltaba a esa ruta para sostener una frase.
    //   Se queda MÁS ALTO que en banda (0,55 frente a 0,4): en dance el gancho reconocible
    // pesa más, así que el banco sigue llevando la mayoría — pero deja de ser el único.
    // Knob: window.PHRASE_BANK_HYBRID_CHANCE_ELECTRONICO (=1 para volver al banco siempre).
    // LA CARA SIN TEMA NO TOMA FRASES DEL BANCO (2026-11-18, juez: darkpsy cumplía el 33 % de su carta). Su carta pide «casi
    // sin tema: frases de 1-3 notas… ≤6 notas/compás; el lead es un efecto», y en las canciones que sacaban frase del banco
    // el lead tocaba la persecución de octavas del full-on a semicorcheas (15 ataques por compás en 51 compases). La cara
    // que declara `leadDeEfecto` va siempre al generador, que ahí da 4-5 notas por compás.
    const recetaDelLead = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (recetaDelLead && recetaDelLead.leadDeEfecto === true) return false;
    const GENEROS_ELECTRONICOS_CON_BANCO = /^(house|deephouse|techhouse|trance|psytrance|goa|edm|drumandbass|dnb|dubstep|dark|synthwave)$/;
    if (GENEROS_ELECTRONICOS_CON_BANCO.test(genero)) {
      const chanceElectro = Number.isFinite(Number(window.PHRASE_BANK_HYBRID_CHANCE_ELECTRONICO))
        ? Number(window.PHRASE_BANK_HYBRID_CHANCE_ELECTRONICO) : 0.55;
      const seedElectro = ((Math.abs(Number(state.autoComposerSongCounter) || 0) + 13) * 2654435761 >>> 0) % 1000 / 1000;
      // `siempreDelBanco`: la máquina del alma (dnb sobre una banda) pide la frase que hace reconocible al género.
      if (!contexto.siempreDelBanco && seedElectro > chanceElectro) return false;   // → ElectronicMelody / AcidSequence
    }
    // TEMA B (07-23): en el PUENTE/break la frase cambia a OTRA del pool (tema B) → contraste
    // temático verso(A)→puente(B); el tema A vuelve en el clímax (desplegarTemaReprise). Sin esto
    // la misma frase sonaba en todas las secciones.
    const seccionActual = String(state.autoComposerBandSection || state.autoComposerMacroPhase || '').toLowerCase();
    const esPuente = /(bridge|break|puente|middle8)/.test(seccionActual);
    // El tema B es la frase más lejana de la vuelta (phrase-bank, 2026-11-11): con contador + 1 era el tema de la canción siguiente.
    // EN TECH HOUSE LA SEGUNDA CÉLULA CONTESTA EN EL PICO (2026-12-05, juez de caras: BUCLE:lead en cinco de sus seis caras,
    // el mismo ritmo en el 90-94 % de los compases; decisión del usuario). Su frase del banco es una célula de UN compás
    // y su solista calla en el break, así que el tema B del puente no llegaba a sonar nunca: la canción entera era esa
    // célula. En el pico alternan de ocho en ocho compases: entra la segunda, vuelve la primera.
    const compasDelClipDeFrase = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
    const faseDelClipDeFrase = (typeof window.getAutoComposerPhaseAtBar === 'function')
      ? String(window.getAutoComposerPhaseAtBar(compasDelClipDeFrase)?.key || '') : '';
    const contestaLaSegundaCelula = genero === 'techhouse' && /^(peak|drop)$/.test(faseDelClipDeFrase)
      && Math.floor(compasDelClipDeFrase / 8) % 2 === 0;
    const frase = window.PhraseBank.pickPhrase(genero, Number(state.autoComposerSongCounter) || 0, { temaB: esPuente || contestaLaSegundaCelula });
    // LA FRASE DEL BANCO SE PLIEGA A LA ESCALA DE LA SESIÓN (2026-08-11). Las frases están
    // escritas en un modo FIJO por género ("EDM — pentatónica mayor") y aquí se aplicaban
    // crudas: pitch = tonica + semis, sin mirar la escala activa. Medido en un snapshot de
    // edm en do menor pentatónica: el hook cantaba MI natural (tercera MAYOR, 14 notas) y LA
    // contra unos acordes con re# — dos modos a la vez, y el detector de choque vertical lo
    // daba ALTA (29,9 % de 2ª menor chords×pad, con el resto de voces arrastradas). Es el
    // mismo remedio que ClipNotes usa desde julio: cuantizar al
    // intervalo más cercano de la escala real. Los géneros cuyo modo coincide con el de su
    // banco no cambian ni una nota (el snap es identidad dentro de la escala).
    let plegarFraseAEscala = (p) => p;
    if (typeof window.quantizeToGenreScale === 'function') {
      const tonicaSnapFrase = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
      let intervalosFrase = null;
      try {
        const perfilFrase = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
        intervalosFrase = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(perfilFrase) : null;
      } catch (e) { intervalosFrase = null; }
      if (Array.isArray(intervalosFrase) && intervalosFrase.length) {
        plegarFraseAEscala = (p) => window.quantizeToGenreScale(Math.round(Number(p) || 60), tonicaSnapFrase, intervalosFrase);
      }
    }
    if (!frase || !Array.isArray(frase.notes) || !frase.notes.length) return false;

    // Tónica en registro medio del solista; el pliegue de registro posterior reencaja lo agudo.
    let tonica = (Number(state.autoComposerPhraseRoot) || 60) + (Number(keyShiftForClip) || 0);
    // EL SITIO DEL LEAD EN ESTA CANCIÓN (2026-11-05): la tónica de la frase caía siempre en 55-67 y todas las canciones
    // cantaban en la misma franja; la franja se mueve con PartituraVertical.registroDelLeadDeLaCancion (trance), el
    // mismo desplazamiento que leen el atril del lead y la octava del tema del club.
    const registroDeLaCancion = window.PartituraVertical?.registroDelLeadDeLaCancion?.(genero, trackLower) || 0;
    while (tonica > 67 + registroDeLaCancion) tonica -= 12;
    while (tonica < 55 + registroDeLaCancion) tonica += 12;
    const SPB = window.STEPS || 16;
    const stepsPorCorchea = 2;
    const genBars = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const clipSteps = genBars * SPB;

    // Secuencia de la frase en steps absolutos (se repite/tesela a lo largo de la canción).
    const seq = [];
    let acc = 0;
    for (const par of frase.notes) {
      const semitono = par[0], corcheas = par[1] || 1;
      const dur = Math.max(1, Math.round(corcheas * stepsPorCorchea));
      if (Number.isFinite(semitono)) seq.push({ semis: semitono, start: acc, dur });
      acc += dur;
    }
    const fraseStepsReal = acc;
    if (fraseStepsReal < 4 || !seq.length) return false;
    // EL REPERTORIO DE SIEMPRE, ROTO (2026-08-11). El usuario lo dijo mejor que las
    // métricas: "cada vez que pongo el ravero ya tiene el repertorio de siempre". El banco
    // tiene 5 frases por género y pickPhrase rota songCounter % 5 — cinco canciones son el
    // repertorio COMPLETO, y cada vez que una frase toca es idéntica nota a nota, también
    // entre sesiones (el contador persiste, el material no cambia).
    //
    // La frase pasa a ser un ESQUELETO: cada canción le aplica 2-3 variaciones DE MÚSICO,
    // deterministas por canción (mismo tema = misma variación toda la canción; canción
    // nueva = variación nueva), sin tocar lo que hace frase a la frase:
    //   · sustituir un grado en nota INTERIOR (el snap a escala lo deja siempre en modo)
    //   · partir una nota larga en dos (repetición: el gesto rítmico más común del synth)
    //   · levantar UNA cima interior a la octava
    // Ancladas SIEMPRE la primera y la última nota (el arranque y la cadencia son la
    // identidad del hook), y la DURACIÓN TOTAL intacta (el teselado alinea el downbeat
    // con el bombo; cambiarla lo desfasaría — lección del 07-22 escrita abajo).
    if (seq.length >= 4) {
      const cancionVar = Math.abs(Number(state.autoComposerSongCounter) || 0);
      const generoHashVar = Array.from(String(genero)).reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0, 7);
      const bitsVar = Math.imul((cancionVar + 13), generoHashVar ^ 0x9e3779b9) >>> 0;
      // índices interiores mutables (ni el primero ni el último)
      const interiores = [];
      for (let qi = 1; qi < seq.length - 1; qi += 1) interiores.push(qi);
      const elegir = (salt) => interiores[(Math.imul(bitsVar, salt + 3) >>> 20) % interiores.length];
      // 1) sustitución de grado (siempre): ±1 o ±2 semitonos, el snap lo re-encaja en escala.
      //    Por grado y sin pisar a las vecinas: sustituirGradoSinPisarVecinas.
      const iSust = elegir(1);
      const sentidoSust = (bitsVar & 4) ? 1 : -1;
      if (window.VARIACION_DEL_BANCO_POR_GRADO === false) seq[iSust].semis += sentidoSust * (((bitsVar >> 3) & 1) + 1);
      else if (GENEROS_CUYA_VARIACION_ANDA.test(genero)) sustituirGradoAndando(seq, interiores, tonica, bitsVar, plegarFraseAEscala);
      else sustituirGradoSinPisarVecinas(seq, iSust, sentidoSust, (semis) => plegarFraseAEscala(tonica + semis) - tonica);
      // 2) partir una nota larga en dos iguales (en la mitad de las canciones)
      if ((bitsVar >> 5) & 1) {
        const candidatasSplit = interiores.filter((qi) => seq[qi].dur >= 4 && seq[qi].dur % 2 === 0);
        if (candidatasSplit.length) {
          const iSplit = candidatasSplit[(bitsVar >>> 16) % candidatasSplit.length];
          const nDiv = seq[iSplit];
          const mitad = nDiv.dur / 2;
          seq.splice(iSplit + 1, 0, { semis: nDiv.semis, start: nDiv.start + mitad, dur: mitad });
          nDiv.dur = mitad;
        }
      }
      // 3) una cima interior sube de octava (en un tercio de las canciones). Solo en frases de 8 notas o más
      //    (mismo knob): en una célula de 5 la cima a la octava es un yodel de dos saltos de 14 st cada compás
      //    (hiphop-boom-cell 0-3-17-3-0).
      const FRASE_LARGA_PARA_LA_CIMA = 8;
      if (((bitsVar >> 8) % 3) === 0 && (window.VARIACION_DEL_BANCO_POR_GRADO === false || seq.length >= FRASE_LARGA_PARA_LA_CIMA)) {
        let iCima = interiores[0];
        for (const qi of interiores) if (seq[qi].semis > seq[iCima].semis) iCima = qi;
        // LA CIMA NO SALTA MÁS DE UNA OCTAVA (2026-10-20, lead de dubstep con un 15 % de pasos). Ocho
        // notas no bastan: en el riff de wobble (0-0-3-0-7-5-3-0) la cima del 7 subía a 19 y la frase
        // hacía 0 → 19 → 5, el mismo yodel de dos saltos que el umbral de arriba quería evitar, cada dos
        // compases (espiado al nacer: 62 → 81 → 67). Sube solo si los dos saltos que crea con sus
        // vecinas caben en una octava. Knob: window.CIMA_SIN_YODEL = false.
        const subida = seq[iCima].semis + 12;
        const cabeEnLaOctava = Math.abs(subida - seq[iCima - 1].semis) <= 12 && Math.abs(subida - seq[iCima + 1].semis) <= 12;
        if (window.CIMA_SIN_YODEL === false || cabeEnLaOctava) seq[iCima].semis = subida;   // el techoRegistro de abajo lo pliega si se pasa
      }
    }
    // PERIODO DE TESELADO = COMPÁS ENTERO (auditoría 07-22): las frases se escribieron por gesto
    // musical y 68/76 NO sumaban compases enteros → al teselar sobre el grid absoluto con
    // periodo = suma real, el downbeat de la frase (la resolución a tónica) caía en un punto
    // DISTINTO del compás en cada repetición = el hook faseaba contra el bombo ("suena
    // descuadrado"). Redondeando el periodo al múltiplo de SPB superior, la nota 0 de cada
    // repetición cae SIEMPRE en el "1"; el hueco hasta el compás queda en silencio (la frase
    // resuelve y respira antes de repetir).
    const fraseSteps = Math.max(SPB, Math.ceil(fraseStepsReal / SPB) * SPB);

    // DESARROLLO DEL HOOK (07-22): el tema NO se repite clavado — evoluciona. (1) LIFT de octava
    // en el clímax (energía alta) → el gancho "se ilumina" arriba en el estribillo. (2) OLAS de
    // registro entre repeticiones (2 graves / 2 agudas) fuera del clímax → varía dentro de la
    // sección sin saltos mecánicos. (3) DINÁMICA: la velocity crece con la energía. Solo octavas
    // → SIEMPRE en escala (cero riesgo de disonancia); el pliegue de registro reencaja lo agudo.
    // FLAMENCO EXCLUIDO (regresión 07-22 confirmada por auditoría): una guitarra flamenca NO "se
    // ilumina" saltando de octava como un hook de synth — el lift subía la falseta a C6, fuera del
    // registro de guitarra (E2-C5), sonando a "piano/campana cristalino" = por qué "no sonaba a
    // flamenco". Sin lift/olas y con techo en C5 (72), no en E6 (88).
    const esFlamencoBanco = genero === 'flamenco';
    const desarrolloOn = !esFlamencoBanco;
    const energiaFrase = clamp(Number(state.autoComposerEnergy) || 0.58, 0, 1);
    // CLÍMAX ÚNICO (Fase 3, auditoría 07-23): el lift disparaba por energía (>0.72) — un umbral
    // que se cruza VARIAS veces por canción (cada build/peak del lerp) → varios "clímax" indistintos.
    // Ahora dispara por FASE del compás DESTINO (peak/drop del reloj canónico) → el gancho se
    // ilumina UNA vez por canción, donde el arco lo coloca. Fallback: el umbral de energía.
    const faseClipBanco = (typeof window.getAutoComposerPhaseAtBar === 'function')
      ? (window.getAutoComposerPhaseAtBar(Math.round(Number(clip.startBar) || 0))?.key || '')
      : '';
    const enClimaxBanco = faseClipBanco ? /^(peak|drop)$/.test(faseClipBanco) : (energiaFrase > 0.72);
    const liftClimax = (desarrolloOn && enClimaxBanco) ? 12 : 0;
    const velFrase = Math.round(clamp(78 + energiaFrase * 44, 60, 122));
    const techoRegistro = esFlamencoBanco ? 72 : 84;   // 88→84 (2026-08-12): en 85+ la sierra del synth alia — el "ruido" de los agudos que oyó el usuario en techno/psytrance; C6 sigue siendo agudo de sobra

    // ── MICRO-HOOK HIPNÓTICO (auditoría 07-23 "techno sin motivo reconocible") ────────────
    // En los géneros hipnóticos el gancho no es una frase larga: es una CÉLULA de 1 compás que
    // se clava (la firma). La frase del banco se COMPRIME a su primer compás y se tesela por
    // compás; cada 4º compás la célula RESPONDE +7 semitonos (pregunta ×3 → respuesta ×1: el
    // AAAB que hace al loop reconocible como motivo, no como wallpaper). Sin olas de octava
    // (la célula debe ser IDÉNTICA para pegarse); el clímax conserva su lift.
    const esHipnoticoHook = /^(techno|minimal|techhouse|hardtechno|psytrance|goa|acid)$/.test(genero);
    let seqFinal = seq;
    let fraseStepsFinal = fraseSteps;
    if (esHipnoticoHook) {
      const celula = seq.filter((n) => n.start < SPB);
      if (celula.length >= 2) { seqFinal = celula; fraseStepsFinal = SPB; }
    }
    // El pliegue a la escala de la sesión guarda el paso del banco: plegarGuardandoElPaso. Dark no: su ostinato es la
    // narrativa (la misma regla que lo deja sin olas de octava) y la otra vecina rozaba los acordes (A/B 10-19: dark#3
    // ROCE-TENIDO chords+lead en el 17 % de los compases, que sin el cambio no tenía).
    const alturasCrudas = seqFinal.map((nota) => tonica + nota.semis);
    const alturasPlegadas = genero === 'dark' ? alturasCrudas.map(plegarFraseAEscala) : plegarGuardandoElPaso(alturasCrudas, plegarFraseAEscala);
    const inicioClip = (Number(clip.startBar) || 0) * SPB;
    const finClip = inicioClip + clipSteps;
    const notas = [];
    let base = Math.floor(inicioClip / fraseStepsFinal) * fraseStepsFinal;
    while (base < finClip) {
      const instancia = Math.round(base / fraseStepsFinal);
      // Octava de esta repetición: en el clímax siempre arriba; si no, olas de 2+2.
      // Hipnótico: SIN olas (la célula idéntica es lo que se pega) — solo el lift de clímax.
      // DARK NO SALTA DE OCTAVA (2026-08-12, oído: "suena a trozos sueltos, no a
      // canción"). Medido: el péndulo (dark-pendulo) saltaba 52..62 → 64..74 → 52..62
      // entre clips por este desarrollo (instancia%4). En dark el ostinato ES la
      // narrativa y su desarrollo vive en la textura, no en el registro (la regla de
      // las tres regresiones: solo COLAS y NIVEL, nunca ataques ni RANGO).
      const sinDesarrolloDeOctava = genero === "dark";
      const octavaRepe = (desarrolloOn && !sinDesarrolloDeOctava)
        ? (liftClimax > 0 ? 12 : (esHipnoticoHook ? 0 : (((instancia % 4) < 2) ? 0 : 12)))
        : 0;
      // AAAB: cada 4ª instancia la célula responde una 5ª arriba (pregunta-pregunta-pregunta-respuesta).
      const alturasDeLaRepeticion = (esHipnoticoHook && (instancia % 4) === 3) ? responderALaQuinta(alturasPlegadas, plegarFraseAEscala) : alturasPlegadas;
      // EL PLIEGUE ES DE LA FRASE ENTERA, NO DE CADA NOTA (2026-09-24, panel del usuario en trance:
      // "lead poco fluida — saltos ≥7 st en el 36 % de los pasos", en el drop). Plegando nota a nota,
      // en el clímax (lift +12) solo bajaban las notas que pasaban del techo: la nota alta del arpegio
      // caía a la altura de la grave y el contorno se partía en saltos. Ahora, si alguna nota de esta
      // repetición pasa del techo, baja la repetición ENTERA por octavas y el dibujo queda intacto; solo
      // si al bajarla entera se saliera por abajo (el suelo de 43 de la variación) se vuelve al pliegue
      // de nota a nota.
      const alturasDeLaInstancia = seqFinal.map((n, indice) => alturasDeLaRepeticion[indice] + octavaRepe);
      let bajadaDeLaInstancia = 0;
      if (alturasDeLaInstancia.length) {
        const masAguda = Math.max(...alturasDeLaInstancia);
        const masGrave = Math.min(...alturasDeLaInstancia);
        if (masAguda > techoRegistro) {
          const bajada = Math.ceil((masAguda - techoRegistro) / 12) * 12;
          if (masGrave - bajada >= 43) bajadaDeLaInstancia = bajada;
        }
      }
      seqFinal.forEach((n, indiceDeNota) => {
        const gStart = base + n.start;
        if (gStart >= inicioClip && gStart < finClip) {
          const durReal = Math.max(1, Math.min(n.dur, finClip - gStart));
          // Pliegue de seguridad: las frases que ya llevan notas en octava alta + el lift podrían
          // chillar (>E6); se plega una octava abajo manteniendo la clase de nota.
          let pitch = alturasDeLaInstancia[indiceDeNota] - bajadaDeLaInstancia;
          while (pitch > techoRegistro) pitch -= 12;
          notas.push(typeof createMidiNote === 'function'
            ? createMidiNote(pitch, gStart - inicioClip, durReal, velFrase)
            : { pitch, startStep: gStart - inicioClip, durationSteps: durReal, velocity: velFrase, selected: false });
        }
      });
      base += fraseStepsFinal;
    }
    // ANACRUSA HACIA LA FRASE SIGUIENTE (2026-09-08, vara del fraseo: anticipos 0-2 % en todo el
    // motor). Las frases del banco arrancan en el 1 y, con clips de 2 compases, casi siempre en el
    // borde del clip: el pase de anticipos de la salida no tiene compás anterior donde entrar. Aquí
    // el clip que TERMINA justo donde empieza la siguiente instancia escribe su nota de entrada en
    // la "y de 4" (2 pasos antes, con la primera altura de la frase), una de cada ANTICIPOS_DOSIS
    // frases. No en hipnóticos (su célula clavada es la firma).
    if (!esHipnoticoHook && seqFinal.length
        && (finClip % fraseStepsFinal) === 0) {
      const instanciaSiguiente = Math.round(finClip / fraseStepsFinal);
      const dosisAnacrusa = Math.max(2, Math.round(Number(window.ANTICIPOS_DOSIS) || 3));
      const pasoAnacrusa = clipSteps - 2;
      const libre = !notas.some((n) => (Number(n.startStep) || 0) + Math.max(1, Number(n.durationSteps) || 1) > pasoAnacrusa);
      if ((instanciaSiguiente % dosisAnacrusa) === 0 && libre) {
        const octavaSig = (desarrolloOn && genero !== 'dark') ? (liftClimax > 0 ? 12 : (((instanciaSiguiente % 4) < 2) ? 0 : 12)) : 0;
        let pitchAnacrusa = alturasPlegadas[0] + octavaSig;
        while (pitchAnacrusa > techoRegistro) pitchAnacrusa -= 12;
        const notaAnacrusa = typeof createMidiNote === 'function'
          ? createMidiNote(pitchAnacrusa, pasoAnacrusa, 3, Math.max(40, velFrase - 10))
          : { pitch: pitchAnacrusa, startStep: pasoAnacrusa, durationSteps: 3, velocity: Math.max(40, velFrase - 10), selected: false };
        notaAnacrusa.__anticipo = true;
        notas.push(notaAnacrusa);
        window.__anticiposStats = (window.__anticiposStats || 0) + 1;
      }
    }
    if (notas.length < 3) return false;
    midiClip.notes = notas;
    midiClip.length = clipSteps;
    midiClip.__phraseReal = true;   // que los idioms de género no la regeneren
    // CONTRASTE VERSO/ESTRIBILLO (auditoría 07-22): en secciones "riff" (verse/prechorus/intro/
    // outro de los géneros de banda) el lead debe ADELGAZAR — presente pero no protagonista; la
    // frase PLENA queda para chorus/solo/bridge. Sin esto la frase sonaba a densidad plena en
    // TODAS las secciones (el n-gram sí lo hacía). Mismo criterio que la rama n-gram (:3284).
    if (bandLeadSectionMode === "riff" && Array.isArray(midiClip.notes) && midiClip.notes.length > 4) {
      const ordenadas = midiClip.notes
        .filter((n) => n && Number.isFinite(n.pitch))
        .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      const adelgazadas = [];
      let enHueco = false;
      for (const note of ordenadas) {
        const keepChance = enHueco ? 0.4 : 0.75;
        if (tiradaDelCompas() > keepChance) { enHueco = true; continue; }
        enHueco = false;
        note.velocity = Math.max(1, Math.round((Number(note.velocity) || 90) * 0.85));
        adelgazadas.push(note);
      }
      if (adelgazadas.length >= 3) midiClip.notes = adelgazadas;
    }
    // Variación local del hook: el banco aporta identidad, pero si varios clips de
    // la misma sección caen en la misma instancia, el noteHash queda literal y el
    // lead se percibe en bucle. Tocamos una sola nota débil por clip, de forma
    // determinista, para conservar el motivo sin clonar el compás entero.
    if (!esFlamencoBanco
        && Array.isArray(midiClip.notes) && midiClip.notes.length >= 4) {
      const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackLower);
      const candidates = midiClip.notes.filter((n) => {
        const step = Number(n && n.startStep) || 0;
        return n && Number.isFinite(n.pitch) && (step % SPB) !== 0;
      });
      const target = candidates.length ? candidates[seed % candidates.length] : midiClip.notes[seed % midiClip.notes.length];
      if (candidates.length && GENEROS_CUYA_VARIACION_ANDA.test(genero)) {
        variarElClipAndando(midiClip, candidates, seed, (altura) => altura <= techoRegistro && altura >= 43 && plegarFraseAEscala(altura) === altura);
      } else if (target && Number.isFinite(target.pitch)) {
        // En house la nota se mueve UN grado (2026-12-07, juez de caras: SALTARINA en classic, jackin y dark; espiado: con cuatro negras por compás, la cuarta o la quinta de aquí metía dos saltos por clip, 27 % de saltos grandes en una frase escrita por grados).
        const move = (genero === 'house' ? [2, -2] : [2, -2, 5, -5, 7, -7])[(seed >>> 3) % (genero === 'house' ? 2 : 6)] || 2;
        // LA NOTA MOVIDA VUELVE A LA ESCALA (2026-09-24, panel del usuario en trance: lead "PEOR 16 %
        // fuera", la pista con más notas fuera). La frase se coloca con plegarFraseAEscala, pero esta
        // variación sumaba ±2/±5/±7 semitonos DESPUÉS y no volvía a encajar: un ±2 sobre el Mi♭ de Do
        // menor cae en Re♭. En trance-cadencia-larga (4 notas por clip, una movida) es 1 de cada 4.
        // Se encaja con el mismo pliegue que la frase; el tamaño del gesto no se toca.
        let nextPitch = plegarFraseAEscala(Number(target.pitch) + move);
        while (nextPitch > techoRegistro) nextPitch -= 12;
        while (nextPitch < 43) nextPitch += 12;
        target.pitch = nextPitch;
        target.durationSteps = Math.max(1, Math.min(8, (Number(target.durationSteps) || 1) + (((seed >>> 9) & 1) ? 1 : -1)));
      }
    }
    // FLAMENCO: pasar la falseta REAL por el idiom del toque (ligados/apoyaturas/mordentes/
    // quejíos) — lo que separa "notas frigias rectas" de "una guitarra flamenca tocando".
    if (genero === 'flamenco' && typeof window.applyFlamencoIdiom === 'function') {
      try {
        window.applyFlamencoIdiom(midiClip, {
          genre: state.autoComposerGenre,
          seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
          startBar: window.UtilesDeClipMidi.compasMusicalDelClip(clip),
        });
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      // RUBATO (07-22): el flamenco ES el género del rubato y la falseta de banco salía a rejilla
      // CLAVADA (la ruta n-gram sí pasa por agógicas, pero corta antes aquí). Se demora la tónica
      // de cadencia y las notas largas, se adelantan los grace del picado → timing humano del cante.
      if (typeof window.applyMelodicAgogicsToClipNotes === 'function' && Array.isArray(midiClip.notes)) {
        try {
          midiClip.notes = window.applyMelodicAgogicsToClipNotes(midiClip.notes, {
            startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
            stepsPerBar: SPB,
          });
        } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
      }
    }
    // ARCO + RESPIRACIÓN también aquí (2026-08-04, informe integral). Esta ruta hacía
    // `return true` SIN el pase compartido que las demás rutas de lead sí reciben — y es
    // justo la ruta de los hooks de electrónica y los riffs de banda. Medido: 9 géneros
    // con el lead al 92-100 % de ocupación sin UN hueco de ¼ de compás en toda la canción
    // (punk y breakbeat al 100 %) — el "chorro sin respirar": un guitarrista para entre
    // frases, esto era una manguera. La respiración de cadencia (3 steps al final de cada
    // frase de 4 compases) vive en shared-phrase-arc y estaba validada para el resto de
    // rutas; aquí solo faltaba llamarla.
    if (typeof window.applySharedPhraseArcToClipNotes === 'function') {
      midiClip.notes = window.applySharedPhraseArcToClipNotes(midiClip.notes, {
        startBar: Math.max(0, Math.round(Number(clip.startBar) || 0)),
        stepsPerBar: SPB,
        role: 'lead',
      });
    }
    // EL HOOK DEL BANCO NO SE ANCLA, y las dos alternativas están PROBADAS Y
    // DESCARTADAS (2026-08-07 y 09):
    //   · Con el mismo umbral que el compositor (4 pasos): el oído dijo que los
    //     electrónicos "no tienen gracia". Con razón — una frase del banco es una FIRMA
    //     melódica y sus notas de un tiempo son justo lo que la hace reconocible.
    //   · Solo las muy largas (8 pasos, medio compás): NO HACE NADA. Medido en
    //     synthwave con dos semillas: cero notas del lead llegan a esa duración (las del
    //     hook son de 4-7 pasos), con 16-17 clips del banco en juego. Código muerto.
    // El choque que queda (synthwave, 7,3% de 2ª menor y 7,0% de 9ª entre lead y pad,
    // do5 contra si3) sale de esas notas de 4-7 pasos, que NO se pueden tocar sin
    // desdibujar el gancho. La vía que queda es la contraria: que el PAD, que es
    // colchón y se genera después, evite los semitonos del lead de su compás. Eso es
    // orquestación consciente y es otro trabajo.
    // PLIEGUE DE REGISTRO (2026-08-15). El lead se escribe por DOS rutas —esta y el
    // compositor simbólico— y esta hace `return true` antes, así que se saltaba entero el
    // gobierno de registro: ni el techo por banco (LEAD_REGISTER_CEIL) ni el bloque por
    // género. Medido con un A/B en rock (eval:guitarras, con y sin PHRASE_BANK):
    //
    //     con banco de frases:  mediana 67 (G4)  p90 72 (C5)
    //     sin banco de frases:  mediana 53 (F3)  p90 57 (A3)
    //
    // Catorce semitonos de diferencia: las frases del banco están transcritas en su propia
    // octava y nadie las bajaba a la del instrumento que las toca. De ahí el órgano
    // invitado de rock cantando por encima de C5, y parte del "las guitarras suenan finas".
    // Es el MISMO bug de clase que ya se curó en SecondaryDoublesLead ("este camino retorna
    // ANTES del pliegue general"), así que se cura igual y con el mismo helper: plegando por
    // octavas —no clampando nota a nota, que aplastaría el contorno de la frase.
    // OJO: aquí la pista se llama `trackLower` — esta función recibe el nombre ya en
    // minúsculas y NO tiene `trackId` en su contexto. Ambos consumidores normalizan a
    // minúsculas, así que sirve igual.
    if (trackLower) {
      const bancoFrasePlegado = window.UtilesDeClipMidi.bancoEfectivoDePista(trackLower);
      if (bancoFrasePlegado) {
        window.UtilesDeClipMidi.aplicarPliegueRegistroLead(midiClip, {
          trackInstrumentBankForFold: bancoFrasePlegado,
          trackIdParaRegistro: trackLower,
        });
      }
    }
    // FÍSICA DEL INSTRUMENTO también aquí (2026-08-22). Esta ruta retorna ANTES de los pases
    // de generarLeadConModelo, así que el lead de 24 géneros (jazz/soul/salsa/bossa con
    // vientos, rock/blues/funk con guitarra) no recibía respiración, pedal, legato de arco ni
    // resonancia de cuerda: la frase del banco sonaba igual la tocara quien la tocara. Solo
    // los pases de FÍSICA (por banco, no alteran qué notas hay): la frase ya viene compuesta
    // y el fraseo de viento / las apoyaturas la recompondrían.
    {
      const bancoDelLeadFrase = String((typeof window.UtilesDeClipMidi.bancoEfectivoDePista === 'function' && window.UtilesDeClipMidi.bancoEfectivoDePista(trackLower))
        || state.autoComposerSessionLeadBank || '').toLowerCase();
      if (bancoDelLeadFrase) {
        if (typeof window.applyWindBreathToClipNotes === 'function') {
          window.applyWindBreathToClipNotes(midiClip.notes, { bankId: bancoDelLeadFrase });
        }
        if (typeof window.applyInstrumentArticulation === 'function') {
          window.applyInstrumentArticulation(midiClip.notes, { bankId: bancoDelLeadFrase });
        }
        if (/(guitar-spanish|guitar-classical|guitar-flamenca|guitar-kar|guitar-electric|distorted|nylon|ukulele|saz|sitar|banjo|oud)/.test(bancoDelLeadFrase)
            && !/^(flamenco|gypsyswing|balkan|balkanbeats)$/.test(genero)
            && typeof window.aplicarLegatoDeCuerda === 'function') {
          // +eléctrica (2026-08-28) — ver el gemelo de arriba: "notas sueltas sin continuidad".
          const modeloLegatoFrase = window.GuitarristaDeLaCancion ? window.GuitarristaDeLaCancion.modelo() : null;
          window.aplicarLegatoDeCuerda(midiClip.notes, { huecoMaximo: (modeloLegatoFrase && /^(lamento|fuzz-wah|mariposa)$/.test(modeloLegatoFrase.nombre)) ? 3 : 2 });
          if (typeof window.aplicarArcoDinamico === 'function') {
            window.aplicarArcoDinamico(midiClip.notes, { seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip), profundidad: 0.18, jitterDedos: 6 });
          }
        }
      }
    }
    // ANCLA AL ACORDE también aquí (2026-08-22). Esta ruta retorna ANTES de llegar al ancla
    // de generarLeadConModelo y pliega la frase a la ESCALA — así que sobre una dominante
    // secundaria (3ª mayor fuera de escala) el solista de jazz sostenía la 3ª menor diatónica
    // contra la mayor del comping: medido 4 de 4 notas estructurales en 9ª menor. El ancla
    // conoce la calidad forzada (calidadForzadaDeAcorde) y solo mueve notas estructurales.
    {
      // raggamuffin también ancla (2026-09-02): no es "banda" pero su lead estaba CIEGO a
      // la progresión (solo snap a escala) — el "va por su cuenta" literal.
      const esGeneroBandaFrase = ((typeof window.isBandGenre === 'function') ? window.isBandGenre(genero) : false)
        || genero === 'raggamuffin';
      const raicesPorCompas = contexto.chordRootPerBarForClip;
      if (esGeneroBandaFrase && Array.isArray(raicesPorCompas) && raicesPorCompas.length
          && typeof window.anchorBandLeadToChord === 'function') {
        const tonicaFrase = Number(state.autoComposerPhraseRoot);
        window.anchorBandLeadToChord(midiClip, {
          genre: genero,
          chordRootPerBar: raicesPorCompas,
          tonic: Number.isFinite(tonicaFrase) ? tonicaFrase + (Number(keyShiftForClip) || 0) : tonicaFrase,
          scaleIntervals: (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null,
          stepsPerBar: window.STEPS || 16,
        });
      }
    }
    // LA FRASE DEL BANCO, EN ONDA (2026-10-11). Con `fraseo: 'onda'` el usuario pedía «no tanto ti ti ti… más sonar
    // en onda… frases más largas», y medido (arnés, house peak/progressive) el solista NO cambiaba: no lo escribe
    // electronic-melody sino este banco, cuyos ganchos de house son 10-12 notas de un tiempo (dur media 2,1 pasos).
    // Se toca en AUMENTACIÓN (posiciones y figuras ×2: el mismo gancho, a la mitad, como la topline de progressive)
    // y LIGADA (cada nota llega hasta la siguiente; las repetidas se funden). Lo que cae fuera del clip se suelta:
    // la frase, ahora el doble de larga, suena menos veces. Knob: window.FRASEO_EN_ONDA = false.
    {
      const recetaDeLaOnda = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
      const pasosDelClip = Math.max(16, Math.round(Number(clip && clip.durationBars) || 1) * (window.STEPS || 16));
      // …O PORQUE ESTA CANCIÓN CANTA LARGO (2026-11-05, la densidad del lead por canción: PartituraVertical).
      const densidadDeLaCancion = window.PartituraVertical?.densidadDelLeadDeLaCancion?.(genero, trackLower) || 'normal';
      const enOndaPorLaCara = window.FRASEO_EN_ONDA !== false && recetaDeLaOnda && recetaDeLaOnda.fraseo === 'onda'
        && (!recetaDeLaOnda.genre || String(recetaDeLaOnda.genre).toLowerCase() === genero);
      if ((enOndaPorLaCara || densidadDeLaCancion === 'larga')
          && Array.isArray(midiClip.notes) && midiClip.notes.length) {
        const aumentadas = midiClip.notes
          .map((nota) => ({ ...nota, startStep: (Number(nota.startStep) || 0) * 2, durationSteps: Math.max(1, Number(nota.durationSteps) || 1) * 2 }))
          .filter((nota) => nota.startStep < pasosDelClip)
          .sort((a, b) => a.startStep - b.startStep);
        const ligadas = [];
        for (const nota of aumentadas) {
          const anterior = ligadas[ligadas.length - 1];
          if (anterior && anterior.pitch === nota.pitch) { anterior.durationSteps = nota.startStep + nota.durationSteps - anterior.startStep; continue; }
          ligadas.push(nota);
        }
        for (let indice = 0; indice < ligadas.length; indice += 1) {
          const siguiente = ligadas[indice + 1];
          const hastaLaSiguiente = (siguiente ? siguiente.startStep : pasosDelClip) - ligadas[indice].startStep;
          ligadas[indice].durationSteps = Math.max(1, Math.min(16, Math.max(ligadas[indice].durationSteps, hastaLaSiguiente),
            pasosDelClip - ligadas[indice].startStep));
        }
        // EL EMPUJÓN DE LA DIVA (2026-10-19, el usuario lo pidió tras medirlo). La aumentación pone CADA nota en una
        // negra y la ligadura iguala las duraciones: con la vara de rigidez anclada en GuitarSet, este lead (house peak)
        // salía en 44, el máximo de las 180 guitarras humanas — 98 % de notas en el pulso, cero anticipos. Una topline
        // en onda adelanta alguna ENTRADA: la nota del 3 del primer compás de cada par entra en el «y» del 2 (una
        // corchea antes), ligada; la de antes se acorta lo mismo. NO la del 1 del segundo compás: probado y medido, esa
        // es la RESOLUCIÓN de la frase (su nota larga) y adelantarla se comía el reposo (lector melodia 93 → 0 %).
        // Knob: window.DIVA_EMPUJA = false.
        if (window.DIVA_EMPUJA !== false) {
          const pasosPorCompas = window.STEPS || 16;
          const compasInicial = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
          const empujon = 2;
          for (let indice = 1; indice < ligadas.length - 1; indice += 1) {
            const nota = ligadas[indice];
            const anterior = ligadas[indice - 1];
            if (nota.startStep % pasosPorCompas !== pasosPorCompas / 2) continue;                          // el 3
            if ((compasInicial + Math.floor(nota.startStep / pasosPorCompas)) % 2 !== 0) continue;          // del 1.er compás del par
            if (nota.startStep - anterior.startStep <= empujon + 1) continue;                              // la de antes se quedaría sin cuerpo
            anterior.durationSteps = Math.min(anterior.durationSteps, nota.startStep - empujon - anterior.startStep);
            nota.startStep -= empujon;
            nota.durationSteps += empujon;
            nota.__anticipo = true;
          }
        }
        if (ligadas.length) midiClip.notes = ligadas;
      }
    }
    // …Y LA CANCIÓN QUE CORRE (2026-11-05, densidad del lead por canción): cada negra o más se parte en dos corcheas, la
    // segunda una nota de paso por la escala hacia la nota siguiente (si es la misma altura, se repite). Antes de posar:
    // los tiempos fuertes los sigue decidiendo el acorde.
    if ((window.PartituraVertical?.densidadDelLeadDeLaCancion?.(genero, trackLower) || 'normal') === 'corre') correrLaFrase(midiClip);
    posarLaFraseEnElAcorde(midiClip, trackLower, contexto.chordRootPerBarForClip);
    window.AcabadoSaneoYRegistro?.responderConLaColaDeLaFrase?.(clip, midiClip);   // F3: si responde, la cola de la frase
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'PhraseBank:' + frase.name, role: 'lead' });
    return true;
  }

  // LA FRASE DEL BANCO SE POSA EN EL ACORDE AL ESCRIBIRSE (2026-11-05, F2). Las frases están escritas en la TONALIDAD, no
  // sobre el acorde: en las bandas las ancla anchorBandLeadToChord (arriba), y en la electrónica nadie, así que la regla
  // del solista (FuerteEsAcorde) las corregía después: ~2.000 notas por canción en edm y en trance (el gancho de supersaw
  // con su 4.ª en el 1 sobre un acorde mayor). La MISMA regla se consulta aquí, compás a compás y con el acorde siguiente
  // delante (juzgarNotasDelTema, la del tema escrito del 11-03): misma frase, posada al escribirse, y la pasada solo
  // comprueba. Va al final, después de la aumentación en onda, que cambia qué nota cae en la parte.
  function correrLaFrase(midiClip) {
    const escala = window.FuerteEsAcorde && typeof window.FuerteEsAcorde.escalaViva === 'function' ? window.FuerteEsAcorde.escalaViva() : null;
    if (!escala || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    const enLaEscala = (altura) => escala.pcs.has(((Math.round(altura) % 12) + 12) % 12);
    const pasoHacia = (desde, hacia) => {
      const sentido = Math.sign(hacia - desde);
      if (!sentido) return desde;
      for (let salto = 1; salto <= 2; salto += 1) { const candidata = desde + sentido * salto; if (enLaEscala(candidata)) return candidata; }
      return desde;
    };
    const ordenadas = midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const salida = [];
    ordenadas.forEach((nota, indice) => {
      const duracion = Math.round(Number(nota.durationSteps) || 1);
      const siguiente = ordenadas[indice + 1];
      if (duracion < 4 || !siguiente) { salida.push(nota); return; }
      const mitad = Math.floor(duracion / 2);
      nota.durationSteps = mitad;
      const alturaDePaso = pasoHacia(Math.round(Number(nota.pitch)), Math.round(Number(siguiente.pitch)));
      salida.push(nota, { ...nota, startStep: (Number(nota.startStep) || 0) + mitad, durationSteps: duracion - mitad,
        pitch: alturaDePaso, velocity: Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.88)) });
    });
    midiClip.notes = salida;
  }

  function posarLaFraseEnElAcorde(midiClip, trackLower, raicesPorCompas) {
    const juez = window.FuerteEsAcorde;
    if (!juez || typeof juez.juzgarNotasDelTema !== 'function' || !Array.isArray(raicesPorCompas) || !raicesPorCompas.length
        || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const pasosPorCompas = window.STEPS || 16;
    const ordenadas = midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const compases = Math.ceil(((Number(ordenadas[ordenadas.length - 1].startStep) || 0) + 1) / pasosPorCompas);
    for (let compas = 0; compas < compases; compas += 1) {
      const desde = compas * pasosPorCompas;
      const delCompas = ordenadas.filter((nota) => (Number(nota.startStep) || 0) >= desde && (Number(nota.startStep) || 0) < desde + pasosPorCompas);
      if (!delCompas.length) continue;
      const primeraDelSiguiente = ordenadas.find((nota) => (Number(nota.startStep) || 0) >= desde + pasosPorCompas);
      const vistas = delCompas.concat(primeraDelSiguiente ? [primeraDelSiguiente] : [])
        .map((nota) => ({ original: nota, startStep: (Number(nota.startStep) || 0) - desde, pitch: Number(nota.pitch), durationSteps: nota.durationSteps }));
      const raiz = Number(raicesPorCompas[Math.min(compas, raicesPorCompas.length - 1)]);
      const raizSiguiente = Number(raicesPorCompas[Math.min(compas + 1, raicesPorCompas.length - 1)]);
      if (!Number.isFinite(raiz)) continue;
      const movidas = juez.juzgarNotasDelTema(trackLower, vistas, [raiz, Number.isFinite(raizSiguiente) ? raizSiguiente : raiz]);
      for (const { nota, altura } of movidas) {
        if (nota && nota.original && delCompas.includes(nota.original) && Number.isFinite(altura)) nota.original.pitch = altura;
      }
    }
  }

  function desplegarTemaReprise(midiClip, contexto) {
    const { clip, trackLower, sectionForClip, isLeadForModel, keyShiftForClip, traceComposition } = contexto;
    if (!isLeadForModel && !/(lead|solo|melody)/.test(String(trackLower || ''))) return false;
    if (!(state.autoComposerRepriseArmed || state.autoComposerThemeRecallArmed)) return false;
    // SOLO EN EL CLÍMAX (07-23, "se rompe el fraseo"): la reprise se armaba cada 3-4 secciones e
    // interrumpía la frase con el tema guardado. El tema que vuelve emociona en el CLÍMAX (drop/
    // peak/estribillo/final), no en medio de un verso. En el resto, dejar fluir la melodía normal.
    if (!/(chorus|solo|drop|peak|final|lift|estribillo|climax)/.test(String(sectionForClip || '').toLowerCase())) return false;
    const tema = state.__savedThemeSeq;
    if (!Array.isArray(tema) || tema.length < 3) return false;
    // TRANSPOSICIÓN DIATÓNICA (07-23, "melodías disonantes"): recallTranspose (+2/-2/+5) se aplicaba
    // CROMÁTICO solo a la melodía → sobre la armonía sin transponer, caía FUERA de escala = disonaba.
    // Ahora el tema transpuesto se CUANTIZA a la escala de la canción → sube de registro (sigue
    // reconocible y elevado) pero en escala, sin chocar con los acordes/bajo.
    const transp = Number(state.autoComposerRepriseTranspose) || 0;
    const tonicaMidi = (Number(state.autoComposerPhraseRoot) || 60) + (Number(keyShiftForClip) || 0);
    const tonica = tonicaMidi + transp;
    const intervalsRep = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const snapRep = (Array.isArray(intervalsRep) && intervalsRep.length && typeof window.quantizeToGenreScale === 'function')
      ? (p) => window.quantizeToGenreScale(Math.round(Number(p) || 60), tonicaMidi, intervalsRep)
      : null;
    const SPB = window.STEPS || 16;
    const genBars = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const clipSteps = genBars * SPB;
    const temaSteps = tema.reduce((m, n) => Math.max(m, (Number(n.start) || 0) + (Number(n.dur) || 1)), 0);
    if (temaSteps < 4) return false;
    const periodo = Math.max(SPB, Math.ceil(temaSteps / SPB) * SPB);
    const inicioClip = (Number(clip.startBar) || 0) * SPB;
    const finClip = inicioClip + clipSteps;
    const notas = [];
    let base = Math.floor(inicioClip / periodo) * periodo;
    while (base < finClip) {
      for (const n of tema) {
        const gStart = base + (Number(n.start) || 0);
        if (gStart >= inicioClip && gStart < finClip) {
          const durReal = Math.max(1, Math.min(Number(n.dur) || 1, finClip - gStart));
          let pitch = tonica + (Number(n.semis) || 0);
          if (snapRep) pitch = snapRep(pitch);              // cuantizar a escala → no disona
          while (pitch > 88) pitch -= 12;
          while (pitch < 40) pitch += 12;
          const vel = Math.min(122, (Number(n.vel) || 96) + 8);  // la reprise vuelve con más fuerza
          notas.push(typeof createMidiNote === 'function'
            ? createMidiNote(pitch, gStart - inicioClip, durReal, vel)
            : { pitch, startStep: gStart - inicioClip, durationSteps: durReal, velocity: vel, selected: false });
        }
      }
      base += periodo;
    }
    if (notas.length < 3) return false;
    midiClip.notes = notas;
    midiClip.length = clipSteps;
    midiClip.__phraseReal = true;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'ThemeReprise' + (transp >= 0 ? '+' : '') + transp, role: 'lead' });
    return true;
  }

  window.FraseRealYTema = {
    posarLaFraseEnElAcorde,   // la regla del solista consultada al escribir (la usa también PeriodoDelSolista, F4)
    aplicarTemaDeCancionAlLead,
    generarFraseRealDeBanco,
    desplegarTemaReprise,
  };
})();
