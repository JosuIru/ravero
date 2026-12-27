/**
 * IDIOMA DE TONADA CELTA / FOLK ATLÁNTICO por SUB-GÉNERO (irlandés/escocés/vasco/gaélico/
 * celta). Da los rasgos que identifican cada tradición y que el generador genérico no daba:
 *
 *  1) COMPÁS por receta. El secuenciador redondea startStep a entero (grid de 16 pasos fijo),
 *     así que un compás compuesto literal no cabe; se EXPRESA en los 16 pasos con un esqueleto:
 *       - 6/8 (jig/muiñeira/arin-arin/fandango): 2 pulsos (0,8) × 3 corcheas → [0,3,5,8,11,13].
 *       - 5/8 (zortziko vasco, a lo trikitixa moderna): 2+3 → [0,3,6,10,13], pulsos en 0 y 6.
 *       - 4/4 (reel/strathspey/polca): recto, no se re-tiempa.
 *       - libre (aire/sean-nós): aire lento, sin re-tiempo ni percusión.
 *     Re-cuantizamos la melodía al esqueleto (máx. una nota por corchea), con acento en los pulsos.
 *
 *  2) ORNAMENTACIÓN (cut/roll/grace): LA seña del fiddle/whistle/gaita/trikitixa. A ~30% de las
 *     notas se les antepone una gracia fugaz (1 paso) un tono arriba (cut) o un adorno triple
 *     arriba-abajo-nota (roll). Densidad por hash (no secuencia lineal, que adornaba todo).
 *
 *  3) PERCUSIÓN (bodhrán/pandero) por compás y sub-género, reemplazando el patrón por defecto
 *     (que para celta caía a uno genérico CAÓTICO que sonaba a glitch electrónico).
 *
 * Determinista por clip (seed). Knobs: window.CELTA_68_DRUMS=false (bodhrán compuesto→4/4),
 * CELTA_ORNAMENTS=false (el re-tiempo experimental del lead, CELTA_IDIOM, quedó fijo en OFF el 2026-10-24),
 * CELTA_DRUMS=false, CELTA_SCOTCH_SNAP=false (ritmo Lombard del strathspey).
 */
