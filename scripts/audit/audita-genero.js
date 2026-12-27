#!/usr/bin/env node
/**
 * AUDITORÍA ARTÍSTICA POR GÉNERO EN UNA FICHA — "cómo auditar sin gastar tokens" (2026-09-03).
 * ============================================================================
 * Un solo comando, headless, que hace lo que el 09-03 costó una tarde de quienSono y Chrome:
 * arranca el AutoDJ, pone el género por el mismo <select> que el usuario, deja correr unos
 * segundos y vuelca una FICHA corta (JSON + tabla) con los sospechosos:
 *   · notas FUERA DE LA ESCALA VIVA por pista y generador (cada clip contra SU tónica y
 *     escala, las de su traza — la excursión tonal cambia la tónica a mitad de canción);
 *   · CHOQUES de semitono entre pistas (onsets simultáneos a 1 st, por pareja);
 *   · quién escribe cada pista (generador) y clips del FALLBACK / preservados / rancios
 *     (de otra canción o género);
 *   · pistas con clip que el mapa del género NO declara (cogen del pool);
 *   · voces con notas por compás y faders a cero;
 *   · cabecera: caras vistas, tónica/escala/plan tonal, progresión congelada.
 * Lo que NO hace: oír. La ficha da sospechosos con compás y generador; el veredicto sigue
 * siendo del oído. Determinista donde el motor lo es (semilla fija en genre-render-audit no
 * aplica aquí: el directo lleva Math.random).
 *
 * Uso:  node scripts/audit/audita-genero.js raggamuffin[,pop,...] [--seg=90] [--json] [--cara=breaks-psicodelicos]
 * Sale en reportes/audita/<genero>.json. NO lanzar con el usuario escuchando en directo
 * (roba CPU al AutoDJ vivo, ver memoria).
 */
