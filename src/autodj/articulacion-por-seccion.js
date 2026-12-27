/**
 * ARTICULACIÓN POR SECCIÓN — usar las técnicas que YA están grabadas.
 * ============================================================================
 * EL HUECO, censado el 2026-09-09: el motor tiene bancos de ARTICULACIÓN reales y afinados
 * —`violin-pizz`, `violin-spic`, `violin-trem`, `violin-trill`, `violin-sord`, `cello-spic`,
 * `trumpet-stac`, `trumpet-stab`, `french-horn-swell`, `bass-electric-muted`— y casi ninguno
 * se ELIGE por contexto musical: aparecen en tablas de configuración, no en una decisión de
 * arreglo. O sea, el material está pagado y no se toca.
 *
 * Un arreglador cambia de técnica por SECCIÓN: pizzicato en el verso y arco en el estribillo,
 * trémolo cuando la cosa sube, sordina cuando el solista canta, staccato para los golpes de
 * metal. Eso es exactamente lo que hace esta capa: por compás, mira la fase macro y pide el
 * banco de la técnica que toca. No compone nada — solo cambia CÓMO se toca lo que ya hay.
 *
 * DOS CAUTELAS, las dos por lecciones ya pagadas en este motor:
 *  · SOLO SI EL BANCO ESTÁ CACHEADO (`isBankCached`). Pedir un banco frío a mitad de canción
 *    deja un hueco mientras carga — el "hueco al cambiar de género" de la memoria. Si no está,
 *    se queda con el que suena y no pasa nada.
 *  · NO SE PISA AL USUARIO ni a una elección manual: solo cambia si el banco vivo es uno de
 *    los de la propia familia (el normal o alguna de sus articulaciones).
 * Además el cambio es POR SECCIÓN, no por nota: una articulación que parpadea es peor que
 * ninguna.
 *
 * Knob de lectura: ARTICULACION_POR_SECCION a false en consola lo desactiva entero.
 * Diagnóstico: window.ArticulacionPorSeccion.estado().
 */
