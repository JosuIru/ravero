/**
 * LA FRASE BAJA ENTERA — el solista de sinte no se rompe al sonar (2026-10-15, tanda C).
 * ============================================================================
 * Al sonar, direccion-seria baja una octava cada NOTA de síntesis que pasa del techo (Do6; la
 * campana, Fa6). Nota a nota: si una frase toca 79-83-86-83, suena 79-83-74-83 — la melodía se
 * parte a mitad. El 10-14 se arregló en house para dos escritores (el atril y la sección que
 * vuelve), pero cualquier pasada que suba alturas después vuelve a dejar notas arriba.
 *
 * Medido el 10-15 sobre el arnés (lead escrito vs lo que suena tras el pliegue), roturas de frase
 * por canción: edm 24 · 30 · 40 (4-10 % de las notas del lead sobre el techo, en peak, break y
 * groove); trance 1-10; psytrance 2-9; house 0-3; synthwave, deephouse, dnb y dubstep 0.
 *
 * En lugar de perseguir a cada escritor, el último paso antes del rubato mira lo que de verdad va
 * a sonar: agrupa las notas del solista en FRASES (separadas por un silencio de ≥ 4 pasos) y la
 * frase que pasa del techo de su voz baja ENTERA una octava, si con eso no cae por debajo de Do3.
 * Si no cabe (un riff muy abierto), se parte por sus saltos de cuarta o más y baja el trozo que pasa.
 * El salto de octava, si lo hay, queda ENTRE frases —donde un cantante cambia de registro— y no
 * dentro. El techo y sus exenciones son los de direccion-seria (techoDeLaVoz): un solo dueño.
 *
 * Solo voces de síntesis (un banco muestreado tiene su propia ventana) en la familia electrónica,
 * más el lead de clásica y orquestal contra su atril (ver EL ATRIL DEL VIOLÍN ES TECHO).
 * Knob: window.FRASE_BAJO_EL_TECHO = false. Diagnóstico: window.FraseBajoElTecho.stats().
 */
