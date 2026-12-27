/**
 * MANDO MÓVIL — el mando 🎬 de Ravero Imagen (2026-10-05)
 * =======================================================
 * Ravero no pinta ni un fotograma de Imagen: hace de CARTERO con permiso.
 *
 *   móvil ──`imagen` {orden}──▶ aquí: ¿tiene permiso «🎬 Imagen»? (el puente lo mira antes, con
 *          mando-permisos.js) ──`para:"pantallas"`──▶ todas las pantallas de Imagen de la sala.
 *   Imagen ──`imagen-lista` / `imagen-mini` / `imagen-estado`──▶ aquí ──▶ los móviles.
 *
 * Los vídeos nunca pasan por Ravero ni por el relé: están en el ordenador de Imagen. Lo que va y
 * viene es la orden (lanzar, siguiente, bucle, efecto) y, hacia el móvil, nombres y miniaturas.
 * Lo que se pide cae a tiempo en Imagen (en el próximo 1, con el reloj común: mando-reloj.js).
 *
 * §0: inerte hasta que el mando se enciende. Sin global nuevo: MandoMovil.extensiones.imagen y
 * MandoMovil.imagen (lo que reenvía el puente cuando habla una pantalla).
 */
(function () {
  'use strict';

  const ORDENES = ['lanzar', 'siguiente', 'bucle', 'efecto', 'visual', 'caleido-video', 'publico', 'pide-lista', 'lugar', 'familia', 'cara'];
  const ID_DE_PANTALLA = /^p\d{1,6}$/; // el que pone el relé a cada pantalla de Imagen
  const DE_LA_PANTALLA = ['imagen-lista', 'imagen-mini', 'imagen-estado'];

  /** Copia sin `origen` (lo pone el relé para Ravero; a los demás no les toca saberlo). */
  function sinOrigen(dato) {
    const copia = Object.assign({}, dato);
    delete copia.origen;
    delete copia.para;
    return copia;
  }

  /** Una orden de un móvil (ya con permiso) va a las pantallas. */
  function recibir(dato) {
    if (ORDENES.indexOf(dato.orden) < 0) return;
    const puente = window.MandoMovil;
    // UNA PANTALLA (08-10): con `pantalla`, la orden va solo a ella (el relé reparte por id); sin ella, a todas.
    const soloUna = typeof dato.pantalla === 'string' && ID_DE_PANTALLA.test(dato.pantalla) ? dato.pantalla : null;
    const orden = Object.assign(sinOrigen(dato), { para: soloUna || 'pantallas' });
    delete orden.pantalla;
    // Quién pide la lista (06-10, revisión): Imagen le contesta SOLO a él, no a todos los móviles (cada
    // lista son hasta 60 miniaturas de ~12 KB).
    if (dato.orden === 'pide-lista' && dato.origen && typeof dato.origen.id === 'string') orden.pide = dato.origen.id;
    puente.enviar(orden);
  }

  /** Lo que cuenta una pantalla va a los móviles. Solo lo de su tipo: una pantalla no dirige nada. */
  function dePantalla(dato) {
    // El monitor del motor en otro aparato (mando-monitor.js) entra por esta misma puerta de pantallas.
    if (dato.tipo === 'monitor-pide') {
      if (window.MandoMovil.monitor) window.MandoMovil.monitor.pide(dato);
      return;
    }
    if (dato.tipo === 'imagen-pide-notas') {
      pedirNotas(dato.activa === true);
      return;
    }
    if (DE_LA_PANTALLA.indexOf(dato.tipo) < 0) return;
    const copia = sinOrigen(dato);
    // Quién lo cuenta (08-10): el mando lista las pantallas por su id y les habla de una en una.
    if (dato.tipo === 'imagen-estado' && dato.origen && typeof dato.origen.id === 'string' && ID_DE_PANTALLA.test(dato.origen.id)) copia.pantalla = dato.origen.id;
    // Una respuesta para un móvil concreto (la lista que pidió) va solo a él; nunca a «pantallas» ni a
    // otra cosa que un móvil (m1, m2…): una pantalla no elige a quién habla Ravero más que eso.
    if (typeof dato.para === 'string' && /^m\d+$/.test(dato.para)) copia.para = dato.para;
    window.MandoMovil.enviar(copia);
  }

  // --- LO QUE VIENE (06-10, avisos con antelación) ----------------------------------------------
  // Con cada compás nuevo, si hay pantallas de Imagen, el plan de los 8 compases siguientes: la sección
  // de cada uno (la misma cuenta que el compañero, mando-conjunto.js) y el estilo que está en cola.
  // Así Imagen PREPARA el drop —la subida, el corte y el destello caen en su 1— en vez de reaccionar
  // cuando ya ha pasado. Un mensaje por compás, solo para las pantallas.
  const VIGILAR_PLAN_MS = 100;
  let ultimoCompasDelPlan = null;

  /** ¿Gira la armonía por la sala? Encendido y con algún altavoz envolvente conectado (mando-envolvente.js). */
  function envolventeSonando(puente) {
    const envolvente = window.NotasCompartidas && window.NotasCompartidas.envolvente;
    if (!envolvente || typeof envolvente.encendido !== 'function' || !envolvente.encendido()) return false;
    const altavoces = puente.reparto && typeof puente.reparto.altavoces === 'function' ? puente.reparto.altavoces() : [];
    return altavoces.some((altavoz) => envolvente.anguloDe(altavoz.posicion) !== null);
  }

  function planParaLasPantallas() {
    const puente = window.MandoMovil;
    // Barato primero (segunda revisión 06-10): antes leía el estado entero cada 100 ms aunque no hubiera Imagen.
    if (!(typeof puente.pantallasDeImagen === 'function' && puente.pantallasDeImagen() > 0)) return;
    const st = typeof state !== 'undefined' ? state : null;
    const compas = st ? Math.floor((Number(st.playbackStepCounter) || 0) / (Number(window.STEPS) || 16)) : null;
    if (compas === null || compas === ultimoCompasDelPlan) return;
    const partitura = puente.conjunto && typeof puente.conjunto.partitura === 'function' ? puente.conjunto.partitura() : null;
    if (!partitura) return;
    ultimoCompasDelPlan = compas;
    const enCola = st.autoComposerPendingGenre && st.autoComposerPendingGenre !== st.autoComposerGenre ? String(st.autoComposerPendingGenre) : null;
    // La MÚSICA, no solo la forma (06-10, los visuales que entienden la música): los acordes por compás
    // (Chladni, Tonnetz, Lissajous), la tonalidad y el ÁNIMO de la canción (el color según la emoción,
    // Palmer y cols. 2013: alegre y enérgica → amarillos claros y saturados; triste y lenta → azules oscuros).
    const animo = (clave) => (Number.isFinite(Number(st[clave])) ? Math.round(Number(st[clave]) * 100) / 100 : null);
    // LA ENERGÍA Y EL CLÍMAX (2026-10-08, «anticipar, no reaccionar»): Imagen ya sabía la sección de los
    // próximos compases; ahora sabe cuánto aprieta cada uno (la curva del director, PlanDeCancion) y en
    // qué compás está el clímax de la canción. Con ello los gajos, el brillo y el dibujo siguen a la
    // canción entera, también en los cuarenta géneros cuyas secciones no se llaman build/peak/break.
    // Se pregunta con densidadEn (normaliza el compás de reproducción al reloj musical: la partitura cuenta
    // con playbackStepCounter y el plan con el paso absoluto; sin eso, con el loop se leería otro compás).
    let energias = [];
    let climax = null;
    try {
      const planDeCancion = window.PlanDeCancion;
      if (planDeCancion && typeof planDeCancion.densidadEn === 'function') {
        energias = (partitura.fases || []).map(([compasDeFase]) => {
          const energia = planDeCancion.densidadEn(compasDeFase);
          return Number.isFinite(Number(energia)) ? [compasDeFase, Math.round(Number(energia) * 100) / 100] : null;
        }).filter(Boolean);
      }
      // El clímax viaja en la cuenta de la partitura: se traslada con la diferencia entre los dos relojes AHORA.
      const actual = planDeCancion && typeof planDeCancion.actual === 'function' ? planDeCancion.actual() : null;
      if (actual && Number.isFinite(Number(actual.climaxEnBar)) && typeof planDeCancion.barActual === 'function') {
        climax = Number(actual.climaxEnBar) - planDeCancion.barActual() + partitura.compas;
      }
    } catch (error) { window.RedDeFallos?.avisar(error, 'mando-imagen: energía del plan'); }
    puente.enviar({
      v: 1,
      tipo: 'imagen-plan',
      para: 'pantallas',
      compas: partitura.compas,
      fases: partitura.fases,
      enCola: enCola,
      acordes: partitura.acordes,
      tonica: partitura.tonica,
      escala: partitura.escala,
      bpm: partitura.bpm,
      animo: { alegre: animo('autoComposerMoodHappy'), brillo: animo('autoComposerMoodBright'), energia: animo('autoComposerMoodEnergy'), aspereza: animo('autoComposerMoodAggro'), espacio: animo('autoComposerMoodSpace') },
      energias: energias,
      climax: climax,
      // EL MISMO GIRO (09-10): si la armonía está dando la vuelta a la sala por altavoces envolventes,
      // Imagen pinta su luz más fuerte (el ángulo lo calcula ella con el compás, como el envolvente).
      envolvente: envolventeSonando(puente),
    });
  }

  // --- LAS NOTAS, para los visuales que las necesitan (06-10) ------------------------------------
  // Lissajous, Tonnetz, formas por instrumento y la partitura animada necesitan saber QUÉ nota toca cada
  // instrumento, no solo cuánta energía hay. Imagen las pide (cada pocos segundos mientras un visual las
  // use) y aquí se copian —siguen sonando— con su pista y la hora a la que SALEN, en un lote por vuelta
  // del planificador. Sin petición en 15 s, se deja de mandar: el relé cobra por mensaje.
  const PIDE_NOTAS_DURA_MS = 15000;
  let notasHasta = 0;
  let oyenteDeNotas = null;
  const notasPendientes = [];
  let loteDeNotasEnCamino = false;

  function pedirNotas(activa) {
    notasHasta = activa ? Date.now() + PIDE_NOTAS_DURA_MS : 0;
    if (activa && !oyenteDeNotas && window.NotasCompartidas) {
      oyenteDeNotas = window.NotasCompartidas.escuchar({
        nota: (midi, time, duration, velocity, opciones) => {
          if (!opciones._capaApilada) apuntarNota({ p: String(opciones.trackId || opciones.track || '?').slice(0, 24), m: Math.round(Number(midi)), v: Math.round(Number(velocity) * 100) / 100, d: Math.round(Number(duration) * 1000) }, time);
          return false;
        },
        golpe: (pista, time, velocity) => {
          apuntarNota({ p: pista, m: null, v: Math.round(Number(velocity) * 100) / 100, d: 0 }, time);
          return false;
        },
      });
    }
  }

  function apuntarNota(nota, tiempoAudio) {
    const puente = window.MandoMovil;
    if (Date.now() > notasHasta) {
      // Caducada la petición, el oyente se quita (segunda revisión 06-10): si no, cada nota de la sesión
      // seguía pasando por aquí aunque nadie las pidiera ya.
      if (oyenteDeNotas) {
        oyenteDeNotas();
        oyenteDeNotas = null;
      }
      return;
    }
    if (!puente || !puente.reloj) return;
    const hora = puente.reloj.horaDeSalida(Number(tiempoAudio));
    if (!Number.isFinite(hora)) return;
    nota.h = Math.round(hora * 10) / 10;
    notasPendientes.push(nota);
    if (!loteDeNotasEnCamino) {
      loteDeNotasEnCamino = true;
      queueMicrotask(() => {
        loteDeNotasEnCamino = false;
        while (notasPendientes.length) puente.enviar({ v: 1, tipo: 'imagen-notas', para: 'pantallas', notas: notasPendientes.splice(0, 80) });
      });
    }
  }

  // --- UN GESTO, SONIDO E IMAGEN (2026-10-08) ----------------------------------------------------
  // Quien toca solo tiene dos manos: un drop, una subida o un cambio de canción pedidos desde el móvil
  // se le cuentan a las pantallas en cuanto Ravero los ACEPTA, para que la imagen conteste sola en el
  // mismo 1 (mando-ravero, src/mando/imagen-gestos.ts). `horaAudio`: cuándo cae, en la hora del
  // AudioContext (la subida soltada sabe el instante exacto de su impacto); se manda en la hora de
  // salida del reloj común, la misma del ancla. Sin pantallas, nada sale: el relé cobra por mensaje.
  const GESTOS = ['drop', 'energia', 'calma', 'sorprende', 'siguiente', 'variacion', 'break', 'cancion', 'subida-empieza', 'subida-suelta', 'subida-cancela'];

  function gesto(nombre, horaAudio) {
    const puente = window.MandoMovil;
    if (!puente || GESTOS.indexOf(nombre) < 0) return;
    if (!(typeof puente.pantallasDeImagen === 'function' && puente.pantallasDeImagen() > 0)) return;
    let hora = null;
    if (Number.isFinite(horaAudio) && puente.reloj && typeof puente.reloj.horaDeSalida === 'function') {
      const deSalida = Number(puente.reloj.horaDeSalida(horaAudio));
      if (Number.isFinite(deSalida)) hora = Math.round(deSalida * 10) / 10;
    }
    puente.enviar({ v: 1, tipo: 'imagen-gesto', para: 'pantallas', gesto: nombre, hora: hora });
  }

  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente || !puente.extensiones) return;
    puente.extensiones.imagen = { recibir: recibir, soltar: function () {}, gesto: gesto };
    puente.imagen = { dePantalla: dePantalla };
    setInterval(planParaLasPantallas, VIGILAR_PLAN_MS);
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
