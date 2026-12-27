/**
 * EL TEMA DEL OYENTE — lo que tocas vuelve como tema de la canción (2026-10-19)
 * ============================================================================
 * «¿Cómo hacemos que el usuario se sienta partícipe de la producción?». Un deslizador inclina lo que
 * el motor ya iba a hacer; ninguno da autoría. Autoría es oír TU idea convertida en canción. El oyente
 * toca unas notas —con el teclado del mando, el del ordenador o uno MIDI— y la canción siguiente nace
 * de ellas: la partitura (partitura-de-cancion.js) toma su frase como MOTIVO y la desarrolla en un
 * período de 8 compases (variación, secuencia, ápice, cadencia), y desde ahí todo el motor de tema
 * trabaja ese material: la exposición, la cita del bajo, la apoteosis del clímax, el recuerdo del outro.
 * Y el motivo de la sesión (motivo-de-la-sesion.js) lo adopta: cada tres canciones vuelve, transformado.
 *
 * CÓMO SE OYE UNA FRASE. Las notas se apuntan con su hora; tras un silencio de compás y medio (entre 2 y
 * 4 s) la frase se cierra. Vale si tiene al menos 3 notas y 2 alturas distintas (un dedo repitiendo una
 * tecla no es un motivo). Se queda con lo que cabe en un compás desde la primera nota —si se tocó despacio,
 * se comprime a la mitad o a un cuarto: el dibujo importa más que el tempo—, con el ritmo en corcheas
 * (o semicorcheas si era denso) y las alturas en GRADOS de la escala que sonaba: en la canción siguiente
 * el motivo cambia de tonalidad y de modo, pero se reconoce, porque se reconoce el contorno.
 *
 * CUÁNDO ENTRA. En la canción SIGUIENTE, no en la que suena: el tema de una canción se decide al nacer, y
 * cambiarlo a mitad sería otra canción. Se espera a un género donde el tema sea melódico (en techno o goa lo
 * que se recuerda es el stab: la frase se guarda para cuando vuelva uno que la cante). La pantalla lo dice
 * dos veces: al cerrar la frase («la próxima canción nace de lo que has tocado») y al empezar la canción
 * («esta canción nace de lo que tocaste»): sin ese aviso el oyente no sabría que fue él.
 *
 * LOS GOLPES EN LA MESA TAMBIÉN (2026-10-19, «y los golpes en la mesa también»). Un ritmo sin alturas es medio
 * motivo, y cada género sabe qué hacer con la otra mitad. Donde el tema canta, la partitura pone la melodía sobre
 * TU ritmo. Donde el tema es rítmico (techno, minimal, goa, acid: lo que se recuerda es dónde cae el stab), tus
 * golpes SON el tema: la mano izquierda da la tónica y la derecha la quinta, las dos tablas de una txalaparta.
 * Vale con 3 golpes y al menos dos distancias distintas (un metrónomo no tiene firma). Manda lo último que
 * tocaste: una frase de notas pisa a un ritmo pendiente y al revés.
 *
 * EL MÓVIL TAMBIÉN LO DICE (2026-10-19). Quien toca desde el mando está en la otra punta de la sala, sin ver la
 * pantalla de Ravero: el aviso le llega a SU móvil (`{tipo:'aviso'}` con `para`), y al empezar la canción los demás
 * móviles leen de quién nace. Y cuando lo tocado no sirve (una sola tecla, un pulso de metrónomo, tan despacio
 * que no cabe en un compás) también se dice por qué: un gesto que se traga el sistema sin respuesta enseña a no
 * volver a hacerlo. Ese «no» se dice como mucho cada 30 s: quien tantea el teclado no quiere un sermón por frase.
 *
 * Se apunta en el cuaderno de la sesión: la sesión repetida vuelve a nacer del mismo motivo.
 *
 * DE LOS JUEGOS (2026-10-22). Los juegos (sdk/juego/jugadores.js) guardan el tema de cada niño —su frase robada, la de
 * una racha larga— en el localStorage de la misma web (`ravero-tema-de-los-juegos`, ya en el formato de motivoDeLaFrase).
 * Al abrir Ravero, si es de esta semana y no se ha usado, la canción siguiente nace de él y la pantalla dice de quién.
 *
 * Knob: window.TEMA_DEL_OYENTE = false — se oye lo que tocas, pero no se queda.
 * Namespace único: window.TemaDelOyente.
 */
