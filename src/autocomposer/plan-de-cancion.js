/**
 * PLAN DE CANCIÓN — el autor que faltaba (2026-09-08, "vía libre").
 * ============================================================================
 * Diagnóstico de la noche del 09-07: el motor tiene todas las piezas (formas, planes de
 * capas, motor de tema, gestos, transgresión, modulación) y NINGUNA decide por canción
 * qué quiere decir esa canción. Cada capa sortea lo suyo en local; la suma es correcta y
 * no dice nada. Esto es un director mínimo: al nacer la canción lee la forma real (las
 * fases con sus compases exactos, que ya vienen del perfil macro) y fija POR ADELANTADO
 * dos o tres eventos de sorpresa en compases concretos, más una intención legible.
 *
 * Qué NO es: no compone. Programa. Los actuadores ya existen (los gestos hipnóticos,
 * hasta hoy solo para la familia techno y por sorteo dentro de la fase): aquí pasan a
 * ser eventos planificados en cualquier género con batería. Lo que el plan publica lo
 * imprime el panel, para juzgar intención contra resultado de oído.
 *
 * Determinista por (género, nº de canción): la misma canción tiene siempre el mismo plan
 * y dos canciones seguidas no repiten la colocación. Se recalcula solo cuando cambia la
 * canción o el género (perezoso: el primer consumidor del compás lo pide).
 *
 * Eventos (tipos que los gestos ya saben ejecutar):
 *   redoble     — último compás del build antes del primer drop/pico (la entrada).
 *   bombo       — el bombo se va dos compases dentro del pico: la pista se queda con el
 *                 resto y vuelve más grande. Solo si el pico dura ≥ 12 compases.
 *   tartamudeo  — un compás que tartamudea más adelante en el pico (≥ 16 compases).
 * Cada canción lleva el redoble (si hay build→pico) y UNO de los dos del pico, alternando
 * por hash; si la forma tiene dos picos, el segundo recibe el otro.
 *
 * Familias sin batería (ambient, newage, classical, orchestral, cinematic, medieval,
 * ingravidez, palimpsesto) no llevan gestos de bombo: su sorpresa vendrá por otra vía.
 *
 * Knob: window.PLAN_DE_CANCION = false (los gestos vuelven al sorteo antiguo).
 * Namespace único: window.PlanDeCancion = { actual, eventoEn, resumen, reiniciar, …, comoManual }.
 */
