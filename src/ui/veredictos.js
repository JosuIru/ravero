/**
 * VEREDICTOS — el oído que aprende (frente 1 del plan 2026-09-08).
 * ============================================================================
 * Hasta hoy todo lo que sabíamos del gusto del oyente eran frases en el chat ("plano",
 * "ahora sí suena a country", "algo ha mejorado") separadas de los números del momento.
 * Aquí cada veredicto se guarda JUNTO a la foto de la canción que sonaba: build, género,
 * cara, nº de canción, forma y plan del director, fase, y el TEMAZO con sus ejes. Con diez
 * veredictos por familia, `scripts/eval/calibrar-vara.js` dice qué eje predice el "me gusta"
 * y cuál no — y la vara se repondera con eso, no con el último comentario.
 *
 * Tres estados: '+' (me gusta / mejor), '=' (igual / correcta), '-' (no me gusta / peor), y una
 * nota libre opcional. Se guardan en localStorage (clave `ravero.veredictos`, tope 600) y se
 * exportan como JSON (portapapeles o descarga). También desde consola:
 *   Veredictos.guardar('+', 'el drop entra bien') · Veredictos.listar() · Veredictos.exportar()
 *   Veredictos.resumen()  → correlación rápida veredicto↔eje sobre lo guardado en este navegador
 *
 * Namespace único: window.Veredictos. No toca el motor: solo lee.
 */
