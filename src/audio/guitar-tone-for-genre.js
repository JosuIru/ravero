// Rangos de tono de amplificador de guitarra por género y selector aleatorizado.
// Migrados del monolito app.js (lote 16). Autocontenido: GUITAR_TONE_RANGES solo lo
// usa pickGuitarToneForGenre. Consumido por src/autocomposer/{apply-genre-immediate,
// reroll-song-variation}.js vía window.pickGuitarToneForGenre.
(function () {
  "use strict";

  const GUITAR_TONE_RANGES = {
    // bodyAmt de la banda dura +0.005-0.006 (2026-09-01, oído: "falta fuerza/cuerpo a las
    // guitarras" tras aprobar la aspereza): desplaza ~+0.7 dB la campana de 280 Hz dentro
    // del recorrido ±2 dB del ampli. El scoop de metal sigue siendo el más seco de la tabla.
    rock:     { drive: [28, 42], voiceDrive: [52, 74],  tightHz: [80, 110],  lpCutoff: [5500, 6500], hpCutoff: [95, 130],  presFreq: [2400, 2950], presAmt: [0.045, 0.075], bodyAmt: [0.016, 0.036] },
    hardrock: { drive: [34, 50], voiceDrive: [62, 88],  tightHz: [90, 120],  lpCutoff: [5800, 6800], hpCutoff: [105, 135], presFreq: [2600, 3100], presAmt: [0.050, 0.085], bodyAmt: [0.014, 0.031] },
    punk:     { drive: [32, 48], voiceDrive: [60, 84],  tightHz: [85, 115],  lpCutoff: [5500, 6600], hpCutoff: [100, 130], presFreq: [2500, 3000], presAmt: [0.050, 0.085], bodyAmt: [0.013, 0.027] },
    // CUERPO (2026-11-05, el usuario grabó la intro de una referencia: «sus guitarras suenan atronadoras»). La ficha contra
    // las ocho referencias de metal ponía nuestra octava de 125 Hz 3 dB por debajo de TODAS; el tight a 110-150 se la
    // cortaba a la guitarra antes de distorsionar. Medido con la rítmica sola: tight 90 → +2 dB en 125 Hz y nada más se
    // mueve. Y SEPARADA CON DEMUCS la guitarra de la referencia no tiene 62 Hz (−24 dB): el cuerpo está en 125-250 y
    // lo que atruena es el BAJO (casi toda su energía en 125 Hz). Por eso 100-130, no 85: el 62 Hz de la guitarra es
    // barro que pelea con el bajo, no cuerpo.
    metal:    { drive: [46, 64], voiceDrive: [82, 112], tightHz: [100, 130], lpCutoff: [6000, 7200], hpCutoff: [110, 140], presFreq: [2800, 3500], presAmt: [0.060, 0.100], bodyAmt: [0.012, 0.024] },
    grunge:   { drive: [30, 46], voiceDrive: [55, 82],  tightHz: [75, 105],  lpCutoff: [5200, 6200], hpCutoff: [95, 125],  presFreq: [2300, 2900], presAmt: [0.045, 0.075], bodyAmt: [0.017, 0.035] },
    funkrock: { drive: [22, 36], voiceDrive: [38, 64],  tightHz: [80, 110],  lpCutoff: [5500, 6500], hpCutoff: [95, 125],  presFreq: [2400, 3000], presAmt: [0.040, 0.070], bodyAmt: [0.010, 0.028] },
    // Blues: amp valvular CÁLIDO al borde del crunch, no crunch — voiceDrive alto metía
    // "metal" en el boogie grave y agudeza fina al lead. lpCutoff bajo = dulzura;
    // bodyAmt alto = cuerpo (madera/caja).
    blues:    { drive: [8, 16],  voiceDrive: [12, 26],  tightHz: [55, 80],   lpCutoff: [3200, 4200], hpCutoff: [80, 100],  presFreq: [1900, 2300], presAmt: [0.020, 0.040], bodyAmt: [0.035, 0.060] },
    // Reggae: el skank es un acorde LIMPIO, apagado y percusivo que va ATRÁS en la
    // mezcla. El drive/presencia antiguos (voiceDrive 16-34) lo saturaban y le daban
    // sustain → "cortaba" y tapaba al resto aunque su fader fuese normal. Bajado a
    // casi limpio (preamp ~1.25-1.58) + menos presencia para que se siente atrás.
    reggae:   { drive: [4, 10],  voiceDrive: [6, 14],   tightHz: [50, 80],   lpCutoff: [4600, 5600], hpCutoff: [85, 110],  presFreq: [2000, 2500], presAmt: [0.012, 0.028], bodyAmt: [0.020, 0.045] },
    // ACÚSTICO (2026-08-31): banda folk íntima — el "ampli" aquí es la sala, no un
    // valvular. Casi sin drive (por debajo de reggae), lpCutoff bajo para quitar la
    // agudeza de púa sintetizada, poca presencia y MUCHO cuerpo (la caja de madera es
    // el timbre). Importa aunque la guitarra sea de palo: el perfil viaja en
    // state.autoComposerAmpTone hasta las guitarras sintetizadas.
    acustico: { drive: [3, 8],   voiceDrive: [4, 10],   tightHz: [45, 70],   lpCutoff: [3800, 4800], hpCutoff: [75, 95],   presFreq: [1800, 2200], presAmt: [0.010, 0.025], bodyAmt: [0.040, 0.065] },
    ska:      { drive: [12, 24], voiceDrive: [20, 42],  tightHz: [60, 90],   lpCutoff: [5000, 6000], hpCutoff: [95, 120],  presFreq: [2300, 2800], presAmt: [0.030, 0.060], bodyAmt: [0.015, 0.035] },
    // FUNK y SOUL (2026-08-12): eran los ÚNICOS dos géneros que, sin entrada aquí, recibían
    // de verdad el tono de ROCK por el fallback `|| .rock` — porque su banco es
    // `guitar-electric-clean`, la DI cruda, la única que pasa por el ampli por voz
    // (wantVoiceAmp). Los demás géneros sin entrada son inocuos: las nylon no pasan por el
    // ampli, y la `guitar-electric-jazz` de blues trae el valvular GRABADO en el sample.
    // Con el rango de rock (drive 28-42, voiceDrive 52-74) el chank de funk —que es limpio y
    // percusivo a 16avos, y para el que este repo tiene generador propio (FUNK_CHANK)— salía
    // con crunch de banda de rock, y el Rhodes/Motown de soul ("cálido", dice su contrato)
    // igual. Se les sitúa entre reggae (casi limpio) y funkrock (38-64), que es donde vive
    // una rítmica de wah: mordida suficiente para que el apagado suene, sin sustain.
    funk:     { drive: [10, 20], voiceDrive: [18, 36],  tightHz: [70, 95],   lpCutoff: [5200, 6200], hpCutoff: [95, 120],  presFreq: [2400, 2900], presAmt: [0.030, 0.055], bodyAmt: [0.014, 0.032] },
    soul:     { drive: [8, 16],  voiceDrive: [14, 28],  tightHz: [60, 85],   lpCutoff: [4800, 5800], hpCutoff: [85, 110],  presFreq: [2100, 2600], presAmt: [0.022, 0.045], bodyAmt: [0.020, 0.042] },
  };

  // FALLBACK NEUTRO, NO ROCK (2026-08-18). Hasta hoy, un género sin entrada propia heredaba
  // `GUITAR_TONE_RANGES.rock`: el perfil MÁS agresivo del catálogo (drive 28-42, voiceDrive
  // 52-74, presencia 0.045-0.075 a 2400-2950 Hz). Censados, once géneros con guitarra real
  // caían ahí: acustico, bossanova, dark, flamenco, gypsyswing, jazz, latin, lofi, pop,
  // raggamuffin y salsa. Que a una bossa o a un flamenco se les dé de oficio el ampli de
  // rock no es una elección de nadie — es lo que pasa cuando el valor por defecto es un
  // género concreto en vez de un punto neutro.
  //   ALCANCE REAL, acotado antes de tocar nada (y coincide con lo que ya se anotó aquí el
  // 12-08 al dar perfil a funk/soul): SOLO los bancos `guitar-electric-clean` recorren el
  // ampli por voz, así que el estropicio grande no existe. Las ocho de nylon/clásica ni se
  // acercan al ampli, y jazz/pop/raggamuffin entran por la rama suave del cabinet. Lo que
  // queda es TIMBRE prestado del rock —brillo, presencia, cuerpo— que además viaja en
  // state.autoComposerAmpTone hasta las guitarras sintetizadas.
  //   Por eso el arreglo es SOLO mover el punto de partida, sin inventar perfiles por
  // género: los que quieran carácter propio que lo declaren, con oído de por medio. Un
  // fallback que apunta al perfil más agresivo del catálogo es una trampa esperando a que
  // un banco rote — y entonces sí sería el estropicio grande.
  //   Este neutro está en territorio limpio-cálido (entre blues y soul): sirve de base
  // razonable para cualquier género, y el que quiera carácter lo declara.
  const RANGO_NEUTRO = {
    drive: [10, 18], voiceDrive: [16, 30], tightHz: [65, 90], lpCutoff: [4800, 5800],
    hpCutoff: [85, 110], presFreq: [2200, 2700], presAmt: [0.025, 0.048], bodyAmt: [0.022, 0.045],
  };

  // Toma un valor aleatorio dentro del rango del género (fallback NEUTRO) para cada parámetro de amp.
  function pickGuitarToneForGenre(genreKey) {
    const porDefecto = RANGO_NEUTRO;
    const r = GUITAR_TONE_RANGES[String(genreKey || "").toLowerCase()] || porDefecto;
    const rnd = (range) => range[0] + AzarDeAudio.tirar() * (range[1] - range[0]);
    // POSICIÓN 0..1 DE CADA CAMPO DENTRO DE SU RANGO (2026-08-15). El ampli por voz
    // (trigger-one-shot) necesita saber si esta canción salió "oscura" o "brillante" para
    // mover su cabinet en consecuencia, pero GUITAR_TONE_RANGES es local de este IIFE a
    // propósito ("autocontenido"). En vez de publicar la tabla entera como global —otro
    // símbolo compartido que mantener—, se calcula aquí, que es quien conoce los rangos, y
    // viaja con el tono en state.autoComposerAmpTone. Sin esto el consumidor tendría que
    // adivinar la escala de cada campo, y un valor sin su rango no dice nada: 5.500 Hz es
    // brillante en blues y apagado en metal.
    const posEn = (range, valor) => {
      if (!Array.isArray(range) || range.length < 2) return 0.5;
      const min = Number(range[0]); const max = Number(range[1]);
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return 0.5;
      return Math.max(0, Math.min(1, (Number(valor) - min) / (max - min)));
    };
    const valorLpCutoff = rnd(r.lpCutoff);
    const valorPresAmt = rnd(r.presAmt);
    const valorBodyAmt = rnd(r.bodyAmt);
    return {
      pos: {
        lpCutoff: +posEn(r.lpCutoff, valorLpCutoff).toFixed(3),
        presAmt: +posEn(r.presAmt, valorPresAmt).toFixed(3),
        bodyAmt: +posEn(r.bodyAmt, valorBodyAmt).toFixed(3),
      },
      drive: +rnd(r.drive).toFixed(1),
      voiceDrive: Math.round(rnd(r.voiceDrive || RANGO_NEUTRO.voiceDrive)),
      tightHz: Math.round(rnd(r.tightHz || RANGO_NEUTRO.tightHz)),
      lpCutoff: Math.round(valorLpCutoff),
      hpCutoff: Math.round(rnd(r.hpCutoff)),
      presFreq: Math.round(rnd(r.presFreq)),
      presAmt: +valorPresAmt.toFixed(3),
      bodyAmt: +valorBodyAmt.toFixed(3),
    };
  }

  window.pickGuitarToneForGenre = pickGuitarToneForGenre;
})();