(function () {
  'use strict';

  // Géneros SIN BATERÍA para los gestos del plan (redoble, bombo fuera, tartamudeo). Casi gemela
  // de `GENEROS_SIN_BAJO_FIJO` en corte-de-graves.js (géneros donde el pad ES el grave y no se
  // le recorta), pero son dos preguntas distintas: lofi TIENE pad grave que sí se recorta y NO tiene
  // gestos de batería (su beat es sampleado y frágil). Divergen a propósito.
  const SIN_BATERIA = /^(ambient|newage|classical|orchestral|cinematic|medieval|ingravidez|sueno|orbita|palimpsesto|chillout|lofi)$/;

  let plan = null;

  // ── MODO AUTOR (frente 2 del plan 2026-09-08) ──────────────────────────────────────────
  // El mismo plan, escrito por el usuario: se funde CAMPO A CAMPO sobre el automático (el
  // manual gana solo donde está). Campos, todos opcionales:
  //   forma: 'festival-edm' | 'deep-house-journey' | … (ids válidos) — cambia la silueta
  //   climax: 0..1 (fracción de la canción) o compás relativo (≥ 2) — dónde vuelve grande el tema
  //   eventos: [{ en: 0..1 | compás relativo, tipo: 'redoble'|'bombo'|'tartamudeo' }]  — sustituye
  //            los gestos automáticos (modulación y voz invitada se controlan aparte)
  //   subida: false | { semitonos: 1|2, en: 0..1 | compás }  — modulación sin vuelta
  //   invitado: false | { track: 'lead'|'instrument'|…, banco: 'sax'|…, en: 0..1 | compás, hasta?: … }
  //   densidad: { intro, groove, build, break, peak, outro: 0..1 }  — energía por fase (curva)
  //   emocion: texto libre (solo se publica), nota: texto libre
  // Se fija con PlanDeCancion.fijarManual(obj) (o fijarManualDesdeTexto(json)), desde la pestaña
  // AUTOR del panel, o por URL ?plan=<json codificado>. Se aplica a la canción en curso si aún no
  // ha pasado el punto afectado, y a las siguientes hasta quitarlo (fijarManual(null)).
  function leerManual() {
    const m = (window.state || {}).autoComposerPlanManual;
    return (m && typeof m === 'object') ? m : null;
  }
  function barDe(valor, inicio, total) {
    const v = Number(valor);
    if (!Number.isFinite(v)) return null;
    return v >= 0 && v < 2 ? inicio + Math.round(v * total) : inicio + Math.round(v);
  }
  function fijarManual(obj) {
    const st = window.state || {};
    st.autoComposerPlanManual = (obj && typeof obj === 'object') ? obj : null;
    if (obj && typeof obj.forma === 'string' && typeof window.setAutoComposerSongForm === 'function') {
      try { window.setAutoComposerSongForm(obj.forma, { emitStatus: false, emitToast: false }); } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.fijarManual.forma'); }
    }
    if (!obj) st.__songFormElegidaPorUsuario = false;
    plan = null;   // se reconstruye en el siguiente compás con lo manual encima
    return st.autoComposerPlanManual;
  }
  /** El plan de la canción que suena, escrito en los campos que acepta el modo autor (fracciones
   *  0-1 de la canción). Es lo que el panel pone en el cuadro para editar: se parte de lo que se oye,
   *  no de un ejemplo fijo. Devuelve null sin canción. */
  function comoManual() {
    const p = actual();
    if (!p || !Array.isArray(p.segmentos) || !p.segmentos.length) return null;
    const total = Math.max(1, Number(p.total) || 1);
    const frac = (bar) => Math.max(0, Math.min(0.99, +((bar - p.inicio) / total).toFixed(2)));
    const manual = leerManual() || {};
    const densidad = {};
    for (const seg of p.segmentos) if (Number.isFinite(seg.energia)) densidad[seg.key] = +seg.energia.toFixed(2);
    const modulacion = (p.eventos || []).find((e) => e.tipo === 'modulacion') || null;
    return {
      forma: p.forma && p.forma !== 'auto' ? p.forma : (manual.forma || 'auto'),
      climax: p.climaxEnBar !== null && p.climaxEnBar !== undefined ? frac(p.climaxEnBar) : undefined,
      eventos: (p.eventos || []).filter((e) => /^(redoble|bombo|tartamudeo|silencio)$/.test(e.tipo)).map((e) => ({ en: frac(e.bar), tipo: e.tipo })),
      subida: modulacion ? { semitonos: (p.subidaManual && p.subidaManual.semitonos) || 2, en: frac(modulacion.bar) } : false,
      invitado: p.vozInvitada ? { track: p.vozInvitada.track, banco: p.vozInvitada.banco, en: frac(p.vozInvitada.desde), hasta: frac(p.vozInvitada.hasta + 1) } : false,
      densidad,
      emocion: manual.emocion || p.intencion || '',
      tema: manual.tema,
    };
  }

  function fijarManualDesdeTexto(texto) {
    try { return fijarManual(texto && String(texto).trim() ? JSON.parse(String(texto)) : null); } catch (e) {
      window.RedDeFallos?.avisar(e, 'PlanDeCancion.fijarManualDesdeTexto');
      return null;
    }
  }
  function leerManualDeURL() {
    try {
      const p = new URLSearchParams(window.location.search).get('plan');
      if (!p) return;
      const json = /^[\s\[{]/.test(p) ? p : decodeURIComponent(escape(atob(p)));
      const obj = JSON.parse(json);
      if (obj && typeof obj === 'object') { (window.state || {}).autoComposerPlanManual = obj; }
    } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.leerManualDeURL'); }
  }
  /** Aplica el plan manual sobre el automático ya construido. */
  function fundirManual(p) {
    const m = leerManual();
    if (!m) return p;
    const { inicio, total } = p;
    if (m.climax !== undefined) { const b = barDe(m.climax, inicio, total); if (b !== null) p.climaxEnBar = b; }
    if (Array.isArray(m.eventos)) {
      const conservados = p.eventos.filter((e) => /^(modulacion|voz-invitada)$/.test(e.tipo));
      const manuales = [];
      for (const e of m.eventos) {
        const b = barDe(e && e.en, inicio, total);
        if (b === null || !e.tipo) continue;
        manuales.push({ bar: b, tipo: String(e.tipo), fase: 'manual', manual: true });
        if (e.tipo === 'bombo') manuales.push({ bar: b + 1, tipo: 'bombo', fase: 'manual', manual: true });
      }
      p.eventos = conservados.concat(manuales);
    }
    if (m.subida === false) { p.eventos = p.eventos.filter((e) => e.tipo !== 'modulacion'); p.subidaManual = false; }
    else if (m.subida && typeof m.subida === 'object') {
      const b = barDe(m.subida.en, inicio, total);
      if (b !== null) {
        p.subidaManual = { desdeBar: b, semitonos: Number(m.subida.semitonos) === 1 ? 1 : 2 };
        p.eventos = p.eventos.filter((e) => e.tipo !== 'modulacion').concat([{ bar: b, tipo: 'modulacion', fase: 'manual', manual: true }]);
      }
    }
    if (m.invitado === false) { p.vozInvitada = null; p.eventos = p.eventos.filter((e) => e.tipo !== 'voz-invitada'); }
    else if (m.invitado && typeof m.invitado === 'object' && m.invitado.track && m.invitado.banco) {
      const desde = barDe(m.invitado.en, inicio, total);
      const hasta = barDe(m.invitado.hasta, inicio, total);
      const d = desde !== null ? desde : (p.segundoPicoEnBar !== null ? p.segundoPicoEnBar : (p.climaxEnBar || inicio));
      const h = hasta !== null ? hasta : d + 15;
      p.vozInvitada = { track: String(m.invitado.track).toLowerCase(), banco: String(m.invitado.banco), desde: d, hasta: h };
      p.eventos = p.eventos.filter((e) => e.tipo !== 'voz-invitada').concat([{ bar: d, tipo: 'voz-invitada', fase: 'manual', banco: p.vozInvitada.banco, track: p.vozInvitada.track, manual: true }]);
      try {
        const reales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
        if (Object.prototype.hasOwnProperty.call(reales, p.vozInvitada.banco) && typeof window.preloadInstrumentBanks === 'function') {
          const c = window.preloadInstrumentBanks([p.vozInvitada.banco]); if (c && typeof c.catch === 'function') c.catch(() => {});
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.fundirManual.precarga'); }
    }
    if (m.densidad && typeof m.densidad === 'object') {
      for (const seg of p.segmentos) {
        const v = Number(m.densidad[seg.key]);
        if (Number.isFinite(v)) seg.energia = Math.max(0.1, Math.min(1, v));
      }
    }
    // TEMA ESCRITO (1b): si el autor trae tema y esta canción aún no lo tiene, se adopta ahora.
    if (m.tema && typeof window.escribirSongTheme === 'function') {
      // El tema del autor MANDA sobre el capturado (en house/synthwave el lead se escribe y se
      // captura en el compás 0, antes de que el plan exista): si el tema vivo no es el escrito, se escribe.
      const info = (typeof window.songThemeInfo === 'function') ? window.songThemeInfo() : null;
      if (!info || !info.tema || !info.tema.escrito) {
        try { p.temaEscrito = !!window.escribirSongTheme(m.tema, inicio); } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.temaEscrito'); }
      } else { p.temaEscrito = true; }
    }
    p.eventos.sort((a, b) => a.bar - b.bar);
    p.manual = true;
    p.emocionManual = m.emocion ? String(m.emocion) : null;
    return p;
  }

  // ── MANDO EN VIVO (frente 8 del plan 2026-09-08) ───────────────────────────────────────
  // Tres gestos del oyente que el director replanifica en la FRONTERA DE FRASE siguiente (el
  // próximo múltiplo de 4 compases, al menos 2 por delante), sin romper la forma:
  //   'drop'    — el pico empieza en esa frontera: se mueve el reloj de la canción (los DOS relojes,
  //               el macro y el de run-bar) para que la fase peak caiga ahí; lo que quedaba de
  //               groove/build se salta y el resto (break, final, outro) sigue en su orden.
  //   'tema'    — el tema vuelve entero en esa frontera (identidad), aunque el cupo esté gastado.
  //   'energia' — +0,2 de densidad en la curva desde ahora y +0,15 de energía del AutoDJ.
  //   'calma'   — lo contrario (30-09, «se puede subir la energía pero no bajarla»): −0,2 y −0,15.
  // Los empujes viven en la canción en curso; la siguiente arranca limpia.
  const empujes = { cancion: null, temaEnBar: null, densidadExtra: 0, desdeBar: null, eventosExtra: [] };
  function proximaFrase(bar, minimo) {
    const rejilla = 4;
    return Math.ceil((bar + (minimo || 2)) / rejilla) * rejilla;
  }
  function empujar(tipo, opciones) {
    const st = window.state || {};
    const STEPS = Number(window.STEPS) || 16;
    const ahora = barActual();
    const p = actual();
    if (!p) return null;
    if (empujes.cancion !== p.cancion) { empujes.cancion = p.cancion; empujes.temaEnBar = null; empujes.densidadExtra = 0; empujes.desdeBar = null; empujes.eventosExtra = []; }
    const objetivo = proximaFrase(ahora, 2);
    const t = String(tipo || '').toLowerCase();
    if (t === 'drop') {
      const pico = p.segmentos.find((s) => /^(peak|drop)$/.test(s.key));
      if (!pico) return { tipo: t, sinEfecto: 'esta forma no tiene pico' };
      const delta = pico.desde - objetivo;   // compases que la canción se adelanta
      if (delta <= 0) return { tipo: t, sinEfecto: 'el drop ya está aquí o ya pasó' };
      st.autoComposerDesplazamientoDeCancion = Math.max(0, Math.round(Number(st.autoComposerDesplazamientoDeCancion) || 0)) + delta;
      empujes.eventosExtra.push({ bar: objetivo - 1, tipo: 'redoble', fase: 'empuje', manual: true });
      plan = null;
      return { tipo: t, enBar: objetivo, adelantados: delta };
    }
    // 'salta' (10-23, el mapa de la canción del mando): como 'drop', pero a la sección que se tocó en
    // el mapa. Solo hacia delante: el desplazamiento de la canción no vuelve atrás.
    if (t === 'salta') {
      const indice = Math.round(Number(opciones && opciones.indice));
      const destino = Number.isFinite(indice) ? p.segmentos[indice] : null;
      if (!destino) return { tipo: t, sinEfecto: 'esa sección no está en la forma' };
      if (opciones.clave && destino.key !== opciones.clave) return { tipo: t, sinEfecto: 'la forma ha cambiado' };
      const delta = destino.desde - objetivo;
      if (delta <= 0) return { tipo: t, sinEfecto: 'esa sección ya está aquí o ya pasó' };
      st.autoComposerDesplazamientoDeCancion = Math.max(0, Math.round(Number(st.autoComposerDesplazamientoDeCancion) || 0)) + delta;
      empujes.eventosExtra.push({ bar: objetivo - 1, tipo: 'redoble', fase: 'empuje', manual: true });
      plan = null;
      return { tipo: t, enBar: objetivo, adelantados: delta, a: destino.key };
    }
    if (t === 'tema') {
      empujes.temaEnBar = objetivo; plan = null; actual();
      return { tipo: t, enBar: objetivo, inyectado: inyectarTemaPedidoEnClipVivo(objetivo) };
    }
    if (t === 'energia') {
      empujes.densidadExtra = Math.min(0.4, empujes.densidadExtra + 0.2);
      empujes.desdeBar = ahora;
      st.autoComposerEnergy = Math.max(0, Math.min(1, (Number(st.autoComposerEnergy) || 0.6) + 0.15));
      st.autoComposerIntensity = Math.max(0, Math.min(1, (Number(st.autoComposerIntensity) || 0.6) + 0.1));
      plan = null;
      return { tipo: t, desdeBar: ahora, densidadExtra: empujes.densidadExtra };
    }
    if (t === 'calma') {
      empujes.densidadExtra = Math.max(-0.4, empujes.densidadExtra - 0.2);
      empujes.desdeBar = ahora;
      st.autoComposerEnergy = Math.max(0, Math.min(1, (Number(st.autoComposerEnergy) || 0.6) - 0.15));
      st.autoComposerIntensity = Math.max(0, Math.min(1, (Number(st.autoComposerIntensity) || 0.6) - 0.1));
      plan = null;
      return { tipo: t, desdeBar: ahora, densidadExtra: empujes.densidadExtra };
    }
    return null;
  }
  // El refresco escribe los clips por adelantado: el de la frase pedida ya suele existir. Se le
  // inyecta el tema ahora, sin esperar al siguiente refresco (que llegaría tarde).
  function inyectarTemaPedidoEnClipVivo(objetivo) {
    try {
      const clips = (window.arrangementState && Array.isArray(window.arrangementState.clips)) ? window.arrangementState.clips : [];
      const getMc = (typeof window.getMidiClip === 'function') ? window.getMidiClip : null;
      for (const clip of clips) {
        if (!clip || !/^(lead|guitar_lead|melody|instrument)$/.test(String(clip.trackId || '').toLowerCase())) continue;
        const ini = Math.round(Number(clip.startBar) || 0); const dur = Math.max(1, Math.round(Number(clip.durationBars) || 1));
        // El objetivo está en el compás de la canción y `ini` en el del arreglo, que vuelve a 0 con la ventana (2026-12-25).
        const alMusical = window.UtilesDeClipMidi && window.UtilesDeClipMidi.compasMusicalDelClip;
        const inicioMusical = typeof alMusical === 'function' ? alMusical(clip) : ini;
        if (objetivo < inicioMusical || objetivo >= inicioMusical + dur) continue;
        const mc = getMc ? getMc(clip.midiClipId) : null;
        if (!mc || typeof window.applySongThemeAudible !== 'function') continue;
        if (window.applySongThemeAudible(mc, { startBar: ini, durationBars: dur, trackId: clip.trackId })) { mc.modifiedAt = Date.now(); return true; }
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.empujar.tema'); }
    return false;
  }
  function aplicarEmpujes(p) {
    if (empujes.cancion !== p.cancion) return p;
    if (Number.isFinite(empujes.temaEnBar)) p.temaPedidoEnBar = empujes.temaEnBar;
    if (empujes.densidadExtra !== 0) {
      for (const seg of p.segmentos) {
        if (empujes.desdeBar !== null && seg.hasta < empujes.desdeBar) continue;
        if (Number.isFinite(seg.energia)) seg.energia = Math.max(0, Math.min(1, seg.energia + empujes.densidadExtra));
      }
    }
    if (empujes.eventosExtra.length) {
      const vistos = new Set(p.eventos.map((e) => e.bar + ':' + e.tipo));
      for (const e of empujes.eventosExtra) if (!vistos.has(e.bar + ':' + e.tipo)) { p.eventos.push(e); vistos.add(e.bar + ':' + e.tipo); }
      p.eventos.sort((a, b) => a.bar - b.bar);
    }
    return p;
  }

  // Invitado por género: pista que cambia y banco al que cambia (solo bancos que existen).
  const INVITADO_POR_GENERO = {
    // house y deephouse: el saxo toma el LEAD (2026-10-15). En su pico `instrument` no toca (el gobernador le niega
    // el turno; medido en el arnés: 0 notas en 80-95), así que el saxo invitado sonaba en una pista muda; el lead sí canta.
    house: { track: 'lead', banco: 'sax' }, deephouse: { track: 'lead', banco: 'sax' }, techhouse: { track: 'instrument', banco: 'trumpet' },
    // BUG DE UNA LÍNEA (cazado 2026-09-11): el comentario de synthwave iba en la MISMA línea que edm y
    // trance, y se los comía — los dos llevaban sin voz invitada desde el 09-08 sin que nadie lo notara.
    synthwave: { track: 'instrument', banco: 'guitar-electric' },   // 2026-09-08: el usuario no quería sax; el solo de guitarra con ampli es el invitado ochentero
    edm: { track: 'instrument', banco: 'piano-acoustic' }, trance: { track: 'instrument', banco: 'violin' },
    fusion: { track: 'instrument', banco: 'trumpet' }, drumandbass: { track: 'instrument', banco: 'sax' }, breakbeat: { track: 'instrument', banco: 'trumpet' },
    pop: { track: 'lead', banco: 'sax' }, rock: { track: 'guitar_lead', banco: 'piano-acoustic' }, hardrock: { track: 'guitar_lead', banco: 'piano-acoustic' },   // rock/hardrock: canta guitar_lead (arnés 10-15: `lead` sin notas en el pico) — el piano toma el solo
    soul: { track: 'lead', banco: 'trumpet' }, funk: { track: 'lead', banco: 'trumpet' }, funkrock: { track: 'lead', banco: 'sax' }, disco: { track: 'lead', banco: 'sax' },
    gospel: { track: 'lead', banco: 'trumpet' }, rnb: { track: 'lead', banco: 'sax' }, blues: { track: 'lead', banco: 'piano-acoustic' }, country: { track: 'lead', banco: 'piano-acoustic' },
    jazz: { track: 'lead', banco: 'trumpet' }, bossanova: { track: 'lead', banco: 'flute' }, latin: { track: 'lead', banco: 'trumpet' }, salsa: { track: 'lead', banco: 'flute' },
    reggae: { track: 'lead', banco: 'trumpet' }, ska: { track: 'lead', banco: 'trombone' }, hiphop: { track: 'melody', banco: 'sax' },   // canta `melody` (arnés 10-15: `lead` sin notas en el pico) afrobeats: { track: 'lead', banco: 'sax' },
  };
  // Las pistas de un invitado: la suya y, si la tiene, su pareja (I6: en banda la voz que canta es `lead` o
  // `guitar_lead` según el género y la cara — medido: rock, soul y jazz cantan en guitar_lead; pop, country y funk
  // en lead—; el invitado toma la que esté cantando).
  const pistasDelInvitado = (invitado) => (Array.isArray(invitado.tracks) && invitado.tracks.length ? invitado.tracks : [invitado.track]);

  /** Banco invitado vigente para (pista, compás) según el plan, o null. */
  function bancoInvitadoEn(trackId, barAbs) {
    // Los consumidores preguntan con compases de clip o de reproducción; el plan vive en el reloj musical.
    barAbs = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(barAbs) : barAbs;
    const p = actual();
    const bar = Math.round(Number(barAbs) || 0);
    const pista = String(trackId || '').toLowerCase();
    // El timbre de una vez (I4) usa el mismo camino que la voz invitada: el banco del compás para esa pista.
    for (const invitado of [p && p.vozInvitada, p && p.timbreUnico]) {
      if (invitado && pistasDelInvitado(invitado).includes(pista) && bar >= invitado.desde && bar <= invitado.hasta) return invitado.banco;
    }
    // Y el timbre del drop de hard techno, que vive en todos los picos (sus ventanas las guarda él).
    return window.ElementoDelDrop?.bancoEn?.(p && p.elementoDelDrop, pista, bar) || null;
  }

  // Los invitados del plan que suenan en este compás, como texto (para quien memoriza timbres: la firma tiene
  // que cambiar al entrar y al salir de su ventana, o el banco se congela toda la canción — ver timbreSinUnisono).
  function invitadosEn(barAbs) {
    barAbs = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(barAbs) : barAbs;
    const p = actual();
    if (!p) return '';
    const bar = Math.round(Number(barAbs) || 0);
    const delDrop = p.elementoDelDrop && window.ElementoDelDrop?.bancoEn?.(p.elementoDelDrop, p.elementoDelDrop.track, bar);
    return [p.vozInvitada, p.timbreUnico]
      .filter((invitado) => invitado && bar >= invitado.desde && bar <= invitado.hasta)
      .flatMap((invitado) => pistasDelInvitado(invitado).map((pista) => `${pista}:${invitado.banco}`))
      .concat(delDrop ? [`${p.elementoDelDrop.track}:${delDrop}`] : []).join(',');
  }

  function hashEntero(a, b) {
    return (((Math.abs(a) + 1) * 2654435761) ^ ((Math.abs(b) + 7) * 40503)) >>> 0;
  }

  /** Compás actual en el reloj MUSICAL (2026-09-08, "la barra se queda parada al principio"): los
   *  segmentos del plan viven en el transporte absoluto (`autoComposerSongStartStep` se escribe
   *  con él) y `playbackStepCounter` vuelve a 0 con el loop del arreglo: mezclarlos dejaba el
   *  cabezal de la cinta en 0 y habría hecho que un "dame el drop" desplazara la canción miles de
   *  compases. Todo lo que compara con el plan pasa por aquí. */
  // EL CLÍMAX ES EL PICO MAYOR, NO EL PRIMERO (2026-10-07, fase E2 del plan de compositores). El
  // clímax era el PRIMER segmento peak/drop: en una forma con varios estribillos o dos drops eso
  // llevaba la apoteosis del tema (song-theme) al primer estribillo, mientras song-shape subía la
  // dinámica en el último tramo. Medido con el lector dos-climax: rock con el plan en el compás 24 y
  // el empuje en el 64; house, 44 contra 76. Ahora: el pico de más energía y, si empatan, el ÚLTIMO
  // (la canción crece hasta él). 'final' cuenta como pico, igual que para el segundo pico.
  // (El knob CLIMAX_ES_EL_PICO_MAYOR se inlinó el 2026-10-17: medido y sin queja en diez días.)
  // EL CLÍMAX DE UN PICO LARGO ESTÁ AL FINAL (2026-10-17). Jazz modal: intro, tema de 16 y SESENTA Y CUATRO
  // compases de solo en un solo tramo «peak»; el clímax del plan era su primer compás, así que la apoteosis del
  // tema, el evento único y la víspera del virtuoso caían al empezar el solo, y song-shape (que descarta un clímax
  // al 25 % de la canción) subía la dinámica en el compás 72: dos clímax, uno en cada punta. Un solo largo se
  // construye y llega en su último coro. Un tramo de 40 compases o más (más de dos coros o estribillos seguidos)
  // pone su clímax en los 16 últimos; los cortos, en su entrada, como siempre. FUERA DEL CLUB: en los electrónicos
  // el pico es el drop y su momento es la ENTRADA (medido en el arnés: techno, hardtechno y techhouse con drops de
  // 32-36). Entran los solos de jazz (modal 64, swing y balada 48, bossa y blues-shuffle 40), el blues del delta,
  // la bossa samba-jazz y la bachata. Knob: window.CLIMAX_AL_FINAL_DEL_PICO_LARGO = false.
  function compasDelClimax(tramo, genero) {
    if (!tramo) return null;
    const largo = tramo.hasta - tramo.desde + 1;
    const esDeClub = typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genero);
    if (window.CLIMAX_AL_FINAL_DEL_PICO_LARGO === false || esDeClub || !(largo >= 40)) return tramo.desde;
    return tramo.hasta - 15;
  }
  function elegirClimax(segmentos) {
    const picos = segmentos.filter((s) => /^(peak|drop|final)$/.test(s.key));
    if (!picos.length) return null;
    const energiaDe = (s) => (Number.isFinite(s.energia) ? s.energia : 0);
    return picos.reduce((mejor, pico) => (energiaDe(pico) >= energiaDe(mejor) ? pico : mejor), picos[0]);
  }

  function barActual() {
    const st = window.state || {};
    const STEPS = Number(window.STEPS) || 16;
    const paso = Number.isFinite(Number(st.autoComposerTransportAbsoluteStep)) ? Number(st.autoComposerTransportAbsoluteStep) : (Number(st.playbackStepCounter) || 0);
    return Math.floor(Math.max(0, paso) / STEPS);
  }

  function relojDeCancion() {
    const state = window.state || {};
    const STEPS = Number(window.STEPS) || 16;
    const inicio = Math.floor(Math.max(0, Number(state.autoComposerSongStartStep) || 0) / STEPS);
    const desplazamiento = Math.max(0, Math.round(Number(state.autoComposerDesplazamientoDeCancion) || 0));
    const total = Math.max(16, Math.round(Number(state.autoComposerEffectiveCycleBars) || 64) - desplazamiento);
    return { inicio, total };
  }

  /** Segmentos de fase reales de la canción: [{ key, desde, hasta, energia }] con compases absolutos. */
  function segmentosDeFase(inicio, total) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return [];
    const perfil = (typeof window.getAutoComposerMacroPhaseProfile === 'function')
      ? window.getAutoComposerMacroPhaseProfile((window.state || {}).autoComposerSongForm) : null;
    const segmentos = [];
    for (let bar = inicio; bar < inicio + total; bar += 1) {
      const fase = window.getAutoComposerPhaseAtBar(bar);
      const key = fase && fase.key ? String(fase.key) : '?';
      const ultimo = segmentos[segmentos.length - 1];
      if (ultimo && ultimo.key === key) { ultimo.hasta = bar; continue; }
      // La energía de la forma en este tramo: es la curva de densidad que el plan publica.
      let energia = null;
      if (Array.isArray(perfil) && fase && Number.isFinite(fase.progreso)) {
        const tramo = perfil.find((s) => fase.progreso >= s.start && fase.progreso < s.end) || null;
        if (tramo && Number.isFinite(Number(tramo.energy))) energia = Number(tramo.energy);
      }
      segmentos.push({ key, desde: bar, hasta: bar, energia });
    }
    return segmentos;
  }

  /** CURVA DE DENSIDAD (2026-09-08, quinto consumidor): energía de la forma en este compás (0-1) o null. */
  function densidadEn(barAbs) {
    // Los consumidores preguntan con compases de clip o de reproducción; el plan vive en el reloj musical.
    barAbs = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(barAbs) : barAbs;
    const p = actual();
    if (!p || !Array.isArray(p.segmentos)) return null;
    const bar = Math.round(Number(barAbs) || 0);
    const seg = p.segmentos.find((s) => bar >= s.desde && bar <= s.hasta);
    return seg && Number.isFinite(seg.energia) ? seg.energia : null;
  }

  // LOS GESTOS DE BATERÍA DE LOS PICOS: el redoble de llegada, el bombo fuera o el tartamudeo dentro del pico, y la ruptura
  // salvaje de techno. Sacado de construir() (2026-11-18, sin cambiar una línea): apunta sus eventos en `eventos`.
  function apuntarGestosDeBateriaDeLosPicos(eventos, { genero, cancion, total, segmentos, ideaDelCuerpo, ideaPico, COMPASES_ENTRE_IDEAS }) {
    if (SIN_BATERIA.test(genero) || !segmentos.length) return;
    const semilla = hashEntero(cancion, genero.length * 131 + total);
    // EL REDOBLE YA NO AVISA DE TODAS LAS LLEGADAS (2026-11-11, el usuario: «que Ravero siempre suene fresco»).
    // Medido en 185 canciones de la caché: 326 redobles, uno en la entrada de CADA pico de CADA canción con batería
    // —lo único que sonaba siempre, y por eso lo primero que el oído se aprende—. Y contradecía a la baraja de
    // llegadas del club: con la carta «de golpe» el drop debe caer sin avisar, y el redoble avisaba.
    // Ahora cada canción tiene su manera, sorteada con su número (el enlace la reproduce igual):
    //   · en todas las llegadas (3 de cada 10), · solo en la del clímax (5 de 10), · en ninguna (2 de 10);
    // y la carta de llegada manda por encima: «de golpe» no lleva redoble; vacío, voz, parada y falso drop ocupan
    // el compás de la PRIMERA llegada con su propio gesto, y ahí el redoble sobra.
    const sorteoDelRedoble = hashEntero(cancion * 19 + 7, genero.length * 11) % 10;
    const maneraDelRedoble = sorteoDelRedoble < 3 ? 'todas' : (sorteoDelRedoble < 8 ? 'climax' : 'ninguna');
    const cartaDeLlegada = window.BarajaDeSorpresas?.gobierna?.(genero) ? (window.BarajaDeSorpresas.cartaDeClub?.() || null) : null;
    const llegadaSinAviso = Boolean(cartaDeLlegada && cartaDeLlegada.nombre === 'de-golpe');
    const primeraLlegadaOcupada = Boolean(cartaDeLlegada && /^(vacio|voz|parada|falso-drop)$/.test(cartaDeLlegada.nombre));
    const picoDelClimax = elegirClimax(segmentos);
    const picos = segmentos.filter((s) => /^(peak|drop|final)$/.test(s.key));
    // LA RUPTURA SALVAJE (2026-10-08, usuario: «algo que rompa… casi un poco de kaos», «salvaje», «y a hard
    // y a industrial también»). Dos compases en mitad del ÚLTIMO pico: el ESTALLIDO (la armonía salta al
    // tritono, bombo, caja y palmada a semicorcheas, el charles tartamudea) y el CORTE (armonía en bII y
    // silencio de tres tiempos; el groove vuelve de golpe en el cuarto). Sustituye al bombo fuera o al
    // tartamudeo de ese pico. PRESUPUESTO: 3 de cada 4 canciones; en todas sería la fórmula nueva.
    // Knobs: window.RUPTURA_SALVAJE = false · window.RUPTURA_FORZAR = true (en todas, para oírla).
    const picoDeRuptura = (() => {
      if (window.RUPTURA_SALVAJE === false || !/^(techno|hardtechno|industrial)$/.test(genero)) return null;
      const candidatos = picos.filter((pico) => pico.hasta - pico.desde + 1 >= 8);
      if (!candidatos.length) return null;
      if (window.RUPTURA_FORZAR !== true && (hashEntero(cancion * 13 + 5, genero.length * 7) % 100) >= 75) return null;
      return candidatos[candidatos.length - 1];
    })();
    picos.forEach((pico, indice) => {
      const largo = pico.hasta - pico.desde + 1;
      const anterior = segmentos[segmentos.indexOf(pico) - 1];
      // La entrada: redoble en el último compás del build que lleva al pico.
      // (también tras el BREAK: en las formas de club el breakdown es lo que lleva al drop)
      const tocaRedoble = maneraDelRedoble === 'todas' || (maneraDelRedoble === 'climax' && pico === picoDelClimax);
      if (anterior && /^(build|groove|break)$/.test(anterior.key) && tocaRedoble && !llegadaSinAviso
          && !(primeraLlegadaOcupada && indice === 0)) {
        eventos.push({ bar: anterior.hasta, tipo: 'redoble', fase: anterior.key });
      }
      // Dentro del pico: bombo fuera o tartamudeo, alternando por canción y por pico. El
      // tartamudeo es gesto de MÁQUINA: en las bandas y el resto de acústicos solo el bombo.
      const esElectronico = typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genero);
      const eligeBombo = !esElectronico || (((semilla >> (3 + indice * 5)) & 1) === 0);
      if (pico === picoDeRuptura) {
        // En mitad del pico: lejos de la entrada (la transgresión) y de los dos últimos compases (el
        // acorde-momento), para que los tres gestos no se pisen.
        const estallido = pico.desde + Math.max(2, Math.floor(largo / 2) - 1);
        eventos.push({ bar: estallido, tipo: 'ruptura', fase: pico.key });
        eventos.push({ bar: estallido + 1, tipo: 'ruptura-corte', fase: pico.key });
      } else if (ideaDelCuerpo && (ideaDelCuerpo !== 'golpe' || pico !== ideaPico)) {
        // La idea del cuerpo es otra, o vive en otro pico: este entra limpio (la ruptura de techno no es de la carta).
      } else if (eligeBombo && largo >= 12) {
        // Con carta, a una frase como mínimo de la entrada: si el pico es también el de la llegada, no la pisa.
        const desdeLaEntrada = ideaDelCuerpo ? Math.max(COMPASES_ENTRE_IDEAS, Math.min(8, Math.floor(largo / 2))) : Math.min(8, Math.max(4, Math.floor(largo / 2)));
        const desde = pico.desde + Math.min(desdeLaEntrada, largo - 2);
        eventos.push({ bar: desde, tipo: 'bombo', fase: pico.key });
        eventos.push({ bar: desde + 1, tipo: 'bombo', fase: pico.key });
      } else if (largo >= 12) {
        eventos.push({ bar: pico.desde + Math.min(12, largo - 3), tipo: 'tartamudeo', fase: pico.key });
      }
    });
  }

  // LA CARTA DE LA CANCIÓN (qué idea del cuerpo cabe en esta forma, dónde vive, el timbre de una vez) vive en
  // carta-de-la-cancion.js desde el 2026-10-15: este archivo programa; aquella decide la idea.
  function construir() {
    const state = window.state || {};
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const cancion = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
    const { inicio, total } = relojDeCancion();
    const segmentos = segmentosDeFase(inicio, total);
    const receta = state.autoComposerSongRecipe || {};
    const eventos = [];
    const carta = window.CartaDeLaCancion || null;
    const COMPASES_ENTRE_IDEAS = carta ? carta.COMPASES_ENTRE_IDEAS : 8;
    const ideaDelCuerpo = carta ? carta.ideaQueCabe({ genero, segmentos, receta, contador: state.autoComposerSongCounter,
      sinBateria: SIN_BATERIA.test(genero), tieneInvitado: Boolean(INVITADO_POR_GENERO[genero]) }) : null;
    const ideaPico = ideaDelCuerpo ? carta.picoDeLaIdea(ideaDelCuerpo, segmentos) : null;
    const timbreUnico = ideaDelCuerpo === 'timbre'
      ? carta.timbreUnico({ ideaPico, genero, segmentos, sorteo: hashEntero(cancion * 11 + 5, genero.length) }) : null;
    apuntarGestosDeBateriaDeLosPicos(eventos, { genero, cancion, total, segmentos, ideaDelCuerpo, ideaPico, COMPASES_ENTRE_IDEAS });
    // LA CARA «DESCONTROL» de hardtechno (descontrol.js, 2026-11-21): el caos de toda la canción sustituye a los gestos de pico.
    window.Descontrol?.apuntar?.(eventos, { genero, receta, cancion, segmentos });
    window.CancionPartida?.quitarGestos?.(eventos);   // tras el corte, los gestos de pico a negras no pintan nada
    // LAS IDEAS DE METAL (2026-11-12, mazo de metal en baraja-de-sorpresas.js). Las ejecuta la batería de banda
    // (band-composer.js, getDrumPatternForSection no: el compás que pregunta al plan, como chord-moment).
    //   · breakdown: cuatro compases de medio tiempo aplastante en mitad del último pico, lejos de su entrada.
    //   · doble-bombo: los cuatro últimos compases del ÚLTIMO verso antes de un pico, los dos pies a semicorcheas.
    if (ideaDelCuerpo === 'breakdown' && ideaPico) {
      const largo = ideaPico.hasta - ideaPico.desde + 1;
      const desde = ideaPico.desde + Math.min(COMPASES_ENTRE_IDEAS, Math.max(2, largo - 6));
      for (let compas = desde; compas < desde + 4 && compas <= ideaPico.hasta - 2; compas += 1) eventos.push({ bar: compas, tipo: 'breakdown', fase: ideaPico.key });
    }
    if (ideaDelCuerpo === 'doble-bombo') {
      const versosAntesDeUnPico = segmentos.filter((s, indice) => /^(groove|verse)$/.test(s.key) && s.hasta - s.desde + 1 >= 8
        && /^(peak|drop|final)$/.test(String((segmentos[indice + 1] || {}).key || '')));
      const verso = versosAntesDeUnPico[versosAntesDeUnPico.length - 1];
      if (verso) for (let compas = verso.hasta - 3; compas <= verso.hasta; compas += 1) eventos.push({ bar: compas, tipo: 'doble-bombo', fase: verso.key });
    }
    // EL RIFF QUE TROPIEZA (2026-10-13, tanda 2b de docs/PLAN-CLUB-VIVO-2026-10-13.md). Los gestos del plan viven
    // en el pico; el groove y el build de club pasaban 24-32 compases con el mismo lick sin un solo gesto. En
    // mitad de la sección más larga, cuatro compases (una frase) con el riff desplazado una corchea contra el
    // bombo —el loop que se descuadra y vuelve a caer en su sitio—. Lo ejecuta RiffQueTropieza. Una canción de
    // cada tres va recta: si tropezara siempre, sería la fórmula. Knob: window.RIFF_QUE_TROPIEZA = false.
    if (window.RIFF_QUE_TROPIEZA !== false && /^(house|deephouse|techhouse|trance|edm|hardcore|gabber)$/.test(genero)) {
      const largas = segmentos.filter((s) => /^(groove|build)$/.test(s.key) && s.hasta - s.desde + 1 >= 16);
      const laMasLarga = largas.sort((a, b) => (b.hasta - b.desde) - (a.hasta - a.desde))[0];
      const sorteoDelTropiezo = hashEntero(cancion * 17 + 11, genero.length * 3);
      const tropieza = ideaDelCuerpo ? ideaDelCuerpo === 'tropiezo' : (sorteoDelTropiezo % 3) !== 0;
      if (laMasLarga && tropieza) {
        // Tres maneras de descuadrar el loop, una por canción: una corchea tarde, un tiempo tarde (el riff
        // «al revés»: su uno cae en el dos) o callado la primera mitad de cada compás (se va y reentra).
        const variante = ['corchea', 'tiempo', 'mitad'][Math.floor(sorteoDelTropiezo / 3) % 3];
        for (let compas = laMasLarga.desde + 8; compas < laMasLarga.desde + 12; compas += 1) eventos.push({ bar: compas, tipo: 'tropiezo', fase: laMasLarga.key, variante });
      }
    }
    const climax = elegirClimax(segmentos);
    // SEGUNDO PICO (2026-09-08, tercer consumidor): en las formas con dos drops (deep-house-journey)
    // o con 'final' tras el break (plantilla base), el segundo pico es donde una MODULACIÓN sin
    // vuelta —la subida de tono de toda la vida— lo hace más grande que el primero. El plan solo
    // lo publica; tonal-plan.js decide si la canción viaja y la ejecuta en ese compás.
    const picosTodos = segmentos.filter((s) => /^(peak|drop|final)$/.test(s.key));
    const segundoPico = picosTodos.length >= 2 ? picosTodos[1] : null;
    // Con carta, el viaje solo si es la idea de la canción (tonal-plan.js lee `ideaDelCuerpo` para subir o no).
    if (segundoPico && (!ideaDelCuerpo || ideaDelCuerpo === 'viaje')) eventos.push({ bar: segundoPico.desde, tipo: 'modulacion', fase: segundoPico.key });
    // VOZ INVITADA (2026-09-08, cuarto consumidor): en el segundo pico una pista cambia de timbre
    // a un invitado del género y vuelve al suyo al salir — el saxo del house y del synthwave, la
    // trompeta del soul, el violín del trance. El plan la decide (7 de cada 10 canciones con
    // segundo pico) y precarga el banco al nacer la canción; getGenreTrackInstrument la sirve por
    // compás. Los étnicos ya tienen su invitado por canción (GUEST_SOLOIST_BY_GENRE): fuera.
    const vozInvitada = (() => {
      if (!segundoPico) return null;
      if (ideaDelCuerpo && ideaDelCuerpo !== 'voz') return null;
      const invitado = INVITADO_POR_GENERO[genero];
      if (!invitado) return null;
      const semillaVoz = hashEntero(cancion * 7 + 3, genero.length);
      if (!ideaDelCuerpo && (semillaVoz % 100) >= 70) return null;
      return { track: invitado.track, tracks: window.CartaDeLaCancion?.pistasQueCantan?.(genero, invitado.track) || [invitado.track],
        banco: invitado.banco, desde: segundoPico.desde, hasta: segundoPico.hasta };
    })();
    if (vozInvitada) {
      eventos.push({ bar: vozInvitada.desde, tipo: 'voz-invitada', fase: segundoPico.key, banco: vozInvitada.banco, track: vozInvitada.track });
      try {
        const reales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
        if (Object.prototype.hasOwnProperty.call(reales, vozInvitada.banco) && typeof window.preloadInstrumentBanks === 'function') {
          const carga = window.preloadInstrumentBanks([vozInvitada.banco]);
          if (carga && typeof carga.catch === 'function') carga.catch(() => {});
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.precargaInvitado'); }
    }
    plan = {
      segmentos,
      vozInvitada,
      segundoPicoEnBar: segundoPico ? segundoPico.desde : null,
      // La idea del cuerpo de la canción (null = el género no juega la carta y cada gesto decide como siempre),
      // y el pico donde vive (escalofrío y cruce lo leen para sonar ahí y solo ahí).
      ideaDelCuerpo,
      ideaPico: ideaPico ? { desde: ideaPico.desde, hasta: ideaPico.hasta } : null,
      ideaEnBar: ideaPico ? ideaPico.desde : null,
      timbreUnico,
      // EL ELEMENTO DEL DROP de hard techno (elemento-del-drop.js, 2026-11-22): lo que el pico trae y antes no estaba.
      elementoDelDrop: window.ElementoDelDrop?.elegir?.({ genero, receta, cancion, segmentos }) || null,
      genero, cancion, inicio, total,
      forma: String(state.autoComposerSongForm || 'auto'),
      // `autoComposerEmotion` (sin "Song") no lo escribe nadie: la cara que no declaraba intención
      // dejaba la partitura sin emoción. La de la canción la escribe EmotionEngine.rollSongEmotion.
      intencion: String(receta.intencion || state.autoComposerSongEmotion || ''),
      cara: String(receta.name || receta.subgenre || ''),
      fases: segmentos.map((s) => `${s.key} ${s.desde}-${s.hasta}${Number.isFinite(s.energia) ? ' e' + s.energia.toFixed(2) : ''}`),
      climaxEnBar: compasDelClimax(climax, genero),
      eventos,
    };
    plan = aplicarEmpujes(fundirManual(plan));
    // El tema de la partitura pasa a ser el de la canción (fase E1; ver adoptarTemaDeLaPartitura en
    // song-theme.js, que decide si entra). En modo autor manda el tema del autor (fundirManual).
    if (!plan.manual && typeof window.adoptarTemaDeLaPartitura === 'function') {
      try { plan.temaDePartitura = !!window.adoptarTemaDeLaPartitura(inicio); } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.temaDePartitura'); }
      // Si la partitura nació del motivo que tocó el oyente, se le dice (y pasa a ser el motivo de la sesión).
      // Donde la partitura no entra (géneros de tema rítmico), los golpes del oyente pueden ser el tema tal cual.
      try {
        plan.temaDelOyente = plan.temaDePartitura ? !!window.TemaDelOyente?.alAdoptarseLaPartitura?.() : !!window.TemaDelOyente?.entregarEnGeneroRitmico?.(inicio);
      } catch (e) { window.RedDeFallos?.avisar(e, 'PlanDeCancion.temaDelOyente'); }
    }
    return plan;
  }

  function estaRancio() {
    if (!plan) return true;
    const state = window.state || {};
    const cancion = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    if (plan.cancion !== cancion || plan.genero !== genero) return true;
    const { inicio, total } = relojDeCancion();
    return plan.inicio !== inicio || plan.total !== total;
  }

  // CONSTRUIR NO SE LLAMA A SÍ MISMO (2026-10-25, «Maximum call stack size exceeded» en cada grabación de fusión):
  // construir precarga el banco de la voz invitada, la precarga consulta el mapa de timbres, el mapa pregunta aquí por
  // los invitados y, con el plan aún rancio, se volvía a construir — sin fin. Mientras se construye, vale el plan viejo.
  let construyendo = false;
  function actual() {
    if (window.PLAN_DE_CANCION === false) return null;
    if (!construyendo && estaRancio()) {
      construyendo = true;
      try { construir(); } finally { construyendo = false; }
    }
    return plan;
  }

  /** Evento planificado para este compás absoluto, o null. */
  function eventoEn(barAbs) {
    // Los consumidores preguntan con compases de clip o de reproducción; el plan vive en el reloj musical.
    barAbs = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(barAbs) : barAbs;
    const p = actual();
    if (!p || !p.eventos.length) return null;
    const bar = Math.round(Number(barAbs) || 0);
    return p.eventos.find((e) => e.bar === bar) || null;
  }

  function resumen() {
    const p = actual();
    if (!p) return 'plan de canción apagado';
    const eventos = p.eventos.length
      ? p.eventos.map((e) => `${e.tipo}@${e.bar - p.inicio}${e.banco ? ' (' + e.track + '→' + e.banco + ')' : ''}`).join(' · ')
      : 'sin gestos (familia sin batería)';
    return `${p.manual ? 'AUTOR' + (p.temaEscrito ? ' (tema escrito)' : '') + ' · ' : ''}forma ${p.forma}${(window.state || {}).__songFormOrigen ? ' (' + (window.state || {}).__songFormOrigen + ')' : ''} · ${p.total} compases · clímax en el ${p.climaxEnBar === null ? '—' : p.climaxEnBar - p.inicio}`
      + ` · eventos: ${eventos}${p.emocionManual ? ' · emoción: ' + p.emocionManual : ''}`;
  }

  // EL INVITADO CANTA EN SU REGISTRO (2026-11-09, lector registro-del-banco: country, soul y funk). La voz invitada y
  // el timbre de una vez cambian el BANCO de la pista durante unos compases, pero la frase seguía escrita para el
  // instrumento de siempre: la flauta dulce (muestras desde Do5) recibía la frase de la guitarra (Fa#3-Si4) y, al
  // sonar, cada nota se plegaba de octava ella sola — 39 de 44 notas en country, la frase partida en 5 de 8 compases.
  // Aquí las notas que caen en los compases del invitado se mueven JUNTAS las octavas que las dejan dentro de lo que
  // su banco tiene muestreado (con los 2 st de gracia del sampler); a igualdad, las menos octavas. Es lo que hace el
  // flautista al que le pasan la parte de la guitarra: la lee una octava arriba, entera.
  const GRACIA_DEL_SAMPLER = 2;
  function encajarClipEnElInvitado(clip) {
    const midiDelClip = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiDelClip || !Array.isArray(midiDelClip.notes) || !midiDelClip.notes.length || !actual()) return false;
    const pasosPorCompas = window.STEPS || 16;
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const notasPorBanco = new Map();
    for (const nota of midiDelClip.notes) {
      const compasDeLaNota = compasInicial + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      const bancoInvitado = bancoInvitadoEn(clip.trackId, compasDeLaNota);
      if (!bancoInvitado) continue;
      if (!notasPorBanco.has(bancoInvitado)) notasPorBanco.set(bancoInvitado, []);
      notasPorBanco.get(bancoInvitado).push(nota);
    }
    let seMovio = false;
    for (const [bancoInvitado, notasDelInvitado] of notasPorBanco) {
      const perfil = (window.REAL_BANK_PLAYBACK_PROFILE || {})[bancoInvitado];
      if (!perfil || !Number.isFinite(Number(perfil.midiMin)) || !Number.isFinite(Number(perfil.midiMax))) continue;   // un sinte no tiene bordes
      const suelo = Number(perfil.midiMin) - GRACIA_DEL_SAMPLER;
      const techo = Number(perfil.midiMax) + GRACIA_DEL_SAMPLER;
      const fueraCon = (octavas) => notasDelInvitado.filter((nota) => {
        const altura = Math.round(Number(nota.pitch) || 0) + 12 * octavas;
        return altura < suelo || altura > techo;
      }).length;
      let octavasElegidas = 0;
      let fueraElegidas = fueraCon(0);
      for (const octavas of [1, -1, 2, -2, 3, -3]) {
        if (!fueraElegidas) break;
        const fuera = fueraCon(octavas);
        if (fuera < fueraElegidas) { octavasElegidas = octavas; fueraElegidas = fuera; }
      }
      if (!octavasElegidas) continue;
      for (const nota of notasDelInvitado) nota.pitch = Math.round(Number(nota.pitch) || 0) + 12 * octavasElegidas;
      seMovio = true;
    }
    if (seMovio) midiDelClip.modifiedAt = Date.now();
    return seMovio;
  }

  function reiniciar() { plan = null; }

  leerManualDeURL();
  window.PlanDeCancion = { actual, eventoEn, resumen, reiniciar, bancoInvitadoEn, invitadosEn, encajarClipEnElInvitado, densidadEn, fijarManual, fijarManualDesdeTexto, leerManual, empujar, comoManual, barActual };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[PlanDeCancion] cargado');
})();
