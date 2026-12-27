// ============================================================================
// FRASEO DE VIENTO — el intérprete RESPIRA, SOSTIENE y ARTICULA
// ----------------------------------------------------------------------------
// Queja de oído: "no parecen trompetistas profesionales con sus adornos y
// fraseos". Medido sobre los clips reales de jazz, la causa es literal:
//
//     guitar_lead · 13 notas / 32 pasos · huecos>=4: 0 · racha ligada max: 6
//     guitar_lead · 16 notas / 32 pasos · huecos>=4: 0 · silencio 9%
//     duraciones: {"1":10,"2":3,"3":1,"4":1,"5":1}   ← ni una nota sostenida
//
// El sax NO RESPIRA. Enfila corcheas sin un solo hueco de nota negra y sin una
// sola nota larga. Ningún soplador humano puede hacer eso: se queda sin aire.
// Es la diferencia entre leer un texto y recitarlo sin comas ni puntos — las
// notas son correctas, pero no hay FRASE.
//
// Efecto colateral que lo confirma: los ornamentos de tensión (tension-ornaments)
// solo actúan sobre notas de duración >= 3. Como el viento casi no tenía ninguna,
// el adorno estaba puesto pero NUNCA disparaba. Al crear notas largas de cierre
// de frase, esta capa le da por fin material sobre el que apoyarse.
//
// Los cuatro gestos que convierten una ristra de notas en una frase tocada:
//   1. RESPIRACIÓN — cada ~2 compases hay un hueco REAL. Las notas que caen en
//      la ventana de respiro se quitan: el intérprete no las toca, respira.
//   2. CIERRE SOSTENIDO — la nota que cierra la frase se ALARGA hasta el respiro.
//      Así la frase tiene puntuación, y aparece la nota larga donde el vibrato y
//      las apoyaturas pueden florecer.
//   3. NOTAS FANTASMA — las de paso en contratiempo se aligeran (el "du-DAH" del
//      swing): sin esto todas las notas pesan igual y suena a secuenciador.
//   4. NOTA DE APROXIMACIÓN — apoyo cromático/diatónico un paso antes del cierre,
//      el gesto bebop de "entrar" a la nota importante en vez de pulsarla seca.
//
// Se decide por BANCO, no por género (el usuario: "puede afectar a todos los
// géneros con saxo o vientos"). La GAITA queda FUERA a propósito: su odre da aire
// continuo, es el único viento que legítimamente no respira.
//
// Consumidor: las rutas de LEAD de refresh-managed-clip-midi, ANTES de las
// apoyaturas de tensión (que se aprovechan de las notas largas que creamos).
//        window.WIND_PHRASING_PHRASE_BARS (compases por frase, def 2)
//        window.WIND_PHRASING_BREATH_STEPS (pasos de respiro, def 2)
// ============================================================================
(() => {
  "use strict";

  // Bancos que SOPLAN. La gaita/bagpipe no está: su odre no necesita respirar.
  // ACORDEÓN Y ARMONIO (2026-08-22): instrumentos de FUELLE. No soplan con pulmones, pero el
  // fuelle es finito y el intérprete frasea con él exactamente como este módulo describe —
  // cambia de sentido cada par de compases (la respiración), sostiene la nota de cierre y
  // aligera las de paso. Era el solista posible en 8 géneros (celta, balcánica, gypsy swing,
  // árabe, world…) y no lo alcanzaba NINGÚN motor de fraseo: sonaba a secuenciador en los
  // géneros que viven del fraseo. Van aquí y no en wind-breath: aquella respira cada 5-7
  // notas (tope de un pulmón) y un fuelle aguanta bastante más — su unidad es la frase.
  const BANCOS_DE_VIENTO = /(sax|trumpet|cornet|trombone|flugelhorn|fluegelhorn|frenchhorn|french-horn|tuba|brass|horns?\b|clarinet|flute|piccolo|oboe|bassoon|recorder|ney|nay|kawala|kaval|duduk|shakuhachi|panflute|pan-flute|whistle|mizmar|zurna|bansuri|dizi|accordion|trikitixa|harmonium)/;
  // Familia de fraseo SWING: aquí la nota de aproximación es CROMÁTICA (bebop).
  // Fuera de ella (clásica, celta, medieval, árabe) el apoyo va por grado de escala.
  const GENEROS_DE_SWING = /^(jazz|blues|swing|gypsyswing|funk|soul|ska|reggae|salsa|latin|bossanova|rocknroll)$/;

  function esPistaDeViento(track, genre) {
    const pista = String(track || "").toLowerCase();
    // El pad y la sección de cuerda de fondo no son un solista que respire.
    if (/(pad|strings|chords|bass|drum)/.test(pista)) return false;
    let banco = "";
    if (typeof window.getGenreTrackInstrument === "function") {
      banco = String(window.getGenreTrackInstrument(genre, track) || "").toLowerCase();
    }
    // Sin resolución de banco no adivinamos: mejor no tocar la línea.
    if (!banco) return false;
    if (/bagpipe|gaita|uilleann/.test(banco)) return false;
    return BANCOS_DE_VIENTO.test(banco);
  }

  // La flauta no reataca la nota que ya suena (dos iguales seguidas son una, tenida). En los tiempos fuertes (1 y 3) se
  // posa: un ataque; en los débiles (2 y 4) se mueve: hasta dos. Lo que sobra no se toca y su duración pasa a la nota
  // anterior (liga). Se salva además como ADORNO (el kan del bansuri) la nota corta que entra por grado justo antes del
  // tiempo siguiente. Probado y descartado: dos por tiempo en todos (no cambiaba nada: ya los cumplía) y uno en todos
  // (todo negras, igual de mecánico). Nunca deja menos de 4 notas.
  function ligarDentroDelTiempo(ordenadas, pasosPorTiempo) {
    const porTiempo = new Map();
    for (const nota of ordenadas) {
      const tiempo = Math.floor(Number(nota.startStep) / pasosPorTiempo);
      if (!porTiempo.has(tiempo)) porTiempo.set(tiempo, []);
      porTiempo.get(tiempo).push(nota);
    }
    const quitadas = new Set();
    for (let indice = 1; indice < ordenadas.length; indice += 1) {
      const anterior = ordenadas[indice - 1];
      const nota = ordenadas[indice];
      const pegada = Number(anterior.startStep) + (Number(anterior.durationSteps) || 1) >= Number(nota.startStep);
      if (!quitadas.has(anterior) && pegada && Math.round(Number(anterior.pitch)) === Math.round(Number(nota.pitch))) quitadas.add(nota);
    }
    for (const [tiempo, notasDelTiempo] of porTiempo) {
      const vivas = notasDelTiempo.filter((nota) => !quitadas.has(nota));
      const tiempoFuerte = (((tiempo % 4) + 4) % 4) % 2 === 0;
      if (vivas.length <= (tiempoFuerte ? 1 : 2)) continue;
      const enElTiempo = vivas.find((nota) => Number(nota.startStep) === tiempo * pasosPorTiempo) || vivas[0];
      const segunda = tiempoFuerte ? null : vivas.find((nota) => nota !== enElTiempo);
      const siguienteTiempo = (porTiempo.get(tiempo + 1) || [])[0];
      for (const nota of vivas) {
        if (nota === enElTiempo || nota === segunda) continue;
        const esAdorno = siguienteTiempo && (Number(nota.durationSteps) || 1) <= 1
          && Number(nota.startStep) === (tiempo + 1) * pasosPorTiempo - 1
          && Math.abs(Number(nota.pitch) - Number(siguienteTiempo.pitch)) <= 2 && Number(nota.pitch) !== Number(siguienteTiempo.pitch);
        if (!esAdorno) quitadas.add(nota);
      }
    }
    if (ordenadas.length - quitadas.size < 4) return ordenadas;
    const ligadas = ordenadas.filter((nota) => !quitadas.has(nota));
    for (let indice = 0; indice < ligadas.length - 1; indice += 1) {
      const nota = ligadas[indice];
      const fin = Number(nota.startStep) + (Number(nota.durationSteps) || 1);
      const siguiente = Number(ligadas[indice + 1].startStep);
      // Liga hasta la siguiente solo si el hueco lo dejaron notas quitadas (un silencio escrito se respeta), y no por
      // encima de un adorno (el kan es corto por definición).
      const huboQuitadasEnMedio = ordenadas.some((otra) => quitadas.has(otra) && Number(otra.startStep) >= fin - 1 && Number(otra.startStep) < siguiente);
      if (huboQuitadasEnMedio && siguiente > fin) nota.durationSteps = siguiente - Number(nota.startStep);
    }
    return ligadas;
  }

  function applyWindPhrasingToClipNotes(notes, options = {}) {
    if (!Array.isArray(notes) || notes.length < 4) return notes;

    const genero = String(options.genre || window.state?.autoComposerGenre || "").toLowerCase();
    if (!esPistaDeViento(options.track, genero)) return notes;

    const pasosPorCompas = Math.max(4, Math.round(Number(options.stepsPerBar) || 16));
    const compasInicial = Math.max(0, Math.round(Number(options.startBar) || 0));

    // LA FLAUTA DE RAGA (2026-11-08, el usuario en indio: «las melodías de las flautas podían ser mucho más curradas»).
    // Medido con la travesera de solista: 5,5 ataques por compás, casi todos de 1-3 semicorcheas, en los 64 compases sin
    // un respiro de más de dos pasos: una línea de violín soplada. El bansuri frasea al revés: frases largas que se
    // posan en una nota tenida, aire de verdad entre ellas, y dentro de la frase la línea liga y canta en vez de picar.
    // Frase de 4 compases con un tiempo entero de aire, y como mucho dos ataques por tiempo (las que sobran alargan la
    // anterior: ligado). Solo en los géneros de raga; el resto de vientos frasea como siempre.
    // + las caras de Asia 🏯 (11-09, medido: el dizi a 6,8 ataques por compás y el 91 % del compás ocupado): la flauta
    // de bambú —shinobue, dizi— frasea igual de largo y se posa igual.
    const esFlautaDeRaga = /^(indian|asiandub)$/.test(genero) || window.AsiaIdioma?.percusionPropia?.() === true;
    const comparesPorFrase = Number.isFinite(Number(window.WIND_PHRASING_PHRASE_BARS))
      ? Math.max(1, Math.min(4, Number(window.WIND_PHRASING_PHRASE_BARS))) : (esFlautaDeRaga ? 4 : 2);
    const pasosDeRespiro = Number.isFinite(Number(window.WIND_PHRASING_BREATH_STEPS))
      ? Math.max(1, Math.min(8, Math.round(Number(window.WIND_PHRASING_BREATH_STEPS)))) : (esFlautaDeRaga ? 4 : 2);

    // Sorteo DETERMINISTA por clip: el mismo compás produce el mismo fraseo al
    // re-renderizar (si no, cada refresco movería la respiración de sitio).
    const semilla = (compasInicial * 2654435761) >>> 0;
    const azar = (indice) => (((semilla + indice * 40503) >>> 0) % 1000) / 1000;

    let ordenadas = notes
      .filter((n) => n && Number.isFinite(Number(n.startStep)))
      .slice()
      .sort((a, b) => Number(a.startStep) - Number(b.startStep));
    if (ordenadas.length < 4) return notes;
    if (esFlautaDeRaga) ordenadas = ligarDentroDelTiempo(ordenadas, pasosPorCompas / 4);

    const largoDeFrase = pasosPorCompas * comparesPorFrase;
    const finDelClip = ordenadas.reduce(
      (max, n) => Math.max(max, Number(n.startStep) + (Number(n.durationSteps) || 1)), 0);
    // Las fronteras se cuentan en pasos ABSOLUTOS de la canción, no del clip: así
    // la respiración cae siempre en el mismo sitio musical aunque los clips se
    // trocen distinto, y la frase siguiente arranca en el tiempo fuerte.
    const pasoAbsolutoDelClip = compasInicial * pasosPorCompas;

    // ── 1 y 2: RESPIRACIÓN + CIERRE SOSTENIDO ───────────────────────────────
    // El respiro va JUSTO ANTES de la frontera de frase (el soplador coge aire al
    // terminar la frase, no después de empezar la siguiente). Se reserva una zona
    // de cierre al final de cada frase: la primera nota que cae dentro la CIERRA y
    // se sostiene hasta el respiro; las que vienen detrás se retiran — esas son
    // las notas que el intérprete no llega a tocar porque está cogiendo aire.
    // La frase se MUEVE durante ~4/5 y se SOSTIENE el último quinto. Ese remanso
    // es lo que faltaba: sin él la línea llega al final corriendo y se corta.
    const zonaDeCierre = Math.max(pasosDeRespiro + 2, Math.round(largoDeFrase / 5));
    const retiradas = new Set();
    const cierres = new Set();
    const primeraFrontera = Math.ceil((pasoAbsolutoDelClip + 1) / largoDeFrase) * largoDeFrase;
    for (let fronteraAbs = primeraFrontera;
      fronteraAbs <= pasoAbsolutoDelClip + Math.ceil(finDelClip / pasosPorCompas) * pasosPorCompas;
      fronteraAbs += largoDeFrase) {
      const frontera = fronteraAbs - pasoAbsolutoDelClip;      // paso local del clip
      const inicioDeRespiro = frontera - pasosDeRespiro;
      const inicioDeCierre = frontera - zonaDeCierre;
      let indiceCierre = -1;
      const candidatasARetirar = [];
      for (let i = 0; i < ordenadas.length; i += 1) {
        if (retiradas.has(i)) continue;
        const inicio = Number(ordenadas[i].startStep);
        if (inicio < inicioDeCierre || inicio >= frontera) continue;
        if (indiceCierre < 0) indiceCierre = i;                // la primera cierra
        else candidatasARetirar.push(i);                       // el resto sobra
      }
      if (indiceCierre < 0) continue;
      // Nunca vaciar la línea: se respira solo si quedan notas de sobra.
      const vivas = ordenadas.length - retiradas.size;
      if (vivas - candidatasARetirar.length < 3) continue;
      candidatasARetirar.forEach((i) => retiradas.add(i));
      // La nota de cierre se SOSTIENE hasta el punto de respiro (mínimo, su
      // duración original: alargar nunca acorta una nota que ya era larga).
      const notaCierre = ordenadas[indiceCierre];
      const duracionHastaRespiro = inicioDeRespiro - Number(notaCierre.startStep);
      if (duracionHastaRespiro >= 1) {
        notaCierre.durationSteps = Math.max(
          Number(notaCierre.durationSteps) || 1, Math.min(duracionHastaRespiro, largoDeFrase));
      }
      cierres.add(indiceCierre);
    }

    const supervivientes = ordenadas.filter((_, i) => !retiradas.has(i));
    if (supervivientes.length < 3) return notes;

    // Recalcular qué índices son cierre tras el filtrado.
    const cierresFinales = new Set();
    let desplazamiento = 0;
    for (let i = 0; i < ordenadas.length; i += 1) {
      if (retiradas.has(i)) { desplazamiento += 1; continue; }
      if (cierres.has(i)) cierresFinales.add(i - desplazamiento);
    }

    // Recortar solapes que el sostén pueda haber creado: un instrumento de viento
    // es MONOFÓNICO — dos notas pisadas suenan a dos sopladores, no a uno.
    // LA SIGUIENTE ES LA QUE ARRANCA DESPUÉS, NO LA QUE SUENA A LA VEZ (2026-12-08, juez: medieval saltarello
    // FRASE-SIN-REPOSO, 27 % de frases que aterrizan). El organum de medieval-idiom dobla la nota a la quinta en el MISMO
    // paso, y este recorte tomaba esa quinta por «la siguiente»: la nota de llegada del primer tiempo (Re de 10 pasos)
    // quedaba en un golpecito de 1 y la frase se cortaba en seco. Dos notas en el mismo paso son una díada, no dos
    // soplidos seguidos: se recorta contra el primer ataque POSTERIOR (como hace instrument-articulation).
    for (let i = 0; i < supervivientes.length - 1; i += 1) {
      const fin = Number(supervivientes[i].startStep) + (Number(supervivientes[i].durationSteps) || 1);
      let indiceSiguiente = i + 1;
      while (indiceSiguiente < supervivientes.length
        && Number(supervivientes[indiceSiguiente].startStep) <= Number(supervivientes[i].startStep)) indiceSiguiente += 1;
      if (indiceSiguiente >= supervivientes.length) continue;
      const siguienteInicio = Number(supervivientes[indiceSiguiente].startStep);
      if (fin > siguienteInicio) {
        supervivientes[i].durationSteps = Math.max(1, siguienteInicio - Number(supervivientes[i].startStep));
      }
    }

    // ── 3: NOTAS FANTASMA + acento en el tiempo fuerte ──────────────────────
    for (let i = 1; i < supervivientes.length; i += 1) {
        if (cierresFinales.has(i)) continue;
        const nota = supervivientes[i];
        const inicio = Number(nota.startStep);
        const duracion = Number(nota.durationSteps) || 1;
        const saltoDesdeAnterior = Math.abs(
          (Number(nota.pitch) || 60) - (Number(supervivientes[i - 1].pitch) || 60));
        const velocidad = Number(nota.velocity) || 90;
        const enContratiempo = (inicio % 2) === 1;
        const esDePaso = duracion <= 2 && saltoDesdeAnterior <= 2;
        if (enContratiempo && esDePaso) {
          // FANTASMA: la nota de paso se insinúa, no se declama.
          nota.velocity = Math.max(1, Math.round(velocidad * 0.74));
        } else if ((inicio % pasosPorCompas) % 4 === 0) {
          // El pulso fuerte respira hacia arriba (sin llegar a golpe).
          nota.velocity = Math.min(127, Math.round(velocidad * 1.06));
        }
      }

    // ── 4: NOTA DE APROXIMACIÓN al cierre de frase ──────────────────────────
    // El gesto bebop: no se pulsa la nota importante en seco, se ENTRA a ella
    // desde un semitono por debajo (cromático en la familia swing) o desde el
    // grado inferior de la escala (resto de familias, para no desafinar el modo).
    const resultado = [];
    const esSwing = GENEROS_DE_SWING.test(genero);
    const escala = (typeof window.buildAutoComposerScaleSteps === "function")
      ? window.buildAutoComposerScaleSteps(window.state?.autoComposerScale || "aeolian")
      : [0, 2, 3, 5, 7, 8, 10];
    const claseRaiz = ((((Number(window.state?.autoComposerPhraseRoot) || 48) % 12) + 12) % 12);
    const gradoInferior = (pitch) => {
      for (let paso = 1; paso <= 3; paso += 1) {
        if (escala.includes(((((pitch - paso) - claseRaiz) % 12) + 12) % 12)) return pitch - paso;
      }
      return pitch - 2;
    };
    const crearNota = (pitch, startStep, durationSteps, velocity) =>
      (typeof window.createMidiNote === "function")
        ? window.createMidiNote(pitch, startStep, durationSteps, velocity)
        : { pitch, startStep, durationSteps, velocity };

    for (let i = 0; i < supervivientes.length; i += 1) {
      const nota = supervivientes[i];
      const duracion = Number(nota.durationSteps) || 1;
      const alturaObjetivo = Number(nota.pitch) || 60;
      const puedeAdornar = cierresFinales.has(i)
        && duracion >= 3
        && azar(i) < 0.45;
      if (!puedeAdornar) { resultado.push(nota); continue; }
      const alturaApoyo = esSwing
        ? alturaObjetivo - 1
        : gradoInferior(alturaObjetivo);
      if (alturaApoyo < 24 || alturaApoyo > 108) { resultado.push(nota); continue; }
      const velocidadBase = Number(nota.velocity) || 90;
      // El apoyo es BREVE y más suave: es el impulso hacia la nota, no la nota.
      resultado.push(crearNota(alturaApoyo, Number(nota.startStep), 1,
        Math.max(1, Math.round(velocidadBase * 0.78))));
      nota.startStep = Number(nota.startStep) + 1;
      nota.durationSteps = Math.max(1, duracion - 1);
      resultado.push(nota);
    }

    return resultado;
  }

  window.applyWindPhrasingToClipNotes = applyWindPhrasingToClipNotes;
  // …Y EL QUE SOPLA SIGUE RESPIRANDO TRAS EL PERÍODO (2026-11-08, «las melodías de las flautas podían ser mucho más
  // curradas»). Este fraseo corre en el escritor, y PeriodoDelSolista reescribía después el clip con el tema: de 215
  // notas de la travesera de indio, solo 5 conservaban su fraseo. Se vuelve a pasar al final del período, SOLO en raga
  // (indio, asiandub): en balkanbeats el respiro le cortaba la cola al motivo del tema (citado en la intro 17 → 4 %);
  // jazz, celta y classical no cambiaban.
  applyWindPhrasingToClipNotes.trasElPeriodo = function respirarTrasElPeriodo(clip, midiClip, pasosPorCompas, pista) {
    const genero = String(window.state?.autoComposerGenre || "").toLowerCase();
    if (!/^(indian|asiandub)$/.test(genero) || !midiClip || !Array.isArray(midiClip.notes)) return;
    midiClip.notes = applyWindPhrasingToClipNotes(midiClip.notes, { startBar: Math.round(Number(clip && clip.startBar) || 0), stepsPerBar: pasosPorCompas, track: pista, genre: genero });
  };
  // TERRITORIO PUBLICADO (2026-09-09): cierre-de-frase.js necesita saber a quién NO tocar.
  // Este módulo ya gobierna el final de frase de los vientos —reserva la zona de cierre,
  // sostiene la nota que cierra hasta el respiro y retira las que el soplador no llega a
  // tocar—, así que dos autoridades sobre la misma nota se estorban: medido en balkan
  // (trumpet-stac) y cinematic, donde el alargue de fuera cambiaba qué notas retiraba este
  // y la línea perdía una. El que llegó después cede; aquí solo se publica el linde.
  window.esPistaDeVientoQueRespira = esPistaDeViento;
})();
