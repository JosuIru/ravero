/**
 * EL ESPECTÁCULO DEL TRANCE — ecos y reverbs que cuentan el viaje (2026-11-02, «le faltan efectos de ecos, reverbs, en plan espectacular»).
 * ============================================================================
 * Antes, el espacio era el mismo de principio a fin. Aquí acompaña a la forma, sin nodos nuevos: conduce la reverb (arcoDeEspacioNode),
 * los envíos y la realimentación del eco.
 *   · Gran break: sala enorme y ecos que se repiten mucho; la melodía flota.
 *   · Rampa: la sala crece sin parar hasta su máximo.
 *   · Entrada al pico: la reverb se CORTA de golpe un tiempo —el chupón— y el pico cae seco y pegado a la cara.
 *   · Fin de frase, cada 8 compases: la última nota del lead se lanza al eco.
 *   · El filtro largo del lead (2026-11-03, «el timbre me sigue pareciendo de tirapichón»): un mismo brillo durante 192
 *     compases suena a juguete. En el groove el lead sale de detrás de la manta y abre a lo largo de 32 compases; el pico
 *     entra abierto y sigue aclarándose otros 32; el outro lo vuelve a cerrar. En break y build se queda neutro: ahí el
 *     filtro de la forma lo lleva el bus de música (section-filter-sweep), y dos dueños del mismo gesto se pisarían.
 *   · El drone (2026-11-03, «faltan el drone y el Shepard»): tónica y quinta graves debajo de toda la canción, como el bordón
 *     que sostiene un viaje; más cuerpo en intro, break y outro, discreto en el pico. Bombea con el bombo (va al bus de música).
 *   · El Shepard: una escalera que sube sin fin durante el build —entera en la rampa que viene del break, a media fuerza en el
 *     primero— y se corta de golpe al entrar el pico, con el chupón. Sube, pero nunca llega: el que llega es el pico.
 *   Los dos se apagan solos si la música se para o cambia de género, y no suenan en render offline (reloj a 0, ver
 *   section-filter-sweep).
 * Sustituye al arco de espacio en trance: los dos mueven el mismo nodo. Knob: window.ARCO_DE_ESPACIO = false.
 * Límite: la radio renderiza por trozos con su propio grafo y no lo lleva.
 */