(function () {
  'use strict';

  const NOTAS_MINIMAS = 3;
  const NOTAS_MAXIMAS = 6;            // un motivo, no una melodía: lo demás lo pone el desarrollo
  const SILENCIO_MINIMO_S = 2;
  const SILENCIO_MAXIMO_S = 4;
  const MISMA_NOTA_MS = 40;           // dos caminos avisando de la misma pulsación (mando que cae al teclado)
  const MOVIL_VIGENTE_S = 3;          // la nota del mando puede sonar un poco después de llegar (se cuadra al compás)
  const SEGUNDOS_ENTRE_NOES = 30;

  let frase = [];                     // [{ hora, midi }]
  let golpes = [];                    // [{ hora, mano, fuerza }] — hora de audio, ya en la rejilla
  let pendiente = null;               // { grados, ritmo, gradoInicial, deltas, startsRel, dursSteps, cancion }
  let entregadoEnCancion = null;
  let movilReciente = null;           // { id, hora }: el móvil que acaba de mandar una nota o un golpe
  let ultimoNo = -Infinity;
  const contadores = { notas: 0, frases: 0, golpes: 0, ritmos: 0, descartadas: 0, entregadas: 0 };

  function activo() { return window.TEMA_DEL_OYENTE !== false; }
  function ahora() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }
  function cancionActual() { return Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0)); }
  function pasosPorCompas() { return Math.max(8, Math.round(Number(window.STEPS) || 16)); }
  function segundosPorPaso() {
    const bpm = Number((window.state || {}).bpm) || 120;
    return 60 / Math.max(40, Math.min(240, bpm)) / 4;
  }
  function silencioQueCierra() {
    return Math.max(SILENCIO_MINIMO_S, Math.min(SILENCIO_MAXIMO_S, segundosPorPaso() * pasosPorCompas() * 1.5));
  }
  /** Lo dice la pantalla de Ravero y el móvil de quien tocó; `alResto` (si lo hay) va a los demás móviles. */
  function avisar(texto, autores = [], alResto = null, tono = 'bien') {
    try { window.showToast?.(texto, { severity: tono === 'bien' ? 'ok' : 'warning', key: 'tema-del-oyente', autoCloseMs: 5000 }); } catch (error) { window.RedDeFallos?.avisar(error, 'TemaDelOyente: aviso'); }
    const puente = window.MandoMovil;
    if (!puente || typeof puente.enviar !== 'function') return;
    const mandar = (para, textoDelMovil) => puente.enviar({ v: 1, tipo: 'aviso', clave: 'tema-del-oyente', texto: textoDelMovil, tono, para });
    autores.forEach((id) => mandar(id, texto));
    if (!alResto || !puente.permisos || typeof puente.permisos.estado !== 'function') return;
    (puente.permisos.estado().moviles || []).filter((movil) => !autores.includes(movil.id)).forEach((movil) => mandar(movil.id, alResto));
  }
  function decirQueNo(texto, autores) {
    if (ahora() - ultimoNo < SEGUNDOS_ENTRE_NOES) return;
    ultimoNo = ahora();
    avisar(texto, autores, null, 'espera');
  }
  /** mando-entradas.js avisa de qué móvil llega cada nota o golpe: la respuesta va a ese móvil. */
  function desdeElMovil(id) {
    if (typeof id === 'string' && id.length <= 40) movilReciente = { id, hora: ahora() };
  }
  function autorDeAhora() { return movilReciente && ahora() - movilReciente.hora < MOVIL_VIGENTE_S ? movilReciente.id : null; }
  function autoresDe(lista) { return [...new Set(lista.map((uno) => uno.autor).filter(Boolean))]; }
  function nombreDe(autores) {
    const permisos = window.MandoMovil && window.MandoMovil.permisos;
    const apodo = autores.length === 1 && permisos && typeof permisos.apodoDe === 'function' ? permisos.apodoDe(autores[0]) : null;
    return apodo || (autores.length > 1 ? 'varios móviles' : 'otro móvil');
  }

  /** Una nota que el oyente acaba de pulsar (mando, teclado del ordenador o MIDI). */
  function oir(midi) {
    // Lo que tocas, además de poder ser el tema de la canción siguiente, te lo contesta la banda en el compás siguiente
    // (la-banda-contesta.js). Por aquí pasan todas las notas del oyente: teclado, MIDI y mando.
    window.DirigirLaBanda?.contesta?.oir(midi);
    if (!activo() || !Number.isFinite(Number(midi))) return;
    const estado = window.state || {};
    if (!estado.autoComposerEnabled) return;   // sin canción sonando no hay escala ni tempo al que referirla
    const hora = ahora();
    const ultima = frase[frase.length - 1];
    if (ultima && ultima.midi === Number(midi) && (hora - ultima.hora) * 1000 < MISMA_NOTA_MS) return;
    if (ultima && hora - ultima.hora > silencioQueCierra()) cerrarFrase();
    frase.push({ hora, midi: Math.round(Number(midi)), autor: autorDeAhora() });
    contadores.notas += 1;
    if (frase.length > 32) frase.shift();
  }

  function ahoraEnAudio() { return window.audioCtx ? Number(window.audioCtx.currentTime) || 0 : ahora(); }

  /** Un golpe del oyente (mesa o tablas del mando): `hora` es la de audio en que suena, ya cuadrada a la rejilla. */
  function oirGolpe(hora, mano, fuerza) {
    window.DirigirLaBanda?.contesta?.oirGolpe?.();   // en el club, tu ritmo entra en la máquina (la-banda-contesta.js)
    if (!activo() || !Number.isFinite(Number(hora))) return;
    if (!(window.state || {}).autoComposerEnabled) return;
    const ultimo = golpes[golpes.length - 1];
    if (ultimo && Number(hora) - ultimo.hora > silencioQueCierra()) cerrarRitmo();
    golpes.push({ hora: Number(hora), mano: mano === 'der' ? 'der' : 'izq', fuerza: Number(fuerza) || 0.8, autor: autorDeAhora() });
    contadores.golpes += 1;
    if (golpes.length > 32) golpes.shift();
  }

  /** Cada compás (lo llama SemillaDeSesion): si el oyente ha dejado de tocar, la frase se cierra. */
  function alCompas() {
    const ultima = frase[frase.length - 1];
    if (ultima && ahora() - ultima.hora > silencioQueCierra()) cerrarFrase();
    const ultimo = golpes[golpes.length - 1];
    if (ultimo && ahoraEnAudio() - ultimo.hora > silencioQueCierra()) cerrarRitmo();
  }

  // La escala que suena: tónica (clase 0-11) e intervalos. null si el motor aún no la sabe.
  function escalaDeAhora() {
    const estado = window.state || {};
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || !intervalos.length) return null;
    const tonica = (((Number(estado.autoComposerPhraseRoot) || 0) + (Number(estado.autoComposerKeyShift) || 0)) % 12 + 12) % 12;
    // Los grados se cuentan de siete en siete, como los cuenta la partitura: con una pentatónica, el grado 5
    // sería aquí la octava y en la canción siguiente (diatónica) una sexta. Se mide contra la diatónica de su
    // misma tercera, y se reconoce igual.
    if (intervalos.length !== 7) return { tonica, intervalos: intervalos.map(Number).includes(3) ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11] };
    return { tonica, intervalos: intervalos.map(Number) };
  }

  // Una altura MIDI → grado de la escala (0 = tónica, 7 = su octava), al grado más cercano: lo que se tocó
  // fuera de la escala se oye como la nota de la escala más cercana (empate, hacia abajo).
  function gradoDe(midi, escala) {
    const desdeLaTonica = midi - escala.tonica;
    const octava = Math.floor(desdeLaTonica / 12);
    const dentro = desdeLaTonica - octava * 12;
    let mejor = 0;
    let distanciaMejor = Infinity;
    escala.intervalos.concat([12]).forEach((intervalo, indice) => {
      const distancia = Math.abs(dentro - intervalo);
      if (distancia < distanciaMejor) { mejor = indice; distanciaMejor = distancia; }
    });
    return octava * escala.intervalos.length + mejor;
  }

  /** Convierte una frase tocada en motivo, o null si no da para uno. Pura: la usan también las varas. */
  function motivoDeLaFrase(notas, escala, pasoSegundos, pasosCompas) {
    if (!Array.isArray(notas) || notas.length < NOTAS_MINIMAS || !escala) return null;
    const inicio = notas[0].hora;
    let pasos = notas.map((nota) => (nota.hora - inicio) / pasoSegundos);
    // Tocado despacio: se comprime hasta que quepan al menos tres notas en un compás.
    let compresion = 1;
    while (compresion < 4 && pasos.filter((paso) => paso < pasosCompas).length < NOTAS_MINIMAS) {
      compresion *= 2;
      pasos = pasos.map((paso) => paso / 2);
    }
    const enElCompas = notas.map((nota, indice) => ({ midi: nota.midi, paso: pasos[indice] })).filter((nota) => nota.paso < pasosCompas - 1);
    const separacionMedia = enElCompas.length > 1 ? (enElCompas[enElCompas.length - 1].paso / (enElCompas.length - 1)) : pasosCompas;
    const rejilla = separacionMedia < 1.6 ? 1 : 2;   // denso: semicorcheas; si no, corcheas (el oyente no es un metrónomo)
    const motivo = [];
    enElCompas.forEach((nota) => {
      const paso = Math.min(pasosCompas - rejilla, Math.round(nota.paso / rejilla) * rejilla);
      if (motivo.length && motivo[motivo.length - 1].paso >= paso) return;   // dos ataques en la misma casilla: el primero
      if (motivo.length < NOTAS_MAXIMAS) motivo.push({ paso, midi: nota.midi });
    });
    if (motivo.length < NOTAS_MINIMAS || new Set(motivo.map((nota) => nota.midi)).size < 2) return null;
    const gradosAbsolutos = motivo.map((nota) => gradoDe(nota.midi, escala));
    // La primera nota en la octava de la tónica: el compositor decide la octava, el motivo da el dibujo.
    const largo = escala.intervalos.length;
    const gradoInicial = ((gradosAbsolutos[0] % largo) + largo) % largo;
    const desplazamiento = gradosAbsolutos[0] - gradoInicial;
    const ritmo = motivo.map((nota, indice) => {
      const siguiente = motivo[indice + 1];
      return [nota.paso, Math.max(1, (siguiente ? siguiente.paso : pasosCompas) - nota.paso)];
    });
    return {
      gradoInicial,
      contorno: gradosAbsolutos.map((grado) => grado - desplazamiento - gradoInicial),   // relativo a la primera
      ritmo,
      // Para el motivo de la sesión, que cita en semitonos (song-theme lo ajusta a la escala viva).
      deltas: motivo.slice(1).map((nota, indice) => nota.midi - motivo[indice].midi),
      startsRel: motivo.map((nota) => nota.paso),
      dursSteps: ritmo.map(([, duracion]) => duracion),
      compresion,
      notas: motivo.length,
    };
  }

  /** Convierte unos golpes en motivo rítmico, o null. Pura. Los golpes ya vienen cuadrados a la rejilla. */
  function motivoDelRitmo(lista, pasoSegundos, pasosCompas) {
    if (!Array.isArray(lista) || lista.length < NOTAS_MINIMAS) return null;
    const inicio = lista[0].hora;
    let pasos = lista.map((golpe) => (golpe.hora - inicio) / pasoSegundos);
    let compresion = 1;
    while (compresion < 4 && pasos.filter((paso) => paso < pasosCompas).length < NOTAS_MINIMAS) {
      compresion *= 2;
      pasos = pasos.map((paso) => paso / 2);
    }
    const motivo = [];
    lista.forEach((golpe, indice) => {
      const paso = Math.round(pasos[indice]);
      if (paso > pasosCompas - 1 || (motivo.length && motivo[motivo.length - 1].paso >= paso)) return;
      if (motivo.length < 8) motivo.push({ paso, mano: golpe.mano });
    });
    if (motivo.length < NOTAS_MINIMAS) return null;
    const distancias = new Set(motivo.slice(1).map((golpe, indice) => golpe.paso - motivo[indice].paso));
    if (distancias.size < 2) return null;   // un metrónomo no tiene firma
    const ritmo = motivo.map((golpe, indice) => {
      const siguiente = motivo[indice + 1];
      return [golpe.paso, Math.max(1, (siguiente ? siguiente.paso : pasosCompas) - golpe.paso)];
    });
    return { tipo: 'ritmo', ritmo, manos: motivo.map((golpe) => golpe.mano), compresion, notas: motivo.length };
  }

  function cerrarRitmo() {
    const lista = golpes;
    golpes = [];
    if (!activo() || lista.length < NOTAS_MINIMAS) return;
    contadores.ritmos += 1;
    const motivo = motivoDelRitmo(lista, segundosPorPaso(), pasosPorCompas());
    if (!motivo) {
      contadores.descartadas += 1;
      const distancias = new Set(lista.slice(1).map((golpe, indice) => Math.round((golpe.hora - lista[indice].hora) / segundosPorPaso())));
      decirQueNo(distancias.size < 2 ? '🥁 Ese ritmo va a pulso fijo: para que sea tema, cambia las distancias entre golpes'
        : '🥁 Ese ritmo no cabe en un compás: tócalo más junto', autoresDe(lista));
      return;
    }
    fijarPendiente(motivo, autoresDe(lista));
    window.CuadernoDeSesion?.apuntar?.('tema-del-oyente', motivo);
    window.TrazaDeGestos?.marcar?.('ritmo-del-oyente', 'tema-del-oyente', motivo.notas + ' golpes');
  }

  function cerrarFrase() {
    const notas = frase;
    frase = [];
    if (!activo() || notas.length < NOTAS_MINIMAS) return;
    contadores.frases += 1;
    const motivo = motivoDeLaFrase(notas, escalaDeAhora(), segundosPorPaso(), pasosPorCompas());
    if (!motivo) {
      contadores.descartadas += 1;
      decirQueNo(new Set(notas.map((nota) => nota.midi)).size < 2 ? '🎹 Una sola tecla no es un tema: prueba con dos o más notas'
        : '🎹 Esa frase iba muy despacio para un compás: tócala más seguida', autoresDe(notas));
      return;
    }
    fijarPendiente(motivo, autoresDe(notas));
    window.CuadernoDeSesion?.apuntar?.('tema-del-oyente', motivo);
    window.TrazaDeGestos?.marcar?.('tema-del-oyente', 'tema-del-oyente', motivo.notas + ' notas');
  }

  function fijarPendiente(motivo, autores = []) {
    pendiente = { ...motivo, cancion: cancionActual(), autores };
    avisar(motivo.tipo === 'ritmo' ? '🥁 La próxima canción nace de tu ritmo' : '🎹 La próxima canción nace de lo que has tocado', autores);
  }

  /** Para la partitura: el motivo con que debe nacer el tema de `cancion`, o null. No lo gasta: se gasta al
   *  adoptarse (alAdoptarseLaPartitura), así que un género de tema rítmico no se lo come. */
  function motivoPara(cancion, genero) {
    if (!activo() || !pendiente || Number(cancion) <= pendiente.cancion) return null;
    const cabe = window.adoptarTemaDeLaPartitura && typeof window.adoptarTemaDeLaPartitura.cabeEnElGenero === 'function'
      ? window.adoptarTemaDeLaPartitura.cabeEnElGenero(genero) : true;
    if (!cabe) return null;
    if (pendiente.tipo === 'ritmo') return { ritmo: pendiente.ritmo.map((par) => par.slice()) };   // la melodía la pone la partitura
    return { gradoInicial: pendiente.gradoInicial, contorno: pendiente.contorno.slice(), ritmo: pendiente.ritmo.map((par) => par.slice()) };
  }

  /** Donde el tema es RÍTMICO, los golpes son el tema tal cual: lo llama el plan de canción cuando la partitura no
   *  entra. Izquierda = tónica, derecha = quinta. */
  function entregarEnGeneroRitmico(compasDeInicio) {
    if (!activo() || !pendiente || pendiente.tipo !== 'ritmo' || cancionActual() <= pendiente.cancion) return false;
    const puerta = window.adoptarTemaDeLaPartitura && window.adoptarTemaDeLaPartitura.temaRitmicoEnElGenero;
    if (typeof puerta !== 'function' || !puerta((window.state || {}).autoComposerGenre)) return false;
    if (typeof window.escribirSongTheme !== 'function') return false;
    // La quinta se busca por semitonos: en una pentatónica el grado 4 es la séptima menor, no la quinta.
    const intervalos = (typeof window.getAutoComposerScaleIntervals === 'function' && window.getAutoComposerScaleIntervals(null)) || [0, 2, 4, 5, 7, 9, 11];
    const gradoDeLaQuinta = intervalos.reduce((mejor, intervalo, indice) => (Math.abs(Number(intervalo) - 7) < Math.abs(Number(intervalos[mejor]) - 7) ? indice : mejor), 0);
    const escrito = window.escribirSongTheme({ grados: pendiente.manos.map((mano) => (mano === 'der' ? gradoDeLaQuinta : 0)), ritmo: pendiente.ritmo.map(([, duracion]) => duracion), compases: 1 }, compasDeInicio);
    return escrito ? entregado() : false;
  }

  /** Lo llama el plan de canción cuando el tema de la partitura se ha adoptado como el de la canción. */
  function alAdoptarseLaPartitura() {
    const partitura = window.PartituraDeCancion && typeof window.PartituraDeCancion.actual === 'function' ? window.PartituraDeCancion.actual() : null;
    if (!pendiente || !partitura || !partitura.tema || partitura.tema.origen !== 'del oyente') return false;
    return entregado();
  }

  function entregado() {
    const cancion = cancionActual();
    if (entregadoEnCancion === cancion) return false;
    entregadoEnCancion = cancion;
    // Y es el motivo de la noche: vuelve transformado cada pocas canciones (motivo-de-la-sesion.js). Se adopta el
    // tema tal como quedó en la canción —en semitonos, con su ritmo—, que es el que el oyente va a oír.
    const temaDeLaCancion = typeof window.songThemeInfo === 'function' ? window.songThemeInfo().tema : null;
    if (temaDeLaCancion) window.MotivoDeLaSesion?.adoptar?.(temaDeLaCancion, { forzar: true });
    const eraUnRitmo = pendiente && pendiente.tipo === 'ritmo';
    const autores = (pendiente && pendiente.autores) || [];
    const deLosJuegos = pendiente && pendiente.deLosJuegos;
    pendiente = null;
    contadores.entregadas += 1;
    if (deLosJuegos) {
      avisar(`🎮 Esta canción nace del tema de ${deLosJuegos}`);
      window.TrazaDeGestos?.marcar?.('tema-de-los-juegos-entregado', 'tema-del-oyente', String(cancion));
      return true;
    }
    avisar(eraUnRitmo ? '🥁 Esta canción nace de tu ritmo' : '🎹 Esta canción nace de lo que tocaste', autores,
      autores.length ? (eraUnRitmo ? '🥁 Esta canción nace del ritmo de ' : '🎹 Esta canción nace de lo que tocó ') + nombreDe(autores) : null);
    window.TrazaDeGestos?.marcar?.('tema-del-oyente-entregado', 'tema-del-oyente', String(cancion));
    return true;
  }

  /** Repetir la sesión: el motivo apuntado en el cuaderno vuelve a quedar pendiente. */
  function aplicarGesto(motivo) {
    if (!motivo || !Array.isArray(motivo.ritmo) || !(Array.isArray(motivo.contorno) || Array.isArray(motivo.manos))) return false;
    fijarPendiente(motivo);   // repetir la sesión: el aviso va a la pantalla, quien lo tocó ya no está
    return true;
  }

  // El tema que dejaron los juegos: una vez por tema (se apunta cuál se usó), y solo si es de esta semana.
  const CLAVE_DE_LOS_JUEGOS = 'ravero-tema-de-los-juegos', DIAS_QUE_VALE_EL_DE_LOS_JUEGOS = 7;
  function traerDeLosJuegos() {
    if (!activo() || pendiente) return false;
    let guardado = null, usado = null;
    try { guardado = JSON.parse(localStorage.getItem(CLAVE_DE_LOS_JUEGOS) || 'null'); usado = localStorage.getItem(`${CLAVE_DE_LOS_JUEGOS}-usado`); } catch (error) { window.RedDeFallos?.avisar(error, 'TemaDelOyente: leer el tema de los juegos'); return false; }
    const motivo = guardado && guardado.motivo;
    if (!motivo || !Array.isArray(motivo.contorno) || !Array.isArray(motivo.ritmo) || motivo.contorno.length < NOTAS_MINIMAS) return false;
    if (String(guardado.guardado) === usado || Date.now() - Number(guardado.guardado) > DIAS_QUE_VALE_EL_DE_LOS_JUEGOS * 86400000) return false;
    const autor = String(guardado.autor || 'los juegos').slice(0, 20);
    // `cancion - 1`: vale ya para la primera canción que nazca, sea cual sea su número al arrancar.
    pendiente = { gradoInicial: Number(motivo.gradoInicial) || 0, contorno: motivo.contorno.map(Number), ritmo: motivo.ritmo.map((par) => [Number(par[0]) || 0, Math.max(1, Number(par[1]) || 1)]), cancion: cancionActual() - 1, autores: [], deLosJuegos: autor === 'Tú' ? 'tus juegos' : autor };
    try { localStorage.setItem(`${CLAVE_DE_LOS_JUEGOS}-usado`, String(guardado.guardado)); } catch (error) { window.RedDeFallos?.avisar(error, 'TemaDelOyente: apuntar el tema de los juegos como usado'); }
    avisar(`🎮 La próxima canción nace del tema de ${pendiente.deLosJuegos}`);
    return true;
  }
  if (typeof window !== 'undefined' && typeof setTimeout === 'function') setTimeout(traerDeLosJuegos, 1500);   // con los avisos ya montados

  function estado() {
    return { activo: activo(), notasEnLaFrase: frase.length, golpesEnElRitmo: golpes.length, pendiente: pendiente ? { ...pendiente } : null, entregadoEnCancion, ...contadores };
  }

  window.TemaDelOyente = { oir, oirGolpe, desdeElMovil, alCompas, escalaDeAhora, motivoPara, alAdoptarseLaPartitura, entregarEnGeneroRitmico, aplicarGesto, motivoDeLaFrase, motivoDelRitmo, traerDeLosJuegos, estado };
})();
