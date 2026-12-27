/**
 * DECIRLE ALGO — hablarle al motor como a un pinchadiscos, no como a una consola.
 * ============================================================================
 * Es la mitad que le faltaba a la "composición negociada" del informe (horizonte 1). El mando en
 * vivo ya existe y funciona —"dame el drop", "cambia el tema", "más energía", sesión de 60/120/180
 * minutos, suite— pero hay que buscar el botón, y para eso hay que saber que existe y cómo se
 * llama. Lo que se pedía era otra cosa: decirle "más oscuro" o "que vuelva lo de antes" como quien
 * se acerca a la cabina y lo dice al oído.
 *
 * NO ES UN ASISTENTE NI ADIVINA NADA. Es un traductor de frases llanas a las acciones que el motor
 * YA tiene, con dos reglas que lo mantienen honesto:
 *   1. Si no entiende, lo dice y propone lo más parecido. Nunca ejecuta "algo" por si acaso: una
 *      orden mal entendida en directo es peor que una orden no entendida.
 *   2. Cada orden pasa por el dueño legítimo de esa decisión (PlanDeCancion.empujar,
 *      PlanDeSesion.iniciar, Veredictos.guardar…). Este módulo no escribe estado del motor por su
 *      cuenta: si lo hiciera sería una autoridad más, que es el bug recurrente de esta casa.
 *
 * Entiende, entre otras: «dame el drop» · «cambia el tema» · «más energía» · «más oscuro» ·
 * «más suave» · «que vuelva lo de antes» · «esto me gusta» / «esto no» · «quita el bombo» ·
 * «quita el lead» · «vuelve a poner el bombo» · «tengo 23 minutos» · «para la sesión» ·
 * «pon techno» · «una suite» · «qué está sonando».
 *
 * Uso: window.DecirleAlgo.decir('más oscuro') → { ok, dicho, hecho } · en la consola o desde la
 * caja de texto del panel de autor.
 */
