/**
 * CAMA DE SUEÑO — el hilo continuo que une el colchón (2026-10-01)
 * ================================================================================================
 * Oído del usuario: "en sueño me falta algo que unifique el colchón para que ayude a dormir; ahora
 * tiene muchos altibajos que te mantienen despierto".
 *
 * Medido en la radio de sueño (potencia por ventanas de 0,25 s de lo que de verdad suena, cola del
 * trozo anterior incluida): agujeros de 2 s donde TODO cae 18 dB o más, valle medio de 20 dB en la
 * costura entre trozos (peor: 42) y trozos enteros 14 dB por debajo de sus vecinos. El colchón de
 * sueño está hecho de notas —con sus silencios escritos entre una y otra— y lo único continuo que
 * había debajo era el drone (drone-layer.js), que vive en 32-62 Hz: en un móvil no se oye, y en la
 * radio renace desde cero en cada trozo con una subida de varios segundos.
 *
 * Esto es la cama: tónica, quinta y octava de la CASA de la canción (pedal fijo: no sigue los
 * acordes, como un bordón), en 110-330 Hz —que sí suena en un altavoz pequeño—, senos tras un
 * paso bajo, a nivel CONSTANTE. No respira, no entra ni sale: es el suelo sobre
 * el que las notas del colchón aparecen y se van sin dejar el aire vacío.
 *
 * SIN COSTURA EN RADIO: cada trozo es un contexto offline nuevo. La cama nace en t=0 ya a su nivel
 * (sin fundido de entrada) y cada oscilador arranca con la FASE que llevaría si no se hubiera
 * cortado (PeriodicWave con la fase acumulada), así el cruce con la cola del trozo anterior suma
 * en fase en vez de batir.
 *
 * EL ANCLA (2026-10-25; ritual y madrugada 2026-12-17): la cama canta dos notas siempre iguales —la señal que se
 * aprende antes de dormir y vuelve en el adormecimiento y en las horas de REM—. Ver «EL ANCLA» más abajo.
 *
 * Solo sueño. Ajustes en caliente, dentro del namespace (un solo global):
 *   window.CamaDeSueno.ajustes.activa = false la apaga · window.CamaDeSueno.ajustes.nivel (def 1) la escala.
 */