'use strict';
const http = require('http'); const fs = require('fs'); const path = require('path');
const puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.css': 'text/css' };
function server() { return new Promise((r) => { const s = http.createServer((rq, rs) => { const rel = decodeURIComponent(rq.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'; const abs = path.join(ROOT, rel); if (!abs.startsWith(ROOT) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) { rs.writeHead(404); rs.end(); return; } rs.writeHead(200, { 'Content-Type': MIME[path.extname(abs)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(abs).pipe(rs); }); s.listen(0, '127.0.0.1', () => r(s)); }); }
const args = process.argv.slice(2);
const generos = (args.find((a) => !a.startsWith('--')) || 'raggamuffin').split(',');
const seg = Number((args.find((a) => a.startsWith('--seg=')) || '--seg=90').split('=')[1]) || 90;
const soloJson = args.includes('--json');
const caraForzada = (args.find((a) => a.startsWith('--cara=')) || '--cara=').split('=')[1] || '';
// --knob=NOMBRE=valor (repetible): probar una configuración SIN tocar el defecto del motor.
// Es lo que convierte la ficha en un A/B medible en vez de una foto: se corre el género con
// el knob y sin él, y se comparan las notas fuera de escala. Así el A/B no se paga con el
// oído del usuario, que es el recurso escaso.
const knobsCli = args.filter((a) => a.startsWith('--knob=')).map((a) => a.slice(7));
// --escala=minorPentatonic: fijar la escala de la canción. Sin esto, cada corrida cae en la
// que le toque y dos fichas no son comparables — la trampa de "una sola pasada" que ya se
// ha pagado varias veces aquí. Con la escala fija, el A/B mide el KNOB y no la suerte.
const escalaForzada = (args.find((a) => a.startsWith('--escala=')) || '--escala=').split('=')[1] || '';

const FICHA = (genero, seg) => {
  const st = window.state; const STEPS = window.STEPS || 16;
  const barAhora = Math.floor((Number(st.playbackStepCounter) || 0) / STEPS);
  const clips = (window.arrangementState?.clips || []).filter((c) => c.midiClipId && !/^(kick|snare|hihat|clap|tom|perc|drum)/.test(String(c.trackId || '')));
  // Escala MADRE: la melodía puede ir en pentatónica/blues mientras la armonía usa la
  // diatónica completa (un acorde de Do en Mi menor pentatónica no está 'fuera').
  const madre = (nombre) => {
    const n = String(nombre || '');
    if (/^minorPentatonic$|^blues$|^pentatonicMinor$/i.test(n)) return 'minor';
    if (/^majorPentatonic$|^pentatonic$|^pentatonicMajor$/i.test(n)) return 'major';
    return n;
  };
  const escalaDe = (nombreCrudo) => {
    const nombre = madre(nombreCrudo);
    try {
      const base = (typeof window.gradosDeEscala === 'function') ? window.gradosDeEscala(nombre, 'audita') : (window.AUTO_COMPOSER_SCALE_MAP || {})[nombre];
      return Array.isArray(base) && base.length ? base.map((x) => ((x % 12) + 12) % 12) : null;
    } catch (e) { return null; }
  };
  const cancionActual = Number(st.autoComposerSongCounter) || 0;
  const porGenerador = {}; const rancios = []; const fallback = []; const sinDeclarar = new Set();
  const onsets = new Map(); // "bar:step" → [{t,pc}]
  const vocesPorCompas = new Map();
  let notasTotal = 0; let fueraTotal = 0;
  for (const c of clips) {
    const tr = c.__compositionTrace || {}; const mc = window.midiClips?.[c.midiClipId]; const notas = (mc && mc.notes) || [];
    if (!notas.length) continue;
    const t = String(c.trackId || '').toLowerCase();
    // LOS VIRTUALES COMPONEN CON EL GÉNERO BASE (2026-09-07): órbita y sueño reescriben
    // 'orbita'/'sueno' → 'ingravidez' en el estado y la traza lleva ese nombre. Comparar
    // contra el nombre pedido descartaba TODOS sus clips como rancios: la ficha de órbita
    // salía con 0 notas y parecía que no componía nada.
    const generoBase = { orbita: 'ingravidez', sueno: 'ingravidez' }[genero] || genero;
    if (tr.genre && tr.genre !== genero && tr.genre !== generoBase) { rancios.push(t + '@' + c.startBar + ':' + tr.genre); continue; }
    // Solo la canción EN CURSO: la cola de la anterior tiene otra tónica y contamina la
    // cuenta (primera pasada: 9,1 % 'fuera' que eran clips de la canción anterior).
    if (c.__genSong !== undefined && c.__genSong !== null && Number(c.__genSong) !== cancionActual) {
      if (c.startBar >= barAhora) rancios.push(t + '@' + c.startBar + ':cancion' + c.__genSong);   // futuro con canción vieja = rancio de verdad
      continue;
    }
    const gen = tr.generator || '(sin traza)';
    if (!tr.generator || /PreservedMidi|RhythmPattern|BassRootGuarantee/.test(gen)) fallback.push(t + '@' + c.startBar + ':' + gen);
    if (typeof window.getGenreTrackInstrument === 'function' && !window.getGenreTrackInstrument(genero, t) && !/^(bass|lead|instrument|melody)$/.test(t)) sinDeclarar.add(t);
    const esc = escalaDe(tr.scale || st.autoComposerScale); const ton = Number.isFinite(Number(tr.phraseRoot)) ? Number(tr.phraseRoot) + (Number(tr.keyShift) || 0) : Number(st.autoComposerPhraseRoot) + (Number(st.autoComposerKeyShift) || 0);
    const clave = t + '·' + gen; const fila = porGenerador[clave] || (porGenerador[clave] = { pista: t, generador: gen, clips: 0, notas: 0, fuera: 0, peores: [], sumaAlturasClip: 0 });
    fila.clips += 1;
    // Variedad DENTRO del clip: es donde se ve el pedal (11 notas iguales en 2 compases
    // dan 6-7 clases distintas al sumar clips, porque el acorde cambia — y aun así es un
    // pedal). 1,0 = una sola altura por clip.
    fila.sumaAlturasClip += new Set(notas.map((x) => Math.round(x.pitch))).size;
    // MEMORABILIDAD: ¿vuelve la figura? Firma por compás = (paso, altura relativa a la raíz
    // del compás), así una repetición TRANSPUESTA cuenta como repetición. Un tema que se
    // recuerda tiene una parte alta de compases repetidos; una melodía que inventa cada
    // frase, cero. Es lo que separa un hook de una improvisación.
    if (!fila.firmas) fila.firmas = new Map();
    {
      const porBarra = new Map();
      for (const n of notas) {
        const b = Math.floor((Number(n.startStep) || 0) / STEPS);
        const raizB = (mc && Array.isArray(mc.__chordRootPerBar) && Number.isFinite(Number(mc.__chordRootPerBar[Math.min(b, mc.__chordRootPerBar.length - 1)])))
          ? Number(mc.__chordRootPerBar[Math.min(b, mc.__chordRootPerBar.length - 1)]) : 0;
        if (!porBarra.has(b)) porBarra.set(b, []);
        porBarra.get(b).push(((Number(n.startStep) || 0) % STEPS) + ':' + (Math.round(n.pitch) - Math.round(raizB)));
      }
      for (const lista of porBarra.values()) {
        if (lista.length < 2) continue;
        const firma = lista.join(',');
        fila.firmas.set(firma, (fila.firmas.get(firma) || 0) + 1);
      }
    }
    // Raíces por compás con las que se ESCRIBIÓ el clip (midiClip.__chordRootPerBar): el
    // acorde del propio escritor, no el que el arreglo diría ahora. Tríada por grados de la
    // escala madre → separa 'fuera de escala pero nota del acorde' de 'fuera de todo'.
    const raicesClip = (mc && Array.isArray(mc.__chordRootPerBar)) ? mc.__chordRootPerBar : null;
    const triadaDe = (rootMidi) => {
      if (!esc || !Number.isFinite(Number(rootMidi))) return null;
      const grados = esc.slice().sort((a, b) => a - b);
      const rel = ((Math.round(rootMidi) - ton) % 12 + 12) % 12;
      let idx = grados.indexOf(rel);
      if (idx < 0) { let best = 0, d = 99; grados.forEach((g, i) => { const dd = Math.min(Math.abs(g - rel), 12 - Math.abs(g - rel)); if (dd < d) { d = dd; best = i; } }); idx = best; }
      // TÉTRADA, no tríada (2026-09-06): la SÉPTIMA es parte del acorde en casi todo lo que
      // no es rock —un pad con séptima es armonía normal, no una nota fuera—. Contando sólo
      // tres notas, la ficha marcaba como "fuera" séptimas que el motor añade a propósito, y
      // el pad de pop salía al 28 % cuando el material ya estaba corregido. El panel y esta
      // ficha tienen que juzgar con el mismo criterio o cada uno cuenta una historia.
      return [grados[idx], grados[(idx + 2) % grados.length], grados[(idx + 4) % grados.length],
        grados[(idx + 6) % grados.length]];
    };
    for (const n of notas) {
      fila.notas += 1; notasTotal += 1;
      fila.durSuma = (fila.durSuma || 0) + Math.max(1, Number(n.durationSteps) || 1);   // articulación: duración media en pasos (swell vs stab)
      // UN GESTO NO ES UNA ALTURA (2026-09-13). Las notas con `graceMs` son adornos de
      // ARTICULACIÓN —el fall-off de la sección de metales, el cut celta—: un desliz de
      // salida que el instrumento hace al soltar, no una nota de la armonía. El fall-off
      // está escrito a −3 semitonos fijos, así que caía siempre "fuera de escala" y ensuciaba
      // la ficha: el brass de jazz salía al 28 % fuera y el 100 % de esas notas eran sus
      // fall-offs, un idioma CORRECTO. Contarlas invita a "arreglar" lo que está bien, que es
      // el peor fallo que puede tener una vara.
      if (Number(n.graceMs) > 0) { fila.adornos = (fila.adornos || 0) + 1; continue; }
      const pc = ((Math.round(n.pitch) - ton) % 12 + 12) % 12;
      const barRel = Math.floor((Number(n.startStep) || 0) / STEPS);
      const raizCompas = raicesClip ? Number(raicesClip[Math.min(barRel, raicesClip.length - 1)]) : NaN;
      const triada = triadaDe(raizCompas);
      // EL ACORDE CON SU CALIDAD MANDA (2026-09-08, decisión de autoridad, ver band-composer
      // calidadForzadaDeAcorde): si la progresión fuerza dom7/maj7/min7 en ese compás, sus notas
      // reales (la tercera mayor del V7 de salsa, el VI7 del blues) están DENTRO aunque no estén
      // en la escala. Antes se contaban como fuera y acusaban a montunos y comping correctos.
      let acordeReal = triada;
      if (Number.isFinite(raizCompas) && typeof window.calidadForzadaDeAcorde === 'function') {
        const calidadCompas = window.calidadForzadaDeAcorde(raizCompas);
        const relRaiz = ((Math.round(raizCompas) - ton) % 12 + 12) % 12;
        const forma = calidadCompas === 'dom7' ? [0, 4, 7, 10] : calidadCompas === 'maj7' ? [0, 4, 7, 11] : calidadCompas === 'min7' ? [0, 3, 7, 10] : calidadCompas === 'major' ? [0, 4, 7] : calidadCompas === 'minor' ? [0, 3, 7] : null;
        if (forma) acordeReal = forma.map((i) => (relRaiz + i) % 12);
      }
      // BANDA EN BLUES O PENTATÓNICA (2026-09-11, barrido nocturno, decisión del usuario "es idioma: arregla la
      // vara"): funk, soul y hardrock salían al 10-36 % fuera por tocar el IV y el V MAYORES de su progresión de
      // rock sobre una melodía blues. Esa ambigüedad mayor/menor es el blues-rock, no un desafine; la tríada
      // apilada en la madre menor no la conoce. En banda y con estas escalas, las dos terceras del acorde del
      // compás, su quinta y su séptima menor cuentan como notas del acorde.
      const esBandaEnBlues = typeof window.isBandGenre === 'function' && window.isBandGenre(String(st.autoComposerGenre || '').toLowerCase())
        && /blues|pentatonic/i.test(String(tr.scale || st.autoComposerScale || ''));
      if (esBandaEnBlues && Number.isFinite(raizCompas)) {
        const relRaizBanda = ((Math.round(raizCompas) - ton) % 12 + 12) % 12;
        acordeReal = [...new Set([...(acordeReal || []), ...[0, 3, 4, 7, 10].map((i) => (relRaizBanda + i) % 12)])];
      }
      const enAcorde = Array.isArray(acordeReal) && acordeReal.includes(pc);
      if (!enAcorde && esc && !esc.includes(pc)) { fila.fueraDeTodo = (fila.fueraDeTodo || 0) + 1; }
      if (enAcorde && esc && !esc.includes(pc)) { fila.notaDeAcordeFueraDeEscala = (fila.notaDeAcordeFueraDeEscala || 0) + 1; }
      if (Array.isArray(triada) && Number.isFinite(raizCompas)) {
        // ¿coincide la raíz con la que el arreglo diría ahora? (desacuerdo de fuentes)
        try { const a = window.getArrangementDiatonicChord((Number(c.startBar) || 0) + barRel); if (Array.isArray(a) && ((Math.round(a[0]) % 12) + 12) % 12 !== ((Math.round(raizCompas) % 12) + 12) % 12) fila.desacuerdoRaiz = (fila.desacuerdoRaiz || 0) + 1; } catch (e) { /* noop */ }
      }
      if (esc && !esc.includes(pc) && !enAcorde) {
        fila.fuera += 1; fueraTotal += 1;
        if (fila.peores.length < 3) {
          if (!fila.detalle) fila.detalle = { traza: { ...tr, noteHash: undefined }, genRoot: c.__genRoot, genSong: c.__genSong, notas: notas.slice(0, 10).map((x) => x.startStep + ':' + x.pitch).join(' ') };
          // ¿Es nota del ACORDE de ese compás (dominante secundaria, préstamo)? Se anota el
          // acorde canónico del compás y el plan tonal de la traza para no acusar cromatismo legítimo.
          const barAbsN = (Number(c.startBar) || 0) + Math.floor((Number(n.startStep) || 0) / STEPS);
          let acorde = '';
          try { const a = window.getArrangementDiatonicChord(barAbsN); if (Array.isArray(a)) acorde = a.map((x) => ((Math.round(x) % 12) + 12) % 12).join(','); } catch (e) { acorde = '?'; }
          const cal = (typeof window.calidadForzadaDeAcorde === 'function') ? (window.calidadForzadaDeAcorde(Number(tr.chordRootMidi)) || '') : '';
          fila.peores.push(c.startBar + '@' + n.startStep + ':' + n.pitch + (n.__origen ? '~' + n.__origen : '') + '/' + ton + (tr.scale || st.autoComposerScale) + ' raizCompas' + (Number.isFinite(raizCompas) ? raizCompas : '?') + (enAcorde ? '(acorde)' : '') + ' ahora[' + acorde + ']' + (cal ? cal : '') + (tr.tonalPlan ? ' plan:' + tr.tonalPlan : ''));
        }
      }
      const barAbs = (Number(c.startBar) || 0) + Math.floor((Number(n.startStep) || 0) / STEPS);
      if (!fila.alturas) { fila.alturas = new Set(); fila.clases = new Set(); fila.pasos = new Set(); fila.intervalos = new Set(); fila.compases = new Set(); fila.previa = null; }
      fila.alturas.add(Math.round(n.pitch));
      fila.clases.add(((Math.round(n.pitch) % 12) + 12) % 12);
      fila.pasos.add((Number(n.startStep) || 0) % STEPS);
      fila.compases.add(barAbs);
      if (fila.previa !== null) fila.intervalos.add(Math.round(n.pitch) - fila.previa);
      fila.previa = Math.round(n.pitch);
      const k = barAbs + ':' + ((Number(n.startStep) || 0) % STEPS);
      if (!onsets.has(k)) onsets.set(k, []); onsets.get(k).push({ t, micro: Number(n.microShift) || 0, pc: ((Math.round(n.pitch) % 12) + 12) % 12, pitch: Math.round(n.pitch), gen: String(fila.generador || "?"), clip: String(c.id || c.midiClipId || '?') });
      if (!vocesPorCompas.has(barAbs)) vocesPorCompas.set(barAbs, new Set()); vocesPorCompas.get(barAbs).add(t);
    }
  }
  // NOTAS QUE SE SALEN DE SU CLIP: startStep por encima de midiClip.length. Suenan en un
  // compás que ya pertenece al clip siguiente, y ahí chocan con SU acorde — es la causa que
  // quedaba por cerrar de los "racimos" del stab: el golpe traía seis notas de dos clips
  // distintos sin que sus rangos declarados se solaparan.
  const desbordes = {};
  for (const c of clips) {
    const midi = (window.midiClips || {})[c.midiClipId];
    if (!midi || !Array.isArray(midi.notes) || !midi.notes.length) continue;
    // Lo que el clip OCUPA en el arreglo es `durationBars`; `midi.length` es sólo cuánto
    // contenido trae. Una nota con startStep más allá de durationBars*STEPS suena en un
    // compás que ya pertenece al clip siguiente de la misma pista: dos stabs a la vez.
    const largoMidi = Math.round(Number(midi.length) || 0);
    const largoArreglo = Math.round((Number(c.durationBars) || 0) * STEPS);
    const largo = (largoArreglo > 0 && largoMidi > 0) ? Math.min(largoArreglo, largoMidi)
      : (largoArreglo > 0 ? largoArreglo : largoMidi);
    if (largo <= 0) continue;
    const fuera = midi.notes.filter((n) => (Math.round(Number(n.startStep) || 0)) >= largo).length;
    if (fuera) {
      const t = String(c.trackId || '?');
      if (!desbordes[t]) desbordes[t] = { notas: 0, clips: 0, peor: 0 };
      desbordes[t].notas += fuera;
      desbordes[t].clips += 1;
      const maxPaso = Math.max(...midi.notes.map((n) => Math.round(Number(n.startStep) || 0)));
      desbordes[t].peor = Math.max(desbordes[t].peor, maxPaso - largo + 1);
    }
  }

  // REGISTRO POR PISTA (2026-09-11, "¿violines o violas?" en celta): dónde vive de verdad cada voz — mediana,
  // extremos y cuántas notas caen bajo 62 (la cuerda de Sol del violín, que suena oscura, casi a viola). Solo la
  // canción en curso, igual que el resto de la ficha, y con el banco que SUENA en el canal.
  const registroPorPista = {};
  {
    const alturasPorPista = new Map();
    for (const c of clips) {
      if (c.__genSong !== undefined && c.__genSong !== null && Number(c.__genSong) !== cancionActual) continue;
      const midi = (window.midiClips || {})[c.midiClipId];
      if (!midi || !Array.isArray(midi.notes)) continue;
      const pista = String(c.trackId || '').toLowerCase();
      if (!pista || /kick|snare|hihat|clap|perc|drum|tom|crash|ride/.test(pista)) continue;
      if (!alturasPorPista.has(pista)) alturasPorPista.set(pista, []);
      for (const nota of midi.notes) if (Number.isFinite(Number(nota.pitch))) alturasPorPista.get(pista).push(Math.round(Number(nota.pitch)));
    }
    for (const [pista, alturas] of alturasPorPista) {
      if (!alturas.length) continue;
      const ordenadas = alturas.slice().sort((a, b) => a - b);
      registroPorPista[pista] = {
        notas: ordenadas.length,
        mediana: ordenadas[Math.floor(ordenadas.length / 2)],
        minima: ordenadas[0],
        maxima: ordenadas[ordenadas.length - 1],
        bajo62: +(100 * ordenadas.filter((altura) => altura < 62).length / ordenadas.length).toFixed(1),
        banco: String(((st.channels || {})[pista] || {}).instrument || ''),
      };
    }
  }

  // VOLCADO CRUDO de los clips de la pista con más racimos: startBar / durationBars /
  // length del MIDI / rango real de compases que ocupan sus notas. Cinco hipótesis se
  // cayeron por deducir esto en vez de mirarlo.
  const volcadoClips = [];
  {
    const pistaCaliente = String(window.__PISTA_VOLCADO || 'synth_stab');   // --knob=__PISTA_VOLCADO=bass (o 'bass|guitar_rhythm')
    // Varias pistas a la vez (2026-09-11): para comparar la raíz ESCRITA del bajo con la de la guitarra en la MISMA
    // canción hacía falta volcarlas juntas — dos fichas son dos canciones distintas.
    const pistasDelVolcado = pistaCaliente.split('|').map((pista) => pista.trim()).filter(Boolean);
    for (const c of clips) {
      if (!pistasDelVolcado.some((pista) => String(c.trackId || '').includes(pista))) continue;
      const midi = (window.midiClips || {})[c.midiClipId];
      const pasos = (midi && Array.isArray(midi.notes)) ? midi.notes.map((x) => Math.round(Number(x.startStep) || 0)) : [];
      const desde = Number(c.startBar) || 0;
      volcadoClips.push(String(c.id || '?').slice(0, 6)
        + '@' + String(c.trackId) + (c.origin ? ' origin=' + c.origin : ' SIN-ORIGIN') + (c.__autoDjManaged ? ' motor' : ' NO-motor') + ' bar' + desde + ' dur' + (c.durationBars === undefined ? 'UNDEF' : c.durationBars)
        + ' len' + (midi ? midi.length : 'sinMidi')
        + ' notas' + pasos.length
        // ALTURAS EXTREMAS DEL CLIP (2026-09-11, celta: la flauta bajaba de su banco y la ficha solo daba el
        // mínimo de la pista entera, sin decir qué clip ni qué generador lo escribió).
        + ' alt' + ((midi && Array.isArray(midi.notes) && midi.notes.length)
          ? Math.min(...midi.notes.map((x) => Math.round(Number(x.pitch)))) + '-' + Math.max(...midi.notes.map((x) => Math.round(Number(x.pitch))))
          : '-')
        + ((window.__ALTURA_BAJO_VOLCADO && midi && Array.isArray(midi.notes))
          ? ' bajas[' + midi.notes.filter((x) => Number(x.pitch) < Number(window.__ALTURA_BAJO_VOLCADO)).slice(0, 6)
            .map((x) => x.startStep + ':' + midi.notes.filter((y) => y.startStep === x.startStep).map((y) => y.pitch).join('+')).join(' ') + ']'
          : '')
        + ' compases' + (pasos.length ? (desde + Math.floor(Math.min(...pasos) / STEPS)) + '-' + (desde + Math.floor(Math.max(...pasos) / STEPS)) : '-')
        // RAÍZ ESCRITA vs RAÍZ DEL ARREGLO HOY, compás a compás (2026-09-07): el contador
        // desacRaiz decía cuántas notas discrepaban pero no de qué a qué; esto lo enseña.
        + ' raices[' + ((midi && Array.isArray(midi.__chordRootPerBar)) ? midi.__chordRootPerBar.map((r, i) => {
          let arreglo = '?';
          try { const a = window.getArrangementDiatonicChord(desde + i); arreglo = Array.isArray(a) ? Math.round(a[0]) : '?'; } catch (e) { arreglo = '!'; }
          return Math.round(Number(r)) + (Math.round(Number(r)) % 12 === Number(arreglo) % 12 ? '' : '≠' + arreglo);
        }).join(',') : '-') + ']'
        + ' escrito@' + String((c.__compositionTrace || {}).writtenAtBar ?? '?') + ' cancion' + String(c.__genSong ?? '?')
        + ' tonicaTraza' + String((c.__compositionTrace || {}).phraseRoot ?? '?') + '/' + String((c.__compositionTrace || {}).macroBaseRoot ?? '?')
        + ' plan' + String((c.__compositionTrace || {}).tonalPlan || '-')
        + ' gen=' + String((c.__compositionTrace || {}).generator || '?') + ' raizClip' + String((c.__compositionTrace || {}).chordRootMidi ?? '?')
        + ' keyShift' + String((c.__compositionTrace || {}).keyShift ?? '?') + ' seccion=' + String((c.__compositionTrace || {}).section || '?')
        + ' transp' + String((c.__compositionTrace || {}).transpuestoPorModulacion ?? 0));
    }
  }

  // CLIPS SOLAPADOS: dos clips de la MISMA pista ocupando el mismo compás. Es la causa
  // real de los "racimos" del stab (2026-09-04): el golpe traía SEIS notas de dos clips
  // —un acorde sobre 65 y otro sobre 63—, y sus voces chocaban a semitono (67 contra 68).
  // No es un voicing que se muerda: es material duplicado sonando a la vez.
  const solapes = {};
  {
    const porPista = new Map();
    for (const c of clips) {
      const t = String(c.trackId || '?');
      const midi = (window.midiClips || {})[c.midiClipId];
      if (!midi) continue;
      // La duración que OCUPA el clip en el arreglo es `durationBars`, no la longitud del
      // contenido MIDI: un clip puede declarar 8 compases y traer 2 de notas (el resto lo
      // rellena el motor). Midiendo con `midi.length` los solapes reales quedaban invisibles
      // — seis clips de stab sonando en el mismo golpe y el detector decía "ninguno".
      const compases = Math.max(1, Math.round(Number(c.durationBars) || (Number(midi.length) || 0) / STEPS) || 1);
      const desde = Number(c.startBar) || 0;
      if (!porPista.has(t)) porPista.set(t, []);
      porPista.get(t).push({ desde, hasta: desde + compases - 1 });
    }
    for (const [pista, tramos] of porPista) {
      let n = 0;
      for (let i = 0; i < tramos.length; i += 1) {
        for (let j = i + 1; j < tramos.length; j += 1) {
          if (tramos[i].desde <= tramos[j].hasta && tramos[j].desde <= tramos[i].hasta) n += 1;
        }
      }
      if (n) solapes[pista] = n;
    }
  }

  const choques = {}; let onsetsPares = 0;
  const choquesSonando = {}; let onsetsParesSonando = 0;
  // RACIMOS: semitonos simultáneos DENTRO de la misma pista (2026-09-04). El detector de
  // choques de arriba salta el caso `a.t === b.t` a propósito —mide el roce ENTRE voces—,
  // así que un acorde que se muerde a sí mismo pasaba invisible. Lo oyó el usuario antes que
  // ninguna sonda: en un stab de órgano, 72 y 73 sonando a la vez. Un semitono entre dos
  // pistas es roce (a veces buscado); dentro de un mismo acorde es un voicing roto.
  const choquesDetalle = {};
  // CHOQUES DEL BAJO: en qué paso del compás y contra qué acorde (2026-09-11, soul/blues/gospel con 15-34 choques
  // bajo×acompañamiento por ficha). Distingue la aproximación idiomática (bajo fuera del acorde, al final del
  // compás) de un bajo desincronizado de la banda (bajo en su acorde y la otra voz fuera, o viceversa en el paso 0).
  const choquesDelBajo = {};
  const racimos = {}; const racimoEjemplos = {};
  for (const [k, lista] of onsets.entries()) {
    for (let i = 0; i < lista.length; i += 1) for (let j = i + 1; j < lista.length; j += 1) {
      const a = lista[i], b = lista[j];
      const d = Math.abs(a.pc - b.pc); const dist = Math.min(d, 12 - d);
      if (a.t === b.t) {
        // UN RACIMO SE MIDE EN ALTURAS, NO EN CLASES (2026-09-05). Comparando clases, dos
        // notas separadas por una SÉPTIMA MAYOR (11 semitonos) o una novena menor (13) daban
        // "distancia 1" y entraban como racimo: 60 y 71 en un maj7 es armonía normal, no un
        // acorde mordiéndose. Parte de los racimos que perseguí durante horas eran esto —el
        // panel, que compara alturas reales, siempre midió bien y daba cifras más bajas.
        // Y con el MISMO desplazamiento fino: un mordente se escribe en el paso de su nota
        // y suena medio paso después (microShift), así que no compite con ella. Sin esto, el
        // lead de balkan salía con 15 "racimos" siendo monofónico — eran sus adornos.
        if (Math.abs(a.pitch - b.pitch) === 1 && (a.micro || 0) === (b.micro || 0)) {
          racimos[a.t] = (racimos[a.t] || 0) + 1;
          // Un ejemplo con las alturas REALES y quién las escribió: sin eso, el conteo dice
          // que algo muerde pero no qué, y se acaba adivinando (dos arreglos fallidos así).
          if (!racimoEjemplos[a.t]) racimoEjemplos[a.t] = [];
          if (racimoEjemplos[a.t].length < 4) {
            // El golpe ENTERO, no solo el par: un semitono dentro de un acorde se entiende
            // viendo las demás voces. Y el id del clip de cada nota, porque "mismo clip"
            // frente a "dos clips pisándose" son dos bugs distintos.
            racimoEjemplos[a.t].push(a.pitch + '+' + b.pitch + '@' + (a.gen || '?')
              // SÓLO las voces de ESA pista: pintar el golpe entero mezclaba el bajo y los
              // acordes, y me hizo perseguir durante horas un solape de clips que no existía.
              + ' golpe[' + lista.filter((x) => x.t === a.t).map((x) => x.pitch).sort((p, q) => p - q).join(',') + ']'
              + ' clips{' + [...new Set(lista.filter((x) => x.t === a.t).map((x) => String(x.clip).slice(0, 6)))].join('|') + '}'
              + ' ' + k);
          }
        }
        continue;
      }
      onsetsPares += 1;
      // LO QUE SUENA, NO LO QUE SE ESCRIBE (2026-09-11, validación de bossanova con violão y piano alternando por
      // sección): la puerta de sección baja el fader de la pista que descansa pero su clip sigue compuesto, y el
      // conteo de choques la seguía acusando — 87 choques guitarra×keys con la guitarra muda. Se lleva además la
      // cuenta con las dos pistas por encima de 0,05 de fader en el momento de la ficha.
      const faderDePista = (pista) => Number(((st.channels || {})[pista] || {}).volume);
      const suenanLasDos = faderDePista(a.t) > 0.05 && faderDePista(b.t) > 0.05;
      if (suenanLasDos) onsetsParesSonando += 1;
      if (dist === 1) {
        const par = [a.t, b.t].sort().join('×'); choques[par] = (choques[par] || 0) + 1;
        if (suenanLasDos) choquesSonando[par] = (choquesSonando[par] || 0) + 1;
        // QUÉ ALTURAS CHOCAN (2026-09-07): el par de pistas no basta para saber qué voz sobra.
        const clave = par + ':' + [a.t + '=' + a.pitch, b.t + '=' + b.pitch].sort().join('/');
        choquesDetalle[clave] = (choquesDetalle[clave] || 0) + 1;
        if (a.t === 'bass' || b.t === 'bass') {
          const [compasDelChoque, pasoDelChoque] = String(k).split(':').map(Number);
          let clasesDelAcorde = null;
          try {
            const acorde = window.getArrangementDiatonicChord(compasDelChoque);
            clasesDelAcorde = Array.isArray(acorde) ? acorde.map((altura) => ((Math.round(altura) % 12) + 12) % 12) : null;
          } catch (e) { clasesDelAcorde = null; }
          const notaDelBajo = a.t === 'bass' ? a : b;
          const notaDeLaOtra = a.t === 'bass' ? b : a;
          const cuenta = choquesDelBajo[par] || (choquesDelBajo[par] = { pasos: {}, bajoFueraDelAcorde: 0, otraFueraDelAcorde: 0, ambasEnElAcorde: 0, sinAcorde: 0 });
          cuenta.pasos[pasoDelChoque] = (cuenta.pasos[pasoDelChoque] || 0) + 1;
          if (!clasesDelAcorde) cuenta.sinAcorde += 1;
          else if (!clasesDelAcorde.includes(notaDelBajo.pc)) cuenta.bajoFueraDelAcorde += 1;
          else if (!clasesDelAcorde.includes(notaDeLaOtra.pc)) cuenta.otraFueraDelAcorde += 1;
          else cuenta.ambasEnElAcorde += 1;
        }
      }
    }
  }
  // MOVIMIENTO y MEMORABILIDAD por pista. El % de notas fuera de escala mide corrección;
  // esto mide lo que el oído llama "plano" (poca variedad) y "no se me queda" (nada vuelve).
  let movTotal = { notas: 0, alturas: 0, intervalos: 0, pasos: 0 };
  for (const f of Object.values(porGenerador)) {
    const nCompases = f.compases ? f.compases.size : 0;
    f.notasPorCompas = nCompases ? Number((f.notas / nCompases).toFixed(1)) : 0;
    f.alturasDistintas = f.alturas ? f.alturas.size : 0;
    f.clasesDistintas = f.clases ? f.clases.size : 0;
    f.pasosDistintos = f.pasos ? f.pasos.size : 0;
    f.intervalosDistintos = f.intervalos ? f.intervalos.size : 0;
    f.alturasPorClip = f.clips ? Number((f.sumaAlturasClip / f.clips).toFixed(1)) : 0;
    if (f.firmas) {
      let barras = 0; let repetidas = 0;
      for (const veces of f.firmas.values()) { barras += veces; if (veces > 1) repetidas += veces - 1; }
      f.barrasConFigura = barras; f.figurasDistintas = f.firmas.size;
      f.repeticion = barras ? Number((repetidas / barras).toFixed(2)) : 0;
      delete f.firmas;
    }
    movTotal.notas += f.notas; movTotal.alturas += f.alturasDistintas;
    movTotal.intervalos += f.intervalosDistintos; movTotal.pasos += f.pasosDistintos;
    delete f.alturas; delete f.clases; delete f.pasos; delete f.intervalos; delete f.compases; delete f.previa;
  }
  const vocesLista = [...vocesPorCompas.values()].map((s) => s.size);
  const faders = {}; for (const [id, ch] of Object.entries(st.channels || {})) { const v = Number(ch && ch.volume); if (Number.isFinite(v)) faders[id] = Number(v.toFixed(2)); }
  const receta = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
  return {
    genero, segundos: seg, compasAhora: barAhora, cancion: cancionActual, fase: st.autoComposerMacroPhase,
    cara: receta && receta.name, progresionReceta: receta && receta.progression,
    tonica: st.autoComposerPhraseRoot, keyShift: st.autoComposerKeyShift || 0, escala: st.autoComposerScale,
    progresionCongelada: st.__progresionCongeladaCancion && st.__progresionCongeladaCancion.grados,
    movimiento: movTotal, notas: notasTotal, fueraDeEscala: fueraTotal, pctFuera: Number((100 * fueraTotal / Math.max(1, notasTotal)).toFixed(1)),
    porGenerador: Object.values(porGenerador).sort((a, b) => b.fuera - a.fuera),
    choquesSemitono: Object.entries(choques).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([par, n]) => par + ':' + n), onsetsPares,
    choquesSonando: Object.entries(choquesSonando).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([par, n]) => par + ':' + n), onsetsParesSonando,
    notasFueraDeSuClip: Object.entries(desbordes).sort((a, b) => b[1].notas - a[1].notas)
      .map(([p, d]) => p + ':' + d.notas + ' notas en ' + d.clips + ' clips (hasta +' + d.peor + ' pasos)'),
    volcadoClips,
    graveDelegado: (typeof window.elGraveLoLlevaElSintetico === 'function') ? String(window.elGraveLoLlevaElSintetico('bass')) : 'sin-funcion',
    quienSeSale: Object.entries(window.__QUIEN_SE_SALE || {}).slice(0,5).map(([k,v])=>k+' :: '+v),
    pilasDelRacimo: (window.__PILAS_DEL_RACIMO || []),
    racimosPorGenerador: Object.entries(window.__RACIMOS_POR_GENERADOR || {}).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>k+':'+v),
    clipsSolapados: Object.entries(solapes).sort((a, b) => b[1] - a[1]).map(([p, n]) => p + ':' + n),
    racimos: Object.entries(racimos).sort((a, b) => b[1] - a[1]).map(([pista, n]) => pista + ':' + n
      + (racimoEjemplos[pista] ? ' (' + [...new Set(racimoEjemplos[pista])].join(' ') + ')' : '')),
    vocesPorCompas: vocesLista.length ? Number((vocesLista.reduce((a, b) => a + b, 0) / vocesLista.length).toFixed(1)) : 0, vocesMax: Math.max(0, ...vocesLista),
    // VOCES QUE SUENAN (2026-09-09): la métrica de arriba cuenta pistas COMPUESTAS por compás aunque
    // estén a fader 0 — así se acusó a fusión de "5,9 pistas" cuando sonaban 4 melódicas + bajo. Esta
    // cuenta solo las pistas con fader > 0,05 en el momento de la ficha.
    vocesSonando: (() => { const fad = (st.channels || {}); const lista = [...vocesPorCompas.values()].map((s) => [...s].filter((t) => Number((fad[t] || {}).volume) > 0.05).length); return lista.length ? Number((lista.reduce((a, b) => a + b, 0) / lista.length).toFixed(1)) : 0; })(),
    // PISTAS QUE COMPONEN Y NO SUENAN: notas escritas para un canal cuyo fader está a cero.
    // No siempre es un defecto —la orquestación por secciones baja capas a propósito—, pero
    // una pista que NUNCA sube es trabajo tirado: se compone, se guarda y no llega al aire.
    componenYNoSuenan: Object.values(porGenerador)
      .filter((f) => f.notas > 0 && Number(faders[f.pista]) === 0)
      .sort((a, b) => b.notas - a.notas)
      .map((f) => f.pista + ':' + f.notas + 'n/' + f.clips + 'clips [' + (f.generador || '?') + ']'),
    sinDeclarar: [...sinDeclarar], fallback: fallback.slice(0, 10), rancios: rancios.slice(0, 10), faders,
    tonicaLog: window.__TONICA_LOG || [],
    armonia: (() => { try { return {
      gradosVivos: (typeof window.gradosArmonicosVivos === 'function') ? window.gradosArmonicosVivos('audita') : null,
      madre: (typeof window.gradosParaJuzgarAfinacion === 'function') ? window.gradosParaJuzgarAfinacion('audita') : null,
      escalaIntervalos: (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null,
      bandSection: st.autoComposerBandSection || null,
      calidades: st.autoComposerBandChordQualities || null,
      escala: st.autoComposerScale, tonica: st.autoComposerPhraseRoot, keyShift: st.autoComposerKeyShift,
    }; } catch (e) { return { error: String(e) }; } })(),
    choquesDetalle: Object.entries(choquesDetalle).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => k + ' ×' + v),
    choquesDelBajo,
    registroPorPista,
  };
};

(async () => {
  const srv = await server(); const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 0, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'] });
  fs.mkdirSync(path.join(ROOT, 'reportes', 'audita'), { recursive: true });
  for (const genero of generos) {
    const p = await b.newPage();
    await p.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle2', timeout: 90000 });
    await new Promise((r) => setTimeout(r, 4000));
    await p.evaluate(async (g, cara, knobs, escala) => {
      for (const crudo of (knobs || [])) {
        const corte = String(crudo).indexOf('=');
        if (corte <= 0) continue;
        const nombre = String(crudo).slice(0, corte).trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(nombre)) continue;
        const bruto = String(crudo).slice(corte + 1);
        window[nombre] = bruto === 'true' ? true : bruto === 'false' ? false
          : (bruto !== '' && Number.isFinite(Number(bruto)) ? Number(bruto) : bruto);
      }
      // VIGÍA DE RACIMOS (--knob=__VIGIA_RACIMOS=true). Cazó los tres plegados de registro
      // que mordían los acordes del stab, después de que fallaran DOS métodos peores, y por
      // eso se queda aquí en vez de borrarse:
      //   1. Sondas dentro del motor: hay que ponerlas en un punto concreto del pipeline, y
      //      el clip resultó no pasar por el punto elegido. Dos rondas perdidas diciendo "—".
      //   2. Contar racimos antes y después de cada post-proceso: dice en qué TRAMO ocurre,
      //      pero los once que instrumenté dieron cero — el daño estaba en otra rama.
      //   3. Lo que funcionó: interceptar la ESCRITURA de `pitch` nota a nota con un setter
      //      y volcar la pila de llamadas en el instante exacto en que un pitch aterriza a
      //      semitono de otra voz del mismo golpe. Da archivo y línea a la primera:
      //      "pitch->65 choca con 64 :: aplicarPliegueRegistroLead (…:7186)".
      // La lección general: para un defecto que aparece "en algún sitio" de un pipeline
      // largo, no se bisecta el pipeline — se vigila el DATO y se pregunta quién lo tocó.
      // VIGÍA DE REGISTRO (--knob=__VIGIA_REGISTRO=true): captura la pila en el instante en
      // que un pitch se pone POR ENCIMA del techo declarado para esa pista en
      // REGISTRO_POR_GENERO_Y_ATRIL. El panel detectó que las pistas se salen 2-4 semitonos
      // de forma sistemática y siempre por arriba; el plegado de registro las mete dentro,
      // así que alguien las mueve DESPUÉS. Misma técnica que cazó los tres plegados del stab.
      if (window.__VIGIA_REGISTRO) {
        window.__QUIEN_SE_SALE = {};
        const techoDe = (pista) => {
          try {
            const tabla = window.REGISTRO_POR_GENERO_Y_ATRIL;
            const fila = tabla && tabla[String((window.state || {}).autoComposerGenre || '').toLowerCase()];
            const franja = fila && fila[pista];
            return (Array.isArray(franja) && Number.isFinite(franja[1])) ? franja[1] : null;
          } catch (e) { return null; }
        };
        const original = window.refreshAutoDjManagedClipMidi;
        window.refreshAutoDjManagedClipMidi = function (clip) {
          const resultado = original.apply(this, arguments);
          try {
            const pista = String((clip && clip.trackId) || '');
            const techo = techoDe(pista);
            const mc = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
            if (techo && mc && Array.isArray(mc.notes)) {
              for (const nota of mc.notes) {
                if (!nota.__vigiladaReg) {
                  let altura = nota.pitch;
                  Object.defineProperty(nota, 'pitch', {
                    configurable: true,
                    get() { return altura; },
                    set(nueva) {
                      altura = nueva;
                      if (nueva > techo && Object.keys(window.__QUIEN_SE_SALE).length < 6) {
                        const pila = String(new Error('x').stack || '').split('\n').slice(1, 6)
                          .map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '')).join(' <- ');
                        window.__QUIEN_SE_SALE[pista + ' →' + nueva + ' (techo ' + techo + ')'] = pila;
                      }
                    },
                  });
                  nota.__vigiladaReg = true;
                }
              }
            }
          } catch (e) { /* la sonda nunca rompe */ }
          return resultado;
        };
      }
      if (window.__VIGIA_RACIMOS) {
        const original = window.refreshAutoDjManagedClipMidi;
        window.__RACIMOS_POR_GENERADOR = {};
        const cuentaRacimos = (clip) => {
          try {
            const mc = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
            if (!mc || !Array.isArray(mc.notes)) return 0;
            const porPaso = new Map();
            for (const nota of mc.notes) {
              const paso = Math.round(Number(nota.startStep) || 0);
              if (!porPaso.has(paso)) porPaso.set(paso, []);
              porPaso.get(paso).push(Math.round(Number(nota.pitch) || 0));
            }
            let total = 0;
            for (const alturas of porPaso.values()) {
              const ord = alturas.slice().sort((a, b) => a - b);
              for (let i = 1; i < ord.length; i += 1) if (ord[i] - ord[i - 1] === 1) total += 1;
            }
            return total;
          } catch (e) { return 0; }
        };
        // PILA DE LLAMADAS EN EL MOMENTO EXACTO (--vigia): interceptar la ESCRITURA de
        // `notes` en los clips MIDI de la pista vigilada es la única forma de saber QUIÉN
        // mete el racimo. Contar antes/después de cada paso ya falló: dice en qué tramo pasa,
        // no qué línea lo hace, y el stab resultó no pasar por los tramos instrumentados.
        window.__PILAS_DEL_RACIMO = [];
        const muerde = (notas) => {
          if (!Array.isArray(notas)) return false;
          const porPaso = new Map();
          for (const nota of notas) {
            if (!nota || !Number.isFinite(Number(nota.pitch))) continue;
            const paso = Math.round(Number(nota.startStep) || 0);
            if (!porPaso.has(paso)) porPaso.set(paso, []);
            porPaso.get(paso).push(Math.round(Number(nota.pitch)));
          }
          for (const alturas of porPaso.values()) {
            const ord = alturas.slice().sort((a, b) => a - b);
            for (let i = 1; i < ord.length; i += 1) if (ord[i] - ord[i - 1] === 1) return true;
          }
          return false;
        };
        // Y TAMBIÉN LA MUTACIÓN IN-PLACE: la primera versión sólo veía `midiClip.notes = […]`
        // y salió vacía teniendo racimos delante. Nadie reasigna el array: alguien CAMBIA el
        // pitch de notas ya escritas, que es la firma de un plegado de registro nota a nota.
        window.__vigilarNotas = (notas) => {
          if (!Array.isArray(notas)) return;
          for (const nota of notas) {
            if (!nota || nota.__vigilada) continue;
            let altura = nota.pitch;
            Object.defineProperty(nota, 'pitch', {
              configurable: true,
              get() { return altura; },
              set(nueva) {
                altura = nueva;
                if (window.__PILAS_DEL_RACIMO.length >= 3) return;
                const paso = Math.round(Number(nota.startStep) || 0);
                const vecinas = notas.filter((otra) => otra !== nota
                  && Math.round(Number(otra.startStep) || 0) === paso
                  && Math.abs(Number(otra.pitch) - Number(nueva)) === 1);
                if (vecinas.length) {
                  const pila = String(new Error('racimo').stack || '').split('\n').slice(1, 8)
                    .map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '')).join(' <- ');
                  window.__PILAS_DEL_RACIMO.push('pitch->' + nueva + ' choca con ' + vecinas[0].pitch + ' :: ' + pila);
                }
              },
            });
            nota.__vigilada = true;
          }
        };
        window.__vigilarMidi = (idMidi) => {
          const mc = (window.midiClips || {})[idMidi];
          if (!mc || mc.__vigilado) return;
          let valor = mc.notes;
          Object.defineProperty(mc, 'notes', {
            configurable: true,
            get() { return valor; },
            set(nuevas) {
              const antesMordia = muerde(valor);
              valor = nuevas;
              window.__vigilarNotas(nuevas);
              if (!antesMordia && muerde(nuevas) && window.__PILAS_DEL_RACIMO.length < 3) {
                const pila = String(new Error('racimo').stack || '').split('\n').slice(1, 7)
                  .map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '')).join(' <- ');
                window.__PILAS_DEL_RACIMO.push(pila);
              }
            },
          });
          window.__vigilarNotas(valor);
          mc.__vigilado = true;
        };
        window.refreshAutoDjManagedClipMidi = function (clip) {
          try {
            if (clip && /stab/.test(String(clip.trackId || '')) && clip.midiClipId) window.__vigilarMidi(clip.midiClipId);
          } catch (e) { /* la sonda nunca rompe */ }
          const antes = cuentaRacimos(clip);
          const resultado = original.apply(this, arguments);
          const despues = cuentaRacimos(clip);
          if (despues > 0) {
            const traza = (clip && clip.__compositionTrace) || {};
            const firma = String(traza.generator || '?') + '@' + String((clip && clip.trackId) || '?')
              + (despues > antes ? ' [lo mete ESTA pasada]' : ' [ya venía mordido]');
            window.__RACIMOS_POR_GENERADOR[firma] = (window.__RACIMOS_POR_GENERADOR[firma] || 0) + 1;
          }
          return resultado;
        };
      }
      // GRABADOR DE TÓNICA (2026-09-07): cada escritura de state.autoComposerPhraseRoot y de
      // autoComposerSongCounter con su compás y su pila — para ver quién mueve la tónica
      // justo después del cambio de canción (los clips salían con la tónica anterior).
      window.__TONICA_LOG = [];
      const compasAhora = () => Math.floor((Number(window.state.playbackStepCounter) || 0) / (window.STEPS || 16));
      const grabar = (campo) => {
        let valor = window.state[campo];
        Object.defineProperty(window.state, campo, {
          configurable: true, enumerable: true,
          get() { return valor; },
          set(nuevo) {
            if (nuevo !== valor && window.__TONICA_LOG.length < 60) {
              const pila = String(new Error('t').stack || '').split('\n').slice(2, 6)
                .map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '').replace(/\?.*$/, '')).join(' <- ');
              window.__TONICA_LOG.push({ compas: compasAhora(), campo, de: valor, a: nuevo, pila });
            }
            valor = nuevo;
          },
        });
      };
      grabar('autoComposerPhraseRoot'); grabar('autoComposerSongCounter'); grabar('autoComposerKeyShift');
      if (cara) window.__forceSongRecipe = cara;   // --cara=breaks-psicodelicos: reproducir una cara concreta
      if (escala) {
        // El motor resortea la escala en cada canción: se re-fija a cada poco para que la
        // ficha entera transcurra en la escala pedida.
        window.state.autoComposerScale = escala;
        setInterval(() => { try { window.state.autoComposerScale = escala; } catch (e) { /* nada */ } }, 500);
      }
      document.getElementById('playBtn')?.click(); await new Promise((r) => setTimeout(r, 800));
      if (!window.state.autoComposerEnabled) document.getElementById('autoDjHeaderBtn')?.click(); await new Promise((r) => setTimeout(r, 800));
      const sel = document.querySelector('select#autoDjGenreUnified'); if (sel) { sel.value = g; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      window.state.autoComposerGenreManualLock = true; window.state.autoComposerLockedGenre = g;
      // LA CARA PEDIDA SOBREVIVE AL ARRANQUE (2026-09-11, fichas de validación de escalas: 9 de 11 caras forzadas
      // salieron con otra). El forzado se ponía ANTES de cambiar de género, y el arranque sortea DOS canciones
      // seguidas (aplicar género + encender el AutoDJ): la primera consumía la cara y la segunda sorteaba.
      // Se re-fija hasta que la receta viva sea la pedida, con tope de 20 s.
      if (cara) {
        const inicioForzado = Date.now();
        const reforzar = setInterval(() => {
          const receta = window.state.autoComposerSongRecipe;
          if ((receta && receta.name === cara) || Date.now() - inicioForzado > 20000) { clearInterval(reforzar); return; }
          window.__forceSongRecipe = cara;
          if (typeof window.rerollAutoComposerSongVariation === 'function' && receta && receta.name !== cara) {
            try { window.rerollAutoComposerSongVariation(); } catch (e) { /* la ficha sigue con lo que haya */ }
          }
        }, 1500);
      }
    }, genero, caraForzada, knobsCli, escalaForzada);
    await new Promise((r) => setTimeout(r, seg * 1000));
    const ficha = await p.evaluate(FICHA, genero, seg);
    const salida = path.join(ROOT, 'reportes', 'audita', genero + '.json');
    fs.writeFileSync(salida, JSON.stringify(ficha, null, 1));
    if (soloJson) console.log(JSON.stringify(ficha)); else {
      console.log(`\n  FICHA · ${genero} · cara ${ficha.cara || '?'} (${ficha.progresionReceta || '-'}) · tónica ${ficha.tonica}+${ficha.keyShift} ${ficha.escala} · fase ${ficha.fase} · compás ${ficha.compasAhora}`);
      console.log(`  progresión congelada: ${JSON.stringify(ficha.progresionCongelada)} · voces/compás compuestas ${ficha.vocesPorCompas} · SONANDO ${ficha.vocesSonando}`);
      console.log(`  notas ${ficha.notas} · fuera de escala ${ficha.fueraDeEscala} (${ficha.pctFuera} %) · voces/compás ${ficha.vocesPorCompas} (máx ${ficha.vocesMax})`);
      for (const f of ficha.porGenerador) { if (args.includes('--detalle') && f.detalle) console.log('      detalle ' + f.pista + ': ' + JSON.stringify(f.detalle)); }
      for (const f of ficha.porGenerador) console.log(`    ${f.pista.padEnd(14)} ${f.generador.padEnd(26)} clips ${String(f.clips).padStart(2)} notas ${String(f.notas).padStart(4)} fuera ${String(f.fuera).padStart(3)} · n/c ${String(f.notasPorCompas).padStart(4)} alt ${String(f.alturasDistintas).padStart(2)} rep ${String(f.repeticion).padStart(4)} dur ${String(f.notas ? ((f.durSuma || 0) / f.notas).toFixed(1) : '-').padStart(4)} fueraDeTodo ${String(f.fueraDeTodo || 0).padStart(3)} desacRaiz ${String(f.desacuerdoRaiz || 0).padStart(3)}  ${f.peores.join(' ')}`);
      console.log(`  choques de semitono (pareja:onsets): ${ficha.choquesSemitono.join('  ') || '—'}  (pares ${ficha.onsetsPares})`);
      console.log(`  RACIMOS (semitono dentro de la MISMA pista): ${(ficha.racimos || []).join('  ') || '—'}`);
      console.log(`  PILA DEL RACIMO: ${(ficha.pilasDelRacimo || []).join('\n     ') || '—'}\n  RACIMOS POR GENERADOR: ${(ficha.racimosPorGenerador || []).join(' | ') || '—'}\n  QUIÉN SE SALE DEL REGISTRO: ${(ficha.quienSeSale || []).join('\n     ') || '—'}\n  COMPONEN Y NO SUENAN (fader 0): ${(ficha.componenYNoSuenan || []).join(' | ') || '—'}\n  GRAVE DELEGADO AL SINTÉTICO (bass vacío): ${ficha.graveDelegado}\n  CLIPS DE STAB: ${(ficha.volcadoClips || []).join(' | ') || '—'}\n  CLIPS SOLAPADOS (misma pista, mismo compás): ${(ficha.clipsSolapados || []).join('  ') || '—'}`);
      console.log(`  NOTAS FUERA DE SU CLIP (suenan en el compás del siguiente): ${(ficha.notasFueraDeSuClip || []).join('  ') || '—'}`);
      console.log(`  sin declarar en el mapa: ${ficha.sinDeclarar.join(' ') || '—'}`);
      console.log(`  fallback/preservados: ${ficha.fallback.join(' ') || '—'}`);
      console.log(`  rancios (otro género/canción): ${ficha.rancios.join(' ') || '—'}`);
      console.log(`  → ${path.relative(ROOT, salida)}`);
    }
    await p.close();
  }
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
