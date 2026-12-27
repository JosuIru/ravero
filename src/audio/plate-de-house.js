/**
 * PLATE DE HOUSE — un plate grabado en lugar del impulso de ruido, solo en house y deephouse (2026-10-13).
 * ============================================================================
 * Usuario, oyendo house y deephouse: «mucho más rústicos que lo que se escucha por ahí… crudo, apagado».
 * Las reverbs de instrumentos y de la sala de la batería convolucionan con un impulso FABRICADO con ruido
 * (create-impulse-response.js): el oído lo reconoce como matemática. El house de verdad pasa palmadas, stabs y
 * pads por un plate: denso al instante, brillante y corto. Este es el PLATE de una mesa Soundcraft Signature 12
 * (CC0, Freesound 841309; ver assets/impulses/LICENSE.txt), 0,94 s.
 *
 * Por qué EN PARALELO y no cambiando el `buffer` del convolver: reasignarlo en marcha corta la cola que está
 * sonando. create-audio-graph mete una ganancia unitaria delante de cada convolver de ruido (transparente) y
 * aquí se cuelga al lado un convolver con el plate, de la misma entrada a la misma salida. Por compás (run-bar)
 * se funden: en house y deep suena el plate y calla el ruido; en el resto, al revés. El impulso se descarga la
 * primera vez que hace falta: fuera de house no cuesta ni la descarga.
 *
 * Knob: window.PLATE_DE_HOUSE = false (vuelve al impulso de ruido en todos los géneros).
 *
 * TECHNO, TRANCE Y EDM (2026-10-14, usuario: «¿les falta profundidad, efectos, espacio, respirar?»). La misma
 * reverb de ruido que en house, y el plate se había quedado en su lista. No en todos sustituye: el trance VIVE
 * de la cola larga (pads y lead que se quedan flotando) y el plate dura 0,94 s, así que ahí se suman los dos
 * —plate delante para la definición, ruido detrás para la distancia—; en edm queda un poco de cola; techno,
 * seco y cercano como house, solo plate. Knob propio: window.PLATE_CLUB_RESTO = false.
 */
(function () {
  'use strict';

  const URL_DEL_PLATE = 'assets/impulses/plate-soundcraft-signature12.wav';
  // Por género: cuánto plate y cuánto del impulso de ruido de siempre. Fuera de la tabla: solo ruido.
  const MEZCLA_POR_GENERO = {
    house: { plate: 1, ruido: 0 },
    deephouse: { plate: 1, ruido: 0 },
    techno: { plate: 1, ruido: 0, knob: 'PLATE_CLUB_RESTO' },
    edm: { plate: 1, ruido: 0.35, knob: 'PLATE_CLUB_RESTO' },
    trance: { plate: 0.85, ruido: 0.6, knob: 'PLATE_CLUB_RESTO' },
    // EL RESTO DE LA ELECTRÓNICA (2026-10-15). Drum and bass, jungle y dubstep viven secos y cerca: plate a medias y
    // casi nada de cola. Breakbeat y acid, como techno. Psytrance, plate con algo de distancia (sus delays y su
    // espacio son parte del viaje). Synthwave es la reverb de los 80: plate y la cola larga juntos.
    // Knob propio: window.PLATE_CLUB_ELECTRONICA = false.
    drumandbass: { plate: 0.6, ruido: 0.15, knob: 'PLATE_CLUB_ELECTRONICA' },
    jungle: { plate: 0.6, ruido: 0.15, knob: 'PLATE_CLUB_ELECTRONICA' },
    dubstep: { plate: 0.7, ruido: 0.2, knob: 'PLATE_CLUB_ELECTRONICA' },
    breakbeat: { plate: 1, ruido: 0.1, knob: 'PLATE_CLUB_ELECTRONICA' },
    acid: { plate: 1, ruido: 0, knob: 'PLATE_CLUB_ELECTRONICA' },
    psytrance: { plate: 0.9, ruido: 0.4, knob: 'PLATE_CLUB_ELECTRONICA' },
    synthwave: { plate: 0.9, ruido: 0.7, knob: 'PLATE_CLUB_ELECTRONICA' },
  };
  // Constante de tiempo del fundido: lo bastante lenta para no oírse como corte, rápida para que el cambio de
  // género llegue en el primer compás.
  const FUNDIDO_S = 0.4;

  const porContexto = new WeakMap();   // ctx → { rutas: [...], impulso, cargando }

  // Una ruta = entrada (el envío) → [ruido: puertaDelRuido → convolver de siempre] + [plate: puertaDelPlate → convolverDelPlate] → salida.
  function cablear(ctx, entrada, puertaDelRuido, salida) {
    if (!ctx || !entrada || !puertaDelRuido || !salida) return;
    let estado = porContexto.get(ctx);
    if (!estado) { estado = { rutas: [], impulso: null, cargando: false }; porContexto.set(ctx, estado); }
    try {
      const puertaDelPlate = ctx.createGain();
      puertaDelPlate.gain.value = 0;
      const convolverDelPlate = ctx.createConvolver();
      entrada.connect(puertaDelPlate);
      puertaDelPlate.connect(convolverDelPlate);
      convolverDelPlate.connect(salida);
      estado.rutas.push({ puertaDelRuido, puertaDelPlate, convolverDelPlate });
    } catch (error) { window.RedDeFallos?.avisar(error, 'plate de house: cablear'); }
  }

  function cargarImpulso(ctx, estado) {
    if (estado.impulso || estado.cargando) return;
    estado.cargando = true;
    fetch(URL_DEL_PLATE, { cache: 'force-cache' })
      .then((respuesta) => { if (!respuesta.ok) throw new Error('plate ' + respuesta.status); return respuesta.arrayBuffer(); })
      .then((datos) => ctx.decodeAudioData(datos))
      .then((impulso) => {
        estado.impulso = impulso;
        for (const ruta of estado.rutas) ruta.convolverDelPlate.buffer = impulso;
      })
      .catch((error) => { estado.cargando = false; window.RedDeFallos?.avisar(error, 'plate de house: impulso'); });
  }

  // Por compás desde run-bar. Hasta que el impulso no está cargado, sigue sonando el ruido: nunca se queda seco.
  function actualizarPorCompas() {
    const ctx = window.audioCtx;
    const estado = ctx && porContexto.get(ctx);
    if (!estado || !estado.rutas.length) return;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const fila = MEZCLA_POR_GENERO[genero];
    const quierePlate = window.PLATE_DE_HOUSE !== false && !!fila && !(fila.knob && window[fila.knob] === false);
    if (quierePlate) cargarImpulso(ctx, estado);
    const suenaPlate = quierePlate && !!estado.impulso;
    const nivelDelPlate = suenaPlate ? fila.plate : 0;
    const nivelDelRuido = suenaPlate ? fila.ruido : 1;
    for (const ruta of estado.rutas) {
      ruta.puertaDelPlate.gain.setTargetAtTime(nivelDelPlate, (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), FUNDIDO_S);
      ruta.puertaDelRuido.gain.setTargetAtTime(nivelDelRuido, (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), FUNDIDO_S);
    }
  }

  function estado() {
    const ctx = window.audioCtx;
    const delContexto = ctx && porContexto.get(ctx);
    return delContexto
      ? { rutas: delContexto.rutas.length, impulso: !!delContexto.impulso, plate: delContexto.rutas.map((ruta) => ruta.puertaDelPlate.gain.value) }
      : null;
  }

  window.PlateDeHouse = { cablear, actualizarPorCompas, estado };
})();
