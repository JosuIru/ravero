/**
 * LA GUITARRA METAL DE LOS DUROS — guitarrazos salteados en techno, hardtechno e industrial (2026-10-08).
 * ============================================================================
 * Usuario: «¿y algunos guitarreos metaleros en alguna canción, así salteada?». El techno industrial de
 * toda la vida (el metal industrial alemán y el americano, el EBM con guitarras): la máquina manda y, en un tramo de algunas
 * canciones, entra una guitarra distorsionada con power chords y chug, y se va.
 *
 *   · CUÁNDO: una o dos de cada diez canciones, a solas y en la mezcla (determinista por nº de canción, con cuatro
 *     canciones de descanso entre dos; hasta el 11-17 eran 4 de cada 10 y todas las de la mezcla), en la SEGUNDA MITAD del pico del
 *     clímax (o del último pico). Fuera de esa ventana la pista calla: es un invitado, no un miembro.
 *   · QUÉ: power chords (raíz, quinta, octava) en el registro grave de la guitarra, sobre la raíz de CADA
 *     compás —la misma que leen bajo y acordes—, así que sigue la armonía oscura y también el tritono y el
 *     bII de la ruptura salvaje. Tres figuras que rotan por compás: CHUG a semicorcheas en palm mute con
 *     acentos, GALOPE (corchea y dos semicorcheas) y STOMP a medio tiempo. Entra con un acorde tenido y cada
 *     cuarto compás remata rozando la b2 (el giro frigio del metal).
 *   · DÓNDE: pista propia `guitarra_metal` (el patrón de `segunda_voz`: la añade el envoltorio del
 *     blueprint, la declara el mapa, la siembra la fuerza y este escritor calla fuera de su tramo), banco
 *     `guitar-electric` con el drive del ampli a nivel de metal (trigger-one-shot).
 *
 * LA BARAJA DE LA GUITARRA (qué carta toca en cada tramo y qué figura en cada compás) vive en guitarra-metal-cartas.js,
 * que se carga después y cuelga `cartaDelTramo` y `compasDeLaCarta` de este mismo namespace.
 *
 * Knobs: window.GUITARRA_METAL_TECHNO = false (sin guitarra) · window.GUITARRA_METAL_FORZAR = true (en
 * todas las canciones, para oírla). Namespace único: window.GuitarraMetalDeLosDuros.
 */
