/**
 * Monitor del motor — demostración: una canción de house INVENTADA que habla el mismo protocolo
 * que la Bitácora, con cinco fallos sembrados a propósito para aprender a leerlos:
 *   · en la subida el colchón crece y TAPA al solista en los medios;
 *   · al volver el drop, el solista NO LLEGA cuatro compases (fader a cero);
 *   · los acordes tienen DOS DUEÑOS (un escritor pisa al otro);
 *   · en el break dos gobernadores tiran del bajo en sentidos opuestos;
 *   · la percusión SATURA en algún golpe del drop.
 * Nada de esto viene del motor: es una maqueta para la clase y para probar la pantalla.
 */
(function () {
  'use strict';

  const BPM = 124;
  const SEGUNDOS_POR_PASO = 60 / BPM / 4;
  const ADELANTO_S = 0.15;
  const FORMA = [['intro', 8], ['groove', 16], ['build', 8], ['drop', 16], ['break', 8], ['drop', 16], ['outro', 8]];
  const ACORDES = [['Am', 57], ['F', 53], ['C', 60], ['G', 55]];
  // Reparto por bandas (dB relativos al nivel de la pista): sub, graves, medios, presencia, aire.
  const PERFIL = {
    kick: [-3, -7, -22, -32, -44], clap: [-46, -20, -6, -7, -15], hihat: [-70, -55, -26, -7, -4], perc: [-55, -32, -8, -7, -12],
    bass: [-5, -3, -18, -36, -52], pad: [-42, -14, -4, -12, -26], chords: [-46, -16, -4, -10, -22],
    lead: [-55, -26, -4, -8, -18], arp: [-55, -30, -7, -6, -15],
  };
  const NIVELES = {
    intro: { kick: -14, hihat: -26, perc: -30, pad: -24 },
    groove: { kick: -12, clap: -18, hihat: -24, perc: -26, bass: -14, chords: -22, pad: -26, lead: -18 },
    build: { kick: -13, clap: -17, hihat: -22, perc: -24, bass: -16, chords: -20, pad: -11, lead: -27, arp: -22 },
    drop: { kick: -10, clap: -16, hihat: -22, perc: -20, bass: -12, chords: -20, pad: -24, lead: -15, arp: -21 },
    break: { pad: -16, chords: -22, arp: -24, bass: -20 },
    outro: { kick: -14, hihat: -26, pad: -24, bass: -20 },
  };
  const PAPELES = { kick: 'acompana', clap: 'acompana', hihat: 'acompana', perc: 'acompana', bass: 'responde', pad: 'colchon', chords: 'acompana', lead: 'protagonista', arp: 'acompana' };
  const AUTORES = { bass: 'HouseBassFueraDelBombo', pad: 'ColchonDeHouse', chords: 'HouseStabs', lead: 'TemaEscrito(SolistaHouse)', arp: 'TranceArp' };
  const REGISTROS = { bass: [33, 45], pad: [57, 72], chords: [60, 74], lead: [69, 86], arp: [64, 88] };

  let temporizador = null;
  let inicio = 0;
  let ultimoPaso = -1;
  let ultimaSeccion = '';
  let semilla = 7;

  function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }

  // Las 10 octavas de la maqueta salen de sus 5 bandas: cada banda reparte su energía entre las
  // octavas que cubre (sub: 31 · graves: 63, 125 · medios: 250, 500, 1k · presencia: 2k, 4k · aire: 8k, 16k).
  const BANDA_DE_CADA_OCTAVA = [0, 1, 1, 2, 2, 2, 3, 3, 4, 4];
  function octavasDeBandas(bandas) {
    const octavasPorBanda = [1, 2, 3, 2, 2];
    return BANDA_DE_CADA_OCTAVA.map((banda, octava) => Math.round((bandas[banda] - 10 * Math.log10(octavasPorBanda[banda]) + (azar() - 0.5) * 3 - (octava % 2) * 1.5) * 10) / 10);
  }

  function seccionDelCompas(compas) {
    const total = FORMA.reduce((suma, [, compases]) => suma + compases, 0);
    let resto = compas % total; let indice = 0;
    for (const [nombre, compases] of FORMA) { if (resto < compases) return { nombre, dentro: resto, indice }; resto -= compases; indice += 1; }
    return { nombre: 'outro', dentro: 0, indice: FORMA.length - 1 };
  }

  function enviarPulso(reloj, paso) {
    const compas = Math.floor(paso / 16);
    const seccion = seccionDelCompas(compas);
    const niveles = NIVELES[seccion.nombre] || {};
    const pistas = {};
    for (const nombre of Object.keys(PERFIL)) {
      let nivel = Number.isFinite(niveles[nombre]) ? niveles[nombre] + (azar() - 0.5) * 2 : -120;
      const leadSinFader = nombre === 'lead' && seccion.nombre === 'drop' && seccion.indice === 5 && seccion.dentro < 4;
      if (leadSinFader) nivel = -120;
      const pico = nombre === 'perc' && seccion.nombre === 'drop' && azar() < 0.08 ? 5.2 : nivel + 6;
      pistas[nombre] = {
        nivel: Math.round(nivel * 10) / 10, pico,
        bandas: nivel > -100 ? PERFIL[nombre].map((relativo) => Math.round((nivel + relativo) * 10) / 10) : null,
        octavas: nivel > -100 ? octavasDeBandas(PERFIL[nombre].map((relativo) => nivel + relativo)) : null,
        fader: leadSinFader ? 0 : 0.7, papel: seccion.nombre === 'break' && nombre === 'pad' ? 'protagonista' : PAPELES[nombre],
        silencioIntencional: '', silenciada: false,
      };
    }
    window.MonitorDatos.recibir({
      tipo: 'pulso', t: reloj, master: { nivel: -9, pico: -1 }, pistas,
      cancion: {
        genero: 'house', cara: 'peak-time', seccion: seccion.nombre, fase: seccion.nombre, compas,
        fraccionDelCompas: (paso % 16) / 16, bpm: BPM, tonica: 'La', escala: 'menor',
        acorde: ACORDES[compas % 4][0], energia: { intro: 0.3, groove: 0.55, build: 0.75, drop: 1, break: 0.25, outro: 0.3 }[seccion.nombre], sonando: true,
      },
    });
  }

  function eventosDelPaso(paso, instante) {
    const compas = Math.floor(paso / 16); const pasoEnCompas = paso % 16;
    const seccion = seccionDelCompas(compas);
    const suena = NIVELES[seccion.nombre] || {};
    const eventos = [];
    const golpe = (pista, vel) => eventos.push({ tipo: 'golpe', pista, vel, t: instante });
    const nota = (pista, midi, pico) => eventos.push({ tipo: 'nota', pista, midi, pico, t: instante });
    if (suena.kick && pasoEnCompas % 4 === 0) golpe('kick', 0.95);
    if (suena.clap && (pasoEnCompas === 4 || pasoEnCompas === 12)) golpe('clap', 0.8);
    if (suena.hihat && pasoEnCompas % 4 === 2) golpe('hihat', 0.6);
    if (suena.hihat && seccion.nombre !== 'intro' && pasoEnCompas % 2 === 1 && azar() < 0.4) golpe('hihat', 0.3);
    if (suena.perc && (pasoEnCompas === 3 || pasoEnCompas === 11 || (azar() < 0.15))) golpe('perc', 0.5);
    const [, raiz] = ACORDES[compas % 4];
    if (suena.bass && [2, 6, 10, 14].includes(pasoEnCompas)) nota('bass', raiz - 24 + (pasoEnCompas === 14 ? 7 : 0), 0.7);
    if (suena.pad && pasoEnCompas === 0) [0, 3, 7].forEach((intervalo) => nota('pad', raiz + intervalo, 0.35));
    if (suena.chords && [3, 7, 11].includes(pasoEnCompas)) [0, 3, 7].forEach((intervalo) => nota('chords', raiz + 3 + intervalo, 0.55));
    if (suena.arp && pasoEnCompas % 2 === 0) nota('arp', raiz + 12 + [0, 3, 7, 12][(pasoEnCompas / 2) % 4], 0.4);
    if (suena.lead && [0, 3, 6, 10, 12].includes(pasoEnCompas) && azar() < 0.8) {
      const leadSinFader = seccion.nombre === 'drop' && seccion.indice === 5 && seccion.dentro < 4;
      if (leadSinFader) eventos.push({ tipo: 'caida', pista: 'lead', motivo: 'fader-a-cero', t: instante });
      else nota('lead', 72 + Math.floor(azar() * 12), 0.75);
    }
    return eventos;
  }

  function eventosDelCompas(compas, instante) {
    const seccion = seccionDelCompas(compas);
    const eventos = [];
    if (seccion.nombre !== ultimaSeccion) {
      eventos.push({ tipo: 'decision', rol: 'director', quien: 'Director musical', que: `sección ${seccion.nombre}`, t: instante });
      if (seccion.nombre === 'drop') eventos.push({ tipo: 'decision', rol: 'guardian', quien: 'Guardián de presencia', que: 'recorta el bus de música para que se oiga el solista (−1.5 dB)', t: instante + 0.5 });
      ultimaSeccion = seccion.nombre;
    }
    eventos.push({ tipo: 'decision', rol: 'autoridad', quien: 'Armonía de banda', que: `acorde ${ACORDES[compas % 4][0]}`, t: instante });
    if (compas % 4 === 0) {
      for (const pista of Object.keys(AUTORES)) {
        const suena = Number.isFinite((NIVELES[seccion.nombre] || {})[pista]);
        const [grave, agudo] = REGISTROS[pista];
        const pisados = pista === 'chords' && seccion.nombre === 'groove' && seccion.dentro === 8 ? ['HouseStabs'] : [];
        eventos.push({
          tipo: 'escrita', pista, quien: suena ? (pisados.length ? 'ClipNotes' : AUTORES[pista]) : 'SectionLayerPlan', papel: PAPELES[pista],
          compas, compases: 4, notas: suena ? 8 + Math.floor(azar() * 20) : 0, grave, agudo, velocidad: 96, seccion: seccion.nombre, pisados,
          t: instante - 0.2 + azar() * 0.4,
        });
      }
    }
    if (seccion.nombre === 'break' && seccion.dentro % 2 === 0) {
      eventos.push({ tipo: 'fader', pista: 'bass', antes: 0.7, despues: 0.35, quien: 'run-bar', funcion: 'respiracion', t: instante + 0.3 });
      eventos.push({ tipo: 'fader', pista: 'bass', antes: 0.35, despues: 0.7, quien: 'aire-de-la-cancion', funcion: 'acotar', t: instante + 1.1 });
    }
    if (seccion.nombre === 'groove' && seccion.dentro === 0) {
      eventos.push({ tipo: 'capa', quien: 'VocalHook', eventos: 6, seccion: 'groove', t: instante + 0.8 });
    }
    return eventos;
  }

  function avanzar() {
    const reloj = window.MonitorDatos.relojLocal();
    const paso = Math.floor((reloj - inicio) / SEGUNDOS_POR_PASO);
    const eventos = [];
    while (ultimoPaso < paso) {
      ultimoPaso += 1;
      const instante = inicio + ultimoPaso * SEGUNDOS_POR_PASO + ADELANTO_S;
      if (ultimoPaso % 16 === 0) eventos.push(...eventosDelCompas(ultimoPaso / 16, instante));
      eventos.push(...eventosDelPaso(ultimoPaso, instante));
    }
    if (eventos.length) window.MonitorDatos.recibir({ tipo: 'lote', eventos });
  }

  function empezar() {
    if (temporizador) return;
    window.MonitorDatos.empezarDemostracion();
    inicio = window.MonitorDatos.relojLocal();
    ultimoPaso = -1;
    temporizador = setInterval(avanzar, 40);
    setInterval(() => enviarPulso(window.MonitorDatos.relojLocal(), Math.max(0, ultimoPaso)), 250);
  }

  window.MonitorDemo = { empezar };
})();