(function () {
  'use strict';

  const SOLISTAS = /^(lead|melody|instrument)$/;
  const SILENCIO_ENTRE_FRASES = 4;
  const SUELO = 48;   // do3: por debajo el solista deja de ser solista
  const SALTO_QUE_PARTE = 5;   // una cuarta o más: la cesura natural de una línea
  const contadores = { clips: 0, frasesBajadas: 0, trozosBajados: 0, frasesQueNoCaben: 0, cimasRecortadas: 0 };

  function presetDeLaPista(trackId) {
    const canal = window.state && window.state.channels && window.state.channels[trackId];
    return String((canal && canal.instrument) || '').toLowerCase();
  }

  function frasesDe(notas) {
    const ordenadas = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const frases = [];
    let actual = [];
    let finDeLaFrase = -Infinity;
    for (const nota of ordenadas) {
      const inicio = Number(nota.startStep) || 0;
      if (actual.length && inicio - finDeLaFrase >= SILENCIO_ENTRE_FRASES) { frases.push(actual); actual = []; }
      actual.push(nota);
      finDeLaFrase = Math.max(finDeLaFrase, inicio + Math.max(1, Number(nota.durationSteps) || 1));
    }
    if (actual.length) frases.push(actual);
    return frases;
  }

  function pasaDelTecho(notas, techo) {
    return notas.some((nota) => Number(nota.pitch) > techo);
  }

  // Baja el grupo entero una octava si pasa del techo y abajo cabe. Devuelve si lo bajó.
  function bajarSiPasa(notas, techo, suelo = SUELO) {
    const alturas = notas.map((nota) => Number(nota.pitch)).filter(Number.isFinite);
    if (!alturas.length || Math.max(...alturas) <= techo || Math.min(...alturas) - 12 < suelo) return false;
    for (const nota of notas) nota.pitch = Number(nota.pitch) - 12;
    return true;
  }

  function trozosPorSaltos(frase) {
    const trozos = [[frase[0]]];
    for (let indice = 1; indice < frase.length; indice += 1) {
      if (Math.abs(Number(frase[indice].pitch) - Number(frase[indice - 1].pitch)) >= SALTO_QUE_PARTE) trozos.push([]);
      trozos[trozos.length - 1].push(frase[indice]);
    }
    return trozos;
  }

  // EL ATRIL DEL VIOLÍN ES TECHO, NO SUGERENCIA (2026-11-01, oído en clásica y orquestal: «siempre hiperagudo»). El
  // censo daba picos de 86 y 91 sobre un atril [64,84], en clímax, puente, final y algún compás de tuneB. Tres dueños:
  // el desplazamiento de sección subía la ventana a 88, el pliegue de línea cuenta notas dentro y deja pasar la cima, y
  // la sección que vuelve trasladaba una octava DESPUÉS del pliegue. El arco solista arriba de Do6 no canta, chilla, y
  // aquí no hay clímax que lo pida: la subida del clímax la da el suelo, que sí se desplaza.
  const GENEROS_DE_ATRIL_FIRME = /^(classical|orchestral)$/;
  const CAIDA_BAJO_EL_ATRIL = 5;   // la frase bajada puede rozar el Si3 grave: el violín llega y el atril coloca

  function atrilFirme(genero, pista) {
    if (!GENEROS_DE_ATRIL_FIRME.test(genero) || pista !== 'lead') return null;
    const atril = (window.REGISTRO_POR_GENERO_Y_ATRIL || {})[genero]?.[pista];
    return Array.isArray(atril) ? atril : null;
  }

  function techoFirmeDelAtril(genero, pista) {
    const atril = atrilFirme(String(genero || '').toLowerCase(), String(pista || '').toLowerCase());
    return atril ? atril[1] : Infinity;
  }

  // La nota de la escala más alta bajo el techo: para la cima suelta de una línea que no cabe una octava abajo.
  function cimaDeLaEscala(techo) {
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || !intervalos.length || typeof window.quantizeToGenreScale !== 'function') return techo;
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    for (let altura = techo; altura > techo - 4; altura -= 1) {
      if (window.quantizeToGenreScale(altura, tonica, intervalos) === altura) return altura;
    }
    return techo;
  }

  // Misma receta que el solista de sinte (frase entera, luego el trozo entre saltos); lo que aún quede arriba es una
  // cima dentro de una línea por grados, y esa se queda en la nota más alta de la escala: la línea llega, no se parte.
  function ponerBajoElAtril(midiClip, atril) {
    const [sueloDelAtril, techo] = atril;
    const suelo = sueloDelAtril - CAIDA_BAJO_EL_ATRIL;
    let cambios = 0;
    for (const frase of frasesDe(midiClip.notes)) {
      if (!pasaDelTecho(frase, techo)) continue;
      cambios += 1;
      if (bajarSiPasa(frase, techo, suelo)) { contadores.frasesBajadas += 1; continue; }
      for (const trozo of trozosPorSaltos(frase)) if (bajarSiPasa(trozo, techo, suelo)) contadores.trozosBajados += 1;
      const cima = cimaDeLaEscala(techo);
      for (const nota of frase) if (Number(nota.pitch) > techo) { nota.pitch = cima; contadores.cimasRecortadas += 1; }
    }
    if (cambios) contadores.clips += 1;
    return cambios > 0;
  }

  // LA LÍNEA SIGUE EN SU OCTAVA ENTRE CLIPS (clásica y orquestal SALTARINA: en la frontera de compás, 34-44 % de saltos).
  // Período, sección que vuelve y tema traen cada clip en la octava de su propia historia. Si el clip cabe entero en la
  // octava que continúa lo que sonaba, se va a ella: el salto de frontera era registro, no melodía.
  // El tema no se trocea: su clip se mueve entero; los demás, compás a compás, que es donde cambia de escritor.
  function continuarLaOctava(clip, midiClip, atril) {
    const ventana = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[String(clip.trackId || '').toLowerCase()] || atril;
    const suelo = Math.max(atril[0] - CAIDA_BAJO_EL_ATRIL, Math.min(ventana[0], atril[0]));
    const techo = Math.min(atril[1], ventana[1]);
    const pasosPorCompas = window.STEPS || 16;
    const esTema = Boolean(midiClip.__songThemeProtegido) || /TemaEscrito/.test(String((clip.__compositionTrace || {}).generator || ''));
    const ordenadas = midiClip.notes.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const bloques = new Map();
    for (const nota of ordenadas) {
      const clave = esTema ? 0 : Math.floor(Number(nota.startStep) / pasosPorCompas);
      if (!bloques.has(clave)) bloques.set(clave, []);
      bloques.get(clave).push(nota);
    }
    let llegada = window.PeriodoDelSolista?.alturaConQueLlegaLaPista?.(clip.trackId, clip.startBar);
    for (const notasDelBloque of bloques.values()) {
      if (Number.isFinite(llegada)) {
        const traslado = 12 * Math.round((llegada - Number(notasDelBloque[0].pitch)) / 12);
        const alturas = notasDelBloque.map((nota) => Number(nota.pitch) + traslado);
        if (traslado && Math.min(...alturas) >= suelo && Math.max(...alturas) <= techo) {
          for (const nota of notasDelBloque) nota.pitch = Number(nota.pitch) + traslado;
        }
      }
      llegada = Number(notasDelBloque[notasDelBloque.length - 1].pitch);
    }
  }

  // LA VOZ SE QUEDA EN SU OCTAVA (2026-12-04, juez: cinematic, lead SALTARINA al 40 % de paso). El atril del lead de
  // cinematic mide veinte semitonos y casi todas sus frases caben en él en DOS octavas: tema, período, sección que vuelve
  // y cita eligen cada uno la suya y la voz canta «Fa3 Sol3 | Fa2 La2 | Fa3 Sol3» (medido: 30 de 163 intervalos de
  // quinta o más, casi todos en la barra, y compases enteros a 64-77 con el atril en 42-62). Cinco arreglos en los
  // escritores no movieron la medida: al recomponerse la canción el compás grave aparecía por otra vía. Aquí, al final,
  // cada compás (el tema, entero) se sienta en la octava del atril que continúa lo que sonaba; sin nada antes, en la
  // que lo deja más cerca del centro. Lo que no cabe en ninguna se queda como estaba.
  const GENEROS_DE_VOZ_EN_SU_OCTAVA = /^cinematic$/;

  function sentarEnSuOctava(clip, midiClip, atril) {
    const [suelo, techo] = atril;
    const pasosPorCompas = Number(window.STEPS) || Number(midiClip.length) / Math.max(1, Math.round(Number(clip.durationBars)) || 1);
    const esTema = Boolean(midiClip.__songThemeProtegido) || /TemaEscrito/.test(String((clip.__compositionTrace || {}).generator || ''));
    const bloques = new Map();
    for (const nota of midiClip.notes.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep))) {
      if (!Number.isFinite(Number(nota.pitch))) continue;
      const clave = esTema ? 0 : Math.floor(Number(nota.startStep) / pasosPorCompas);
      if (!bloques.has(clave)) bloques.set(clave, []);
      bloques.get(clave).push(nota);
    }
    let llegada = window.PeriodoDelSolista?.alturaConQueLlegaLaPista?.(clip.trackId, clip.startBar);
    let movidos = 0;
    for (const notasDelBloque of bloques.values()) {
      const alturas = notasDelBloque.map((nota) => Number(nota.pitch));
      const centroDelBloque = (Math.min(...alturas) + Math.max(...alturas)) / 2;
      const destino = Number.isFinite(llegada) ? llegada : (suelo + techo) / 2;
      const origen = Number.isFinite(llegada) ? alturas[0] : centroDelBloque;
      const traslados = [-36, -24, -12, 0, 12, 24, 36]
        .filter((traslado) => Math.min(...alturas) + traslado >= suelo && Math.max(...alturas) + traslado <= techo)
        .sort((a, b) => Math.abs(origen + a - destino) - Math.abs(origen + b - destino));
      if (traslados.length && traslados[0] !== 0) {
        for (const nota of notasDelBloque) nota.pitch = Number(nota.pitch) + traslados[0];
        movidos += 1;
      }
      llegada = Number(notasDelBloque[notasDelBloque.length - 1].pitch);
    }
    const ligadas = ligarLasTerceras(midiClip);
    if (movidos || ligadas) window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    return movidos + ligadas > 0;
  }

  // …Y LIGA LAS TERCERAS. Con la octava quieta la medida seguía igual (42 %): lo que quedaba eran terceras dentro del
  // compás («Fa La La Re», el tema posado en el acorde), 58 de 163 intervalos. Una voz que canta «ah» no ataca cada nota
  // del acorde: pasa por el grado de en medio. Donde dos notas seguidas están a una tercera y la escala pone UNA nota
  // entre ellas, la primera cede su última corchea a esa nota de paso, más suave. Los apoyos del tema no se mueven.
  const PASOS_DE_LA_NOTA_DE_PASO = 2;

  function ligarLasTerceras(midiClip) {
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || intervalos.length < 5) return 0;
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
    const clasesDeLaEscala = new Set(intervalos.map((intervalo) => clase(tonica + Number(intervalo))));
    const ordenadas = midiClip.notes.filter((nota) => nota && Number.isFinite(Number(nota.pitch))).sort((a, b) => Number(a.startStep) - Number(b.startStep));
    let ligadas = 0;
    for (let indice = 0; indice + 1 < ordenadas.length; indice += 1) {
      const nota = ordenadas[indice];
      const siguiente = ordenadas[indice + 1];
      const [altura, alturaSiguiente] = [Math.round(Number(nota.pitch)), Math.round(Number(siguiente.pitch))];
      const distancia = Math.abs(alturaSiguiente - altura);
      const hueco = Math.round(Number(siguiente.startStep)) - Math.round(Number(nota.startStep));
      if (distancia < 3 || distancia > 4 || hueco < 2 * PASOS_DE_LA_NOTA_DE_PASO) continue;
      const deEnMedio = [];
      for (let candidata = Math.min(altura, alturaSiguiente) + 1; candidata < Math.max(altura, alturaSiguiente); candidata += 1) if (clasesDeLaEscala.has(clase(candidata))) deEnMedio.push(candidata);
      if (deEnMedio.length !== 1) continue;
      const inicioDelPaso = Math.round(Number(siguiente.startStep)) - PASOS_DE_LA_NOTA_DE_PASO;
      nota.durationSteps = Math.max(1, Math.min(Number(nota.durationSteps) || 1, inicioDelPaso - Math.round(Number(nota.startStep))));
      midiClip.notes.push({ ...nota, id: `${nota.id || 'nota'}_paso`, pitch: deEnMedio[0], startStep: inicioDelPaso, durationSteps: PASOS_DE_LA_NOTA_DE_PASO, velocity: Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.85)) });
      ligadas += 1;
    }
    return ligadas;
  }

  // LAS OCTAVAS DE LA FRASE SE ELIGEN JUNTAS (2026-12-26, espiado en reggaeton-old y tabla-step). Plegar nota a nota partía
  // la frase: el gancho «Re Fa Sol Si♭ Si♭ La» subía una octava, las tres de arriba no cabían en la trompeta y volvían solas
  // («Re5 Fa5 Sol4 Si♭4»); en el erhu, dos notas subían a buscar el clip anterior y las dos siguientes no cabían arriba.
  // De todas las octavas que caben en la ventana se toma el camino más corto de principio a fin; a igual camino, la nota
  // se queda donde estaba. La llegada desde la frase anterior pesa la mitad: entre frases se salta, dentro no.
  const PESO_DE_LA_LLEGADA = 0.5;
  const PESO_DE_MOVER_LA_NOTA = 0.01;
  const COSTE_DE_CAMBIAR_DE_OCTAVA = 6;   // a mitad de frase: sin él, el gancho de dos compases sonaba uno abajo y otro arriba

  function octavasDeLaFraseEntera(alturas, suelo, techo, llegada) {
    let caminos = null;
    for (const altura of alturas) {
      const candidatas = [-36, -24, -12, 0, 12, 24, 36].map((octava) => altura + octava).filter((nota) => nota >= suelo && nota <= techo);
      if (!candidatas.length) candidatas.push(altura);
      const anteriores = caminos;
      caminos = candidatas.map((nota) => {
        const porMoverse = PESO_DE_MOVER_LA_NOTA * Math.abs(nota - altura);
        if (!anteriores) return { linea: [nota], traslado: nota - altura, coste: porMoverse + (Number.isFinite(llegada) ? PESO_DE_LA_LLEGADA * Math.abs(nota - llegada) : 0) };
        const costeDesde = (camino) => camino.coste + Math.abs(nota - camino.linea[camino.linea.length - 1])
          + (camino.traslado === nota - altura ? 0 : COSTE_DE_CAMBIAR_DE_OCTAVA);
        const mejor = anteriores.reduce((a, b) => (costeDesde(b) < costeDesde(a) ? b : a));
        return { linea: mejor.linea.concat(nota), traslado: nota - altura, coste: costeDesde(mejor) + porMoverse };
      });
    }
    return caminos ? caminos.reduce((a, b) => (b.coste < a.coste ? b : a)).linea : [];
  }

  // Para el pliegue del banco (refresh-managed-clip-midi, plegarLineaEnteraSiEsMonofonica): solo si alguna nota se sale.
  function recogerLaFraseEnElBanco(notas, suelo, techo) {
    const enOrden = notas.filter((nota) => Number.isFinite(nota.pitch)).sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const escritas = enOrden.map((nota) => nota.pitch);
    if (escritas.every((altura) => altura >= suelo && altura <= techo)) return;
    octavasDeLaFraseEntera(escritas, suelo, techo).forEach((altura, indice) => {
      if (altura !== escritas[indice]) window.moverNotaConSuDeslizamiento(enOrden[indice], altura - escritas[indice]);   // el slide viaja con la nota
    });
  }

  // LA NOTA SUELTA VUELVE A LA LÍNEA (2026-12-04, juez: asiandub, lead SALTARINA en 3 de 8 canciones). El atril del
  // lead de asiandub tiene octava y media y cada escritor pliega nota a nota: el erhu de tabla-step cantaba «Fa5 Sol4»
  // (una séptima donde hay un grado) y la flauta de meditación «La♯4 Re4 La♯4 Re4» (107 sextas de 304 intervalos: la
  // tercera La♯-Re, con una de las dos plegada). Al final, la nota que queda a más de un tritono de la anterior y que una
  // octava más cerca cabe en la ventana, va a esa octava. La octava justa se respeta: esa es un gesto, no un pliegue.
  const GENEROS_DE_NOTA_SUELTA = /^asiandub$/;

  function acercarLaNotaSuelta(clip, midiClip, ventana) {
    const [suelo, techo] = ventana;
    const ordenadas = midiClip.notes.filter((nota) => nota && Number.isFinite(Number(nota.pitch))).sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const llegada = window.PeriodoDelSolista?.alturaConQueLlegaLaPista?.(clip.trackId, clip.startBar);
    const escritas = ordenadas.map((nota) => Math.round(Number(nota.pitch)));
    // Solo se toca si hay alguna suelta: a más de un tritono de la de antes, y que no sea la octava justa.
    const haySuelta = escritas.some((altura, indice) => {
      const distancia = Math.abs(altura - (indice ? escritas[indice - 1] : (Number.isFinite(llegada) ? llegada : altura)));
      return distancia > 6 && distancia !== 12;
    });
    let acercadas = 0;
    if (haySuelta) octavasDeLaFraseEntera(escritas, suelo, techo, llegada).forEach((altura, indice) => {
      if (altura === escritas[indice]) return;
      ordenadas[indice].pitch = altura;
      acercadas += 1;
    });
    if (acercadas) window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    return acercadas > 0;
  }

  // El lead de clásica y orquestal contra su atril; para los demás no hace nada. Lo usa también la modulación.
  function aplicarAlAtril(clip) {
    if (window.FRASE_BAJO_EL_TECHO === false || !clip) return false;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const atril = atrilFirme(genero, String(clip.trackId || '').toLowerCase());
    const midiClip = atril && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    return midiClip && Array.isArray(midiClip.notes) && midiClip.notes.length ? ponerBajoElAtril(midiClip, atril) : false;
  }

  // EL LIGADO, DONDE LA CARA LO PIDE (2026-12-04, oído ✓ en la voz de cinematic: «todo bien»). El tema que se mece en una
  // tercera (la flauta de meditación en asiandub, «La♯ Re La♯ Re»; el arpa de cantiga en medieval, 80 terceras de 251
  // intervalos) pasa por el grado de en medio. Campo de receta `ligaLasTerceras: true`: el alcance lo dice la cara.
  function aplicar(clip) {
    if (window.FRASE_BAJO_EL_TECHO === false || !clip) return false;
    let colocada = colocarEnSuRegistro(clip);
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    if (receta && receta.respondeEnElGrave === true) colocada = responderEnElGrave(clip) || colocada;
    if (!receta || receta.ligaLasTerceras !== true || String(clip.trackId || '').toLowerCase() !== 'lead') return colocada;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return colocada;
    const ligadas = ligarLasTerceras(midiClip);
    if (ligadas) window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    return colocada || ligadas > 0;
  }

  // PREGUNTA ARRIBA, RESPUESTA ABAJO (2026-12-27, juez en tres canciones: asiandub bazar; su carta pide una novena de ámbito y
  // el tema daba vueltas en una quinta). Es lo propio del clarinete turco y balcánico: dos compases en el registro claro y dos
  // en el grave, el chalumeau. Se mueve la frase ENTERA de octava, así el dibujo no cambia. Solo en el cuerpo de la canción.
  const COMPASES_DE_LA_PREGUNTA = 2;
  const CENTRO_DE_LA_PREGUNTA = 72;
  const CENTRO_DE_LA_RESPUESTA = 60;
  const REGISTRO_DEL_CLARINETE = [52, 80];

  function responderEnElGrave(clip) {
    const midiClip = String(clip.trackId || '').toLowerCase() === 'lead' && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    const mediasFrases = new Map();
    for (const nota of midiClip.notes) {
      if (!Number.isFinite(Number(nota.pitch))) continue;
      const compas = Math.round(Number(clip.startBar) || 0) + Math.floor(Number(nota.startStep) / window.STEPS);
      if (!/^(groove|build|peak|drop)$/.test(String(window.getAutoComposerPhaseAtBar?.(compas)?.key || ''))) continue;
      const mediaFrase = Math.floor(compas / COMPASES_DE_LA_PREGUNTA);
      mediasFrases.set(mediaFrase, (mediasFrases.get(mediaFrase) || []).concat(nota));
    }
    let movidas = 0;
    for (const [mediaFrase, notas] of mediasFrases) {
      const alturas = notas.map((nota) => Number(nota.pitch)).sort((a, b) => a - b);
      const centro = mediaFrase % 2 ? CENTRO_DE_LA_RESPUESTA : CENTRO_DE_LA_PREGUNTA;
      const traslado = 12 * Math.round((centro - alturas[Math.floor(alturas.length / 2)]) / 12);
      if (!traslado || alturas[0] + traslado < REGISTRO_DEL_CLARINETE[0] || alturas[alturas.length - 1] + traslado > REGISTRO_DEL_CLARINETE[1]) continue;
      for (const nota of notas) window.moverNotaConSuDeslizamiento(nota, traslado);
      movidas += 1;
    }
    if (movidas) window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    return movidas > 0;
  }

  function colocarEnSuRegistro(clip) {
    const pista = String(clip.trackId || '').toLowerCase();
    if (!SOLISTAS.test(pista)) return false;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const atril = atrilFirme(genero, pista);
    if (!atril && pista === 'lead' && GENEROS_DE_VOZ_EN_SU_OCTAVA.test(genero) && /^voz-/.test(presetDeLaPista(clip.trackId))) {
      const atrilDeLaVoz = (window.REGISTRO_POR_GENERO_Y_ATRIL || {})[genero]?.lead;
      const midiDeLaVoz = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      return Array.isArray(atrilDeLaVoz) && midiDeLaVoz && Array.isArray(midiDeLaVoz.notes) && midiDeLaVoz.notes.length
        ? sentarEnSuOctava(clip, midiDeLaVoz, atrilDeLaVoz) : false;
    }
    if (!atril && pista === 'lead' && GENEROS_DE_NOTA_SUELTA.test(genero)) {
      const ventanaDeLaLinea = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[pista] || (window.REGISTRO_POR_GENERO_Y_ATRIL || {})[genero]?.lead;
      const midiDeLaLinea = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      return Array.isArray(ventanaDeLaLinea) && midiDeLaLinea && Array.isArray(midiDeLaLinea.notes) && midiDeLaLinea.notes.length
        ? acercarLaNotaSuelta(clip, midiDeLaLinea, ventanaDeLaLinea) : false;
    }
    if (atril) {
      const midiDelAtril = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      if (midiDelAtril && Array.isArray(midiDelAtril.notes) && midiDelAtril.notes.length) continuarLaOctava(clip, midiDelAtril, atril);
      return aplicarAlAtril(clip);
    }
    const familia = typeof window.getGenreFamily === 'function' ? String(window.getGenreFamily(genero) || '') : '';
    if (familia !== 'electronic') return false;
    const direccion = window.DireccionSeria;
    if (!direccion || typeof direccion.techoDeLaVoz !== 'function') return false;
    const techo = direccion.techoDeLaVoz(presetDeLaPista(clip.trackId), pista);
    if (!Number.isFinite(techo)) return false;
    const utiles = window.UtilesDeClipMidi || {};
    const banco = typeof utiles.bancoEfectivoDePista === 'function' ? utiles.bancoEfectivoDePista(clip.trackId) : null;
    if (banco && typeof utiles.ventanaRegistroDeBanco === 'function' && utiles.ventanaRegistroDeBanco(banco)) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;

    let cambios = 0;
    for (const frase of frasesDe(midiClip.notes)) {
      if (bajarSiPasa(frase, techo)) { contadores.frasesBajadas += 1; cambios += 1; continue; }
      if (!pasaDelTecho(frase, techo)) continue;
      // NO CABE ENTERA (un riff que abarca más de lo que hay entre Do3 y el techo): se parte por sus SALTOS
      // (≥ 5 st, donde la línea ya tiene una cesura) y baja solo el trozo que pasa. El contorno de cada trozo se
      // conserva; el salto de la cesura cambia de tamaño, pero no aparece uno nuevo a mitad de un paso.
      let trozosBajados = 0;
      for (const trozo of trozosPorSaltos(frase)) if (bajarSiPasa(trozo, techo)) trozosBajados += 1;
      if (trozosBajados) { contadores.trozosBajados += trozosBajados; cambios += 1; } else contadores.frasesQueNoCaben += 1;
    }
    if (!cambios) return false;
    contadores.clips += 1;
    return true;
  }

  window.FraseBajoElTecho = {
    aplicar,
    aplicarAlAtril,
    techoFirmeDelAtril,
    recogerLaFraseEnElBanco,
    stats: () => Object.assign({ activo: window.FRASE_BAJO_EL_TECHO !== false }, contadores),
  };
})();
