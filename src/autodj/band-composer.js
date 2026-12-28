/**
 * ============================================================================
 * AUTO DJ BAND COMPOSER
 * Sistema de composición específico para géneros de banda (rock, punk, reggae, ska)
 *
 * Características:
 * - Estructura verso/estribillo/puente con memoria
 * - Generación y repetición de riffs
 * - Fills de batería en transiciones
 * - Progresiones de acordes típicas de cada género
 * - Dinámica diferenciada por sección
 * - Interacción natural entre instrumentos de banda
 * ============================================================================
 */

(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 14 tiradas de este archivo (qué figura del repertorio, qué relleno, el contorno de la mutación) salen
  // del dado del compás de la canción: el enlace ?n= reproduce lo mismo. Knob: AZAR_SEMBRADO = false.
  const tiradaDeLaBanda = () => (window.Semillas ? window.Semillas.tiradaEnVivo('banda') : Math.random());

  const safeCall = window.safeCall || ((fn, ...args) => typeof fn === "function" ? fn(...args) : undefined);
  const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

  // ============================================
  // GÉNEROS DE BANDA
  // ============================================

  const BAND_GENRES = new Set(["rock", "punk", "reggae", "ska", "metal", "funkrock", "grunge", "blues", "jazz", "pop", "hardrock", "salsa", "latin", "bossanova", "soul", "funk", "gospel", "country", "rnb"]);

  // ============================================
  // PROGRESIONES DE ACORDES POR GÉNERO
  // Intervalos desde la raíz (semitonos)
  // ============================================

  // DOMINANTES SECUNDARIAS (2026-08-22, mirada de compositor). La progresión es una lista de
  // OFFSETS (grados en semitonos) y la calidad de cada acorde la decide siempre
  // acordeDiatonicoDesde apilando la escala: un acorde CROMÁTICO no se podía escribir. Y el
  // jazz, la bossa y el soul VIVEN de él: el turnaround I-VI7-ii-V (el VI como dominante de
  // ii), el ciclo de dominantes del puente de "rhythm changes" (III7-VI7-II7-V7), el II7 →
  // bII7 → I del estándar de bossa (dominante secundaria y su sustituto de tritono).
  // La calidad viaja CON la progresión, como propiedad del array (`calidades`, por offset —
  // no por índice, porque cadencias y mutaciones reemplazan acordes por compás y el offset
  // sobrevive). El índice numérico no cambia: los 30 lectores de `prog[i]` ni se enteran.
  // Dentro de una progresión un offset tiene UNA calidad: no se mezclan vi y VI7.
  // Lo honran acordeDiatonicoDesde (todo el comping) y chordTonePitchClasses (el ancla del
  // lead, para que la melodía pise la 3ª mayor del dominante y no la menor diatónica).
  // No actúa en escalas de idioma MODAL (frigio, húngara, maqam…; ver calidadForzadaDeAcorde).
  const conDominantes = (offsets, calidades) => Object.assign(offsets.slice(), { calidades });

  const CHORD_PROGRESSIONS = {
    rock: {
      verse: [
        [0, 7, 9, 5],      // I - V - vi - IV (Pachelbel rock)
        [0, 5, 7, 5],      // I - IV - V - IV (clásica rock)
        [0, 7, 5, 7],      // I - V - IV - V
        [0, 5, 0, 7],      // I - IV - I - V
        [0, 0, 5, 7],      // I - I - IV - V (blues rock)
      ],
      chorus: [
        [9, 5, 0, 7],      // vi - IV - I - V (estribillo de mil éxitos)
        [0, 7, 9, 5],      // I - V - vi - IV (pop-rock)
        [0, 5, 7, 0],      // I - IV - V - I (resolutiva)
        [5, 0, 7, 0],      // IV - I - V - I
        [0, 5, 2, 7],      // I - IV - ii - V
      ],
      bridge: [
        [9, 5, 0, 7],      // vi - IV - I - V
        [2, 5, 0, 7],      // ii - IV - I - V
        [9, 7, 5, 0],      // vi - V - IV - I
        [5, 7, 9, 0],      // IV - V - vi - I (lift)
      ],
    },
    // POP - la de los cuatro acordes (vi-IV-I-V) es el motor del pop moderno
    pop: {
      verse: [
        [9, 5, 0, 7],      // vi - IV - I - V (cuatro acordes)
        [0, 7, 9, 5],      // I - V - vi - IV (cuatro acordes, otro orden)
        [0, 9, 5, 7],      // I - vi - IV - V (doo-wop 50s)
      ],
      chorus: [
        [0, 7, 9, 5],      // I - V - vi - IV (lift to tonic)
        [9, 5, 0, 7],      // vi - IV - I - V
        [5, 7, 0, 0],      // IV - V - I - I (plagal + authentic)
      ],
      bridge: [
        [2, 7, 0, 0],      // ii - V - I - I (jazz-pop turnaround)
        [5, 9, 7, 0],      // IV - vi - V - I
      ],
      // EL PRE-ESTRIBILLO QUE PREPARA (2026-11-03, PLAN-DIEZ F4.1). Sin tabla caía al pool aprendido, que no sabe de
      // secciones: podía estar en casa el compás antes del estribillo. Aquí se aleja de la tónica, se apoya en la
      // subdominante y llega a la dominante; el último compás lo pone la cadencia formal (V), y el estribillo resuelve.
      prechorus: [
        [5, 9, 2, 7],      // IV - vi - ii - V
        [9, 5, 2, 7],      // vi - IV - ii - V
        [5, 7, 9, 7],      // IV - V - vi - V (la subida que se queda colgada)
        [2, 5, 2, 7],      // ii - IV - ii - V
      ],
    },
    // JAZZ - ii-V-I es el motor; turnarounds I-vi-ii-V; las 7ª/9ª/13ª las pone el
    // voicing de acordes (no estos grados). Nada de power chords ni riffs rock.
    jazz: {
      verse: [
        [0, 9, 2, 7],      // I - vi - ii - V (turnaround clásico de jazz)
        conDominantes([0, 9, 2, 7], { 9: 'dom7' }),   // I - VI7 - ii - V: el turnaround CON dominante de ii
        [2, 7, 0, 9],      // ii - V - I - vi
        [0, 5, 2, 7],      // I - IV - ii - V
        [4, 9, 2, 7],      // iii - vi - ii - V
      ],
      chorus: [
        [2, 7, 0, 0],      // ii - V - I - I (resolución)
        [0, 9, 2, 7],      // I - vi - ii - V
        conDominantes([0, 9, 2, 7], { 9: 'dom7' }),   // I - VI7 - ii - V
        [5, 7, 0, 9],      // IV - V - I - vi
        [9, 2, 7, 0],      // vi - ii - V - I
      ],
      bridge: [
        [4, 9, 2, 7],      // iii - vi - ii - V (puente "rhythm changes", diatónico)
        conDominantes([4, 9, 2, 7], { 4: 'dom7', 9: 'dom7', 2: 'dom7' }),   // III7 - VI7 - II7 - V7: el ciclo de dominantes del puente de "rhythm changes"
        [7, 0, 5, 0],      // V - I - IV - I
        [2, 7, 0, 0],      // ii - V - I
      ],
    },

    // HARDROCK - I-bVII-IV (rock sureño, blues rock de los 70)
    hardrock: {
      verse: [
        [0, 10, 5, 0],     // I - bVII - IV - I (classic rock staple)
        [0, 5, 10, 0],     // I - IV - bVII - I
        [0, 10, 0, 5],     // I - bVII - I - IV
      ],
      chorus: [
        [0, 10, 5, 7],     // I - bVII - IV - V (power)
        [0, 5, 7, 5],      // I - IV - V - IV
        [9, 5, 10, 7],     // vi - IV - bVII - V
      ],
      bridge: [
        [5, 10, 0, 7],     // IV - bVII - I - V
        [9, 10, 5, 0],     // vi - bVII - IV - I
      ],
    },
    punk: {
      verse: [
        [0, 5, 7, 5],      // I - IV - V - IV (power chords)
        [0, 0, 5, 7],      // I - I - IV - V (simple y directo)
        [0, 7, 0, 5],      // I - V - I - IV
      ],
      chorus: [
        [0, 5, 7, 0],      // I - IV - V - I
        [0, 0, 5, 5],      // I - I - IV - IV (repetitivo)
        [5, 5, 0, 7],      // IV - IV - I - V
      ],
      bridge: [
        [5, 7, 0, 0],      // IV - V - I - I (breakdown)
        [7, 5, 0, 0],      // V - IV - I - I
      ],
    },
    reggae: {
      verse: [
        [0, 10, 0, 10],    // i - bVII vamp (EL clásico rasta: Am-G; modal/mixolidio)
        [0, 10, 8, 10],    // i - bVII - bVI - bVII (roots militante)
        [0, 5, 0, 5],      // i - iv vamp (Am-Dm)
        [0, 0, 0, 0],      // un solo acorde (mucho roots/dub es un vamp de UN acorde)
        [0, 5, 0, 7],      // I - IV - I - V (one drop mayor, p.ej. lovers)
        [0, 7, 5, 0],      // I - V - IV - I
      ],
      chorus: [
        [0, 10, 8, 10],    // i - bVII - bVI - bVII
        [0, 5, 0, 10],     // i - iv - i - bVII
        [0, 5, 7, 0],      // I - IV - V - I (mayor, rocksteady/lovers)
        [0, 9, 5, 7],      // I - vi - IV - V
      ],
      bridge: [
        [0, 10, 0, 10],    // i - bVII (sección dub: vamp modal)
        [8, 10, 0, 0],     // bVI - bVII - i (cierre menor que asciende)
        [9, 5, 0, 7],      // vi - IV - I - V
      ],
    },
    ska: {
      verse: [
        [0, 5, 7, 5],      // I - IV - V - IV (upbeat clásico)
        [0, 9, 5, 7],      // I - vi - IV - V
        [0, 0, 5, 7],      // I - I - IV - V
        [0, 10, 8, 7],     // i - bVII - bVI - V (2-tone oscuro)
      ],
      chorus: [
        [0, 5, 7, 0],      // I - IV - V - I
        [5, 0, 5, 7],      // IV - I - IV - V
        [0, 7, 9, 5],      // I - V - vi - IV
        [0, 10, 0, 7],     // i - bVII - i - V (2-tone)
      ],
      bridge: [
        [9, 5, 7, 0],      // vi - IV - V - I
        [2, 5, 7, 0],      // ii - IV - V - I
        [0, 5, 0, 10],     // i - iv - i - bVII (menor)
      ],
    },
    metal: {
      verse: [
        [0, 1, 0, 6],      // i - bII - i - tritono (heavy)
        [0, 3, 5, 0],      // i - bIII - iv - i
        [0, 0, 7, 6],      // i - i - v - tritono
      ],
      chorus: [
        [0, 5, 3, 7],      // i - iv - bIII - v
        [0, 7, 5, 0],      // i - v - iv - i
        [3, 5, 0, 7],      // bIII - iv - i - v
      ],
      bridge: [
        [6, 5, 0, 0],      // tritono - iv - i - i (breakdown)
        [0, 1, 6, 5],      // i - bII - tritono - iv
      ],
      solo: [
        [0, 5, 7, 5],      // i - iv - v - iv
        [0, 0, 0, 0],      // pedal en i
      ],
    },
    // FUNK ROCK - alternativo funky de los 90, funk rock californiano, crossover
    funkrock: {
      verse: [
        [0, 7, 5, 7],      // I - V - IV - V (funky)
        [0, 5, 9, 5],      // I - IV - vi - IV
        [0, 3, 5, 7],      // I - bIII - IV - V (crossover funk metal)
      ],
      chorus: [
        [0, 5, 7, 0],      // I - IV - V - I
        [5, 0, 7, 0],      // IV - I - V - I
        [0, 9, 5, 7],      // I - vi - IV - V
      ],
      bridge: [
        [9, 5, 0, 7],      // vi - IV - I - V
        [0, 3, 0, 5],      // I - bIII - I - IV (alternativo)
      ],
    },
    // GRUNGE - el de Seattle: cuatro acordes, psicodélico y arrastrado
    grunge: {
      verse: [
        [0, 3, 1, 3],      // i - bIII - bII - bIII (oscuro)
        [0, 5, 3, 5],      // I - IV - bIII - IV
        [0, 0, 5, 5],      // I - I - IV - IV (simple)
      ],
      chorus: [
        [0, 5, 7, 5],      // I - IV - V - IV (explosion)
        [0, 3, 5, 7],      // I - bIII - IV - V
        [5, 0, 3, 0],      // IV - I - bIII - I
      ],
      bridge: [
        [3, 5, 0, 0],      // bIII - IV - I - I (tenso)
        [0, 1, 0, 1],      // I - bII - I - bII (disonante)
      ],
    },
    // BLUES - eléctrico de Chicago, Texas shuffle, blues rock británico
    blues: {
      // FORMA 12-BAR COMPLETA (ciclo de 12, no bloques de 4): getCurrentChord indexa
      // por barInSection % length → con length 12 el verse/solo recorren la forma
      // entera (antes se elegía UN bloque de 4 al azar y se repetía → nunca sonaba
      // el ciclo I-IV-V real del blues).
      verse: [
        [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7],   // 12-bar clásico (turnaround a V)
        [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7],   // quick-change (IV en el bar 2)
        [0, 0, 0, 0, 5, 5, 0, 0, 8, 7, 0, 7],   // minor blues (el bVI-V del blues menor lento)
      ],
      chorus: [
        [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7],   // quick-change (más movimiento en sección alta)
        [0, 0, 0, 0, 5, 5, 0, 0, 7, 7, 0, 7],   // V sostenido en el 9-10 (tensión de chorus)
      ],
      bridge: [
        [0, 5, 7, 5],      // I - IV - V - IV (turnaround)
        [7, 5, 0, 7],      // V - IV - I - V
      ],
    },
    // SALSA - montuno I-IV-V con tumbao
    salsa: {
      verse: [[0, 7, 0, 7], [0, 5, 0, 5], [0, 5, 7, 0], [0, 7, 5, 7], [2, 7, 0, 0], [0, 0, 0, 0]],
      // [0,7,0,7]=montuno i-V (el vaivén de 2 acordes, EL gesto de la salsa); [0,5,0,5]=i-iv;
      // [2,7,0,0]=ii-V-i (las "salsa changes"); [0,0,0,0]=guajeo sobre un acorde.
      chorus: [[0, 7, 0, 7], [2, 7, 0, 0], [9, 5, 7, 0], [0, 5, 7, 0], [0, 0, 7, 7]],
      bridge: [[2, 7, 0, 0], [0, 5, 7, 0], [0, 7, 0, 7]],
    },
    // LATIN - montuno relajado + el vamp menor i-V de cumbia/bachata.
    latin: {
      verse: [[0, 7, 0, 7], [0, 5, 7, 10], [2, 5, 9, 0], [0, 5, 0, 7], [0, 4, 7, 0]],
      chorus: [[0, 7, 0, 7], [0, 5, 9, 0], [5, 9, 0, 0], [9, 5, 0, 7], [0, 4, 7, 10]],
      bridge: [[2, 5, 9, 0], [0, 7, 0, 7], [0, 4, 7, 0]],
    },
    // BOSSA NOVA - armonía jazz suave con ii-V
    bossanova: {
      verse: [
        [0, 2, 7, 0], [0, 5, 2, 7], [9, 2, 7, 0], [2, 7, 0, 0],
        conDominantes([0, 2, 1, 0], { 2: 'dom7', 1: 'dom7' }),   // Imaj7 - II7 - bII7 - Imaj7: el estándar de bossa (V/V y su sustituto de tritono bajando por cromatismo)
        conDominantes([0, 9, 2, 7], { 9: 'dom7' }),              // I - VI7 - ii - V
      ],
      chorus: [[0, 9, 2, 7], conDominantes([0, 9, 2, 7], { 9: 'dom7' }), [2, 7, 0, 0], [5, 7, 0, 9], [9, 2, 7, 0]],
      bridge: [[4, 9, 2, 7], conDominantes([4, 9, 2, 7], { 4: 'dom7', 9: 'dom7' }), [2, 7, 0, 0]],   // III7 - VI7 - ii - V
    },
    // SOUL - cambios ricos con vi y ii; el III7 (dominante de vi) es el giro gospel/Motown
    soul: {
      verse: [[0, 9, 5, 7], [0, 5, 9, 7], [4, 5, 7, 0], [0, 5, 10, 0], conDominantes([0, 4, 9, 7], { 4: 'dom7' })],   // I - III7 - vi - V
      chorus: [[0, 4, 5, 7], conDominantes([0, 4, 5, 7], { 4: 'dom7' }), [0, 9, 2, 7], conDominantes([0, 9, 2, 7], { 9: 'dom7' }), [5, 7, 0, 0], [0, 4, 7, 11]],
      bridge: [[5, 7, 0, 9], [2, 7, 0, 0], [7, 2, 5, 0]],
    },
    // GOSPEL - la armonía de iglesia: MAYOR, con el IV como segundo hogar (el "amén" es
    // IV-I) y dominantes secundarias que empujan. Donde el soul tira a vi y ii menores,
    // el gospel se queda en los grados luminosos y usa el III7 para tensar sin oscurecer.
    gospel: {
      verse: [[0, 5, 0, 7], [0, 0, 5, 7], conDominantes([0, 4, 5, 7], { 4: 'dom7' }), [0, 5, 7, 0]],
      chorus: [[0, 5, 7, 0], [5, 0, 7, 0], conDominantes([0, 9, 5, 7], { 9: 'dom7' }), [0, 7, 5, 0]],
      // El puente es la subida del shout: IV-V encadenados sin volver a casa hasta el final.
      bridge: [[5, 7, 5, 7], [5, 7, 0, 0], conDominantes([2, 7, 0, 5], { 2: 'dom7' })],
    },
    // COUNTRY - I-IV-V y nada más: su riqueza está en la melodía y el fraseo, no en los
    // acordes. Meter tensiones aquí sería quitarle lo que lo hace country.
    country: {
      verse: [[0, 0, 5, 7], [0, 5, 0, 7], [0, 0, 7, 7], [0, 7, 5, 0]],
      chorus: [[0, 5, 7, 0], [5, 0, 5, 7], [0, 7, 0, 5]],
      bridge: [[9, 5, 0, 7], [5, 7, 0, 0]],   // el vi como único color: el giro de la copla country
    },
    // RNB - lo contrario: acordes con tensiones, ii-V que resuelve tarde y el vi como
    // centro real. Aquí la armonía SÍ es el género.
    rnb: {
      verse: [[9, 5, 0, 7], [2, 7, 0, 9], conDominantes([9, 2, 5, 7], { 2: 'dom7' }), [9, 0, 5, 7]],
      chorus: [[0, 9, 2, 7], [5, 7, 9, 9], conDominantes([0, 9, 2, 7], { 9: 'dom7' }), [2, 7, 0, 0]],
      bridge: [[5, 7, 9, 2], [2, 7, 9, 0]],
    },
    funk: {
      verse: [[0, 0, 5, 0], [0, 10, 0, 5], [0, 0, 0, 0], [0, 5, 0, 10]],
      chorus: [[0, 5, 0, 0], [0, 10, 5, 0], [0, 0, 5, 0]],
      bridge: [[5, 0, 0, 0], [0, 10, 0, 0]],
    },
  };
  // El SOLO de jazz (16 compases, la sección más larga de su forma) no tenía tabla y caía
  // al pool aprendido: justo donde más importan los cambios —se toca SOBRE ellos— sonaba
  // la armonía genérica. Se sopla sobre la misma forma que el tema (2026-08-22).
  CHORD_PROGRESSIONS.jazz.solo = CHORD_PROGRESSIONS.jazz.verse;

  // FORMAS DE JAZZ COMPLETAS (2026-11-03, PLAN-DIEZ F4.1 y F4.7; lector forma-armonica: 0 de 5 secciones llegaban).
  // El tema y los solos giraban un bucle de cuatro acordes durante 32 o 64 compases: sin puente que contraste y sin
  // la última A que cierra, el músico de jazz no sabe dónde está — no hay forma que recorrer. Aquí la forma ES la
  // progresión, un acorde por compás desde la entrada de la sección (`segundaMitad` = el acorde de la segunda mitad:
  // el ii-V en un compás), y `formaCompleta` le dice a la banda que no la deforme con la gramática ni con mutaciones
  // de otro largo. Se sopla sobre la forma del tema: cada coro de solo es la cabeza entera otra vez.
  const formaDeCompases = (compases, calidades, segundaMitad) => Object.assign(compases.slice(), { calidades, segundaMitad, formaCompleta: true });
  // AABA de 32: la A gira I-VI7-ii-V y su segunda mitad pasa por el III7; la A que cierra baja por ii-V en un compás
  // al I; el puente se va al IV, pasa por el bVII7 (el iv menor del IV) y vuelve por III7-VI7-ii-V.
  const A_QUE_GIRA = [0, 9, 2, 7, 4, 9, 2, 7];
  const A_QUE_CIERRA = [0, 9, 2, 7, 4, 9, 2, 0];
  const PUENTE_AL_CUARTO = [5, 5, 10, 10, 4, 4, 2, 7];
  // Rhythm changes: dos acordes por compás en la A (I·VI7 | ii·V), el IV en el quinto; el puente es el ciclo de
  // dominantes de dos en dos compases. El II del puente queda menor: la calidad va por grado en toda la forma y la A
  // necesita su ii menor (el II7 del puente es la concesión).
  const A_DE_RHYTHM = [0, 2, 0, 2, 0, 5, 0, 2];
  const A_DE_RHYTHM_QUE_CIERRA = [0, 2, 0, 2, 0, 5, 2, 0];
  const PUENTE_DE_DOMINANTES = [4, 4, 9, 9, 2, 2, 7, 7];
  const segundasMitadesDeRhythm = (desde, cierra) => Object.assign({ [desde]: 9, [desde + 1]: 7, [desde + 2]: 9, [desde + 3]: 7 }, cierra ? { [desde + 6]: 7 } : { [desde + 6]: 9, [desde + 7]: 7 });
  const FORMAS_DE_JAZZ = {
    aaba: [
      formaDeCompases([...A_QUE_GIRA, ...A_QUE_CIERRA, ...PUENTE_AL_CUARTO, ...A_QUE_CIERRA], { 9: 'dom7', 4: 'dom7', 10: 'dom7' }, { 14: 7, 21: 9, 30: 7 }),
      formaDeCompases([...A_DE_RHYTHM, ...A_DE_RHYTHM_QUE_CIERRA, ...PUENTE_DE_DOMINANTES, ...A_DE_RHYTHM_QUE_CIERRA], { 9: 'dom7', 4: 'dom7', 7: 'dom7' },
        Object.assign(segundasMitadesDeRhythm(0, false), segundasMitadesDeRhythm(8, true), segundasMitadesDeRhythm(24, true))),
    ],
    // El blues de jazz: el de doce con el VI7 que tira al ii del noveno y el ii-V en vez del V-IV-I del final. El
    // #IV disminuido del sexto queda en IV: la banda solo sabe colgar dominantes como calidad forzada.
    blues: [
      formaDeCompases([0, 5, 0, 0, 5, 5, 0, 9, 2, 7, 0, 2], { 0: 'dom7', 5: 'dom7', 9: 'dom7' }, { 10: 9, 11: 7 }),
    ],
  };
  CHORD_PROGRESSIONS.jazz.verse = FORMAS_DE_JAZZ.aaba;
  CHORD_PROGRESSIONS.jazz.solo = CHORD_PROGRESSIONS.jazz.verse;
  // EL TAG: el final del estándar repite su vuelta (iii-VI7-ii-V) y la tercera vez cae por fin en el I.
  CHORD_PROGRESSIONS.jazz.outro = [formaDeCompases([4, 9, 2, 7, 4, 9, 2, 7, 4, 9, 2, 0], { 9: 'dom7', 4: 'dom7' }, { 10: 7 })];

  // ============================================
  // ESTRUCTURAS DE CANCIÓN POR GÉNERO
  // ============================================

  // Las tablas de material viven en src/autodj/band-composer-data.js (2026-09-21). Se
  // recuperan con los MISMOS nombres para que ningún uso de aquí abajo tenga que cambiar.
  const {
    SONG_STRUCTURES,
    ROLES_QUE_NO_SE_VAN,
    RIFF_TEMPLATES,
    DRUM_FILLS,
    DRUM_PATTERNS,
    ARRANGEMENT_TO_SONG_SECTION,
    MELODIC_PHRASE_TEMPLATES,
    GENRE_PHRASE_TYPE,
    BAND_DRUM_VARIANTS,
  } = window.BandComposerData;

  // ============================================
  // PATRONES DE RIFF POR GÉNERO - AUTÉNTICOS
  // Basados en canciones reales de cada género
  // { guitar: [...], bass: [...] } para coordinar instrumentos
  // ============================================


  // ============================================
  // PATRONES DE BATERÍA FILLS
  // ============================================


  // ============================================
  // PATRONES DE BATERÍA POR SECCIÓN
  // ============================================


  // ============================================
  // ESTADO DEL COMPOSITOR DE BANDA
  // ============================================

  const bandState = {
    // Sección actual
    currentSectionIndex: 0,
    currentSectionBar: 0,

    // Riffs memorizados por sección (para repetir)
    memorizedRiffs: {
      verse: null,
      chorus: null,
      bridge: null,
    },

    // Progresión de acordes actual
    currentProgression: null,
    currentChordIndex: 0,
    // Mutaciones armónicas por bar (C4): sustituye 1-2 acordes de la segunda mitad
    // de la sección por variantes funcionales, rompiendo la sensación de loop 4x.
    currentChordMutations: null,  // { [barInSection]: chordOffset }

    // Memoria de la canción actual
    songStartBar: 0,
    lastFillBar: -999,

    // Cache de patrones generados
    cachedDrumPattern: null,
    cachedBassLine: null,

    // Frase de bateria: subfrases de 2-4 bars con variaciones para evitar el
    // "loop de 1 bar". Cada entrada es un pattern con kick/snare/hihat +
    // velocities + hihatOpenness + rimshot. Se regenera al cambiar de seccion
    // o al completar la subfrase.
    drumPhrase: {
      genre: null,
      section: null,
      bars: null,
      phraseBars: 0,
      startBarAbs: -1,    // absolute elapsedBars cuando se genero la frase
    },
  };

  function getDrumPhraseBars(genre, sectionName, sectionBars = 4) {
    const genreLower = String(genre || "").toLowerCase();
    const section = String(sectionName || "").toLowerCase();
    const totalBars = Math.max(1, Number(sectionBars) || 1);

    if (["intro", "outro", "break", "breakdown", "bridge"].includes(section)) {
      return Math.min(2, totalBars);
    }
    if (["solo", "final"].includes(section)) {
      return Math.min(4, totalBars);
    }
    // PUNK FRASEA DE CUATRO (2026-11-21, juez de caras: punk:oi con el backbeat de su carta en el 44 % de compases). Con
    // frase de 2, el remate de caja en 10-12-14 caía en uno de cada dos compases: medio tema sonaba a redoble.
    // METAL TAMBIÉN (2026-11-21, cartas con el código del día): se quedaba en 2 «porque su cierre ya se salta el remate»,
    // pero el remate 10-12-14 caía en cada compás impar en thrash (caja de su carta en el 38 %: ..X...X...X.X.X. y
    // ....X.....X.X.X. la mitad del tema) y en doom (45 %). Cae al caso general de cuatro.
    if (["reggae", "ska", "blues", "jazz"].includes(genreLower)) {
      return Math.min(4, totalBars);
    }
    if (section === "chorus") {
      return Math.min(4, totalBars);
    }
    // LA FRASE DE BATERÍA VA DONDE VA LA MÚSICA (2026-09-14). El caso por defecto
    // —verso de rock, soul, country, pop— devolvía TRES compases, y la música popular
    // frasea de cuatro en cuatro: el remate de la frase caía cada vez en un sitio
    // distinto del compás de la canción y nunca coincidía con el final de frase real.
    // Además, como el fill se dispara al cerrar la frase de batería, una frase de 3
    // significaba un redoble cada 3 compases (medido: rock 1 cada 4,1 · soul 1 cada 3,5
    // · metal 1 cada 2,3 — un baterista hace uno cada 8).
    return Math.min(4, totalBars);
  }

  /**
   * Genera una subfrase de 2-4 bars a partir de un pattern base:
   *   - primer bar: base limpio
   *   - bars intermedios: variantes suaves
   *   - ultimo bar: variante de cierre, no fill destructivo
   * Los fills reales se disparan aparte al final de subfrase/seccion.
   */
  function buildDrumPhrase(genre, basePattern, sectionName, phraseBars = 4) {
    if (!basePattern || !Array.isArray(basePattern.kick)) return null;
    const barsCount = Math.max(1, Math.min(4, Number(phraseBars) || 4));
    // La sección MODULA la frase (2026-08-17: `sectionName` se aceptaba y se
    // ignoraba — la batería tocaba el verso con la misma intensidad que el
    // estribillo). En secciones tranquilas no se añaden ghosts en el bar 2 y el
    // cierre es contenido (sin rampa de caja ni toms): el contraste con el
    // estribillo lo da lo que la batería NO hace en el verso.
    const seccionTranquila = ["intro", "verse", "verso", "breakdown", "dub", "outro"]
      .includes(String(sectionName || "").toLowerCase());

    function clonePattern(p) {
      const out = { ...p };
      if (Array.isArray(p.kick)) out.kick = p.kick.slice();
      if (Array.isArray(p.snare)) out.snare = p.snare.slice();
      if (Array.isArray(p.hihat)) out.hihat = p.hihat.slice();
      if (Array.isArray(p.kickVelocity)) out.kickVelocity = p.kickVelocity.slice();
      if (Array.isArray(p.snareVelocity)) out.snareVelocity = p.snareVelocity.slice();
      if (Array.isArray(p.hihatVelocity)) out.hihatVelocity = p.hihatVelocity.slice();
      if (Array.isArray(p.hihatOpenness)) out.hihatOpenness = p.hihatOpenness.slice();
      if (Array.isArray(p.rimshot)) out.rimshot = p.rimshot.slice();
      return out;
    }

    // Bar 2 variante: agrega 1-2 ghost notes extra en snare (beats 2-e y 4-e)
    // + a veces kick sincopa pequeno. Genero-aware: band-pesados (metal/punk)
    // refuerzan, reggae/ska/blues mantienen espacio.
    function applyBar2Variation(p) {
      const out = clonePattern(p);
      if (!Array.isArray(out.snare) || !Array.isArray(out.snareVelocity)) return out;
      const genreLower = String(genre || "").toLowerCase();
      const spacious = ["reggae", "ska", "blues", "jazz"].includes(genreLower);
      // REVERTIDO TAMBIÉN AQUÍ (2026-08-17): el `!seccionTranquila` se quitó del cierre
      // de frase tras el "el reggae parece medio dormido", pero se quedó EN ESTE otro
      // sitio — misma causa (densidad) y mismo alcance (~60% de los compases). Los ghost
      // notes de los pasos 3 y 11 son detalle de mano derecha, no lenguaje de estribillo:
      // quitarlos en verso/intro/dub/outro aplana la batería de todos los géneros que no
      // son "spacious". Media reversión es peor que ninguna, porque parece arreglado.
      if (!spacious) {
        // Ghost note en step 3 (e-de-1) y step 11 (e-de-3) si no hay ya snare.
        if (!out.snare[3]) {
          out.snare[3] = true;
          out.snareVelocity[3] = 0.28;
        }
        if (!out.snare[11]) {
          out.snare[11] = true;
          out.snareVelocity[11] = 0.28;
        }
        // Hi-hat ABIERTO en el "and" del 4 (step 14): variación audible que hace
        // "respirar" el groove sin romperlo (clásico recurso de batería real).
        if (Array.isArray(out.hihat) && out.hihat[14]) {
          if (!Array.isArray(out.hihatOpenness)) out.hihatOpenness = new Array(16).fill(0);
          out.hihatOpenness[14] = 1;
        }
      }
      return out;
    }

    function applyClosingVariation(base) {
      const out = clonePattern(base);
      const genreLower = String(genre || "").toLowerCase();
      if (!Array.isArray(out.snare)) return out;
      // METAL SIN SOLO CADA CUATRO (2026-11-12, el usuario: «hay veces que hay como solos de batería en los break, groove»).
      // Este cierre caía en el último compás de CADA frase de cuatro con caja de remate y bajada de toms; en metal el
      // redoble lo pone el baterista al cerrar la de ocho (baterista-de-la-banda.js) y la banda en los cierres de sección:
      // aquí metal se queda con el ride. Y si la caja ya es densa (el blast: ocho golpes), el remate le rompía el dibujo.
      if (genreLower === "metal" && out.snare.filter(Boolean).length >= 6) return out;
      // CIERRE DE FRASE: el remate SIEMPRE existe, en las secciones tranquilas solo
      // más flojo (2026-08-17, corrección del mismo día). La primera versión lo
      // SUPRIMÍA en intro/verse/dub/outro y el usuario lo oyó al momento: "el reggae
      // parece medio dormido, como que va muy lento". Y con razón — en la estructura de
      // reggae esas secciones son 36 de 60 compases, el 60% de la canción, así que
      // desaparecía el empuje que mete en la frase siguiente en más de la mitad del
      // tema. La lección ya estaba escrita en el repo: cuando algo "suena lento" el
      // culpable es la DENSIDAD, no el BPM.
      //   El contraste verso/estribillo se mantiene por otra vía: la rampa entra a la
      // mitad de fuerza y los toms/crash/ride —que sí son lenguaje de estribillo— se
      // reservan para las secciones fuertes.
      const fuerzaRemate = seccionTranquila ? 0.5 : 1;
      if (!Array.isArray(out.snareVelocity)) out.snareVelocity = new Array(16).fill(0);
      for (let i = 10; i < 16; i++) {
        if (!out.snare[i] && i % 2 === 0) {
          out.snare[i] = true;
          out.snareVelocity[i] = (0.42 + ((i - 10) / 6) * 0.18) * fuerzaRemate;
        }
      }
      if (Array.isArray(out.hihatVelocity)) {
        for (let i = 8; i < 16; i++) {
          if (out.hihat[i]) {
            out.hihatVelocity[i] = Math.min(1, (Number(out.hihatVelocity[i]) || 0.65) + 0.08 * fuerzaRemate);
          }
        }
      }
      if (seccionTranquila) return out;   // toms/crash/ride: solo en secciones fuertes
      // EL CRASH NO VA AQUÍ (2026-08-22, manos de baterista): estaba en el paso 0 del compás
      // del FILL, y un baterista crashea en el 1 del compás SIGUIENTE — el fill prepara, el
      // crash resuelve. Ahora lo pone composeBar en el downbeat tras el fill y en la entrada
      // de cada sección (crashDeEntrada). Aquí solo toms y ride.
      if (["rock", "hardrock", "grunge"].includes(genreLower)) {
        out.tom = [null, null, null, null, null, null, null, null, null, null, null, null, "high", "mid", "low", "low"];
      } else if (["punk", "hardcore"].includes(genreLower)) {
        out.ride = [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false];
        out.tom = [null, null, null, null, null, null, null, null, "low", null, "mid", null, "low", "mid", "high", "high"];
      } else if (genreLower === "metal") {
        out.ride = [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false];
      } else if (["blues", "jazz"].includes(genreLower)) {
        out.ride = [true, false, false, true, false, false, true, false, false, true, false, false, true, false, false, true];
      } else if (["funkrock", "funk"].includes(genreLower)) {
        out.tom = [null, null, null, null, null, null, null, null, null, null, null, null, null, null, "mid", "low"];
      }
      return out;
    }

    const bars = [];
    for (let i = 0; i < barsCount; i++) {
      if (i === 0) {
        bars.push(clonePattern(basePattern));
      } else if (i === barsCount - 1) {
        bars.push(applyClosingVariation(basePattern));
      } else {
        bars.push(applyBar2Variation(basePattern));
      }
    }
    return bars;
  }

  /**
   * Devuelve el pattern del bar actual dentro de la subfrase, regenerando la
   * frase cuando cambia seccion, genero o se completa el ciclo.
   */
  function getPhraseBarPattern(genre, basePattern, sectionName, elapsedBars, sectionBars = 4) {
    const phrase = bandState.drumPhrase;
    const cycleLen = getDrumPhraseBars(genre, sectionName, sectionBars);
    const needsRebuild =
      !phrase.bars
      || phrase.genre !== genre
      || phrase.section !== sectionName
      || phrase.phraseBars !== cycleLen
      || (elapsedBars - phrase.startBarAbs) >= cycleLen
      || phrase.startBarAbs < 0 || elapsedBars < phrase.startBarAbs;   // parar y volver a empezar: el reloj vuelve a 0
    if (needsRebuild) {
      const newBars = buildDrumPhrase(genre, basePattern, sectionName, cycleLen);
      if (!newBars) return basePattern;
      phrase.genre = genre;
      phrase.section = sectionName;
      phrase.bars = newBars;
      phrase.phraseBars = cycleLen;
      phrase.startBarAbs = elapsedBars;
    }
    const idx = Math.max(0, (elapsedBars - phrase.startBarAbs)) % cycleLen;
    return phrase.bars[idx] || basePattern;
  }

  function isPhraseEndingBar(elapsedBars) {
    const phrase = bandState.drumPhrase;
    if (!phrase || !phrase.bars || phrase.startBarAbs < 0) return false;
    const phraseBars = Math.max(1, Number(phrase.phraseBars) || 1);
    const barInPhrase = Math.max(0, elapsedBars - phrase.startBarAbs) % phraseBars;
    return barInPhrase === phraseBars - 1;
  }

  // ============================================
  // FUNCIONES PRINCIPALES
  // ============================================

  /**
   * Verifica si el género actual es de banda
   */
  function isBandGenre(genre) {
    return BAND_GENRES.has(String(genre || "").toLowerCase());
  }

  /**
   * Obtiene la estructura de canción para el género.
   *
   * SUB-ESTILO (receta de canción): la receta re-pesa la estructura del género
   * de forma PROCEDURAL (sin duplicar tablas) — recetas tranquilas (balada/
   * suave, energy<1) alargan versos/bridge y contienen el clímax; recetas
   * empujadas (driving/fiesta, energy>1) alargan y empujan chorus/solo y
   * acortan versos. Determinista por (género, receta) y CACHEADA → cada compás
   * ve la misma estructura durante toda la canción (getCurrentSection es
   * estable); cambia solo en el reroll (límite de canción), que es donde debe.
   */
  let cachedRecipeStructure = { key: null, structure: null };
  // ENTRADAS PROGRESIVAS SELLADAS (2026-08-06). Si un def declara un rol que la
  // PRIMERA aparición de su misma sección no tiene ("strings entra en el 2º verso",
  // el arco Motown de soul), esa entrada es una decisión curada — se sella en
  // __entradaProgresiva para que VERSE_LIFT (que saca la capa lush de los versos
  // para dar contraste con el chorus) NO la aplaste: el lift existe para tablas
  // donde todos los versos son idénticos, no para deshacer arcos escritos a mano.
  // Se sella además el NÚMERO DE APARICIÓN de cada sección (1 = la primera de su nombre en la
  // canción), que es el dato que le faltaba a VERSE_THIN para no adelgazar TODOS los versos
  // por igual — ver isThinnedVerse en section-orchestration. Va aquí porque este es el único
  // sitio que recorre la estructura entera y ya distingue primera de posteriores.
  function sellarEntradasProgresivas(structure) {
    const primeraPorSeccion = {};
    const vistasPorSeccion = {};
    for (const def of structure) {
      const claveDeConteo = String(def.section || '');
      vistasPorSeccion[claveDeConteo] = (vistasPorSeccion[claveDeConteo] || 0) + 1;
      def.__aparicionDeLaSeccion = vistasPorSeccion[claveDeConteo];
    }
    for (const def of structure) {
      const clave = String(def.section || '');
      if (!primeraPorSeccion[clave]) { primeraPorSeccion[clave] = def; continue; }
      const base = new Set((primeraPorSeccion[clave].instruments || []).map((r) => String(r).toLowerCase()));
      const progresivas = (def.instruments || [])
        .map((r) => String(r).toLowerCase())
        .filter((r) => !base.has(r));
      if (progresivas.length) def.__entradaProgresiva = progresivas;
    }
    return structure;
  }
  function getSongStructure(genre) {
    const rolesFijos = window.ROLES_QUE_NO_SE_VAN === false ? [] : (ROLES_QUE_NO_SE_VAN[genre] || []);
    const baseStructure = sellarEntradasProgresivas((SONG_STRUCTURES[genre] || SONG_STRUCTURES.rock).map((d) => ({
      ...d, instruments: [...(d.instruments || []), ...rolesFijos.filter((rol) => !(d.instruments || []).includes(rol))],
    })));
    const recipe = (typeof window.getActiveSongRecipe === "function") ? window.getActiveSongRecipe() : null;
    if (!recipe || !Number.isFinite(recipe.energy) || Math.abs(recipe.energy - 1) <= 0.05) {
      return baseStructure;
    }
    const cacheKey = `${genre}:${recipe.name}`;
    if (cachedRecipeStructure.key === cacheKey) return cachedRecipeStructure.structure;
    const isCalmRecipe = recipe.energy < 1;
    const structure = baseStructure.map((sectionDef) => {
      const adjusted = { ...sectionDef };
      if (isCalmRecipe) {
        if (sectionDef.section === "verse" || sectionDef.section === "bridge" || sectionDef.section === "dub") {
          adjusted.bars = Math.min(16, sectionDef.bars + 4);
        }
        if (sectionDef.section === "chorus" || sectionDef.section === "solo") {
          adjusted.energy = Math.max(0.3, sectionDef.energy - 0.08);
        }
      } else {
        if (sectionDef.section === "chorus" || sectionDef.section === "solo") {
          adjusted.bars = Math.min(16, sectionDef.bars + 4);
          adjusted.energy = Math.min(1, sectionDef.energy + 0.05);
        }
        if (sectionDef.section === "verse") {
          adjusted.bars = Math.max(4, sectionDef.bars - 2);
        }
      }
      return adjusted;
    });
    cachedRecipeStructure = { key: cacheKey, structure };
    return structure;
  }


  function mapArrangementSectionName(arrangementName) {
    const key = String(arrangementName || "").trim().toLowerCase();
    return ARRANGEMENT_TO_SONG_SECTION[key] || "verse";
  }

  // Deriva la sección activa del MISMO plan de arrangement que gobierna la
  // batería/lift/label, para el bar de posición dado (songPositionBar). Devuelve
  // un sectionInfo con la forma de SONG_STRUCTURES (hereda instruments/energy del
  // género) pero con la línea de tiempo (section/barInSection/bars) del
  // arrangement → drums, lead, acordes y volúmenes comparten UN solo reloj.
  // Devuelve null si no hay arrangement activo o el plan no es válido (→ fallback
  // al reloj propio de SONG_STRUCTURES, comportamiento previo exacto).
  function deriveSectionFromArrangement(structure, songPositionBar) {
    const st = window.state || {};
    if (!st.arrangementEnabled) return null;
    if (typeof window.getArrangementPlanForStep !== "function") return null;
    let plan;
    try {
      plan = window.getArrangementPlanForStep();
    } catch (err) {
      return null;
    }
    if (!plan || !Array.isArray(plan.sections) || !plan.sections.length
        || !Array.isArray(plan.offsets) || !(plan.totalBars > 0)) {
      return null;
    }
    // Misma aritmética que getArrangementContextForStep (get-context-for-step.js),
    // pero parametrizada por el bar pasado (puede ser clip.startBar, no el playhead).
    const positionBar = Math.max(0, Math.round(Number(songPositionBar) || 0));
    // TERCER RELOJ (2026-09-07, sonda de hardrock): esto indexaba el plan con
    // `compásAbsoluto % plan.totalBars`, el ciclo por sesión que get-context-for-step dejó
    // de usar el 08-22 (reloj unificado por fase macro y casado por NOMBRE). Resultado: la
    // sección de BANDA decía "verse" en pleno peak (solista a cero por verso fino) y
    // "bridge" cuando ya había empezado la canción siguiente. La banda resuelve ahora la
    // sección con el MISMO contexto que gobierna ganancias y clips, para ese compás.
    let arrIndex = 0;
    let barInSection = 0;
    let resueltoPorContexto = false;
    if (typeof window.getArrangementContextForStep === "function") {
      try {
        const contexto = window.getArrangementContextForStep(positionBar * (Number(window.STEPS) || 16));
        if (contexto && contexto.plan && Number.isFinite(Number(contexto.sectionIndex))) {
          arrIndex = Math.max(0, Math.min(plan.sections.length - 1, Number(contexto.sectionIndex)));
          barInSection = Math.max(0, Number(contexto.barInSection) || 0);
          resueltoPorContexto = true;
        }
      } catch (err) { window.RedDeFallos?.avisar(err, 'deriveSectionFromArrangement: contexto por paso'); }
    }
    if (!resueltoPorContexto) {
      const currentBar = positionBar % plan.totalBars;
      for (let i = plan.sections.length - 1; i >= 0; i -= 1) {
        if (currentBar >= plan.offsets[i]) {
          arrIndex = i;
          break;
        }
      }
      barInSection = Math.max(0, currentBar - (plan.offsets[arrIndex] || 0));
    }
    const arrSection = plan.sections[arrIndex] || plan.sections[0];
    if (!arrSection) return null;
    const barsInSection = Math.max(1, Number(arrSection.bars) || 1);

    const canonicalName = mapArrangementSectionName(arrSection.name);
    // LA ENÉSIMA APARICIÓN, NO LA PRIMERA (2026-08-06). El find() cogía SIEMPRE el
    // primer def con ese nombre → todos los versos heredaban los instrumentos del
    // PRIMER verso y las entradas progresivas declaradas ("strings entra en el 2º
    // verso" del arco Motown de soul) eran código muerto por construcción — medido
    // en la película: ningún verso con cuerda pese a declararla. Ahora se cuenta
    // qué aparición de la sección es en el plan (1º verso, 2º verso…) y se toma el
    // def correspondiente; si el plan tiene más apariciones que la estructura, se
    // queda el último (el más rico — el arco ya subió).
    const ordinal = plan.sections.slice(0, arrIndex + 1)
      .filter((s2) => mapArrangementSectionName(s2 && s2.name) === canonicalName).length;
    const apariciones = plan.sections.filter((s2) => mapArrangementSectionName(s2 && s2.name) === canonicalName).length;
    const defsDeSeccion = structure.filter((s) => s.section === canonicalName);
    // UN NOMBRE SIN PLANTILLA NO VACÍA LA BANDA (2026-09-07, informes del usuario en reggae:
    // "sección bridge" en el pico con solo bajo y batería; rockers con el build entero a
    // "[bass 1.0]"). El plan de arreglo trae nombres (bridge, tuneB, solo…) que la estructura
    // del género no siempre define; el fallback era structure[0] — la INTRO, drums+bass — y
    // el hueco caía donde cayera esa sección: "vacío, sin ganas". Sin plantilla propia, la
    // sección hereda la más llena de la estructura (la que más instrumentos nombra), que es
    // lo que un arreglista haría con un puente: cuerpo, no silencio.
    const masLlena = structure.slice().sort((a, b) => ((b.instruments || []).length - (a.instruments || []).length))[0];
    // EL TEMA QUE VUELVE TOCA CON TODA LA BANDA (2026-10-18, PLAN-DIEZ F6: bossanova.brass y .strings mudos en
    // los 12-18 compases del clímax). La forma por secciones da la fase `final` al último verso tras el puente
    // cuando no hay estribillo detrás (el head out de la bossa: el tema vuelve y cierra), pero aquí ese verso
    // heredaba la plantilla de VERSO — sin metales ni cuerdas, justo en el clímax de la canción, que es lo que
    // la estructura quiso evitar al añadir su «chorus final tras el puente». El tema que vuelve se orquesta
    // como el estribillo final (sigue siendo «verse»: el tema, no el coro). Knob: window.TEMA_QUE_VUELVE_ORQUESTADO = false.
    const inicioDeLaSeccion = Number((plan.offsets || [])[arrIndex]) || 0;
    const faseDeLaSeccion = (plan.__fases || []).find((faseDelPlan) => Array.isArray(faseDelPlan.__bars)
      && inicioDeLaSeccion >= faseDelPlan.__bars[0] && inicioDeLaSeccion < faseDelPlan.__bars[1]);
    const estribilloFinal = structure.filter((s) => s.section === "chorus").pop();
    const temaQueVuelve = window.TEMA_QUE_VUELVE_ORQUESTADO !== false && canonicalName === "verse"
      && faseDeLaSeccion && faseDeLaSeccion.key === "final" && estribilloFinal;
    // LA VUELTA AL TEMA ES LA ÚLTIMA APARICIÓN DEL PLAN, NO LA ENÉSIMA (2026-12-28, lector `silencio-pegado`: jazz.brass
    // mudo 19-27 compases en el último verso, 6 de 6 canciones). Contar apariciones acierta mientras el plan tenga tantas
    // como la estructura; con menos (jazz: tema · solo · tema contra los cuatro versos de AABA + vuelta) la última del
    // plan caía en una plantilla intermedia y la que la estructura escribió para cerrar no se alcanzaba. La plantilla que
    // se declara `vueltaAlTema` es la de la última aparición cuando el plan no llega hasta ella contando.
    const plantillaDeLaVuelta = (ordinal > 1 && ordinal === apariciones && ordinal < defsDeSeccion.length)
      ? defsDeSeccion.filter((plantilla) => plantilla.vueltaAlTema === true).pop() : null;
    const template = (temaQueVuelve ? { ...estribilloFinal, section: "verse", __temaQueVuelve: true } : null)
      || plantillaDeLaVuelta
      || defsDeSeccion[Math.min(Math.max(1, ordinal) - 1, defsDeSeccion.length - 1)]
      || (masLlena)
      || structure[0]
      || { section: canonicalName, bars: barsInSection, energy: 0.6, instruments: ["drums", "bass"] };
    if (!defsDeSeccion.length && masLlena && window.__seccionesSinPlantilla) window.__seccionesSinPlantilla.add(canonicalName);

    const nextArr = plan.sections[(arrIndex + 1) % plan.sections.length];
    const nextCanonical = nextArr ? mapArrangementSectionName(nextArr.name) : canonicalName;
    const nextTemplate = structure.find((s) => s.section === nextCanonical) || structure[0] || template;

    return {
      ...template,
      section: canonicalName,
      bars: barsInSection,
      index: arrIndex,
      ordinal,       // enésima aparición de esta sección en el plan (1ª llegada, 2ª…)
      apariciones,   // cuántas veces sale en el plan: ordinal === apariciones es la última vuelta
      barInSection,
      isLastBarOfSection: barInSection >= barsInSection - 1,
      isFirstBarOfSection: barInSection === 0,
      totalSections: plan.sections.length,
      nextSection: { ...nextTemplate, section: nextCanonical },
    };
  }

  /**
   * Calcula la sección actual basado en barras transcurridas.
   *
   * RELOJ UNIFICADO (Fase 3): la sección del lead/acordes/riffs se deriva del MISMO plan de
   * arrangement que gobierna la batería y el lift, evitando la deriva entre los
   * dos relojes (96 vs 56 compases) que desincronizaba "estribillo de batería"
   * vs "estribillo del lead". Si no hay arrangement activo,
   * o el plan no es válido → cae al reloj propio de SONG_STRUCTURES (idéntico al
   * comportamiento previo). Géneros sin plan de arrangement caen también aquí.
   */
  function getCurrentSection(genre, elapsedBars) {
    const structure = getSongStructure(genre);

    const unified = deriveSectionFromArrangement(structure, elapsedBars);
      if (unified) return unified;

    let barCount = 0;

    // Calcular posición en el ciclo de la canción
    const totalBars = structure.reduce((sum, s) => sum + s.bars, 0);
    const positionInSong = elapsedBars % totalBars;

    for (let i = 0; i < structure.length; i++) {
      barCount += structure[i].bars;
      if (positionInSong < barCount) {
        const sectionStartBar = barCount - structure[i].bars;
        const barInSection = positionInSong - sectionStartBar;
        const isLastBarOfSection = barInSection === structure[i].bars - 1;
        const isFirstBarOfSection = barInSection === 0;

        return {
          ...structure[i],
          index: i,
          // Enésima aparición de esta sección en la estructura (mismo contrato que
          // el reloj unificado): la transgresión apunta a "la 2ª llegada del chorus".
          ordinal: structure.slice(0, i + 1)
            .filter((s) => s.section === structure[i].section).length,
          apariciones: structure.filter((s) => s.section === structure[i].section).length,
          barInSection,
          isLastBarOfSection,
          isFirstBarOfSection,
          totalSections: structure.length,
          nextSection: structure[(i + 1) % structure.length],
        };
      }
    }

    return { ...structure[0], index: 0, barInSection: 0 };
  }

  /**
   * Obtiene la progresión de acordes para la sección actual
   * Al entrar a sección nueva también precalcula mutaciones armónicas
   * (C4) para los bars 4+, tomando acordes funcionales de progresiones
   * alternativas del mismo género/sección.
   */
  // Motor ENTRENADO: convierte el pool de progresiones de chord-ngram (cifrado
  // romano en AUTO_COMPOSER_HARMONY_PROFILES) a progresiones en semitonos sobre la
  // tónica (formato de CHORD_PROGRESSIONS), usando el mapa ROMAN_SEMITONES del
  // MelodyNgramSampler. null si no hay pool/mapa o el flag está off.
  function getLearnedBandProgressions(genre) {
    // MODO SUEÑO (duelo): progresión de LAMENTO descendente i-bVII-bVI-V (offsets
    // 0,10,8,7), el tetracordo frigio del luto. Mueve las raíces hacia ABAJO → el pad
    // (chordRootForClip) y el bajo etéreo (chordRootPerBar) DESCIENDEN juntos, en vez
    // del I-IV-V mayor/ascendente de ingravidez. Ver src/audio/ingravidez-sleep-mode.js.
    if (genre === 'ingravidez' && typeof window.isIngravidezSleepMode === 'function'
        && window.isIngravidezSleepMode()) {
      return [[0, 10, 8, 7]];
    }
    if (window.USE_LEARNED_PROGRESSIONS === false) return null;
    const strs = ((window.AUTO_COMPOSER_HARMONY_PROFILES || {})[genre] || {}).progressions;
    const SEMI = window.MelodyNgramSampler && window.MelodyNgramSampler.ROMAN_SEMITONES;
    if (!Array.isArray(strs) || !strs.length || !SEMI) return null;
    const out = [];
    for (const str of strs) {
      const semis = String(str).split('-')
        .map((t) => SEMI[t.trim()])
        .filter((v) => Number.isFinite(v));
      if (semis.length >= 2) out.push(semis);
    }
    return out.length ? out : null;
  }

  // PROGRESIÓN POR SECCIÓN, FIJA POR CANCIÓN Y CONSULTABLE POR COMPÁS (2026-09-11, fichas de banda: soul con
  // 39 de 42 choques bajo×guitarra "con el bajo fuera del acorde"). Volcado compás a compás: bajo y guitarra
  // escribían LAS MISMAS raíces (la, re, sol, mi), pero getArrangementDiatonicChord devolvía otras (fa#, si, mi)
  // para esos compases. Causa: la progresión de cada sección se sorteaba con Math.random al ENTRAR en ella y se
  // guardaba una sola, la vigente; getBandChordOffsetForBar respondía con esa para CUALQUIER compás. Lo escrito en
  // el verso, preguntado ya en el estribillo, salía con la progresión del estribillo — y los que preguntan al
  // sonar (bajo por pasos, anclaje del bajo, instrumento, panel) tocaban sobre otra armonía. reggae/ska ya lo
  // sufrieron y se arreglaron fijando UNA progresión por canción; aquí se conserva el contraste entre secciones:
  // cada sección elige la suya con semilla (género, canción, sección) y cualquier compás consulta la de SU sección.
  // Knob: window.PROGRESION_POR_SECCION_DETERMINISTA = false vuelve al sorteo por entrada.
  const TOPE_PROGRESIONES_GUARDADAS = 64;
  // EL JAZZ MODAL ES MODAL (2026-10-17, PLAN-DIEZ F3: jazz modal 32 % de roces sin resolver). La cara «modal» declaraba
  // `progression: 'modal'`, pero la banda de jazz no lee la progresión de la cara: tocaba la tabla común (I-VI7-ii-V,
  // las vueltas del bebop) con el saxo en escala de blues — la guitarra y el piano en dominantes y la voz con la 3.ª
  // menor encima. Los vamps modales del jazz son otra cosa: un vamp largo de i m7 en dórico donde la melodía puede usar
  // todo el modo, y un contraste en el puente. La cara declara `vamp` (escala y grado del puente): verso, estribillo
  // y solo sobre el i, el puente sobre el IV7 dórico (diatónico: el medio tono del vamp modal pediría modular la banda
  // entera), sin mutaciones ni cadencias formales. Knob: window.JAZZ_MODAL_DE_VERDAD = false.
  function vampModal(genre) {
    if (window.JAZZ_MODAL_DE_VERDAD === false || String(genre || '').toLowerCase() !== 'jazz') return null;
    const receta = (typeof state !== "undefined" && state && state.autoComposerSongRecipe) || null;
    return receta && receta.vamp && String(receta.genre || 'jazz').toLowerCase() === 'jazz' ? receta.vamp : null;
  }
  // LA CARA DE BANDA TRAE SUS CAMBIOS (2026-10-29, hardrock con caras propias). La `progression` de una cara de
  // banda es decorativa (check:caras): aquí manda CHORD_PROGRESSIONS del género, así que el riff de hard rock de estadio en
  // mixolidio y el galope en menor habrían tocado los mismos I-V-vi-IV. Una cara puede declarar
  // `progresionesDeBanda` ({ verse, chorus, bridge }: semitonos desde la tónica, el formato de la tabla) y
  // entonces ese es el repertorio de la canción; la sección que no declara cae a la tabla del género.
  function recetaDeLaBanda(genre) {
    const receta = (typeof state !== "undefined" && state && state.autoComposerSongRecipe) || null;
    return receta && String(receta.genre || '').toLowerCase() === String(genre || '').toLowerCase() ? receta : null;
  }

  // EL ACORDE DE FUERA QUE LA CARA DECLARA (2026-12-24): `calidadesDeFuera` en la receta. Su raíz no se cuadra a la escala
  // (raizDentroDeLaEscala lo bajaba un semitono: el bVII de powerpop sonaba vi) y su tercera es la declarada, no la diatónica.
  function calidadDeFuera(rootMidi) {
    const calidades = recetaDeLaBanda(state?.autoComposerGenre)?.calidadesDeFuera;
    if (!calidades || !Number.isFinite(Number(rootMidi))) return null;
    const tonica = (Number(state.autoComposerPhraseRoot) || 0) + (Number(state.autoComposerKeyShift) || 0);
    return calidades[(((Math.round(Number(rootMidi)) - Math.round(tonica)) % 12) + 12) % 12] || null;
  }

  // Los cambios de una cara SIN banda con acordes de fuera (cinematic: batalla y asombro): semitonos por compás, para toda la canción.
  // Los grados del plan de frases son diatónicos y no saben decir bVI ni bVII en mayor.
  function cambiosDeFuera() {
    const cambios = recetaDeLaBanda(state?.autoComposerGenre)?.cambiosDeFuera;
    return Array.isArray(cambios) && cambios.length ? cambios : null;
  }

  function progresionesDeLaCara(genre) {
    const receta = (typeof state !== "undefined" && state && state.autoComposerSongRecipe) || null;
    if (!receta || String(receta.genre || '').toLowerCase() !== String(genre || '').toLowerCase()) return null;
    // …o su FORMA (2026-11-03): `formaArmonica: 'blues'` en una cara de jazz = tema y solos sobre el blues de jazz.
    const forma = String(genre).toLowerCase() === 'jazz' && FORMAS_DE_JAZZ[receta.formaArmonica];
    if (!receta.progresionesDeBanda && !forma) return null;
    return Object.assign({}, CHORD_PROGRESSIONS[genre] || CHORD_PROGRESSIONS.rock, forma ? { verse: forma, solo: forma } : {}, receta.progresionesDeBanda || {});
  }
  function progresionDeSeccion(generoDeLaBanda, sectionName) {
    // REPARTO DE PAPELES (2026-10-05, mezcla de géneros): la progresión es del ALMA cuando llega al
    // nivel 'escala' y el alma tiene tabla de banda (rock + jazz: la banda de rock toca cambios de
    // jazz). Si el alma no tiene tabla (techno), la banda sigue con la suya.
    const generoDelAlma = window.RepartoDePapeles && window.RepartoDePapeles.generoDe('progresion');
    const genre = (generoDelAlma && generoDelAlma !== generoDeLaBanda && CHORD_PROGRESSIONS[generoDelAlma])
      ? generoDelAlma : generoDeLaBanda;
    const contadorCancion = Number((typeof state !== "undefined" && state && state.autoComposerSongCounter) || 0);
    const clave = genre + ":" + contadorCancion + ":" + sectionName;
    if (!bandState.progresionesPorSeccion || Object.keys(bandState.progresionesPorSeccion).length > TOPE_PROGRESIONES_GUARDADAS) {
      bandState.progresionesPorSeccion = {};
    }
    const guardada = bandState.progresionesPorSeccion[clave];
    if (guardada) return guardada;
    const vamp = vampModal(genre);
    if (vamp) {
      const grado = /bridge|puente/i.test(String(sectionName || '')) ? (Number(vamp.puente) || 0) : 0;
      const entradaVamp = { progresion: [grado, grado, grado, grado], mutaciones: {} };
      bandState.progresionesPorSeccion[clave] = entradaVamp;
      return entradaVamp;
    }
    const progressions = progresionesDeLaCara(genre) || CHORD_PROGRESSIONS[genre] || CHORD_PROGRESSIONS.rock;
    const learnedProgressions = genre === "blues" ? null : getLearnedBandProgressions(genre);
    const tablaSeccion = progressions[sectionName];
    // SE SOPLA SOBRE LA FORMA DEL TEMA (2026-11-03): si el solo toca la tabla del verso, toca LA MISMA progresión que
    // sorteó el tema, no otra de su tabla — un coro de solo es la cabeza entera otra vez.
    if (sectionName !== 'verse' && tablaSeccion && tablaSeccion === progressions.verse && tablaSeccion.some((prog) => prog && prog.formaCompleta)) {
      const delTema = progresionDeSeccion(generoDeLaBanda, 'verse');
      bandState.progresionesPorSeccion[clave] = delTema;
      return delTema;
    }
    const sectionProgressions = (Array.isArray(tablaSeccion) && tablaSeccion.length)
      ? tablaSeccion
      : (learnedProgressions || tablaSeccion || progressions.verse);
    const conCalidad = sectionProgressions.filter((prog) => prog && prog.calidades);
    const pool = sectionProgressions;
    let indice = 0;
    if (window.StrudelPatterns && typeof window.StrudelPatterns.mulberry32 === "function"
        && typeof window.StrudelPatterns.hashSeed === "function") {
      const azarDeSeccion = window.StrudelPatterns.mulberry32(
        window.StrudelPatterns.hashSeed(genre, contadorCancion, "band-progression:" + sectionName));
      indice = Math.floor(azarDeSeccion() * pool.length) % pool.length;
    } else {
      indice = Math.floor(tiradaDeLaBanda() * pool.length);
    }
    let progresion = pool[indice] || pool[0];
    // CADA CANCIÓN, SUS ACORDES (2026-12-27): donde hay idioma escrito (idiomas-de-banda.js) la sección se compone.
    const compuesta = window.ProgresionesDeBanda?.componer({ genero: genre, cara: recetaDeLaBanda(genre)?.name, cancion: contadorCancion, seccion: sectionName });
    if (compuesta && compuesta.conGramatica) progresion = compuesta;   // y sigue: sus adornos los pone la gramática
    else if (compuesta) return (bandState.progresionesPorSeccion[clave] = { progresion: compuesta, mutaciones: {} });
    // LA GRAMÁTICA DEL IDIOMA (2026-10-04): la elegida, transformada con las reglas del género por
    // (género, canción, sección). Ver gramatica-armonica.js (variarSemitonos).
    // Una forma completa no pasa por la gramática: el sustituto de tónica le quitaría cada I —las cadencias de la
    // forma— y la copia perdería su medio compás. Su variedad es cuál de las formas toca la canción.
    if (window.GramaticaArmonica && !progresion.formaCompleta && !(progresionesDeLaCara(genre) && state.autoComposerSongRecipe.acordesSinSustituir === true)) {   // garage (12-05): sus tres acordes, sin el vi de sustituto
      const variada = window.GramaticaArmonica.variarSemitonos(progresion, { genero: genre, cancion: contadorCancion, seccion: sectionName });
      if (variada && variada.length) progresion = variada;
    }
    const entrada = { progresion, mutaciones: compuesta ? {} : buildChordMutations(progresion, sectionProgressions, azarDeMutaciones(genre, contadorCancion, sectionName)) };
    bandState.progresionesPorSeccion[clave] = entrada;
    return entrada;
  }

  function getChordProgression(genre, sectionName) {
    // LA CARA TAMBIÉN AQUÍ (2026-12-19, reggae:dub: su carta pide un vamp de 1-2 acordes y sonaba el I-V-IV-I de la tabla).
    // Esta rama fija el vamp POR CANCIÓN de reggae y ska y leía la tabla del género a pelo: la `progresionesDeBanda` de la
    // cara, que progresionDeSeccion sí respeta, no llegaba nunca a estos dos géneros.
    const progressions = progresionesDeLaCara(genre) || CHORD_PROGRESSIONS[genre] || CHORD_PROGRESSIONS.rock;
    // Géneros de FORMA FIJA: el ciclo autorado ES el idioma (blues = 12-bar I-IV-V).
    // El pool aprendido (chord-ngram, sembrado de pools genéricos minor/soulfulHouse)
    // lo sustituía por iv/bIII/iii prestados → "no suena a blues". Para el resto,
    // preferir el pool APRENDIDO sobre la tabla autorada por sección.
    // reggae/ska (armonía 07-20): su pool "aprendido" (AUTO_COMPOSER_HARMONY_PROFILES)
    // traía el Axis pop I-V-vi-IV y pisaba la tabla idiomática de abajo (vamp rasta
    // i-bVII, 2-tone i-bVII-bVI-V...), que llevaba MUERTA desde su autoría → "reggae/
    // ska suenan a pop" (auditoría de monotonía armónica).
    // PROGRESIÓN POR CANCIÓN en reggae/ska (oído 07-20 "banda de locos, cada cosa por
    // su sitio"): el re-sorteo ALEATORIO por sección saltaba de vamp menor a lovers
    // mayor en cada verso→estribillo, y los clips managed (skank/melódicas) se
    // refrescan con retraso capado → capas en acordes DISTINTOS durante compases.
    // Un reggae real vive en UN vamp toda la canción: se fija determinista por
    // canción (del pool de verse) y las secciones contrastan por groove, no por
    // armonía.
    const songLockedIdiom = (genre === "reggae" || genre === "ska");
    if (songLockedIdiom) {
      const contadorCancion = Number((typeof state !== "undefined" && state && state.autoComposerSongCounter) || 0);
      const claveCancion = genre + ":" + contadorCancion;
      if (!bandState.songProgression || bandState.songProgressionKey !== claveCancion) {
        const poolCancion = progressions.verse || [];
        let indiceCancion = 0;
        if (window.StrudelPatterns && typeof window.StrudelPatterns.mulberry32 === "function") {
          const rngCancion = window.StrudelPatterns.mulberry32(
            window.StrudelPatterns.hashSeed(genre, contadorCancion, "band-progression"));
          indiceCancion = Math.floor(rngCancion() * poolCancion.length) % poolCancion.length;
        }
        const compuesta = window.ProgresionesDeBanda?.componer({ genero: genre, cara: recetaDeLaBanda(genre)?.name, cancion: contadorCancion, seccion: 'cancion' });   // ska (12-27)
        bandState.songProgression = compuesta || poolCancion[indiceCancion] || poolCancion[0];
        // La gramática también aquí (2026-10-07): esta rama no pasa por progresionDeSeccion, así que
        // las reglas de reggae y ska no llegaban a sonar (`npm run variedad`: 23 % con y sin ellas).
        // Sigue siendo UN vamp por canción; lo que cambia de una canción a otra es cuál.
        if (window.GramaticaArmonica && !compuesta) {
          const variada = window.GramaticaArmonica.variarSemitonos(bandState.songProgression, { genero: genre, cancion: contadorCancion, seccion: 'cancion' });
          if (variada && variada.length) bandState.songProgression = variada;
        }
        bandState.songProgressionKey = claveCancion;
        bandState.currentChordMutations = compuesta ? {} : buildChordMutations(bandState.songProgression, poolCancion, azarDeMutaciones(genre, contadorCancion, 'cancion'));
      }
      bandState.currentProgression = bandState.songProgression;
      bandState.currentSection = sectionName;
      return bandState.songProgression;
    }
    if (window.PROGRESION_POR_SECCION_DETERMINISTA !== false) {
      const entradaDeSeccion = progresionDeSeccion(genre, sectionName);
      bandState.currentProgression = entradaDeSeccion.progresion;
      bandState.currentSection = sectionName;
      bandState.currentChordMutations = entradaDeSeccion.mutaciones;
      return entradaDeSeccion.progresion;
    }
    // Llegados aquí: reggae/ska solo con el knob APAGADO (revert al pool aprendido);
    // la tabla fija por sección queda para blues (su 12-bar por sección es el idioma).
    // ARMONÍA CONSCIENTE DE SECCIÓN (auditoría 07-23, Fase 2): el pool APRENDIDO es un pool
    // ÚNICO sin conciencia de sección — eclipsaba las tablas autoradas por sección (estribillo
    // resolutivo, puente contrastante) → verso y estribillo sorteaban del MISMO pool y el
    // contraste armónico autorado llevaba muerto. Prioridad devuelta a la tabla POR SECCIÓN;
    // el pool aprendido queda de fallback (géneros sin tabla propia).
    const learnedProgressions = genre === "blues" ? null : getLearnedBandProgressions(genre);
    const tablaSeccion = progressions[sectionName];
    const sectionProgressions = (Array.isArray(tablaSeccion) && tablaSeccion.length)
      ? tablaSeccion
      : (learnedProgressions || tablaSeccion || progressions.verse);

    // Seleccionar una progresión (memorizarla para consistencia)
    if (!bandState.currentProgression || bandState.currentSection !== sectionName) {
      // (El knob SECONDARY_DOMINANTS_PREFER que sorteaba solo entre progresiones con dominantes
      // secundarias se inlinó el 2026-10-07; la poda del filtro muerto, 2026-10-27.)
      const pool = sectionProgressions;
      const idx = Math.floor(tiradaDeLaBanda() * pool.length);
      bandState.currentProgression = pool[idx];
      bandState.currentSection = sectionName;
      // Precalcular mutaciones armónicas para esta sección
      bandState.currentChordMutations = buildChordMutations(
        bandState.currentProgression,
        sectionProgressions,
      );
    }

    return bandState.currentProgression;
  }

  /**
   * Construye un mapa de mutaciones armónicas determinista por sección.
   * Reemplaza 1-2 acordes en la 2ª mitad por el acorde equivalente de otra
   * progresión del mismo sectionName — función armónica preservada pero
   * movimiento distinto. Si solo hay una progresión disponible, no muta.
   */
  // LAS MUTACIONES, SEMBRADAS (2026-10-06, revisión de compositores). La progresión de cada sección ya se
  // elegía con semilla (género, canción, sección), pero los dos acordes que muta en los compases 4 y 6 se
  // sorteaban con Math.random: la misma canción, generada dos veces —o abierta desde su enlace—, no
  // repetía su armonía, y la caché de progresiones se vacía al pasar de 64 entradas y las re-sorteaba.
  // Knob: window.BANDA_AZAR_SEMBRADO = false (vuelve Math.random).
  function azarDeMutaciones(genero, cancion, seccion) {
    if (window.BANDA_AZAR_SEMBRADO === false || !window.Semillas) return Math.random;
    return window.Semillas.azar(genero, cancion, seccion, 'mutaciones-de-banda');
  }

  function buildChordMutations(progression, sectionProgressions, azar = Math.random) {
    const mutations = {};
    if (!Array.isArray(progression) || progression.length === 0) return mutations;
    // Una forma completa no muta: un acorde de otra progresión en el compás 4 rompe la igualdad de sus A (medido: la
    // última cabeza de la bossa al 75 %). Su variedad es cuál de las formas toca la canción.
    if (progression.formaCompleta) return mutations;
    const alternatives = sectionProgressions.filter((p) => p !== progression);
    if (alternatives.length === 0) return mutations;

    // Probabilidad de mutar en bars 4, 6 (evitar bar final y primer bar de sección)
    const candidateBars = [4, 6];
    for (const bar of candidateBars) {
      if (azar() < 0.5) {
        const altProgression = alternatives[Math.floor(azar() * alternatives.length)];
        const chordIdx = bar % altProgression.length;
        const altChord = altProgression[chordIdx];
        // Solo mutar si el acorde alternativo es DIFERENTE al original
        const originalChord = progression[bar % progression.length];
        if (altChord !== originalChord) {
          mutations[bar] = altChord;
        }
      }
    }
    return mutations;
  }

  /**
   * Obtiene el acorde actual (raíz + offset) para una barra
   * Aplica mutaciones armónicas precalculadas si existen para este bar.
   */
  function getCurrentChord(genre, sectionName, barInSection, sectionInfo) {
    const progression = getChordProgression(genre, sectionName);
    // Consultar mutación antes del default
    if (bandState.currentChordMutations &&
        Object.prototype.hasOwnProperty.call(bandState.currentChordMutations, barInSection)) {
      return bandState.currentChordMutations[barInSection];
    }
    // Mismo índice que getBandChordOffsetForBar (ritmo armónico): si el acorde VIVO que
    // publica la banda y el de los clips se calculan distinto, bajo y comping se separan.
    const chordIndex = indiceArmonicoEnSeccion(genre, sectionInfo || { section: sectionName }, barInSection) % progression.length;
    return progression[chordIndex];
  }

  // ── CADENCIA POR MOMENTO FORMAL (auditoría composición 07-23, Fase 2) ──────────────────
  // La armonía era un bucle de 4 acordes SIN dirección: cada 4 compases "resolvía" igual (la
  // costura del loop), y verso/estribillo no se distinguían armónicamente. Un compositor marca
  // los cierres: el VERSO queda ABIERTO (semicadencia: acaba en V → pide el estribillo), el
  // ESTRIBILLO CIERRA (cadencia auténtica: V→I en sus 2 últimos compases), y el PUENTE prepara
  // la vuelta con la dominante. Los offsets de raíz (7=V, 0=I) valen en mayor Y menor.
  // EXCLUIDOS los idiomas de armonía propia: blues (12-bar con su turnaround), reggae/ska (vamp
  // fijo por canción). Mismo patrón que chord-moment: la consultan la ruta PURA (clips) y la
  // VIVA (composeBar) → toda la banda cadencia a una.
  const GENEROS_SIN_CADENCIA_FORMAL = new Set(['blues', 'reggae', 'ska']);
  function bandCadenceOffsetAtBar(genre, absoluteBar) {
    // El knob que el comentario prometía y nadie leía (2026-09-23): sin él no hay A/B posible.
    if (GENEROS_SIN_CADENCIA_FORMAL.has(String(genre || '').toLowerCase()) || vampModal(genre) || (state.autoComposerSongRecipe || {}).esVamp === true) {   // …o la cara que es un vamp (classic-funk, 12-05)
      // EL ÚLTIMO ACORDE SÍ ES EL I (2026-09-29, censo: blues acababa colgado en las 3 canciones, el
      // bajo arpegiando el V del turnaround en el último compás del outro). El turnaround sirve para
      // volver a empezar otro chorus; en el último compás de la canción ya no hay chorus al que volver,
      // y todo blues acaba en la tónica. Solo ese compás: el resto del outro sigue con su 12-bar, y
      // reggae/ska con su vamp.
      const seccionFinal = getCurrentSection(genre, Math.max(0, Math.round(Number(absoluteBar) || 0)));
      const esOutro = seccionFinal && /outro|coda/.test(String(seccionFinal.section || '').toLowerCase());
      const esSuUltimoCompas = seccionFinal && Math.max(0, Number(seccionFinal.barInSection) || 0) === Number(seccionFinal.bars) - 1;
      return esOutro && esSuUltimoCompas ? 0 : null;
    }
    const sec = getCurrentSection(genre, Math.max(0, Math.round(Number(absoluteBar) || 0)));
    if (!sec || !Number.isFinite(Number(sec.bars)) || Number(sec.bars) < 4) return null;
    const nombre = String(sec.section || '').toLowerCase();
    const barInSection = Math.max(0, Number(sec.barInSection) || 0);
    const esUltimo = barInSection === Number(sec.bars) - 1;
    const esPenultimo = barInSection === Number(sec.bars) - 2;
    // MODULACIÓN PREPARADA: si la sección siguiente entra con un keyShift DISTINTO, la
    // dominante del cierre es la del TONO NUEVO (V-of-new-key, el pivote clásico) — el
    // lift del último estribillo se ANUNCIA en vez de entrar en seco. El offset devuelto
    // se compone con el shift ACTUAL (los consumidores suman keyShift viejo), por eso el
    // delta: (7 + shiftNuevo − shiftActual) + shiftViejo = dominante del tono nuevo.
    // La cara cuyo V sería menor (mixolidio, dórico) cierra con su bVII: `dominanteDeLaCadencia` en la receta.
    const dominante = Number(recetaDeLaBanda(genre)?.dominanteDeLaCadencia) || 7;
    let dominantePrep = dominante;
    if (esUltimo && sec.nextSection && typeof window.getAutoDjUpcomingKeyShift === 'function') {
      const idxSiguiente = (Number(sec.index) + 1) % Math.max(1, Number(sec.totalSections) || 1);
      const shiftEntrante = window.getAutoDjUpcomingKeyShift({ section: sec.nextSection.section, index: idxSiguiente });
      const shiftActual = Number((window.state || {}).autoComposerKeyShift) || 0;
      if (Number.isFinite(shiftEntrante) && shiftEntrante !== shiftActual) {
        dominantePrep = dominante + (shiftEntrante - shiftActual);
      }
    }
    // EL PRE-ESTRIBILLO PREPARA (2026-11-03, lector forma-armonica): «prechorus» casaba con /chorus/ de abajo y recibía
    // el trato del estribillo —V en el penúltimo, I en el último—: CERRABA en casa justo antes del estribillo, que
    // entraba sin que nada lo pidiera. Su cierre es el del verso: la dominante (o la del tono nuevo si modula).
    if (/^pre|pre-?chorus|pre-?estribillo/.test(nombre)) {
      if (esUltimo) return dominantePrep;
    } else if (/chorus|estribillo|drop/.test(nombre)) {
      // TRANSGRESIÓN PRESUPUESTADA (transgresion.js): en UNA llegada de estribillo por
      // canción, el V que dejó la semicadencia del verso NO cae en el I — cadencia
      // engañosa. Se consulta aquí porque este punto lo comparten la ruta pura de los
      // clips y el composeBar vivo: toda la banda tuerce a una.
      if (barInSection === 0 && typeof window.Transgresion?.cadenciaEnganosa === 'function') {
        const enganosa = window.Transgresion.cadenciaEnganosa(genre, sec);
        if (Number.isFinite(enganosa)) return enganosa;
      }
      if (esPenultimo) return dominante;     // V — la tensión que pide resolución…
      if (esUltimo) return 0;                // …I — cadencia auténtica: el estribillo CIERRA.
    } else if (/verse|verso/.test(nombre)) {
      if (esUltimo) return dominantePrep;    // semicadencia (o V del tono ENTRANTE si modula).
    } else if (/bridge|puente/.test(nombre)) {
      if (esUltimo) return dominantePrep;    // retransición: dominante que prepara la vuelta.
    } else if (/outro|coda/.test(nombre)) {
      // EL OUTRO VIVE EN LA TÓNICA (2026-09-08). El estribillo cerraba V→I en su último compás
      // y después venían 2-4 compases de outro (batería y bajo) sobre el acorde que tocara
      // la progresión: la ficha de excelencia medía el bajo de esos compases y daba "sin
      // cierre" en rock, soul, funk, metal, jazz y bossa. Una canción acaba en casa: todo el
      // outro sobre el I (el vamp de tónica o el fade de cualquier disco).
      // …SALVO EL TAG DEL JAZZ (2026-11-03): un outro con forma escrita (CHORD_PROGRESSIONS.jazz.outro, la vuelta
      // iii-VI-ii-V repetida) toca su forma y solo el último compás cae en el I.
      if (progresionDeSeccion(genre, sec.section).progresion?.formaCompleta) return esUltimo ? 0 : null;
      return 0;
    }
    return null;
  }
  window.bandCadenceOffsetAtBar = bandCadenceOffsetAtBar;

  // EL MODO DE LA PROGRESIÓN DE BANDA (2026-09-08, decisión de autoridad, tanda 1a). Las tablas
  // CHORD_PROGRESSIONS son offsets desde la tónica pensados en un modo: soul/gospel/pop/rock con
  // 4 (III), 9 (vi) y 11 (vii) son de MAYOR; los que usan 3 (bIII), 8 (bVI) y 10 (bVII) son de
  // MENOR. El sorteo de escala de banda no lo miraba: soul salía en Re menor pentatónica con la
  // progresión I-vi-IV-V de Re mayor → el bajo tocaba Si (el vi) y todo el comping iba "fuera"
  // (medido 22 %). La progresión manda: el reroll filtra el pool de escalas por este modo.
  // null = la tabla no se pronuncia (blues I-IV-V, reggae) y el pool queda como estaba.
  function modoDeLaProgresionDeBanda(genre) {
    const tabla = CHORD_PROGRESSIONS[String(genre || '').toLowerCase()];
    if (!tabla) return null;
    let mayor = 0; let menor = 0;
    for (const seccion of Object.values(tabla)) {
      if (!Array.isArray(seccion)) continue;
      for (const prog of seccion) {
        if (!Array.isArray(prog)) continue;
        for (const off of prog) {
          const o = ((Number(off) % 12) + 12) % 12;
          if (o === 4 || o === 9 || o === 11) mayor += 1;
          if (o === 3 || o === 8 || o === 10) menor += 1;
        }
      }
    }
    if (!mayor && !menor) return null;
    if (mayor >= menor * 2) return 'mayor';
    if (menor >= mayor * 2) return 'menor';
    return null;   // mixto (rock con bVII y vi): que decida el pool
  }
  window.modoDeLaProgresionDeBanda = modoDeLaProgresionDeBanda;

  // Versión PURA (sin efectos secundarios) para consultar el offset de acorde de un bar
  // ABSOLUTO arbitrario — necesaria para rellenar cada clip POR SU POSICIÓN (clip.startBar)
  // en vez de por el acorde del playhead GLOBAL, que clonaba el mismo acorde a toda la
  // ventana de clips ("siempre la misma melodía"). NO recalcula ni memoriza la progresión
  // (no llama getChordProgression, que muta bandState): reutiliza la progresión YA memorizada
  // de la sección activa. Devuelve el offset en semitonos sobre la tónica, o null si aún no
  // hay progresión memorizada (el caller cae entonces al acorde global, comportamiento previo).
  // RITMO ARMÓNICO (2026-08-22, mirada de compositor). La progresión avanzaba SIEMPRE a un
  // acorde por compás, en todas las secciones y en todos los géneros: el verso y el
  // estribillo tenían la misma velocidad armónica, y eso es lo que hace que "no vaya a
  // ningún sitio" aunque cambien instrumentos y dinámica. Un compositor FRENA el ritmo
  // armónico en el reposo (un verso de rock o un vamp de soul descansan dos compases por
  // acorde) y lo ACELERA hacia la cadencia (los últimos compases de la frase vuelven a un
  // acorde por compás, o más): esa aceleración ES la sensación de llegar. Aquí solo hay
  // resolución de compás (los escritores construyen el acorde por compás), así que el rango
  // es 2 → 1; el medio compás queda para otro día.
  //   · COMPASES POR ACORDE por familia y sección: la canción (rock/pop/soul/funk/reggae…)
  //     reposa a 2 en verso, intro y puente y va a 1 en el estribillo; el jazz, la bossa y
  //     lo latino van siempre a 1 (el ii-V-I a dos compases por acorde se ARRASTRA).
  //   · CADENCIA: los dos últimos compases de cualquier sección van a 1 aunque la sección
  //     fuera a 2 — la progresión corre hacia el cierre.
  // Con 4 acordes y un verso de 8 compases a 2 por acorde sale exactamente una vuelta.
  const GENEROS_DE_RITMO_ARMONICO_LENTO = /^(rock|hardrock|punk|metal|grunge|funkrock|pop|soul|funk|reggae|ska|blues|country)$/;
  function compasesPorAcorde(genre, sec) {
    const g = String(genre || '').toLowerCase();
    if (!GENEROS_DE_RITMO_ARMONICO_LENTO.test(g)) return 1;
    // UNA FORMA COMPLETA TRAE SU RITMO ARMÓNICO ESCRITO (2026-11-03, lector forma-armonica): el coro de 12 del blues
    // es una progresión de doce compases, uno por acorde. A dos compases por acorde el verso tocaba seis de los doce
    // (I×8, IV×3, I) y nunca llegaba a la dominante del noveno: el blues dejaba de ser blues en cada verso.
    const seccion = String((sec && sec.section) || '').toLowerCase();
    if (sec && sec.section && (progresionDeSeccion(g, sec.section).progresion || []).length >= 12) return 1;
    if (/chorus|drop|estribillo|solo/.test(seccion)) return 1;
    // Secciones cortas (≤4 compases) no tienen sitio para reposar.
    if (Number(sec && sec.bars) <= 4) return 1;
    return 2;
  }
  function indiceArmonicoEnSeccion(genre, sec, barInSection) {
    const porAcorde = compasesPorAcorde(genre, sec);
    if (porAcorde <= 1) return barInSection;
    const bars = Number(sec && sec.bars) || 0;
    const tramoLento = bars > 2 ? bars - 2 : bars;      // la cola de 2 compases acelera a 1
    if (barInSection < tramoLento) return Math.floor(barInSection / porAcorde);
    // Cadencia: continúa la cuenta donde la dejó el tramo lento, a un acorde por compás.
    return Math.floor(tramoLento / porAcorde) + (barInSection - tramoLento);
  }

  // LA SEGUNDA MITAD DEL COMPÁS (2026-10-07, "dos acordes por compás" del plan de compositores). El acorde de un
  // compás sigue siendo UNO para todos los que ya lo leen (getBandChordOffsetForBar); este hermano dice si en
  // la segunda mitad suena otro —la dominante de paso de la gramática de jazz— y solo lo dice cuando el compás
  // sale de la PROGRESIÓN: si manda el ensamble, el acorde-momento del clímax, la cadencia formal o una
  // mutación, ese compás es de un acorde. Devuelve semitonos desde la tónica, o null.
  function getBandSecondHalfOffsetForBar(genre, absoluteBar) {
    if (window.JAZZ_MEDIO_COMPAS === false) return null;
    if (window.FiddleDeBluegrass?.activo?.()) return null;   // en bluegrass el compás es de la tonada, un acorde
    if (Number.isFinite(window.AlineacionExterna?.offsetEn?.(absoluteBar))) return null;
    if (typeof window.chordMomentOffsetAtBar === 'function' && Number.isFinite(window.chordMomentOffsetAtBar(absoluteBar))) return null;
    if (Number.isFinite(bandCadenceOffsetAtBar(genre, absoluteBar))) return null;
    const sec = getCurrentSection(genre, Math.max(0, Math.round(Number(absoluteBar) || 0)));
    if (!sec || !sec.section || window.PROGRESION_POR_SECCION_DETERMINISTA === false) return null;
    if (!(window.AUTO_COMPOSER_REAL_BAND_GENRES instanceof Set && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(genre))) return null;
    const barInSection = Math.max(0, Number(sec.barInSection) || 0);
    const entrada = progresionDeSeccion(genre, sec.section);
    if (entrada.mutaciones && Object.prototype.hasOwnProperty.call(entrada.mutaciones, barInSection)) return null;
    const segundaMitad = entrada.progresion && entrada.progresion.segundaMitad;
    if (!segundaMitad) return null;
    const indiceSinVuelta = indiceArmonicoEnSeccion(genre, sec, barInSection);
    // Solo en el ÚLTIMO compás de ese acorde (2026-11-22): donde un acorde dura dos compases (ritmo armónico lento del pop),
    // el acorde de paso sonaba también en el primero de los dos; empuja al siguiente, así que va pegado al cambio.
    if (barInSection + 1 < (Number(sec.bars) || 0) && indiceArmonicoEnSeccion(genre, sec, barInSection + 1) === indiceSinVuelta) return null;
    const indice = indiceSinVuelta % entrada.progresion.length;
    return Number.isFinite(segundaMitad[indice]) ? segundaMitad[indice] : null;
  }

  // LA PROGRESIÓN ANTES QUE LAS NOTAS (2026-10-24, lector una-armonia: bossa 17 %, toda la intro). Al empezar la canción la
  // siembra escribe los clips antes del primer compás que suena, y la banda solo crea su progresión al sonar: los clips
  // largos (bajo y piano de 16 compases) caían a una progresión provisional con la armonía PENDIENTE, y como el
  // reconciliador no reescribe el clip que está sonando, toda la intro sonaba así mientras la guitarra —que se reescribe
  // cada 2 compases— ya tocaba la de verdad: dos acordes a la vez. Con la progresión por sección determinista, prepararla
  // al primer acorde que se pregunta da la MISMA que daría al sonar, solo que a tiempo.
  // Knob: window.BANDA_PROGRESION_ANTES_DE_SEMBRAR = false.
  function progresionDeLaBandaYaPreparada(genre, absoluteBar) {
    const actual = bandState.currentProgression;
    if ((Array.isArray(actual) && actual.length) || window.BANDA_PROGRESION_ANTES_DE_SEMBRAR === false
        || window.PROGRESION_POR_SECCION_DETERMINISTA === false || typeof window.isBandGenre !== "function" || !window.isBandGenre(genre)) {
      return actual;
    }
    const seccionDelCompas = getCurrentSection(genre, Math.max(0, Math.round(Number(absoluteBar) || 0)));
    if (!seccionDelCompas || !seccionDelCompas.section) return actual;
    try { getChordProgression(genre, seccionDelCompas.section); } catch (error) { window.RedDeFallos?.anotar?.(error, "progresión de banda antes de sembrar"); }
    return bandState.currentProgression;
  }

  function getBandChordOffsetForBar(genre, absoluteBar) {
    // ENSAMBLE (05-10, src/mando/mando-companero.js): con otro Ravero máster en la sala, manda el suyo. Sin él, AlineacionExterna no existe.
    const offsetExterno = window.AlineacionExterna?.offsetEn?.(absoluteBar);
    if (Number.isFinite(offsetExterno)) return offsetExterno;
    // BLUEGRASS (2026-10-11, fiddle-de-bluegrass.js): la banda sigue los acordes de la TONADA que toca el fiddle.
    const acordeDeLaTonada = window.FiddleDeBluegrass?.acordeEn?.(genre, absoluteBar);
    if (Number.isFinite(acordeDeLaTonada)) return acordeDeLaTonada;
    const prog = progresionDeLaBandaYaPreparada(genre, absoluteBar);
    if (!Array.isArray(prog) || !prog.length) return null;
    // ACORDE-MOMENTO (chord-moment.js): en el clímax de la canción, la
    // submediante pisa el bucle — gana incluso a las mutaciones (es el gesto
    // deliberado). Misma consulta en el composeBar vivo → toda la banda a una.
    if (typeof window.chordMomentOffsetAtBar === 'function') {
      const momento = window.chordMomentOffsetAtBar(absoluteBar);
      if (Number.isFinite(momento)) return momento;
    }
    // CADENCIA FORMAL: los cierres de sección mandan sobre el bucle (V al fin del verso,
    // V→I al fin del estribillo). El chord-moment (gesto único) tiene prioridad sobre ella.
    const cadencia = bandCadenceOffsetAtBar(genre, absoluteBar);
    if (Number.isFinite(cadencia)) return cadencia;
    const sec = getCurrentSection(genre, Math.max(0, Math.round(Number(absoluteBar) || 0)));
    const barInSection = Math.max(0, Number(sec && sec.barInSection) || 0);
    // La progresión de la sección DEL COMPÁS preguntado, no la de la sección que suena (ver progresionDeSeccion).
    // reggae/ska conservan su vamp por canción; los no-banda (ingravidez) su progresión propia.
    const esBandaConProgresionPorSeccion = window.PROGRESION_POR_SECCION_DETERMINISTA !== false
      && sec && sec.section && genre !== "reggae" && genre !== "ska"
      && window.AUTO_COMPOSER_REAL_BAND_GENRES instanceof Set && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(genre);
    if (esBandaConProgresionPorSeccion) {
      const entradaDelCompas = progresionDeSeccion(genre, sec.section);
      if (entradaDelCompas.mutaciones && Object.prototype.hasOwnProperty.call(entradaDelCompas.mutaciones, barInSection)) {
        return entradaDelCompas.mutaciones[barInSection];
      }
      return entradaDelCompas.progresion[indiceArmonicoEnSeccion(genre, sec, barInSection) % entradaDelCompas.progresion.length];
    }
    // MODO SUEÑO (duelo): cada acorde del lamento PESA EL DOBLE (avanza cada 2 compases)
    // y sin mutaciones armónicas → descenso lento y solemne, sin variación que distraiga.
    // Ver src/audio/ingravidez-sleep-mode.js.
    if (genre === 'ingravidez' && typeof window.isIngravidezSleepMode === 'function'
        && window.isIngravidezSleepMode()) {
      return prog[Math.floor(barInSection / 2) % prog.length];
    }
    if (bandState.currentChordMutations && bandState.currentSection === (sec && sec.section)
        && Object.prototype.hasOwnProperty.call(bandState.currentChordMutations, barInSection)) {
      return bandState.currentChordMutations[barInSection];
    }
    return prog[indiceArmonicoEnSeccion(genre, sec, barInSection) % prog.length];
  }

  /**
   * Genera o recupera un riff para la sección
   * Devuelve { guitar: [...], bass: [...], name: string }
   * Integra MelodyHumanizer para expresividad
   */
  function getRiffForSection(genre, sectionName, forceNew = false) {
    // FIX "4 notas que se repiten": antes el mismo riff se memorizaba por
    // seccion y cada retorno a verse/chorus usaba el mismo motif. Ahora
    // contamos las entradas a cada seccion y cada 2 entradas rotamos el
    // template al siguiente del pool. Variacion >15% entre instancias.
    bandState.sectionEntryCount = bandState.sectionEntryCount || {};
    const prevCount = bandState.sectionEntryCount[sectionName] || 0;
    // Rotar el riff SOLO en re-entrada real a la sección (forceNew), no en cada compás.
    // BUG anterior: shouldRotate = !forceNew && prevCount>0. Como getRiffForSection se
    // llama CADA compás y sectionEntryCount subía cada compás, en el compás 2+ de una
    // sección shouldRotate se volvía true → elegía un template NUEVO cada compás y
    // pisaba memorizedRiffs → la sección no tenía identidad de riff estable. Con
    // forceNew, los compases intermedios caen en el return de variación del memorizado
    // (abajo) y sectionEntryCount solo se incrementa al entrar de verdad → cuenta
    // re-entradas, y el riff rota entre verse/chorus sucesivos manteniendo coherencia
    // dentro de cada instancia de la sección.
    const shouldRotate = forceNew && prevCount > 0;
    if (!forceNew && bandState.memorizedRiffs[sectionName] && !shouldRotate) {
      return applyRiffVariation(bandState.memorizedRiffs[sectionName], genre, 0.25);
    }

    function patternDensity(pattern) {
      if (!Array.isArray(pattern) || pattern.length === 0) return 0;
      let active = 0;
      for (const note of pattern) {
        if (note !== null && note !== undefined) active += 1;
      }
      return active / pattern.length;
    }

    function getSectionDensityTarget(sectionKey, genreKey) {
      const key = String(sectionKey || 'verse').toLowerCase();
      const g = String(genreKey || '').toLowerCase();
      if (key === 'intro' || key === 'outro') return 0.22;
      if (key === 'bridge' || key === 'breakdown' || key === 'dub') return g === 'reggae' || g === 'ska' ? 0.2 : 0.28;
      if (key === 'solo') return g === 'metal' ? 0.45 : 0.34;
      if (key === 'chorus') {
        if (['punk', 'metal', 'hardrock'].includes(g)) return 0.7;
        if (['rock', 'grunge', 'pop'].includes(g)) return 0.58;
        if (['funkrock'].includes(g)) return 0.5;
        return 0.46;
      }
      if (key === 'prechorus' || key === 'build') return 0.42;
      return 0.38;
    }

    function scoreTemplateForSection(template, sectionKey, genreKey) {
      if (!template || !Array.isArray(template.guitar)) return -Infinity;
      const guitarDensity = patternDensity(template.guitar);
      const bassDensity = patternDensity(template.bass);
      const targetDensity = getSectionDensityTarget(sectionKey, genreKey);
      const densityScore = 1 - Math.min(1, Math.abs(guitarDensity - targetDensity) * 2.2);
      const bassSupportScore = 1 - Math.min(1, Math.abs(bassDensity - Math.max(0.18, targetDensity * 0.7)) * 2.1);
      const uniqueOffsets = new Set(template.guitar.filter((note) => note !== null && note !== undefined)).size;
      const melodicInterest = Math.min(1, uniqueOffsets / 5);
      let bonus = 0;
      const section = String(sectionKey || '').toLowerCase();
      const genreLower = String(genreKey || '').toLowerCase();
      if (section === 'chorus') {
        bonus += melodicInterest * 0.28;
      } else if (section === 'verse') {
        bonus += (1 - melodicInterest) * 0.16;
      } else if (section === 'solo') {
        bonus += melodicInterest * 0.34;
      } else if (section === 'bridge' || section === 'breakdown' || section === 'dub') {
        bonus += (1 - guitarDensity) * 0.22;
      }
      if ((genreLower === 'reggae' || genreLower === 'ska') && bassDensity > guitarDensity) {
        bonus += 0.18;
      }
      if ((genreLower === 'metal' || genreLower === 'punk') && guitarDensity >= targetDensity) {
        bonus += 0.14;
      }
      return densityScore * 0.6 + bassSupportScore * 0.22 + bonus;
    }

    // Obtener templates del género. Si toca rotar, elegir uno distinto.
    // Los riffs de metal que se mueven (band-composer-data.js) entran salvo con su knob apagado (A/B de oído).
    const templates = (RIFF_TEMPLATES[genre] || RIFF_TEMPLATES.rock)
      .filter((plantilla) => !plantilla.idiomaDeMetal || window.RIFFS_DE_METAL_QUE_SE_MUEVEN !== false);
    const currentTemplate = bandState.memorizedRiffs[sectionName];
    let template;
    const currentName = currentTemplate?.name || null;
    const rankedTemplates = templates
      .filter((t) => !shouldRotate || t.name !== currentName)
      .map((t) => ({ template: t, score: scoreTemplateForSection(t, sectionName, genre) }))
      .sort((a, b) => b.score - a.score);
    // Pool top-8 (antes top-4): con top-4 el filtro por densidad colapsaba a ~3
    // plantillas casi idénticas (p.ej. rock/chorus = solo motivos [0,3,5]), descartando
    // las melódicas (arpegios de quinta y octava, mixolidio) → "siempre la misma melodía".
    // Un pool más ancho rota entre plantillas de distinto contorno manteniendo coherencia.
    const preferredPool = rankedTemplates.slice(0, Math.min(8, rankedTemplates.length)).map((entry) => entry.template);

    // La plantilla, sembrada por (género, canción, sección, nº de entrada): BANDA_AZAR_SEMBRADO (ver
    // azarDeMutaciones). La variación compás a compás (applyRiffVariation) sigue siendo libre: es la mano.
    const cancionDelRiff = Number((typeof state !== "undefined" && state && state.autoComposerSongCounter) || 0);
    const azarDelRiff = azarDeMutaciones(genre, cancionDelRiff, sectionName + ':riff:' + prevCount);
    if (shouldRotate && preferredPool.length > 1 && currentTemplate) {
      const currentName = currentTemplate.name;
      const otherTemplates = preferredPool.filter((t) => t.name !== currentName);
      template = otherTemplates[Math.floor(azarDelRiff() * otherTemplates.length)];
    } else if (preferredPool.length > 0) {
      template = preferredPool[Math.floor(azarDelRiff() * preferredPool.length)];
    } else {
      template = templates[Math.floor(azarDelRiff() * templates.length)];
    }
    bandState.sectionEntryCount[sectionName] = prevCount + 1;

    // Obtener perfil de humanización si está disponible
    const humanizationProfile = typeof window.getHumanizationProfile === 'function'
      ? window.getHumanizationProfile(genre)
      : null;

    // Procesar guitarra con variaciones de velocidad y humanización
    const processPattern = (pattern, instrumentType = 'melody') => {
      if (!Array.isArray(pattern)) return [];
      return pattern.map((note, idx) => {
        if (note === null) return null;

        // Acentos base en tiempos fuertes
        const isDownbeat = idx % 4 === 0;
        const isOffbeat = idx % 2 === 1;
        let velocity = 0.85;
        let timingOffset = 0;

        // Acentos según género
        if (isDownbeat) velocity = 1.0;
        else if (isOffbeat && genre === "reggae") velocity = 0.9;
        else if (isOffbeat && genre === "ska") velocity = 0.95;

        // Aplicar humanización del MelodyHumanizer si está disponible
        if (humanizationProfile) {
          // Variación de velocity
          const velocityRange = humanizationProfile.velocityRange || [0.7, 1.1];
          const accentBeats = humanizationProfile.velocityAccentBeats || [1, 3];
          const beat = Math.floor(idx / 4) + 1;

          if (accentBeats.includes(beat % 4 || 4)) {
            velocity *= 1 + (humanizationProfile.accentStrength || 0.15);
          }

          // Jitter de velocity (humanización)
          const velocityJitter = (tiradaDeLaBanda() - 0.5) * 0.1;
          velocity = Math.max(velocityRange[0], Math.min(velocityRange[1], velocity + velocityJitter));

          // Timing offset (push/pull feel)
          timingOffset = (humanizationProfile.timingPush || 0) + (tiradaDeLaBanda() - 0.5) * (humanizationProfile.timingJitter || 0.01);
        }

        return { offset: note, velocity, timingOffset };
      });
    };

    const riff = {
      guitar: processPattern(template.guitar, 'guitar'),
      bass: processPattern(template.bass, 'bass'),
      name: template.name || "unknown",
    };
    const sectionShapedRiff = shapeRiffForSection(riff, genre, sectionName);

    // Memorizar el riff BASE (sin variar) para consistencia en la canción — TODAS las secciones.
    // BUG CORREGIDO: solo se memorizaban verse/chorus/bridge → en solo/intro/outro/dub/prechorus/
    // breakdown el early-return de arriba nunca aplicaba y CADA COMPÁS elegía un template ALEATORIO
    // del pool (el solo de 16 compases cambiaba de riff de rítmica cada compás, sin identidad —
    // el mismo bug que el comentario de shouldRotate dice haber curado).
    bandState.memorizedRiffs[sectionName] = sectionShapedRiff;

    // SERVIR una variación de contorno del base: así cada instancia del riff difiere
    // (la variación ya no es no-op tras el fix de applyRiffVariation), rompiendo la
    // repetición literal sin perder el carácter del riff. El base memorizado no deriva.
    return applyRiffVariation(sectionShapedRiff, genre, 0.18);
  }

  function clonePatternEntries(pattern) {
    if (!Array.isArray(pattern)) return [];
    return pattern.map((entry) => (entry && typeof entry === 'object' ? { ...entry } : entry));
  }

  function getEntryOffset(entry) {
    if (entry === null || entry === undefined) return null;
    if (typeof entry === 'number') return entry;
    if (typeof entry === 'object' && Number.isFinite(entry.offset)) return Number(entry.offset);
    return null;
  }

  function toPatternEntry(offset, velocity = 0.85, timingOffset = 0) {
    if (offset === null || offset === undefined) return null;
    return { offset, velocity, timingOffset };
  }

  function setPatternEntry(pattern, step, offset, velocity, timingOffset = 0) {
    if (!Array.isArray(pattern) || step < 0 || step >= pattern.length) return;
    pattern[step] = toPatternEntry(offset, velocity, timingOffset);
  }

  function emphasizeDownbeats(pattern, amount = 0.12) {
    if (!Array.isArray(pattern)) return pattern;
    return pattern.map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return entry;
      if (idx % 4 !== 0) return entry;
      return { ...entry, velocity: clamp((entry.velocity || 0.85) * (1 + amount), 0.5, 1.2) };
    });
  }

  function extendDrivingPattern(pattern, velocityMul = 0.82) {
    if (!Array.isArray(pattern)) return pattern;
    const out = clonePatternEntries(pattern);
    for (let i = 0; i < out.length - 1; i += 1) {
      if (getEntryOffset(out[i]) === null || out[i + 1] !== null) continue;
      if (i % 4 === 0 || i % 4 === 2) {
        const offset = getEntryOffset(out[i]);
        const baseVelocity = typeof out[i] === 'object' ? (out[i].velocity || 0.85) : 0.85;
        out[i + 1] = toPatternEntry(offset, clamp(baseVelocity * velocityMul, 0.45, 0.95), 0.003);
      }
    }
    return out;
  }

  function sparsifyPattern(pattern, keepPredicate) {
    if (!Array.isArray(pattern)) return pattern;
    return pattern.map((entry, idx) => {
      if (entry === null) return null;
      return keepPredicate(idx, entry) ? entry : null;
    });
  }

  function addTurnaroundPickup(pattern, targetOffset, steps = [14, 15], velocity = 0.84) {
    if (!Array.isArray(pattern)) return pattern;
    const out = clonePatternEntries(pattern);
    const safeOffset = Number.isFinite(targetOffset) ? targetOffset : getEntryOffset(out.find((e) => e !== null));
    if (!Number.isFinite(safeOffset)) return out;
    if (steps[0] != null && out[steps[0]] === null) setPatternEntry(out, steps[0], safeOffset, velocity * 0.9, 0.002);
    if (steps[1] != null && out[steps[1]] === null) setPatternEntry(out, steps[1], safeOffset, velocity, -0.002);
    return out;
  }

  function ornamentLeadLikePattern(pattern, semitoneShift = 2) {
    if (!Array.isArray(pattern)) return pattern;
    const out = clonePatternEntries(pattern);
    for (let i = 1; i < out.length; i += 4) {
      const prev = getEntryOffset(out[i - 1]);
      if (prev === null || out[i] !== null) continue;
      out[i] = toPatternEntry(prev + semitoneShift, 0.72, 0.004);
    }
    return out;
  }

  function shapeRiffForSection(riff, genre, sectionName) {
    if (!riff || !Array.isArray(riff.guitar) || !Array.isArray(riff.bass)) return riff;
    const genreKey = String(genre || '').toLowerCase();
    const sectionKey = String(sectionName || 'verse').toLowerCase();
    let guitar = clonePatternEntries(riff.guitar);
    let bass = clonePatternEntries(riff.bass);

    if (sectionKey === 'verse') {
      if (['grunge', 'blues'].includes(genreKey)) {
        guitar = sparsifyPattern(guitar, (idx) => idx % 4 === 0 || idx % 4 === 2);
      }
      // ska/reggae NO se esparcen: su sello es el "skank" (acorde picado en los
      // CONTRATIEMPOS, steps impares). El sparsify genérico guardaba solo PARES →
      // borraba el skank entero y dejaba la guitarra muda en verse. Las plantillas
      // de RIFF_TEMPLATES.ska/.reggae ya son el patrón offbeat auténtico; las dejamos
      // tal cual para que suene el chop a contratiempo.
      bass = emphasizeDownbeats(bass, 0.08);
    } else if (sectionKey === 'chorus') {
      if (['rock', 'hardrock', 'punk', 'metal', 'grunge', 'pop'].includes(genreKey)) {
        guitar = extendDrivingPattern(guitar, 0.78);
        guitar = addTurnaroundPickup(guitar, getEntryOffset(guitar[12]) ?? getEntryOffset(guitar[8]), [14, 15], 0.88);
      }
      if (['funkrock', 'blues'].includes(genreKey)) {
        guitar = ornamentLeadLikePattern(guitar, genreKey === 'blues' ? 1 : 2);
      }
      bass = emphasizeDownbeats(bass, 0.16);
      bass = addTurnaroundPickup(bass, getEntryOffset(bass[12]) ?? getEntryOffset(bass[8]), [null, 15], 0.82);
    } else if (sectionKey === 'bridge' || sectionKey === 'breakdown' || sectionKey === 'dub') {
      guitar = sparsifyPattern(guitar, (idx) => idx % 4 === 0 || (genreKey === 'reggae' && idx % 4 === 1));
      bass = sparsifyPattern(bass, (idx) => idx % 4 === 0 || idx === 14);
    } else if (sectionKey === 'solo') {
      guitar = ornamentLeadLikePattern(guitar, genreKey === 'metal' ? 1 : 2);
      guitar = emphasizeDownbeats(guitar, 0.1);
      bass = emphasizeDownbeats(bass, 0.12);
    } else if (sectionKey === 'intro' || sectionKey === 'outro') {
      guitar = sparsifyPattern(guitar, (idx) => idx % 4 === 0);
      bass = sparsifyPattern(bass, (idx) => idx % 4 === 0);
    }

    // EL BAJO DE HARD ROCK BOMBEA CORCHEAS (2026-10-29, vara de cartas: las seis caras de hardrock daban mediana 5
    // ataques/compás, el bajo del riff a negras). El bajista de hard rock y de heavy en los temas rápidos: corcheas
    // sobre el grado que suena, pegadas al bombo. Los huecos pares del riff repiten la última nota, un punto más flojos
    // —la del riff manda—. En el shuffle (shuffle-duro, swing 0,5) esas corcheas salen en tresillo: el bombeo de «La
    // Grange». Fuera solo el stoner, que pesa por las notas largas. Donde el riff empuja: estrofa, estribillo y solo.
    const subgeneroDeLaCara = String((((window.state || {}).autoComposerSongRecipe) || {}).subgenre || '').toLowerCase();
    if (genreKey === 'hardrock' && /^(verse|chorus|solo|groove)$/.test(sectionKey) && subgeneroDeLaCara !== 'stoner') {
      bass = bajoEnCorcheas(bass);
    }

    return {
      ...riff,
      guitar,
      bass,
    };
  }

  function bajoEnCorcheas(pattern) {
    const out = clonePatternEntries(pattern);
    let ultimoGrado = null;
    let ultimaVelocidad = 0.85;
    for (let paso = 0; paso < out.length; paso += 1) {
      const grado = getEntryOffset(out[paso]);
      if (grado !== null) {
        ultimoGrado = grado;
        ultimaVelocidad = typeof out[paso] === 'object' ? (out[paso].velocity || 0.85) : 0.85;
      } else if (paso % 2 === 0 && ultimoGrado !== null) {
        out[paso] = toPatternEntry(ultimoGrado, clamp(ultimaVelocidad * 0.86, 0.5, 0.9), 0);
      }
    }
    return out;
  }

  /**
   * Aplica variación sutil a un riff memorizado
   * Esto evita que suene exactamente igual cada vez
   */
  function applyRiffVariation(riff, genre, variationAmount = 0.1) {
    if (!riff) return riff;
    const cantidad = Math.max(0, Math.min(1, variationAmount));
    // El GÉNERO modula el contorno (2026-08-17: `genre` se aceptaba y se ignoraba —
    // la variación de riff no era idiomática). En los géneros donde el riff ES la
    // identidad (metal/punk/rock) el contorno se conserva y varía sobre todo la
    // dinámica; en los de improvisación (jazz/funk/blues) el contorno respira más.
    const generoLower = String(genre || '').toLowerCase();
    const RIFF_ES_IDENTIDAD = ["metal", "punk", "hardcore", "hardrock", "grunge", "rock"];
    const GENEROS_IMPROV = ["jazz", "funk", "funkrock", "blues", "gypsyswing"];
    const cantidadContorno = RIFF_ES_IDENTIDAD.includes(generoLower)
      ? cantidad * 0.5
      : (GENEROS_IMPROV.includes(generoLower) ? Math.min(1, cantidad * 1.5) : cantidad);

    // Variación de DINÁMICA para notas-objeto (velocity/timing). Se usa para el bajo,
    // que mantiene su contorno estable (es el fundamento armónico).
    const variarDinamica = (note) => {
      if (note === null || typeof note !== 'object') return note;
      const velocityVar = 1 + (tiradaDeLaBanda() - 0.5) * cantidad * 2;
      const newVelocity = Math.max(0.5, Math.min(1.2, (note.velocity || 0.85) * velocityVar));
      const timingVar = (tiradaDeLaBanda() - 0.5) * cantidad * 0.02;
      return { ...note, velocity: newVelocity, timingOffset: (note.timingOffset || 0) + timingVar };
    };
    const varyEstable = (pattern) => Array.isArray(pattern) ? pattern.map(variarDinamica) : pattern;

    // Variación de CONTORNO para la guitarra/lead. CLAVE: en el flujo VIVO el riff llega
    // como OBJETOS {offset, velocity, timingOffset} (processPattern → shapeRiffForSection),
    // NO como los números crudos de RIFF_TEMPLATES. Filtrar la paleta con typeof number
    // la dejaba VACÍA y los objetos caían a solo-dinámica → el contorno nunca variaba
    // (regresión del fix "3→11 contornos"). Ahora paleta y mutación usan getEntryOffset
    // (funciona con ambos formatos): sustituye algunos grados por otros de la PROPIA
    // paleta del riff, salta octavas y aclara/densifica el ritmo. La cuantización a
    // escala del escritor unificado (refresh-managed-clip-midi) evita notas fuera de tono.
    const varyMelodico = (pattern) => {
      if (!Array.isArray(pattern)) return pattern;
      const paletaGrados = [...new Set(pattern.map(getEntryOffset).filter((n) => Number.isFinite(n)))];
      const tomarGradoPaleta = () => paletaGrados.length
        ? paletaGrados[Math.floor(tiradaDeLaBanda() * paletaGrados.length)]
        : 0;
      return pattern.map((note) => {
        const grado = getEntryOffset(note);
        if (grado === null) {
          // hueco del ritmo: densificar de vez en cuando con un grado de la paleta
          if (note === null && tiradaDeLaBanda() < cantidadContorno * 0.2) {
            return toPatternEntry(tomarGradoPaleta());
          }
          return note;
        }
        const dado = tiradaDeLaBanda();
        let nuevoGrado = grado;
        if (dado < cantidadContorno * 0.5 && paletaGrados.length > 1) nuevoGrado = tomarGradoPaleta();
        else if (dado < cantidadContorno * 0.62) nuevoGrado = grado + (tiradaDeLaBanda() < 0.5 ? 12 : -12);
        else if (dado < cantidadContorno * 0.72) return null; // aclarar (varía el ritmo)
        if (note !== null && typeof note === 'object') {
          return { ...variarDinamica(note), offset: nuevoGrado };
        }
        return nuevoGrado;
      });
    };

    return {
      guitar: varyMelodico(riff.guitar),
      bass: varyEstable(riff.bass),
      name: riff.name,
    };
  }

  // ============================================
  // FRASES MELÓDICAS ESTRUCTURADAS (Fase 2.3)
  // Antecedente-consecuente, desarrollo de motivos
  // ============================================




  /**
   * Aumenta un motivo (notas más espaciadas)
   * @param {number[]} motif - Array de intervalos
   * @param {number} factor - Factor de aumentación (default 2)
   * @returns {number[]} Motivo aumentado
   */
  function augmentMotif(motif, factor = 2) {
    return motif.map(note => {
      if (note === null) return null;
      return note * factor;
    });
  }

  /**
   * Disminuye un motivo (notas más cercanas)
   * @param {number[]} motif - Array de intervalos
   * @param {number} factor - Factor de disminución (default 0.5)
   * @returns {number[]} Motivo disminuido
   */
  function diminishMotif(motif, factor = 0.5) {
    return motif.map(note => {
      if (note === null) return null;
      return Math.round(note * factor);
    });
  }




  /**
   * Expande una frase de 4 notas a N steps
   */
  function expandPhraseToSteps(phrase, targetSteps) {
    const expanded = new Array(targetSteps).fill(null);
    const notesPerStep = targetSteps / phrase.length;

    phrase.forEach((note, i) => {
      const position = Math.floor(i * notesPerStep);
      expanded[position] = note;
    });

    return expanded;
  }

  /**
   * Encuentra la posición del clímax (nota más alta)
   */
  function findClimaxPosition(phrase) {
    let maxNote = -Infinity;
    let maxPos = 0;

    phrase.forEach((note, i) => {
      if (note !== null && note > maxNote) {
        maxNote = note;
        maxPos = i;
      }
    });

    return maxPos;
  }

  /**
   * Aplica variación sutil a un motivo
   */
  function applySubtleVariation(motif) {
    return motif.map((note, i) => {
      if (note === null) return null;
      // Pequeña variación melódica ocasional
      if (tiradaDeLaBanda() < 0.2) {
        const variation = tiradaDeLaBanda() < 0.5 ? 1 : -1;
        return note + variation;
      }
      return note;
    });
  }


  /**
   * Obtiene solo el patrón de guitarra del riff (compatibilidad)
   */
  function getGuitarRiff(genre, sectionName, forceNew = false) {
    // Jazz NO usa riffs de guitarra (eso es rock/metal). El jazz hace comping de acordes,
    // que lo lleva el sistema de acordes. Sin esto, jazz (ahora género de banda) heredaba
    // los riffs de rock → "rock con instrumentos de jazz".
    if (String(genre || "").toLowerCase() === "jazz") return [];
    const riff = getRiffForSection(genre, sectionName, forceNew);
    return riff.guitar || riff;
  }

  /**
   * Obtiene solo el patrón de bajo del riff
   */
  function getBassRiff(genre, sectionName, forceNew = false) {
    const riff = getRiffForSection(genre, sectionName, forceNew);
    return riff.bass || [];
  }

  if (typeof window !== 'undefined') window.BAND_DRUM_VARIANTS = BAND_DRUM_VARIANTS;

  // Los puentes del repertorio (F4.6): patrones de batería genéricos de banda, en 16 pasos.
  const REPERTORIO_DE_PUENTES = {
    // Golpes y aire: bombo en el 1, caja en el «4 y», nada más — la banda se para y respira.
    'stop-time':      { kick: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0], hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0] },
    // Breakdown: bombo en 1 y 3, charles a negras, sin caja — el suelo sigue, la caja se guarda para la vuelta.
    'bombo-y-charles': { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    // Bombo a negras y sin caja: el empuje que prepara el último estribillo. Charles a negras como los otros dos (12-17): a
    // corcheas el puente tenía los golpes de la estrofa y la canción no bajaba nunca (funkrock stadium y groove-uno 3).
    'bombo-a-negras':  { kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    // Solo de batería (baraja de breaks): el batería se queda solo y rellena — bombo sincopado, caja con fantasmas y charles a corcheas.
    'solo-de-bateria': { kick: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,1,0,0], snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,1], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
  };

  /**
   * La variante de la canción que vive en GENRE_PATTERN_VARIATIONS (la tabla de la electrónica) y no en BAND_DRUM_VARIANTS,
   * encima del patrón de la sección. Devuelve el patrón de la sección tal cual si no hay nada que poner. No se llama en una
   * sección PRESTADA (el turno del piano en el solo de jazz toca el verso: es su respiro; control 11-17, valle 63 → 48 %).
   */
  // LA BATERÍA QUE LA CARA NOMBRA Y NO SONABA (2026-11-16, juez de caras: cumbia con el bombo de cumbia en el 40 %). Las
  // siete caras de latin declaran su variante (cumbia, merengue, guaguancó, bossa…) y todas viven en GENRE_PATTERN_VARIATIONS,
  // la tabla de la electrónica, que este compositor no lee: la canción apuntaba «cumbia» y tocaba el patrón genérico de
  // latin. Cuando la variante la impone la CARA (drumVariant o variantesDeBateria) y no está aquí, se toma de allí, encima
  // del patrón de la sección para las piezas que no nombra. El sorteo de canción no cambia (ver la nota del 11-16 en
  // docs; el 11-17 se activó también el sorteo, ver abajo).
  function conLaVarianteDeLaTablaElectronica(genre, variantePorCancion, variantesDelGenero, seccionDelPatron, base) {
    if (variantePorCancion && variantePorCancion !== 'base' && !(variantesDelGenero && variantesDelGenero[variantePorCancion])) {
      const recetaDeLaCara = (typeof window !== 'undefined' && window.state && window.state.autoComposerSongRecipe) || null;
      const laNombraLaCara = !!recetaDeLaCara && (recetaDeLaCara.drumVariant === variantePorCancion
        || (Array.isArray(recetaDeLaCara.variantesDeBateria) && recetaDeLaCara.variantesDeBateria.includes(variantePorCancion)));
      // …Y LA DEL SORTEO (2026-11-17, el usuario: «activa las variantes de baterías»): jazz, pop, bossa y soul sorteaban por
      // canción nombres de esa tabla (bebop, escobillas, motown, cuatroPorCuatro…) y sonaban siempre al patrón base. Ahora
      // suena también la sorteada; las que solo valen para un tipo de tema (balada, dance-pop sin caja) son `soloPorCara`
      // y solo las toca la cara que las nombra. Reggae, ska y salsa no pasan por aquí: su batería la escribe su idioma.
      const variantesElectronicas = (typeof window !== 'undefined' && (window.GENRE_PATTERN_VARIATIONS || {})[genre]) || {};
      const laVarianteSorteada = variantesElectronicas[variantePorCancion];
      const deLaTablaElectronica = laVarianteSorteada && (laNombraLaCara || !laVarianteSorteada.soloPorCara) ? laVarianteSorteada : null;
      // Solo en el cuerpo de la canción: la intro, el final, el puente y los cortes se quedan con su patrón de sección
      // (el control del 11-16 lo midió: con la variante en todas partes, cumbia y merengue perdían el contraste entre
      // secciones —SIN-RESPIRO—). En el estribillo y el solo el charles se abre: el de la cara MÁS el de la sección.
      const esCuerpo = /^(verse|chorus|solo|pre)/.test(String(seccionDelPatron || ''));
      if (deLaTablaElectronica && base && esCuerpo) {
        const seAbre = /^(chorus|solo)/.test(String(seccionDelPatron || ''));
        const piezas = {};
        // La SORTEADA cambia el esqueleto (bombo, caja, palma) y deja el charles de la sección: en jazz ese charles es el ride
        // «spang-a-lang» de la carta, y con el de la variante el verso se llenaba como el solo (control 11-17: valle de
        // swing 49 → 67 %, de bossa 51 → 74 %, SIN-RESPIRO). La que nombra la cara trae su charles, como desde el 11-16.
        for (const pieza of laNombraLaCara ? ['kick', 'snare', 'hihat', 'clap', 'perc'] : ['kick', 'snare', 'clap', 'perc']) {
          const dibujo = deLaTablaElectronica[pieza];
          if (!Array.isArray(dibujo)) continue;
          piezas[pieza] = (seAbre && pieza === 'hihat' && Array.isArray(base.hihat))
            ? dibujo.map((golpe, paso) => (golpe || base.hihat[paso] ? 1 : 0)) : dibujo;
        }
        base = Object.assign({}, base, piezas);
      }
    }
    return base;
  }

  /**
   * LAS CLAVES DE DOS COMPASES (2026-11-17, carta de jazz:bossa: el cross-stick va en la clave de bossa, c1 0,6,12 · c2 4,10).
   * La frase de batería se monta cada 4 compases desde el patrón del primero, así que una caja que alterna no puede vivir
   * en la variante: se pone aquí, compás a compás, en los impares de la sección. Solo en el cuerpo y nunca sobre un redoble.
   */
  function conLaCajaDelSegundoCompas(genre, drumPattern, sectionInfo) {
    const variante = window.state && window.state.autoComposerSongDrumVariant;
    const segunda = variante && (((window.GENRE_PATTERN_VARIATIONS || {})[genre] || {})[variante] || (BAND_DRUM_VARIANTS[genre] || {})[variante]);
    const cajaDelSegundo = segunda && segunda.snareDelSegundoCompas;
    if (Array.isArray(segunda?.bomboQueCierraElPar)) return conElBomboQueCierraElPar(segunda.bomboQueCierraElPar, drumPattern, sectionInfo);
    if (!Array.isArray(cajaDelSegundo) || !drumPattern || drumPattern._fill || !sectionInfo) return drumPattern;
    if (!/^(verse|chorus|solo|pre)/.test(String(sectionInfo.section || '')) || Number(sectionInfo.barInSection) % 2 !== 1) return drumPattern;
    return { ...drumPattern, snare: cajaDelSegundo.slice() };
  }

  // EL EMPUJE CIERRA EL PAR (2026-12-27, juez: rock powerpop en dos canciones): el estribillo abre como el verso y empuja en el
  // segundo compás de cada dos, hacia el siguiente. Con el empuje en todos, el bombo de la cara no llegaba a la mitad del tema.
  function conElBomboQueCierraElPar(bombo, drumPattern, sectionInfo) {
    if (!drumPattern || drumPattern._fill || !sectionInfo) return drumPattern;
    if (!/^(chorus|solo)/.test(String(sectionInfo.section || '')) || Number(sectionInfo.barInSection) % 2 !== 1) return drumPattern;
    return { ...drumPattern, kick: bombo.slice() };
  }

  /**
   * Obtiene el patrón de batería para la sección
   */
  function getDrumPatternForSection(genre, sectionName, posicionEnLaSeccion) {
    const patterns = DRUM_PATTERNS[genre] || DRUM_PATTERNS.rock;
    // EL PUENTE SIN PATRÓN PROPIO TOCA EL BREAKDOWN, NO EL VERSO (2026-10-01). El plan de arreglo
    // de metal y punk nombra "bridge" y sus tablas solo tienen "breakdown": el puente caía al
    // patrón de verso (en metal, doble bombo y charles a semicorcheas: 28-30 golpes por compás
    // contra 31 del estribillo) y la batería no bajaba nunca — el SIN-RESPIRO que quedaba tras
    // darle plantilla de instrumentos al puente. El breakdown del género es el medio tiempo que
    // ya estaba escrito y no sonaba.
    const seccionDelPatron = (sectionName === 'bridge' && !patterns.bridge && patterns.breakdown) ? 'breakdown' : sectionName;
    let base = patterns[seccionDelPatron] || patterns.verse;
    if (seccionDelPatron === 'bridge' && patterns.bridgeLleno && window.PUENTE_A_MEDIO_TIEMPO === false) base = patterns.bridgeLleno;
    // REPERTORIO DE PUENTES (2026-10-16, PLAN-DIEZ F4.6). El medio tiempo del 10-16 es buen recurso, pero
    // aplicado SIEMPRE es plantilla (auditoría: todos los puentes de rock/pop/hardrock iguales). Un músico tiene
    // varios: el medio tiempo, el stop-time (golpes y aire), el breakdown de bombo y charles sin caja, y el
    // bombo a negras que empuja hacia el último estribillo. Se sortea por canción (estable todo el tema) y el
    // medio tiempo sigue siendo el más probable. Knob: REPERTORIO_DE_PUENTES = false → siempre medio tiempo.
    if (seccionDelPatron === 'bridge' && patterns.bridge && window.REPERTORIO_DE_PUENTES !== false && window.PUENTE_A_MEDIO_TIEMPO !== false) {
      const contadorCancion = Number((typeof state !== 'undefined' && state && state.autoComposerSongCounter) || 0);
      const dado = azarDeMutaciones(genre, contadorCancion, 'puente')();
      const elegido = dado < 0.4 ? 'medio-tiempo' : dado < 0.6 ? 'stop-time' : dado < 0.8 ? 'bombo-y-charles' : 'bombo-a-negras';
      if (elegido !== 'medio-tiempo' && REPERTORIO_DE_PUENTES[elegido]) base = REPERTORIO_DE_PUENTES[elegido];
      // El solo de batería de la baraja de breaks (escenas-ab.js): la banda calla y la batería rellena.
      if (window.BarajaDeBreaks?.tipoDeBreakDeClub?.(genre) === 'solo-de-bateria') base = REPERTORIO_DE_PUENTES['solo-de-bateria'];
      if (typeof state !== 'undefined' && state) state.__puenteElegido = elegido;   // diagnóstico (en state, no en window: el censo no crece)
    }
    // Variante de canción (ver BAND_DRUM_VARIANTS arriba): estable todo el tema.
    const variantePorCancion = (typeof window !== 'undefined' && window.state) ? window.state.autoComposerSongDrumVariant : null;
    const variantesDelGenero = BAND_DRUM_VARIANTS[genre];
    // LA VARIANTE QUE ES UN GESTO, NO UN PATRÓN (2026-11-08, el usuario sobre el «parada y arranque» de rock: el verso
    // entero con medio compás mudo cansa; el silencio es un gancho justo ANTES del estribillo). `alFinalDeLaSeccion: N`
    // solo toca su verso en los N últimos compases de un verso que desemboca en estribillo; el resto, el de siempre.
    const varianteDeLaCancion = variantePorCancion && variantesDelGenero && variantesDelGenero[variantePorCancion];
    const compasesDelGesto = varianteDeLaCancion ? Number(varianteDeLaCancion.alFinalDeLaSeccion) || 0 : 0;
    // Las secciones que la variante no nombra (intro, solo, outro) caían a SU verso —la parada— entera: con el gesto,
    // esas tocan el patrón del género, y el verso solo lleva la parada en su sitio.
    const alFinalDelVersoAntesDelEstribillo = sectionName === 'verse' && posicionEnLaSeccion
      && (Number(posicionEnLaSeccion.bars) || 0) - (Number(posicionEnLaSeccion.barInSection) || 0) <= compasesDelGesto
      && /chorus/.test(String((posicionEnLaSeccion.nextSection || {}).section || ''));
    const gestoFueraDeSitio = compasesDelGesto > 0
      && !alFinalDelVersoAntesDelEstribillo && (sectionName === 'verse' || !varianteDeLaCancion[sectionName]);
    if (!(posicionEnLaSeccion && posicionEnLaSeccion.section && posicionEnLaSeccion.section !== sectionName)) base = conLaVarianteDeLaTablaElectronica(genre, variantePorCancion, variantesDelGenero, seccionDelPatron, base);
    if (variantePorCancion && variantePorCancion !== 'base' && !gestoFueraDeSitio
        && variantesDelGenero && variantesDelGenero[variantePorCancion]) {
      // La variante solo manda en el puente si lo define: su verso no debe pisar el breakdown.
      const dobleBomboDeLaVariante = window.METAL_DOBLE_BOMBO !== false && variantesDelGenero[variantePorCancion].dobleBombo;
      base = (dobleBomboDeLaVariante && (dobleBomboDeLaVariante[sectionName] || dobleBomboDeLaVariante[seccionDelPatron]))
        || variantesDelGenero[variantePorCancion][sectionName]
        || variantesDelGenero[variantePorCancion][seccionDelPatron]
        // …y tampoco pisa el puente propio del género (medido 10-16: el medio tiempo de rock no sonaba con variante).
        || (seccionDelPatron !== sectionName || (sectionName === 'bridge' && patterns.bridge && window.PUENTE_A_MEDIO_TIEMPO !== false)
          ? base : variantesDelGenero[variantePorCancion].verse)
        || base;
    }
    // EL ÚLTIMO ESTRIBILLO ROMPE (2026-11-12, el usuario: «a metal le falta fuerza, violencia; no rompe cuando tiene que
    // romper»). Tras el breakdown, el último estribillo tocaba lo mismo que los anteriores: la llegada no se notaba. En el
    // metal esa vuelta es el doble bombo: los dos pies a semicorcheas, la caja y los platos los de su variante. El doom no:
    // su violencia es el peso, no la velocidad.
    const ultimoEstribilloDeMetal = genre === 'metal' && sectionName === 'chorus' && posicionEnLaSeccion
      && Number(posicionEnLaSeccion.apariciones) > 1 && Number(posicionEnLaSeccion.ordinal) === Number(posicionEnLaSeccion.apariciones)
      && variantePorCancion !== 'doom';
    if (ultimoEstribilloDeMetal) base = { ...base, kick: new Array(16).fill(1) };
    // GROOVE de canción: molde de hihat distinto por canción (ver reroll-song-variation),
    // estable durante el tema → la base de batería no suena igual entre canciones del
    // mismo género. Devuelve copia (no muta la tabla). NUNCA toca kick/snare.
    if (typeof window !== "undefined" && typeof window.applySongGrooveVariation === "function") {
      return window.applySongGrooveVariation(base, genre);
    }
    return base;
  }

  /**
   * Genera un fill de batería para transición
   */
  function generateDrumFill(genre) {
    const fills = DRUM_FILLS[genre] || DRUM_FILLS.rock;
    const fill = fills[Math.floor(tiradaDeLaBanda() * fills.length)];
    if (!fill || typeof fill !== "object") return fill;
    const genreLower = String(genre || "").toLowerCase();
    const enhancedFill = { ...fill };
    // (Sin crash en el compás del fill: va en el 1 del siguiente — ver crashDeEntrada.)
    if (["metal", "punk", "hardcore"].includes(genreLower)) {
      if (!Array.isArray(enhancedFill.tom)) enhancedFill.tom = ["low", null, "mid", "high"];
    }
    if (["blues", "jazz"].includes(genreLower) && !Array.isArray(enhancedFill.ride)) {
      enhancedFill.ride = [true, false, true, true];
    }
    if (["funkrock", "funk"].includes(genreLower) && !Array.isArray(enhancedFill.tom)) {
      enhancedFill.tom = [null, "mid", null, "low"];
    }
    // UN REDOBLE ES DE TOMS (2026-09-14). Ni una sola entrada de DRUM_FILLS declara
    // `tom`, `crash` ni `ride`: los toms los añadía este mismo bloque, y solo para
    // metal/punk/hardcore y funk/funkrock. O sea que en once de los diecinueve géneros
    // de banda —jazz, pop, hardrock, salsa, latin, bossanova, soul, gospel, country,
    // rnb, y los que caen al fallback— el "redoble" era bombo y caja sobre la misma
    // tabla de rock. Una caja sola repicando ES el sonido de una caja de ritmos; lo que
    // hace que un fill suene a persona es que la mano BAJA por los toms.
    // Gesto por familia, en los últimos pasos (el fill entrega al compás siguiente).
    if (!Array.isArray(enhancedFill.tom)) {
      const bajadaAmplia = [null, null, null, null, null, null, null, null,
        null, null, null, null, "high", "mid", "low", "low"];      // rock/pop/country: la bajada clásica
      const bajadaCorta = [null, null, null, null, null, null, null, null,
        null, null, null, null, null, "mid", "low", null];          // soul/rnb/gospel: solo el remate
      const bajadaLatina = [null, null, null, null, null, null, null, null,
        null, null, "high", "high", "mid", null, "low", null];      // salsa/latin: el macho del timbal
      if (["soul", "rnb", "gospel", "bossanova"].includes(genreLower)) {
        enhancedFill.tom = bajadaCorta;
      } else if (["salsa", "latin"].includes(genreLower)) {
        enhancedFill.tom = bajadaLatina;
      } else if (!["reggae", "ska", "jazz", "blues"].includes(genreLower)) {
        // Reggae y ska rematan con rimshot y jazz/blues con el ride: su idioma ya está
        // resuelto más abajo y meterles toms sería disfrazarlos de rock.
        enhancedFill.tom = bajadaAmplia;
      }
    }
    if ((genreLower === "reggae" || genreLower === "ska") && !Array.isArray(enhancedFill.rimshot) && enhancedFill.useRimshot) {
      enhancedFill.rimshot = [true, false, true, true];
    }
    return enhancedFill;
  }

  /**
   * Genera una línea de bajo específica para fills.
   * Mantiene coherencia armónica (root del acorde) y crea anticipación
   * hacia la siguiente sección con crescendo y pickup al final.
   */
  function generateFillBassLine(genre, chordRoot) {
    // Base: root sostenido en beats 1 y 3, con pickup ascendente en los últimos 4 steps
    // Patrón genérico: energía que sube hacia el final del bar
    const base = [
      { offset: 0, velocity: 0.95, octaveShift: -12 }, null, null, null,
      { offset: 0, velocity: 0.80, octaveShift: -12 }, null, null, null,
      { offset: 0, velocity: 0.85, octaveShift: -12 }, null, { offset: 0, velocity: 0.70, octaveShift: -12 }, null,
      { offset: 5, velocity: 0.90, octaveShift: -12 }, null, { offset: 7, velocity: 1.0, octaveShift: -12 }, null,
    ];

    // Variantes por género
    if (genre === "punk" || genre === "metal") {
      // Eighth-note driving para anticipar la explosión siguiente
      return [
        { offset: 0, velocity: 0.95, octaveShift: -12 }, null, { offset: 0, velocity: 0.85, octaveShift: -12 }, null,
        { offset: 0, velocity: 0.95, octaveShift: -12 }, null, { offset: 0, velocity: 0.85, octaveShift: -12 }, null,
        { offset: 0, velocity: 1.0, octaveShift: -12 }, null, { offset: 0, velocity: 0.90, octaveShift: -12 }, null,
        { offset: 0, velocity: 1.0, octaveShift: -12 }, { offset: 0, velocity: 0.85, octaveShift: -12 }, { offset: 7, velocity: 1.0, octaveShift: -12 }, null,
      ];
    }

    if (genre === "reggae" || genre === "ska") {
      // Fill sutil, respetando el espacio
      return [
        null, null, null, { offset: 0, velocity: 0.95, octaveShift: -12 },
        null, null, null, null,
        null, null, null, { offset: 0, velocity: 0.85, octaveShift: -12 },
        null, { offset: 5, velocity: 0.80, octaveShift: -12 }, { offset: 7, velocity: 0.95, octaveShift: -12 }, null,
      ];
    }

    if (genre === "blues") {
      // Walking bass turnaround (V-IV-I-V)
      return [
        { offset: 7, velocity: 0.95, octaveShift: -12 }, null, { offset: 5, velocity: 0.85, octaveShift: -12 }, null,
        { offset: 4, velocity: 0.90, octaveShift: -12 }, null, { offset: 2, velocity: 0.80, octaveShift: -12 }, null,
        { offset: 0, velocity: 0.95, octaveShift: -12 }, null, { offset: -2, velocity: 0.75, octaveShift: -12 }, null,
        { offset: 5, velocity: 0.90, octaveShift: -12 }, null, { offset: 7, velocity: 1.0, octaveShift: -12 }, null,
      ];
    }

    if (genre === "funkrock") {
      // Bass fill sincopado con ghost notes
      return [
        { offset: 0, velocity: 1.0, octaveShift: -12 }, null, { offset: 0, velocity: 0.55, octaveShift: -12 }, null,
        null, { offset: 5, velocity: 0.90, octaveShift: -12 }, null, { offset: 0, velocity: 0.60, octaveShift: -12 },
        null, { offset: 7, velocity: 0.85, octaveShift: -12 }, null, { offset: 5, velocity: 0.75, octaveShift: -12 },
        { offset: 0, velocity: 0.95, octaveShift: -12 }, { offset: 0, velocity: 0.65, octaveShift: -12 }, { offset: 7, velocity: 1.0, octaveShift: -12 }, null,
      ];
    }

    return base;
  }

  /**
   * Determina si debe haber un fill en esta barra
   */
  /**
   * ¿Toca REDOBLE en este compás?
   * ==========================================================================
   * Antes: sí en CUALQUIER cierre de frase de batería, con un cooldown igual al largo
   * de la frase. Como la frase eran 2-4 compases, salía un redoble cada 2-4 — medido en
   * el diario de batería el 2026-09-14: rock 1 cada 4,1 compases, soul 1 cada 3,5 y
   * metal 1 cada 2,3, con 36 crashes en 90 compases. Esa REGULARIDAD es justo lo que el
   * oído llama "caja de ritmos": no es que la batería no varíe (el censo dice que varía
   * más que el techno), es que el adorno llega puntual como un metrónomo.
   *
   * Ahora el redoble se gana el sitio, como en una banda: SIEMPRE al cerrar sección (ahí
   * es donde un baterista remata y crashea), casi siempre al cerrar la frase LARGA de
   * ocho compases, y solo de vez en cuando al cerrar una frase intermedia. Los cierres
   * intermedios no se quedan pelados: `applyClosingVariation` ya les pone su adorno de
   * caja/toms — pequeño, que es lo que un cierre de cuatro compases pide.
   */
  function shouldPlayFill(sectionInfo, elapsedBars) {
    const largoDeFrase = Math.max(2, Number(bandState.drumPhrase?.phraseBars) || 2);
    const cierraFrase = isPhraseEndingBar(elapsedBars);
    const cierraSeccion = !!sectionInfo?.isLastBarOfSection;
    if (!cierraFrase && !cierraSeccion) return false;

    // Cierre de la frase LARGA: la de ocho compases, que es la que el oyente sigue.
    const compasEnSeccion = Math.max(0, Number(sectionInfo?.barInSection) || 0);
    const cierraFraseLarga = cierraFrase && ((compasEnSeccion + 1) % 8 === 0);
    const probabilidad = cierraSeccion ? 1 : (cierraFraseLarga ? 0.8 : 0.22);
    // El descanso mínimo mira a la frase larga, no a la corta: dos redobles separados por
    // tres compases se oyen como un patrón, no como dos decisiones.
    const descansoMinimo = cierraSeccion ? largoDeFrase : Math.max(6, largoDeFrase * 2);
    if (elapsedBars >= bandState.lastFillBar && elapsedBars - bandState.lastFillBar < descansoMinimo) return false;
    // EL AZAR, CON SEMILLA (2026-09-14). Con Math.random dos renders de la MISMA canción
    // —mismo género, misma semilla, mismo songCounter— colocaban los redobles en compases
    // distintos: rompía el enlace reproducible ?g=…&n=… y metía varianza render a render en
    // oido:tanda y los eval, que es justo por donde se han caído varias conclusiones (ver
    // render-estado-anomalo). Hash de (género, compás, canción): misma distribución, mismo
    // resultado dos veces. Si el PRNG no está cargado todavía, el azar de siempre.
    const estadoDelRedoble = (typeof state !== 'undefined' && state) ? state : {};
    const azarDelRedoble = (window.StrudelPatterns
      && typeof window.StrudelPatterns.mulberry32 === 'function'
      && typeof window.StrudelPatterns.hashSeed === 'function')
      ? window.StrudelPatterns.mulberry32(window.StrudelPatterns.hashSeed(
        String(estadoDelRedoble.autoComposerGenre || ''), elapsedBars,
        'band-fill:' + (Number(estadoDelRedoble.autoComposerSongCounter) || 0)))()
      : tiradaDeLaBanda();
    if (azarDelRedoble > probabilidad) return false;
    bandState.lastFillBar = elapsedBars;
    return true;
  }

  /** El compás del solo de batería que toca: el del oyente, el de los cuatros de jazz o el del break de la banda. */
  function compasDelSoloConArco(genre, sectionInfo, turnoDeLaBateria, soloDelOyente) {
    const compasDelTrozo = Math.max(0, Number(sectionInfo.barInSection) || 0);
    return window.SoloDeBateria.compas({
      genero: genre,
      cancion: Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0)),
      turno: turnoDeLaBateria ? Math.floor(compasDelTrozo / 8) : 0,
      compasEnElSolo: soloDelOyente ? soloDelOyente.compasEnElSolo : (turnoDeLaBateria ? compasDelTrozo % 4 : compasDelTrozo),
      largo: soloDelOyente ? soloDelOyente.largo : (turnoDeLaBateria ? 4 : Math.max(2, Number(sectionInfo.bars) || 4)),
    });
  }

  /**
   * Aplica la composición de banda al estado actual
   * Esta es la función principal que se llama desde el ciclo del AutoDJ
   */
  function applyBandComposition(options = {}) {
    const state = window.state || {};
    const genre = String(state.autoComposerGenre || "").toLowerCase();

    if (!isBandGenre(genre)) {
      return null;
    }

    // RELOJ DE POSICIÓN (V3): la sección/acorde vivos se calculaban con elapsedBars
    // (contador de ciclos: mitad de velocidad bajo estrés, origen arbitrario) mientras
    // los clips se generan por clip.startBar (posición real del timeline) → el gate del
    // lead y los volúmenes por sección apuntaban a OTRA sección que la pintada/sonante.
    // Ahora ambos espacios comparten reloj (mismo mod totalBars).
    const elapsedBars = (typeof window.getAutoDjSongPositionBar === "function")
      ? window.getAutoDjSongPositionBar()
      : (safeCall(window.getAutoDjElapsedBars) || 0);
    // Frase y redoble, en el reloj MUSICAL (12-25): elapsedBars retrocede con la ventana y el freno callaba 96 compases (rock 3).
    const compasMusical = window.normalizarCompasAlRelojMusical?.(elapsedBars) ?? elapsedBars;
    const sectionInfo = getCurrentSection(genre, elapsedBars);
    // Detección de ENTRADA de sección por CAMBIO, con tracker PROPIO. Dos razones:
    // (1) con el reloj de posición, el ciclo puede no visitar el bar 0 exacto de la
    // sección (corre cada 2 compases bajo estrés) → isFirstBarOfSection se pierde;
    // (2) el check antiguo (section !== bandState.currentSection) se evaluaba DESPUÉS
    // de que getCurrentChord→getChordProgression ya hubiera actualizado currentSection
    // → forceNewRiff NUNCA disparaba por esta ruta (bug latente).
    const sectionChangedForRiff = sectionInfo.section !== bandState.lastComposedSection;
    bandState.lastComposedSection = sectionInfo.section;
    // ACORDE-MOMENTO (chord-moment.js): el camino VIVO consulta el mismo
    // momento que la función pura — sin esto, el comping en directo seguiría
    // el bucle mientras los clips pisan la submediante (choque de 2 compases).
    const momentoOffset = (typeof window.chordMomentOffsetAtBar === 'function')
      ? window.chordMomentOffsetAtBar(elapsedBars) : null;
    // CADENCIA FORMAL (misma consulta que la ruta pura → banda a una en los cierres).
    const cadenciaOffset = Number.isFinite(momentoOffset) ? null : bandCadenceOffsetAtBar(genre, elapsedBars);
    const chordOffset = Number.isFinite(momentoOffset)
      ? momentoOffset
      : (Number.isFinite(cadenciaOffset)
        ? cadenciaOffset
        : getCurrentChord(genre, sectionInfo.section, sectionInfo.barInSection, sectionInfo));

    // Actualizar modulación armónica según sección actual
    safeCall(window.updateAutoDjKeyModulation, sectionInfo);
    const keyShift = Number(state.autoComposerKeyShift) || 0;

    // Obtener raíz actual (con key shift aplicado)
    const phraseRoot = Number(state.autoComposerPhraseRoot) || 48;
    const currentChordRoot = phraseRoot + chordOffset + keyShift;

    // Actualizar energía según sección
    const targetEnergy = sectionInfo.energy;
    const currentEnergy = Number(state.autoComposerEnergy) || 0.5;
    const smoothedEnergy = currentEnergy + (targetEnergy - currentEnergy) * 0.3;
    state.autoComposerEnergy = clamp(smoothedEnergy, 0, 1);

    // Obtener riff (memorizado o nuevo) — rota en cada ENTRADA real de sección.
    const forceNewRiff = sectionChangedForRiff;
    const riffData = getRiffForSection(genre, sectionInfo.section, forceNewRiff);

    // El riff ahora incluye guitarra y bajo coordinados
    const guitarRiff = riffData.guitar || [];
    let bassRiff = riffData.bass || [];
    const riffName = riffData.name || "unknown";

    // Para compatibilidad, riff sigue siendo el de guitarra
    const riff = guitarRiff;

    // Obtener patrón de batería base para la sección
    // EL BATERISTA BAJA CUANDO SOLEA EL PIANO (2026-10-16, revisión «de músico»: SIN-RESPIRO en jazz
    // 3/3, un solo de 64 compases con la caja comiendo igual detrás del saxo y del piano). En un combo
    // el piano solea más suave: el baterista suelta el comping de caja y vuelve al toque de la cabeza.
    // Mismo reloj que los turnos (combo-solo-turns). Knob: window.JAZZ_PIANO_CON_ESCOBILLAS = false.
    const turnoDelPiano = genre === 'jazz' && sectionInfo.section === 'solo' && window.JAZZ_PIANO_CON_ESCOBILLAS !== false
      && typeof window.ComboSoloTurns?.solistaEnCompas === 'function' && window.ComboSoloTurns.solistaEnCompas(genre, elapsedBars) === 'keys';
    // Y CON EL CONTRABAJO, CASI NADA: el pie del charles en el 2 y el 4 (patrón soloDeBajo).
    const turnoDelContrabajo = genre === 'jazz' && sectionInfo.section === 'solo'
      && typeof window.ComboSoloTurns?.solistaEnCompas === 'function' && window.ComboSoloTurns.solistaEnCompas(genre, elapsedBars) === 'bass';
    const seccionDeLaBateria = turnoDelContrabajo ? 'soloDeBajo' : (turnoDelPiano ? 'verse' : sectionInfo.section);
    // …Y EN SUS CUATROS SOLEA ELLA (2026-11-03, trading fours de combo-solo-turns): el solo de batería del repertorio,
    // con el redoble de la frase de 4 encima. El resto de la banda calla en esos compases (should-track-play).
    const turnoDeLaBateria = genre === 'jazz' && sectionInfo.section === 'solo'
      && typeof window.ComboSoloTurns?.solistaEnCompas === 'function' && window.ComboSoloTurns.solistaEnCompas(genre, elapsedBars) === 'bateria';
    const patronDeLaSeccion = turnoDeLaBateria ? REPERTORIO_DE_PUENTES['solo-de-bateria'] : getDrumPatternForSection(genre, seccionDeLaBateria, sectionInfo);
    // LAS IDEAS DE METAL DEL PLAN (2026-11-12, mazo de metal): el breakdown toca el medio tiempo aplastante y el doble bombo
    // pone los dos pies a semicorcheas, con la caja y los platos de lo que ya sonaba. Mismo compás que chord-moment.
    const ideaDeMetal = genre === 'metal' && window.PlanDeCancion && typeof window.PlanDeCancion.eventoEn === 'function'
      ? window.PlanDeCancion.eventoEn(elapsedBars) : null;
    const basePattern = ideaDeMetal && ideaDeMetal.tipo === 'breakdown' && BAND_DRUM_VARIANTS.metal?.['medio-tiempo']?.verse
      ? BAND_DRUM_VARIANTS.metal['medio-tiempo'].verse
      : (ideaDeMetal && ideaDeMetal.tipo === 'doble-bombo' ? { ...patronDeLaSeccion, kick: new Array(16).fill(1) } : patronDeLaSeccion);
    // FRASE DE 4 BARS: en lugar de reaplicar el mismo pattern cada bar, el band
    // composer genera una frase de 4 bars (base, variante, base, fill) y aplica
    // el bar correspondiente. Evita el "loop recursivo de 1 bar".
    // Con idea de metal, la frase cuenta como otra sección: la caché de frases solo se rehace al cambiar de sección o de
    // ciclo, y la idea cae a mitad de un estribillo (sin esto el patrón nuevo no llegaba a sonar hasta la frase siguiente).
    let drumPattern = getPhraseBarPattern(
      genre,
      basePattern,
      ideaDeMetal && /^(breakdown|doble-bombo)$/.test(ideaDeMetal.tipo) ? seccionDeLaBateria + '·' + ideaDeMetal.tipo : seccionDeLaBateria,
      compasMusical,
      sectionInfo.bars
    );
    drumPattern = conLaCajaDelSegundoCompas(genre, drumPattern, sectionInfo);   // la clave de bossa, de dos compases
    // EL SOLO TIENE ARCO, NO COMPÁS (2026-11-05, el usuario: «sus solos son variados y emocionantes»): en los cuatros de
    // jazz y en el break de solo de la banda, cada compás lo escribe SoloDeBateria —motivo de la canción, desarrollo por
    // los toms, escalada y remate— en vez de repetir el compás fijo del repertorio. El remate es su propio redoble.
    const breakDeSolo = seccionDeLaBateria === 'bridge' && window.BarajaDeBreaks?.tipoDeBreakDeClub?.(genre) === 'solo-de-bateria';
    const soloDelOyente = window.DirigirLaBanda?.soloDeBateria?.() || null;   // …y cuando el oyente le da la palabra (dirigir-la-banda.js, 11-18)
    const soloConArco = Boolean(window.SoloDeBateria) && (turnoDeLaBateria || breakDeSolo || Boolean(soloDelOyente));
    if (soloConArco) drumPattern = compasDelSoloConArco(genre, sectionInfo, turnoDeLaBateria, soloDelOyente);

    const remateDelPuente = soloDelOyente ? null : window.BarajaDeBreaks?.patronDelRemate?.(genre, elapsedBars);   // devuelve a la banda tras el solista a capela (12-28)
    drumPattern = remateDelPuente || drumPattern;
    // Fill explicito de transicion de seccion: tiene prioridad sobre el bar-4 de
    // la frase (fill de transicion real > fill periodico).
    // CRASH DE ENTRADA (2026-08-22): en el 1 del compás SIGUIENTE a un fill y en el primer
    // compás de cada sección — la puerta del estribillo. Antes el crash caía al principio
    // del compás del fill (al revés) y la entrada de sección no tenía ninguno. Fuera de los
    // géneros de platillo discreto (reggae/ska/bossa/jazz: ahí la entrada la marca el ride o
    // el rimshot). Se clona el patrón para no mutar la tabla base.
    const compasTrasFill = bandState.lastFillBar === compasMusical - 1;
    // DOSIS: el fill periódico cae cada 4 compases y con crash en todos salían 19 en 54
    // compases (medido) — un baterista no crashea cada frase del verso. En secciones
    // tranquilas (verso/intro/puente) crashea un fill sí y otro no; en estribillo/solo/final,
    // todos; la entrada de sección, siempre.
    const seccionTranquilaParaCrash = /^(verse|intro|bridge|breakdown|dub)$/.test(String(sectionInfo.section || '').toLowerCase());
    if (compasTrasFill) bandState.fillsDesdeUltimoCrash = (bandState.fillsDesdeUltimoCrash || 0) + 1;
    const crashTrasFill = compasTrasFill && (!seccionTranquilaParaCrash || (bandState.fillsDesdeUltimoCrash % 2 === 0));
    const quiereCrashDeEntrada = (crashTrasFill || sectionChangedForRiff)
      && !/^(reggae|ska|bossanova|jazz|raggamuffin)$/.test(String(genre || '').toLowerCase())
      && drumPattern && typeof drumPattern === 'object';
    if (quiereCrashDeEntrada) {
      drumPattern = { ...drumPattern, crash: Array.isArray(drumPattern.crash) ? drumPattern.crash.slice() : new Array(16).fill(false) };
      while (drumPattern.crash.length < 16) drumPattern.crash.push(false);
      drumPattern.crash[0] = true;
      bandState.ultimoCrashBar = elapsedBars;
      bandState.fillsDesdeUltimoCrash = 0;
    }
    // RIDE EN EL ESTRIBILLO (2026-08-22, manos de baterista). El hi-hat era siempre hi-hat:
    // el ride solo aparecía dentro del compás de cierre, y ADEMÁS del hat. Un baterista que
    // pasa al ride SUELTA el hat con la mano y deja el pie en el 2 y el 4 — es el cambio de
    // color más barato que tiene, y el que hace que un estribillo se ABRA. En estribillo,
    // solo y final: el patrón del hat pasa al ride, el hat queda en el pie (pasos 4 y 12,
    // flojo). Verso/intro/puente siguen en el hat: a la vuelta se nota el cierre. Fuera
    // punk (hats a todo gas es su idioma), reggae/ska (el hat es el skank) y lo latino.
    const seccionDeRide = /^(chorus|solo|final)$/.test(String(sectionInfo.section || '').toLowerCase());
    const generoDeRide = /^(rock|hardrock|grunge|pop|metal|hardcore|blues|soul|country|funkrock|jazz)$/.test(String(genre || '').toLowerCase());
    if (window.RIDE_EN_ESTRIBILLO !== false && seccionDeRide && generoDeRide
        && drumPattern && typeof drumPattern === 'object' && Array.isArray(drumPattern.hihat)) {
      const hat = drumPattern.hihat;
      // A CORCHEAS: el hat del estribillo va a semicorcheas y copiarlo daba 13,7 golpes de
      // ride por compás (medido). Una mano no ridea a semicorcheas; al pasar al ride se ralea.
      const ride = hat.map((on, i) => Boolean(on) && i % 2 === 0);
      const pie = hat.map((_, i) => (i % 16 === 4 || i % 16 === 12));
      const pieVel = hat.map((_, i) => ((i % 16 === 4 || i % 16 === 12) ? 0.38 : 0));
      drumPattern = { ...drumPattern, ride, hihat: pie, hihatVelocity: pieVel };
      bandState.enRide = true;
    } else {
      bandState.enRide = false;
    }
    const needsFill = !soloConArco && !remateDelPuente && shouldPlayFill(sectionInfo, compasMusical);
    if (needsFill) {
      // `_fill`: el redoble lo escribe la banda; el groove aprendido no lo convierte en backbeat (11-05).
      drumPattern = { ...generateDrumFill(genre), _fill: true };
      const fillBass = generateFillBassLine(genre, currentChordRoot);
      riffData.bass = fillBass;
      // FIX 2026-08-17: `bassRiff` se capturaba ANTES de este punto, así que el fill
      // de bajo se generaba y se tiraba — lo publicado seguía siendo el riff normal.
      bassRiff = fillBass;
      // Invalidar frase para que el proximo bar regenere (post-transicion) desde base
      bandState.drumPhrase.bars = null;
      bandState.drumPhrase.phraseBars = 0;
      bandState.drumPhrase.startBarAbs = -1;
    }
    // LA VUELTA DE BLUES QUE BAJA (vuelta-que-baja.js: por qué va aquí, tras la frase de cuatro y el relleno, en su cabecera).
    drumPattern = window.VueltaQueBaja?.bateria?.(genre, sectionInfo) || drumPattern;
    // CARA SIN BATERÍA (bluegrass, 2026-09-24): el compás se vacía ENTERO, después del redoble y del
    // platillo de entrada, que si no seguirían entrando. Ver BAND_DRUM_VARIANTS.country['sin-bateria'].
    if (window.state && window.state.autoComposerSongDrumVariant === 'sin-bateria') {
      const vacio = new Array(16).fill(0);
      drumPattern = { kick: vacio.slice(), snare: vacio.slice(), hihat: vacio.slice(), clap: vacio.slice() };
    }

    // EL CUERPO DEL BATERISTA (2026-08-22): dos manos y dos pies. Un paso puede pedir hat +
    // caja + crash (tres golpes de mano) o hat + caja + tom: nadie lo toca. Regla: como mucho
    // DOS golpes de mano por paso (bombo y hat de pie no cuentan). Cuando sobran, se cae
    // primero el hat/ride (la mano del hat es la que se mueve al crash o al tom — es lo que
    // hace un baterista real), luego el clap, luego el tom; caja y crash mandan. Además, en
    // el primer compás de sección el backbeat lleva FLAM (gracia 25 ms antes): la entrada
    // pesa. Knobs: DRUMMER_LIMBS=false, SNARE_FLAM=false.
    if (drumPattern && typeof drumPattern === 'object') {
      const manos = ['crash', 'snare', 'tom', 'clap', 'ride', 'hihat'];   // prioridad: los primeros se quedan
      const pat = { ...drumPattern };
      for (let i = 0; i < 16; i += 1) {
        const activas = manos.filter((m) => Array.isArray(pat[m]) && pat[m][i]);
        for (const m of activas.slice(2)) {                 // la 3ª mano y siguientes no existen
          if (pat[m] === drumPattern[m]) pat[m] = pat[m].slice();   // copia al escribir: no mutar la tabla base
          pat[m][i] = (m === 'tom') ? null : false;
        }
      }
      drumPattern = pat;
    }
    {
      const flamSteps = new Array(16).fill(false);
      if (sectionChangedForRiff && drumPattern && Array.isArray(drumPattern.snare)
          && !/^(reggae|ska|jazz|bossanova|raggamuffin)$/.test(String(genre || '').toLowerCase())) {
        for (const i of [4, 12]) if (drumPattern.snare[i]) flamSteps[i] = true;   // el backbeat de entrada
      }
      state.snareFlamSteps = flamSteps;
    }
    // DIARIO DE BATERÍA (2026-08-22, lo lee el snapshot): compás, sección, si fue fill, crash
    // en el 1 y golpes de ride. El rastro general de batería apunta un compás de cada ocho —
    // no sirve para ver "el compás siguiente al fill".
    {
      const diario = Array.isArray(state.autoComposerBandDrumLog) ? state.autoComposerBandDrumLog : [];
      const rideHits = Array.isArray(drumPattern && drumPattern.ride) ? drumPattern.ride.filter(Boolean).length : 0;
      const hatHits = Array.isArray(drumPattern && drumPattern.hihat) ? drumPattern.hihat.filter(Boolean).length : 0;
      let maxManos = 0;
      for (let i = 0; i < 16; i += 1) {
        const n = ['crash', 'snare', 'tom', 'clap', 'ride', 'hihat'].filter((m) => Array.isArray(drumPattern && drumPattern[m]) && drumPattern[m][i]).length;
        if (n > maxManos) maxManos = n;
      }
      diario.push({ bar: elapsedBars, seccion: sectionInfo.section, fill: !!needsFill,
        crash0: !!(drumPattern && Array.isArray(drumPattern.crash) && drumPattern.crash[0]), ride: rideHits, hat: hatHits,
        maxManos, flam: Array.isArray(state.snareFlamSteps) && state.snareFlamSteps.some(Boolean) });
      state.autoComposerBandDrumLog = diario.slice(-128);
    }
    bandState.arcoDeLaBateria = { genero: genre, pasos: arcoDeLaBateria(sectionInfo) };
    // Guardar estado de la banda
    bandState.currentSectionIndex = sectionInfo.index;
    bandState.currentSectionBar = sectionInfo.barInSection;

    // Aplicar cadena de mastering coherente con género + energía de sección
    if (typeof window.applyAutoDjMastering === 'function') {
      try {
        const sectionPhaseMap = {
          intro: 'intro', verse: 'groove', prechorus: 'build',
          chorus: 'peak', bridge: 'break', breakdown: 'break',
          dub: 'break', solo: 'peak', final: 'final', outro: 'outro',
        };
        const phase = sectionPhaseMap[sectionInfo.section] || 'groove';
        window.applyAutoDjMastering({
          genre,
          phase,
          intensity: smoothedEnergy,
          force: sectionInfo.isFirstBarOfSection,
        });
      } catch (err) {
        window.RedDeFallos?.anotar(err, 'band-composer.js · applyBandComposition');
        // silencioso: mastering no debe romper composición
      }
    }

    // Modo del lead en esta sección: fuente ÚNICA en SectionOrchestration
    // ('off' | 'riff' | 'melody'). Reemplaza el antiguo hardcode
    // ['chorus','solo','bridge'] + instruments.includes('guitar-lead'). Ahora la
    // regla (qué secciones llevan melodía desarrollada vs riff vs silencio) vive
    // en un solo sitio y la comparten band-composer, run-bar y refresh-managed-clip-midi.
    const leadMode = window.SectionOrchestration
      ? window.SectionOrchestration.resolveLeadMode(sectionInfo)
      : (['chorus', 'solo', 'bridge'].includes(sectionInfo.section)
          && Array.isArray(sectionInfo.instruments)
          && sectionInfo.instruments.includes('guitar-lead') ? 'melody' : 'off');
    let leadMelody = null;

    // Solo se genera melodía DESARROLLADA en modo 'melody'. El lead REAL del clip
    // siempre lo compone el SymbolicComposer (refresh-managed-clip-midi), no el
    // guitarRiff del template: el lead DIVERGE de la rítmica por diseño (no la
    // dobla). En 'riff' la frase del lead se ADELGAZA (presente pero no
    // protagonista); en 'off' calla.
    // RUTA MUERTA eliminada: generateLeadMelody (→ generateStructuredPhrase) computaba una
    // melodía de lead rica CADA compás y se DESCARTABA — el único lector de
    // autoComposerBandLeadMelody (set-enabled.js) lo pone a null, y result.leadMelody/
    // hasStructuredMelody no tienen consumidores. El lead REAL lo compone SymbolicComposer
    // (refresh-managed-clip-midi). Se deja de invocar para no malgastar CPU por compás;
    // leadMelody se queda en null y los null-guards de abajo lo manejan.

    // Publicar bassRiff y leadMelody en state para que el sync de clips pueda consumirlos.
    // Antes se devolvían en bandResult pero app.js solo leía guitarRiff, perdiéndolos.
    // leadMelody viene como objeto {guitar: [...], bass, name, isStructured}; extraemos
    // el array de notas para que el sync lo trate uniforme con bassRiff.
    const stateRef = window.state || {};
    // bassRiff: el escritor unificado lo usa SOLO como fallback de bajo; la línea de
    // bajo VIVA la compone generateBassLineForClip (bass-line-generator.js), no este
    // template. leadMelody: array de notas para el sync de clips (el lead diverge de
    // la rítmica por diseño — no dobla el guitarRiff).
    stateRef.autoComposerBandBassRiff = bassRiff;
    stateRef.autoComposerBandLeadMelody = (leadMelody && Array.isArray(leadMelody.guitar))
      ? leadMelody.guitar
      : (Array.isArray(leadMelody) ? leadMelody : null);
    // (Eliminado autoComposerBandGuitarRiff: se publicaba pero NUNCA tuvo lectores
    //  funcionales — estado muerto. El lead viene de SymbolicComposer y la rítmica
    //  se compone desde su propio pattern en refresh-managed-clip-midi.)
    stateRef.autoComposerBandChordRoot = currentChordRoot;

    // Publicar offset (pc 0..11) y simbolo romano del acorde actual.
    // TRAZA del grado del acorde (corregido 08-28: el comentario viejo prometía
    // consumidores que nunca existieron). La autoridad viva son BandChordSymbol/
    // Quality + chordRootPerBar; este campo lo registra SessionLedger por compás.
    const scaleName = String(state.autoComposerScale || 'minor').toLowerCase();
    const modeIsMinor = /minor|phrygian|dorian/i.test(scaleName);
    const chordOffsetPc = ((Number(chordOffset) || 0) % 12 + 12) % 12;
    const ROMAN_SYMBOLS_MAJOR = {0:'I',1:'bII',2:'ii',3:'bIII',4:'iii',5:'IV',6:'#IV',7:'V',8:'bVI',9:'vi',10:'bVII',11:'vii'};
    const ROMAN_SYMBOLS_MINOR = {0:'i',1:'bII',2:'ii',3:'III',4:'iii',5:'iv',6:'bV',7:'V',8:'VI',9:'vi',10:'VII',11:'vii'};
    stateRef.autoComposerBandChordOffset = chordOffsetPc;
    // Calidades forzadas de la progresión vigente (dominantes secundarias), por offset, y la
    // del acorde actual. Las lee calidadForzadaDeAcorde (abajo) desde los constructores de acorde.
    const calidadesVigentes = (bandState.currentProgression && bandState.currentProgression.calidades) || null;
    stateRef.autoComposerBandChordQualities = calidadesVigentes;
    stateRef.autoComposerBandProgression = Array.isArray(bandState.currentProgression) ? bandState.currentProgression.slice() : null;
    stateRef.autoComposerBandChordQuality = (calidadesVigentes && calidadesVigentes[chordOffsetPc]) || null;
    const simbolo = (modeIsMinor ? ROMAN_SYMBOLS_MINOR : ROMAN_SYMBOLS_MAJOR)[chordOffsetPc] || null;
    stateRef.autoComposerBandChordSymbol = (simbolo && stateRef.autoComposerBandChordQuality === 'dom7')
      ? simbolo.toUpperCase() + '7' : simbolo;
    stateRef.autoComposerBandSection = sectionInfo.section;
    // Los roles que la sección declara de verdad (con el VERSE_LIFT ya aplicado): la política de colchón
    // los consulta para no callar las cuerdas del arco escrito a mano (ver cuerdasDeLaEstructura).
    const rolesDeLaSeccion = window.SectionOrchestration?.rolesPresentInSection?.(sectionInfo);
    stateRef.autoComposerBandSectionRoles = rolesDeLaSeccion ? { genero: String(genre || ''), roles: [...rolesDeLaSeccion] } : null;
    // TRAZA del modo del lead ('melody'/'riff'/'off') — corregido 08-28: el comentario
    // viejo prometía un consumidor ("lo silencia run-bar") que NUNCA existió. La
    // autoridad VIVA es resolveLeadMode en section-orchestration (volúmenes por
    // sección); este campo es observabilidad: lo registra SessionLedger por compás.
    stateRef.autoComposerBandLeadMode = leadMode;

    return {
      genre,
      section: sectionInfo.section,
      sectionInfo,
      chordRoot: currentChordRoot,
      chordOffset,
      riff,           // Guitarra (compatibilidad)
      guitarRiff,     // Guitarra explícito
      bassRiff,       // Bajo coordinado con guitarra
      bassLine: bassRiff, // Alias para compatibilidad
      leadMelody,     // Melodía estructurada para lead (nuevo)
      riffName,
      drumPattern,
      energy: smoothedEnergy,
      instruments: sectionInfo.instruments,
      isTransition: sectionInfo.isLastBarOfSection,
      isFill: needsFill,
      // ENTRADA real de sección (tracker robusto): consumir esto en vez de
      // isFirstBarOfSection, que puede no visitarse (el ciclo corre cada 2 compases).
      sectionChanged: sectionChangedForRiff,
      hasStructuredMelody: !!leadMelody,
    };
  }

  /**
   * Resetea el estado de la banda (nueva canción)
   */
  function resetBandState() {
    bandState.currentSectionIndex = 0;
    bandState.currentSectionBar = 0;
    bandState.memorizedRiffs = {};   // TODAS las secciones se memorizan ahora (no solo verse/chorus/bridge)
    bandState.sectionEntryCount = {};   // el contador de rotación de riffs se filtraba entre canciones/géneros
    bandState.currentProgression = null;
    bandState.currentChordIndex = 0;
    bandState.currentChordMutations = null;
    bandState.progresionesPorSeccion = null;   // la canción nueva sortea (con su semilla) las progresiones de sus secciones
    bandState.songStartBar = safeCall(window.getAutoDjElapsedBars) || 0;
    bandState.lastComposedSection = null;
    bandState.lastFillBar = -999;
    bandState.cachedDrumPattern = null;
    bandState.cachedBassLine = null;
  }

  /**
   * Obtiene información sobre el estado actual de la banda
   */
  function getBandComposerStatus() {
    const state = window.state || {};
    const genre = String(state.autoComposerGenre || "").toLowerCase();

    if (!isBandGenre(genre)) {
      return { active: false };
    }

    const elapsedBars = (typeof window.getAutoDjSongPositionBar === "function")
      ? window.getAutoDjSongPositionBar()
      : (safeCall(window.getAutoDjElapsedBars) || 0);
    const sectionInfo = getCurrentSection(genre, elapsedBars);

    return {
      active: true,
      genre,
      section: sectionInfo.section,
      barInSection: sectionInfo.barInSection,
      totalBarsInSection: sectionInfo.bars,
      energy: sectionInfo.energy,
      nextSection: sectionInfo.nextSection?.section,
      hasMemorizedRiffs: {
        verse: !!bandState.memorizedRiffs.verse,
        chorus: !!bandState.memorizedRiffs.chorus,
        bridge: !!bandState.memorizedRiffs.bridge,
      },
    };
  }

  /**
   * Convierte un riff de banda a notas MIDI para el clip
   */
  function riffToClipNotes(riff, rootMidi, options = {}) {
    const {
      velocity = 0.85,
      // Duración en "steps" del secuenciador (no segundos). El scheduler
      // multiplica por stepDur (60/BPM/4) con clamp min 0.3s. Para que la
      // duración sea perceptible diferente debe ser ≥ 2.4 steps.
      duration = 2.6,
      octaveShift = 0,
    } = options;

    // LA NOTA SUENA HASTA LA SIGUIENTE (2026-10-17, el usuario sobre el rock: «notas cortas, ti-ri-ti-ti»). Con 2,6
    // pasos fijos cada golpe del riff se cortaba antes del siguiente y el riff sonaba picoteado; una guitarra de rock
    // deja sonar el acorde hasta que lo pisa el siguiente (salvo palm mute, que es otra cosa). Duración = hueco hasta
    // el siguiente golpe (entre 2,6 y 8 pasos), con un pelo de aire. Knob: RIFF_SOSTENIDO = false → 2,6 fijo.
    const sostener = window.RIFF_SOSTENIDO !== false && options.sostener !== false;
    return riff.map((note, step) => {
      if (note === null) return null;

      const midi = rootMidi + (note.offset || 0) + (note.octaveShift || octaveShift);
      const vel = (note.velocity || 1) * velocity;
      let hastaLaSiguiente = duration;
      if (sostener && !note.duration) {
        let siguiente = step + 1;
        while (siguiente < riff.length && riff[siguiente] === null) siguiente += 1;
        hastaLaSiguiente = clamp((siguiente < riff.length ? siguiente - step : riff.length - step) - 0.25, 2.6, 8);
      }

      return {
        midi: clamp(midi, 24, 96),
        velocity: clamp(vel, 0.2, 1.2),
        duration: note.duration || hastaLaSiguiente,
      };
    });
  }

  // EL ARCO DE LA CANCIÓN EN LAS MANOS (2026-11-05, el usuario: «un batería de verdad sabe cuándo reventar y cuándo
  // respirar; las nuestras siempre suenan parecido de intensidad»). Medido en vivo con dinamica-de-bateria (25 géneros
  // × 300 s): cada vuelta de una sección se tocaba IGUAL que la anterior —hardrock 20/19/21 en sus tres estribillos,
  // country 17/16/17, rnb 11/11/11, punk 50/50/50— y dentro de la sección, plano. El contraste verso↔estribillo ya
  // existía (de sobra: saltos de 2-10 dB por bloque frente a 0,5-1 en Groove MIDI); lo que faltaba es la historia: un
  // baterista guarda en el primer verso, va más metido en el segundo, se suelta en el último estribillo, y en los dos
  // compases que llevan al estribillo empuja. Devuelve un factor de fuerza por paso para los 16 del compás.
  function arcoDeLaBateria(sectionInfo) {
    const pasos = new Array(16).fill(1);
    if (!sectionInfo || !sectionInfo.section) return pasos;
    const seccion = String(sectionInfo.section).toLowerCase();
    const vuelta = Math.max(1, Number(sectionInfo.ordinal) || 1);
    const apariciones = Math.max(vuelta, Number(sectionInfo.apariciones) || vuelta);
    const esEstribillo = /^(chorus|final)$/.test(seccion);
    let base = 1;
    if (/^verse$/.test(seccion)) base = vuelta === 1 ? 0.86 : (vuelta === 2 ? 0.94 : 0.98);
    else if (esEstribillo) base = (vuelta === apariciones && apariciones > 1) || seccion === 'final' ? 1.08 : (vuelta === 1 ? 0.95 : 1.0);
    else if (/^(intro|bridge|breakdown|dub|outro)$/.test(seccion)) base = 0.9;
    // Dentro de la sección el baterista se va metiendo: +6 % del primer compás al último.
    const compases = Math.max(1, Number(sectionInfo.bars) || 1);
    const enLaSeccion = Math.max(0, Number(sectionInfo.barInSection) || 0);
    const metido = compases > 1 ? 0.06 * (enLaSeccion / (compases - 1)) : 0;
    // La subida al estribillo: los dos últimos compases antes de un chorus/solo/final crecen paso a paso (−8 % → +14 %).
    const siguiente = String(sectionInfo.nextSection?.section || '').toLowerCase();
    const llevaAlPico = /^(chorus|solo|final)$/.test(siguiente) && siguiente !== seccion && enLaSeccion >= compases - 2;
    for (let paso = 0; paso < 16; paso += 1) {
      let factor = base * (1 + metido);
      if (llevaAlPico) {
        const avance = ((enLaSeccion - (compases - 2)) * 16 + paso) / 31;
        factor *= 0.92 + 0.22 * avance;
      }
      pasos[paso] = factor;
    }
    return pasos;
  }

  // EL ARCO (arcoDeLaBateria): lo último que pasa por la fuerza de bombo, caja y charles, después del groove aprendido
  // y de la variación — el compás que llega a applyBandDrumPattern es el que suena. El solo de batería lleva su propio
  // arco. Solo si lo compuso la banda para ESTE género: otros escritores de la rejilla (club, sección) no heredan el de
  // otra canción. Y solo lo reescrito en esta llamada: multiplicar lo que quedó del compás anterior lo acumularía (el
  // mismo bug que «EL GROOVE NO SE ACUMULA»).
  function aplicarArcoDeLaBateria(drumPattern, genre, state) {
    const arcoGuardado = bandState.arcoDeLaBateria;
    if (!arcoGuardado || drumPattern._solo || arcoGuardado.genero !== (genre || state.autoComposerGenre)) return;
    for (const pieza of ['kick', 'snare', 'hihat']) {
      const fuerzas = state.patternVelocities[pieza];
      if (!Array.isArray(fuerzas) || !drumPattern[pieza] || !state.patterns[pieza] || state.lockedTracks?.has(pieza)) continue;
      for (let i = 0; i < 16; i++) if (fuerzas[i] > 0) fuerzas[i] = Math.min(1.25, fuerzas[i] * arcoGuardado.pasos[i]);
    }
  }

  /**
   * Aplica el patrón de batería de banda al estado
   * Incluye velocidades para humanización (ghost notes, acentos)
   */
  function applyBandDrumPattern(drumPattern, genre) {
    const state = window.state || {};
    if (!state.patterns) return;
    // LA CLAVE MANDA EN LA RITMICA DE SALSA (clave-grid.js): el compás es el mismo que calcula run-bar para este ciclo.
    const pasoDelCompas = Number.isFinite(Number(state.autoComposerTransportAbsoluteStep)) ? Number(state.autoComposerTransportAbsoluteStep) : (Number(state.playbackStepCounter) || 0);
    drumPattern = window.getClaveStepsAtBar?.bateriaConLaClave?.(drumPattern, genre || state.autoComposerGenre, Math.floor(Math.max(0, pasoDelCompas) / 16)) || drumPattern;

    // Asegurar que patternVelocities existe
    if (!state.patternVelocities) {
      state.patternVelocities = {
        kick: new Array(64).fill(1),
        snare: new Array(64).fill(1),
        hihat: new Array(64).fill(1),
        clap: new Array(64).fill(1),
        bass: new Array(64).fill(1),
      };
    }

    // Obtener velocidades del patrón o de DRUMMER_PATTERNS como fallback
    const currentGenre = genre || state.autoComposerGenre || 'rock';
    const drummerPatterns = window.DRUMMER_PATTERNS?.[currentGenre] || window.DRUMMER_PATTERNS?.rock;
    // LOS ADORNOS NO SE PRESTAN (2026-09-24, oído: «en country la batería va a otro ritmo»). Seis
    // géneros de banda no tienen entrada en DRUMMER_PATTERNS —country, soul, gospel, rnb, salsa y
    // bossanova— y caían al de ROCK. Para las velocidades da igual (son acentos genéricos), pero de
    // ahí salían también los adornos, porque su patrón no los declara: `tom` de rock en los pasos
    // 13-15 = un redoble de rock al final de CADA compás (grabado con el arnés en country), el crash
    // en el 1 y el charles abierto del paso 14. Los adornos salen del patrón propio del género o de
    // ninguno; los redobles de verdad siguen llegando por el fill (enhanceFillForGenre).
    const adornosDelBaterista = window.DRUMMER_PATTERNS?.[currentGenre] || null;

    // Helper para obtener velocidad con fallback
    const getVelocityArray = (patternVel, drummerVel, fallbackValue = 1.0) => {
      if (patternVel && patternVel.length >= 16) return patternVel;
      if (drummerVel && drummerVel.length >= 16) return drummerVel;
      return new Array(16).fill(fallbackValue);
    };

    // Aplicar kick
    if (drumPattern.kick && state.patterns.kick && !state.lockedTracks?.has("kick")) {
      const kickVelocities = getVelocityArray(drumPattern.kickVelocity, drummerPatterns?.kickVelocity);
      for (let i = 0; i < 16; i++) {
        state.patterns.kick[i] = Boolean(drumPattern.kick[i]);
        // Aplicar velocidad: 0 si no hay hit, valor de velocidad si hay hit
        state.patternVelocities.kick[i] = drumPattern.kick[i] ? kickVelocities[i] || 1.0 : 0;
      }
      safeCall(window.syncPatternToBank, "kick");
    }

    // Aplicar snare
    if (drumPattern.snare && state.patterns.snare && !state.lockedTracks?.has("snare")) {
      const snareVelocities = getVelocityArray(drumPattern.snareVelocity, drummerPatterns?.snareVelocity);
      for (let i = 0; i < 16; i++) {
        state.patterns.snare[i] = Boolean(drumPattern.snare[i]);
        state.patternVelocities.snare[i] = drumPattern.snare[i] ? snareVelocities[i] || 1.0 : 0;
      }
      safeCall(window.syncPatternToBank, "snare");
    }

    // Aplicar hihat
    if (drumPattern.hihat && state.patterns.hihat && !state.lockedTracks?.has("hihat")) {
      const hihatVelocities = getVelocityArray(drumPattern.hihatVelocity, drummerPatterns?.hihatVelocity);
      for (let i = 0; i < 16; i++) {
        state.patterns.hihat[i] = Boolean(drumPattern.hihat[i]);
        state.patternVelocities.hihat[i] = drumPattern.hihat[i] ? hihatVelocities[i] || 1.0 : 0;
      }
      safeCall(window.syncPatternToBank, "hihat");
    }

    aplicarArcoDeLaBateria(drumPattern, genre, state);

    // Aplicar hihatOpenness (reggae open hats, blues open/closed mezcla, etc.)
    // Antes: se perdia. Ahora se copia a state.hihatOpenness para que triggerHat lo lea.
    const patternOpenness = drumPattern.hihatOpenness || adornosDelBaterista?.hihatOpenness;
    if (Array.isArray(patternOpenness) && state.hihatOpenness) {
      for (let i = 0; i < 16; i++) {
        const value = Number(patternOpenness[i]);
        state.hihatOpenness[i] = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
      }
    }

    // Aplicar rimshot (reggae one-drop, blues cross-stick, etc.)
    // state.snareRimshot es leido por track-step-trigger.js y triggerSnare(options.rimshot).
    const patternRimshot = drumPattern.rimshot || adornosDelBaterista?.rimshot;
    if (Array.isArray(patternRimshot)) {
      if (!state.snareRimshot) state.snareRimshot = new Array(64).fill(false);
      for (let i = 0; i < 16; i++) {
        state.snareRimshot[i] = Boolean(patternRimshot[i]);
      }
    }

    // Aplicar crash/ride cymbals (rock/metal/chorus accents). state.crashSteps
    // y state.rideSteps son leidos por scheduleNote y disparan triggerCrashCymbal
    // y triggerRideCymbal en los steps marcados.
    // LOS ADORNOS DEL BATERISTA NO SON DE CADA COMPÁS (2026-10-22, el usuario: «cuando empieza el motor a andar
    // siempre suena super mal»; leído con el lector `arranque` en rock: crash1 y tom3 en los 20 primeros compases).
    // DRUMMER_PATTERNS.rock/metal/funkrock traen crash en el 1 y un fill de toms en los tres últimos dieciseisavos, y
    // aquí servían de RELLENO para todo compás cuyo patrón no trajera los suyos: un baterista crasheando y rellenando
    // cada compás, y en la intro —solo bajo y batería— eso es TODO lo que se oye. El crash ya lo dosifica el crash
    // de entrada (tras fill y en la puerta de sección, más arriba) y los toms los traen los fills de DRUM_FILLS.
    // Knob: BATERIA_ADORNOS_CADA_COMPAS = true vuelve al relleno de siempre.
    const adornosCadaCompas = window.BATERIA_ADORNOS_CADA_COMPAS === true;
    const patternCrash = drumPattern.crash || (adornosCadaCompas ? adornosDelBaterista?.crash : null);
    if (Array.isArray(patternCrash)) {
      if (!state.crashSteps) state.crashSteps = new Array(64).fill(false);
      for (let i = 0; i < 16; i++) {
        state.crashSteps[i] = Boolean(patternCrash[i]);
      }
    } else if (state.crashSteps) {
      // Sin pattern de crash para este bar — limpiar steps anteriores.
      for (let i = 0; i < 16; i++) state.crashSteps[i] = false;
    }

    const patternRide = drumPattern.ride || adornosDelBaterista?.ride;
    if (Array.isArray(patternRide)) {
      if (!state.rideSteps) state.rideSteps = new Array(64).fill(false);
      for (let i = 0; i < 16; i++) {
        state.rideSteps[i] = Boolean(patternRide[i]);
      }
    } else if (state.rideSteps) {
      for (let i = 0; i < 16; i++) state.rideSteps[i] = false;
    }

    // Toms (rock fills, metal gallops, funkrock transitions). Pattern values:
    //   - null/0/false: no hit
    //   - 1 / "mid": tom medio
    //   - "low": floor tom
    //   - "high": rack tom agudo
    // state.tomSteps[i] = tipo string o false.
    const patternTom = drumPattern.tom || (adornosCadaCompas ? adornosDelBaterista?.tom : null);
    if (Array.isArray(patternTom)) {
      if (!state.tomSteps) state.tomSteps = new Array(64).fill(null);
      for (let i = 0; i < 16; i++) {
        const v = patternTom[i];
        if (!v) {
          state.tomSteps[i] = null;
        } else if (typeof v === "string") {
          state.tomSteps[i] = v;
        } else {
          state.tomSteps[i] = "mid";
        }
      }
    } else if (state.tomSteps) {
      for (let i = 0; i < 16; i++) state.tomSteps[i] = null;
    }
    // LOS TOMS CON SU FUERZA (2026-11-05): el solo trae tomVelocity; sin ella, el 0,9 de siempre (null).
    if (!state.tomVelocities) state.tomVelocities = new Array(64).fill(null);
    for (let i = 0; i < 16; i++) {
      const fuerzaDelTom = Array.isArray(drumPattern.tomVelocity) ? Number(drumPattern.tomVelocity[i]) : NaN;
      state.tomVelocities[i] = Number.isFinite(fuerzaDelTom) && fuerzaDelTom > 0 ? fuerzaDelTom : null;
    }

    // Aplicar groove timing si está disponible
    // EL GROOVE NO SE ACUMULA (2026-09-06, sonda de radio en hardtechno: velocidades del
    // kick 1,46 en los pasos 0-15 y 3,85 / 14,67 / 25,91 / 45,91 en los 16-63, creciendo en
    // cada corrida; el kick entraba siempre al tope del clamp, sin dinámica, con la banda sub
    // picando a +2,5 dB). Arriba se reescriben solo los 16 primeros pasos y aquí se
    // multiplicaba el groove sobre los 64 en CADA llamada: los pasos 16-63 subían ×1,1 por
    // vuelta sin tope (1,1^34 = 25,9). El groove se aplica sobre la base recién escrita —los
    // 16 primeros pasos repetidos— y se acota como en apply-genre-immediate.
    if (typeof window.applyGrooveToVelocities === 'function') {
      const conGroove = (pista) => {
        const rejilla = state.patternVelocities[pista];
        if (!Array.isArray(rejilla)) return rejilla;
        const base = rejilla.map((valor, i) => (i < 16 ? valor : rejilla[i % 16]));
        const salida = window.applyGrooveToVelocities(base, currentGenre);
        return Array.isArray(salida) ? salida.map((v) => (v === 0 ? 0 : Math.max(0.2, Math.min(1.6, Number(v) || 1)))) : rejilla;
      };
      state.patternVelocities.kick = conGroove('kick');
      state.patternVelocities.snare = conGroove('snare');
      state.patternVelocities.hihat = conGroove('hihat');
    }

    // CELTA: reemplaza el patrón de batería por defecto (caótico para celta) por un BODHRÁN
    // idiomático según el tipo de tonada (jig 6/8 / reel 4/4 / polca oom-pah). Limpio y sin
    // backbeat de rock; el "tipper" lleva la subdivisión. Encaja con el lead/bajo (que en jig
    // van 6/8). Se autogestiona por género/receta.
    if (typeof window.applyCeltaDrums === 'function') window.applyCeltaDrums(state);
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const BandComposerModule = {
    // Detección
    isBandGenre,
    BAND_GENRES,

    // Estructura
    getSongStructure,
    getCurrentSection, nombreDeLaSeccion: mapArrangementSectionName,
    SONG_STRUCTURES,

    // Acordes
    getChordProgression,
    getCurrentChord,
    getBandChordOffsetForBar,
    calidadDeFuera,
    cambiosDeFuera,
    getBandSecondHalfOffsetForBar,
    CHORD_PROGRESSIONS,

    // Riffs
    getRiffForSection,
    riffToClipNotes,
    RIFF_TEMPLATES,

    // Frases melódicas estructuradas (nuevo)
    MELODIC_PHRASE_TEMPLATES,
    GENRE_PHRASE_TYPE,

    // Desarrollo de motivos (nuevo)
    augmentMotif,
    diminishMotif,

    // Batería
    getDrumPatternForSection,
    generateDrumFill,
    shouldPlayFill,
    applyBandDrumPattern,
    DRUM_PATTERNS,
    DRUM_FILLS,

    // Bajo

    // Principal
    applyBandComposition,
    resetBandState,
    getBandComposerStatus,

    // Estado
    bandState,
  };

  // Export interno
  window._autoDjBandComposer = BandComposerModule;

  // Namespace público unificado — preferible en código nuevo
  window.BandComposer = BandComposerModule;

  // Aliases globales legacy — mantenidos por compatibilidad con callers existentes
  // (app.js y otros módulos referencian estos nombres directamente)
  window.isBandGenre = isBandGenre;
  window.applyBandComposition = applyBandComposition;
  window.resetBandState = resetBandState;
  window.getBandComposerStatus = getBandComposerStatus;
  window.getBandSongStructure = getSongStructure;
  window.getBandCurrentSection = getCurrentSection;
  window.getBandChordProgression = getChordProgression;
  window.getBandRiffForSection = getRiffForSection;
  window.bandRiffToClipNotes = riffToClipNotes;
  window.applyBandDrumPattern = applyBandDrumPattern;
  window.generateBandDrumFill = generateDrumFill;

  // Frases melódicas estructuradas (aliases legacy)
  window.augmentMotif = augmentMotif;
  window.diminishMotif = diminishMotif;

  console.log('[AutoDjBandComposer] Módulo cargado - géneros de banda:', [...BAND_GENRES].join(", "), '(con frases estructuradas)');


  // ¿Este acorde lleva calidad FORZADA por la progresión (dominante secundaria)? Devuelve
  // 'dom7' o null. Recibe la raíz MIDI del acorde y la convierte a offset respecto a la
  // tónica de la canción (phraseRoot) — así cualquier escritor, componga el compás que
  // componga, pregunta por su raíz y obtiene la misma respuesta. Solo en modos MAYORES:
  // en dórico/menor el idioma es modal y un VI7 no significa nada.
  // DECISIÓN DE AUTORIDAD (2026-09-08, tanda 1a del plan del compositor): en banda, EL ACORDE CON
  // SU CALIDAD MANDA y la escala es el vocabulario de las notas de paso. El V7 de una salsa en
  // menor lleva tercera MAYOR (la salsa de barrio, cualquier son), el V de country en mixolidio se
  // toca mayor: la ficha los contaba como "fuera de escala" (salsa montuno 37 %, country 26 %)
  // y no eran errores, era la vara. La ficha ya juzga con este criterio (nota del acorde real
  // = dentro). Lo que sí sería error, y la ficha sigue midiendo como fueraDeTodo: una nota que
  // no está ni en la escala ni en el acorde con su calidad.
  function calidadForzadaDeAcorde(rootMidi) {
    const deLaCara = calidadDeFuera(rootMidi);
    if (deLaCara) return deLaCara;
    const st = window.state || {};
    const calidades = st.autoComposerBandChordQualities;
    if (!calidades || !st.autoComposerBandSection) return null;   // sin banda viva, nada forzado (estado rancio tras cambio de género)
    // Gate por escala: el jazz-blues y el dórico del jazz usan dominantes secundarias con
    // total naturalidad (el VI7 del compás 8 de un blues de jazz); lo que las rechaza es el
    // idioma MODAL de verdad — frigio, húngara, maqam, japonesa, tonos enteros.
    const escala = String(st.autoComposerScale || '').toLowerCase();
    if (/(phryg|hungar|arab|hijaz|maqam|japan|whole|locrian|celtic)/.test(escala)) return null;
    const tonica = Number(st.autoComposerPhraseRoot);
    const raiz = Number(rootMidi);
    if (!Number.isFinite(tonica) || !Number.isFinite(raiz)) return null;
    const offset = (((Math.round(raiz) - Math.round(tonica)) % 12) + 12) % 12;
    return calidades[offset] || null;
  }
  window.calidadForzadaDeAcorde = calidadForzadaDeAcorde;
})();
