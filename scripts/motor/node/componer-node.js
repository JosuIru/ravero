#!/usr/bin/env node
/**
 * COMPONER (Y RENDERIZAR) SIN CHROME — el CLI del motor en Node (2026-09-17).
 *
 * Mismos argumentos que scripts/motor/componer.js (el CLI de Chrome), misma canción para la misma
 * semilla, y con Node ≥ 22 el WAV/stems se renderizan con node-web-audio-api.
 *
 *   node scripts/motor/node/componer-node.js --genero=house --semilla=20260709 --compases=32 \
 *        --out=house.mid --wav=house.wav [--stems=carpeta] [--json=house.json] [--cara=deep] [--parrilla]
 *   node scripts/motor/node/componer-node.js --generos          (lista de géneros y caras)
 *   node scripts/motor/node/componer-node.js bancos --destino=./assets [--solo=drumkit-club] [--url=…]
 *   --assets=carpeta (o RAVERO_ASSETS): carpeta `assets/` externa con los bancos de samples.
 *
 *   --como-la-app --segundos=N [--cancion=N]: renderiza COMO EL EXPORT DE LA APP (2026-09-23, el usuario:
 *   "haz que el motor node suene igual"). Sin esta opción, Node compone antes con Motor.componer y el
 *   export solo REPRODUCE esas notas con una foto de los faders (componer: false): es otra canción por
 *   construcción. Con ella, Node hace lo mismo que scripts/oido/renderizar.js y el botón de export de la
 *   app: el mismo PRNG sembrado y resembrado antes de componer, la cara forzada (__forceSongRecipe), el
 *   reroll de la canción N, y exportarCancionOffline COMPONIENDO DENTRO, compás a compás, con todas las
 *   autoridades en marcha (director, plan de capas, faders por sección, sonoridad).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { cargarMotor } = require('./motor-node.js');
// La consola propia se guarda ANTES de cargar el motor: el entorno silencia la del motor.
const salida = console.log.bind(console);
const avisar = console.error.bind(console);

function argVal(nombre, porDefecto) { const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`)); return hit ? hit.slice(nombre.length + 3) : porDefecto; }
const genero = argVal('genero', '');
const cara = argVal('cara', '');
const semilla = argVal('semilla', '20260709');
const compases = Number(argVal('compases', '32')) || 32;
const salidaMidi = argVal('out', '');
const salidaWav = argVal('wav', '');
const carpetaStems = argVal('stems', '');
const salidaJson = argVal('json', '');
const soloPista = argVal('solo', '');  // render de UNA pista (diagnóstico): --solo=hihat
// --grupo: las pistas de --solo son un GRUPO (anatomía): conservan el silencio que decidió el motor,
// aunque el grupo tenga una sola pista.
const soloEsGrupo = process.argv.includes('--grupo');
const knobs = argVal('knobs', '');
const salidaTraza = argVal('traza', '');   // --traza=voces.json: cuenta de disparos por sonido y ganancias del bus (diagnóstico)      // --knobs='{"DRUM_BUS_GLUE":false}': globals de window fijados antes de preparar (bisecar)
const completa = !process.argv.includes('--parrilla');
const comoLaApp = process.argv.includes('--como-la-app');
const segundosPedidos = Number(argVal('segundos', '0')) || 0;
const numeroDeCancion = argVal('cancion', '');
// --sonda='<js>': código que se evalúa tras el render (como en scripts/oido/renderizar.js); su valor sale
// en una línea `SONDA {…}`. Sirve para comparar el estado y la composición con el render de la app.
const codigoSonda = argVal('sonda', '');
// --linea-de-tiempo=cancion.json: fase y sección de CADA compás mientras se compone (el motor no las
// guarda), más tempo, escala e instrumento de cada pista al final. Lo usa la app de educación
// para dibujar la forma de la canción (scripts/build/render-anatomia.js, 2026-09-25).
const salidaLineaDeTiempo = argVal('linea-de-tiempo', '');
const compasesRegistrados = [];

// El PRNG de scripts/oido/renderizar.js, TAL CUAL (no el de motor-node.renderizar): mismo algoritmo y
// misma siembra = mismas decisiones que el render de la app con la misma semilla.
function instalarAzarComoLaApp(ventana, semillaTexto) {
  let estadoPrng = (Number(semillaTexto) >>> 0) || 1;
  const azar = function () {
    estadoPrng = (estadoPrng + 0x6D2B79F5) >>> 0;
    let mezcla = estadoPrng;
    mezcla = Math.imul(mezcla ^ (mezcla >>> 15), mezcla | 1);
    mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
    return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
  };
  Math.random = azar;
  if (ventana.Math && ventana.Math !== Math) ventana.Math.random = azar;
  ventana.__resembrarOido = () => {
    estadoPrng = (Number(semillaTexto) >>> 0) || 1;
    // Y el azar de lo que SUENA (muestra de cada golpe, humanización): sin sembrarlo, arrancaba
    // con la hora de carga y la batería cambiaba en cada render (medido: corr 0,77).
    if (ventana.AzarDeAudio && typeof ventana.AzarDeAudio.sembrar === 'function') ventana.AzarDeAudio.sembrar((Number(semillaTexto) >>> 0) || 1);
  };
}

async function renderizarComoLaApp(motor) {
  const ventana = motor.ventana;
  if (typeof ventana.exportarCancionOffline !== 'function') throw new Error('el perfil no trae exportarCancionOffline');
  if (cara) ventana.__forceSongRecipe = cara;
  ventana.__resembrarOido();
  const antesDeComponer = () => {
    ventana.__resembrarOido();
    if (salidaLineaDeTiempo && typeof ventana.runAutoComposerBar === 'function') {
      // El tiempo lo da el propio export: llama a runSequencerStep(paso, tiempo) en cada paso, y el
      // compositor escribe el compás desde dentro de ese paso. Contar compases × duración fallaba
      // (el compositor no se llama exactamente una vez por compás: 4 registros en 5 compases).
      let tiempoDelPasoEnCurso = 0;
      if (typeof ventana.runSequencerStep === 'function') {
        const pasoOriginal = ventana.runSequencerStep;
        ventana.runSequencerStep = function registrarTiempoDePaso(indiceDePaso, tiempo, ...resto) {
          if (Number.isFinite(tiempo)) tiempoDelPasoEnCurso = tiempo;
          return pasoOriginal.call(this, indiceDePaso, tiempo, ...resto);
        };
      }
      const pasoDeCompasOriginal = ventana.runAutoComposerBar;
      ventana.runAutoComposerBar = function registrarCompas(...argumentos) {
        const resultado = pasoDeCompasOriginal.apply(this, argumentos);
        const estadoDelMotor = ventana.state || {};
        compasesRegistrados.push({
          segundo: Number(tiempoDelPasoEnCurso.toFixed(3)),
          fase: String(estadoDelMotor.autoComposerMacroPhase || ''),
          seccion: String(estadoDelMotor.autoComposerBandSection || ''),
          bpm: Number(estadoDelMotor.bpm) || 0,
          raiz: Number.isFinite(estadoDelMotor.autoComposerPhraseRoot) ? estadoDelMotor.autoComposerPhraseRoot : null,
        });
        return resultado;
      };
    }
    if (numeroDeCancion !== '' && typeof ventana.rerollAutoComposerSongVariation === 'function') {
      try {
        ventana.state.autoComposerSongCounter = Number(numeroDeCancion) || 0;
        ventana.rerollAutoComposerSongVariation(ventana.state.autoComposerGenre);
      } catch (error) { avisar('  aviso: el reroll de la canción falló:', error && error.message); }
    }
  };
  const informe = await ventana.exportarCancionOffline({
    genero, segundos: segundosPedidos || 40, stems: Boolean(carpetaStems), download: false,
    restaurarDirecto: false, conservarBuffers: true, antesDeComponer,
    ...(soloPista ? { soloPista, soloEsGrupo } : {}),
  });
  if (!informe || informe.error) throw new Error(`render como la app: ${informe ? informe.error : 'sin informe'}`);
  const archivos = [];
  for (const archivo of informe.archivos || []) {
    const wav = ventana.audioBufferToWav(archivo.buffer);
    const bytes = (typeof Blob !== 'undefined' && wav instanceof Blob) ? Buffer.from(await wav.arrayBuffer())
      : Buffer.from(wav instanceof ArrayBuffer ? wav : (wav.buffer || wav));
    archivos.push({ clave: archivo.clave, pico: archivo.pico, rms: archivo.rms, mudo: archivo.mudo, wav: bytes, segundos: segundosPedidos || 40 });
  }
  const estado = ventana.state || {};
  return { archivos, cara: estado.autoComposerSongRecipe && estado.autoComposerSongRecipe.name, bpm: estado.bpm, genero: estado.autoComposerGenre };
}
const quiereRender = Boolean(salidaWav || carpetaStems);

(async () => {
  const inicio = Date.now();
  if (process.argv[2] === 'bancos') {
    const { descargarBancos, URL_POR_DEFECTO } = require('./bancos.js');
    const destino = path.resolve(argVal('destino', process.env.RAVERO_ASSETS || 'assets'));
    salida(`Descargando bancos a ${destino} desde ${argVal('url', URL_POR_DEFECTO)}…`);
    const r = await descargarBancos({ destino, urlBase: argVal('url', URL_POR_DEFECTO), solo: argVal('solo', '').split(','), paralelo: Number(argVal('paralelo', '8')) || 8, avisar: salida });
    salida(`${r.hechos} descargados, ${r.saltados} ya estaban, ${r.fallos.length} fallos de ${r.total}.${r.fallos.length ? '\n  ' + r.fallos.slice(0, 5).join('\n  ') : ''}\nUsa: RAVERO_ASSETS=${destino} ravero-motor --genero=… --wav=…`);
    process.exit(r.fallos.length ? 1 : 0);
  }
  if (argVal('assets', '')) process.env.RAVERO_ASSETS = path.resolve(argVal('assets', ''));
  const motor = await cargarMotor({ audioReal: quiereRender, silencioso: !process.argv.includes('--verboso') });
  if (process.argv.includes('--generos')) {
    for (const entrada of motor.generos()) salida(`${entrada.id.padEnd(14)} ${entrada.tempo ? `${entrada.tempo.min}-${entrada.tempo.max} BPM` : ''.padEnd(11)}  ${(entrada.caras || []).join(', ')}`);
    process.exit(0);
  }
  if (!genero) { avisar('Uso: node scripts/motor/node/componer-node.js --genero=<id> [--cara=<nombre>] [--semilla=N] [--compases=N] [--out=x.mid] [--wav=x.wav] [--stems=carpeta] [--json=x.json] [--parrilla] | --generos'); process.exit(2); }
  if (quiereRender && !motor.entorno.audioReal) { avisar(`✗ Para --wav/--stems hace falta audio real: ${motor.entorno.motivoSinAudioReal}`); process.exit(2); }
  if (knobs) Object.assign(motor.ventana, JSON.parse(knobs));
  if (salidaTraza) require('vm').runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'traza-voces.js'), 'utf8'), { filename: 'traza-voces.js' });
  if (comoLaApp) instalarAzarComoLaApp(motor.ventana, semilla);
  const preparacion = await motor.preparar(genero);
  if (salidaTraza) { motor.ventana.__trazaVoces.armarTrampas(); motor.ventana.__trazaVoces.marca('tras preparar'); }
  if (preparacion.faltan.length) salida(`  aviso: bancos sin cargar: ${preparacion.faltan.join(', ')}`);
  if (comoLaApp) {
    if (!quiereRender) { avisar('✗ --como-la-app es para renderizar: añade --wav=… o --stems=…'); process.exit(2); }
    const resultado = await renderizarComoLaApp(motor);
    if (salidaTraza) fs.writeFileSync(salidaTraza, JSON.stringify(motor.ventana.__trazaVoces.volcar(), null, 1));
    if (codigoSonda) {
      let valor;
      try { valor = { ok: true, valor: JSON.parse(JSON.stringify(require('vm').runInThisContext(codigoSonda) ?? null)) }; }
      catch (error) { valor = { ok: false, error: String((error && error.message) || error) }; }
      salida('SONDA ' + JSON.stringify(valor));
    }
    for (const archivo of resultado.archivos) {
      if (archivo.clave === 'master' && salidaWav) fs.writeFileSync(salidaWav, archivo.wav);
      if (carpetaStems) { fs.mkdirSync(carpetaStems, { recursive: true }); fs.writeFileSync(path.join(carpetaStems, `${archivo.clave}.wav`), archivo.wav); }
      salida(`  wav ${archivo.clave.padEnd(8)} pico ${Number(archivo.pico).toFixed(2)} rms ${Number(archivo.rms).toFixed(3)}${archivo.mudo ? ' MUDO' : ''} (${(archivo.wav.length / 1048576).toFixed(1)} MB, ${archivo.segundos} s)`);
    }
    if (salidaLineaDeTiempo) {
      const estadoFinal = motor.ventana.state || {};
      const pistas = {};
      for (const [pista, canal] of Object.entries(estadoFinal.channels || {})) {
        if (canal && canal.instrument) pistas[pista] = String(canal.instrument);
      }
      fs.writeFileSync(salidaLineaDeTiempo, JSON.stringify({
        genero: resultado.genero, cara: resultado.cara || null, bpm: resultado.bpm,
        escala: estadoFinal.autoComposerScale || estadoFinal.autoComposerSongScale || null,
        emocion: estadoFinal.autoComposerSongEmotion || null,
        // El CARÁCTER con que el director dirige la canción: sale de la emoción declarada de la cara o
        // de su intención (EmotionDirector.perfilActivo), así que concuerda con la cara. La `emocion`
        // de arriba es un sorteo por canción dentro de la paleta del género y puede contradecirla
        // (medido: house «dark» con emoción «alegría»).
        caracter: (() => {
          const director = motor.ventana.EmotionDirector;
          if (!director || typeof director.perfilActivo !== 'function') return null;
          const activo = director.perfilActivo();
          return activo ? (Object.entries(director.perfiles || {}).find(([, perfil]) => perfil === activo) || [null])[0] : null;
        })(),
        raizBase: Number.isFinite(estadoFinal.autoComposerMacroBaseRoot) ? estadoFinal.autoComposerMacroBaseRoot : null,
        segundos: segundosPedidos || 40, pistas, compases: compasesRegistrados,
      }, null, 1));
      salida(`  línea de tiempo: ${compasesRegistrados.length} compases → ${salidaLineaDeTiempo}`);
    }
    salida(`✓ ${salidaWav || carpetaStems}: como la app · ${resultado.genero} · cara ${resultado.cara || '-'} · ${resultado.bpm} BPM · ${(process.uptime()).toFixed(1)} s`);
    process.exit(0);
  }
  const peticion = { genero, compases, completa };
  if (semilla !== '') peticion.semilla = Number(semilla);
  if (cara) peticion.cara = cara;
  if (salidaTraza) motor.ventana.__trazaVoces.marca('antes de componer');
  const cancion = motor.componer(peticion);
  if (salidaTraza) motor.ventana.__trazaVoces.marca('tras componer');
  if (salidaMidi) fs.writeFileSync(salidaMidi, await motor.aMidi());
  if (quiereRender) {
    const archivos = await motor.renderizar(cancion, { stems: Boolean(carpetaStems), soloPista, soloEsGrupo });
    if (salidaTraza) fs.writeFileSync(salidaTraza, JSON.stringify(motor.ventana.__trazaVoces.volcar(), null, 1));
    for (const archivo of archivos) {
      if (archivo.clave === 'master' && salidaWav) fs.writeFileSync(salidaWav, archivo.wav);
      if (carpetaStems) { fs.mkdirSync(carpetaStems, { recursive: true }); fs.writeFileSync(path.join(carpetaStems, `${archivo.clave}.wav`), archivo.wav); }
      salida(`  wav ${archivo.clave.padEnd(8)} pico ${Number(archivo.pico).toFixed(2)} rms ${Number(archivo.rms).toFixed(3)}${archivo.mudo ? ' MUDO' : ''} (${(archivo.wav.length / 1048576).toFixed(1)} MB, ${archivo.segundos} s)`);
    }
  }
  if (salidaJson) {
    const pistas = cancion.pistas.map((p) => ({ id: p.id, inicioCompas: p.inicioCompas, escrita: p.escrita, instrumento: p.instrumento, generador: p.generador, notas: p.notas }));
    fs.writeFileSync(salidaJson, JSON.stringify({ ...cancion, pistas, puntosDeControl: undefined }, null, 1));
  }
  const escritas = cancion.pistas.filter((p) => p.escrita).length;
  salida(`✓ ${salidaMidi || salidaWav || carpetaStems || salidaJson || '(sin archivo)'}: ${cancion.genero} · cara ${cancion.cara || '-'} · ${cancion.tempo} BPM · escala ${cancion.escala || '-'} · ${cancion.huella.clips} clips (${escritas} escritos) · ${cancion.huella.notas} notas · huella ${cancion.huella.hash} · ${((Date.now() - inicio) / 1000).toFixed(1)} s`);
  if (cancion.errores.length) salida(`  avisos (${cancion.errores.length}): ${cancion.errores.slice(0, 3).join(' | ')}`);
  process.exit(0);
})().catch((error) => { avisar('✗', error && error.stack ? error.stack.split('\n').slice(0, 3).join(' | ') : error); process.exit(1); });
