// ============================================================================
// TURNOS DE SOLO DEL COMBO — el piano también se luce, y el viento LE DEJA
// ----------------------------------------------------------------------------
// Petición de oído: "¿y el piano no podía lucirse un poco más de vez en cuando?
// en los conciertos de jazz a veces se destaca y se hace sus improvisaciones".
//
// Tenía razón, y el motivo era una decisión vieja llevada al extremo: para evitar
// que dos líneas melódicas se pisaran, COMBO_LEAD_GENRES decretó que el SAX es el
// ÚNICO solista y el piano acompaña SIEMPRE. Resolvió el choque, pero a costa de
// que el piano no tocara un solo compás protagonista en toda la canción — que no
// es lo que hace un combo real.
//
// La forma del jazz de verdad NO es "un solista fijo": es POR TURNOS. Tema, solo
// de saxo, solo de piano, tema. Y —esto es lo importante— cuando el piano solea,
// el saxo CALLA. No baja: calla. Ese silencio del viento es exactamente la
// "escucha" que faltaba: los turnos son la forma más honesta de que un instrumento
// demuestre que oye a los demás.
//
// Así que este módulo resuelve DOS quejas con un mismo mecanismo: el piano se luce,
// y deja de haber dos melodías simultáneas peleándose por el mismo hueco.
//
// El reparto es 1 de cada 3 turnos para el piano ("de vez en cuando", no a medias),
// con un desfase por canción para que no todas repartan igual. Determinista: el
// mismo compás de la misma canción da siempre el mismo solista, así que un clip
// re-renderizado no cambia de dueño a mitad de frase.
//
// Consumidores: refresh-managed-clip-midi (quién compone melodía y quién calla) y
// run-bar (quién manda en la mezcla). Fuente ÚNICA: si esto se decidiera en dos
// sitios acabarían discrepando y sonarían los dos a la vez, que es el bug original.
//        window.COMBO_SOLO_TURN_BARS (compases por turno, def 8)
//        window.JAZZ_SOLO_DE_CONTRABAJO (el último turno de un solo largo es del contrabajo, def ON)
// ============================================================================
(() => {
  "use strict";

  // Géneros con turnos. Solo JAZZ de momento: es donde el combo piano+viento es la
  // forma canónica y donde el usuario lo pidió. Salsa/latin tienen el piano atado al
  // montuno (su papel ES el acompañamiento) y sacarlo de ahí cambiaría el género.
  const GENEROS_CON_TURNOS = new Set(["jazz"]);
  const SOLISTA_POR_DEFECTO = "guitar_lead";   // el sax/viento lleva la voz cantante

  function comparesPorTurno() {
    const configurado = Number(window.COMBO_SOLO_TURN_BARS);
    return Number.isFinite(configurado) ? Math.max(2, Math.min(32, Math.round(configurado))) : 8;
  }

  // Desfase por canción: unas canciones abren con el piano antes y otras después.
  function desfaseDeCancion() {
    const variante = Number(window.state?.autoComposerSongVariant);
    return Number.isFinite(variante) ? (((Math.round(variante) % 3) + 3) % 3) : 0;
  }

  function generoTieneTurnos(genero) {
    return GENEROS_CON_TURNOS.has(String(genero || "").toLowerCase());
  }

  // EL ÚLTIMO TURNO DEL SOLO ES DEL CONTRABAJO (2026-10-16, revisión «de músico»: el jazz no
  // respiraba — medido por tramos de 8, ningún trozo del cuerpo bajaba del 60 % del más lleno,
  // ni el turno del piano). En un combo, el momento tranquilo de la canción es el solo de
  // contrabajo justo antes de volver al tema: el viento calla, el piano se queda fuera (stroll),
  // la guitarra sostiene los acordes y el batería deja el charles en el 2 y el 4. Solo en solos
  // de 16 compases o más: en uno de 8 el turno del contrabajo se comería el solo entero.
  // Knob: window.JAZZ_SOLO_DE_CONTRABAJO = false.
  const COMPASES_MINIMOS_DEL_SOLO_PARA_EL_CONTRABAJO = 16;

  function esTurnoDelContrabajo(genero, compas) {
    if (window.JAZZ_SOLO_DE_CONTRABAJO === false || String(genero || "").toLowerCase() !== "jazz") return false;
    if (typeof window.getBandCurrentSection !== "function") return false;
    let seccion = null;
    try { seccion = window.getBandCurrentSection("jazz", compas); } catch (error) { return false; }
    if (!seccion || seccion.section !== "solo") return false;
    // El plan parte un solo largo en varias secciones «solo» seguidas: el turno es el final
    // del solo ENTERO, no de cada trozo (medido: salían tres solos de contrabajo en uno).
    if (seccion.nextSection && seccion.nextSection.section === "solo") return false;
    const compasesDelTrozo = Number(seccion.bars) || 0;
    const compasEnElTrozo = Number(seccion.barInSection) || 0;
    if (compasEnElTrozo < compasesDelTrozo - comparesPorTurno()) return false;
    if (compasesDelTrozo >= COMPASES_MINIMOS_DEL_SOLO_PARA_EL_CONTRABAJO) return true;
    let trozoAnterior = null;
    try { trozoAnterior = window.getBandCurrentSection("jazz", compas - compasEnElTrozo - 1); } catch (error) { return false; }
    return !!trozoAnterior && trozoAnterior.section === "solo" && compas - compasEnElTrozo - 1 >= 0;
  }

  // LOS CUATROS (2026-11-03, PLAN-DIEZ F4.7, «trading fours»). En un solo de dos coros o más, el último coro se lo
  // reparten el solista y el batería de cuatro en cuatro: el viento cuatro, la batería cuatro, el piano cuatro, la
  // batería cuatro… La batería cierra (el coro de 32 son ocho cuatros) y su último cuatro es la señal de vuelta al tema.
  // Devuelve el número de cuatro dentro del coro, o null fuera de él. Ocupa el sitio del turno del contrabajo, que se
  // queda para los solos de un solo coro.
  function cuatroDelCompas(genero, compas) {
    if (String(genero || "").toLowerCase() !== "jazz" || typeof window.getBandCurrentSection !== "function") return null;
    let seccion = null;
    try { seccion = window.getBandCurrentSection("jazz", compas); } catch (error) { return null; }
    if (!seccion || seccion.section !== "solo" || (seccion.nextSection && seccion.nextSection.section === "solo")) return null;
    const compasEnElTrozo = Math.max(0, Number(seccion.barInSection) || 0);
    let trozoAnterior = null;
    try { trozoAnterior = window.getBandCurrentSection("jazz", compas - compasEnElTrozo - 1); } catch (error) { return null; }
    if (!trozoAnterior || trozoAnterior.section !== "solo" || compas - compasEnElTrozo - 1 < 0) return null;
    return Math.floor(compasEnElTrozo / 4);
  }

  // Devuelve la PISTA que solea en ese compás: "keys" (piano), "guitar_lead" (viento),
  // "bass" (el contrabajo, en el último turno de un solo largo) o "bateria" (su cuatro en los cuatros).
  function solistaEnCompas(genero, compasPedido) {
    if (!generoTieneTurnos(genero)) return SOLISTA_POR_DEFECTO;
    // UN SOLO RELOJ PARA LOS DOS CONSUMIDORES (2026-12-25). El clip pregunta con el compás de su ventana y la mezcla con el
    // de la canción: pasada la vuelta, quien componía el solo y quien lo tenía en primer plano eran músicos distintos.
    const compas = window.normalizarCompasAlRelojMusical?.(compasPedido) ?? compasPedido;
    const cuatro = cuatroDelCompas(genero, Math.max(0, Math.round(Number(compas) || 0)));
    if (cuatro !== null) return cuatro % 2 === 1 ? "bateria" : (Math.floor(cuatro / 2) % 2 === 1 ? "keys" : SOLISTA_POR_DEFECTO);
    if (esTurnoDelContrabajo(genero, Math.max(0, Math.round(Number(compas) || 0)))) return "bass";
    // LA CABEZA LA ABRE EL VIENTO (2026-08-26, oído: "las trompetas de jazz no se
    // escuchaban al principio"). Con el desfase por canción, 1 de cada 3 canciones
    // ABRÍA con el turno del piano y el viento callaba los primeros 8 compases — en un
    // combo real el tema (la cabeza) lo expone SIEMPRE el viento; el piano se luce a
    // partir del segundo turno. El desfase sigue variando el ORDEN posterior.
    const barEnCancion = Number(window.state && window.state.autoComposerBarEnCancion);
    if (Number.isFinite(barEnCancion) && barEnCancion < comparesPorTurno()) return SOLISTA_POR_DEFECTO;
    const compasValido = Math.max(0, Math.round(Number(compas) || 0));
    const turno = Math.floor(compasValido / comparesPorTurno()) + desfaseDeCancion();
    // 1 de cada 3 turnos es del piano: se luce "de vez en cuando", sin robarle
    // el papel al viento.
    return (turno % 3 === 2) ? "keys" : SOLISTA_POR_DEFECTO;
  }

  // ¿Esta pista debe CALLAR porque le toca escuchar? Solo el viento se retira del
  // todo: el piano, cuando no solea, sigue haciendo su comping de acordes (que es
  // su papel natural en el combo y sostiene la armonía bajo el solo).
  // `compasesDelClip` (opcional): cuántos compases cubre el clip que se está escribiendo.
  // EL CLIP ENTERO O NADA (2026-09-13). Los clips del viento y los del piano no comparten
  // rejilla y el turno cambia cada 8 compases, así que decidir por el compás de INICIO dejaba
  // los bordes con las DOS melodías encima — medido con la sonda de trazas: 2 compases de 30.
  // Con la regla del clip entero a los dos lados, un clip que cruza el borde no se lleva el
  // solo (ni el viento ni el piano), y en esos pocos compases manda el comping. Un compás sin
  // solista es un respiro; dos solistas a la vez es exactamente el bug que estos turnos
  // vienen a resolver. Llamado SIN el parámetro (run-bar, que va compás a compás en tiempo
  // real) se comporta igual que siempre.
  function debeCallarEnCompas(genero, track, compas, compasesDelClip) {
    if (!generoTieneTurnos(genero)) return false;
    const pista = String(track || "").toLowerCase();
    if (pista !== "guitar_lead") return false;
    const inicio = Math.max(0, Math.round(Number(compas) || 0));
    const largo = Math.max(1, Math.round(Number(compasesDelClip) || 1));
    for (let i = 0; i < largo; i += 1) {
      if (solistaEnCompas(genero, inicio + i) !== "guitar_lead") return true;
    }
    return false;
  }

  // ¿El clip entero cae en el turno del contrabajo? Misma regla del clip entero que el piano.
  function clipEnteroEsDelContrabajo(genero, compasDeInicio, compasesDelClip) {
    const inicio = Math.max(0, Math.round(Number(compasDeInicio) || 0));
    const largo = Math.max(1, Math.round(Number(compasesDelClip) || 1));
    for (let compas = inicio; compas < inicio + largo; compas += 1) {
      if (solistaEnCompas(genero, compas) !== "bass") return false;
    }
    return true;
  }

  // LA FRASE DEL CONTRABAJO. Un bajista que solea no camina a negras: sube a su registro medio,
  // frasea en corcheas con huecos, arpegia el acorde y llega a la raíz siguiente por semitono.
  // Pregunta y respuesta cada dos compases, y cada cuatro una nota larga para respirar. El
  // último compás del turno baja caminando hacia el tema, que es la señal para que vuelva la
  // banda. Determinista por compás: un clip re-renderizado toca la misma frase.
  const CELULAS_DE_PREGUNTA = [
    [[0, 3], [4, 2], [6, 2], [8, 3], [12, 2], [14, 2]],
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 6]],
    [[2, 2], [4, 3], [8, 2], [10, 2], [12, 3]],
  ];
  const CELULAS_DE_RESPUESTA = [
    [[0, 3], [4, 2], [6, 2], [8, 6]],
    [[0, 2], [2, 2], [4, 6], [12, 2], [14, 2]],
  ];
  const CELULA_DE_RESPIRO = [[0, 3], [4, 10]];
  const CELULA_DE_VUELTA = [[0, 3], [4, 3], [8, 3], [12, 3]];

  function azarDelCompas(compas, salto) {
    const variante = Math.round(Number(window.state?.autoComposerSongVariant) || 0);
    let semilla = (Math.imul(compas + 1, 2654435761) ^ Math.imul(variante + 7, 40503) ^ salto) >>> 0;
    semilla = Math.imul(semilla ^ (semilla >>> 15), 2246822507) >>> 0;
    return ((semilla ^ (semilla >>> 13)) >>> 0) / 4294967296;
  }

  // EL TECHO SALE DE LA FICHA del contrabajo (tesitura y muestras): el upright-bass tiene muestras hasta el
  // Si3 (59) y la frase, con techo a ojo, subía al Do#4 — el sampler la estiraba. El solo vive en la octava
  // y media de arriba de la tesitura, una octava sobre el walking.
  function techoDelContrabajo() {
    const fichas = window.FichasDeInstrumento;
    const banco = String(window.state?.channels?.bass?.instrument || 'upright-bass');
    const ficha = fichas && typeof fichas.fichaDe === 'function' ? fichas.fichaDe(banco) : null;
    const agudoDeLaTesitura = Number(ficha?.tesitura?.aguda) || 55;
    const agudoDeLasMuestras = Number(ficha?.material?.agudo) || agudoDeLaTesitura + 4;
    return Math.min(agudoDeLaTesitura + 4, agudoDeLasMuestras);
  }
  function raizEnRegistroDeSolo(raiz, techo) {
    const altura = Math.round(Number(raiz) || techo - 14);
    const suelo = techo - 17;
    return altura + 12 * Math.ceil((suelo - altura) / 12);
  }

  function fraseDeContrabajo({ raizPorCompas, compasDeInicio, compases, pasosPorCompas = 16, crearNota }) {
    const escalaViva = (typeof window.getLiveScaleDegrees === "function") ? window.getLiveScaleDegrees() : null;
    const semitonos = Array.isArray(escalaViva?.semis) ? escalaViva.semis : [];
    const tercera = semitonos.includes(3) && !semitonos.includes(4) ? 3 : 4;
    const septima = semitonos.includes(11) && !semitonos.includes(10) ? 11 : 10;
    const intervalosDelAcorde = [0, tercera, 7, septima, 12, 12 + tercera, 19];
    const techo = techoDelContrabajo();
    const notas = [];
    let escalon = 2;   // empieza en la quinta: arranca en medio del arpegio, no en la raíz
    for (let compasDelClip = 0; compasDelClip < compases; compasDelClip += 1) {
      const compas = compasDeInicio + compasDelClip;
      const raiz = raizEnRegistroDeSolo(raizPorCompas[compasDelClip], techo);
      const raizSiguiente = raizEnRegistroDeSolo(raizPorCompas[compasDelClip + 1] ?? raizPorCompas[compasDelClip], techo);
      const vuelveElTema = solistaEnCompas("jazz", compas + 1) !== "bass";
      const posicionEnLaFrase = compas % 4;
      const celula = vuelveElTema ? CELULA_DE_VUELTA
        : posicionEnLaFrase === 3 ? CELULA_DE_RESPIRO
          : posicionEnLaFrase % 2 === 0 ? CELULAS_DE_PREGUNTA[Math.floor(azarDelCompas(compas, 1) * CELULAS_DE_PREGUNTA.length)]
            : CELULAS_DE_RESPUESTA[Math.floor(azarDelCompas(compas, 2) * CELULAS_DE_RESPUESTA.length)];
      // La dirección cambia por frase: unas suben el arpegio y otras lo bajan.
      let direccion = azarDelCompas(compas, 3) < 0.5 ? 1 : -1;
      celula.forEach(([paso, duracion], indiceEnLaCelula) => {
        const esLaUltima = indiceEnLaCelula === celula.length - 1;
        let altura;
        if (vuelveElTema) {
          // Baja caminando a la raíz del tema: 5ª, 3ª, raíz y el semitono que la anuncia.
          let aproximacion = raizSiguiente - 1;
          if (aproximacion > raiz + 2) aproximacion -= 12;
          altura = [raiz + 7, raiz + tercera, raiz, aproximacion][indiceEnLaCelula];
        } else if (esLaUltima && celula !== CELULA_DE_RESPIRO && raizSiguiente !== raiz) {
          altura = raizSiguiente + (direccion > 0 ? -1 : 1);   // aproximación cromática al acorde siguiente
        } else {
          if (indiceEnLaCelula > 0) {
            escalon += direccion;
            if (escalon >= intervalosDelAcorde.length - 1 || escalon <= 0) direccion = -direccion;
            escalon = Math.max(0, Math.min(intervalosDelAcorde.length - 1, escalon));
          }
          altura = raiz + intervalosDelAcorde[escalon];
        }
        // Lo que pase del techo baja una octava: recortarlo aplanaría el arpegio contra el techo.
        if (altura > techo) altura -= 12;
        altura = Math.max(techo - 21, altura);
        const acento = paso % 4 === 0 ? 10 : (paso % 4 === 2 ? 0 : 4);
        notas.push(crearNota(altura, compasDelClip * pasosPorCompas + paso, duracion, Math.min(118, 94 + acento)));
      });
    }
    return notas;
  }

  // EN LOS CUATROS DE LA BATERÍA EL CLIP TAMBIÉN CALLA (2026-12-07, juez de caras: blues-shuffle y bebop «sin respiro»,
  // 79-85 % y 70 %). La banda ya callaba en esos compases al sonar (should-track-play), pero sus notas seguían escritas:
  // el juez, el cajón de la banda y quien lea el clip veían a piano, guitarra y metales tocando encima del solo de batería.
  // Se quitan al escribir el clip (escenas-ab, el punto único de salida), en su sitio y sin cambiar de lista, como la
  // vuelta que baja: quien guarda la lista original sigue viéndola.
  // Y CUANDO SOLEA EL PIANO, LA GUITARRA SE APARTA: dos instrumentos de acompañamiento comentando a la vez detrás de un solo
  // de piano se pisan, y en un combo la guitarra deja el hueco (el piano ya se acompaña con la izquierda). Solo en el solo:
  // en la cabeza el piano que se luce sigue teniendo la guitarra debajo.
  function esSolo(genero, compas) {
    if (typeof window.getBandCurrentSection !== "function") return false;
    try { return (window.getBandCurrentSection(String(genero || "").toLowerCase(), compas) || {}).section === "solo"; } catch (error) { return false; }
  }

  function aplicarAlClip(clip, clipMidi, genero, pista) {
    if (!clip || !clipMidi || !Array.isArray(clipMidi.notes) || !clipMidi.notes.length || !generoTieneTurnos(genero)) return;
    if (typeof window.isDrumLikeInstrument === "function" && window.isDrumLikeInstrument(pista, pista)) return;
    const pasosPorCompas = Math.max(1, Number(window.STEPS) || 16);
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const esCuatroDeBateria = new Map();
    for (let indice = clipMidi.notes.length - 1; indice >= 0; indice -= 1) {
      const compas = compasDeInicio + Math.floor(Math.max(0, Number(clipMidi.notes[indice].startStep) || 0) / pasosPorCompas);
      if (!esCuatroDeBateria.has(compas)) {
        const solista = solistaEnCompas(genero, compas);
        esCuatroDeBateria.set(compas, solista === "bateria" || (solista === "keys" && pista === "guitar_rhythm" && esSolo(genero, compas)));
      }
      if (esCuatroDeBateria.get(compas)) clipMidi.notes.splice(indice, 1);
    }
  }

  window.ComboSoloTurns = { solistaEnCompas, debeCallarEnCompas, generoTieneTurnos, clipEnteroEsDelContrabajo, fraseDeContrabajo, aplicarAlClip };
})();
