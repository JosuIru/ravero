/**
 * LA PIEZA DEL DROP — el clímax como acontecimiento coordinado (2026-09-08).
 * ============================================================================
 * El usuario, tras oír synthwave "muy bien": "efectos, cambios y fraseos más elaborados y
 * espectaculares". La traza de gestos dice que cada efecto va suelto: riser por su lado,
 * impacto por el suyo, redoble por el del plan. Un drop de verdad es una SECUENCIA: la tensión
 * sube, se corta el aire un instante, y todo cae a la vez. Aquí se coordinan, sobre el compás
 * del clímax que publica el director (y el segundo pico si lo hay):
 *
 *   D−1  reverse crash (el anuncio) y, en el último tiempo, UN TIEMPO DE SILENCIO: música y
 *        batería a cero durante un cuarto de compás — el hueco que hace que el golpe suene el
 *        doble de grande. El riser (edm-risers), el redoble (plan) y el cierre del filtro
 *        (section-filter-sweep) ya llegan solos.
 *   D    el impacto ya lo dispara edm-risers al cambiar de fase; aquí el PUMP se hunde más
 *        durante cuatro compases (sidechain ×1,35) y vuelve.
 *
 * Solo electrónica con batería. Cada gesto deja marca en TrazaDeGestos ('pieza-drop:…').
 * Knobs: PIEZA_DEL_DROP=false (todo) · PIEZA_DROP_SILENCIO=false · PIEZA_DROP_PUMP=false.
 * También la PIEZA DEL BREAKDOWN (eco del lead al salir, swell del pad al entrar) y la TRANSICIÓN
 * entre canciones (cierre de filtro + eco al salir; apertura + fade al entrar).
 * Namespace único: window.PiezaDelDrop = { tick, estado, factorDelHueco }.
 *
 * OJO TIEMPO (2026-09-20): en un render OFFLINE el exportador compone todos los compases con
 * `startRendering` todavía pendiente, así que `ctx.currentTime` vale 0 de principio a fin y todo
 * gesto programado con él se apila en t≈0 (el silencio del drop caía en el compás 0 de la
 * canción exportada, no en el drop). Todo gesto se programa ahora con `baseDeTiempo()`: el reloj
 * del AudioContext en vivo, el compás MUSICAL en offline. Mismo arreglo que section-filter-sweep.
 */
