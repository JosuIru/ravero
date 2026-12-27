/**
 * PARTITURA ÚNICA — la canción entera compuesta antes de que suene (2026-10-05, piloto techno y minimal).
 * ================================================================================================
 * Plan: docs/PLAN-PARTITURA-UNICA-2026-10-05.md (tandas T1-T3). Usuario: «añades instrumentos, pero la
 * base de la canción y sus progresiones siempre parecen iguales» · «la misma canción con distintos
 * sonidos». Medido ese día: forma fija (el arco de techno no miraba la forma elegida), progresión de
 * arranque congelada toda la canción, el solista siempre en el compás 10. Cada pieza decidía su parte
 * en local y la canción no existía como objeto. Aquí existe:
 *
 *   T1 · COMPONE, dentro de los MÁRGENES del idioma (no tablas fijas):
 *        forma    — la silueta: qué secciones, en qué orden y cuánto dura cada una
 *        armonía  — una progresión por sección (pool del género + gramática armónica)
 *        arreglo  — en qué sección entra cada pista melódica y si se queda en break y outro,
 *                   partiendo del reparto de la cara (planDeCapas) y moviéndolo dentro de márgenes
 *   T2 · RECUERDA la huella de las últimas 3 canciones del género (decisión del usuario).
 *   T3 · ELIGE: compone 8 candidatas, las juzga contra FRANJAS (no contra un ideal: un juez que busca
 *        «la mejor» converge a la misma canción) y sortea entre las que pasan, con peso a lo que menos
 *        se parece a la memoria. La candidata 0 es la canción de antes de la partitura.
 *
 * Lectores (única fuente para estos géneros): el perfil de fases (get-macro-phase-profile), la
 * progresión (phrase-plan: el solista y la base piden la misma) y el plan de capas (section-layer-plan).
 * Determinista por (género, cara, nº de canción, memoria). El tema del solista sigue en PartituraDeCancion.
 *
 * Knobs: window.PARTITURA_UNICA = false (todo como antes) · PARTITURA_CANDIDATAS (8) · PARTITURA_MEMORIA (3) ·
 *        PARTITURA_EN_EL_CLUB = false (solo el piloto techno/minimal; el resto del club, ver GENEROS_DE_ARCO) ·
 *        PARTITURA_POR_SECCIONES = false (urbano, atmósferas, mundo y canción: partitura-desde-las-secciones.js) ·
 *        PARTITURA_EN_LA_BANDA = false (las bandas: misma lista de secciones, la armonía sigue siendo de band-composer).
 * Diagnóstico: PartituraUnica.actual() · PartituraUnica.informe() · PartituraUnica.memoria().
 */
