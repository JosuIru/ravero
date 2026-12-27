/**
 * SUITE — obra larga: tres movimientos con un solo tema (frente 5 del plan 2026-09-08).
 * ============================================================================
 * Para las familias de forma (clásica, orquestal, cinemática, ambient, newage, medieval…) el
 * motor puede contar UNA historia en diez minutos: tres canciones seguidas del mismo género que
 * comparten el tema, cambian de tonalidad como evento y de tempo por movimiento.
 *
 *   movimiento 1 · lento    · tónica I  · tempo base
 *   movimiento 2 · rápido   · tónica V  (III si el modo es menor) · tempo ×1,18
 *   movimiento 3 · lento    · tónica I  · tempo ×0,88
 *
 * Qué existía: el motor de tema guarda el tema de la canción anterior (`__songThemeHistory`) y
 * lo cita en la intro; el plan tonal modula dentro de la canción; el reroll elige tónica por
 * pool. Lo nuevo es la HERENCIA obligatoria (el tema del movimiento 1 ES el tema de los tres:
 * `heredarSongTheme`), la tónica por plan de suite (no por pool) y el tempo por movimiento.
 *
 * Enganches en el reroll (tres, todos opcionales): `Suite.avanzar` tras resetSongTheme (cuenta el
 * movimiento y coge el tema del anterior), `Suite.raizPara` en la elección de tónica, y
 * `Suite.alRerollar` al final (hereda el tema, rampa el tempo). Durante la suite el género queda
 * fijado con el cierre manual; al terminar el tercero se suelta y la rotación sigue.
 *
 * Uso: Suite.iniciar({ movimientos: 3 }) · Suite.parar() · Suite.estado() · URL: ?suite=3
 * Namespace único: window.Suite. Knob: window.SUITE = false la apaga sin quitar los botones.
 */
