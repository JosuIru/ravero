/**
 * EL INSTRUMENTO DEL JUGADOR (2026-09-30: «la música que se produce es un poco sosa»).
 *
 * Hasta ahora todo lo que tocaba el jugador salía por `musica.tocarNota`: un único pluck de sierra y
 * cuadrada, pasado por el filtro de la canción (en calma, apagado). Aquí hay CINCO timbres pensados
 * para sonar encima de la canción sin pelearse con ella, y un espacio propio (un eco a tempo y una
 * sala corta) para que lo tocado respire:
 *
 *   · 'campana' — FM de dos senos (3,5:1): brillo que se apaga en un segundo. Agudos.
 *   · 'madera'  — marimba: seno con su cuarto parcial que muere enseguida. Medios, percusivo.
 *   · 'bajo'    — triángulo con un golpe de tono al empezar y paso bajo: pulsado y redondo.
 *   · 'pulso'   — cuadrada con el filtro cerrándose: el chiptune de siempre, pero con cuerpo.
 *   · 'colchon' — dos sierras desafinadas con ataque lento: para acordes que se sostienen.
 *
 * Va DIRECTO a la salida, no por el filtro de la canción: lo que toca el jugador se oye claro aunque
 * la canción esté lejos. Cada juego crea el suyo sobre el contexto de audio de la música.
 *
 * NIVEL (2026-09-30, «los botes y golpes podían sonar más altos»): salía con picos de −14 a −18 dB
 * contra una música que pica cerca de 0 dB. Sube +5,5 dB y sale por la salida común con limitador
 * (RaveroAdaptativo.salidaDe), para que la suma con la canción no recorte. El colchón baja su pico
 * dentro del timbre: con acordes de cuatro notas era lo que más empujaba al limitador.
 *
 *   const instrumento = InstrumentoRavero.crear(musica.contexto, { tempo: 128 });
 *   instrumento.tocar('campana', 72, { en, velocidad: 0.7, duracion: 0.8 });
 *   instrumento.acorde('colchon', [60, 64, 67], { en, duracion: 2 });
 *   instrumento.arpegio('campana', [60, 64, 67, 72], { en, paso: 0.12 });
 *   instrumento.ajustarTempo(140);           // el eco va a corchea con puntillo del tempo
 */
