/**
 * PLAN DE SESIÓN — la noche tiene forma (frente 6 del plan 2026-09-08).
 * ============================================================================
 * Por encima del plan de canción: una sesión de N minutos con tres tramos —warmup, prime
 * time y closing— cada uno con su preset de energía (ya existían: applyAutoDjSetPhasePreset)
 * y su POOL de géneros. La rotación de géneros sigue usando la vecindad, pero dentro del
 * pool del tramo; al cambiar de tramo se aplica el preset (energía, comportamiento, forma
 * de sesión) y el género pasa al pool nuevo con transición suave. La sesión termina en el
 * closing: no empieza con un drop ni acaba en un pico.
 *
 * Reparto por defecto: warmup 25 % · prime 50 % · closing 25 % del tiempo. Pools por defecto
 * más anchos que los de los presets (esos eran de cuatro géneros): se pueden pasar propios.
 *
 * Uso: PlanDeSesion.iniciar({ minutos: 120 }) · PlanDeSesion.parar() · PlanDeSesion.estado()
 *      URL: ?sesion=120  · pestaña AUTOR del panel: botones 60 / 120 / 180 min.
 * El reloj es de pared (la sesión son minutos de fiesta, no compases). El tick va cada 5 s.
 *
 * Namespace único: window.PlanDeSesion. Knob: window.PLAN_DE_SESION = false.
 */
