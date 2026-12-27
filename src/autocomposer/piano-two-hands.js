/**
 * PIANO A DOS MANOS — la izquierda pone el suelo, la derecha el acorde.
 * ============================================================================
 * Auditoría 2026-08-22 (manos de pianista): en rock, pop, soul, country y blues el piano
 * (`keys`) era UN bloque de notas en un registro: ni mano izquierda ni derecha. Solo la
 * bossa ponía raíz grave + voicing arriba, y la clásica tiene su Alberti. Sin mano
 * izquierda el piano compite con el bajo o flota sin suelo; sin mano derecha con patrón
 * propio es un pad con timbre de piano.
 *
 * Genera las dos manos por género y sección, sobre la raíz de cada compás:
 *   MANO IZQUIERDA (registro 2-3, velocity −8): el suelo.
 *     rock/pop  octavas en 1 y 3 (verso) o bombeando corcheas (estribillo);
 *     country   raíz-quinta alternando, el boom-chick;
 *     soul      raíz en 1 y en el "y" de 2, sincopada;
 *     blues     boogie: raíz-5ª-6ª-b7 en corcheas.
 *   MANO DERECHA (registro 4-5, conducida por voice-leading.js; nota superior +8 de
 *   velocity porque es la melodía escondida del acompañamiento):
 *     rock      tríada + octava en negras (verso) o corcheas bombeando (estribillo);
 *     pop       acorde ROTO en corcheas (1-3-5-3 / 5-3-1-3 por paridad de compás);
 *     country   el acorde en los contras (2 y 4);
 *     soul      acorde de 7ª con 9ª, en el 2 y el "y" del 3;
 *     blues     acorde seco en 2 y 4 sobre el boogie.
 * Determinista por clip. Solo si el banco de la pista es un piano (acústico, rhodes,
 * fm-piano): un clavinet o un órgano no tienen dos manos así. Knob: window.PIANO_DOS_MANOS = false.
 */
