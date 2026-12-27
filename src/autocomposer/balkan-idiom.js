/**
 * IDIOMA BALCÁNICO (aksak) por sub-estilo (brass band / horo búlgaro / roma).
 *
 * Da los rasgos que identifican la música balcánica y que el generador genérico no da:
 *
 *  1) MÉTRICAS AKSAK (asimétricas) — la seña inconfundible. El secuenciador va en una rejilla
 *     de 16 pasos (4/4 fijo); el ciclo aksak dura MEDIO compás (8 pasos, dos ciclos por compás)
 *     y el reloj (get-step-timing → balkanMeter.posicionAksak) coloca cada paso en su corchea
 *     del aksak, todas iguales (ver REJILLA_AKSAK más abajo y docs/PLAN-CICLOS-NO-16.md):
 *       - 11/8 kopanica y gankino (2+2+3+2+2, el largo EN MEDIO): UN ciclo por compás, pulsos en
 *         0,3,6,10,13, fuertes 0/6.
 *       - 9/8 daychovo (2+2+2+3): pulsos en 0,2,4,6 de cada medio compás, fuertes 0/6.
 *       - 7/8 račenica (2+2+3): pulsos en 0,2,5 de cada medio compás, fuertes 0/5.
 *       - 4/4 (pravo/brass recto): no se re-tiempa.
 *     El "cojo" (el pulso LARGO al final) es lo que da el balanceo balcánico.
 *
 *  2) ORNAMENTACIÓN DENSA (trinos/grace/glissando) — el clarinete/violín/trompeta balcánicos
 *     van MUY adornados — pero DOSIFICADO (~13% mordente + ~11% gracia): al 22/40% original el
 *     adorno tapaba la línea (75% de reversos, el peor de los 13 géneros de banda).
 *
 *  3) PERCUSIÓN DE TAPAN (davul): "dum" grave profundo en los pulsos fuertes + "tek" seco de
 *     baqueta en los rápidos, sobre el esqueleto aksak (en vez del kit recto que sonaba a pop).
 *
 * Determinista por clip (seed). Knob: window.BALKAN_AKSAK=false (impares→4/4).
 */