(function () {
  'use strict';

  const TRAMOS_POR_DEFECTO = [
    { clave: 'warmup', hasta: 0.25, pool: ['ambient', 'chillout', 'lofi', 'deephouse', 'house', 'synthwave', 'bossanova', 'soul'] },
    { clave: 'prime', hasta: 0.75, pool: ['house', 'techhouse', 'techno', 'trance', 'edm', 'drumandbass', 'psytrance', 'goa', 'hardtechno', 'breakbeat'] },
    { clave: 'closing', hasta: 1.0, pool: ['house', 'synthwave', 'reggae', 'soul', 'chillout', 'ambient', 'newage'] },
  ];

  let sesion = null;      // { inicioMs, minutos, tramos, tramoActual, aplicados: Set }
  let temporizador = null;

  function ahoraMs() { return Date.now(); }

  function tramoPara(fraccion) {
    if (!sesion) return null;
    return sesion.tramos.find((t) => fraccion < t.hasta) || sesion.tramos[sesion.tramos.length - 1];
  }

  function fraccionTranscurrida(ms) {
    if (!sesion) return 0;
    const total = Math.max(1, sesion.minutos * 60000);
    return Math.max(0, Math.min(1, ((ms === undefined ? ahoraMs() : ms) - sesion.inicioMs) / total));
  }

  function aplicarTramo(tramo) {
    if (!tramo || !sesion) return;
    sesion.tramoActual = tramo.clave;
    try {
      if (typeof window.applyAutoDjSetPhasePreset === 'function') window.applyAutoDjSetPhasePreset(tramo.clave);
    } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeSesion.aplicarTramo'); }
    // Los presets de fase fijan su forma de sesión a mano; la forma por género (alternancia,
    // dos drops en prime) debe seguir mandando: se libera la elección manual.
    if (window.state) window.state.__songFormElegidaPorUsuario = false;
  }

  // ATERRIZAJE (2026-09-09, "la escucha como partitura"): hasta aquí, al agotarse el reloj la
  // sesión solo se marcaba como terminada y paraba su temporizador — la música seguía exactamente
  // igual. Eso es tener una cuenta atrás, no una obra: si le dices que tienes 23 minutos, tiene
  // que ATERRIZAR a los 23, no que se le acabe el reloj por detrás mientras sigue de pico.
  //
  // Dos gestos, ambos musicales (el máster NO se toca: su ganancia está clavada a la referencia
  // de mezcla a propósito, y bajarla sería un fundido de cabina, no un final):
  //   · en el último tramo la energía BAJA por rampa hacia la calma, así que se nota que
  //     esto se está acabando antes de que se acabe;
  //   · al llegar al final se para el transporte, que es un final de verdad y no un corte.
  // Knob: ATERRIZAJE_FRACCION (cuánto dura el descenso, def 0,08).
  function fraccionDeAterrizaje() {
    const v = Number(window.ATERRIZAJE_FRACCION);
    return Number.isFinite(v) ? Math.max(0.02, Math.min(0.3, v)) : 0.08;
  }

  function aterrizar(f) {
    if (!sesion) return;
    const desde = 1 - fraccionDeAterrizaje();
    if (f < desde) return;
    // 1 en el arranque del descenso, 0 al final: la energía cae de su nivel de cierre a la calma.
    const queda = Math.max(0, Math.min(1, (1 - f) / fraccionDeAterrizaje()));
    const energia = 0.30 + queda * 0.30;
    if (Math.abs(energia - (sesion.energiaAterrizaje || 9)) < 0.04) return;   // sin repicar cada tick
    sesion.energiaAterrizaje = energia;
    try {
      if (typeof window.setAutoComposerEnergyPreset === 'function') {
        window.setAutoComposerEnergyPreset(energia, 'calm');
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeSesion.aterrizar'); }
  }

  function cerrar() {
    try {
      // Parar es de verdad el final. Si ya no sonaba, no se toca nada.
      // EL CAMPO ES `playing`, NO `isPlaying` (2026-09-09, check:statehuerfano): nadie escribe
      // `state.isPlaying` en todo el repo, así que `sonando` era siempre undefined y el cierre
      // de sesión NUNCA paraba nada. El transporte vivo es `state.playing`.
      const sonando = window.state && window.state.playing === true;
      if (sonando && typeof window.togglePlay === 'function') window.togglePlay();
    } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeSesion.cerrar'); }
  }

  // LA ÚLTIMA CANCIÓN ACABA A LA HORA (2026-11-22). El aterrizaje de arriba baja la energía, pero el final era el reloj: al
  // cumplirse los minutos se paraba el transporte donde pillara —a mitad de frase, de estribillo o de solo—. Ravero sabe
  // lo que queda de sesión y decide el largo de cada canción (apply-macro-structure, cicloEfectivoDeLaCancion): al empezar
  // una canción, si después de ella ya no cabría otra entera, ESA es la última y su largo se ajusta para que su final
  // compuesto —el ritardando y el acorde de tónica, que ya existen— caiga en la hora. La forma se planifica para ese
  // largo como para cualquier otro: no se corta nada. El transporte se para en la frontera de esa canción (run-bar), no
  // en el reloj; el reloj solo corta si la canción se pasa de MARGEN_DE_GRACIA_S.
  //   · La canción que ya sonaba al iniciar la sesión no se toca: su largo ya estaba decidido.
  //   · Largo entre 24 y 160 compases, a frases de 4 (lo que admite el reloj de canción de run-bar).
  const COMPASES_MINIMOS_PARA_OTRA_CANCION = 32;
  const COMPASES_MINIMOS = 24;
  const COMPASES_MAXIMOS = 160;
  const MARGEN_DE_GRACIA_S = 45;
  const COMPASES_PARA_CORREGIR = 4;
  function claveDeLaCancionQueSuena() {
    const st = window.state || {};
    return `${st.autoComposerGenre || ''}|${Number(st.autoComposerSongCounter) || 0}`;
  }
  function segundosQueQuedan(ms) {
    return sesion ? (sesion.inicioMs + sesion.minutos * 60000 - (ms === undefined ? ahoraMs() : ms)) / 1000 : null;
  }
  /** El largo, en compases, que la sesión pide a la canción que empieza; null = el suyo. Lo pregunta cicloEfectivoDeLaCancion. */
  function largoDeLaCancion(compasesNaturales, bpm) {
    if (!sesion || sesion.terminada || window.PLAN_DE_SESION === false) return null;
    const clave = claveDeLaCancionQueSuena();
    if (clave === sesion.cancionAlIniciar) return null;
    // El tempo de la canción: si hay una rampa en marcha, su destino (dura como mucho 4 s y la canción suena al de llegada).
    const st = window.state || {};
    const tempo = Math.max(40, Number(st.autoComposerTempoRampActive ? st.autoComposerTempoRampToBpm : bpm) || 120);
    const compasEnLaCancion = Math.max(0, Math.round(Number(st.autoComposerBarEnCancion) || 0));
    // LA DECISIÓN SE CORRIGE EN LOS PRIMEROS COMPASES (medido en el arnés: la primera canción de house se decidía con el
    // tempo de arranque, 70, y sonaba a 124 — acababa 161 s antes de la hora). Mientras la canción no pasa de su cuarto
    // compás, si el tempo real se aparta más de un 3 % del que había al decidir, se decide otra vez; después ya no se toca.
    const previa = sesion.decision && sesion.decision.clave === clave ? sesion.decision : null;
    if (previa && !(compasEnLaCancion <= COMPASES_PARA_CORREGIR && Math.abs(tempo - previa.bpm) / previa.bpm > 0.03)) return previa.compases;
    const segundosPorCompas = 240 / tempo;
    const quedan = segundosQueQuedan();
    const naturales = Math.max(COMPASES_MINIMOS, Number(previa ? previa.naturales : compasesNaturales) || 64);
    // Lo que queda de sesión, en compases de ESTA canción contando los que ya ha sonado.
    const compasesHastaLaHora = quedan / segundosPorCompas + compasEnLaCancion;
    const esLaUltima = compasesHastaLaHora < naturales + COMPASES_MINIMOS_PARA_OTRA_CANCION;
    const compases = esLaUltima ? Math.max(COMPASES_MINIMOS, Math.min(COMPASES_MAXIMOS, Math.round(compasesHastaLaHora / 4) * 4)) : null;
    sesion.decision = { clave, compases, ultima: esLaUltima, quedabanS: Math.round(quedan), bpm: tempo, naturales, corregida: Boolean(previa) };
    return compases;
  }
  /** Para run-bar, en la frontera de canción: si la que acaba era la última de la sesión, se para aquí. */
  function cerrarEnLaFrontera() {
    if (!sesion || sesion.terminada || !sesion.decision || !sesion.decision.ultima) return false;
    if (sesion.decision.clave !== claveDeLaCancionQueSuena()) return false;   // la frontera de otra canción
    sesion.terminada = true;
    sesion.acaboASegundosDeLaHora = Math.round(-segundosQueQuedan());
    cerrar();
    if (temporizador) { clearInterval(temporizador); temporizador = null; }
    return true;
  }

  /** Avanza el reloj de sesión; `ms` forzado solo para pruebas. */
  function tick(ms) {
    if (!sesion || window.PLAN_DE_SESION === false) return null;
    const f = fraccionTranscurrida(ms);
    const tramo = tramoPara(f);
    if (tramo && tramo.clave !== sesion.tramoActual) aplicarTramo(tramo);
    aterrizar(f);
    // Con la última canción ya planificada para acabar a la hora, el final lo pone ella (cerrarEnLaFrontera).
    const laUltimaEstaLlegando = sesion.decision && sesion.decision.ultima && -segundosQueQuedan(ms) < MARGEN_DE_GRACIA_S;
    if (f >= 1 && !sesion.terminada && !laUltimaEstaLlegando) {
      sesion.terminada = true;
      cerrar();
      if (temporizador) { clearInterval(temporizador); temporizador = null; }
    }
    return estado(ms);
  }

  function iniciar(opciones) {
    const o = opciones || {};
    const minutos = Math.max(5, Math.min(600, Number(o.minutos) || 120));
    const tramos = (Array.isArray(o.tramos) && o.tramos.length ? o.tramos : TRAMOS_POR_DEFECTO)
      .map((t) => ({ clave: String(t.clave), hasta: Math.max(0.01, Math.min(1, Number(t.hasta) || 1)), pool: Array.isArray(t.pool) ? t.pool.map((g) => String(g).toLowerCase()) : [] }))
      .sort((a, b) => a.hasta - b.hasta);
    sesion = { inicioMs: Number.isFinite(Number(o.inicioMs)) ? Number(o.inicioMs) : ahoraMs(), minutos, tramos, tramoActual: null, terminada: false,
      cancionAlIniciar: window.state && window.state.playing === true ? claveDeLaCancionQueSuena() : null, decision: null };
    if (temporizador) clearInterval(temporizador);
    if (o.sinReloj !== true) temporizador = setInterval(() => tick(), 5000);
    tick(o.inicioMs);
    return estado(o.inicioMs);
  }

  function parar() {
    if (temporizador) { clearInterval(temporizador); temporizador = null; }
    sesion = null;
    return null;
  }

  /** Pool de géneros del tramo en curso (para pickNextAutoComposerGenre), o null si no hay sesión. */
  function poolActivo() {
    if (!sesion || window.PLAN_DE_SESION === false) return null;
    const tramo = sesion.tramos.find((t) => t.clave === sesion.tramoActual) || null;
    return tramo && tramo.pool.length ? tramo.pool.slice() : null;
  }

  function estado(ms) {
    if (!sesion) return null;
    const f = fraccionTranscurrida(ms);
    const transcurridoMin = f * sesion.minutos;
    const tramo = sesion.tramos.find((t) => t.clave === sesion.tramoActual) || null;
    const siguiente = tramo ? sesion.tramos[sesion.tramos.indexOf(tramo) + 1] || null : null;
    const desdeMin = tramo ? (sesion.tramos[sesion.tramos.indexOf(tramo) - 1]?.hasta || 0) * sesion.minutos : 0;
    return {
      minutos: sesion.minutos, transcurridoMin: +transcurridoMin.toFixed(1), tramo: sesion.tramoActual,
      tramoDesdeMin: +desdeMin.toFixed(1), tramoHastaMin: tramo ? +(tramo.hasta * sesion.minutos).toFixed(1) : null,
      siguiente: siguiente ? siguiente.clave : null, pool: poolActivo(), terminada: !!sesion.terminada,
      ultimaCancion: sesion.decision && sesion.decision.ultima ? { ...sesion.decision } : null,
      acaboASegundosDeLaHora: Number.isFinite(sesion.acaboASegundosDeLaHora) ? sesion.acaboASegundosDeLaHora : null,
    };
  }

  function resumen() {
    if (sesion && !sesion.terminada && fraccionTranscurrida() >= 1 - fraccionDeAterrizaje()) {
      return 'sesión: aterrizando (cierra en breve)';
    }
    const e = estado();
    if (!e) return null;
    return `SESIÓN · ${e.minutos} min · tramo ${e.tramo} (${Math.round(e.tramoDesdeMin)}–${Math.round(e.tramoHastaMin)}) · min ${Math.round(e.transcurridoMin)}`
      + (e.siguiente ? ` · siguiente ${e.siguiente}` : e.terminada ? ' · terminada' : '') + (e.pool ? ` · pool ${e.pool.join(',')}` : '');
  }

  function leerDeURL() {
    try {
      const m = Number(new URLSearchParams(window.location.search).get('sesion'));
      if (Number.isFinite(m) && m > 0) {
        let intentos = 0;
        const arrancar = () => {
          intentos += 1;
          if (typeof window.applyAutoDjSetPhasePreset === 'function' && window.state) { iniciar({ minutos: m }); return; }
          if (intentos < 80) setTimeout(arrancar, 250);
        };
        setTimeout(arrancar, 0);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeSesion.leerDeURL'); }
  }

  leerDeURL();
  window.PlanDeSesion = { iniciar, parar, tick, estado, resumen, poolActivo, largoDeLaCancion, cerrarEnLaFrontera, TRAMOS_POR_DEFECTO };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[PlanDeSesion] cargado');
})();
