/**
 * VIGÍA DE GANANCIA — ¿quién sube el volumen y con qué permiso? (2026-09-08)
 * ============================================================================
 * Pregunta del usuario: "¿podemos detectar lo que hace que se suba el volumen, o cuando se sube
 * sin ser requisito artístico?". El motor tiene muchos escritores de nivel —lazos de loudness,
 * preganancias de bus, faders por sección, densidad de notas, voces— y un solo oído. Aquí se
 * fotografía cada 2 s el nivel de salida (RMS/LUFS/crest, post-limitador) junto a TODOS los
 * escritores, y cuando el nivel sube ≥ UMBRAL_DB en una ventana de ~8 compases se pregunta si
 * había un motivo artístico:
 *   · el plan pedía más energía (la curva del director sube en esa ventana o cambia a una fase
 *     más llena: build→peak, break→drop),
 *   · un empuje del oyente ("más energía", "dame el drop"),
 *   · un cambio de canción o de género (la entrada nueva no es una subida "con el rato").
 * Sin motivo → alarma con la ATRIBUCIÓN: qué escritor movió cuánto (en dB), para que el informe
 * diga "bus música +1,8 dB por meterTrim" en vez de "suena más alto".
 *
 * Solo lectura. Publica en PanelRegistro.marcar('AUTO · …') y en VigiaDeGanancia.ultimas().
 * Knob: window.VIGIA_DE_GANANCIA = false. Umbral: window.VIGIA_UMBRAL_DB (def 2).
 * Namespace único: window.VigiaDeGanancia = { tick, ultimas, foto, arrancar, parar }.
 */