(function () {
  'use strict';

  let memoria = { cancion: null, hecho: {} };
  let pumpPrevio = null;

  function marcar(nombre, detalle) { try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('pieza-drop:' + nombre, 'pieza-del-drop', detalle); } catch (e) { window.RedDeFallos?.avisar(e, 'PiezaDelDrop.marcar'); } }

  function segundosPorCompas() {
    const st = window.state || {};
    const bpm = Math.max(40, Math.min(220, Number(st.bpm) || 120));
    return (60 / bpm) * 4;
  }

  /** ¿Estamos componiendo para un render OFFLINE? La marca es la misma que usa el exportador:
   *  un OfflineAudioContext tiene `startRendering` y durante la composición `currentTime` es 0. */
  function esRenderOffline() {
    const ctx = window.audioCtx;
    return !!(ctx && typeof ctx.startRendering === 'function');
  }

  /** Origen de tiempo de un gesto: en vivo el reloj del AudioContext; en offline el tiempo
   *  MUSICAL del compás, que es el mismo que el exportador usa para escribir las notas. */
  function baseDeTiempo(bar, compas) {
    const ctx = window.audioCtx;
    if (!ctx) return 0;
    if (!esRenderOffline()) return ctx.currentTime;
    return Math.max(0, Number(bar) || 0) * Math.max(0.01, Number(compas) || 0);
  }

  /** Un tiempo de silencio al final del compás en curso: buses de música y batería a cero. */
  function silencioDeUnTiempo(bar, compas) {
    const ctx = window.audioCtx;
    if (!ctx) return false;
    const base = baseDeTiempo(bar, compas);
    const t0 = base + compas * 0.75;
    const tFin = base + compas;
    let alguno = false;
    const buses = typeof window.getBusPreGainNodes === 'function' ? window.getBusPreGainNodes() : {};
    for (const nodo of [buses.music, buses.drums]) {
      if (!nodo || !nodo.gain) continue;
      try {
        const actual = Math.max(0.0005, Number(nodo.gain.value) || 0.8);
        nodo.gain.setValueAtTime(actual, t0 - 0.008);
        nodo.gain.linearRampToValueAtTime(0.0005, t0 + 0.012);
        nodo.gain.setValueAtTime(0.0005, tFin - 0.012);
        nodo.gain.linearRampToValueAtTime(actual, tFin + 0.006);
        alguno = true;
      } catch (e) { window.RedDeFallos?.avisar(e, 'PiezaDelDrop.silencio'); }
    }
    return alguno;
  }

  function pumpMasHondo(activar) {
    const st = window.state || {};
    if (activar) {
      if (pumpPrevio !== null) return;
      pumpPrevio = Number(st.sidechainAmount) || 0.5;
      st.sidechainAmount = Math.min(0.85, pumpPrevio * 1.35);
      st.sidechain = st.sidechainAmount;
    } else if (pumpPrevio !== null) {
      st.sidechainAmount = pumpPrevio;
      st.sidechain = pumpPrevio;
      pumpPrevio = null;
    }
  }

  // ── PIEZA 2: EL BREAKDOWN (2026-09-08). El puente no es "menos capas": es un gesto de salida y
  // otro de entrada. En el último tiempo del compás anterior al break, la última nota del lead se va
  // en ECOS (delay throw) mientras el filtro de sección ya cierra; y al entrar, el pad hace un SWELL
  // de dos compases desde casi nada, para que el puente respire en vez de caer a plomo.
  // Knobs: PIEZA_DEL_BREAK=false · PIEZA_BREAK_ECO=false · PIEZA_BREAK_SWELL=false.
  function piezaDelBreak(plan, bar, h) {
    const breaks = (plan.segmentos || []).filter((s) => /^(break|breakdown)$/.test(String(s.key))).map((s) => s.desde);
    for (const B of breaks) {
      const clave = 'break' + B;
      const hb = h[clave] || (h[clave] = {});
      if (bar === B - 1 && !hb.eco) {
        hb.eco = true;
        const compas = segundosPorCompas();
        if ((typeof window.lanzarEcoDePista === 'function')
            && window.lanzarEcoDePista('lead', compas * 0.75, compas / 4)) marcar('eco-lead', B);
      }
      if (bar === B && !hb.swell) {
        hb.swell = true;
        if ((typeof window.swellDeCanal === 'function')
            && window.swellDeCanal('pad', 0, segundosPorCompas() * 2)) marcar('swell-pad', B);
      }
    }
  }

  // ── PIEZA 4: EL HUECO DE GOA (2026-10-20). En el psy que grabó el usuario, los cuatro compases
  // antes del drop son un hueco: dos casi en silencio (−23 dB, el grave a −38) y dos donde solo
  // suben el riser y los agudos, sin grave ninguno (−51). Luego el drop entero. El tiempo de
  // silencio de D−1 es la versión de bolsillo; en goa el hueco ES el subidón.
  // Se hace en las NOTAS (trigger-one-shot pregunta factorDelHueco), no automatizando ganancia: en
  // offline `currentTime` vale 0 y cualquier gesto posterior que haga cancelScheduledValues(0) sobre
  // el mismo nodo (el kill de graves de dj-palancas, el gate de production-fx) borraba el hueco ya
  // programado. Medido: el hueco se disparaba en su compás y el bajo seguía a −24 dB.
  // Knob: GOA_BREAK_QUE_SUBE=false (el mismo que alarga el break y lo abre).
  const COMPASES_DEL_HUECO_GOA = 4;
  const PISTA_DE_GRAVE = /^(bass|bass_synth|bass_mid|sub|808)$/;
  function factorDelHueco(pista) {
    const st = window.state || {};
    if (window.GOA_BREAK_QUE_SUBE === false || String(st.autoComposerGenre || '').toLowerCase() !== 'goa') return 1;
    const plan = window.PlanDeCancion && window.PlanDeCancion.actual();
    const D = plan && plan.climaxEnBar;
    if (!Number.isFinite(D) || typeof window.PlanDeCancion.barActual !== 'function') return 1;
    const bar = window.PlanDeCancion.barActual();
    if (bar < D - COMPASES_DEL_HUECO_GOA || bar >= D) return 1;
    const faseDelHueco = (window.getAutoComposerPhaseAtBar?.(D - COMPASES_DEL_HUECO_GOA) || {}).key;
    if (!/^(break|breakdown)$/.test(String(faseDelHueco || ''))) return 1;
    if (PISTA_DE_GRAVE.test(String(pista || '').toLowerCase())) return 0;
    return bar < D - 2 ? 0.12 : 0.6;
  }

  // ── PIEZA 3: LA TRANSICIÓN ENTRE CANCIONES, A LO DJ (2026-09-08). Hoy una canción acaba y la
  // siguiente empieza a plomo (y el bajo entra con chasquido: memoria chasquidos-en-cambio-de-
  // canción). Un DJ cierra el filtro sobre los dos últimos compases, deja la última frase en ecos
  // y la canción nueva entra abriendo el filtro y subiendo desde media ganancia en medio compás.
  // Knobs: PIEZA_TRANSICION=false · PIEZA_TRANSICION_FILTRO=false · PIEZA_TRANSICION_FADE=false.
  let ultimoHzFiltro = null;
  /** De dónde arranca la rampa del filtro. En vivo el AudioParam dice la verdad; en offline
   *  devuelve siempre su valor inicial, así que se recuerda el último destino programado. */
  function origenDeFiltro() {
    const ctx = window.audioCtx;
    const filtro = window.musicSweepFilterNode;
    const nyquist = ctx ? ctx.sampleRate / 2 : 22050;
    const delParam = Math.max(80, Number(filtro && filtro.frequency && filtro.frequency.value) || nyquist);
    if (!esRenderOffline()) return delParam;
    return Number.isFinite(ultimoHzFiltro) ? ultimoHzFiltro : delParam;
  }
  function rampaFiltro(hz, segundos, bar, compas) {
    const ctx = window.audioCtx; const filtro = window.musicSweepFilterNode;
    if (!ctx || !filtro || !filtro.frequency) return false;
    try {
      const ahora = baseDeTiempo(bar, compas);
      const destino = Math.max(80, Math.min(ctx.sampleRate / 2, hz));
      filtro.frequency.cancelScheduledValues(ahora);
      filtro.frequency.setValueAtTime(origenDeFiltro(), ahora);
      filtro.frequency.exponentialRampToValueAtTime(destino, ahora + Math.max(0.2, segundos));
      ultimoHzFiltro = destino;
      return true;
    } catch (e) { window.RedDeFallos?.avisar(e, 'PiezaDelDrop.rampaFiltro'); return false; }
  }
  function fadeDeEntrada(segundos, bar, compas) {
    const ctx = window.audioCtx;
    if (!ctx) return false;
    const buses = typeof window.getBusPreGainNodes === 'function' ? window.getBusPreGainNodes() : {};
    const base = baseDeTiempo(bar, compas);
    let alguno = false;
    for (const nodo of [buses.music, buses.drums]) {
      if (!nodo || !nodo.gain) continue;
      try {
        const actual = Math.max(0.0005, Number(nodo.gain.value) || 0.8);
        const t0 = base + 0.01;
        nodo.gain.setValueAtTime(actual * 0.45, t0);
        nodo.gain.linearRampToValueAtTime(actual, t0 + Math.max(0.15, segundos));
        alguno = true;
      } catch (e) { window.RedDeFallos?.avisar(e, 'PiezaDelDrop.fade'); }
    }
    return alguno;
  }
  let ultimaCancionAbierta = null;
  function piezaDeTransicion(plan, bar, h) {
    const fin = (Number(plan.inicio) || 0) + (Number(plan.total) || 0);
    const compas = segundosPorCompas();
    if (bar === fin - 2 && !h.salidaCierra) {
      h.salidaCierra = true;
      if (rampaFiltro(900, compas * 2, bar, compas)) marcar('transicion-cierra', fin);
    }
    if (bar === fin - 1 && !h.salidaEco) {
      h.salidaEco = true;
      if (typeof window.lanzarEcoDePista === 'function' && window.lanzarEcoDePista('lead', compas * 0.75, compas / 4)) marcar('transicion-eco', fin);
    }
    // La canción nueva: el primer compás abre el filtro y entra en fade (una vez por canción).
    if (bar <= (Number(plan.inicio) || 0) + 1 && ultimaCancionAbierta !== plan.cancion && h.salidaCierra !== true) {
      ultimaCancionAbierta = plan.cancion;
      const ctx = window.audioCtx;
      const filtro = window.musicSweepFilterNode;
      const estabaCerrado = !!ctx && !!filtro && origenDeFiltro() < ctx.sampleRate / 4;
      if (estabaCerrado && rampaFiltro(ctx.sampleRate / 2, compas, bar, compas)) marcar('transicion-abre', plan.inicio);
      if (fadeDeEntrada(compas * 0.5, bar, compas)) marcar('transicion-fade', plan.inicio);
    }
  }

  function tick(currentBar) {
    const st = window.state || {};
    if (!st.playing || !window.audioCtx || !window.PlanDeCancion) return null;
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    const esElectronico = (typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genero)) || genero === 'synthwave';
    if (!esElectronico) return null;
    const plan = window.PlanDeCancion.actual();
    if (!plan) return null;
    if (memoria.cancion !== plan.cancion) { memoria = { cancion: plan.cancion, hecho: {} }; pumpMasHondo(false); }
    const bar = typeof window.PlanDeCancion.barActual === 'function' ? window.PlanDeCancion.barActual() : Math.round(Number(currentBar) || 0);
    piezaDelBreak(plan, bar, memoria.hecho);
    piezaDeTransicion(plan, bar, memoria.hecho);
    const drops = [plan.climaxEnBar, plan.segundoPicoEnBar].filter((d) => Number.isFinite(d) && d > (plan.inicio || 0) + 4);
    for (const D of drops) {
      const clave = String(D);
      const h = memoria.hecho[clave] || (memoria.hecho[clave] = {});
      // RISER ANCLADO (2026-09-09): ocho compases antes del clímax (cuatro si la canción no da
      // más), dimensionado para reventar exactamente en D. Sustituye al riser de 4 compases
      // fijos que edm-risers disparaba al entrar en build.
      const compasesRiser = (D - 8 > (plan.inicio || 0) + 2) ? 8 : 4;
      if ((bar === D - compasesRiser) && !h.riser) {
        h.riser = true;
        if (typeof window.triggerEdmRiser === 'function') { window.triggerEdmRiser(segundosPorCompas() * compasesRiser, baseDeTiempo(bar, segundosPorCompas())); marcar('riser-' + compasesRiser, D); }
      }
      if (bar === D - COMPASES_DEL_HUECO_GOA && !h.hueco && genero === 'goa' && window.GOA_BREAK_QUE_SUBE !== false
          && /^(break|breakdown)$/.test(String((window.getAutoComposerPhaseAtBar?.(bar) || {}).key || ''))) {
        h.hueco = true;
        marcar('hueco-goa', D);
      }
      if (bar === D - 1 && !h.anuncio) {
        h.anuncio = true;
        if (typeof window.dispararReverseCrash === 'function' && window.dispararReverseCrash(Math.min(2.2, segundosPorCompas() * 0.9))) marcar('reverse-crash', D);
        if (silencioDeUnTiempo(bar, segundosPorCompas())) marcar('silencio', D);
      }
      if (bar === D && !h.pump) { h.pump = true; pumpMasHondo(true); marcar('pump', D); }
      if (bar === D + 4 && h.pump && !h.pumpFuera) { h.pumpFuera = true; pumpMasHondo(false); }
    }
    return memoria;
  }

  function estado() { return { ...memoria, pumpPrevio }; }
  window.PiezaDelDrop = { tick, estado, factorDelHueco };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[PiezaDelDrop] cargado');
})();
