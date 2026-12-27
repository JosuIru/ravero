/**
 * LA MANO QUE APAGA LA CUERDA (2026-11-06, «las guitarras de rock suenan cutres», queja repetida desde el 10-20).
 *
 * Una guitarra de verdad no termina la nota con un fundido: la mano izquierda levanta el dedo y apaga la cuerda, y
 * eso suena —un «chk» corto con algo de altura—. En un riff de corcheas o un chug, ese ruido entre golpe y golpe es
 * la mitad del ritmo. Nuestras notas de banda terminaban con la rampa limpia de la envolvente: a sinte.
 *
 * La Emily trae ese ruido grabado: 4 tomas por nota (raw/emilyguitar/release), que su SFZ dispara al soltar la tecla
 * con `trigger=release volume=-6 amp_random=3 rt_decay=7`. Aquí se reproduce esa regla, por la ruta de la banda:
 *   · al soltar (fin de la nota menos su cola de envolvente), una toma al azar de la zona, a la altura de la nota;
 *   · −6 dB bajo el pico de la nota, ±3 dB al azar, y 7 dB menos por cada segundo que la nota estuvo sostenida
 *     (la cuerda que ha sonado mucho rato ya casi no tiene energía que apagar);
 *   · en palm-mute, 6 dB menos: la palma ya la tenía apagada, al soltar queda poco;
 *   · en alta ganancia (drive del ampli ≥ 60: metal, hardrock, punk…), 6 dB menos: es la puerta de ruido que lleva
 *     cualquier guitarrista de metal. Medido sin ella (thrash, semilla 7): las sueltas quedaban a −9,7 dB de la
 *     mezcla entera y en los huecos entre golpes tan altas como la propia guitarra; en rock, a −33 dB;
 *   · en un acorde las cuerdas se apagan juntas: la primera suena entera, la segunda a −3 dB y el resto no se
 *     dispara (tres ruidos sumados en el mismo milisegundo son un golpe, no una mano).
 * Entra por el ampli compartido de la pista, como la nota: el ruido es de la cuerda, la distorsión lo levanta.
 *
 * Las muestras las escribe scripts/muestras/tomas-de-karoryfer.py --sueltas y llegan en `zone.releaseBuffers`
 * (sampler-bank-loading las cuelga por clave de zona). En móvil no se cargan (el reductor las tira primero), así que
 * allí esto no hace nada.
 *
 * LA PALMA (2026-11-06, mismo frente). El palm-mute es la misma mano apagando la cuerda, pero DURANTE la nota: el canto
 * de la palma sobre el puente mata los armónicos altos en unas decenas de milisegundos y deja el fundamental —el «chug»—.
 * Hasta hoy era la nota abierta más corta: el `cutoffMul 0,64` de articulationCfg multiplicaba un corte que después el
 * suelo SIN VELO subía a 16 kHz y el techo de cabina dejaba en 6,5 kHz, así que en la eléctrica no oscurecía NADA.
 * `apagarConLaPalma` mueve el filtro de la voz (antes del ampli: se apaga la cuerda, no el altavoz): abre con la púa
 * (1,4-3,2 kHz según la fuerza) y cae hacia 450-700 Hz con τ 30 ms. La distorsión vuelve a poner armónicos encima: es
 * lo que hace un ampli con una cuerda apagada.
 * EL DOBLE, POR EL MISMO FILTRO (`enchufarDoble`): la segunda toma de la rítmica iba del buffer a su ganancia sin pasar
 * por ningún filtro, así que entraba al ampli con toda la banda mientras la principal tenía el techo de 6,5 kHz que se
 * puso el 10-17 por «chillonas». Ahora lleva el mismo corte y la misma palma.
 * QUIÉN LLEVA LA PALMA (`palmaDeLaNota`). La articulación no llegaba NUNCA a la banda: solo playClipStep (el bucle viejo,
 * pista `instrument`) pasaba la de los perfiles de rasgueo; track-step-trigger (guitar_rhythm) no pasaba ninguna. Medido
 * en thrash, doom, rock y hardrock: el 100 % de las notas soltadas, `normal`. El criterio de qué golpe va apagado ya tiene
 * dueño —getAutoComposerClipStrumProfile y PerfilesDeRasgueo (metal, rock, punk, hardrock, grunge)— y aquí solo se le
 * pregunta, con UNA condición del idioma que el perfil no ve: se apaga el chug, no la nota tenida. Un perfil de metal
 * apagaría también las redondas del doom, que se tocan abiertas; por eso solo cuenta en notas escritas de ≤ 2 pasos.
 */
