/**
 * EL AIRE DE LA CANCIÓN — los tres movimientos baratos del informe del 09-09
 * (docs/informe-caras-2026-09-09.html: "Sala de escucha").
 * ============================================================================
 * Medido en las 144 canciones del informe de excelencia: el contraste de densidad entre
 * secciones está por debajo del mínimo en diez géneros y en NINGUNO hay un momento en que
 * suene una sola cosa. Un arreglista trabaja quitando; el motor sube y baja volúmenes con
 * todas las capas puestas. Aquí van las tres sustracciones que más separan esto de un disco:
 *
 *  1. MOMENTO DESNUDO. Una vez por canción, dos compases en los que suena UNA sola voz. Se
 *     coloca al final del breakdown (justo antes de que vuelva todo), que es donde un disco
 *     deja el hueco. Quién sobrevive lo decide la familia: en club el bajo, en banda la voz
 *     principal, en los étnicos el solista, en los atmosféricos el colchón.
 *  2. INTRO DE MEZCLA. En club, los primeros compases solo llevan ritmo y bajo: es lo que
 *     permite a un DJ solapar el tema con el anterior. Hoy todos nuestros temas entran
 *     tocando, así que ninguno se puede pinchar.
 *  3. SALIDA DE MEZCLA. Lo mismo al final: las melódicas se van y queda la base.
 *
 * Todo se aplica en el SUMIDERO de volumen (setChannelVolume), que es el único punto por el
 * que pasan los cinco gobernadores — la lección del colchón por excepción. No toca las notas:
 * el material sigue escrito, simplemente no suena. El gesto del usuario manda siempre.
 *
 * Knobs: window.AIRE_DE_LA_CANCION = false (todo) · (MEZCLA_DJ inlineado el 2026-10-25: siempre activo) ·
 * MEZCLA_DJ_COMPASES (def 8) · MOMENTO_DESNUDO_COMPASES (def 2).
 * Diagnóstico: window.AireDeLaCancion.estado().
 */