(function () {
  'use strict';

  const CLAVE = 'ravero.veredictos';
  const TOPE = 600;
  const VALOR = { '+': 1, '=': 0, '-': -1 };

  function leer() {
    try {
      const crudo = window.localStorage.getItem(CLAVE);   // puede lanzar (privado/bloqueado): el catch responde vacío
      const lista = crudo ? JSON.parse(crudo) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (e) { window.RedDeFallos?.avisar(e, 'Veredictos.leer'); return []; }
  }

  function escribir(lista) {
    try {
      window.localStorage.setItem(CLAVE, JSON.stringify(lista.slice(-TOPE)));
      return true;
    } catch (e) { window.RedDeFallos?.avisar(e, 'Veredictos.escribir'); return false; }
  }

  /** MÓVIL (frente 7, 2026-09-08): el veredicto viaja con los cortes y el aparato. Un 👎 en un
   *  teléfono con 6 cortes en el trozo no juzga la composición: juzga la radio. Sin esto, la
   *  calibración mezclaría "no me gusta" con "se entrecortó". Solo lee; nada de aquí falla la foto. */
  function fotoDispositivo() {
    const d = {};
    try {
      d.movilReal = window.__NGM_REAL_MOBILE === true;
      d.nucleos = Number(navigator.hardwareConcurrency) || null;
      d.memoriaGb = Number(navigator.deviceMemory) || null;
      d.ancho = Number(window.innerWidth) || null;
      const ctx = window.audioCtx;
      d.sampleRate = ctx && Number(ctx.sampleRate) || null;
      d.ahogoMs = Number.isFinite(Number(window.__NGM_AUDIO_STARVE_MS)) ? Number(window.__NGM_AUDIO_STARVE_MS) : null;
      d.lite = window.AUDIO_ENGINE_LITE === true ? (window.AUDIO_ENGINE_ULTRALITE === true ? 'ultralite' : 'lite') : 'completo';
      const radioViva = typeof window.radioActiva === 'function' && window.radioActiva();
      const r = window.__radioEstadoDebug;
      d.radio = radioViva && r ? {
        sampleRate: Number(r.sampleRate) || null,
        cortes: Number(r.cortes) || 0,
        cortesInternos: Number(r.cortesInternos) || 0,
        velocidad: Number.isFinite(Number(r.velocidadSuave)) ? +Number(r.velocidadSuave).toFixed(2) : null,
        colchon: (typeof window.radioColchonRatio === 'function' && Number.isFinite(window.radioColchonRatio())) ? +window.radioColchonRatio().toFixed(2) : null,
        trozos: Number(r.chunksRenderizados) || 0,
      } : null;
    } catch (e) { window.RedDeFallos?.avisar(e, 'Veredictos.fotoDispositivo'); }
    return d;
  }

  /** Foto del momento: lo que hace falta para cruzar el gusto con los números después. */
  function foto(ayudas) {
    const st = window.state || {};
    const receta = st.autoComposerSongRecipe || {};
    let temazo = null;
    try {
      if (window.PanelTemazo && ayudas) {
        const t = window.PanelTemazo.puntuar(ayudas);
        temazo = { nota: t.nota, veredicto: t.veredicto, ejes: {} };
        for (const e of t.ejes || []) temazo.ejes[e.nombre] = e.nota;
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'Veredictos.foto.temazo'); temazo = null; }
    let plan = null;
    try { plan = window.PlanDeCancion ? window.PlanDeCancion.resumen() : null; } catch (e) { window.RedDeFallos?.avisar(e, 'Veredictos.foto.plan'); plan = null; }
    const STEPS = Number(window.STEPS) || 16;
    return {
      dispositivo: fotoDispositivo(),
      ts: new Date().toISOString(),
      build: String(window.__BUILD__ || '?'),
      genero: String(st.autoComposerGenre || ''),
      cara: String(receta.name || receta.subgenre || ''),
      cancion: Number(st.autoComposerSongCounter) || 0,
      semilla: (() => { try { return window.SemillaDeSesion?.semilla?.() ?? null; } catch (e) { return null; } })(),
      forma: String(st.autoComposerSongForm || 'auto'),
      fase: String(st.autoComposerMacroPhase || ''),
      compas: Math.floor(Math.max(0, Number(st.playbackStepCounter) || 0) / STEPS),
      bpm: Math.round(Number(st.bpm) || 0),
      escala: String(st.autoComposerScale || ''),
      emocion: String(st.autoComposerEmotion || receta.intencion || ''),
      plan,
      temazo,
    };
  }

  // UN SOLO ALMACÉN PARA EL GUSTO POR CANCIÓN (2026-10-15). Estos pulgares se quedaban en el localStorage del navegador:
  // ni `npm run notas` ni Claude los veían sin exportar a mano. Con el servidor de desarrollo detrás, cada uno se guarda
  // también en reports/monitor/nota-*.json —donde deja los suyos el «¿Te llega? 1-5» del monitor—, en la misma escala
  // (👍 5 · 😐 3 · 👎 1). Sin servidor (la web publicada) el POST falla en silencio y todo sigue como antes.
  const NOTA_DEL_PULGAR = { '+': 5, '=': 3, '-': 1 };
  function enviarAlRepo(entrada) {
    try {
      const valoracion = {
        tipo: 'nota-de-cancion', fecha: entrada.ts, nota: NOTA_DEL_PULGAR[entrada.veredicto], origen: 'pulgares de Ravero',
        comentario: entrada.nota || '', hallazgos: [],
        cancion: { genero: entrada.genero, cara: entrada.cara, cancion: entrada.cancion, semilla: entrada.semilla,
          bpm: entrada.bpm, escala: entrada.escala, forma: entrada.forma, fase: entrada.fase, build: entrada.build },
      };
      fetch('/__dev/monitor-informe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(valoracion) })
        .catch(() => { /* sin servidor de desarrollo: se queda en este navegador */ });
    } catch (e) { window.RedDeFallos?.avisar(e, 'Veredictos.enviarAlRepo'); }
  }

  /** Guarda un veredicto ('+', '=', '-') con nota libre opcional. Devuelve la entrada. */
  function guardar(veredicto, nota, ayudas) {
    const v = String(veredicto || '=');
    if (!(v in VALOR)) return null;
    const ayudasReales = ayudas || ((window.PanelDiagnostico && typeof window.PanelDiagnostico.ayudas === 'function') ? window.PanelDiagnostico.ayudas() : null);
    const entrada = Object.assign(foto(ayudasReales), {
      veredicto: v, valor: VALOR[v], nota: String(nota || '').slice(0, 200),
    });
    const lista = leer();
    lista.push(entrada);
    escribir(lista);
    enviarAlRepo(entrada);
    // La marca del registro de sesión también la recibe: así el informe pegado la enseña.
    try {
      if (window.PanelRegistro && typeof window.PanelRegistro.marcar === 'function') {
        window.PanelRegistro.marcar(`veredicto ${v}${entrada.nota ? ' · ' + entrada.nota : ''}`);
      }
    } catch (e) { /* el registro de sesión es opcional */ window.RedDeFallos?.avisar(e, 'Veredictos.marcar'); }
    return entrada;
  }

  function listar() { return leer(); }

  function limpiar() { return escribir([]); }

  function exportar() {
    const texto = JSON.stringify({ exportadoEn: new Date().toISOString(), veredictos: leer() }, null, 1);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).catch(() => {});
    } catch (e) { window.RedDeFallos?.avisar(e, 'Veredictos.exportar.portapapeles'); }
    try {
      const blob = new Blob([texto], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `veredictos-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { window.RedDeFallos?.avisar(e, 'Veredictos.exportar.descarga'); }
    return texto;
  }

  /** Correlación rápida veredicto↔eje sobre lo guardado (para mirar en consola sin exportar). */
  function resumen() {
    const lista = leer().filter((v) => v.temazo && v.temazo.ejes);
    if (lista.length < 3) return { n: lista.length, aviso: 'hacen falta al menos 3 veredictos con TEMAZO' };
    const ejes = {};
    for (const v of lista) for (const [nombre, nota] of Object.entries(v.temazo.ejes)) {
      if (!Number.isFinite(nota)) continue;
      (ejes[nombre] = ejes[nombre] || []).push([nota, v.valor]);
    }
    const corr = (pares) => {
      const n = pares.length; if (n < 3) return null;
      const mx = pares.reduce((a, p) => a + p[0], 0) / n; const my = pares.reduce((a, p) => a + p[1], 0) / n;
      let sxy = 0; let sxx = 0; let syy = 0;
      for (const [x, y] of pares) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
      return (sxx && syy) ? +(sxy / Math.sqrt(sxx * syy)).toFixed(2) : null;
    };
    const porEje = {};
    for (const [nombre, pares] of Object.entries(ejes)) porEje[nombre] = { n: pares.length, correlacion: corr(pares) };
    const porGenero = {};
    for (const v of lista) { const g = v.genero || '?'; (porGenero[g] = porGenero[g] || []).push(v.valor); }
    for (const g of Object.keys(porGenero)) { const l = porGenero[g]; porGenero[g] = { n: l.length, media: +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(2) }; }
    return { n: lista.length, porEje, porGenero };
  }

  /** Enlaces de las canciones con 👍 (frente 3): para volver a lo que gustó. */
  function enlaces(soloPositivos = true) {
    const base = (() => { try { const u = new URL(window.location.href); u.search = ''; u.hash = ''; return u.toString(); } catch (e) { return ''; } })();
    return leer().filter((v) => !soloPositivos || v.valor > 0).map((v) => ({
      genero: v.genero, cara: v.cara, cancion: v.cancion, veredicto: v.veredicto, nota: v.nota, build: v.build,
      enlace: `${base}?g=${encodeURIComponent(v.genero)}&n=${encodeURIComponent(v.cancion)}`,
    }));
  }

  // EL GUSTO POR CARA (2026-09-09, horizonte 1 del informe: "el oyente cierra el círculo"). Los
  // veredictos ya guardaban género y cara junto a la foto de la canción, pero nadie los leía para
  // DECIDIR: solo servían para el informe. Aquí se agregan por cara — +1 el pulgar arriba, −1 el
  // abajo, 0 el neutro — para que la rotación de caras del reroll los tenga en cuenta.
  // Devuelve { cara: media } solo con las caras que tengan al menos dos veredictos: con uno no hay
  // señal, hay anécdota.
  // MUERTO HASTA EL 2026-10-13: comparaba `v.valor === '+'`, pero `valor` se guarda como NÚMERO (VALOR de
  // arriba: 1, 0, −1) y el símbolo va en `v.veredicto`. Todas las caras salían a 0: los pulgares del oyente
  // no movieron nunca la bolsa de caras. Ahora suma además lo que el oyente enseña sin decirlo (saltar,
  // dejarla entera: gusto-del-oyente.js). En una sesión de enlace no inclina nada: ese gusto es de otro, y el
  // mismo enlace tiene que sonar igual en cualquier aparato.
  function gustoPorCara(genero) {
    if (window.EnlaceDeCancion && typeof window.EnlaceDeCancion.esSesionEfimera === 'function' && window.EnlaceDeCancion.esSesionEfimera()) return {};
    const g = String(genero || '').toLowerCase();
    const suma = {};
    for (const v of leer()) {
      if (String(v.genero || '').toLowerCase() !== g) continue;
      const cara = String(v.cara || '').trim();
      if (!cara || cara === '—') continue;
      const valor = Number.isFinite(Number(v.valor)) ? Math.sign(Number(v.valor)) : (VALOR[v.veredicto] || 0);
      const e = suma[cara] || (suma[cara] = { n: 0, total: 0 });
      e.n += 1; e.total += valor;
    }
    const aprendido = window.GustoDelOyente && typeof window.GustoDelOyente.porCara === 'function' ? window.GustoDelOyente.porCara(g) : {};
    for (const [cara, señal] of Object.entries(aprendido)) {
      const e = suma[cara] || (suma[cara] = { n: 0, total: 0 });
      e.n += señal.n; e.total += señal.total;
    }
    const salida = {};
    for (const [cara, e] of Object.entries(suma)) if (e.n >= 2) salida[cara] = e.total / e.n;
    return salida;
  }

  window.Veredictos = { guardar, listar, limpiar, exportar, resumen, enlaces, gustoPorCara };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[Veredictos] cargado');
})();