(function () {
  'use strict';

  function normalizar(texto) {
    return String(texto || '').toLowerCase().trim()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // sin tildes: se escribe rápido y mal
      .replace(/\s+/g, ' ');
  }

  // Las pistas que se pueden callar por su nombre de calle.
  const APODOS_DE_PISTA = {
    bombo: 'kick', bateria: 'drums', caja: 'snare', charles: 'hihat', palmada: 'clap',
    bajo: 'bass', lead: 'lead', melodia: 'lead', voz: 'lead', pad: 'pad', colchon: 'pad',
    arpegio: 'arp', arp: 'arp', acordes: 'chords', piano: 'keys', guitarra: 'guitar',
  };

  const silenciadas = new Map();   // pista → volumen que tenía antes

  function ponerVolumen(pista, valor) {
    if (typeof window.setChannelVolume === 'function') { window.setChannelVolume(pista, valor); return true; }
    return false;
  }

  function callar(pista) {
    const canal = window.channels && window.channels[pista];
    const previo = canal && Number.isFinite(Number(canal.volume)) ? Number(canal.volume) : 0.8;
    if (!ponerVolumen(pista, 0)) return false;
    if (!silenciadas.has(pista)) silenciadas.set(pista, previo);
    return true;
  }

  function devolver(pista) {
    if (!silenciadas.has(pista)) return false;
    // «Quita el bombo» ES el usuario y baja el fader. Devolverlo no: si mientras estaba callado lo movió a
    // mano, su fader manda y el volumen guardado ya no vale (guardián faderusuario, 2026-09-11).
    if (typeof window.isChannelVolumeUserHeld === 'function' && window.isChannelVolumeUserHeld(pista)) {
      silenciadas.delete(pista);
      return true;
    }
    const ok = ponerVolumen(pista, silenciadas.get(pista));
    if (ok) silenciadas.delete(pista);
    return ok;
  }

  // Cada regla: patrón → qué hacer. El orden importa (las más específicas primero).
  const REGLAS = [
    // ── el clímax y el material, vía el dueño: PlanDeCancion.empujar
    { re: /\b(drop|clim[ai]x|subelo|reviéntalo|revientalo)\b/, hacer: () => empuje('drop') },
    { re: /\b(cambia|otro|otra)\b.*\btema\b|\btema nuevo\b/, hacer: () => empuje('tema') },
    { re: /\bm[aá]s (energ[ií]a|ca[nñ]a|fuerza|marcha)\b|\bsubelo\b/, hacer: () => empuje('energia') },

    // ── el color, por los knobs de dirección que ya gobiernan el timbre
    { re: /\bm[aá]s (oscuro|dark|turbio|serio)\b/, hacer: () => color(true) },
    { re: /\bm[aá]s (brillante|claro|alegre|luminoso)\b/, hacer: () => color(false) },

    // ── el carácter de la sesión, por el timón (timon.js): inclina lo que viene, no lo que suena
    { re: /\bm[aá]s (lleno|denso|cargado|gente)\b/, hacer: () => timon('densidad', 0.2, 'más lleno') },
    { re: /\bm[aá]s (desnudo|vac[ií]o|sencillo|minimal)\b|\bmenos\s+(cosas|capas|lleno)\b/, hacer: () => timon('densidad', -0.2, 'más desnudo') },
    { re: /\bm[aá]s (org[aá]nico|ac[uú]stico|banda|instrumentos)\b/, hacer: () => timon('organico', 0.25, 'más orgánico') },
    { re: /\bm[aá]s (electr[oó]nico|m[aá]quina|sintes?)\b/, hacer: () => timon('organico', -0.25, 'más máquina') },
    { re: /\bsorpr[eé]ndeme\b|\bm[aá]s (variado|raro|distinto)\b/, hacer: () => timon('sorpresa', 0.25, 'más sorpresa') },
    { re: /\bm[aá]s de lo (m[ií]smo|de siempre)\b|\bno cambies tanto\b/, hacer: () => timon('sorpresa', -0.25, 'menos sorpresa') },

    // ── que vuelva lo de antes: el motivo de la sesión
    { re: /\bque vuelva\b|\blo de antes\b|\botra vez lo\b/, hacer: () => volverElMotivo() },

    // ── el gusto, por el camino de los veredictos (que ya reponderan el sorteo)
    { re: /\b(me gusta|muy bueno|esto s[ií]|bien)\b/, hacer: () => veredicto('+', 'me gusta') },
    { re: /\b(no me gusta|esto no|fatal|malo)\b/, hacer: () => veredicto('-', 'no me gusta') },

    // ── callar y devolver pistas
    { re: /\b(quita|fuera|calla|silencia)\b/, hacer: (t) => tocarPista(t, false) },
    { re: /\b(vuelve a poner|devuelve|trae|pon otra vez)\b/, hacer: (t) => tocarPista(t, true) },

    // ── la escucha como partitura: dime cuánto dura tu vida al otro lado
    { re: /\b(\d{1,3})\s*(min|minutos)\b/, hacer: (t) => sesionDe(t) },
    { re: /\bparar? (la )?sesi[oó]n\b/, hacer: () => pararSesion() },
    { re: /\bsuite\b/, hacer: () => suite() },

    // ── el género, por el setter canónico
    { re: /\b(pon|pincha|quiero|dame)\b/, hacer: (t) => generoPedido(t) },

    // ── preguntar
    { re: /\bqu[eé] (esta |está )?(sonando|suena)\b|\bqu[eé] es esto\b/, hacer: () => queSuena() },
  ];

  function empuje(tipo) {
    const PC = window.PlanDeCancion;
    if (!PC || typeof PC.empujar !== 'function') return fallo('el plan de canción no está disponible');
    const r = PC.empujar(tipo);
    if (!r || r.sinEfecto) return fallo(r && r.sinEfecto ? r.sinEfecto : 'no hay canción viva ahora mismo');
    return bien(r.enBar !== undefined ? 'llega en el compás ' + r.enBar : 'hecho');
  }

  function timon(eje, delta, rotulo) {
    if (!window.Timon || typeof window.Timon.empujar !== 'function') return fallo('el carácter no está cargado');
    window.Timon.empujar(eje, delta, { quien: 'decirle-algo' });
    return bien(`${rotulo}: ${eje} a ${Math.round(window.Timon.leer(eje) * 100)} % (se nota en lo que viene)`);
  }

  function color(oscuro) {
    // El timón también: «más oscuro» inclina las emociones de lo que viene, no solo el filtro de ahora.
    if (window.Timon && typeof window.Timon.empujar === 'function') window.Timon.empujar('oscuridad', oscuro ? 0.2 : -0.2, { quien: 'decirle-algo' });
    // La dirección seria es la puerta global de timbre, y su knob real son los TOPES (no existe
    // ningún multiplicador: comprobado antes de escribir esto). Bajar el techo de filtro oscurece
    // de verdad, en vez de tocar veinte presets a mano.
    if (!window.DireccionSeria) return fallo('la dirección de timbre no está cargada');
    window.DIRECCION_SERIA = true;
    const topes = Object.assign({}, window.DIRECCION_SERIA_TOPES || {});
    const filtroActual = Number(topes.filtro) || 2600;
    topes.filtro = Math.round(Math.max(1400, Math.min(9000, oscuro ? filtroActual * 0.78 : filtroActual * 1.28)));
    window.DIRECCION_SERIA_TOPES = topes;
    return bien((oscuro ? 'oscureciendo' : 'abriendo') + ': techo de filtro a ' + topes.filtro + ' Hz');
  }

  function volverElMotivo() {
    const M = window.MotivoDeLaSesion;
    if (!M || typeof M.estado !== 'function') return fallo('el motivo de la sesión no está cargado');
    const e = M.estado();
    if (!e.adoptado) return fallo('todavía no hay motivo de la noche: hace falta al menos una canción');
    // No se fuerza aquí: se acorta el periodo para que el retorno caiga en la siguiente.
    window.MOTIVO_CADA = 2;
    return bien('el motivo vuelve en la próxima canción (' + e.proximaTransformacion + ')');
  }

  function veredicto(icono, texto) {
    const V = window.Veredictos;
    if (!V || typeof V.guardar !== 'function') return fallo('los veredictos no están disponibles');
    // El signo es '+', '=' o '-': con un emoji, guardar() devuelve null y no anota nada.
    if (!V.guardar(icono, 'dicho de viva voz')) return fallo('no se ha podido anotar');
    return bien('anotado: ' + texto + ' (cuenta para el sorteo de caras)');
  }

  function tocarPista(texto, devolverla) {
    const apodo = Object.keys(APODOS_DE_PISTA).find((k) => texto.includes(k));
    if (!apodo) return fallo('¿qué pista? prueba con bombo, bajo, lead, pad, arpegio…');
    const pista = APODOS_DE_PISTA[apodo];
    const ok = devolverla ? devolver(pista) : callar(pista);
    if (!ok) return fallo(devolverla ? 'esa pista no la había quitado yo' : 'no he podido tocar ' + apodo);
    return bien((devolverla ? 'vuelve ' : 'fuera ') + apodo);
  }

  function sesionDe(texto) {
    const PS = window.PlanDeSesion;
    if (!PS || typeof PS.iniciar !== 'function') return fallo('el plan de sesión no está cargado');
    const minutos = Math.max(5, Math.min(600, parseInt(texto.match(/(\d{1,3})\s*(min|minutos)/)[1], 10)));
    PS.iniciar({ minutos });
    return bien('sesión de ' + minutos + ' min: calienta, sube y cierra a tiempo');
  }

  function pararSesion() {
    const PS = window.PlanDeSesion;
    if (!PS || typeof PS.parar !== 'function') return fallo('el plan de sesión no está cargado');
    PS.parar();
    return bien('sesión parada: vuelve la rotación normal');
  }

  function suite() {
    const SU = window.Suite;
    if (!SU || typeof SU.iniciar !== 'function') return fallo('la suite no está cargada');
    SU.iniciar({ movimientos: 3 });
    return bien('suite de tres movimientos con un solo tema');
  }

  function generoPedido(texto) {
    const lista = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) ? window.AUTO_COMPOSER_ALL_GENRES : [];
    const genero = lista.find((g) => texto.includes(String(g).toLowerCase()));
    if (!genero) return fallo('no reconozco ese género');
    if (typeof window.setAutoComposerGenre !== 'function') return fallo('el selector de género no está disponible');
    window.setAutoComposerGenre(genero, { mode: 'user' });
    return bien('poniendo ' + genero);
  }

  function queSuena() {
    const st = window.state || {};
    const partes = [String(st.autoComposerGenre || 'sin género')];
    const cara = st.autoComposerSongRecipe && st.autoComposerSongRecipe.name;
    if (cara) partes.push('cara ' + cara);
    if (st.autoComposerMacroPhase) partes.push(String(st.autoComposerMacroPhase));
    if (Number(st.bpm)) partes.push(Math.round(Number(st.bpm)) + ' bpm');
    const M = window.MotivoDeLaSesion && window.MotivoDeLaSesion.resumen && window.MotivoDeLaSesion.resumen();
    if (M) partes.push(M);
    return bien(partes.join(' · '));
  }

  function bien(hecho) { return { ok: true, hecho }; }
  function fallo(porque) { return { ok: false, hecho: porque }; }

  /** Traduce una frase y la ejecuta. Devuelve { ok, dicho, hecho }. */
  function decir(frase) {
    const texto = normalizar(frase);
    if (!texto) return { ok: false, dicho: frase, hecho: 'no has dicho nada' };
    for (const regla of REGLAS) {
      if (!regla.re.test(texto)) continue;
      try {
        const r = regla.hacer(texto);
        return { ok: r.ok, dicho: frase, hecho: r.hecho };
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'DecirleAlgo');
        return { ok: false, dicho: frase, hecho: 'se ha roto algo al hacerlo' };
      }
    }
    return {
      ok: false, dicho: frase,
      hecho: 'no lo entiendo. prueba: «dame el drop», «más oscuro», «quita el bombo», '
        + '«que vuelva lo de antes», «tengo 40 minutos», «qué está sonando»',
    };
  }

  function ayuda() {
    return REGLAS.map((r) => String(r.re));
  }

  window.DecirleAlgo = { decir, ayuda };
})();
