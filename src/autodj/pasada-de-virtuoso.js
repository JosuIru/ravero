/**
 * LA PASADA DEL VIRTUOSO — el momento en que el solista se suelta (2026-09-23).
 * ============================================================================
 * El usuario, tras oír el retorno de sección ya funcionando: "sigue faltando carisma… que parezca
 * más un compositor virtuoso que nervioso", y luego "¿y la sorpresa, la rotura, la virtuosidad?".
 *
 * Lo que había: adornos idiomáticos (el roll celta, el bend de blues, el meend indio, el enclosure
 * manouche) y el arco de frase. Todo eso es ARTICULACIÓN — cómo se toca cada nota. Lo que no había
 * en ningún género es un PASAJE: el sitio donde un intérprete demuestra que puede, se suelta en una
 * carrera y desemboca en el golpe fuerte. Un disco sin ese momento suena correcto y sin carisma;
 * es la diferencia entre tocar notas y tener algo que decir.
 *
 * QUÉ HACE: UNA vez por canción, en el último compás antes del clímax, la voz principal cambia sus
 * notas de ese compás por una carrera por la escala viva —del grado donde estaba hasta la nota del
 * acorde que abre el clímax—, acelerando (corcheas → semicorcheas) y creciendo en dinámica. No se
 * inventa armonía: se anda por la escala que ya está sonando y se aterriza en nota del acorde.
 *
 * DÓNDE NO: los géneros cuyo idioma es la constancia (techno, minimal, acid, psy, goa, dub…) — ahí
 * una carrera es un disfraz—, los que ya tienen su propio virtuosismo escrito (jazz, flamenco,
 * gypsyswing, blues improvisan de serie) y los atmosféricos (ingravidez, ambient, sueño), donde el
 * gesto es justo no llegar a ningún sitio.
 *
 * Determinista: misma canción → misma pasada, verificable en headless.
 * Knob: window.PASADA_DE_VIRTUOSO = false. Diagnóstico: window.PasadaDeVirtuoso.stats().
 */
