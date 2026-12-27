/**
 * CONTRAPUNTO DE SEGUNDO ATRIL — una voz que habla A LA VEZ que el solista, no su sombra.
 * ============================================================================
 * Auditoría 2026-08-22 (mirada de compositor): en clásica, orquestal, cine y medieval las
 * voces secundarias DOBLAN al lead en paralelo (3ª arriba, 6ª abajo, octava) con su MISMO
 * ritmo. Es orquestación legítima para una sección, pero no hay ninguna voz independiente:
 * lo que suena es "pad con melodía encima". Lo que hace que una textura de cuerdas suene a
 * cuarteto y no a colchón es el contrapunto: dos líneas con ritmo propio y movimiento
 * contrario, consonantes en lo fuerte, libres en lo débil.
 *
 * Esto deriva del lead una segunda voz de especie segunda/tercera, con las reglas que de
 * verdad se oyen:
 *  1) RITMO COMPLEMENTARIO. La voz entra en los pulsos 1 y 3 (blancas); donde el solista
 *     SOSTIENE una nota larga, la voz se mueve (nota de paso en el 2 o el 4); donde el
 *     solista corre, la voz sostiene. Nunca copia el ritmo del lead: si lo copiara sería
 *     doblaje.
 *  2) MOVIMIENTO CONTRARIO PREFERENTE. Si el lead ha subido desde la última nota de la voz,
 *     la voz baja (y viceversa). Es el gesto que el oído reconoce como "dos voces".
 *  3) CONSONANCIA EN LO FUERTE. En cada onset la voz elige entre 3ª, 6ª, 5ª y 8ª por DEBAJO
 *     del lead (segundo atril = registro inferior), prefiriendo las imperfectas (3ª/6ª); las
 *     perfectas (5ª/8ª) se permiten pero NUNCA dos seguidas por movimiento paralelo — las
 *     quintas paralelas son lo único que la armonía clásica prohíbe de verdad.
 *  4) NOTAS DE PASO EN LO DÉBIL. El paso va por grado conjunto hacia la siguiente nota
 *     fuerte; puede ser disonante (2ª/4ª/7ª): es de paso y está en lo débil.
 *  5) ESCALA Y ACORDE. Todo se cuantiza a la escala viva; las notas largas se asientan en
 *     nota del acorde del compás (lo pone el llamador con su ancla, igual que el doblaje).
 *
 * Determinista por clip (semilla): dos corridas dan la misma voz. Solo devuelve NOTAS; no
 * toca el lead. Knob: window.ORCHESTRAL_COUNTERPOINT = false (vuelve al doblaje −8).
 */
