/**
 * AUTO-MIGRATED: buildRealSamplerLiteFileList (Fase 3)
 */
(function() {
  'use strict';

  function buildRealSamplerLiteFileList(files, maxCount = 18) {
    const list = Array.isArray(files) ? files.filter(Boolean) : [];
    if (list.length <= maxCount) return list;
    // Soportar entradas STRING (url) y OBJETO ({file, midi, velLow, velHigh}).
    const urlOf = (entry) => (entry && typeof entry === "object")
      ? String(entry.file || entry.url || "")
      : String(entry || "");
    const baseFiles = list.filter((entry) => !isReleaseSampleFilename(urlOf(entry).split("/").pop() || ""));
    // LAS SEGUNDAS TOMAS SE VAN ANTES QUE LAS NOTAS (2026-10-24, Emily con rr2 en mf/f: 90 archivos frente a un cupo
    // móvil de 54). Una toma repetida de la misma nota y capa es un lujo (el doble de la rítmica, la nota repetida):
    // contarla como una capa más hacía que el reparto de abajo tirase dinámicas o notas para hacerle sitio.
    const sinTomasRepetidas = baseFiles.filter((entry) => !/_rr[2-9]\d*\.[a-z0-9]+$/i.test(urlOf(entry)));
    const source = sinTomasRepetidas.length ? sinTomasRepetidas : (baseFiles.length ? baseFiles : list);
    if (source.length <= maxCount) return source;

    // CAPAS DE VELOCIDAD: si el banco tiene varias dinámicas por nota (varios ficheros con
    // el MISMO midi y velLow/velHigh distinto), reducir por NOTA conservando TODAS las capas
    // de cada nota que se mantiene. Reducir fichero a fichero (como antes) se cargaba unas
    // capas sí y otras no → notas suaves o fuertes que caían a synth/zona equivocada.
    const midiOf = (entry) => {
      if (entry && typeof entry === "object" && Number.isFinite(Number(entry.midi))) return Number(entry.midi);
      const name = urlOf(entry).split("/").pop() || "";
      const notes = extractMidiNotesFromFilename(name);
      const m = notes.length ? notes[0] : parseMidiFromSampleFilename(name);
      return Number.isFinite(m) ? m : -1;
    };
    const byMidi = new Map();
    for (const entry of source) {
      const m = midiOf(entry);
      if (!byMidi.has(m)) byMidi.set(m, []);
      byMidi.get(m).push(entry);
    }
    const layersPerNote = Math.max(1, Math.round(source.length / byMidi.size));
    if (byMidi.size > 1 && layersPerNote >= 2) {
      // Hay capas reales: distribuir NOTAS (no ficheros) por el rango MIDI y quedarnos con
      // todas las capas de cada nota elegida, hasta llenar maxCount ficheros.
      const noteMidis = [...byMidi.keys()].filter((m) => m >= 0).sort((a, b) => a - b);
      if (noteMidis.length >= 2) {
        const maxNotes = Math.max(2, Math.floor(maxCount / layersPerNote));
        if (noteMidis.length <= maxNotes) return source;
        // COBERTURA ANTES QUE DINÁMICA (2026-07-28, "no carga bien las guitarras"):
        // conservar TODAS las capas obliga a tirar NOTAS, y eso deja huecos en el mástil que
        // se sirven estirados. Medido en guitar-spanish (9 zonas × 5 capas, 32 semitonos):
        // en móvil quedaban 4 zonas de 9 → una muestra cada ~10 semitonos, media octava de
        // estiramiento en buena parte del rango. Perder matiz dinámico se nota MUCHÍSIMO
        // menos que una nota transportada medio tono, así que primero se recortan capas por
        // nota y solo si ni con UNA capa caben todas se empieza a tirar notas (camino de
        // abajo). Es seguro: pick-nearest-sample-zone busca en cascada —con velocity, sin
        // velocity y por distancia al root— así que una capa ausente NO deja la nota muda,
        // solo la sirve con otra dinámica.
        // El presupuesto se reparte NOTAS PRIMERO: tantas notas como quepan a una capa
        // cada una y, con lo que sobre, se añaden capas a esas mismas notas. Repartirlo
        // al revés (todas las capas, las notas que quepan) es lo que dejaba al piano en
        // 8 notas de 30 con huecos de 15 semitonos en móvil.
        const notasQueCaben = Math.min(noteMidis.length, maxCount);
        const capasQueCaben = Math.max(1, Math.floor(maxCount / notasQueCaben));
        const velocidadBajaDe = (entrada) => ((entrada && typeof entrada === "object"
            && Number.isFinite(Number(entrada.velLow))) ? Number(entrada.velLow) : 0);
          // LA MISMA DINÁMICA EN TODAS LAS NOTAS. Se elige por VELOCIDAD DE REFERENCIA, no
          // por posición en el array: los bancos no traen el mismo número de capas en todas
          // las notas, así que "la del medio" caía en dinámicas DISTINTAS según la nota.
          // Medido en bass-electric (el bajo de casi todos los géneros de banda): unas notas
          // se quedaban con la capa velLow=26, otras con 52 y otras con 78. Con velocity 100
          // sólo las de capa alta la cubren, y para las demás el selector salta a la NOTA
          // VECINA que sí la cubre — otro pitch, estirado. Eso es "los géneros de banda
          // desafinan" (regresión r338, reportada de oído). Con una referencia común el mapa
          // queda coherente: todas las notas conservan la misma dinámica.
          const VELOCIDADES_DE_REFERENCIA = [64, 32, 96, 16, 112];   // mf primero, luego se abre
          const capaQueCubre = (porDinamica, velocidadBuscada) => {
            for (const capa of porDinamica) {
              const bajo = velocidadBajaDe(capa);
              const alto = (capa && Number.isFinite(Number(capa.velHigh))) ? Number(capa.velHigh) : 127;
              if (velocidadBuscada >= bajo && velocidadBuscada <= alto) return capa;
            }
            // Sin capa que la cubra (banco con huecos de dinámica): la de velLow más cercano.
            let masCercana = porDinamica[0];
            let mejorDistancia = Infinity;
            for (const capa of porDinamica) {
              const distancia = Math.abs(velocidadBajaDe(capa) - velocidadBuscada);
              if (distancia < mejorDistancia) { mejorDistancia = distancia; masCercana = capa; }
            }
            return masCercana;
          };
          // …y además se ENSANCHA el rango de velocidad de lo que se conserva para cubrir
          // 0-127 sin huecos. Elegir "la misma dinámica" no basta: los bancos no traen el
          // mismo esquema de capas en todas las notas (en piano-acoustic unas empiezan en
          // velLow 43 y otras en 86), así que a veces esa dinámica común NO EXISTE. Si una
          // nota deja sin cubrir la velocity pedida, el selector se va a la nota vecina que
          // sí la cubre y la sirve estirada. Ensanchando, cada nota responde SIEMPRE a
          // cualquier velocity con su propia muestra. El timbre pasa a ser el de la capa
          // conservada en todo el rango dinámico —que es justo el precio asumido al elegir
          // cobertura sobre dinámica— y el volumen lo sigue gobernando el desacople
          // timbre/loudness de la cadena de disparo.
          const conRangoDeVelocidad = (entrada, velLow, velHigh) => (
            (entrada && typeof entrada === "object") ? { ...entrada, velLow, velHigh } : entrada);
          const elegirCapas = (capasDeLaNota, cuantasCaben) => {
            const porDinamica = capasDeLaNota.slice().sort((a, b) => velocidadBajaDe(a) - velocidadBajaDe(b));
            const elegidas = [];
            if (porDinamica.length <= cuantasCaben) {
              elegidas.push(...porDinamica);
            } else {
              for (let i = 0; i < cuantasCaben && i < VELOCIDADES_DE_REFERENCIA.length; i += 1) {
                const capa = capaQueCubre(porDinamica, VELOCIDADES_DE_REFERENCIA[i]);
                if (capa && !elegidas.includes(capa)) elegidas.push(capa);
              }
            }
            if (!elegidas.length) return porDinamica;
            elegidas.sort((a, b) => velocidadBajaDe(a) - velocidadBajaDe(b));
            // Repartir 0-127 en tramos contiguos entre las capas conservadas.
            const anchoTramo = 128 / elegidas.length;
            return elegidas.map((capa, indice) => conRangoDeVelocidad(
              capa,
              Math.round(indice * anchoTramo),
              indice === elegidas.length - 1 ? 127 : Math.round((indice + 1) * anchoTramo) - 1,
            ));
          };
          // Si no caben todas las notas, quedarse con las que cubran el rango de forma
          // uniforme (mismo reparto por MIDI que el camino de abajo, pero conservando
          // notas en vez de capas).
          let notasElegidas = noteMidis;
          if (notasQueCaben < noteMidis.length) {
            const notaGrave = noteMidis[0];
            const notaAguda = noteMidis[noteMidis.length - 1];
            const saltoEntreNotas = (notaAguda - notaGrave) / Math.max(1, notasQueCaben - 1);
            const conservadas = new Set();
            for (let i = 0; i < notasQueCaben; i += 1) {
              const objetivo = notaGrave + i * saltoEntreNotas;
              let masCercana = null;
              let mejorDistancia = Infinity;
              for (const nota of noteMidis) {
                const distancia = Math.abs(nota - objetivo);
                if (distancia < mejorDistancia && !conservadas.has(nota)) {
                  mejorDistancia = distancia; masCercana = nota;
                }
              }
              if (masCercana !== null) conservadas.add(masCercana);
            }
            notasElegidas = noteMidis.filter((nota) => conservadas.has(nota));
          }
          const conCoberturaDelRango = [];
          for (const notaMidi of notasElegidas) {
            conCoberturaDelRango.push(...elegirCapas(byMidi.get(notaMidi), capasQueCaben));
          }
          return conCoberturaDelRango;
      }
    }

    // FIX BUG 4: Distribución inteligente por nota MIDI en lugar de stride uniforme
    // Stride uniforme dejaba huecos de 4-5 semitonos causando pitch artifacts
    // El `midi` DECLARADO en el manifest manda sobre el parseado del nombre (midiOf ya
    // aplica ese orden). Antes esta rama sólo miraba el nombre: en los manifests cuyo
    // fichero no es parseable —los que traen el midi en el JSON, que son la mayoría de
    // los generados— TODAS las entradas salían con midi -1, y con menos de 3 válidas se
    // caía al stride uniforme, que reparte por índice y no por altura. Medido: rhodes
    // conservaba 8 de sus 15 zonas dejando huecos de 11 semitonos donde el disco tenía 6.
    const withMidi = source.map((entry) => {
      const midi = midiOf(entry);
      return { url: entry, midi: Number.isFinite(midi) && midi >= 0 ? midi : -1 };
    });
  
    // Separar samples con MIDI válido de los que no tienen
    const validMidi = withMidi.filter((s) => s.midi >= 0).sort((a, b) => a.midi - b.midi);
    const invalidMidi = withMidi.filter((s) => s.midi < 0);
  
    if (validMidi.length <= 2) {
      // Fallback al stride uniforme si no hay suficiente info MIDI
      const step = Math.max(1, Math.ceil(source.length / maxCount));
      const picked = [];
      for (let i = 0; i < source.length; i += step) {
        picked.push(source[i]);
        if (picked.length >= maxCount) break;
      }
      return picked;
    }
  
    // Distribuir uniformemente por rango MIDI, no por índice
    const midiMin = validMidi[0].midi;
    const midiMax = validMidi[validMidi.length - 1].midi;
    const midiRange = Math.max(1, midiMax - midiMin);
    const targetMidiStep = midiRange / (maxCount - 1);
  
    const picked = [];
    const usedIndices = new Set();
  
    // Siempre incluir extremos
    picked.push(validMidi[0].url);
    usedIndices.add(0);
    picked.push(validMidi[validMidi.length - 1].url);
    usedIndices.add(validMidi.length - 1);
  
    // Llenar el resto distribuyendo por MIDI
    for (let i = 1; i < maxCount - 1 && picked.length < maxCount; i += 1) {
      const targetMidi = midiMin + i * targetMidiStep;
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let j = 0; j < validMidi.length; j += 1) {
        if (usedIndices.has(j)) continue;
        const dist = Math.abs(validMidi[j].midi - targetMidi);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = j;
        }
      }
      if (bestIdx >= 0) {
        picked.push(validMidi[bestIdx].url);
        usedIndices.add(bestIdx);
      }
    }
  
    return picked;
  }

  // GARANTÍA FINAL DE COBERTURA DE VELOCIDAD, para TODOS los caminos del reductor.
  //
  // Una nota que tras el recorte no responde a alguna velocity no se queda muda: el
  // selector busca en cascada y acaba sirviéndola desde la NOTA VECINA que sí la cubre —
  // con otro pitch, estirado. Eso se oye como desafinación, y es lo que el usuario
  // reportó en los géneros de banda. La rama multicapa ya reparte 0-127 entre las capas
  // que conserva; esto cubre las otras (el reparto por altura, el stride de emergencia),
  // por donde pasan bancos como el violín.
  //
  // Sólo actúa si HUBO recorte: sin recorte las capas están completas y sus rangos
  // originales son los que el banco quiso.
  function garantizarCoberturaDeVelocidad(lista) {
    const velLowDe = (e) => ((e && typeof e === "object" && Number.isFinite(Number(e.velLow))) ? Number(e.velLow) : 0);
    const porNota = new Map();
    for (const entrada of lista) {
      if (!entrada || typeof entrada !== "object" || !Number.isFinite(Number(entrada.midi))) return lista;
      const clave = Number(entrada.midi);
      if (!porNota.has(clave)) porNota.set(clave, []);
      porNota.get(clave).push(entrada);
    }
    const salida = [];
    for (const capas of porNota.values()) {
      const ordenadas = capas.slice().sort((a, b) => velLowDe(a) - velLowDe(b));
      const ancho = 128 / ordenadas.length;
      ordenadas.forEach((capa, indice) => {
        salida.push({
          ...capa,
          velLow: Math.round(indice * ancho),
          velHigh: indice === ordenadas.length - 1 ? 127 : Math.round((indice + 1) * ancho) - 1,
        });
      });
    }
    return salida;
  }

  window.buildRealSamplerLiteFileList = function buildRealSamplerLiteFileListConCobertura(files, maxCount = 18) {
    const entradas = Array.isArray(files) ? files.filter(Boolean) : [];
    const resultado = buildRealSamplerLiteFileList(files, maxCount);
    if (!Array.isArray(resultado) || resultado.length >= entradas.length) return resultado;
    return garantizarCoberturaDeVelocidad(resultado);
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] buildRealSamplerLiteFileList cargado');
})();