(function () {
  'use strict';

  // FUENTE ÚNICA de los nombres de variante del bodhrán. Estaba duplicada en
  // reroll-song-variation.js, que publica un ESPEJO de esta fórmula para que
  // eval:variety (que lee 150 ms tras el reroll, sin que haya corrido un compás) vea
  // algo. Al ampliar aquí de 3 a 6 sabores, el espejo se quedó con los 3 viejos y
  // seguía publicando 'celta-rodado', un nombre que ya no existe: el audit medía el
  // espejo, no el bodhrán. Ahora el espejo lee esta lista.
  const CELTA_SABORES_TIPPER = ['clasico', 'aireado', 'galopado', 'triplete', 'abierto', 'denso'];

  const SKELETON_68 = [0, 3, 5, 8, 11, 13];   // 6/8: 2 pulsos × 3 corcheas
  const FUERTES_68 = new Set([0, 8]);
  const SKELETON_58 = [0, 3, 6, 10, 13];       // 5/8 (zortziko 2+3): pulsos en 0 y 6
  const FUERTES_58 = new Set([0, 6]);
  // EL ZORTZIKO EN 5/8 DE VERDAD (2026-10-03, el usuario: «el zortiko no suena muy zortiko»).
  // Antes los 5 pulsos caían en 0/3/6/10/13 de una rejilla de 4/4 (huecos 3,3,4,3,3: no son 5
  // corcheas iguales) y además percusión, bajo y melodía caían a 4/4. Ahora el compás de 16 pasos
  // se reparte en las 10 SEMICORCHEAS de un 5/8: cada paso suena en su semicorchea (getStepTiming
  // lo coloca con microtiempo) y las corcheas son exactamente iguales.
  //   PASOS_58[j]  = el paso de la rejilla que hace de semicorchea j (las corcheas son las pares:
  //                  0,3,6,10,13 = el esqueleto de siempre);
  //   SLOT_DE_PASO = la semicorchea de 5/8 de cada paso (las corcheas del 4/4 —pasos pares— van a 8
  //                  semicorcheas distintas; las semicorcheas impares comparten con su vecina).
  // Knob: window.ZORTZIKO_58 (false vuelve al zortziko en 4/4).
  const PASOS_58 = [0, 2, 3, 5, 6, 8, 10, 12, 13, 15];
  const SLOT_DE_PASO = [0, 1, 1, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7, 8, 9, 9];
  function zortziko58On() { return window.ZORTZIKO_58 !== false; }

  // EL SLIP JIG EN 9/8 Y EL JIG CON CORCHEAS IGUALES (2026-10-16, el usuario: el slip-jig «suena a jazz»; los fiddles
  // celtas «suenan acelerados a veces»). Dos defectos de reloj, medidos en el arnés:
  //  · El slip jig es 9/8 —tres pulsos de tres corcheas— y se contaba como un jig de 6/8: la tonada real (9 corcheas
  //    repartidas en los 16 pasos) iba en TRES mientras bodhrán, contrabajo y rasgueo marcaban DOS. Tres contra dos con
  //    el shuffle encima es el vaivén de un swing de jazz, no un slip jig.
  //  · El 6/8 se escribe en los pasos 0,3,5,8,11,13: corcheas de 3, 2 y 3 pasos. La del medio dura un TERCIO menos y
  //    además le caía el shuffle de semicorchea (pasos impares) → dentro de cada pulso unas corcheas corren y otras no:
  //    «acelerado a veces». Y fandango, hanter-dro y muiñeira (6/8 para el bodhrán) llevaban rasgueo de reel en 4/4.
  // Remedio (el mismo que el zortziko en 5/8): cada corchea del compás compuesto suena EXACTAMENTE en su sitio. El
  // reloj (get-step-timing) estira o encoge los pasos entre ANCLAS —los pasos que hacen de corchea— de forma lineal: las
  // corcheas quedan iguales y lo que cae entre dos (semicorcheas, cortes) conserva su orden sin chocar.
  //   anclas = paso que hace de corchea k (y 16, la barra); posiciones = k × 16/corcheas.
  // Knobs: window.CELTA_SLIP_98 = false (el slip jig vuelve a 6/8) · window.CELTA_68_CORCHEAS_IGUALES = false (el 6/8
  // vuelve a 3-2-3 con shuffle, y el rasgueo de fandango/hanter-dro/muiñeira al de reel).
  const SKELETON_98 = [0, 2, 4, 5, 7, 9, 11, 12, 14];   // round(k·16/9): las nueve corcheas en la rejilla de 16
  const FUERTES_98 = new Set([0, 5, 11]);              // tres pulsos de corchea con puntillo
  function slip98On() { return window.CELTA_SLIP_98 !== false; }
  function jig68IgualOn() { return window.CELTA_68_CORCHEAS_IGUALES !== false; }
  const ANCLAS_COMPUESTAS = {
    '6/8': { pasos: SKELETON_68.concat(16), corcheas: 6 },
    '9/8': { pasos: SKELETON_98.concat(16), corcheas: 9 },
  };
  /** Posición REAL (en pasos, fraccionaria) del paso `paso` en el compás compuesto vigente, o null si el compás
   *  vigente no se re-tiempa (4/4, libre, 5/8 —que tiene su rejilla— o el knob lo apaga). */
  function posicionCompuesta(paso) {
    const metro = celtaMeter();
    if (metro === '6/8' && !jig68IgualOn()) return null;
    const anclas = ANCLAS_COMPUESTAS[metro];
    if (!anclas) return null;
    const pasoEnCompas = ((paso % 16) + 16) % 16;
    const largoCorchea = 16 / anclas.corcheas;
    for (let k = 0; k < anclas.pasos.length - 1; k += 1) {
      const desde = anclas.pasos[k];
      const hasta = anclas.pasos[k + 1];
      if (pasoEnCompas >= desde && pasoEnCompas < hasta) {
        return k * largoCorchea + (pasoEnCompas - desde) / (hasta - desde) * largoCorchea;
      }
    }
    return pasoEnCompas;
  }

  /** La melodía en la rejilla de 5/8: cada nota a su semicorchea, sin repetir sitio; acento en 1 y 3 (2+3). */
  function aRejillaDe58(notas, spb) {
    const ordenadas = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const usados = new Set();
    const salida = [];
    for (const n of ordenadas) {
      const inicio = Number(n.startStep) || 0;
      const compas = Math.floor(inicio / spb);
      const dentro = ((Math.round(inicio) % spb) + spb) % spb;
      let slot = SLOT_DE_PASO[Math.min(15, Math.round(dentro * 16 / spb))];
      while (slot < 10 && usados.has(compas * 10 + slot)) slot += 1;
      if (slot >= 10) continue; // el compás ya está lleno: la nota sobra en 5/8
      usados.add(compas * 10 + slot);
      const acento = slot === 0 || slot === 4;
      salida.push({ ...n, startStep: compas * spb + PASOS_58[slot], velocity: Math.max(1, Math.min(127, Math.round((Number(n.velocity) || 70) * (acento ? 1.12 : 0.95)))) });
    }
    return salida;
  }

  function esGeneroCelta(genre) {
    return /(celtic|celta|folk|gaita|galaic)/.test(String(genre || '').toLowerCase());
  }

  function recipeName() {
    const st = window.state || {};
    return String((st.autoComposerSongRecipe && st.autoComposerSongRecipe.name) || '').toLowerCase();
  }

  function subgenero() {
    const st = window.state || {};
    return String((st.autoComposerSongRecipe && st.autoComposerSongRecipe.subgenre) || 'celta').toLowerCase();
  }

  // Compás de la tonada actual: '6/8' | '9/8' | '5/8' | '4/4' | 'free'.
  function celtaMeter() {
    const r = recipeName();
    if (/zortziko/.test(r)) return '5/8';
    if (/slip/.test(r) && slip98On()) return '9/8';     // tres pulsos de tres corcheas (ver ANCLAS_COMPUESTAS)
    if (/(jig|slip|muin|muñ|munei|muiñ|slide|arin|fandango|hanter)/.test(r)) return '6/8'; // hanter-dro bretón = vaivén ternario
    // 'air' (sin la e) para que 'harp-air' cuente como aire: con /aire/ caía al default
    // 4/4 → un aire lento de arpa con bodhrán completo y bajo de reel (auditoría 07-17).
    if (/(air|sean|lament|eresia|alala|alalá|caoine|elegia)/.test(r)) return 'free';
    return '4/4'; // reel / strathspey / polca / default
  }

  // MASTER: las transformaciones del LEAD (re-cuantización a 6/8 + ornamentación) están
  // APAGADAS por defecto. Mangleaban la melodía ahora entrenada con tonadas reales (la
  // re-cuantización crudísima a [0,3,5,8,11,13] destrozaba el contorno; los cuts picaban la
  // línea) → el usuario: "suena fatal / rompe la esencia". La tonada REAL ya trae su ritmo.
  // (El knob CELTA_IDIOM que lo reactivaba se inlineó el 2026-10-24: fijo en OFF.)
  function celtaIdiomOn() { return false; }

  // ¿Compás compuesto re-tiempado? Solo si el idioma experimental está ON.
  function celtaIs68() {
    if (!celtaIdiomOn()) return false;
    const st = window.state || {};
    if (!esGeneroCelta(st.autoComposerGenre)) return false;
    const m = celtaMeter();
    return m === '6/8' || m === '5/8';
  }

  function clampPitch(p) {
    let v = Math.round(Number(p) || 60);
    while (v > 86) v -= 12;   // D6: tope del registro cálido del fiddle (sin chillidos)
    while (v < 45) v += 12;
    return v;
  }

  // La gracia suena PEGADA al ataque, un pelín antes, sin descontar valor a la nota que
  // adorna. Mismo recurso que usa el flamenco para sus mordentes.
  function antesDelPulsoCelta() {
    return (typeof window.microShiftDePaso === 'function') ? window.microShiftDePaso(-0.22) : -0.035;
  }

  function mkNota(pitch, startStep, durationSteps, velocity) {
    if (typeof window.createMidiNote === 'function') {
      return window.createMidiNote(clampPitch(pitch), startStep, Math.max(1, durationSteps),
        Math.max(1, Math.min(127, Math.round(velocity))));
    }
    return {
      pitch: clampPitch(pitch), startStep, durationSteps: Math.max(1, durationSteps),
      velocity: Math.max(1, Math.min(127, Math.round(velocity))), selected: false,
    };
  }

  function masCercana(skeleton, dentro) {
    let best = skeleton[0], md = Infinity;
    for (const s of skeleton) { const d = Math.abs(s - dentro); if (d < md) { md = d; best = s; } }
    return best;
  }

  // Re-cuantiza la melodía al esqueleto del compás. Máx. una nota por corchea (si colisionan,
  // la 2ª busca la siguiente corchea libre del compás; si está lleno, se descarta = el jig/
  // zortziko tiene N corcheas por compás). Acento en los pulsos fuertes.
  function retimear(notas, spb, skeleton, fuertes) {
    const ordenadas = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const usados = new Set();
    const salida = [];
    for (const n of ordenadas) {
      const inicio = Number(n.startStep) || 0;
      const compas = Math.floor(inicio / spb);
      const dentro = ((inicio % spb) + spb) % spb;
      let corchea = masCercana(skeleton, dentro);
      let key = compas * spb + corchea;
      if (usados.has(key)) {
        const idx = skeleton.indexOf(corchea);
        let ok = false;
        for (let k = 1; k < skeleton.length; k += 1) {
          const cand = skeleton[(idx + k) % skeleton.length];
          const ck = compas * spb + cand;
          if (!usados.has(ck)) { corchea = cand; key = ck; ok = true; break; }
        }
        if (!ok) continue;
      }
      usados.add(key);
      const acento = fuertes.has(corchea);
      salida.push({
        ...n, startStep: key,
        velocity: Math.max(1, Math.min(127, Math.round((Number(n.velocity) || 70) * (acento ? 1.12 : 0.9)))),
      });
    }
    salida.sort((a, b) => a.startStep - b.startStep);
    for (let i = 0; i < salida.length; i += 1) {
      const sig = salida[i + 1] ? salida[i + 1].startStep : (Math.floor(salida[i].startStep / spb) + 1) * spb;
      salida[i].durationSteps = Math.max(1, Math.min(3, sig - salida[i].startStep));
    }
    return salida;
  }

  // Hash bien distribuido (la secuencia lineal agrupaba y adornaba casi todo).
  function hash100(seed, i) {
    let x = ((seed >>> 0) * 2654435761 + (i >>> 0) * 40503 + 0x9e3779b9) >>> 0;
    x ^= x >>> 15; x = (x * 2246822519) >>> 0; x ^= x >>> 13;
    return (x >>> 0) % 100;
  }

  function hashString32(text) {
    let h = 2166136261;
    const s = String(text || '');
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // ¿La tonada actual es un strathspey escocés? Es la forma que pide el Scotch snap.
  function esStrathspey() {
    return subgenero() === 'escoces' && /strathspey/.test(recipeName());
  }

  // SCOTCH SNAP (ritmo Lombard del strathspey): corchea CORTA acentuada en el pulso + larga
  // con puntillo. Es el swing AL REVÉS (1:3 en vez de 3:1) y la seña inconfundible de Escocia.
  // No toca el reloj: re-reparte la duración DENTRO de la rejilla de 16 pasos. Solo actúa
  // sobre pares de corcheas que caen en pulso (note[i] en step%4===0 y note[i+1] en +2).
  function aplicarScotchSnap(notas) {
    const ns = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    for (let i = 0; i < ns.length - 1; i += 1) {
      const ini = Number(ns[i].startStep) || 0;
      const sigIni = Number(ns[i + 1].startStep) || 0;
      // Par de corcheas en el pulso: la 1ª en negra (step%4===0), la 2ª justo una corchea después.
      if (ini % 4 === 0 && sigIni - ini === 2 && (Number(ns[i].durationSteps) || 1) >= 2) {
        ns[i].durationSteps = 1;                                              // corta (semicorchea)
        ns[i].velocity = Math.max(1, Math.min(127, Math.round((Number(ns[i].velocity) || 70) * 1.18))); // acentuada
        ns[i + 1].startStep = ini + 1;                                        // la larga arranca tras la corta
        ns[i + 1].durationSteps = Math.max(3, Number(ns[i + 1].durationSteps) || 1); // larga (corchea con puntillo)
      }
    }
    return ns;
  }

  // EXPRESIÓN CELTA = la "VIDILLA". Sobre la tonada entrenada (sin re-cuantizar el ritmo):
  //  1) ENCAJE EN ESCALA: el corpus mezcla tonadas mayor/dórico/mixolidio → a veces una 3ª
  //     mayor choca con el contexto dórico ("un poco disonantes"). Cada nota se encaja en la
  //     escala VIVA del recipe (quantizeToGenreScale) → fuera disonancias del mix de modos.
  //  2) LIGADO: alarga cada nota hasta la siguiente si hay hueco pequeño → línea de arco
  //     CONTINUA ("melodías más completas / parece un intérprete"), no notas sueltas.
  //  3) DINÁMICA: acento en el pulso, suaviza lo débil → respira, no es plano.
  //  4) ADORNOS diatónicos (cut/roll, ~22%): gracia al grado de escala superior (NUNCA
  //     cromática → no añade disonancia). Es la chispa del fiddle/whistle.
  // Determinista por seed.
  function snapEscalaViva() {
    const intervals = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const tonic = window.KeyModulation.tonicaViva();   // con el lift del medley: la banda ya está un tono arriba
    if (typeof window.quantizeToGenreScale === 'function' && Array.isArray(intervals) && intervals.length) {
      // GRADOS EN UNA OCTAVA (2026-11-16): getAutoComposerScaleIntervals da la escala en tres octavas
      // (0…24) y quantizeToGenreScale, con grados ≥ 12, mide una distancia negativa y manda TODA nota
      // fuera de escala a la tónica de arriba (medido: quantize(66, 62, dórico) = 74, un Fa# hecho Re una
      // sexta más arriba). Aquí se le pasan las clases. Arreglarlo en quantizeToGenreScale mueve a sus
      // otros llamadores (en rock subió el roce del solista del 3 al 10 %): queda anotado, no se toca.
      const clasesDeLaEscala = [...new Set(intervals.map((grado) => ((Math.round(Number(grado)) % 12) + 12) % 12))];
      return (p) => window.quantizeToGenreScale(Math.round(Number(p) || 60), tonic, clasesDeLaEscala);
    }
    return (p) => Math.round(Number(p) || 60);
  }

  // PLEGADO AL REGISTRO DEL FIDDLE: el fiddle tradicional vive en un registro CÁLIDO (cuerda
  // G-D-A, centro A4-D5). El sampler colocaba la melodía donde caía keyRoot+offsets y el banco
  // de violín llega a E7 → "violines muy agudos", que ni suena a fiddle ni a celta.
  // El VIOLÍN se trata más agresivo (mediana centrada bajo E5, techo G5): es el que el usuario
  // oye chillón. La flauta (Irish flute) y la gaita toleran más agudo por naturaleza (es su
  // registro), así que para esos leads el plegado es suave (A5/D6). Baja la línea ENTERA octava
  // a octava si su mediana se pasa, conservando el contorno; y pliega outliers sueltos por
  // encima del techo.
  // Límites de registro del SOLISTA actual. El VIOLÍN (fiddle) es el más cálido (cuerda
  // G-D-A, centro A4-D5); la flauta (Irish flute) y la gaita toleran más agudo (su registro).
  function limitesRegistroSolista() {
    const lead = String(((window.state || {}).autoComposerSongRecipe || {}).lead || '').toLowerCase();
    const esViolin = lead === 'violin' || lead === 'fiddle' || lead === '';   // sin receta: trátalo como fiddle
    if (/bagpipe|gaita|biniou|uilleann/.test(lead)) {
      // GAITA: el BANCO real (FreePats) va de 67(G4) a 79(G5) — UNA octava (es el rango del
      // chanter). Fuera de ahí = sin sample (mudo / "otro sonido" por fallback) y arriba chirría.
      // El plegado mantiene la melodía DENTRO de 67-79 (su octava real) → suena a gaita, no a otra
      // cosa; la tonada se comprime a la octava del chanter (lo correcto en una gaita).
      // techoMediana 76→73: centrar la tonada en A4-C5 (cuerpo cálido del chanter) en vez de
      // rozar E5-G5 → la mitad de las notas dejan de caer en la zona aguda que "hace daño".
      return { techoMediana: 73, minMediana: 69, techoNota: 79, sueloNota: 67 };
    }
    // "LOS VIOLINES NUNCA LLEGAN" (oído: celta alegre pero suena igual, el fiddle no sube al agudo
    // jubiloso del reel). Tensión con el 07-21 (chillaba viviendo en 74-81): la cura NO es vivir
    // arriba sino LLEGAR en la cima — el CENTRO sigue cálido (techoMediana 69 = D4-D5), pero el techo
    // de PICOS sube a A#5 (82) para que el reel ALCANCE el agudo brillante en el clímax de la frase
    // (hay muestra real hasta 100 → no estira/chilla; es el brillo jubiloso, no el vivir agudo).
    const picoAgudo =82;
    return esViolin
      // A SU ALTURA (2026-10-16, «¿por qué tocamos más grave?», ver el atril de celtic en registro-y-atril-data): el
      // violinista real lleva la mediana en La4-Si4 y sube a Si5-Re6; con techo de mediana en La4 y de notas en La#5 la
      // línea se doblaba abajo. Mediana hasta Do5 y picos hasta Re6. Knob: FIDDLE_A_SU_ALTURA = false.
      ? (window.FIDDLE_A_SU_ALTURA === false
        ? { techoMediana: 69, minMediana: 55, techoNota: picoAgudo, sueloNota: 55 }  // violín: banco 56(G#3)-100; centro cálido, PICOS que llegan
        : { techoMediana: 72, minMediana: 55, techoNota: 86, sueloNota: 55 })
      : { techoMediana: 78, minMediana: 57, techoNota: 83, sueloNota: 56 };        // flauta/whistle: agudo pero sin pasar de B5
  }

  // medianaFija (2026-11-16): la de la TONADA ENTERA, para que todos sus clips se plieguen igual. Con la
  // mediana de cada clip, uno de la parte A quedaba una octava por debajo del de al lado y la tonada se
  // partía en el cambio de clip (gavotte: Mi5 → Mi4 en mitad de la parte A). Y la tonada entera no se
  // centra por debajo de Mi4: las de sesión viven entre Re4 y Si5 (sin esto el reel escocés caía a Sol3-La4).
  function plegarRegistroFiddle(notas, medianaFija) {
    if (!notas.length) return notas;
    const { techoMediana, minMediana, techoNota, sueloNota } = limitesRegistroSolista();
    const ordenadas = notas.map((n) => Number(n.pitch) || 60).sort((a, b) => a - b);
    const esTonadaEntera = Number.isFinite(Number(medianaFija));
    let mediana = esTonadaEntera ? Number(medianaFija) : ordenadas[Math.floor(ordenadas.length / 2)];
    let shift = 0;
    while (mediana > techoMediana && shift > -24) { mediana -= 12; shift -= 12; }  // mediana alta → baja octava
    while (mediana < minMediana && shift < 24) { mediana += 12; shift += 12; }      // demasiado grave → sube
    const sueloDeLaTonada = Math.max(minMediana, Math.min(64, techoMediana));
    if (esTonadaEntera && mediana < sueloDeLaTonada && mediana + 12 <= techoMediana + 6) { mediana += 12; shift += 12; }
    for (const n of notas) {
      let p = (Number(n.pitch) || 60) + shift;
      while (p > techoNota) p -= 12;                                               // sin chillidos sobre el techo
      while (p < sueloNota) p += 12;
      n.pitch = p;
    }
    return notas;
  }

  // Re-pliega al registro del solista las notas que el snap a escala y los ADORNOS (cut/roll,
  // que añaden el grado superior) hayan empujado por encima del techo DESPUÉS del plegado
  // inicial. Sin esto, los adornos reintroducían notas en C6 (medido) → "violín muy agudo"
  // pese al plegado. Opera sobre los pitches FINALES de cada nota (no transporta la línea).
  function clampRegistroFinal(notas) {
    if (!notas || !notas.length) return notas;
    const { techoNota, sueloNota } = limitesRegistroSolista();
    for (const n of notas) {
      let p = Number(n.pitch) || 60;
      while (p > techoNota) p -= 12;
      while (p < sueloNota) p += 12;
      n.pitch = p;
    }
    return notas;
  }

  // MISTICISMO — SOLO en el AIRE lento (gaélico/sean-nós, metro 'free'). NO toca reels/jigs/
  // strathspeys/marchas, que deben seguir BAILABLES (el usuario pidió misticismo "sin pisar
  // todos los subgéneros, sin que suene todo igual"). Da el aire "etéreo y suspendido" del
  // folk atlántico lento con dos gestos:
  //  - CADENCIA SUSPENDIDA: la última nota NO cae en la tónica; aterriza en la 5ª o la 2ª
  //    (grado abierto, sin resolver) → sensación de pregunta/bruma, no de punto final. Alterna
  //    5ª/2ª por canción (seed) para que no suene siempre idéntico.
  //  - NOTA QUE CUELGA: esa última nota se SOSTIENE (larga) → queda flotando en el aire.
  // Conserva el registro de la nota (cambia el grado, no la octava).
  function aireMistico(ns, seed) {
    if (!ns || ns.length < 3) return ns;
    const snap = snapEscalaViva();
    const tonic = window.KeyModulation.tonicaViva();
    const ultima = ns[ns.length - 1];
    const baseP = Number(ultima.pitch) || 60;
    const octava = Math.round((baseP - tonic) / 12) * 12;                           // mantén su octava
    const quinta = snap(tonic + octava + 7);
    const segunda = snap(tonic + octava + 2);
    ultima.pitch = (seed % 2 === 0) ? quinta : segunda;                             // grado abierto, alterna por canción
    ultima.durationSteps = Math.max(Number(ultima.durationSteps) || 1, 6);          // cuelga (etérea)
    ultima.velocity = Math.max(28, Math.round((Number(ultima.velocity) || 70) * 0.82)); // se apaga, no remata
    return ns;
  }

  // ALMA ATLÁNTICA — la capa que el secuenciador cuantizado mata: AGÓGICA (rubato dentro de la
  // rejilla) + ARCO DINÁMICO de frase. La queja del usuario: "el metrónomo perfecto suena a
  // máquina; el duende vive ENTRE los pasos". Dos gestos, sin salir del modelo de notas:
  //  - microShift (segundos, ±~30ms) por nota según su PAPEL en la frase: las notas LARGAS y la
  //    CADENCIA se DEMORAN (respiran, "suspiran antes de resolver"); los adornos/pickups cortos se
  //    ADELANTAN (aceleran). El trigger (track-step-trigger) suma note.microShift al tiempo real.
  //  - arco de velocity: crescendo hacia el PICO de la frase (la nota más larga), la cadencia se
  //    apaga. Es el "respira" dinámico, distinto del acento por-pulso (que ya existe en expresar).
  // Determinista por seed (reproducible, no Math.random). Flag window.ATLANTIC_SOUL; knob
  // window.ATLANTIC_RUBATO_MS (def 26). Solo corre en celta (expresar solo se llama para celta).
  function almaAtlantica(ns, seed) {
    if (!Array.isArray(ns) || ns.length < 3) return ns;
    const rubatoMs = Number.isFinite(Number(window.ATLANTIC_RUBATO_MS)) ? Number(window.ATLANTIC_RUBATO_MS) : 26;
    // MODO DRIVE (folk celta con batería / punk británico con violín): en celta de ALTA energía (reels/jigs
    // rápidos, directo/festival) el fiddle CONDUCE — menos rubato (timing tenso, relentless) y
    // MÁS ataque (crudo, busker). En baja energía (aire/lamento) conserva el rubato y la calidez.
    // Flag window.CELTA_FIDDLE_DRIVE; driveAmt 0 (aire) → 1 (frenético) según la energía macro.
    const energiaViva = (typeof window.getAutoComposerEnergy01 === 'function') ? window.getAutoComposerEnergy01() : 0.6;
    const driveAmt = Math.max(0, Math.min(1, (energiaViva - 0.30) / 0.50));
    const rubatoScale = 1 - 0.7 * driveAmt;   // alta energía → rubato casi nulo (conduce, no respira)
    const empuje = 1 + 0.18 * driveAmt;        // alta energía → +18% ataque (crudo/push de arco)
    const maxShift = (Math.max(0, Math.min(60, rubatoMs)) / 1000) * rubatoScale; // a segundos, escalado por drive
    const ultimo = ns.length - 1;
    for (let i = 0; i < ns.length; i += 1) {
      const dur = Number(ns[i].durationSteps) || 1;
      const esCadencia = i >= ultimo - 1;
      const esLarga = dur >= 4;
      const esCorta = dur <= 1;
      let shift = 0;
      if (esCadencia) shift = maxShift;            // suspira antes de resolver
      else if (esLarga) shift = maxShift * 0.6;    // se demora en la nota larga
      else if (esCorta) shift = -maxShift * 0.4;   // el adorno/pickup se adelanta
      const jitter = ((hash100(seed, i + 7) - 50) / 50) * maxShift * 0.25; // micro-humanización determinista
      ns[i].microShift = Number((shift + jitter).toFixed(4));
    }
    // Arco dinámico: pico = la nota MÁS LARGA de la frase (el centro emotivo); crescendo hacia
    // ella, los bordes más suaves, la cadencia respira hacia abajo.
    let picoIdx = 0; let picoDur = 0;
    for (let i = 0; i < ns.length; i += 1) { const d = Number(ns[i].durationSteps) || 1; if (d > picoDur) { picoDur = d; picoIdx = i; } }
    for (let i = 0; i < ns.length; i += 1) {
      const dist = Math.abs(i - picoIdx) / Math.max(1, ns.length - 1);
      const arco = 1 + (1 - dist) * 0.12 - dist * 0.06;       // +12% en el pico, -6% en los bordes
      const cadFade = (i === ultimo) ? 0.85 : 1;               // SOLO la última nota se apaga (no la penúltima, que puede ser el pico)
      ns[i].velocity = Math.max(28, Math.min(122, Math.round((Number(ns[i].velocity) || 70) * arco * cadFade * empuje)));
    }
    return ns;
  }

  // ── FORMA DE TONADA (Irish tune) ──────────────────────────────────────────
  // MOVIMIENTO CONJUNTO: el contorno crudo arpegia por 3ªs (medido: ~60% de los saltos son 3ªs,
  // casi sin grados conjuntos) → "no canta, salta". Una tonada irlandesa es una CORRIENTE de
  // corcheas PASO A PASO. Rellenamos los saltos de 3ª/4ª (3-5 st) con la nota de PASO de la escala,
  // partiendo la nota larga en dos → la línea camina. Flag window.CELTA_CONJUNTO.
  function rellenarConjunto(ns, snap) {
    if (!Array.isArray(ns) || ns.length < 2) return ns;
    const out = [];
    for (let i = 0; i < ns.length; i += 1) {
      const n = ns[i];
      out.push(n);
      const next = ns[i + 1];
      if (!next) continue;
      const p = Number(n.pitch) || 60;
      const np = Number(next.pitch) || 60;
      const salto = Math.abs(np - p);
      const dur = Number(n.durationSteps) || 1;
      // SUELO DE 2 PASOS (2026-08-16, oído: "en celta los leads tocan muy rápido, no se
      // curó"). Y no se había curado: el fix del 08-10 puso CELTA_AIRE_MINIMO en la rama
      // del DETACHED, pero esta —la nota de paso— seguía partiendo con `dur >= 2`, o sea
      // convirtiendo una CORCHEA en dos semicorcheas. En un reel los saltos de tercera son
      // constantes, así que esto se disparaba sin parar: medido, 175 notas en 18 s (9,7 por
      // segundo, el DOBLE de las corcheas que caben a ese tempo) y el 46% de la melodía en
      // un paso. La nota de paso es un adorno; cuando se come la mitad de la nota que
      // adorna, deja de adornar y se convierte en la melodía.
      // Ahora solo se parte lo que puede permitírselo (dur >= 3, o sea negra o más) y lo
      // que queda nunca baja del suelo de aire — el mismo criterio y el mismo knob que la
      // otra rama, para que las dos hablen el mismo idioma.
      const sueloDePaso = Number.isFinite(Number(window.CELTA_AIRE_MINIMO))
        ? Math.max(1, Math.min(4, Number(window.CELTA_AIRE_MINIMO))) : 2;
      if (salto >= 3 && salto <= 5 && dur >= (sueloDePaso + 1)) {
        const dir = np > p ? 1 : -1;
        const paso = snap(p + dir * 2);                                            // nota de paso de escala
        if ((dir > 0 && paso > p && paso < np) || (dir < 0 && paso < p && paso > np)) {
          n.durationSteps = Math.max(sueloDePaso, dur - 1);                        // acorta la nota (no añade duración neta)
          out.push({ pitch: paso, startStep: (Number(n.startStep) || 0) + (dur - 1), durationSteps: 1,
            velocity: Math.max(20, Math.round((Number(n.velocity) || 70) * 0.88)), selected: false });
        }
      }
    }
    return out;
  }

  // VELOCIDAD / CORRIENTE RÁPIDA (folk celta con batería / reel frenético): el usuario pide "más rápido fiddle/
  // flauta/violín". Subdividimos las notas LARGAS en corcheas (la 2ª mitad = vecino de escala =
  // corriente conjunta rápida) → la línea CORRE como un reel. Mantiene contorno/cadencia/AABB (no
  // pierde lo que hay; solo añade notas DENTRO de las largas). Más agresivo con la energía (drive):
  // con energía alta parte hasta negras; en lo lento solo las muy largas.
  function acelerarFiddle(ns, snap) {
    if (!Array.isArray(ns) || ns.length < 1) return ns;
    // GAITA = AIRE CONTINUO (legato): no se trocea como el arco de un fiddle. Subdividir sus notas
    // en corcheas la hacía sonar "a cuerda, no a viento" (el usuario). La gaita conserva sus notas
    // largas tal cual; el drive/aceleración es un gesto de FIDDLE (bowing), no de chanter.
    // Gaita = aire continuo; ARPA = cuerda pulsada que RESUENA (las notas ringan unas en otras).
    // Ninguna se "trocea" como el arco del fiddle (sonaba "seca/cortada"). Conservan sus notas.
    const esLegatoLead = /bagpipe|gaita|harp/.test(String(((window.state || {}).autoComposerSongRecipe || {}).lead || ''));
    if (esLegatoLead) return ns;
    const energia = (typeof window.getAutoComposerEnergy01 === 'function') ? window.getAutoComposerEnergy01() : 0.6;
    const driveAmt = Math.max(0, Math.min(1, (energia - 0.30) / 0.50));
    // El reel/jig es una CORRIENTE de corcheas CONSTANTE — el drive no depende de la energía, es
    // el género. En DANZA (no aire) subdividimos SIEMPRE las negras+ en corcheas (umbral dur≥3);
    // con energía alta, aún más (dur≥2). El aire lento (free) NO se acelera (conserva el rubato).
    const esDanza = (typeof celtaMeter === 'function') && celtaMeter() !== 'free';
    // minDur = a partir de qué duración subdividir. Danza: 3 (parte negras+ en corcheas = reel
    // continuo). Drive alto: 4. Aire: 6 (apenas, conserva las notas largas que respiran).
    const minDur = esDanza ? 3 : (driveAmt > 0.4 ? 4 : 6);
    // TECHO DE SUBDIVISIÓN (2026-08-22, medido): las plantillas de tonada escriben a
    // propósito una nota LARGA al cerrar la frase (los [grado, 5] de A2/B2 — "arranque con
    // motivo, cierre con aliento"), y este pase se la comía: con minDur 3 en danza, una
    // blanca de cadencia se partía en dos corcheas como cualquier otra. El aliento se
    // escribía y se destruía en el mismo pase, así que el lead no callaba NUNCA.
    // Medido con prisa-del-lead-por-fase (celtic vs arabic/rock, 64 compases): el lead
    // celta daba 7,2-7,8 golpes por compás con duración media 1,85 pasos, pausa máxima
    // 2,6 y 0,0 % de compases mudos EN LAS SIETE FASES — arabic respiraba con 3,3 de
    // duración y pausa 5-6,6; rock callaba más de la mitad del groove. O sea: no era que
    // el celta acelerase (el delta intro→peak es +0,38, plano: esa mitad de la queja queda
    // REFUTADA), es que no respiraba en ningún momento.
    // El umbral son 4 pasos = la NEGRA, que es como el banco de tonadas escribe el cierre de
    // parte (dos corcheas fundidas → [grado,2], y stepsPorCorchea=2). Las de 3 se siguen
    // partiendo: esa corriente de corcheas ES el reel y es lo que suena bien hoy. Medido en
    // el clip antes de tocar nada, de 965 notas del lead solo 3 llegaban a 4 pasos y 32 a 3,
    // así que la guarda toca las de cierre y prácticamente nada más.
    const durAliento = 4;
    const traza = window.__CELTA_TRAZA_ACELERA;   // sonda opcional: {llamadas, entradas, largas, alientos, danza}
    if (traza) { traza.llamadas += 1; traza.danza = esDanza; traza.entradas += ns.length; }
    const out = [];
    for (const n of ns) {
      const dur = Number(n.durationSteps) || 1;
      if (traza && dur >= durAliento) traza.largas += 1;
      if (esDanza && dur >= durAliento) { if (traza) traza.alientos += 1; out.push(n); continue; }
      if (dur >= minDur) {
        const mitad = Math.floor(dur / 2);
        const start = Number(n.startStep) || 0;
        const p = Number(n.pitch) || 60;
        const vecino = snap(p + 2);
        out.push({ ...n, durationSteps: mitad });
        out.push({ ...n, pitch: (vecino !== p ? vecino : p), startStep: start + mitad, durationSteps: dur - mitad,
          velocity: Math.max(20, Math.round((Number(n.velocity) || 70) * 0.92)), selected: false });
      } else {
        out.push(n);
      }
    }
    return out;
  }

  // CADENCIA DE FRASE (pregunta/respuesta): la última nota del clip resuelve según el rol de la
  // frase en la estructura de tonada — antecedente (pregunta) ABRE en la 5ª (suspendida, "¿?"),
  // consecuente (respuesta) CIERRA en la tónica ("."). Alterna cada ~2 compases (grupo de 4 =
  // pregunta+respuesta) → el vaivén tarareable de la tonada. Solo DANZAS (el aire usa aireMistico).
  // Conserva la octava de la nota (cambia el grado, no el registro). Flag window.CELTA_CADENCIA.
  // barIndex es el compás de INICIO del clip; un clip puede abarcar varios compases, así que el
  // rol pregunta/respuesta debe calcularse sobre el compás donde cae REALMENTE la última nota
  // (barIndex + offset dentro del clip), no sobre el compás de inicio.
  function cadenciaDeFrase(ns, snap, barIndex, spb) {
    if (!Array.isArray(ns) || ns.length < 2) return ns;
    const tonic = window.KeyModulation.tonicaViva(62);
    const ultima = ns[ns.length - 1];
    const baseP = Number(ultima.pitch) || 60;
    const oct = Math.round((baseP - tonic) / 12) * 12;
    const pasosPorCompas = Number(spb) || 16;
    const compasFinal = (Number(barIndex) || 0) + Math.floor((Number(ultima.startStep) || 0) / pasosPorCompas);
    const esRespuesta = (Math.floor(compasFinal / 2) % 2) === 1;
    ultima.pitch = esRespuesta ? snap(tonic + oct) : snap(tonic + oct + 7);        // tónica (cierra) | 5ª (abre)
    ultima.durationSteps = Math.max(Number(ultima.durationSteps) || 1, 3);         // asienta la cadencia
    ultima.velocity = Math.max(34, Math.round((Number(ultima.velocity) || 70) * (esRespuesta ? 1.0 : 0.92)));
    return ns;
  }

  // ADORNOS (cut/roll/slide y, con arco, inflexiones): gracias diatónicas alrededor de las notas, que siguen siendo
  // las mismas. Devuelve la línea adornada. Es la única pasada que el cruce de idiomas toma prestada del celta.
  function adornarNotas(notas, seed, snap, esAireLento) {
    const salida = [];
    for (let i = 0; i < notas.length; i += 1) {
      const n = notas[i];
      const dur = Number(n.durationSteps) || 1;
      const ini = Number(n.startStep) || 0;
      const vel = Number(n.velocity) || 60;
      const p = Number(n.pitch) || 60;
      const fuerte = (ini % 8) === 0;
      const h = hash100(seed, i);
      const arriba = snap(p + 2); const upPitch = arriba > p ? arriba : p + 2;
      const abajo = snap(p - 2); const dnPitch = abajo < p ? abajo : p - 2;
      // DENSIDAD DE ADORNOS (knob CELTA_ORNAMENT_DENSITY, def 0.7): el fiddle/whistle celta vive
      // de los adornos rápidos — antes eran ESCASOS (roll 18% solo en dur≥5 fuerte, cut 24%), por
      // eso "no sonaba a celta". Ahora rolls/cuts MUCHO más frecuentes + un slide de variedad → el
      // "burbujeo" característico. Solo en notas con sitio (dur≥2); las corcheas rápidas fluyen.
      const ornD = Number.isFinite(Number(window.CELTA_ORNAMENT_DENSITY)) ? Math.max(0, Math.min(1, Number(window.CELTA_ORNAMENT_DENSITY))) : 0.7;
      // GAITA: el roll de 5 micro-eventos (con vecinos arriba/abajo) en agudo es lo que más
      // CHIRRÍA en el chanter; además no es idiomático (la gaita usa gracenotes/cuts cortos, no
      // rolls de fiddle). Reducimos el roll al 25% para gaita → casi todo cae a cut (la gracenote).
      const esGaitaLeadOrn = /bagpipe|gaita/.test(String(((window.state || {}).autoComposerSongRecipe || {}).lead || ''));
      // DOSIS HUMANA (2026-08-12, oído: "el celta sigue acelerado, suena raro" — tras el
      // aire de frase seguía la metralleta). Medido en clip: ~40-44 % del flujo eran
      // semicorcheas de adorno; con pCut ~55 % + slide, el 59 % de las notas elegibles
      // llevaba gracia, y el 43 % de las largas un ROLL de 5 micro-eventos. Un fiddler
      // real adorna el 15-25 % — el adorno es especia, no plato. Dosis a la mitad; la
      // gaita conserva su reducción extra de siempre.
      // EL ARCO NO ADORNA CON OTRA ARCADA (2026-09-09, oído: "violines o violas de celta hay
      // veces que suenan extraños según la forma de tocar"). MEDIDO con
      // `node scripts/eval/celta-adornos-en-arco.js`: el 38-40 % de las notas del lead celta
      // duran UN paso (150 ms a ~100 bpm) por los adornos, y el sample de violín tarda 177 ms
      // en hablar (el cello 221; la travesera 35, la gaita 30). O sea: en un banco de ARCO la
      // nota de adorno se acaba ANTES de que el sample llegue a sonar — y un roll son CINCO
      // ataques seguidos, cada uno medio hablado. Con flauta o gaita el mismo adorno es
      // idiomático, y por eso "a veces": la paleta sortea violín 2 de cada 7 canciones.
      // Es también lo correcto musicalmente: un fiddler hace el cut y el roll con el DEDO,
      // sin cambiar de arcada. Aquí el adorno del arco pasa a ser una INFLEXIÓN escrita
      // (`slideFromMidi`, la misma que ejecuta la voz en un solo ataque) y el roll se apaga.
      // Knob de lectura: CELTA_ADORNO_ARCO a false en consola vuelve al adorno por gracias.
      const bancoLeadOrn = String(((window.state || {}).channels || {}).lead?.instrument || '').toLowerCase();
      const esArcoLeadOrn = /(violin|viola|cello|fiddle|contrabass|double-bass)/.test(bancoLeadOrn);
      const pRoll = Math.round(36 * ornD * (esGaitaLeadOrn ? 0.25 : 1) * (esArcoLeadOrn ? 0 : 1));   // ~25% a 0.7 (gaita ~6%, arco 0)
      const pCut = Math.round(44 * ornD);    // ~31%
      const pSlide = Math.round(50 * ornD);  // ~35% acumulado (slide efectivo ~4%)
      // CUT entre NOTAS REPETIDAS: cuando la siguiente nota repite pitch, el fiddle/gaita las separa
      // SIEMPRE con un cut (no se reataca la misma nota ligada) — es el gesto idiomático por excelencia.
      const sigIgual = (i + 1 < notas.length) && (Number(notas[i + 1].pitch) === p);
      // ARCO: el adorno va en la nota, no en notas nuevas — una sola arcada con el dedo
      // inflexionando. El cut cae desde arriba; en las largas, a veces desde abajo (el tap).
      if (esArcoLeadOrn) {
        // ROLL Y TREBLE DE FIDDLE (2026-09-11, referencia del usuario: roll largo y corto, bowed triplet/treble; "que
        // suene a violines de verdad"). Con arco solo existía el cut. El roll es de la mano izquierda: dentro de UNA
        // arcada el dedo golpea el grado de arriba y el de abajo (ejecución en trigger-one-shot, `adornoArco`). El
        // treble es del arco: tres golpes sobre la misma nota en el tiempo de una corchea, solo en danza. Cada nota
        // lleva como mucho un adorno.
        const hAdorno = hash100(seed, i + 31);
        const pRollArco = Math.round(22 * ornD);
        const pTreble = Math.round(10 * ornD);
        // El `~` del ABC de sesión (la tonada lo marca donde el músico hace roll) manda sobre el sorteo.
        // UN ADORNO U OTRO, NO LOS DOS (2026-09-14): el sampler ignora `adornoArco` si la nota
        // trae portamento escrito (trigger-one-shot, `!portamentoEscrito`), así que el roll
        // sobre una nota con slide se perdía en silencio. Manda el roll solo si lo pide la
        // FUENTE (el `~` del ABC); si salió del sorteo, se queda el slide ya escrito.
        const traeSlideEscrito = Number.isFinite(Number(n.slideFromMidi));
        const rollDeLaFuente = n.__rollSugerido === true;
        if ((dur >= 3) && !sigIgual
            && (rollDeLaFuente || (hAdorno < pRollArco && !traeSlideEscrito))) {
          if (traeSlideEscrito) delete n.slideFromMidi;   // el roll de la fuente se queda el gesto
          n.adornoArco = { tipo: dur >= 4 ? 'roll' : 'rollCorto', arriba: upPitch - p, abajo: dnPitch - p };
          salida.push(n);
          continue;
        }
        if (!esAireLento && dur === 2
            && hAdorno >= 100 - pTreble && !traeSlideEscrito) {
          n.adornoArco = { tipo: 'treble' };
          salida.push(n);
          continue;
        }
        if (dur >= 2 && (sigIgual || h < pCut) && !Number.isFinite(Number(n.slideFromMidi))) {
          const desde = (dur >= 4 && ((seed + i * 13) % 100) < 40) ? dnPitch : upPitch;
          n.slideFromMidi = desde;
        }
        salida.push(n);
        continue;
      }
      // ROLL: nota LARGA (dur≥4) → 5 micro-eventos nota-arriba-nota-abajo-nota = el burbujeo celta.
      if (dur >= 4 && h < pRoll) {
        salida.push(mkNota(p, ini, 1, vel));
        salida.push(mkNota(upPitch, ini + 1, 1, vel * 0.5));
        // En una negra justa no caben los cinco golpes: el último se metía un paso en la nota siguiente y sonaban dos
        // alturas a la vez. Se hace el roll corto, que acaba sobre la nota.
        if (dur === 4) {
          salida.push({ ...n, startStep: ini + 2, durationSteps: 2 });
        } else {
          salida.push(mkNota(p, ini + 2, 1, vel * 0.92));
          salida.push(mkNota(dnPitch, ini + 3, 1, vel * 0.45));
          salida.push({ ...n, startStep: ini + 4, durationSteps: dur - 4 });
        }
      } else if (dur >= 2 && (sigIgual || h < pCut)) {
        // EL CUT NO ROBA EL PULSO (2026-08-10, oído: "el acordeón lo intenta pero le falta
        // estirar un poco algunas notas, coger aire; ahora son todo notas cortas", y luego
        // "algo está cortando las notas en celta y otros géneros de banda").
        // El cut y el slide partían la nota en gracia(1) + resto(dur−1). Con las CORCHEAS de
        // la tonada —dur 2, que es la unidad de un reel— eso deja la nota principal en UN
        // paso: el adorno se come la mitad del valor. Medido con el
        // sin adornos, el 97 % de las notas del lead dura 2 pasos; con ellos, el 94 % dura 1.
        // La tonada entera pasaba de corcheas a semicorcheas.
        // Un cut irlandés es una gracia INFINITESIMAL que suena pegada al ataque y no roba
        // valor. La solución ya estaba en casa: el flamenco coloca sus mordentes con
        // `microShift` (offset en segundos que el motor aplica en track-step-trigger) en vez
        // de descontar pasos. En las corcheas se hace igual —gracia adelantada al pulso, nota
        // principal INTACTA—; en notas de 3+ pasos hay sitio de sobra y se conserva el cut de
        // toda la vida.
        const cutSinRobar = dur <= 2;
        if (cutSinRobar) {
          // LA GRACIA ERA UN PASO ENTERO (2026-08-12, "suena raro"): un paso son ~125 ms a
          // 118 bpm, y como la gracia arranca ~25 ms ANTES del pulso, quedaban DOS notas a
          // segunda mayor sonando JUNTAS ~100 ms en cada cut — el borrón disonante. Un cut
          // real dura 15-30 ms: duración fraccionaria (0,4 pasos ≈ 50 ms) y más flojito.
          const gracia = mkNota(upPitch, ini, 1, vel * 0.45);
          // graceMs: la duración REAL de un cut (35 ms) — durationSteps es entero y su
          // mínimo (~125 ms) dejaba la gracia SOLAPADA media corchea con la principal:
          // "las notas se pisan". El trigger la recorta en segundos, no en pasos.
          gracia.graceMs = 35;
          gracia.microShift = antesDelPulsoCelta();
          salida.push(gracia);
          salida.push(n);                                                       // la corchea, entera
        } else {
          salida.push(mkNota(upPitch, ini, 1, vel * 0.6));                      // cut diatónico (grado superior, fugaz)
          salida.push({ ...n, startStep: ini + 1, durationSteps: Math.max(1, dur - 1) });
        }
      } else if (dur >= 2 && h < pSlide) {
        const slideSinRobar = dur <= 2;
        if (slideSinRobar) {
          const gracia = mkNota(dnPitch, ini, 1, vel * 0.4);
          gracia.graceMs = 40;   // el slide respira un pelo más que el cut
          gracia.microShift = antesDelPulsoCelta();
          salida.push(gracia);
          salida.push(n);
        } else {
          salida.push(mkNota(dnPitch, ini, 1, vel * 0.5));                      // slide/grace desde abajo (variedad)
          salida.push({ ...n, startStep: ini + 1, durationSteps: Math.max(1, dur - 1) });
        }
      } else {
        salida.push(n);
      }
    }
    return salida;
  }

  function expresar(notas, seed, barIndex, spb, esTonadaReal, medianaDeLaTonada) {
    const snap = snapEscalaViva();
    let ns = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    plegarRegistroFiddle(ns, esTonadaReal ? medianaDeLaTonada : null);             // 0) registro cálido del fiddle
    for (const n of ns) n.pitch = snap(n.pitch);                                   // 1) encaje en escala
    // LA TONADA REAL NO SE REESCRIBE (2026-09-11, usuario en celta: "la intentamos hacer más animada pero la hicimos
    // más rápida metiendo más notas sin que suenen bien; intentamos que sonara como en las canciones irlandesas y no
    // lo hemos conseguido"). Los tres pasos de abajo nacieron para dar forma de tonada al n-gram sintético — romper
    // repeticiones, rellenar terceras con notas de paso, partir negras en corcheas — y se aplicaban también a
    // Cooley's o The Silver Spear, que ya son una corriente de corcheas escrita por músicos: la nota repetida del reel
    // es idiomática, sus saltos de tercera son la tonada y sus negras son sus respiraciones. A la tonada real solo le
    // queda la expresión: articulación, dinámica y adornos.
    const respetaTonada = esTonadaReal === true && true;
    // 1.5) ROMPE MONOTONÍA: 3+ notas seguidas al MISMO pitch (medido en el n-gram crudo:
    //      "5,5,5") suenan estáticas, martilleadas. La nota central de cada run salta a un
    //      vecino de escala (nota de paso) → la línea CAMINA como una tonada en vez de repetir
    //      la misma nota.
    if (!respetaTonada) {
      for (let i = 1; i < ns.length - 1; i += 1) {
        if (ns[i - 1].pitch === ns[i].pitch && ns[i].pitch === ns[i + 1].pitch) {
          const arriba = snap(ns[i].pitch + 2);
          ns[i].pitch = arriba > ns[i].pitch ? arriba : snap(ns[i].pitch - 2);
        }
      }
    }
    // 1.6) MOVIMIENTO CONJUNTO (forma de tonada): rellena 3ªs/4ªs con nota de paso → la línea
    //      camina paso a paso (corriente de corcheas del fiddle) en vez de arpegiar. Va antes de
    //      la articulación/dinámica/adornos para que las notas de paso reciban todo el tratamiento.
    if (!respetaTonada) {
      ns = rellenarConjunto(ns, snap);
      ns = acelerarFiddle(ns, snap);                                               // 1.7) corriente rápida (reel): subdivide largas en corcheas
    }
    // 2) ARTICULACIÓN por metro. Clave del "suena a violín CLÁSICO, no a fiddle": el legato
    //    (alargar notas) hace la línea SUAVE = clásica. El fiddle de folk en DANZAS (reel/jig/
    //    strathspey) es DETACHED/bouncy (arco corto, separa las notas). Solo el AIRE lento liga.
    const esAireLento = celtaMeter() === 'free';
    // GAITA: aire CONTINUO → LEGATO siempre (aunque sea danza). El detached (arco corto) es un
    // gesto de fiddle; en la gaita cortaba las notas y "sonaba a cuerda, no a viento".
    const esGaitaLeadArtic = /bagpipe|gaita|harp/.test(String(((window.state || {}).autoComposerSongRecipe || {}).lead || ''));
    if (esAireLento || esGaitaLeadArtic) {
      for (let i = 0; i < ns.length - 1; i += 1) {                                 // legato: liga hasta la siguiente
        const fin = (Number(ns[i].startStep) || 0) + (Number(ns[i].durationSteps) || 1);
        const hueco = (Number(ns[i + 1].startStep) || 0) - fin;
        if (hueco > 0 && hueco <= 6) ns[i].durationSteps = (Number(ns[i + 1].startStep) || 0) - (Number(ns[i].startStep) || 0);
      }
    } else {
      for (let i = 0; i < ns.length; i += 1) {                                     // danza: detached (rebote)
        const dur = Number(ns[i].durationSteps) || 1;
        const sig = ns[i + 1] ? (Number(ns[i + 1].startStep) || 0) : Infinity;
        const fin = (Number(ns[i].startStep) || 0) + dur;
        // Recorta para dejar un pelín de aire antes de la siguiente nota (separación = arco corto).
        // EL "PELÍN DE AIRE" SE COMÍA MEDIA NOTA (2026-08-10, oído: "el acordeón lo intenta
        // pero le falta estirar algunas notas, coger aire; ahora son todo notas cortas").
        // Un paso de recorte es poco en una blanca y es LA MITAD en una corchea — y la corchea
        // es la unidad del reel: el banco transcribe las tonadas en corcheas (dur 2) y el
        // motor las convierte con stepsPorCorchea=2. Con notas consecutivas se cumplían las
        // dos condiciones de abajo y toda la melodía pasaba de 2 pasos a 1.
        // Medido con el
        // con ellos, el 94 % duraba 1. La tonada entera sonaba al doble de picada.
        // Ahora el recorte nunca deja la nota por debajo de dos pasos: el detached se conserva
        // donde hay valor que recortar (negras, blancas) y las corcheas se quedan enteras, que
        // es como se toca un reel. Knob CELTA_AIRE_MINIMO (pasos, def 2).
        const suelODeAire = Number.isFinite(Number(window.CELTA_AIRE_MINIMO))
          ? Math.max(1, Math.min(4, Number(window.CELTA_AIRE_MINIMO))) : 2;
        let nuevoDur = dur >= 3 ? dur - 1 : dur;
        if (fin >= sig && sig - (Number(ns[i].startStep) || 0) >= 2) nuevoDur = Math.max(1, sig - (Number(ns[i].startStep) || 0) - 1);
        if (dur >= suelODeAire) nuevoDur = Math.max(suelODeAire, nuevoDur);
        ns[i].durationSteps = Math.max(1, nuevoDur);
      }
    }
    for (const n of ns) {                                                          // 3) dinámica
      const fuerte = ((Number(n.startStep) || 0) % 8) === 0;
      n.velocity = Math.max(34, Math.min(116, Math.round((Number(n.velocity) || 80) * (fuerte ? 1.08 : 0.9))));
    }
    let conRitmo = ns;
    if (esStrathspey()) conRitmo = aplicarScotchSnap(ns);                          // 3.5) Scotch snap (strathspey)
    const salida = adornarNotas(conRitmo, seed, snap, esAireLento);               // 4) adornos diatónicos (cut/roll)
    // El final de una tonada real lo escribió quien la compuso: estas dos cadencias son para dar forma a lo sintético.
    if (!respetaTonada) {
      if (esAireLento) aireMistico(salida, seed);                                  // 4.5) misticismo SOLO en el aire (cadencia suspendida)
      else cadenciaDeFrase(salida, snap, barIndex, spb);                           // 4.6) cadencia pregunta/respuesta en DANZAS (forma de tonada)
    }
    almaAtlantica(salida, seed);                                                   // 4.7) agógica (rubato) + arco dinámico de frase — sobre la salida YA ornamentada
    clampRegistroFinal(salida);                                                    // 5) techo final: ningún chillido tras los adornos
    marcarArcadas(salida, spb);                                                    // 6) arcadas escritas por forma (solo arco)
    return salida;
  }

  // ARCADAS ESCRITAS POR FORMA (2026-09-11, referencia del usuario: "slur / ligadura de arcada", "single vs slurred
  // bowing"; y antes "los tirirori suenan muy raros"). El ligado de arco del sampler se sorteaba (2-4 notas al azar);
  // un fiddler liga según la forma. Cada nota contigua a la anterior lleva `arcada` 'ligada' o 'nueva':
  //  · reel / polka (4/4, 2/4): la corchea de CONTRATIEMPO se liga al pulso siguiente — el empuje del reel irlandés.
  //  · jig (6/8): 1 · 2-3 — la primera corchea del grupo suelta, las otras dos en la misma arcada.
  //  · hornpipe / strathspey (punteados): el par largo-corto o corto-largo (Scotch snap) va en una arcada.
  //  · aire: ligaduras de tres, legato.
  // Lo ejecuta trigger-one-shot (ARCO_LIGADO) solo en notas cortas de arco.
  function marcarArcadas(notas, spb) {
    if (!Array.isArray(notas) || notas.length < 2) return;
    const bancoDelLead = String(((window.state || {}).channels || {}).lead?.instrument || '').toLowerCase();
    if (!/(violin|viola|cello|fiddle)/.test(bancoDelLead)) return;
    const pasosPorCompas = Number(spb) || 16;
    const metro = celtaMeter();
    const receta = String(recipeName() || '').toLowerCase();
    const esPunteado = /(hornpipe|strathspey)/.test(receta);
    const ordenadas = notas.filter((nota) => nota && Number.isFinite(Number(nota.pitch)))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    let previa = null;
    let notasEnLigadura = 1;
    for (const nota of ordenadas) {
      const inicio = Number(nota.startStep) || 0;
      const duracion = Number(nota.durationSteps) || 1;
      let arcada = 'nueva';
      if (previa && inicio > (Number(previa.startStep) || 0)) {
        const inicioPrevia = Number(previa.startStep) || 0;
        const duracionPrevia = Number(previa.durationSteps) || 1;
        const pegada = inicio - (inicioPrevia + duracionPrevia) <= 1;
        const posicion = ((inicio % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
        const posicionPrevia = ((inicioPrevia % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
        if (pegada) {
          if (metro === 'free') arcada = notasEnLigadura < 3 ? 'ligada' : 'nueva';
          else if (metro === '6/8') arcada = (posicion === 5 || posicion === 13) ? 'ligada' : 'nueva';
          else if (metro === '9/8') arcada = (posicion === 4 || posicion === 9 || posicion === 14) ? 'ligada' : 'nueva';   // 2ª y 3ª corchea del pulso, de un arco
          else if (esPunteado) arcada = Math.abs(duracion - duracionPrevia) >= 2 && notasEnLigadura < 2 ? 'ligada' : 'nueva';
          else arcada = (posicion % 4 === 0 && posicionPrevia % 4 === 2) ? 'ligada' : 'nueva';
        }
      }
      nota.arcada = arcada;
      notasEnLigadura = arcada === 'ligada' ? notasEnLigadura + 1 : 1;
      previa = nota;
    }
  }

  // ─── PLANTILLAS DE TONADA (tunes) ──────────────────────────────────────────
  // El n-gram genera "celta estadístico" (intervalos plausibles) pero NO una tonada
  // reconocible: el oído no engancha porque no hay una melodía fija que vuelva. La música
  // celta de sesión SON tonadas concretas (The Butterfly, Drowsy Maggie…) en AABB que se
  // repiten y varían. Aquí montamos esqueletos de tonada idiomáticos —grados de escala con
  // el RITMO correcto baked-in (jig 6/8, reel corcheas)— que el lead TOCA en vez de generar.
  // Esto resuelve a la vez el "6/8" (el ritmo va en las duraciones) y el "no suena a tonada"
  // (es una melodía fija que retorna). Encima de esto corre expresar() → adornos/agógica.
  // Grados: 1=tónica … 7=7ª (sobre la escala VIVA del género, normalmente dórica), 8=octava.
  // Cada tonada = 4 compases [A1, A2, B1, B2]; la B sube de registro (el "turn") y cierra en 1.
  // Cada tonada = 4 compases [A1, A2, B1, B2]; cada compás = pares [grado, duración] que suman 16
  // (la rejilla). La MUSICALIDAD vive en el ritmo: los compases de respuesta (A2/B2) cierran con
  // una NOTA LARGA (la cadencia que respira), y el ritmo VARÍA entre compases (no es un patrón
  // idéntico repetido, que sonaba a secuenciador). El jig mantiene el vaivén ternario (grupos de
  // 3+2+3) y el reel su corriente de corcheas, pero con frase: arranque con motivo, cierre con aliento.
  const JIG_TUNES = [
    // "subida y respuesta": A arranca rodando y abre en una nota tenida; B gira arriba y cierra en tónica.
    [[[1, 3], [2, 2], [3, 3], [5, 3], [4, 2], [3, 3]],
     [[2, 3], [3, 2], [4, 3], [3, 3], [2, 5]],
     [[5, 3], [6, 2], [5, 3], [6, 3], [5, 2], [7, 3]],
     [[6, 3], [5, 2], [4, 3], [3, 3], [1, 5]]],
    // "rueda" circular en torno a la tónica (sabor slip/jig de baile)
    [[[1, 3], [1, 2], [2, 3], [3, 3], [2, 2], [1, 3]],
     [[3, 3], [4, 2], [5, 3], [4, 3], [3, 5]],
     [[5, 3], [5, 2], [6, 3], [5, 3], [4, 2], [5, 3]],
     [[4, 3], [3, 2], [2, 3], [3, 3], [1, 5]]],
    // "doble tónica" (ancla fuerte de jig irlandés, mucho retorno a 1)
    [[[1, 3], [2, 2], [1, 3], [3, 3], [2, 2], [1, 3]],
     [[4, 3], [3, 2], [2, 3], [4, 3], [3, 5]],
     [[5, 3], [4, 2], [5, 3], [6, 3], [5, 2], [4, 3]],
     [[3, 3], [2, 2], [4, 3], [2, 3], [1, 5]]],
    // GESTOS DE CLÁSICOS DE SESIÓN (dominio público, oído 07-06 "no suenan muy
    // celtas / mismos ritmos" — 3 tonadas inventadas no bastaban):
    // "a lo Kesh Jig": arranque en la tónica repetida que sube rodando y abre.
    [[[1, 3], [1, 2], [2, 3], [3, 3], [4, 2], [5, 3]],
     [[6, 3], [5, 2], [6, 3], [8, 3], [6, 5]],
     [[8, 3], [8, 2], [7, 3], [8, 3], [6, 2], [5, 3]],
     [[4, 3], [3, 2], [2, 3], [3, 3], [1, 5]]],
    // "a lo Morrison's": los saltos grandes tónica↔quinta que hacen botar el jig.
    [[[1, 3], [5, 2], [1, 3], [1, 3], [5, 2], [1, 3]],
     [[4, 3], [3, 2], [2, 3], [4, 3], [2, 5]],
     [[1, 3], [2, 2], [3, 3], [5, 3], [6, 2], [8, 3]],
     [[7, 3], [5, 2], [4, 3], [3, 3], [1, 5]]],
    // "a lo Swallowtail": el rebote en nota repetida (quinta-segunda-segunda).
    [[[5, 3], [2, 2], [2, 3], [5, 3], [2, 2], [2, 3]],
     [[4, 3], [4, 2], [3, 3], [4, 3], [5, 5]],
     [[8, 3], [8, 2], [7, 3], [8, 3], [5, 2], [5, 3]],
     [[4, 3], [3, 2], [2, 3], [3, 3], [1, 5]]],
    // "a lo Banish Misfortune": la caída rodada desde la octava, muy irlandesa.
    [[[8, 3], [7, 2], [6, 3], [5, 3], [4, 2], [3, 3]],
     [[5, 3], [4, 2], [3, 3], [2, 3], [1, 5]],
     [[5, 3], [6, 2], [8, 3], [6, 3], [5, 2], [4, 3]],
     [[3, 3], [2, 2], [3, 3], [2, 3], [1, 5]]],
    // "a lo Out on the Ocean": tríadas que ruedan (1-3-5) abriéndose de registro.
    [[[1, 3], [3, 2], [5, 3], [3, 3], [1, 2], [3, 3]],
     [[2, 3], [4, 2], [6, 3], [4, 3], [2, 5]],
     [[8, 3], [7, 2], [6, 3], [5, 3], [6, 2], [8, 3]],
     [[5, 3], [4, 2], [3, 3], [2, 3], [1, 5]]],
  ];
  const REEL_TUNES = [
    // corriente de corcheas conjuntas con cadencia tenida — el alma del reel
    [[[1, 2], [2, 2], [3, 2], [2, 2], [3, 2], [4, 2], [5, 2], [4, 2]],
     [[3, 2], [4, 2], [5, 2], [4, 2], [3, 2], [2, 2], [1, 4]],
     [[5, 2], [6, 2], [5, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2]],
     [[7, 2], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [1, 4]]],
    // con saltos de 3ª dórica de arranque (sabor reel escocés) y cierre abierto en 5
    [[[1, 2], [3, 2], [2, 2], [1, 2], [5, 2], [4, 2], [3, 2], [2, 2]],
     [[3, 2], [2, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 4]],
     [[5, 2], [4, 2], [5, 2], [6, 2], [5, 2], [4, 2], [3, 2], [4, 2]],
     [[3, 2], [4, 2], [3, 2], [2, 2], [3, 2], [2, 2], [1, 4]]],
    // "a lo Drowsy Maggie": el riff de pedal grave→quinta machacona, puro empuje.
    [[[1, 2], [5, 2], [5, 2], [4, 2], [5, 2], [8, 2], [7, 2], [5, 2]],
     [[1, 2], [5, 2], [5, 2], [4, 2], [5, 2], [4, 2], [3, 4]],
     [[8, 2], [9, 2], [8, 2], [7, 2], [8, 2], [5, 2], [7, 2], [8, 2]],
     [[9, 2], [8, 2], [7, 2], [5, 2], [4, 2], [3, 2], [1, 4]]],
    // "a lo Silver Spear": la corriente DESCENDENTE fluida desde la octava.
    [[[8, 2], [7, 2], [6, 2], [5, 2], [6, 2], [5, 2], [4, 2], [3, 2]],
     [[4, 2], [5, 2], [4, 2], [3, 2], [2, 2], [3, 2], [1, 4]],
     [[5, 2], [6, 2], [8, 2], [8, 2], [9, 2], [8, 2], [6, 2], [5, 2]],
     [[6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [3, 2], [1, 4]]],
    // "a lo Cooley's": pedal en la quinta con vueltas — el reel de Em de toda sesión.
    [[[1, 2], [5, 2], [5, 2], [5, 2], [1, 2], [5, 2], [4, 2], [5, 2]],
     [[4, 2], [3, 2], [2, 2], [3, 2], [4, 2], [2, 2], [1, 4]],
     [[8, 2], [7, 2], [8, 2], [9, 2], [8, 2], [7, 2], [5, 2], [7, 2]],
     [[8, 2], [5, 2], [4, 2], [5, 2], [3, 2], [2, 2], [1, 4]]],
    // "a lo Maid Behind the Bar": corriente conjunta que sube por grados — el reel de sesión.
    [[[3, 2], [2, 2], [1, 2], [3, 2], [5, 2], [3, 2], [5, 2], [6, 2]],
     [[5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [2, 2], [3, 4]],
     [[5, 2], [6, 2], [8, 2], [6, 2], [5, 2], [6, 2], [8, 2], [9, 2]],
     [[8, 2], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [1, 4]]],
    // "a lo reel de concurso": los arpegios de tríada que saltan — brillante, muy fiddle.
    [[[1, 2], [3, 2], [5, 2], [8, 2], [5, 2], [3, 2], [2, 2], [1, 2]],
     [[2, 2], [4, 2], [6, 2], [4, 2], [3, 2], [2, 2], [1, 4]],
     [[8, 2], [5, 2], [8, 2], [9, 2], [8, 2], [7, 2], [6, 2], [5, 2]],
     [[6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [3, 2], [1, 4]]],
  ];

  // Grado de escala (1-based) → pitch MIDI, sobre la escala viva y ACOTADO al registro cálido.
  // La tónica se normaliza a [55,64] (G3-E4) en CUALQUIER dirección: así el cuerpo de la tonada
  // queda en A4-D5 y el "turn" (octava) no pasa de ~D5/E5 → ni el fiddle ni el chanter chillan,
  // independientemente de dónde caiga la tónica de la canción.
  function gradoAPitch(grado, intervals, tonic) {
    const esc = (Array.isArray(intervals) && intervals.length) ? intervals : [0, 2, 3, 5, 7, 9, 10];
    const i = Math.max(0, Math.round(grado) - 1);
    const octava = Math.floor(i / esc.length) * 12;
    let base = Number(tonic) || 62;
    while (base < 55) base += 12;
    while (base > 64) base -= 12;
    return base + octava + esc[i % esc.length];
  }

  // Lo que la canción está transpuesta ahora mismo sobre su tónica de casa (el lift del medley, la modulación del AutoDJ).
  function levantadaDelTono() {
    return window.KeyModulation.tonicaViva(0) - (Number((window.state || {}).autoComposerPhraseRoot) || 0);
  }

  // Acento por posición: en 6/8 los pulsos fuertes son los steps 0 y 8 (los dos negra-con-puntillo);
  // en 4/4, 0 y 8 fuertes, 4 y 12 medios. El relieve dinámico es lo que da "pulso vivo" al baile.
  function velPorOnset(onset, spb) {
    const pos = ((Number(onset) || 0) % (Number(spb) || 16) + (Number(spb) || 16)) % (Number(spb) || 16);
    if (pos === 0) return 106;
    if (pos === 8) return 98;
    if (pos % 4 === 0) return 88;
    return 78;
  }

  // Genera las notas de tonada para los compases del clip. Devuelve null si no procede
  // (aire libre, 5/8, o plantillas desactivadas) → se conserva la melodía del n-gram.
  function generarTune(clipStartBar, clipBars, spb) {
    const m = celtaMeter();
    if (m === 'free' || m === '5/8') return null;            // el aire y el zortziko NO se plantillan
    // El slip jig tampoco: las plantillas son de jig (6/8) y de reel (4/4), y en 9/8 cualquiera de las dos vuelve a
    // meter dos pulsos contra tres. Su melodía es la tonada real de 9/8 del banco de sesión o la del modelo slipjig.
    if (m === '9/8') return null;
    // Las plantillas AABB dan identidad de "tonada", pero si sustituyen SIEMPRE al
    // n-gram tapan los pools reales celtic-irlandes/escoces/jig y el oído recibe las
    // mismas 2-3 melodías. Por defecto solo algunas canciones usan plantilla; el resto
    // conserva la melodía aprendida y recibe expresión/ornamentos celtas abajo.
    // A/B: window.CELTA_TUNE_TEMPLATE_CHANCE=1 fuerza el comportamiento anterior.
    // Reparto por TIPO de receta (oído 07-06: "melodías sin mucho sentido" —
    // el 65% de canciones con modelo crudo dejaba a las DANZAS sin estructura
    // de tonada): las danzas rápidas se apoyan en la plantilla AABB, que ES la
    // forma del reel/jig; el material del modelo queda para el resto.
    // Subido 0.6→0.72 (petición "los violines no suenan a melodías irlandesas"):
    // el n-gram "celta estadístico" NO suena a tonada reconocible; con el pool
    // ampliado (8 jigs / 7 reels de clásicos de sesión) las plantillas dan
    // variedad de sobra, así que dominan las tonadas de verdad en las danzas.
    const recetaTC = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    const esDanzaTC = recetaTC && !recetaTC.calma && (Number(recetaTC.energy) || 1) >= 1.0;
    const templateChance = Number.isFinite(Number(window.CELTA_TUNE_TEMPLATE_CHANCE))
      ? Math.max(0, Math.min(1, Number(window.CELTA_TUNE_TEMPLATE_CHANCE)))
      : (esDanzaTC ? 0.72 : 0.35);
    const recipeKey = `${recipeName()}|${subgenero()}|${m}`;
    const songIdForGate = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    // POR CANCIÓN, NO POR CLIP: con la semilla del clip en el sorteo unos clips tocaban la plantilla y sus vecinos el
    // modelo, y la forma AABB salía a trozos. La tonada se elige por canción (abajo); si la canción la toca, la toca entera.
    const gate = hash100(hashString32(recipeKey) ^ songIdForGate, 17) / 100;
    if (gate >= templateChance) return null;
    // Las plantillas son tonadas IRLANDESAS/ESCOCESAS de sesión: para bretón y vasco
    // son identidad AJENA (un an-dro tocando un reel de Sligo, una trikitixa un jig —
    // auditoría 07-17). Esas culturas usan su modelo n-gram + expresión celta; sus
    // plantillas propias (an-dro/gavotte/zortziko) quedan pendientes de ingest.
    const subTune = subgenero();
    if (subTune === 'breton' || subTune === 'vasco') return null;
    const esJig = m === '6/8';
    const pool = esJig ? JIG_TUNES : REEL_TUNES;
    // La tonada se elige por CANCIÓN (autoComposerSongCounter), ESTABLE toda la pieza → recurre y
    // es reconocible, y la parte A y la B salen de la MISMA tonada (antes se elegía por clip → cada
    // clip cogía otra tonada: A y B de tonadas distintas = "el turn suena desconectado"). El `seed`
    // por-clip se reserva para la VARIACIÓN de adornos vuelta a vuelta (en expresar), no para elegir.
    const songId = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const intervals = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    // EL LIFT SUBE LA TONADA, NO LA CAMBIA DE OCTAVA: el registro se decide con la tónica de casa y el lift se suma
    // después. Con la tónica viva dentro de gradoAPitch, Mi+2 cruzaba el borde de [55,64] y el set caía diez semitonos.
    const raizDeCasa = Number((window.state || {}).autoComposerPhraseRoot) || 62;
    const levantada = levantadaDelTono();
    const gradoEnTono = (grado) => gradoAPitch(grado, intervals, raizDeCasa) + levantada;
    const factor = (Number(spb) || 16) / 16;                 // re-escala el ritmo si la rejilla no es 16
    // SET/MEDLEY: cada CELTA_SET_BARS (def 16) compases la sesión CAMBIA de tonada (recurre varias
    // vueltas AABB y luego otra del pool) → un "set" encadenado como en una sesión. El último compás
    // del set lleva un LEAD-IN (carrerilla ascendente) que anuncia y lanza la tonada siguiente.
    const SETLEN = Math.max(4, Math.round(Number(window.CELTA_SET_BARS) || 16));
    const notas = [];
    for (let b = 0; b < Math.max(1, clipBars); b += 1) {
      const barAbs = clipStartBar + b;
      const setIdx = Math.floor(barAbs / SETLEN);
      const tune = pool[(songId + setIdx) % pool.length];
      const posAABB = ((barAbs % 4) + 4) % 4;                // 0,1 = A ; 2,3 = B (AABB de 4 compases)
      const tbar = tune[posAABB];
      const esInicioB = posAABB === 2;                       // primer compás de la parte B (el turn)
      const esUltimoCompasSet = ((barAbs % SETLEN) === (SETLEN - 1)); // anuncia el cambio de tonada
      const barOffset = b * (Number(spb) || 16);
      const notasBarStart = notas.length;
      let step = 0;
      for (let k = 0; k < tbar.length; k += 1) {
        const grado = tbar[k][0];
        const durRaw = tbar[k][1];
        const onset = barOffset + Math.round(step * factor);
        const dur = Math.max(1, Math.round(durRaw * factor));
        const vel = velPorOnset(step, spb);
        if (esInicioB && k === 0 && dur >= 3) {
          // PICKUP al turn: anacrusa ascendente (2 graces) que CONECTA el salto de registro A→B
          // (antes "brusco/desconectado"). Sube hacia la 1ª nota de la B = el "lead-in" de sesión.
          const g = Math.max(1, Math.round(factor));
          notas.push(mkNota(gradoEnTono(grado - 2), onset, g, Math.round(vel * 0.5)));
          notas.push(mkNota(gradoEnTono(grado - 1), onset + g, g, Math.round(vel * 0.62)));
          notas.push(mkNota(gradoEnTono(grado), onset + 2 * g, Math.max(1, dur - 2 * g), vel));
        } else {
          // CADENCIA que respira: la última nota larga del compás de respuesta (A2/B2) tapera suave
          // (menos golpe) → el final de frase no llega "abrupto", se posa.
          const esCadencia = (k === tbar.length - 1) && durRaw >= 4;
          notas.push(mkNota(gradoEnTono(grado), onset, dur, esCadencia ? Math.round(vel * 0.8) : vel));
        }
        step += durRaw;
      }
      // LEAD-IN DE SET: en el último compás del set, la 2ª mitad se sustituye por una carrerilla
      // ASCENDENTE de corcheas (grados 5-6-7-8) que sube hacia la tónica → anuncia y "lanza" la
      // tonada siguiente, como el lead-in con que los músicos irlandeses encadenan tonadas.
      if (esUltimoCompasSet) {
        const mitad = barOffset + Math.round((Number(spb) || 16) / 2);
        for (let j = notas.length - 1; j >= notasBarStart; j -= 1) {
          if ((Number(notas[j].startStep) || 0) >= mitad) notas.splice(j, 1);   // libera la 2ª mitad
        }
        const pasosRun = 4;
        const durRun = Math.max(1, Math.round(((Number(spb) || 16) / 2) / pasosRun));
        for (let r = 0; r < pasosRun; r += 1) {
          notas.push(mkNota(gradoEnTono(5 + r), mitad + r * durRun, durRun, Math.min(112, 90 + r * 4)));
        }
      }
    }
    return notas.length >= 2 ? notas : null;
  }

  // API: muta midiClip.notes si el género es celta.
  function applyCeltaIdiom(midiClip, opts) {
    opts = opts || {};
    if (!esGeneroCelta(opts.genre)) return;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    const spb = Number(opts.stepsPerBar) || 16;
    const seed = Math.abs(Math.round(Number(opts.seed) || 0)) % 1000;
    // Compás absoluto del clip → rol de frase (pregunta/respuesta) para la cadencia de tonada.
    const barIndex = Math.max(0, Math.round(Number(opts.barIndex) || 0));
    // SOLO ADORNOS (idiomas cruzados): el roll celta sobre la melodía de OTRO género. Ni tonada, ni registro de fiddle,
    // ni arcadas, ni cadencia: la línea es de ese género y el cruce solo le pone las gracias. barIndex varía el sorteo.
    if (opts.soloOrnamentos === true) {
      const enOrden = midiClip.notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      midiClip.notes = adornarNotas(enOrden, seed + barIndex, snapEscalaViva(), false);
      return;
    }
    let notas = midiClip.notes;
    // PLANTILLA DE TONADA (default ON): reemplaza la melodía del n-gram por una tonada
    // idiomática con el ritmo correcto (jig 6/8 / reel) y forma AABB. El aire libre y el
    // zortziko quedan exentos (generarTune devuelve null) → conservan la melodía libre.
    // El nº de compases del clip se deduce del step más alto (la rejilla del clip).
    const maxStep = notas.reduce((mx, x) => Math.max(mx, Number(x.startStep) || 0), 0);
    const clipBars = Math.max(1, Math.floor(maxStep / spb) + 1);
    // TUNE REAL (celtic-tune-bank): si el clip ya trae un tune tradicional real, NO lo
    // pisamos con la plantilla sintética — solo le aplicamos la EXPRESIÓN (ornamentos/
    // dinámica/ligado de abajo), que es lo que le da estilo de fiddle.
    // __phraseReal es el mismo caso (2026-08-17): una frase REAL del PhraseBank (o del
    // corpus de palimpsesto) llegaba aquí y se le generaba una tonada sintética ENCIMA.
    // El sello se escribía en tres sitios prometiendo justo esto y no lo leía nadie.
    // Solo bloquea la REGENERACIÓN; la expresión (ornamentos/dinámica) se sigue aplicando.
    const traeMelodiaReal = midiClip.__tuneReal || midiClip.__phraseReal;
    // EL ZORTZIKO TIENE SU TONADA (03-10, tonada-de-zortziko.js): una que nace en 5/8, aunque el clip
    // traiga una tonada real (las del banco son irlandesas y escocesas, en 4/4 o 6/8).
    const enZortziko = zortziko58On() && celtaMeter() === '5/8' && typeof celtaMeter.tonadaDeZortziko === 'function';
    const tonadaVasca = enZortziko ? celtaMeter.tonadaDeZortziko(barIndex, clipBars, spb,
      (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null,
      Number((window.state || {}).autoComposerPhraseRoot) || 62,
      (pitch, paso, pasos, fuerza) => mkNota(pitch + levantadaDelTono(), paso, pasos, fuerza)) : null;
    const tuneNotas = tonadaVasca || (traeMelodiaReal ? null : generarTune(barIndex, clipBars, spb));
    // Marca para que refresh-managed-clip-midi SALTE el viejo CELTA_TUNE_REPEAT (+5 turn por
    // periodo 16): era un parche para dar forma AABB al n-gram; la plantilla ya la trae.
    midiClip.__celtaTuned = !!tuneNotas;
    if (tuneNotas) notas = tuneNotas;
    // Re-cuantización a 6/8/5/8: EXPERIMENTAL (mangleaba la tonada real) → OFF (CELTA_IDIOM inlineado el 2026-10-24).
    if (celtaIdiomOn()) {
      const m = celtaMeter();
      if (m === '5/8') notas = retimear(notas, spb, SKELETON_58, FUERTES_58);
      else if (m === '6/8') notas = retimear(notas, spb, SKELETON_68, FUERTES_68);
    } else if (zortziko58On() && celtaMeter() === '5/8' && !tonadaVasca) {
      notas = aRejillaDe58(notas, spb); // el zortziko, en sus 10 semicorcheas (03-10); su tonada ya nace ahí
    }
    // EXPRESIÓN (default ON): la vidilla (encaje en escala + ligado + dinámica + adornos).
    if (notas.length >= 3) notas = expresar(notas, seed, barIndex, spb, midiClip.__tuneReal === true, opts.medianaDeLaTonada);
    if (enZortziko && typeof celtaMeter.limpiarColisiones58 === 'function') notas = celtaMeter.limpiarColisiones58(notas, spb); // adorno y nota en la misma semicorchea de 5/8: queda la nota
    // DIRECTOR DE COMPÁS (07-30, el mismo que validó el oído en flamenco), pero aquí con la
    // mano MUY floja y a propósito. Un reel o un jig SON una corriente continua de corcheas:
    // esa es la esencia de la sesión irlandesa, y adelgazarla es exactamente el error que ya
    // se cometió con la re-cuantización experimental ("suena fatal / rompe la esencia", por
    // eso CELTA_IDIOM quedó fijo en OFF). Además la tonada puede ser REAL (celtic-tune-bank),
    // y a una tonada tradicional no se le quitan notas.
    //
    // Entonces, ¿para qué el director aquí? Para dos cosas que no tocan el contorno:
    //   · el RELIEVE dinámico sobre los pulsos del compás (el "pulso vivo" del baile), y
    //   · publicar los ataques fuertes para que el bouzouki/la guitarra dejen hueco al
    //     fiddle en vez de rasgar encima.
    // El tope va deliberadamente ALTO (12 ataques por compás: un reel de corcheas tiene 8,
    // un jig 6) para que solo recorte compases patológicamente llenos —los que salen del
    // apilado de adornos— y jamás la tonada. Un tune real conserva sus notas: la marca
    // __tuneReal sube el tope todavía más.
    if ((typeof window.aplicarDirectorDeCompas === 'function')
        && Array.isArray(notas) && notas.length >= 4) {
      const m = celtaMeter();
      // Pulsos del compás: 6/8 y 5/8 tienen sus fuertes propios; el reel/polca en 4/4 apoya
      // en las cuatro negras (los cuatro, no dos: en un reel el 2 y el 4 no son "débiles").
      const acentos = m === '6/8' ? [...FUERTES_68] : (m === '9/8' ? [...FUERTES_98] : (m === '5/8' ? [...FUERTES_58] : [0, 4, 8, 12]));
      // El aire libre (sean-nós, lament) no tiene compás al que apoyarse: sin acentos el
      // director se apaga solo, que es lo correcto — un aire es rubato por definición.
      const dirigidas = (m === 'free') ? notas : window.aplicarDirectorDeCompas(notas, {
        acentos,
        stepsPerBar: spb,
        startBar: barIndex,
        seed,
        maxAtaques: midiClip.__tuneReal ? 14 : 12,
        respiracionFinal: 2,      // el aire del cierre es corto: la sesión no se para
        penalizaGracia: 3,        // cortes y rolls son la firma del fiddle: casi no se tocan
        penalizaFueraDeAcento: 2, // la corriente de corcheas ENTRE pulsos es el estilo
      });
      if (dirigidas && dirigidas.length) notas = dirigidas;
    }
    if (notas && notas.length) midiClip.notes = notas;
  }

  // BODHRÁN/PANDERO por compás y sub-género; reemplaza el patrón por defecto (caótico para
  // celta). Aire/sean-nós → SIN percusión (aire lento). Vasco → pandero (sin caja de rock).
  function applyCeltaDrums(state) {
    state = state || window.state;
    if (!state || !state.patterns) return;
    if (!esGeneroCelta(state.autoComposerGenre)) return;
    const bloqueado = (t) => state.lockedTracks && typeof state.lockedTracks.has === 'function' && state.lockedTracks.has(t);
    const set = (track, lista, fuertes, velFuerte, velFlojo) => {
      const arr = state.patterns[track];
      if (!Array.isArray(arr) || bloqueado(track)) return;
      const steps = new Set(lista);
      for (let i = 0; i < 16; i += 1) arr[i] = steps.has(i);
      const vel = state.patternVelocities && state.patternVelocities[track];
      if (Array.isArray(vel)) {
        for (let i = 0; i < 16; i += 1) vel[i] = steps.has(i) ? (fuertes.has(i) ? velFuerte : velFlojo) : 0;
      }
      if (typeof window.syncPatternToBank === 'function') { try { window.syncPatternToBank(track); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
    };
    // El BODHRÁN/PANDERO toca el 6/8 (esqueleto ternario) SIEMPRE, aunque el re-tiempo del LEAD siga
    // off: el groove de percusión es INDEPENDIENTE de la re-cuantización de la tonada (que es lo que
    // destrozaba la melodía entrenada, por eso el idioma del LEAD sigue experimental — celtaIdiomOn).
    // Antes se aplanaba a 4/4 acoplado a ese flag → jig/muiñeira sonaban en 4/4 ("no es un jig sin su
    // vaivén 6/8"). Ahora el pandero da el LILT ternario y el lead toca su tonada. El 'free' (aire
    // gaélico) mantiene su "sin percusión". Revertir a 4/4: window.CELTA_68_DRUMS = false.
    let m = celtaMeter();
    // 6/8: el bodhrán ternario va SIEMPRE (la plantilla del lead encaja con SKELETON_68 el ~72% y el
    // resto es un desajuste leve tolerable). 5/8 (zortziko): el lead NUNCA se re-tiempa (generarTune=null),
    // así que el pandero aksak 2+3 chocaría con la tonada par en TODOS los temas → solo se mantiene si el
    // re-tiempo del lead está ON (celtaIdiomOn); si no, cae a 4/4. Revertir 6/8: window.CELTA_68_DRUMS=false.
    // 03-10: con ZORTZIKO_58 (def ON) la melodía también va en 5/8, así que el pandero 2+3 ya no choca.
    if ((window.CELTA_68_DRUMS === false && m === '6/8') || (m === '5/8' && !celtaIdiomOn() && !zortziko58On())) m = '4/4';
    const esVasco = subgenero() === 'vasco';
    if (m === 'free') {
      // Aire lento (gaélico): sin percusión.
      set('kick', [], new Set(), 0, 0);
      set('snare', [], new Set(), 0, 0);
      set('hihat', [], new Set(), 0, 0);
      if (Array.isArray(state.patterns.clap)) set('clap', [], new Set(), 0, 0);
      return;
    }
    // VELOCIDADES DEL TIPPER/CAJA subidas (medido 07-05, "batería ENTERRADA
    // 31.5dB bajo la música"): el synth del hat COLAPSA por debajo de ~0.2 de
    // velocity FINAL (hat a 0.16 → pico 0.010 = −40dB) y la cadena
    // velocity_patrón × arco_de_sección × volumen_de_canal (~0.58) dejaba los
    // 0.34-0.6 de antes justo en esa zona muerta. El tipper es el 65% del
    // groove celta → el kit entero desaparecía. Los acentos (kick) estaban sanos.
    // VARIANTE POR CANCIÓN (medido: drums=1 en eval:variety — el bodhrán de un
    // reel era idéntico al del siguiente): 3 sabores de tipper por metro,
    // elegidos por canción y publicados en autoComposerSongDrumVariant.
    // AMPLIACIÓN 2026-07-27: con 3 sabores, el audit de variedad daba 3 patrones
    // distintos en 8 canciones (BASE-REPETIDA) — el bodhrán se repetía cada 3 temas.
    // Ahora 6, y el módulo se DERIVA del array en vez de ir clavado a 3, para que
    // añadir un sabor más no exija tocar tres sitios.
    const TIPPER_44 = [
      [0, 2, 4, 6, 8, 10, 12, 14],      // corrido clásico
      [0, 2, 4, 8, 10, 12],             // aireado (respira en 6/14)
      [0, 3, 4, 8, 11, 12],             // galopado (empuje de jig en 4/4)
      [0, 2, 3, 4, 6, 8, 10, 12, 14],   // triplete: doble golpe de muñeca en el 3
      [0, 4, 8, 12],                     // abierto: solo los pulsos, para aires lentos
      [0, 2, 4, 6, 7, 8, 10, 12, 14, 15], // denso con anticipación al compás siguiente
    ];
    const TIPPER_68 = [
      SKELETON_68,                       // completo [0,3,5,8,11,13]
      [0, 3, 8, 11],                     // aireado
      [0, 2, 3, 5, 8, 10, 11, 13],       // rodado
      [0, 3, 6, 8, 11, 14],              // jig marcado: un golpe por pulso de tres
      [0, 5, 8, 13],                     // sincopado: esquiva los pulsos fuertes
      [0, 2, 3, 5, 6, 8, 10, 11, 13, 14], // muy denso, para los cierres de set
    ];
    const SABORES_TIPPER = Math.min(TIPPER_44.length, TIPPER_68.length);
    const varDrum = Math.abs(Number(state.autoComposerSongCounter) || 0) % SABORES_TIPPER;
    // ANTI-MONOTONÍA DE LA PANDEIRETA (feedback "el pandero suena muy monótono, no se toca así"):
    // antes el tipper era el MISMO patrón cada compás (varDrum constante por canción). La pandeireta
    // real varía y mete REPIQUES (ruedas). Ahora el sabor rota por COMPÁS y cada 4º compás entra un
    // repique de semicorcheas.
    const compasCelta = Math.floor((Number(state.playbackStepCounter) || 0) / 16);
    const panderoVaria = true;
    let tipperIdx = panderoVaria ? (((varDrum + compasCelta) % SABORES_TIPPER) + SABORES_TIPPER) % SABORES_TIPPER : varDrum;
    // AABB EN LA BASE (Lote 3): la tonada gira A→B (el "turn") cada 2 compases pero la
    // base no se enteraba — el bodhrán tocaba igual la pregunta que la respuesta. En la
    // parte B el tipper cambia de sabor y el backbeat sube un punto: el oído nota el
    // giro sin que cambie el esqueleto del compás. (posAABB: 0,1=A / 2,3=B, como el lead.)
    const parteBCelta = ((compasCelta % 4) + 4) % 4 >= 2;
    if (parteBCelta && panderoVaria) tipperIdx = (tipperIdx + 1) % SABORES_TIPPER;
    const esRepique = panderoVaria && (compasCelta % 4 === 3); // el "rueda" de cierre de frase
    const TIPPER_44_REPIQUE = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15]; // semicorcheas densas
    const TIPPER_68_REPIQUE = [0, 2, 3, 5, 6, 8, 9, 11, 13];
    state.autoComposerSongDrumVariant = 'celta-' + CELTA_SABORES_TIPPER[varDrum];
    if (m === '6/8') {
      set('kick', [0, 8], FUERTES_68, 0.92, 0.7);
      if (esVasco) {
        // TXALAPARTA (arin-arin/fandango): las dos tablas ALTERNAN — Lo (kick) en los
        // pulsos, Hi (hihat) SOLO en las corcheas intermedias → el "ttakun" interlocking
        // real, sin golpes Lo+Hi simultáneos (que era lo que hacía el patrón de bodhrán).
        set('hihat', [3, 5, 11, 13], FUERTES_68, 0.88, 0.6);
        set('snare', [], FUERTES_68, 0.55, 0.55);
      } else {
        set('hihat', esRepique ? TIPPER_68_REPIQUE : TIPPER_68[tipperIdx], FUERTES_68, 0.9, 0.55);
        set('snare', [3, 11], FUERTES_68, parteBCelta ? 0.74 : 0.68, 0.55);
      }
    } else if (m === '9/8') {
      // SLIP JIG (2026-10-16): el bodhrán en TRES pulsos, como la tonada. Golpe grave en el 1 y en el 3 (el «down»
      // del tercer pulso empuja a la barra), tono alto en el 2: los tres pulsos se distinguen sin que ninguno sea
      // backbeat. El tipper rota por compás igual que en 4/4 y 6/8.
      const TIPPER_98 = [
        SKELETON_98,                                  // las nueve corcheas
        [0, 4, 5, 9, 11, 14],                         // aireado: pulso + tercera corchea de cada grupo
        [0, 2, 4, 5, 9, 11, 14],                      // rodado en el primer pulso
        [0, 5, 7, 11, 12],                            // marcado: pulso + la corchea que lo sigue
        [0, 5, 11],                                   // abierto: solo los pulsos
        [0, 2, 3, 4, 5, 7, 9, 11, 12, 13, 14],        // denso, para los cierres de set
      ];
      const TIPPER_98_REPIQUE = [0, 1, 2, 4, 5, 7, 9, 10, 11, 12, 14, 15];
      set('kick', [0, 11], FUERTES_98, 0.92, 0.72);
      set('hihat', esRepique ? TIPPER_98_REPIQUE : TIPPER_98[tipperIdx % TIPPER_98.length], FUERTES_98, 0.9, 0.55);
      set('snare', [5], FUERTES_98, parteBCelta ? 0.72 : 0.66, 0.55);
    } else if (m === '5/8') {
      // Zortziko vasco con TXALAPARTA: Lo (kick) en los pulsos 0 y 6; Hi (hihat) en las
      // corcheas INTERMEDIAS → las dos tablas se alternan (no se solapan) = el txalaparta
      // real. Sin caja (no es un kit). (Patrón idéntico para no-vasco, que no llega aquí.)
      set('kick', [0, 6], FUERTES_58, 0.9, 0.66);
      set('hihat', esVasco ? [3, 10, 13] : SKELETON_58, FUERTES_58, 0.86, 0.58);
      set('snare', [], FUERTES_58, 0.55, 0.55);
    } else {
      // 4/4 DESDOBLADO por receta/subgénero (auditoría 07-17: ~13 recetas compartían
      // EXACTAMENTE el mismo esqueleto kick[0,8]/snare[4,12] → "siempre parece la misma
      // canción"). El tipper rotatorio se conserva donde es idiomático (reel); las demás
      // caras tienen su figura propia.
      const strong44 = new Set([0, 8]);
      const receta44 = recipeName();
      if (/polca/.test(receta44)) {
        // POLCA: oom-pah — bombo en los pulsos y pandero SOLO al contratiempo (el "pah").
        set('kick', [0, 8], strong44, 0.92, 0.7);
        set('hihat', [2, 6, 10, 14], strong44, 0.85, 0.6);
        set('snare', esVasco ? [] : [4, 12], strong44, 0.62, 0.5);
      } else if (/pipe-march|highland/.test(receta44)) {
        // MARCHA DE GAITA escocesa: pulso marcial a negras + caja que redobla y conduce.
        set('kick', [0, 4, 8, 12], strong44, 0.9, 0.74);
        set('hihat', esRepique ? TIPPER_44_REPIQUE : [0, 2, 4, 6, 8, 10, 12, 14], strong44, 0.82, 0.5);
        set('snare', [4, 10, 12, 14], new Set([4, 12]), 0.68, 0.5);
      } else if (/strathspey/.test(receta44)) {
        // STRATHSPEY: espacioso y punteado (el snap Lombard) — caja DESPLAZADA (6/14),
        // tipper con huecos que dejan respirar el puntillo del fiddle.
        set('kick', [0, 8], strong44, 0.9, 0.68);
        set('hihat', [0, 3, 4, 8, 11, 12], strong44, 0.84, 0.52);
        set('snare', [6, 14], strong44, 0.66, 0.52);
      } else if (subgenero() === 'breton') {
        // FEST-NOZ bretón (an-dro/gavotte/plinn): pulso HIPNÓTICO a negras SIN backbeat
        // (la danza en cadena no acentúa 2 y 4) + llamada seca en el 16º que encadena.
        set('kick', [0, 4, 8, 12], strong44, 0.88, 0.72);
        set('hihat', [0, 3, 4, 7, 8, 11, 12, 15], strong44, 0.8, 0.5);
        set('snare', [14], strong44, 0.6, 0.5);
      } else {
        // REEL (default 4/4): bombo en los 2 pulsos, tipper continuo, caja floja pero
        // AUDIBLE (backbeat de bodhrán, no caja de rock).
        set('kick', [0, 8], strong44, 0.92, 0.7);
        set('hihat', esRepique ? TIPPER_44_REPIQUE : TIPPER_44[tipperIdx], strong44, 0.9, 0.55);
        set('snare', esVasco ? [] : [4, 12], strong44, parteBCelta ? 0.76 : 0.7, 0.55);
      }
    }
    if (Array.isArray(state.patterns.clap)) set('clap', [], new Set(), 0, 0);
  }
  function applyCelta68Drums(state) { applyCeltaDrums(state); } // compat

  // MEDLEY CON CAMBIO DE TONO (Lote 3 largo): en una sesión real, al encadenar tonadas
  // el set SUBE un tono ("the lift") y la energía pega un salto. El set ya cambia de
  // tonada cada CELTA_SET_BARS (generarTune); ahora las tonadas ALTERNAS suben +2st vía
  // state.autoComposerKeyShift — que la capa de clips ya suma COHERENTEMENTE a todas las
  // raíces (lead/tonada/bajo/accomp, refresh-managed-clip:keyShiftForClip) y el bordón
  // sigue con glide (drone-layer). EXCEPCIÓN idiomática: con GAITA de líder NO se modula
  // (el bordón de la gaita es de tono fijo — como en la realidad); los aires libres
  // tampoco (no son sets).
  let liftCeltaActivo = false;   // solo tocamos keyShift si lo pusimos NOSOTROS
  function applyCeltaVariationTick() {
    const st = window.state;
    if (!st) return;
    const esCelta = esGeneroCelta(st.autoComposerGenre)
      && /^(celtic|celta)$/.test(String(st.autoComposerGenre || '').toLowerCase());
    // ARRASTRE (oído 07-19 "los subgéneros se arrastran"): cualquier salida del medley
    // (cambio de género, receta de gaita, aire) debe DEVOLVER el tono a casa si el lift
    // era nuestro — antes un +2 podía quedarse pegado bajo el bordón fijo de la gaita o
    // colarse en la canción siguiente.
    const soltarLift = () => {
      if (liftCeltaActivo) { st.autoComposerKeyShift = 0; liftCeltaActivo = false; }
    };
    if (!esCelta) { soltarLift(); return; }
    const receta = st.autoComposerSongRecipe || {};
    if (String(receta.lead || '').toLowerCase() === 'bagpipe') { soltarLift(); return; }  // gaita = tono fijo
    if (celtaMeter() === 'free') { soltarLift(); return; }                                // los aires no son sets
    const SETLEN = Math.max(4, Math.round(Number(window.CELTA_SET_BARS) || 16));
    // Compás DESDE EL ARRANQUE DE LA CANCIÓN (no global): con el global, una canción
    // nueva podía nacer ya en set impar → arrancaba transpuesta +2 ("arrastre").
    const inicioCancion = Math.max(0, Number(st.autoComposerSongStartStep) || 0);
    // Reloj musical, el del inicio: con el del cabezal, tras la vuelta de ventana el medley se quedaba
    // sin avanzar de set (cabezal detrás del inicio → compás 0) o repetía las tonadas de cada vuelta.
    const pasoDelCabezal = Number(st.playbackStepCounter) || 0;
    const alPasoMusical = window.normalizarCompasAlRelojMusical?.paso;
    const pasoMusical = alPasoMusical ? alPasoMusical(pasoDelCabezal) : pasoDelCabezal;
    const compasEnCancion = Math.max(0, Math.floor((pasoMusical - inicioCancion) / 16));
    const setIdx = Math.floor(compasEnCancion / SETLEN);
    const shiftObjetivo = (setIdx % 2 === 1) ? 2 : 0;                    // 0, +2, 0, +2…
    if ((Number(st.autoComposerKeyShift) || 0) !== shiftObjetivo) {
      st.autoComposerKeyShift = shiftObjetivo;
      liftCeltaActivo = shiftObjetivo !== 0;
      if (typeof window.autoDjLog === 'function') {
        window.autoDjLog(` [CeltaMedley] set ${setIdx} → lift ${shiftObjetivo > 0 ? '+2st' : 'a casa'}`);
      }
    } else {
      liftCeltaActivo = shiftObjetivo !== 0;
    }
  }
  window.applyCeltaVariationTick = applyCeltaVariationTick;

  window.applyCeltaIdiom = applyCeltaIdiom;
  // La rejilla del 5/8 para quien coloca las notas en el tiempo (get-step-timing) y el acompañamiento (celta-de-clip).
  celtaMeter.rejilla58 = { pasos: PASOS_58, slotDePaso: SLOT_DE_PASO, activo: zortziko58On }; // cuelga de celtaMeter (window.celtaMeter): sin global nuevo
  celtaMeter.posicionCompuesta = posicionCompuesta; // 6/8 y 9/8 con corcheas iguales (get-step-timing); sin global nuevo
  // El remate de cambio de sección: la rueda del tipper en el último pulso, sobre las corcheas de cada compás. Sin
  // backbeat, que el bodhrán no lo tiene. El aire libre no lleva percusión y no remata.
  const REMATE_DE_BODHRAN = { '4/4': [12, 13, 14, 15], '6/8': [10, 11, 13, 14], '9/8': [9, 11, 12, 14], '5/8': [10, 12, 13, 15] };
  celtaMeter.remateDeSeccion = () => {
    const pasos = REMATE_DE_BODHRAN[celtaMeter()];
    return pasos ? { pista: 'hihat', pasos } : null;
  };
  celtaMeter.escribeLaBateria = esGeneroCelta;      // el bodhrán es de este idioma: el fill genérico no lo pisa; sin global nuevo
  window.CELTA_SABORES_TIPPER = CELTA_SABORES_TIPPER;
  window.celtaMeter = celtaMeter;
  window.celtaIs68 = celtaIs68;
  window.applyCeltaDrums = applyCeltaDrums;
  window.applyCelta68Drums = applyCelta68Drums;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[CeltaIdiom] cargado');
})();