(function () {
  'use strict';

  // Calibrado midiendo la radio. La música de sueño se mueve entre −20 dB (pasajes llenos) y −34
  // (pasajes desnudos, y casi todo en móvil): con 0,08 la cama queda en torno a −32, o sea a la
  // altura de lo más flojo y unos 12 dB bajo lo más lleno. Con 0,11 en móvil solo se oía la cama
  // (vaivén 3 dB: un zumbido); con 0,05 no llegaba a unir. El oído tiene la última palabra.
  const NIVEL_BASE = 0.08;
  const CORTE_DEL_PASO_BAJO_HZ = 520;
  const SEGUNDOS_DE_ENTRADA_EN_DIRECTO = 4;
  const SEGUNDOS_DE_GLISADO_A_OTRA_CASA = 4;
  // Tónica entre La1 y Sol#2 (55-104 Hz) como raíz de cálculo; lo que suena va una octava arriba.
  // UNA voz por nota y SIN desafine: la primera versión llevaba dos copias a ±2 cents abiertas en
  // el estéreo y, sumadas en mono (el altavoz de un móvil), batían a 0,5 Hz con nulos de 13 dB —
  // la cama fabricaba justo los altibajos que venía a quitar. Medido y retirado el mismo día.
  const VOCES = [
    { semitonos: 12, ganancia: 1.0, onda: 'sine', cents: 0, paneo: 0 },
    { semitonos: 19, ganancia: 0.5, onda: 'sine', cents: 0, paneo: -0.25 },
    { semitonos: 24, ganancia: 0.34, onda: 'sine', cents: 0, paneo: 0.25 },
  ];

  const ajustes = { activa: true, nivel: 1 };

  const cama = {
    contexto: null, salida: null, osciladores: [], casaMidi: null, cancion: null,
    fases: VOCES.map(() => 0), hercios: VOCES.map(() => 0), segundosVistos: 0, sonando: false,
  };

  function nivelDeLaCama() {
    if (ajustes.activa === false) return 0;
    if (typeof window.isIngravidezSleepMode !== 'function' || !window.isIngravidezSleepMode()) return 0;
    const escala = Number(ajustes.nivel);
    return NIVEL_BASE * (Number.isFinite(escala) ? Math.max(0, Math.min(4, escala)) : 1);
  }

  // La casa de ESTA canción, fijada la primera vez que se ve: la cama es un pedal y no debe
  // moverse con la progresión (autoComposerPhraseRoot sí se mueve).
  function casaDeLaCancion() {
    const estado = window.state || {};
    const contador = Number(estado.autoComposerSongCounter) || 0;
    if (cama.cancion === contador && Number.isFinite(cama.casaMidi)) return cama.casaMidi;
    const casaDelPlan = estado.autoComposerMacroBaseSongCounter === contador ? Number(estado.autoComposerMacroBaseRoot) : NaN;
    const tonica = Number.isFinite(casaDelPlan) ? casaDelPlan
      : Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (!Number.isFinite(tonica)) return cama.casaMidi;
    const claseDeAltura = ((Math.round(tonica) % 12) + 12) % 12;
    cama.cancion = contador;
    return 33 + ((claseDeAltura - 9 + 12) % 12);   // La1…Sol#2
  }

  function herciosDeLaVoz(casaMidi, voz) {
    return 440 * Math.pow(2, (casaMidi + voz.semitonos - 69 + voz.cents / 100) / 12);
  }

  function esContextoOffline(contexto) {
    return typeof contexto.startRendering === 'function';
  }

  // Reloj de la radio: segundos de música ya renderizados antes de este trozo, y el instante del
  // paso dentro del trozo (el reloj del contexto offline vale 0 durante todo el bucle de pasos).
  function relojDeRadio() {
    if (window.__RADIO_RENDER_OFFLINE !== true) return null;
    const radio = window.__radioEstadoDebug || {};
    const antes = Number(radio.segundosMusicalesAntesDelTrozo);
    const enElTrozo = Number(radio.tiempoDelPasoEnRender);
    if (!Number.isFinite(antes) || !Number.isFinite(enElTrozo)) return null;
    return { antes, enElTrozo };
  }

  function soltar(segundosDeSalida) {
    const { contexto, salida, osciladores } = cama;
    cama.contexto = null; cama.salida = null; cama.osciladores = []; cama.sonando = false;
    if (!contexto || !salida) return;
    try {
      if (esContextoOffline(contexto)) { salida.disconnect(); return; }
      const ahora = contexto.currentTime;
      salida.gain.cancelScheduledValues(ahora);
      salida.gain.setTargetAtTime(0, ahora, segundosDeSalida / 3);
      osciladores.forEach((oscilador) => oscilador.stop(ahora + segundosDeSalida * 2));
      osciladores[osciladores.length - 1].onended = () => { try { salida.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'soltar la cama de sueño'); } };
    } catch (e) { window.RedDeFallos?.avisar(e, 'soltar la cama de sueño'); }
  }

  function construir(contexto, casaMidi, nivel, reloj) {
    const destino = window.busDelContexto(contexto, window.musicBus, window.masterBus);
    if (!destino) return;
    const salida = contexto.createGain();
    const pasoBajo = contexto.createBiquadFilter();
    pasoBajo.type = 'lowpass'; pasoBajo.frequency.value = CORTE_DEL_PASO_BAJO_HZ; pasoBajo.Q.value = 0.5;
    pasoBajo.connect(salida); salida.connect(destino);
    // En radio el trozo nace con la cama ya puesta; en directo entra despacio la primera vez.
    const instanteDeArranque = reloj ? 0 : contexto.currentTime;
    if (reloj || esContextoOffline(contexto)) salida.gain.setValueAtTime(nivel, 0);
    else {
      salida.gain.setValueAtTime(0, instanteDeArranque);
      salida.gain.setTargetAtTime(nivel, instanteDeArranque, SEGUNDOS_DE_ENTRADA_EN_DIRECTO / 3);
    }
    // Fase con la que continúa cada voz: lo que giró durante los trozos ya renderizados.
    if (reloj) {
      const transcurrido = reloj.antes - cama.segundosVistos;
      cama.fases = cama.fases.map((fase, indice) => (fase + 2 * Math.PI * cama.hercios[indice] * transcurrido) % (2 * Math.PI));
      cama.segundosVistos = reloj.antes;
    }
    cama.osciladores = VOCES.map((voz, indice) => {
      const oscilador = contexto.createOscillator();
      const hercios = herciosDeLaVoz(casaMidi, voz);
      if (reloj && cama.hercios[indice] === hercios) {
        // sen(ωt + φ) = sen φ · cos ωt + cos φ · sen ωt.
        const fase = cama.fases[indice];
        oscilador.setPeriodicWave(contexto.createPeriodicWave(
          new Float32Array([0, Math.sin(fase)]), new Float32Array([0, Math.cos(fase)]), { disableNormalization: true }));
      } else {
        oscilador.type = voz.onda;
        cama.fases[indice] = 0;
      }
      cama.hercios[indice] = hercios;
      oscilador.frequency.value = hercios;
      const gananciaDeVoz = contexto.createGain();
      gananciaDeVoz.gain.value = voz.ganancia;
      const paneo = contexto.createStereoPanner();
      paneo.pan.value = voz.paneo;
      oscilador.connect(gananciaDeVoz); gananciaDeVoz.connect(paneo); paneo.connect(pasoBajo);
      oscilador.start(instanteDeArranque);
      return oscilador;
    });
    cama.contexto = contexto; cama.salida = salida; cama.casaMidi = casaMidi; cama.sonando = true;
  }

  // EL ANCLA (2026-10-25, el usuario: «¿podría nuestra música inducir al viaje astral?»). Lo que se cuenta
  // como viaje astral se parece a la hipnagogia y al sueño lúcido: el cuerpo se duerme y un hilo de la
  // conciencia sigue despierto. La inducción desde la vigilia (WILD) consiste en eso, no soltar el hilo; y
  // los estudios de reactivación por señal (Carr y cols. 2020, «targeted lucidity reactivation») usan un
  // sonido SIEMPRE IGUAL que el durmiente asocia a «¿estoy soñando?». Esto es ese sonido: de vez en cuando,
  // la cama canta dos notas —tónica y quinta, el principio del motivo de la casa— que emergen de ella y se
  // vuelven a hundir. Siempre las mismas, para que se aprendan. Entre los minutos 10 y 40 de sueño (antes
  // no hay nadie a punto de dormirse; a los 45 calla todo), cada 75-110 s, y cada vez un poco más tenue:
  // un hilo, no un despertador.
  //
  // EL RITUAL Y LAS VENTANAS DE REM (2026-12-17, el usuario: «¿puede incentivar sueños lúcidos?» → «dale»). En los
  // estudios la señal SOLA no hace nada: funciona porque antes de dormir se ASOCIA a «¿estoy soñando?» (Carr y cols.
  // 2020; Konkoly y cols. 2021), y funciona cuando suena en REM, que es largo en la segunda mitad de la noche, no en los
  // minutos 10-40 del adormecimiento. Así que la noche tiene ahora tres tramos con el MISMO sonido:
  //   · el ritual (minutos 0,5-3): tres veces, audible, con la consigna en pantalla — el aprendizaje;
  //   · el hilo (10-40): como antes, para no soltarlo al dormirse;
  //   · la madrugada (≈4 h 30, 6 h y 7 h 30, ±15 min): muy tenue y espaciado, donde es probable el REM. Sin sensor es
  //     una apuesta por horario, no una medida: por eso tan bajo, para no fragmentar el sueño.
  // Lo que ve el oyente dice «acompaña», nunca «induce».
  const ANCLA = { segundosDeAtaque: 0.35, segundosDeCaida: 3.4, segundosEntreNotas: 0.9 };
  const TRAMOS_DEL_ANCLA = [
    { nombre: 'ritual', desdeMinuto: 0.5, hastaMinuto: 3, nivel: 0.06, nivelAlFinal: 0.06, segundosMinimos: 40, segundosDeMas: 10, maximo: 3,
      aviso: 'Estas dos notas volverán mientras duermes. Cuando las oigas, pregúntate: ¿estoy soñando?' },
    { nombre: 'hilo', desdeMinuto: 10, hastaMinuto: 40, nivel: 0.045, nivelAlFinal: 0.0225, segundosMinimos: 75, segundosDeMas: 35 },
    ...[270, 360, 450].map((centro) => ({ nombre: 'madrugada', desdeMinuto: centro - 15, hastaMinuto: centro + 15, nivel: 0.03, nivelAlFinal: 0.03, segundosMinimos: 120, segundosDeMas: 60 })),
  ];
  const ancla = { proximaEnSegundos: null, veces: 0, tramo: null, vecesEnElTramo: 0 };

  function tocarElAncla(contexto, instante, casaMidi, nivel) {
    const destino = window.busDelContexto(contexto, window.musicBus, window.masterBus);
    if (!destino) return;
    // Tónica entre La3 y Sol#4 y su quinta encima: por debajo del techo de sueño (Mi5).
    const tonica = casaMidi + 24;
    [tonica, tonica + 7].forEach((nota, indice) => {
      const comienzo = instante + indice * ANCLA.segundosEntreNotas;
      const final = comienzo + ANCLA.segundosDeAtaque + ANCLA.segundosDeCaida;
      const envolvente = contexto.createGain();
      envolvente.gain.setValueAtTime(0, comienzo);
      envolvente.gain.linearRampToValueAtTime(nivel, comienzo + ANCLA.segundosDeAtaque);
      envolvente.gain.setTargetAtTime(0, comienzo + ANCLA.segundosDeAtaque, ANCLA.segundosDeCaida / 4);
      envolvente.connect(destino);
      // Un seno con un poco de su octava: cuerpo sin ataque.
      [[1, 1], [2, 0.15]].forEach(([multiplo, ganancia]) => {
        const oscilador = contexto.createOscillator();
        const gananciaDelParcial = contexto.createGain();
        oscilador.frequency.value = 440 * Math.pow(2, (nota - 69) / 12) * multiplo;
        gananciaDelParcial.gain.value = ganancia;
        oscilador.connect(gananciaDelParcial); gananciaDelParcial.connect(envolvente);
        oscilador.start(comienzo); oscilador.stop(final + 0.1);
      });
    });
  }

  function quizaElAncla(contexto, casaMidi, instante) {
    const minutos = window.RelojDeSueno && typeof window.RelojDeSueno.minutos === 'function' ? window.RelojDeSueno.minutos() : 0;
    const tramo = TRAMOS_DEL_ANCLA.find((candidato) => minutos >= candidato.desdeMinuto && minutos < candidato.hastaMinuto) || null;
    if (!tramo) { ancla.proximaEnSegundos = null; ancla.tramo = null; return; }
    if (ancla.tramo !== tramo) { ancla.tramo = tramo; ancla.vecesEnElTramo = 0; ancla.proximaEnSegundos = null; }
    if (Number.isFinite(tramo.maximo) && ancla.vecesEnElTramo >= tramo.maximo) return;
    const segundos = minutos * 60;
    // La espera, irregular pero sin azar suelto: sale del número de vez.
    const espera = () => tramo.segundosMinimos + (((ancla.veces * 2654435761) >>> 0) % 1000) / 1000 * tramo.segundosDeMas;
    // El ritual empieza en cuanto se entra en su tramo; los demás esperan una vuelta.
    if (ancla.proximaEnSegundos == null) { ancla.proximaEnSegundos = segundos + (tramo.nombre === 'ritual' ? 0 : espera()); if (tramo.nombre !== 'ritual') return; }
    if (segundos < ancla.proximaEnSegundos) return;
    const avance = (minutos - tramo.desdeMinuto) / (tramo.hastaMinuto - tramo.desdeMinuto);
    const nivel = tramo.nivel + (tramo.nivelAlFinal - tramo.nivel) * avance;
    try { tocarElAncla(contexto, instante, casaMidi, nivel); } catch (e) { window.RedDeFallos?.avisar(e, 'el ancla de sueño'); }
    if (tramo.aviso && ancla.vecesEnElTramo === 0 && typeof window.showToast === 'function' && !esContextoOffline(contexto)) {
      try { window.showToast(tramo.aviso, { severity: 'info', key: 'ancla-de-sueno', autoCloseMs: 30000 }); } catch (e) { window.RedDeFallos?.anotar(e, 'consigna del ancla'); }
    }
    ancla.veces += 1;
    ancla.vecesEnElTramo += 1;
    ancla.proximaEnSegundos = segundos + espera();
  }

  // Llamada por compás desde run-bar, junto al drone.
  function paraElCompas() {
    const contexto = window.audioCtx || null;
    const nivel = contexto ? nivelDeLaCama() : 0;
    if (!contexto || nivel <= 0) {
      if (cama.sonando) soltar(2);
      if (window.GiroDeSueno) window.GiroDeSueno.soltar();
      return;
    }
    const casaMidi = casaDeLaCancion();
    if (!Number.isFinite(casaMidi)) return;
    const reloj = relojDeRadio();
    // El giro (giro-de-sueno.js) va ANTES de la mudanza de la cama: en el primer compás de cada trozo de radio la
    // cama se reconstruye y sale, y el giro perdería ese compás en cada costura.
    if (window.GiroDeSueno) {
      const instanteDelGiro = reloj ? reloj.enElTrozo : (esContextoOffline(contexto) ? Number((window.state || {}).nextNoteTime) || 0 : contexto.currentTime + 0.05);
      window.GiroDeSueno.paraElCompas({ contexto, casaMidi, instanteLocal: instanteDelGiro, segundosAbsolutos: reloj ? reloj.antes + reloj.enElTrozo : instanteDelGiro });
    }
    if (cama.contexto !== contexto) {
      // Contexto nuevo (otro trozo de radio, export, o el grafo reconstruido): la cama se muda.
      if (cama.sonando && cama.contexto && !esContextoOffline(cama.contexto)) soltar(2);
      try { construir(contexto, casaMidi, nivel, reloj); } catch (e) { window.RedDeFallos?.avisar(e, 'construir la cama de sueño'); }
      return;
    }
    if (casaMidi !== cama.casaMidi) {
      // Canción nueva en otra tonalidad: la cama se desliza a la casa nueva, sin soltarse.
      const instante = reloj ? reloj.enElTrozo : (esContextoOffline(contexto) ? Number((window.state || {}).nextNoteTime) || 0 : contexto.currentTime);
      cama.osciladores.forEach((oscilador, indice) => {
        const hercios = herciosDeLaVoz(casaMidi, VOCES[indice]);
        oscilador.frequency.setTargetAtTime(hercios, instante, SEGUNDOS_DE_GLISADO_A_OTRA_CASA / 3);
        cama.hercios[indice] = hercios;
      });
      cama.casaMidi = casaMidi;
    }
    if (!reloj && !esContextoOffline(contexto)) cama.salida.gain.setTargetAtTime(nivel, contexto.currentTime, 1);
    const instanteDelAncla = reloj ? reloj.enElTrozo : (esContextoOffline(contexto) ? Number((window.state || {}).nextNoteTime) || 0 : contexto.currentTime + 0.05);
    quizaElAncla(contexto, casaMidi, instanteDelAncla);
  }

  // AL PAUSAR (2026-12-15, el usuario: «en pause desde las 3 de la mañana y suena un zumbido»). La cama solo se soltaba desde
  // paraElCompas, que llama run-bar en cada compás; parado no llega ningún compás, así que la tónica, la quinta y la octava
  // (110-220 Hz en la casa de la) seguían sonando toda la noche y el audio no se dormía. Lo llama playback-stop.
  function parar() {
    if (cama.sonando) soltar(2);
    if (window.GiroDeSueno && typeof window.GiroDeSueno.callar === 'function') window.GiroDeSueno.callar();
  }

  window.CamaDeSueno = {
    paraElCompas,
    parar,
    ajustes,
    diagnostico: () => ({ sonando: cama.sonando, casaMidi: cama.casaMidi, hercios: cama.hercios.map((h) => Number(h.toFixed(1))), nivel: nivelDeLaCama(), anclas: ancla.veces }),
  };
})();