(function () {
  'use strict';

  // 3ªm, 3ªM, 6ªm, 6ªM, 5ª, 8ª y las 10ªs (3ª + octava): sin las décimas, cuando el lead
  // salta hacia arriba todas las candidatas "por debajo del lead" quedan por ENCIMA de la
  // nota anterior de la voz y el contrario es imposible — medido: 1 contrario de 5.
  const CONSONANCIAS_ABAJO = [-3, -4, -8, -9, -7, -12, -15, -16];
  // POR ENCIMA cuando el atril es agudo (flauta, violín, whistle…): una voz una 6ª-10ª por
  // debajo de un lead en Do5 cae fuera del registro de la flauta y el pliegue de registro la
  // sube una octava — medido en clásica: contrario 0 de 4, intervalos invertidos. La flauta
  // canta ENCIMA del violín; es la disposición natural.
  const CONSONANCIAS_ARRIBA = [3, 4, 8, 9, 7, 12, 15, 16];

  function hash01(seed, salt) {
    let x = ((seed | 0) * 2654435761 + (salt | 0) * 40503) >>> 0;
    x ^= x >>> 13; x = (x * 1274126177) >>> 0; x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }

  // Nota del lead que suena en un step (la última que empezó antes o en él y aún dura).
  function leadEn(leadNotes, step) {
    let mejor = null;
    for (const n of leadNotes) {
      const inicio = Number(n.startStep) || 0;
      const fin = inicio + Math.max(1, Number(n.durationSteps) || 1);
      if (inicio <= step && step < fin && (!mejor || inicio > (Number(mejor.startStep) || 0))) mejor = n;
    }
    return mejor;
  }

  /**
   * @param {Array} leadNotes  notas del lead ya desplazadas al marco de este clip
   * @param {object} opts { stepsPerBar, lengthSteps, seed, snap(pitch)→pitch, anclar(pitch,start,dur)→pitch, velocidad }
   * @returns {Array} notas de la voz contrapuntística (objetos {pitch,startStep,durationSteps,velocity})
   */
  function derivarContrapunto(leadNotes, opts) {
    if (window.ORCHESTRAL_COUNTERPOINT === false) return null;
    const options = opts || {};
    const SPB = Math.max(4, Number(options.stepsPerBar) || 16);
    const largo = Math.max(SPB, Number(options.lengthSteps) || SPB);
    const seed = Math.abs(Math.round(Number(options.seed) || 0));
    const snap = (typeof options.snap === 'function') ? options.snap : (p) => Math.round(p);
    // El ancla al acorde del llamador mueve la nota sostenida a nota del acorde SIN mirar al
    // lead, y eso fabricaba 4ªs en lo fuerte (medido: 5-6 por clip). En contrapunto la
    // consonancia con la OTRA VOZ manda sobre la pertenencia al acorde: el ancla solo se
    // acepta si el resultado sigue consonante con el lead; si no, se queda la consonancia.
    const anclarCrudo = (typeof options.anclar === 'function') ? options.anclar : null;
    const esConsonante = (voz, leadPitch) => {
      const d = Math.abs(leadPitch - voz) % 12;
      const ladoCorrecto = arriba ? voz > leadPitch : voz < leadPitch;
      return ladoCorrecto && (d === 0 || d === 3 || d === 4 || d === 7 || d === 8 || d === 9);
    };
    const anclar = (pitch, start, dur, leadPitch) => {
      if (!anclarCrudo) return pitch;
      const anclada = anclarCrudo(pitch, start, dur);
      return (Number.isFinite(anclada) && esConsonante(anclada, leadPitch)) ? anclada : pitch;
    };
    const velBase = Math.max(20, Math.min(110, Math.round(Number(options.velocidad) || 70)));
    const arriba = options.arriba === true;
    const consonancias = arriba ? CONSONANCIAS_ARRIBA : CONSONANCIAS_ABAJO;
    const perfectas = new Set(arriba ? [7, 12] : [-7, -12]);
    if (!Array.isArray(leadNotes) || leadNotes.length < 3) return null;

    const notas = [];
    const medio = Math.floor(SPB / 2);
    const cuarto = Math.floor(SPB / 4);
    let vozPrev = null;          // última altura de la voz
    let leadPrev = null;         // altura del lead bajo la última nota fuerte de la voz
    let intervaloPrev = null;    // intervalo (semitonos, negativo) de la última nota fuerte
    let contador = 0;

    const emitir = (pitch, start, dur, vel) => {
      notas.push({ pitch: Math.max(28, Math.min(96, Math.round(pitch))), startStep: start, durationSteps: Math.max(1, dur), velocity: Math.max(1, Math.min(127, Math.round(vel))), selected: false });
    };

    for (let start = 0; start < largo; start += medio) {
      const lead = leadEn(leadNotes, start);
      if (!lead) { vozPrev = null; leadPrev = null; intervaloPrev = null; continue; }   // el lead calla: la voz también
      const leadPitch = Math.round(Number(lead.pitch));
      // 2) contrario: dirección opuesta al lead; sin referencia, hacia abajo (asentar).
      const direccionLead = (leadPrev === null) ? 0 : Math.sign(leadPitch - leadPrev);
      const quiereSubir = direccionLead < 0;
      // 3) consonancia por debajo, imperfectas primero, sin perfectas paralelas.
      // El snap a escala puede mover una 3ª a una 4ª (disonante en lo fuerte): el intervalo
      // que cuenta es el REAL tras cuantizar, no el pedido. Se recalcula y se filtra.
      const CONSONANTE = new Set([3, 4, 7, 8, 9, 12]);
      const candidatas = consonancias
        .map((iv) => { const pitch = snap(leadPitch + iv); return { iv: pitch - leadPitch, pitch }; })
        .filter((c) => (arriba ? c.pitch > leadPitch : c.pitch < leadPitch) && CONSONANTE.has(Math.abs(c.iv) % 12 === 0 ? 12 : Math.abs(c.iv) % 12))
        .filter((c, i, arr) => arr.findIndex((o) => o.pitch === c.pitch) === i)   // sin duplicados tras el snap
        .filter((c) => !(perfectas.has(c.iv) && intervaloPrev !== null && perfectas.has(intervaloPrev) && direccionLead !== 0
          && Math.sign(c.pitch - (vozPrev ?? c.pitch)) === direccionLead));   // paralela por movimiento directo
      if (!candidatas.length) continue;
      let elegida = candidatas[0];
      if (vozPrev !== null) {
        // Puntuación: contrario (+), salto pequeño (+), imperfecta (+), no repetir altura (+).
        let mejor = -Infinity;
        for (const c of candidatas) {
          const movimiento = Math.sign(c.pitch - vozPrev);
          let puntos = 0;
          if (direccionLead !== 0 && movimiento !== 0 && movimiento !== direccionLead) puntos += 4;   // contrario: lo que se oye
          if (direccionLead !== 0 && movimiento === direccionLead) puntos -= 2;                          // paralelo: lo que sobra
          if (direccionLead === 0 && movimiento !== 0) puntos += 1;
          puntos -= Math.min(6, Math.abs(c.pitch - vozPrev)) * 0.3;
          if (!perfectas.has(c.iv)) puntos += 1.2;
          if (c.pitch === vozPrev) puntos -= 0.8;
          puntos += hash01(seed, contador * 7 + c.iv) * 0.5;                  // desempate determinista
          if (puntos > mejor) { mejor = puntos; elegida = c; }
        }
      } else {
        // Primera nota: la imperfecta más cercana al registro medio-bajo del lead.
        elegida = candidatas.find((c) => !perfectas.has(c.iv)) || candidatas[0];
      }
      // 1) ritmo complementario: ¿sostiene el lead aquí?
      const leadInicio = Number(lead.startStep) || 0;
      const leadFin = leadInicio + Math.max(1, Number(lead.durationSteps) || 1);
      const leadSostiene = (leadFin - start) >= medio;    // el lead aguanta toda la blanca
      let durFuerte = medio;
      if (leadSostiene && start + medio < largo) {
        // el lead sostiene → la voz se MUEVE: blanca partida en negra + paso por grado conjunto
        durFuerte = cuarto;
        const fuerte = anclar(elegida.pitch, start, durFuerte, leadPitch);
        emitir(fuerte, start, durFuerte, velBase);
        // 4) nota de paso hacia la siguiente fuerte (que aún no sabemos): por grado conjunto
        //    en la dirección contraria al lead (o alternando), cuantizada a escala.
        const sentido = quiereSubir ? 1 : -1;
        const paso = snap(fuerte + sentido * 2);
        emitir(paso !== fuerte ? paso : snap(fuerte - sentido * 2), start + cuarto, cuarto, velBase * 0.85);
        vozPrev = fuerte;
      } else {
        // el lead corre → la voz SOSTIENE la blanca entera (y se asienta en el acorde)
        const fuerte = anclar(elegida.pitch, start, durFuerte, leadPitch);
        emitir(fuerte, start, durFuerte, velBase);
        vozPrev = fuerte;
      }
      leadPrev = leadPitch;
      intervaloPrev = elegida.iv;
      contador += 1;
    }
    return notas.length >= 3 ? notas : null;
  }

  window.derivarContrapuntoDeSegundoAtril = derivarContrapunto;
})();
