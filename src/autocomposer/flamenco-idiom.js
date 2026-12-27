/**
 * IDIOMA FLAMENCO — ornamentación del TOQUE (la falseta) sobre la melodía del lead.
 *
 * El subagente auditó flamenco: la melodía era "correcta pero genérica, no una falseta". La
 * guitarra flamenca no toca notas lisas — LIGA (hammer-on/pull-off), hace mordentes/quejíos y
 * apoyaturas rápidas. Espejo de balkan-idiom.js (trinos/grace sobre la 2ª aumentada): aquí el
 * color es el b2 FRIGIO (el medio tono sobre la tónica = la nota andaluza) y los ligados por
 * semitono del toque. Solo actúa sobre la línea del LEAD y solo en género flamenco.
 *
 * Flags: window.FLAMENCO_ORNAMENTS = false (apaga), FLAMENCO_ORNAMENTS_AMOUNT (0..1, def 1).
 */
(function () {
  'use strict';

  // EL FADER DEL USUARIO MANDA (2026-08-30, oído: "me obliga a subirlo a mano y luego
  // se sube de golpe"). Este gobernador de idioma escribe volúmenes por sección y no
  // consultaba `isChannelVolumeUserHeld`, así que deshacía el ajuste manual al compás
  // siguiente. Mismo guard que ya tenían run-bar, apply-volume-balance y la
  // orquestación por sección. Knob global: window.USER_MIX_HOLD_SECONDS.
  const faderEnManosDelUsuario = (id) => (typeof window.isChannelVolumeUserHeld === 'function')
    && window.isChannelVolumeUserHeld(id);

  function esFlamenco(genero) {
    return String(genero || '').toLowerCase() === 'flamenco';
  }

  // Hash determinista (misma familia que balkan-idiom): el adorno no cambia compás a compás.
  function hash100(seed, indice) {
    let x = (seed * 2654435761 + indice * 40503) >>> 0;
    x ^= x >>> 13;
    return (x >>> 0) % 100;
  }

  function crearNota(pitch, startStep, durationSteps, velocity) {
    // Registro de la guitarra flamenca: aunque el banco llega a C6, la falseta cantábile
    // vive en E2-C5. El techo E5 no bastaba — las muestras C5-E5 ya suenan cristalinas
    // ("piano/campana", el usuario lo seguía oyendo en las más agudas). C5 (72), como
    // guitar-spanish/classical y el LEAD_REGISTER_CEIL.
    const p = Math.max(40, Math.min(72, Math.round(pitch)));
    return (typeof createMidiNote === 'function')
      ? createMidiNote(p, startStep, durationSteps, velocity)
      : { pitch: p, startStep, durationSteps, velocity, selected: false };
  }

  // Los adornos se desplazan en FRACCIÓN DE PASO, no en segundos de reloj: 0.09 s es medio
  // paso a 83 BPM (donde se calibraron a oído) pero el 62% del paso a 104 y el 38% a 64 — el
  // mismo trémolo caía en sitios distintos según la canción fuera lenta o viva. Con la
  // fracción, el gesto es el mismo en todo el rango del género.
  const medioPaso = () => ((typeof window.microShiftDePaso === 'function') ? window.microShiftDePaso(0.5) : 0.09);
  const antesDelPulso = () => ((typeof window.microShiftDePaso === 'function') ? window.microShiftDePaso(-0.24) : -0.04);

  const REGISTRO_SUELO = 40;
  const REGISTRO_TECHO = 72;

  /**
   * EL TROPEZÓN (oído 07-26, "de repente mete algún tropezón o salto en algún compás"):
   * los adornos se construyen SUBIENDO desde la nota base (el picado arranca en p+8, el
   * quejío inflexiona a p+1), y crearNota los aplastaba UNO A UNO contra el techo C5. Con
   * la falseta en el agudo, la carrera descendente [78,77,75,73,71,70] salía como
   * [72,72,72,72,71,70]: cuatro ataques de la MISMA nota a dos notas por paso. Eso no es
   * una carrera, es un atasco — y explica que fuera intermitente (hace falta que el hash
   * dispare el picado Y que la nota esté arriba).
   *
   * Un guitarrista con esa figura no la aplasta: la toca una octava más abajo, en otra
   * posición del mástil. Eso es lo que hace esto — baja la figura ENTERA, conservando su
   * forma interválica, hasta que quepa. Devuelve la figura tal cual si ya cabe.
   */
  function figuraEnRegistro(pitches) {
    let maximo = -Infinity;
    let minimo = Infinity;
    for (const pit of pitches) { if (pit > maximo) maximo = pit; if (pit < minimo) minimo = pit; }
    let desplazamiento = 0;
    while (maximo + desplazamiento > REGISTRO_TECHO && minimo + desplazamiento - 12 >= REGISTRO_SUELO) desplazamiento -= 12;
    while (minimo + desplazamiento < REGISTRO_SUELO && maximo + desplazamiento + 12 <= REGISTRO_TECHO) desplazamiento += 12;
    return desplazamiento ? pitches.map((pit) => pit + desplazamiento) : pitches;
  }

  /**
   * Nota auxiliar de un adorno de UNA sola nota (mordente, apoyatura). Aquí bajar la octava
   * no sirve — el adorno tiene que rozar a su nota principal — así que si el vecino de
   * arriba no cabe se usa el de ABAJO, que en el toque es igual de idiomático (el mordente
   * inferior existe). El caso feo era p=72: el vecino p+1 se clampaba al propio 72 y el
   * adorno se convertía en un doble ataque al unísono, que se oye como un trompicón.
   */
  function vecinoQueCabe(principal, intervalo) {
    const arriba = principal + intervalo;
    if (arriba <= REGISTRO_TECHO) return arriba;
    const abajo = principal - intervalo;
    return abajo >= REGISTRO_SUELO ? abajo : principal;
  }

  function pitchClass(n) {
    return ((Math.round(Number(n) || 0) % 12) + 12) % 12;
  }

  function gradosFlamencosActivos(esMayor) {
    if (esMayor) return [0, 2, 4, 5, 7, 9, 11];
    const scaleName = String(window.state?.autoComposerScale || '').toLowerCase();
    if (/arabic|dominant/.test(scaleName)) return [0, 1, 4, 5, 7, 8, 11];
    return [0, 1, 3, 5, 7, 8, 10];
  }

  function ajustarNotaLargaAlModo(pitch, esMayor) {
    const root = Number(window.state?.autoComposerPhraseRoot);
    if (!Number.isFinite(root)) return pitch;
    const grados = gradosFlamencosActivos(esMayor);
    const rootPc = pitchClass(root);
    const pc = pitchClass(pitch - rootPc);
    if (grados.includes(pc)) return pitch;
    let mejor = pitch;
    let mejorDist = Infinity;
    for (let delta = -2; delta <= 2; delta += 1) {
      const cand = pitch + delta;
      const candPc = pitchClass(cand - rootPc);
      if (!grados.includes(candPc)) continue;
      const dist = Math.abs(delta);
      if (dist < mejorDist || (dist === mejorDist && delta < 0)) {
        mejor = cand;
        mejorDist = dist;
      }
    }
    return mejor;
  }

  function sanitizarFalsetaAlModo(notas, esMayor) {
    if (!Array.isArray(notas) || !notas.length) return notas;
    const root = Number(window.state?.autoComposerPhraseRoot);
    if (!Number.isFinite(root)) return notas;
    const grados = gradosFlamencosActivos(esMayor);
    const rootPc = pitchClass(root);
    return notas.map((nota) => {
      if (!nota || !Number.isFinite(Number(nota.pitch))) return nota;
      const pitch = Number(nota.pitch);
      const rel = pitchClass(pitch - rootPc);
      if (grados.includes(rel)) return nota;
      const dur = Number(nota.durationSteps) || 1;
      const vel = Number(nota.velocity) || 70;
      const esGracia = dur <= 1 && Number.isFinite(Number(nota.microShift)) && vel <= 58;
      if (esGracia) {
        return { ...nota, velocity: Math.max(20, Math.round(vel * 0.72)) };
      }
      return { ...nota, pitch: ajustarNotaLargaAlModo(pitch, esMayor) };
    });
  }

  function gananciaOrnamento() {
    return Number.isFinite(Number(window.FLAMENCO_ORNAMENT_GAIN))
      ? Number(window.FLAMENCO_ORNAMENT_GAIN)
      : 1.3;
  }

  // La fase macro se lee ahora con window.faseMacroDelArreglo (director-de-compas.js):
  // era la misma función en cuatro sitios y el guardián de colisiones la habría cazado.

  // El motor de este director vive ahora en director-de-compas.js, compartido con celta,
  // árabe y balcánica (07-30): el problema —qué ataques sobreviven en el compás propio del
  // género— no era del flamenco, solo se diagnosticó aquí primero. Lo que queda aquí es lo
  // que SÍ es flamenco: los acentos del palo y cuánto aprieta un palo hondo frente a un
  // festero. Los parámetros son EXACTAMENTE los que validó el oído; hay una prueba de
  // equivalencia contra la implementación original en scripts/validate/director-de-compas.js.
  function aplicarDirectorFlamenco(notas, opts) {
    if (typeof window.aplicarDirectorDeCompas !== 'function') return notas;
    opts = opts || {};
    const esDoce = (typeof flamencoEsDoce === 'function') ? flamencoEsDoce() : true;
    const esHondo = PALOS_HONDOS.test(paloActual());
    return window.aplicarDirectorDeCompas(notas, {
      // El compás de 12 apoya en los acentos del palo; los binarios (rumba/tangos), en 1-3-4.
      acentos: esDoce ? acentosDelPalo() : [0, 8, 12],
      stepsPerBar: 16,
      startBar: opts.startBar,
      seed: opts.seed,
      // Un palo hondo (soleá, siguiriya) dice mucho con poco; uno festero admite más ataques.
      // 5/7 → 6/8 (2026-12-26, «tocaría más»): una nota más de cante por compás; lo que de verdad sube son las
      // carreras, que ya no pasan por este tope (marcarGestos). Y EL SOLO DE FALSETA NO SE RECORTA: el director
      // compartido le quita dos ataques a todo «valle», y en flamenco el break es justo donde la guitarra se luce
      // (quedaba en TRES ataques por compás); aquí se le devuelven y se le da uno más.
      maxAtaques: (esHondo ? 6 : 8) + (window.state && window.state.autoComposerFlamencoSoloFase === true ? 3 : 0),
      respiracionFinal: esHondo ? 4 : 3,
      penalizaGracia: esHondo ? 18 : 8,
      penalizaFueraDeAcento: esHondo ? 12 : 4,
    });
  }

  // LO QUE ES UN SOLO GESTO (2026-12-26): las carreras, trémolos y quejíos que escribe el adorno ya van marcados; aquí se
  // marcan las que vienen escritas del generador de falsetas (el picado y el arpegio, nota a nota en semicorcheas, o el
  // arpegio en corcheas de los palos hondos). Una racha es un gesto si son seis notas seguidas o más, cada una al paso
  // siguiente —o al mismo, las fusas—, o un compás entero de corcheas. El director de compás las deja pasar enteras.
  function marcarGestos(notas) {
    return window.aplicarDirectorDeCompas?.gestos ? window.aplicarDirectorDeCompas.gestos.marcarRachas(notas, [[1, 6], [2, 8]]) : notas;
  }

  // LA CARRERA LUCE POR EL CANTE DE AL LADO (2026-12-26). Desde que los gestos pasan enteros por el director de compás
  // (marcarGestos), estos umbrales —subidos tres veces cuando el tope se los comía— llenaban la soleá: medido, mediana
  // de 10 notas por compás y carrera en uno de cada dos, hasta tres en el mismo compás. Un gesto grande (quejío,
  // trémolo o carrera de fusas) por compás como mucho, y solo en los compases que la frase de cuatro tiene para
  // lucirse: en los palos hondos el tercero, el de más empuje (el cuarto cierra y los dos primeros cantan); en los
  // demás, el primero y el tercero. En el solo de falseta, uno más: primero y tercero en los hondos, todos menos el
  // cierre en los festeros. Va por el compás de la CANCIÓN y no por el del clip, que dura dos y se adorna aparte.
  // El compás que ya trae una carrera escrita por el generador es un gesto: ni él ni sus vecinos llevan otro.
  // Lo que no cabe se queda en mordente o ligado, que no quitan sitio al cante.
  const pasosDelCompas = () => Math.max(4, Math.round(Number(window.STEPS) || 0)) || 4;
  function sitioParaLosGestos(notas, esHondo, compasDeInicio) {
    const PASOS_DEL_COMPAS = pasosDelCompas();
    const notasPorCompas = new Map();
    for (const nota of notas) {
      const compas = Math.floor((Number(nota && nota.startStep) || 0) / PASOS_DEL_COMPAS);
      notasPorCompas.set(compas, (notasPorCompas.get(compas) || 0) + 1);
    }
    const enSolo = !!(window.state && window.state.autoComposerFlamencoSoloFase === true);
    const compasesDeLucirse = esHondo ? (enSolo ? [0, 2] : [2]) : (enSolo ? [0, 1, 2] : [0, 2]);
    const primerCompas = Math.max(0, Math.round(Number(compasDeInicio) || 0));
    const compasesConGesto = new Set();
    return {
      cabe(compas) {
        const lejosDeCarreraEscrita = [-1, 0, 1].every((vecino) => (notasPorCompas.get(compas + vecino) || 0) < 8);
        return lejosDeCarreraEscrita && !compasesConGesto.has(compas) && compasesDeLucirse.includes((primerCompas + compas) % 4);
      },
      anotar(compas) { compasesConGesto.add(compas); },
    };
  }

  // Ornamenta la línea con la expresividad del toque: mordente/quejío sobre notas largas y
  // apoyatura/ligado por semitono en las medias. `cantidad` (0..1) escala la densidad de adorno.
  function ornamentarFalseta(notas, seed, cantidad, esMayor, esHondo, compasDeInicio) {
    const salida = [];
    const factor = Math.max(0, Math.min(1, cantidad));
    // 22→32 (2026-08-05, el usuario: "sube la velocidad de la carrera del picado"). ESTE es
    // el picado veloz —el que va a FUSAS, dos notas por paso— frente al del generador de
    // falseta, que va a semicorcheas. Subir aquí es lo que de verdad hace volar la carrera.
    // Los palos hondos suben menos (14→20): en la soleá la carrera es un destello, no el modo.
    const umbralPicado = Math.round((esHondo ? 26 : 32) * factor);   // hondo 20→26 (12-26): el destello, algo más a menudo     // palos hondos: menos carrera, más cante
    const umbralMordente = Math.round((esMayor ? 20 : 30) * factor);   // en mayor, menos cromatismo para no sonar desafinado
    const umbralLigado = Math.round((esHondo ? 34 : 40) * factor);      // deja notas limpias = fraseo que respira
    // TRÉMOLO (07-23, "faltan sonidos característicos de guitarra flamenca"): la repetición rápida
    // de la MISMA nota (el i-m-i-m del pulgar+índice, la seña de granaínas/tremolo). Solo en notas
    // LARGAS de cadencia (dur≥6), no todas.
    const umbralTremolo = Math.round((esHondo ? 32 : 24) * factor);
    // QUEJÍO (el "ay" del cante jondo): sobre la nota ALTA de la falseta (cerca del pico), el
    // llanto flamenco — una inflexión que sube al b2 (el "catch" de la voz), la nota plena, y una
    // CAÍDA lenta por semitonos que se APAGA (velocity que muere) resolviendo grave. Es el gesto
    // MÁS emocional del flamenco: no es virtuosismo (picado) sino desgarro. Propio de palos hondos
    // (soleá/siguiriya), ocasional en el resto.
    const pitchMax = notas.reduce((m, nn) => Math.max(m, Number(nn.pitch) || 0), 0);
    const umbralQuejio = Math.round((esHondo ? 58 : 26) * factor);
    const gestos = sitioParaLosGestos(notas, esHondo, compasDeInicio);   // dónde cabe un gesto grande: uno por compás, y no en todos
    for (let i = 0; i < notas.length; i += 1) {
      const n = notas[i];
      const dur = Number(n.durationSteps) || 1;
      const ini = Number(n.startStep) || 0;
      const compasDeLaNota = Math.floor(ini / pasosDelCompas());
      const cabeUnGesto = gestos.cabe(compasDeLaNota);
      const vel = Number(n.velocity) || 70;
      const p = Number(n.pitch) || 60;
      const h = hash100(seed, i);
      // PROTEGER LA RESOLUCIÓN (07-25, "a veces sobra/falta una nota, el acorde no termina donde debe"):
      // los ornamentos LARGOS que CAMBIAN el final (quejío→acaba en p−3 y añade 4 notas; trémolo/picado→
      // rachas) sobre la ÚLTIMA nota del clip desplazaban el cierre → la falseta no aterrizaba limpia en la
      // tónica (intermitente: solo cuando el hash los disparaba en la última). La última nota se deja PLENA
      // (a lo sumo un mordente/ligado sutil, que no cambian el pitch de cierre).
      const esUltima = (i === notas.length - 1) && true;
      if (cabeUnGesto && !esUltima && dur >= 6 && p >= pitchMax - 2 && h < umbralQuejio) {
        gestos.anotar(compasDeLaNota);
        // El "ay": inflexión al b2 superior (frigio) o 2ª (mayor) → nota plena → caída que se apaga.
        // La figura entera cabe o baja de octava en bloque: aplastar solo el "catch" contra
        // el techo lo dejaba al unísono con la nota plena = doble ataque, no quejío.
        const [inflexion, plena, sollozo, resuelveRaw] = figuraEnRegistro([esMayor ? p + 2 : p + 1, p, p - 1, p - 3]);
        const resuelve = ajustarNotaLargaAlModo(resuelveRaw, esMayor);
        const delQuejio = [
          crearNota(inflexion, ini, 1, Math.round(vel * 0.68)),        // el catch (arriba, corto)
          crearNota(plena, ini + 1, 2, Math.min(122, vel + 4)),        // la nota plena (el grito)
          crearNota(sollozo, ini + 3, 1, Math.round(vel * 0.80)),      // cae un semitono (el sollozo)
          crearNota(resuelve, ini + 4, Math.max(2, dur - 4), Math.round(vel * 0.56)),  // resuelve grave y MUERE
        ];
        for (const notaDelQuejio of delQuejio) { notaDelQuejio.__gesto = 1000 + i; salida.push(notaDelQuejio); }   // un «ay» entero o ninguno
      } else if (cabeUnGesto && !esUltima && dur >= 6 && h < umbralTremolo) {
        gestos.anotar(compasDeLaNota);
        // TRÉMOLO a VELOCIDAD REAL (oído 07-23 "suena como si tocara yo"): a paso de semicorchea
        // el trémolo iba a ~4-6 notas/s a tempo de soleá = trémolo de ESTUDIANTE (el real va a
        // 10-12). DOS golpes por paso vía microShift (el offset en segundos que el motor ya
        // honra): la cuerda de verdad "continua". Jitter i/m en velocity, no en el reloj.
        const golpes = Math.min((dur - 1) * 2, 12);
        for (let k = 0; k < golpes; k += 1) {
          const velK = Math.round(vel * (0.66 + (((h >> (k % 5)) & 1) ? 0.20 : 0)));
          const notaTrem = crearNota(p, ini + Math.floor(k / 2), 1, velK);
          if (k % 2 === 1) notaTrem.microShift = medioPaso();   // la 2ª de cada paso, a medio paso (~32avo)
          notaTrem.__gesto = 1000 + i;
          salida.push(notaTrem);
        }
        salida.push({ ...n, startStep: ini + Math.ceil(golpes / 2), durationSteps: Math.max(1, dur - Math.ceil(golpes / 2)) });
      // dur>=4 → >=3 (2026-08-05): con la falseta ya enriquecida quedan menos notas de
      // cuatro pasos, y la carrera veloz se quedaba sin candidatas (medido: rachas de fusa
      // de 1-2 pasos donde la figura permite cinco). Con 3 pasos caben 6 notas a fusa, que
      // ya es una carrera de verdad.
      } else if (cabeUnGesto && !esUltima && dur >= 3 && h < umbralPicado) {
        gestos.anotar(compasDeLaNota);
        // PICADO a VELOCIDAD REAL: la carrera del guitarrista de concierto va a fusas (~9-11 notas/s), no a
        // semicorcheas de academia. DOS notas por paso (microShift a medio paso) → la carrera
        // VUELA y cae en la resolución, que sí es una nota plena en el pulso. Escala completa
        // descendente: FRIGIA (caída andaluza) en soleá/bulería; MAYOR en alegrías/rumba.
        // La carrera arranca 8-9 semitonos POR ENCIMA de la nota base: con la falseta en el
        // agudo se salía del registro y crearNota la aplastaba nota a nota contra C5 — la
        // carrera descendente se volvía una ametralladora de la misma nota (el "tropezón").
        // Se transporta la figura completa: la escala sigue bajando, solo que una posición
        // más abajo del mástil, que es lo que hace un tocaor cuando no le cabe arriba.
        // CARRERA DE DOS OCTAVAS (2026-08-05): la figura tenía SEIS notas y el largo se
        // capaba a 6, así que la carrera más veloz del motor duraba tres pasos. Un picado
        // de verdad recorre el mástil: se añade la octava superior a la figura (mismos
        // grados +12) y el tope sube a 10 notas — cinco pasos volando a fusas, que es la
        // caída larga que se reconoce como flamenco. Sigue resolviendo SIEMPRE en `p`
        // (la cola de la figura), así que el aterrizaje no cambia.
        const carreraFrigia = figuraEnRegistro([p + 20, p + 19, p + 17, p + 15, p + 13, p + 12, p + 8, p + 7, p + 5, p + 3, p + 1, p]);
        const carreraMayor = figuraEnRegistro([p + 21, p + 19, p + 17, p + 16, p + 14, p + 12, p + 9, p + 7, p + 5, p + 4, p + 2, p]);
        const carreraFull = esMayor ? carreraMayor : carreraFrigia;
        const largo = Math.min(carreraFull.length, Math.max(4, Math.min(dur * 2, esHondo ? 8 : 10)));   // hondo 6→8 (12-26): a tempo de soleá, seis fusas eran medio segundo
        const carrera = carreraFull.slice(carreraFull.length - largo); // la COLA → siempre resuelve en p
        for (let k = 0; k < carrera.length; k += 1) {
          const esResolucion = (k === carrera.length - 1);
          const velK = esResolucion ? Math.min(120, vel + 6) : Math.round(vel * (0.66 + 0.08 * k));   // 0.58→0.66: la carrera se OYE
          // La carrera vuela a 2 notas/paso; la RESOLUCIÓN aterriza EN el pulso siguiente
          // (Math.ceil evita que caiga encima de la nota anterior — cazado en el probe).
          const pasoNota = esResolucion ? ini + Math.ceil(k / 2) : ini + Math.floor(k / 2);
          const notaPic = crearNota(carrera[k], pasoNota, esResolucion ? 2 : 1, velK);
          if (k % 2 === 1 && !esResolucion) notaPic.microShift = medioPaso();
          notaPic.__gesto = 1000 + i;
          salida.push(notaPic);
        }
        const pasosCarrera = Math.ceil((carrera.length - 1) / 2) + 1;
        const resto = dur - pasosCarrera;
        if (resto > 0) salida.push({ ...n, startStep: ini + pasosCarrera, durationSteps: resto });
      } else if (dur >= 3 && h < umbralMordente) {
        // MORDENTE FUGAZ: la nota principal EN el pulso (no desplazada un paso entero — eso
        // sonaba a alumno articulando); el trino vive DENTRO del pulso via microShift (~90ms).
        const vecino = vecinoQueCabe(p, esMayor ? 2 : 1);
        salida.push(crearNota(p, ini, 1, vel));
        const ganMord = gananciaOrnamento();
        const notaMord = crearNota(vecino, ini, 1, Math.min(122, Math.round(vel * 0.6 * ganMord)));   // mordente audible (era ×0.6, tapado)
        notaMord.microShift = medioPaso();                 // el rebote del trino, a medio paso
        salida.push(notaMord);
        salida.push({ ...n, startStep: ini + 1, durationSteps: Math.max(1, dur - 1) });
      } else if (dur >= 2 && h < umbralLigado) {
        // LIGADO / apoyatura ACCIACCATURA: la gracia era un paso ENTERO antes (150-230ms a tempo
        // flamenco = "estudiante"). Ahora la nota principal cae EN el pulso con su duración
        // completa y la gracia se APRETUJA ~40ms antes (microShift negativo) — el hammer-on real.
        const saltoLigado = esMayor ? 2 : 1;
        const desde = (h % 2 === 0) ? vecinoQueCabe(p, saltoLigado) : Math.max(REGISTRO_SUELO, p - saltoLigado);
        // 0.5→0.66 (07-25, "los adornos no se escuchan, tapados/bajos/sin personalidad"): la gracia iba
        // a media velocity y el rasgueo + la nota plena la tapaban → el ligado se perdía. Sube para que se
        // OIGA con carácter (sigue por debajo del pulso, no lo tapa). Knob: window.FLAMENCO_ORNAMENT_GAIN.
        const ganAdornoFla = gananciaOrnamento();
        const notaGracia = crearNota(desde, ini, 1, Math.min(122, Math.round(vel * 0.5 * ganAdornoFla)));
        notaGracia.microShift = antesDelPulso();            // apretujada justo antes del pulso
        salida.push(notaGracia);
        salida.push({ ...n });                             // la principal EN el pulso, duración íntegra
      } else {
        salida.push(n);
      }
    }
    return salida;
  }

  // API: muta midiClip.notes (la línea del lead) si el género es flamenco. Espejo de applyBalkanIdiom.
  function applyFlamencoIdiom(midiClip, opts) {
    opts = opts || {};
    if (!esFlamenco(opts.genre)) return;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return;
    const seed = Math.abs(Math.round(Number(opts.seed) || 0)) % 1000;
    const cantidadRaw = Number(window.FLAMENCO_ORNAMENTS_AMOUNT);
    const cantidad = Number.isFinite(cantidadRaw) ? cantidadRaw : 1;
    // Modo del palo: alegrías/rumba en mayor; el resto conserva el color frigio andaluz.
    const palo = paloActual();
    const esMayor = PALOS_MODO_MAYOR.test(palo)
      || /major|ionian/.test(String(window.state?.autoComposerScale || '').toLowerCase());
    const esHondo = PALOS_HONDOS.test(palo);
    const notas = aplicarDirectorFlamenco(
      marcarGestos(ornamentarFalseta(midiClip.notes, seed, cantidad, esMayor, esHondo, opts.startBar)),
      { seed, startBar: opts.startBar }
    );
    for (const nota of notas) if (nota) delete nota.__gesto;   // la marca es solo para el director (si no corrió, se quita aquí)
    // LEGATO DE CUERDA (oído 07-23 "como si tocara yo"): las notas iban PICOTEADAS — cada una con
    // su hueco de aire antes de la siguiente = alumno articulando nota a nota. En una falseta real
    // la cuerda RESUENA hasta la siguiente pulsación (ligado/campanela). Cada nota se extiende
    // hasta tocar el arranque de la siguiente (huecos ≤3 steps se cierran; los mayores se respetan:
    // son respiraciones de frase).
    if (Array.isArray(notas) && notas.length >= 2) {
      const ordenLeg = notas.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      for (let i = 0; i < ordenLeg.length - 1; i += 1) {
        const iniLeg = Number(ordenLeg[i].startStep) || 0;
        const finLeg = iniLeg + (Number(ordenLeg[i].durationSteps) || 1);
        const sigLeg = Number(ordenLeg[i + 1].startStep) || 0;
        const hueco = sigLeg - finLeg;
        if (hueco > 0 && hueco <= 3) ordenLeg[i].durationSteps = Math.max(1, sigLeg - iniLeg);
      }
    }
    // ARCO DINÁMICO — la falseta RESPIRA (el flamenco no es plano): la intensidad CRECE hacia el
    // pico melódico de la frase y se APAGA en la resolución (el desahogo). Sin este arco todas las
    // notas pegan igual y suena mecánico; con él, la falseta tiene tensión emocional y descanso.
    // Envolvente suave (×0.80–1.0) multiplicada sobre las velocities ya ornamentadas + muerte de la
    // cola (las 2 últimas notas). En hondo el contraste es mayor (más desgarro).
    if (Array.isArray(notas) && notas.length >= 4) {
      let pitchMax = 0;
      let idxPico = 0;
      for (let i = 0; i < notas.length; i += 1) {
        const pit = Number(notas[i].pitch) || 0;
        if (pit > pitchMax) { pitchMax = pit; idxPico = i; }
      }
      const ultimo = notas.length - 1;
      const profundidad = esHondo ? 0.26 : 0.18;   // cuánto se hunden los valles (desgarro)
      const suelo = 1 - profundidad;
      for (let i = 0; i < notas.length; i += 1) {
        // Portion 0→1 subiendo hacia el pico; 1→0 bajando después.
        const forma = (i <= idxPico)
          ? (idxPico > 0 ? suelo + profundidad * (i / idxPico) : 1)
          : (ultimo > idxPico ? suelo + profundidad * (1 - (i - idxPico) / (ultimo - idxPico)) : 1);
        const colaMuere = (i >= ultimo - 1) ? 0.84 : 1;   // las 2 últimas se exhalan
        // DEDOS HUMANOS (oído 07-23 "postizo"): ningún tocaor pulsa dos notas igual — jitter
        // determinista ±8 de velocity por nota (hash, verificable) sobre el arco. Es la
        // dinámica de p-i-m-a real, no la línea de gain plana del sampler.
        const jitterDedo = ((hash100(seed + 137, i) % 17) - 8);
        const v0 = Number(notas[i].velocity) || 70;
        notas[i].velocity = Math.max(14, Math.min(124, Math.round(v0 * forma * colaMuere + jitterDedo)));
      }
    }
    // COMPÁS COMO AUTORIDAD (07-25, Bloque B, doc excelencia #9 "el palo y el compás deben ser la ley
    // formal"): la falseta FLOTABA por encima del compás; ahora FRASEA CON él — acentúa las notas que caen
    // en los tiempos FUERTES del palo (las MISMAS que marca el rasgueo: 12-compás → pasos 0/5/9 = tiempos
    // 12·6·10) y aligera las débiles → la falseta "respira" el compás, no lo ignora. Solo palos de 12
    // (soleá/bulería/alegrías…). Se aplica DESPUÉS del arco de dinámica (el compás manda). Knob:
    // FLAMENCO_COMPAS_ACCENT (inlineado el 2026-10-16: siempre activo)=false.
    if ((typeof window.flamencoEsDoce === 'function') && window.flamencoEsDoce()
        && Array.isArray(notas) && notas.length) {
      const acentosCompas = acentosDelPalo();   // pasos fuertes del 12-compás del PALO (lockeados con el rasgueo)
      const SPB_COMPAS = 16;
      const cercaDeAcento = (paso) => acentosCompas.some((a) => {
        const d = ((paso - a) % SPB_COMPAS + SPB_COMPAS) % SPB_COMPAS;
        return d <= 1 || d >= SPB_COMPAS - 1;   // ±1 step de tolerancia (agógica)
      });
      for (const nota of notas) {
        const pasoEnCompas = ((Number(nota.startStep) || 0) % SPB_COMPAS + SPB_COMPAS) % SPB_COMPAS;
        const factorCompas = cercaDeAcento(pasoEnCompas) ? 1.13 : 0.90;   // acento del palo / tiempo débil aligerado
        nota.velocity = Math.max(12, Math.min(124, Math.round((Number(nota.velocity) || 70) * factorCompas)));
      }
    }
    const notasSanitizadas = sanitizarFalsetaAlModo(notas, esMayor);
    // EL MÁSTIL, AL FINAL DE TODO (2026-08-18, oído: "la solista de flamenco a veces toca
    // de forma que no suena bien del todo"). `crearNota` ya clampea a 40-72, pero las
    // ramas de ornamento reenvían la nota ORIGINAL sin pasar por ella, y antes de llegar
    // aquí han corrido varias capas que suben octavas: la principal acota bien, pero el
    // contorno emocional recalcula su techo como `max(alturas)+5` —relativo al clip, no al
    // género— y trepa por encima. Medido: la falseta salía a 74-81 con el 23% de sus notas
    // por encima del Do5, donde el banco estira la muestra y suena cristalina, "a piano",
    // no a guitarra. Este es el ÚLTIMO punto por el que pasan todas, así que aquí se cierra.
    //   Se PLIEGA por octavas (no se clampea): clampear amontonaría la línea contra el
    // techo y la volvería un pedal — la lección que este repo ya aprendió con el bajo.
    if (Array.isArray(notasSanitizadas)) {
      // El registro lo manda su dueño (symbolic-composer lo publica en
      // window.__registroDelLead); estas constantes quedan de respaldo para cuando el
      // idioma corre sin que aquel haya pasado. Ver la nota del DUEÑO ÚNICO.
      const regFla = window.__registroDelLead;
      const usarPublicado = regFla && String(regFla.genero || '') === 'flamenco'
        && Number.isFinite(Number(regFla.techo)) && Number.isFinite(Number(regFla.suelo))
        && Number(regFla.techo) - Number(regFla.suelo) >= 12;
      const techoFla = usarPublicado ? Number(regFla.techo) : REGISTRO_TECHO;
      const sueloFla = usarPublicado ? Number(regFla.suelo) : REGISTRO_SUELO;
      for (const nota of notasSanitizadas) {
        let altura = Math.round(Number(nota.pitch) || 0);
        if (!Number.isFinite(altura) || altura <= 0) continue;
        while (altura > techoFla) altura -= 12;
        while (altura < sueloFla) altura += 12;
        nota.pitch = altura;
      }
    }
    // UNÍSONOS EXACTOS FUERA (2026-08-18, la otra mitad de "a veces toca de forma que no
    // suena bien del todo"). El plegado de octavas de arriba y los ornamentos pueden dejar
    // DOS notas con el mismo pitch en el mismo paso: al plegar, dos alturas distintas caen
    // en la misma, y las ramas de ornamento reenvían notas que ya existían.
    //   Una guitarra no puede pulsar la misma nota dos veces en el mismo instante, así que
    // esto no es polifonía: son dos disparos del MISMO sample en fase, +6 dB justo en el
    // transitorio de la pulsación, que es lo más fuerte que tiene el ataque.
    //   Medido en 3 canciones (679 notas de falseta): 40 instantes con dos ataques a la vez,
    // de los cuales 21 son segundas y terceras contra una nota grave sostenida —eso SÍ es
    // idiomático, el pulgar tocando el bordón mientras los dedos hacen la falseta, y no se
    // toca— y 4 son unísonos exactos, que son los que se quitan aquí. Se conserva la nota
    // MÁS LARGA del par (la que sostiene la línea) y, a igualdad, la de más velocity.
    //   NO se tocan las segundas menores simultáneas (otros 4 casos): suenan ásperas pero
    // pueden ser un mordente legítimo cruzándose con la línea, y eso es criterio musical,
    // no un defecto demostrable. Quedan anotadas como pendiente de oído.
    if (Array.isArray(notasSanitizadas)) {
      const mejorPorInstante = new Map();
      const sobrantes = new Set();
      for (const nota of notasSanitizadas) {
        const clave = `${Math.round((Number(nota.startStep) || 0) * 1000)}:${Number(nota.pitch) || 0}`;
        const previa = mejorPorInstante.get(clave);
        if (!previa) { mejorPorInstante.set(clave, nota); continue; }
        const duracionPrevia = Number(previa.durationSteps) || 1;
        const duracionActual = Number(nota.durationSteps) || 1;
        const ganaLaActual = duracionActual > duracionPrevia
          || (duracionActual === duracionPrevia && (Number(nota.velocity) || 0) > (Number(previa.velocity) || 0));
        sobrantes.add(ganaLaActual ? previa : nota);
        if (ganaLaActual) mejorPorInstante.set(clave, nota);
      }
      if (sobrantes.size) {
        for (let i = notasSanitizadas.length - 1; i >= 0; i -= 1) {
          if (sobrantes.has(notasSanitizadas[i])) notasSanitizadas.splice(i, 1);
        }
      }
    }
    if (notasSanitizadas && notasSanitizadas.length) midiClip.notes = notasSanitizadas;
  }

  // ── COMPÁS por PALO ──────────────────────────────────────────────────────────────────────
  // Palos de 12 tiempos (compás 3+3+2+2+2, acentos 12-3-6-8-10) vs palos BINARIOS (en 4).
  // El nombre de la receta ES el palo (solea/buleria/rumba/tangos/alegrias/fandango).
  // Palos de modo MAYOR (2º grado a un tono) y palos HONDOS (sobrios, de cante jondo). Las
  // mismas listas viven en flamenco-melody y apply-harmony: si se separan, la melodía adorna
  // en frigio sobre acordes mayores.
  const PALOS_MODO_MAYOR = /^(alegrias|rumba|tanguillo|cantina|cantinas)$/;
  const PALOS_HONDOS = /^(solea|fandango|siguiriya|seguiriya|cana|tientos)$/;
  // ACENTOS del compás de 12, por palo. La soleá/bulería/alegrías van 12-3-6-8-10 (los apoyos
  // caen en los pasos 0-5-9). La SIGUIRIYA no: su compás es la amalgama 1-2-[3]-4-5-[6]-7-[8]-
  // 9-10-[11], con los apoyos en 1-3-5-8-11 → pasos 0-2-4-7-10. Es LA seña que la distingue de
  // la soleá; tocarla con los acentos de soleá la convierte en una soleá lenta.
  const ACENTOS_SIGUIRIYA = [0, 2, 4, 7, 10];
  const ACENTOS_DOCE = [0, 5, 9];
  function acentosDelPalo() {
    return /^(siguiriya|seguiriya)$/.test(paloActual()) ? ACENTOS_SIGUIRIYA : ACENTOS_DOCE;
  }
  window.flamencoAcentosDelPalo = acentosDelPalo;
  const PALOS_CUATRO = /^(rumba|tangos|tientos|farruca|tanguillo)$/;
  function paloActual() {
    const st = window.state || {};
    return String(((st.autoComposerSongRecipe) || {}).subgenre || (st.autoComposerSongRecipe || {}).name || '').toLowerCase();
  }
  // true = 12 (soleá/bulería...), false = 4 (rumba/tangos). Default 12 (el compás flamenco por
  // antonomasia) salvo que el palo sea explícitamente binario.
  function flamencoEsDoce() {
    // EL COMPÁS DE 12 ES DE LA BASE FLAMENCA (2026-10-08, el usuario en techno + flamenco: «parece que se va
    // del ritmo»). El rasgueo del alma ponía sus acentos de 12 (pasos 0, 5, 9) contra el bombo a negras del
    // techno (0, 4, 8, 12): el 5 y el 9 caen a destiempo. Cuando el flamenco es el ALMA sobre otra base —o
    // invitado en ella (la falseta del techno)—, toca BINARIO, como en la rumba o los tangos, que es como se
    // fusiona de verdad. Knob: window.FLAMENCO_BINARIO_SOBRE_OTRA_BASE = false.
    if (window.FLAMENCO_BINARIO_SOBRE_OTRA_BASE !== false) {
      const reparto = (window.RepartoDePapeles && typeof window.RepartoDePapeles.actual === 'function') ? window.RepartoDePapeles.actual() : null;
      const base = (reparto && reparto.activo) ? reparto.base : String((window.state || {}).autoComposerGenre || '').toLowerCase();
      if (base && base !== 'flamenco') return false;
    }
    const p = paloActual();
    if (PALOS_CUATRO.test(p)) return false;
    return true; // PALOS_DOCE y cualquier otro
  }
  window.flamencoEsDoce = flamencoEsDoce;
  // Cajón y palmas son de este idioma: el fill genérico no los pisa. Cuelga de flamencoEsDoce: sin global nuevo.
  flamencoEsDoce.escribeLaBateria = (genero) => String(genero || '').toLowerCase() === 'flamenco';

  // Reescribe el patrón de cajón/palmas por PALO (override incondicional en flamenco, como
  // applyBalkanDrums/applyCeltaDrums). 12: golpe en 1/6/10, slap en 3/8/12, palmas en los 6
  // acentos + remate 13-15. 4 (rumba/tangos): cajón binario + palmas a contratiempo.
  function applyFlamencoDrums(estado) {
    estado = estado || window.state;
    if (!estado || !estado.patterns) return;
    if (String(estado.autoComposerGenre || '').toLowerCase() !== 'flamenco') return;
    const bloqueado = (t) => estado.lockedTracks && typeof estado.lockedTracks.has === 'function' && estado.lockedTracks.has(t);
    const set = (track, lista, fuertes, velFuerte, velFlojo) => {
      const arr = estado.patterns[track];
      if (!Array.isArray(arr) || bloqueado(track)) return;
      const steps = new Set(lista);
      const fuertesSet = new Set(fuertes);
      for (let i = 0; i < 16; i += 1) arr[i] = steps.has(i);
      const vel = estado.patternVelocities && estado.patternVelocities[track];
      if (Array.isArray(vel)) {
        for (let i = 0; i < 16; i += 1) vel[i] = steps.has(i) ? (fuertesSet.has(i) ? velFuerte : velFlojo) : 0;
      }
      if (typeof window.syncPatternToBank === 'function') { try { window.syncPatternToBank(track); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
    };
    // El flamenco NO lleva kit de batería (ni hi-hat, ni platos, ni toms) — la percusión son las
    // PALMAS y, como mucho, un CAJÓN (moderno, del flamenco de los 70 en adelante). Silenciar TODO el kit
    // para que no suene a "batería": solo cajón (kick=golpe grave, snare=slap de la tapa) + palmas.
    ['hihat', 'openhat', 'tom', 'tom1', 'tom2', 'crash', 'ride', 'perc', 'shaker', 'cowbell', 'rimshot'].forEach((t) => set(t, [], [], 0, 0));
    const palo = paloActual();
    const hondo = PALOS_HONDOS.test(palo);
    // SNARE = SLAP DE TAPA con madera real (Lote 3 largo): el synth sigue VETADO ("sigo
    // oyendo ritmo de batería") — el interceptor maybeTriggerFlamencoDrum enruta el rol
    // snare al golpe agudo del banco tapa-de-madera (o silencio si no está cargado; nunca
    // synth). Los palos HONDOS van sin slap (el cajón sobrio de soleá); los festeros
    // llevan la tapa en los acentos complementarios del compás. Los patrones de snare
    // se escriben más abajo por metro.
    // Nº de compás (para VARIAR las palmas y que no suenen monótonas cada compás).
    const compasN = Math.floor((Number(estado.playbackStepCounter) || 0) / 16);
    // SEED POR CANCIÓN (auditoría 07-17): la rotación iba solo por compasN → dos
    // canciones del mismo palo llevaban la MISMA secuencia de palmas compás a compás.
    // El offset por canción desfasa la rueda; el pool además es POR PALO (antes los 6
    // palos de 12 compartían las mismas 3 variantes: soleá=bulería=alegrías en palmas).
    const varCancion = Math.abs(Number(estado.autoComposerSongCounter) || 0);
    if (flamencoEsDoce()) {
      // COMPÁS DE 12: palmas por CARÁCTER del palo — la soleá/fandango van sobrias (aire
      // entre palmas), la bulería mete CONTRATIEMPOS (los palmeros redoblan), alegrías las
      // clásicas festeras. Redoble de remate al cierre de frase (~cada 4) en todos.
      const POOLS_PALMAS_12 = {
        sobria: [
          [0, 5, 7, 9, 11],
          [0, 2, 5, 9, 11],
          [0, 5, 9, 11],
        ],
        contratiempo: [
          [0, 2, 3, 5, 7, 9, 10, 11],
          [0, 1, 3, 5, 8, 9, 11],
          [0, 2, 5, 6, 7, 9, 11, 12],
        ],
        festera: [
          [0, 2, 5, 7, 9, 11],
          [0, 3, 5, 8, 9, 11],
          [0, 2, 5, 7, 9, 11, 12],
        ],
      };
      // Las palmas de la siguiriya tienen su propia rueda: las de soleá caen en 0-5-9 y la
      // desdibujarían justo en lo que la hace reconocible.
      const POOL_PALMAS_SIGUIRIYA = [
        [0, 2, 4, 7, 10],
        [0, 2, 4, 7, 10, 11],
        [0, 4, 7, 10],
      ];
      const poolPalmas = /^(siguiriya|seguiriya)$/.test(palo) ? POOL_PALMAS_SIGUIRIYA
        : (hondo ? POOLS_PALMAS_12.sobria
          : (/buleria/.test(palo) ? POOLS_PALMAS_12.contratiempo : POOLS_PALMAS_12.festera));
      const idxPalmas = (((compasN + varCancion) % poolPalmas.length) + poolPalmas.length) % poolPalmas.length;
      let palmas = poolPalmas[idxPalmas].slice();
      if (compasN % 4 === 3) palmas = palmas.concat([13, 14, 15]); // redoble/remate de frase
      set('clap', palmas, acentosDelPalo(), 80, 56);
      // Golpe grave del cajón en los acentos fuertes — POR PALO (oído 07-18 "llevan todas
      // la misma base"): la bulería añade el empujón fantasma hacia el cierre (11); la
      // soleá/fandango se quedan en los 3 apoyos sobrios.
      const acentos = acentosDelPalo();
      const kick12 = /buleria/.test(palo) ? [0, 5, 9, 11] : acentos;
      set('kick', kick12, acentos, hondo ? 82 : 92, hondo ? 68 : 74);
      // SLAP en los acentos complementarios del 12 (tiempos 3/8/12 → steps 2/7/11):
      // la tapa contesta al golpe grave. Hondos sin slap (sobrio).
      set('snare', hondo ? [] : [2, 7, 11], [11], 62, 50);
      set('bass', acentos, acentos, 96, 80);
    } else {
      // BINARIO. LA RAMA DE 12 MIRA `hondo` Y ESTA NO LO HACÍA (2026-09-15, medido): cinco
      // palos entran aquí (rumba, tangos, tientos, farruca, tanguillo) y solo los tangos
      // tenían excepción — o sea que el TIENTO, que es hondo y pesado, y la FARRUCA, que es
      // marcial, llevaban las palmas a contratiempo FESTERAS de la rumba y su mismo cajón.
      // Se notaba: en la tanda de variedad, farruca≈tientos salió a 0,990 de CLAP, el par
      // más igual de los siete palos medidos. Eran el mismo palo con otro nombre. Ahora cada
      // uno lleva su compás, que es lo primero que distingue a dos flamencos binarios.
      const palmasFesteras = ((compasN + varCancion) % 2 === 0) ? [2, 6, 10, 14] : [2, 4, 6, 10, 12, 14];
      // TIENTOS: hondo. Palmas SORDAS y con aire (nunca el contratiempo, que es lo que lo
      // volvía festero), cajón pesado en los dos pulsos y NADA de slap — el mismo criterio
      // sobrio que ya se aplica a los hondos de 12.
      // FARRUCA: marcial. La marcha de cuatro apoyos y la tapa marcando firme el backbeat:
      // es la del baile varonil, va cuadrada, no sincopada.
      // TANGUILLO: la amalgama de Cádiz (3+3+2), que es justo lo que lo hace juguetón y lo
      // que lo separaba de la rumba solo por el tempo.
      const esTientos = /tientos/.test(palo);
      const esFarruca = /farruca/.test(palo);
      const esTanguillo = /tanguillo/.test(palo);
      // TANGOS: el 1 CALLA y las palmas caen en 2, 3 y 4 (2026-11-16, juez de caras: llevaba las festeras de la rumba,
      // a contratiempo, y su carta pide las palmas en 4-8-12). Ese silencio en la cabeza es lo que lo hace tangos; cada
      // dos compases los palmeros doblan con el contratiempo de los tres, sin tocar nunca el 1.
      const esTangos = /tangos/.test(palo) && !esTanguillo;
      const palmasBin = esTientos ? (((compasN + varCancion) % 2 === 0) ? [0, 8] : [0, 4, 8, 12])
        : esTangos ? (((compasN + varCancion) % 2 === 0) ? [4, 8, 12] : [4, 6, 8, 10, 12, 14])
        : esFarruca ? [0, 4, 8, 12]
          : esTanguillo ? [0, 3, 6, 8, 11, 14]
            : palmasFesteras;
      set('clap', palmasBin, esTientos ? [0, 8] : (esTangos ? [4, 8, 12] : []), esTientos ? 68 : 76, esTientos ? 48 : (esTangos ? 60 : 76));
      // Cajón por palo: los TANGOS llevan el dum doble característico (0 y el "y" del 1);
      // la rumba el golpe seco en los 2 pulsos.
      const kickBin = /tangos/.test(palo) ? [0, 3, 8]
        : esFarruca ? [0, 4, 8, 12]
          : esTanguillo ? [0, 6, 8, 14]
            : [0, 8];
      set('kick', kickBin, [0, 8], esTientos ? 84 : 90, esTientos ? 70 : 76);
      // Slap de tapa: el hondo no lo lleva (sobrio), la farruca lo lleva FUERTE (marcha).
      set('snare', esTientos ? [] : [4, 12], [12], esFarruca ? 74 : 58, esFarruca ? 60 : 48);
      set('bass', [0, 8], [0, 8], 98, 88);
    }

    // ── REMATE DE CIERRE ────────────────────────────────────────────────────────────────
    // "El final de las canciones, la despedida, queda raro" (oído 07-26). La despedida es
    // un morendo GENÉRICO (ENDING_GESTURE en run-bar: energía y velocity ×0.5 en los
    // últimos compases) y a casi todos los géneros les vale. Al flamenco no: un palo NO
    // se desvanece, se REMATA. La soleá y la bulería cierran con la llamada y el golpe
    // seco en el "1", todos a una, y ahí se acaba. Un fundido en flamenco suena a que
    // alguien ha bajado el fader a mitad de la falseta — que es exactamente lo que pasaba.
    //
    //   penúltimo compás → LA LLAMADA: redoble de palmas que crece hacia el final del compás
    //   último compás    → EL CIERRE:  golpe en el 1, los acentos del compás, y SILENCIO
    //                                  después del último acento (el remate calla, no se apaga)
    //
    // (knob retirado el 2026-10-17: maduro, inlineado). El morendo de energía se sigue aplicando (la
    // canción baja), lo que se recupera es la PEGADA del golpe final — en run-bar.js.
    const cierre = compasDeCierreFlamenco(estado);
    if (cierre === 'llamada') {
      const acentos12 = flamencoEsDoce() ? acentosDelPalo() : [0, 8];
      set('clap', acentos12.concat([11, 12, 13, 14, 15]), [13, 14, 15], 104, 72);
      set('kick', acentos12, acentos12, 96, 84);
      set('snare', [15], [15], 88, 88);              // la tapa anuncia el cierre
    } else if (cierre === 'remate') {
      // Todos al "1" y a los dos apoyos siguientes; de ahí al final, nada. El silencio
      // ES el remate: sin él el cierre no se oye como final, sino como un compás más.
      set('clap', [0, 2, 3], [0], 118, 92);
      set('kick', [0, 3], [0], 118, 96);
      set('snare', [0, 2], [0], 100, 84);
      set('bass', [0], [0], 118, 118);
    }
  }

  /**
   * ¿Este compás es el cierre de la canción? 'llamada' (penúltimo), 'remate' (último) o null.
   * Se apoya en el reloj de canción en compases — el mismo que usa ENDING_GESTURE — porque la
   * fase macro 'outro' es una rejilla demasiado gruesa para apuntar a UN compás concreto.
   */
  function compasDeCierreFlamenco(estado) {
    const st = estado || window.state || {};
    const compasesDeCancion = Number(st.autoComposerSongBars);
    const compasEnCancion = Number(st.autoComposerBarEnCancion);
    if (!Number.isFinite(compasesDeCancion) || !Number.isFinite(compasEnCancion)) return null;
    if (compasesDeCancion < 8) return null;
    const restantes = compasesDeCancion - compasEnCancion;
    if (restantes === 0) return 'remate';
    if (restantes === 1) return 'llamada';
    return null;
  }
  window.compasDeCierreFlamenco = compasDeCierreFlamenco;
  window.applyFlamencoDrums = applyFlamencoDrums;

  // INTERCEPTOR A NIVEL DE TRIGGER (espejo de maybeTriggerCelticDrum/latin/arabic): el flamenco NO
  // tiene CAJA (snare) ni platos ni hi-hat ni toms — solo PALMAS y CAJÓN. Silenciar el patrón base
  // no basta: los fills, los golpes de cadencia (apply-cadence-drum-hits) y los ghost (apply-snare-ghost)
  // disparan triggerSnare DIRECTAMENTE, saltándose el patrón. Este interceptor los caza en el trigger:
  // devuelve true (suprime, no suena) para todo lo que sea KIT; false para palmas/golpe (dejan sonar el
  // synth). Cableado en trigger-snare/hat/tom/crash/ride.
  // SLAP DEL CAJÓN con MADERA REAL (Lote 3 largo): el snare SYNTH está vetado a oído
  // ("sigo oyendo ritmo de batería") y no hay sample de cajón — pero el banco tapa-de-madera
  // (tambor de hendidura, CC0, ya en assets) da un golpe seco de TAPA creíble: su zona
  // aguda (midi 41) es un crack de madera, no una caja de kit. Si el banco no está
  // cargado → SILENCIO (nunca el synth vetado). Knob: window.FLAMENCO_SLAP = false.
  let slapPreloadPedido = false;
  function triggerFlamencoSlap(time, velocity) {
    if (typeof window.isBankCached !== 'function' || typeof window.getCachedBankSampleMap !== 'function') return false;
    if (!window.isBankCached('tapa-de-madera')) {
      if (!slapPreloadPedido && typeof window.preloadInstrumentBanks === 'function') {
        slapPreloadPedido = true;
        try {
          const p = window.preloadInstrumentBanks(['tapa-de-madera']);
          if (p && typeof p.catch === 'function') p.catch(() => { slapPreloadPedido = false; });
        } catch (e) { slapPreloadPedido = false; }
      }
      return false;
    }
    const ctx = window.audioCtx;
    if (!ctx) return false;
    const map = window.getCachedBankSampleMap('tapa-de-madera');
    if (!map || !map.length) return false;
    let zona = null; let mejor = Infinity;
    for (const z of map) {
      const dist = Math.abs((Number(z.midi) || 0) - 41);      // tabla AGUDA = la tapa
      if (dist < mejor) { mejor = dist; zona = z; }
    }
    const buffer = zona && (zona.buffer || (Array.isArray(zona.layers) && zona.layers[0] && zona.layers[0].buffer));
    if (!buffer || !(Number(buffer.duration) > 0.02)) return false;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.detune.value = (((Number(time) || 0) * 17) % 7 - 3) * 14;  // golpe a golpe no idéntico
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0.06, Math.min(1.2, (Number(velocity) || 0.6))) * 0.6;
      src.connect(gain);
      gain.connect(window.busDelContexto(ctx, window.drumsBus));
      src.start(time);
      const reg = window.AudioNodeRegistry;
      if (reg && typeof reg.registerNode === 'function') {
        const srcId = reg.registerNode(src, 'flamenco-slap');
        const gainId = reg.registerNode(gain, 'flamenco-slap');
        src.onended = () => { reg.release(srcId); reg.release(gainId); };
      } else {
        src.onended = () => { try { src.disconnect(); gain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } };
      }
      return true;
    } catch (e) { return false; }
  }

  function maybeTriggerFlamencoDrum(role, time, velocity) {
    const st = window.state;
    if (!st || String(st.autoComposerGenre || '').toLowerCase() !== 'flamenco') return false;
    if (role === 'snare') {
      // El rol snare pasa de "suprimido" a SLAP de madera sampleado (o silencio si el
      // banco no llegó). true siempre: el synth vetado jamás suena.
      try { triggerFlamencoSlap(time, velocity); } catch (e) { window.RedDeFallos?.avisar(e, 'triggerFlamencoSlap'); }
      return true;
    }
    // Roles de KIT que el flamenco NO tiene → suprimir (true = el llamante aborta sin sonar).
    if (role === 'hihat' || role === 'hihatOpen' || role === 'openhat'
        || role === 'tom' || role === 'crash' || role === 'ride' || role === 'perc') return true;
    return false; // kick (golpe del cajón) y clap (palmas) dejan sonar el synth
  }
  window.maybeTriggerFlamencoDrum = maybeTriggerFlamencoDrum;

  // ══════════════════════════════════════════════════════════════════════════
  // DINÁMICA POR SECCIÓN — el ALMA del tablao (molde de applyArabicSectionDynamics).
  // El flamenco real respira por estructura: entrada templada → el compás sube →
  // clímax con las palmas arriba → y el momento sagrado: EL SOLO DE FALSETA — palmas
  // y cajón CALLAN, el rasgueo casi desaparece y la guitarra queda sola contando lo
  // suyo (el espacio de improvisación). La fase macro 'break' ES ese solo; 'build'
  // es la llamada (las palmas vuelven pidiendo el compás). Sin esto, la textura era
  // un muro constante: todo sonando siempre igual.
  // ══════════════════════════════════════════════════════════════════════════
  const FLAMENCO_SECTION_TEXTURE = {
    intro:     { rasgueo: 0.50, palmas: 0.40, cajon: 0.40, bass: 0.60, falseta: 1.00 },
    build:     { rasgueo: 0.85, palmas: 1.08, cajon: 0.85, bass: 0.85, falseta: 0.98 },
    prechorus: { rasgueo: 0.88, palmas: 1.05, cajon: 0.88, bass: 0.85, falseta: 0.98 },
    verse:     { rasgueo: 0.95, palmas: 0.90, cajon: 0.92, bass: 0.85, falseta: 1.00 },
    groove:    { rasgueo: 1.00, palmas: 0.95, cajon: 0.95, bass: 0.85, falseta: 1.00 },
    chorus:    { rasgueo: 1.05, palmas: 1.15, cajon: 1.05, bass: 0.90, falseta: 1.00 },
    peak:      { rasgueo: 1.08, palmas: 1.20, cajon: 1.08, bass: 0.92, falseta: 1.00 },
    drop:      { rasgueo: 1.08, palmas: 1.20, cajon: 1.08, bass: 0.92, falseta: 1.00 },
    // EL SOLO: la falseta sola con el bajo susurrando. El rasgueo no muere del todo
    // (un golpe fantasma de fondo ancla el compás en la memoria del oyente).
    break:     { rasgueo: 0.12, palmas: 0.00, cajon: 0.00, bass: 0.42, falseta: 1.10 },
    breakdown: { rasgueo: 0.12, palmas: 0.00, cajon: 0.00, bass: 0.42, falseta: 1.10 },
    bridge:    { rasgueo: 0.60, palmas: 0.50, cajon: 0.55, bass: 0.62, falseta: 1.05 },
    outro:     { rasgueo: 0.55, palmas: 0.40, cajon: 0.45, bass: 0.52, falseta: 0.95 },
    final:     { rasgueo: 1.00, palmas: 1.10, cajon: 1.00, bass: 0.88, falseta: 1.00 },
    loop:      { rasgueo: 1.00, palmas: 0.95, cajon: 0.95, bass: 0.85, falseta: 1.00 },
  };
  let ultimaFaseFlamenca = null;
  let enRemate = false;
  function applyFlamencoSectionDynamics() {
    const st = window.state;
    if (!st) return;
    const fase = String(st.autoComposerMacroPhase || 'loop').toLowerCase();
    if (fase === ultimaFaseFlamenca) return;           // solo al CAMBIAR de sección
    const tex = FLAMENCO_SECTION_TEXTURE[fase] || FLAMENCO_SECTION_TEXTURE.loop;
    ultimaFaseFlamenca = fase;
    // Bandera del SOLO: la lee flamenco-melody (más picado, la guitarra se luce).
    st.autoComposerFlamencoSoloFase = (fase === 'break' || fase === 'breakdown');
    if (typeof setChannelVolume === 'function' && st.channels) {
      // UN FADER, UN DUEÑO (2026-11-10, medido con el espía de faders): la falseta se escribía aquí a 1,00 y el director
      // musical, que tiene papel para ella en cada fase, la llevaba a su objetivo en el mismo compás (1,00 → 0,42 en el
      // primero de la intro). Solo la falseta: el director tiene papel también para el rasgueo, pero su fader no lo
      // mueve (medido: sin esta textura el rasgueo se quedaba a 0,77 en el solo del break en vez de 0,12).
      const loDirigeElDirector = (id) => id === 'lead' && Number.isFinite(window.DirectorMusical?.volObjetivo?.('flamenco', fase, id));
      const setVol = (id, v) => {
        if (loDirigeElDirector(id)) return;
        if (st.channels[id] && !st.channels[id].muted && !faderEnManosDelUsuario(id)) {
          // El 0.00 del solo (palmas/cajón fuera) es silencio PEDIDO: se sella para que
          // la siembra y el balance no lo resuciten a mitad de falseta (censo de pausas
          // 2026-07-31, S1). El restaurador de salida y la fase siguiente lo limpian.
          try { setChannelVolume(id, v, v <= 0.001 ? { silencioIntencional: "flamenco-seccion" } : { nivelDeSeccion: true }); } catch (e) { window.RedDeFallos?.avisar(e, 'setChannelVolume'); }
        }
      };
      setVol('guitar_rhythm', tex.rasgueo);
      setVol('clap', tex.palmas);
      setVol('kick', tex.cajon);
      setVol('bass', tex.bass);
      setVol('lead', tex.falseta);
      // Capas de APOYO (strings/instrument componen dobles de guitarra en flamenco):
      // a media voz siempre — son relleno, no protagonistas — y FUERA en el solo
      // (auditoría 07-15: eran parte del "muro constante").
      setVol('strings', tex.rasgueo * 0.5);
      setVol('instrument', tex.rasgueo * 0.5);
    }
  }
  // Tick por compás (lo llama run-bar-maintenance, como applyArabicVariationTick):
  // barato, y al salir del género resetea para re-aplicar limpio si se vuelve.
  function applyFlamencoVariationTick() {
    const st = window.state;
    if (!st || String(st.autoComposerGenre || '').toLowerCase() !== 'flamenco') {
      if (ultimaFaseFlamenca !== null) {
        // RESTAURAR al salir del género (oído 07-19 "los subgéneros se arrastran"): si
        // salimos en 'break' (palmas=0, cajón=0, rasgueo=0.12) esos volúmenes quedaban
        // PEGADOS al género siguiente hasta el volume-balance (~4 ciclos).
        // Al DEFAULT del canal, no a 1 (censo de pausas 2026-07-31, S11): el 1 plano era
        // un pico de un compás (kick a 1 cuando su default es 0.78) hasta que el balance
        // convergía. La tabla es la misma que usa el balance (fuente única).
        if (st && st.channels && typeof setChannelVolume === 'function') {
          const volsNeutros = window.AUTO_COMPOSER_DEFAULT_CHANNEL_VOLS || {};
          ['guitar_rhythm', 'clap', 'kick', 'bass', 'lead', 'instrument', 'strings'].forEach((id) => {
            if (st.channels[id] && !st.channels[id].muted && !faderEnManosDelUsuario(id)) { try { setChannelVolume(id, Number(volsNeutros[id]) || 0.75); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
          });
        }
        ultimaFaseFlamenca = null;
        if (st) st.autoComposerFlamencoSoloFase = false;
      }
      return;
    }
    applyFlamencoSectionDynamics();
    // El remate manda sobre la textura de sección: en 'outro' el rasgueo está a 0.55 y las
    // palmas a 0.40 — con esos niveles el cierre no cierra, se insinúa. Los dos compases del
    // remate los sube al frente y luego deja que la sección vuelva a mandar (se fuerza
    // reevaluando la fase, porque applyFlamencoSectionDynamics solo actúa al CAMBIAR de fase).
    const cierreTick = (typeof compasDeCierreFlamenco === 'function') ? compasDeCierreFlamenco(st) : null;
    if (cierreTick && typeof setChannelVolume === 'function' && st.channels) {
      const subir = (id, v) => {
        if (st.channels[id] && !st.channels[id].muted && !faderEnManosDelUsuario(id)) { try { setChannelVolume(id, v); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
      };
      const fuerza = (cierreTick === 'remate') ? 1.12 : 1.0;
      subir('guitar_rhythm', fuerza);
      subir('clap', fuerza);
      subir('kick', fuerza * 0.95);
      subir('bass', fuerza * 0.92);
      subir('lead', 1.0);
      enRemate = true;
    } else if (enRemate) {
      enRemate = false;
      ultimaFaseFlamenca = null;      // que la textura de sección se re-aplique limpia
      applyFlamencoSectionDynamics();
    }
  }
  window.applyFlamencoVariationTick = applyFlamencoVariationTick;

  window.applyFlamencoIdiom = applyFlamencoIdiom;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[FlamencoIdiom] falseta/ornamentación + compás por palo cargado');
})();