(function () {
  'use strict';

  const MOVIMIENTOS_POR_DEFECTO = [
    { caracter: 'lento', gradoTonica: 0, tempoMul: 1.0 },
    { caracter: 'rapido', gradoTonica: 5, tempoMul: 1.18 },   // V (III en menor)
    { caracter: 'lento', gradoTonica: 0, tempoMul: 0.88 },
  ];
  const FAMILIAS_DE_FORMA = /^(classical|orchestral|cinematic|ambient|newage|medieval|chillout|palimpsesto|ingravidez)$/;

  let suite = null;   // { genero, movimientos, actual, raizBase, bpmBase, temaBase, lockPrevio, lockedPrevio }

  function esModoMenor(st) {
    const escala = String(st?.autoComposerSongScale || st?.autoComposerScale || '').toLowerCase();
    return /(minor|aeolian|dorian|phrygian|hungarian|arabic|locrian)/.test(escala);
  }

  function activa() { return !!suite && window.SUITE !== false; }

  function movimientoActual() {
    if (!suite || suite.actual < 1) return null;
    return suite.movimientos[Math.min(suite.actual, suite.movimientos.length) - 1] || null;
  }

  /** Tónica del movimiento en curso, plegada a ±6 st de la base (el registro no salta de octava). */
  function raizPara(st) {
    if (!activa()) return null;
    const mov = movimientoActual();
    if (!mov || !Number.isFinite(suite.raizBase)) return null;
    let intervalo = 0;
    if (mov.gradoTonica === 5) intervalo = esModoMenor(st) ? 3 : 7;
    else if (mov.gradoTonica === 3) intervalo = esModoMenor(st) ? 3 : 4;
    let raiz = suite.raizBase + intervalo;
    if (raiz > suite.raizBase + 6) raiz -= 12;
    return raiz;
  }

  /** Se llama en el reroll tras resetSongTheme: cuenta el movimiento y recoge el tema del anterior. */
  function avanzar(st, genero) {
    if (!activa()) return null;
    if (String(genero || '').toLowerCase() !== suite.genero) { parar(); return null; }
    if (suite.actual >= 1 && !suite.temaBase) {
      const hist = window.__songThemeHistory;
      const ultimo = (Array.isArray(hist) && hist.length) ? hist[hist.length - 1] : null;
      if (ultimo && ultimo.tema && Array.isArray(ultimo.tema.deltas) && ultimo.tema.deltas.length >= 2) suite.temaBase = { ...ultimo.tema };
    }
    suite.actual += 1;
    if (suite.actual > suite.movimientos.length) { parar(); return null; }
    return movimientoActual();
  }

  /** Al final del reroll: el tema heredado y el tempo del movimiento. */
  function alRerollar(st) {
    if (!activa()) return null;
    const mov = movimientoActual();
    if (!mov) return null;
    // La base tonal es la tónica con la que ARRANCA el movimiento 1 (el reroll pudo cambiarla):
    // el V y el regreso al I se miden desde ahí, no desde la canción suelta anterior.
    if (suite.actual === 1 && Number.isFinite(Number(st?.autoComposerPhraseRoot))) suite.raizBase = Number(st.autoComposerPhraseRoot);
    let heredado = false;
    if (suite.actual > 1 && suite.temaBase && typeof window.heredarSongTheme === 'function') {
      try { heredado = window.heredarSongTheme(suite.temaBase, { movimiento: suite.actual }); } catch (e) { window.RedDeFallos?.avisar(e, 'Suite.heredarTema'); }
    }
    const objetivo = Math.max(60, Math.min(200, Math.round(suite.bpmBase * mov.tempoMul)));
    try {
      if (typeof window.beginAutoComposerTempoRamp === 'function' && st && st.playing) window.beginAutoComposerTempoRamp(objetivo, 8);
      else if (st) st.bpm = objetivo;
    } catch (e) { window.RedDeFallos?.avisar(e, 'Suite.tempo'); }
    try { window.PanelRegistro?.marcar?.(`suite · movimiento ${suite.actual} de ${suite.movimientos.length} (${mov.caracter}, ${objetivo} bpm${heredado ? ', tema heredado' : ''})`); } catch (e) { window.RedDeFallos?.avisar(e, 'Suite.marcar'); }
    return { movimiento: suite.actual, caracter: mov.caracter, bpm: objetivo, heredado, raiz: raizPara(st) };
  }

  function iniciar(opciones) {
    const o = opciones || {};
    const st = window.state;
    if (!st) return null;
    const genero = String(o.genero || st.autoComposerGenre || '').toLowerCase();
    if (!genero) return null;
    const n = Math.max(2, Math.min(5, Math.round(Number(o.movimientos) || 3)));
    const movimientos = [];
    for (let i = 0; i < n; i += 1) movimientos.push(MOVIMIENTOS_POR_DEFECTO[i === 0 ? 0 : (i === n - 1 ? 2 : (i % 2 === 1 ? 1 : 0))]);
    suite = {
      genero, movimientos, actual: 0,
      raizBase: Number(st.autoComposerPhraseRoot) || 48,
      bpmBase: Math.max(60, Math.min(200, Number(st.bpm) || 100)),
      temaBase: null,
      lockPrevio: st.autoComposerGenreManualLock, lockedPrevio: st.autoComposerLockedGenre,
      familiaDeForma: FAMILIAS_DE_FORMA.test(genero),
    };
    st.autoComposerGenreManualLock = true;
    st.autoComposerLockedGenre = genero;
    // El movimiento 1 empieza YA: canción nueva del mismo género (el reroll llama a avanzar).
    if (o.sinReroll !== true && typeof window.rerollAutoComposerSongVariation === 'function') {
      try { window.rerollAutoComposerSongVariation(genero); } catch (e) { window.RedDeFallos?.avisar(e, 'Suite.reroll'); }
    }
    return estado();
  }

  function parar() {
    if (!suite) return null;
    const st = window.state;
    if (st) {
      st.autoComposerGenreManualLock = suite.lockPrevio;
      st.autoComposerLockedGenre = suite.lockedPrevio;
      // El tempo del último movimiento no debe heredarlo la canción suelta que viene detrás.
      try {
        if (typeof window.beginAutoComposerTempoRamp === 'function' && st.playing) window.beginAutoComposerTempoRamp(suite.bpmBase, 8);
        else st.bpm = suite.bpmBase;
      } catch (e) { window.RedDeFallos?.avisar(e, 'Suite.parar.tempo'); }
    }
    suite = null;
    return null;
  }

  function estado() {
    if (!suite) return null;
    const mov = movimientoActual();
    return {
      genero: suite.genero, movimiento: suite.actual, de: suite.movimientos.length,
      caracter: mov ? mov.caracter : null, raizBase: suite.raizBase, bpmBase: suite.bpmBase,
      temaHeredado: !!suite.temaBase, familiaDeForma: suite.familiaDeForma,
    };
  }

  function resumen() {
    const e = estado();
    if (!e) return null;
    return `SUITE · ${e.genero} · movimiento ${e.movimiento} de ${e.de}${e.caracter ? ' (' + e.caracter + ')' : ''}`
      + (e.temaHeredado ? ' · tema heredado' : ' · tema por capturar') + (e.familiaDeForma ? '' : ' · fuera de las familias de forma');
  }

  function leerDeURL() {
    try {
      const n = Number(new URLSearchParams(window.location.search).get('suite'));
      if (!(Number.isFinite(n) && n > 0)) return;
      let intentos = 0;
      const arrancar = () => {
        intentos += 1;
        const st = window.state;
        if (st && st.autoComposerGenre && typeof window.rerollAutoComposerSongVariation === 'function') { iniciar({ movimientos: n, sinReroll: true }); return; }
        if (intentos < 80) setTimeout(arrancar, 250);
      };
      setTimeout(arrancar, 500);
    } catch (e) { window.RedDeFallos?.avisar(e, 'Suite.leerDeURL'); }
  }

  leerDeURL();
  window.Suite = { iniciar, parar, estado, resumen, avanzar, raizPara, alRerollar, FAMILIAS_DE_FORMA };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[Suite] cargado');
})();
