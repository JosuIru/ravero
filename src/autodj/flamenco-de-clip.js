/**
 * FLAMENCO · RASGUEO, RESPUESTA DEL INSTRUMENTO Y SUS DOS SANEOS
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14, segunda familia que sale
 * (la primera fue ingravidez). No hay reescritura: el cuerpo es el mismo línea por línea,
 * y la huella de `clip-midi-fingerprint` lo prueba.
 *
 * QUÉ VIVE AQUÍ: el compás de doce y su acentuación por palo (`generarRasgueoFlamenco`),
 * la respuesta que el instrumento le da a la falseta, el ajuste de altura al modo frigio
 * y el saneo final del clip. Las cuatro se leen juntas porque comparten el mismo idioma
 * —el palo manda sobre el acento, y el acento sobre la duración— y ninguna la usa otra
 * familia.
 *
 * LOS AYUDANTES que se quedaron en el monolito llegan por `window.UtilesDeClipMidi`
 * (namespace único, plan antifrágil): si el lead ataca en un paso, el acorde diatónico,
 * el compás musical del clip y la receta viva de la canción. Se resuelven en el momento
 * de la llamada, así que el orden de los `<script>` da igual.
 */
(function() {
  'use strict';

  // LAS CUERDAS AL AIRE (2026-11-24, «¿y hacerlo un poco más bonito?»). En el toque por arriba (o por medio) la tónica y
  // la quinta del toque son cuerdas sueltas que siguen sonando sobre cada acorde de la cadencia andaluza: el Fa se vuelve
  // Fa con séptima mayor y oncena, el Sol con sexta, el La menor con novena. Es el color del flamenco de guitarra, y sin
  // ellas cada acorde sonaba a tríada de cancionero. Encima del acorde (raíz + 12 es su techo) y más suaves; quien llama
  // las pone solo en los palos frigios (en los mayores la tónica sobre la dominante sería una cuarta suspendida) y nunca
  // donde canta la falseta.
  function cuerdasAlAire(raizDelAcorde, tonica) {
    if (!Number.isFinite(tonica)) return [];
    const techoDelAcorde = raizDelAcorde + 12;
    const alturas = [];
    for (const intervaloDelToque of [0, 7]) {
      let alAire = tonica + intervaloDelToque;
      while (alAire <= techoDelAcorde) alAire += 12;
      while (alAire - 12 > techoDelAcorde) alAire -= 12;
      if (alAire <= 76) alturas.push(alAire);
    }
    return alturas;
  }

  function generarRasgueoFlamenco(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    // RASGUEO FLAMENCO: la guitarra flamenca NO puntea acordes en bloque como una guitarra pop
    // — RASGUEA (rasgueado): downstrokes acentuados, up-strokes fantasma a contratiempo y, al
    // cierre del compás, una RÁFAGA rápida (el "abanico", ráfaga de semicorcheas que crescendea
    // hacia el "1"). El acorde sigue la cadencia andaluza por compás (chordRootPerBarForClip).
    // Sin esto flamenco caía a generarRitmicaDesdePatron = acordes al pulso.
    const SPB_RAS = window.STEPS || 16;
    const clipBarsRas = Math.max(1, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / SPB_RAS) || 1));
    const genBarsRas = window.BucleDeClip.compasesAEscribir(clipBarsRas, chordRootPerBarForClip);
    // Frigio → 3ª menor en el voicing (el color andaluz); si no, mayor.
    const frigioRas = /minor|phryg|dor|harmonic|aeol/i.test(String(state.autoComposerScale || "phrygian"));
    const terceraRas = frigioRas ? 3 : 4;
    let baseRootRas = Number.isFinite(chordRootForClip) ? chordRootForClip : 52;
    while (baseRootRas > 57) baseRootRas -= 12;   // registro medio de la guitarra (E3..A3)
    while (baseRootRas < 45) baseRootRas += 12;
    const notasRas = [];
    const pushRas = (pitch, startStep, durationSteps, velocity) => {
      const clamped = Math.max(40, Math.min(76, pitch));   // flamenca: E2..E5; evita la zona G5-C6 cristalina/pianística
      // ×0.78 (medido 07-18): al destapar el brillo del banco (cutoff 4.7k→6k, brightness
      // 0.70→0.85) el rasgueo pasó a ATRONAR ~+8dB sobre la referencia. Se compensa AQUÍ
      // (velocity) porque el volumen del canal lo reescribe la dinámica de sección por fase.
      const velCompensada = Math.max(1, Math.round(velocity * 0.78));
      const nota = typeof createMidiNote === "function"
        ? createMidiNote(clamped, startStep, durationSteps, velCompensada)
        : { pitch: clamped, startStep, durationSteps, velocity: velCompensada, selected: false };
      notasRas.push(nota);
      return nota;   // el barrido de cuerdas necesita la nota para desplazarla en el tiempo
    };
    // ══════════════════════════════════════════════════════════════════════════════════════
    // EL RASGUEADO ES UN BARRIDO, NO UN BLOQUE (2026-07-30)
    // ──────────────────────────────────────────────────────────────────────────────────────
    // Oído del usuario: "a los rasgueos hay que aplicarles más cariño, que entren con
    // precisión y delicadeza donde les corresponda". Y tenía razón por una razón muy concreta:
    // las cuatro voces del acorde se escribían con el MISMO startStep, o sea las cuatro
    // cuerdas sonando en el mismo instante. Eso no es un rasgueo, es un pinchazo de teclado.
    // Un rasgueado es justamente lo contrario: la uña barre las cuerdas UNA DETRÁS DE OTRA, y
    // la dirección (abajo en los golpes fuertes, arriba en los contras y fantasmas) es lo que
    // le da el aire. Sin ese barrido no hay cariño posible, por muy bien colocado que esté el
    // golpe.
    //
    // El perfil de barrido del flamenco YA estaba escrito y afinado —dirección por paso del
    // compás de 12, separación 5,6 ms en el abanico y 8,4 ms en los fantasmas— pero solo lo
    // consumía la ruta legacy de clipNotes, no los clips MIDI del arreglo, que es por donde
    // va el AutoDJ. Aquí se reutiliza tal cual y se vuelca a `microShift` (segundos por nota,
    // que el disparador del arreglo suma al instante de ataque).
    //
    // El vaivén de ±10% es lo que evita que suene a máquina: dos rasgueos seguidos nunca se
    // barren exactamente a la misma velocidad. Determinista por paso, o sea verificable.
    // ══════════════════════════════════════════════════════════════════════════════════════
    const barrerCuerdas = (notasDelGolpe, step) => {
      if (!Array.isArray(notasDelGolpe) || notasDelGolpe.length < 2) return;
      let perfil = null;
      if (typeof window.getAutoComposerClipStrumProfile === "function") {
        try { perfil = window.getAutoComposerClipStrumProfile("flamenco", step, 0, notasDelGolpe.length); }
        catch (e) { perfil = null; }
      }
      const haciaAbajo = perfil ? perfil.directionDown !== false : true;
      const separacion = Math.max(0.003, Math.min(0.012, Number(perfil && perfil.spreadSec) || 0.008));
      const vaiven = 1 + (((((step + 1) * 374761393) >>> 0) % 21) - 10) / 100;
      // Las notas llegan de grave a agudo. El golpe ABAJO ataca primero los bordones; el de
      // ARRIBA (el contra) entra por las primas y sube al revés.
      const orden = haciaAbajo ? notasDelGolpe : notasDelGolpe.slice().reverse();
      for (let i = 0; i < orden.length; i += 1) {
        if (orden[i]) orden[i].microShift = Math.round(i * separacion * vaiven * 100000) / 100000;
      }
    };
    // Un "golpe de acorde" = raíz+3ª+5ª+8ª a la vez (el rasgueo suena a acorde pleno).
    // ACORDE DE TÓNICA MAYOR en frigio (feedback a oído 07-18 "a veces parecen disonantes"
    // + "falta duende"): en la cadencia andaluza (Am-G-F-E) el acorde de REPOSO es MAYOR
    // (el Mi mayor "por arriba"), no menor — el rasgueo ponía b3 en TODOS los acordes y
    // chocaba con la 3ª picante de la falseta justo al resolver. Ahora tónica→3ª mayor
    // (consonante con el lead y ES el sonido flamenco), resto de grados→b3.
    const tonicaRas = Number((state && state.autoComposerPhraseRoot)) || NaN;
    const acorde = (root, step, dur, vel) => {
      const esTonica = frigioRas && Number.isFinite(tonicaRas)
        && (((root - tonicaRas) % 12) + 12) % 12 === 0;
      // DIÁLOGO POR COMPÁS (2026-07-31, "el rasgueo no empatiza con las otras
      // guitarras"): antes el set plano colapsaba todos los compases de la falseta en
      // uno — el rasgueo cedía donde el lead tocó EN OTRO compás y pisaba donde canta
      // ahora. leadAtacaEnPaso dialoga contra el compás QUE SUENA.
      const pisaFalseta = window.UtilesDeClipMidi.leadAtacaEnPaso(clip, step, SPB_RAS);
      if (pisaFalseta && vel < 86) return; // los golpes debiles responden, no pisan
      const durRas = pisaFalseta ? Math.min(1, dur) : dur;
      // HUMANIZACIÓN DEL RASGUEO (07-25, "el acompañamiento suena siempre igual, monótono"): las velocities
      // eran FIJAS cada compás (104/96/94…) = mecánico, se repetía. Añadimos jitter DETERMINISTA (±7, ningún
      // tocaor pulsa dos veces igual) + una RESPIRACIÓN lenta por compás (unos pegan más, otros menos, el
      // aire del toque) → el rasgueo VIVE. Determinista por step (verificable).
      let velH = vel;
      const compasH = Math.floor(step / SPB_RAS);
        const jitterH = (((step * 2654435761) >>> 0) % 7) - 3 + 2;                   // −1..+5, sesgo ARRIBA (no adelgaza)
        const respiraH = 1 + 0.05 * Math.sin(compasH * 1.7 + (step % 4));            // respiración suave ±5%
        velH = Math.max(1, Math.min(122, Math.round(vel * respiraH + jitterH)));
      if (pisaFalseta) velH = Math.round(velH * 0.86);
      // LA QUINTA TAMBIÉN ES DIATÓNICA (2026-07-30). Estaba clavada en +7, y acordeDiatonicoDesde
      // ya devolvía la quinta del modo — su propio comentario avisa de que darla siempre justa es
      // lo que mete notas fuera. En frigio el grado V la tiene DISMINUIDA: sobre re, la quinta del
      // modo es la♭, y el la natural que salía chocaba de medio tono con la falseta. Cuando la
      // quinta del modo no es justa, el tocaor no toca un acorde disminuido rasgueado: se la
      // SALTA y deja el acorde al aire (raíz-tercera-octava). Eso es lo que se hace aquí.
      const gradosDelAcorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(root, terceraRas, 10);
      const quintaDelModo = Number(gradosDelAcorde.quinta);
      // LA TERCERA MAYOR DEL REPOSO CEDE CUANDO CANTA LA FALSETA. El acorde de reposo de la
      // cadencia andaluza es MAYOR —el "por arriba"— y eso es sagrado en el género, pero su
      // tercera está a medio tono de la tercera menor del modo, que es de las notas que más
      // toca la falseta. Cuando las dos suenan A LA VEZ, roza. Un tocaor resuelve esto sin
      // pensarlo: en ese golpe se salta la tercera y deja el acorde al aire (raíz y quinta),
      // que no contradice a nadie. Aquí se hace igual, solo en los golpes donde el solista
      // ataca — el resto del compás el acorde suena mayor y entero.
      const terceraDelAcorde = (esTonica && !pisaFalseta) ? 4 : gradosDelAcorde.tercera;
      const cuerdas = [];
      cuerdas.push(pushRas(root, step, durRas, velH));
      if (!(esTonica && pisaFalseta)) {
        cuerdas.push(pushRas(root + terceraDelAcorde, step, durRas, Math.round(velH * 0.9)));
      }
      if (quintaDelModo === 7) cuerdas.push(pushRas(root + 7, step, durRas, Math.round(velH * 0.85)));
      cuerdas.push(pushRas(root + 12, step, durRas, Math.round(velH * 0.8)));
      if (frigioRas && !pisaFalseta) {
        for (const alAire of cuerdasAlAire(root, tonicaRas)) cuerdas.push(pushRas(alAire, step, durRas, Math.round(velH * 0.62)));
      }
      barrerCuerdas(cuerdas.filter(Boolean), step);
    };
    // Patrón de rasgueo en 16 pasos (aproxima el aire del compás dentro de 4/4): downstrokes
    // acentuados en 0/6/8/12, up-strokes fantasma cortos en 3/10, y la RÁFAGA (abanico) en 13-14-15.
    for (let bar = 0; bar < genBarsRas; bar += 1) {
      const barOffset = bar * SPB_RAS;
      const absBar = window.UtilesDeClipMidi.compasMusicalDelClip(clip) + bar;
      const perBarRoot = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[bar]) : NaN;
      const delta = (Number.isFinite(perBarRoot) && Number.isFinite(chordRootForClip)) ? perBarRoot - chordRootForClip : 0;
      const root = baseRootRas + delta;
      const esDoce = (typeof window.flamencoEsDoce === "function") ? window.flamencoEsDoce() : true;
      // CARÁCTER POR PALO: la soleá/fandango son HONDOS (respiran, dejan hueco al cante → rasgueo
      // sobrio); la bulería/alegrías/rumba son FESTEROS (rasgueo continuo y driving, abanico fuerte).
      const paloRas = String(window.UtilesDeClipMidi.recetaVivaDeCancion().subgenre || "").toLowerCase();
      const festero = /^(buleria|alegrias|rumba|tangos|tanguillo|tientos)$/.test(paloRas);   // +tangos: se emitía pero no matcheaba NI festero NI hondo (rasgueo neutro); el tangos flamenco es rítmico/festero
      const hondo = /^(solea|fandango|siguiriya|seguiriya|cana|tientos)$/.test(paloRas);   // +tientos (caza gemelas 08-28)
      const cierreFrase = (absBar % 4) === 3;
      if (esDoce) {
        // COMPÁS DE 12 (3+3+2+2+2): acentos FUERTES siempre (la columna: tiempos 12/1, 6, 10 → pasos 0, 5, 9).
        acorde(root, barOffset + 0, 2, 104);
        acorde(root, barOffset + 5, 2, 96);
        acorde(root, barOffset + 9, 2, 94);
        if (!hondo) {
          // Golpes MEDIOS con VARIANTES A/B/C (auditoría 07-23 "el rasgueo se repite y pesa"):
          // los ACENTOS del compás son sagrados (arriba), pero los medios rotan cada 2 compases —
          // A completo, B ralo con up-stroke desplazado, C con SILENCIO al arranque (respiración).
          // Determinista por absBar → verificable; el hash del clip deja de repetirse.
          const varianteRas = (Math.floor(absBar / 2) + Math.floor(absBar / 16)) % 4;
          if (varianteRas === 0) {
            acorde(root, barOffset + 2, 1, 78);
            acorde(root, barOffset + 7, 1, 74);
            acorde(root, barOffset + 11, 1, 72);
          } else if (varianteRas === 1) {
            acorde(root, barOffset + 3, 1, 70);   // up-stroke desplazado (aire distinto)
            acorde(root, barOffset + 11, 1, 74);
          } else if (varianteRas === 2) {
            // C: el arranque RESPIRA (sin medio en 2-3) y el compás cierra más marcado.
            acorde(root, barOffset + 7, 1, 76);
            acorde(root, barOffset + 11, 1, 78);
          } else {
            acorde(root, barOffset + 6, 1, 72);
            if (!cierreFrase) acorde(root, barOffset + 10, 1, 68);
          }
        }
        if (festero && !hondo) {
          // Up-strokes EXTRA a contratiempo → rasgueo continuo de bulería/alegrías.
          if ((absBar % 2) === 0) acorde(root, barOffset + 4, 1, 38);
          acorde(root, barOffset + 8, 1, 38);
          if (cierreFrase) acorde(root, barOffset + 10, 1, 42);
        }
        if (!hondo && ((absBar + Math.floor(absBar / 16)) % 5) === 0) {
          pushRas(root - 12, barOffset + 12, 1, 42);
        }
        // ALZAPÚA (pulgar sobre los bordones — el pendiente del plan étnico): en ~la mitad de los
        // cierres de frase, el remate NO es el abanico sino la figura de PULGAR: dos golpes GRAVES
        // rápidos (los bordones, una octava abajo, crescendo) y el acorde que CAE — el gesto más
        // físico del toque. Alterna con el abanico (determinista por compás) para no gastarse.
        const alzapuaAqui = cierreFrase && (Math.floor(absBar / 4) % 2 === 1);
        if (alzapuaAqui) {
          pushRas(root - 12, barOffset + 13, 1, 72);            // bordón (pulgar abajo)
          pushRas(root - 12, barOffset + 14, 1, 84);            // bordón (pulgar arriba, más fuerte)
          acorde(root, barOffset + 15, 1, hondo ? 88 : 98);     // el acorde CAE (el golpe del pulgar)
        } else if (hondo) {
          // RÁFAGA / abanico (remate hacia el "1"): más golpes y más fuerte en los festeros.
          if (cierreFrase) acorde(root, barOffset + 15, 1, 66);
        } else {
          if (festero && cierreFrase) acorde(root, barOffset + 13, 1, 54);
          acorde(root, barOffset + 14, 1, festero ? 64 : 56);
          acorde(root, barOffset + 15, 1, festero ? 78 : 70);
        }
      } else {
        // BINARIO (rumba/tangos flamencos): downstrokes acentuados en los pulsos + up-strokes fantasma.
        // LOS PALOS EN 4, CADA UNO SU MANO (2026-11-24, detector de fórmulas: tientos, farruca y tanguillo rasgueaban
        // x...x...x...x..x, el mismo que la rumba). El tanguillo va en su amalgama de Cádiz (3+3+2 por medio compás); la
        // farruca, a negras parejas y firmes con el contratiempo picado (marcha); el tientos, ancho: dos golpes que se
        // dejan sonar y un arrastre antes del tres. La rumba y los tangos, como siempre.
        if (paloRas === 'tanguillo') {
          acorde(root, barOffset + 0, 3, 104); acorde(root, barOffset + 3, 3, 84); acorde(root, barOffset + 6, 2, 72);
          acorde(root, barOffset + 8, 3, 98); acorde(root, barOffset + 11, 3, 82);
        } else if (paloRas === 'farruca') {
          acorde(root, barOffset + 0, 2, 104); acorde(root, barOffset + 4, 2, 100); acorde(root, barOffset + 8, 2, 102); acorde(root, barOffset + 12, 2, 98);
          acorde(root, barOffset + 2, 1, 46); acorde(root, barOffset + 10, 1, 46);
        } else if (paloRas === 'tientos') {
          acorde(root, barOffset + 0, 6, 100); acorde(root, barOffset + 7, 1, 48); acorde(root, barOffset + 8, 5, 94);
        } else {
          acorde(root, barOffset + 0, 3, 104);   // pulso 1
          acorde(root, barOffset + 4, 2, 88);    // pulso 2
          acorde(root, barOffset + 8, 3, 98);    // pulso 3
          acorde(root, barOffset + 12, 2, 86);   // pulso 4
          acorde(root, barOffset + 6, 1, 52);    // up-stroke fantasma
          acorde(root, barOffset + 10, 1, 50);   // up-stroke fantasma
        }
        if (festero) {
          // Rumba: rasgueo más continuo (up-strokes extra en las corcheas).
          if ((absBar % 2) === 0) acorde(root, barOffset + 2, 1, 38);
          if (cierreFrase) acorde(root, barOffset + 13, 1, 40);
        }
        // ALZAPÚA también en el binario (rumba/tangos): mismo gesto de pulgar, alternando.
        if (cierreFrase && (Math.floor(absBar / 4) % 2 === 1)) {
          pushRas(root - 12, barOffset + 13, 1, 70);
          pushRas(root - 12, barOffset + 14, 1, 82);
          acorde(root, barOffset + 15, 1, 94);
        } else {
          if (cierreFrase || !festero) acorde(root, barOffset + 14, 1, 58);   // remate hacia el "1"
          acorde(root, barOffset + 15, 1, cierreFrase ? 72 : 60);
        }
      }
    }
    let notasRasFinales = notasRas;
    if (Array.isArray(notasRas) && notasRas.length) {
      const grupos = new Map();
      for (const nota of notasRas) {
        const st = Math.round(Number(nota.startStep) || 0);
        if (!grupos.has(st)) grupos.set(st, []);
        grupos.get(st).push(nota);
      }
      const quitar = new Set();
      for (const [step, grupo] of grupos.entries()) {
        if (grupo.length < 3) continue;
        const local = ((step % SPB_RAS) + SPB_RAS) % SPB_RAS;
        const esAcento = local === 0 || local === 5 || local === 8 || local === 9 || local === 12 || local === 15;
        const velMedia = grupo.reduce((sum, n) => sum + (Number(n.velocity) || 0), 0) / grupo.length;
        if (esAcento || velMedia >= 58) continue;
        const masAguda = grupo.slice().sort((a, b) => (Number(b.pitch) || 0) - (Number(a.pitch) || 0))[0];
        if (masAguda) quitar.add(masAguda);
      }
      if (quitar.size) notasRasFinales = notasRas.filter((nota) => !quitar.has(nota));
    }
    midiClip.notes = notasRasFinales;
    midiClip.length = genBarsRas * SPB_RAS;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "RasgueoFlamenco", role: "rhythm" });
    return true;
  }

  function generarRespuestaFlamencaInstrument(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const SPB_RESP = window.STEPS || 16;
    const barsResp = Math.max(1, Math.min(8, Math.round(
      Number(clip && clip.durationBars)
      || (Number(midiClip.length) / SPB_RESP)
      || 1
    )));
    const faseRaw = String(state.autoComposerMacroPhase || state.autoComposerBandSection || "").toLowerCase();
    const faseKey = (typeof window.getAutoComposerSectionKey === "function")
      ? String(window.getAutoComposerSectionKey(faseRaw) || faseRaw).toLowerCase()
      : faseRaw;
    const faseValle = /intro|outro|break|breakdown|bridge/.test(faseRaw) || /intro|outro|break|breakdown|bridge/.test(faseKey);
    const faseCima = /chorus|drop|peak|final|climax/.test(faseRaw) || /chorus|drop|peak|final|climax/.test(faseKey);
    const scale = /major/i.test(String(state.autoComposerScale || ""))
      ? [0, 2, 4, 5, 7, 9, 11]
      : [0, 1, 3, 5, 7, 8, 10];
    const quantize = (pitch, root) => {
      const rootPc = ((Math.round(root) % 12) + 12) % 12;
      const pc = ((Math.round(pitch - rootPc) % 12) + 12) % 12;
      if (scale.includes(pc)) return pitch;
      let best = pitch;
      let distBest = Infinity;
      for (let d = -2; d <= 2; d += 1) {
        const candPc = ((Math.round(pitch + d - rootPc) % 12) + 12) % 12;
        if (!scale.includes(candPc)) continue;
        const dist = Math.abs(d);
        if (dist < distBest || (dist === distBest && d < 0)) {
          best = pitch + d;
          distBest = dist;
        }
      }
      return best;
    };
    const notas = [];
    const baseRoot = Number.isFinite(chordRootForClip)
      ? chordRootForClip
      : (Number(state.autoComposerPhraseRoot) || 48);
    for (let bar = 0; bar < barsResp; bar += 1) {
      // Compás MUSICAL, no local: `motif` y `phraseColor` se indexan por este número, y con
      // el compás local la contestación de la segunda guitarra repetía el mismo motivo en
      // cada vuelta de la ventana del arreglo (el mismo bucle-machacado que cura el reloj).
      const absBar = window.UtilesDeClipMidi.compasMusicalDelClip(clip) + bar;
      const rootBarRaw = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[bar])
        : NaN;
      const rootBar = Number.isFinite(rootBarRaw) ? rootBarRaw : baseRoot;
      const motif = (absBar % 4);
      // La segunda guitarra no debe "componer otra canción": solo contesta en
      // huecos claros, sobre todo antes de cadencia. En compases 0/2 calla.
      if (motif === 0 || motif === 2) continue;
      if (faseValle && motif !== 3) continue;
      const candidates = motif === 3
        ? (faseValle ? [15] : [11, 15])
        : (faseCima ? [9, 13] : [13]);
      const phraseColor = Math.floor(absBar / 4) % 4;
      for (const localStep of candidates) {
        let placedStep = localStep;
        // La segunda guitarra contesta en el hueco REAL del compás que suena (detalle
        // por compás del director; antes miraba el compás promedio colapsado).
        if (window.UtilesDeClipMidi.leadAtacaEnPaso(clip, bar * SPB_RESP + placedStep, SPB_RESP)) {
          const alternates = [localStep + 1, localStep - 1, localStep + 2]
            .filter((s) => s >= 1 && s < SPB_RESP && !window.UtilesDeClipMidi.leadAtacaEnPaso(clip, bar * SPB_RESP + s, SPB_RESP));
          if (!alternates.length) continue;
          placedStep = alternates[0];
        }
        const gradosRespuesta = motif === 1 ? [5, 7, 8, 3] : [7, 10, 8, 5];
        const degree = gradosRespuesta[phraseColor] || 7;
        let pitch = quantize(rootBar + 12 + degree, rootBar);
        while (pitch > 72) pitch -= 12;
        while (pitch < 55) pitch += 12;
        const start = bar * SPB_RESP + placedStep;
        const dur = placedStep >= 13 ? (faseValle ? 1 : 2) : 1;
        const velBase = motif === 3 ? 58 : 50;
        // MANO HUMANA (2026-08-11): el detector interpretacion-mecanica cazó a esta
        // segunda guitarra con 2 velocities distintas en 16 notas — la fórmula era
        // determinista por fase, así que cada contestación salía con el golpe IDÉNTICO.
        // Un tocaor no repite valores exactos. Jitter DETERMINISTA (hash de compás+paso,
        // no Math.random: la regeneración de clips no debe cambiar la interpretación en
        // cada pasada), ±5 de velocity — respira sin perder el gesto.
        const jitterResp = ((Math.imul((absBar + 1) * 2654435761, (placedStep + 7)) >>> 24) % 11) - 5;
        const vel = Math.max(32, Math.min(76, velBase + jitterResp + (faseCima ? 8 : 0) - (faseValle ? 10 : 0)));
        notas.push(typeof createMidiNote === "function"
          ? createMidiNote(pitch, start, dur, vel)
          : { pitch, startStep: start, durationSteps: dur, velocity: vel, selected: false });
      }
    }
    if (!notas.length) {
      const rootFallback = Number.isFinite(baseRoot) ? baseRoot : 48;
      let pitch = quantize(rootFallback + 19, rootFallback);
      while (pitch > 72) pitch -= 12;
      while (pitch < 55) pitch += 12;
      const start = Math.max(0, barsResp * SPB_RESP - 2);
      notas.push(typeof createMidiNote === "function"
        ? createMidiNote(pitch, start, 1, faseValle ? 34 : 42)
        : { pitch, startStep: start, durationSteps: 1, velocity: faseValle ? 34 : 42, selected: false });
    }
    midiClip.notes = notas;
    sanearClipFlamencoFinal(midiClip, "instrument");
    midiClip.length = barsResp * SPB_RESP;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "FlamencoInstrumentResponse", role: "response-guitar" });
    return true;
  }

  function ajustarPitchFlamencoAlModo(pitch) {
    const root = Number(state && state.autoComposerPhraseRoot);
    if (!Number.isFinite(root) || !Number.isFinite(Number(pitch))) return pitch;
    const scaleName = String(state.autoComposerScale || "").toLowerCase();
    const grados = /major|ionian/.test(scaleName)
      ? [0, 2, 4, 5, 7, 9, 11]
      : (/arabic|dominant/.test(scaleName) ? [0, 1, 4, 5, 7, 8, 11] : [0, 1, 3, 5, 7, 8, 10]);
    const pc = (n) => ((Math.round(Number(n) || 0) % 12) + 12) % 12;
    const rootPc = pc(root);
    const rel = pc(pitch - rootPc);
    if (grados.includes(rel)) return pitch;
    let mejor = pitch;
    let mejorDist = Infinity;
    for (let delta = -2; delta <= 2; delta += 1) {
      const cand = Number(pitch) + delta;
      if (!grados.includes(pc(cand - rootPc))) continue;
      const dist = Math.abs(delta);
      if (dist < mejorDist || (dist === mejorDist && delta < 0)) {
        mejor = cand;
        mejorDist = dist;
      }
    }
    return mejor;
  }

  function sanearClipFlamencoFinal(midiClip, trackLower) {
    if (String(state && state.autoComposerGenre || "").toLowerCase() !== "flamenco") return false;
    if (!/^(lead|instrument)$/.test(String(trackLower || ""))) return false;
    if (!midiClip || !Array.isArray(midiClip.notes)) return false;
    let changed = false;
    for (const note of midiClip.notes) {
      if (!note || !Number.isFinite(Number(note.pitch))) continue;
      const dur = Number(note.durationSteps) || 1;
      const vel = Number(note.velocity) || 70;
      const esOrnamentoCorto = dur <= 1 && (vel <= 64 || Number.isFinite(Number(note.microShift)));
      if (esOrnamentoCorto) continue;
      const fixed = ajustarPitchFlamencoAlModo(Number(note.pitch));
      if (fixed !== Number(note.pitch)) {
        note.pitch = fixed;
        changed = true;
      }
    }
    return changed;
  }


  // Las dos VOCES INVITADAS de la paleta por cara (piano y violín) viven en
  // `flamenco-piano-y-cuerda.js` desde el 2026-09-15: aquí está el género, allí los invitados.
  // Wrappers de tres líneas para que `window.FlamencoDeClip` siga siendo la única puerta, y
  // resueltos en la llamada porque el orden de los `<script>` no está garantizado.
  function generarPianoFlamenco(midiClip, contexto) {
    return window.FlamencoPianoYCuerda.generarPiano(midiClip, contexto);
  }

  function generarCuerdaFlamenca(midiClip, contexto) {
    return window.FlamencoPianoYCuerda.generarCuerda(midiClip, contexto);
  }

  // QUIÉN ESCRIBE CADA PISTA EN FLAMENCO, COMO TABLA (2026-10-07, piloto de la fase E4 del plan de
  // compositores). Eran cuatro `if` seguidos en el enrutador de refresh-managed-clip-midi, cada uno con
  // su propia comprobación del género; el orden de las ramas era la política y no estaba escrito en
  // ningún sitio. Aquí está escrito: el enrutador recorre las filas EN ESTE ORDEN y la primera que
  // escribe el clip gana (una fila cuyo generador devuelve false deja pasar a la siguiente, como antes).
  // Campos: pista (RegExp sobre el id en minúsculas) · conRaiz (exige raíz de acorde) · cuando(receta)
  // · escribir(midiClip, contexto) o silencio {generator, role} (vacía el clip y firma la traza).
  const RUTAS_DEL_ENRUTADOR = [
    // La riqueza extra debe ser una respuesta controlada, no otra guitarra líder: `instrument`
    // conserva vidilla como eco/contestación escasa.
    { nombre: 'respuesta del instrumento', pista: /^instrument$/, conRaiz: true, escribir: generarRespuestaFlamencaInstrument },
    // EL PIANO DE CUADRO (2026-09-15), la excepción que pide la CARA: el dúo canónico de abajo vaciaba
    // `keys` siempre y el piano del flamenco-jazz se creaba mudo. Va antes que la rítmica por idioma del
    // enrutador porque ClipNotes escribe antes que ella (medido: ClipNotes/rhythm, 16 notas por clip).
    { nombre: 'piano de cuadro', pista: /^keys$/, conRaiz: true, cuando: (receta) => !!(receta.bancos || {}).keys, escribir: generarPianoFlamenco },
    // LA CUERDA DEL CUADRO (2026-09-15), misma puerta y misma razón: el violín de las alegrías. Solo si
    // la cara lo pide, así que los palos hondos no se enteran.
    { nombre: 'cuerda de cuadro', pista: /^strings$/, conRaiz: true, cuando: (receta) => !!(receta.bancos || {}).strings, escribir: generarCuerdaFlamenca },
    // EL DÚO CANÓNICO: el resto de capas legacy calla, para no crear tres líderes independientes.
    { nombre: 'dúo canónico', pista: /^(guitar_lead|strings|pad|synth_pad|chords|keys|arp|melody)$/, silencio: { generator: 'FlamencoCanonicalDuo', role: 'silence-extra-guitar' } },
  ];

  window.FlamencoDeClip = {
    generarRasgueo: generarRasgueoFlamenco,
    generarCuerda: generarCuerdaFlamenca,
    generarPiano: generarPianoFlamenco,
    generarRespuestaDelInstrumento: generarRespuestaFlamencaInstrument,
    ajustarPitchAlModo: ajustarPitchFlamencoAlModo,
    sanearClipFinal: sanearClipFlamencoFinal,
    rutasDelEnrutador: RUTAS_DEL_ENRUTADOR,
  };
})();
