/**
 * SECCIÓN DE CUERDA ORQUESTAL — el colchón de clásica/orquestal/cinematic/newage con generador propio
 * ============================================================================================
 * PLAN-DIEZ F6.4. Hasta ahora el `strings`/`pad` de estos géneros lo escribía el colchón genérico
 * de trance (`generarPadTrance`, electronica-que-sostiene.js): UNA tríada sostenida por compás con
 * voice-leading, y para `strings` una octava+quinta abierta SIN tercera. Suena a sinte sosteniendo
 * un acorde, no a una sección de cuerda.
 *
 * Una sección NO toca un bloque que cambia a la vez: REPARTE. Como aquí la sección entera vive en una
 * sola pista (`strings`), el reparto es por DIVISI dentro del clip — varias voces en bandas de registro
 * distintas, cada una con su papel:
 *   · la voz AGUDA (violines I) lleva lo alto del acorde, conducida con el mínimo movimiento;
 *   · las voces INTERIORES (violines II / violas) se quedan en las NOTAS COMUNES y se mueven por grado
 *     (el corazón de una conducción de voces buena: casi no se mueven);
 *   · la voz GRAVE (chelos) dobla la raíz del acorde —la línea del bajo— en el registro grave de la
 *     cuerda, prefiriendo el movimiento CONTRARIO a la aguda (las dos puntas no van en paralelo).
 * En el CLÍMAX la sección abre en divisi (una voz más, la aguda doblada a la octava). En las secciones
 * de reposo toca con menos voces y más floja. Y RESPIRA por frase: las notas comunes se LIGAN entre
 * compases (una arcada larga, no un reataque por compás) y al final de cada frase de cuatro la sección
 * suelta un punto antes de respirar.
 *
 * La regla de oro de la conducción —que es lo que distingue una sección de un teclado— es prohibir las
 * QUINTAS y OCTAVAS PARALELAS: dos voces que ya están a 5ª/8ª justa no pueden ir a otra 5ª/8ª por
 * movimiento directo. El asignador de voces de aquí las rechaza explícitamente.
 *
 * El `pad` (que solo tiene cinematic, y newage/ambient por tabla) hace de CIMIENTO: dos o tres voces
 * sostenidas en el grave-medio, complementarias a la cuerda de arriba (no dobladas: esa fue la lección
 * del auditor con los pads clonados). Las suspensiones 4-3 de cadencia NO se escriben aquí: la pasada
 * `suspension-que-resuelve` ya las añade a `strings`/`pad` en el acabado.
 *
 * AZAR: solo `window.Semillas`/semilla estable del clip (determinismo del enlace ?n=); nada de Math.random.
 * Sin knob (decisión 10-25: nada de A/B): para comparar, git checkout del enganche en refresh-managed-clip-midi.js.
 */