(function () {
  'use strict';

  const GENEROS = /^(techno|hardtechno|industrial)$/;
  const ID_DE_LA_PISTA = 'guitarra_metal';
  const BANCO = 'guitar-electric';
  // UN INVITADO QUE SALE EN TODAS DEJA DE SER UN INVITADO (2026-11-17, el usuario: «sobra un montón de guitarra; alguna vez
  // está bien, pero que salga en todas hace que Ravero se quede sin repertorio, convierte todo en la misma canción… una
  // de 10 o dos de 10, como mucho, y bien separadas»). Eran 4 de cada 10 canciones a solas (con rachas de tres seguidas:
  // la 7, la 8 y la 9) y TODAS en la mezcla. Ahora el sorteo es el mismo a solas y en la mezcla, y entre dos canciones con
  // guitarra pasan al menos cuatro sin ella: en la práctica, una o dos de cada diez.
  const CANCIONES_CON_GUITARRA = 18;        // de cada 100 en el sorteo; la separación deja menos
  const CANCIONES_DE_DESCANSO = 4;          // sin guitarra después de una que la llevó

  let ventanaGuardada = { clave: null, ventana: null };

  function generoActual() {
    return String(((window.state || {}).autoComposerGenre) || '').toLowerCase();
  }
  // EN LA MEZCLA, LA GUITARRA ES DE LA FÁBRICA (2026-11-04, el usuario: «acústico + industrial: chapas, martillo y guitarras
  // apagados»; «mira las guitarras de industrial en la mezcla»). La pista solo existía si el género BASE era duro: con
  // industrial de alma sobre una banda no había guitarra metal, y con industrial de base sonaba en 4 de cada 10 canciones
  // y solo en la segunda mitad del clímax (medido: 0 notas en las tres canciones de industrial + acústico). En la mezcla la
  // guitarra es lo que más se reconoce de la fábrica, junto con la chapa: entra en TODAS las canciones y en el pico entero.
  // Knob: GUITARRA_METAL_EN_MEZCLA = false → como antes.
  const ALMAS_CON_GUITARRA = /^(industrial|hardtechno)$/;
  function enMezclaConLosDuros() {
    if (window.GUITARRA_METAL_EN_MEZCLA === false) return false;
    const estado = window.state || {};
    if (!(Number(estado.autoComposerGenreBlend) > 0)) return false;
    const alma = String(estado.autoComposerSecondaryGenre || '').toLowerCase();
    // El porcentaje se respeta (2026-11-13): de alma, la guitarra de la fábrica espera al nivel «color» del reparto, como
    // la chapa (percusion-de-genero.js) y el resto de capas del alma; al 3 % entraba entera en todo el pico.
    const reparto = window.RepartoDePapeles && typeof window.RepartoDePapeles.actual === 'function' ? window.RepartoDePapeles.actual() : null;
    if (ALMAS_CON_GUITARRA.test(alma) && reparto && reparto.activo && reparto.alma === alma && !window.RepartoDePapeles.almaLlegaA('color')) return false;
    if (ALMAS_CON_GUITARRA.test(alma)) return true;
    return Boolean(alma && alma !== 'none') && ALMAS_CON_GUITARRA.test(String(estado.autoComposerGenre || '').toLowerCase());
  }
  function activaEnElGenero(genero) {
    if (window.GUITARRA_METAL_TECHNO === false) return false;
    return GENEROS.test(String(genero || '').toLowerCase()) || enMezclaConLosDuros();
  }
  function hashEntero(a, b) {
    return (((Math.abs(a) + 1) * 2654435761) ^ ((Math.abs(b) + 7) * 40503)) >>> 0;
  }

  function saleEnElSorteo(cancion, genero) {
    return (hashEntero(cancion * 11 + 3, genero.length * 5) % 100) < CANCIONES_CON_GUITARRA;
  }
  /** ¿Le toca guitarra a esta canción? La que sale en el sorteo calla si alguna de las cuatro anteriores ya la llevó. */
  function tocaEnLaCancion(cancion, genero) {
    if (window.GUITARRA_METAL_FORZAR === true) return true;
    if (!saleEnElSorteo(cancion, genero)) return false;
    // Se recorre el sorteo desde bastante atrás para saber cuál fue la última que de verdad sonó.
    let ultimaConGuitarra = -Infinity;
    for (let anterior = Math.max(0, cancion - 60); anterior < cancion; anterior += 1) {
      if (saleEnElSorteo(anterior, genero) && anterior - ultimaConGuitarra > CANCIONES_DE_DESCANSO) ultimaConGuitarra = anterior;
    }
    return cancion - ultimaConGuitarra > CANCIONES_DE_DESCANSO;
  }

  /** La ventana de la guitarra en ESTA canción, en compases del reloj musical, o null. */
  function ventana() {
    const genero = generoActual();
    if (!activaEnElGenero(genero) || !window.PlanDeCancion) return null;
    const plan = typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    if (!plan || !Array.isArray(plan.segmentos)) return null;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const enMezcla = enMezclaConLosDuros();
    const clave = `${genero}:${cancion}:${plan.inicio}:${plan.total}:${window.GUITARRA_METAL_FORZAR === true}:${enMezcla}`;
    if (ventanaGuardada.clave === clave) return ventanaGuardada.ventana;
    let elegida = null;
    if (tocaEnLaCancion(cancion, genero)) {
      const picos = plan.segmentos.filter((segmento) => /^(peak|drop|final)$/.test(segmento.key) && segmento.hasta - segmento.desde + 1 >= 8);
      const delClimax = picos.find((pico) => Number.isFinite(plan.climaxEnBar) && plan.climaxEnBar >= pico.desde && plan.climaxEnBar <= pico.hasta);
      const pico = delClimax || picos[picos.length - 1] || null;
      if (pico) {
        const largo = pico.hasta - pico.desde + 1;
        elegida = { desde: enMezcla ? pico.desde : pico.desde + Math.floor(largo / 2), hasta: pico.hasta };
        // En la mezcla, en TODOS los picos (medido en acústico + industrial: el clímax caía en el compás 56 de 91, y
        // la guitarra no se oía en tres cuartos de la canción). Cada pico es un tramo con su propia entrada.
        // …Y EN EL BUILD (11-04, el usuario: «ponla también en el build»): en industrial + acústico el único pico empezaba en
        // el compás 88 de 139 y la guitarra llegaba a los dos tercios de la canción. El build es la subida hacia el pico.
        if (enMezcla) {
          elegida.tramos = plan.segmentos
            .filter((segmento) => /^(peak|drop|final|build)$/.test(segmento.key) && segmento.hasta - segmento.desde + 1 >= 8)
            .map((tramo) => ({ desde: tramo.desde, hasta: tramo.hasta, clave: tramo.key }));
          // ENTRE DOS DUROS, UNA SOLA SUBIDA (2026-11-14): con la forma nueva (pico 35 %, build 18 %) la guitarra de todas las
          // subidas y todos los picos sonaba media canción. Con acústico (u otra base no dura) sigue igual —ahí es la firma
          // de la fábrica—; si la base también es dura, la guitarra se guarda para los picos y la ÚLTIMA subida antes de ellos.
          if (GENEROS.test(genero)) {
            const subidas = elegida.tramos.filter((tramo) => tramo.clave === 'build');
            const ultimaSubida = subidas[subidas.length - 1];
            elegida.tramos = elegida.tramos.filter((tramo) => tramo.clave !== 'build' || tramo === ultimaSubida);
          }
        }
        // El banco se pide al nacer la ventana: cuando llegue el pico ya está cargado.
        try { if (typeof window.preloadInstrumentBanks === 'function') window.preloadInstrumentBanks([BANCO]); } catch (error) { window.RedDeFallos?.avisar(error, 'guitarra metal: precarga'); }
      }
    }
    ventanaGuardada = { clave, ventana: elegida };
    return elegida;
  }

  /** ¿Suena la guitarra en este compás (de clip o de reproducción)? */
  /** El tramo de la ventana que contiene este compás del reloj musical, o null. */
  function tramoEn(compasDelReloj) {
    const ventanaDeLaCancion = ventana();
    if (!ventanaDeLaCancion) return null;
    const tramos = ventanaDeLaCancion.tramos || [ventanaDeLaCancion];
    return tramos.find((tramo) => compasDelReloj >= tramo.desde && compasDelReloj <= tramo.hasta) || null;
  }
  function suenaEn(compas) {
    const enElReloj = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(compas) : compas;
    return !!tramoEn(Math.round(Number(enElReloj) || 0));
  }

  /** Envoltorio del blueprint: la pista existe en estos géneros (calla fuera de su ventana). */
  function conPista(pistas, genero) {
    if (!Array.isArray(pistas) || !activaEnElGenero(genero)) return pistas;
    if (pistas.some((pista) => String((pista && pista.id) || '').toLowerCase() === ID_DE_LA_PISTA)) return pistas;
    return pistas.concat([{ id: ID_DE_LA_PISTA, name: 'Guitarra metal', type: 'guitar' }]);
  }

  function nota(altura, paso, duracion, velocity) {
    return typeof window.createMidiNote === 'function'
      ? window.createMidiNote(altura, paso, duracion, velocity)
      : { pitch: altura, startStep: paso, durationSteps: duracion, velocity, selected: false };
  }
  // Raíz del power chord en la PRIMERA OCTAVA de la guitarra, la de la cuerda grave: desde el suelo de la
  // tesitura que dice su ficha (src/config/fichas-de-instrumento.js; Mi2 = 40 si la ficha no responde).
  function raizDeGuitarra(raiz) {
    const tesitura = window.FichasDeInstrumento && typeof window.FichasDeInstrumento.tesituraDe === 'function'
      ? window.FichasDeInstrumento.tesituraDe(BANCO) : null;
    const suelo = tesitura && Number.isFinite(Number(tesitura.grave)) ? Number(tesitura.grave) : 40;
    return suelo + ((((Math.round(raiz) - suelo) % 12) + 12) % 12);
  }

  /** Escribe el clip de la pista. true = atendido (con notas o en silencio). */
  function escribirClip(midiClip, contexto) {
    const { clip, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto || {};
    if (!midiClip || !clip) return false;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const inicioDelClip = Math.round(Number(clip.startBar) || 0);
    const tramo = ventana();
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const notas = [];
    const cartasEscritas = new Set();
    for (let compas = 0; compas < compases; compas += 1) {
      const compasAbsoluto = inicioDelClip + compas;
      if (!suenaEn(compasAbsoluto)) continue;
      const porCompas = Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
        ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)]) : NaN;
      const raiz = Number.isFinite(porCompas) && porCompas >= 24 ? porCompas : Number(chordRootForClip);
      if (!Number.isFinite(raiz) || raiz < 24) continue;
      const grave = raizDeGuitarra(raiz);
      const base = compas * pasosPorCompas;
      const enElReloj = typeof window.normalizarCompasAlRelojMusical === 'function' ? Math.round(window.normalizarCompasAlRelojMusical(compasAbsoluto)) : compasAbsoluto;
      const tramoDelCompas = tramoEn(enElReloj) || tramo;
      const enLaVentana = tramoDelCompas ? enElReloj - tramoDelCompas.desde : 0;
      const cartas = window.GuitarraMetalDeLosDuros;   // guitarra-metal-cartas.js cuelga aquí la baraja
      const carta = cartas.cartaDelTramo(tramoDelCompas, tramo, cancion);
      const delCompas = cartas.compasDeLaCarta(carta, tramoDelCompas, enLaVentana, cancion);
      cartasEscritas.add(carta);
      if (delCompas.entrada) {
        // LA ENTRADA: un power chord tenido y fuerte, para que se note que ha llegado alguien.
        for (const intervalo of [0, 7, 12]) notas.push(nota(grave + intervalo, base, pasosPorCompas - 1, 120));
        continue;
      }
      const remataFrigio = enLaVentana % 4 === 3;
      for (const [paso, duracion, velocityEscrita, queSuena] of delCompas.figura) {
        if (delCompas.respira && paso >= 12) continue;   // la frase respira en su último tiempo
        const acordeEntero = queSuena === true;
        const velocity = Math.max(1, Math.min(127, Math.round(velocityEscrita * delCompas.fuerza)));
        // El remate: en el último tiempo del cuarto compás, la raíz sube a la b2 y vuelve (el giro frigio).
        const intervalo = acordeEntero || queSuena === false ? 0 : Number(queSuena) || 0;
        const altura = remataFrigio && paso >= 12 && queSuena === false ? grave + 1 : grave + intervalo;
        notas.push(nota(altura, base + paso, duracion, velocity));
        if (acordeEntero) {
          notas.push(nota(altura + 7, base + paso, duracion, Math.round(velocity * 0.9)));
          notas.push(nota(altura + 12, base + paso, duracion, Math.round(velocity * 0.8)));
        }
      }
    }
    midiClip.notes = notas;
    if (typeof traceComposition === 'function') {
      traceComposition({ generator: notas.length ? 'GuitarraMetalDeLosDuros' : 'GuitarraMetalEspera', role: 'rhythm', carta: Array.from(cartasEscritas).join('+') });
    }
    return true;
  }

  window.GuitarraMetalDeLosDuros = { ID_DE_LA_PISTA, BANCO, ventana, suenaEn, conPista, escribirClip, activaEnElGenero, hashEntero };
})();