(function () {
  'use strict';

  const GENEROS = /^(techno|minimal)$/;
  // EL RESTO DEL CLUB (2026-10-12, el usuario tras oír el piloto: «aplica la partitura al resto de géneros»).
  // Géneros con ARCO PROPIO en get-macro-phase-profile (house cálido, psy, doble drop, duros). Aquí la
  // partitura no trae siluetas escritas a mano: parte del arco del género tal como sale hoy —con su forma,
  // su cara y sus energías, lo afinado de oído (el house apoteósico, el doble drop de deep-house-journey)—,
  // que es la candidata 0, y las demás lo VARÍAN dentro del idioma (largos, doble caída, el groove que
  // vuelve, corte temprano, una sola caída). El arreglo, igual: la candidata 0 es el plan de capas de
  // siempre y las demás mueven una o dos entradas. Knob: window.PARTITURA_EN_EL_CLUB = false.
  // LAS BANDAS (2026-10-13, T5): su forma entra por el modo secciones, pero su armonía es de band-composer (la
  // calibrada a oído, ya variada por canción con GramaticaArmonica). La partitura no la compone ni la publica:
  // si no, el solista —que lee el plan de frases— y los acordes de la banda tendrían dos autoridades.
  const esBanda = (genero) => Boolean(window.AUTO_COMPOSER_REAL_BAND_GENRES && window.AUTO_COMPOSER_REAL_BAND_GENRES.has(genero));
  const GENEROS_DE_ARCO = /^(house|deephouse|techhouse|trance|acid|psytrance|goa|edm|drumandbass|dubstep|breakbeat|jungle|hardtechno|industrial|gabber|hardcore|dark|arabic|indian|asiandub)$/;
  // La travesía del taqsim (arabic-journey) crece sin romper hacia un clímax tardío: solo respiran sus largos.
  const ARCO_SOLO_LARGOS = /^(arabic|indian|asiandub)$/;
  // URBANO, ATMÓSFERAS, MUNDO Y CANCIÓN (2026-10-12, «dale»): su forma es una LISTA DE SECCIONES, y es esa
  // lista lo que se varía (partitura-desde-las-secciones.js). Knob: window.PARTITURA_POR_SECCIONES = false.
  const PISTAS_MELODICAS = { techno: ['instrument', 'pad', 'chords'], minimal: ['instrument', 'pad', 'chords', 'arp', 'synth_stab'] };
  const CLAVE_MEMORIA = 'ravero.memoriaDePartituras';

  // ── MÁRGENES DE LA FORMA ──────────────────────────────────────────────────────────────────────
  // Duración de cada sección como fracción de la canción [mín, máx] y su energía. Las siluetas son
  // las del idioma: el arco de pista, el corte temprano, la doble caída y el groove que vuelve. Fuera
  // queda el «sin respiro» (el oído del 09-15: se hacía largo).
  const SECCIONES = {
    intro:  { largo: [0.08, 0.16], energia: 0.40, estabilidad: 0.92, gancho: 0.30, tempo: 0.9 },
    groove: { largo: [0.14, 0.28], energia: 0.62, estabilidad: 0.84, gancho: 0.46, tempo: 1.2 },
    build:  { largo: [0.08, 0.16], energia: 0.76, estabilidad: 0.72, gancho: 0.56, tempo: 1.5 },
    break:  { largo: [0.06, 0.13], energia: 0.28, estabilidad: 0.88, gancho: 0.40, tempo: 0.9 },
    peak:   { largo: [0.15, 0.28], energia: 0.96, estabilidad: 0.62, gancho: 0.70, tempo: 2.0 },
    outro:  { largo: [0.05, 0.10], energia: 0.52, estabilidad: 0.90, gancho: 0.38, tempo: 1.0 },
  };
  const SILUETAS = {
    techno: [
      ['intro', 'groove', 'build', 'break', 'peak', 'outro'],
      ['intro', 'groove', 'break', 'build', 'peak', 'outro'],
      ['intro', 'groove', 'build', 'peak', 'break', 'build', 'peak', 'outro'],
      ['intro', 'groove', 'build', 'peak', 'groove', 'break', 'peak', 'outro'],
    ],
    // Minimal: más groove y menos pico; la canción que vuelve a su groove es su forma natural.
    minimal: [
      ['intro', 'groove', 'build', 'break', 'peak', 'outro'],
      ['intro', 'groove', 'build', 'groove', 'break', 'peak', 'outro'],
      ['intro', 'groove', 'break', 'groove', 'build', 'peak', 'outro'],
      ['intro', 'groove', 'build', 'peak', 'groove', 'break', 'outro'],
    ],
  };
  const ENERGIA_POR_GENERO = { techno: 1, minimal: 0.86 };

  // Clave de sección del plan de frases (la misma que pide el solista: getAutoComposerSectionKey).
  const SECCION_DEL_PLAN = { intro: 'break', groove: 'verse', build: 'build', break: 'break', peak: 'drop', outro: 'break' };
  const ORDEN_DE_ENTRADA = ['intro', 'groove', 'build', 'peak'];

  // Un solo dueño de las semillas (src/core/semillas.js, contrato en `npm run check:contratos`).
  function azarDe(...partes) {
    if (window.Semillas) return window.Semillas.azar(...partes);
    let semilla = 2166136261;
    for (const caracter of partes.join('|')) semilla = Math.imul(semilla ^ caracter.charCodeAt(0), 16777619) >>> 0;
    return () => { semilla = (Math.imul(semilla ^ (semilla >>> 15), 2246822519) + 0x6D2B79F5) >>> 0; return semilla / 4294967296; };
  }

  const entre = (azar, [minimo, maximo]) => minimo + azar() * (maximo - minimo);

  // ── T1 · COMPONER ────────────────────────────────────────────────────────────────────────────
  // LA FORMA SORTEADA ELIGE LA SILUETA (2026-12-21; el usuario el 12-18: «techno parece que sigue teniendo siempre la
  // misma forma… o algo nos sobreescribe»). Medido: la forma de la canción (FORMAS_POR_GENERO, rota canción a canción)
  // decía «doble-caida» y aquí salía una silueta de un pico, sorteada aparte: dos dueños de la forma y el que sonaba no
  // rotaba (las seis primeras canciones, todas de un pico). Ahora la forma de la canción dice QUÉ siluetas valen; esta
  // función solo varía los largos. Formas sin entrada (o de la cara, desconocidas aquí): todas, como antes.
  const SILUETAS_DE_LA_FORMA = {
    techno: { 'techno-peak-time': [0], 'corte-temprano': [1], 'doble-caida': [2], 'warmup-set': [3] },
  };
  function siluetasDeLaForma(genero) {
    if (window.CancionPartida?.esPartida(genero)) return [window.CancionPartida.SILUETA];   // cancion-partida.js: se rompe a mitad
    const siluetas = SILUETAS[genero];
    const forma = String((window.state || {}).autoComposerSongForm || '');
    const indices = (SILUETAS_DE_LA_FORMA[genero] || {})[forma];
    return Array.isArray(indices) ? indices.map((indice) => siluetas[indice]).filter(Boolean) : siluetas;
  }
  function componerForma(genero, azar) {
    const siluetas = siluetasDeLaForma(genero);
    const silueta = siluetas[Math.floor(azar() * siluetas.length)];
    const largos = silueta.map((seccion) => entre(azar, SECCIONES[seccion].largo) * (silueta.filter((s) => s === seccion).length > 1 ? 0.7 : 1));
    const total = largos.reduce((suma, largo) => suma + largo, 0);
    const escalaEnergia = ENERGIA_POR_GENERO[genero] || 1;
    let inicio = 0;
    return silueta.map((seccion, indice) => {
      const fin = indice === silueta.length - 1 ? 1.01 : inicio + largos[indice] / total;
      const datos = SECCIONES[seccion];
      const fase = {
        key: seccion, start: Math.round(inicio * 1000) / 1000, end: Math.round(fin * 1000) / 1000,
        energy: Math.min(1, datos.energia * escalaEnergia), intensity: Math.min(1, datos.energia * escalaEnergia * 0.95),
        stability: datos.estabilidad, hook: datos.gancho, tempoRps: datos.tempo,
      };
      inicio = fin;
      return fase;
    });
  }

  function componerArmonia(genero, clavesDelPlan, candidata) {
    const api = window.autoComposerPhrasePlan;
    if (!api || typeof api.progresionDeSeccionParaPartitura !== 'function') return null;
    const armonia = {};
    for (const seccionDelPlan of clavesDelPlan) {
      const progresion = api.progresionDeSeccionParaPartitura(genero, seccionDelPlan, candidata);
      if (Array.isArray(progresion) && progresion.length) armonia[seccionDelPlan] = progresion;
    }
    return armonia;
  }

  // El arreglo de la cara (su planDeCapas) leído como ENTRADAS: en qué sección empieza a sonar cada pista.
  function entradasDeLaCara(genero, receta) {
    const pistas = PISTAS_MELODICAS[genero];
    const plan = receta && receta.planDeCapas;
    const entradas = {};
    for (const pista of pistas) {
      let entrada = pista === 'instrument' ? 'groove' : (pista === 'pad' ? 'build' : 'groove');
      if (plan) {
        const primera = ORDEN_DE_ENTRADA.find((seccion) => plan[seccion] && !(plan[seccion].off || []).includes(pista));
        if (primera) entrada = primera;
      }
      entradas[pista] = entrada;
    }
    const enBreak = {};
    for (const pista of pistas) enBreak[pista] = plan && plan.break ? !(plan.break.off || []).includes(pista) : pista === 'pad';
    return { entradas, enBreak };
  }

  // Candidata 0: el reparto de la cara tal cual. Las demás lo mueven DENTRO de márgenes: una o dos
  // pistas entran una sección antes o después (nunca el solista en la intro de una cara que no lo pide)
  // y cambia quién se queda en el break. El pico siempre lleva todo lo que ya entró.
  function componerArreglo(genero, receta, azar, candidata) {
    const { entradas, enBreak } = entradasDeLaCara(genero, receta);
    const pistas = PISTAS_MELODICAS[genero];
    if (candidata > 0) {
      const cambios = 1 + Math.floor(azar() * 2);
      for (let cambio = 0; cambio < cambios; cambio += 1) {
        const pista = pistas[Math.floor(azar() * pistas.length)];
        const indice = ORDEN_DE_ENTRADA.indexOf(entradas[pista]);
        const paso = azar() < 0.5 ? -1 : 1;
        const minimo = pista === 'instrument' && entradas[pista] !== 'intro' ? 1 : 0;
        entradas[pista] = ORDEN_DE_ENTRADA[Math.max(minimo, Math.min(ORDEN_DE_ENTRADA.length - 1, indice + paso))];
      }
      const enBreakCambia = pistas[Math.floor(azar() * pistas.length)];
      enBreak[enBreakCambia] = !enBreak[enBreakCambia];
    }
    // Filas del plan de capas por sección: callan las pistas que aún no han entrado; en el break solo
    // las que se quedan; en el outro, las que entraron en la intro o el groove.
    const filas = {};
    for (const seccion of Object.keys(SECCIONES)) {
      const off = pistas.filter((pista) => {
        if (seccion === 'break') return !enBreak[pista];
        if (seccion === 'outro') return ORDEN_DE_ENTRADA.indexOf(entradas[pista]) > 1;
        return ORDEN_DE_ENTRADA.indexOf(entradas[pista]) > ORDEN_DE_ENTRADA.indexOf(seccion);
      });
      const suenan = pistas.filter((pista) => !off.includes(pista));
      // Protagonista: la última que entró (lo nuevo es lo que se escucha); en el pico, el solista si suena.
      const ultima = suenan.slice().sort((a, b) => ORDEN_DE_ENTRADA.indexOf(entradas[b]) - ORDEN_DE_ENTRADA.indexOf(entradas[a]))[0];
      const spotlight = seccion === 'peak' && suenan.includes('instrument') ? 'instrument' : ultima;
      filas[seccion] = spotlight ? { off, spotlight } : { off };
    }
    return { entradas, enBreak, filas };
  }

  // ── MODO ARCO (el resto del club) ─────────────────────────────────────────────────────────────
  // El arco crudo del género (antes de las modulaciones por forma, género y receta, que se aplican después
  // sobre lo que devuelva la partitura: así no se aplican dos veces). Lo entrega getAutoComposerMacroPhaseProfile
  // al preguntar por la forma; para tenerlo al componer se le pregunta una vez y se captura.
  let capturandoArco = false;
  let arcoCapturado = null;
  function arcoDelGenero() {
    if (typeof window.getAutoComposerMacroPhaseProfile !== 'function') return null;
    capturandoArco = true;
    arcoCapturado = null;
    try { window.getAutoComposerMacroPhaseProfile(); } finally { capturandoArco = false; }
    return Array.isArray(arcoCapturado) && arcoCapturado.length >= 3 ? arcoCapturado : null;
  }

  // La forma y el arreglo del modo arco viven en partitura-desde-el-arco.js (cargado antes).
  const DesdeElArco = window.PartituraDesdeElArco;
  const DesdeLasSecciones = window.PartituraDesdeLasSecciones;

  // `fuente`: { arco } en el modo arco, { secciones } (la lista de hoy) en el modo secciones, nada en el piloto.
  function componerCandidata(genero, receta, cancion, candidata, fuente, memoria) {
    const azar = azarDe(genero, (receta && receta.name) || '', cancion, candidata, 'partitura-unica');
    const { arco, secciones: seccionesDeHoy } = fuente || {};
    const permitidas = ARCO_SOLO_LARGOS.test(genero) ? ['largos'] : null;
    const forma = seccionesDeHoy ? null : (arco ? DesdeElArco.formaDesdeArco(arco, azar, candidata, permitidas) : componerForma(genero, azar));
    // En el modo secciones la candidata 0 no trae lista (manda la de siempre): se juzga y se recuerda la de hoy.
    const secciones = seccionesDeHoy ? (candidata === 0 ? null : DesdeLasSecciones.seccionesVariadas(genero, seccionesDeHoy, azar)) : null;
    const clavesDelPlan = seccionesDeHoy ? DesdeLasSecciones.clavesDelPlan(secciones || seccionesDeHoy) : [...new Set(forma.map((fase) => SECCION_DEL_PLAN[fase.key]))];
    // Donde escribe el plan armónico (plan-armonico.js), las secciones se componen juntas; en los demás, cada una por su cuenta.
    // Synthwave y reggaetón van en la lista de bandas por su realismo, pero band-composer no lleva su armonía (09-15): el
    // plan los nombra él mismo. Se quedaban sin partitura armónica, sin candidatas ni memoria de lo que acaba de sonar.
    const planArmonico = window.PlanArmonico
      ? window.PlanArmonico.componer({ genero, cara: receta && receta.name, cancion, candidata, memoria }) : null;
    const armonia = planArmonico ? window.PlanArmonico.armoniaDelPlan(planArmonico, clavesDelPlan)
      : (esBanda(genero) ? {} : componerArmonia(genero, clavesDelPlan, candidata));
    const arreglo = (arco || seccionesDeHoy) ? DesdeElArco.arregloDesdeElPlan(genero, receta, azar, candidata) : componerArreglo(genero, receta, azar, candidata);
    const modo = seccionesDeHoy ? 'secciones' : (arco ? 'arco' : 'legado');
    const partitura = { genero, cara: receta && receta.name, cancion, candidata, modo, forma, secciones, seccionesDeHoy, armonia, planArmonico, arreglo };
    partitura.huella = huellaDe(partitura);
    return partitura;
  }

  // ── T2 · MEMORIA ─────────────────────────────────────────────────────────────────────────────
  function huellaDe(partitura) {
    const progresiones = {};
    for (const [seccion, grados] of Object.entries(partitura.armonia || {})) progresiones[seccion] = grados.map((acorde) => acorde.degree).join('-');
    const lista = partitura.secciones || partitura.seccionesDeHoy;
    return {
      silueta: lista ? lista.map((seccion) => seccion.name).join('>') : partitura.forma.map((fase) => fase.key).join('>'),
      largos: lista ? lista.map((seccion) => Math.round(seccion.bars / 4)) : partitura.forma.map((fase) => Math.round((fase.end - fase.start) * 20)),
      progresiones,
      entradas: { ...partitura.arreglo.entradas },
    };
  }

  function parecido(a, b) {
    if (!a || !b) return 0;
    const forma = a.silueta === b.silueta
      ? 1 - Math.min(1, a.largos.reduce((suma, largo, indice) => suma + Math.abs(largo - (b.largos[indice] || 0)), 0) / 10)
      : 0;
    const secciones = Object.keys(a.progresiones);
    const armonia = secciones.length ? secciones.filter((seccion) => a.progresiones[seccion] === b.progresiones[seccion]).length / secciones.length : 0;
    const pistas = Object.keys(a.entradas);
    const arreglo = pistas.length ? pistas.filter((pista) => a.entradas[pista] === b.entradas[pista]).length / pistas.length : 0;
    return (forma + armonia + arreglo) / 3;
  }

  function cuantasRecordar() {
    return Math.max(0, Math.min(20, Number.isFinite(Number(window.PARTITURA_MEMORIA)) ? Number(window.PARTITURA_MEMORIA) : 3));
  }
  function memoriaSoloDeLaSesion() {
    return Boolean((window.SemillaDeSesion && window.SemillaDeSesion.vieneDelEnlace && window.SemillaDeSesion.vieneDelEnlace())
      || (window.EnlaceDeCancion && window.EnlaceDeCancion.esSesionEfimera && window.EnlaceDeCancion.esSesionEfimera()));
  }
  function memoriaDe(genero) {
    const estado = window.state || {};
    if (!estado.__memoriaDePartituras) {
      let guardada = null;
      // Con semilla de enlace o una canción por enlace, la memoria es SOLO de esta sesión: la de otro
      // navegador haría sonar distinto el mismo enlace (plan de sesiones S1).
      if (!memoriaSoloDeLaSesion()) {
        try { guardada = JSON.parse(window.localStorage.getItem(CLAVE_MEMORIA) || 'null'); } catch (_e) { guardada = null; }
      }
      estado.__memoriaDePartituras = guardada && typeof guardada === 'object' ? guardada : {};
    }
    return estado.__memoriaDePartituras[genero] || [];
  }
  function recordar(partitura) {
    const estado = window.state || {};
    memoriaDe(partitura.genero);
    const lista = (estado.__memoriaDePartituras[partitura.genero] || []).filter((recuerdo) => recuerdo.cancion !== partitura.cancion);
    lista.push({ cancion: partitura.cancion, huella: partitura.huella });
    estado.__memoriaDePartituras[partitura.genero] = lista.slice(-cuantasRecordar());
    if (memoriaSoloDeLaSesion()) return;
    try { window.localStorage.setItem(CLAVE_MEMORIA, JSON.stringify(estado.__memoriaDePartituras)); } catch (_e) {
      // Sin almacenamiento (ventana privada, sitio bloqueado): la memoria vive solo en la sesión. Rastro sin
      // franja visible —es lo esperable, no un fallo del motor—.
      window.__memoriaDePartituraSinGuardar = (Number(window.__memoriaDePartituraSinGuardar) || 0) + 1;
    }
  }

  // ── T3 · JUZGAR Y ELEGIR ─────────────────────────────────────────────────────────────────────
  // Franjas, no ideal. Cada motivo que falla se apunta para el informe.
  const fraccionEn = (forma, clave) => forma.filter((fase) => fase.key === clave).reduce((suma, fase) => suma + Math.min(1, fase.end) - fase.start, 0);
  // En modo arco las franjas se abren a lo que el propio arco del género ya hace (el psy tiene el pico más
  // largo, el house la intro más larga): la candidata 0 no puede suspender por ser ella misma.
  function juzgar(partitura, memoria, arco, escalonaHoy = true) {
    const motivos = [];
    const forma = partitura.forma;
    if (partitura.modo === 'secciones') {
      motivos.push(...DesdeLasSecciones.motivosDeForma(partitura.secciones || partitura.seccionesDeHoy, partitura.seccionesDeHoy));
      return juzgarLoComun(partitura, memoria, motivos, escalonaHoy);
    }
    const fraccion = (clave) => fraccionEn(forma, clave);
    const techoIntro = arco ? Math.max(0.18, fraccionEn(arco, 'intro') * 1.25) : 0.18;
    const picoMinimo = arco ? Math.min(0.15, fraccionEn(arco, 'peak') * 0.8) : 0.15;
    const picoMaximo = arco ? Math.max(0.4, fraccionEn(arco, 'peak') * 1.25) : 0.4;
    if (fraccion('intro') > techoIntro) motivos.push('intro demasiado larga');
    if (fraccion('peak') < picoMinimo || fraccion('peak') > picoMaximo) motivos.push('pico fuera de franja');
    if ((!arco || arco.some((fase) => fase.key === 'break')) && !forma.some((fase) => fase.key === 'break')) motivos.push('sin respiro');
    return juzgarLoComun(partitura, memoria, motivos, escalonaHoy);
  }
  // Armonía, arreglo y memoria: lo mismo en los tres modos.
  function juzgarLoComun(partitura, memoria, motivos, escalonaHoy = true) {
    const armonia = partitura.armonia || {};
    const grados = (seccion) => (armonia[seccion] || []).map((acorde) => acorde.degree).join('-');
    if (armonia.verse && !armonia.verse.some((acorde) => acorde.degree === 0)) motivos.push('el groove no pisa la tónica');
    if (armonia.verse && grados('drop') === grados('verse') && grados('build') === grados('verse')) motivos.push('sin contraste armónico');
    // Solo si la canción de hoy ya escalonaba: en flamenco todas las capas entran en la intro y la regla
    // suspendía a las ocho candidatas (2026-10-12).
    const entradas = Object.values(partitura.arreglo.entradas);
    if (escalonaHoy && entradas.length >= 2 && new Set(entradas).size < 2) motivos.push('todas las capas entran a la vez');
    const masParecida = memoria.reduce((maximo, recuerdo) => Math.max(maximo, parecido(partitura.huella, recuerdo.huella)), 0);
    if (masParecida > 0.6) motivos.push(`se parece a una reciente (${Math.round(masParecida * 100)} %)`);
    return { pasa: motivos.length === 0, sorpresa: 1 - masParecida, motivos };
  }

  let actualCache = null;
  let informeCache = [];

  function seccionesDeHoyDe(genero) {
    if (!window.FormaPorSecciones || typeof window.FormaPorSecciones.seccionesDelGenero !== 'function') return null;
    const lista = window.FormaPorSecciones.seccionesDelGenero(genero, window.state || {});
    return Array.isArray(lista) && lista.length >= 3 ? lista : null;
  }

  function componer(genero, receta, cancion) {
    const arco = GENEROS_DE_ARCO.test(genero) ? arcoDelGenero() : null;
    if (GENEROS_DE_ARCO.test(genero) && !arco) return null;   // sin arco que variar, nada que componer: manda lo de siempre
    const secciones = DesdeLasSecciones && DesdeLasSecciones.GENEROS.test(genero) ? seccionesDeHoyDe(genero) : null;
    if (DesdeLasSecciones && DesdeLasSecciones.GENEROS.test(genero) && !secciones) return null;
    const fuente = arco ? { arco } : (secciones ? { secciones } : null);
    const memoria = memoriaDe(genero).filter((recuerdo) => recuerdo.cancion !== cancion);
    const cuantas = Math.max(1, Math.min(16, Number.isFinite(Number(window.PARTITURA_CANDIDATAS)) ? Number(window.PARTITURA_CANDIDATAS) : 8));
    const candidatas = [];
    let escalonaHoy = true;
    for (let candidata = 0; candidata < cuantas; candidata += 1) {
      const partitura = componerCandidata(genero, receta, cancion, candidata, fuente, memoria);
      // La candidata 0 es la canción de hoy: si sus capas ya entran escalonadas, se exige a las demás.
      if (candidata === 0) escalonaHoy = partitura.modo === 'legado' || new Set(Object.values(partitura.arreglo.entradas)).size >= 2;
      candidatas.push({ partitura, juicio: juzgar(partitura, memoria, arco, escalonaHoy) });
    }
    informeCache = candidatas.map(({ partitura, juicio }) => ({ candidata: partitura.candidata, silueta: partitura.huella.silueta, ...juicio }));
    const validas = candidatas.filter(({ juicio }) => juicio.pasa);
    const elegibles = validas.length ? validas : candidatas.slice().sort((a, b) => a.juicio.motivos.length - b.juicio.motivos.length || b.juicio.sorpresa - a.juicio.sorpresa).slice(0, 1);
    // Sorteo determinista con peso a la sorpresa: no siempre la más rara (convergería a otro molde).
    const azar = azarDe(genero, cancion, 'eleccion-de-partitura');
    const pesos = elegibles.map(({ juicio }) => 0.25 + juicio.sorpresa);
    let tirada = azar() * pesos.reduce((suma, peso) => suma + peso, 0);
    let elegida = elegibles[0];
    for (let indice = 0; indice < elegibles.length; indice += 1) {
      tirada -= pesos[indice];
      if (tirada <= 0) { elegida = elegibles[indice]; break; }
    }
    return elegida.partitura;
  }

  function activaPara(genero) {
    if (window.PARTITURA_UNICA === false) return false;
    const clave = String(genero || '').toLowerCase();
    return GENEROS.test(clave) || (window.PARTITURA_EN_EL_CLUB !== false && GENEROS_DE_ARCO.test(clave))
      || (window.PARTITURA_POR_SECCIONES !== false && Boolean(window.PartituraDesdeLasSecciones) && window.PartituraDesdeLasSecciones.GENEROS.test(clave)
        && !(esBanda(clave) && window.PARTITURA_EN_LA_BANDA === false));
  }

  // La partitura de la canción que suena. Perezosa: la compone el primer lector tras el cambio de canción.
  function actual(generoPedido) {
    const estado = window.state || {};
    const genero = String(generoPedido || estado.autoComposerGenre || '').toLowerCase();
    if (!activaPara(genero)) return null;
    const receta = estado.autoComposerSongRecipe || null;
    const cancion = Number(estado.autoComposerSongCounter) || 0;
    // La forma de la canción entra en la clave: el arco del género depende de ella (deep-house-journey).
    // Y EN TRANCE, LA ESCALA (2026-12-22, espiado en la canción 1): el primer lector preguntaba antes de que la canción fijara
    // la suya; el himno se elegía en menor natural, sonaba en menor armónica y su bVII salía como un acorde disminuido.
    // El plan armónico elige sus células por el modo: mismo caso (12-27).
    const escala = genero === 'trance' || window.PlanArmonico?.mandaEn(genero) ? `|${estado.autoComposerSongScale || ''}/${estado.autoComposerScale || ''}` : '';
    const clave = `${genero}|${cancion}|${(receta && receta.name) || ''}|${estado.autoComposerSongForm || ''}${escala}`;
    if (actualCache && actualCache.clave === clave) return actualCache.partitura;
    if (componiendo) return null;   // la armonía se compone preguntando al plan de frases, que pregunta aquí
    componiendo = true;
    let partitura = null;
    try {
      partitura = componer(genero, receta, cancion);
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'partitura única');
    } finally { componiendo = false; }
    // También se recuerda el «no hay partitura» (modo arco sin arco): si no, cada lector la recompondría.
    actualCache = { clave, partitura };
    if (partitura) recordar(partitura);
    return partitura;
  }
  let componiendo = false;

  window.PartituraUnica = {
    actual,
    activaPara,
    /** ¿Se está componiendo ahora mismo? Lo que se lea de la forma en ese rato es provisional. */
    seEstaComponiendo: () => componiendo,
    /** El perfil de fases (forma) para get-macro-phase-profile, o null. */
    formaPara(genero, arcoDeHoy) {
      if (capturandoArco) { arcoCapturado = Array.isArray(arcoDeHoy) ? arcoDeHoy.map((fase) => ({ ...fase })) : null; return null; }
      const partitura = actual(genero);
      return partitura && partitura.forma ? partitura.forma.map((fase) => ({ ...fase })) : null;
    },
    /** La lista de secciones compuesta (modo secciones, candidata > 0), o null: manda la de hoy. La pide forma-por-secciones. */
    seccionesPara(genero) {
      const partitura = actual(genero);
      return partitura && partitura.secciones ? partitura.secciones.map((seccion) => ({ ...seccion })) : null;
    },
    /** ¿El arreglo de la partitura es la forma (nadie rescata lo que veta)? Solo el piloto: en modo arco manda el `fiel` de la tabla. */
    arregloFiel(genero) { const partitura = actual(genero); return Boolean(partitura && partitura.modo === 'legado'); },
    /** Los acordes [{degree, quality}] de una sección del plan de frases, o null. */
    armoniaPara(genero, seccionDelPlan) {
      const partitura = actual(genero);
      const acordes = partitura && partitura.armonia && (partitura.armonia[seccionDelPlan] || partitura.armonia.verse);
      return Array.isArray(acordes) ? acordes : null;
    },
    /** La fila del plan de capas de una sección ({ off, spotlight }), o null. */
    // Sin filas (candidata 0 del modo arco, o un género sin plan de capas como los duros) manda el plan de siempre.
    filaDelArreglo(genero, seccion) { const partitura = actual(genero); return (partitura && partitura.arreglo.filas && partitura.arreglo.filas[seccion]) || null; },
    informe() { return informeCache.slice(); },
    memoria(genero) { return memoriaDe(String(genero || (window.state || {}).autoComposerGenre || '').toLowerCase()).slice(); },
    parecido,
  };
})();