(function () {
  'use strict';

  const PIANO_REGEX = /(piano-acoustic|piano-uiowa|piano|rhodes|fm-piano)/;
  // newage/chillout (2026-09-03, dictamen: "un piano con melodía de verdad"): la BALADA —
  // Piano neoclásico: mano izquierda en arpegio ostinato de corcheas (1-5-8-5) y la
  // derecha con la voz superior sostenida, que es la melodía escondida.
  // GOSPEL (2026-09-05): su pista de acordes es un piano de cola y caía al patrón rítmico
  // genérico, que rasguea como una guitarra. Un piano de gospel no rasguea: la izquierda
  // pone el suelo y la derecha el voicing, y ese diálogo entre las dos manos ES el género.
  // Medido: notas fuera de la armonía 46 % → 13 %, racimos 43 → 0, y el desacuerdo de raíz
  // con el resto de la banda (491 compases de 633) desapareció del todo.
  //   R&B se probó aquí y se SACÓ: con dos manos pasó de 0 % de notas fuera a 22 %. Tiene
  // sentido musical — su Rhodes hace acordes tenidos, y una mano izquierda marcando el
  // suelo le pelea el registro al bajo eléctrico, que en ese género es protagonista.
  // (Country tampoco entra, y hace bien: su pista de acordes es una guitarra acústica.)
  const GENEROS = /^(rock|hardrock|grunge|punk|funkrock|pop|soul|gospel|country|blues|newage|chillout)$/;

  function hash01(seed, salt) {
    let x = ((seed | 0) * 2654435761 + (salt | 0) * 40503) >>> 0;
    x ^= x >>> 13; x = (x * 1274126177) >>> 0; x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }

  /**
   * @param {object} ctx { genero, seccion, bancoId, raizPorCompas: number[], compases, stepsPerBar, seed,
   *                       acordeDesde(root)→{tercera,quinta,septima}, voicing(trackId, tonos, opts)→pitches, trackId, crearNota(p,st,d,v) }
   * @returns {Array|null} notas de las dos manos, o null si no aplica
   */
  function generarPianoDosManos(ctx) {
    if (window.PIANO_DOS_MANOS === false) return null;
    const c = ctx || {};
    const genero = String(c.genero || '').toLowerCase();
    if (!GENEROS.test(genero)) return null;
    if (!PIANO_REGEX.test(String(c.bancoId || '').toLowerCase())) return null;
    const SPB = Math.max(8, Number(c.stepsPerBar) || 16);
    const compases = Math.max(1, Math.min(16, Math.round(Number(c.compases) || 1)));
    const seed = Math.abs(Math.round(Number(c.seed) || 0));
    const seccion = String(c.seccion || 'verse').toLowerCase();
    const esEstribillo = /chorus|drop|estribillo|final/.test(seccion);
    const mk = (typeof c.crearNota === 'function') ? c.crearNota
      : (p, st, d, v) => ({ pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
    const acordeDesde = (typeof c.acordeDesde === 'function') ? c.acordeDesde : () => ({ tercera: 4, quinta: 7, septima: 10 });
    const raices = Array.isArray(c.raizPorCompas) ? c.raizPorCompas : [];
    if (!raices.length) return null;
    const notas = [];
    const velBase = esEstribillo ? 86 : 74;
    const caraDelBlues = genero === 'blues' && typeof window.getActiveSongRecipe === 'function'
      ? String((window.getActiveSongRecipe() || {}).name || '').toLowerCase() : '';

    for (let bar = 0; bar < compases; bar += 1) {
      const off = bar * SPB;
      const raizCruda = Number(raices[Math.min(bar, raices.length - 1)]);
      if (!Number.isFinite(raizCruda)) continue;
      const calidad = acordeDesde(raizCruda);
      // Mano izquierda: la raíz en la octava 2-3 (Do2-Si3).
      let raizLH = raizCruda; while (raizLH > 50) raizLH -= 12; while (raizLH < 38) raizLH += 12;
      const quintaLH = raizLH + (Number(calidad.quinta) || 7);
      // Mano derecha: tonos del acorde en la octava 4, conducidos desde el acorde anterior.
      let raizRH = raizCruda; while (raizRH > 67) raizRH -= 12; while (raizRH < 56) raizRH += 12;
      const tonosRH = [raizRH, raizRH + (Number(calidad.tercera) || 4), raizRH + (Number(calidad.quinta) || 7)];
      if (genero === 'soul' || genero === 'blues') tonosRH.push(raizRH + (Number(calidad.septima) || 10));
      if (genero === 'soul') tonosRH.push(raizRH + 14);   // la 9ª: el color del soul
      const voicing = (typeof c.voicing === 'function')
        ? c.voicing(c.trackId, tonosRH, { min: 55, max: 79, barAbs: (Number(c.barAbs) || 0) + bar })
        : tonosRH;
      const vozAlta = Math.max(...voicing);
      const velRH = (p, v) => (p === vozAlta ? v + 8 : v);   // la nota de arriba canta
      const acordeRH = (st, dur, v) => { for (const p of voicing) notas.push(mk(p, off + st, dur, velRH(p, v))); };
      const jitter = (k) => Math.round((hash01(seed, bar * 31 + k) - 0.5) * 8);

      if (genero === 'pop') {
        // LH: raíz en 1, quinta en 3.  RH: acorde roto en corcheas.
        notas.push(mk(raizLH, off, 7, velBase - 8 + jitter(1)));
        notas.push(mk(quintaLH, off + 8, 7, velBase - 12 + jitter(2)));
        const orden = voicing.slice().sort((a, b) => a - b);
        const patron = (bar % 2 === 0) ? [0, 1, 2, 1, 0, 1, 2, 1] : [2, 1, 0, 1, 2, 1, 0, 1];
        for (let k = 0; k < 8; k += 1) {
          const p = orden[Math.min(patron[k], orden.length - 1)];
          notas.push(mk(p, off + k * 2, 2, velRH(p, velBase - 6) + jitter(k + 3)));
        }
      } else if (genero === 'newage' || genero === 'chillout') {
        // BALADA: la izquierda arpegia 1-5-8-5 en corcheas, muy suave, sin acento de
        // estribillo (aquí no hay estribillo, hay oleaje). La derecha canta: la nota
        // superior del voicing sostenida medio compás y las otras dos como respuesta.
        const arpLH = [raizLH, quintaLH, raizLH + 12, quintaLH, raizLH, quintaLH, raizLH + 12, quintaLH];
        // En new age, el cuarto compás respira: el arpegio sube 1-5-8 y la octava se queda sonando hasta la frase que entra
        // (12-26, juez: BUCLE de las teclas de luz, el mismo compás de corcheas en el 70 % de la canción 3).
        const respira = genero === 'newage' && ((Number(c.barAbs) || 0) + bar) % 4 === 3;
        for (let k = 0; k < (respira ? 3 : 8); k += 1) notas.push(mk(arpLH[k], off + k * 2, respira && k === 2 ? SPB - 4 : 2, velBase - 18 + (k % 4 === 0 ? 4 : 0) + jitter(k)));
        const orden = voicing.slice().sort((a, b) => a - b);
        const alta = orden[orden.length - 1];
        const media = orden[Math.max(0, orden.length - 2)];
        const esCompasPar = bar % 2 === 0;
        notas.push(mk(alta, off, 8, velBase - 2 + jitter(11)));                          // la voz que canta
        notas.push(mk(esCompasPar ? media : alta + (genero === 'chillout' ? 2 : 0), off + 8, 4, velBase - 8 + jitter(12)));
        notas.push(mk(esCompasPar ? alta : media, off + 12, 4, velBase - 10 + jitter(13)));
      } else if (genero === 'country') {
        // LH: boom-chick (raíz, quinta, raíz, quinta en negras). RH: el acorde en 2 y 4.
        for (let k = 0; k < 4; k += 1) notas.push(mk(k % 2 === 0 ? raizLH : quintaLH, off + k * 4, 3, velBase - 8 + jitter(k)));
        acordeRH(4, 2, velBase - 4); acordeRH(12, 2, velBase - 4);
      } else if (genero === 'soul') {
        // LH: raíz en 1 y en el "y" de 2 (paso 6). RH: stabs en 2 y en el "y" del 3 (pasos 4 y 10).
        notas.push(mk(raizLH, off, 5, velBase - 6 + jitter(1)));
        notas.push(mk(raizLH, off + 6, 3, velBase - 12 + jitter(2)));
        acordeRH(4, 3, velBase - 2); acordeRH(10, 4, velBase - 6);
      } else if (genero === 'blues') {
        manosDelBlues(caraDelBlues, { off, raizLH, quintaLH, terceraLH: raizLH + (Number(calidad.tercera) || 4), velBase, jitter, mk, notas, acordeRH, cierraLaFrase: ((Number(c.barAbs) || 0) + bar) % 4 === 3 });
      } else {
        // rock y familia. Verso: LH octavas en 1 y 3, RH negras. Estribillo: todo en corcheas, bombeando.
        const pasos = esEstribillo ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 4, 8, 12];
        for (const st of pasos) {
          const acento = (st % 8 === 0) ? 4 : 0;
          notas.push(mk(raizLH, off + st, esEstribillo ? 2 : 4, velBase - 10 + acento + jitter(st)));
          if (st % 8 === 0) notas.push(mk(raizLH + 12, off + st, esEstribillo ? 2 : 4, velBase - 14 + jitter(st + 1)));
        }
        for (const st of pasos) acordeRH(st, esEstribillo ? 2 : 3, velBase - 4 + ((st % 8 === 0) ? 4 : 0));
      }
    }
    return notas.length ? cenirseAlTopeDelPapel(notas, Number(c.golpesMaximos), SPB) : null;
  }

  // LAS MANOS DEL PIANO DE BLUES, POR CARA (2026-11-19, detector de fórmulas: las cuatro caras tocaban el mismo boogie
  // de corcheas con el acorde en el 2 y el 4). El boogie se queda donde es el idioma (boogie, shuffle, chicago, y las
  // caras sin mano propia); las demás tocan lo de su estilo:
  //   slow-blues  la izquierda tiene la raíz y la quinta medio compás cada una; la derecha repite el acorde en cada negra,
  //               suave (los tresillos del piano de blues lento, en la rejilla de 16).
  //   soul-blues  la mano del soul: raíz en el 1 y en el «y» del 2, stabs en el 2 y en el «y» del 3.
  //   jump-blues  la izquierda camina a negras (raíz-3ª-5ª-6ª) y la derecha marca el 2 y el 4 con empuje en el «y» del 4.
  //   delta       la izquierda machaca la raíz a negras, como el pulgar del guitarrista, y la derecha pica el acorde en el 4.
  function manosDelBlues(cara, { off, raizLH, quintaLH, terceraLH, velBase, jitter, mk, notas, acordeRH, cierraLaFrase }) {
    if (cara === 'slow-blues') {
      notas.push(mk(raizLH, off, 8, velBase - 8 + jitter(1)));
      notas.push(mk(quintaLH, off + 8, 8, velBase - 12 + jitter(2)));
      for (const paso of [0, 4, 8, 12]) acordeRH(paso, 3, velBase - (paso % 8 === 0 ? 8 : 12));
    } else if (cara === 'soul-blues') {
      notas.push(mk(raizLH, off, 5, velBase - 6 + jitter(1)));
      notas.push(mk(raizLH, off + 6, 3, velBase - 12 + jitter(2)));
      acordeRH(4, 3, velBase - 2); acordeRH(10, 4, velBase - 6);
    } else if (cara === 'jump-blues') {
      const paseo = [raizLH, terceraLH, quintaLH, raizLH + 9];
      for (let negra = 0; negra < 4; negra += 1) notas.push(mk(paseo[negra], off + negra * 4, 3, velBase - 8 + (negra === 0 ? 4 : 0) + jitter(negra)));
      // Y en el cuarto compás de cada frase la derecha contesta con el Charleston (el 1 y el «y» del 2): el mismo compás en
      // el 76 % de 114 (12-26, juez, canción 3) era un bucle, y un pianista cierra así cada línea de la rueda de doce.
      if (cierraLaFrase) { acordeRH(0, 2, velBase - 4); acordeRH(6, 3, velBase - 2); }
      else { acordeRH(4, 2, velBase - 4); acordeRH(12, 1, velBase - 4); acordeRH(14, 2, velBase - 8); }
    } else if (cara === 'delta') {
      for (let negra = 0; negra < 4; negra += 1) notas.push(mk(raizLH, off + negra * 4, 3, velBase - 10 + (negra === 0 ? 4 : 0) + jitter(negra)));
      acordeRH(12, 2, velBase - 6);
    } else {
      // Boogie raíz-5ª-6ª-b7 en corcheas y el acorde seco en el 2 y el 4.
      const boogie = [raizLH, quintaLH, raizLH + 9, raizLH + 10, raizLH + 9, quintaLH, raizLH, quintaLH];
      for (let k = 0; k < 8; k += 1) notas.push(mk(boogie[k], off + k * 2, 2, velBase - 8 + jitter(k)));
      acordeRH(4, 2, velBase - 6); acordeRH(12, 2, velBase - 6);
    }
  }

  // EL PIANO ESCRIBE DENTRO DEL TOPE DE SU PAPEL (2026-11-05, F3 retiro 4). El director de frase deja a cada papel unos
  // golpes por compás (acompaña 5, responde y colchón 3) y borraba después los que sobraban por puntuación: el estribillo
  // de punk en corcheas (8 golpes) salía con huecos sueltos (2.058 notas por canción). El piano elige aquí su figura:
  // se quedan los golpes de más peso —1, 3, 2, 4, la «y» del 4 que empuja, luego las demás «y»— y cada nota que se queda
  // dura hasta el siguiente golpe, así que las corcheas pasan a negras con empuje, enteras. Las dos manos juntas.
  const PRIORIDAD_DE_GOLPES = [0, 8, 4, 12, 14, 6, 10, 2, 15, 3, 7, 11, 1, 5, 9, 13];
  function cenirseAlTopeDelPapel(notas, golpesMaximos, pasosPorCompas) {
    if (!Number.isFinite(golpesMaximos) || golpesMaximos >= 16) return notas;
    const porCompas = new Map();
    for (const nota of notas) {
      const compas = Math.floor(Number(nota.startStep) / pasosPorCompas);
      if (!porCompas.has(compas)) porCompas.set(compas, []);
      porCompas.get(compas).push(nota);
    }
    const salida = [];
    for (const [compas, delCompas] of porCompas) {
      const inicio = compas * pasosPorCompas;
      const pasos = [...new Set(delCompas.map((nota) => Math.round(Number(nota.startStep)) - inicio))];
      if (pasos.length <= golpesMaximos) { salida.push(...delCompas); continue; }
      const prioridad = (paso) => { const indice = PRIORIDAD_DE_GOLPES.indexOf(paso); return indice < 0 ? 99 : indice; };
      const elegidos = pasos.slice().sort((a, b) => prioridad(a) - prioridad(b)).slice(0, golpesMaximos).sort((a, b) => a - b);
      for (const nota of delCompas) {
        const paso = Math.round(Number(nota.startStep)) - inicio;
        const posicion = elegidos.indexOf(paso);
        if (posicion < 0) continue;
        const siguiente = posicion + 1 < elegidos.length ? elegidos[posicion + 1] : pasosPorCompas;
        nota.durationSteps = Math.max(Number(nota.durationSteps) || 1, siguiente - paso);
        salida.push(nota);
      }
    }
    return salida;
  }

  window.generarPianoDosManos = generarPianoDosManos;
})();