(function () {
  'use strict';

  // SIN LISTAS PROPIAS (2026-09-09, el guardián de gemelas cazó cuatro casi-duplicadas nada más
  // escribirlas, y con razón): la clasificación de pistas y de familias YA existe en el motor.
  // `isAutoDjMelodicTrackId` dice quién es voz y quién es base; `ColchonPorExcepcion.familiaDe`
  // clasifica el género en club/trance/rock/pop/groove/urbano/jazz/étnico. Aquí solo se decide
  // qué hacer con eso, que es lo propio de este módulo.
  function esVozMelodica(pista) {
    if (typeof window.isAutoDjMelodicTrackId === 'function') return !!window.isAutoDjMelodicTrackId(pista);
    // Respaldo solo por si el predicado canónico no está cargado; casi gemela de la lista de
    // ensemble-listening a propósito (allí no incluye `sub` porque su ruta ya lo excluye antes).
    return !/^(kick|snare|hihat|clap|perc|drums|tom|ride|crash|bass|sub|808)/.test(String(pista || '').toLowerCase());
  }
  function esDeClub(genero) {
    const g = String(genero || '').toLowerCase();
    if (typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(g)) return true;
    return g === 'synthwave' || g === 'fusion';   // los dos que el motor no cuenta como electrónicos
  }
  // LA MEZCLA DE DJ NO ES PARA LOS GÉNEROS DE CANCIÓN (2026-10-04, el usuario en fusión: "a veces se va el
  // sonido, se baja o se sube de golpe"; sus quienSono, dos ventanas de 10 s con SOLO el bajo). Fusión y
  // synthwave son de club para el resto (quién sobrevive al momento desnudo), pero no son discos para
  // solapar: son canciones (big beat, darksynth), y Ravero las ENCADENA, no las pincha una sobre
  // otra. Con la intro y la salida de mezcla, los 8 últimos compases de una y los 8 primeros de la
  // siguiente sonaban sin ninguna voz melódica: ~30 s de bajo y batería y luego todo de golpe.
  // (El knob que volvía a la mezcla de DJ en canciones se inlinó el 2026-10-17: dos semanas sin queja.)
  function esDeMezclaDj(genero) {
    const g = String(genero || '').toLowerCase();
    if (g === 'fusion' || g === 'synthwave') return false;
    return esDeClub(g);
  }
  // Quién se queda solo en el momento desnudo, por familia del colchón (la taxonomía ya existe).
  const SUPERVIVIENTE_POR_FAMILIA = {
    club: 'bass', trance: 'bass', urbano: 'bass',
    rock: 'lead', pop: 'lead', groove: 'lead', jazz: 'lead', etnico: 'lead',
  };
  // ¿Existe esa pista EN ESTA CANCIÓN, con notas escritas? El momento desnudo solo tiene
  // sentido si queda alguien tocando; una pista que el género no tiene no puede sobrevivir.
  //
  // …Y CON NOTAS *AHORA*, NO EN OTRA SECCIÓN (2026-09-14). El barrido miraba TODOS los clips
  // del arreglo, así que devolvía pistas que tienen notas en el estribillo y su clip vacío en
  // el compás desnudo: el gesto elegía de superviviente a alguien que no está tocando y volvía
  // a dejar CERO voces — el mismo agujero que esta función vino a tapar. Se mira solo lo que
  // solapa el compás que suena; si por lo que sea no se puede situar el compás (o ahí no hay
  // nada escrito), se cae al barrido de toda la canción, que es la conducta anterior y nunca
  // deja el gesto peor de como estaba.
  function pistasConNotasAhora() {
    const enElCompas = barrerClips(true);
    return enElCompas.length ? enElCompas : barrerClips(false);
  }
  function barrerClips(soloElCompasActual) {
    const conNotas = [];
    try {
      // El arreglo se recicla por ciclos, así que ambos lados se comparan llevados al rango [0, totalBars). Los dos en el
      // reloj de REPRODUCCIÓN, que es el de los clips: qué suena ahora es un clip bajo el cabezal, no un compás de la canción.
      const ciclo = soloElCompasActual ? reloj() : null;
      const ahora = soloElCompasActual ? compasEnLaCancion() : null;
      const total = ciclo && Number(ciclo.totalBars) > 0 ? Math.round(Number(ciclo.totalBars)) : 0;
      const puedoSituarme = !!(soloElCompasActual && ahora && total > 0);
      if (soloElCompasActual && !puedoSituarme) return conNotas;
      const compasDelCabezal = Math.floor((Number((window.state || {}).playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
      for (const clip of ((window.arrangementState && window.arrangementState.clips) || [])) {
        const pista = String((clip && clip.trackId) || '').toLowerCase();
        if (!pista || conNotas.indexOf(pista) >= 0) continue;
        if (puedoSituarme) {
          const largo = Math.max(1, Math.round(Number(clip.durationBars) || 1));
          const desplazamiento = (((compasDelCabezal - Math.round(Number(clip.startBar) || 0)) % total) + total) % total;
          if (desplazamiento >= largo) continue;   // el clip no cubre este compás
        }
        const midi = clip.midiClipId && typeof window.getMidiClip === 'function' ? window.getMidiClip(clip.midiClipId) : null;
        if (midi && Array.isArray(midi.notes) && midi.notes.length) conNotas.push(pista);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'AireDeLaCancion.pistasConNotasAhora'); }
    return conNotas;
  }

  // EL SUPERVIVIENTE TIENE QUE EXISTIR (2026-09-14, el usuario en ska: "parece que a veces se
  // atasca o se queda sin notas"). La tabla de arriba nombra `lead` para rock/pop/groove/jazz/
  // étnico, pero MEDIA FAMILIA NO TIENE una pista llamada así: ska toca con keys, organ, brass y
  // guitar_rhythm; metal y rock la llaman `guitar_lead`. Cuando el nombre no existe, el momento
  // desnudo —que debe dejar UNA voz sola— no deja NINGUNA: se va todo menos la base y queda un
  // agujero de percusión y bajo justo donde el arreglo buscaba intimidad.
  // MEDIDO con eval:faderscero (150 s, semilla 7), compases sin ninguna melódica teniendo notas:
  // metal 20 % (su verso, 43 %), punk 13 %, ska 10 %; rock 0 % y reggae 1 % (ahí el momento
  // desnudo no llegó a caer en la ventana medida, no es que estén a salvo).
  // Si la pista declarada no está en esta canción, se busca una voz principal de verdad con el
  // predicado canónico (isAutoDjSoloTrackId: melódica, no capa de acompañamiento y fuera del
  // sótano), y si tampoco hay, cualquier melódica con notas. Solo se cae al nombre declarado
  // cuando no hay absolutamente nada, que es el caso en que el gesto no se aplica igualmente.
  function supervivienteDe(genero) {
    const familia = (window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.familiaDe === 'function')
      ? window.ColchonPorExcepcion.familiaDe(genero) : null;
    const declarado = (familia && SUPERVIVIENTE_POR_FAMILIA[familia])
      ? SUPERVIVIENTE_POR_FAMILIA[familia]
      : (esDeClub(genero) ? 'bass' : 'pad');   // exentos del colchón (ambient, clásica…): su colchón ES el género
    const conNotas = pistasConNotasAhora();
    if (!conNotas.length || conNotas.indexOf(declarado) >= 0) return declarado;
    const solista = conNotas.filter((pista) => (typeof window.isAutoDjSoloTrackId === 'function'
      ? window.isAutoDjSoloTrackId(pista)
      : esVozMelodica(pista)));
    if (solista.length) return solista[0];
    const melodica = conNotas.filter(esVozMelodica);
    return melodica.length ? melodica[0] : declarado;
  }

  const contadores = { desnudos: 0, introMezcla: 0, salidaMezcla: 0, consultas: 0 };
  // Lo que el momento desnudo calló, por pista: el volumen que se pidió (ver devolverCallados).
  const callados = {};
  // Lo que ESTE gesto silencia, con su nivel: su devolución no depende de `callados` (ver abajo).
  const silenciadasPorElGesto = new Map();
  let ultimoDesnudo = { cancion: null, bar: null };

  function reloj() {
    try {
      if (typeof window.getAutoComposerCycleClock === 'function') {
        const c = window.getAutoComposerCycleClock();
        if (c && Number.isFinite(c.totalBars) && c.totalBars > 0) return c;
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'AireDeLaCancion.reloj'); }
    return null;
  }

  function compasEnLaCancion() {
    const c = reloj();
    if (!c) return null;
    // EL COMPÁS DE LA CANCIÓN ES DEL TRANSPORTE (12-25). Se restaba el inicio de la canción (transporte) al compás de
    // reproducción, que vuelve atrás con la ventana del arreglo: desde la primera vuelta la resta era negativa y NINGUNA
    // canción posterior tenía momento desnudo, ni intro o salida de mezcla en club (rock: sin compás en 214 de 330).
    const pasos = Number((window.state || {}).playbackStepCounter);
    if (!Number.isFinite(pasos)) return null;
    const barAbs = window.PlanDeCancion?.barActual?.() ?? Math.floor(pasos / (Number(window.STEPS) || 16));
    const rel = barAbs - Math.round(Number(c.startBar) || 0);
    if (!Number.isFinite(rel) || rel < 0) return null;
    return { bar: rel % c.totalBars, total: c.totalBars };
  }

  // LA ROTURA NO PUEDE SER SIEMPRE LA MISMA (2026-09-23, el usuario preguntando por "la sorpresa, la
  // rotura, la virtuosidad"). El gesto existía —dos compases con una sola voz al final del
  // breakdown— pero caía SIEMPRE en el mismo sitio y con la misma forma: una rotura previsible es
  // estructura, no rotura. Ahora la canción sortea su gesto de forma determinista (mismo número de
  // canción → mismo gesto, verificable en headless):
  //   0 · EL HUECO      dos compases con una voz sola al final del breakdown (el de siempre).
  //   1 · LA PARADA     UN compás en seco justo antes del clímax: callan TODAS las melódicas.
  //   2 · LA ENTRADA    dos compases con una voz sola al empezar el último tramo fuerte — la
  //                     rotura no antes del clímax, sino DENTRO de él, que es más raro y más caro.
  function gestoDeLaCancion() {
    const contador = Number((window.state || {}).autoComposerSongCounter) || 0;
    return ((contador % 3) + 3) % 3;
  }

  // DÓNDE ACABA EL BREAK DE VERDAD (2026-10-01: en 14 géneros el PRIMER compás del clímax salía con
  // las melódicas a cero). La fracción del perfil daba 65 de 96 y la forma, cuadrada a frases, entra
  // en el 64: LA PARADA caía ENCIMA de la entrada. Se pregunta a la fase que suena, una vez por canción.
  const finDelBreakRecordado = { clave: null, fin: 0 };
  function finRealDelBreak(total, finPorFraccion) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return finPorFraccion;
    try {
      const ciclo = reloj();
      if (!ciclo) return finPorFraccion;
      const inicioDelCiclo = Math.round(Number(ciclo.startBar) || 0), st = window.state || {};
      const clave = [st.autoComposerSongCounter, st.autoComposerSongForm, st.autoComposerGenre, inicioDelCiclo, total, finPorFraccion].join('|');
      if (finDelBreakRecordado.clave === clave) return finDelBreakRecordado.fin;
      let ultimoCompasDeBreak = -1;
      for (let compasRelativo = 0; compasRelativo < total; compasRelativo += 1) {
        const fase = window.getAutoComposerPhaseAtBar(inicioDelCiclo + compasRelativo);
        if (fase && String(fase.key) === 'break') ultimoCompasDeBreak = compasRelativo;
      }
      Object.assign(finDelBreakRecordado, { clave, fin: ultimoCompasDeBreak >= 0 ? ultimoCompasDeBreak + 1 : finPorFraccion });
      return finDelBreakRecordado.fin;
    } catch (e) { window.RedDeFallos?.avisar(e, 'AireDeLaCancion.finRealDelBreak'); return finPorFraccion; }
  }

  /** El compás en el que cae la rotura de ESTA canción, según su gesto. */
  function ventanaDesnuda(total) {
    const largo = Number.isFinite(Number(window.MOMENTO_DESNUDO_COMPASES))
      ? Math.max(1, Math.min(4, Math.round(Number(window.MOMENTO_DESNUDO_COMPASES)))) : 2;
    // El breakdown de los arcos de club vive entre el 46 % y el 70 % de la canción; el hueco va
    // justo antes de que vuelva todo. Sin plan, el 60 % es el sitio de siempre.
    let finBreak = 0.66;
    try {
      const perfil = (typeof window.getAutoComposerMacroPhaseProfile === 'function')
        ? window.getAutoComposerMacroPhaseProfile() : null;
      if (Array.isArray(perfil)) {
        const brk = perfil.filter((f) => String(f.key) === 'break').pop();
        if (brk && Number.isFinite(Number(brk.end))) finBreak = Number(brk.end);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'AireDeLaCancion.perfilDeFases'); }
    const fin = finRealDelBreak(total, Math.round(finBreak * total));
    const gesto = gestoDeLaCancion();
    if (gesto === 1) {
      // LA PARADA: un compás en seco justo antes de que entre el clímax. `fin` ya es el primer
      // compás del clímax (el hueco usa `hasta: fin`, exclusivo): el corte es fin − 1, no su tiempo fuerte.
      const corte = Math.max(1, fin - 1);
      return { desde: corte, hasta: corte + 1, gesto };
    }
    if (gesto === 2) {
      // LA ENTRADA: la voz sola DENTRO del clímax, en sus dos primeros compases.
      const entrada = Math.max(1, fin);
      return { desde: entrada, hasta: Math.min(total - 1, entrada + largo), gesto };
    }
    return { desde: Math.max(1, fin - largo), hasta: fin, gesto };
  }

  /**
   * Volumen permitido para una pista en este compás. Devuelve el mismo valor si no toca ningún
   * gesto. La llama setChannelVolume; nunca toca el fader del usuario.
   */
  function acotar(trackId, volumen) {
    if (window.AIRE_DE_LA_CANCION === false) return volumen;
    const vol = Number(volumen);
    // Un silencio pedido DESPUÉS de lo que el desnudo calló manda sobre ello: no se devolverá.
    if (Number.isFinite(vol) && vol <= 0) delete callados[String(trackId || '').toLowerCase()];
    if (!Number.isFinite(vol) || vol <= 0) return volumen;
    const pista = String(trackId || '').toLowerCase();
    const st = window.state || {};
    if (!st.autoComposerEnabled) return volumen;
    if (typeof window.isChannelVolumeUserHeld === 'function' && window.isChannelVolumeUserHeld(trackId)) return volumen;
    const pos = compasEnLaCancion();
    if (!pos) return volumen;
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    contadores.consultas += 1;

    // 2 y 3 · INTRO Y SALIDA DE MEZCLA (solo club: es donde el DJ solapa).
    if (esDeMezclaDj(genero) && esVozMelodica(pista)) {
      const n = Number.isFinite(Number(window.MEZCLA_DJ_COMPASES))
        ? Math.max(0, Math.min(16, Math.round(Number(window.MEZCLA_DJ_COMPASES)))) : 8;
      if (n > 0) {
        if (pos.bar < n) { contadores.introMezcla += 1; return 0; }
        if (pos.bar >= pos.total - n) { contadores.salidaMezcla += 1; return 0; }
      }
    }

    // 1 · MOMENTO DESNUDO: una sola voz, al final del breakdown.
    const v = ventanaDesnuda(pos.total);
      if (pos.bar >= v.desde && pos.bar < v.hasta) {
        // En LA PARADA no sobrevive nadie: el silencio es el gesto.
        const vive = (v.gesto === 1) ? '\u0000' : supervivienteDe(genero);
        // …pero si esa voz no existe en esta canción, no se calla a nadie (ver aplicarPorCompas).
        if (v.gesto !== 1) {
          const canalDelVivo = (st.channels || {})[vive];
          if (!canalDelVivo || canalDelVivo.muted || !(Number(canalDelVivo.volume) > 0.05)) return volumen;
        }
        if (pista !== vive) {
          callados[pista] = vol;
          // LO QUE SE PIDE DURANTE EL GESTO ES LO QUE SE DEVUELVE (2026-12-27, flamenco, «dales a la entrada y a la
          // vuelta»). El desnudo cae en el último compás antes de la sección nueva; quien escribe esa sección UNA vez
          // (la textura del flamenco: rasgueo a 1,08 en el clímax) lo hace con el gesto aún abierto, aquí se le acota a
          // cero y la devolución ponía después el nivel de ANTES del gesto (el 0,12 del solo). Medido con el espía de
          // faders: el rasgueo se quedaba a 0,12 todo el clímax. Se devuelve el último nivel pedido, no el viejo.
          if (silenciadasPorElGesto.has(pista)) silenciadasPorElGesto.set(pista, vol);
          const cancion = Number(st.autoComposerSongCounter) || 0;
          if (ultimoDesnudo.cancion !== cancion || ultimoDesnudo.bar !== pos.bar) {
            ultimoDesnudo = { cancion, bar: pos.bar };
            contadores.desnudos += 1;
          }
          return 0;
        }
        return Math.max(vol, 0.62);   // el que se queda solo, bien audible
      }
    return volumen;
  }

  // LO QUE EL DESNUDO CALLA SE DEVUELVE (2026-09-17, lector de dramaturgia). El gesto dura dos
  // compases, pero hay escritores que ponen el fader UNA vez por sección (la orquestación de
  // banda). Si esa escritura cae dentro de la ventana, el 0 se queda la sección entera: rock y
  // funkrock tocaban el ÚLTIMO ESTRIBILLO —24 compases, el clímax— sin bajo, sin guitarra rítmica
  // y sin teclados. Se apunta lo que se pidió y, fuera de la ventana, se repone a quien siga
  // callado; si otro escritor ya movió el fader o selló un silencio, manda él.
  function devolverCallados() {
    const pistas = Object.keys(callados);
    if (!pistas.length) return 0;
    const pos = compasEnLaCancion();
    if (pos) {
      const v = ventanaDesnuda(pos.total);
      if (pos.bar >= v.desde && pos.bar < v.hasta) return 0;   // aún dentro: nada que devolver
    }
    const st = window.state || {};
    let devueltas = 0;
    for (const pista of pistas) {
      const pedido = callados[pista];
      delete callados[pista];
      const canal = st.channels && st.channels[pista];
      if (!canal || canal.muted || Number(canal.volume) > 0.011) continue;
      // El sello de silencio NO se mira: si es posterior a la petición, `acotar` ya borró lo
      // callado; si sigue aquí, el sello es ANTERIOR y está caducado. Medido en flamenco: el break
      // sella cajón y palmas a 0, el clímax los pide a 1 dentro de la ventana y se quedaban mudos
      // los 24 compases del peak — la comprobación del sello impedía justo esta devolución.
      if (canal.__silencioIntencional) {
        delete canal.__silencioIntencional;
        delete canal.__silencioIntencionalGenero;
      }
      if (typeof window.setChannelVolume !== 'function') continue;
      window.setChannelVolume(pista, pedido, { smoothSec: 0.3, devolucion: true });   // deshacer un silencio no arranca el limitador
      devueltas += 1;
    }
    return devueltas;
  }

  // EL GESTO TIENE QUE OCURRIR, NO ESPERAR A QUE ALGUIEN ESCRIBA (2026-09-22). `acotar` vive en el
  // sumidero de volumen: solo actúa cuando otro escribe ese fader. En los géneros donde el director
  // no reescribe nada en esos dos compases, el momento desnudo NO PASABA — medido con el arnés sobre
  // el catálogo: solo 24 de 63 géneros tenían de verdad dos compases con una sola voz fuera de intro
  // y outro. Esto lo aplica por compás (run-bar ya llama a `devolverCallados`, su gemelo de vuelta):
  // en la ventana, las melódicas que no son la superviviente se callan y quedan anotadas para volver.
  function aplicarPorCompas() {
    if (window.AIRE_DE_LA_CANCION === false) return 0;
    const st = window.state || {};
    if (!st.autoComposerEnabled || typeof window.setChannelVolume !== 'function') return 0;
    const pos = compasEnLaCancion();
    if (!pos) return 0;
    const ventana = ventanaDesnuda(pos.total);
    // SI NO HAY SUPERVIVIENTE, NO HAY GESTO (2026-09-23, el usuario en vivo: "¿puede ser que se quede
    // sonando solo la percusión? algo se ha roto"). Era esto: el pase por compás calla TODAS las
    // melódicas menos la que sobrevive, y cuando esa pista no existe en la canción no quedaba NINGUNA
    // — un agujero de percusión sola en vez de un momento íntimo. Ahora, si la superviviente no está
    // sonando de verdad en este compás, el gesto se cancela. Y la ventana nunca puede pasar de cuatro
    // compases: un gesto que dura más no es un gesto, es una avería.
    // DEVOLUCIÓN PROPIA (2026-09-23, "al principio cargan instrumentos pero la segunda canción es solo
    // percusión"). El apunte de `callados` lo BORRA cualquier otro que escriba un 0 en esa pista
    // (`acotar`, primera línea), así que si el plan de capas o el director callaban después, la voz se
    // quedaba a cero PARA SIEMPRE — y como el sello es del género, sobrevivía al cambio de canción.
    // Aquí se guarda aparte lo que este gesto silencia y se devuelve al salir de la ventana, pase lo
    // que pase en medio.
    if (pos.bar < ventana.desde || pos.bar >= ventana.hasta) {
      for (const [pista, nivel] of silenciadasPorElGesto) {
        const canal = (st.channels || {})[pista];
        silenciadasPorElGesto.delete(pista);
        if (!canal || canal.muted) continue;
        // Solo si el silencio sigue siendo NUESTRO (2026-09-23, revisión): si el plan de capas o el
        // director sellaron después su propio silencio, el sello ya no es 'momento-desnudo' y manda él.
        if (canal.__silencioIntencional !== 'momento-desnudo') continue;
        delete canal.__silencioIntencional;
        delete canal.__silencioIntencionalGenero;
        // `devolucion`: deshacer el propio silencio no es una decisión de mezcla y no arranca el limitador de pendiente
        // (ver setChannelVolume). El momento desnudo cae en el último compás antes de una sección nueva; al devolver
        // aquí el nivel VIEJO, quien escribe la sección nueva en el mismo instante quedaba recortado a +0,016 y, como
        // escribe una vez por sección, se quedaba ahí (medido en flamenco: el rasgueo pedía 1,00 tras el break y se
        // quedaba en 0,14 los 16 compases).
        if (Number(canal.volume) <= 0.011) window.setChannelVolume(pista, nivel, { smoothSec: 0.3, devolucion: true });
      }
      return 0;
    }
    const largoDeLaVentana = ventana.hasta - ventana.desde;
    if (!(largoDeLaVentana > 0 && largoDeLaVentana <= 4)) return 0;
    const vive = (ventana.gesto === 1) ? '\u0000' : supervivienteDe(String(st.autoComposerGenre || '').toLowerCase());
    if (ventana.gesto !== 1) {
      const canalVivo = (st.channels || {})[vive];
      const sueneDeVerdad = canalVivo && !canalVivo.muted && Number(canalVivo.volume) > 0.05;
      if (!sueneDeVerdad) return 0;   // nadie a quien dejar solo: mejor no tocar nada
    }
    let callados2 = 0;
    for (const [pista, canal] of Object.entries(st.channels || {})) {
      if (pista === vive || !canal || canal.muted) continue;
      if (!esVozMelodica(pista)) continue;
      const vol = Number(canal.volume) || 0;
      if (vol <= 0.011) continue;
      if (typeof window.isChannelVolumeUserHeld === 'function' && window.isChannelVolumeUserHeld(pista)) continue;
      callados[pista] = vol;
      silenciadasPorElGesto.set(pista, vol);
      window.setChannelVolume(pista, 0, { silencioIntencional: 'momento-desnudo' });
      contadores.desnudos += 1;
      callados2 += 1;
    }
    return callados2;
  }

  function estado() {
    const pos = compasEnLaCancion();
    return Object.assign({
      activo: window.AIRE_DE_LA_CANCION !== false,
      compas: pos ? pos.bar : null,
      total: pos ? pos.total : null,
      ventanaDesnuda: pos ? ventanaDesnuda(pos.total) : null,
      superviviente: supervivienteDe((window.state || {}).autoComposerGenre),
    }, contadores);
  }

  // ¿ESTA ESCENA ESTÁ ANULADA PARA ESTA VOZ, PASE LO QUE PASE? (2026-09-17)
  // La ventana de mezcla del DJ calla TODAS las melódicas en los 8 primeros y los 8 últimos
  // compases de un género de club. Eso convierte 'intro' y 'outro' en escenas donde el volumen
  // que pida el director da igual — y el director necesita saberlo: si el presupuesto de voces
  // deja a una pista con papel SOLO en el outro, la intersección de las dos autoridades es
  // vacía y la voz no suena en toda la canción (medido: fusion.keys, 90 compases escritos y
  // fader 0 en los 96). Cada autoridad era correcta por su lado; el fallo estaba entre las dos.
  function anulaLaEscena(genero, escena, pista) {
    if (window.AIRE_DE_LA_CANCION === false) return false;
    const compasesDeMezcla = Number.isFinite(Number(window.MEZCLA_DJ_COMPASES))
      ? Math.max(0, Math.min(16, Math.round(Number(window.MEZCLA_DJ_COMPASES)))) : 8;
    if (compasesDeMezcla <= 0) return false;
    const nombreDeEscena = String(escena || '').toLowerCase();
    if (nombreDeEscena !== 'intro' && nombreDeEscena !== 'outro') return false;
    return esDeMezclaDj(genero) && esVozMelodica(pista);
  }

  window.AireDeLaCancion = { acotar, estado, supervivienteDe, devolverCallados, anulaLaEscena, aplicarPorCompas };
})();