(function() {
  'use strict';

  const GENEROS = /^(classical|orchestral|cinematic|newage)$/;
  const PISTAS = /^(strings|pad)$/;
  const SECCIONES_DE_CLIMAX = /(peak|final|clim|chorus|drop|tutti)/i;
  const SECCIONES_DE_REPOSO = /(intro|break|outro|bridge|verse|puente)/i;

  const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;

  // Bandas de registro por defecto si la tabla no trae la del género/pista (MIDI).
  const BANDA_POR_DEFECTO = { strings: [50, 79], pad: [45, 69] };

  function bandaDeRegistro(genero, trackLower) {
    const tabla = window.UtilesDeClipMidi && window.UtilesDeClipMidi.REGISTRO_POR_GENERO_Y_ATRIL;
    const rango = tabla && tabla[genero] && tabla[genero][trackLower];
    if (Array.isArray(rango) && rango.length === 2 && Number.isFinite(rango[0]) && Number.isFinite(rango[1])) {
      // La tabla por género/pista ya está pensada para que la cuerda NO le pise el registro al solista
      // (classical: strings [50,67] bajo lead [64,84]). Me fío de ella y solo doy un pelín de holgura a las
      // puntas: el chelo un poco más grave (el suelo de ORQUESTA_SUELO_CUERDAS lo recoge luego) y el violín
      // dos semitonos arriba para que el divisi respire, sin meterse en la voz.
      return [rango[0] - (trackLower === 'strings' ? 3 : 0), rango[1] + 2];
    }
    return BANDA_POR_DEFECTO[trackLower] || BANDA_POR_DEFECTO.strings;
  }

  // LA BANDA CABE EN EL BANCO (2026-11-09, lector registro-del-banco: classical, orchestral y newage). La banda
  // piensa en una sección entera —chelos hasta La2— pero la pista `strings` suena con UN banco, y en estas caras es
  // de violín (violin, violin-sord, violin-trem: muestras desde Sol3). Las 42-61 notas por canción que quedaban por
  // debajo las subía de octava la reproducción, una a una: la voz grave saltaba por encima de las interiores y el
  // divisi conducido se deshacía en 42-57 compases. El suelo de la banda es ahora el del banco, y el reparto de voces
  // se hace sabiendo dónde va a sonar. El techo no se toca (encima canta el solista) salvo para dejar una octava.
  function bandaQueCabeEnElBanco(banda, pista) {
    const banco = String((window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.bancoEfectivoDePista === 'function'
      && window.UtilesDeClipMidi.bancoEfectivoDePista(pista)) || '').toLowerCase();
    const perfil = (window.REAL_BANK_PLAYBACK_PROFILE || {})[banco];
    if (!perfil || !Number.isFinite(Number(perfil.midiMin)) || !Number.isFinite(Number(perfil.midiMax))) return banda;   // un sinte no tiene bordes
    const suelo = Math.max(banda[0], Number(perfil.midiMin));
    const techo = Math.min(Math.max(banda[1], suelo + 12), Number(perfil.midiMax));
    return techo - suelo >= 7 ? [suelo, techo] : banda;
  }

  // Las clases de altura (pc) del acorde de este compás, en orden grave→agudo de utilidad: raíz, 3ª, 5ª.
  function clasesDelAcorde(rootMidi, esMenor) {
    const acorde = (window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function')
      ? window.UtilesDeClipMidi.acordeDiatonicoDesde(rootMidi, esMenor ? 3 : 4, 10)
      : { tercera: esMenor ? 3 : 4, quinta: 7 };
    const tercera = Number.isFinite(Number(acorde.tercera)) ? Number(acorde.tercera) : (esMenor ? 3 : 4);
    const quinta = Number.isFinite(Number(acorde.quinta)) ? Number(acorde.quinta) : 7;
    return {
      raiz: clase(rootMidi),
      tercera: clase(rootMidi + tercera),
      quinta: clase(rootMidi + quinta),
    };
  }

  // La altura de la clase `pc` MÁS CERCANA a `destino`, siempre dentro de [min, max] y SIEMPRE de esa
  // clase (nunca cae a otra nota: ese atajo perdía la 3ª del acorde en silencio). Si la franja es más
  // estrecha que una 8ª y no cabe la clase, devuelve la octava de esa clase más cercana al rango.
  function alturaDeClaseCerca(pc, destino, min, max) {
    let mejor = null; let mejorDist = Infinity;
    const base = Math.floor(min / 12) - 2; const tope = Math.ceil(max / 12) + 2;
    for (let oct = base; oct <= tope; oct += 1) {
      const cand = oct * 12 + ((pc % 12) + 12) % 12;
      if (cand < min || cand > max) continue;
      const dist = Math.abs(cand - destino);
      if (dist < mejorDist) { mejor = cand; mejorDist = dist; }
    }
    if (mejor != null) return mejor;
    // No cabe en [min,max]: la octava de la clase más pegada al rango (sin cambiar de clase).
    let cand = Math.round(destino);
    let diff = (((pc - (((cand % 12) + 12) % 12)) % 12) + 12) % 12;
    if (diff > 6) diff -= 12;
    cand += diff;
    while (cand < min) cand += 12;
    while (cand > max) cand -= 12;
    return cand;
  }

  // ¿El par de voces (grave, aguda) va de una 5ª/8ª JUSTA a otra 5ª/8ª justa por movimiento directo?
  // Esa es la quinta/octava paralela que no se escribe en una sección.
  function hayParalelaProhibida(prevGrave, prevAguda, nuevaGrave, nuevaAguda) {
    const intervaloPrev = prevAguda - prevGrave;
    const intervaloNuevo = nuevaAguda - nuevaGrave;
    const claseJustaPrev = ((intervaloPrev % 12) + 12) % 12;
    const claseJustaNueva = ((intervaloNuevo % 12) + 12) % 12;
    const esJusta = (c, intervalo) => (c === 7 || (c === 0 && intervalo !== 0)); // 5ª justa, u 8ª/unísono real
    if (!esJusta(claseJustaPrev, intervaloPrev) || !esJusta(claseJustaNueva, intervaloNuevo)) return false;
    if (claseJustaPrev !== claseJustaNueva) return false;            // 5ª→8ª no es paralela
    const mueveGrave = nuevaGrave - prevGrave;
    const mueveAguda = nuevaAguda - prevAguda;
    if (mueveGrave === 0 && mueveAguda === 0) return false;          // ninguna se mueve: nota común, no paralela
    // Movimiento DIRECTO (las dos en la misma dirección) hacia el intervalo justo = paralela/directa prohibida.
    return Math.sign(mueveGrave) === Math.sign(mueveAguda);
  }

  // PLANTILLAS de voicing por número de voces (clase de altura por voz, grave→agudo). La voz grave es
  // SIEMPRE la raíz (los chelos doblan la línea del bajo); las plantillas de 3+ voces cubren la tríada
  // entera (raíz/3ª/5ª); en el clímax la voz extra DOBLA la 3ª o la 5ª una 8ª arriba (divisi).
  function plantillasDeVoicing(clases, nVoces) {
    const { raiz, tercera, quinta } = clases;
    if (nVoces <= 2) return [[raiz, tercera], [raiz, quinta]];
    if (nVoces === 3) return [[raiz, tercera, quinta], [raiz, quinta, tercera]];
    // 4 voces (clímax): raíz abajo, la tríada entre medias y una voz AGUDA que dobla la raíz una 8ª arriba
    // (sube limpia sin cruzar) o la 3ª (el color). La raíz doblada va primera: es la que siempre cabe arriba.
    return [[raiz, quinta, tercera, raiz], [raiz, tercera, quinta, raiz], [raiz, quinta, tercera, tercera]];
  }

  // Realiza una plantilla en alturas concretas: cada voz, la altura de su clase MÁS CERCANA a donde
  // estaba esa voz (si su nota anterior ya pertenece al acorde, se queda quieta = nota común), en orden
  // ascendente estricto (sin cruces) y dentro de [min, max].
  function realizarPlantilla(plantilla, prevVoces, min, max) {
    const n = plantilla.length;
    const tramo = (max - min) / n;
    const voces = [];
    for (let v = 0; v < n; v += 1) {
      const pc = ((plantilla[v] % 12) + 12) % 12;
      const centroDeVoz = min + tramo * (v + 0.5);               // franja de la voz: chelo abajo, violín arriba
      const prev = (prevVoces && Number.isFinite(prevVoces[v])) ? prevVoces[v] : centroDeVoz;
      // Entre todas las octavas de la clase en la banda, la que menos cuesta: cerca de donde estaba la voz
      // Y cerca de su franja (antideriva), y por encima de la voz de abajo (sin cruce).
      let mejor = null; let mejorCoste = Infinity;
      const primera = min + ((((pc - (((min % 12) + 12) % 12)) % 12) + 12) % 12);
      // El chelo (voz 0) CAMINA a la raíz más cercana —línea del bajo suave, sin saltar de octava— porque
      // el peso del grave ya lo lleva la pista `bass` del género; las demás voces tiran un poco hacia su
      // franja (antideriva), pero conservar la nota común donde estaban pesa más.
      const pesoFranja = v === 0 ? 0.2 : 0.33;
      for (let cand = primera; cand <= max; cand += 12) {
        let c = Math.abs(cand - prev) + pesoFranja * Math.abs(cand - centroDeVoz);
        if (v > 0 && cand <= voces[v - 1]) c += 1000;            // mantener el orden grave→agudo
        if (c < mejorCoste) { mejorCoste = c; mejor = cand; }
      }
      if (mejor == null) mejor = alturaDeClaseCerca(pc, centroDeVoz, min, max);
      // Nunca por DEBAJO de la voz de abajo: si no cabe una octava de su clase por encima (techo de banda),
      // dobla al UNÍSONO con ella (dos atriles en la misma nota = divisi legítimo, no un cruce).
      if (v > 0 && mejor < voces[v - 1]) mejor = voces[v - 1];
      voces.push(mejor);
    }
    return voces;
  }

  // Coste de un voicing frente al anterior: movimiento total + castigo FUERTE a las 5ª/8ª paralelas y a
  // los cruces, bonus por notas comunes y por movimiento contrario entre las dos puntas.
  function costeDeVoicing(voces, prevVoces, min, max, clases) {
    let coste = 0;
    if (voces.some((a) => a < min - 0.5 || a > max + 0.5)) coste += 40;
    // CUBRIR LA TRÍADA manda: si al realizar una plantilla se perdió una nota del acorde (por un tope de
    // banda que forzó un unísono), esa voz vale menos que una que sí la tenga. Castigo fuerte para que el
    // selector prefiera siempre el voicing completo.
    if (clases && voces.length >= 3) {
      const pcs = new Set(voces.map(clase));
      for (const pc of [clases.raiz, clases.tercera, clases.quinta]) if (!pcs.has(pc)) coste += 50;
    }
    // ANTIDERIVA (como conducirVoicing): cada voz tira suave hacia su franja —el chelo abajo, los violines
    // arriba—, para que la conducción por mínimo movimiento no trepe acorde a acorde hasta el techo.
    const tramo = (max - min) / voces.length;
    for (let v = 0; v < voces.length; v += 1) {
      const centroDeVoz = min + tramo * (v + 0.5);
      coste += 0.22 * Math.abs(voces[v] - centroDeVoz);
    }
    if (prevVoces && prevVoces.length === voces.length) {
      let comunes = 0;
      for (let v = 0; v < voces.length; v += 1) {
        coste += Math.abs(voces[v] - prevVoces[v]);
        if (voces[v] === prevVoces[v]) comunes += 1;
        if (v > 0 && hayParalelaProhibida(prevVoces[v - 1], prevVoces[v], voces[v - 1], voces[v])) coste += 100;
      }
      coste -= comunes * 1.5;                                        // premiar quedarse quieto
      const puntaGrave = voces[0] - prevVoces[0];
      const puntaAguda = voces[voces.length - 1] - prevVoces[voces.length - 1];
      if (Math.sign(puntaGrave) !== Math.sign(puntaAguda) && puntaGrave !== 0 && puntaAguda !== 0) coste -= 2;
      // CASTIGO AL BLOQUE: si TODAS las voces se trasladan en la misma dirección más de dos semitonos, es la
      // mano entera saltando (lo que el lector `conduccion` llama salto de bloque). Preferir que alguna voz
      // se quede o vaya en contra = conducción de sección, no apilado que se desliza en masa.
      const direcciones = voces.map((a, v) => Math.sign(a - prevVoces[v]));
      const subenTodas = direcciones.every((s, v) => s > 0 && (voces[v] - prevVoces[v]) > 2);
      const bajanTodas = direcciones.every((s, v) => s < 0 && (prevVoces[v] - voces[v]) > 2);
      if (subenTodas || bajanTodas) coste += 12;
    }
    for (let v = 1; v < voces.length; v += 1) if (voces[v] <= voces[v - 1]) coste += 60; // cruce
    return coste;
  }

  /**
   * Conduce la sección de un compás al siguiente (grave→agudo). Prueba las plantillas que cubren la
   * tríada, realiza cada una conservando notas comunes, y elige la de MENOR coste (movimiento + castigo
   * a paralelas y cruces). Determinista: ante empate gana la primera plantilla.
   */
  function conducirSeccion(clases, prevVoces, nVoces, min, max) {
    let mejor = null; let mejorCoste = Infinity;
    for (const plantilla of plantillasDeVoicing(clases, nVoces)) {
      const voces = realizarPlantilla(plantilla, prevVoces, min, max);
      const coste = costeDeVoicing(voces, prevVoces, min, max, clases);
      if (coste < mejorCoste) { mejorCoste = coste; mejor = voces; }
    }
    return mejor;
  }

  // Voicing inicial (sin compás anterior): reparte la primera plantilla por sus franjas de registro
  // (realizarPlantilla sin `prev` apunta cada voz a su centro y garantiza el orden ascendente).
  function voicingInicial(clases, nVoces, min, max) {
    return realizarPlantilla(plantillasDeVoicing(clases, nVoces)[0], null, min, max);
  }

  // OSTINATO DE CUERDA (2026-11-26, juez de caras: pulso-ostinato, tensión-creciente y batalla piden en su carta
  // «strings 8-16 ataques/compás de 1 paso» y la sección les daba arcadas de 2-3 notas por compás). El motor del cine
  // moderno es un arco que GOLPEA la misma célula compás tras compás —corcheas o semicorcheas—, no un colchón. La cara lo
  // pide con `ostinatoDeCuerda: 'corcheas' | 'semicorcheas'` y, si además lleva `ostinatoEnPedal`, la célula se queda en la
  // tónica mientras los acordes cambian por debajo (la disonancia que crece de la tensión). En el break la sección vuelve
  // a sus arcadas: el ostinato que nunca calla se come el valle de la canción.
  // Célula en grados del acorde (0 raíz, 1 tercera, 2 quinta, 3 octava) y acentos que la hacen galopar.
  const CELULAS_DE_OSTINATO = {
    corcheas: { paso: 2, grados: [0, 0, 2, 0, 3, 0, 2, 1], acentos: [0, 3, 6] },
    semicorcheas: { paso: 1, grados: [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 3, 0, 2, 0], acentos: [0, 3, 6, 10, 12] },
  };

  function ostinatoQuePideLaCara(pista, seccion) {
    if (pista !== 'strings' || /break/i.test(seccion)) return null;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const celula = receta && CELULAS_DE_OSTINATO[receta.ostinatoDeCuerda];
    return celula ? { celula, enPedal: receta.ostinatoEnPedal === true } : null;
  }

  function escribirOstinatoDeCuerda(pedido, contexto) {
    const { compases, compasInicial, raicesPorCompas, raizDelClip, esMenor, min, max, esClimax, esReposo, SPB, mkNota } = contexto;
    const { celula, enPedal } = pedido;
    const tonica = Number((window.state || {}).autoComposerPhraseRoot);
    // La raíz del ostinato vive en el tercio grave de la banda (el arco con cuerpo) y deja una octava encima.
    const sueloDeLaCelula = min;
    const techoDeLaRaiz = Math.max(min, Math.min(max - 12, min + 11));
    const colocar = (claseDeAltura) => {
      let altura = sueloDeLaCelula + ((claseDeAltura - clase(sueloDeLaCelula)) + 12) % 12;
      while (altura > techoDeLaRaiz && altura - 12 >= min) altura -= 12;
      return altura;
    };
    // Dinámica: la tensión crece SECCIÓN A SECCIÓN; aquí el clímax pega y el reposo (intro/outro) entra en piano.
    const velocidadBase = 62 + (esClimax ? 16 : 0) - (esReposo ? 14 : 0);
    const notas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const raizCruda = raicesPorCompas ? Number(raicesPorCompas[Math.min(compas, raicesPorCompas.length - 1)]) : Number(raizDelClip);
      if (!Number.isFinite(raizCruda)) continue;
      const raizDeLaCelula = (enPedal && Number.isFinite(tonica)) ? tonica : raizCruda;
      const acorde = clasesDelAcorde(raizDeLaCelula, esMenor);
      const raiz = colocar(clase(raizDeLaCelula));
      const intervaloDe = [0, ((acorde.tercera - acorde.raiz) + 12) % 12, ((acorde.quinta - acorde.raiz) + 12) % 12, 12];
      celula.grados.forEach((grado, indice) => {
        const altura = Math.min(max, raiz + intervaloDe[grado]);
        const acento = celula.acentos.includes(indice) ? 14 : 0;
        // Cada cuatro compases el último golpe sube a la octava: el ciclo respira sin dejar de ser ciclo.
        const finDeFrase = ((compasInicial + compas + 1) % 4 === 0) && indice === celula.grados.length - 1;
        notas.push(mkNota(finDeFrase ? Math.min(max, raiz + 12) : altura, compas * SPB + indice * celula.paso, 1, velocidadBase + acento));
      });
    }
    return notas;
  }

  // LA SECCIÓN TAMBIÉN ESQUIVA A QUIEN CANTA (2026-12-28, lector roce: newage «meditacion», lead+pad y lead+strings con
  // semitono tenido en uno de cada cinco compases —el Mi de la arcada bajo el Fa que canta la flauta—). Los demás colchones
  // ya lo hacían (PAD_ESQUIVA_MELODIA, 08-09; acordes tenidos, 12-16); esta sección, nacida el 11-03, no miraba la melodía.
  // Mismo remedio: la voz de la arcada que roza entra muy floja, el acorde conserva sus notas y el roce deja de oírse. Con
  // el tiempo delante: solo cuenta lo cantado que suena cuatro pasos o más dentro del compás (la nota de paso es la
  // disonancia cuidada). Devuelve la pregunta y la versión de las melodías vistas, para el sello del mantenimiento.
  const INTENSIDAD_DE_LA_ARCADA_QUE_ESQUIVA = 22;
  const PASOS_DE_UN_ROCE_TENIDO = 4;
  function cantoPorCompas(pistaPropia, SPB) {
    const pasosCantadosPorCompas = new Map();   // compás absoluto → Map(clase → pasos que suena en ese compás)
    let version = 0;
    if (typeof window.getClipsForTrack !== 'function' || typeof window.getMidiClip !== 'function') return null;
    const vocesCantantes = ((window.UtilesDeClipMidi || {}).VOCES_CANTANTES || ['lead']).filter((voz) => voz !== pistaPropia);
    for (const voz of vocesCantantes) {
      for (const clipQueCanta of (window.getClipsForTrack(voz) || [])) {
        const midiQueCanta = clipQueCanta && clipQueCanta.midiClipId ? window.getMidiClip(clipQueCanta.midiClipId) : null;
        if (!midiQueCanta || !Array.isArray(midiQueCanta.notes)) continue;
        version = Math.max(version, Number(midiQueCanta.modifiedAt) || 0);
        const pasoInicialDelClip = Math.round(Number(clipQueCanta.startBar) || 0) * SPB;
        for (const notaCantada of midiQueCanta.notes) {
          if (!notaCantada || !Number.isFinite(Number(notaCantada.pitch))) continue;
          const desde = pasoInicialDelClip + (Number(notaCantada.startStep) || 0);
          const hasta = desde + Math.max(1, Number(notaCantada.durationSteps) || 1);
          for (let compas = Math.floor(desde / SPB); compas * SPB < hasta; compas += 1) {
            const pasosEnElCompas = Math.min(hasta, (compas + 1) * SPB) - Math.max(desde, compas * SPB);
            const clases = pasosCantadosPorCompas.get(compas) || pasosCantadosPorCompas.set(compas, new Map()).get(compas);
            const claseCantada = clase(notaCantada.pitch);
            clases.set(claseCantada, Math.max(clases.get(claseCantada) || 0, pasosEnElCompas));
          }
        }
      }
    }
    const roza = (altura, compasAbsoluto) => {
      const clases = pasosCantadosPorCompas.get(compasAbsoluto);
      if (!clases) return false;
      return [1, 11].some((distancia) => (clases.get((clase(altura) + distancia) % 12) || 0) >= PASOS_DE_UN_ROCE_TENIDO);
    };
    return { roza, version };
  }

  function generarSeccionOrquestal(midiClip, contexto) {
    const { clip, trackId, trackLower, genero, chordRootForClip, chordRootPerBarForClip,
      sectionForClip, traceComposition } = contexto || {};
    if (!midiClip || !clip) return false;
    const gen = String(genero || (window.state || {}).autoComposerGenre || '').toLowerCase();
    if (!GENEROS.test(gen)) return false;
    const pista = String(trackLower || '').toLowerCase();
    if (!PISTAS.test(pista)) return false;
    if (!Number.isFinite(Number(chordRootForClip))) return false;

    const SPB = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const raicesPorCompas = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length)
      ? chordRootPerBarForClip : null;

    const esMenor = !!(window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.escalaTieneTerceraMenor === 'function'
      && window.UtilesDeClipMidi.escalaTieneTerceraMenor((window.state || {}).autoComposerScale));

    const [min, max] = bandaQueCabeEnElBanco(bandaDeRegistro(gen, pista), pista);

    // Voces por sección: la cuerda siempre reparte al menos TRES (así hay voz interior que sostiene notas
    // comunes; con dos, raíz y 3ª saltan juntas y suena a dos sintes), y abre a CUATRO en el clímax (divisi).
    // El `pad` es el cimiento: dos voces sostenidas, tres en el clímax.
    const seccion = String(sectionForClip || (window.state || {}).autoComposerSongSection || '');
    const esClimax = SECCIONES_DE_CLIMAX.test(seccion);
    const esReposo = SECCIONES_DE_REPOSO.test(seccion);
    const nVoces = (pista === 'pad') ? (esClimax ? 3 : 2) : (esClimax ? 4 : 3);

    const mkNota = (p, st, d, v) => (typeof window.createMidiNote === 'function')
      ? window.createMidiNote(Math.max(40, Math.min(88, Math.round(p))), st, Math.max(1, d), Math.max(1, Math.min(127, Math.round(v))))
      : { pitch: Math.max(40, Math.min(88, Math.round(p))), startStep: st, durationSteps: Math.max(1, d), velocity: Math.max(1, Math.min(127, Math.round(v))), selected: false };

    // Dinámica base por pista y fase: la cuerda canta un punto más que el pad; el clímax sube, el reposo baja.
    const velBase = (pista === 'pad' ? 44 : 54) + (esClimax ? 14 : 0) - (esReposo ? 12 : 0);

    // Arranco desde el voicing con que terminó el clip anterior de esta pista (continuidad entre clips).
    let prevVoces = (typeof window.ultimoVoicingDePista === 'function'
      && window.ultimoVoicingDePista(trackId, compasInicial)) || null;
    if (Array.isArray(prevVoces)) prevVoces = prevVoces.slice().map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    if (!prevVoces || prevVoces.length !== nVoces) prevVoces = null;

    const pedidoDeOstinato = ostinatoQuePideLaCara(pista, seccion);
    const notasDeOstinato = pedidoDeOstinato && escribirOstinatoDeCuerda(pedidoDeOstinato, {
      compases, compasInicial, raicesPorCompas, raizDelClip: chordRootForClip, esMenor, min, max, esClimax, esReposo, SPB, mkNota });

    // Una "pista" por voz: voz[v] = lista de {compas, altura}. Luego ligo las notas comunes entre compases.
    const vocesPorCompas = [];
    for (let compas = 0; compas < compases; compas += 1) {
      const crudaRaiz = raicesPorCompas
        ? Number(raicesPorCompas[Math.min(compas, raicesPorCompas.length - 1)])
        : Number(chordRootForClip);
      if (!Number.isFinite(crudaRaiz)) { vocesPorCompas.push(null); continue; }
      const clases = clasesDelAcorde(crudaRaiz, esMenor);
      const voces = prevVoces
        ? conducirSeccion(clases, prevVoces, nVoces, min, max)
        : voicingInicial(clases, nVoces, min, max);
      vocesPorCompas.push(voces);
      prevVoces = voces;
    }

    // Escritura con LIGADO de notas comunes (una arcada larga) y RESPIRO por frase de cuatro compases.
    const notas = notasDeOstinato && notasDeOstinato.length ? notasDeOstinato : [];
    if (!notas.length) {
    const PASO_DE_RESPIRO = Math.max(1, Math.round(SPB * 0.18)); // cuánto se suelta antes al final de frase
    const canto = cantoPorCompas(pista, SPB);
    const rozaConQuienCanta = (altura, compas) => Boolean(canto && canto.roza(altura, compasInicial + compas));
    if (canto) { midiClip.__esquivaMelodia = true; midiClip.__esquiveDeLeadVersion = canto.version; }
    for (let v = 0; v < nVoces; v += 1) {
      let compas = 0;
      while (compas < compases) {
        const voces = vocesPorCompas[compas];
        if (!voces) { compas += 1; continue; }
        const altura = voces[v];
        // Alargo mientras la MISMA altura siga en la voz (nota común ligada = arcada sostenida).
        // …y mientras no cambie si roza o no con quien canta: la arcada que esquiva es otra arcada.
        const esquiva = rozaConQuienCanta(altura, compas);
        let hasta = compas;
        while (hasta + 1 < compases && vocesPorCompas[hasta + 1] && vocesPorCompas[hasta + 1][v] === altura
          && rozaConQuienCanta(altura, hasta + 1) === esquiva) hasta += 1;
        const inicio = compas * SPB;
        let duracion = (hasta - compas + 1) * SPB;
        // Respira: si la arcada termina en el último compás de una frase de cuatro, suéltala un punto antes.
        const compasAbs = compasInicial + hasta;
        if (((compasAbs + 1) % 4) === 0) duracion = Math.max(1, duracion - PASO_DE_RESPIRO);
        else duracion = Math.max(1, duracion - 1);               // leve articulación entre arcadas
        // Las voces agudas cantan un pelín más que las interiores; la raíz (chelo) sostiene firme.
        const velVoz = velBase + (v === nVoces - 1 ? 6 : 0) - (v > 0 && v < nVoces - 1 ? 6 : 0);
        notas.push(mkNota(altura, inicio, duracion, esquiva ? Math.min(velVoz, INTENSIDAD_DE_LA_ARCADA_QUE_ESQUIVA) : velVoz));
        compas = hasta + 1;
      }
    }
    }

    if (notas.length < 2) return false;  // sin material, no se pisa la ruta anterior

    // LO QUE NO VA A SONAR NO SE ESCRIBE (misma pregunta que los demás colchones): si el fader deja
    // el clip mudo entero, se entrega VACÍO (devolver false dejaría que la ruta genérica lo rellenara).
    if (window.SectionOrchestration && typeof window.SectionOrchestration.quitarNotasCalladas === 'function'
        && window.SectionOrchestration.quitarNotasCalladas(notas, gen, pista, compasInicial, compases, SPB) === 0) {
      midiClip.notes = [];
      midiClip.length = compases * SPB;
      // El sello de tiempo (modifiedAt) lo pone el LLAMADOR: un compositor no toca el reloj (check:motorpuro).
      if (typeof traceComposition === 'function') traceComposition({ generator: 'SeccionDeCuerdaOrquestal', role: 'calla-por-seccion' });
      return true;
    }

    midiClip.notes = notas;
    midiClip.length = compases * SPB;
    // EL OSTINATO NO SE RALEA (2026-12-25, juez de caras: batalla, canciones 2-4, «strings ≥12 ataques/compás» daba mediana
    // 5). La célula se escribía entera (16 semicorcheas) y el tope del papel `acompana` la dejaba en 5 golpes en todo el
    // groove: solo galopaba en el build y el pico, y en el cuerpo de la canción era un pulso de negras. Es la decisión del
    // 11-05 («exentos los ostinatos»: montuno, chug, Alberti…), que no llegó a este escritor, nacido el 11-26. El arco se
    // sigue apartando del solista en dinámica (factor del papel); lo que no pierde son golpes. Las arcadas ligadas sí se ralean.
    midiClip.__figuraQueNoSeRalea = Boolean(notasDeOstinato && notasDeOstinato.length);
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    if (typeof traceComposition === 'function') traceComposition({ generator: 'SeccionDeCuerdaOrquestal', role: pista === 'pad' ? 'cimiento' : (notasDeOstinato && notasDeOstinato.length ? 'ostinato' : 'divisi') });
    return true;
  }

  // Autoprueba: una progresión I-IV-V-vi-… debe salir con las tres notas del acorde, sin quintas/octavas
  // paralelas entre voces contiguas, y conservando notas comunes. Es la red del asignador de voces.
  function autoprueba() {
    const progresion = [0, 5, 7, 9, 0, 5, 7, 2, 4, 5, 7, 0]; // grados en semitonos desde una tónica MIDI 60
    const clasesDe = (root) => ({ raiz: clase(root), tercera: clase(root + 4), quinta: clase(root + 7) });
    // Prueba las tres texturas: 3 voces (cuerda normal), 4 (divisi del clímax), 2 (pad en reposo).
    const casos = [{ nVoces: 3, min: 50, max: 79 }, { nVoces: 4, min: 48, max: 81 }, { nVoces: 2, min: 45, max: 69 }];
    const partes = []; let todoOk = true;
    for (const { nVoces, min, max } of casos) {
      let prev = null; let paralelas = 0; let cruces = 0; let comunes = 0; let cambios = 0;
      let cubreTriada = true; let movTotal = 0;
      for (let i = 0; i < progresion.length; i += 1) {
        const clases = clasesDe(60 + progresion[i]);
        const voces = prev ? conducirSeccion(clases, prev, nVoces, min, max) : voicingInicial(clases, nVoces, min, max);
        for (let v = 1; v < nVoces; v += 1) if (voces[v] < voces[v - 1]) cruces += 1;
        const pcsVoces = new Set(voces.map(clase));
        if (nVoces >= 3 && !(pcsVoces.has(clases.raiz) && pcsVoces.has(clases.tercera) && pcsVoces.has(clases.quinta))) cubreTriada = false;
        if (prev) {
          cambios += 1; let suma = 0;
          for (let v = 0; v < nVoces; v += 1) suma += Math.abs(voces[v] - prev[v]);
          movTotal += suma / nVoces;
          for (let v = 1; v < nVoces; v += 1) if (hayParalelaProhibida(prev[v - 1], prev[v], voces[v - 1], voces[v])) paralelas += 1;
          comunes += voces.filter((a) => prev.includes(a)).length;
        }
        prev = voces;
      }
      const movMedio = cambios ? movTotal / cambios : 0;
      const ok = paralelas === 0 && cruces === 0 && cubreTriada && movMedio < 3.5;
      todoOk = todoOk && ok;
      partes.push(`${nVoces}v: paralelas ${paralelas} · cruces ${cruces} · tríada ${cubreTriada} · mov ${movMedio.toFixed(1)} · comunes ${comunes}/${cambios}`);
    }
    return { ok: todoOk, detalle: partes.join(' | ') };
  }

  // Un solo namespace para el módulo (plan antifrágil): el motor llama a SeccionDeCuerdaOrquestal.escribir.
  window.SeccionDeCuerdaOrquestal = { escribir: generarSeccionOrquestal, autoprueba, hayParalelaProhibida, conducirSeccion };
})();
