// ============================================================================
// PLAN DE CAPAS POR SECCIÓN — "el arreglo que respira" (dramaturgia Fase 2)
// (No confundir con ARRANGEMENT_PLAN_*_REAL64/arrangement-sections.js: aquel define
//  GANANCIAS de percusión por sección; este decide qué capas MELÓDICAS tienen notas.)
// ----------------------------------------------------------------------------
// Diagnóstico (sonda layers-probe + eval:dramaturgia): en los electrónicos SIEMPRE
// suenan 3-4 capas melódicas a la vez (nunca 1-2) y la densidad NO sigue la fase
// macro (corr≈0). El macro-rewrite decide qué clips EXISTEN, pero ninguna pieza
// decidía qué capas CALLAN en cada sección → "suena todo a la vez", sin entradas
// ni salidas reales, sin protagonista.
//
// Esta matriz declarativa sección×capa es la dramaturgia del arreglo: qué capas
// descansan (silencio real de NOTAS, no un duck de volumen) y quién es el
// protagonista de cada sección. La entrada del lead en el peak es EL evento del
// tema — solo impresiona si antes NO estaba.
//
// Consumidores:
//  - refresh-managed-clip-midi.js (gate de vaciado): capa en "off" → clip sin notas.
//  - run-bar.js (volumen): el protagonista de la sección recibe un realce focal.
//
// Géneros: house/trance/techno (validados a oído), psytrance, goa, deephouse,
// techhouse, acid, edm, drumandbass, dubstep, breakbeat, synthwave, dark,
// trap/drill/reggaeton/afrobeats/hiphop (capa protagonista = "melody"),
// lofi/chillout (protagonista = "keys"). Sin plan a propósito: minimal,
// industrial, gabber, hardcore (≤1 capa melódica gestionable — vetarla = silencio
// total), hardtechno (0 melódicas), ambient (colchón continuo: el plan no mejoraba
// nada en vivo, ver nota junto a lofi), los géneros de banda (BAND_GENRES: tienen
// su propia dramaturgia en section-orchestration — doble gobierno) y los virtuales
// ingravidez/sueno/orbita (motor de viaje propio).
// GOTCHA al añadir género: las 2 PRIMERAS capas melódicas de su blueprint
// (composer-track-blueprints.js) son las únicas continuas desde el compás 0
// (ensure-arrangement-seed: anchor + earlyPreferred<2) — no vetes ambas en
// intro/groove o dejas tramos largos con una sola voz (lección techhouse v1).
// ============================================================================
(() => {
  "use strict";

  // La matriz por género vive en src/autodj/section-layer-plans-data.js (cargado antes): la
  // publica como window.GENRE_SECTION_LAYER_PLANS. Se lee aquí una vez, al cargar el archivo, para que el
  // resto del código siga usando el nombre desnudo sin cambiar ni un punto de uso.
  const GENRE_SECTION_LAYER_PLANS = window.GENRE_SECTION_LAYER_PLANS;

  // Traduce el nombre de sección/fase que trae el clip (fase macro del AutoDJ
  // infinito o sección del song-plan tipo "Verse 2"/"chorus") a la clave de fila
  // del plan. A diferencia de getAutoComposerSectionKey, aquí intro/outro NO se
  // colapsan a break: el plan las distingue (construcción vs breakdown).
  function normalizeSectionLayerPlanSection(sectionName) {
    const normalized = String(sectionName || "").toLowerCase();
    if (normalized.includes("intro")) return "intro";
    if (normalized.includes("outro")) return "outro";
    if (normalized.includes("pre-chorus") || normalized.includes("prechorus")) return "build";
    if (normalized.includes("build") || normalized.includes("bridge")) return "build";
    if (normalized.includes("break")) return "break";
    // "hook" es el estribillo del hiphop (HIPHOP_REAL64): sin este mapeo caía a
    // groove y el tema entero quedaba plano (verso y estribillo indistinguibles).
    // +"final" (fase de clímax final del template base, energy 0.9, ~12% de cada canción): sin
    // mapear caía a groove → el plan VETABA al protagonista (melody/lead) en pleno clímax final.
    // "clímax" y "valle" son los nombres que usa el DIRECTOR MUSICAL para sus escenas; sin ellos
    // caían al 'groove' del final de la función y el plan vetaba en el clímax lo que permite en el
    // pico (2026-09-22: por eso el indulto de fusion.pad lo daba por vetado en su mejor escena).
    if (normalized.includes("clímax") || normalized.includes("climax")) return "peak";
    if (normalized.includes("valle")) return "break";
    if (normalized.includes("peak") || normalized.includes("drop") || normalized.includes("chorus") || normalized.includes("hook") || normalized.includes("final")) return "peak";
    if (normalized.includes("groove") || normalized.includes("verse")) return "groove";
    return "groove"; // cuerpo del tema por defecto (nunca vetamos por sección desconocida)
  }

  // Fila del plan para (género, sección) o null si el género no tiene plan.
  // EL SOLO DE LA BANDA (2026-10-31): en crossover, la entrada, el Build y el Break son de la guitarra (guitarra-del-riff.js). El plan
  // la callaba ahí: las notas estaban escritas y no sonaban.
  function conElSoloDeLaGuitarra(clave, seccion, fila) {
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!fila || clave !== 'fusion' || !['intro', 'build', 'break'].includes(seccion) || !receta || receta.riffDeBajo !== 'crossover') return fila;
    return { ...fila, spotlight: 'lead', off: (Array.isArray(fila.off) ? fila.off : []).filter((pista) => pista !== 'lead') };
  }

  // EL PUENTE CON FILA PROPIA (2026-12-17, funkrock groove-uno 4 y stadium 3). «Bridge» se lee como 'build' (los urbanos no
  // tienen break y su plan cuenta con eso), así que la fila `break` de una banda no llega a su puente y la guitarra que
  // debía callar seguía tocando. El género que quiere otra cosa en el puente declara su fila `bridge`; sin ella, como siempre.
  function seccionDeLaFila(clave, sectionName) {
    const tabla = GENRE_SECTION_LAYER_PLANS && GENRE_SECTION_LAYER_PLANS[clave];
    if (tabla && tabla.bridge && /bridge|puente/i.test(String(sectionName || ""))) return "bridge";
    return normalizeSectionLayerPlanSection(sectionName);
  }

  function getSectionLayerPlanRow(genreKey, sectionName) {
    const clave = String(genreKey || "").toLowerCase();
    const seccion = seccionDeLaFila(clave, sectionName);
    return conLaDensidadDelTimon(clave, seccion, conElSoloDeLaGuitarra(clave, seccion, conElAlmaEnElBreak(clave, seccion, conLaPistaDeLaBase(clave, seccion, conLaBandaDeLaCara(clave, seccion, filaSinBanda(clave, seccion))))));
  }

  // LA DENSIDAD DEL TIMÓN (plan de sesiones S3, 2026-10-13): el oyente pide más o menos gente sonando. Por
  // debajo calla una capa más de las que el plan deja vivas (nunca el solista ni el protagonista); por encima
  // vuelve una de las que el plan calló. Solo capas que de verdad suenan en esta canción (las que ha visto
  // el registro de sesión): callar o despertar una pista que el género no tiene no cambiaría nada. Con la
  // banda de la cara, solo capas de la banda. Caché por compás: esto se pregunta pista a pista.
  // Gemela de CAPAS_MELODICAS_DEL_PLAN (más abajo) SIN "lead", a propósito: el solista nunca sobra.
  const ORDEN_DE_LO_QUE_SOBRA = ["pad", "keys", "arp", "synth_stab", "brass", "strings", "chords", "guitar_rhythm", "instrument", "melody"];
  let cacheDeDensidad = { clave: "", presentes: null };
  function capasQueSuenanEnLaCancion() {
    const compas = window.SemillaDeSesion ? window.SemillaDeSesion.ultimoCompasSembrado : null;
    const claveDeCache = `${compas}|${(window.state || {}).autoComposerSongCounter}`;
    if (cacheDeDensidad.clave === claveDeCache) return cacheDeDensidad.presentes;
    const presentes = new Set();
    const inicio = window.SemillaDeSesion ? window.SemillaDeSesion.compasDeInicioDeCancion : 0;
    const registrados = window.SessionLedger && typeof window.SessionLedger.getRange === "function" ? window.SessionLedger.getRange(inicio, 100000) : [];
    for (const entrada of registrados) for (const pista of Object.keys(entrada.pistas || {})) presentes.add(pista);
    cacheDeDensidad = { clave: claveDeCache, presentes };
    return presentes;
  }
  function conLaDensidadDelTimon(clave, seccion, fila) {
    const capasDeMas = fila && window.Timon && typeof window.Timon.capasDeMas === "function" ? window.Timon.capasDeMas() : 0;
    if (!capasDeMas) return fila;
    const presentes = capasQueSuenanEnLaCancion();
    if (!presentes.size) return fila;
    const banda = bandaDeLaCara(clave);
    const off = Array.isArray(fila.off) ? fila.off.slice() : [];
    const posibles = ORDEN_DE_LO_QUE_SOBRA.filter((pista) => presentes.has(pista) && (!banda || banda.includes(pista)));
    if (capasDeMas < 0) {
      const sobran = posibles.filter((pista) => !off.includes(pista) && pista !== fila.spotlight).slice(0, -capasDeMas);
      return { ...fila, off: [...off, ...sobran] };
    }
    const vuelven = posibles.slice().reverse().filter((pista) => off.includes(pista)).slice(0, capasDeMas);
    return { ...fila, off: off.filter((pista) => !vuelven.includes(pista)) };
  }

  // LA BANDA DE LA CARA (2026-10-13, el usuario sobre fusión: «parecen haberse homogeneizado todas las
  // caras» → «sí, es lo de las capas, arréglalo»). Medido en 8 canciones: 8 caras con timbres distintos, y
  // siete de las ocho con las MISMAS siete pistas melódicas sonando (arp, metales, teclas, acordes, pad,
  // solista, stab): la misma banda con otros sintes. Una cara puede declarar `banda`, las capas melódicas que
  // lleva; las demás callan en toda la canción. el big beat es riff, ácido y stab; el rave melódico, arpegio y colchón;
  // el crossover, una guitarra. El plan del género (o el de la partitura) sigue decidiendo QUIÉN de esa banda suena
  // en cada sección; si al quitar las ajenas una sección se queda por debajo de su mínimo, vuelven las de la
  // banda que el plan había callado (el solista, la última). Knob: BANDA_DE_LA_CARA=false.
  const MINIMO_DE_LA_BANDA = { intro: 1, groove: 2, build: 2, break: 1, peak: 3, outro: 1 };
  const CAPAS_MELODICAS_DEL_PLAN = ["lead", "brass", "keys", "chords", "pad", "arp", "synth_stab", "instrument", "melody", "strings", "guitar_rhythm"];
  function bandaDeLaCara(clave) {
    if (window.BANDA_DE_LA_CARA === false) return null;
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!receta || !Array.isArray(receta.banda) || !receta.banda.length || String(receta.genre || "").toLowerCase() !== clave) return null;
    return receta.banda;
  }
  const vivasDeLaBandaEn = (banda, filaDelPlan) => banda.filter((pista) => !(filaDelPlan && Array.isArray(filaDelPlan.off) && filaDelPlan.off.includes(pista)));
  // EL GROOVE ES DE LA COMPAÑERA DE LA CARA. La fila de fusión deja vivos solista, teclas y arpegio en el
  // groove, así que, filtrada, ocho caras de quince se quedaban en «solista + arpegio» justo en la sección más
  // larga: otra vez la misma textura. El segundo puesto de la banda es la compañera del solista (el stab de
  // big beat, el colchón de jungle, los metales del big beat de cine) y suena siempre en el groove; el resto de lo
  // que el plan deja vivo se suma, sin llegar a la banda entera: algo tiene que quedar para el pico.
  function vivasDelGroove(clave, banda) {
    const delPlan = vivasDeLaBandaEn(banda, filaSinBanda(clave, "groove"));
    const tope = Math.max(MINIMO_DE_LA_BANDA.groove, banda.length - 1);
    const companera = banda[1];
    const vivas = [...delPlan.filter((pista) => pista === "lead"), ...(companera ? [companera] : []), ...delPlan.filter((pista) => pista !== "lead")];
    return [...new Set(vivas)].slice(0, tope);
  }
  function conLaBandaDeLaCara(clave, seccion, fila) {
    const banda = fila ? bandaDeLaCara(clave) : null;
    if (!banda) return fila;
    const offDelPlan = Array.isArray(fila.off) ? fila.off : [];
    let minimo = MINIMO_DE_LA_BANDA[seccion] || 1;
    // En el pico suena más gente que en el verso mientras quede banda (regla del usuario, 61ea68f9).
    if (seccion === "peak") minimo = Math.max(minimo, vivasDelGroove(clave, banda).length + 1);
    minimo = Math.min(minimo, banda.length);
    const vivas = seccion === "groove" ? vivasDelGroove(clave, banda) : vivasDeLaBandaEn(banda, fila);
    if (vivas.length < minimo) {
      // Vuelven en el orden de la banda (lo que la cara considera su columna), con el solista al final:
      // su entrada es el evento de la canción y no se gasta para rellenar.
      const candidatas = banda.filter((pista) => !vivas.includes(pista));
      candidatas.sort((pistaA, pistaB) => (pistaA === "lead") - (pistaB === "lead"));
      vivas.push(...candidatas.slice(0, minimo - vivas.length));
    }
    // LO QUE LE CEDE EL PICO AL SOLISTA (11-01, indus-jungle: «va saturado de instrumentos»): colchón y hoover en el mismo registro.
    const callaEnElPico = seccion === "peak" ? (window.state || {}).autoComposerSongRecipe?.callaEnElPico : null;
    if (callaEnElPico) vivas.splice(0, vivas.length, ...vivas.filter((pista) => pista !== callaEnElPico));
    const off = [...new Set([...offDelPlan, ...banda, ...CAPAS_MELODICAS_DEL_PLAN])].filter((pista) => !vivas.includes(pista));
    const spotlight = fila.spotlight && vivas.includes(fila.spotlight) ? fila.spotlight : (vivas[0] || null);
    return { ...fila, off, spotlight };
  }

  // LA PISTA DE LA BASE (2026-10-19, fusion-material-de-la-base.js): la campana o la cama que la cara de fusión
  // toma de su género base suena donde la canción tiene cuerpo (groove, subida, pico), aunque el plan de fusión
  // —escrito antes de que existiera— la tenga fuera. Intro, break y outro siguen como el plan los dejó.
  function conLaPistaDeLaBase(clave, seccion, fila) {
    if (!fila || clave !== 'fusion' || !/^(groove|build|peak)$/.test(String(seccion || ''))) return fila;
    const receta = (window.state || {}).autoComposerSongRecipe;
    const pista = receta && receta.pistaDeLaBase;
    if (!pista || !Array.isArray(fila.off) || !fila.off.includes(pista)) return fila;
    return { ...fila, off: fila.off.filter((apagada) => apagada !== pista) };
  }

  // EL ALMA TOMA EL BREAK (2026-10-19, el usuario quiere fusión «alucinante»). El instrumento del alma del cruce
  // (oud, sitar, clarinete, violín…) entra por `brass`, y el plan de fusión le da el break. Pero la `banda` de
  // cada cara (10-13) se escribió sin él y lo calla toda la canción en cuatro de las seis caras con cruce: el alma
  // ponía escala y progresión y su voz no sonaba nunca. En el break la máquina se aparta y el alma canta sola.
  // Knob: window.FUSION_ALMA_EN_EL_BREAK = false → el break como lo deja la banda.
  function conElAlmaEnElBreak(clave, seccion, fila) {
    if (!fila || clave !== 'fusion' || seccion !== 'break' || window.FUSION_ALMA_EN_EL_BREAK === false) return fila;
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!receta || receta.sinCruce || !receta.cruce || !receta.vozInvitada) return fila;
    const off = (Array.isArray(fila.off) ? fila.off : []).filter((apagada) => apagada !== 'brass');
    if (!off.includes('lead')) off.push('lead');
    return { ...fila, off, spotlight: 'brass' };
  }

  function filaSinBanda(clave, seccion) {
    // LA CARA QUE TRAE SU PROPIO REPARTO (2026-09-25, las caras de art-pop en fusión). El plan de fusión apaga
    // pad, acordes, stab y metales en todo el verso — bien para sus caras de máquina, y justo lo
    // que ES la cara de cuerda en bloques. Una cara puede declarar `planDeCapas` con las filas que cambia;
    // las que no declara siguen siendo las del género, y también su `fiel`.
    // EL ARREGLO DE LA PARTITURA ÚNICA (2026-10-05, techno y minimal): entradas compuestas y elegidas por
    // canción, partiendo del reparto de la cara. Ver partitura-unica.js.
    const filaDeLaPartitura = (window.PartituraUnica && typeof window.PartituraUnica.filaDelArreglo === 'function')
      ? window.PartituraUnica.filaDelArreglo(clave, seccion) : null;
    if (filaDeLaPartitura) return filaDeLaPartitura;
    const filaDeLaCara = filaDelPlanDeLaCara(clave, seccion);
    if (filaDeLaCara) return filaDeLaCara;
    const genrePlan = planDelGeneroVivo(clave);
    if (!genrePlan) return null;
    return conLaSenalPerdida(genrePlan, seccion, genrePlan[seccion] || null);
  }
  // LA SEÑAL QUE SE PIERDE (2026-10-15): en el break de órbita el lead calla… salvo sus dos últimos compases, en
  // los que la cabeza del tema llega como una transmisión rota (PeriodoDelSolista.senalPerdida, que también calla
  // el resto del break). El plan solo deja pasar al lead; la tabla congelada no se toca.
  // Knob: window.ORBITA_SENAL_PERDIDA = false.
  function conLaSenalPerdida(genrePlan, seccion, fila) {
    if (!fila || window.ORBITA_SENAL_PERDIDA === false || genrePlan !== GENRE_SECTION_LAYER_PLANS.orbita) return fila;
    if (!/^(break|breakdown)$/.test(String(seccion || '')) || !Array.isArray(fila.off) || !fila.off.includes('lead')) return fila;
    return { ...fila, off: fila.off.filter((pista) => pista !== 'lead') };
  }
  // El plan del género tal como está sonando: órbita vive disfrazada de 'ingravidez' y su fila
  // ('orbita') sería inalcanzable por la clave cruda. ORBITA_EPICA = false la deja sin plan.
  function planDelGeneroVivo(clave) {
    const claveViva = (typeof window.claveGeneroVirtual === 'function')
      ? window.claveGeneroVirtual(GENRE_SECTION_LAYER_PLANS, clave) : clave;
    if (claveViva === 'orbita' && window.ORBITA_EPICA === false) return GENRE_SECTION_LAYER_PLANS[clave];
    if (claveViva === 'palimpsesto-hard' && window.PALIMPSESTO_CAPAS_DURAS === false) return GENRE_SECTION_LAYER_PLANS[clave];
    return GENRE_SECTION_LAYER_PLANS[claveViva];
  }
  function filaDelPlanDeLaCara(clave, seccion) {
    if (window.PLAN_DE_CAPAS_POR_CARA === false) return null;
    const receta = (window.state || {}).autoComposerSongRecipe;
    if (!receta || !receta.planDeCapas || String(receta.genre || "").toLowerCase() !== clave) return null;
    return receta.planDeCapas[seccion] || null;
  }

  /**
   * PRESUPUESTO DE CUERPO POR SECCIÓN (2026-08-16).
   *
   * Nace del oído "la música suena más rudimentaria que la de cualquier grupo o discoteca,
   * le falta cuerpo y consistencia", y de un diagnóstico que lo situó bien: no faltan notas
   * ni efectos — faltan CAPAS SONANDO A LA VEZ. Medido en techno: el bajo a −16,6 dB y las
   * capas medias a −26 y −28, con `instrument` marcado EN-PAUSA y `pad` MUDA en la misma
   * sección. Bajo y batería solos, que es exactamente la sensación de maqueta.
   *
   * La causa no es el nivel: son los VETOS, que se acumulan sin que nadie mire el total.
   * Cada sistema decide bien por separado —el plan de capas quita el pad del groove, la
   * orquestación reserva el stab, el gobernador de densidad recorta— pero ninguno sabe
   * cuántas capas quedan vivas al final. Cuatro decisiones sensatas suman una sección vacía.
   *
   * Esto es un SUELO, no un reparto: en las secciones fuertes tiene que quedar un mínimo de
   * capas armónicas sonando, y si los vetos bajan de ahí se rescatan las más importantes.
   * En las de contraste NO se aplica: el vacío del breakdown o de la intro es la decisión
   * artística de esas secciones, y rescatar capas ahí sería romper lo que se buscaba.
   *
   * El orden de rescate es el del BLUEPRINT del género, que ya está escrito de más a menos
   * importante (en techno: bass_synth, bass_mid, synth_stab, pad, perc, chords). Así el
   * desempate es determinista y coherente con lo que el género considera su columna.
   *
   * Knob: window.PRESUPUESTO_DE_CUERPO = false lo desactiva · CUERPO_MINIMO_CAPAS (def 2).
   */
  // SOLO GROOVE Y BUILD (2026-09-07 noche, decisión del usuario: "quita el presupuesto de cuerpo
  // del pico y del break"). El break nunca lo tuvo (intro/break/outro: el vacío es la idea). En el
  // PICO el rescate tapaba el contraste que el plan quita a propósito (house: el pad fuera del
  // drop) — el clímax es que entre lo que faltaba, no que se rescate lo que se había quitado.
  // 2026-09-08 00:40, decisión del usuario tras oír la noche entera ("menos instrumentos, más
  // aburrida"): el cuerpo VUELVE al pico por defecto. CUERPO_TAMBIEN_EN_PICO=false lo quita.
  const SECCIONES_QUE_PIDEN_CUERPO = /(groove|build|peak|drop|chorus|final|verse)/;

  function capasArmonicasDelGenero(genreKey) {
    // Del blueprint, que es quien decide qué pistas existe de verdad. Se excluyen la
    // percusión y el BAJO: el suelo cuenta las capas de en medio, que son las que faltan —
    // el fundamento grave ya está garantizado por su propia pista.
    try {
      if (typeof window.getAutoDjComposerTrackBlueprints !== 'function') return [];
      const plantilla = window.getAutoDjComposerTrackBlueprints(genreKey) || [];
      return plantilla
        .map((t) => String((t && t.id) || '').toLowerCase())
        .filter((id) => id && !/^(perc|drums|kick|snare|hihat|clap|tom|fx)/.test(id))
        .filter((id) => !/(bass|sub|808)/.test(id));
    } catch (e) { return []; }
  }

  // ¿El plan de este género es FIEL (nadie rescata lo que veta)? Lo es si su tabla lo declara, y
  // también cuando la cara trae su propio `planDeCapas` (2026-09-25): una cara que escribe su
  // reparto está diciendo que ese reparto ES la forma — orquesta-y-beat-lento en cinematic calla el piano en
  // el verso y, sin esto, el director y el suelo de cuerpo lo devolvían (medido: 11 notas).
  function planFielPara(genreKey) {
    const clave = String(genreKey || '').toLowerCase();
    try {
      const tabla = planDelGeneroVivo(clave);
      if (tabla && tabla.fiel === true) return true;
      // Su arreglo ES la forma… solo en el piloto (techno, minimal). En el resto del club la partitura parte del
      // plan de siempre y manda el `fiel` de su tabla (2026-10-12).
      if (window.PartituraUnica && window.PartituraUnica.activaPara(clave) && window.PartituraUnica.arregloFiel(clave)) return true;
      const receta = (window.state || {}).autoComposerSongRecipe;
      return Boolean(window.PLAN_DE_CAPAS_POR_CARA !== false && receta && receta.planDeCapas
        && String(receta.genre || '').toLowerCase() === clave);
    } catch (e) { window.RedDeFallos?.avisar(e, 'sectionLayerPlan.fiel'); return false; }
  }

  let consultandoAlDirector = false;   // guarda de reentrada: ver "RECURSIÓN MUTUA" más abajo
  // ¿Debe esta capa melódica quedar EN SILENCIO (sin notas) en esta sección?
  function sectionLayerPlanSaysRest(genreKey, sectionName, trackId) {
    // EL OYENTE LE HA DADO LA PALABRA (2026-11-18, dirigir-la-banda.js): mientras la tiene, ni el plan ni la baraja del
    // break lo callan. Medido en house con control: el lead vetado en el groove suena a los 2 compases; sin esto, nunca.
    if (window.DirigirLaBanda?.estaInvitado?.(trackId)) return false;
    // Ni al solista de la jam mientras tiene el turno (2026-11-19, medido en reggae con ska de invitado: su pista `lead`
    // se componía «plan-rest» —el plan del reggae no la nombra— y el solista no tocaba ni una nota).
    if (window.JamSession?.esLaPistaDelSolista?.(trackId)) return false;
    // La cara SIN TEMA (2026-12-26, ambient bruma) calla su melodía también ante la baraja: su carta es un bordón sin frase, y el
    // «solista del break» le metía cuatro compases de melodía justo donde tocaba el respiro.
    const filaDeLaCaraSinTema = filaDelPlanDeLaCara(String(genreKey || '').toLowerCase(), normalizeSectionLayerPlanSection(sectionName));
    if (filaDeLaCaraSinTema?.sinTema === true && filaDeLaCaraSinTema.off.includes(String(trackId || '').toLowerCase())) return true;
    // La voz que asoma a mitad de la intro o del parón largo de techno: el veto es por compás, no por sección (voces-que-asoman.js).
    if (window.VocesQueAsoman?.asomaEn?.(genreKey, normalizeSectionLayerPlanSection(sectionName), trackId)) return false;
    // En el break del club manda su baraja de breaks (escenas-ab.js) sobre lo que nombra; lo demás, el plan.
    const decisionDelBreak = normalizeSectionLayerPlanSection(sectionName) === 'break' && window.BarajaDeBreaks?.capaSuenaEnElBreak
      ? window.BarajaDeBreaks.capaSuenaEnElBreak(genreKey, trackId) : null;
    if (decisionDelBreak !== null) return !decisionDelBreak;
    const planRow = getSectionLayerPlanRow(genreKey, sectionName);
    if (!planRow || !Array.isArray(planRow.off)) return false;
    const pista = String(trackId || "").toLowerCase();
    // En el puente con fila propia, a quien la baraja le da la palabra («solista a capela») no lo calla la fila: hardrock 2 y
    // punk 2 se quedaban sin nadie en todo el puente (12-17).
    if (seccionDeLaFila(String(genreKey || "").toLowerCase(), sectionName) === "bridge" && window.BarajaDeBreaks?.capaSuenaEnElBreak?.(genreKey, pista) === true) return false;
    let vetada = planRow.off.includes(pista);
    // EL DIRECTOR MANDA SOBRE EL VETO (2026-09-08): si la partitura del director da papel a la
    // pista en esta fase (y no es 'descansa'), el plan no la calla. Cazado en classical: plan
    // "off: winds, instrument" en groove contra director "responde 0,4-0,5" → 60 notas
    // compuestas a fader 0. Una autoridad.
    // EL PLAN FIEL MANDA TAMBIÉN SOBRE EL DIRECTOR (2026-09-15). El rescate de abajo se
    // añadió el 09-08 para classical y se puso ANTES de la comprobación de `fiel`, así que un
    // género que declaraba "aquí el plan ES la forma" seguía viendo sus vetos anulados por el
    // director. Medido en fusion con una sonda que pregunta capa por capa: las CINCO que su
    // tabla apaga —chords, pad y synth_stab en el groove, keys y brass en el build— sonaban
    // igual, porque el director les da papel ("acompana", "colchon"). Todo el trabajo de
    // agosto sobre su pegada estaba escrito y no actuaba. `fiel` significa lo que dice: nadie
    // rescata, ni el presupuesto de cuerpo ni el director. Los géneros que NO lo declaran
    // —classical entre ellos— siguen exactamente igual.
    // …o lo es solo esta FILA (2026-12-17, puente de funkrock): el director devolvía la guitarra rítmica y los metales al
    // puente, pero hacer fiel el género entero le quitaría también los metales que puntúan la estrofa.
    const planEsFiel = planRow.fiel === true || planFielPara(genreKey);
    // RECURSIÓN MUTUA (2026-09-23, el arnés colgado en pop y rock): el director, para resolver el
    // papel, pregunta a su vez al plan (vetadasPorElPlan del 09-22, indultosDe) → otra vez aquí → otra
    // vez al director. Cada vuelta acababa en desbordamiento de pila capturado y se reintentaba con la
    // pista siguiente: un árbol exponencial que dejaba ensureAutoDjHandsFreeState sin volver nunca.
    // Mientras el plan está preguntando al director, lo que el director pregunte al plan se contesta
    // con el veto crudo, sin volver a consultarle: la pregunta anidada es "¿qué veta la TABLA?".
    if ((vetada && !planEsFiel && !consultandoAlDirector) && typeof window.DirectorMusical?.papelDe === "function") {
      consultandoAlDirector = true;
      try {
        const papel = window.DirectorMusical.papelDe(genreKey, sectionName, pista);
        if (papel && papel !== "descansa") vetada = false;
      } catch (e) { window.RedDeFallos?.avisar(e, 'sectionLayerPlan.directorManda'); }
      finally { consultandoAlDirector = false; }
    }
    if (!vetada || window.PRESUPUESTO_DE_CUERPO === false) return vetada;
    // PLAN FIEL (2026-09-08): en los géneros que lo declaran (`fiel: true` en su tabla), el arreglo
    // por sección ES la forma y nadie lo rescata — ni el suelo de cuerpo ni la curva de densidad.
    // Acotado al género: el rescate sigue igual para los demás (el veto fiel aplanó house una vez).
    if (planEsFiel) return vetada;
    const seccion = normalizeSectionLayerPlanSection(sectionName);
    if (!SECCIONES_QUE_PIDEN_CUERPO.test(seccion)) return vetada;   // intro/break/outro: el vacío es la idea
    const capas = capasArmonicasDelGenero(genreKey);
    if (capas.length < 2) return vetada;                            // géneros de una sola capa: nada que garantizar
    const vetadas = capas.filter((c) => planRow.off.includes(c));
    const activas = capas.length - vetadas.length;
    // EL SUELO ESCALA CON EL BLUEPRINT (2026-08-30). El mínimo fijo de 2 se pensó para
    // géneros de tres capas, pero se aplicaba igual a los ricos: en house el groove —que es
    // la sección MÁS LARGA— veta lead y pad, quedan 3 capas nominales de 5 y el suelo no
    // salta… salvo que dos de esas tres (arp y stab) son voces PUNTUALES, no cuerpo. Medido
    // en los snapshots de esta noche: house y synthwave sostienen 0,89 y 0,81 voces por paso
    // (fusion, el único que el usuario no llama plano, sostiene 1,92). De ahí "suena plano
    // y con muchos espacios": no falta material, falta simultaneidad en la sección larga.
    // El corte está en CUATRO capas, no en cinco: medido con __presupuestoDeCuerpoDiag, la
    // mayoría de los electrónicos (house, deephouse, techhouse, trance, synthwave) declara
    // exactamente cuatro —pad, chords/arp, stab, lead— y el groove veta dos de ellas, así
    // que se quedaba clavado en el mínimo de 2 y nunca rescataba. Los de tres capas
    // (techno, dnb, dubstep, edm) siguen igual: ahí el vacío sí es el género.
    let suelo = capas.length >= 4 ? 3 : 2;
    // LA CURVA DEL PLAN MANDA EL SUELO (2026-09-08, quinto consumidor del director): el mínimo de
    // capas vivas ya no es un número fijo sino la energía de la forma en ESTE compás × capas del
    // género (el pico pide todas, el groove las que su forma diga). Aditivo por construcción: en
    // las fases de contraste no se rescata nada (arriba).
    if (window.PlanDeCancion && typeof window.PlanDeCancion.densidadEn === 'function') {
      const STEPS_CD = Number(window.STEPS) || 16;
      const barCD = Math.floor(Math.max(0, Number((window.state || {}).playbackStepCounter) || 0) / STEPS_CD);
      const energia = window.PlanDeCancion.densidadEn(barCD);
      if (Number.isFinite(energia)) suelo = Math.max(1, Math.min(capas.length, Math.round(energia * capas.length)));
    }
    const minimo = Number.isFinite(Number(window.CUERPO_MINIMO_CAPAS))
      ? Math.max(0, Math.min(capas.length, Number(window.CUERPO_MINIMO_CAPAS))) : suelo;
    if (activas >= minimo) return vetada;
    // Faltan capas: se rescata hasta llegar al mínimo… PERO NO A CUALQUIERA (2026-08-30).
    // Rescataba "las primeras del blueprint", y en casi todos los blueprints el pad es la
    // primera capa armónica tras el lead. Resultado: el pad era SIEMPRE el rescatado, así
    // que cualquier veto suyo lo revertía este suelo en silencio — medido en synthwave,
    // donde el veto del groove no llegaba a aplicarse nunca. Eso explica que el usuario
    // vuelva a oír el pad continuo después de cada revisión: no es que la matriz esté mal,
    // es que este rescate la deshacía.
    //   Y musicalmente es la peor elección posible: si hay que devolver una capa para que
    // la sección tenga cuerpo, mejor una que SE MUEVA (un arp, un stab, unos acordes) que
    // un colchón sostenido, que es justo lo que aplana. Los colchones se rescatan los
    // últimos: solo si no hay nada más que devolver.
    //   Y EL LEAD NO SE RESCATA MIENTRAS QUEDE OTRA COSA (2026-08-30). En house, techhouse
    // y compañía el lead está vetado en intro/groove/break a propósito: entra POR PRIMERA
    // VEZ en el drop, y esa entrada es el evento de la canción. Rescatarlo para dar cuerpo
    // gastaría la carta antes de jugarla. Es el último candidato, por detrás incluso del
    // colchón; solo entra si no hay absolutamente nada más que devolver.
    const esColchon = (id) => /(^|_)(pad|strings|texture|cama)(_|$)/.test(String(id));
    const esLead = (id) => /(^|_)lead(_|$)/.test(String(id));
    const prioridad = (id) => (esLead(id) ? 2 : (esColchon(id) ? 1 : 0));
    const porPreferencia = vetadas.slice().sort((a, b) => prioridad(a) - prioridad(b));
    const rescatadas = porPreferencia.slice(0, minimo - activas);
    return !rescatadas.includes(pista);
  }

  /** Diagnóstico de consola: qué capas quedan vivas por sección y cuáles se rescatan. */
  function __presupuestoDeCuerpoDiag(genreKey) {
    const capas = capasArmonicasDelGenero(genreKey);
    const filas = {};
    for (const seccion of ['intro', 'groove', 'build', 'break', 'peak', 'outro']) {
      const fila = getSectionLayerPlanRow(genreKey, seccion);
      const off = (fila && Array.isArray(fila.off)) ? fila.off : [];
      const vivasSinSuelo = capas.filter((c) => !off.includes(c));
      const vivasConSuelo = capas.filter((c) => !sectionLayerPlanSaysRest(genreKey, seccion, c));
      filas[seccion] = {
        sinSuelo: vivasSinSuelo.length, conSuelo: vivasConSuelo.length,
        rescatadas: vivasConSuelo.filter((c) => !vivasSinSuelo.includes(c)),
      };
    }
    return { capas, filas };
  }
  window.__presupuestoDeCuerpoDiag = __presupuestoDeCuerpoDiag;

  // Protagonista de la sección (trackId) o null.
  function sectionLayerPlanSpotlight(genreKey, sectionName) {
    const planRow = getSectionLayerPlanRow(genreKey, sectionName);
    return planRow ? (planRow.spotlight || null) : null;
  }

  // GENRE_SECTION_LAYER_PLANS NO se publica aquí: la tabla la define y la expone
  // section-layer-plans-data.js (+ -data-2.js), que cargan ANTES que este archivo; aquí
  // solo se lee (alias al principio). Re-exportarla sería una colisión src↔src.
  window.sectionLayerPlanSaysRest = sectionLayerPlanSaysRest;
  window.sectionLayerPlanSpotlight = sectionLayerPlanSpotlight;
  // Exportado para genre-fusion.js (respiración de las capas de fusión): misma
  // traducción sección/fase → clave de fila, sin duplicar el regex en dos sitios.
  window.normalizeSectionLayerPlanSection = normalizeSectionLayerPlanSection;
  // 2026-09-07: el motor de tema pregunta si la pista está VETADA en la sección destino antes de
  // capturar o inyectar (capturaba el lead de pop en un groove donde el plan lo apaga).
  window.getSectionLayerPlanRow = getSectionLayerPlanRow;
})();