(function() {
  'use strict';

  const BAJADA_SOBRE_LA_NOTA_DB = -6;
  const AZAR_DB = 3;
  const DECAIMIENTO_POR_SEGUNDO_SOSTENIDO_DB = 7;
  const BAJADA_EN_PALM_MUTE_DB = -6;
  const DRIVE_DE_ALTA_GANANCIA = 60;
  const PUERTA_DE_RUIDO_DB = -6;
  const VENTANA_DE_ACORDE_SEG = 0.015;
  const SEGUNDA_CUERDA_DEL_ACORDE_DB = -3;
  const CUERDAS_QUE_SUENAN_POR_ACORDE = 2;
  const NIVEL_INAUDIBLE = 1e-4;
  const PALMA_CORTE_DE_PUA_HZ = [1400, 3200];      // de pp a ff: la púa abre más cuanto más fuerte se ataca
  const PALMA_CORTE_APAGADO_HZ = [450, 700];
  const PALMA_TAU_SEG = 0.03;
  const PALMA_Q = 0.9;                              // un poco de resonancia en el corte: el «chug» tiene cuerpo

  // Por contexto (el render offline tiene el suyo y se limpia solo) y por pista: el último momento de soltar y
  // cuántas cuerdas ya se apagaron en él.
  const sueltasRecientesPorContexto = new WeakMap();

  const desdeDb = (decibelios) => Math.pow(10, decibelios / 20);

  function cuerdaDelAcorde(contexto, pista, momento) {
    let porPista = sueltasRecientesPorContexto.get(contexto);
    if (!porPista) { porPista = new Map(); sueltasRecientesPorContexto.set(contexto, porPista); }
    const previa = porPista.get(pista);
    if (previa && Math.abs(momento - previa.momento) <= VENTANA_DE_ACORDE_SEG) {
      previa.cuerdas += 1;
      return previa.cuerdas;
    }
    porPista.set(pista, { momento, cuerdas: 1 });
    return 1;
  }

  /**
   * Programa el ruido de soltar de una nota. Devuelve true si lo programó.
   * @param {object} nota { contexto, sueltas (AudioBuffer[]), destino (AudioNode), inicio, fin, cola, ritmo, detuneCents,
   *                        nivelDeLaNota, paneo, articulacion, pista, drive (el del ampli de la voz) }
   */
  function programar(nota) {
    const { contexto, sueltas, destino, inicio, fin, cola, ritmo, detuneCents, nivelDeLaNota, paneo, articulacion, pista, drive } = nota;
    if (!contexto || !destino || !Array.isArray(sueltas) || !sueltas.length) return false;
    if (![inicio, fin, ritmo, nivelDeLaNota].every(Number.isFinite) || ritmo <= 0 || nivelDeLaNota <= 0) return false;
    const azar = () => window.AzarDeAudio.tirar();
    const momentoDeSoltar = Math.max(inicio + 0.02, fin - Math.max(0, Number(cola) || 0));
    const cuerda = cuerdaDelAcorde(contexto, String(pista || ''), momentoDeSoltar);
    if (cuerda > CUERDAS_QUE_SUENAN_POR_ACORDE) return false;
    const segundosSostenida = Math.max(0, momentoDeSoltar - inicio);
    const nivelDb = BAJADA_SOBRE_LA_NOTA_DB
      + (azar() * 2 - 1) * AZAR_DB
      - DECAIMIENTO_POR_SEGUNDO_SOSTENIDO_DB * segundosSostenida
      + (articulacion === 'palm-mute' ? BAJADA_EN_PALM_MUTE_DB : 0)
      + ((Number(drive) || 0) >= DRIVE_DE_ALTA_GANANCIA ? PUERTA_DE_RUIDO_DB : 0)
      + (cuerda > 1 ? SEGUNDA_CUERDA_DEL_ACORDE_DB : 0);
    const nivel = nivelDeLaNota * desdeDb(nivelDb);
    if (nivel < NIVEL_INAUDIBLE) return false;
    const buffer = sueltas[Math.floor(azar() * sueltas.length) % sueltas.length];
    if (!buffer) return false;
    try {
      const fuente = contexto.createBufferSource();
      fuente.buffer = buffer;
      fuente.playbackRate.setValueAtTime(ritmo, momentoDeSoltar);
      if (Number.isFinite(detuneCents) && detuneCents) fuente.detune.setValueAtTime(detuneCents, momentoDeSoltar);
      const ganancia = contexto.createGain();
      ganancia.gain.setValueAtTime(nivel, momentoDeSoltar);
      const panoramico = contexto.createStereoPanner();
      panoramico.pan.value = Math.max(-1, Math.min(1, Number(paneo) || 0));
      fuente.connect(ganancia);
      ganancia.connect(panoramico);
      panoramico.connect(destino);
      fuente.start(momentoDeSoltar);
      fuente.stop(momentoDeSoltar + buffer.duration / ritmo + 0.01);
      // Los tres están conectados entre sí desde aquí: desconectar no puede fallar.
      fuente.onended = () => { fuente.disconnect(); ganancia.disconnect(); panoramico.disconnect(); };
      return true;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'suelta de cuerda: programar');
      return false;
    }
  }

  /** Mueve `filtro` (lowpass de la voz, antes del ampli) como una palma sobre el puente. `velocidad` en 0-1. */
  function apagarConLaPalma(filtro, tiempo, corteAbierto, velocidad) {
    if (!filtro || !Number.isFinite(tiempo)) return;
    const fuerza = Math.max(0, Math.min(1, Number(velocidad) || 0));
    const deRango = ([bajo, alto]) => bajo + (alto - bajo) * fuerza;
    const corteDePua = Math.min(Number(corteAbierto) || 18000, deRango(PALMA_CORTE_DE_PUA_HZ));
    filtro.frequency.cancelScheduledValues(tiempo);
    filtro.frequency.setValueAtTime(corteDePua, tiempo);
    filtro.frequency.setTargetAtTime(Math.min(corteDePua, deRango(PALMA_CORTE_APAGADO_HZ)), tiempo + 0.004, PALMA_TAU_SEG);
    filtro.Q.value = PALMA_Q;
  }

  /** Conecta la segunda toma de la rítmica a su ganancia por un filtro gemelo del de la principal. Devuelve el filtro. */
  function enchufarDoble({ contexto, fuente, ganancia, corte, tiempo, palma, velocidad }) {
    const filtro = contexto.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.setValueAtTime(Number(corte) || 18000, tiempo);
    filtro.Q.value = 0.5;
    if (palma) apagarConLaPalma(filtro, tiempo, corte, velocidad);
    fuente.connect(filtro);
    filtro.connect(ganancia);
    return filtro;
  }

  const PASOS_MAXIMOS_DE_UN_CHUG = 2;

  /** 'palm-mute' si el perfil de rasgueo del género apaga este golpe y la nota es un chug; si no, undefined. */
  function palmaDeLaNota({ pista, genero, paso, pasosEscritos, seccion }) {
    if (String(pista || '').toLowerCase() !== 'guitar_rhythm') return undefined;
    if (!(Number(pasosEscritos) <= PASOS_MAXIMOS_DE_UN_CHUG)) return undefined;
    if (typeof window.getAutoComposerClipStrumProfile !== 'function') return undefined;
    try {
      const perfil = window.getAutoComposerClipStrumProfile(String(genero || ''), Number(paso) || 0, 0, 3, String(seccion || 'loop'));
      return perfil && perfil.articulation === 'palm-mute' ? 'palm-mute' : undefined;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'suelta de cuerda: palma de la nota');
      return undefined;
    }
  }

  window.SueltaDeCuerda = { programar, apagarConLaPalma, enchufarDoble, palmaDeLaNota };
})();