(function () {
  'use strict';

  // EL FADER DEL USUARIO MANDA (2026-08-30, oído: "me obliga a subirlo a mano y luego
  // se sube de golpe"). Este gobernador de idioma escribe volúmenes por sección y no
  // consultaba `isChannelVolumeUserHeld`, así que deshacía el ajuste manual al compás
  // siguiente. Mismo guard que ya tenían run-bar, apply-volume-balance y la
  // orquestación por sección. Knob global: window.USER_MIX_HOLD_SECONDS.
  const faderEnManosDelUsuario = (id) => (typeof window.isChannelVolumeUserHeld === 'function')
    && window.isChannelVolumeUserHeld(id);

  // EL CICLO AKSAK DURA MEDIO COMPÁS (2026-10-29, docs/PLAN-CICLOS-NO-16.md). Antes el ciclo entero
  // ocupaba los 16 pasos (pulsos 7/8 en 0,5,9; 9/8 en 0,4,7,11), así que ciclos/min = BPM/4 y, para
  // acercarse a la velocidad real (kopanica 60-80 ciclos/min, račenica 90-120), el tempo de la cara
  // se subió a 232-256 —y la račenica ni así llegaba (63-64)—. La carta lo decía: «dos ciclos por
  // compás (rejilla, no tempo)». Ahora cada medio compás (8 pasos) es un ciclo: ciclos/min = BPM/2.
  // Sobre esos 8 pasos el reloj reparte las corcheas del aksak IGUALES (balkanMeter.posicionAksak,
  // leído por get-step-timing), como ya hace el celta con el 6/8 y el 9/8:
  //   · 9/8: 9 corcheas en 8 pasos. Cada paso es una corchea (0..7) y la novena no tiene paso: el
  //     paso 7 dura dos corcheas — el final del pulso largo, que en el daychovo se sostiene.
  //   · 7/8: 7 corcheas en 8 pasos. Las corcheas caen en 0,1,2,3,5,6,7 y el paso 4 es la
  //     semicorchea entre la 4ª y la 5ª (un relleno de redoble, no una corchea).
  // `pulsos` y `fuertes` son pasos DENTRO del ciclo; los de compás salen de pasosDelCompas().
  // ESTA tabla es la única fuente del reparto: idioma, tapan, tuba, acordeón y metal la leen.
  //
  // EL 11/8 DE LA KOPANICA OCUPA EL COMPÁS ENTERO (2026-10-29, carta de idioma de mundo: «el motor la pone
  // en 9/8, largo AL FINAL: lo que toca es un daychovo horo»). La kopanica —y el gankino, que es su nombre
  // del norte— es 2+2+3+2+2, con el LARGO EN MEDIO, cinco apoyos. Once corcheas no caben en 8 pasos, así
  // que su ciclo dura los 16: la corchea k cae en el paso round(k·16/11) (0,1,3,4,6,7,9,10,12,13,15) y los
  // cinco pasos que sobran (2,5,8,11,14) son semicorcheas de relleno, como el 4 del 7/8. Apoyos en
  // 0,3,6,10,13 —huecos 3-3-4-3-3, los de la carta—. Un ciclo por compás: ciclos/min = BPM/4, y el tempo
  // de la cara sube a 240-258 (60-64 ciclos/min; el techo del motor es 260).
  const PASOS_DEL_CICLO_AKSAK = 8;
  const REJILLA_AKSAK = {
    '11/8': { corcheas: 11, pasosDelCiclo: 16, pasosDeCorchea: [0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15], pulsos: [0, 3, 6, 10, 13], fuertes: [0, 6] },
    '9/8': { corcheas: 9, pasosDelCiclo: PASOS_DEL_CICLO_AKSAK, pasosDeCorchea: [0, 1, 2, 3, 4, 5, 6, 7], pulsos: [0, 2, 4, 6], fuertes: [0, 6] },
    '7/8': { corcheas: 7, pasosDelCiclo: PASOS_DEL_CICLO_AKSAK, pasosDeCorchea: [0, 1, 2, 3, 5, 6, 7], pulsos: [0, 2, 5], fuertes: [0, 5] },
  };
  // Pasos de ciclo → pasos de compás: los repite en cada ciclo que cabe en los 16 (dos en 7/8 y 9/8, uno en 11/8).
  const pasosDelCompas = (pasosDelCiclo, metro) => {
    const largoDelCiclo = (REJILLA_AKSAK[metro] || {}).pasosDelCiclo || PASOS_DEL_CICLO_AKSAK;
    const pasos = [];
    for (let inicio = 0; inicio < 16; inicio += largoDelCiclo) pasos.push(...pasosDelCiclo.map((paso) => paso + inicio));
    return pasos;
  };
  // Pulsos FUERTES del aksak (donde cae el acento principal y el "dum" del tapan): down + "cojo".
  const FUERTES_118 = new Set(pasosDelCompas(REJILLA_AKSAK['11/8'].fuertes, '11/8'));
  const FUERTES_98 = new Set(pasosDelCompas(REJILLA_AKSAK['9/8'].fuertes, '9/8'));
  const FUERTES_78 = new Set(pasosDelCompas(REJILLA_AKSAK['7/8'].fuertes, '7/8'));

  function esGeneroBalkan(genre) {
    return /(balkan|balcan|gizak|brass.?band)/.test(String(genre || '').toLowerCase());
  }

  function recipeName() {
    const st = window.state || {};
    return String((st.autoComposerSongRecipe && st.autoComposerSongRecipe.name) || '').toLowerCase();
  }

  // Compás de la tonada actual: '11/8' | '9/8' | '7/8' | '4/4'.
  function balkanMeter() {
    const r = recipeName();
    if (/(kopanic|kopanitsa|gankino|11-8|11_8)/.test(r)) return '11/8';
    if (/(daychov|dajcov|9-8|9_8)/.test(r)) return '9/8';
    if (/(racenic|rachenitsa|7-8|7_8)/.test(r)) return '7/8';
    return '4/4'; // pravo / brass recto / default
  }

  function aksakOn() { return window.BALKAN_AKSAK !== false; }

  function balkanIs98() {
    if (!aksakOn()) return false;
    const st = window.state || {};
    if (!esGeneroBalkan(st.autoComposerGenre)) return false;
    return balkanMeter() === '9/8';
  }

  /** La rejilla aksak del compás vigente, en pasos del compás de 16 (todos sus ciclos), o null en
   *  4/4, fuera de balkan o con el aksak apagado: { metro, corcheas, pulsos, fuertes, inicios }. */
  function rejillaAksak() {
    if (!aksakOn()) return null;
    const st = window.state || {};
    if (!esGeneroBalkan(st.autoComposerGenre)) return null;
    const metro = balkanMeter();
    const rejilla = REJILLA_AKSAK[metro];
    if (!rejilla) return null;
    return {
      metro,
      corcheas: pasosDelCompas(rejilla.pasosDeCorchea, metro),
      pulsos: pasosDelCompas(rejilla.pulsos, metro),
      fuertes: pasosDelCompas(rejilla.fuertes, metro),
      inicios: pasosDelCompas([0], metro),   // dónde empieza cada ciclo: 0,8 en 7/8 y 9/8; 0 en 11/8
    };
  }

  /** Posición REAL (en pasos, fraccionaria) del paso `paso` con las corcheas del aksak iguales, o
   *  null si no hay aksak. Las corcheas son anclas (corchea k del ciclo → k·8/corcheas) y lo que
   *  cae entre dos (el paso 4 del 7/8) se reparte en proporción, sin cambiar el orden. */
  function posicionAksak(paso) {
    if (!rejillaAksak()) return null;
    const rejilla = REJILLA_AKSAK[balkanMeter()];
    const pasoEnCompas = ((Math.round(Number(paso) || 0) % 16) + 16) % 16;
    const largoDelCiclo = rejilla.pasosDelCiclo;
    const ciclo = Math.floor(pasoEnCompas / largoDelCiclo);
    const pasoEnCiclo = pasoEnCompas - ciclo * largoDelCiclo;
    const largoCorchea = largoDelCiclo / rejilla.corcheas;
    const anclas = rejilla.pasosDeCorchea.map((pasoAncla, corchea) => [pasoAncla, corchea * largoCorchea])
      .concat([[largoDelCiclo, largoDelCiclo]]);
    for (let k = 0; k < anclas.length - 1; k += 1) {
      const [desde, posicionDesde] = anclas[k];
      const [hasta, posicionHasta] = anclas[k + 1];
      if (pasoEnCiclo >= desde && pasoEnCiclo < hasta) {
        return ciclo * largoDelCiclo + posicionDesde + (pasoEnCiclo - desde) / (hasta - desde) * (posicionHasta - posicionDesde);
      }
    }
    return pasoEnCompas;
  }

  function clampPitch(p) {
    let v = Math.round(Number(p) || 60);
    while (v > 88) v -= 12;
    while (v < 45) v += 12;
    return v;
  }

  // Los adornos se desplazan en FRACCIÓN DE PASO: en segundos fijos el mismo gesto cae en un
  // sitio distinto según el tempo de la canción (ver noteSecondsFromSteps en music-utils).
  const medioPasoBalkan = () => ((typeof window.microShiftDePaso === 'function') ? window.microShiftDePaso(0.5) : 0.09);
  const antesDelPulsoBalkan = () => ((typeof window.microShiftDePaso === 'function') ? window.microShiftDePaso(-0.32) : -0.04);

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

  // Hash bien distribuido (la secuencia lineal agrupaba y adornaba casi todo).
  function hash100(seed, i) {
    let x = ((seed >>> 0) * 2654435761 + (i >>> 0) * 40503 + 0x9e3779b9) >>> 0;
    x ^= x >>> 15; x = (x * 2246822519) >>> 0; x ^= x >>> 13;
    return (x >>> 0) % 100;
  }

  function snapEscalaViva() {
    const intervals = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const tonic = Number((window.state || {}).autoComposerPhraseRoot) || 48;
    if (typeof window.quantizeToGenreScale === 'function' && Array.isArray(intervals) && intervals.length) {
      return (p) => window.quantizeToGenreScale(Math.round(Number(p) || 60), tonic, intervals);
    }
    return (p) => Math.round(Number(p) || 60);
  }

  // Pliega la línea ENTERA octava a octava si su mediana se sale del registro CÓMODO del
  // solista balcánico (clarinete/trompeta ≈ G3-G5), conservando el contorno; y baja outliers
  // sueltos muy agudos. El contorno lo hereda del n-gram árabe (puede irse de rango y estirar
  // el sample = desafine, lección [[trumpet-salsa-register-fold]]).
  function plegarRegistroSolista(notas) {
    if (!notas.length) return notas;
    // El VIOLÍN balcánico vive en un registro CÁLIDO (bajo E5). Con techo 79 (G5) se quedaba en
    // 74-83 = agudo/vidrioso → "no suena a violín, es otra cosa". Techo bajo (74) + banco desde 56
    // para el violín; clarinete/trompeta toleran más agudo (79/84). Detección por el lead resuelto.
    const leadInst = (typeof window.getGenreTrackInstrument === 'function')
      ? String(window.getGenreTrackInstrument(String((window.state || {}).autoComposerGenre || ''), 'lead') || '')
      : '';
    const esViolinBalkan = /violin|fiddle/i.test(leadInst);
    const techoMediana = esViolinBalkan ? 70 : 79;
    const techoNota = esViolinBalkan ? 74 : 84;    // violín: banco 56-100, no pasar de ~D5 (cálido)
    const sueloNota = esViolinBalkan ? 56 : 50;    // banco de violín empieza en 56 (bajo = sin sample)
    const ordenadas = notas.map((n) => Number(n.pitch) || 60).sort((a, b) => a - b);
    let mediana = ordenadas[Math.floor(ordenadas.length / 2)];
    let shift = 0;
    while (mediana > techoMediana && shift > -24) { mediana -= 12; shift -= 12; }
    while (mediana < 55 && shift < 24) { mediana += 12; shift += 12; }
    for (const n of notas) {
      let p = (Number(n.pitch) || 60) + shift;
      while (p > techoNota) p -= 12;
      while (p < sueloNota) p += 12;
      n.pitch = p;
    }
    return notas;
  }

  // EXPRESIÓN balcánica: encaje en escala (hijaz/doble armónica → conserva la 2ª aumentada) +
  // dinámica con acento en el pulso aksak + ornamentación densa (trino/grace diatónicos).
  function expresar(notas, seed, opciones) {
    const snap = snapEscalaViva();
    const ns = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    plegarRegistroSolista(ns);                                           // 0) registro cómodo del solista
    for (const n of ns) n.pitch = snap(n.pitch);
    // RE-TIEMPO AKSAK (07-23): la melodía venía en rejilla de 16 SEMICORCHEAS (4/4) → sonaba RECTA
    // aunque el compás fuera 9/8 o 7/8 (el aksak solo llegaba a los acentos). Aquí las notas se
    // re-cuantizan a la rejilla de CORCHEAS del aksak (las de REJILLA_AKSAK, dos ciclos por compás) → el lead
    // COJEA de verdad (2+2+2+3 / 2+2+3), no solo la velocity.
    const rejillaDelAksak = rejillaAksak();
    if (rejillaDelAksak) {
      const grid = rejillaDelAksak.corcheas;
      // UNA NOTA POR CASILLA (2026-08-23). El mapeo a la casilla MÁS CERCANA apilaba notas:
      // el generador escribe 6-10 ataques por compás (carreras de semicorcheas al 60 %) y aquí
      // se comprimen a 9 (o 7) casillas, así que dos alturas caían en el mismo startStep. En un
      // clarinete o un violín —voces MONOFÓNICAS— eso no es un acorde, es el artefacto que el
      // oído lee como "desafinado/fantasmal". Y al recalcular la duración abajo, las coincidentes
      // daban 0 → 1 paso, justo en la voz que se quiere ligada.
      // Ahora cada nota va a la casilla libre más cercana (la carrera se REPARTE por el compás
      // en vez de colapsar); si el compás se queda sin casillas, la nota sobra y se descarta —
      // un compás aksak no admite más ataques que corcheas tiene.
      const porCompas = new Map();
      for (const n of ns) {
        const compas = Math.floor((Number(n.startStep) || 0) / 16);
        if (!porCompas.has(compas)) porCompas.set(compas, []);
        porCompas.get(compas).push(n);
      }
      const supervivientes = [];
      for (const [compas, delCompas] of porCompas) {
        delCompas.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
        const ocupadas = new Set();
        for (const n of delCompas) {
          const posEnCompas = (Number(n.startStep) || 0) % 16;
          let mejor = -1;
          let mejorDist = Infinity;
          for (const g of grid) {
            if (ocupadas.has(g)) continue;
            const d = Math.abs(g - posEnCompas);
            if (d < mejorDist) { mejorDist = d; mejor = g; }
          }
          if (mejor < 0) continue;                       // compás lleno: la nota sobra
          ocupadas.add(mejor);
          n.startStep = compas * 16 + mejor;
          supervivientes.push(n);
        }
      }
      ns.length = 0;
      ns.push(...supervivientes);
      ns.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      for (let i = 0; i < ns.length; i += 1) {
        const cur = Number(ns[i].startStep) || 0;
        const next = (i + 1 < ns.length) ? Number(ns[i + 1].startStep) : cur + 3;
        ns[i].durationSteps = Math.max(1, next - cur);
      }
    }
    // ARCO DE FRASE (07-26, "balkan suena fatal"): había acento de COMPÁS pero no de FRASE.
    // Con solo el acento métrico, todas las frases pegan igual de fuerte de principio a fin y
    // los pulsos fuertes marcan como un metrónomo — que es justo lo que suena a máquina. El
    // arco (crecer hacia el pico melódico, apagarse en la resolución) y el jitter de dedos son
    // la misma capa que respira en la falseta flamenca: no son flamencos, son de cualquiera
    // que toque. Va ANTES del acento métrico a propósito: en esta música el compás manda, así
    // que tiene la última palabra sobre la velocity.
    if (typeof window.aplicarArcoDinamico === 'function') {
      window.aplicarArcoDinamico(ns, { seed, profundidad: 0.20, jitterDedos: 6, velocityMin: 34, velocityMax: 118 });
    }
    // Dinámica: acento en los pulsos fuertes del esqueleto del metro vigente.
    const fuertes = rejillaDelAksak ? new Set(rejillaDelAksak.fuertes) : new Set([0, 8]);
    for (const n of ns) {
      const fuerte = fuertes.has((Number(n.startStep) || 0) % 16);
      n.velocity = Math.max(34, Math.min(118, Math.round((Number(n.velocity) || 80) * (fuerte ? 1.12 : 0.9))));
    }
    // El papel de SEGUNDA VOZ llega por parámetro, no apagando un global: un global
    // lo comparten todos los clips y mutarlo aquí dejaba al solista sin adornos si dos clips
    // se procesaban intercalados (defecto introducido y corregido el mismo día, 2026-08-23).
    if (opciones && opciones.sinAdornos === true) return ns;
    const salida = [];
    for (let i = 0; i < ns.length; i += 1) {
      const n = ns[i];
      const dur = Number(n.durationSteps) || 1;
      const ini = Number(n.startStep) || 0;
      const vel = Number(n.velocity) || 60;
      const p = Number(n.pitch) || 60;
      const h = hash100(seed, i);
      // Vecinos de ESCALA: el superior y el inferior reales (en escala balkan la distancia
      // a uno de ellos es la 2ª AUMENTADA — el intervalo que da el sabor; lo buscamos como
      // ornamento en vez de aplanarlo a un semitono cualquiera).
      const sup1 = snap(p + 1); const up = sup1 > p ? sup1 : snap(p + 2);
      const inf1 = snap(p - 1); const down = inf1 < p ? inf1 : snap(p - 2);
      // Acentuar el ornamento si el vecino está a 2ª aumentada (3 semitonos): es LA seña.
      const vecinoAumentado = (up - p === 3) ? up : ((p - down === 3) ? down : null);
      // MORDENTE sobre nota larga (~22%): nota-vecino-nota MUY rápido (típico del clarinete
      // balcánico). Si hay 2ª aumentada disponible, el mordente la usa (color inconfundible).
      // DENSIDAD DE ADORNO (2026-07-29). Era 22% mordente + 18% apoyatura = ~40% de las
      // notas adornadas, y cada adorno mete un cambio de dirección (un mordente es
      // nota-vecino-nota: dos reversos él solo). Sumado a las carreras virtuosas del
      // generador —60% de las frases— el marcador eval:bandmelody medía 75% de REVERSOS en
      // balkan, el peor de los 13 géneros de banda (flamenco 51%, gypsyswing 67%), lo que
      // su propia leyenda llama "contorno aimless: no sabe a dónde ir". Es exactamente el
      // "nunca ha sonado melódico" del usuario: no desafina, ZIGZAGUEA, y la línea no se
      // llega a oír debajo del adorno.
      // El adorno es idiomático y NO se quita: se dosifica, que es lo que hace un clarinetista
      // de verdad — adorna las notas que lo piden, no cuatro de cada diez.
      // Knob: BALKAN_ORNAMENT_AMOUNT (1 = la densidad vieja).
      const dosisAdorno = Number.isFinite(Number(window.BALKAN_ORNAMENT_AMOUNT))
        ? Math.max(0, Math.min(1, Number(window.BALKAN_ORNAMENT_AMOUNT))) : 0.6;
      const umbralMordente = Math.round(22 * dosisAdorno);
      const umbralApoyatura = umbralMordente + Math.round(18 * dosisAdorno);
      if (dur >= 3 && h < umbralMordente) {
        // MORDENTE FUGAZ (r188, misma cura que flamenco r187 "suena a estudiante"): el rebote
        // vivía a paso ENTERO (150-230ms a tempo lento = alumno) y desplazaba la nota buena.
        // Ahora la nota principal queda EN el pulso con su duración y el rebote del clarinete
        // vive DENTRO (microShift ~90ms) — el trino balcánico de verdad.
        const mord = vecinoAumentado != null ? vecinoAumentado : up;
        salida.push(mkNota(p, ini, 1, vel));
        const notaMordB = mkNota(mord, ini, 1, vel * 0.66);
        // FRACCIÓN DE PASO, no segundos (07-26): 0.09 s fijos son el 72% del paso a 120 BPM y
        // el 84% a 140 — el rebote caía casi ENCIMA de la nota siguiente en vez de dentro de
        // su propio pulso, que es lo que embarraba el trino. Medio paso a cualquier tempo.
        notaMordB.microShift = medioPasoBalkan();
        salida.push(notaMordB);
        salida.push({ ...n, startStep: ini + 1, durationSteps: Math.max(1, dur - 1) });
      } else if (dur >= 2 && h < umbralApoyatura) {
        // APOYATURA ACCIACCATURA: la gracia se apretuja ~40ms ANTES del pulso (microShift
        // negativo) y la principal cae EN el pulso con su duración ÍNTEGRA — el "resbalón"
        // balcánico real, no la gracia lenta que robaba un paso. Hacia la 2ª aumentada si la hay.
        const grace = vecinoAumentado != null ? vecinoAumentado : (h % 2 === 0 ? up : down);
        const notaGraceB = mkNota(grace, ini, 1, vel * 0.55);
        notaGraceB.microShift = antesDelPulsoBalkan();   // el "resbalón": ~un tercio de paso antes
        salida.push(notaGraceB);
        salida.push({ ...n });
      } else if (opciones && opciones.deCuerdaFrotada && window.BALKAN_VIOLIN_GLISSANDO !== false
          && dur >= 3 && i > 0 && Math.abs(p - Number(ns[i - 1].pitch)) >= 3 && h >= 100 - Math.round(45 * dosisAdorno)) {
        // EL GLISSANDO DEL VIOLÍN (2026-10-11, comparando con «30 Different Fiddle Styles», klezmer/balcánico):
        // medido, nuestro violín de gankino entraba deslizando en el 0 % de las notas; el violín balcánico y el
        // klezmer DESLIZAN desde la nota anterior al llegar tras un salto (una 3ª o más) a una nota larga — el
        // gesto que más los distingue de un violín clásico. Solo cuerda frotada: el clarinete y la trompeta
        // tienen sus propios adornos arriba. Knob: window.BALKAN_VIOLIN_GLISSANDO = false.
        // RELATIVO, no absoluto (`bendDesde`, como guitar-bends): el pliegue de registro posterior mueve la nota de
        // octava y un `slideFromMidi` absoluto quedaba a 12 semitonos — el sampler lo tomaba por salto y no deslizaba
        // (A/B del 10-11: de 61 glissandi escritos, cero audibles). track-step-trigger lo resuelve con la nota que suena.
        salida.push({ ...n, bendDesde: Number(ns[i - 1].pitch) - p });
      } else {
        salida.push(n);
      }
    }
    return salida;
  }

  // API: muta midiClip.notes si el género es balcánico.
  function applyBalkanIdiom(midiClip, opts) {
    opts = opts || {};
    if (!esGeneroBalkan(opts.genre)) return;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    const seed = Math.abs(Math.round(Number(opts.seed) || 0)) % 1000;
    // PAPEL 'segunda' (2026-08-23, "todo a golpes"): la pista `instrument` (violín) no era
    // lead para el compositor y salía por la ruta secundaria SIN pasar por aquí — tocaba una
    // rejilla de 4/4 a ff encima de un tapan en 9/8, y era la única voz que no cojeaba. Ahora
    // entra como SEGUNDA VOZ: cuantizada al aksak y en registro como el solista, pero sin
    // adornos, con pocos ataques y LIGADA (cada nota dura hasta la siguiente): es la voz que
    // sostiene entre los pulsos, lo que a esta banda le faltaba — todas las demás pegan en
    // 0/5/9 y nadie llena el hueco.
    const esSegunda = opts.papel === 'segunda';
    // PAPEL 'heterofonia' (2026-10-19): el violín trae la tonada del clarinete copiada nota a
    // nota, CON los adornos del clarinete. Dos instrumentos con el mismo mordente en la misma
    // nota no son heterofonía, son un clarinete doblado. Se le quitan las gracias del otro y
    // se le ponen las suyas con otra semilla: otras notas adornadas, y el glissando de cuerda.
    const esHeterofonia = opts.papel === 'heterofonia';
    if (esHeterofonia) midiClip.notes = sinGraciasAjenas(midiClip.notes);
    // La dinámica es la del clarinete (ya pasó su arco y su acento): el violín frasea con él.
    const fuerzaDelSolistaPorPaso = esHeterofonia
      ? new Map(midiClip.notes.map((nota) => [Number(nota.startStep) || 0, Number(nota.velocity) || 80])) : null;
    const bancoDeLaPista = opts.pista && window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.bancoEfectivoDePista === 'function'
      ? String(window.UtilesDeClipMidi.bancoEfectivoDePista(opts.pista) || '') : '';
    if (midiClip.notes.length >= 3) {
      const semillaDeAdornos = esHeterofonia ? (seed + 500) % 1000 : seed;
      const notas = expresar(midiClip.notes, semillaDeAdornos, { sinAdornos: esSegunda, deCuerdaFrotada: /(violin|fiddle|viola)/i.test(bancoDeLaPista) });
      if (notas && notas.length) midiClip.notes = notas;
    }
    // DIRECTOR DE COMPÁS (07-30, el mismo que validó el oído en flamenco): decide qué
    // ataques sobreviven en cada compás del aksak. Va DESPUÉS de ornamentar, porque su
    // trabajo es precisamente elegir entre lo que la ornamentación ha puesto.
    //
    // Aquí importa más que en ningún otro sitio: el "cojo" del aksak (el paso largo final)
    // solo se OYE si los pasos que lo rodean respiran. Con la línea llena de ataques, el
    // 2+2+2+3 se percibe como un 4/4 apresurado — es la queja histórica del balcánico.
    // En 4/4 (pravo, brass recto) el aksak no aporta acentos, así que se usa el pulso
    // binario: el director sigue capando densidad pero sin inventarse un cojo que no hay.
    if (typeof window.aplicarDirectorDeCompas === 'function') {
      const acentos = balkanAcentosDelAksak() || [0, 4, 8, 12];
      // LA CARRERA DEL CLARINETE PASA ENTERA (2026-12-26). El tope protege el cojo del aksak de una línea llena de
      // ataques sueltos, pero una carrera no es eso: es un solo gesto, y recortada a siete notas ni corre ni deja oír el
      // compás (medido: 108 compases escritos con diez notas o más, ninguno llegaba entero). Solo la voz principal, solo
      // rachas de seis semicorcheas seguidas o más, y solo en el tercer compás de cada frase de cuatro, el de más empuje.
      const primerCompasDelClip = Math.max(0, Math.round(Number(opts.startBar) || 0));
      if (!esSegunda) window.aplicarDirectorDeCompas.gestos?.marcarRachas(midiClip.notes, [[1, 6]], (compas) => (primerCompasDelClip + compas) % 4 === 2);
      const dirigidas = window.aplicarDirectorDeCompas(midiClip.notes, {
        acentos,
        stepsPerBar: Number(opts.stepsPerBar) || window.STEPS || 16,
        startBar: opts.startBar,
        seed,
        // Una fanfarria toca más que una soleá, pero menos de lo que le salía: 7 ataques
        // por compás dejan hueco para que el metal respire entre frase y frase.
        // …SALVO EN EL 11/8 (2026-12-25): el compás entero es UN ciclo de once corcheas y la tonada lo llena casi todo
        // (contadas en transcripciones: dos gankinos, 9 y 10 notas por compás; tres kopanitsas, 8, 10 y 11). Con siete
        // caían las notas de paso, que son las que no están en un apoyo, y la línea quedaba a saltos.
        maxAtaques: esSegunda ? 3 : (balkanMeter() === '11/8' ? 9 : 7),
        respiracionFinal: esSegunda ? 0 : 3,
        penalizaGracia: 10,
        penalizaFueraDeAcento: 8,   // lo que cae fuera del aksak es justo lo que lo aplana
        graciaConSuNota: true,   // 12-26: el trino y el mordente van con su nota, no compiten con ella por el tope
      });
      window.aplicarDirectorDeCompas.gestos?.limpiar(midiClip.notes);
      if (dirigidas && dirigidas.length) midiClip.notes = window.aplicarDirectorDeCompas?.gestos ? window.aplicarDirectorDeCompas.gestos.limpiar(dirigidas) : dirigidas;
    }
    if (esSegunda) ligarSegundaVoz(midiClip.notes, Number(opts.stepsPerBar) || 16);
    // Va con el clarinete, no delante: un escalón por debajo para que se oiga la tonada a dos
    // voces y no un violín tapando al solista.
    if (esHeterofonia) cerrarHeterofonia(midiClip.notes, fuerzaDelSolistaPorPaso, bancoDeLaPista);
  }

  // Cierre de la heterofonía: la dinámica del clarinete, un escalón por debajo, y el registro.
  // expresar() pliega para un clarinete (suelo 50) y el violín empieza en Sol3: lo que el
  // clarinete toca por debajo, el violín lo toca a la octava, como haría el músico.
  function cerrarHeterofonia(notas, fuerzaDelSolistaPorPaso, bancoDeLaPista) {
    const esDeCuerda = /(violin|fiddle|viola)/i.test(bancoDeLaPista);
    for (const n of notas) {
      const fuerzaDelSolista = fuerzaDelSolistaPorPaso.get(Number(n.startStep) || 0);
      // Las gracias propias (pasos que el clarinete no ataca) conservan la suya, que ya va por debajo.
      if (Number.isFinite(fuerzaDelSolista) && !(Number(n.durationSteps) <= 1 && n.microShift)) n.velocity = fuerzaDelSolista;
      n.velocity = Math.max(30, Math.round((Number(n.velocity) || 80) * 0.85));
      if (esDeCuerda) while (Number(n.pitch) < 55) n.pitch = Number(n.pitch) + 12;
    }
  }

  // Deja la línea del solista sin sus adornos. Los de expresar() comparten paso con su nota:
  // la apoyatura es una gracia de un paso EN el mismo paso que la principal, y el mordente son
  // dos notas de un paso (la nota y el vecino) con la nota que vuelve en el paso siguiente.
  // Por paso queda la más larga y, a igual duración, la más fuerte (la gracia va al 55-66 %);
  // y el mordente vuelve a ser una nota larga. No se mira microShift: la agógica y el rubato
  // también lo ponen, a notas que no son adorno. De paso, una sola altura por paso: el violín
  // es monofónico aunque el lead lo lleve el saz con sus díadas.
  function sinGraciasAjenas(notas) {
    const porPaso = new Map();
    for (const n of (notas || [])) {
      if (!n || !Number.isFinite(Number(n.pitch))) continue;
      const inicio = Number(n.startStep) || 0;
      if (!porPaso.has(inicio)) porPaso.set(inicio, []);
      porPaso.get(inicio).push(n);
    }
    const limpias = [];
    let anteriorEraMordente = false;
    for (const inicio of [...porPaso.keys()].sort((a, b) => a - b)) {
      const delPaso = porPaso.get(inicio).sort((a, b) => (Number(b.durationSteps) || 1) - (Number(a.durationSteps) || 1)
        || (Number(b.velocity) || 0) - (Number(a.velocity) || 0));
      const principal = delPaso[0];
      const anterior = limpias[limpias.length - 1];
      if (anteriorEraMordente && anterior && Number(anterior.pitch) === Number(principal.pitch)
          && (Number(anterior.startStep) || 0) + 1 === inicio) {
        anterior.durationSteps = 1 + (Number(principal.durationSteps) || 1);   // el mordente se cierra
        anteriorEraMordente = false;
        continue;
      }
      const limpia = { ...principal };
      delete limpia.bendDesde;
      limpias.push(limpia);
      anteriorEraMordente = delPaso.length > 1 && (Number(principal.durationSteps) || 1) <= 1;
    }
    return limpias;
  }

  // La segunda voz SOSTIENE: cada nota dura hasta el ataque siguiente (la última, hasta el
  // fin del compás) y va un escalón por debajo del solista en velocity para no competir.
  function ligarSegundaVoz(notas, stepsPerBar) {
    if (!Array.isArray(notas) || !notas.length) return;
    notas.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    for (let i = 0; i < notas.length; i += 1) {
      const inicio = Number(notas[i].startStep) || 0;
      const finCompas = (Math.floor(inicio / stepsPerBar) + 1) * stepsPerBar;
      const siguiente = (i + 1 < notas.length) ? Number(notas[i + 1].startStep) : finCompas;
      notas[i].durationSteps = Math.max(2, Math.min(finCompas, siguiente) - inicio);
      notas[i].velocity = Math.max(34, Math.round((Number(notas[i].velocity) || 80) * 0.82));
    }
  }

  // TAPAN (davul) por compás y metro: "dum" grave en los pulsos fuertes (kick), "tek" de
  // baqueta en los rápidos (hihat), backbeat seco (snare). Reemplaza el patrón por defecto
  // (que para balkan caía a un kit recto = pop).
  function applyBalkanDrums(state) {
    state = state || window.state;
    if (!state || !state.patterns) return;
    if (!esGeneroBalkan(state.autoComposerGenre)) return;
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
    let meter = balkanMeter();
    if (!aksakOn() && REJILLA_AKSAK[meter]) meter = '4/4';
    // VARIANTE DE TAPAN POR CANCIÓN (medido: drums=1 en eval:variety — el davul
    // de un horo era idéntico al siguiente): 3 sabores de "ka" (hihat) por
    // metro; los dum/tek del aksak NO se tocan (son la seña del compás cojo).
    // Publicado en autoComposerSongDrumVariant desde el reroll.
    const varTapan = Math.abs(Number(state.autoComposerSongCounter) || 0) % 3;
    state.autoComposerSongDrumVariant = 'balkan-' + ['corrido', 'aireado', 'rodado'][varTapan];
    if (meter === '11/8') {
      // kopanica / gankino (2+2+3+2+2), UN ciclo por compás: "dum" en el down y en el LARGO del centro
      // (paso 6, el apoyo que se sostiene y donde el baile pisa); "tek" en los dos rápidos de cada
      // lado (3 y 13); el 10 —la salida del largo— lo marca el ka. Corcheas en 0,1,3,4,6,7,9,10,12,13,15.
      const KA_118 = [
        [0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15],
        [0, 3, 6, 9, 10, 13],
        [0, 1, 3, 4, 6, 9, 10, 12, 13, 15],
      ];
      set('kick', [0, 6], FUERTES_118, 0.96, 0.68);
      set('snare', [3, 13], FUERTES_118, 0.66, 0.52);
      set('hihat', KA_118[varTapan], FUERTES_118, 0.58, 0.34);
    } else if (meter === '9/8') {
      // daychovo (2+2+2+3), DOS ciclos por compás (REJILLA_AKSAK): "dum" (kick) grave en el down,
      // el 3er pulso y el cojo final → marca el balanceo cojo; "tek" (snare) de baqueta en el 2º
      // pulso; "ka" (hihat) en corcheas para que el ritmo RUEDE. Pasos del ciclo = corcheas 0..7.
      const KA_98 = [
        [0, 1, 2, 3, 4, 5, 6, 7],
        [0, 2, 4, 6, 7],
        [0, 1, 2, 4, 5, 6, 7],
      ];
      set('kick', pasosDelCompas([0, 4, 6], '9/8'), FUERTES_98, 0.96, 0.68);
      set('snare', pasosDelCompas([2], '9/8'), FUERTES_98, 0.66, 0.52);
      set('hihat', pasosDelCompas(KA_98[varTapan], '9/8'), FUERTES_98, 0.58, 0.34);
    } else if (meter === '7/8') {
      // račenica (2+2+3), DOS ciclos por compás: dum en down y cojo; tek en el 2º pulso; ka en
      // corcheas (0,1,2,3,5,6,7 del ciclo; el 4 es la semicorchea que redobla antes del cojo).
      const KA_78 = [
        [0, 1, 2, 3, 5, 6],
        [0, 2, 5, 6],
        [0, 1, 2, 3, 4, 5, 6, 7],
      ];
      set('kick', pasosDelCompas([0, 5], '7/8'), FUERTES_78, 0.96, 0.68);
      set('snare', pasosDelCompas([2], '7/8'), FUERTES_78, 0.64, 0.5);
      set('hihat', pasosDelCompas(KA_78[varTapan], '7/8'), FUERTES_78, 0.56, 0.34);
    } else if (/balkanbeats/.test(String(state.autoComposerGenre || '').toLowerCase())) {
      // BALKANBEATS 4/4 = BREAKBEAT electrónico bajo el brass (la promesa del género:
      // "brass band sobre beat electrónico"). Antes recibía el MISMO tapan recto que
      // balkan → eran clones (auditoría 07-17). En los metros aksak (arriba) SÍ comparte
      // el tapan: el compás cojo es la seña balcánica también en la pista de baile.
      // Tres roturas por canción (varTapan): clásica, con arrastre, funky.
      const BREAK_KICK = [[0, 10], [0, 7, 10], [0, 6, 10]];
      const BREAK_SNARE = [[4, 12], [4, 12, 15], [4, 12]];
      const BREAK_KA = [
        [0, 2, 4, 6, 8, 10, 12, 14],
        [2, 6, 10, 14],
        [0, 2, 5, 6, 8, 10, 13, 14],
      ];
      const strongBreak = new Set([0, 4, 12]);
      set('kick', BREAK_KICK[varTapan], strongBreak, 0.94, 0.74);
      set('snare', BREAK_SNARE[varTapan], strongBreak, 0.7, 0.4);
      set('hihat', BREAK_KA[varTapan], strongBreak, 0.55, 0.36);
    } else {
      // 4/4 DESDOBLADO por receta (auditoría 07-17: cocek/pravo/brass-band/saz-semai
      // compartían EXACTAMENTE el mismo tapan recto → media familia sonaba clónica).
      const KA_44 = [
        [0, 2, 4, 6, 8, 10, 12, 14],
        [0, 2, 4, 8, 10, 12],
        [0, 3, 4, 6, 8, 11, 12, 14],
      ];
      const strong44 = new Set([0, 8]);
      const receta44 = recipeName();
      if (/cocek/.test(receta44)) {
        // ČOČEK: el dum SINCOPADO (0, "y" del 1, 3er pulso) — el balanceo de caderas
        // roma, no la marcha recta del brass band.
        set('kick', [0, 3, 8], strong44, 0.94, 0.7);
        set('snare', [4, 12], strong44, 0.6, 0.48);
        set('hihat', KA_44[varTapan], strong44, 0.56, 0.34);
      } else if (/pravo/.test(receta44)) {
        // PRAVO HORO: paso de aldea pesado en DOS — dum en los 2 pulsos, tek de
        // respuesta, ka sobrio (sin el muro de corcheas del brass).
        set('kick', [0, 8], strong44, 0.92, 0.72);
        set('snare', [4, 12], strong44, 0.64, 0.5);
        set('hihat', [0, 4, 8, 12], strong44, 0.5, 0.34);
      } else if (/semai/.test(receta44)) {
        // SAZ-SEMAI (anatolio, íntimo): percusión RALA — dum espaciado sin backbeat,
        // que deje sitio al saz (era el mismo tapan de fanfarria que el brass-band).
        set('kick', [0, 10], strong44, 0.82, 0.62);
        set('snare', [], strong44, 0.5, 0.4);
        set('hihat', [0, 4, 8, 12], strong44, 0.44, 0.3);
      } else {
        // BRASS BAND recto: dum en negras, tek backbeat 2 y 4, ka en corcheas.
        set('kick', [0, 4, 8, 12], strong44, 0.92, 0.72);
        set('snare', [4, 12], strong44, 0.62, 0.5);
        set('hihat', KA_44[varTapan], strong44, 0.56, 0.34);
      }
    }
    if (Array.isArray(state.patterns.clap)) set('clap', [], new Set(), 0, 0);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DINÁMICA POR SECCIÓN (Lote 3, molde de applyFlamencoSectionDynamics): la
  // fanfarria balcánica era un MURO constante — todo sonando siempre igual. Ahora
  // respira por macro-fase: entrada templada → el horo sube → clímax de banda →
  // y el momento roma: EL SOLO — la banda calla y el clarinete/trompeta cuenta lo
  // suyo sobre el vamp. En BALKANBEATS el 'break' es un DROP de pista de baile:
  // bombo y bajo FUERA del todo, y la vuelta en la fase siguiente pega el doble.
  // ══════════════════════════════════════════════════════════════════════════
  const BALKAN_SECTION_TEXTURE = {
    intro:  { lead: 0.72, brass: 0.55, flute: 0.0,  strings: 0.5, pad: 0.6,  chords: 0.55, bass: 0.6,  kick: 0.5,  snare: 0.35, hihat: 0.4 },
    build:  { lead: 0.9,  brass: 0.85, flute: 0.5,  strings: 0.7, pad: 0.75, chords: 0.8,  bass: 0.85, kick: 0.8,  snare: 0.6,  hihat: 0.7 },
    groove: { lead: 1.0,  brass: 1.0,  flute: 0.7,  strings: 0.8, pad: 0.8,  chords: 0.9,  bass: 0.9,  kick: 0.95, snare: 0.7,  hihat: 0.8 },
    peak:   { lead: 1.05, brass: 1.1,  flute: 0.85, strings: 0.9, pad: 0.85, chords: 1.0,  bass: 1.0,  kick: 1.05, snare: 0.85, hihat: 0.9 },
    // EL SOLO: el solista arriba, la banda a media luz; el "ka" sigue marcando el
    // compás cojo en la memoria del oyente (en balkanbeats el drop lo vacía más).
    break:  { lead: 1.1,  brass: 0.45, flute: 0.0,  strings: 0.3, pad: 0.5,  chords: 0.6,  bass: 0.55, kick: 0.0,  snare: 0.0,  hihat: 0.25 },
    outro:  { lead: 0.8,  brass: 0.7,  flute: 0.3,  strings: 0.6, pad: 0.6,  chords: 0.7,  bass: 0.7,  kick: 0.6,  snare: 0.4,  hihat: 0.5 },
    // `final` FALTABA (2026-08-23): es el CLÍMAX real del tema (0,82-0,94, energía 0,90 en
    // AUTO_DJ_MACRO_PHASE_TEMPLATE) y sin fila caía a `loop`, o sea que el momento más alto
    // se mezclaba igual que el cuerpo. Por encima de `peak`: aquí entra la banda entera.
    final:  { lead: 1.08, brass: 1.15, flute: 0.9,  strings: 0.95, pad: 0.9, chords: 1.05, bass: 1.05, kick: 1.1,  snare: 0.9,  hihat: 0.95, instrument: 0.9 },
    loop:   { lead: 1.0,  brass: 1.0,  flute: 0.7,  strings: 0.8, pad: 0.8,  chords: 0.9,  bass: 0.9,  kick: 0.95, snare: 0.7,  hihat: 0.8 },
  };
  // El VIOLÍN (`instrument`, declarado el 2026-08-03) no estaba en la tabla: su fader se
  // quedaba donde cayera, el mismo hueco por el que se añadió `brass` el 08-14. Como es la
  // SEGUNDA VOZ (ligada, sostiene entre pulsos), va un escalón por debajo del solista.
  const VIOLIN_SEGUNDA_POR_FASE = {
    intro: 0.5, groove: 0.75, build: 0.7, peak: 0.85, break: 0.35, final: 0.9, outro: 0.55, loop: 0.75,
  };
  let ultimaFaseBalcana = null;
  function applyBalkanSectionDynamics() {
    const st = window.state;
    if (!st) return;
    const fase = String(st.autoComposerMacroPhase || 'loop').toLowerCase();
    if (fase === ultimaFaseBalcana) return;            // solo al CAMBIAR de sección
    const tex = BALKAN_SECTION_TEXTURE[fase] || BALKAN_SECTION_TEXTURE.loop;
    ultimaFaseBalcana = fase;
    const esBalkanbeats = /balkanbeats/.test(String(st.autoComposerGenre || '').toLowerCase());
    if (typeof setChannelVolume === 'function' && st.channels) {
      // UN SOLO DUEÑO POR FADER (2026-11-10, espía de setChannelVolume en balkanbeats). El director musical tiene papel
      // para lead, metal, flauta, cuerdas, acordes y colchón y lleva su fader cada compás hacia su objetivo; esta textura
      // se los escribía otra vez al entrar en cada sección. Resultado medido: acordes 0,03 → 1,00 en el primer compás del
      // pico y después 0,50 → 0,25 → 0,13 → 0,06 (el director apagándolos, porque allí descansan); el colchón igual en
      // cada sección, y el violín de balkan 0,75 → 0,38 → 0,19. Una ráfaga a todo volumen que nadie pidió. Lo que el
      // director dirige es suyo; aquí queda lo que no dirige nadie (bajo, bombo, caja, charles y las voces sin papel).
      const generoDeLaTextura = String(st.autoComposerGenre || '').toLowerCase();
      const loDirigeElDirector = (id) => Number.isFinite(window.DirectorMusical?.volObjetivo?.(generoDeLaTextura, fase, id));
      const setVol = (id, v) => {
        if (loDirigeElDirector(id)) return;
        if (st.channels[id] && !st.channels[id].muted && !faderEnManosDelUsuario(id)) {
          // El 0 del break (kick/snare fuera; en balkanbeats también bajo y hihat) es
          // silencio PEDIDO: sellado contra la siembra y el balance (censo de pausas
          // 2026-07-31, S1). El restaurador de salida y la fase siguiente lo limpian.
          try { setChannelVolume(id, v, v <= 0.001 ? { silencioIntencional: "balkan-seccion" } : { nivelDeSeccion: true }); } catch (e) { window.RedDeFallos?.avisar(e, 'setChannelVolume'); }
        }
      };
      setVol('lead', tex.lead);
      // EL METAL, QUE NO ESTABA (2026-08-14, auditoría de mezcla): esta textura gobernaba
      // lead/flauta/cuerdas/pad/acordes/bajo/percusión… y NO `brass`. En una banda balcánica
      // el metal ES el género, y sin gobernador su fader se quedaba donde cayera: medido
      // 0,26-0,30 con 90-116 notas escritas, o sea −26/−28 dB bajo objetivo — la trompeta
      // tocando debajo de la mesa. Va POR ENCIMA del lead en groove/peak (la fanfarria
      // manda) y cede en el break, que es del solista.
      setVol('brass', tex.brass);
      setVol('flute', tex.flute);
      setVol('strings', tex.strings);
      setVol('pad', tex.pad);
      setVol('chords', tex.chords);
      // DROP de balkanbeats: en el break el grave desaparece del todo (bajo Y "ka");
      // en balkan acústico el bajo susurra bajo el solo (la tuba nunca abandona).
      setVol('bass', (esBalkanbeats && fase === 'break') ? 0 : tex.bass);
      setVol('kick', tex.kick);
      setVol('snare', tex.snare);
      setVol('hihat', (esBalkanbeats && fase === 'break') ? 0 : tex.hihat);
      setVol('instrument', Number(tex.instrument ?? VIOLIN_SEGUNDA_POR_FASE[fase] ?? VIOLIN_SEGUNDA_POR_FASE.loop));
    }
  }
  function applyBalkanVariationTick() {
    const st = window.state;
    if (!st || !esGeneroBalkan(st.autoComposerGenre)) {
      if (ultimaFaseBalcana !== null) {
        // RESTAURAR al salir del género (oído 07-19): el break (kick=0, snare=0, bajo=0
        // en balkanbeats) quedaba PEGADO al género siguiente.
        // Al DEFAULT del canal, no a 1 (censo 2026-07-31, S11): el 1 plano era un pico
        // de un compás hasta que el balance convergía. Misma tabla que el balance.
        if (st && st.channels && typeof setChannelVolume === 'function') {
          const volsNeutros = window.AUTO_COMPOSER_DEFAULT_CHANNEL_VOLS || {};
          // `brass` e `instrument` FALTABAN en el restaurador (2026-08-23): el 0,45 de metal
          // del break y el fader del violín se quedaban PEGADOS al género siguiente — que es
          // exactamente el bug que este bloque dice arreglar.
          ['lead', 'brass', 'instrument', 'flute', 'strings', 'pad', 'chords', 'bass', 'kick', 'snare', 'hihat'].forEach((id) => {
            if (st.channels[id] && !st.channels[id].muted && !faderEnManosDelUsuario(id)) { try { setChannelVolume(id, Number(volsNeutros[id]) || 0.75); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
          });
        }
        ultimaFaseBalcana = null;
      }
      return;
    }
    applyBalkanSectionDynamics();
  }
  window.applyBalkanVariationTick = applyBalkanVariationTick;

  window.applyBalkanIdiom = applyBalkanIdiom;
  // ACENTOS DEL AKSAK, para que la MELODÍA se apoye donde se apoya el tapan (igual que
  // `flamencoAcentosDelPalo` y `arabicAcentosDelIqa`). Sin esto la dinámica del lead usaba
  // aritmética de 4/4 y el resultado era demoledor justo en lo que define al género: en
  // račenica 7/8 los dos pulsos que no son el down caían en "contratiempo" y salían con la
  // velocity MÁS BAJA de la frase, y en kopanica 9/8 pasaba lo mismo con los dos últimos. El paso largo final ES el "cojo" del aksak: el balanceo entero del
  // balcánico se aplanaba en la melodía mientras la percusión sí lo marcaba.
  // En 4/4 (pravo, brass recto) devuelve null: ahí la regla binaria ya es la correcta.
  function balkanAcentosDelAksak() {
    if (!aksakOn()) return null;
    const metro = balkanMeter();
    const rejilla = REJILLA_AKSAK[metro];
    return rejilla ? pasosDelCompas(rejilla.pulsos, metro) : null;   // 11/8 0,3,6,10,13 · 9/8 0,2,4,6 · 7/8 0,2,5 (por ciclo)
  }

  window.balkanAcentosDelAksak = balkanAcentosDelAksak;
  balkanMeter.rejilla = rejillaAksak;        // cuelga de balkanMeter (window.balkanMeter): sin global nuevo
  // El tapan es de este idioma: el fill genérico no lo pisa. Salvo el balkanbeats en 4/4, que es un breakbeat y sí lo admite.
  balkanMeter.escribeLaBateria = (genero) => esGeneroBalkan(genero)
    && !(/balkanbeats/.test(String(genero || '').toLowerCase()) && balkanMeter() === '4/4');
  // El remate de cambio de sección: tek de baqueta en las corcheas del último tramo, alrededor del dum cojo y sin tocarlo.
  // En el 7/8 cabe la semicorchea del paso 12, el relleno que la rejilla reserva para redoblar antes del cojo.
  const REMATE_DE_TAPAN = { '11/8': [10, 12, 13, 15], '9/8': [10, 12, 13, 15], '7/8': [10, 11, 12, 14, 15], '4/4': [12, 14, 15] };
  balkanMeter.remateDeSeccion = () => ({ pista: 'snare', pasos: REMATE_DE_TAPAN[aksakOn() ? balkanMeter() : '4/4'] });
  balkanMeter.posicionAksak = posicionAksak; // el reloj del aksak (get-step-timing)
  window.balkanMeter = balkanMeter;
  window.balkanIs98 = balkanIs98;
  window.applyBalkanDrums = applyBalkanDrums;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[BalkanIdiom] cargado');
})();