(function () {
  'use strict';

  // género → pista → { fase: banco }. `null` o fase sin fila = el banco normal de la pista. Las fases son
  // las del perfil macro (intro, groove, build, peak, break, outro).
  // ── LA PISTA DONDE VIVE ESA FAMILIA (2026-09-17, inventario de timbres) ────────────────────
  // La capa NO estaba actuando en casi ningún sitio. Cruzando este plan con lo que SUENA de verdad
  // (inventario-timbres.js sobre el arnés): classical.strings toca `cello` y el plan pedía violín,
  // orchestral.strings y cinematic.strings tocan `strings-ensemble`, y salsa.brass toca trombón.
  // Como solo se conmuta dentro de la familia del banco vivo, las cuatro filas se saltaban SIEMPRE
  // (contador `respetados`, cambios 0). El violín de la orquesta está en `lead`, no en `strings`.
  // Aquí cada fila apunta a la pista donde su familia vive; donde la familia que suena no tiene
  // articulaciones grabadas (strings-ensemble, trombone) la fila se RETIRA en vez de quedar de adorno.
  const PLAN = {
    classical: {
      // El violín solista: pizzicato en la entrada, trémolo cuando sube, arco en el pico.
      lead: { intro: 'violin-pizz', groove: null, build: 'violin-trem', peak: 'violin', break: 'violin-sord', outro: 'violin-pizz' },
      // Y la sección de cuerda grave, que aquí es el chelo: lo que tiene grabado es el spiccato.
      strings: { build: 'cello-spic', peak: 'cello', break: 'cello', outro: null },
    },
    orchestral: {
      lead: { intro: null, groove: null, build: 'violin-trem', peak: 'violin', break: 'violin-sord', outro: null },
      // SIN SWELL POR SECCIÓN (2026-09-11, check:instrumentos): french-horn-swell tarda 3,0 s en llegar
      // a media potencia (medido en sus muestras) y aquí se le ponía a TODA la trompa del build y del
      // break, notas cortas incluidas: la sección casi no sonaba justo donde tenía que crecer. El swell
      // ya lo pide trigger-one-shot nota a nota cuando la nota dura ≥1,2 s en la tensión, que es donde
      // el crescendo grabado ES el gesto.
      brass: { peak: 'french-horn' },
    },
    cinematic: {
      // el cine vive del contraste velado/pleno: aquí el solista es el CHELO (medido), no el violín.
      lead: { build: 'cello-spic', peak: 'cello', break: 'cello', outro: null },
    },
    salsa: {
      // el mambo son golpes: staccato donde pica, abierta donde canta. La trompeta está en
      // `instrument` (en `brass` toca el trombón, que no tiene articulaciones grabadas).
      instrument: { intro: 'trumpet-stac', groove: 'trumpet-stac', build: 'trumpet-stac', peak: 'trumpet', break: 'trumpet-stac', outro: 'trumpet' },
    },
    latin: { guitar_lead: { groove: 'trumpet-stac', peak: 'trumpet' }, brass: { groove: 'sax-stac', peak: 'sax' } },
    funk: { brass: { groove: 'trumpet-stac', build: 'trumpet-stac', peak: 'trumpet' } },
    ska: { brass: { groove: 'trumpet-stac', peak: 'trumpet' } },
    reggae: { brass: { groove: 'trumpet-stac', peak: 'trumpet' } },
    soul: { guitar_lead: { build: 'sax-stac', peak: 'sax' } },
    rnb: { strings: { break: 'violin-sord', peak: 'violin' } },
  };


  // Familias de articulación: de qué banco "normal" cuelga cada técnica. Solo se conmuta
  // DENTRO de una familia — nunca se le cambia el instrumento a nadie.
  const FAMILIAS = [
    ['violin', 'violin-pizz', 'violin-spic', 'violin-trem', 'violin-trill', 'violin-sord'],
    ['cello', 'cello-spic'],
    ['trumpet', 'trumpet-stac', 'trumpet-stab'],
    // 2026-09-16: el saxo gana su staccato (VCSL tenor, CC0) para los stabs de sección.
    ['sax', 'sax-tenor', 'sax-stac'],
    ['french-horn', 'french-horn-swell'],
    ['bass-electric', 'bass-electric-muted'],
    ['accordion', 'accordion-with-rel'],
  ];
  function mismaFamilia(a, b) {
    const x = String(a || '').toLowerCase();
    const y = String(b || '').toLowerCase();
    return FAMILIAS.some((f) => f.includes(x) && f.includes(y));
  }

  const contadores = { cambios: 0, sinCache: 0, respetados: 0 };
  let ultimo = null;   // 'genero:fase' ya resuelta — para no repetir trabajo por compás
  // Lo que había antes de la primera técnica, por pista, para volver a ello: sin esto la sordina del break se
  // quedaba puesta en el verso siguiente. `puesto` es lo último que pidió esta capa: si el canal dice otra cosa,
  // alguien eligió después que nosotros y ya no hay nada a lo que volver.
  let generoDeLaMemoria = null;
  const bancoNormalDePista = new Map();   // pista → { normal, puesto }

  function faseMacro() {
    const f = String((window.state || {}).autoComposerMacroPhase || 'groove').toLowerCase();
    if (/peak|drop|chorus/.test(f)) return 'peak';
    if (/build/.test(f)) return 'build';
    if (/break/.test(f)) return 'break';
    if (/intro/.test(f)) return 'intro';
    if (/outro|final/.test(f)) return 'outro';
    return 'groove';
  }

  /** Por compás (run-bar): pide la articulación de la sección para las pistas del plan. */
  function aplicarArticulacionDeSeccion() {
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const plan = PLAN[genero];
    if (!plan) return;
    const fase = faseMacro();
    const firma = genero + ':' + fase;
    if (ultimo === firma) return;      // la sección no ha cambiado: nada que hacer
    if (generoDeLaMemoria !== genero) { generoDeLaMemoria = genero; bancoNormalDePista.clear(); }
    let quedaPendiente = false;   // banco frío: esta sección se reintenta el compás siguiente, no se da por hecha
    for (const [pista, porFase] of Object.entries(plan)) {
      const vivo = String((st.channels && st.channels[pista] || {}).instrument || '');
      const recordado = bancoNormalDePista.get(pista);
      if (recordado && recordado.puesto !== vivo) bancoNormalDePista.delete(pista);
      const memoria = bancoNormalDePista.get(pista);
      const objetivo = porFase[fase] || (memoria ? memoria.normal : null);
      if (!objetivo) continue;
      if (!vivo || vivo === objetivo) continue;
      // no tocamos una pista que suena con OTRO instrumento (elección manual o de otro género)
      if (!mismaFamilia(vivo, objetivo)) { contadores.respetados += 1; continue; }
      if (typeof window.isBankCached === 'function' && !window.isBankCached(objetivo)) {
        contadores.sinCache += 1;
        quedaPendiente = true;
        if (typeof window.preloadInstrumentBanks === 'function') {
          try { window.preloadInstrumentBanks([objetivo]); } catch (e) { void e; }
        }
        continue;
      }
      if (typeof window.assignInstrumentToTrack !== 'function') continue;
      try {
        window.assignInstrumentToTrack(pista, objetivo, { batch: true });
        contadores.cambios += 1;
        if (objetivo === (memoria && memoria.normal)) bancoNormalDePista.delete(pista);
        else bancoNormalDePista.set(pista, { normal: memoria ? memoria.normal : vivo, puesto: objetivo });
      } catch (e) { window.RedDeFallos?.avisar(e, 'ArticulacionPorSeccion'); }
    }
    ultimo = quedaPendiente ? null : firma;
  }

  function estado() {
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    return Object.assign({
      activa: true,
      genero, fase: faseMacro(),
      plan: PLAN[genero] ? Object.keys(PLAN[genero]) : [],
    }, contadores);
  }

  window.ArticulacionPorSeccion = { aplicar: aplicarArticulacionDeSeccion, estado, PLAN };
  window.aplicarArticulacionDeSeccion = aplicarArticulacionDeSeccion;
})();