(function () {
  'use strict';

  const frecuenciaDe = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  const NIVEL_GENERAL = 1.6, ENVIO_AL_ECO = 0.22, ENVIO_A_LA_SALA = 0.18, REALIMENTACION_DEL_ECO = 0.32;

  // Una sala corta hecha de ruido que se apaga: sin archivos, en un momento.
  function respuestaDeSala(contexto, segundos) {
    const largo = Math.round(contexto.sampleRate * segundos);
    const respuesta = contexto.createBuffer(2, largo, contexto.sampleRate);
    for (let canal = 0; canal < 2; canal += 1) {
      const muestras = respuesta.getChannelData(canal);
      for (let indice = 0; indice < largo; indice += 1) muestras[indice] = (Math.random() * 2 - 1) * Math.pow(1 - indice / largo, 3);
    }
    return respuesta;
  }

  function envolvente(contexto, desde, pico, ataque, caida) {
    const nivel = contexto.createGain();
    nivel.gain.setValueAtTime(0.0001, desde);
    nivel.gain.exponentialRampToValueAtTime(Math.max(0.0002, pico), desde + ataque);
    nivel.gain.exponentialRampToValueAtTime(0.0001, desde + ataque + caida);
    return nivel;
  }

  const TIMBRES = {
    campana(contexto, salida, frecuencia, en, velocidad, duracion) {
      const caida = Math.max(0.5, duracion);
      const portadora = contexto.createOscillator(), moduladora = contexto.createOscillator(), indice = contexto.createGain();
      portadora.frequency.value = frecuencia; moduladora.frequency.value = frecuencia * 3.5;
      indice.gain.setValueAtTime(frecuencia * 2.2, en); indice.gain.exponentialRampToValueAtTime(frecuencia * 0.05, en + caida * 0.6);
      moduladora.connect(indice); indice.connect(portadora.frequency);
      const nivel = envolvente(contexto, en, 0.22 * velocidad, 0.004, caida);
      portadora.connect(nivel); nivel.connect(salida);
      for (const oscilador of [portadora, moduladora]) { oscilador.start(en); oscilador.stop(en + caida + 0.1); }
    },
    madera(contexto, salida, frecuencia, en, velocidad, duracion) {
      const caida = Math.min(0.9, Math.max(0.3, duracion));
      for (const [multiplo, pico, cae] of [[1, 0.3, caida], [4, 0.1, 0.07], [10, 0.03, 0.02]]) {
        const oscilador = contexto.createOscillator();
        oscilador.frequency.value = frecuencia * multiplo;
        const nivel = envolvente(contexto, en, pico * velocidad, 0.002, cae);
        oscilador.connect(nivel); nivel.connect(salida);
        oscilador.start(en); oscilador.stop(en + cae + 0.05);
      }
    },
    bajo(contexto, salida, frecuencia, en, velocidad, duracion) {
      const caida = Math.min(0.8, Math.max(0.25, duracion));
      const oscilador = contexto.createOscillator(), filtro = contexto.createBiquadFilter();
      oscilador.type = 'triangle';
      oscilador.frequency.setValueAtTime(frecuencia * 1.5, en); oscilador.frequency.exponentialRampToValueAtTime(frecuencia, en + 0.03);
      filtro.type = 'lowpass'; filtro.frequency.value = Math.min(1400, frecuencia * 6);
      const sub = contexto.createOscillator(); sub.frequency.value = frecuencia / 2;
      const nivelDelSub = envolvente(contexto, en, 0.18 * velocidad, 0.005, caida * 0.8);
      const nivel = envolvente(contexto, en, 0.34 * velocidad, 0.004, caida);
      oscilador.connect(filtro); filtro.connect(nivel); nivel.connect(salida);
      sub.connect(nivelDelSub); nivelDelSub.connect(salida);
      for (const fuente of [oscilador, sub]) { fuente.start(en); fuente.stop(en + caida + 0.05); }
    },
    pulso(contexto, salida, frecuencia, en, velocidad, duracion) {
      const caida = Math.min(0.6, Math.max(0.15, duracion));
      const oscilador = contexto.createOscillator(), filtro = contexto.createBiquadFilter();
      oscilador.type = 'square'; oscilador.frequency.value = frecuencia;
      filtro.type = 'lowpass'; filtro.Q.value = 4;
      filtro.frequency.setValueAtTime(frecuencia * 7, en); filtro.frequency.exponentialRampToValueAtTime(frecuencia * 1.3, en + caida);
      const nivel = envolvente(contexto, en, 0.14 * velocidad, 0.003, caida);
      oscilador.connect(filtro); filtro.connect(nivel); nivel.connect(salida);
      oscilador.start(en); oscilador.stop(en + caida + 0.05);
    },
    colchon(contexto, salida, frecuencia, en, velocidad, duracion) {
      const filtro = contexto.createBiquadFilter();
      filtro.type = 'lowpass'; filtro.frequency.value = 1500;
      const nivel = contexto.createGain();
      nivel.gain.setValueAtTime(0.0001, en);
      nivel.gain.linearRampToValueAtTime(0.045 * velocidad, en + 0.12);
      nivel.gain.setValueAtTime(0.045 * velocidad, en + Math.max(0.15, duracion - 0.2));
      nivel.gain.exponentialRampToValueAtTime(0.0001, en + duracion + 0.4);
      filtro.connect(nivel); nivel.connect(salida);
      for (const desafinado of [-7, 7]) {
        const oscilador = contexto.createOscillator();
        oscilador.type = 'sawtooth'; oscilador.frequency.value = frecuencia; oscilador.detune.value = desafinado;
        oscilador.connect(filtro);
        oscilador.start(en); oscilador.stop(en + duracion + 0.5);
      }
    },
  };

  function crear(contexto, { tempo = 120 } = {}) {
    // La salida: directo y dos envíos (eco a tempo y sala), todo a la salida común con limitador si
    // está el reproductor de Ravero (sirve igual con un OfflineAudioContext); si no, a la tarjeta.
    const destino = window.RaveroAdaptativo && window.RaveroAdaptativo.salidaDe ? window.RaveroAdaptativo.salidaDe(contexto) : contexto.destination;
    const salida = contexto.createGain();
    salida.gain.value = NIVEL_GENERAL;
    salida.connect(destino);
    const eco = contexto.createDelay(2), realimentacion = contexto.createGain(), envioAlEco = contexto.createGain();
    realimentacion.gain.value = REALIMENTACION_DEL_ECO; envioAlEco.gain.value = ENVIO_AL_ECO;
    salida.connect(envioAlEco); envioAlEco.connect(eco); eco.connect(realimentacion); realimentacion.connect(eco); eco.connect(destino);
    const sala = contexto.createConvolver(), envioALaSala = contexto.createGain();
    sala.buffer = respuestaDeSala(contexto, 1.4); envioALaSala.gain.value = ENVIO_A_LA_SALA;
    salida.connect(envioALaSala); envioALaSala.connect(sala); sala.connect(destino);

    const instrumento = {
      ajustarTempo(nuevoTempo) { eco.delayTime.setValueAtTime((60 / (Number(nuevoTempo) || 120)) * 0.75, contexto.currentTime); },
      tocar(timbre, midi, { en = contexto.currentTime + 0.005, velocidad = 0.7, duracion = 0.5 } = {}) {
        (TIMBRES[timbre] || TIMBRES.pulso)(contexto, salida, frecuenciaDe(midi), Math.max(contexto.currentTime, en), Math.max(0.05, Math.min(1, velocidad)), duracion);
      },
      acorde(timbre, midis, opciones = {}) { for (const midi of midis) instrumento.tocar(timbre, midi, { ...opciones, velocidad: (opciones.velocidad || 0.7) * 0.8 }); },
      arpegio(timbre, midis, { en = contexto.currentTime + 0.005, paso = 0.12, velocidad = 0.7, duracion = 0.4 } = {}) {
        midis.forEach((midi, indice) => instrumento.tocar(timbre, midi, { en: en + indice * paso, velocidad: velocidad * (0.75 + 0.25 * (indice / Math.max(1, midis.length - 1))), duracion }));
      },
    };
    instrumento.ajustarTempo(tempo);
    return instrumento;
  }

  window.InstrumentoRavero = Object.freeze({ crear, timbres: Object.keys(TIMBRES) });
})();
