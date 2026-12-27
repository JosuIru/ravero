/**
 * AUTO-COMPOSER — Signature Layers por Género
 *
 * Capa 2 del rediseño compositivo: cada género puede definir una "firma"
 * musical reconocible (303 line en acid, 808 sustain en trap, skank en
 * reggae, wobble en dubstep, arp en trance, etc.) que se mezcla sobre el
 * clip generado por el phrase-composer sin sobreescribir la voz
 * estructural.
 *
 * Cada signature function recibe { plan, scale, barIndex, root } y devuelve
 * un array de 16 entries (null | { midi, velocity, duration?, notes? }).
 * Se aplica SOBRE el clip del motivo en `applySignatureLayer`:
 *   - Si el slot está libre → inyecta la nota de firma
 *   - Si el slot tiene nota del motivo → enriquece con `notes` (poliphonia)
 *
 * API:
 *   window.autoComposerSignatureLayers.get(genreKey)(ctx) → clip[16] | null
 *   window.applySignatureLayer(baseClip, genreKey, plan, scale) → baseClip mutado
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 3 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('signature-layers') : Math.random());

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function clampNote(n, register) {
    const lo = register ? register[0] : 24;
    const hi = register ? register[1] : 96;
    let out = n;
    while (out > hi) out -= 12;
    while (out < lo) out += 12;
    return Math.max(24, Math.min(96, Math.round(out)));
  }

  // Helpers para firmas

  const semitonoDelGrado = (scale, grado) => window.autoComposerPhrasePlan.semitonoDelGradoDeAcorde(scale, Number(grado) || 0);

  function chordTriadAt(plan, scale, barIdx) {
    const prog = plan?.progression?.[barIdx % (plan?.progression?.length || 1)] || { degree: 0, quality: 'min' };
    const planRoot = Number(plan?.root) || 48;
    // EL ACORDE DE LA BANDA, NO UNO PARECIDO (2026-11-02). El grado se leía en la pentatónica, donde el vi
    // caía en otra raíz, y toda calidad salía mayor o menor con quinta justa: el disminuido sonaba con la
    // quinta natural contra quien tocaba la bemol. Grados e intervalos son los del plan de frases.
    const root = planRoot + semitonoDelGrado(scale, prog.degree) + (Number(prog.rootOffset) || 0);
    return window.autoComposerPhrasePlan.getChordIntervalsForQuality(prog.quality).slice(0, 3).map((intervalo) => root + intervalo);
  }

  // Acorde EXTENDIDO (7ª, y 9ª a veces) — el color jazzy que define el stab de
  // deephouse/house real (Rhodes m7/m9); la tríada pelada sonaba a "acorde de
  // ejercicio". 7ª menor sobre quality min, mayor sobre maj; la 9ª entra ~40%
  // (por compás, determinista) para variar el color sin apilar siempre 5 notas.
  function chordExtendedAt(plan, scale, barIdx) {
    const triada = chordTriadAt(plan, scale, barIdx);
    const prog = plan?.progression?.[barIdx % (plan?.progression?.length || 1)] || { quality: 'min' };
    const esMayor = String(prog.quality || 'min').toLowerCase() === 'maj';
    const septima = triada[0] + (esMayor ? 11 : 10);
    const acorde = [...triada, septima];
    if (((barIdx * 7) % 5) < 2) acorde.push(triada[0] + 14); // 9ª: color pleno ~40% de compases
    return acorde;
  }

  // ============================================================
  // SIGNATURE FUNCTIONS POR GENERO
  // Todas devuelven array[16] con entries null o { midi, velocity, duration?, notes? }
  // ============================================================

  // GOLPE POR CARA (2026-08-31) — el patrón se repetía ya en cuatro géneros, así que se
  // comparte en vez de copiarlo. Devuelve los pasos y la duración que pide la cara viva, o
  // los de siempre si no hay receta. En reggae, ska, afrobeats y reggaeton el SITIO del
  // golpe no es un adorno: ES el subgénero (un one-drop y un steppers se distinguen por
  // dónde cae el skank, no por el timbre).
  function golpeDeLaCara(pasosPorDefecto, durPorDefecto) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const cfg = receta.golpe;
    const pasos = (cfg && Array.isArray(cfg.pasos) && cfg.pasos.length) ? cfg.pasos : pasosPorDefecto;
    const dur = Math.max(0.2, Math.min(4, (cfg && Number(cfg.dur)) || durPorDefecto));
    return { pasos, dur };
  }

  const SIG = {
    // acid → 303 line: tonica en 16th constante, con notas acento cada 4 steps
    acid({ plan, scale }) {
      const bar = plan.barIndex;
      const prog = plan.progression[bar % plan.progression.length] || { degree: 0 };
      const tonic = Number(plan.root) || 48;
      const degSemi = semitonoDelGrado(scale, prog.degree);
      const root = clampNote(tonic + degSemi, [plan.targetRegister.midiMin, plan.targetRegister.midiMax]);
      // 303 REAL: carácter por receta (acidFamily trae acid:{slide,oct,dens} — unas
      // canciones resbalan, otras saltan octavas), huecos de respiro, saltos de
      // octava y SLIDES de pitch (note.slideFromMidi → la voz synth desliza la
      // frecuencia desde la nota anterior, el "resbalón" del TB-303).
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const acidCfg = receta.acid || {};
      const slideChance = Math.max(0, Math.min(0.6, Number(acidCfg.slide) || 0.2));
      const octChance = Math.max(0, Math.min(0.6, Number(acidCfg.oct) || 0.24));
      const density = Math.max(0.4, Math.min(0.95, Number(acidCfg.dens) || 0.78));
      const clip = new Array(16).fill(null);
      let midiAnterior = null;
      for (let i = 0; i < 16; i += 1) {
        const enPulso = i % 4 === 0;
        if (!enPulso && tiradaDelCompas() > density) continue; // hueco (respiro del secuenciador)
        // acid bounces between root and root+1 (phrygian 2nd) or root+7 (5th)
        let note = root;
        if (i % 4 === 2) note = root + 1; // passing tone
        if (i % 4 === 3) note = root - 2;
        if (i % 8 === 7) note = root + 7;
        if (!enPulso && tiradaDelCompas() < octChance) {
          const conOctava = note + 12; // la chispa del acid: salto de octava en offbeat
          if (conOctava <= plan.targetRegister.midiMax) note = conOctava;
        }
        const midi = clampNote(note, [plan.targetRegister.midiMin, plan.targetRegister.midiMax]);
        const entrada = { midi, velocity: enPulso ? 0.85 : 0.55 };
        if (midiAnterior !== null && midiAnterior !== midi && tiradaDelCompas() < slideChance) {
          entrada.slideFromMidi = midiAnterior;
        }
        clip[i] = entrada;
        midiAnterior = midi;
      }
      if (!clip[0]) clip[0] = { midi: root, velocity: 0.85 };
      return clip;
    },

    // trap → acento de CAMPANA agudo (stab de tríada en octava alta). REGRESIÓN CORREGIDA: antes
    // inyectaba chord[0]-12 (un 808 grave sostenido) pensado para cuando la paleta de lead de trap
    // era un BAJO (reese/sub); al pasar la paleta a melódica (bell/pluck) ese grave lo tocaba la
    // campana = drone grave que embarraba y DOBLABA el 808 de la pista bass. Ahora agudo y corto:
    // refuerza el hook sin pisar el sub (que ya lo pone la pista bass).
    // TRAP — DOS NOTAS PARA CINCO CARAS (2026-08-31). Su firma ponía un acorde en el 1 y
    // una nota en el 10, siempre iguales: `melodico` (autotune etéreo, lento) y `bounce`
    // (festivo y rebotado) sonaban idénticos aquí. Mismo caso que dubstep y dnb.
    //   Cada cara trae su `stab: { pasos, octava, dur }`:
    //     pasos   dónde pica — el bounce rebota (5 golpes), el oscuro deja el hueco (2)
    //     octava  +12 para el bell/pluck brillante; 0 en `oscuro`, que quiere el registro
    //             grave y amenazante en vez del campanilleo
    //     dur     lo que sostiene: 3,5 pasos en `melodico` (pad etéreo) contra 0,5 en
    //             `bounce` (picado). Es lo que más separa una cara de otra al oído.
    // HIPHOP — NO TENÍA FIRMA (2026-08-31). Es de los pocos géneros sin capa propia, y su
    // seña es justo eso: el LOOP de teclas sampleado, dos o tres acordes de rhodes que se
    // repiten y sobre los que va todo lo demás. Sin firma, esa capa no existía.
    //   Va con `laid`: el hiphop se toca DETRÁS del tiempo. Los acordes se retrasan uno o
    // dos pasos respecto a la rejilla —salvo el del 1, que ancla— y eso es la mitad del
    // cabeceo del boom-bap. Un loop clavado a la cuadrícula suena a maqueta.
    //   Cada cara trae su `loop: { pasos, dur, septima, laid }`:
    //     boom-bap  dos acordes secos, tríada limpia (sin séptima), lay-back de 1
    //     jazzy     tres golpes con SÉPTIMA y novena — el color del boom bap neoyorquino de jazz
    //     soul      tres, largos y muy detrás (laid 2)
    //     cloud     UNO solo, sostenido ocho pasos: el pad etéreo del cloud rap
    //     bounce    cuatro, cortos y sin lay-back — el west-coast va al tiempo
    hiphop({ plan, scale }) {
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const cfg = receta.loop || { pasos: [0, 8], dur: 3, septima: false, laid: 1 };
      const acorde = (cfg.septima === true)
        ? chordExtendedAt(plan, scale, plan.barIndex)
        : chordTriadAt(plan, scale, plan.barIndex);
      const clip = new Array(16).fill(null);
      const pasos = Array.isArray(cfg.pasos) && cfg.pasos.length ? cfg.pasos : [0, 8];
      const dur = Math.max(0.5, Math.min(10, Number(cfg.dur) || 3));
      const laid = Math.max(0, Math.min(2, Math.round(Number(cfg.laid) || 0)));
      pasos.forEach((paso, i) => {
        // El primer acorde NO se retrasa: es el ancla del compás. Los demás sí, que es
        // donde vive el cabeceo.
        const p = Math.max(0, Math.min(15, Math.round(paso) + (i === 0 ? 0 : laid)));
        if (clip[p]) return;
        clip[p] = {
          midi: acorde[0],
          velocity: i === 0 ? 0.6 : 0.42,
          duration: dur,
          notes: acorde,
        };
      });
      return clip;
    },
    trap({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const clip = new Array(16).fill(null);
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const cfg = receta.stab;
      if (!cfg || !Array.isArray(cfg.pasos) || !cfg.pasos.length) {
        clip[0] = { midi: chord[0] + 12, velocity: 0.6, duration: 0.6, notes: chord.map((n) => n + 12) };
        clip[10] = { midi: chord[2] + 12, velocity: 0.5, duration: 0.4 };
        return clip;
      }
      const oct = Number.isFinite(Number(cfg.octava)) ? Number(cfg.octava) : 12;
      const dur = Math.max(0.3, Math.min(8, Number(cfg.dur) || 0.6));
      cfg.pasos.forEach((paso, i) => {
        const p = Math.max(0, Math.min(15, Math.round(paso)));
        const esPrimero = i === 0;
        clip[p] = {
          // Si el acorde viniera con una sola nota, `chord.length - 1` sería 0 y el módulo
          // daría NaN: se cae a la fundamental, que siempre existe.
          midi: (esPrimero || chord.length < 2
            ? chord[0]
            : chord[(i % (chord.length - 1)) + 1]) + oct,
          velocity: esPrimero ? 0.62 : 0.48,
          duration: dur,
          // El acorde entero solo en el ataque inicial: los picos de después son una voz.
          notes: esPrimero ? chord.map((n) => n + oct) : undefined,
        };
      });
      return clip;
    },

    // drill → EL TRESILLO DESLIZADO (2026-08-05). Antes: cuatro notas IDÉNTICAS en 3/7/11/15,
    // mismo pitch, misma velocity, misma duración, iguales en todos los compases — la firma
    // más pobre de la tabla (compárese con la de trance o deephouse, que siguen el acorde).
    // El drill de verdad no es un pulso regular: es el TRESILLO del hi-hat y el slide del
    // 808, con acento fuerte y ecos flojos detrás. Ahora la célula cae en tresillo (0-3-6 y
    // 8-11-14 dentro del compás), con dinámica descendente y la nota resolviendo al acorde
    // — y varía por compás, que es lo que la hace sonar tocada y no pegada.
    drill({ plan, scale }) {
      const tonic = Number(plan.root) || 48;
      const acorde = chordTriadAt(plan, scale, plan.barIndex);
      const cima = Number(acorde && acorde[2]) || (tonic + 7);
      const clip = new Array(16).fill(null);
      const compasImpar = (Math.round(Number(plan.barIndex) || 0) % 2) === 1;
      // Tresillo en la 2ª mitad de cada medio compás (el sitio del roll de drill), y en los
      // compases impares se adelanta medio tiempo: la asimetría es parte del género.
      const celulas = compasImpar ? [[2, 5, 7], [10, 13, 15]] : [[3, 6, 8], [11, 14, 15]];
      for (const [a, b, c] of celulas) {
        clip[a] = { midi: cima + 12, velocity: 0.62, duration: 0.4 };   // el acento
        clip[b] = { midi: cima + 12, velocity: 0.34, duration: 0.3 };   // eco
        clip[c] = { midi: tonic + 12, velocity: 0.28, duration: 0.5 };  // resuelve a la tónica
      }
      return clip;
    },

    // dubstep → wobble blocks: misma nota en step 0/4/8/12 con velocity alternante (LFO sim)
    // DUBSTEP — EL WOBBLE LO PONE LA CARA (2026-08-31)
    // Sus cinco caras tienen nombres muy idiomáticos —deep, tearout, melodic, riddim,
    // halftime— y esta firma las ignoraba por completo: cuatro golpes de la fundamental,
    // iguales, para todas. `riddim` y `deep` sonaban IDÉNTICOS en la capa que define el
    // género, y el reroll solo les cambiaba el tempo.
    //   Ahora cada cara trae su `wobble: { paso, hueco, octava }` y aquí se lee:
    //     paso   cada cuántos pasos muerde el bajo (1 = tearout rabioso, 8 = deep/halftime
    //            sostenido, 3 = el tresillo del riddim)
    //     hueco  cuánto silencio deja entre mordidas (el deep respira, el tearout no)
    //     octava si alterna con la octava alta, que es el gruñido del wobble moderno
    // Sin receta viva se conserva el patrón de siempre.
    dubstep({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const bassNote = chord[0] - 12;
      const clip = new Array(16).fill(null);
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const w = receta.wobble;
      if (!w || !Number.isFinite(Number(w.paso))) {
        [0, 4, 8, 12].forEach((step, idx) => {
          clip[step] = { midi: bassNote, velocity: idx % 2 === 0 ? 0.95 : 0.55, duration: 4 };
        });
        return clip;
      }
      const paso = Math.max(1, Math.min(8, Math.round(Number(w.paso))));
      const hueco = Math.max(0, Math.min(0.6, Number(w.hueco) || 0));
      const conOctava = w.octava === true;
      let mordida = 0;
      for (let step = 0; step < 16; step += paso) {
        // El hueco es determinista (posición), no un dado: la misma canción muerde igual.
        // EL 1 NO SE SALTA NUNCA: el hueco puede comerse cualquier mordida menos el
        // downbeat, que es donde el bajo ancla el compás (con paso 8 y hueco alto, saltarlo
        // dejaba a `deep` y `halftime` con UN solo golpe, y encima fuera del tiempo fuerte).
        if (step > 0 && hueco > 0 && ((step * 7) % 16) / 16 < hueco) { mordida += 1; continue; }
        const enOctava = conOctava && (mordida % 2 === 1);
        clip[step] = {
          midi: enOctava ? bassNote + 12 : bassNote,
          velocity: (step % 8 === 0) ? 0.95 : 0.62,
          duration: Math.max(1, paso),
        };
        mordida += 1;
      }
      return clip;
    },

    // trance → arp ascendente: 16th que sube la triada del acorde del bar
    // EDM — EL GESTO DEL GÉNERO ES LA SUBIDA, Y NO LA TENÍA (2026-08-31)
    // El usuario: "¿podría ser más frenético en algunas canciones?" y "¿más efectos?".
    // edm era de los pocos electrónicos SIN firma (trance, house, techno, deephouse,
    // techhouse, dubstep, drumandbass, goa y psytrance sí la tenían): le faltaba
    // justo lo que define al género en una pista de baile — el RISER que sube, el
    // REDOBLE que acelera y el IMPACTO que abre el drop.
    //
    // Ciclo de 8 compases, que es la estructura del edm:
    //   compás 0        IMPACTO grave en el 1 (el golpe que abre el drop) + stabs
    //   compases 1-5    stabs sincopados del drop (0, 6, 10: el gesto, con hueco)
    //   compás 6        empieza a subir: la línea trepa por la escala
    //   compás 7        RISER + REDOBLE: notas cada vez más juntas y más altas, con
    //                   la velocity creciendo hasta el tope. Es el frenesí.
    //
    // Lo frenético NO se consigue subiendo `energy` de la receta: la fase se topa en
    // 0,97 (get-macro-phase-profile) y satura. Se consigue con DENSIDAD, y por eso el
    // redoble la lee de la receta viva: las caras viscerales (rave, hardstyle) rematan
    // en fusa y las melódicas se quedan en el redoble suave.
    edm({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const clip = new Array(16).fill(null);
      const bajo = plan.targetRegister.midiMin;
      const alto = plan.targetRegister.midiMax;
      const enRango = (n) => clampNote(n, [bajo, alto]);
      const posicionEnCiclo = ((plan.barIndex % 8) + 8) % 8;
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const esVisceral = String(receta.intencion || '').toLowerCase() === 'visceral';

      if (posicionEnCiclo === 7) {
        // REDOBLE QUE ACELERA: los pasos se van juntando (4, 2, 1) y la altura sube con
        // ellos. Las caras viscerales rematan el último tiempo en fusa (los 4 pasos
        // seguidos), las demás llegan solo hasta la corchea: mismo gesto, distinto vértigo.
        const pasos = esVisceral
          ? [0, 4, 8, 10, 12, 13, 14, 15]
          : [0, 4, 8, 10, 12, 14];
        for (let i = 0; i < pasos.length; i += 1) {
          const avance = i / Math.max(1, pasos.length - 1);
          clip[pasos[i]] = {
            midi: enRango(chord[0] + 12 + Math.round(avance * 12)),   // trepa una octava
            velocity: 0.45 + avance * 0.5,                            // y crece hasta el tope
            duration: 1,
          };
        }
        return clip;
      }
      if (posicionEnCiclo === 6) {
        // La cuesta previa: cuatro escalones anchos, sin prisa todavía.
        const escalones = [0, 4, 8, 12];
        for (let i = 0; i < escalones.length; i += 1) {
          clip[escalones[i]] = { midi: enRango(chord[i % chord.length] + 12), velocity: 0.5 + i * 0.08, duration: 3 };
        }
        return clip;
      }
      // Cuerpo del drop: stabs con hueco (el silencio entre golpes es parte del gesto).
      // El compás que sigue al riser abre con el IMPACTO: la nota más grave y a tope.
      if (posicionEnCiclo === 0) {
        clip[0] = { midi: enRango(chord[0] - 12), velocity: 1, duration: 4 };
      }
      for (const paso of [3, 6, 10, 14]) {
        if (clip[paso]) continue;
        clip[paso] = { midi: enRango(chord[(paso / 2) % chord.length] + 12), velocity: paso === 6 ? 0.8 : 0.6, duration: 2 };
      }
      return clip;
    },
    // TRANCE — NUEVE CARAS Y UN SOLO ARPEGIO (2026-08-31). Su firma tejía 16avos continuos
    // con la misma figura para todas: `dream` (etéreo, notas larguísimas) sonaba igual que
    // `hard-trance`. Cada cara trae su `arp: { paso, forma }`:
    //     paso   1 = 16avos continuos (anthem, uplifting, tech, hard) · 2 = 8avos
    //            (progressive, hands-up) · 4 = negras (vocal, balearic: dejan sitio) ·
    //            8 = blancas (dream, que es casi un pad)
    //     forma  'up'     ascendente — EL gesto uplifting, la subida que da nombre al estilo
    //            'updown' sube y baja: el vaivén hipnótico del anthem
    //            'octava' fundamental y octava alternas: el pluck seco del tech/hard trance
    // `vocal` va a negras a propósito: su nombre dice que hay una voz encima, y un arpegio
    // de 16avos se la comería.
    trance({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const cfg = receta.arp;
      const paso = (cfg && Number.isFinite(Number(cfg.paso))) ? Math.max(1, Math.min(8, Math.round(Number(cfg.paso)))) : 1;
      const forma = String((cfg && cfg.forma) || 'up').toLowerCase();
      const pattern = forma === 'octava'
        ? [chord[0], chord[0] + 12]
        : (forma === 'updown'
          ? [chord[0], chord[1], chord[2], chord[2] + 12, chord[2], chord[1]]
          : [chord[0], chord[1], chord[2], chord[2] + 12]);
      const clip = new Array(16).fill(null);
      let n = 0;
      for (let i = 0; i < 16; i += paso) {
        const note = pattern[n % pattern.length];
        clip[i] = {
          midi: clampNote(note, [plan.targetRegister.midiMin + 12, plan.targetRegister.midiMax]),
          velocity: i % 4 === 0 ? 0.8 : 0.45,
          // Con paso ancho la nota SOSTIENE hasta la siguiente: si no, `dream` daría una
          // semicorchea suelta cada dos tiempos, que es lo contrario de lo que pide.
          duration: Math.max(1, paso),
        };
        n += 1;
      }
      return clip;
    },

    // psytrance → ostinato ácido en 16ths. Antes era la misma tónica en todos
    // los pasos: denso pero degenerado, el auditor lo veía SIN-MOTIVO y al oído
    // era un zumbido estático. Mantiene hipnosis con una célula corta que rota
    // por compás y toca grados vecinos de la progresión.
    psytrance({ plan, scale }) {
      const tonic = Number(plan.root) || 48;
      const prog = plan.progression[plan.barIndex % plan.progression.length] || { degree: 0 };
      const degSemi = semitonoDelGrado(scale, prog.degree);
      const root = clampNote(tonic + degSemi - 12, [24, plan.targetRegister.midiMax]);
      // Al dar la vuelta a la escala las vecinas cruzan la octava: la de abajo de la tónica no es una séptima arriba.
      const saltoArriba = semitonoDelGrado(scale, prog.degree + 1) - degSemi;
      const saltoAbajo = semitonoDelGrado(scale, prog.degree - 1) - degSemi;
      const neighborUp = clampNote(root + (saltoArriba > 0 ? saltoArriba : saltoArriba + 12), [24, plan.targetRegister.midiMax]);
      const neighborDn = clampNote(root + (saltoAbajo < 0 ? saltoAbajo : saltoAbajo - 12), [24, plan.targetRegister.midiMax]);
      const fifth = clampNote(root + 7, [24, plan.targetRegister.midiMax]);
      const cells = [
        [root, neighborUp, root, neighborDn, root, fifth, neighborUp, root],
        [root, root, neighborUp, root, fifth, neighborDn, root, neighborUp],
        [root, fifth, neighborUp, root, neighborDn, root, neighborUp, fifth],
        [root, neighborDn, root, neighborUp, fifth, root, neighborDn, neighborUp],
        [fifth, root, neighborUp, root, neighborDn, fifth, root, neighborUp],
        [root, neighborUp, fifth, neighborUp, root, neighborDn, root, fifth],
      ];
      const pattern = cells[Math.abs(Number(plan.barIndex) || 0) % cells.length];
      const clip = new Array(16).fill(null);
      for (let i = 0; i < 16; i += 1) {
        clip[i] = { midi: pattern[i % pattern.length], velocity: i % 2 === 0 ? 0.85 : 0.55, duration: 0.5 };
      }
      return clip;
    },

    // reggae → skank: triada en off-beats (steps 2, 6, 10, 14)
    // REGGAE — NUEVE caras y un solo skank. `one-drop` (el golpe que espera al 3) y
    // `steppers` (que empuja los cuatro tiempos) daban lo mismo, y esa diferencia ES lo que
    // separa un subgénero de otro para cualquiera que los conozca.
    reggae({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const clip = new Array(16).fill(null);
      const { pasos, dur } = golpeDeLaCara([2, 6, 10, 14], 0.5);
      pasos.forEach((step) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: chord[0], velocity: 0.85, duration: dur, notes: chord };
      });
      return clip;
    },

    // ska → skank rapido: chord stabs en todos los off-beats (steps impares)
    // SKA — los ocho offbeats para las seis caras. `skatalites` y `ska-jazz` NO pican en
    // todos: la primera ola era más pausada y jazzy; el two-tone y el punk sí aprietan, y
    // se separan por la duración (0,3 y 0,25: el punk es aún más seco).
    ska({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const clip = new Array(16).fill(null);
      const { pasos, dur } = golpeDeLaCara([1, 3, 5, 7, 9, 11, 13, 15], 0.4);
      pasos.forEach((step) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: chord[0], velocity: 0.75, duration: dur, notes: chord };
      });
      return clip;
    },

    // synthwave → pad sostenido: acorde largo en step 0 con duration ~16
    // SYNTHWAVE — LA FIRMA ERA UN ACORDE TENDIDO Y YA (2026-08-31)
    // El usuario: "¿un poco más de frenesí o algo no le falta?". Su firma ponía UNA
    // sola nota por compás (un acorde de 14 pasos): un colchón estático, cuando la de
    // trance pone 16. Los arpegios de sus caras rápidas sí son densos —darksynth,
    // outrun, arcade-chase e italo-disco van en semicorchea continua— pero la capa de
    // firma no acompañaba a ninguno.
    //   Lo que mueve a este género es el PULSO DE OCTAVAS: el bajo del disco de secuenciador, el
    // ostinato del darksynth. Se añade en las caras con empuje y se mantiene el acorde
    // tendido en las lentas (neon-noir, vhs-ballad, night-drive), donde el colchón ES
    // el idioma y meterle pulso sería romperlas.
    synthwave({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const pad = [chord[0] + 12, chord[1] + 12, chord[2] + 12];
      const clip = new Array(16).fill(null);
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const empuje = Number(receta.energy);
      // El umbral en 1: por encima están las seis caras con empuje, por debajo las tres
      // lentas. Sin receta viva se conserva el comportamiento de siempre (acorde tendido).
      const conPulso = Number.isFinite(empuje) && empuje >= 1;
      if (!conPulso) {
        clip[0] = { midi: pad[1], velocity: 0.55, duration: 14, notes: pad };
        return clip;
      }
      // Pulso de octavas alternando fundamental y octava —el vaivén que empuja sin añadir
      // armonía nueva— con el acorde entero solo en el 1, para que la capa siga sosteniendo.
      // Acento en las cabezas de tiempo: sin él sería un motor plano en vez de un pulso.
      //   DOS VELOCIDADES (2026-08-31, oído: "¿podemos dar más caña a synthwave?… se ha
      // quedado un poco flojo"). Las corcheas valen para el empuje medio, pero las caras
      // duras piden SEMICORCHEAS: es la diferencia entre un synthwave que va y uno que
      // corre. Por encima de 1,14 de energía —darksynth (1,22), outrun (1,16), italo-disco
      // y las nuevas— el pulso se dobla, y con él la sensación de velocidad, sin tocar el
      // tempo ni el volumen (la lección del día: el frenesí es DENSIDAD, no ganancia).
      const bajo = chord[0];
      // EL GESTO NO SIEMPRE VA CON LA ENERGÍA (2026-08-31, oído: "la del coche fantástico no
      // suena a los sintes de la canción"). `pursuit-theme` es la persecución de serie ochentera y
      // su energía es 1,04 —no es una cara agresiva, es una PERSECUCIÓN— así que caía en
      // corcheas. Pero ese tema vive del secuenciador que no para: su bajo ya iba en
      // semicorcheas (PURSUIT_BASS_16) y el pulso de la firma se quedaba a la mitad,
      // contradiciéndolo. Una cara puede pedir el pulso denso explícitamente con `pulso: 1`
      // sin tener que fingir una energía que no tiene.
      const pulsoDeLaCara = Number(receta.pulso);
      const aDoble = Number.isFinite(pulsoDeLaCara) ? pulsoDeLaCara === 1 : (empuje >= 1.14);
      const salto = aDoble ? 1 : 2;
      for (let paso = 0; paso < 16; paso += salto) {
        const esCabeza = (paso % 4) === 0;
        // Con semicorcheas la alternancia se hace cada DOS notas: si cambiara en cada una,
        // el oído deja de oír un bajo con octava y empieza a oír un trémolo.
        const enOctava = aDoble ? (Math.floor(paso / 2) % 2 === 1) : ((paso / 2) % 2 === 1);
        clip[paso] = {
          midi: enOctava ? bajo + 12 : bajo,
          velocity: esCabeza ? 0.72 : (aDoble ? 0.38 : 0.42),
          duration: salto,
        };
      }
      clip[0] = { midi: pad[1], velocity: 0.8, duration: 4, notes: pad };
      return clip;
    },

    // deephouse → chord stab en off-beats con 7ª/9ª (el Rhodes m7/m9 que define
    // el género; la tríada pelada sonaba a ejercicio, no a deep).
    // DEEPHOUSE — siete caras con el mismo acorde a contratiempo. `lounge` (que debería
    // flotar, dur 4) y `organic` (corto y vivo, dur 1) eran idénticos. `dubby` y `lofi-deep`
    // además CAMBIAN DE SITIO: entran donde el resto no, que es lo que los hace dub.
    deephouse({ plan, scale }) {
      const chord = chordExtendedAt(plan, scale, plan.barIndex);
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const cfg = receta.stab;
      const pasos = (cfg && Array.isArray(cfg.pasos) && cfg.pasos.length) ? cfg.pasos : [2, 6, 10, 14];
      const dur = Math.max(0.5, Math.min(8, (cfg && Number(cfg.dur)) || 1));
      const clip = new Array(16).fill(null);
      pasos.forEach((step) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: chord[1], velocity: 0.65, duration: dur, notes: chord };
      });
      return clip;
    },

    // house → el PIANO STAB clásico (M1/Korg): acordes extendidos a contratiempo
    // con un empuje sincopado ocasional. house no tenía firma propia (caía sin
    // gesto de género).
    // HOUSE — SIETE CARAS Y UN SOLO STAB (2026-08-31). Su firma picaba siempre en 2-6-10-14
    // con la misma duración, así que `deep` (acordes largos que flotan) y `uk-garage` (roto
    // y sincopado) sonaban igual aquí. Cada cara trae su `stab: { pasos, dur, septima }`:
    //     deep          dos acordes LARGOS (dur 3) — el house profundo no pica, sostiene
    //     classic       el 2-6-10-14 de toda la vida, seco
    //     soulful       igual de sitio pero más tenido y con séptima: el color
    //     peak          seis golpes, denso, para el pico de la noche
    //     uk-garage     2-5-10-13: la síncopa rota del garage, que es su firma entera
    //     disco-house   a NEGRAS (0-4-8-12), que es como pica el disco, no a contratiempo
    //     soulful-house acordes anchos y sostenidos
    // La séptima tampoco es adorno: separa el color soulful/deep del stab crudo del classic.
    house({ plan, scale }) {
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const cfg = receta.stab;
      const conSeptima = !cfg || cfg.septima !== false;
      const chord = conSeptima
        ? chordExtendedAt(plan, scale, plan.barIndex)
        : chordTriadAt(plan, scale, plan.barIndex);
      const clip = new Array(16).fill(null);
      const pasos = (cfg && Array.isArray(cfg.pasos) && cfg.pasos.length) ? cfg.pasos : [2, 6, 10, 14];
      const dur = Math.max(0.4, Math.min(8, (cfg && Number(cfg.dur)) || 0.8));
      pasos.forEach((step) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: chord[0] + 12, velocity: 0.72, duration: dur, notes: chord };
      });
      // La síncopa de cierre de frase se conserva, pero no pisa un golpe ya puesto.
      if ((plan.barIndex % 4) === 3 && !clip[7]) {
        clip[7] = { midi: chord[0] + 12, velocity: 0.62, duration: Math.min(dur, 0.8), notes: chord };
      }
      return clip;
    },

    // techhouse → conga-like percussive + sporadic stabs
    // TECHHOUSE — su idioma es el HUECO entre golpes, y los tres pluck estaban clavados en
    // 3-7-11 para las cinco caras: `click` (dos golpes secos) y `rodante` (seis, rodando)
    // sonaban igual. Cada cara trae su `pluck: { pasos, dur }`. Las duraciones son todas
    // cortísimas a propósito (0,25-0,5): en este género lo breve ES el idioma.
    techhouse({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const cfg = receta.pluck;
      const pasos = (cfg && Array.isArray(cfg.pasos) && cfg.pasos.length) ? cfg.pasos : [3, 7, 11];
      const dur = Math.max(0.2, Math.min(2, (cfg && Number(cfg.dur)) || 0.4));
      const clip = new Array(16).fill(null);
      pasos.forEach((step, i) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: chord[i % chord.length] + 12, velocity: i % 2 === 0 ? 0.6 : 0.55, duration: dur };
      });
      return clip;
    },

    // techno → riser low stab en step 0
    // TECHNO — DOS NOTAS PEDAL PARA SEIS CARAS (2026-08-31). `deep-dub` (un pedal infinito)
    // y `peaktime` (empuje de pico) daban exactamente lo mismo. Cada cara trae su
    // `pedal: { pasos, dur, quinta }`; la QUINTA es lo que abre el pedal de una nota a un
    // intervalo, y es la diferencia entre un techno hipnótico y uno que empuja.
    techno({ plan, scale }) {
      const tonic = Number(plan.root) || 48;
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const cfg = receta.pedal;
      const pasos = (cfg && Array.isArray(cfg.pasos) && cfg.pasos.length) ? cfg.pasos : [0, 8];
      const dur = Math.max(0.5, Math.min(10, (cfg && Number(cfg.dur)) || 3));
      const conQuinta = !!(cfg && cfg.quinta === true);
      const clip = new Array(16).fill(null);
      pasos.forEach((step, i) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = {
          midi: (tonic - 12) + (conQuinta && i % 2 === 1 ? 7 : 0),
          velocity: i === 0 ? 0.9 : 0.75,
          duration: dur,
        };
      });
      return clip;
    },

    // hardtechno → RUMBLE rodante: sub sostenido (no notas cortas en cada beat)
    // que el sidechain pumpea en cada kick → ese bajo que rueda y respira entre
    // kicks, seña del hard techno moderno. Re-articulado a media frase para que
    // no decaiga.
    // HARDTECHNO — dos notas para SEIS caras: `hipnotico` (pedal larguísimo) y `hard-groove`
    // (que rueda) daban lo mismo. El pedal grave sigue siendo su firma; lo que cambia es
    // cuántas veces golpea y cuánto aguanta.
    hardtechno({ plan, scale }) {
      const tonic = Number(plan.root) || 48;
      const clip = new Array(16).fill(null);
      const { pasos, dur } = golpeDeLaCara([0, 8], 8);
      pasos.forEach((step) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: tonic - 24, velocity: 1, duration: dur };
      });
      return clip;
    },

    // industrial → metal hits sincopados
    // INDUSTRIAL — cuatro golpes fijos para cinco caras: `power-electronics` (un muro
    // sostenido) y `ebm` (secuencia de corcheas) eran el mismo patrón. Se conserva la
    // alternancia fundamental/quinta, que es lo que le da el color metálico.
    industrial({ plan, scale }) {
      const tonic = Number(plan.root) || 48;
      const clip = new Array(16).fill(null);
      const { pasos, dur } = golpeDeLaCara([0, 5, 10, 13], 0.8);
      pasos.forEach((step, idx) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: tonic + (idx % 2 === 0 ? 0 : 7), velocity: Math.min(1, 0.75 + (idx * 0.05)), duration: dur };
      });
      return clip;
    },

    // drumandbass → roller bass en 8ths
    // DRUM'N'BASS — mismo caso que su primo: roller, liquid, neuro, jump-up y halftime
    // sonaban todos iguales aquí (corcheas planas). Cada cara trae su `rollo: { paso, salto }`:
    //     paso   2 = el roller continuo · 1 = el neuro troceado · 8 = el liquid espacioso
    //     salto  cuánto brinca a la octava — el jump-up vive de eso (0.7), el roller no (0)
    drumandbass({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const root = chord[0] - 12;
      const clip = new Array(16).fill(null);
      const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
      const r = receta.rollo;
      const paso = (r && Number.isFinite(Number(r.paso))) ? Math.max(1, Math.min(8, Math.round(Number(r.paso)))) : 2;
      const salto = (r && Number.isFinite(Number(r.salto))) ? Math.max(0, Math.min(1, Number(r.salto))) : 0;
      let golpe = 0;
      for (let i = 0; i < 16; i += paso) {
        // Determinista igual que el wobble: el brinco cae siempre en los mismos sitios.
        // El 1 va SIEMPRE a la fundamental: un bajo que abre el compás en la octava alta
        // pierde el ancla (con salto alto, jump-up y halftime empezaban arriba).
        const brinca = salto > 0 && i > 0 && (((golpe * 5) % 10) / 10) < salto;
        clip[i] = {
          midi: brinca ? root + 12 : root,
          velocity: i % 4 === 0 ? 0.9 : 0.6,
          duration: Math.max(1, Math.min(paso, 4)),
        };
        golpe += 1;
      }
      return clip;
    },

    // jungle → RAGGA STAB: acordes CORTOS y picados en los contratiempos sincopados (el "chop" del
    // stab de órgano/piano jamaicano que define el ragga jungle) + un ancla grave de tónica al 1 (el
    // peso reggae del sub). Antes jungle no tenía firma → el lead eran solo pads sostenidos ("le
    // faltan sonidos"). Los stabs picados dan los eventos rítmicos que hacen el ragga jungle.
    jungle({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const tonic = Number(plan.root) || 48;
      const clip = new Array(16).fill(null);
      // stabs de acorde staccato en contratiempo (el chop): duración corta = picado, no pad sostenido.
      // Clampados a registro MEDIO de órgano ragga (48-72): sin tope, con plan.root alto salían chillones.
      const registroStab = [48, 72];
      const notasStab = chord.map((n) => clampNote(n + 12, registroStab));
      [3, 6, 11, 14].forEach((step, idx) => {
        clip[step] = { midi: notasStab[0], velocity: idx % 2 === 0 ? 0.6 : 0.5, duration: 0.24, notes: notasStab };
      });
      // ancla grave de tónica al 1 (el "bwoy" del sub reggae bajo los stabs)
      clip[0] = { midi: tonic, velocity: 0.5, duration: 0.5, notes: [tonic, tonic + 7] };
      return clip;
    },

    // lofi → subtle vinyl ticks en step 3 y 11
    lofi({ plan, scale }) {
      const tonic = Number(plan.root) || 48;
      const clip = new Array(16).fill(null);
      clip[3] = { midi: tonic + 24, velocity: 0.3, duration: 0.2 };
      clip[11] = { midi: tonic + 24, velocity: 0.25, duration: 0.2 };
      return clip;
    },

    // arabic → DRONE modal (bordón) + ornamentación cromática.
    // La música árabe se toca sobre un pedal sostenido (tónica, a veces +quinta):
    // llena el RMS de forma continua (sube la loudness percibida, que era el
    // problema de "suena bajo") y da el carácter modal del maqam. Notas largas
    // (duration en beats) reinyectadas por compás; velocity moderada para que
    // sostenga sin tapar al oud lead.
    arabic({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const tonic = Number(plan.root) || 48;
      const clip = new Array(16).fill(null);
      // Bordón: tónica + quinta sostenidas todo el compás, reforzadas a mitad
      // para que la cola no decaiga.
      clip[0] = { midi: tonic, velocity: 0.42, duration: 4.0, notes: [tonic, tonic + 7] };
      clip[8] = { midi: tonic, velocity: 0.34, duration: 2.0, notes: [tonic, tonic + 7] };
      // Ornamentación cromática (firma árabe) conservada en los huecos.
      [6, 14].forEach((step) => {
        clip[step] = { midi: chord[0] + 1, velocity: 0.5, duration: 0.5 };
      });
      return clip;
    },

    // afrobeats → offbeat guitar shuffle
    // AFROBEATS — `amapiano` es el caso claro: vive del AIRE (dos golpes largos, el hueco
    // donde respira el log drum) y aquí picaba cinco veces como el afropop. `highlife` y
    // `azonto`, al revés: más golpes y más cortos.
    afrobeats({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const clip = new Array(16).fill(null);
      const { pasos, dur } = golpeDeLaCara([2, 5, 8, 11, 14], 0.35);
      pasos.forEach((step) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: chord[1] + 12, velocity: 0.55, duration: dur };
      });
      return clip;
    },

    // reggaeton → dembow minimal stab
    // REGGAETON — el dembow y sus variantes: `romantico` sostiene (dur 1,5), `dembow-crudo`
    // mete seis golpes secos, `trapeton` se queda en dos y `cumbiaton` desplaza el patrón.
    reggaeton({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const clip = new Array(16).fill(null);
      const { pasos, dur } = golpeDeLaCara([0, 3, 6, 10, 14], 0.6);
      pasos.forEach((step) => {
        const p = Math.max(0, Math.min(15, Math.round(step)));
        clip[p] = { midi: chord[0], velocity: 0.7, duration: dur, notes: chord };
      });
      return clip;
    },

    // goa → psychedelic fast arp
    goa({ plan, scale }) {
      const chord = chordTriadAt(plan, scale, plan.barIndex);
      const tonic = Number(plan.root) || 48;
      const patterns = [
        [tonic, tonic + 1, chord[1], chord[2], chord[1], tonic + 1],
        [tonic, chord[1], tonic + 1, chord[2], chord[1], chord[0]],
        [chord[0], chord[2], chord[1], tonic + 1, chord[2], chord[1]],
        [tonic, tonic + 1, tonic + 3, chord[1], chord[2], tonic + 1],
      ];
      const pattern = patterns[Math.abs(Number(plan.barIndex) || 0) % patterns.length];
      const clip = new Array(16).fill(null);
      for (let i = 0; i < 16; i += 1) {
        clip[i] = { midi: pattern[i % pattern.length], velocity: i % 2 === 0 ? 0.7 : 0.5 };
      }
      return clip;
    },

    // minimal → microtick en step 0 solamente
    minimal({ plan, scale }) {
      const tonic = Number(plan.root) || 48;
      const clip = new Array(16).fill(null);
      clip[0] = { midi: tonic, velocity: 0.7, duration: 0.5 };
      return clip;
    },
  };

  function getSignatureFn(genreKey) {
    return SIG[genreKey] || null;
  }

  // ============================================================
  // Aplica la signature layer al clip base.
  //
  // Estrategia de merge:
  //   - Si clip[step] === null → inyecta la nota de firma
  //   - Si clip[step] existe → enriquece con notes: [motif_midi, ...firma_chord]
  //     (no sobreescribe la nota principal del motivo)
  //
  // Devuelve el clip mutado (in-place para evitar copias).
  // ============================================================
  function applySignatureLayer(baseClip, genreKey, plan, scale) {
    if (!Array.isArray(baseClip) || !plan || !Array.isArray(scale)) return baseClip;
    const fn = getSignatureFn(genreKey);
    if (typeof fn !== 'function') return baseClip;
    let sigClip;
    try {
      sigClip = fn({ plan, scale, barIndex: plan.barIndex });
    } catch (err) {
      console.warn('[SignatureLayer]', genreKey, 'fn error', err);
      return baseClip;
    }
    if (!Array.isArray(sigClip)) return baseClip;
    // GÉNEROS DONDE LA FIRMA *ES* EL LEAD (no decoración): en acid la línea 303
    // debe GOBERNAR el clip — fusionarla con el motivo del phrase-plan apilaba
    // dos líneas (polifonía embarrada) y diluía los slides/acentos de la 303.
    const firmaGobierna = genreKey === 'acid';
    let slotsEscritos = 0;
    for (let i = 0; i < Math.min(16, baseClip.length, sigClip.length); i += 1) {
      const base = baseClip[i];
      const sig = sigClip[i];
      if (firmaGobierna) {
        baseClip[i] = sig || null;
        if (sig) slotsEscritos += 1;
        continue;
      }
      if (!sig) continue;
      if (!base) {
        // Slot libre: pon la firma tal cual
        baseClip[i] = sig;
      } else {
        // Slot ocupado: enriquece con la firma como nota adicional (poliphonia)
        const existingNotes = Array.isArray(base.notes) ? base.notes : (Number.isFinite(base.midi) ? [base.midi] : []);
        const sigNotes = Array.isArray(sig.notes) ? sig.notes : (Number.isFinite(sig.midi) ? [sig.midi] : []);
        const merged = Array.from(new Set([...existingNotes, ...sigNotes])).slice(0, 6);
        baseClip[i] = { ...base, notes: merged };
      }
      slotsEscritos += 1;
    }
    // Auto-reporte al trace: el gesto-firma muta el clip del motivo in situ (se funde en
    // "ClipNotes"); sin esto el auditor no sabía si la firma del género llegó a dispararse.
    if (slotsEscritos > 0 && window.AutoDJCompositionTrace) {
      window.AutoDJCompositionTrace.recordLayerEvents("SignatureLayer", slotsEscritos, { genre: genreKey });
    }
    return baseClip;
  }

  window.applySignatureLayer = applySignatureLayer;

  console.log('[AutoComposer.SignatureLayers] Modulo cargado con', Object.keys(SIG).length, 'firmas');
})();