(function () {
  'use strict';

  // Parecida a las listas de solistas de acabado/periodo-del-solista/run-bar-maintenance, y distinta A
  // PROPÓSITO (check:gemelas): lleva `keys` porque en las canciones sin lead/melody —salsa, latin,
  // bossanova, reggae— quien puede soltarse es el piano, y `flute` porque en celta es la voz que canta.
  // Con la prioridad de VOZ_PRINCIPAL, estas solo entran donde no hay lead/melody.
  const PISTAS_QUE_SE_SUELTAN = /^(lead|melody|guitar_lead|instrument|flute|winds|brass|keys)$/;
  const SIN_PASADA = /^(techno|hardtechno|minimal|acid|psytrance|goa|gabber|hardcore|industrial|dark|dub|ingravidez|sueno|orbita|ambient|newage|chillout|lofi|jazz|flamenco|gypsyswing|blues|arabic|indian)$/;
  const contadores = { pasadas: 0, saltadas: 0 };
  // UNA POR CANCIÓN, DE VERDAD (2026-09-23, barrido de 63 géneros): la clave era canción|pista y se
  // soltaba cada solista por su cuenta — reggae keys+brass en el mismo compás, salsa keys+guitar_lead,
  // orquestal y cinematic hasta cuatro carreras. Un virtuoso es UNO: la clave es la canción, y si la
  // canción tiene voz principal (lead/melody) la pasada es suya; los demás solistas solo se sueltan
  // donde no la hay.
  const yaPasada = new Set();   // clave: número de canción
  const VOZ_PRINCIPAL = /^(lead|melody)$/;

  function escalaViva() {
    try {
      if (typeof window.gradosParaJuzgarAfinacion === 'function') {
        const grados = window.gradosParaJuzgarAfinacion('pasadaDeVirtuoso');
        if (Array.isArray(grados) && grados.length >= 5) return grados;
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'PasadaDeVirtuoso.escalaViva'); }   // sin escala no hay pasada
    return null;
  }

  // ¿Cae en `compasDeClip` la última pasada antes del clímax? DOS RELOJES (2026-09-23, revisión):
  // `clip.startBar` vive en el reloj de REPRODUCCIÓN y el perfil de fases en el de la CANCIÓN; se
  // comparaban tal cual y en una canción de 96 compases con ventana de 16 la pasada no caía nunca
  // (o caía en otro compás). getAutoComposerPhaseAtBar ya normaliza el reloj, ancla al inicio de la
  // canción y cuadra a la frase igual que la fase viva: el clímax es donde ELLA dice que empieza.
  const FASE_DE_CLIMAX = /^(peak|drop)$/;
  function esVisperaDelClimax(compasDeClip) {
    // LA VÍSPERA DEL CLÍMAX DEL PLAN (2026-10-07, mismo fallo que la fase E2 del plan de compositores).
    // La fase de abajo da la víspera del PRIMER peak/drop, que en una forma con varios estribillos es
    // el primero; desde E2 el clímax de la canción es el pico MAYOR del plan, donde además sube la
    // dinámica y vuelve la apoteosis del tema. Si hay plan, la carrera desemboca ahí: el compás del clip
    // se pasa al reloj musical (el del plan) antes de comparar. Sin plan, la fase como antes.
    // Knob: window.VIRTUOSO_AL_CLIMAX_DEL_PLAN = false.
    if (window.VIRTUOSO_AL_CLIMAX_DEL_PLAN !== false) {
      try {
        const plan = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
        if (plan && Number.isFinite(plan.climaxEnBar)) {
          const alRelojMusical = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical : (compas) => compas;
          return alRelojMusical(compasDeClip + 1) === plan.climaxEnBar;
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'PasadaDeVirtuoso.visperaDelPlan'); }
    }
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return false;
    const faseAqui = window.getAutoComposerPhaseAtBar(compasDeClip);
    const faseSiguiente = window.getAutoComposerPhaseAtBar(compasDeClip + 1);
    if (!faseAqui || !faseSiguiente) return false;
    return !FASE_DE_CLIMAX.test(faseAqui.key) && FASE_DE_CLIMAX.test(faseSiguiente.key);
  }

  function laCancionTieneVozPrincipal() {
    const clips = (window.arrangementState && Array.isArray(window.arrangementState.clips)) ? window.arrangementState.clips : [];
    return clips.some((otro) => otro && VOZ_PRINCIPAL.test(String(otro.trackId || '').toLowerCase()));
  }

  function aplicar(clip) {
    if (window.PASADA_DE_VIRTUOSO === false || !clip) return false;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS_QUE_SE_SUELTAN.test(pista)) return false;
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    if (SIN_PASADA.test(genero)) { contadores.saltadas += 1; return false; }
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    if (midiClip.__songThemeProtegido) return false;
    const pasos = window.STEPS || 16;
    const inicio = Math.round(Number(clip.startBar) || 0);
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    let compasLocal = -1;                                           // el último antes de que reviente
    for (let compas = 0; compas < compases; compas += 1) {
      if (esVisperaDelClimax(inicio + compas)) { compasLocal = compas; break; }
    }
    if (compasLocal < 0) return false;
    const clave = String(estado.autoComposerSongCounter || 0);
    if (yaPasada.has(clave)) return false;
    if (!VOZ_PRINCIPAL.test(pista) && laCancionTieneVozPrincipal()) return false;
    const grados = escalaViva();
    if (!grados) return false;
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return false;
    // La meta es la raíz del acorde que ABRE el clímax (el compás siguiente); si el clip acaba aquí,
    // la del propio compás.
    const raiz = Number(raices[Math.min(compasLocal + 1, raices.length - 1)]);
    if (!Number.isFinite(raiz)) return false;

    const desde = compasLocal * pasos;
    const hasta = desde + pasos;
    const dentro = midiClip.notes.filter((nota) => {
      const paso = Math.round(Number(nota.startStep) || 0);
      return paso >= desde && paso < hasta;
    });
    if (dentro.length < 2) return false;                            // sin material no hay de dónde salir
    const partida = Math.round(Number(dentro[0].pitch));
    const velocidadBase = Math.round(Number(dentro[0].velocity) || 90);
    if (!Number.isFinite(partida)) return false;

    // La escala viva como alturas reales alrededor de la nota de partida, y la meta: la raíz del
    // clímax en la octava más cercana por encima (el sitio natural de un remate ascendente).
    // Los grados cuelgan de la TÓNICA, no de la raíz del acorde (2026-09-23, revisión): sumados a la
    // raíz, sobre el V de Do la carrera iba en Sol mayor (Fa#) y sobre el IV en Fa (Sib).
    const tonica = window.KeyModulation.tonicaViva();
    const clases = grados.map((g) => (((Math.round(tonica) + Number(g)) % 12) + 12) % 12);
    const alturas = [];
    for (let altura = partida - 2; altura <= partida + 26; altura += 1) {
      if (clases.includes(((altura % 12) + 12) % 12)) alturas.push(altura);
    }
    const iSalida = alturas.findIndex((a) => a >= partida);
    if (iSalida < 0) return false;
    const meta = alturas.find((a) => a > partida + 8 && ((a % 12) + 12) % 12 === (((Math.round(raiz) % 12) + 12) % 12));
    const iMeta = meta ? alturas.indexOf(meta) : Math.min(alturas.length - 1, iSalida + 7);
    if (iMeta <= iSalida + 2) return false;                         // demasiado corta para ser una carrera

    // La carrera: acelera hacia el final (corcheas → semicorcheas) y crece en dinámica.
    const escalones = alturas.slice(iSalida, iMeta + 1);
    const nuevas = [];
    let paso = desde;
    for (let i = 0; i < escalones.length && paso < hasta; i += 1) {
      const queda = escalones.length - i;
      const duracion = queda > 4 ? 2 : 1;                           // el final se aprieta
      const velocidad = Math.max(24, Math.min(124, Math.round(velocidadBase * (0.9 + 0.35 * (i / escalones.length)))));
      nuevas.push(typeof window.createMidiNote === 'function'
        ? window.createMidiNote(escalones[i], paso, duracion, velocidad)
        : { pitch: escalones[i], startStep: paso, durationSteps: duracion, velocity: velocidad, selected: false });
      paso += duracion;
    }
    if (nuevas.length < 4) return false;
    midiClip.notes = midiClip.notes.filter((nota) => {
      const p = Math.round(Number(nota.startStep) || 0);
      return p < desde || p >= hasta;
    }).concat(nuevas);
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    yaPasada.add(clave);
    contadores.pasadas += 1;
    // Dónde cayó, en el reloj musical (el del plan): lo lee el arnés para comprobar que desemboca en el clímax.
    contadores.ultimaEnCompas = typeof window.normalizarCompasAlRelojMusical === 'function'
      ? window.normalizarCompasAlRelojMusical(inicio + compasLocal) : inicio + compasLocal;
    const planAlPasar = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    contadores.registro = (contadores.registro || []).slice(-7).concat([{ cancion: Number(estado.autoComposerSongCounter) || 0,
      carreraEn: contadores.ultimaEnCompas, climaxDelPlan: planAlPasar ? planAlPasar.climaxEnBar : null }]);
    const traza = clip.__compositionTrace || {};
    clip.__compositionTrace = Object.assign({}, traza, { pasadaDeVirtuoso: nuevas.length });
    return true;
  }

  function reiniciar() { yaPasada.clear(); }
  function stats() { return Object.assign({ activo: window.PASADA_DE_VIRTUOSO !== false }, contadores); }

  window.PasadaDeVirtuoso = { aplicar, reiniciar, stats };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] PasadaDeVirtuoso cargado');
})();