(function () {
  'use strict';

  const PERFIL_POR_FASE = {
    intro: { sala: 0.8, eco: 1, realimentacion: 0.3 },
    groove: { sala: 0.9, eco: 1, realimentacion: 0.34 },
    build: { sala: 1, eco: 1.15, realimentacion: 0.38 },
    break: { sala: 1.7, eco: 1.7, realimentacion: 0.56 },
    peak: { sala: 1.1, eco: 1.1, realimentacion: 0.36 },
    outro: { sala: 1.4, eco: 1.5, realimentacion: 0.5 },
  };
  const SALA_DE_LA_RAMPA = 2.2;
  const SALA_DEL_CHUPON = 0.05;
  const COMPASES_DE_LA_RAMPA_S = 18;
  const SUAVIDAD_S = 1.2;
  const COMPASES_ENTRE_LANZAMIENTOS = 8;
  // Multiplica el corte del filtro de cada nota del lead. `desde` al entrar en la fase, `hasta` tras `compases`.
  const APERTURA_DEL_LEAD = {
    intro: { desde: 0.45, hasta: 0.45, compases: 1 },
    groove: { desde: 0.45, hasta: 1, compases: 32 },
    build: { desde: 1, hasta: 1, compases: 1 },
    break: { desde: 1, hasta: 1, compases: 1 },
    peak: { desde: 1, hasta: 1.2, compases: 32 },
    outro: { desde: 1.2, hasta: 0.5, compases: 16 },
  };
  // Ganancia del drone por fase (bus de música). Bajo y filtrado: se nota cuando falta, no cuando está.
  const DRONE_POR_FASE = { intro: 0.034, groove: 0.024, build: 0.028, break: 0.04, peak: 0.018, outro: 0.034 };
  const CORTE_DEL_DRONE_HZ = 380;
  const SHEPARD_MAXIMO = 0.05;
  const SHEPARD_PRIMER_BUILD = 0.5;          // el build que no viene del break, a media fuerza
  const SEGUNDOS_POR_OCTAVA_DEL_SHEPARD = 3.2;
  const OCTAVAS_DEL_SHEPARD = 6;
  const VOCES_DEL_SHEPARD = 6;
  let sonido = null;                          // { contexto, drone, shepard, vigilante }
  let compasesEnLaFase = 0;
  let faseDelArco = '';
  let aperturaDelCompas = 1;
  let faseAnterior = '';
  let venimosDelBreak = false;
  let compases = 0;

  const esTrance = () => conduceLaSalaEn(window.state?.autoComposerGenre);
  function conduceLaSalaEn(genero) { return window.ARCO_DE_ESPACIO !== false && String(genero || '').toLowerCase() === 'trance'; }
  const faseActual = () => { const fase = String(window.state?.autoComposerMacroPhase || '').toLowerCase(); return PERFIL_POR_FASE[fase] ? fase : 'groove'; };
  function multiplicadorDeEco() {
    return esTrance() ? PERFIL_POR_FASE[faseActual()].eco : 1;
  }

  function conducirLaSala(contexto, sala, fase, cambio) {
    const ahora = contexto.currentTime;
    const pulso = 60 / Math.max(40, Number(window.state?.bpm) || 140);
    sala.gain.cancelScheduledValues(ahora);
    if (cambio && fase === 'peak') {
      sala.gain.setValueAtTime(SALA_DEL_CHUPON, ahora);
      sala.gain.setTargetAtTime(PERFIL_POR_FASE.peak.sala, ahora + pulso, SUAVIDAD_S);
    } else if (cambio && fase === 'build' && venimosDelBreak) {
      sala.gain.setValueAtTime(sala.gain.value, ahora);
      sala.gain.linearRampToValueAtTime(SALA_DE_LA_RAMPA, ahora + COMPASES_DE_LA_RAMPA_S);
    } else if (cambio || fase !== 'build') {
      sala.gain.setTargetAtTime(PERFIL_POR_FASE[fase].sala, ahora, SUAVIDAD_S);
    }
  }

  /** Por compás, desde el arco de espacio. Devuelve true si manda él. */
  function conducir() {
    if (!esTrance()) { faseAnterior = ''; faseDelArco = ''; venimosDelBreak = false; return false; }
    const fase = faseActual();
    const cambio = fase !== faseAnterior;
    compasesEnLaFase = fase !== faseDelArco ? 0 : compasesEnLaFase + 1;
    faseDelArco = fase;
    const arco = APERTURA_DEL_LEAD[fase];
    const avance = Math.min(1, compasesEnLaFase / Math.max(1, arco.compases));
    aperturaDelCompas = arco.desde + (arco.hasta - arco.desde) * avance * avance * (3 - 2 * avance);   // suave al salir y al llegar
    const contexto = window.audioCtx;
    const sala = window.arcoDeEspacioNode;
    if (!contexto || !sala) return true;
    if (cambio) venimosDelBreak = faseAnterior === 'break' || (venimosDelBreak && fase === 'build');
    conducirLaSala(contexto, sala, fase, cambio);
    try { conducirElSonido(fase, cambio); } catch (e) { window.RedDeFallos?.avisar(e, 'drone y Shepard de trance'); }
    faseAnterior = fase;
    compases += 1;
    const realimentacion = window.fxDelayFeedback;
    if (realimentacion) realimentacion.gain.setTargetAtTime(PERFIL_POR_FASE[fase].realimentacion, contexto.currentTime, SUAVIDAD_S);
    const pasoLargo = (Number(window.stepDuration?.()) || 0.11) * 4;
    if (compases % COMPASES_ENTRE_LANZAMIENTOS === 0 && /^(groove|peak)$/.test(fase)) {
      window.EcoDeClub?.lanzar?.('lead', contexto.currentTime + pasoLargo * 3, pasoLargo);
    }
    return true;
  }

  const esRenderOffline = (contexto) => !!(contexto && typeof contexto.startRendering === 'function');
  const tonicaGrave = () => {
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    return 33 + ((((tonica - 33) % 12) + 12) % 12);   // entre La1 y Sol#2
  };
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function montarSonido(contexto) {
    const bus = window.musicBus;
    if (!bus || bus.context !== contexto) return null;
    const salidaDrone = contexto.createGain(); salidaDrone.gain.value = 0;
    const filtroDrone = contexto.createBiquadFilter(); filtroDrone.type = 'lowpass'; filtroDrone.frequency.value = CORTE_DEL_DRONE_HZ; filtroDrone.Q.value = 0.7;
    filtroDrone.connect(salidaDrone); salidaDrone.connect(bus);
    // Tónica con dos sierras abiertas (el batido lento la hace respirar) y la quinta por encima, más baja.
    const vocesDrone = [{ intervalo: 0, desafinado: -6, nivel: 0.5 }, { intervalo: 0, desafinado: 6, nivel: 0.5 }, { intervalo: 7, desafinado: 0, nivel: 0.3 }]
      .map((voz) => {
        const oscilador = contexto.createOscillator(); oscilador.type = 'sawtooth'; oscilador.detune.value = voz.desafinado;
        const nivel = contexto.createGain(); nivel.gain.value = voz.nivel;
        oscilador.connect(nivel); nivel.connect(filtroDrone); oscilador.start();
        return { ...voz, oscilador };
      });
    // El filtro del drone se abre y se cierra en ciclos largos: el bordón también respira.
    const respiracion = contexto.createOscillator(); respiracion.frequency.value = 0.045;
    const hondura = contexto.createGain(); hondura.gain.value = 120;
    respiracion.connect(hondura); hondura.connect(filtroDrone.frequency); respiracion.start();
    const salidaShepard = contexto.createGain(); salidaShepard.gain.value = 0;
    const filtroShepard = contexto.createBiquadFilter(); filtroShepard.type = 'lowpass'; filtroShepard.frequency.value = 3200;
    filtroShepard.connect(salidaShepard); salidaShepard.connect(bus);
    const vocesShepard = Array.from({ length: VOCES_DEL_SHEPARD }, (sinUso, indice) => {
      const oscilador = contexto.createOscillator(); oscilador.type = 'triangle';
      const nivel = contexto.createGain(); nivel.gain.value = 0;
      oscilador.connect(nivel); nivel.connect(filtroShepard); oscilador.start();
      return { oscilador, nivel, desfase: indice / VOCES_DEL_SHEPARD };
    });
    const montado = { contexto, salidaDrone, vocesDrone, respiracion, salidaShepard, vocesShepard, shepardActivo: false, tonica: null };
    montado.vigilante = setInterval(() => vigilar(montado), 100);
    return montado;
  }

  function desmontar(montado) {
    clearInterval(montado.vigilante);
    const ahora = montado.contexto.currentTime;
    montado.salidaDrone.gain.setTargetAtTime(0, ahora, 0.8);
    montado.salidaShepard.gain.setTargetAtTime(0, ahora, 0.1);
    setTimeout(() => {
      for (const oscilador of [...montado.vocesDrone.map((voz) => voz.oscilador), montado.respiracion, ...montado.vocesShepard.map((voz) => voz.oscilador)]) {
        try { oscilador.stop(); oscilador.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'noop'); }
      }
      try { montado.salidaDrone.disconnect(); montado.salidaShepard.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'noop'); }
    }, 5000);
  }

  // Cada 100 ms: mueve la escalera del Shepard y apaga todo si la música se para o deja de ser trance.
  function vigilar(montado) {
    if (!(window.state && window.state.playing) || !esTrance() || window.audioCtx !== montado.contexto) {
      if (sonido === montado) sonido = null;
      desmontar(montado);
      return;
    }
    if (!montado.shepardActivo) return;
    const ahora = montado.contexto.currentTime;
    const avance = (ahora / (SEGUNDOS_POR_OCTAVA_DEL_SHEPARD * OCTAVAS_DEL_SHEPARD)) % 1;
    for (const voz of montado.vocesShepard) {
      const posicion = (voz.desfase + avance) % 1;
      // Cada voz sube de 110 Hz a 7 kHz y la campana de volumen la funde en los extremos: nunca se oye empezar ni acabar.
      voz.oscilador.frequency.setTargetAtTime(110 * Math.pow(2, posicion * OCTAVAS_DEL_SHEPARD), ahora, 0.04);
      voz.nivel.gain.setTargetAtTime(Math.exp(-Math.pow((posicion - 0.5) / 0.28, 2)) * 0.35, ahora, 0.06);
    }
  }

  /** Por compás: drone a la tónica y al nivel de la fase; Shepard en el build. */
  function conducirElSonido(fase, cambio) {
    const contexto = window.audioCtx;
    if (!contexto || esRenderOffline(contexto)) return;
    if (!sonido || sonido.contexto !== contexto) sonido = montarSonido(contexto);
    if (!sonido) return;
    const ahora = contexto.currentTime;
    // Knob para las varas de balance (track-balance lo apaga mientras mide, como la atmósfera): DRONE_DE_TRANCE = false.
    if (window.DRONE_DE_TRANCE === false) {
      sonido.salidaDrone.gain.setTargetAtTime(0, ahora, 0.1);
      sonido.salidaShepard.gain.setTargetAtTime(0, ahora, 0.1);
      sonido.shepardActivo = false;
      return;
    }
    const tonica = tonicaGrave();
    if (tonica !== sonido.tonica) {
      sonido.tonica = tonica;
      for (const voz of sonido.vocesDrone) voz.oscilador.frequency.setTargetAtTime(hz(tonica + voz.intervalo), ahora, 1.5);
    }
    sonido.salidaDrone.gain.setTargetAtTime(DRONE_POR_FASE[fase] || 0.024, ahora, cambio ? 2 : 4);
    if (fase === 'build') {
      sonido.shepardActivo = true;
      const fuerza = venimosDelBreak ? 1 : SHEPARD_PRIMER_BUILD;
      const subida = Math.min(1, (compasesEnLaFase + 1) / 12);
      sonido.salidaShepard.gain.setTargetAtTime(SHEPARD_MAXIMO * fuerza * subida, ahora, 1.2);
    } else if (sonido.shepardActivo) {
      sonido.shepardActivo = false;
      sonido.salidaShepard.gain.cancelScheduledValues(ahora);
      sonido.salidaShepard.gain.setValueAtTime(0, ahora);   // corte seco: el pico entra limpio
    }
  }

  /** Lo lee la voz de sinte en cada nota del lead (trigger-one-shot). Fuera de trance, neutro. */
  function aperturaDelLead() {
    return esTrance() ? aperturaDelCompas : 1;
  }

  /** Para la consola y las sondas: lo que suena ahora del drone y del Shepard. */
  function diagnostico() {
    if (!sonido) return { drone: 0, shepard: 0, apertura: aperturaDelCompas };
    return { drone: Number(sonido.salidaDrone.gain.value.toFixed(4)), shepard: Number(sonido.salidaShepard.gain.value.toFixed(4)),
      tonica: sonido.tonica, apertura: aperturaDelCompas };
  }

  // ¿Conduce el espectáculo la sala en este género? Lo pregunta la carta de la canción: con él, la idea `arco` no cabe.
  if (window.ArcoDeEspacio) window.ArcoDeEspacio.trance = { conducir, multiplicadorDeEco, aperturaDelLead, diagnostico, conduceLaSala: conduceLaSalaEn };
})();