(function () {
  'use strict';

  const CADA_MS = 2000;
  const VENTANA_MUESTRAS = 8;      // ≈ 16 s: del orden de 8 compases a 120 BPM
  const TOPE = 120;
  const muestras = [];
  const alarmas = [];
  let temporizador = null;
  let empujesVistos = 0;

  const dB = (a, b) => (a > 0 && b > 0) ? 20 * Math.log10(b / a) : 0;
  const FOTOS_POR_NIVEL = 4;
  const LECTURA_CADA_MS = 250;
  const energiaMediaDb = (nivelesDb) => 10 * Math.log10(nivelesDb.reduce((suma, nivelDb) => suma + Math.pow(10, nivelDb / 10), 0) / nivelesDb.length);

  // Energía media de las FOTOS_POR_NIVEL fotos que acaban en `indiceFinal` (ver tick).
  function nivelEnergeticoHasta(indiceFinal) {
    const niveles = muestras.slice(Math.max(0, indiceFinal - FOTOS_POR_NIVEL + 1), indiceFinal + 1)
      .map((foto) => foto.rms).filter(Number.isFinite);
    return niveles.length ? energiaMediaDb(niveles) : NaN;
  }

  // Lecturas del medidor ENTRE fotos: cada lectura son ≈43 ms de señal, y una sola por foto caía al
  // azar en el golpe o en el hueco. Ocho por foto, promediadas en energía, miden la foto entera.
  let lecturasDesdeLaFoto = [];
  let temporizadorLecturas = null;
  function leerNivel() {
    if (!(window.state && window.state.playing)) return;
    try {
      const medidor = typeof window.getMasterMeterStats === 'function' ? window.getMasterMeterStats() : null;
      const nivelDb = medidor ? Number(medidor.rmsDb) : NaN;
      if (Number.isFinite(nivelDb) && nivelDb > -100) lecturasDesdeLaFoto.push(nivelDb);
    } catch (e) { window.RedDeFallos?.avisar(e, 'VigiaDeGanancia.leerNivel'); }
  }

  function foto() {
    const st = window.state || {};
    const f = { t: Date.now() };
    try {
      f.bar = window.PlanDeCancion && typeof window.PlanDeCancion.barActual === 'function' ? window.PlanDeCancion.barActual() : null;
      f.cancion = Number(st.autoComposerSongCounter) || 0;
      f.genero = String(st.autoComposerGenre || '');
      f.fase = String(st.autoComposerMacroPhase || '');
      f.energiaPlan = window.PlanDeCancion && f.bar !== null ? window.PlanDeCancion.densidadEn(f.bar) : null;
      f.pendiente = !!st.autoComposerPendingGenre;
      const m = typeof window.getMasterMeterStats === 'function' ? window.getMasterMeterStats() : null;
      if (m) { f.rms = Number(m.rmsDb); f.lufs = Number(m.lufsApprox); f.crest = Number(m.crestDb); }
      if (lecturasDesdeLaFoto.length) { f.rms = energiaMediaDb(lecturasDesdeLaFoto); lecturasDesdeLaFoto = []; }
      const buses = typeof window.getBusPreGainNodes === 'function' ? window.getBusPreGainNodes() : {};
      f.musicBus = buses.music ? Number(buses.music.gain.value) : NaN;
      f.drumsBus = buses.drums ? Number(buses.drums.gain.value) : NaN;
      f.master = window.masterOutputGain && window.masterOutputGain.gain ? Number(window.masterOutputGain.gain.value) : NaN;
      f.meterTrim = Number(st.autoDjMeterTrim); f.satTrim = Number(st.autoDjSaturationTrim); f.presenceTrim = Number(window.__presenceGuardMusicTrim);
      // Suma de faders de canal vivos (la "masa" de la mezcla) y cuántas pistas están arriba.
      let suma = 0; let arriba = 0;
      for (const [id, canal] of Object.entries(st.channels || {})) {
        if (!canal || canal.muted) continue;
        const v = Number(canal.volume); if (!Number.isFinite(v)) continue;
        suma += v; if (v > 0.15) arriba += 1; void id;
      }
      f.sumaFaders = suma; f.pistasArriba = arriba;
      f.empujes = empujesVistos;
    } catch (e) { window.RedDeFallos?.avisar(e, 'VigiaDeGanancia.foto'); }
    return f;
  }

  // La ventana ENTERA, no solo sus extremos (2026-09-11, informe del usuario en synthwave: "+17,2 dB
  // final→final SIN MOTIVO", "+6,9 dB intro→intro SIN MOTIVO"). Sonda de nivel por compás con el mismo
  // arreglo en la versión del 09-09 y la actual: esas subidas eran el break que vuelve al final y el
  // outro que da paso a la canción nueva — idénticas en las dos versiones. La foto de hace 16 s ya era
  // del final (la fase cambia antes que el audio), o la canción cambió a mitad de ventana, y comparar
  // solo los extremos no lo veía. Tampoco una vuelta desde un hueco que no llega al silencio de −45.
  const NIVEL_DE_HUECO_DB = -30;
  function motivoEnLaVentana(ventana) {
    for (let i = 1; i < ventana.length; i += 1) {
      const previa = ventana[i - 1]; const siguiente = ventana[i];
      if (previa.cancion !== siguiente.cancion) return 'canción nueva';
      if (previa.genero !== siguiente.genero) return 'cambio de género';
      if (previa.fase !== siguiente.fase && /^(peak|drop|chorus|final|groove|build)$/.test(siguiente.fase)) return 'entra ' + siguiente.fase;
    }
    const masBaja = Math.min(...ventana.map((foto) => (Number.isFinite(foto.rms) ? foto.rms : 0)));
    if (masBaja < NIVEL_DE_HUECO_DB) return 'vuelve de un hueco (' + masBaja.toFixed(0) + ' dB)';
    return eventoDelPlanEnLaVentana(ventana);
  }

  // LOS EVENTOS DEL PLAN SON MOTIVO (2026-10-14, informe del usuario en house classic: «+3,5 dB SIN MOTIVO →
  // material», «+3,8 dB SIN MOTIVO» con el plan anunciando «bombo@56 · bombo@57 · redoble@79 · voz-invitada@80»).
  // El bombo que se va y vuelve, el redoble y la voz invitada son subidas compuestas: la vigía solo conocía
  // fase, canción y género. Se mira el plan en los compases de la ventana (y el anterior: el bombo vuelve
  // DESPUÉS de su compás).
  function eventoDelPlanEnLaVentana(ventana) {
    const plan = window.PlanDeCancion;
    if (!plan || typeof plan.eventoEn !== 'function') return null;
    const compases = ventana.map((foto) => foto.bar).filter(Number.isFinite);
    if (!compases.length) return null;
    for (let compas = Math.min(...compases) - 1; compas <= Math.max(...compases); compas += 1) {
      const evento = plan.eventoEn(compas);
      if (evento && evento.tipo) return 'evento del plan: ' + evento.tipo + ' (compás ' + compas + ')';
    }
    return null;
  }

  function motivoArtistico(antes, ahora, ventana) {
    if (antes.cancion !== ahora.cancion) return 'canción nueva';
    if (antes.genero !== ahora.genero || ahora.pendiente) return 'cambio de género';
    if (ahora.empujes > antes.empujes) return 'empuje del oyente';
    if (Number.isFinite(antes.energiaPlan) && Number.isFinite(ahora.energiaPlan) && ahora.energiaPlan > antes.energiaPlan + 0.08) {
      return 'el plan sube (' + antes.fase + ' ' + antes.energiaPlan.toFixed(2) + ' → ' + ahora.fase + ' ' + ahora.energiaPlan.toFixed(2) + ')';
    }
    if (antes.fase !== ahora.fase && /^(peak|drop|chorus|final)$/.test(ahora.fase)) return 'entra ' + ahora.fase;
    return Array.isArray(ventana) ? motivoEnLaVentana(ventana) : null;
  }

  function atribuir(antes, ahora) {
    const partes = [];
    const lin = (k, etiqueta) => { const d = dB(antes[k], ahora[k]); if (Math.abs(d) >= 0.4) partes.push({ k, etiqueta, dB: +d.toFixed(1) }); };
    lin('musicBus', 'bus música'); lin('drumsBus', 'bus batería'); lin('master', 'máster');
    lin('meterTrim', 'meterTrim'); lin('presenceTrim', 'presence'); lin('satTrim', 'satTrim'); lin('sumaFaders', 'faders de canal');
    if (Number.isFinite(antes.pistasArriba) && ahora.pistasArriba - antes.pistasArriba >= 2) partes.push({ k: 'pistas', etiqueta: 'pistas arriba', dB: null, texto: antes.pistasArriba + ' → ' + ahora.pistasArriba });
    partes.sort((a, b) => Math.abs(b.dB || 0) - Math.abs(a.dB || 0));
    return partes;
  }

  function tick() {
    if (window.VIGIA_DE_GANANCIA === false) return null;
    const st = window.state || {};
    if (!st.playing) return null;
    const ahora = foto();
    if (!Number.isFinite(ahora.rms) || ahora.rms <= -100) return null;
    muestras.push(ahora);
    if (muestras.length > TOPE) muestras.shift();
    const indiceAntes = muestras.length - 1 - VENTANA_MUESTRAS;
    const antes = muestras[indiceAntes];
    if (!antes || !Number.isFinite(antes.rms)) return null;
    // NIVEL DE VARIAS FOTOS, no la lectura suelta (2026-09-11, informe del usuario en psytrance: seis
    // "+10 dB SIN MOTIVO: es el MATERIAL" en una canción). Una lectura del medidor son 2048 muestras
    // (≈43 ms): en un género de bombo que bombea al bajo, caer en el golpe o en el hueco ya son ~10 dB.
    // Simulado con ese bombeo: 6,3 alarmas falsas cada 3 min → 0,95 con 8 lecturas por foto y la
    // energía media de 4 fotos (≈8 s), cazando igual las subidas reales de +3 y +6 dB.
    const nivelAntes = nivelEnergeticoHasta(indiceAntes);
    const nivelAhora = nivelEnergeticoHasta(muestras.length - 1);
    if (!Number.isFinite(nivelAntes) || !Number.isFinite(nivelAhora)) return null;
    if (nivelAntes < -45) return null;   // desde el silencio (arranque, hueco) toda entrada es 'subida': no es un hallazgo
    const subida = nivelAhora - nivelAntes;
    const umbral = Number.isFinite(Number(window.VIGIA_UMBRAL_DB)) ? Number(window.VIGIA_UMBRAL_DB) : 2;
    if (subida < umbral) return null;
    const motivo = motivoArtistico(antes, ahora, muestras.slice(muestras.length - 1 - VENTANA_MUESTRAS));
    const partes = atribuir(antes, ahora);
    const ultima = alarmas[alarmas.length - 1];
    if (ultima && ahora.t - ultima.t < 20000) return null;   // una alarma por episodio, no una por tick
    const entrada = { t: ahora.t, bar: ahora.bar, subidaDb: +subida.toFixed(1), crestAntes: antes.crest, crestAhora: ahora.crest, motivo, partes, fase: antes.fase + '→' + ahora.fase };
    alarmas.push(entrada);
    if (alarmas.length > 40) alarmas.shift();
    const quien = partes.length ? partes.map((p) => p.etiqueta + (p.dB !== null ? ' ' + (p.dB > 0 ? '+' : '') + p.dB + ' dB' : ' ' + p.texto)).join(' · ') : 'ningún escritor de ganancia se movió: es el MATERIAL (más notas/voces o más pegada)';
    const texto = (motivo ? 'subida de ' + entrada.subidaDb + ' dB con motivo (' + motivo + ')' : 'SUBIDA SIN MOTIVO ARTÍSTICO: +' + entrada.subidaDb + ' dB en ~' + VENTANA_MUESTRAS * CADA_MS / 1000 + ' s, ' + entrada.fase)
      + ' · crest ' + (Number.isFinite(antes.crest) ? antes.crest.toFixed(1) : '?') + ' → ' + (Number.isFinite(ahora.crest) ? ahora.crest.toFixed(1) : '?') + ' dB · quién: ' + quien;
    if (!motivo) {
      try { window.PanelRegistro?.marcar?.('AUTO · ' + texto); } catch (e) { window.RedDeFallos?.avisar(e, 'VigiaDeGanancia.marcar'); }
    }
    return entrada;
  }

  function ultimas(n) { return alarmas.slice(-(n || 10)); }

  function arrancar() {
    if (temporizador) return;
    temporizador = setInterval(tick, CADA_MS);
    temporizadorLecturas = setInterval(leerNivel, LECTURA_CADA_MS);
    // Los empujes del oyente son motivo artístico: se cuentan envolviendo el método del namespace.
    const PC = window.PlanDeCancion;
    if (PC && typeof PC.empujar === 'function' && !PC.empujar.__vigilado) {
      const original = PC.empujar;
      const envuelto = function (tipo) { const r = original.apply(this, arguments); if (r && !r.sinEfecto) empujesVistos += 1; return r; };
      envuelto.__vigilado = true;
      PC.empujar = envuelto;
    }
  }
  function parar() {
    if (temporizador) { clearInterval(temporizador); temporizador = null; }
    if (temporizadorLecturas) { clearInterval(temporizadorLecturas); temporizadorLecturas = null; }
    lecturasDesdeLaFoto = [];
  }

  // Arranca solo cuando hay estado y medidor: no cuesta nada si no suena nada (tick sale en playing=false).
  let intentos = 0;
  const esperar = () => { intentos += 1; if (window.state && typeof window.getMasterMeterStats === 'function') { arrancar(); return; } if (intentos < 120) setTimeout(esperar, 500); };
  setTimeout(esperar, 1000);

  window.VigiaDeGanancia = { tick, ultimas, foto, arrancar, parar };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[VigiaDeGanancia] cargado');
})();
